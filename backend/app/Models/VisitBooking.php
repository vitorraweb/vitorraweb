<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A visit booked ahead (by phone or WhatsApp), shown on the front desk. */
class VisitBooking extends Model
{
    protected $fillable = ['visitor_name', 'phone', 'company', 'reason', 'user_id', 'starts_at', 'minutes', 'note', 'status', 'created_by', 'reminded_at', 'cancel_reason'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'reminded_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
