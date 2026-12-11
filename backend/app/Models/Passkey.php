<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A device that can sign a staff member in with Face ID or a fingerprint. Holds only the public key. */
class Passkey extends Model
{
    protected $fillable = ['user_id', 'name', 'credential_id', 'credential_hash', 'record', 'last_used_at'];

    protected $hidden = ['record', 'credential_id', 'credential_hash'];

    protected function casts(): array
    {
        return ['last_used_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
