<?php

namespace App\Http\Controllers;

use App\Models\Goal;
use App\Models\Project;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class DashboardController extends Controller
{
    private const DUE_SOON_LIMIT = 6;

    private ?\App\Models\User $viewer = null;

    public function __invoke(Request $request): JsonResponse
    {
        $this->viewer = $request->user();

        $projects = Project::visibleTo($request->user())
            ->with(['goals.tasks', 'members'])
            ->orderBy('created_at')
            ->get();

        $today   = CarbonImmutable::now()->startOfDay();
        $weekEnd = $today->addDays(6);

        // Flatten goals with their project, plus derived completion date.
        $goals = $projects->flatMap(fn ($project) => $project->goals->map(fn (Goal $goal) => [
            'goal'         => $goal,
            'project'      => $project,
            'completed_at' => $goal->completionDate(),
        ]));

        $open      = $goals->filter(fn ($g) => $g['goal']->status !== 'completed');
        $completed = $goals->filter(fn ($g) => $g['completed_at'] !== null);
        $overdue   = $open->filter(fn ($g) => $g['goal']->status === 'overdue')
            ->sortBy(fn ($g) => $g['goal']->deadline);

        $dueThisWeek = $open
            ->filter(fn ($g) => $g['goal']->deadline && $g['goal']->deadline->between($today, $weekEnd))
            ->sortBy(fn ($g) => $g['goal']->deadline);

        $monthStart     = $today->startOfMonth();
        $lastMonthStart = $monthStart->subMonth();
        $completedThisMonth = $completed->filter(fn ($g) => $g['completed_at']->gte($monthStart))->count();
        $completedLastMonth = $completed->filter(
            fn ($g) => $g['completed_at']->gte($lastMonthStart) && $g['completed_at']->lt($monthStart)
        )->count();

        $nextDue = $dueThisWeek->first();
        $oldest  = $overdue->first();

        $tasks = $goals->flatMap(fn ($g) => $g['goal']->tasks->map(fn ($task) => ['task' => $task] + $g));
        $weekStart = $today->startOfWeek();
        $doneThisWeek = $tasks->filter(fn ($t) => $t['task']->is_done && $t['task']->completed_at?->gte($weekStart));

        // Today's list: open tasks due today or earlier, plus whatever was ticked off today.
        $todayTasks = $tasks
            ->filter(fn ($t) => $t['task']->is_done
                ? $t['task']->completed_at?->isSameDay($today)
                : $t['task']->deadline && $t['task']->deadline->lte($today))
            ->sortBy(fn ($t) => sprintf('%d|%s|%010d',
                $t['task']->is_done ? 1 : 0,
                $t['task']->is_done ? $t['task']->completed_at->format('Y-m-d H:i:s') : $t['task']->deadline->toDateString(),
                $t['task']->id))
            ->values();

        return response()->json([
            'data' => [
                'today'            => $today->toDateString(),
                'average_progress' => $projects->isEmpty() ? 0.0 : round($projects->avg('progress'), 1),
                'stats'            => [
                    'total_projects'       => $projects->count(),
                    'active_projects'      => $projects->where('status', 'active')->count(),
                    'completed_projects'   => $projects->where('status', 'completed')->count(),
                    'open_goals_active'    => $open->filter(fn ($g) => $g['project']->status === 'active')->count(),
                    'total_goals'          => $goals->count(),
                    'completed_goals'      => $goals->filter(fn ($g) => $g['goal']->status === 'completed')->count(),
                    'total_tasks'          => $tasks->count(),
                    'completed_tasks'      => $tasks->filter(fn ($t) => $t['task']->is_done)->count(),
                    'overdue_goals'        => $overdue->count(),
                    'oldest_overdue_date'  => $oldest ? $oldest['goal']->deadline->toDateString() : null,
                    'due_this_week'        => $dueThisWeek->count(),
                    'next_due'             => $nextDue ? $this->goalSummary($nextDue) : null,
                    'completed_this_month' => $completedThisMonth,
                    'completed_last_month' => $completedLastMonth,
                    'tasks_done_this_week' => $doneThisWeek->count(),
                    'goals_worked_this_week'    => $doneThisWeek->pluck('goal.id')->unique()->count(),
                    'projects_worked_this_week' => $doneThisWeek->pluck('project.id')->unique()->count(),
                ],
                'today_tasks'   => $todayTasks->map(fn ($t) => $this->taskSummary($t))->values(),
                'closing_goals' => $open
                    ->filter(fn ($g) => $g['goal']->deadline !== null && $g['project']->status !== 'archived')
                    ->sortBy(fn ($g) => sprintf('%s|%010d', $g['goal']->deadline->toDateString(), $g['goal']->id))
                    ->take(self::DUE_SOON_LIMIT)
                    ->map(fn ($g) => $this->goalSummary($g) + [
                        'done_tasks'  => $g['goal']->tasks->where('is_done', true)->count(),
                        'total_tasks' => $g['goal']->tasks->count(),
                    ])
                    ->values(),
                'week'     => $this->week($tasks, $completed, $weekStart, $today),
                'projects' => $projects->where('status', '!=', 'archived')
                    ->map(fn ($project) => $this->projectSummary($project))->values(),
            ],
        ]);
    }

    private function taskSummary(array $t): array
    {
        $task = $t['task'];
        $openInGoal = $t['goal']->tasks->where('is_done', false)->count();

        return [
            'id'               => $task->id,
            'title'            => $task->title,
            'deadline'         => $task->deadline?->toDateString(),
            'estimate_minutes' => $task->estimate_minutes,
            'is_done'          => (bool) $task->is_done,
            // Ticking this one off finishes its goal.
            'achieves_goal'    => ! $task->is_done && $openInGoal === 1,
            'can_edit'         => $t['project']->canContribute($this->viewer),
            'goal'             => ['id' => $t['goal']->id, 'title' => $t['goal']->title],
            'project'          => ['id' => $t['project']->id, 'name' => $t['project']->name, 'color' => $t['project']->color],
        ];
    }

    /** Tasks finished and goals achieved on each day from Monday to today. */
    private function week(Collection $tasks, Collection $completed, CarbonImmutable $weekStart, CarbonImmutable $today): array
    {
        $days = [];
        for ($day = $weekStart; $day->lte($today); $day = $day->addDay()) {
            $days[] = [
                'date'  => $day->toDateString(),
                'tasks' => $tasks->filter(fn ($t) => $t['task']->is_done && $t['task']->completed_at?->isSameDay($day))->count(),
                'goals' => $completed->filter(fn ($g) => $g['completed_at']->isSameDay($day))->count(),
            ];
        }

        return $days;
    }

    private function goalSummary(array $g): array
    {
        return [
            'id'           => $g['goal']->id,
            'title'        => $g['goal']->title,
            'deadline'     => $g['goal']->deadline?->toDateString(),
            'status'       => $g['goal']->status,
            'is_milestone' => (bool) $g['goal']->is_milestone,
            'priority'     => $g['goal']->priority,
            'can_edit'     => $g['project']->canContribute($this->viewer),
            'project'      => [
                'id'    => $g['project']->id,
                'name'  => $g['project']->name,
                'color' => $g['project']->color,
            ],
        ];
    }

    private function projectSummary($project): array
    {
        $goals = $project->goals;

        return [
            'id'          => $project->id,
            'name'        => $project->name,
            'category'    => $project->category,
            'color'       => $project->color,
            'status'      => $project->status,
            'progress'    => $project->progress,
            'start_date'  => $project->start_date?->toDateString(),
            'end_date'    => $project->end_date?->toDateString(),
            'task_counts' => [
                'total'     => $goals->sum(fn ($g) => $g->tasks->count()),
                'completed' => $goals->sum(fn ($g) => $g->tasks->where('is_done', true)->count()),
            ],
            'goal_counts' => [
                'total'     => $goals->count(),
                'completed' => $goals->filter(fn ($g) => $g->status === 'completed')->count(),
                'overdue'   => $goals->filter(fn ($g) => $g->status === 'overdue')->count(),
            ],
        ];
    }
}
