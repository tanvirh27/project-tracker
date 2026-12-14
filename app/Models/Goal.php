<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Goal extends Model
{
    /** @use HasFactory<\Database\Factories\GoalFactory> */
    use HasFactory;

    public const PRIORITIES = ['low', 'medium', 'high'];

    protected $fillable = ['project_id', 'title', 'description', 'start_date', 'deadline', 'priority', 'is_milestone'];

    protected $attributes = ['priority' => 'medium', 'is_milestone' => false];

    protected $appends = ['progress', 'status'];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'deadline'   => 'date',
            'is_milestone' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function getProgressAttribute(): float
    {
        if (! $this->relationLoaded('tasks')) {
            return 0.0;
        }

        $total = $this->tasks->count();
        if ($total === 0) {
            return 0.0;
        }

        return round($this->tasks->where('is_done', true)->count() / $total * 100, 1);
    }

    /**
     * When the goal was completed: the moment its last task was done
     * (falls back to the task's updated_at for older rows), or null if not completed.
     */
    public function completionDate(): ?CarbonImmutable
    {
        if ($this->status !== 'completed') {
            return null;
        }

        $latest = $this->tasks
            ->map(fn ($task) => $task->completed_at ?? $task->updated_at)
            ->filter()
            ->max();

        return $latest ? CarbonImmutable::parse($latest) : null;
    }

    public function getStatusAttribute(): string
    {
        $progress = $this->progress;

        if ($progress == 100) {
            return 'completed';
        }

        if ($this->deadline && $this->deadline->lt(now()->startOfDay())) {
            return 'overdue';
        }

        if ($progress == 0) {
            return 'not_started';
        }

        return 'in_progress';
    }
}
