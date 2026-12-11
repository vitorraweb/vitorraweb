<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Active payment driver
    |--------------------------------------------------------------------------
    |
    | The gateway used to take payment. Until a provider account is live this
    | stays "manual" — orders are placed and the team confirms payment offline.
    | Supported: manual | flutterwave (live). Scaffolded: paypal | stripe.
    |
    | "flutterwave" is the live gateway (UGX cards + MTN/Airtel mobile money,
    | plus USD cards) — set its keys in config/services.php, generate a webhook
    | secret hash in the Flutterwave dashboard, and set FLUTTERWAVE_SECRET_HASH.
    |
    */

    'driver' => env('PAYMENT_DRIVER', 'manual'),

    /*
    |--------------------------------------------------------------------------
    | Currencies
    |--------------------------------------------------------------------------
    |
    | Flutterwave settles both UGX (cards + MTN/Airtel mobile money) and USD
    | (cards). EUR invoices/orders stay offline. Credentials live in
    | config/services.php.
    |
    */

    'currencies' => env('PAYMENT_CARD_ENABLED', false) ? ['UGX', 'USD'] : ['UGX'],

    /*
    |--------------------------------------------------------------------------
    | Card payments
    |--------------------------------------------------------------------------
    |
    | Off until Flutterwave actually shows card on our live hosted checkout
    | (audit 11 Dec 2026: a "card" link in UGX showed mobile money only, and
    | in USD "No Payment method available"). While off, customer wording says
    | MTN or Airtel Mobile Money only, and USD (card-only) can't be paid
    | online. Turn on with PAYMENT_CARD_ENABLED=true + config:cache once
    | Flutterwave confirms, together with NEXT_PUBLIC_CARD_PAYMENTS=on on Vercel.
    |
    */

    'card_enabled' => (bool) env('PAYMENT_CARD_ENABLED', false),

    /*
    |--------------------------------------------------------------------------
    | FET online deposit
    |--------------------------------------------------------------------------
    |
    | A customer buying FET online may pay a refundable deposit now and the
    | balance when the device is fitted. Amount per device, in UGX. Finance sets
    | the real figure; 200,000 is a placeholder (Dec 2026). 0 switches the
    | deposit option off (full payment only).
    |
    */

    'fet_deposit_ugx' => (int) env('FET_DEPOSIT_UGX', 200000),

    /*
    | Pay in parts (FET): the deposit now, then the balance in this many equal
    | monthly payments starting a month after fitting, no fee, for orders of
    | up to 2 vehicles (planning/12 §2). 0 switches it off. Uses the same
    | instalment plans staff already manage in Admin → Orders.
    */

    'fet_pay_in_parts_months' => (int) env('FET_PAY_IN_PARTS_MONTHS', 3),

];
