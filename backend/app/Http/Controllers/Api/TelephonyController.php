<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Enquiry;
use App\Models\PhoneCall;
use App\Models\SalesActivity;
use App\Models\Setting;
use App\Models\User;
use App\Services\Telephony\AfricasTalking as AT;
use App\Services\Telephony\CallerMatch;
use App\Support\Alerts;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;

/**
 * The Vitorra number's voice callback (Africa's Talking). One URL, secret in
 * the path, called at each step of every call:
 *
 *   inbound   → welcome menu (1 FET, 2 batteries, 3 anything else), or the
 *               voicemail when closed → the chosen line rings its staff one
 *               after another (recording notice first when recording is on)
 *   outbound  → a staff member pressed Call in the console; Africa's Talking
 *               rang their phone, and on answer we connect the customer
 *   ended     → duration, who answered, recording, cost; answered calls go on
 *               the customer's timeline; missed calls alert the team and, for
 *               a known customer, become an enquiry
 *
 * A failure here must never drop the call: anything unexpected answers with a
 * polite message, and side effects are wrapped.
 */
class TelephonyController extends Controller
{
    public function __construct(private readonly CallerMatch $match) {}

    public function voice(Request $request, string $secret): Response
    {
        $expected = (string) config('telephony.callback_secret');
        abort_unless(config('telephony.enabled') && $expected !== '' && hash_equals($expected, $secret), 404);

        $session = (string) $request->input('sessionId');
        if ($session === '') {
            return $this->xml(AT::response());
        }
        $active = (string) $request->input('isActive') === '1';
        $step = (string) $request->query('step', '');
        $call = PhoneCall::where('session_id', $session)->first();

        try {
            if (! $active) {
                $this->finish($call, $request);

                return $this->xml(AT::response());
            }

            if (strtolower((string) $request->input('direction')) === 'outbound') {
                return $this->connectOutbound($call);
            }

            $call ??= $this->startInbound($session, (string) $request->input('callerNumber'));

            if ($step === 'voicemail') {
                $call->update(['status' => 'voicemail', 'recording_url' => $request->input('recordingUrl') ?: $call->recording_url]);

                return $this->xml(AT::response(AT::say('Thank you. We will call you back soon. Goodbye.')));
            }

            if ($step === 'menu') {
                return $this->routeLine($call, (string) $request->input('dtmfDigits'));
            }

            if (! $this->open()) {
                return $this->xml(AT::response(AT::voicemail(
                    'Thank you for calling Vitorra. Our office is closed right now. Please leave your name and what you need after the beep, then press hash. We will call you back.',
                    $this->url('voicemail'),
                )));
            }

            $choices = collect(config('telephony.lines'))->map(fn ($l, $key) => "For {$l['label']}, press {$key}.")->implode(' ');

            // No key pressed: the Redirect brings the call back here as "general", only after the menu times out.
            return $this->xml(AT::response(
                AT::menu("Welcome to Vitorra. {$choices}", $this->url('menu')),
                AT::say('We did not get your choice. Connecting you to our team.'),
                AT::redirect($this->url('menu')),
            ));
        } catch (\Throwable $e) {
            Log::error('Phone line callback failed', ['session' => $session, 'error' => $e->getMessage()]);

            return $this->xml(AT::response(AT::say('Sorry, we could not connect your call. Please try again in a moment.')));
        }
    }

    private function startInbound(string $session, string $caller): PhoneCall
    {
        $number = Phone::e164($caller) ?? $caller;
        $who = $this->match->find($number);

        return PhoneCall::create([
            'session_id' => $session, 'direction' => 'inbound', 'customer_number' => $number,
            'customer_name' => $who['name'], 'customer_email' => $who['email'], 'status' => 'ringing', 'started_at' => now(),
        ]);
    }

    private function routeLine(PhoneCall $call, string $digit): Response
    {
        $line = config("telephony.lines.{$digit}.line") ?? 'GENERAL';

        return $this->xml(AT::response(...$this->dialActions($call, $line)));
    }

    /** Ring the line's staff one after another; voicemail when nobody is set up. @return list<string> */
    private function dialActions(PhoneCall $call, string $line): array
    {
        $call->update(['line' => $line]);
        $agents = $this->agents($line);
        if ($agents->isEmpty()) {
            return [AT::voicemail('Sorry, nobody is free to take your call. Please leave your name and what you need after the beep, then press hash.', $this->url('voicemail'))];
        }

        // Screen pop: the people about to ring see who it is.
        $who = $call->customer_name ? $call->customer_name.' ('.$call->customer_number.')' : $call->customer_number;
        $label = collect(config('telephony.lines'))->firstWhere('line', $line)['label'] ?? 'General';
        Alerts::toUsers($agents->pluck('user'), 'calls', 'Incoming call: '.$who, ucfirst($label).' line'.($call->customer_email ? ' · known customer' : ''), '/admin/calls');

        $record = (bool) Setting::get('telephony_record', false);

        return array_values(array_filter([
            $record ? AT::say('This call may be recorded for quality and training.') : null,
            AT::dial($agents->pluck('phone')->all(), $record, (string) config('telephony.number')),
        ]));
    }

    private function connectOutbound(?PhoneCall $call): Response
    {
        if (! $call) {
            return $this->xml(AT::response(AT::say('Sorry, this call could not be connected.')));
        }
        $record = (bool) Setting::get('telephony_record', false);

        return $this->xml(AT::response(...array_values(array_filter([
            $record ? AT::say('This call may be recorded.') : null,
            AT::dial([$call->customer_number], $record, (string) config('telephony.number')),
        ]))));
    }

    private function finish(?PhoneCall $call, Request $r): void
    {
        if (! $call || $call->ended_at) {
            return; // unknown session, or already finished (a repeated notification)
        }
        $talked = (int) $r->input('dialDurationInSeconds', 0);
        $answeredBy = $call->direction === 'inbound' ? $this->userByPhone((string) $r->input('dialDestinationNumber')) : $call->user;
        $status = match (true) {
            $call->status === 'voicemail' => 'voicemail',
            $talked > 0 => 'answered',
            $call->direction === 'outbound' => 'no_answer',
            default => 'missed',
        };
        $call->update([
            'status' => $status,
            'user_id' => $answeredBy?->id ?? $call->user_id,
            'duration_seconds' => $talked ?: (int) $r->input('durationInSeconds', 0),
            'recording_url' => $r->input('recordingUrl') ?: $call->recording_url,
            'cost' => $r->filled('amount') ? trim($r->input('currencyCode').' '.$r->input('amount')) : null,
            'hangup_cause' => mb_substr((string) $r->input('hangupCause'), 0, 60) ?: null,
            'ended_at' => now(),
        ]);

        try {
            $this->afterCall($call->fresh());
        } catch (\Throwable $e) {
            Log::warning('After-call steps failed', ['call' => $call->id, 'error' => $e->getMessage()]);
        }
    }

    private function afterCall(PhoneCall $call): void
    {
        $who = $call->customer_name ?: $call->customer_number;
        $mins = max(1, (int) ceil($call->duration_seconds / 60));

        if ($call->status === 'answered' || ($call->direction === 'outbound' && $call->status === 'no_answer')) {
            if ($call->customer_email) {
                $line = $call->line && $call->line !== 'GENERAL' ? ' ('.(collect(config('telephony.lines'))->firstWhere('line', $call->line)['label'] ?? $call->line).' line)' : '';
                SalesActivity::create([
                    'email' => $call->customer_email, 'kind' => 'call', 'user_id' => $call->user_id, 'occurred_at' => $call->started_at ?? now(),
                    'outcome' => $call->status === 'answered' ? 'reached' : 'no_answer',
                    'summary' => ($call->direction === 'inbound' ? 'They called' : 'We called').$line.($call->status === 'answered' ? ", {$mins} min" : ', no answer').' (Vitorra number).',
                ]);
            }
            if ($call->direction === 'outbound' && $call->status === 'answered') {
                // A call-back reached them: earlier missed calls from this number are dealt with.
                PhoneCall::where('customer_number', $call->customer_number)->whereIn('status', ['missed', 'voicemail'])->whereNull('called_back_at')->update(['called_back_at' => now()]);
            }

            return;
        }

        if ($call->direction !== 'inbound' || ! $call->isMissed()) {
            return;
        }
        $what = $call->status === 'voicemail' ? 'left a voicemail' : 'called and nobody answered';
        if ($call->customer_email) {
            $enquiry = Enquiry::create([
                'product_category' => in_array($call->line, ['FET', 'VARTA'], true) ? $call->line : '',
                'name' => $call->customer_name ?: $call->customer_number,
                'email' => $call->customer_email,
                'phone' => $call->customer_number,
                'country' => 'Uganda',
                'message' => ucfirst($what).' on '.$call->started_at?->timezone(config('telephony.timezone'))->format('j M, H:i').'. Please call them back on '.$call->customer_number.'.',
                'assigned_to' => config('enquiries.default_team'),
                'lead_source' => 'phone',
            ]);
            $call->update(['enquiry_id' => $enquiry->id]);
        }
        Alerts::toModule('enquiries', 'calls', ($call->status === 'voicemail' ? 'Voicemail from ' : 'Missed call from ').$who, 'Call them back on '.$call->customer_number.'.', '/admin/calls?show=callback');
    }

    /** Staff on a line who have a phone number, in the order set. @return \Illuminate\Support\Collection<int, array{user: User, phone: string}> */
    private function agents(string $line)
    {
        $ids = array_map('intval', (array) (Setting::get('telephony_lines', [])[$line] ?? []));
        if (! $ids && $line !== 'GENERAL') {
            $ids = array_map('intval', (array) (Setting::get('telephony_lines', [])['GENERAL'] ?? []));
        }
        $users = User::whereIn('id', $ids)->whereIn('role', ['admin', 'ops'])->get()->sortBy(fn ($u) => array_search($u->id, $ids, true));

        return $users->map(fn (User $u) => ['user' => $u, 'phone' => Phone::e164($u->phone)])
            ->filter(fn ($a) => $a['phone'] && str_starts_with($a['phone'], '+'))->values();
    }

    private function userByPhone(string $number): ?User
    {
        $tail = substr(preg_replace('/\D/', '', $number) ?? '', -9);
        if (strlen($tail) < 9) {
            return null;
        }

        return User::whereIn('role', ['admin', 'ops'])->whereNotNull('phone')->get()
            ->first(fn (User $u) => substr(preg_replace('/\D/', '', (string) $u->phone), -9) === $tail);
    }

    /** Opening hours (Settings → Phone line), Kampala time. */
    private function open(): bool
    {
        $h = (array) Setting::get('telephony_hours', ['days' => [1, 2, 3, 4, 5, 6], 'open' => '08:00', 'close' => '18:00']);
        $now = Carbon::now(config('telephony.timezone'));
        if (! in_array($now->dayOfWeekIso, array_map('intval', $h['days'] ?? []), true)) {
            return false;
        }
        $t = $now->format('H:i');

        return $t >= ($h['open'] ?? '08:00') && $t < ($h['close'] ?? '18:00');
    }

    private function url(string $step): string
    {
        return url('/api/telephony/voice/'.config('telephony.callback_secret')).'?step='.$step;
    }

    private function xml(string $body): Response
    {
        return response($body, 200, ['Content-Type' => 'application/xml']);
    }
}
