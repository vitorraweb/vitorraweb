<?php

namespace Tests\Feature;

use App\Models\Enquiry;
use App\Models\Order;
use App\Models\Product;
use Database\Seeders\VartaRangeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class VartaShopTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->seed(VartaRangeSeeder::class);
    }

    private function price(string $code, int $ah, int $ugx): void
    {
        Product::where('slug', VartaRangeSeeder::slugFor($code, $ah))->firstOrFail()->update(['price_ugx' => $ugx]);
    }

    private function order(array $lines, array $over = [])
    {
        return $this->postJson('/api/varta/orders', array_merge([
            'customer_name' => 'Garage Test', 'customer_email' => 'garage@example.com', 'customer_phone' => '+256700000123',
            'lines' => $lines, 'attribution' => ['utm_source' => 'google', 'utm_medium' => 'cpc'],
        ], $over));
    }

    public function test_the_seeder_creates_every_model_without_a_price_and_never_overwrites_one(): void
    {
        $this->assertSame(115, Product::where('category', 'VARTA')->count());
        $this->assertSame(0, Product::where('category', 'VARTA')->whereNotNull('price_ugx')->count());

        $this->price('E24', 70, 780000);
        $this->seed(VartaRangeSeeder::class);
        $this->assertSame(780000, Product::where('slug', VartaRangeSeeder::slugFor('E24', 70))->value('price_ugx'));
        $this->assertSame(115, Product::where('category', 'VARTA')->count());
    }

    public function test_only_priced_models_are_listed_publicly(): void
    {
        $this->price('E24', 70, 780000);
        $this->getJson('/api/varta/prices')->assertOk()->assertJsonPath('prices.E24|70', 780000)->assertJsonCount(1, 'prices');
    }

    public function test_an_order_is_priced_on_the_server(): void
    {
        $this->price('E24', 70, 780000);
        $this->price('B31', 45, 525000);

        $this->order([['code' => 'E24', 'ah' => 70, 'qty' => 2], ['code' => 'B31', 'ah' => 45, 'qty' => 1]])->assertCreated();

        $order = Order::with('items')->firstOrFail();
        $this->assertSame(2 * 780000 + 525000, $order->total);
        $this->assertSame('collect', $order->shipping_address['method']);
        $this->assertCount(2, $order->items);
        $lead = Enquiry::findOrFail($order->enquiry_id);
        $this->assertSame('VARTA', $lead->product_category);
        $this->assertSame('google', $lead->utm_source);
    }

    public function test_a_model_without_a_price_cannot_be_bought_online(): void
    {
        $this->order([['code' => 'E24', 'ah' => 70, 'qty' => 1]])->assertUnprocessable()->assertJsonValidationErrors('lines.0');
        $this->assertSame(0, Order::count());
    }

    public function test_delivery_needs_an_address(): void
    {
        $this->price('E24', 70, 780000);
        $this->order([['code' => 'E24', 'ah' => 70, 'qty' => 1]], ['delivery' => 'quote'])->assertJsonValidationErrors('delivery_address');
    }

    public function test_a_price_change_clears_the_public_cache(): void
    {
        $this->price('E24', 70, 780000);
        $this->getJson('/api/varta/prices')->assertJsonPath('prices.E24|70', 780000);
        $this->price('E24', 70, 790000);
        $this->getJson('/api/varta/prices')->assertJsonPath('prices.E24|70', 790000);
    }
}
