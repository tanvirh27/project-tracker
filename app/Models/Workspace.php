<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Workspace extends Model
{
    protected $fillable = ['owner_id', 'name'];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function members(): HasMany
    {
        return $this->hasMany(WorkspaceMember::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    /** Projects in this workspace are the projects its owner owns. */
    public function projects(): HasMany
    {
        return $this->hasMany(Project::class, 'user_id', 'owner_id');
    }

    /** 'owner' | 'admin' | 'member' | 'viewer' | null */
    public function roleOf(User $user): ?string
    {
        if ($user->id === $this->owner_id) {
            return 'owner';
        }

        return $this->members()->where('user_id', $user->id)->value('role');
    }

    public function canManage(User $user): bool
    {
        return in_array($this->roleOf($user), ['owner', 'admin'], true);
    }
}
