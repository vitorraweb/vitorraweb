<?php

namespace App\Services\Telephony;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Africa's Talking Voice: the call instructions we answer callbacks with
 * (XML), and the one API call we make ourselves (ring a staff phone, then
 * connect the customer). Plain HTTP, no SDK. The API key is never logged.
 */
class AfricasTalking
{
    public function configured(): bool
    {
        return (bool) config('telephony.enabled') && filled(config('telephony.username')) && filled(config('telephony.api_key')) && filled(config('telephony.number'));
    }

    private function host(): string
    {
        return config('telephony.username') === 'sandbox' ? 'https://voice.sandbox.africastalking.com' : 'https://voice.africastalking.com';
    }

    /**
     * Ring $agent's phone from the Vitorra number; when they answer, our voice
     * callback connects them to the customer. Returns the session id, or null.
     */
    public function ringAgent(string $agent): ?string
    {
        try {
            $res = Http::asForm()->acceptJson()->timeout(15)
                ->withHeaders(['apiKey' => (string) config('telephony.api_key')])
                ->post($this->host().'/call', [
                    'username' => config('telephony.username'),
                    'from' => config('telephony.number'),
                    'to' => $agent,
                ]);
            $entry = $res->json('entries.0') ?? [];
            if ($res->successful() && ($entry['status'] ?? null) === 'Queued' && ! empty($entry['sessionId'])) {
                return (string) $entry['sessionId'];
            }
            Log::warning('Africa\'s Talking call not queued', ['status' => $res->status(), 'entry' => $entry, 'error' => $res->json('errorMessage')]);
        } catch (\Throwable $e) {
            Log::warning('Africa\'s Talking call failed', ['error' => $e->getMessage()]);
        }

        return null;
    }

    /* ── Call instructions ───────────────────────────────────────────────── */

    public static function say(string $text): string
    {
        return '<Say>'.e($text).'</Say>';
    }

    public static function menu(string $prompt, string $callbackUrl): string
    {
        return '<GetDigits timeout="8" numDigits="1" finishOnKey="#" callbackUrl="'.e($callbackUrl).'">'.self::say($prompt).'</GetDigits>';
    }

    /** @param list<string> $numbers */
    public static function dial(array $numbers, bool $record, string $callerId): string
    {
        return '<Dial phoneNumbers="'.e(implode(',', $numbers)).'" sequential="true" record="'.($record ? 'true' : 'false').'" callerId="'.e($callerId).'"/>';
    }

    public static function voicemail(string $prompt, string $callbackUrl): string
    {
        return '<Record finishOnKey="#" maxLength="120" trimSilence="true" playBeep="true" callbackUrl="'.e($callbackUrl).'">'.self::say($prompt).'</Record>';
    }

    public static function redirect(string $url): string
    {
        return '<Redirect>'.e($url).'</Redirect>';
    }

    public static function response(string ...$actions): string
    {
        return '<?xml version="1.0" encoding="UTF-8"?><Response>'.implode('', $actions).'</Response>';
    }
}
