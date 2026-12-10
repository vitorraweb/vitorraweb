<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A general receipt: money received from anyone, for anything, numbered VHL-0001… */
class GeneralReceipt extends Model
{
    protected $guarded = ['id'];

    public const BUSINESSES = ['Fuel Eco Tech', 'SEAL', 'Coffee', 'Logistics', 'Batteries', 'Other'];

    public const TYPES = ['Product sale', 'Service', 'Deposit', 'Part payment', 'Full payment', 'Other'];

    public const METHODS = ['Cash', 'Mobile Money', 'Bank transfer', 'Cheque', 'Card'];

    protected function casts(): array
    {
        return ['issued_at' => 'datetime', 'amount' => 'integer', 'balance' => 'integer'];
    }

    /** VHL-0001, VHL-0002, … one running sequence (the width grows past 9999). */
    public static function nextNumber(): string
    {
        $last = static::orderByDesc('id')->value('number');
        $seq = $last ? ((int) substr($last, 4)) + 1 : 1;

        return 'VHL-'.str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }
}
