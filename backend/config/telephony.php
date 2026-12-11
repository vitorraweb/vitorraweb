<?php

/*
|--------------------------------------------------------------------------
| Phone line (Africa's Talking Voice)
|--------------------------------------------------------------------------
|
| Off until the Africa's Talking account and Ugandan voice number exist.
| Then set, in the backend .env (and config:cache):
|   TELEPHONY_ENABLED=true
|   AT_USERNAME=<app username>        (sandbox while testing)
|   AT_API_KEY=<api key>              (never printed or logged)
|   AT_VOICE_NUMBER=+256…             (the number customers call)
|   TELEPHONY_CALLBACK_SECRET=<long random string>
| In the Africa's Talking dashboard, point the number's voice callback at
|   https://api.vitorra.org/api/telephony/voice/<TELEPHONY_CALLBACK_SECRET>
| Who answers each line, opening hours and recording are set in the console
| (Settings → Phone line).
|
*/

return [
    'enabled' => (bool) env('TELEPHONY_ENABLED', false),
    'username' => env('AT_USERNAME'),
    'api_key' => env('AT_API_KEY'),
    'number' => env('AT_VOICE_NUMBER'),
    'callback_secret' => env('TELEPHONY_CALLBACK_SECRET'),
    'timezone' => 'Africa/Kampala',

    // The menu callers hear: key => [line, what they hear]. Line keys match enquiry products.
    'lines' => [
        '1' => ['line' => 'FET', 'label' => 'Fuel Eco Tech'],
        '2' => ['line' => 'VARTA', 'label' => 'Varta batteries'],
        '3' => ['line' => 'GENERAL', 'label' => 'anything else'],
    ],
];
