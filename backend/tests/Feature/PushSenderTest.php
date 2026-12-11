<?php

namespace Tests\Feature;

use App\Models\PushSubscription;
use App\Models\User;
use App\Services\Alerts\PushSender;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Minishlink\WebPush\VAPID;
use Psr\Http\Client\ClientInterface;
use Tests\TestCase;

/** The real Web Push library end to end (keys, encryption, report handling), with the push service simulated. */
class PushSenderTest extends TestCase
{
    use RefreshDatabase;

    private function browserKeys(): array
    {
        $key = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        $ec = openssl_pkey_get_details($key)['ec'];
        $b64 = fn ($b) => rtrim(strtr(base64_encode($b), '+/', '-_'), '=');

        return ['p256dh' => $b64("\x04".str_pad($ec['x'], 32, "\0", STR_PAD_LEFT).str_pad($ec['y'], 32, "\0", STR_PAD_LEFT)), 'auth' => $b64(random_bytes(16))];
    }

    private function sender(array $responses, array &$requests): PushSender
    {
        $mock = new MockHandler($responses);
        $stack = HandlerStack::create($mock);
        $stack->push(function ($handler) use (&$requests) {
            return function ($request, $options) use ($handler, &$requests) {
                $requests[] = $request;

                return $handler($request, $options);
            };
        });

        return new class($stack) extends PushSender
        {
            public function __construct(private readonly HandlerStack $stack) {}

            protected function client(): ClientInterface
            {
                return new Client(['handler' => $this->stack]);
            }
        };
    }

    public function test_a_real_payload_is_encrypted_signed_and_gone_browsers_reported(): void
    {
        $vapid = VAPID::createVapidKeys();
        config(['webpush.public_key' => $vapid['publicKey'], 'webpush.private_key' => $vapid['privateKey']]);
        $user = User::create(['name' => 'Ops', 'email' => 'o@vitorra.org', 'password' => 'changeme123changeme', 'role' => 'ops']);
        $keys = $this->browserKeys();
        $live = PushSubscription::create(['user_id' => $user->id, 'endpoint' => 'https://fcm.googleapis.com/fcm/send/live', 'endpoint_hash' => hash('sha256', 'live'), 'public_key' => $keys['p256dh'], 'auth_token' => $keys['auth']]);
        $dead = PushSubscription::create(['user_id' => $user->id, 'endpoint' => 'https://fcm.googleapis.com/fcm/send/dead', 'endpoint_hash' => hash('sha256', 'dead'), 'public_key' => $keys['p256dh'], 'auth_token' => $keys['auth']]);

        $requests = [];
        $gone = $this->sender([new Response(201), new Response(410)], $requests)
            ->send([$live, $dead], ['title' => 'New enquiry', 'body' => 'Test', 'url' => '/admin/enquiries']);

        $this->assertCount(2, $requests);
        $this->assertStringStartsWith('vapid t=', $requests[0]->getHeaderLine('Authorization'));
        $this->assertSame('aes128gcm', $requests[0]->getHeaderLine('Content-Encoding'));
        $this->assertNotSame('', (string) $requests[0]->getBody());
        $this->assertSame([$dead->id], $gone);
        $this->assertNotNull($live->fresh()->last_used_at);
    }
}
