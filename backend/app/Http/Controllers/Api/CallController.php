<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PhoneCall;
use App\Models\Setting;
use App\Models\User;
use App\Services\Telephony\AfricasTalking;
use App\Services\Telephony\CallerMatch;
use App\Support\Audit;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Console side of the phone line: the call log (with "to call back"), click
 * to call through the Vitorra number, and Settings → Phone line (who answers
 * each line, opening hours, recording).
 */
class CallController extends Controller
{
    public function __construct(private readonly AfricasTalking $at) {}

    public function index(Request $request): JsonResponse
    {
        $f = $request->validate(['show' => ['nullable', Rule::in(['all', 'callback', 'missed', 'inbound', 'outbound'])], 'q' => ['nullable', 'string', 'max:60']]);
        $query = PhoneCall::with('user:id,name')->latest('started_at')->latest('id');
        match ($f['show'] ?? 'all') {
            'callback' => $query->whereIn('status', ['missed', 'voicemail'])->whereNull('called_back_at'),
            'missed' => $query->whereIn('status', ['missed', 'voicemail']),
            'inbound', 'outbound' => $query->where('direction', $f['show']),
            default => null,
        };
        if ($t = trim((string) ($f['q'] ?? ''))) {
            $digits = preg_replace('/\D/', '', $t);
            $query->where(fn ($w) => $w->where('customer_name', 'like', "%{$t}%")->orWhere('customer_email', 'like', "%{$t}%")
                ->when(strlen($digits) >= 4, fn ($w2) => $w2->orWhere('customer_number', 'like', '%'.substr($digits, -9).'%')));
        }

        return response()->json([
            'data' => $query->limit(200)->get()->map(fn (PhoneCall $c) => [
                'id' => $c->id, 'direction' => $c->direction, 'status' => $c->status, 'line' => $c->line,
                'number' => $c->customer_number, 'name' => $c->customer_name, 'email' => $c->customer_email,
                'by' => $c->user?->name, 'duration' => $c->duration_seconds, 'recording_url' => $c->recording_url,
                'started_at' => $c->started_at?->toIso8601String(), 'called_back' => (bool) $c->called_back_at, 'enquiry_id' => $c->enquiry_id,
            ]),
            'to_call_back' => PhoneCall::whereIn('status', ['missed', 'voicemail'])->whereNull('called_back_at')->count(),
            'line' => ['ready' => $this->at->configured(), 'number' => config('telephony.number')],
        ]);
    }

    /** Is the line connected, and how many calls wait for a call-back (for buttons and badges). */
    public function line(): JsonResponse
    {
        return response()->json(['data' => [
            'ready' => $this->at->configured(), 'number' => config('telephony.number'),
            'to_call_back' => PhoneCall::whereIn('status', ['missed', 'voicemail'])->whereNull('called_back_at')->count(),
        ]]);
    }

    /** Ring my phone from the Vitorra number, then connect the customer. */
    public function dial(Request $request, CallerMatch $match): JsonResponse
    {
        $data = $request->validate(['to' => ['required', 'string', 'max:30']]);
        if (! $this->at->configured()) {
            return response()->json(['message' => 'The Vitorra phone line is not connected yet.'], 422);
        }
        $customer = Phone::e164($data['to']);
        if (! $customer || ! Phone::isValid($customer)) {
            return response()->json(['message' => 'That phone number does not look right.'], 422);
        }
        $me = $request->user();
        $agent = Phone::e164($me->phone);
        if (! $agent) {
            return response()->json(['message' => 'Add your mobile number in Profile first: we ring you, then the customer.'], 422);
        }
        $session = $this->at->ringAgent($agent);
        if (! $session) {
            return response()->json(['message' => 'The call could not be started. Please try again.'], 502);
        }
        $who = $match->find($customer);
        PhoneCall::create([
            'session_id' => $session, 'direction' => 'outbound', 'customer_number' => $customer, 'user_id' => $me->id,
            'customer_name' => $who['name'], 'customer_email' => $who['email'], 'status' => 'ringing', 'started_at' => now(),
        ]);
        Audit::log('call.dial', $me->name.' called '.$customer.' through the Vitorra number');

        return response()->json(['message' => 'Your phone will ring now. Answer it and we connect '.($who['name'] ?? $customer).'.']);
    }

    /** A missed call dealt with some other way (WhatsApp, their own phone…). */
    public function done(PhoneCall $call): JsonResponse
    {
        $call->update(['called_back_at' => now()]);

        return response()->json(['message' => 'Marked as called back.']);
    }

    public function settings(): JsonResponse
    {
        return response()->json(['data' => [
            'ready' => $this->at->configured(),
            'number' => config('telephony.number'),
            'lines' => collect(config('telephony.lines'))->values()->map(fn ($l) => ['line' => $l['line'], 'label' => $l['label']]),
            'routing' => (object) Setting::get('telephony_lines', []),
            'hours' => Setting::get('telephony_hours', ['days' => [1, 2, 3, 4, 5, 6], 'open' => '08:00', 'close' => '18:00']),
            'record' => (bool) Setting::get('telephony_record', false),
            'staff' => User::whereIn('role', ['admin', 'ops'])->orderBy('name')->get(['id', 'name', 'phone'])
                ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'has_phone' => (bool) Phone::e164($u->phone)]),
        ]]);
    }

    public function saveSettings(Request $request): JsonResponse
    {
        $lines = collect(config('telephony.lines'))->pluck('line')->all();
        $data = $request->validate([
            'routing' => ['present', 'array'],
            'routing.*' => ['array', 'max:10'],
            'routing.*.*' => ['integer', 'exists:users,id'],
            'hours.days' => ['required', 'array', 'min:1'],
            'hours.days.*' => ['integer', 'between:1,7'],
            'hours.open' => ['required', 'date_format:H:i'],
            'hours.close' => ['required', 'date_format:H:i', 'after:hours.open'],
            'record' => ['required', 'boolean'],
        ]);
        Setting::put([
            'telephony_lines' => collect($data['routing'])->only($lines)->map(fn ($ids) => array_values(array_unique(array_map('intval', $ids))))->all(),
            'telephony_hours' => ['days' => array_values(array_unique(array_map('intval', $data['hours']['days']))), 'open' => $data['hours']['open'], 'close' => $data['hours']['close']],
            'telephony_record' => (bool) $data['record'],
        ]);
        Audit::log('telephony.settings', 'Changed the phone line settings'.($data['record'] ? ' (recording on)' : ''));

        return $this->settings();
    }
}
