<?php

namespace App\Services\Telephony;

use App\Models\Enquiry;
use App\Models\Order;
use App\Models\Prospect;

/**
 * Who is calling: the most recent enquiry, order or prospect with this phone
 * number (matched on the last nine digits, so "0772 123456" = "+256772123456").
 *
 * @return array{name: ?string, email: ?string, prospect_id: ?int, source: ?string}
 */
class CallerMatch
{
    public function find(string $number): array
    {
        $tail = substr(preg_replace('/\D/', '', $number) ?? '', -9);
        $none = ['name' => null, 'email' => null, 'prospect_id' => null, 'source' => null];
        if (strlen($tail) < 9) {
            return $none;
        }
        $like = '%'.implode('%', str_split($tail)).'%'; // digits in order, any spacing in between

        $match = fn ($rows, string $col) => $rows->first(fn ($r) => substr(preg_replace('/\D/', '', (string) $r->{$col}), -9) === $tail);

        if ($e = $match(Enquiry::where('phone', 'like', $like)->latest()->limit(20)->get(['name', 'email', 'phone']), 'phone')) {
            return ['name' => $e->name, 'email' => mb_strtolower((string) $e->email) ?: null, 'prospect_id' => null, 'source' => 'enquiry'];
        }
        if ($o = $match(Order::where('customer_phone', 'like', $like)->latest()->limit(20)->get(['customer_name', 'customer_email', 'customer_phone']), 'customer_phone')) {
            return ['name' => $o->customer_name, 'email' => mb_strtolower((string) $o->customer_email) ?: null, 'prospect_id' => null, 'source' => 'order'];
        }
        if ($p = $match(Prospect::where('phone', 'like', $like)->latest()->limit(20)->get(['id', 'name', 'email', 'phone']), 'phone')) {
            return ['name' => $p->name, 'email' => $p->email ? mb_strtolower($p->email) : null, 'prospect_id' => $p->id, 'source' => 'prospect'];
        }

        return $none;
    }
}
