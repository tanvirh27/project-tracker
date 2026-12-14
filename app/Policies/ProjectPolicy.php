<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;

class ProjectPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Project $project): bool
    {
        return $project->accessFor($user) !== null;
    }

    public function create(User $user): bool
    {
        return true;
    }

    /** Change the project's own details (name, dates, status). */
    public function update(User $user, Project $project): bool
    {
        return $project->canManage($user);
    }

    /** Add goals and work on them. */
    public function contribute(User $user, Project $project): bool
    {
        return $project->canContribute($user);
    }

    public function delete(User $user, Project $project): bool
    {
        return $user->id === $project->user_id;
    }
}
