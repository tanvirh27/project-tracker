<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkspaceController extends Controller
{
    /** Workspaces the user belongs to: their own first, then ones they were invited into. */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $own  = $user->ownedWorkspace();

        $joined = $user->workspaceMemberships()->with('workspace.owner')->get()
            ->map(fn (WorkspaceMember $m) => $this->summary($m->workspace, $m->role));

        return response()->json(['data' => collect([$this->summary($own->load('owner'), 'owner')])->concat($joined)->values()]);
    }

    public function update(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->canManage($request->user()), 403);
        $data = $request->validate(['name' => ['required', 'string', 'max:80']]);
        $workspace->update($data);

        return response()->json(['data' => $this->summary($workspace->load('owner'), $workspace->roleOf($request->user()))]);
    }

    /** Leave a workspace you were invited into. */
    public function leave(Request $request, Workspace $workspace): JsonResponse
    {
        $user = $request->user();
        abort_if($user->id === $workspace->owner_id, 422, 'You own this workspace, so you can’t leave it.');
        PeopleController::removeFromWorkspace($workspace, $user->id);

        return response()->json(['message' => 'You left the workspace.']);
    }

    private function summary(Workspace $workspace, string $role): array
    {
        return [
            'id'    => $workspace->id,
            'name'  => $workspace->name,
            'role'  => $role,
            'owner' => ['id' => $workspace->owner->id, 'name' => $workspace->owner->name],
        ];
    }
}
