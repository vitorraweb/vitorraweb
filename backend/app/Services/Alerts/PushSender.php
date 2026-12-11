<?php

namespace App\Services\Alerts;

use App\Models\PushSubscription;
use GuzzleHttp\Client;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Psr\Http\Client\ClientInterface;

/**
 * Sends one payload to a set of browsers and reports which subscriptions are
 * gone (the browser unsubscribed or expired), so they can be removed. Kept
 * separate so tests can swap it out; nothing here may break the caller.
 */
class PushSender
{
    /** The HTTP client that talks to the browsers' push services (tests swap it). */
    protected function client(): ClientInterface
    {
        return new Client(['timeout' => (int) config('webpush.timeout', 8)]);
    }

    public function configured(): bool
    {
        return filled(config('webpush.public_key')) && filled(config('webpush.private_key'));
    }

    /**
     * @param  iterable<PushSubscription>  $subscriptions
     * @return list<int> ids of subscriptions that no longer exist
     */
    public function send(iterable $subscriptions, array $payload): array
    {
        if (! $this->configured()) {
            return [];
        }

        $gone = [];
        try {
            $push = new WebPush(['VAPID' => [
                'subject' => config('webpush.subject'),
                'publicKey' => config('webpush.public_key'),
                'privateKey' => config('webpush.private_key'),
            ]], ['TTL' => 3600, 'urgency' => 'normal'], $this->client());

            $byEndpoint = [];
            foreach ($subscriptions as $sub) {
                $byEndpoint[$sub->endpoint] = $sub;
                $push->queueNotification(Subscription::create([
                    'endpoint' => $sub->endpoint,
                    'publicKey' => $sub->public_key,
                    'authToken' => $sub->auth_token,
                    'contentEncoding' => $sub->content_encoding ?: 'aes128gcm',
                ]), json_encode($payload));
            }

            foreach ($push->flush() as $report) {
                $sub = $byEndpoint[$report->getEndpoint()] ?? null;
                if (! $sub) {
                    continue;
                }
                if ($report->isSubscriptionExpired()) {
                    $gone[] = $sub->id;
                } elseif ($report->isSuccess()) {
                    $sub->forceFill(['last_used_at' => now()])->saveQuietly();
                } else {
                    Log::info('Browser alert not delivered', ['reason' => $report->getReason()]);
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Browser alerts failed', ['error' => $e->getMessage()]);
        }

        return $gone;
    }
}
