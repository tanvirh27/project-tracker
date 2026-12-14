<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CreateProjectWithGoalsTest extends TestCase
{
    use RefreshDatabase;

    public function test_project_is_created_with_goals_category_and_color(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson('/api/projects', [
            'name'       => 'Website redesign',
            'category'   => 'design',
            'color'      => '#8a6440',
            'start_date' => '2026-12-01',
            'end_date'   => '2027-01-22',
            'goals'      => [
                ['title' => 'Content audit', 'deadline' => '2026-12-10', 'priority' => 'low'],
                ['title' => 'Site goes live', 'deadline' => '2027-01-22', 'priority' => 'high', 'is_milestone' => true],
            ],
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.category', 'design')
            ->assertJsonPath('data.color', '#8a6440')
            ->assertJsonCount(2, 'data.goals')
            ->assertJsonPath('data.goals.1.priority', 'high')
            ->assertJsonPath('data.goals.1.is_milestone', true)
            ->assertJsonPath('data.goals.0.start_date', '2026-12-01');

        $this->assertDatabaseCount('goals', 2);
    }

    public function test_goal_outside_project_dates_rejects_whole_request(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/projects', [
            'name'       => 'Website redesign',
            'start_date' => '2026-12-01',
            'end_date'   => '2027-01-22',
            'goals'      => [
                ['title' => 'Too late', 'deadline' => '2027-02-01'],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['goals.0.deadline']);

        $this->assertDatabaseCount('projects', 0);
        $this->assertDatabaseCount('goals', 0);
    }

    public function test_project_without_goals_still_works_with_default_color(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/projects', [
            'name'       => 'Solo',
            'start_date' => '2026-12-01',
        ])->assertCreated()
            ->assertJsonPath('data.color', '#d1a985')
            ->assertJsonPath('data.category', null);
    }

    public function test_completing_a_goal_without_tasks_marks_it_completed(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'P', 'start_date' => '2026-12-01']);
        $goal = $project->goals()->create(['title' => 'Audit', 'start_date' => '2026-12-01', 'deadline' => '2026-12-10']);

        $this->actingAs($user)->postJson("/api/goals/{$goal->id}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.progress', 100);
    }

    public function test_completing_someone_elses_goal_is_forbidden(): void
    {
        $owner = User::factory()->create();
        $project = $owner->projects()->create(['name' => 'P', 'start_date' => '2026-12-01']);
        $goal = $project->goals()->create(['title' => 'Audit', 'start_date' => '2026-12-01', 'deadline' => '2026-12-10']);

        $this->actingAs(User::factory()->create())->postJson("/api/goals/{$goal->id}/complete")
            ->assertForbidden();
    }
}
