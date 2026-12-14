<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProjectRequest;
use App\Http\Requests\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ProjectController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $projects = Project::visibleTo($request->user())
            ->with(['goals.tasks', 'members', 'user'])
            ->latest()
            ->get();

        return ProjectResource::collection($projects);
    }

    public function store(StoreProjectRequest $request): ProjectResource
    {
        $data  = $request->validated();
        $goals = $data['goals'] ?? [];
        unset($data['goals']);

        // Project and its initial goals are created together, or not at all.
        $project = DB::transaction(function () use ($request, $data, $goals) {
            $project = $request->user()->projects()->create($data);

            foreach ($goals as $goal) {
                $project->goals()->create([
                    'title'        => $goal['title'],
                    'start_date'   => $data['start_date'],
                    'deadline'     => $goal['deadline'],
                    'priority'     => $goal['priority'] ?? 'medium',
                    'is_milestone' => $goal['is_milestone'] ?? false,
                ]);
            }

            return $project;
        });

        $project->load(['goals.tasks', 'members', 'user']);

        return (new ProjectResource($project))->additional(['created' => true]);
    }

    public function show(Project $project): ProjectResource
    {
        $this->authorize('view', $project);
        $project->load(['goals.tasks', 'members', 'user']);

        return new ProjectResource($project);
    }

    public function update(UpdateProjectRequest $request, Project $project): ProjectResource
    {
        $this->authorize('update', $project);
        $project->update($request->validated());
        $project->load(['goals.tasks', 'members', 'user']);

        return new ProjectResource($project);
    }

    public function destroy(Project $project): JsonResponse
    {
        $this->authorize('delete', $project);
        $project->delete();

        return response()->json(['message' => 'Project deleted.']);
    }
}
