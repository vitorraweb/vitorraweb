<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Minishlink\WebPush\VAPID;

/**
 * Creates the key pair that signs browser alerts and writes it to .env, once.
 * Prints only the public key; the private key never leaves the server file.
 *
 *   php artisan webpush:keys   then   php artisan config:cache
 */
class WebPushKeys extends Command
{
    protected $signature = 'webpush:keys';

    protected $description = 'Create the browser-alert (VAPID) keys in .env if they are missing';

    public function handle(): int
    {
        $path = base_path('.env');
        if (! is_file($path) || ! is_writable($path)) {
            $this->error('.env not found or not writable.');

            return self::FAILURE;
        }
        $env = (string) file_get_contents($path);
        if (preg_match('/^WEBPUSH_PRIVATE_KEY=.+$/m', $env)) {
            $this->info('Browser-alert keys are already set. Nothing changed.');

            return self::SUCCESS;
        }

        $keys = VAPID::createVapidKeys();
        $add = "\n# Browser alerts for the console (php artisan webpush:keys)\n"
            .'WEBPUSH_PUBLIC_KEY='.$keys['publicKey']."\n"
            .'WEBPUSH_PRIVATE_KEY='.$keys['privateKey']."\n";
        file_put_contents($path, rtrim($env, "\n")."\n".$add);

        $this->info('Browser-alert keys written to .env. Public key: '.$keys['publicKey']);
        $this->line('Now run: php artisan config:cache');

        return self::SUCCESS;
    }
}
