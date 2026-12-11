<?php

namespace App\Notifications;

use App\Notifications\Channels\WebPushChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/**
 * One alert for the console: saved for the bell and the rail counts, and sent
 * to the person's browsers (WebPushChannel). Built by App\Support\Alerts.
 * Not queued: production has no queue worker; browser delivery is deferred.
 */
class ConsoleAlert extends Notification
{
    use Queueable;

    public function __construct(
        private readonly string $category,
        private readonly string $title,
        private readonly string $body,
        private readonly string $url,
        private readonly string $app,
        private readonly array $extra = [],
    ) {}

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['database', WebPushChannel::class];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return ['category' => $this->category, 'app' => $this->app, 'title' => $this->title, 'body' => $this->body, 'url' => $this->url, ...$this->extra];
    }
}
