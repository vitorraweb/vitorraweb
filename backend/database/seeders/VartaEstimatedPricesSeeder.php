<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Online selling prices for the 74 Varta models EADL has not yet priced
 * (planning/12-digital-sales-decisions.md §1a, approved by John Oluwaseyi,
 * 9 Dec 2026). Selling prices only, never cost.
 *
 * Each is the retail price (35% margin, 18% VAT, rounded up to UGX 5,000)
 * of an ESTIMATED landed cost raised by 15%, so a price stays profitable
 * even if the estimate is 15% too low. Mirror-image twins of a firm-priced
 * model (A13/A15, B32 to B34, E23) take the twin's firm price instead.
 *
 * Sets a price only where none exists (never overwrites Finance's edits) and
 * marks the product meta price_basis = "estimate" so the console can tell
 * which prices to replace when EADL's full list arrives. Run after
 * VartaRangeSeeder and VartaLaunchPricesSeeder:
 *
 *   php artisan db:seed --class=VartaEstimatedPricesSeeder --force
 */
class VartaEstimatedPricesSeeder extends Seeder
{
    public const PRICES = [
        ['A13', 40, 470_000], ['A15', 40, 470_000], ['B18', 44, 590_000], ['B36', 44, 585_000],
        ['B32', 45, 525_000], ['B33', 45, 525_000], ['B34', 45, 525_000], ['C22', 52, 680_000],
        ['D24', 60, 785_000], ['D43', 60, 780_000], ['D47', 60, 775_000], ['D48', 60, 775_000],
        ['D59', 60, 770_000], ['E23', 70, 780_000], ['E43', 72, 920_000], ['E11', 74, 950_000],
        ['E12', 74, 945_000], ['F16', 80, 1_020_000], ['F17', 80, 1_020_000], ['G3', 95, 1_185_000],
        ['G7', 95, 1_175_000], ['G8', 95, 1_175_000], ['C6', 52, 740_000], ['D21', 61, 850_000],
        ['D15', 63, 880_000], ['E38', 74, 1_010_000], ['F18', 85, 1_140_000], ['F19', 85, 1_145_000],
        ['H3', 100, 1_315_000], ['I1', 110, 1_440_000], ['LFS52', 52, 670_000], ['LED60', 60, 810_000],
        ['LED70', 70, 935_000], ['LFS74', 74, 945_000], ['LED80', 80, 1_060_000], ['LED95', 95, 1_235_000],
        ['LFS95', 95, 1_190_000], ['LFS105M', 105, 1_310_000], ['LFS105N', 105, 1_310_000], ['LFS120', 120, 1_530_000],
        ['LFD140', 140, 1_805_000], ['LED190', 190, 2_420_000], ['LED240', 240, 3_020_000], ['B39', 45, 620_000],
        ['C20', 55, 760_000], ['D33', 66, 900_000], ['F10', 88, 1_185_000], ['H4', 100, 1_400_000],
        ['H5', 100, 1_390_000], ['H9', 100, 1_335_000], ['H16', 105, 1_395_000], ['H17', 105, 1_395_000],
        ['I18', 110, 1_520_000], ['I2', 110, 1_570_000], ['I5', 110, 1_495_000], ['I6', 110, 1_530_000],
        ['I16', 120, 1_705_000], ['I8', 120, 1_685_000], ['I9', 120, 1_625_000], ['J1', 125, 1_695_000],
        ['J2', 125, 1_695_000], ['J5', 130, 1_845_000], ['J10', 135, 1_865_000], ['K8', 140, 1_920_000],
        ['K11', 143, 1_960_000], ['K4', 143, 2_005_000], ['K7', 145, 1_985_000], ['M11', 154, 2_115_000],
        ['L2', 155, 2_140_000], ['M9', 170, 2_335_000], ['M12', 180, 2_465_000], ['M18', 180, 2_435_000],
        ['M7', 180, 2_445_000], ['N9', 225, 3_070_000],
    ];

    public function run(): void
    {
        foreach (self::PRICES as [$code, $ah, $ugx]) {
            $p = Product::where('slug', VartaRangeSeeder::slugFor($code, $ah))->first();
            if ($p && ! $p->price_ugx) {
                $p->update([
                    'price_ugx' => $ugx,
                    'meta'      => array_merge($p->meta ?? [], ['price_basis' => 'estimate']),
                ]);
            }
        }
    }
}
