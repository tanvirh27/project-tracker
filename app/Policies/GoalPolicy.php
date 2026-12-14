<?php

namespace App\Policies;

use App\Models\Goal;
use App\Models\User;

class GoalPolicy
{
    public function view(User $user, Goal $goal): bool
    {
        return $goal->project->accessFor($user) !== null;
    }

    public function update(User $user, Goal $goal): bool
    {
        return $goal->project->canContribute($user);
    }

    public function delete(User $user, Goal $goal): bool
    {
        return $goal->project->canContribute($user);
    }
}
