<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Review;
use App\Support\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

/**
 * Real reviews only (planning/12 §4): one per order, from the customer who
 * placed it, after the device was fitted or the batteries handed over, with
 * consent to publish a first name and town. Staff approve each one. The
 * public list stays empty until Review::MIN_TO_SHOW are approved; then every
 * approved review shows, low ratings included.
 */
class ReviewController extends Controller
{
    /** Public: submit a review for an order (reference + the email it was placed with). */
    public function store(Request $request, string $reference): JsonResponse
    {
        $data = $request->validate([
            'email'        => ['required', 'email'],
            'rating'       => ['required', 'integer', 'min:1', 'max:5'],
            'comment'      => ['nullable', 'string', 'max:1500'],
            'display_name' => ['required', 'string', 'max:60'],
            'town'         => ['nullable', 'string', 'max:60'],
            'consent'      => ['accepted'],
        ]);

        $order = Order::with('items.product:id,category')->where('reference', $reference)->first();
        if (! $order || strcasecmp($order->customer_email, $data['email']) !== 0) {
            throw ValidationException::withMessages(['email' => 'Use the email address the order was placed with.']);
        }
        if (! $order->delivered_at && ! in_array($order->status, ['delivered', 'complete'], true)) {
            throw ValidationException::withMessages(['rating' => 'You can review your order once it has been fitted or collected.']);
        }
        if (Review::where('order_id', $order->id)->exists()) {
            throw ValidationException::withMessages(['rating' => 'Thank you, we already have your review for this order.']);
        }

        $category = $order->items->first()?->product?->category ?? 'FET';
        $review = Review::create([
            'order_id' => $order->id, 'product_category' => $category, 'rating' => $data['rating'],
            'comment' => $data['comment'] ?? null, 'display_name' => $data['display_name'], 'town' => $data['town'] ?? null,
            'consent' => true, 'status' => 'pending',
        ]);

        return response()->json(['data' => ['id' => $review->id], 'message' => 'Thank you. Your review will appear once our team has checked it.'], 201);
    }

    /** Public: approved reviews for a product, only once there are enough to be fair. */
    public function index(Request $request): JsonResponse
    {
        $category = strtoupper((string) $request->query('product', 'FET'));

        $payload = Cache::remember("reviews:{$category}", 600, function () use ($category) {
            $approved = Review::where('product_category', $category)->where('status', 'approved')->where('consent', true)->latest()->get();
            if ($approved->count() < Review::MIN_TO_SHOW) {
                return ['count' => 0, 'average' => null, 'reviews' => []];
            }

            return [
                'count'   => $approved->count(),
                'average' => round($approved->avg('rating'), 1),
                'reviews' => $approved->take(12)->map(fn (Review $r) => [
                    'rating' => $r->rating, 'comment' => $r->comment, 'name' => $r->display_name, 'town' => $r->town,
                    'date' => $r->created_at->toDateString(),
                ])->values(),
            ];
        });

        return response()->json($payload)->header('Cache-Control', 'public, max-age=600');
    }

    /** Staff: the moderation queue. */
    public function adminIndex(Request $request): JsonResponse
    {
        $q = Review::with('order:id,reference,customer_name')->latest();
        if ($request->filled('status')) {
            $q->where('status', $request->query('status'));
        }

        return response()->json($q->paginate(min(200, max(1, (int) $request->query('per_page', 30)))));
    }

    /** Staff: approve or reject. */
    public function moderate(Request $request, Review $review): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:approved,rejected,pending']]);
        $review->update(['status' => $data['status'], 'reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);
        Cache::forget("reviews:{$review->product_category}");
        Audit::log('review.'.$data['status'], "Review #{$review->id} {$data['status']}", $review);

        return response()->json(['data' => $review]);
    }
}
