<x-mail::message>
# You're invited

{{ $inviter }} invited you to join **{{ $workspace }}** on {{ config('app.name') }} as {{ $role === 'admin' ? 'an admin' : 'a '.$role }}.

@if (count($projects))
You'll have access to: {{ implode(', ', $projects) }}.
@endif

<x-mail::button :url="$url">
Join the workspace
</x-mail::button>

This link works for {{ $days }} days. If you weren't expecting it, you can ignore this email.
</x-mail::message>
