<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class UnpaidOrderReminder extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your Vitorra order {$this->order->reference} is waiting");
    }

    public function content(): Content
    {
        $origin = rtrim((string) config('services.flutterwave.frontend_url'), '/');

        return new Content(text: 'emails.unpaid-order-reminder', with: [
            'payUrl' => $origin.'/order/'.$this->order->reference,
            'dueNow' => $this->order->amountDueNow(),
        ]);
    }
}
