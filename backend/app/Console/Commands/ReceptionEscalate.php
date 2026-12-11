<?php

namespace App\Console\Commands;

use App\Models\Visit;
use App\Services\Reception\FrontDesk;
use Illuminate\Console\Command;

/** Every minute: a visitor nobody has answered for the set minutes is passed to the backup (Settings → Front desk). */
class ReceptionEscalate extends Command
{
    protected $signature = 'reception:escalate';

    protected $description = 'Alert the backup for visitors at reception nobody has answered';

    public function handle(FrontDesk $desk): int
    {
        $n = 0;
        Visit::where('status', 'waiting')->whereNull('escalated_at')
            ->where('checked_in_at', '<=', now()->subMinutes(FrontDesk::escalateAfter()))
            ->where('checked_in_at', '>=', now()->subHours(12))
            ->get()->each(function (Visit $v) use ($desk, &$n) {
                $n += $desk->escalate($v) ? 1 : 0;
            });
        if ($n) {
            $this->info("Backup alerted for {$n} visitor(s).");
        }

        return self::SUCCESS;
    }
}
