<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Every call through the Vitorra number (Africa's Talking): in or out,
        // who it was, who answered, how long, the recording when kept.
        Schema::create('phone_calls', function (Blueprint $t) {
            $t->id();
            $t->string('session_id', 120)->unique();
            $t->string('direction', 10);                 // inbound | outbound
            $t->string('customer_number', 30)->index();  // the outside party, E.164
            $t->string('line', 20)->nullable();          // FET | VARTA | GENERAL (inbound menu)
            $t->string('status', 20)->default('ringing'); // ringing | answered | missed | voicemail | failed
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); // who answered / who called
            $t->string('customer_name', 150)->nullable();
            $t->string('customer_email', 190)->nullable()->index();
            $t->foreignId('enquiry_id')->nullable()->constrained()->nullOnDelete();
            $t->unsignedInteger('duration_seconds')->default(0);
            $t->string('recording_url', 500)->nullable();
            $t->string('cost', 30)->nullable();          // as Africa's Talking reports it, e.g. "UGX 120.0000"
            $t->string('hangup_cause', 60)->nullable();
            $t->timestamp('called_back_at')->nullable(); // a missed call that someone has since returned
            $t->timestamp('started_at')->nullable();
            $t->timestamp('ended_at')->nullable();
            $t->timestamps();
            $t->index(['status', 'started_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('phone_calls');
    }
};
