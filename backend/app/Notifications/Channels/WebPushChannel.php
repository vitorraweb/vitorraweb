<?php

namespace App\Notifications\Channels;

use App\Models\PushSubscription;
use App\Models\User;
use App\Services\Alerts\PushSender;
use App\Support\Alerts;
use Illuminate\Notifications\Notification;

/**
 * Delivers any console notification to the person's browsers as well, unless
 * they switched that kind of alert off. Runs after the response is sent
 * (defer), so the customer or colleague who triggered it never waits on it.
 */
class WebPushChannel
{
    public function __construct(private readonly PushSender $sender) {}

    public function send(object $notifiable, Notification $notification): void
    {
        if (! $notifiable instanceof User || ! $this->sender->configured()) {
            return;
        }
        $data = method_exists($notification, 'toArray') ? $notification->toArray($notifiable) : [];
        $category = (string) ($data['category'] ?? 'sales');
        if (! Alerts::wantsPush($notifiable, $category)) {
            return;
        }
        $subs = $notifiable->pushSubscriptions()->get();
        if ($subs->isEmpty()) {
            return;
        }
        $payload = [
            'title' => (string) ($data['title'] ?? 'Vitorra'),
            'body' => (string) ($data['body'] ?? ''),
            'url' => (string) ($data['url'] ?? '/admin'),
            'tag' => $category.'-'.($notification->id ?? uniqid()),
        ];

        $sender = $this->sender;
        defer(function () use ($sender, $subs, $payload) {
            $gone = $sender->send($subs, $payload);
            if ($gone) {
                PushSubscription::whereIn('id', $gone)->delete();
            }
        });
    }
}
