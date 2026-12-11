<?php

namespace App\Support;

use App\Models\User;
use App\Notifications\ConsoleAlert;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/**
 * Console alerts: who hears about what. Each kind of event has a category
 * (people can switch its browser alerts off) and belongs to an app (for the
 * counts on the console's left rail). Recipients are the staff who can open
 * the module the event lives in; the person who caused it is left out.
 * Alerts never break the action that raised them.
 */
class Alerts
{
    /** category => [label shown in Profile, the console app it counts towards] */
    public const CATEGORIES = [
        'leads' => ['New enquiries and leads', 'sales'],
        'calls' => ['Phone calls: incoming, missed and voicemail', 'sales'],
        'reception' => ['Visitors at reception and visits booked with you', 'sales'],
        'sales' => ['Enquiries assigned to you and customer replies', 'sales'],
        'orders' => ['Orders and payments', 'orders'],
        'approvals' => ['Money waiting for your approval', 'accounting'],
        'leave' => ['Leave waiting for your signature', 'people'],
        'hiring' => ['Job applications', 'people'],
        'tasks' => ['Tasks assigned to you', 'operations'],
        'suppliers' => ['Supplier applications', 'operations'],
        'screen' => ['Street screen advert bookings', 'operations'],
    ];

    /** Alert every active staff member who can open any of these modules. */
    public static function toModule(string|array $modules, string $category, string $title, string $body, string $url, ?int $exceptUserId = null): void
    {
        $modules = (array) $modules;
        self::send(
            self::staff()->filter(fn (User $u) => collect($modules)->contains(fn ($m) => $u->canModule($m))),
            $category, $title, $body, $url, $exceptUserId,
        );
    }

    /** Alert particular people. @param iterable<User> $users */
    public static function toUsers(iterable $users, string $category, string $title, string $body, string $url, ?int $exceptUserId = null, array $extra = []): void
    {
        self::send(collect($users)->filter(), $category, $title, $body, $url, $exceptUserId, $extra);
    }

    public static function wantsPush(User $user, string $category): bool
    {
        return ($user->alert_prefs[$category] ?? true) !== false;
    }

    /** @return Collection<int, User> */
    private static function staff(): Collection
    {
        return User::whereIn('role', ['admin', 'ops'])->get();
    }

    private static function send(Collection $users, string $category, string $title, string $body, string $url, ?int $exceptUserId, array $extra = []): void
    {
        $users = $users->reject(fn (User $u) => $exceptUserId && $u->id === $exceptUserId)->unique('id')->values();
        if ($users->isEmpty()) {
            return;
        }
        try {
            $app = self::CATEGORIES[$category][1] ?? 'sales';
            Notification::send($users, new ConsoleAlert($category, $title, Str::limit($body, 160), $url, $app, $extra));
        } catch (\Throwable $e) {
            Log::warning('Console alert failed', ['category' => $category, 'error' => $e->getMessage()]);
        }
    }
}
