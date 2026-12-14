<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class AchievementsController extends Controller
{
    private const PERIODS = ['month' => 1, 'quarter' => 3, '6months' => 6];
    private const GOAL_TARGETS = [10, 25, 50, 100, 250, 500, 1000];
    private const RECENT_LIMIT = 50;

    public function __invoke(Request $request): JsonResponse
    {
        $request->validate(['period' => ['sometimes', 'in:' . implode(',', array_keys(self::PERIODS))]]);
        $period = $request->query('period', '6months');

        $today = CarbonImmutable::now()->startOfDay();
        $from  = $today->startOfMonth()->subMonths(self::PERIODS[$period] - 1);

        $projects = Project::visibleTo($request->user())->with('goals.tasks')->orderBy('created_at')->get();

        // Every goal with its project, completion date and whether it was on time.
        $goals = $projects->flatMap(fn ($project) => $project->goals->map(function ($goal) use ($project) {
            $completedAt = $goal->completionDate();

            return [
                'goal'         => $goal,
                'project'      => $project,
                'completed_at' => $completedAt,
                'on_time'      => $completedAt && $goal->deadline
                    ? $completedAt->startOfDay()->lte($goal->deadline)
                    : null,
            ];
        }));

        $completedAll = $goals->filter(fn ($g) => $g['completed_at'] !== null);
        $completed    = $completedAll->filter(fn ($g) => $g['completed_at']->gte($from));
        $onTime       = $completed->where('on_time', true)->count();

        $shipped = $this->shippedProjects($projects);
        $streak  = $this->streak($goals, $today);

        return response()->json([
            'data' => [
                'period'  => $period,
                'from'    => $from->toDateString(),
                'to'      => $today->toDateString(),
                'summary' => [
                    'completed'          => $completed->count(),
                    'projects_involved'  => $completed->pluck('project.id')->unique()->count(),
                    'on_time'            => $onTime,
                    'on_time_pct'        => $completed->isEmpty() ? null : (int) round($onTime / $completed->count() * 100),
                    'milestones_reached' => $completed->filter(fn ($g) => $g['goal']->is_milestone)->count(),
                    'projects_shipped'   => $shipped->filter(fn ($s) => $s['shipped_at']->gte($from))->count(),
                    'streak_weeks'       => $streak['weeks'],
                    'streak_since'       => $streak['since'],
                    'streak_paused'      => $streak['paused'],
                ],
                'chart'      => $this->chart($completed, $from, $today, $period),
                'by_project' => $projects->map(function ($project) use ($shipped) {
                    $goals = $project->goals;

                    return [
                        'id'        => $project->id,
                        'name'      => $project->name,
                        'color'     => $project->color,
                        'done'      => $goals->filter(fn ($g) => $g->status === 'completed')->count(),
                        'total'     => $goals->count(),
                        'shipped'   => $shipped->has($project->id),
                    ];
                })->sortByDesc(fn ($p) => [$p['shipped'], $p['total'] ? $p['done'] / $p['total'] : 0])->values(),
                'badges'     => $this->badges($completedAll, $shipped, $streak),
                'recent'     => $completed
                    ->sortByDesc(fn ($g) => $g['completed_at'])
                    ->take(self::RECENT_LIMIT)
                    ->map(fn ($g) => [
                        'id'           => $g['goal']->id,
                        'title'        => $g['goal']->title,
                        'is_milestone' => (bool) $g['goal']->is_milestone,
                        'project'      => ['id' => $g['project']->id, 'name' => $g['project']->name, 'color' => $g['project']->color],
                        'deadline'     => $g['goal']->deadline?->toDateString(),
                        'completed_on' => $g['completed_at']->toDateString(),
                        // positive = days early, negative = days late
                        'days_early'   => $g['goal']->deadline
                            ? (int) $g['completed_at']->startOfDay()->diffInDays($g['goal']->deadline, false)
                            : null,
                    ])
                    ->values(),
            ],
        ]);
    }

    /** Projects whose goals are all completed, keyed by id, with the day the last one was done. */
    private function shippedProjects(Collection $projects): Collection
    {
        return $projects
            ->filter(fn ($p) => $p->goals->isNotEmpty() && $p->goals->every(fn ($g) => $g->status === 'completed'))
            ->mapWithKeys(function ($p) {
                $shippedAt = $p->goals->map(fn ($g) => $g->completionDate())->filter()->max();

                return $shippedAt ? [$p->id => [
                    'project'    => $p,
                    'shipped_at' => $shippedAt,
                    'goals'      => $p->goals->count(),
                ]] : [];
            });
    }

    /**
     * Whole weeks since the last missed deadline (a goal whose deadline passed
     * before it was completed). With no misses, counted from the first deadline.
     */
    private function streak(Collection $goals, CarbonImmutable $today): array
    {
        // A goal that is still overdue is an ongoing miss: no streak until it's resolved.
        $stillOverdue = $goals->contains(
            fn ($g) => $g['completed_at'] === null && $g['goal']->deadline && $g['goal']->deadline->lt($today)
        );
        if ($stillOverdue) {
            return ['weeks' => 0, 'since' => null, 'paused' => true];
        }

        $missedDeadlines = $goals
            ->filter(fn ($g) => $g['goal']->deadline && $g['goal']->deadline->lt($today))
            ->filter(fn ($g) => $g['on_time'] !== true)
            ->map(fn ($g) => CarbonImmutable::parse($g['goal']->deadline));

        if ($missedDeadlines->isNotEmpty()) {
            $since = $missedDeadlines->max()->addDay();
        } else {
            $first = $goals->map(fn ($g) => $g['goal']->deadline)->filter()->min();
            if (! $first || CarbonImmutable::parse($first)->gt($today)) {
                return ['weeks' => 0, 'since' => null, 'paused' => false];
            }
            $since = CarbonImmutable::parse($first);
        }

        return [
            'weeks' => (int) floor($since->diffInDays($today) / 7),
            'since' => $since->toDateString(),
            'paused' => false,
        ];
    }

    /** Completions per month (per week for a one-month period), split on time / late. */
    private function chart(Collection $completed, CarbonImmutable $from, CarbonImmutable $today, string $period): array
    {
        $buckets = [];

        if ($period === 'month') {
            for ($start = $from->startOfWeek(); $start->lte($today); $start = $start->addWeek()) {
                $buckets[] = [$start, $start->addWeek(), $start->toDateString()];
            }
        } else {
            for ($start = $from; $start->lte($today); $start = $start->addMonth()) {
                $buckets[] = [$start, $start->addMonth(), $start->toDateString()];
            }
        }

        return [
            'unit'    => $period === 'month' ? 'week' : 'month',
            'buckets' => array_map(function ($b) use ($completed) {
                [$start, $end, $label] = $b;
                $in = $completed->filter(fn ($g) => $g['completed_at']->gte($start) && $g['completed_at']->lt($end));

                return [
                    'start'   => $label,
                    'on_time' => $in->filter(fn ($g) => $g['on_time'] !== false)->count(),
                    'late'    => $in->where('on_time', false)->count(),
                ];
            }, $buckets),
        ];
    }

    /** Earned achievements (all-time), plus progress toward the next goal-count target. */
    private function badges(Collection $completedAll, Collection $shipped, array $streak): array
    {
        $badges = [];

        if ($latest = $shipped->sortByDesc('shipped_at')->first()) {
            $end  = $latest['project']->end_date;
            $diff = $end ? (int) $latest['shipped_at']->startOfDay()->diffInDays($end, false) : null;

            $badges[] = [
                'type'      => 'shipped',
                'title'     => 'Shipped ' . $latest['project']->name,
                'text'      => $latest['goals'] . ' goals' . ($diff === null ? '' : ', ' . $this->earlyLate($diff)),
                'earned_on' => $latest['shipped_at']->toDateString(),
            ];
        }

        $byWeek = $completedAll->groupBy(fn ($g) => $g['completed_at']->startOfWeek()->toDateString());
        if ($byWeek->isNotEmpty()) {
            $best = $byWeek->sortByDesc(fn ($week) => $week->count())->first();
            if ($best->count() >= 2) {
                $badges[] = [
                    'type'      => 'busiest_week',
                    'title'     => $best->count() . ' goals in one week',
                    'text'      => 'Your busiest week so far',
                    'earned_on' => $best->max('completed_at')->toDateString(),
                ];
            }
        }

        if ($streak['weeks'] >= 1) {
            $badges[] = [
                'type'      => 'streak',
                'title'     => $streak['weeks'] . '-week on-time streak',
                'text'      => 'No missed deadlines since ' . CarbonImmutable::parse($streak['since'])->format('j M'),
                'earned_on' => CarbonImmutable::now()->toDateString(),
            ];
        }

        $total  = $completedAll->count();
        $target = collect(self::GOAL_TARGETS)->first(fn ($t) => $t > $total) ?? ($total + 1000);
        $badges[] = [
            'type'     => 'target',
            'title'    => $target . ' goals completed',
            'text'     => ($target - $total) . ' to go',
            'progress' => (int) floor($total / $target * 100),
        ];

        return $badges;
    }

    private function earlyLate(int $daysEarly): string
    {
        return match (true) {
            $daysEarly > 0 => $daysEarly . ' ' . ($daysEarly === 1 ? 'day' : 'days') . ' early',
            $daysEarly < 0 => abs($daysEarly) . ' ' . ($daysEarly === -1 ? 'day' : 'days') . ' late',
            default        => 'on time',
        };
    }
}
