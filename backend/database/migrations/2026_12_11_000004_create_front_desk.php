<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The front desk: visits booked ahead, and every visitor who walks in. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visit_bookings', function (Blueprint $table) {
            $table->id();
            $table->string('visitor_name');
            $table->string('phone', 30);
            $table->string('company')->nullable();
            $table->string('reason', 20);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); // with whom; null = anyone in Sales
            $table->dateTime('starts_at');                                             // UTC
            $table->unsignedSmallInteger('minutes')->default(30);
            $table->string('note', 500)->nullable();
            $table->string('status', 20)->default('booked');                           // booked | arrived | cancelled
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('reminded_at')->nullable();
            $table->string('cancel_reason', 200)->nullable();
            $table->timestamps();
            $table->index(['starts_at', 'status']);
            $table->index(['user_id', 'starts_at']);
        });

        Schema::create('visits', function (Blueprint $table) {
            $table->id();
            $table->string('visitor_name');
            $table->string('phone', 30)->index();
            $table->string('email')->nullable();
            $table->string('company')->nullable();
            $table->string('reason', 20);
            $table->foreignId('staff_id')->nullable()->constrained('users')->nullOnDelete(); // the person they came to meet
            $table->string('note', 500)->nullable();
            $table->string('status', 20)->default('waiting');  // waiting | coming | busy | met | left
            $table->json('alerted_ids')->nullable();
            $table->json('events')->nullable();                // [{at, text}] for the visitor's timeline
            $table->foreignId('checked_in_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('checked_in_at');
            $table->dateTime('escalated_at')->nullable();
            $table->foreignId('answered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('answered_at')->nullable();
            $table->unsignedSmallInteger('eta_minutes')->nullable();
            $table->foreignId('met_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('met_at')->nullable();
            $table->dateTime('left_at')->nullable();
            $table->string('outcome', 30)->nullable();         // enquiry | seen | collected | meeting | left_unseen
            $table->foreignId('enquiry_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('booking_id')->nullable()->constrained('visit_bookings')->nullOnDelete();
            $table->dateTime('consent_at');
            $table->timestamps();
            $table->index(['status', 'checked_in_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visits');
        Schema::dropIfExists('visit_bookings');
    }
};
