Your order is waiting — Vitorra Holdings
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Hi {{ $order->customer_name }},

You started an order on our website but the payment did not go through.
Nothing has been charged. Your order is saved:

Order reference:  {{ $order->reference }}
@foreach ($order->items as $item)
{{ $item->quantity }} × {{ $item->product_name }}
@endforeach
@if ($order->preferred_installation_date)
Fitting booked:   {{ $order->preferred_installation_date->format('l d M Y') }}
@endif

▶ Finish paying ({{ $order->money($dueNow) }}), by {{ config('payments.card_enabled') ? 'Mobile Money or card' : 'MTN or Airtel Mobile Money' }}:
{{ $payUrl }}

If something went wrong or you have a question, just reply to this email
or WhatsApp us, and we will help you finish.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Vitorra Holdings Limited · vitorra.org
