<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EditProjectTest extends TestCase
{
    use RefreshDatabase;

    private function project(User $user): array
    {
        return $this->actingAs($user)->postJson('/api/projects', [
            'name'       => 'Website redesign',
            'start_date' => '2026-12-01',
            'end_date'   => '2027-01-22',
            'goals'      => [['title' => 'Content audit', 'deadline' => '2026-12-10']],
        ])->assertCreated()->json('data');
    }

    public function test_project_can_be_put_on_hold_and_edited(): void
    {
        $user = User::factory()->create();
        $project = $this->project($user);

        $this->putJson("/api/projects/{$project['id']}", [
            'name'     => 'Website relaunch',
            'status'   => 'on_hold',
            'category' => 'marketing',
            'color'    => '#252b37',
            'end_date' => '2027-01-15',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Website relaunch')
            ->assertJsonPath('data.status', 'on_hold')
            ->assertJsonPath('data.category', 'marketing')
            ->assertJsonPath('data.end_date', '2027-01-15');

        $this->putJson("/api/projects/{$project['id']}", ['status' => 'paused'])
            ->assertUnprocessable()->assertJsonValidationErrors('status');
    }

    public function test_goal_resource_reports_completion_date(): void
    {
        $user = User::factory()->create();
        $project = $this->project($user);
        $goalId = $project['goals'][0]['id'];

        $this->getJson("/api/projects/{$project['id']}")->assertJsonPath('data.goals.0.completed_at', null);

        $this->postJson("/api/goals/{$goalId}/complete")->assertOk();

        $this->getJson("/api/projects/{$project['id']}")
            ->assertJsonPath('data.goals.0.status', 'completed')
            ->assertJsonPath('data.goals.0.completed_at', now()->toDateString());
    }

    public function test_other_users_cannot_edit_the_project(): void
    {
        $project = $this->project(User::factory()->create());

        $this->actingAs(User::factory()->create())
            ->putJson("/api/projects/{$project['id']}", ['status' => 'archived'])
            ->assertForbidden();
    }
}
