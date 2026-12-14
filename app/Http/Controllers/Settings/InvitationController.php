<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Mail\InvitationMail;
use App\Models\Invitation;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class InvitationController extends Controller
{
    public function store(Request $request, Workspace $workspace): JsonResponse
    {
        $inviter = $request->user();
        $role = $workspace->roleOf($inviter);
        abort_unless(in_array($role, ['owner', 'admin'], true), 403);

        $data = $this->validated($request, $workspace, creating: true);
        abort_if($data['role'] === 'admin' && $role !== 'owner', 403, 'Only the owner can invite admins.');

        $email = strtolower(trim($data['email']));
        $existing = User::whereRaw('lower(email) = ?', [$email])->first();
        if ($existing && $workspace->roleOf($existing)) {
            throw ValidationException::withMessages(['email' => 'This person is already in your workspace.']);
        }

        [$invitation, $token] = DB::transaction(function () use ($workspace, $inviter, $data, $email) {
            // A new invite to the same address replaces the old one.
            $workspace->invitations()->whereNull('accepted_at')->whereRaw('lower(email) = ?', [$email])->delete();
            $invitation = new Invitation(['workspace_id' => $workspace->id, 'invited_by' => $inviter->id, 'email' => $email, 'role' => $data['role']]);
            $token = $invitation->issueToken();
            $invitation->projects()->sync($this->projectAccess($data));

            return [$invitation, $token];
        });

        return $this->sent($invitation, $token, 201);
    }

    /** Change a pending invite's role or project access. */
    public function update(Request $request, Invitation $invitation): JsonResponse
    {
        $role = $invitation->workspace->roleOf($request->user());
        abort_unless(in_array($role, ['owner', 'admin'], true), 403);
        abort_if($invitation->accepted_at !== null, 422, 'This invite was already accepted.');

        $data = $this->validated($request, $invitation->workspace, creating: false);
        abort_if(($data['role'] ?? null) === 'admin' && $role !== 'owner', 403, 'Only the owner can invite admins.');

        if (isset($data['role'])) {
            $invitation->update(['role' => $data['role']]);
        }
        if (array_key_exists('projects', $data)) {
            $invitation->projects()->sync($this->projectAccess($data + ['role' => $invitation->role]));
        }

        return response()->json(['data' => PeopleController::invitationSummary($invitation->fresh(['projects', 'inviter']))]);
    }

    /** Sends a fresh link (the old one stops working). */
    public function resend(Request $request, Invitation $invitation): JsonResponse
    {
        abort_unless($invitation->workspace->canManage($request->user()), 403);
        abort_if($invitation->accepted_at !== null, 422, 'This invite was already accepted.');

        return $this->sent($invitation, $invitation->issueToken(), 200);
    }

    public function destroy(Request $request, Invitation $invitation): JsonResponse
    {
        abort_unless($invitation->workspace->canManage($request->user()), 403);
        $invitation->delete();

        return response()->json(['message' => 'Invite cancelled.']);
    }

    /** Public: what an invite link is for, so the join page can explain it. */
    public function show(string $token): JsonResponse
    {
        $invitation = Invitation::findByToken($token);
        abort_unless($invitation, 404, 'This invite link isn’t valid.');
        $invitation->load('workspace', 'inviter', 'projects');

        return response()->json(['data' => [
            'email'       => $invitation->email,
            'workspace'   => $invitation->workspace->name,
            'invited_by'  => $invitation->inviter?->name,
            'role'        => $invitation->role,
            'projects'    => $invitation->projects->pluck('name'),
            'status'      => $invitation->accepted_at ? 'accepted' : ($invitation->expires_at->isPast() ? 'expired' : 'pending'),
            'has_account' => User::whereRaw('lower(email) = ?', [strtolower($invitation->email)])->exists(),
        ]]);
    }

    public function accept(Request $request, string $token): JsonResponse
    {
        $user = $request->user();
        $invitation = Invitation::findByToken($token);
        abort_unless($invitation && $invitation->isPending(), 410, 'This invite has expired or was already used. Ask for a new one.');
        abort_unless($invitation->matchesEmail($user->email), 403, "This invite is for {$invitation->email}. Sign in with that email to accept it.");
        abort_if($invitation->workspace->owner_id === $user->id, 422, 'You already own this workspace.');

        $invitation->acceptFor($user);

        return response()->json(['message' => 'You joined the workspace.', 'workspace' => $invitation->workspace->name]);
    }

    private function validated(Request $request, Workspace $workspace, bool $creating): array
    {
        $projectIds = $workspace->projects()->pluck('id')->all();

        return $request->validate([
            'email'             => [$creating ? 'required' : 'prohibited', 'email', 'max:255'],
            'role'              => [$creating ? 'required' : 'sometimes', Rule::in(WorkspaceMember::ROLES)],
            'projects'          => [$creating ? 'present' : 'sometimes', 'array'],
            'projects.*.id'     => ['required', 'integer', 'distinct', Rule::in($projectIds)],
            'projects.*.access' => ['required', Rule::in(['edit', 'view'])],
        ], ['projects.*.id.in' => 'That project isn’t in this workspace.']);
    }

    private function projectAccess(array $data): array
    {
        return collect($data['projects'] ?? [])->mapWithKeys(fn ($p) => [
            $p['id'] => ['access' => $data['role'] === 'viewer' ? 'view' : $p['access']],
        ])->all();
    }

    /** Emails the link; the link is also returned so it can be shared by hand if email fails. */
    private function sent(Invitation $invitation, string $token, int $status): JsonResponse
    {
        $invitation->load('workspace', 'inviter', 'projects');
        $url = $invitation->url($token);

        try {
            Mail::to($invitation->email)->send(new InvitationMail($invitation, $url));
            $mailed = true;
        } catch (Throwable $e) {
            report($e);
            $mailed = false;
        }

        return response()->json([
            'data'       => PeopleController::invitationSummary($invitation),
            'invite_url' => $url,
            'emailed'    => $mailed,
        ], $status);
    }
}
