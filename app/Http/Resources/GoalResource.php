<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GoalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'project_id'  => $this->project_id,
            'title'       => $this->title,
            'description' => $this->description,
            'start_date'  => $this->start_date?->toDateString(),
            'deadline'    => $this->deadline?->toDateString(),
            'priority'     => $this->priority,
            'is_milestone' => (bool) $this->is_milestone,
            'status'      => $this->status,       // model accessor
            'progress'    => $this->progress,     // model accessor
            'completed_at' => $this->relationLoaded('tasks') ? $this->completionDate()?->toDateString() : null,
            'tasks'       => TaskResource::collection($this->whenLoaded('tasks')),
            'created_at'  => $this->created_at->toDateTimeString(),
            // Only on the goal page: where this goal sits in its project.
            'project'     => $this->whenLoaded('project', fn () => [
                'id'          => $this->project->id,
                'name'        => $this->project->name,
                'color'       => $this->project->color,
                'progress'    => $this->project->progress,
                'access'      => $this->project->accessFor($request->user()),
                'can'         => [
                    'edit'   => $this->project->canContribute($request->user()),
                    'manage' => $this->project->canManage($request->user()),
                ],
                'goals'       => $this->project->goals->sortBy('deadline')->values()->map(fn ($g) => [
                    'id'           => $g->id,
                    'title'        => $g->title,
                    'deadline'     => $g->deadline?->toDateString(),
                    'is_milestone' => (bool) $g->is_milestone,
                    'status'       => $g->status,
                    'done_tasks'   => $g->tasks->where('is_done', true)->count(),
                    'total_tasks'  => $g->tasks->count(),
                ]),
            ]),
        ];
    }
}
