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

    public function test_estimated_prices_fill_only_empty_prices_and_are_marked(): void
    {
        $this->price('E24', 70, 780000);
        $this->price('G3', 95, 999000); // Finance already set this one
        $this->seed(\Database\Seeders\VartaEstimatedPricesSeeder::class);

        $g3 = Product::where('slug', VartaRangeSeeder::slugFor('G3', 95))->first();
        $this->assertSame(999000, $g3->price_ugx);
        $e23 = Product::where('slug', VartaRangeSeeder::slugFor('E23', 70))->first();
        $this->assertSame(780000, $e23->price_ugx, 'a mirror twin takes the firm price');
        $this->assertSame('estimate', $e23->meta['price_basis']);
        $this->assertSame(70, $e23->meta['ah'], 'existing model details are kept');
        $this->assertSame(75, Product::where('category', 'VARTA')->whereNotNull('price_ugx')->count());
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

    public function test_editing_a_price_in_the_console_keeps_the_battery_on_the_site(): void
    {
        $admin = \App\Models\User::factory()->create(['role' => 'admin']);
        $p = Product::where('slug', VartaRangeSeeder::slugFor('E24', 70))->firstOrFail();

        $this->actingAs($admin)->patchJson("/api/admin/products/{$p->id}", [
            'name' => $p->name, 'slug' => 'something-else', 'category' => 'COFFEE', 'price_ugx' => 780000, 'is_published' => true,
            'meta' => ['tagline' => '', 'weight' => ''],
        ])->assertOk();

        $p->refresh();
        $this->assertSame(VartaRangeSeeder::slugFor('E24', 70), $p->slug);
        $this->assertSame('VARTA', $p->category);
        $this->assertSame('E24', $p->meta['code']);
        $this->getJson('/api/varta/prices')->assertJsonPath('prices.E24|70', 780000);
    }
}
