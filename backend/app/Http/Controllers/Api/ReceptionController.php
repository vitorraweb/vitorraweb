<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Enquiry;
use App\Models\PublicHoliday;
use App\Models\SalesActivity;
use App\Models\Setting;
use App\Models\User;
use App\Models\Visit;
use App\Models\VisitBooking;
use App\Services\Reception\FrontDesk;
use App\Services\Telephony\CallerMatch;
use App\Support\Alerts;
use App\Support\Audit;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * The front desk: the reception tablet (check in, bookings, visitors book),
 * the Sales side (answer a visitor, mark them met) and Settings → Front desk.
 * The receptionist sees names, reasons and times only: never prices, stock,
 * quotation values or finance.
 */
class ReceptionController extends Controller
{
    public function __construct(private readonly FrontDesk $desk) {}

    private function tz(): string
    {
        return config('reception.timezone');
    }

    // ─── Tablet: Today ──────────────────────────────────────────────────────

    public function today(): JsonResponse
    {
        $tz = $this->tz();
        $start = Carbon::now($tz)->startOfDay()->utc();
        $end = Carbon::now($tz)->endOfDay()->utc();

        $here = Visit::with(['answeredBy:id,name', 'metBy:id,name', 'staff:id,name'])
            ->where(fn ($q) => $q->whereIn('status', Visit::OPEN)->orWhere(fn ($m) => $m->where('status', 'met')->where('met_at', '>=', now()->subMinutes(45))))
            ->orderBy('checked_in_at')->get();
        $today = Visit::whereBetween('checked_in_at', [$start, $end]);
        $done = (clone $today)->whereIn('status', ['met', 'left'])->get(['checked_in_at', 'answered_at', 'met_at', 'status']);
        $waits = $done->where('status', 'met')->map(fn ($v) => $v->checked_in_at->diffInMinutes($v->met_at));

        return response()->json([
            'here' => $here->map(fn ($v) => $this->present($v))->values(),
            'booked' => VisitBooking::with('user:id,name')->where('status', 'booked')->whereBetween('starts_at', [$start, $end])->orderBy('starts_at')->get()
                ->map(fn ($b) => $this->presentBooking($b))->values(),
            'seen_today' => (clone $today)->count(),
            'left_unseen_today' => $done->where('status', 'left')->count(),
            'average_wait' => $waits->isNotEmpty() ? (int) round($waits->avg()) : null,
            'as_at' => now()->toIso8601String(),
        ]);
    }

    /** Who is this number? Name, company and a short history without prices. */
    public function lookup(Request $request, CallerMatch $match): JsonResponse
    {
        $phone = Phone::e164((string) $request->query('phone'));
        if (! $phone) {
            return response()->json(['data' => null]);
        }
        $tail = substr(preg_replace('/\D/', '', $phone), -9);
        $who = $match->find($phone);
        $lastVisit = Visit::where('phone', 'like', '%'.$tail)->latest('checked_in_at')->first();
        if (! $who['name'] && ! $lastVisit) {
            return response()->json(['data' => null]);
        }
        $history = collect();
        $email = $who['email'] ?? $lastVisit?->email;
        if ($email) {
            Enquiry::whereRaw('LOWER(email) = ?', [mb_strtolower($email)])->latest()->limit(2)->get(['product_category', 'created_at'])
                ->each(fn ($e) => $history->push(['at' => $e->created_at, 'text' => 'Asked about '.($this->product($e->product_category))]));
            SalesActivity::whereRaw('LOWER(email) = ?', [mb_strtolower($email)])->whereIn('kind', ['call', 'meeting', 'visit'])->latest('occurred_at')->limit(2)->get(['kind', 'occurred_at'])
                ->each(fn ($a) => $history->push(['at' => $a->occurred_at, 'text' => SalesActivity::KINDS[$a->kind] ?? 'Contact']));
        }
        $visits = Visit::where('phone', 'like', '%'.$tail)->count();
        $company = $lastVisit?->company ?? ($email ? Enquiry::whereRaw('LOWER(email) = ?', [mb_strtolower($email)])->whereNotNull('company')->latest()->value('company') : null);

        return response()->json(['data' => [
            'name' => $who['name'] ?? $lastVisit?->visitor_name,
            'company' => $company,
            'email' => $email,
            'visits' => $visits,
            'history' => $history->sortByDesc('at')->take(3)->map(fn ($h) => ['at' => Carbon::parse($h['at'])->toIso8601String(), 'text' => $h['text']])->values(),
        ]]);
    }

    public function staff(): JsonResponse
    {
        $first = FrontDesk::users('reception_first')->pluck('id')->all();

        return response()->json([
            'staff' => $this->team()
                ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'sales' => in_array($u->id, $first, true)]),
            'reasons' => collect(config('reception.reasons'))->map(fn ($r, $k) => ['key' => $k, 'label' => $r['label'], 'team' => $r['team']])->values(),
            'escalate_after' => FrontDesk::escalateAfter(),
            'overdue_after' => (int) config('reception.overdue_after'),
            'first_line' => FrontDesk::users('reception_first')->map(fn ($u) => explode(' ', $u->name)[0])->values(),
            'backup' => FrontDesk::users('reception_backup')->map(fn ($u) => explode(' ', $u->name)[0])->values(),
            'operations' => FrontDesk::users('reception_operations')->map(fn ($u) => explode(' ', $u->name)[0])->values(),
        ]);
    }

    // ─── Tablet: check in and look after a visitor ──────────────────────────

    public function checkIn(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'name' => ['required', 'string', 'max:120'],
            'company' => ['nullable', 'string', 'max:160'],
            'email' => ['nullable', 'email', 'max:190'],
            'reason' => ['required', Rule::in(array_keys(config('reception.reasons')))],
            'staff_id' => ['nullable', 'integer', Rule::exists('users', 'id')->whereIn('role', ['admin', 'ops'])],
            'note' => ['nullable', 'string', 'max:500'],
            'consent' => ['accepted'],
            'booking_id' => ['nullable', 'integer', 'exists:visit_bookings,id'],
        ]);
        $phone = Phone::e164($data['phone']);
        if (! $phone || ! Phone::isValid($phone)) {
            return response()->json(['message' => 'That phone number does not look right.', 'errors' => ['phone' => ['That phone number does not look right.']]], 422);
        }
        if ($data['reason'] === 'MEETING' && empty($data['staff_id'])) {
            return response()->json(['message' => 'Choose who they are meeting.', 'errors' => ['staff_id' => ['Choose who they are meeting.']]], 422);
        }
        // Two tablets, one visitor: a second check-in of the same number within two minutes is the same visit.
        if ($same = Visit::where('phone', $phone)->whereIn('status', Visit::OPEN)->where('checked_in_at', '>=', now()->subMinutes(2))->first()) {
            return response()->json(['data' => $this->present($same), 'message' => 'Already checked in.']);
        }
        $visit = new Visit([
            'visitor_name' => trim($data['name']), 'phone' => $phone, 'email' => isset($data['email']) ? mb_strtolower($data['email']) : null,
            'company' => $data['company'] ?? null, 'reason' => $data['reason'], 'staff_id' => $data['staff_id'] ?? null,
            'note' => $data['note'] ?? null, 'status' => 'waiting', 'checked_in_by' => $request->user()->id,
            'checked_in_at' => now(), 'consent_at' => now(), 'booking_id' => $data['booking_id'] ?? null,
        ]);
        $visit->log('Checked in at the front desk'.($visit->note ? ' · "'.$visit->note.'"' : ''));
        $visit->save();
        if ($visit->booking_id) {
            VisitBooking::whereKey($visit->booking_id)->update(['status' => 'arrived']);
        }
        $this->desk->announce($visit);

        return response()->json(['data' => $this->present($visit->fresh())], 201);
    }

    public function show(Visit $visit): JsonResponse
    {
        return response()->json(['data' => $this->present($visit->load(['answeredBy:id,name', 'metBy:id,name', 'staff:id,name']), true)]);
    }

    public function update(Request $request, Visit $visit): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', Rule::in(array_keys(config('reception.reasons')))],
            'staff_id' => ['nullable', 'integer', Rule::exists('users', 'id')->whereIn('role', ['admin', 'ops'])],
        ]);
        abort_unless($visit->isOpen(), 422, 'This visit is already closed.');
        $changed = $visit->reason !== $data['reason'] || (int) $visit->staff_id !== (int) ($data['staff_id'] ?? 0);
        $visit->fill(['reason' => $data['reason'], 'staff_id' => $data['staff_id'] ?? null, 'status' => 'waiting', 'answered_by' => null, 'eta_minutes' => null, 'escalated_at' => null]);
        if ($changed) {
            $visit->log('Reason changed to '.FrontDesk::reason($visit->reason)['label']);
            $this->desk->announce($visit); // the wait still counts from arrival
        } else {
            $visit->save();
        }

        return response()->json(['data' => $this->present($visit->fresh())]);
    }

    public function realert(Visit $visit): JsonResponse
    {
        abort_unless($visit->isOpen(), 422, 'This visit is already closed.');
        $people = User::whereIn('id', array_map('intval', $visit->alerted_ids ?? []))->get();
        if ($people->isEmpty()) {
            $this->desk->announce($visit);
        } else {
            Alerts::toUsers($people, 'reception', 'Still waiting at reception: '.$visit->visitor_name, FrontDesk::reason($visit->reason)['label'], '/admin', null, ['visit_id' => $visit->id]);
            $visit->log('Alerted again');
            $visit->save();
        }

        return response()->json(['data' => $this->present($visit->fresh())]);
    }

    /** The receptionist records that the team has met the visitor. */
    public function met(Request $request, Visit $visit): JsonResponse
    {
        abort_unless($visit->isOpen(), 422, 'This visit is already closed.');
        $data = $request->validate(['by' => ['nullable', 'integer', Rule::exists('users', 'id')->whereIn('role', ['admin', 'ops'])]]);
        $by = isset($data['by']) ? User::find($data['by']) : ($visit->answeredBy ?? $visit->staff);
        $this->desk->met($visit, $by, $request->user());

        return response()->json(['data' => $this->present($visit->fresh())]);
    }

    public function left(Visit $visit): JsonResponse
    {
        abort_unless($visit->isOpen(), 422, 'This visit is already closed.');
        $this->desk->left($visit);

        return response()->json(['data' => $this->present($visit->fresh())]);
    }

    // ─── Visitors book (tablet and console) ─────────────────────────────────

    public function book(Request $request): JsonResponse
    {
        $f = $request->validate(['period' => ['nullable', Rule::in(['today', 'week', 'month'])], 'q' => ['nullable', 'string', 'max:60']]);
        $now = Carbon::now($this->tz());
        $from = match ($f['period'] ?? 'week') {
            'today' => $now->copy()->startOfDay(), 'month' => $now->copy()->startOfMonth(), default => $now->copy()->startOfWeek()
        };
        $query = Visit::with(['metBy:id,name', 'answeredBy:id,name', 'staff:id,name'])->where('checked_in_at', '>=', $from->utc())->latest('checked_in_at');
        if ($t = trim((string) ($f['q'] ?? ''))) {
            $digits = preg_replace('/\D/', '', $t);
            $query->where(fn ($w) => $w->where('visitor_name', 'like', "%{$t}%")->orWhere('company', 'like', "%{$t}%")
                ->when(strlen($digits) >= 4, fn ($w2) => $w2->orWhere('phone', 'like', '%'.substr($digits, -9).'%')));
        }
        $rows = $query->limit(300)->get();
        $met = $rows->where('status', 'met');

        return response()->json([
            'data' => $rows->map(fn ($v) => $this->present($v))->values(),
            'total' => $rows->count(),
            'average_wait' => $met->isNotEmpty() ? (int) round($met->avg(fn ($v) => $v->checked_in_at->diffInMinutes($v->met_at))) : null,
        ]);
    }

    // ─── Bookings ───────────────────────────────────────────────────────────

    public function bookings(Request $request): JsonResponse
    {
        $start = $request->query('from') ? Carbon::parse((string) $request->query('from'), $this->tz())->startOfDay() : Carbon::now($this->tz())->startOfWeek();
        $end = $start->copy()->addDays(6)->endOfDay();

        return response()->json([
            'from' => $start->toDateString(),
            'data' => VisitBooking::with('user:id,name')->where('status', '!=', 'cancelled')->whereBetween('starts_at', [$start->copy()->utc(), $end->copy()->utc()])
                ->orderBy('starts_at')->get()->map(fn ($b) => $this->presentBooking($b))->values(),
        ]);
    }

    /** Free half-hours on a day, for one person or for "anyone in Sales". */
    public function slots(Request $request): JsonResponse
    {
        $data = $request->validate(['date' => ['required', 'date_format:Y-m-d'], 'user_id' => ['nullable', 'integer']]);

        return response()->json(['data' => $this->freeSlots($data['date'], isset($data['user_id']) ? (int) $data['user_id'] : null)]);
    }

    public function storeBooking(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'name' => ['required', 'string', 'max:120'],
            'company' => ['nullable', 'string', 'max:160'],
            'reason' => ['required', Rule::in(array_keys(config('reception.reasons')))],
            'user_id' => ['nullable', 'integer', Rule::exists('users', 'id')->whereIn('role', ['admin', 'ops'])],
            'date' => ['required', 'date_format:Y-m-d'],
            'time' => ['required', 'date_format:H:i'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        $phone = Phone::e164($data['phone']);
        if (! $phone || ! Phone::isValid($phone)) {
            return response()->json(['message' => 'That phone number does not look right.', 'errors' => ['phone' => ['That phone number does not look right.']]], 422);
        }
        $userId = isset($data['user_id']) ? (int) $data['user_id'] : null;
        $slot = collect($this->freeSlots($data['date'], $userId))->firstWhere('time', $data['time']);
        if (! $slot || ! $slot['free']) {
            return response()->json(['message' => 'That time is no longer free. Please pick another.', 'errors' => ['time' => ['That time is no longer free.']]], 422);
        }
        $booking = VisitBooking::create([
            'visitor_name' => trim($data['name']), 'phone' => $phone, 'company' => $data['company'] ?? null, 'reason' => $data['reason'],
            'user_id' => $userId, 'starts_at' => Carbon::parse($data['date'].' '.$data['time'], $this->tz())->utc(),
            'minutes' => (int) config('reception.booking.minutes'), 'note' => $data['note'] ?? null, 'created_by' => $request->user()->id,
        ]);
        $who = $userId ? User::whereKey($userId)->get() : FrontDesk::users('reception_first');
        Alerts::toUsers($who, 'reception', 'Visit booked'.($userId ? ' with you' : '').': '.$booking->visitor_name,
            $this->when($booking).' · '.FrontDesk::reason($booking->reason)['label'], '/admin/visits', $request->user()->id);

        return response()->json(['data' => $this->presentBooking($booking->load('user:id,name'))], 201);
    }

    public function cancelBooking(Request $request, VisitBooking $booking): JsonResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:200']]);
        abort_unless($booking->status === 'booked', 422, 'This booking is already closed.');
        $booking->update(['status' => 'cancelled', 'cancel_reason' => $data['reason'] ?? null]);
        if ($booking->user_id) {
            Alerts::toUsers(User::whereKey($booking->user_id)->get(), 'reception', 'Visit cancelled: '.$booking->visitor_name, $this->when($booking), '/admin/visits', $request->user()->id);
        }

        return response()->json(['data' => $this->presentBooking($booking)]);
    }

    // ─── Sales side ─────────────────────────────────────────────────────────

    /** Visitors waiting for me (I was alerted), for the card on Sales → Today. */
    public function mine(Request $request): JsonResponse
    {
        $me = $request->user()->id;
        $visits = Visit::with(['answeredBy:id,name', 'staff:id,name'])->whereIn('status', Visit::OPEN)
            ->where('checked_in_at', '>=', now()->subHours(12))->orderBy('checked_in_at')->get()
            ->filter(fn (Visit $v) => in_array($me, array_map('intval', $v->alerted_ids ?? []), true));

        return response()->json(['data' => $visits->map(fn ($v) => $this->present($v))->values()]);
    }

    public function answer(Request $request, Visit $visit): JsonResponse
    {
        $data = $request->validate(['answer' => ['required', Rule::in(['coming', 'busy', 'pass'])]]);
        $user = $request->user();
        $this->authoriseAnswer($visit, $user);
        $this->desk->answer($visit, $user, $data['answer']);

        return response()->json(['data' => $this->present($visit->fresh())]);
    }

    /** Sales marks "I've met them" from the console. */
    public function metByMe(Request $request, Visit $visit): JsonResponse
    {
        $user = $request->user();
        $this->authoriseAnswer($visit, $user);
        $this->desk->met($visit, $user);

        return response()->json(['data' => $this->present($visit->fresh())]);
    }

    /** The answer buttons on a phone alert: a signed link for one person, posted by the service worker. */
    public function answerSigned(Request $request, Visit $visit, User $user, string $answer): JsonResponse
    {
        abort_unless(in_array($answer, ['coming', 'busy'], true), 404);
        $this->authoriseAnswer($visit, $user);
        if ($visit->isOpen()) {
            $this->desk->answer($visit, $user, $answer);
        }

        return response()->json(['message' => $answer === 'coming' ? 'Reception has been told you are coming.' : 'Reception has been told you are busy.']);
    }

    private function authoriseAnswer(Visit $visit, User $user): void
    {
        abort_unless($visit->isOpen(), 422, 'This visit is already closed.');
        $alerted = in_array($user->id, array_map('intval', $visit->alerted_ids ?? []), true);
        abort_unless($alerted || $user->isAdmin(), 403, 'You were not asked to see this visitor.');
    }

    // ─── Settings → Front desk (admin) ──────────────────────────────────────

    public function settings(): JsonResponse
    {
        return response()->json(['data' => [
            'first' => array_map('intval', (array) Setting::get('reception_first', [])),
            'backup' => array_map('intval', (array) Setting::get('reception_backup', [])),
            'operations' => array_map('intval', (array) Setting::get('reception_operations', [])),
            'escalate_minutes' => FrontDesk::escalateAfter(),
            'staff' => $this->team()->map(fn ($u) => ['id' => $u->id, 'name' => $u->name]),
        ]]);
    }

    public function saveSettings(Request $request): JsonResponse
    {
        $ids = ['array', 'max:10'];
        $each = ['integer', Rule::exists('users', 'id')->whereIn('role', ['admin', 'ops'])];
        $data = $request->validate([
            'first' => $ids, 'first.*' => $each, 'backup' => $ids, 'backup.*' => $each, 'operations' => $ids, 'operations.*' => $each,
            'escalate_minutes' => ['required', 'integer', 'between:1,30'],
        ]);
        $clean = fn ($v) => array_values(array_unique(array_map('intval', $v ?? [])));
        Setting::put([
            'reception_first' => $clean($data['first'] ?? []), 'reception_backup' => $clean($data['backup'] ?? []),
            'reception_operations' => $clean($data['operations'] ?? []), 'reception_escalate_minutes' => (int) $data['escalate_minutes'],
        ]);
        Audit::log('reception.settings', 'Changed who the front desk alerts');

        return $this->settings();
    }

    // ─── Helpers ────────────────────────────────────────────────────────────

    /** Staff a visitor can be handed to: everyone in the console except front-desk-only accounts. */
    private function team()
    {
        return User::whereIn('role', ['admin', 'ops'])->orderBy('name')->get()
            ->reject(fn (User $u) => ! $u->isAdmin() && array_values(array_diff($u->effectivePermissions(), ['dashboard'])) === ['reception'])
            ->values();
    }

    /** @return list<array{time: string, free: bool}> */
    private function freeSlots(string $date, ?int $userId): array
    {
        $cfg = config('reception.booking');
        $day = Carbon::parse($date, $this->tz())->startOfDay();
        $holiday = PublicHoliday::whereDate('date', $day->toDateString())->exists()
            || PublicHoliday::where('recurring', true)->get(['date'])->contains(fn ($h) => $h->date->format('m-d') === $day->format('m-d'));
        if ($holiday || ! in_array($day->dayOfWeekIso, $cfg['days'], true) || $day->lt(Carbon::now($this->tz())->startOfDay())) {
            return [];
        }
        $close = $day->dayOfWeekIso === 6 ? $cfg['saturday_close'] : $cfg['close'];
        $taken = VisitBooking::where('status', 'booked')->whereBetween('starts_at', [$day->copy()->utc(), $day->copy()->endOfDay()->utc()])
            ->when($userId, fn ($q) => $q->where('user_id', $userId), fn ($q) => $q->whereNull('user_id'))
            ->get(['starts_at'])->map(fn ($b) => $b->starts_at->copy()->setTimezone($this->tz())->format('H:i'))->countBy();
        $capacity = $userId ? 1 : max(1, FrontDesk::users('reception_first')->count());
        $slots = [];
        for ($t = Carbon::parse($date.' '.$cfg['open'], $this->tz()); $t->format('H:i') < $close; $t->addMinutes($cfg['minutes'])) {
            $time = $t->format('H:i');
            $slots[] = ['time' => $time, 'free' => $t->isFuture() && ($taken[$time] ?? 0) < $capacity];
        }

        return $slots;
    }

    private function when(VisitBooking $b): string
    {
        return $b->starts_at->copy()->setTimezone($this->tz())->format('D j M, H:i');
    }

    private function product(?string $code): string
    {
        return ['FET' => 'Fuel Eco Tech', 'VARTA' => 'Varta batteries', 'SEAL' => 'SEAL wound spray', 'COFFEE' => 'coffee', 'LOGISTICS' => 'logistics'][$code] ?? 'our products';
    }

    private function presentBooking(VisitBooking $b): array
    {
        return [
            'id' => $b->id, 'name' => $b->visitor_name, 'phone' => $b->phone, 'company' => $b->company, 'reason' => $b->reason,
            'reason_label' => FrontDesk::reason($b->reason)['label'], 'with' => $b->user?->name, 'user_id' => $b->user_id,
            'starts_at' => $b->starts_at->toIso8601String(), 'minutes' => $b->minutes, 'note' => $b->note, 'status' => $b->status,
        ];
    }

    /** One visit as the tablet and the console show it: the status in words, and what to tell the visitor. */
    private function present(Visit $v, bool $full = false): array
    {
        $first = fn (?User $u) => $u ? explode(' ', trim($u->name))[0] : null;
        $by = $first($v->answeredBy);
        $mins = (int) $v->checked_in_at->diffInMinutes($v->met_at ?? $v->left_at ?? now());
        $overdue = $v->isOpen() && $v->status !== 'coming' && $mins >= (int) config('reception.overdue_after');
        [$line, $tone, $say] = match ($v->status) {
            'coming' => ["{$by} is coming", 'ok', "{$by} is coming, in about {$v->eta_minutes} minutes."],
            'busy' => ["{$by} is busy · about 10 min", 'warn', "{$by} will be with you in about 10 minutes. Please have a seat."],
            'met' => ['With '.($first($v->metBy) ?? 'the team'), 'muted', null],
            'left' => ['Left unseen', 'bad', null],
            default => [$v->escalated_at ? 'No answer · backup alerted' : 'Waiting for an answer', $overdue ? 'bad' : 'warn', 'Someone will be with you shortly. Please have a seat.'],
        };
        $out = [
            'id' => $v->id, 'name' => $v->visitor_name, 'company' => $v->company, 'phone' => $v->phone, 'reason' => $v->reason,
            'reason_label' => FrontDesk::reason($v->reason)['label'], 'staff' => $v->staff?->name, 'staff_id' => $v->staff_id, 'note' => $v->note,
            'status' => $v->status, 'status_line' => $line, 'tone' => $tone, 'say' => $say, 'overdue' => $overdue, 'open' => $v->isOpen(),
            'checked_in_at' => $v->checked_in_at->toIso8601String(), 'met_at' => $v->met_at?->toIso8601String(), 'waited' => $mins,
            'answered_by' => $v->answeredBy?->name, 'met_by' => $v->metBy?->name,
            'outcome' => $v->outcome, 'outcome_label' => ['enquiry' => 'Enquiry taken', 'seen' => 'Seen', 'collected' => 'Collected', 'meeting' => 'Meeting held', 'left_unseen' => 'Left unseen'][$v->outcome] ?? null,
        ];
        if ($full) {
            $out['events'] = array_reverse($v->events ?? []);
        }

        return $out;
    }
}
