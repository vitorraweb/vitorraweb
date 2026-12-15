<?php

namespace App\Models\Concerns;

/**
 * Fields shared by quotations and invoices that print on the Finance team's
 * branded Coffee / FET templates (see App\Support\BrandedDocument).
 */
trait HasBrandedFields
{
    public const BUSINESSES = ['coffee', 'fet'];

    /** Columns that copy across verbatim when a quotation becomes an invoice. */
    public const BRANDED_FIELDS = [
        'business', 'customer_name', 'customer_email', 'customer_address', 'customer_attention',
        'customer_tax_id', 'customer_phone', 'currency', 'sales_contact', 'reference', 'incoterms',
        'port_of_loading', 'payment_terms', 'payment_schedule', 'inspection', 'shipment_schedule',
        'deposit_percent', 'tax_rate', 'tax_inclusive', 'tax_label', 'total_label', 'discount_percent',
    ];

    /**
     * Split an amount into [net, tax, gross] at the document's rate. With
     * tax_inclusive the amount already contains the tax and is taken apart;
     * otherwise the tax is added on top.
     *
     * @return array{0:int,1:int,2:int}
     */
    public function splitTax(int $amount, ?int $rate = null): array
    {
        $rate ??= (int) $this->tax_rate;
        if ($this->tax_inclusive) {
            $tax = (int) round($amount * $rate / (100 + $rate));

            return [$amount - $tax, $tax, $amount];
        }
        $tax = (int) round($amount * $rate / 100);

        return [$amount, $tax, $amount + $tax];
    }

    /** The document's discount in hundredths of a percent (10% = 1000); 0 when none. Quotations have none. */
    public function discountBasisPoints(): int
    {
        $pct = (float) ($this->getAttribute('discount_percent') ?? 0);

        return max(0, min(10000, (int) round($pct * 100)));
    }

    /** An amount with the discount taken off, rounded to the nearest minor unit (integer maths). */
    public function discounted(int $amount): int
    {
        $bp = $this->discountBasisPoints();

        return $bp === 0 ? $amount : $amount - intdiv($amount * $bp + 5000, 10000);
    }

    /** "10", "7.5": the percentage as people write it. */
    public function discountLabel(): string
    {
        return rtrim(rtrim(number_format($this->discountBasisPoints() / 100, 2, '.', ''), '0'), '.');
    }

    public function isBranded(): bool
    {
        return in_array($this->business, self::BUSINESSES, true);
    }
}
