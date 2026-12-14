import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import { estimateLabel } from '../components/TaskDrawer';
import useToastStore from '../store/toastStore';
import { swatch } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd) ───────────────────────────────────────────
const DAY = 86400000;
const parse = (iso) => new Date(`${iso}T00:00:00`);
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const fmt = (iso, opts) => parse(iso).toLocaleDateString('en-GB', opts);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function dueText(today, iso) {
    const d = daysBetween(today, iso);
    if (d < 0) return { text: `Was due ${fmt(iso, { day: 'numeric', month: 'short' })}`, late: true };
    if (d === 0) return { text: 'Due today' };
    if (d === 1) return { text: 'Due tomorrow' };
    return { text: `Due ${fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' })}` };
}

// ─── Icons ────────────────────────────────────────────────────────────────────
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Svg = ({ className = 'h-4 w-4', children }) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true" {...stroke}>{children}</svg>;
const ArrowIcon = () => <Svg><path d="M5 12h14M12 5l7 7-7 7" /></Svg>;
const PlusIcon = () => <Svg><path d="M12 5v14M5 12h14" /></Svg>;
const CheckIcon = ({ className = 'h-3.5 w-3.5' }) => <Svg className={className}><path d="M5 12l5 5L20 7" /></Svg>;
const TargetIcon = () => <Svg className="h-3.5 w-3.5 shrink-0"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></Svg>;
const AwardIcon = () => <Svg className="h-3.5 w-3.5"><circle cx="12" cy="9" r="5" /><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5" /></Svg>;

const Dot = ({ color, className = 'h-2 w-2' }) => (
    <span className={`${className} shrink-0 rounded-pill`} style={{ backgroundColor: swatch(color) }} aria-hidden="true" />
);

const cardCls = 'rounded-lg bg-surface-raised p-6 sm:p-8';
const eyebrow = 'text-xs font-medium uppercase tracking-[0.12em]';

// ─── Stat cards ───────────────────────────────────────────────────────────────
function TodayCard({ done, total }) {
    return (
        <div className="flex flex-col rounded-lg bg-[#252b37] p-4 text-[#faf8f5] sm:p-6">
            <span className={`${eyebrow} text-[#c9c5bf]`}>Today’s tasks</span>
            <span className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-4xl font-light tabular-nums sm:text-5xl">{done}</span>
                <span className="text-[#c9c5bf] sm:text-lg">of {total} done</span>
            </span>
            {total > 0 && total <= 12 ? (
                <span className="mt-4 flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: total }, (_, i) => (
                        <span key={i} className={`h-1.5 flex-1 rounded-pill ${i < done ? 'bg-brand' : 'bg-[#4a5160]'}`} />
                    ))}
                </span>
            ) : total > 12 ? (
                <span className="mt-4 h-1.5 rounded-pill bg-[#4a5160]" aria-hidden="true">
                    <span className="block h-1.5 rounded-pill bg-brand" style={{ width: `${(done / total) * 100}%` }} />
                </span>
            ) : (
                <span className="mt-3 text-sm text-[#c9c5bf]">Nothing due today</span>
            )}
        </div>
    );
}

function StatCard({ label, value, sub, tint }) {
    return (
        <div className={`flex min-w-0 flex-col rounded-lg p-4 sm:p-6 ${tint ? 'bg-tint' : 'bg-surface-raised'}`}>
            <span className={`${eyebrow} text-ink-muted`}>{label}</span>
            <span className="mt-3 font-display text-4xl font-light tabular-nums sm:text-5xl">{value}</span>
            <span className="mt-2 flex min-w-0 items-center gap-2 text-sm text-ink-muted sm:text-base">{sub}</span>
        </div>
    );
}

// ─── Today's tasks ────────────────────────────────────────────────────────────
function TaskRow({ task, today, onToggle, busy }) {
    const est = estimateLabel(task.estimate_minutes);
    const late = !task.is_done && task.deadline < today;
    return (
        <li className={`flex items-center gap-4 rounded-md px-4 py-3 sm:px-5 ${task.is_done ? 'bg-surface-sunk' : 'ring-1 ring-line'} ${busy ? 'opacity-60' : ''}`}>
            <button type="button" onClick={() => onToggle(task)} disabled={busy || !task.can_edit} aria-pressed={task.is_done}
                aria-label={task.is_done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
                title={task.can_edit ? undefined : 'View only'}
                className={`group flex h-8 w-8 shrink-0 items-center justify-center rounded-pill disabled:cursor-default ${
                    task.is_done ? 'bg-brand text-ink' : 'ring-1 ring-ink-muted enabled:hover:bg-tint enabled:hover:ring-ink'}`}>
                <CheckIcon className={`h-4 w-4 ${task.is_done ? '' : 'opacity-0 group-hover:opacity-50 group-disabled:opacity-0!'}`} />
            </button>
            <Link to={`/goals/${task.goal.id}`} className="min-w-0 flex-1">
                <span className={`block truncate text-lg ${task.is_done ? 'text-ink-muted line-through' : 'font-medium'}`}>{task.title}</span>
                <span className="mt-0.5 flex min-w-0 items-center gap-2 text-ink-muted">
                    <TargetIcon /><span className="truncate">{task.goal.title}</span>
                    <Dot color={task.project.color} className="hidden h-1.5 w-1.5 sm:block" /><span className="hidden truncate sm:inline">{task.project.name}</span>
                </span>
            </Link>
            {task.achieves_goal && <span className="hidden shrink-0 rounded-pill bg-tint px-3 py-1 text-sm font-semibold md:inline">Achieves goal</span>}
            {late
                ? <span className="shrink-0 text-sm font-medium text-red-700 dark:text-red-300">Overdue</span>
                : est && <span className="shrink-0 text-ink-muted tabular-nums">{est}</span>}
        </li>
    );
}

function TodaysTasks({ tasks, today, onToggle, busyId }) {
    const LIMIT = 8;
    const shown = tasks.slice(0, LIMIT);
    return (
        <section aria-labelledby="todayTitle" className={cardCls}>
            <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                    <h2 id="todayTitle" className="text-2xl font-medium">Today’s tasks</h2>
                    <p className="text-ink-muted">Each tick moves a goal forward</p>
                </div>
                <Link to="/upcoming" className="flex shrink-0 items-center gap-1.5 font-medium hover:underline">All tasks <ArrowIcon /></Link>
            </div>
            {tasks.length === 0 ? (
                <p className="rounded-md bg-surface-sunk px-5 py-10 text-center text-ink-muted">No tasks due today. See what’s next in Due &amp; upcoming.</p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {shown.map((t) => <TaskRow key={t.id} task={t} today={today} onToggle={onToggle} busy={busyId === t.id} />)}
                </ul>
            )}
            {tasks.length > LIMIT && <p className="mt-4 text-ink-muted">+ {plural(tasks.length - LIMIT, 'more task')} — see Due &amp; upcoming</p>}
        </section>
    );
}

// ─── Goals closing in ─────────────────────────────────────────────────────────
function Blocks({ done, total }) {
    if (total === 0) return <div className="h-2 rounded-pill bg-tint" aria-hidden="true" />;
    if (total > 12) {
        return (
            <div className="h-2 rounded-pill bg-tint" aria-hidden="true">
                <div className="h-2 rounded-pill bg-brand" style={{ width: `${(done / total) * 100}%` }} />
            </div>
        );
    }
    return (
        <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-pill ${i < done ? 'bg-brand' : 'bg-tint'}`} />)}
        </div>
    );
}

function ClosingGoals({ goals, today }) {
    return (
        <section aria-labelledby="closingTitle" className={cardCls}>
            <h2 id="closingTitle" className="text-2xl font-medium">Goals closing in</h2>
            <p className="mb-4 text-ink-muted">One block per task. Fill them all to achieve the goal.</p>
            {goals.length === 0 ? (
                <p className="rounded-md bg-surface-sunk px-5 py-10 text-center text-ink-muted">No open goals with deadlines.</p>
            ) : (
                <ul>
                    {goals.map((g) => {
                        const left = g.total_tasks - g.done_tasks;
                        const due = dueText(today, g.deadline);
                        return (
                            <li key={g.id} className="border-t border-line">
                                <Link to={`/goals/${g.id}`} className="block py-4 hover:opacity-80">
                                    <span className="mb-2.5 flex items-center gap-3">
                                        <Dot color={g.project.color} />
                                        <span className="min-w-0 flex-1 truncate text-lg font-semibold">{g.title}</span>
                                        <span className={`shrink-0 rounded-pill px-3 py-0.5 text-sm font-semibold ${
                                            due.late ? 'text-red-700 ring-1 ring-sale dark:text-red-300' : 'bg-surface-sunk'}`}>
                                            {g.total_tasks === 0 ? 'No tasks yet' : `${plural(left, 'task')} to go`}
                                        </span>
                                    </span>
                                    <Blocks done={g.done_tasks} total={g.total_tasks} />
                                    <span className="mt-2 flex justify-between gap-3 text-sm text-ink-muted">
                                        <span>{g.total_tasks ? `${g.done_tasks} / ${plural(g.total_tasks, 'task')}` : 'Add tasks to track it'}</span>
                                        <span className={due.late ? 'text-red-700 dark:text-red-300' : ''}>{due.text}</span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

// ─── Project progress ─────────────────────────────────────────────────────────
function Meter({ label, done, total, fill }) {
    return (
        <div>
            <p className="mb-1.5 flex justify-between text-sm text-ink-muted"><span>{label}</span><span className="tabular-nums">{done} of {total}</span></p>
            <div className="h-1.5 rounded-pill bg-tint" aria-hidden="true">
                <div className={`h-1.5 rounded-pill ${fill}`} style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
            </div>
        </div>
    );
}

function ProjectProgress({ projects }) {
    return (
        <section aria-labelledby="progressTitle" className={cardCls}>
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="progressTitle" className="text-2xl font-medium">Project progress</h2>
                <p className="text-ink-muted">Tasks done → goals achieved</p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {projects.map((p) => (
                    <Link key={p.id} to={`/projects/${p.id}`} className="flex flex-col gap-4 rounded-lg p-5 ring-1 ring-line hover:bg-surface-sunk">
                        <span className="flex items-center gap-3">
                            <Dot color={p.color} className="h-2.5 w-2.5" />
                            <span className="min-w-0 flex-1 truncate text-lg font-semibold">{p.name}</span>
                            <span className="font-display text-2xl tabular-nums">{Math.round(p.progress)}%</span>
                        </span>
                        <Meter label="Tasks" done={p.task_counts.completed} total={p.task_counts.total} fill="bg-brand" />
                        <Meter label="Goals achieved" done={p.goal_counts.completed} total={p.goal_counts.total} fill="bg-ink" />
                    </Link>
                ))}
            </div>
        </section>
    );
}

// ─── This week's output ───────────────────────────────────────────────────────
function WeekOutput({ week, today }) {
    const tasks = week.reduce((s, d) => s + d.tasks, 0);
    const goals = week.reduce((s, d) => s + d.goals, 0);
    const max = Math.max(1, ...week.map((d) => d.tasks));
    // Always show Mon–Sun; days after today stay empty.
    const days = Array.from({ length: 7 }, (_, i) => {
        const iso = toIso(new Date(parse(week[0].date).getTime() + i * DAY + 12 * 3600000));
        return week.find((d) => d.date === iso) ?? { date: iso, tasks: null, goals: 0 };
    });

    return (
        <section aria-labelledby="weekTitle" className="flex flex-col rounded-lg bg-[#252b37] p-6 text-[#faf8f5] sm:p-8">
            <div className="flex items-baseline justify-between gap-2">
                <h2 id="weekTitle" className="text-2xl font-medium">This week’s output</h2>
                <span className="text-sm text-[#c9c5bf]">Mon – today</span>
            </div>
            <p className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="font-display text-6xl font-light tabular-nums">{tasks}</span>
                <span className="text-lg text-[#c9c5bf]">{tasks === 1 ? 'task' : 'tasks'} → {plural(goals, 'goal')} achieved</span>
            </p>

            <div className="mt-auto pt-8">
                <ol className="grid h-32 grid-cols-7 sm:h-44 items-end gap-2" aria-label="Tasks finished each day">
                    {days.map((d) => {
                        const isToday = d.date === today;
                        const label = fmt(d.date, { weekday: 'long' });
                        return (
                            <li key={d.date} className="flex h-full flex-col items-center justify-end gap-1.5"
                                aria-label={d.tasks === null ? `${label}: still to come` : `${label}: ${plural(d.tasks, 'task')}${d.goals ? `, ${plural(d.goals, 'goal')} achieved` : ''}`}>
                                {d.goals > 0 && (
                                    <span className="flex h-6 w-6 items-center justify-center rounded-pill bg-brand text-ink" title={`${plural(d.goals, 'goal')} achieved`}><AwardIcon /></span>
                                )}
                                {d.tasks !== null && <span className="text-sm tabular-nums">{d.tasks}</span>}
                                <span className={`w-full rounded-md ${isToday ? 'bg-brand' : d.tasks === null ? 'bg-[#323846]' : 'bg-[#4a5160]'}`}
                                    style={{ height: d.tasks ? `${Math.max(8, (d.tasks / max) * 70)}%` : '6px' }} />
                            </li>
                        );
                    })}
                </ol>
                <div className="mt-3 grid grid-cols-7 gap-2 text-center text-xs font-medium uppercase tracking-[0.08em] text-[#c9c5bf]" aria-hidden="true">
                    {days.map((d) => <span key={d.date}>{d.date === today ? 'Today' : fmt(d.date, { weekday: 'short' })}</span>)}
                </div>
                <Link to="/achievements"
                    className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-pill bg-brand font-semibold text-on-brand hover:opacity-90">
                    View achievements <ArrowIcon />
                </Link>
            </div>
        </section>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
function DashboardSkeleton() {
    return (
        <div className="space-y-6">
            <Skeleton className="h-16 w-2/3" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-40 rounded-lg" />)}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
                <Skeleton className="h-96 rounded-lg" /><Skeleton className="h-96 rounded-lg" />
            </div>
        </div>
    );
}

function headline(open, finishing, stats) {
    if (open > 0) {
        const first = `${plural(open, 'task')} left today.`;
        if (finishing === 0) return first;
        if (open === 1) return `${first} It finishes a goal.`;
        return `${first} ${finishing === open ? 'Each one' : `${finishing} of them`} ${finishing === 1 ? 'finishes' : 'finish'} a goal.`;
    }
    if (stats.due_this_week) return `Today’s clear. ${plural(stats.due_this_week, 'goal')} ${stats.due_this_week === 1 ? 'is' : 'are'} due this week.`;
    return 'Today’s clear. Nothing is due this week.';
}

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);
    const addToast = useToastStore((s) => s.add);

    const load = useCallback(() => api.get('/dashboard')
        .then((res) => setData(res.data.data))
        .catch(() => addToast('Failed to load dashboard. Please refresh.')), []);

    useEffect(() => { load().finally(() => setLoading(false)); }, []);

    async function toggle(task) {
        setBusyId(task.id);
        // Optimistic: flip the tick now, then reload the numbers from the server.
        setData((d) => ({ ...d, today_tasks: d.today_tasks.map((t) => (t.id === task.id ? { ...t, is_done: !t.is_done } : t)) }));
        try {
            await api.put(`/tasks/${task.id}`, { is_done: !task.is_done });
            if (task.achieves_goal) addToast(`Goal achieved: ${task.goal.title}`, 'success');
        } catch {
            addToast('Couldn’t update the task.');
        } finally {
            await load();
            setBusyId(null);
        }
    }

    const newProjectBtn = (
        <Link to="/projects/new"
            className="flex min-h-12 shrink-0 items-center gap-2 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85">
            <PlusIcon /> New project
        </Link>
    );

    return (
        <Layout maxWidth="max-w-7xl">
            {loading && <DashboardSkeleton />}

            {!loading && data && (() => {
                const { stats, today } = data;
                const todayDone = data.today_tasks.filter((t) => t.is_done).length;
                const open = data.today_tasks.length - todayDone;
                const finishing = data.today_tasks.filter((t) => t.achieves_goal).length;
                const month = fmt(today, { month: 'long' });

                return (
                    <div className="flex flex-col gap-6">
                        <header className="flex flex-wrap items-end justify-between gap-4">
                            <div className="min-w-0 flex-[1_1_420px]">
                                <p className={`${eyebrow} text-ink-muted`}>{fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                                <h1 className="mt-1 text-3xl font-bold leading-tight sm:text-4xl">{headline(open, finishing, stats)}</h1>
                            </div>
                            {newProjectBtn}
                        </header>

                        {data.projects.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-lg bg-surface-raised px-6 py-20 text-center">
                                <h2 className="text-2xl font-medium">No projects yet</h2>
                                <p className="mb-4 text-ink-muted">Create your first project to start tracking progress.</p>
                                {newProjectBtn}
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                                    <TodayCard done={todayDone} total={data.today_tasks.length} />
                                    <StatCard label="Tasks done this week" value={stats.tasks_done_this_week}
                                        sub={stats.tasks_done_this_week
                                            ? `Across ${plural(stats.goals_worked_this_week, 'goal')} in ${plural(stats.projects_worked_this_week, 'project')}`
                                            : 'Tick off a task to get going'} />
                                    <StatCard label="Goals due this week" value={stats.due_this_week}
                                        sub={stats.overdue_goals
                                            ? <><span className="h-2 w-2 shrink-0 rounded-pill bg-sale" aria-hidden="true" />{stats.overdue_goals} overdue · finish their tasks</>
                                            : stats.next_due ? <span className="truncate">Next: {stats.next_due.title}</span> : 'Nothing due in the next 7 days'} />
                                    <StatCard tint label={`Goals achieved in ${month}`} value={stats.completed_this_month}
                                        sub={stats.completed_this_month ? 'Every one built from finished tasks' : 'Finish a goal’s tasks to achieve it'} />
                                </div>

                                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                                    <TodaysTasks tasks={data.today_tasks} today={today} onToggle={toggle} busyId={busyId} />
                                    <ClosingGoals goals={data.closing_goals} today={today} />
                                </div>

                                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                                    <ProjectProgress projects={data.projects} />
                                    <WeekOutput week={data.week} today={today} />
                                </div>
                            </>
                        )}
                    </div>
                );
            })()}
        </Layout>
    );
}
