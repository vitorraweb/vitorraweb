<?php

namespace Tests\Feature;

use App\Mail\FaceIdAdded;
use App\Models\Passkey;
use App\Models\User;
use App\Services\Auth\Passkeys;
use App\Services\TwoFactorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use PragmaRX\Google2FA\Google2FA;
use Tests\Support\VirtualPasskey;
use Tests\TestCase;

/** Face ID sign-in for the console, driven by a simulated phone passkey. */
class PasskeyTest extends TestCase
{
    use RefreshDatabase;

    private User $sales;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['passkeys.rp_id' => 'vitorra.org', 'passkeys.origins' => ['https://vitorra.org', 'https://www.vitorra.org']]);
        $this->sales = User::create(['name' => 'Sales One', 'email' => 'one@vitorra.org', 'password' => 'a-long-password-123', 'role' => 'ops', 'permissions' => ['enquiries']]);
    }

    private function as(User $u): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withHeaders(['Authorization' => 'Bearer '.$u->createToken('t', ['admin'])->plainTextToken]);
    }

    private function enrol(VirtualPasskey $phone, ?User $user = null): TestResponse
    {
        $user ??= $this->sales;
        $opts = $this->as($user)->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123'])->assertOk()->json('data');
        $this->assertSame('vitorra.org', $opts['options']['rp']['id']);
        $this->assertSame('required', $opts['options']['authenticatorSelection']['userVerification']);

        return $this->as($user)->postJson('/api/auth/passkeys', ['ticket' => $opts['ticket'], 'credential' => $phone->create($opts['options']), 'name' => 'iPhone']);
    }

    private function signIn(VirtualPasskey $phone, ?User $user = null, ?string $origin = null): TestResponse
    {
        $this->app['auth']->forgetGuards();
        $opts = $this->flushHeaders()->postJson('/api/auth/passkey/options')->assertOk()->json('data');

        return $this->postJson('/api/auth/passkey/login', [
            'ticket' => $opts['ticket'], 'scope' => 'admin',
            'credential' => $phone->get($opts['options'], Passkeys::userHandle($user ?? $this->sales), $origin),
        ]);
    }

    public function test_set_up_face_id_then_sign_in_without_password_or_code(): void
    {
        $phone = new VirtualPasskey;
        $this->enrol($phone)->assertCreated()->assertJsonPath('data.name', 'iPhone');
        $this->assertSame(1, $this->sales->passkeys()->count());

        // Even with the 6-digit code switched on, Face ID is enough.
        $this->sales->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();

        $res = $this->signIn($phone)->assertOk();
        $this->assertNotEmpty($res->json('data.token'));
        $this->assertSame('one@vitorra.org', $res->json('data.user.email'));
        $this->assertNotNull($res->json('data.expires_at')); // the same 8-hour staff session
        $this->assertNotNull(Passkey::first()->last_used_at);

        // The token opens the console.
        $this->app['auth']->forgetGuards();
        $this->withHeaders(['Authorization' => 'Bearer '.$res->json('data.token')])->getJson('/api/auth/me')->assertOk();
        // A second sign-in moves the counter on (cloned-key protection stays on).
        $this->signIn($phone)->assertOk();
    }

    public function test_setting_up_needs_the_password(): void
    {
        $this->as($this->sales)->postJson('/api/auth/passkeys/options', ['password' => 'wrong'])->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123'])->assertUnauthorized(); // not signed in
    }

    public function test_a_challenge_works_once_and_only_from_vitorra(): void
    {
        $phone = new VirtualPasskey;
        $this->enrol($phone)->assertCreated();

        // Answer signed for another website: refused.
        $this->signIn($phone, null, 'https://evil.example')->assertUnprocessable()->assertJsonPath('code', 'passkey_failed');

        // Replaying a used ticket: refused.
        $opts = $this->postJson('/api/auth/passkey/options')->json('data');
        $answer = $phone->get($opts['options'], Passkeys::userHandle($this->sales));
        $this->postJson('/api/auth/passkey/login', ['ticket' => $opts['ticket'], 'credential' => $answer])->assertOk();
        $this->postJson('/api/auth/passkey/login', ['ticket' => $opts['ticket'], 'credential' => $answer])->assertUnprocessable();
    }

    public function test_a_phone_that_was_never_set_up_or_was_removed_cannot_sign_in(): void
    {
        $this->signIn(new VirtualPasskey)->assertUnprocessable();

        $phone = new VirtualPasskey;
        $id = $this->enrol($phone)->json('data.id');
        $this->as($this->sales)->getJson('/api/auth/passkeys')->assertOk()->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.record');
        $this->as($this->sales)->deleteJson("/api/auth/passkeys/{$id}")->assertOk();
        $this->signIn($phone)->assertUnprocessable();
    }

    public function test_someone_elses_device_cannot_be_removed_and_a_password_reset_removes_all(): void
    {
        $other = User::create(['name' => 'Other', 'email' => 'other@vitorra.org', 'password' => 'a-long-password-123', 'role' => 'ops']);
        $id = $this->enrol(new VirtualPasskey)->json('data.id');
        $this->as($other)->deleteJson("/api/auth/passkeys/{$id}")->assertNotFound();

        $admin = User::create(['name' => 'Boss', 'email' => 'boss@vitorra.org', 'password' => 'a-long-password-123', 'role' => 'admin']);
        $this->as($admin)->postJson("/api/admin/users/{$this->sales->id}/password", ['password' => 'Another-long-pass-99'])->assertOk();
        $this->assertSame(0, $this->sales->passkeys()->count());
    }

    public function test_a_closed_account_cannot_sign_in_with_face_id(): void
    {
        $phone = new VirtualPasskey;
        $this->enrol($phone)->assertCreated();
        $this->sales->forceFill(['staff_status' => 'left'])->save();
        $this->signIn($phone)->assertForbidden();
    }

    public function test_with_the_code_on_setting_up_needs_the_code_and_sends_a_notice(): void
    {
        $tfa = app(TwoFactorService::class);
        $secret = 'JBSWY3DPEHPK3PXP';
        $this->sales->forceFill(['two_factor_secret' => $secret, 'two_factor_confirmed_at' => now()])->save();

        $this->as($this->sales)->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123'])
            ->assertUnprocessable()->assertJsonPath('code', 'two_factor_required');
        $this->as($this->sales)->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123', 'code' => '000000'])
            ->assertUnprocessable()->assertJsonValidationErrors('code');

        $code = (new Google2FA)->getCurrentOtp($secret);
        $opts = $this->as($this->sales)->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123', 'code' => $code])->assertOk()->json('data');
        $this->as($this->sales)->postJson('/api/auth/passkeys', ['ticket' => $opts['ticket'], 'credential' => (new VirtualPasskey)->create($opts['options']), 'name' => 'iPhone'])->assertCreated();
        Mail::assertSent(FaceIdAdded::class, fn ($m) => $m->hasTo('one@vitorra.org'));
    }

    public function test_a_staff_portal_token_cannot_add_face_id(): void
    {
        $this->app['auth']->forgetGuards();
        $this->withHeaders(['Authorization' => 'Bearer '.$this->sales->createToken('t', ['staff'])->plainTextToken])
            ->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123'])->assertForbidden();
    }

    public function test_changing_my_own_password_removes_face_id(): void
    {
        $this->enrol(new VirtualPasskey)->assertCreated();
        $this->as($this->sales)->postJson('/api/auth/password', ['current_password' => 'a-long-password-123', 'password' => 'Another-long-pass-99', 'password_confirmation' => 'Another-long-pass-99'])->assertOk();
        $this->assertSame(0, $this->sales->passkeys()->count());
    }

    public function test_the_same_device_twice_is_a_plain_message(): void
    {
        $phone = new VirtualPasskey;
        $this->enrol($phone)->assertCreated();
        $this->enrol($phone)->assertUnprocessable()->assertJsonPath('message', 'Face ID is already set up on this device.');
    }

    public function test_set_up_without_face_id_is_refused(): void
    {
        $opts = $this->as($this->sales)->postJson('/api/auth/passkeys/options', ['password' => 'a-long-password-123'])->json('data');
        $this->as($this->sales)->postJson('/api/auth/passkeys', ['ticket' => $opts['ticket'], 'credential' => (new VirtualPasskey)->create($opts['options'], null, false)])
            ->assertUnprocessable();
        $this->assertSame(0, $this->sales->passkeys()->count());
    }
}
