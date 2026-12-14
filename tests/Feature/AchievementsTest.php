<?php

namespace Tests\Feature;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AchievementsTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function doneGoal($project, string $title, string $deadline, string $completedAt, bool $milestone = false)
    {
        $goal = $project->goals()->create([
            'title' => $title, 'start_date' => '2026-07-01', 'deadline' => $deadline, 'is_milestone' => $milestone,
        ]);
        $goal->tasks()->create(['title' => 't', 'deadline' => $deadline, 'is_done' => true, 'completed_at' => $completedAt]);

        return $goal;
    }

    public function test_achievements_summarise_completions_on_time_and_shipped_projects(): void
    {
        Carbon::setTestNow('2026-12-13 12:00:00');
        $user = User::factory()->create();

        $shop = $user->projects()->create(['name' => 'Shop launch', 'start_date' => '2026-07-01', 'end_date' => '2026-10-01']);
        $this->doneGoal($shop, 'Checkout', '2026-09-20', '2026-09-18 10:00', true);   // 2 days early
        $this->doneGoal($shop, 'Launch', '2026-09-27', '2026-09-27 10:00', true);     // on time → shipped 27 Sep

        $web = $user->projects()->create(['name' => 'Website', 'start_date' => '2026-07-01']);
        $this->doneGoal($web, 'Sitemap', '2026-12-04', '2026-12-05 10:00');           // 1 day late
        $open = $web->goals()->create(['title' => 'Live', 'start_date' => '2026-07-01', 'deadline' => '2027-01-22']);
        $open->tasks()->create(['title' => 't', 'deadline' => '2027-01-22', 'is_done' => false]);

        $res = $this->actingAs($user)->getJson('/api/achievements?period=6months')->assertOk();

        $res->assertJsonPath('data.from', '2026-07-01')
            ->assertJsonPath('data.summary.completed', 3)
            ->assertJsonPath('data.summary.projects_involved', 2)
            ->assertJsonPath('data.summary.on_time', 2)
            ->assertJsonPath('data.summary.on_time_pct', 67)
            ->assertJsonPath('data.summary.milestones_reached', 2)
            ->assertJsonPath('data.summary.projects_shipped', 1)
            ->assertJsonPath('data.summary.streak_since', '2026-12-05')
            ->assertJsonPath('data.summary.streak_weeks', 1)
            ->assertJsonCount(6, 'data.chart.buckets')
            ->assertJsonPath('data.chart.buckets.2.on_time', 2)   // September
            ->assertJsonPath('data.chart.buckets.5.late', 1)      // December
            ->assertJsonPath('data.by_project.0.name', 'Shop launch')
            ->assertJsonPath('data.by_project.0.shipped', true)
            ->assertJsonPath('data.badges.0.title', 'Shipped Shop launch')
            ->assertJsonPath('data.badges.0.text', '2 goals, 4 days early')
            ->assertJsonPath('data.recent.0.title', 'Sitemap')
            ->assertJsonPath('data.recent.0.days_early', -1)
            ->assertJsonPath('data.recent.2.days_early', 2);

        $this->actingAs($user)->getJson('/api/achievements?period=month')
            ->assertOk()
            ->assertJsonPath('data.summary.completed', 1)
            ->assertJsonPath('data.chart.unit', 'week');

        $this->actingAs($user)->getJson('/api/achievements?period=year')->assertUnprocessable();

        // An open goal past its deadline pauses the streak.
        $late = $web->goals()->create(['title' => 'Copy', 'start_date' => '2026-07-01', 'deadline' => '2026-12-10']);
        $late->tasks()->create(['title' => 't', 'deadline' => '2026-12-10', 'is_done' => false]);
        $this->actingAs($user)->getJson('/api/achievements')
            ->assertJsonPath('data.summary.streak_weeks', 0)
            ->assertJsonPath('data.summary.streak_paused', true);
    }
}
