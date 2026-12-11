<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Security notice: a new device can now sign in to this account with Face ID. */
class FaceIdAdded extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public readonly User $user, public readonly string $device) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Face ID was set up on your Vitorra account');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.face-id-added', with: [
            'firstName' => trim(explode(' ', (string) $this->user->name)[0]) ?: $this->user->name,
            'device' => $this->device,
            'when' => now('Africa/Kampala')->format('j M Y, H:i'),
        ]);
    }
}
