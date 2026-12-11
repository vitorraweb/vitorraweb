<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Someone who walked in to the office, checked in at the front desk. */
class Visit extends Model
{
    public const OPEN = ['waiting', 'coming', 'busy'];

    protected $fillable = [
        'visitor_name', 'phone', 'email', 'company', 'reason', 'staff_id', 'note', 'status', 'alerted_ids', 'events',
        'checked_in_by', 'checked_in_at', 'escalated_at', 'answered_by', 'answered_at', 'eta_minutes',
        'met_by', 'met_at', 'left_at', 'outcome', 'enquiry_id', 'booking_id', 'consent_at',
    ];

    protected function casts(): array
    {
        return [
            'alerted_ids' => 'array', 'events' => 'array',
            'checked_in_at' => 'datetime', 'escalated_at' => 'datetime', 'answered_at' => 'datetime',
            'met_at' => 'datetime', 'left_at' => 'datetime', 'consent_at' => 'datetime',
        ];
    }

    public function staff(): BelongsTo
    {
        return $this->belongsTo(User::class, 'staff_id');
    }

    public function answeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'answered_by');
    }

    public function metBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'met_by');
    }

    public function isOpen(): bool
    {
        return in_array($this->status, self::OPEN, true);
    }

    public function log(string $text): void
    {
        $this->events = [...($this->events ?? []), ['at' => now()->toIso8601String(), 'text' => $text]];
    }
}
