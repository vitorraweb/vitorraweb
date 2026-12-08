<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ReviewRequest extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'How did we do? One minute to rate your order');
    }

    public function content(): Content
    {
        $origin = rtrim((string) config('services.flutterwave.frontend_url'), '/');

        return new Content(text: 'emails.review-request', with: ['url' => $origin.'/order/'.$this->order->reference.'?review=1']);
    }
}
