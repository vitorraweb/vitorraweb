<?php

namespace Tests\Feature;

use App\Models\Enquiry;
use App\Models\PhoneCall;
use App\Models\SalesActivity;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** The Vitorra number end to end, driven by simulated Africa's Talking callbacks. */
class TelephonyTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test-secret-1234567890';

    private User $fet;

    private User $general;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        Http::preventStrayRequests(); // never reach the real Africa's Talking from tests
        config([
            'telephony.enabled' => true, 'telephony.username' => 'vitorra', 'telephony.api_key' => 'k',
            'telephony.number' => '+256200900100', 'telephony.callback_secret' => self::SECRET,
        ]);
        $this->fet = User::create(['name' => 'Fet Agent', 'email' => 'fet@vitorra.org', 'password' => 'changeme123changeme', 'role' => 'ops', 'permissions' => ['enquiries'], 'phone' => '0772 111222']);
        $this->general = User::create(['name' => 'Desk', 'email' => 'desk@vitorra.org', 'password' => 'changeme123changeme', 'role' => 'ops', 'permissions' => ['enquiries'], 'phone' => '+256 701 333444']);
        Setting::put(['telephony_lines' => ['FET' => [$this->fet->id], 'GENERAL' => [$this->general->id]]]);
        Carbon::setTestNow(Carbon::parse('2026-12-16 10:00', 'Africa/Kampala')); // a Wednesday morning
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function voice(array $params, string $step = ''): TestResponse
    {
        return $this->post('/api/telephony/voice/'.self::SECRET.($step ? "?step={$step}" : ''), $params + ['isActive' => '1']);
    }

    public function test_the_line_is_closed_to_strangers(): void
    {
        $this->post('/api/telephony/voice/wrong-secret', ['sessionId' => 's', 'isActive' => '1'])->assertNotFound();
        config(['telephony.enabled' => false]);
        $this->post('/api/telephony/voice/'.self::SECRET, ['sessionId' => 's', 'isActive' => '1'])->assertNotFound();
    }

    public function test_a_known_caller_hears_the_menu_and_reaches_the_fet_line(): void
    {
        Enquiry::create(['name' => 'Kampala Haulage', 'email' => 'ops@haulage.ug', 'phone' => '0779 555666', 'country' => 'Uganda', 'message' => 'Trucks', 'product_category' => 'FET']);

        $this->voice(['sessionId' => 'IN-1', 'direction' => 'Inbound', 'callerNumber' => '+256779555666'])
            ->assertOk()->assertHeader('Content-Type', 'application/xml')
            ->assertSee('<GetDigits', false)->assertSee('For Fuel Eco Tech, press 1.', false)->assertSee('step=menu', false)->assertSee('<Redirect>', false);
        $call = PhoneCall::where('session_id', 'IN-1')->sole();
        $this->assertSame('Kampala Haulage', $call->customer_name);
        $this->assertSame('ops@haulage.ug', $call->customer_email);

        $this->voice(['sessionId' => 'IN-1', 'direction' => 'Inbound', 'callerNumber' => '+256779555666', 'dtmfDigits' => '1'], 'menu')
            ->assertOk()->assertSee('phoneNumbers="+256772111222"', false)->assertSee('record="false"', false)->assertSee('callerId="+256200900100"', false);
        $this->assertSame('FET', $call->fresh()->line);
        // The FET agent sees who is ringing.
        $this->assertStringContainsString('Kampala Haulage', $this->fet->notifications()->first()->data['title']);

        // Answered for two minutes: on the customer's timeline, by the agent who picked up.
        $this->voice(['sessionId' => 'IN-1', 'isActive' => '0', 'direction' => 'Inbound', 'dialDurationInSeconds' => '120', 'durationInSeconds' => '140', 'dialDestinationNumber' => '+256772111222', 'amount' => '210.5', 'currencyCode' => 'UGX']);
        $call->refresh();
        $this->assertSame('answered', $call->status);
        $this->assertSame($this->fet->id, $call->user_id);
        $this->assertSame('UGX 210.5', $call->cost);
        $act = SalesActivity::where('email', 'ops@haulage.ug')->sole();
        $this->assertSame('reached', $act->outcome);
        $this->assertStringContainsString('Fuel Eco Tech line', $act->summary);
    }

    public function test_recording_plays_the_notice_and_records(): void
    {
        Setting::put(['telephony_record' => true]);
        $this->voice(['sessionId' => 'IN-2', 'direction' => 'Inbound', 'callerNumber' => '+256700000001']);
        $this->voice(['sessionId' => 'IN-2', 'direction' => 'Inbound', 'dtmfDigits' => '3'], 'menu')
            ->assertSee('This call may be recorded', false)->assertSee('record="true"', false)->assertSee('phoneNumbers="+256701333444"', false);
    }

    public function test_after_hours_callers_get_voicemail_and_missed_calls_reach_the_team(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-16 21:00', 'Africa/Kampala'));
        Enquiry::create(['name' => 'Grace', 'email' => 'grace@example.com', 'phone' => '+256788123123', 'country' => 'Uganda', 'message' => 'Battery', 'product_category' => 'VARTA']);

        $this->voice(['sessionId' => 'IN-3', 'direction' => 'Inbound', 'callerNumber' => '0788 123123'])->assertSee('<Record', false)->assertSee('step=voicemail', false);
        $this->voice(['sessionId' => 'IN-3', 'direction' => 'Inbound', 'recordingUrl' => 'https://voice.africastalking.com/rec/abc.mp3'], 'voicemail')->assertSee('call you back', false);
        $this->voice(['sessionId' => 'IN-3', 'isActive' => '0', 'direction' => 'Inbound', 'durationInSeconds' => '40']);

        $call = PhoneCall::where('session_id', 'IN-3')->sole();
        $this->assertSame('voicemail', $call->status);
        $this->assertSame('https://voice.africastalking.com/rec/abc.mp3', $call->recording_url);
        $this->assertNotNull($call->enquiry_id); // known customer: an enquiry to follow up
        $this->assertSame('grace@example.com', Enquiry::find($call->enquiry_id)->email);
        $this->assertSame(1, $this->fet->notifications()->where('data->category', 'calls')->count());

        // An unknown caller nobody answered: no invented email, but on the call-back list.
        Carbon::setTestNow(Carbon::parse('2026-12-16 11:00', 'Africa/Kampala'));
        $this->voice(['sessionId' => 'IN-4', 'direction' => 'Inbound', 'callerNumber' => '+256755000999']);
        $this->voice(['sessionId' => 'IN-4', 'direction' => 'Inbound', 'dtmfDigits' => '2'], 'menu');
        $this->voice(['sessionId' => 'IN-4', 'isActive' => '0', 'direction' => 'Inbound', 'dialDurationInSeconds' => '0']);
        $this->assertSame('missed', PhoneCall::where('session_id', 'IN-4')->value('status'));
        $this->assertNull(PhoneCall::where('session_id', 'IN-4')->value('enquiry_id'));

        $h = ['Authorization' => 'Bearer '.$this->general->createToken('t', ['admin'])->plainTextToken];
        $this->withHeaders($h)->getJson('/api/admin/calls?show=callback')->assertOk()->assertJsonPath('to_call_back', 2)->assertJsonCount(2, 'data');
    }

    public function test_click_to_call_rings_me_then_connects_and_clears_the_call_back(): void
    {
        PhoneCall::create(['session_id' => 'OLD', 'direction' => 'inbound', 'customer_number' => '+256755000999', 'status' => 'missed', 'started_at' => now()->subHour(), 'ended_at' => now()->subHour()]);
        Http::fake(['voice.africastalking.com/call' => Http::response(['entries' => [['status' => 'Queued', 'phoneNumber' => '+256772111222', 'sessionId' => 'OUT-1']], 'errorMessage' => 'None'])]);
        $h = ['Authorization' => 'Bearer '.$this->fet->createToken('t', ['admin'])->plainTextToken];

        $this->withHeaders($h)->postJson('/api/admin/calls/dial', ['to' => '0755 000999'])->assertOk()->assertJsonPath('message', fn ($m) => str_contains($m, 'Your phone will ring'));
        Http::assertSent(fn ($r) => $r['to'] === '+256772111222' && $r['from'] === '+256200900100' && $r->hasHeader('apiKey'));

        // I answered: connect the customer, showing the Vitorra number.
        $this->voice(['sessionId' => 'OUT-1', 'direction' => 'Outbound'])->assertSee('phoneNumbers="+256755000999"', false);
        $this->voice(['sessionId' => 'OUT-1', 'isActive' => '0', 'direction' => 'Outbound', 'dialDurationInSeconds' => '75']);
        $this->assertSame('answered', PhoneCall::where('session_id', 'OUT-1')->value('status'));
        $this->assertNotNull(PhoneCall::where('session_id', 'OLD')->value('called_back_at'));
    }

    public function test_dialling_needs_the_line_my_phone_and_a_real_number(): void
    {
        $h = ['Authorization' => 'Bearer '.$this->fet->createToken('t', ['admin'])->plainTextToken];
        $this->withHeaders($h)->postJson('/api/admin/calls/dial', ['to' => '12'])->assertUnprocessable();
        $this->fet->update(['phone' => null]);
        $this->app['auth']->forgetGuards();
        $this->withHeaders($h)->postJson('/api/admin/calls/dial', ['to' => '0755 000999'])->assertUnprocessable()->assertJsonPath('message', fn ($m) => str_contains($m, 'Profile'));
        $this->app['auth']->forgetGuards();
        config(['telephony.enabled' => false]);
        $this->withHeaders($h)->postJson('/api/admin/calls/dial', ['to' => '0755 000999'])->assertUnprocessable();
    }

    public function test_only_admins_change_the_phone_line(): void
    {
        $this->withHeaders(['Authorization' => 'Bearer '.$this->fet->createToken('t', ['admin'])->plainTextToken])->getJson('/api/admin/telephony/settings')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $admin = User::create(['name' => 'Boss', 'email' => 'boss@vitorra.org', 'password' => 'changeme123changeme', 'role' => 'admin']);
        $h = ['Authorization' => 'Bearer '.$admin->createToken('t', ['admin'])->plainTextToken];
        $this->withHeaders($h)->putJson('/api/admin/telephony/settings', [
            'routing' => ['FET' => [$this->fet->id], 'VARTA' => [$this->general->id], 'GENERAL' => []],
            'hours' => ['days' => [1, 2, 3, 4, 5], 'open' => '08:30', 'close' => '17:00'], 'record' => true,
        ])->assertOk()->assertJsonPath('data.record', true)->assertJsonPath('data.hours.open', '08:30')->assertJsonPath('data.routing.VARTA.0', $this->general->id);
        $this->withHeaders($h)->putJson('/api/admin/telephony/settings', [
            'routing' => [], 'hours' => ['days' => [1], 'open' => '18:00', 'close' => '08:00'], 'record' => false,
        ])->assertUnprocessable();
    }
}
