<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * The Varta battery range as product records (category VARTA), one per model,
 * from database/data/varta-range.json (EADL's export specifications, no prices).
 *
 * Prices are NEVER set here. Finance enters each approved selling price
 * (UGX, VAT inclusive) in Admin → Products; a model with no price shows
 * "Price on quote" on the website and can only be quoted, not bought online.
 * Re-running is safe: it adds missing models and refreshes specifications,
 * and never touches a price or the published flag once a row exists.
 *
 *   php artisan db:seed --class=VartaRangeSeeder --force
 */
class VartaRangeSeeder extends Seeder
{
    public const NAMES = [
        'silver' => 'Silver Dynamic', 'blue' => 'Blue Dynamic', 'black' => 'Black Dynamic',
        'efb' => 'Blue Dynamic EFB', 'agm' => 'Silver Dynamic AGM', 'heavy' => 'Promotive Heavy Duty', 'pro' => 'Professional',
    ];

    public static function slugFor(string $code, int $ah): string
    {
        return 'varta-'.strtolower(preg_replace('/[^A-Za-z0-9]+/', '-', $code)).'-'.$ah;
    }

    public function run(): void
    {
        $data = json_decode((string) file_get_contents(database_path('data/varta-range.json')), true);

        foreach ($data['models'] as $m) {
            $slug = self::slugFor($m['code'], $m['ah']);
            $meta = ['series' => $m['series'], 'code' => $m['code'], 'ah' => $m['ah'], 'cca' => $m['cca'],
                'casing' => $m['casing'], 'size' => $m['size'], 'kg' => $m['kg'], 'ean' => $m['ean'],
                'vat_inclusive' => true, 'delivery_term' => 'Ex-works Vitorra, Kampala'];

            $product = Product::where('slug', $slug)->first();
            if ($product) {
                $product->update(['meta' => array_merge($product->meta ?? [], $meta)]);
                continue;
            }

            Product::create([
                'name'         => 'Varta '.(self::NAMES[$m['series']] ?? 'battery')." {$m['code']} {$m['ah']}Ah",
                'slug'         => $slug,
                'category'     => 'VARTA',
                'description'  => "Varta {$m['ah']}Ah, {$m['cca']} A cold start, case {$m['casing']}, {$m['size']}.",
                'price_ugx'    => null,
                'is_published' => true,
                'images'       => [],
                'meta'         => $meta,
            ]);
        }
    }
}
