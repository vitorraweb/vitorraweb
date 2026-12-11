<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Battery quote requests sent before 11 Dec 2026 arrived untagged (the form had
        // no VARTA business). Their message always starts with this line, so file them.
        DB::table('enquiries')
            ->where(fn ($q) => $q->whereNull('product_category')->orWhere('product_category', ''))
            ->where('message', 'like', 'Varta battery quote request:%')
            ->update(['product_category' => 'VARTA']);
    }

    public function down(): void
    {
        // Left as VARTA: telling re-tagged rows from newly tagged ones isn't possible.
    }
};
