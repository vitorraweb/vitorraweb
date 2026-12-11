<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// ── Automated database + media backups (spatie/laravel-backup) ─────────────
// Requires the host scheduler to call `php artisan schedule:run` every minute
// (one cPanel cron line — see the ops runbook). Times are server local time.
Schedule::command('backup:clean')->daily()->at('01:00')
    ->onFailure(fn () => logger()->error('Scheduled backup:clean failed'));

Schedule::command('backup:run')->daily()->at('01:30')
    ->onFailure(fn () => logger()->error('Scheduled backup:run failed'));

// Emails the team if the most recent backup is missing or too old/large.
Schedule::command('backup:monitor')->daily()->at('02:00');

// Personalised "what needs attention today" email for each staff member.
Schedule::command('digest:send')->dailyAt('07:00')
    ->onFailure(fn () => logger()->error('Scheduled digest:send failed'));

// Remind active staff ~3 days before each Uganda public holiday.
Schedule::command('holidays:notify --days=3')->dailyAt('08:00')
    ->onFailure(fn () => logger()->error('Scheduled holidays:notify failed'));

// Keep public holidays current (this year + next) from Nager.Date — free, no key.
Schedule::command('holidays:sync')->monthlyOn(1, '03:00')
    ->onFailure(fn () => logger()->error('Scheduled holidays:sync failed'));

// Enforce the 6-month candidate-data retention policy for job applications.
Schedule::command('applications:purge')->dailyAt('02:30')
    ->onFailure(fn () => logger()->error('Scheduled applications:purge failed'));

// Chase overdue, unpaid customer invoices (at most once every 3 days each).
Schedule::command('invoices:remind')->dailyAt('09:00')
    ->onFailure(fn () => logger()->error('Scheduled invoices:remind failed'));

// Generate this month's recurring draft transactions (rent, salaries, subscriptions).
Schedule::command('finance:recurring')->dailyAt('06:00')
    ->onFailure(fn () => logger()->error('Scheduled finance:recurring failed'));

// CEO business summary — full previous month on the 1st, plus a weekly snapshot.
Schedule::command('executive:report --period=last_month')->monthlyOn(1, '07:30')
    ->onFailure(fn () => logger()->error('Scheduled monthly executive:report failed'));
Schedule::command('executive:report --period=week')->weeklyOn(1, '07:30')
    ->onFailure(fn () => logger()->error('Scheduled weekly executive:report failed'));

// FET customers' monthly measured-savings digest (+ nudge to log overdue readings).
Schedule::command('fet:digest')->monthlyOn(1, '08:30')
    ->onFailure(fn () => logger()->error('Scheduled fet:digest failed'));

// Prospect outreach campaigns go out in batches so a large list never times out
// a request or trips the mail provider's rate limit. No-op when nothing is queued.
Schedule::command('campaigns:send')->everyMinute()->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled campaigns:send failed'));

// Chase enquiries nobody has replied to, then escalate the ones still sitting
// there. Hourly; the command decides for itself whether it is inside the
// working-hours window, so an enquiry arriving on Friday night is chased on
// Monday morning rather than at 2am.
Schedule::command('enquiries:chase')->hourly()->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled enquiries:chase failed'));


// Google Ads → console: spend, campaigns, search terms, click → campaign
// matching, and won enquiries reported back as conversions. Hourly over the
// last 3 days; nightly over 30 because Google keeps restating recent days as
// late conversions arrive. A no-op until Google Ads is connected.
Schedule::command('google-ads:sync --days=3')->hourlyAt(20)->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled google-ads:sync failed'));
Schedule::command('google-ads:sync --days=30')->dailyAt('03:40')->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled nightly google-ads:sync failed'));

// Decision engine: re-score every prospect from the latest opens, clicks,
// replies and pipeline changes, so Marketing's focus list stays current.
Schedule::command('leads:score')->hourlyAt(35)->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled leads:score failed'));

// Finance receipt inbox: AI-read newly scanned receipts so the person
// scanning never waits on it. A no-op when nothing is waiting or no key is set.
Schedule::command('receipts:read')->everyMinute()->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled receipts:read failed'));

// Teams channel notifications: retry anything due (bounded by
// teams.max_attempts). A no-op without TEAMS_WORKFLOW_WEBHOOK_URL.
Schedule::command('teams:deliver')->everyMinute()->withoutOverlapping()
    ->onFailure(fn () => logger()->error('Scheduled teams:deliver failed'));

// Street screen: log downtime during on-air hours and alert Operations if it stays down.
Schedule::command('screen:watch')->everyMinute()->withoutOverlapping();

// Website orders left unpaid: one reminder email per order, 1–24 hours later.
Schedule::command('orders:remind-unpaid')->everyFifteenMinutes()->withoutOverlapping();

// Front desk: pass an unanswered visitor to the backup; remind staff of today's bookings.
Schedule::command('reception:escalate')->everyMinute()->withoutOverlapping();
Schedule::command('reception:remind')->timezone('Africa/Kampala')->dailyAt('07:30');
