<?php

namespace App\Console\Commands;

use App\Mail\UnpaidOrderReminder;
use App\Models\Order;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;

/**
 * One friendly email to a customer who started a website order (FET buy page
 * or Varta shop) but did not pay, between 1 and 24 hours after they placed it.
 * Once per order, ever. It is about their own order, so it is not marketing;
 * WhatsApp/SMS follow-up stays with the sales team, and only for customers who
 * ticked the reminders box (shown on the lead as "WhatsApp/SMS reminders: Yes").
 */
class RemindUnpaidWebsiteOrders extends Command
{
    protected $signature = 'orders:remind-unpaid {--dry-run}';

    protected $description = 'Email customers who left a website order unpaid (once per order).';

    public function handle(): int
    {
        if (config('payments.driver') === 'manual') {
            $this->info('Online payment is off; nothing to remind.');

            return self::SUCCESS;
        }

        $orders = Order::with('enquiry:id,message')
            ->where('payment_status', 'pending')
            ->whereNotIn('status', ['cancelled'])
            ->whereBetween('created_at', [now()->subDay(), now()->subHour()])
            ->whereNotNull('enquiry_id')
            ->get()
            ->filter(fn (Order $o) => str_starts_with((string) $o->enquiry?->message, 'Website order'));

        $sent = 0;
        foreach ($orders as $order) {
            // Cache::add is atomic: a second run (or overlap) cannot email twice.
            if (! Cache::add("order-reminded:{$order->id}", now()->toIso8601String(), now()->addDays(30))) {
                continue;
            }
            if ($this->option('dry-run')) {
                Cache::forget("order-reminded:{$order->id}");
                $this->line("Would remind {$order->reference}");

                continue;
            }
            Mail::to($order->customer_email)->send(new UnpaidOrderReminder($order));
            $sent++;
        }

        $this->info("Reminders sent: {$sent}");

        return self::SUCCESS;
    }
}
