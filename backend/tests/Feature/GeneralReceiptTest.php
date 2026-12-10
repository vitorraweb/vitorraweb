<?php

namespace Tests\Feature;

use App\Models\GeneralReceipt;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class GeneralReceiptTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/admin/accounting/general-receipts';

    private function headers(array $perms = []): array
    {
        $u = User::create(['name' => 'Daniel', 'email' => 'd-'.uniqid().'@vitorra.org', 'password' => 'changeme123changeme',
            'role' => $perms ? 'ops' : 'admin', 'permissions' => $perms ?: null]);

        return ['Authorization' => 'Bearer '.$u->createToken('t', ['admin'])->plainTextToken];
    }

    private function payload(array $over = []): array
    {
        return $over + [
            'received_from' => 'Kampala Haulage Ltd', 'contact' => '+256 700 000 000', 'amount' => 1891000,
            'payment_for' => 'FET-PRO-FI device, installed', 'business' => 'Fuel Eco Tech', 'payment_type' => 'Full payment',
            'payment_method' => 'Mobile Money', 'payment_reference' => 'MP2612101234',
        ];
    }

    public function test_a_receipt_is_numbered_timed_and_printable(): void
    {
        Carbon::setTestNow('2026-12-10 11:05:00'); // 14:05 in Kampala
        $h = $this->headers();
        $r = $this->withHeaders($h)->postJson(self::URL, $this->payload())->assertCreated()
            ->assertJsonPath('data.number', 'VHL-0001')
            ->assertJsonPath('data.amount_words', 'Uganda Shillings One Million Eight Hundred Ninety One Thousand Only')
            ->assertJsonPath('data.received_by', 'Daniel')
            ->assertJsonPath('data.currency', 'UGX');
        $this->assertSame('2026-12-10 11:05:00', GeneralReceipt::firstOrFail()->issued_at->format('Y-m-d H:i:s'));
        $this->app['auth']->forgetGuards();

        $pdf = $this->withHeaders($h)->get(self::URL.'/'.$r->json('data.id').'/pdf')->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
        $this->app['auth']->forgetGuards();

        $this->withHeaders($h)->postJson(self::URL, $this->payload())->assertJsonPath('data.number', 'VHL-0002');
        Carbon::setTestNow();
    }

    public function test_a_correction_keeps_number_and_time_and_void_locks_it(): void
    {
        $h = $this->headers();
        $id = $this->withHeaders($h)->postJson(self::URL, $this->payload())->json('data.id');
        $before = GeneralReceipt::findOrFail($id);

        Carbon::setTestNow(now()->addHours(3));
        $this->withHeaders($h)->patchJson(self::URL."/{$id}", $this->payload(['amount' => 500000, 'payment_type' => 'Deposit', 'balance' => 1391000]))
            ->assertOk()->assertJsonPath('data.amount', 500000)->assertJsonPath('data.balance', 1391000)
            ->assertJsonPath('data.number', $before->number);
        $this->assertTrue($before->issued_at->equalTo(GeneralReceipt::findOrFail($id)->issued_at));
        Carbon::setTestNow();

        $this->withHeaders($h)->postJson(self::URL."/{$id}/void")->assertOk()->assertJsonPath('data.status', 'void');
        $this->withHeaders($h)->patchJson(self::URL."/{$id}", $this->payload())->assertStatus(422);
    }

    public function test_required_fields_choices_and_access(): void
    {
        $h = $this->headers();
        $this->withHeaders($h)->postJson(self::URL, $this->payload(['received_from' => '']))->assertUnprocessable();
        $this->withHeaders($h)->postJson(self::URL, $this->payload(['payment_method' => 'Barter']))->assertUnprocessable();
        $this->withHeaders($h)->postJson(self::URL, $this->payload(['amount' => 0]))->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $this->withHeaders($this->headers(['enquiries']))->getJson(self::URL)->assertForbidden();
    }
}
