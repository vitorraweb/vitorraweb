<?php

namespace Tests\Feature;

use App\Models\FinanceAccount;
use App\Models\Invoice;
use App\Models\Quotation;
use App\Models\User;
use App\Support\BrandedDocument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Finance's per-customer discount on an invoice: off the prices, before VAT. */
class InvoiceDiscountTest extends TestCase
{
    use RefreshDatabase;

    private function h(): array
    {
        $u = User::create(['name' => 'F', 'email' => 'f-'.uniqid().'@v.org', 'password' => 'changeme123', 'role' => 'admin']);

        return ['Authorization' => 'Bearer '.$u->createToken('t')->plainTextToken];
    }

    private function general(array $extra = []): array
    {
        $base = [
            'customer_name' => 'Acme Ltd', 'currency' => 'UGX',
            'items' => [['description' => 'FET install', 'quantity' => 2, 'unit_price' => 1000, 'vat_rate' => 18]],
        ];

        return array_merge($base, $extra);
    }

    public function test_a_discount_comes_off_before_vat(): void
    {
        $h = $this->h();
        $res = $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', $this->general(['discount_percent' => 10]))->assertCreated();

        // 2,000 less 10% = 1,800; VAT 18% on 1,800 = 324; total 2,124.
        $res->assertJsonPath('data.subtotal', 1800)
            ->assertJsonPath('data.discount_amount', 200)
            ->assertJsonPath('data.vat_total', 324)
            ->assertJsonPath('data.total', 2124)
            ->assertJsonPath('data.balance', 2124);
        // Lines keep their full prices.
        $res->assertJsonPath('data.items.0.unit_price', 1000);

        // The PDF prints it.
        $this->withHeaders($h)->get('/api/admin/accounting/invoices/'.$res->json('data.id').'/pdf')->assertOk();
    }

    public function test_decimal_percentages_and_removing_the_discount(): void
    {
        $h = $this->h();
        $id = $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', $this->general([
            'discount_percent' => 7.5,
            'items' => [['description' => 'Battery', 'quantity' => 3, 'unit_price' => 333333, 'vat_rate' => 0]],
        ]))->assertCreated()->assertJsonPath('data.total', 924999)->json('data.id'); // 999,999 less 7.5% (74,999.93, rounded to 75,000)

        $this->withHeaders($h)->putJson("/api/admin/accounting/invoices/{$id}", $this->general(['discount_percent' => null]))
            ->assertOk()->assertJsonPath('data.discount_amount', 0)->assertJsonPath('data.total', 2360);
        $this->assertNull(Invoice::find($id)->discount_percent);
    }

    public function test_out_of_range_percentages_are_refused(): void
    {
        $h = $this->h();
        $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', $this->general(['discount_percent' => 150]))
            ->assertUnprocessable()->assertJsonValidationErrors('discount_percent');
        $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', $this->general(['discount_percent' => -5]))
            ->assertUnprocessable()->assertJsonValidationErrors('discount_percent');
        $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', $this->general(['discount_percent' => 2.555]))
            ->assertUnprocessable()->assertJsonValidationErrors('discount_percent');
    }

    public function test_branded_invoice_with_vat_included_prices(): void
    {
        $h = $this->h();
        $res = $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', [
            'business' => 'fet', 'customer_name' => 'Fleet Co', 'currency' => 'UGX',
            'tax_rate' => 18, 'tax_inclusive' => true, 'discount_percent' => 10,
            'items' => [['description' => 'FET – PRO II', 'quantity' => 1, 'unit_price' => 1180000]],
        ])->assertCreated();

        // 1,180,000 incl. VAT less 10% = 1,062,000 incl. VAT = 900,000 + 162,000 VAT.
        $res->assertJsonPath('data.total', 1062000)->assertJsonPath('data.vat_total', 162000)
            ->assertJsonPath('data.subtotal', 900000)->assertJsonPath('data.discount_amount', 100000);

        $invoice = Invoice::with('items')->find($res->json('data.id'));
        $d = BrandedDocument::data($invoice);
        $this->assertSame('DISCOUNT (10%)', $d['discount'][1][0]);
        // On the document the discount reads in the line prices' terms (VAT included): 118,000.
        $this->assertStringContainsString('1,180,000', $d['discount'][0][1]);
        $this->assertStringContainsString('118,000', $d['discount'][1][1]);
        $this->assertStringContainsString('1,062,000', $d['totals'][2][1]);
        $this->withHeaders($h)->get("/api/admin/accounting/invoices/{$invoice->id}/pdf")->assertOk();

        // The live preview shows it too; without a discount there is no discount row.
        $this->withHeaders($h)->postJson('/api/admin/accounting/documents/preview', [
            'type' => 'invoice', 'business' => 'fet', 'customer_name' => 'Fleet Co', 'currency' => 'UGX', 'discount_percent' => 5,
            'items' => [['name' => 'FET – PRO II', 'quantity' => 1, 'unit_price' => 1000000]],
        ])->assertOk();
        $invoice->update(['discount_percent' => null]);
        $this->assertNull(BrandedDocument::data($invoice->fresh('items'))['discount']);
    }

    public function test_payment_collects_the_discounted_total(): void
    {
        $h = $this->h();
        $account = FinanceAccount::create(['name' => 'Bank', 'type' => 'bank', 'currency' => 'UGX', 'opening_balance' => 0]);
        $id = $this->withHeaders($h)->postJson('/api/admin/accounting/invoices', $this->general(['discount_percent' => 10]))->json('data.id');
        Invoice::find($id)->update(['status' => 'sent']);

        $tx = $this->withHeaders($h)->postJson("/api/admin/accounting/invoices/{$id}/payment", ['finance_account_id' => $account->id])->assertOk()->json('transaction_id');
        $this->withHeaders($h)->postJson("/api/admin/accounting/transactions/{$tx}/approve")->assertOk();

        $this->assertSame('paid', Invoice::find($id)->status);
        $this->assertSame(2124, FinanceAccount::find($account->id)->balance());
    }

    public function test_quotation_discount_carries_to_the_invoice(): void
    {
        $h = $this->h();
        $q = [
            'business' => 'fet', 'customer_name' => 'Fleet Co', 'currency' => 'UGX', 'tax_rate' => 18, 'discount_percent' => 12.5,
            'items' => [['name' => 'FET – PRO II', 'quantity' => 2, 'unit_price' => 1000000]],
        ];
        // 2,000,000 less 12.5% = 1,750,000; VAT 18% = 315,000; total 2,065,000.
        $res = $this->withHeaders($h)->postJson('/api/admin/accounting/quotations', $q)->assertCreated()
            ->assertJsonPath('data.subtotal', 1750000)->assertJsonPath('data.tax_total', 315000)
            ->assertJsonPath('data.total', 2065000)->assertJsonPath('data.discount_amount', 250000);
        $id = $res->json('data.id');
        $this->assertSame('DISCOUNT (12.5%)', BrandedDocument::data(Quotation::with('items')->find($id))['discount'][1][0]);
        $this->withHeaders($h)->get("/api/admin/accounting/quotations/{$id}/pdf")->assertOk();

        // The invoice made from it keeps the discount and the same total.
        $inv = $this->withHeaders($h)->postJson("/api/admin/accounting/quotations/{$id}/convert", ['kind' => 'standard'])->assertCreated();
        $invoice = Invoice::find($inv->json('data.id'));
        $this->assertSame(12.5, $invoice->discount_percent);
        $this->assertSame(2065000, $invoice->total);

        // Removing it on the quotation puts the full price back.
        $this->withHeaders($h)->putJson("/api/admin/accounting/quotations/{$id}", ['discount_percent' => null] + $q)
            ->assertOk()->assertJsonPath('data.total', 2360000)->assertJsonPath('data.discount_amount', 0);
    }
}
