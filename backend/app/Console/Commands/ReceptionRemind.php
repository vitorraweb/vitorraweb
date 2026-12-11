<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Models\VisitBooking;
use App\Services\Reception\FrontDesk;
use App\Support\Alerts;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

/** Each morning: remind every person of the visits booked with them today. */
class ReceptionRemind extends Command
{
    protected $signature = 'reception:remind';

    protected $description = "Remind staff of today's booked visits";

    public function handle(): int
    {
        $tz = config('reception.timezone');
        $today = VisitBooking::where('status', 'booked')->whereNull('reminded_at')
            ->whereBetween('starts_at', [Carbon::now($tz)->startOfDay()->utc(), Carbon::now($tz)->endOfDay()->utc()])
            ->orderBy('starts_at')->get();
        $first = FrontDesk::users('reception_first');
        foreach ($today->groupBy(fn ($b) => $b->user_id ?: 0) as $userId => $list) {
            $people = $userId ? User::whereKey($userId)->get() : $first;
            $lines = $list->map(fn ($b) => $b->starts_at->copy()->setTimezone($tz)->format('H:i').' '.$b->visitor_name.' ('.FrontDesk::reason($b->reason)['label'].')')->implode(' · ');
            Alerts::toUsers($people, 'reception', $list->count() === 1 ? 'A visit booked today' : $list->count().' visits booked today', $lines, '/admin/visits');
            VisitBooking::whereIn('id', $list->pluck('id'))->update(['reminded_at' => now()]);
        }
        $this->info("Reminded about {$today->count()} booking(s).");

        return self::SUCCESS;
    }
}
