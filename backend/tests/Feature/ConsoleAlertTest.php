<?php

namespace Tests\Feature;

use App\Models\PushSubscription;
use App\Models\User;
use App\Notifications\ConsoleAlert;
use App\Services\Alerts\PushSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class ConsoleAlertTest extends TestCase
{
    use RefreshDatabase;

    /** A sender that records instead of contacting browsers. */
    private object $sent;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->sent = new class extends PushSender
        {
            public array $calls = [];

            public array $gone = [];

            public function configured(): bool
            {
                return true;
            }

            public function send(iterable $subscriptions, array $payload): array
            {
                $this->calls[] = ['endpoints' => collect($subscriptions)->pluck('endpoint')->all(), 'payload' => $payload];

                return $this->gone;
            }
        };
        $this->app->instance(PushSender::class, $this->sent);
    }

    private function staff(string $role = 'ops', ?array $perms = null): User
    {
        return User::create(['name' => ucfirst($role).' '.uniqid(), 'email' => uniqid().'@vitorra.org', 'password' => 'changeme123changeme', 'role' => $role, 'permissions' => $perms]);
    }

    private function headers(User $u): array
    {
        return ['Authorization' => 'Bearer '.$u->createToken('t', ['admin', 'staff'])->plainTextToken];
    }

    private function subscribe(User $u, string $endpoint = 'https://push.example.com/abc'): void
    {
        $this->withHeaders($this->headers($u))->postJson('/api/alerts/subscribe', [
            'endpoint' => $endpoint, 'keys' => ['p256dh' => 'BPkey', 'auth' => 'authkey'],
        ])->assertCreated();
        $this->app['auth']->forgetGuards();
    }

    private function enquiry(): void
    {
        $this->postJson('/api/enquiries', [
            'product_category' => 'FET', 'name' => 'Kampala Haulage', 'email' => 'k@example.com', 'country' => 'Uganda', 'message' => 'Price for 10 trucks',
        ])->assertCreated();
    }

    public function test_a_new_enquiry_alerts_the_people_who_handle_enquiries_only(): void
    {
        $sales = $this->staff('ops', ['enquiries']);
        $finance = $this->staff('ops', ['accounting']);
        $admin = $this->staff('admin');

        $this->enquiry();

        $this->assertSame(1, $sales->notifications()->count());
        $this->assertSame(1, $admin->notifications()->count());
        $this->assertSame(0, $finance->notifications()->count());
        $data = $sales->notifications()->first()->data;
        $this->assertSame('leads', $data['category']);
        $this->assertSame('sales', $data['app']);
        $this->assertSame('/admin/enquiries', $data['url']);
        $this->assertStringContainsString('Kampala Haulage', $data['title']);
    }

    public function test_browser_alerts_go_to_subscribed_browsers_unless_switched_off(): void
    {
        $on = $this->staff('ops', ['enquiries']);
        $off = $this->staff('ops', ['enquiries']);
        $this->subscribe($on, 'https://push.example.com/on');
        $this->subscribe($off, 'https://push.example.com/off');
        $this->withHeaders($this->headers($off))->putJson('/api/alerts/prefs', ['prefs' => ['leads' => false]])->assertOk()
            ->assertJsonPath('data.categories.0.key', 'leads')->assertJsonPath('data.categories.0.on', false);
        $this->app['auth']->forgetGuards();

        $this->enquiry();

        $endpoints = collect($this->sent->calls)->flatMap(fn ($c) => $c['endpoints'])->all();
        $this->assertContains('https://push.example.com/on', $endpoints);
        $this->assertNotContains('https://push.example.com/off', $endpoints);
        $this->assertSame('/admin/enquiries', $this->sent->calls[0]['payload']['url']);
        // Still in the console for both: only the browser alert is switched off.
        $this->assertSame(1, $off->notifications()->count());
    }

    public function test_gone_browsers_are_removed(): void
    {
        $u = $this->staff('ops', ['enquiries']);
        $this->subscribe($u);
        $this->sent->gone = [PushSubscription::first()->id];

        $this->enquiry();

        $this->assertSame(0, PushSubscription::count());
    }

    public function test_counts_per_app_and_staff_only_routes(): void
    {
        $u = $this->staff('ops', ['enquiries']);
        $this->enquiry();
        $this->withHeaders($this->headers($u))->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('unread_count', 1)->assertJsonPath('by_app.sales', 1);
        $this->app['auth']->forgetGuards();

        $customer = User::create(['name' => 'Cust', 'email' => 'c@example.com', 'password' => 'changeme123changeme', 'role' => 'customer']);
        $this->withHeader('Authorization', 'Bearer '.$customer->createToken('t', ['customer'])->plainTextToken)
            ->postJson('/api/alerts/subscribe', ['endpoint' => 'https://push.example.com/x', 'keys' => ['p256dh' => 'a', 'auth' => 'b']])
            ->assertForbidden();
    }

    public function test_a_task_alerts_the_assignee_not_the_creator(): void
    {
        Notification::fake();
        $boss = $this->staff('admin');
        $worker = $this->staff('ops', ['tasks']);

        $this->withHeaders($this->headers($boss))->postJson('/api/admin/tasks', ['title' => 'Count FET stock', 'assigned_to' => $worker->id, 'department' => 'operations'])
            ->assertCreated();

        Notification::assertSentTo($worker, ConsoleAlert::class, fn ($n) => $n->toArray($worker)['category'] === 'tasks');
        Notification::assertNotSentTo($boss, ConsoleAlert::class);
    }

    public function test_insecure_subscription_endpoints_are_refused(): void
    {
        $u = $this->staff('ops', ['enquiries']);
        $this->withHeaders($this->headers($u))->postJson('/api/alerts/subscribe', ['endpoint' => 'http://push.example.com/x', 'keys' => ['p256dh' => 'a', 'auth' => 'b']])
            ->assertUnprocessable();
    }
}
