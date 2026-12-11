<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One row per browser a staff member switched console alerts on in.
        Schema::create('push_subscriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('endpoint');
            $t->string('endpoint_hash', 64)->unique();
            $t->string('public_key', 255);
            $t->string('auth_token', 255);
            $t->string('content_encoding', 20)->default('aes128gcm');
            $t->string('user_agent', 255)->nullable();
            $t->timestamp('last_used_at')->nullable();
            $t->timestamps();
        });

        // Which kinds of alert a person wants in their browser (all on unless switched off).
        Schema::table('users', function (Blueprint $t) {
            $t->json('alert_prefs')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('alert_prefs'));
    }
};
