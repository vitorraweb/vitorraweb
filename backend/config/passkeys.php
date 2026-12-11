<?php

/*
 * Face ID / fingerprint sign-in for the console (WebAuthn passkeys).
 * The relying party is the website's own domain; the API checks that each
 * passkey answer came from one of these origins.
 */
return [
    'rp_id' => env('PASSKEY_RP_ID', 'vitorra.org'),
    'rp_name' => 'Vitorra',
    'origins' => array_values(array_filter(array_map('trim', explode(',', (string) env('PASSKEY_ORIGINS', 'https://vitorra.org,https://www.vitorra.org'))))),
    // Seconds a challenge stays valid.
    'timeout' => 120,
];
