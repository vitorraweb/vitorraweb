<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A call through the Vitorra number (App\Http\Controllers\Api\TelephonyController). */
class PhoneCall extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['started_at' => 'datetime', 'ended_at' => 'datetime', 'called_back_at' => 'datetime', 'duration_seconds' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isMissed(): bool
    {
        return in_array($this->status, ['missed', 'voicemail'], true);
    }
}
