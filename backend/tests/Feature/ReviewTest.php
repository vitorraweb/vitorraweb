<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Review;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReviewTest extends TestCase
{
    use RefreshDatabase;

    private function order(array $over = []): Order
    {
        return Order::create(array_merge([
            'reference' => 'VIT-'.strtoupper(uniqid()), 'currency' => 'UGX', 'subtotal' => 1, 'total' => 1,
            'status' => 'delivered', 'payment_status' => 'paid', 'customer_email' => 'buyer@example.com',
            'customer_name' => 'Asha Test', 'shipping_address' => [], 'delivered_at' => now(),
        ], $over));
    }

    private function review(Order $o, array $over = [])
    {
        return $this->postJson("/api/orders/{$o->reference}/review", array_merge([
            'email' => 'buyer@example.com', 'rating' => 4, 'comment' => 'Saves fuel on my Hiace.', 'display_name' => 'Asha', 'town' => 'Ntinda', 'consent' => true,
        ], $over));
    }

    public function test_a_customer_can_review_a_fitted_order_once(): void
    {
        $o = $this->order();
        $this->review($o)->assertCreated();
        $this->review($o)->assertUnprocessable();
        $this->assertSame('pending', Review::firstOrFail()->status);
    }

    public function test_wrong_email_or_unfitted_order_is_refused(): void
    {
        $this->review($this->order(), ['email' => 'someone@else.com'])->assertJsonValidationErrors('email');
        $this->review($this->order(['status' => 'pending', 'delivered_at' => null]))->assertJsonValidationErrors('rating');
    }

    public function test_consent_is_required(): void
    {
        $this->review($this->order(), ['consent' => false])->assertJsonValidationErrors('consent');
    }

    public function test_nothing_shows_until_five_are_approved(): void
    {
        foreach (range(1, 5) as $i) {
            $this->review($this->order(), ['rating' => $i])->assertCreated();
        }
        Review::query()->limit(4)->update(['status' => 'approved']);
        $this->getJson('/api/reviews?product=FET')->assertJsonPath('count', 0);

        \Illuminate\Support\Facades\Cache::flush();
        Review::query()->update(['status' => 'approved']);
        $this->getJson('/api/reviews?product=FET')->assertJsonPath('count', 5)->assertJsonPath('average', 3);
    }
}
