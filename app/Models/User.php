<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function workspace(): HasOne
    {
        return $this->hasOne(Workspace::class, 'owner_id');
    }

    public function workspaceMemberships(): HasMany
    {
        return $this->hasMany(WorkspaceMember::class);
    }

    /** The workspace this user owns, created the first time it's needed. */
    public function ownedWorkspace(): Workspace
    {
        return $this->workspace()->firstOrCreate([], ['name' => $this->name."'s workspace"]);
    }

    /** @var array<int, string>|null owner id => role, cached for the request */
    private ?array $workspaceRoles = null;

    /** This user's role in the workspace owned by $ownerId: 'owner' | 'admin' | 'member' | 'viewer' | null. */
    public function roleInWorkspaceOf(int $ownerId): ?string
    {
        if ($ownerId === $this->id) {
            return 'owner';
        }

        $this->workspaceRoles ??= $this->workspaceMemberships()
            ->join('workspaces', 'workspaces.id', '=', 'workspace_members.workspace_id')
            ->pluck('workspace_members.role', 'workspaces.owner_id')
            ->all();

        return $this->workspaceRoles[$ownerId] ?? null;
    }

    public function forgetWorkspaceRoles(): void
    {
        $this->workspaceRoles = null;
    }

    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }
}
