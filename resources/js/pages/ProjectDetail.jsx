import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import { PRIORITIES, swatch } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ────────────────────────────────
const parse = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`);
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayIso = () => toIso(new Date());
const weekStartIso = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toIso(d); };
const short = (iso) => parse(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const minIso = (a, b) => (a < b ? a : b);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const labelCls = 'mb-2 block text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
const inputCls = 'h-12 w-full rounded-md bg-surface-raised px-4 text-base text-ink placeholder:text-ink-muted ring-1 ring-line outline-none focus:ring-2 focus:ring-ink aria-[invalid=true]:ring-sale';

const Icon = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Check = ({ className }) => <Icon className={className}><path d="M5 12l5 5L20 7" /></Icon>;
const Arrow = () => (
    <span className="hidden items-center justify-center text-brand-deep lg:flex" aria-hidden="true">
        <Icon className="h-6 w-6"><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
    </span>
);
const Diamond = ({ className = 'h-2.5 w-2.5' }) => <span className={`inline-block rotate-45 bg-ink ${className}`} />;

// Per-goal summary used by every section of the page.
function describe(goal) {
    const tasks = goal.tasks ?? [];
    const done = tasks.filter((t) => t.is_done).length;
    const achieved = goal.status === 'completed';
    const stage = achieved ? 'achieved' : goal.status === 'overdue' ? 'overdue' : done > 0 ? 'in_progress' : 'not_started';
    return { goal, tasks, done, total: tasks.length, achieved, stage, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

// ─── Overview: tasks → goals → project ────────────────────────────────────────
const MAX_SQUARES = 120;

function TasksCard({ done, total, thisWeek }) {
    // One square per task; very large projects are scaled down so the grid stays readable.
    const squares = Math.min(total, MAX_SQUARES);
    const filled = total ? Math.round((done / total) * squares) : 0;
    return (
        <div className="flex flex-col rounded-lg bg-surface-sunk p-6">
            <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">Tasks done</h3>
            <p className="mt-3 flex items-baseline gap-2"><span className="font-display text-6xl">{done}</span><span className="text-lg text-ink-muted">of {total}</span></p>
            {total > 0 ? (
                <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(16px,1fr))] gap-1.5" aria-hidden="true">
                    {Array.from({ length: squares }, (_, i) => (
                        <span key={i} className={`aspect-square rounded-[4px] ${i < filled ? 'bg-brand' : 'bg-line'}`} />
                    ))}
                </div>
            ) : (
                <p className="mt-4 text-ink-muted">No tasks yet. Add tasks to a goal to start tracking.</p>
            )}
            <p className="mt-auto pt-4 text-ink-muted">{thisWeek ? `${thisWeek} finished this week` : 'None finished this week yet'}</p>
        </div>
    );
}

function GoalsCard({ items }) {
    const achieved = items.filter((i) => i.achieved).length;
    const count = (s) => items.filter((i) => i.stage === s).length;
    const parts = [
        count('in_progress') && `${count('in_progress')} in progress`,
        count('overdue') && `${count('overdue')} overdue`,
        count('not_started') && `${count('not_started')} not started`,
    ].filter(Boolean);
    const order = { achieved: 0, in_progress: 1, overdue: 1, not_started: 2 };
    const pills = [...items].sort((a, b) => order[a.stage] - order[b.stage]);
    return (
        <div className="flex flex-col rounded-lg bg-tint p-6">
            <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">Goals achieved</h3>
            <p className="mt-3 flex items-baseline gap-2"><span className="font-display text-6xl">{achieved}</span><span className="text-lg text-ink-muted">of {items.length}</span></p>
            {items.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5" aria-hidden="true">
                    {pills.map((i) => (
                        <span key={i.goal.id} className={`h-7 w-3.5 rounded-pill ${i.achieved ? 'bg-ink' : i.stage === 'not_started' ? 'bg-surface-raised' : 'bg-brand'}`} />
                    ))}
                </div>
            )}
            <p className="mt-4 text-ink-muted">{items.length ? (parts.join(' · ') || 'Every goal achieved') : 'No goals yet'}</p>
        </div>
    );
}

function ProjectCard({ project, items, done, total, today }) {
    const value = Math.round(project.progress ?? 0);
    const r = 56, c = 2 * Math.PI * r;
    const overdue = items.filter((i) => i.stage === 'overdue').length;
    const next = items.filter((i) => !i.achieved).sort((a, b) => a.goal.deadline.localeCompare(b.goal.deadline))[0];

    let headline;
    if (items.length && items.every((i) => i.achieved)) headline = 'Every goal achieved';
    else if (project.end_date && project.end_date < today) headline = `Past its end date (${short(project.end_date)})`;
    else if (overdue) headline = `${plural(overdue, 'goal')} overdue`;
    else if (project.end_date) headline = `On track for ${short(project.end_date)}`;
    else headline = 'No end date set';

    let gain = null;
    if (next) {
        // Completing a goal ticks its open tasks (or records one task if it has none).
        const left = next.total - next.done || 1;
        const newTotal = total + (next.total ? 0 : 1);
        gain = Math.round(((done + left) / newTotal) * 100) - value;
    }

    return (
        <div className="flex items-center gap-6 rounded-lg bg-[#252b37] p-6 text-[#faf8f5]">
            <div className="relative h-[136px] w-[136px] shrink-0">
                <svg viewBox="0 0 136 136" className="-rotate-90" aria-hidden="true">
                    <circle cx="68" cy="68" r={r} fill="none" strokeWidth="14" stroke="#3d4452" />
                    <circle cx="68" cy="68" r={r} fill="none" strokeWidth="14" stroke="#d1a985" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-display text-4xl">{value}%</span>
            </div>
            <div>
                <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-[#c9c5bf]">Project</h3>
                <p className="mt-1.5 text-lg font-semibold">{headline}</p>
                {gain > 0 && <p className="mt-1 text-[#c9c5bf]">+{gain}% when the next goal lands</p>}
            </div>
        </div>
    );
}

// ─── Goals list ───────────────────────────────────────────────────────────────
const MAX_SEGMENTS = 12;

function TaskBar({ item }) {
    const segments = Math.max(1, Math.min(item.total, MAX_SEGMENTS));
    const filled = item.total ? Math.round((item.done / item.total) * segments) : 0;
    const on = item.achieved ? 'bg-ink' : 'bg-brand';
    return (
        <div className="flex gap-1.5" aria-hidden="true">
            {Array.from({ length: segments }, (_, i) => (
                <span key={i} className={`h-2.5 flex-1 rounded-pill ${i < filled ? on : 'bg-tint'}`} />
            ))}
        </div>
    );
}

const PILL = {
    overdue: ['Overdue', 'text-red-700 ring-1 ring-sale dark:text-red-300'],
    in_progress: ['In progress', 'bg-tint'],
    not_started: ['Not started', 'bg-surface-sunk text-ink-muted'],
    achieved: ['Achieved', 'bg-ink text-surface'],
};

function GoalRow({ item }) {
    const { goal } = item;
    const [label, cls] = PILL[item.stage];
    const left = item.total - item.done;
    const sub = item.achieved
        ? (goal.completed_at ? `Achieved ${short(goal.completed_at)}` : 'Achieved')
        : `Due ${short(goal.deadline)} · ${item.total ? `${plural(left, 'task')} left` : 'no tasks yet'}`;

    return (
        <li>
            <Link to={`/goals/${goal.id}`}
                className={`grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 rounded-lg px-5 py-5 sm:px-7 md:grid-cols-[48px_minmax(0,1fr)_minmax(0,1.2fr)_90px_120px] ${item.achieved ? 'ring-1 ring-line hover:bg-surface-raised' : 'bg-surface-raised hover:ring-1 hover:ring-brand'}`}>
                {item.achieved ? (
                    <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-ink text-surface"><Check className="h-5 w-5" /></span>
                ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-tint text-sm font-medium">{item.pct}%</span>
                )}
                <span className="min-w-0">
                    <span className="flex items-center gap-2 text-lg font-semibold">
                        <span className="truncate">{goal.title}</span>
                        {goal.is_milestone && <><Diamond /><span className="sr-only">(milestone)</span></>}
                    </span>
                    <span className="block text-ink-muted">{sub}</span>
                </span>
                <span className={`justify-self-end whitespace-nowrap rounded-pill px-4 py-1 text-sm font-semibold md:order-last md:w-full md:text-center ${cls}`}>{label}</span>
                <span className="col-span-3 md:col-span-1"><TaskBar item={item} /></span>
                <span className="hidden whitespace-nowrap text-right md:block">{item.total ? `${item.done} / ${item.total} tasks` : '—'}</span>
            </Link>
        </li>
    );
}

function GoalsList({ items, onAdd }) {
    const [showAll, setShowAll] = useState(false);
    const open = items.filter((i) => !i.achieved).sort((a, b) => a.goal.deadline.localeCompare(b.goal.deadline));
    const achieved = items.filter((i) => i.achieved)
        .sort((a, b) => (b.goal.completed_at ?? '').localeCompare(a.goal.completed_at ?? ''));
    const visible = showAll ? achieved : achieved.slice(0, 2);

    return (
        <section aria-labelledby="goalsTitle">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="goalsTitle" className="text-2xl font-medium">Goals and their tasks</h2>
                {items.length > 0 && (
                    <ul className="flex flex-wrap gap-5 text-ink-muted" aria-label="Legend">
                        <li className="flex items-center gap-2"><span className="h-2.5 w-4 rounded-pill bg-brand" />Task done</li>
                        <li className="flex items-center gap-2"><span className="h-2.5 w-4 rounded-pill bg-tint ring-1 ring-line" />Task to do</li>
                        <li className="flex items-center gap-2"><span className="h-2.5 w-4 rounded-pill bg-ink" />Goal achieved</li>
                    </ul>
                )}
            </div>

            {items.length === 0 ? (
                <div className="flex flex-col items-center rounded-lg bg-surface-raised px-6 py-14 text-center">
                    <h3 className="text-lg font-semibold">No goals yet</h3>
                    <p className="mt-1 text-ink-muted">{onAdd ? 'Break the project into goals, then add tasks to each one.' : 'Goals will show here once they’re added.'}</p>
                    {onAdd && <button type="button" onClick={onAdd} className="mt-6 min-h-12 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85">Add the first goal</button>}
                </div>
            ) : (
                <>
                    <ul className="flex flex-col gap-4">
                        {open.map((i) => <GoalRow key={i.goal.id} item={i} />)}
                        {visible.map((i) => <GoalRow key={i.goal.id} item={i} />)}
                    </ul>
                    {achieved.length > 2 && (
                        <button type="button" onClick={() => setShowAll((s) => !s)} aria-expanded={showAll}
                            className="mt-4 min-h-14 w-full rounded-lg font-medium ring-1 ring-line hover:bg-surface-raised">
                            {showAll ? 'Show fewer achieved goals' : `Show ${achieved.length - 2} more achieved ${achieved.length - 2 === 1 ? 'goal' : 'goals'}`}
                        </button>
                    )}
                </>
            )}
        </section>
    );
}

// ─── Add goal dialog ──────────────────────────────────────────────────────────
const EMPTY_GOAL = { title: '', deadline: '', priority: 'medium', is_milestone: false };

function AddGoalDialog({ project, open, onClose, onAdded }) {
    const createGoal = useProjectStore((s) => s.createGoal);
    const ref = useRef(null);
    const [goal, setGoal] = useState(EMPTY_GOAL);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const d = ref.current;
        if (open && !d.open) { setGoal(EMPTY_GOAL); setErrors({}); d.showModal(); }
        if (!open && d.open) d.close();
    }, [open]);

    async function submit(e) {
        e.preventDefault();
        setErrors({});
        setBusy(true);
        try {
            await createGoal(project.id, { ...goal, start_date: minIso(project.start_date, goal.deadline || project.start_date) });
            onAdded();
            onClose();
        } catch (err) {
            setErrors(err.response?.status === 422 ? err.response.data.errors ?? {} : { title: ['Couldn’t add the goal. Please try again.'] });
        } finally {
            setBusy(false);
        }
    }

    return (
        <dialog ref={ref} aria-labelledby="addGoalTitle" onCancel={(e) => { e.preventDefault(); onClose(); }}
            onClick={(e) => { if (e.target === ref.current) onClose(); }}
            className="m-auto w-[calc(100%-2rem)] max-w-[520px] rounded-lg bg-surface-raised p-0 text-ink shadow-soft ring-1 ring-line backdrop:bg-[#252b37]/50 backdrop:backdrop-blur-[2px]">
            {open && (
                <form onSubmit={submit} className="flex flex-col gap-5 p-7">
                    <h2 id="addGoalTitle" className="text-2xl font-semibold">Add a goal</h2>
                    <div>
                        <label htmlFor="ag-title" className={labelCls}>Goal</label>
                        <input id="ag-title" autoFocus required className={inputCls} value={goal.title} placeholder="e.g. Launch beta"
                            onChange={(e) => setGoal((g) => ({ ...g, title: e.target.value }))} aria-invalid={!!errors.title || undefined} />
                        {errors.title && <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{errors.title[0]}</p>}
                    </div>
                    <div>
                        <label htmlFor="ag-deadline" className={labelCls}>Deadline</label>
                        <input id="ag-deadline" type="date" required className={inputCls} value={goal.deadline}
                            min={project.start_date} max={project.end_date ?? undefined}
                            onChange={(e) => setGoal((g) => ({ ...g, deadline: e.target.value }))} aria-invalid={!!errors.deadline || undefined} />
                        {errors.deadline && <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{errors.deadline[0]}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        <div role="radiogroup" aria-label="Priority" className="flex rounded-pill bg-surface-sunk p-1">
                            {PRIORITIES.map((p) => (
                                <button key={p.value} type="button" role="radio" aria-checked={goal.priority === p.value}
                                    onClick={() => setGoal((g) => ({ ...g, priority: p.value }))}
                                    className={`min-h-9 rounded-pill px-4 text-sm ${goal.priority === p.value ? 'bg-ink text-surface' : 'hover:bg-tint'}`}>
                                    {p.label}
                                </button>
                            ))}
                        </div>
                        <label className="flex cursor-pointer items-center gap-2">
                            <input type="checkbox" checked={goal.is_milestone} className="h-4 w-4 accent-[var(--ink)]"
                                onChange={(e) => setGoal((g) => ({ ...g, is_milestone: e.target.checked }))} />
                            Milestone
                        </label>
                    </div>
                    <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
                        <button type="button" onClick={onClose} className="min-h-12 rounded-pill px-6 font-semibold ring-1 ring-line hover:bg-tint">Cancel</button>
                        <button type="submit" disabled={busy} className="min-h-12 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85 disabled:opacity-50">
                            {busy ? 'Adding…' : 'Add goal'}
                        </button>
                    </div>
                </form>
            )}
        </dialog>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ProjectDetail() {
    const { id } = useParams();
    const { currentProject: project, loading, error, fetchProject, refreshProject } = useProjectStore();
    const addToast = useToastStore((s) => s.add);
    const [adding, setAdding] = useState(false);
    const today = todayIso();

    const [params, setParams] = useSearchParams();

    useEffect(() => { fetchProject(id); }, [id]);
    useEffect(() => { if (error) addToast(error); }, [error]);

    const ready = !loading && project && String(project.id) === String(id);

    // /projects/:id?add=goal (from the projects list) opens the add-goal dialog.
    useEffect(() => {
        if (ready && params.get('add') === 'goal') { if (project.can?.edit) setAdding(true); setParams({}, { replace: true }); }
    }, [ready]);
    const items = useMemo(() => (ready ? (project.goals ?? []).map(describe) : []), [ready, project]);
    const totals = useMemo(() => {
        const tasks = items.flatMap((i) => i.tasks);
        const weekStart = weekStartIso();
        return {
            done: tasks.filter((t) => t.is_done).length,
            total: tasks.length,
            thisWeek: tasks.filter((t) => t.is_done && t.completed_at && t.completed_at.slice(0, 10) >= weekStart).length,
        };
    }, [items]);

    return (
        <Layout maxWidth="max-w-7xl">
            <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-2 text-ink-muted">
                <Link to="/projects" className="underline underline-offset-4 hover:text-ink">Projects</Link>
                <span aria-hidden="true">›</span>
                <span>{ready ? project.name : '…'}</span>
            </nav>

            {!ready ? (
                <div className="flex flex-col gap-6">
                    <Skeleton className="h-12 w-80" />
                    <Skeleton className="h-[440px] rounded-lg" />
                    {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
                </div>
            ) : (
                <>
                    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                        <h1 className="flex min-w-0 items-center gap-4 text-4xl font-bold">
                            <span className="h-4 w-4 shrink-0 rounded-pill ring-1 ring-line" style={{ background: swatch(project.color) }} aria-hidden="true" />
                            <span className="min-w-0 break-words">{project.name}</span>
                        </h1>
                        <div className="flex flex-wrap items-center gap-3">
                            {project.owner && (
                                <span className="flex min-h-10 items-center gap-2 rounded-pill bg-tint px-4 text-sm font-medium">
                                    {project.can?.edit ? 'Shared' : 'View only'} · {project.owner.name}’s workspace
                                </span>
                            )}
                            {project.can?.manage && (
                                <Link to={`/projects/${project.id}/edit`} className="flex min-h-12 items-center gap-2 rounded-pill bg-surface-raised px-6 font-medium ring-1 ring-line hover:bg-tint">
                                    <Icon><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Icon>Edit project
                                </Link>
                            )}
                            {project.can?.edit && (
                                <button type="button" onClick={() => setAdding(true)} className="flex min-h-12 items-center gap-2 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85">
                                    <Icon><path d="M12 5v14M5 12h14" /></Icon>Add goal
                                </button>
                            )}
                        </div>
                    </header>

                    <section aria-labelledby="flowTitle" className="mb-10 rounded-lg bg-surface-raised p-6 sm:p-8">
                        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                            <h2 id="flowTitle" className="text-2xl font-medium">How this project moves forward</h2>
                            <p className="text-ink-muted">Finish tasks → goals are achieved → the project grows</p>
                        </div>
                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_32px_minmax(0,1fr)_32px_minmax(0,1fr)]">
                            <TasksCard {...totals} />
                            <Arrow />
                            <GoalsCard items={items} />
                            <Arrow />
                            <ProjectCard project={project} items={items} done={totals.done} total={totals.total} today={today} />
                        </div>
                    </section>

                    <GoalsList items={items} onAdd={project.can?.edit ? () => setAdding(true) : null} />

                    <AddGoalDialog project={project} open={adding} onClose={() => setAdding(false)} onAdded={() => refreshProject(project.id)} />
                </>
            )}
        </Layout>
    );
}
