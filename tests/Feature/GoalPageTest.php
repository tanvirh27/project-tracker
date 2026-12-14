<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GoalPageTest extends TestCase
{
    use RefreshDatabase;

    private function project(User $user): array
    {
        return $this->actingAs($user)->postJson('/api/projects', [
            'name'       => 'Website redesign',
            'start_date' => '2026-12-01',
            'end_date'   => '2027-01-22',
            'goals'      => [
                ['title' => 'Beta handoff', 'deadline' => '2026-12-18', 'is_milestone' => true],
                ['title' => 'Site goes live', 'deadline' => '2027-01-22'],
            ],
        ])->assertCreated()->json('data');
    }

    public function test_task_stores_estimate_and_priority(): void
    {
        $user = User::factory()->create();
        $goalId = $this->project($user)['goals'][0]['id'];

        $task = $this->postJson("/api/goals/{$goalId}/tasks", [
            'title' => 'Share design file', 'deadline' => '2026-12-14', 'estimate_minutes' => 30, 'priority' => 'high',
        ])->assertCreated()
            ->assertJsonPath('data.estimate_minutes', 30)
            ->assertJsonPath('data.priority', 'high')
            ->json('data');

        $this->postJson("/api/goals/{$goalId}/tasks", ['title' => 'Defaults', 'deadline' => '2026-12-14'])
            ->assertJsonPath('data.priority', 'medium')
            ->assertJsonPath('data.estimate_minutes', null);

        $this->putJson("/api/tasks/{$task['id']}", ['estimate_minutes' => null, 'priority' => 'low'])
            ->assertOk()->assertJsonPath('data.estimate_minutes', null)->assertJsonPath('data.priority', 'low');

        $this->postJson("/api/goals/{$goalId}/tasks", ['title' => 'Bad', 'deadline' => '2026-12-14', 'priority' => 'urgent', 'estimate_minutes' => 0])
            ->assertUnprocessable()->assertJsonValidationErrors(['priority', 'estimate_minutes']);
    }

    public function test_goal_page_includes_project_context(): void
    {
        $user = User::factory()->create();
        $project = $this->project($user);
        [$first, $second] = $project['goals'];

        $this->postJson("/api/goals/{$first['id']}/tasks", ['title' => 'A', 'deadline' => '2026-12-14']);
        $done = $this->postJson("/api/goals/{$first['id']}/tasks", ['title' => 'B', 'deadline' => '2026-12-15'])->json('data');
        $this->putJson("/api/tasks/{$done['id']}", ['is_done' => true]);
        $this->postJson("/api/goals/{$second['id']}/tasks", ['title' => 'C', 'deadline' => '2027-01-20']);

        $this->getJson("/api/goals/{$first['id']}")
            ->assertOk()
            ->assertJsonPath('data.project.name', 'Website redesign')
            ->assertJsonPath('data.project.progress', 33.3)
            ->assertJsonCount(2, 'data.project.goals')
            ->assertJsonPath('data.project.goals.0.title', 'Beta handoff')
            ->assertJsonPath('data.project.goals.0.is_milestone', true)
            ->assertJsonPath('data.project.goals.0.done_tasks', 1)
            ->assertJsonPath('data.project.goals.0.total_tasks', 2)
            ->assertJsonPath('data.project.goals.1.total_tasks', 1);
    }

    public function test_cannot_view_another_users_goal(): void
    {
        $goalId = $this->project(User::factory()->create())['goals'][0]['id'];

        $this->actingAs(User::factory()->create())->getJson("/api/goals/{$goalId}")->assertForbidden();
    }
}
