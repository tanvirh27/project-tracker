<?php

namespace App\Mail;

use App\Models\Invitation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Invitation $invitation, public string $url)
    {
    }

    public function envelope(): Envelope
    {
        $inviter = $this->invitation->inviter?->name ?? 'Someone';

        return new Envelope(subject: "{$inviter} invited you to {$this->invitation->workspace->name}");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.invitation', with: [
            'inviter'   => $this->invitation->inviter?->name ?? 'Someone',
            'workspace' => $this->invitation->workspace->name,
            'role'      => $this->invitation->role,
            'projects'  => $this->invitation->projects->pluck('name')->all(),
            'url'       => $this->url,
            'days'      => Invitation::TTL_DAYS,
        ]);
    }
}
