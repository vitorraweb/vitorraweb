<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Review extends Model
{
    /** Nothing is shown publicly until this many reviews are approved. */
    public const MIN_TO_SHOW = 5;

    protected $fillable = ['order_id', 'product_category', 'rating', 'comment', 'display_name', 'town', 'consent', 'status', 'reviewed_by', 'reviewed_at'];

    protected $casts = ['consent' => 'boolean', 'rating' => 'integer', 'reviewed_at' => 'datetime'];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
