Your Varta battery order — Vitorra Holdings
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Hi {{ $order->customer_name }},

Thank you for your order. Prices include VAT.

Order reference:  {{ $order->reference }}
Placed:           {{ $order->created_at->format('d M Y, H:i') }} (EAT)

Your batteries
──────────────────────────────────────
@foreach ($order->items as $item)
{{ $item->quantity }} × {{ $item->product_name }}
    {{ $order->money($order->unitPrice($item)) }} each — {{ $order->money($item->line_total) }}
@endforeach
──────────────────────────────────────
Total:  {{ $order->money($order->total) }}

@if (($order->shipping_address['method'] ?? 'collect') === 'collect')
Collection: from our Kampala store (ex-works). We will call you when your
batteries are ready to collect.
@else
Delivery: we will call you with a delivery price to {{ $order->shipping_address['line1'] ?? 'your address' }}.
Delivery is charged separately.
@endif

@if ($online)
▶ Pay securely online (card or Mobile Money):
{{ $payUrl }}
@else
Our team will contact you to arrange payment.
@endif

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Questions? Just reply to this email and our team will help.

Vitorra Holdings Limited · vitorra.org
