<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A discount on an invoice, as a percentage Finance types per customer
 * (e.g. 10 or 7.5). It comes off the prices before VAT; discount_amount keeps
 * the amount taken off (before VAT) so documents can print it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->decimal('discount_percent', 5, 2)->nullable()->after('tax_inclusive');
            $table->bigInteger('discount_amount')->default(0)->after('discount_percent');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['discount_percent', 'discount_amount']);
        });
    }
};
