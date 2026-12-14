<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\ProjectMember;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PeopleController extends Controller
{
    /** Everyone in the workspace, pending invites, and the projects access can be given to. */
    public function index(Request $request, Workspace $workspace): JsonResponse
    {
        $user = $request->user();
        abort_unless($workspace->canManage($user), 403);

        $workspace->load('owner');
        $projects   = $workspace->projects()->orderBy('name')->get(['id', 'name', 'color', 'status']);
        $projectIds = $projects->pluck('id');
        $access     = ProjectMember::whereIn('project_id', $projectIds)->get()->groupBy('user_id');

        $owner = [
            'id'       => null,
            'user'     => $this->person($workspace->owner),
            'role'     => 'owner',
            'is_you'   => $workspace->owner_id === $user->id,
            'projects' => $projects->map(fn ($p) => ['id' => $p->id, 'access' => 'edit'])->values(),
        ];

        $members = $workspace->members()->with('user')->orderBy('created_at')->get()
            ->map(fn (WorkspaceMember $m) => [
                'id'       => $m->id,
                'user'     => $this->person($m->user),
                'role'     => $m->role,
                'is_you'   => $m->user_id === $user->id,
                'projects' => ($access[$m->user_id] ?? collect())
                    ->map(fn ($a) => ['id' => $a->project_id, 'access' => $m->role === 'viewer' ? 'view' : $a->access])->values(),
            ]);

        $invitations = $workspace->invitations()->whereNull('accepted_at')->with('projects:id', 'inviter:id,name')->latest()->get()
            ->map(fn (Invitation $i) => self::invitationSummary($i));

        return response()->json(['data' => [
            'workspace'   => ['id' => $workspace->id, 'name' => $workspace->name, 'your_role' => $workspace->roleOf($user)],
            'projects'    => $projects,
            'members'     => collect([$owner])->concat($members)->values(),
            'invitations' => $invitations,
        ]]);
    }

    public function updateRole(Request $request, WorkspaceMember $member): JsonResponse
    {
        $this->authorizeChange($request, $member);
        $data = $request->validate(['role' => ['required', Rule::in(WorkspaceMember::ROLES)]]);
        abort_if($data['role'] === 'admin' && $member->workspace->roleOf($request->user()) !== 'owner', 403, 'Only the owner can make someone an admin.');

        $member->update($data);
        if ($data['role'] === 'viewer') {
            ProjectMember::where('user_id', $member->user_id)
                ->whereIn('project_id', $member->workspace->projects()->select('id'))
                ->update(['access' => 'view']);
        }

        return response()->json(['message' => 'Role updated.']);
    }

    /** Set one project's access for a member: edit, view or none. */
    public function updateAccess(Request $request, WorkspaceMember $member, int $project): JsonResponse
    {
        $this->authorizeChange($request, $member);
        $data = $request->validate(['access' => ['required', Rule::in(['edit', 'view', 'none'])]]);
        abort_unless($member->workspace->projects()->whereKey($project)->exists(), 404);
        abort_if($member->role === 'viewer' && $data['access'] === 'edit', 422, 'Viewers can only view projects. Change their role to give edit access.');

        if ($data['access'] === 'none') {
            ProjectMember::where(['project_id' => $project, 'user_id' => $member->user_id])->delete();
        } else {
            ProjectMember::updateOrCreate(['project_id' => $project, 'user_id' => $member->user_id], ['access' => $data['access']]);
        }

        return response()->json(['message' => 'Access updated.']);
    }

    public function destroy(Request $request, WorkspaceMember $member): JsonResponse
    {
        $this->authorizeChange($request, $member);
        self::removeFromWorkspace($member->workspace, $member->user_id);

        return response()->json(['message' => 'Removed from workspace.']);
    }

    /** Owners can change anyone; admins can change members and viewers, but not other admins. */
    private function authorizeChange(Request $request, WorkspaceMember $member): void
    {
        $role = $member->workspace->roleOf($request->user());
        abort_unless(in_array($role, ['owner', 'admin'], true), 403);
        abort_if($role === 'admin' && $member->role === 'admin' && $member->user_id !== $request->user()->id, 403, 'Only the owner can change another admin.');
    }

    public static function removeFromWorkspace(Workspace $workspace, int $userId): void
    {
        ProjectMember::where('user_id', $userId)->whereIn('project_id', $workspace->projects()->select('id'))->delete();
        $workspace->members()->where('user_id', $userId)->delete();
    }

    public static function invitationSummary(Invitation $i): array
    {
        return [
            'id'         => $i->id,
            'email'      => $i->email,
            'role'       => $i->role,
            'expires_at' => $i->expires_at->toIso8601String(),
            'expired'    => $i->expires_at->isPast(),
            'invited_by' => $i->inviter?->name,
            'projects'   => $i->projects->map(fn ($p) => ['id' => $p->id, 'access' => $p->pivot->access])->values(),
        ];
    }

    private function person($user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email];
    }
}
