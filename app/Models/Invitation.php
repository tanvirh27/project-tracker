<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Invitation extends Model
{
    public const TTL_DAYS = 7;

    protected $fillable = ['workspace_id', 'invited_by', 'email', 'role', 'token_hash', 'expires_at', 'accepted_at'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'accepted_at' => 'datetime'];
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class, 'invitation_projects')->withPivot('access');
    }

    /** Issues a fresh link token (returned once, stored only as a hash). */
    public function issueToken(): string
    {
        $token = Str::random(48);
        $this->forceFill([
            'token_hash' => hash('sha256', $token),
            'expires_at' => now()->addDays(self::TTL_DAYS),
        ])->save();

        return $token;
    }

    public static function findByToken(string $token): ?self
    {
        return static::where('token_hash', hash('sha256', $token))->first();
    }

    public function isPending(): bool
    {
        return $this->accepted_at === null && $this->expires_at->isFuture();
    }

    /** Adds the user to the workspace with the invited role and project access. */
    public function acceptFor(User $user): void
    {
        DB::transaction(function () use ($user) {
            WorkspaceMember::updateOrCreate(
                ['workspace_id' => $this->workspace_id, 'user_id' => $user->id],
                ['role' => $this->role],
            );
            foreach ($this->projects as $project) {
                ProjectMember::updateOrCreate(
                    ['project_id' => $project->id, 'user_id' => $user->id],
                    ['access' => $this->role === 'viewer' ? 'view' : $project->pivot->access],
                );
            }
            $this->forceFill(['accepted_at' => now()])->save();
        });
        $user->forgetWorkspaceRoles();
    }

    public function matchesEmail(string $email): bool
    {
        return strcasecmp(trim($email), trim($this->email)) === 0;
    }

    public function url(string $token): string
    {
        return url('/invite/'.$token);
    }
}
