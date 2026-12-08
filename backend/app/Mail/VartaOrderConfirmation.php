<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class VartaOrderConfirmation extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Order $order, public readonly bool $online = false) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your Varta battery order {$this->order->reference}");
    }

    public function content(): Content
    {
        $origin = rtrim((string) config('services.flutterwave.frontend_url'), '/');

        return new Content(text: 'emails.varta-order-confirmation', with: [
            'online' => $this->online,
            'payUrl' => $origin.'/order/'.$this->order->reference,
        ]);
    }
}
