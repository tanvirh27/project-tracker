<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreGoalRequest;
use App\Http\Requests\UpdateGoalRequest;
use App\Http\Resources\GoalResource;
use App\Models\Goal;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class GoalController extends Controller
{
    public function index(Project $project): AnonymousResourceCollection
    {
        $this->authorize('view', $project);

        $goals = $project->goals()->with('tasks')->orderBy('deadline')->get();

        return GoalResource::collection($goals);
    }

    public function store(StoreGoalRequest $request, Project $project): GoalResource
    {
        $this->authorize('contribute', $project);

        $goal = $project->goals()->create($request->validated());
        $goal->load('tasks');

        return new GoalResource($goal);
    }

    public function show(Goal $goal): GoalResource
    {
        $this->authorize('view', $goal);

        $goal->load(['tasks.category', 'project.goals.tasks', 'project.members', 'project.user']);

        return new GoalResource($goal);
    }

    /**
     * Mark a goal as done. Goal status is derived from its tasks, so this
     * completes every open task, or records one done task if it has none.
     */
    public function complete(Goal $goal): GoalResource
    {
        $this->authorize('update', $goal);

        DB::transaction(function () use ($goal) {
            if ($goal->tasks()->exists()) {
                $goal->tasks()->where('is_done', false)->update([
                    'is_done'      => true,
                    'completed_at' => now(),
                ]);
            } else {
                $goal->tasks()->create([
                    'title'        => $goal->title,
                    'deadline'     => $goal->deadline,
                    'is_done'      => true,
                    'completed_at' => now(),
                    'order'        => 0,
                ]);
            }
        });

        $goal->load('tasks');

        return new GoalResource($goal);
    }

    public function update(UpdateGoalRequest $request, Goal $goal): GoalResource
    {
        $this->authorize('update', $goal);

        $goal->update($request->validated());
        $goal->load('tasks');

        return new GoalResource($goal);
    }

    public function destroy(Goal $goal): JsonResponse
    {
        $this->authorize('delete', $goal);
        $goal->delete();

        return response()->json(['message' => 'Goal deleted.']);
    }
}
