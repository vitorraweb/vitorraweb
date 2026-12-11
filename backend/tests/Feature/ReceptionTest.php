<?php

namespace Tests\Feature;

use App\Models\Enquiry;
use App\Models\SalesActivity;
use App\Models\Setting;
use App\Models\User;
use App\Models\Visit;
use App\Models\VisitBooking;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** The front desk end to end: check in, alert Sales, hand over to the backup, answer, close, book ahead. */
class ReceptionTest extends TestCase
{
    use RefreshDatabase;

    private User $desk;

    private User $sarah;

    private User $thurayya;

    private User $joseph;

    private User $ops;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $make = fn (string $name, string $email, array $perms, string $role = 'ops') => User::create(['name' => $name, 'email' => $email, 'password' => 'changeme123changeme', 'role' => $role, 'permissions' => $perms]);
        $this->desk = $make('Front Desk', 'desk@vitorra.org', ['reception']);
        $this->sarah = $make('Sales One', 'one@vitorra.org', ['enquiries', 'customers']);
        $this->thurayya = $make('Sales Two', 'two@vitorra.org', ['enquiries', 'customers']);
        $this->joseph = $make('Backup Three', 'three@vitorra.org', ['accounting']);
        $this->ops = $make('Ops Four', 'four@vitorra.org', ['people']);
        Setting::put([
            'reception_first' => [$this->sarah->id, $this->thurayya->id],
            'reception_backup' => [$this->joseph->id],
            'reception_operations' => [$this->ops->id],
        ]);
        Carbon::setTestNow(Carbon::parse('2026-12-16 10:00', 'Africa/Kampala')); // a Wednesday
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function as(User $u): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withHeaders(['Authorization' => 'Bearer '.$u->createToken('t', ['admin'])->plainTextToken]);
    }

    private function checkIn(array $over = []): TestResponse
    {
        return $this->as($this->desk)->postJson('/api/admin/reception/visits', $over + [
            'phone' => '0700 000123', 'name' => 'Brian Test', 'company' => 'Test Haulage', 'email' => 'brian@example.com',
            'reason' => 'FET', 'note' => 'Has 12 trucks', 'consent' => true,
        ]);
    }

    private function alerts(User $u): int
    {
        return $u->notifications()->where('data->category', 'reception')->count();
    }

    public function test_check_in_alerts_the_first_line_and_the_backup_after_the_wait(): void
    {
        $id = $this->checkIn()->assertCreated()->assertJsonPath('data.status_line', 'Waiting for an answer')->json('data.id');
        $this->assertSame(1, $this->alerts($this->sarah));
        $this->assertSame(1, $this->alerts($this->thurayya));
        $this->assertSame(0, $this->alerts($this->joseph));
        $this->assertSame('+256700000123', Visit::find($id)->phone);

        // Two minutes: too early for the backup.
        Carbon::setTestNow(now()->addMinutes(2));
        $this->artisan('reception:escalate')->assertSuccessful();
        $this->assertSame(0, $this->alerts($this->joseph));

        Carbon::setTestNow(now()->addMinutes(2));
        $this->artisan('reception:escalate')->assertSuccessful();
        $this->assertSame(1, $this->alerts($this->joseph));
        $this->artisan('reception:escalate'); // only once
        $this->assertSame(1, $this->alerts($this->joseph));

        $this->as($this->desk)->getJson("/api/admin/reception/visits/{$id}")->assertOk()
            ->assertJsonPath('data.status_line', 'No answer · backup alerted')
            ->assertJsonPath('data.events.0.text', fn ($t) => str_contains($t, 'Backup alerted'));
    }

    public function test_sales_answers_and_reception_knows_what_to_say(): void
    {
        $id = $this->checkIn()->json('data.id');
        $this->as($this->sarah)->getJson('/api/admin/reception/mine')->assertOk()->assertJsonCount(1, 'data');
        $this->as($this->joseph)->getJson('/api/admin/reception/mine')->assertOk()->assertJsonCount(0, 'data');

        $this->as($this->sarah)->postJson("/api/admin/reception/visits/{$id}/answer", ['answer' => 'coming'])->assertOk()
            ->assertJsonPath('data.status_line', 'Sales is coming')
            ->assertJsonPath('data.say', 'Sales is coming, in about 2 minutes.');
        // Answered: no hand-over to the backup.
        Carbon::setTestNow(now()->addMinutes(5));
        $this->artisan('reception:escalate');
        $this->assertSame(0, $this->alerts($this->joseph));

        // Someone who was never asked cannot answer.
        $this->as($this->joseph)->postJson("/api/admin/reception/visits/{$id}/answer", ['answer' => 'coming'])->assertForbidden();
    }

    public function test_met_puts_a_new_customer_on_record_as_a_walk_in_enquiry(): void
    {
        $id = $this->checkIn()->json('data.id');
        $this->as($this->sarah)->postJson("/api/admin/reception/visits/{$id}/met-by-me")->assertOk()
            ->assertJsonPath('data.status', 'met')->assertJsonPath('data.outcome_label', 'Enquiry taken');
        $enquiry = Enquiry::where('email', 'brian@example.com')->sole();
        $this->assertSame('walk_in', $enquiry->lead_source);
        $this->assertSame('FET', $enquiry->product_category);
        $this->assertSame($this->sarah->id, $enquiry->assigned_user_id);
        $this->assertSame('visit', SalesActivity::where('email', 'brian@example.com')->sole()->kind);

        // A second visit by a known customer goes on the timeline, not a new enquiry.
        Carbon::setTestNow(now()->addDay());
        $id2 = $this->checkIn()->json('data.id');
        $this->as($this->desk)->postJson("/api/admin/reception/visits/{$id2}/met", ['by' => $this->thurayya->id])->assertOk()->assertJsonPath('data.outcome_label', 'Seen');
        $this->assertSame(1, Enquiry::where('email', 'brian@example.com')->count());
        $this->assertSame(2, SalesActivity::where('email', 'brian@example.com')->count());
    }

    public function test_left_unseen_tells_the_people_who_were_alerted(): void
    {
        $id = $this->checkIn()->json('data.id');
        $this->as($this->desk)->postJson("/api/admin/reception/visits/{$id}/left")->assertOk()->assertJsonPath('data.outcome_label', 'Left unseen');
        $this->assertSame(2, $this->alerts($this->sarah));
        $this->as($this->desk)->postJson("/api/admin/reception/visits/{$id}/left")->assertUnprocessable();
    }

    public function test_meetings_alert_the_person_and_interviews_alert_operations(): void
    {
        $this->checkIn(['reason' => 'MEETING'])->assertUnprocessable()->assertJsonValidationErrors('staff_id');
        $this->checkIn(['reason' => 'MEETING', 'staff_id' => $this->joseph->id, 'phone' => '0700 000124'])->assertCreated();
        $this->assertSame(1, $this->alerts($this->joseph));
        $this->assertSame(0, $this->alerts($this->sarah));

        $this->checkIn(['reason' => 'INTERVIEW', 'phone' => '0700 000125'])->assertCreated();
        $this->assertSame(1, $this->alerts($this->ops));
        $this->assertSame(0, $this->alerts($this->sarah));
    }

    public function test_two_tablets_checking_in_the_same_visitor_make_one_visit(): void
    {
        $a = $this->checkIn()->json('data.id');
        $b = $this->checkIn()->assertOk()->json('data.id');
        $this->assertSame($a, $b);
        $this->assertSame(1, Visit::count());
    }

    public function test_the_receptionist_only_reaches_the_front_desk(): void
    {
        $this->checkIn(['consent' => false])->assertUnprocessable()->assertJsonValidationErrors('consent');
        $this->as($this->desk)->getJson('/api/admin/products')->assertForbidden();
        $this->as($this->desk)->getJson('/api/admin/accounting/quotations')->assertForbidden();
        $this->as($this->desk)->getJson('/api/admin/accounting/accounts')->assertForbidden();
        $this->as($this->desk)->getJson('/api/admin/reception/settings')->assertForbidden();
        $this->as($this->sarah)->postJson('/api/admin/reception/visits', [])->assertForbidden(); // Sales cannot use the tablet routes
    }

    public function test_the_lookup_greets_a_returning_customer_without_prices(): void
    {
        Enquiry::create(['name' => 'Brian Test', 'email' => 'brian@example.com', 'company' => 'Test Haulage', 'phone' => '+256700000123', 'country' => 'Uganda', 'message' => 'Trucks', 'product_category' => 'FET']);
        $this->as($this->desk)->getJson('/api/admin/reception/lookup?phone=0700000123')->assertOk()
            ->assertJsonPath('data.name', 'Brian Test')->assertJsonPath('data.company', 'Test Haulage')
            ->assertJsonPath('data.history.0.text', 'Asked about Fuel Eco Tech');
        $this->as($this->desk)->getJson('/api/admin/reception/lookup?phone=0700000999')->assertOk()->assertJsonPath('data', null);
    }

    public function test_booking_ahead_then_arriving(): void
    {
        $slots = $this->as($this->desk)->getJson('/api/admin/reception/slots?date=2026-12-21&user_id='.$this->sarah->id)->assertOk()->json('data');
        $this->assertSame('09:00', $slots[0]['time']);
        $this->assertTrue(collect($slots)->every('free'));
        $this->as($this->desk)->getJson('/api/admin/reception/slots?date=2026-12-20')->assertJsonCount(0, 'data'); // Sunday
        $this->as($this->desk)->getJson('/api/admin/reception/slots?date=2026-12-19')->assertJsonPath('data', fn ($s) => end($s)['time'] === '12:30'); // Saturday closes 13:00

        $book = fn (string $phone) => $this->as($this->desk)->postJson('/api/admin/reception/bookings', [
            'phone' => $phone, 'name' => 'Agnes Test', 'reason' => 'FET', 'user_id' => $this->sarah->id, 'date' => '2026-12-21', 'time' => '10:00',
        ]);
        $id = $book('0700 000145')->assertCreated()->assertJsonPath('data.with', 'Sales One')->json('data.id');
        $this->assertSame(1, $this->alerts($this->sarah));
        $book('0700 000146')->assertUnprocessable()->assertJsonValidationErrors('time'); // taken

        // Morning of the visit: a reminder, once.
        Carbon::setTestNow(Carbon::parse('2026-12-21 07:30', 'Africa/Kampala'));
        $this->artisan('reception:remind')->assertSuccessful();
        $this->artisan('reception:remind')->assertSuccessful();
        $this->assertSame(2, $this->alerts($this->sarah));
        $this->as($this->desk)->getJson('/api/admin/reception/today')->assertOk()->assertJsonCount(1, 'booked');

        // Arrived: checked in for Sarah, who is alerted directly.
        $this->checkIn(['phone' => '0700 000145', 'name' => 'Agnes Test', 'booking_id' => $id, 'staff_id' => $this->sarah->id])->assertCreated();
        $this->assertSame('arrived', VisitBooking::find($id)->status);
        $this->assertSame(3, $this->alerts($this->sarah));
        $this->assertSame(0, $this->alerts($this->thurayya));
    }

    public function test_the_answer_buttons_on_a_phone_alert_are_signed_for_one_person(): void
    {
        $id = $this->checkIn()->json('data.id');
        $this->postJson("/api/reception/answer/{$id}/{$this->sarah->id}/coming")->assertForbidden(); // unsigned
        $url = URL::temporarySignedRoute('reception.answer', now()->addMinutes(30), ['visit' => $id, 'user' => $this->sarah->id, 'answer' => 'coming']);
        $this->postJson($url)->assertOk();
        $this->assertSame('coming', Visit::find($id)->status);
        $url = URL::temporarySignedRoute('reception.answer', now()->addMinutes(30), ['visit' => $id, 'user' => $this->joseph->id, 'answer' => 'busy']);
        $this->postJson($url)->assertForbidden(); // Joseph was never asked
    }

    public function test_the_phone_alert_carries_answer_buttons_for_that_person(): void
    {
        $sent = new class extends \App\Services\Alerts\PushSender
        {
            public array $calls = [];

            public function configured(): bool
            {
                return true;
            }

            public function send(iterable $subscriptions, array $payload): array
            {
                $this->calls[] = $payload;

                return [];
            }
        };
        $this->app->instance(\App\Services\Alerts\PushSender::class, $sent);
        $this->sarah->pushSubscriptions()->create(['endpoint' => 'https://push.example.com/s', 'endpoint_hash' => hash('sha256', 'https://push.example.com/s'), 'public_key' => 'k', 'auth_token' => 'a']);

        $id = $this->checkIn()->json('data.id');
        $this->app->terminate(); // deferred browser delivery runs after the response
        $payload = collect($sent->calls)->firstWhere('tag', "visit-{$id}");
        $this->assertNotNull($payload);
        $this->assertSame(['coming', 'busy'], array_column($payload['actions'], 'action'));
        $this->assertStringContainsString("/api/reception/answer/{$id}/{$this->sarah->id}/coming", $payload['actions'][0]['post']);
        $this->assertStringContainsString('signature=', $payload['actions'][0]['post']);
    }

    public function test_only_admins_set_who_is_alerted(): void
    {
        $admin = User::create(['name' => 'Boss', 'email' => 'boss@vitorra.org', 'password' => 'changeme123changeme', 'role' => 'admin']);
        $this->as($this->sarah)->getJson('/api/admin/reception/settings')->assertForbidden();
        $this->as($admin)->putJson('/api/admin/reception/settings', [
            'first' => [$this->thurayya->id], 'backup' => [$this->sarah->id, $this->joseph->id], 'operations' => [], 'escalate_minutes' => 5,
        ])->assertOk()->assertJsonPath('data.escalate_minutes', 5)->assertJsonPath('data.backup.1', $this->joseph->id);
        $this->as($admin)->putJson('/api/admin/reception/settings', ['escalate_minutes' => 0])->assertUnprocessable();
    }
}
