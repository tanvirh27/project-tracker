<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    /** @use HasFactory<\Database\Factories\ProjectFactory> */
    use HasFactory;

    public const CATEGORIES = ['design', 'development', 'marketing', 'personal', 'other'];

    protected $fillable = ['user_id', 'name', 'description', 'category', 'color', 'start_date', 'end_date', 'status'];

    protected $attributes = ['color' => '#d1a985'];

    protected $appends = ['progress'];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date'   => 'date',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function goals(): HasMany
    {
        return $this->hasMany(Goal::class);
    }

    /** Workspace members who have been given access to this project. */
    public function members(): HasMany
    {
        return $this->hasMany(ProjectMember::class);
    }

    /** Projects the user owns or has been given access to. */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->where('user_id', $user->id)
            ->orWhereHas('members', fn (Builder $m) => $m->where('user_id', $user->id)));
    }

    /**
     * What the user may do here: 'owner' | 'edit' | 'view' | null (no access).
     * Workspace viewers are always capped at 'view'.
     */
    public function accessFor(User $user): ?string
    {
        if ($user->id === $this->user_id) {
            return 'owner';
        }

        $row = $this->relationLoaded('members')
            ? $this->members->firstWhere('user_id', $user->id)
            : $this->members()->where('user_id', $user->id)->first();
        $role = $user->roleInWorkspaceOf($this->user_id);

        if (! $row || ! $role) {
            return null;
        }

        return $role === 'viewer' ? 'view' : $row->access;
    }

    /** Owner, or anyone with edit access: add/tick/change goals and tasks. */
    public function canContribute(User $user): bool
    {
        return in_array($this->accessFor($user), ['owner', 'edit'], true);
    }

    /** Owner, or a workspace admin with edit access: change the project itself. */
    public function canManage(User $user): bool
    {
        $access = $this->accessFor($user);

        return $access === 'owner'
            || ($access === 'edit' && $user->roleInWorkspaceOf($this->user_id) === 'admin');
    }

    public function getProgressAttribute(): float
    {
        if (! $this->relationLoaded('goals')) {
            return 0.0;
        }

        $total = 0;
        $done  = 0;

        foreach ($this->goals as $goal) {
            if ($goal->relationLoaded('tasks')) {
                foreach ($goal->tasks as $task) {
                    $total++;
                    if ($task->is_done) {
                        $done++;
                    }
                }
            }
        }

        return $total === 0 ? 0.0 : round($done / $total * 100, 1);
    }
}
