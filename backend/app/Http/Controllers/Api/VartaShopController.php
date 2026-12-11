<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\NewOrder;
use App\Mail\VartaOrderConfirmation;
use App\Models\Enquiry;
use App\Models\Order;
use App\Models\Product;
use App\Rules\PhoneNumber;
use App\Support\LeadSource;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

/**
 * The Varta battery shop. Prices are whatever Finance has entered on the VARTA
 * product records (Admin → Products, UGX, VAT inclusive); a model without a
 * price is quote-only. Orders are collected ex-works from the Kampala store;
 * delivery, if wanted, is arranged and charged separately.
 */
class VartaShopController extends Controller
{
    public const MAX_LINES = 25;

    /** Public: approved selling prices, keyed "CODE|AH" → UGX (VAT incl.). */
    public function prices(): JsonResponse
    {
        $prices = Cache::remember('varta:prices', 300, fn () => Product::published()
            ->where('category', 'VARTA')->where('price_ugx', '>', 0)->get()
            ->mapWithKeys(fn (Product $p) => [($p->meta['code'] ?? '').'|'.($p->meta['ah'] ?? '') => (int) $p->price_ugx])
            ->all());

        return response()->json(['prices' => (object) $prices, 'vat_inclusive' => true, 'delivery_term' => 'Ex-works Vitorra, Kampala'])
            ->header('Cache-Control', 'public, max-age=300');
    }

    /** Public: buy priced batteries online (guest checkout). */
    public function order(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer_name'  => ['required', 'string', 'max:255'],
            'customer_email' => ['required', 'email', 'max:255'],
            'customer_phone' => ['required', 'string', 'max:50', new PhoneNumber()],
            'company'        => ['nullable', 'string', 'max:255'],
            'lines'          => ['required', 'array', 'min:1', 'max:'.self::MAX_LINES],
            'lines.*.code'   => ['required', 'string', 'max:40'],
            'lines.*.ah'     => ['required', 'integer', 'min:1', 'max:400'],
            'lines.*.qty'    => ['required', 'integer', 'min:1', 'max:500'],
            'delivery'       => ['nullable', 'in:collect,quote'],
            'delivery_address' => ['nullable', 'required_if:delivery,quote', 'string', 'max:255'],
            'contact_opt_in' => ['nullable', 'boolean'],
            'attribution'    => ['nullable', 'array'],
        ]);
        $data['customer_phone'] = Phone::e164($data['customer_phone']);

        // Price every line on the server from the product records; never trust
        // the browser's figure. A line without an approved price is refused.
        $items = [];
        $total = 0;
        foreach ($data['lines'] as $i => $line) {
            $slug    = \Database\Seeders\VartaRangeSeeder::slugFor($line['code'], (int) $line['ah']);
            $product = Product::published()->where('category', 'VARTA')->where('slug', $slug)->first();
            if (! $product || (int) $product->price_ugx <= 0) {
                throw ValidationException::withMessages([
                    "lines.$i" => "Varta {$line['code']} {$line['ah']}Ah has no online price yet. Request a quote for it instead.",
                ]);
            }
            $lineTotal = (int) $product->price_ugx * (int) $line['qty'];
            $total += $lineTotal;
            $items[] = [$product, (int) $line['qty'], $lineTotal];
        }

        $collect = ($data['delivery'] ?? 'collect') === 'collect';

        $order = DB::transaction(function () use ($data, $items, $total, $collect, $request) {
            $order = Order::create([
                'reference'        => OrderController::makeReference(),
                'user_id'          => $request->user()?->id,
                'customer_name'    => $data['customer_name'],
                'customer_email'   => $data['customer_email'],
                'customer_phone'   => $data['customer_phone'],
                'currency'         => 'UGX',
                'subtotal'         => $total,
                'total'            => $total,
                'status'           => 'pending',
                'payment_method'   => 'cash',
                'payment_status'   => 'pending',
                'shipping_address' => $collect ? ['method' => 'collect', 'line1' => 'Collect from Vitorra, Kampala (ex-works)', 'country' => 'Uganda']
                    : ['method' => 'delivery_quote', 'line1' => $data['delivery_address'], 'country' => 'Uganda'],
                'installation_location' => $collect ? 'Collect from Vitorra, Kampala' : 'Delivery to be quoted: '.$data['delivery_address'],
                'notes'            => ! empty($data['company']) ? 'Company: '.$data['company'] : null,
            ]);

            foreach ($items as [$product, $qty, $lineTotal]) {
                $order->items()->create([
                    'product_id' => $product->id, 'product_name' => $product->name, 'product_slug' => $product->slug,
                    'options' => array_filter(['code' => $product->meta['code'] ?? null, 'ah' => $product->meta['ah'] ?? null]),
                    'quantity' => $qty, 'unit_price_ugx' => $product->price_ugx, 'unit_price_usd_cents' => 0, 'line_total' => $lineTotal,
                ]);
            }

            $lead = Enquiry::create(array_merge([
                'product_category' => 'VARTA',
                'name'    => $data['customer_name'],
                'email'   => $data['customer_email'],
                'phone'   => $data['customer_phone'],
                'company' => $data['company'] ?? null,
                'country' => 'Uganda',
                'message' => "Website order {$order->reference}: ".count($items).' Varta model(s), UGX '.number_format($total).'.',
                'requirements' => [
                    ['key' => 'order', 'label' => 'Website order', 'value' => $order->reference],
                    ['key' => 'delivery', 'label' => 'Collection', 'value' => $collect ? 'Collect ex-works, Kampala' : 'Delivery to be quoted: '.$data['delivery_address']],
                    ['key' => 'contact_opt_in', 'label' => 'WhatsApp/SMS reminders', 'value' => ! empty($data['contact_opt_in']) ? 'Yes' : 'No'],
                ],
                'assigned_to' => config('enquiries.default_team'),
            ], LeadSource::resolve($data['attribution'] ?? [])));
            $order->update(['enquiry_id' => $lead->id]);

            return $order;
        });

        $order->load('items');
        $online = config('payments.driver') !== 'manual';

        try {
            Mail::to($order->customer_email)->send(new VartaOrderConfirmation($order, $online));
            Mail::to(config('mail.team_address'))->send(new NewOrder($order));
            app(\App\Services\Teams\TeamsAlerts::class)->newOrder($order, reservation: false);
            \App\Support\Alerts::toModule('orders', 'orders', 'New order '.$order->reference, $order->customer_name.' · '.$order->money($order->total), '/admin/orders');
        } catch (\Throwable $e) {
            Log::warning('Varta order notifications failed', ['order' => $order->reference, 'error' => $e->getMessage()]);
        }

        return response()->json(['data' => $order, 'message' => 'Order received.'], 201);
    }
}
