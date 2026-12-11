<?php

namespace App\Services\Reception;

use App\Models\Enquiry;
use App\Models\SalesActivity;
use App\Models\Setting;
use App\Models\User;
use App\Models\Visit;
use App\Services\Teams\TeamsAlerts;
use App\Support\Alerts;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;

/**
 * The front desk's rules: who hears that a visitor is waiting, the hand-over
 * to the backup when nobody answers, the answers themselves ("I'm coming",
 * "Busy, 10 min", "Pass"), and closing the visit (met, or left unseen).
 *
 * Who is alerted: Settings → Front desk (reception_first, reception_backup,
 * reception_operations). A visitor for a named person alerts that person first.
 */
class FrontDesk
{
    public function __construct(private readonly TeamsAlerts $teams) {}

    public static function reason(string $key): array
    {
        return config("reception.reasons.{$key}") ?? config('reception.reasons.OTHER');
    }

    public static function escalateAfter(): int
    {
        return max(1, (int) Setting::get('reception_escalate_minutes', config('reception.escalate_after')));
    }

    /** @return Collection<int, User> */
    public static function users(string $settingKey): Collection
    {
        $ids = array_map('intval', (array) Setting::get($settingKey, []));

        return User::whereIn('id', $ids)->whereIn('role', ['admin', 'ops'])->get()
            ->sortBy(fn (User $u) => array_search($u->id, $ids, true))->values();
    }

    /** The people alerted first for this visit. @return Collection<int, User> */
    public function firstLine(Visit $visit): Collection
    {
        $team = self::reason($visit->reason)['team'];
        if ($visit->staff_id && ($u = User::whereIn('role', ['admin', 'ops'])->find($visit->staff_id))) {
            return collect([$u]);
        }
        $people = $team === 'operations' ? self::users('reception_operations') : collect();

        return $people->isNotEmpty() ? $people : self::users('reception_first');
    }

    /** The visitor has been checked in: tell the people who should come. */
    public function announce(Visit $visit): void
    {
        $people = $this->firstLine($visit);
        if ($people->isEmpty()) {
            $people = self::users('reception_backup');
        }
        $this->alert($visit, $people);
        $visit->log($people->isEmpty()
            ? 'Nobody is set up to be alerted (Settings → Front desk)'
            : $this->names($people).' alerted');
        $visit->save();

        try {
            $this->teams->visitor($visit);
        } catch (\Throwable $e) {
            Log::info('Teams visitor alert skipped', ['error' => $e->getMessage()]);
        }
    }

    /** Nobody answered in time: alert the backup. Returns true when someone new was alerted. */
    public function escalate(Visit $visit): bool
    {
        if (! $visit->isOpen() || $visit->status !== 'waiting' || $visit->escalated_at) {
            return false;
        }
        $already = array_map('intval', $visit->alerted_ids ?? []);
        $backup = self::users('reception_backup')->reject(fn (User $u) => in_array($u->id, $already, true));
        $visit->escalated_at = now();
        if ($backup->isNotEmpty()) {
            $this->alert($visit, $backup, 'Still waiting at reception: ');
            $visit->log('No answer after '.self::escalateAfter().' min · '.$this->names($backup).' alerted');
        }
        $visit->save();

        return $backup->isNotEmpty();
    }

    /** "I'm coming", "Busy, 10 min" or "Pass" from someone who was alerted. */
    public function answer(Visit $visit, User $user, string $answer): void
    {
        $first = $this->first($user);
        if ($answer === 'pass') {
            $others = $this->firstLine($visit)->merge(self::users('reception_backup'))
                ->reject(fn (User $u) => $u->id === $user->id)->unique('id')->values();
            $visit->status = 'waiting';
            $visit->answered_by = null;
            $visit->eta_minutes = null;
            $visit->log("{$first} passed it on".($others->isNotEmpty() ? ' · '.$this->names($others).' alerted' : ''));
            $this->alert($visit, $others);
            $visit->save();

            return;
        }
        $coming = $answer === 'coming';
        $visit->fill([
            'status' => $coming ? 'coming' : 'busy',
            'answered_by' => $user->id,
            'answered_at' => now(),
            'eta_minutes' => $coming ? 2 : 10,
        ]);
        $visit->log($coming ? "{$first} answered: coming in 2 min" : "{$first} answered: busy, about 10 min");
        $visit->save();
    }

    /** Somebody from the team has met the visitor: the visit is done and goes on the customer's record. */
    public function met(Visit $visit, ?User $by, ?User $recordedBy = null): void
    {
        $by ??= $visit->answeredBy ?? $recordedBy;
        $reason = self::reason($visit->reason);
        $visit->fill(['status' => 'met', 'met_by' => $by?->id, 'met_at' => now()]);
        $visit->outcome = match (true) {
            $visit->reason === 'COLLECT' => 'collected',
            $reason['team'] === 'person' => 'meeting',
            default => 'seen',
        };
        $visit->log(($by ? $this->first($by) : 'The team').' met them');

        try {
            $this->record($visit, $by, $reason);
        } catch (\Throwable $e) {
            Log::warning('Front desk record failed', ['visit' => $visit->id, 'error' => $e->getMessage()]);
        }
        $visit->save();
    }

    public function left(Visit $visit): void
    {
        $visit->fill(['status' => 'left', 'left_at' => now(), 'outcome' => 'left_unseen']);
        $visit->log('Left without being seen');
        $visit->save();
        $people = User::whereIn('id', array_map('intval', $visit->alerted_ids ?? []))->get();
        Alerts::toUsers($people, 'reception', 'Visitor left unseen: '.$visit->visitor_name, 'Call them back on '.$visit->phone.'.', '/admin/visits');
    }

    /** A sales visit becomes part of the customer's record: a new enquiry for a new email, a timeline entry otherwise. */
    private function record(Visit $visit, ?User $by, array $reason): void
    {
        if ($reason['team'] !== 'sales' || ! $visit->email) {
            return;
        }
        $email = mb_strtolower($visit->email);
        $known = Enquiry::whereRaw('LOWER(email) = ?', [$email])->exists();
        if (! $known && $reason['product'] !== null) {
            $enquiry = Enquiry::create([
                'product_category' => $reason['product'],
                'name' => $visit->visitor_name,
                'email' => $email,
                'company' => $visit->company,
                'phone' => $visit->phone,
                'country' => 'Uganda',
                'message' => 'Walked in to the office ('.$reason['label'].').'.($visit->note ? ' '.$visit->note : ''),
                'assigned_to' => config('enquiries.default_team'),
                'assigned_user_id' => $by?->id,
                'lead_source' => 'walk_in',
            ]);
            $visit->enquiry_id = $enquiry->id;
            $visit->outcome = 'enquiry';
        }
        SalesActivity::create([
            'email' => $email, 'kind' => 'visit', 'outcome' => 'reached', 'user_id' => $by?->id, 'occurred_at' => $visit->checked_in_at,
            'summary' => 'Came to the office ('.$reason['label'].')'.($visit->note ? ': '.$visit->note : '.'),
        ]);
    }

    /** @param Collection<int, User> $people */
    private function alert(Visit $visit, Collection $people, string $prefix = 'Visitor at reception: '): void
    {
        if ($people->isEmpty()) {
            return;
        }
        $visit->alerted_ids = array_values(array_unique([...array_map('intval', $visit->alerted_ids ?? []), ...$people->pluck('id')->all()]));
        $who = $visit->visitor_name.($visit->company ? ' ('.$visit->company.')' : '');
        $body = self::reason($visit->reason)['label'].($visit->note ? ' · '.$visit->note : '');
        Alerts::toUsers($people, 'reception', $prefix.$who, $body, '/admin', null, ['visit_id' => $visit->id]);
    }

    private function first(User $u): string
    {
        return explode(' ', trim($u->name))[0] ?: $u->name;
    }

    /** @param Collection<int, User> $people */
    private function names(Collection $people): string
    {
        $names = $people->map(fn (User $u) => $this->first($u))->values()->all();

        return count($names) > 1 ? implode(', ', array_slice($names, 0, -1)).' and '.end($names) : ($names[0] ?? '');
    }
}
