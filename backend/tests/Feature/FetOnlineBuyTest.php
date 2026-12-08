<?php

namespace Tests\Feature;

use App\Contracts\PaymentGateway;
use App\Models\Enquiry;
use App\Models\InstallmentPayment;
use App\Models\Order;
use Database\Seeders\FetPriceListSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Mockery;
use Tests\TestCase;

/** The website "Buy online" flow: deposit now, balance at fitting, fitting booked at checkout. */
class FetOnlineBuyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->seed(FetPriceListSeeder::class);
        config(['payments.driver' => 'flutterwave', 'payments.fet_deposit_ugx' => 200000]);
    }

    private function nextWeekday(): string
    {
        $d = Carbon::tomorrow();
        while ($d->isSunday()) {
            $d->addDay();
        }

        return $d->toDateString();
    }

    private function buy(array $over = [])
    {
        return $this->postJson('/api/orders/reserve', array_merge([
            'tier' => 'car', 'quantity' => 1, 'currency' => 'UGX',
            'customer_name' => 'Asha Test', 'customer_email' => 'asha@example.com', 'customer_phone' => '+256700000123',
            'pay_online' => true, 'payment_option' => 'deposit',
            'preferred_installation_date' => $this->nextWeekday(),
            'installation_location' => 'Vitorra office, Kampala',
            'vehicle' => 'Toyota Corolla 1.8',
            'contact_opt_in' => true,
            'attribution' => ['utm_source' => 'facebook', 'utm_medium' => 'paid', 'utm_campaign' => 'fet-dec'],
        ], $over));
    }

    public function test_deposit_order_creates_a_two_part_plan_and_books_the_fitting(): void
    {
        $this->buy()->assertCreated();

        $order = Order::with('installmentPlan.payments', 'items')->firstOrFail();
        $this->assertSame(1891000, $order->total);
        $this->assertSame($this->nextWeekday(), $order->preferred_installation_date->toDateString());
        $this->assertSame('Vitorra office, Kampala', $order->installation_location);
        $this->assertSame('Toyota Corolla 1.8', $order->items->first()->options['vehicle']);

        $parts = $order->installmentPlan->payments;
        $this->assertCount(2, $parts);
        $this->assertSame(200000, $parts[0]->amount);
        $this->assertSame(1691000, $parts[1]->amount);
        $this->assertSame(200000, $order->amountDueNow());
    }

    public function test_the_order_is_counted_as_a_lead_with_its_channel(): void
    {
        $this->buy()->assertCreated();

        $order = Order::firstOrFail();
        $lead = Enquiry::findOrFail($order->enquiry_id);
        $this->assertSame('FET', $lead->product_category);
        $this->assertSame('facebook', $lead->utm_source);
        $this->assertStringContainsString($order->reference, $lead->message);
        $this->assertContains('Yes', collect($lead->requirements)->where('key', 'contact_opt_in')->pluck('value')->all());
    }

    public function test_paying_charges_the_deposit_not_the_full_price(): void
    {
        $this->buy()->assertCreated();
        $order = Order::firstOrFail();

        $gateway = Mockery::mock(PaymentGateway::class);
        $gateway->shouldReceive('initiate')->once()
            ->with(Mockery::on(fn ($p) => $p instanceof InstallmentPayment && $p->amount === 200000))
            ->andReturn(['status' => 'redirect', 'redirect_url' => 'https://checkout.example/x']);
        $this->app->instance(PaymentGateway::class, $gateway);

        $this->postJson("/api/orders/{$order->reference}/pay")->assertOk()->assertJsonPath('data.redirect_url', 'https://checkout.example/x');
    }

    public function test_deposit_paid_moves_the_order_to_partial_and_the_balance_is_due(): void
    {
        $this->buy()->assertCreated();
        $order = Order::firstOrFail();

        $order->nextUnpaidInstallment()->markPayablePaid();

        $order->refresh();
        $this->assertSame('partial', $order->payment_status);
        $this->assertSame(1691000, $order->amountDueNow());
        $this->getJson("/api/orders/{$order->reference}")->assertJsonPath('data.due_now', 1691000);
    }

    public function test_a_guest_returns_to_the_public_order_page_after_paying_a_deposit(): void
    {
        $this->buy()->assertCreated();
        $order = Order::firstOrFail();

        $this->assertSame("/order/{$order->reference}?paid=1", $order->nextUnpaidInstallment()->payableReturnPath());
    }

    public function test_full_payment_has_no_plan(): void
    {
        $this->buy(['payment_option' => 'full'])->assertCreated();

        $order = Order::firstOrFail();
        $this->assertNull($order->installmentPlan);
        $this->assertSame(1891000, $order->amountDueNow());
    }

    public function test_no_deposit_when_online_payment_is_off(): void
    {
        config(['payments.driver' => 'manual']);
        $this->buy()->assertCreated();

        $this->assertNull(Order::firstOrFail()->installmentPlan);
    }

    public function test_sunday_fitting_is_refused(): void
    {
        $sunday = Carbon::now()->next(Carbon::SUNDAY)->toDateString();
        $this->buy(['preferred_installation_date' => $sunday])->assertUnprocessable()->assertJsonValidationErrors('preferred_installation_date');
    }

    public function test_fitting_must_be_in_the_future(): void
    {
        $this->buy(['preferred_installation_date' => Carbon::today()->toDateString()])->assertJsonValidationErrors('preferred_installation_date');
    }

    public function test_pay_in_parts_splits_the_balance_monthly_after_fitting(): void
    {
        config(['payments.fet_pay_in_parts_months' => 3]);
        $this->buy(['payment_option' => 'parts'])->assertCreated();

        $parts = Order::firstOrFail()->installmentPlan->payments;
        $this->assertCount(4, $parts);
        $this->assertSame(200000, $parts[0]->amount);
        $this->assertSame(1691000, $parts->slice(1)->sum('amount'));
        $this->assertSame(Carbon::parse($this->nextWeekday())->addMonthNoOverflow()->toDateString(), $parts[1]->due_date->toDateString());
    }

    public function test_pay_in_parts_falls_back_to_deposit_when_switched_off(): void
    {
        config(['payments.fet_pay_in_parts_months' => 0]);
        $this->buy(['payment_option' => 'parts'])->assertCreated();

        $this->assertCount(2, Order::firstOrFail()->installmentPlan->payments);
    }

    public function test_unpaid_website_orders_get_one_reminder(): void
    {
        $this->buy()->assertCreated();
        Order::query()->update(['created_at' => now()->subHours(2)]);

        $this->artisan('orders:remind-unpaid')->assertSuccessful();
        $this->artisan('orders:remind-unpaid')->assertSuccessful();

        Mail::assertSent(\App\Mail\UnpaidOrderReminder::class, 1);
    }

    public function test_pay_in_parts_is_for_two_vehicles_at_most(): void
    {
        config(['payments.fet_pay_in_parts_months' => 3]);
        $this->buy(['payment_option' => 'parts', 'quantity' => 3])->assertCreated();

        $this->assertCount(2, Order::firstOrFail()->installmentPlan->payments);
    }

    public function test_the_referrer_is_kept_on_the_lead(): void
    {
        $this->buy(['referred_by' => 'Okello, 0772 000123'])->assertCreated();

        $lead = Enquiry::findOrFail(Order::firstOrFail()->enquiry_id);
        $this->assertContains('Okello, 0772 000123', collect($lead->requirements)->pluck('value')->all());
    }

    public function test_launch_prices_cover_the_eight_firm_models_and_never_overwrite(): void
    {
        $this->seed(\Database\Seeders\VartaRangeSeeder::class);
        \App\Models\Product::where('slug', 'varta-e24-70')->update(['price_ugx' => 799000]);
        $this->seed(\Database\Seeders\VartaLaunchPricesSeeder::class);

        $this->assertSame(8, \App\Models\Product::where('category', 'VARTA')->where('price_ugx', '>', 0)->count());
        $this->assertSame(799000, \App\Models\Product::where('slug', 'varta-e24-70')->value('price_ugx'));
    }
}
