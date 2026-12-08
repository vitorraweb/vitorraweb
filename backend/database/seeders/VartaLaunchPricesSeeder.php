<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Launch selling prices for the 8 Varta models with firm EADL prices
 * (planning/12-digital-sales-decisions.md §1): retail, 35% gross margin,
 * VAT included, ex-works Kampala. Selling prices only, never cost.
 *
 * Sets a price only where none exists, so it never overwrites a price Finance
 * has since changed in Admin → Products. Run after VartaRangeSeeder:
 *
 *   php artisan db:seed --class=VartaLaunchPricesSeeder --force
 */
class VartaLaunchPricesSeeder extends Seeder
{
    public const PRICES = [
        ['A14', 40, 470_000], ['B31', 45, 525_000], ['E24', 70, 780_000],
        ['C30', 54, 670_000], ['E44', 77, 910_000],
        ['LFS60', 60, 695_000], ['LFS75', 75, 815_000],
        ['J3', 125, 1_550_000],
    ];

    public function run(): void
    {
        foreach (self::PRICES as [$code, $ah, $ugx]) {
            $p = Product::where('slug', VartaRangeSeeder::slugFor($code, $ah))->first();
            if ($p && ! $p->price_ugx) {
                $p->update(['price_ugx' => $ugx]);
            }
        }
    }
}
