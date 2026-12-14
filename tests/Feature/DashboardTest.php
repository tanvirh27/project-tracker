<?php

namespace Tests\Feature;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_dashboard_summarises_deadlines_completions_and_projects(): void
    {
        Carbon::setTestNow('2026-12-13 15:00:00'); // a Sunday

        $user = User::factory()->create();
        $project = $user->projects()->create([
            'name' => 'Website redesign', 'start_date' => '2026-11-01', 'end_date' => '2027-01-22', 'color' => '#d1a985',
        ]);

        $overdue  = $project->goals()->create(['title' => 'Content audit', 'start_date' => '2026-11-01', 'deadline' => '2026-12-10']);
        $thisWeek = $project->goals()->create(['title' => 'Wireframes', 'start_date' => '2026-11-01', 'deadline' => '2026-12-14']);
        $milestone = $project->goals()->create(['title' => 'Beta handoff', 'start_date' => '2026-11-01', 'deadline' => '2026-12-18', 'is_milestone' => true]);
        $done = $project->goals()->create(['title' => 'Sitemap', 'start_date' => '2026-11-01', 'deadline' => '2026-12-04']);

        foreach ([$overdue, $thisWeek, $milestone] as $goal) {
            $goal->tasks()->create(['title' => 't', 'deadline' => $goal->deadline, 'is_done' => false]);
        }
        $done->tasks()->create(['title' => 't', 'deadline' => '2026-12-04', 'is_done' => true, 'completed_at' => '2026-12-03 10:00:00']);

        $res = $this->actingAs($user)->getJson('/api/dashboard')->assertOk();

        $res->assertJsonPath('data.stats.active_projects', 1)
            ->assertJsonPath('data.stats.open_goals_active', 3)
            ->assertJsonPath('data.stats.overdue_goals', 1)
            ->assertJsonPath('data.stats.oldest_overdue_date', '2026-12-10')
            ->assertJsonPath('data.stats.due_this_week', 2)
            ->assertJsonPath('data.stats.next_due.title', 'Wireframes')
            ->assertJsonPath('data.stats.completed_this_month', 1)
            ->assertJsonPath('data.closing_goals.0.title', 'Content audit')
            ->assertJsonPath('data.closing_goals.0.total_tasks', 1)
            ->assertJsonCount(3, 'data.closing_goals')
            // Overdue and due-today open tasks; Sunday's week runs Mon 7 → Sun 13.
            ->assertJsonCount(1, 'data.today_tasks')
            ->assertJsonPath('data.today_tasks.0.goal.title', 'Content audit')
            ->assertJsonPath('data.today_tasks.0.achieves_goal', true)
            ->assertJsonCount(7, 'data.week')
            ->assertJsonPath('data.projects.0.task_counts.total', 4)
            ->assertJsonPath('data.projects.0.task_counts.completed', 1)
            ->assertJsonPath('data.projects.0.goal_counts.completed', 1)
            ->assertJsonPath('data.projects.0.goal_counts.total', 4);
    }
}
