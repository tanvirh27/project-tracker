<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'name'        => $this->name,
            'description' => $this->description,
            'category'    => $this->category,
            'color'       => $this->color,
            'start_date'  => $this->start_date?->toDateString(),
            'end_date'    => $this->end_date?->toDateString(),
            'status'      => $this->status,
            'progress'    => $this->progress,     // model accessor
            // What the signed-in user may do with this project.
            'access'      => $access = $this->accessFor($request->user()),
            'can'         => [
                'edit'   => in_array($access, ['owner', 'edit'], true),
                'manage' => $this->canManage($request->user()),
                'delete' => $access === 'owner',
            ],
            'owner'       => $this->when($access !== 'owner' && $this->relationLoaded('user'), fn () => [
                'id' => $this->user->id, 'name' => $this->user->name,
            ]),
            'goals'       => GoalResource::collection($this->whenLoaded('goals')),
            'created_at'  => $this->created_at->toDateTimeString(),
        ];
    }
}
