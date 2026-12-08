<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Customer reviews after a fitting or collection (planning/12 §4). Additive only. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('product_category', 20)->index();
            $t->unsignedTinyInteger('rating');
            $t->text('comment')->nullable();
            $t->string('display_name', 60);
            $t->string('town', 60)->nullable();
            $t->boolean('consent')->default(false);
            $t->string('status', 12)->default('pending')->index(); // pending | approved | rejected
            $t->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('reviewed_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reviews');
    }
};
