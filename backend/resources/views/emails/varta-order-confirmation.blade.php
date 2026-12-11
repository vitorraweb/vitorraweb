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
Collection: from our office on Lumumba Avenue, Kampala. We import your
batteries to order and will call you when they arrive, usually within
1–2 weeks.
@else
Delivery: we will call you with a delivery price to {{ $order->shipping_address['line1'] ?? 'your address' }}.
Delivery is charged separately.
@endif

@if ($online)
▶ Pay securely online ({{ config('payments.card_enabled') ? 'card or Mobile Money' : 'MTN or Airtel Mobile Money' }}):
{{ $payUrl }}
@else
Our team will contact you to arrange payment.
@endif

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Questions? Just reply to this email and our team will help.

Vitorra Holdings Limited · vitorra.org
