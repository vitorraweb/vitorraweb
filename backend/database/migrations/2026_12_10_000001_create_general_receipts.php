<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Finance's general receipts: money received from anyone, for anything,
        // filled in the console, numbered VHL-0001…, dated and timed when issued,
        // printed and then signed and stamped on paper.
        Schema::create('general_receipts', function (Blueprint $t) {
            $t->id();
            $t->string('number', 30)->unique();
            $t->timestamp('issued_at');
            $t->string('received_from', 150);
            $t->string('contact', 150)->nullable();
            $t->string('currency', 3)->default('UGX');
            $t->unsignedBigInteger('amount');
            $t->string('payment_for', 500);
            $t->string('business', 40)->nullable();
            $t->string('payment_type', 30)->nullable();
            $t->string('payment_method', 30);
            $t->string('payment_reference', 120)->nullable();
            $t->string('document_number', 60)->nullable(); // invoice / order the money is against
            $t->unsignedBigInteger('balance')->nullable();   // still owing after this payment
            $t->string('received_by', 120)->nullable();
            $t->string('status', 10)->default('issued');      // issued | void
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->index(['issued_at', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('general_receipts');
    }
};
