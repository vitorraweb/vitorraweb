<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\NewOrder;
use App\Mail\OrderConfirmation;
use App\Mail\ReservationConfirmation;
use App\Models\Enquiry;
use App\Models\Order;
use App\Models\Product;
use App\Rules\PhoneNumber;
use App\Services\DocumentService;
use App\Support\LeadSource;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    /**
     * Place an order (guest checkout).
     *
     * Prices are ALWAYS recomputed from the database — the client only sends
     * which product + variant + quantity it wants, never a price. The order is
     * created as `pending` / unpaid; payment is handled separately once a
     * gateway is live.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer_name'           => ['required', 'string', 'max:255'],
            'customer_email'          => ['required', 'email', 'max:255'],
            'customer_phone'          => ['nullable', 'string', 'max:50', new PhoneNumber()],
            'currency'                => ['required', 'in:UGX,USD'],
            'notes'                   => ['nullable', 'string', 'max:2000'],

            'shipping_address'           => ['required', 'array'],
            'shipping_address.line1'     => ['required', 'string', 'max:255'],
            'shipping_address.line2'     => ['nullable', 'string', 'max:255'],
            'shipping_address.city'      => ['required', 'string', 'max:120'],
            'shipping_address.country'   => ['required', 'string', 'max:120'],
            'shipping_address.postcode'  => ['nullable', 'string', 'max:30'],

            'items'                   => ['required', 'array', 'min:1'],
            'items.*.slug'            => ['required', 'string'],
            'items.*.quantity'        => ['required', 'integer', 'min:1', 'max:99'],
            'items.*.grind'           => ['nullable', 'string', 'max:120'],
            'items.*.weight'          => ['nullable', 'string', 'max:60'],
        ]);

        $data['customer_phone'] = Phone::e164($data['customer_phone'] ?? null);
        $currency = $data['currency'];

        // Load every requested product in one query (published only).
        $slugs    = collect($data['items'])->pluck('slug')->unique();
        $products = Product::published()->whereIn('slug', $slugs)->get()->keyBy('slug');

        $missing = $slugs->reject(fn ($slug) => $products->has($slug));
        if ($missing->isNotEmpty()) {
            throw ValidationException::withMessages([
                'items' => 'Some items are no longer available: ' . $missing->implode(', '),
            ]);
        }

        // Build the line items, recomputing every price from the catalogue.
        $lineItems = [];
        $subtotal  = 0;

        foreach ($data['items'] as $item) {
            $product = $products[$item['slug']];
            $qty     = (int) $item['quantity'];

            $priceUgx   = (int) ($product->price_ugx ?? 0);
            $priceCents = (int) ($product->price_usd_cents ?? 0);

            // Reject if the chosen currency has no price set for this product.
            if (($currency === 'UGX' && $priceUgx <= 0) || ($currency === 'USD' && $priceCents <= 0)) {
                throw ValidationException::withMessages([
                    'items' => "“{$product->name}” isn’t available in {$currency}.",
                ]);
            }

            // Stock is checked but NOT decremented here — that happens on payment
            // confirmation so abandoned/unpaid orders don't lock inventory.
            if (! is_null($product->stock_quantity) && $product->stock_quantity < $qty) {
                throw ValidationException::withMessages([
                    'items' => "“{$product->name}” is out of stock.",
                ]);
            }

            $unitInCurrency = $currency === 'USD' ? $priceCents : $priceUgx;
            $lineTotal      = $unitInCurrency * $qty;
            $subtotal      += $lineTotal;

            $lineItems[] = [
                'product_id'           => $product->id,
                'product_name'         => $product->name,
                'product_slug'         => $product->slug,
                'options'              => array_filter([
                    'grind'  => $item['grind']  ?? null,
                    'weight' => $item['weight'] ?? ($product->meta['weight'] ?? null),
                ]),
                'quantity'             => $qty,
                'unit_price_ugx'       => $priceUgx,
                'unit_price_usd_cents' => $priceCents,
                'line_total'           => $lineTotal,
            ];
        }

        // Persist header + items atomically.
        $order = DB::transaction(function () use ($data, $currency, $subtotal, $lineItems, $request) {
            $order = Order::create([
                'reference'        => self::makeReference(),
                'user_id'          => $request->user()?->id,
                'customer_name'    => $data['customer_name'],
                'customer_email'   => $data['customer_email'],
                'customer_phone'   => $data['customer_phone'] ?? null,
                'currency'         => $currency,
                'subtotal'         => $subtotal,
                'total'            => $subtotal, // delivery/tax confirmed by the team
                'status'           => 'pending',
                'payment_status'   => 'pending',
                'shipping_address' => $data['shipping_address'],
                'notes'            => $data['notes'] ?? null,
            ]);

            $order->items()->createMany($lineItems);

            return $order;
        });

        $order->load('items');

        // Notify customer + team. The team mail sets reply-to → customer in its
        // own envelope (see NewOrder), so hitting Reply reaches the buyer.
        Mail::to($order->customer_email)->send(new OrderConfirmation($order));
        Mail::to(config('mail.team_address'))->send(new NewOrder($order));
        app(\App\Services\Teams\TeamsAlerts::class)->newOrder($order);
        \App\Support\Alerts::toModule('orders', 'orders', 'New order '.$order->reference, $order->customer_name.' · '.$order->money($order->total), '/admin/orders');

        return response()->json([
            'data'    => $order,
            'message' => 'Order received. A confirmation has been emailed to you.',
        ], 201);
    }

    /**
     * "Reserve Now, Pay Cash" — self-serve FET reservation.
     *
     * Creates a real order against the FET catalogue with no online payment:
     * the cash is paid in person before installation or collection. The
     * price is recomputed server-side from the catalogue, exactly as in
     * store().
     */
    public function reserve(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer_name'  => ['required', 'string', 'max:255'],
            'customer_email' => ['required', 'email', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:50', new PhoneNumber()],
            'tier'           => ['required', 'in:car,suv,lighttruck,heavytruck'],
            'quantity'       => ['nullable', 'integer', 'min:1', 'max:50'],
            'currency'       => ['nullable', 'in:UGX,USD'],
            'notes'          => ['nullable', 'string', 'max:2000'],
            'pay_online'     => ['nullable', 'boolean'],
            // Online "Buy" flow: pay a refundable deposit now, or the full price.
            'payment_option' => ['nullable', 'in:full,deposit,parts'],
            // The fitting booked at checkout (Mon–Sat, from tomorrow, within 90 days).
            'preferred_installation_date' => ['nullable', 'date', 'after:today', 'before:+91 days'],
            'installation_location'       => ['nullable', 'string', 'max:255'],
            'vehicle'        => ['nullable', 'string', 'max:200'],
            // Opt-in to WhatsApp/SMS reminders about this order (DPPA 2019).
            'contact_opt_in' => ['nullable', 'boolean'],
            // "Give 100,000, get 100,000": who referred them (name or phone). Sales applies the reward.
            'referred_by'    => ['nullable', 'string', 'max:120'],
            // Where the buyer came from (ad, search, WhatsApp…), as on enquiries.
            'attribution'    => ['nullable', 'array'],
        ]);

        if (! empty($data['preferred_installation_date'])
            && \Illuminate\Support\Carbon::parse($data['preferred_installation_date'])->isSunday()) {
            throw ValidationException::withMessages([
                'preferred_installation_date' => 'We fit devices Monday to Saturday. Please pick another day.',
            ]);
        }

        $data['customer_phone'] = Phone::e164($data['customer_phone'] ?? null);

        // The customer intends to pay online next (the client will start payment
        // right after). Only honour it when a live gateway is actually configured,
        // so the confirmation copy never promises online payment we can't take.
        $payOnline = ! empty($data['pay_online']) && config('payments.driver') !== 'manual';

        $currency = $data['currency'] ?? 'UGX';
        $qty      = (int) ($data['quantity'] ?? 1);
        $slug     = "fet-{$data['tier']}";

        $product = Product::published()->where('category', 'FET')->where('slug', $slug)->first();

        if (! $product) {
            throw ValidationException::withMessages([
                'tier' => 'This FET model is not available right now.',
            ]);
        }

        $priceUgx   = (int) ($product->price_ugx ?? 0);
        $priceCents = (int) ($product->price_usd_cents ?? 0);

        if (($currency === 'UGX' && $priceUgx <= 0) || ($currency === 'USD' && $priceCents <= 0)) {
            throw ValidationException::withMessages([
                'tier' => "This FET model isn't available in {$currency}.",
            ]);
        }

        $unitInCurrency = $currency === 'USD' ? $priceCents : $priceUgx;
        $lineTotal      = $unitInCurrency * $qty;

        // A deposit only makes sense when we can take it online, in UGX, and it
        // is smaller than the price; otherwise the order is paid in full.
        $depositPerUnit = (int) config('payments.fet_deposit_ugx', 0);
        $option  = $data['payment_option'] ?? 'full';
        $months  = (int) config('payments.fet_pay_in_parts_months', 0);
        if ($option === 'parts' && ($months < 1 || $qty > 2)) {
            $option = 'deposit'; // pay in parts is switched off: fall back to deposit + balance
        }
        $deposit = ($payOnline && $currency === 'UGX' && in_array($option, ['deposit', 'parts'], true) && $depositPerUnit > 0)
            ? min($depositPerUnit * $qty, $lineTotal)
            : 0;
        if ($deposit >= $lineTotal) {
            $deposit = 0;
        }

        $parts = ($deposit > 0 && $option === 'parts') ? $months : 0;

        $order = DB::transaction(function () use ($data, $currency, $qty, $lineTotal, $product, $request, $deposit, $payOnline, $parts) {
            $order = Order::create([
                'reference'        => self::makeReference(),
                'user_id'          => $request->user()?->id,
                'customer_name'    => $data['customer_name'],
                'customer_email'   => $data['customer_email'],
                'customer_phone'   => $data['customer_phone'] ?? null,
                'currency'         => $currency,
                'subtotal'         => $lineTotal,
                'total'            => $lineTotal,
                'status'           => 'pending',
                'payment_method'   => 'cash',
                'payment_status'   => 'pending',
                'shipping_address' => [],
                'preferred_installation_date' => $data['preferred_installation_date'] ?? null,
                'installation_location'       => $data['installation_location'] ?? null,
                'notes'            => $data['notes'] ?? null,
            ]);

            $order->items()->create([
                'product_id'           => $product->id,
                'product_name'         => $product->name,
                'product_slug'         => $product->slug,
                'options'              => array_filter(['vehicle' => $data['vehicle'] ?? null]),
                'quantity'             => $qty,
                'unit_price_ugx'       => $product->price_ugx,
                'unit_price_usd_cents' => $product->price_usd_cents,
                'line_total'           => $lineTotal,
            ]);

            // Deposit now, balance at fitting: an instalment plan, so the deposit
            // is paid online like any instalment and the order moves
            // pending → partial → paid exactly as staff-recorded plans do.
            if ($deposit > 0) {
                $plan = $order->installmentPlan()->create([
                    'currency' => $currency,
                    'total'    => $lineTotal,
                    'note'     => 'Online order: refundable deposit now, balance when fitted.',
                ]);
                $plan->payments()->create([
                    'label'    => 'Deposit (refundable until fitting)',
                    'amount'   => $deposit,
                    'due_date' => now()->toDateString(),
                ]);
                $fitDay = \Illuminate\Support\Carbon::parse($data['preferred_installation_date'] ?? now()->addDays(7));
                if ($parts > 0) {
                    // Balance in equal monthly parts; the last one absorbs the rounding.
                    $balance = $lineTotal - $deposit;
                    $each    = intdiv($balance, $parts);
                    for ($n = 1; $n <= $parts; $n++) {
                        $plan->payments()->create([
                            'label'    => "Monthly payment {$n} of {$parts}",
                            'amount'   => $n === $parts ? $balance - $each * ($parts - 1) : $each,
                            'due_date' => $fitDay->copy()->addMonthsNoOverflow($n)->toDateString(),
                        ]);
                    }
                } else {
                    $plan->payments()->create([
                        'label'    => 'Balance when fitted',
                        'amount'   => $lineTotal - $deposit,
                        'due_date' => $fitDay->toDateString(),
                    ]);
                }
            }

            // The order as a lead, so the console counts it by channel (ad,
            // search, WhatsApp…) next to enquiries. No team email: NewOrder
            // below already tells them.
            $enquiry = Enquiry::create(array_merge([
                'product_category' => 'FET',
                'name'             => $data['customer_name'],
                'email'            => $data['customer_email'],
                'phone'            => $data['customer_phone'] ?? null,
                'country'          => 'Uganda',
                'message'          => "Website order {$order->reference}: {$product->name} × {$qty}.",
                'requirements'     => array_values(array_filter([
                    ['key' => 'order', 'label' => 'Website order', 'value' => $order->reference],
                    ['key' => 'payment', 'label' => 'Payment', 'value' => $parts > 0 ? "Deposit online, then {$parts} monthly payments" : ($deposit > 0 ? 'Deposit online, balance at fitting' : ($payOnline ? 'Full price online' : 'Pay before fitting (offline)'))],
                    ! empty($data['vehicle']) ? ['key' => 'vehicle', 'label' => 'Vehicle', 'value' => $data['vehicle']] : null,
                    ! empty($data['preferred_installation_date']) ? ['key' => 'fitting_date', 'label' => 'Fitting day', 'value' => $data['preferred_installation_date']] : null,
                    ! empty($data['installation_location']) ? ['key' => 'fitting_place', 'label' => 'Fitting place', 'value' => $data['installation_location']] : null,
                    ['key' => 'contact_opt_in', 'label' => 'WhatsApp/SMS reminders', 'value' => ! empty($data['contact_opt_in']) ? 'Yes' : 'No'],
                    ! empty($data['referred_by']) ? ['key' => 'referred_by', 'label' => 'Referred by (reward: 100,000 each)', 'value' => $data['referred_by']] : null,
                ])),
                'assigned_to'      => config('enquiries.routing')['FET']['team'] ?? config('enquiries.default_team'),
            ], LeadSource::resolve($data['attribution'] ?? [])));
            $order->update(['enquiry_id' => $enquiry->id]);

            return $order;
        });

        $order->load('items', 'installmentPlan.payments');

        try {
            app(DocumentService::class)->generateReservationConfirmation($order);
        } catch (\Throwable $e) {
            Log::warning('Failed to generate reservation confirmation PDF', [
                'order_id' => $order->id,
                'error'    => $e->getMessage(),
            ]);
        }

        Mail::to($order->customer_email)->send(new ReservationConfirmation($order, online: $payOnline));
        Mail::to(config('mail.team_address'))->send(new NewOrder($order));
        app(\App\Services\Teams\TeamsAlerts::class)->newOrder($order, reservation: true);
        \App\Support\Alerts::toModule('orders', 'orders', 'New reservation '.$order->reference, $order->customer_name.' · '.$order->money($order->total), '/admin/orders');

        return response()->json([
            'data'    => $order,
            'message' => $payOnline
                ? 'Reservation received. Continue to secure payment to confirm your installation.'
                : 'Reservation received. Our team will be in touch to arrange cash payment before installation.',
        ], 201);
    }

    /** Public order lookup by reference — used by the confirmation page. */
    public function show(string $reference): JsonResponse
    {
        $order = Order::with('items', 'installmentPlan.payments')->where('reference', $reference)->firstOrFail();

        return response()->json(['data' => array_merge($order->toArray(), ['due_now' => $order->amountDueNow()])]);
    }

    /** Generate a unique, human-friendly order reference (e.g. VIT-7Q3K8M2A). */
    public static function makeReference(): string
    {
        do {
            $reference = 'VIT-' . Str::upper(Str::random(8));
        } while (Order::where('reference', $reference)->exists());

        return $reference;
    }
}
