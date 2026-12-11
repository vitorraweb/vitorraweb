<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Face ID / fingerprint sign-in: one row per device a person has set up. Only the public half is stored. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('passkeys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);                       // "iPhone", set from the device
            $table->string('credential_id', 512);             // base64url
            $table->char('credential_hash', 64)->unique();    // sha256 of credential_id, for lookup
            $table->text('record');                           // the library's credential record (public key, counter), JSON
            $table->dateTime('last_used_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('passkeys');
    }
};
