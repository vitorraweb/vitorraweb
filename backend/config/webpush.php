<?php

/*
|--------------------------------------------------------------------------
| Browser alerts (Web Push)
|--------------------------------------------------------------------------
|
| The VAPID key pair that signs console alerts sent to staff browsers.
| Create it once on the server with `php artisan webpush:keys` (writes both
| to .env and prints only the public key), then config:cache. Without keys,
| alerts still appear in the console; only browser alerts are skipped.
|
*/

return [
    'public_key' => env('WEBPUSH_PUBLIC_KEY'),
    'private_key' => env('WEBPUSH_PRIVATE_KEY'),
    'subject' => env('WEBPUSH_SUBJECT', 'mailto:support@vitorra.org'),
    'timeout' => 8,
];
