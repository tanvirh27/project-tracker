import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import TaskDrawer, { estimateLabel } from '../components/TaskDrawer';
import CategoryChip from '../components/CategoryChip';
import { confirm } from '../store/confirmStore';
import { PRIORITIES } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ────────────────────────────────
const DAY = 86400000;
const parse = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`);
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayIso = () => toIso(new Date());
const addDays = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return toIso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const short = (iso) => parse(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const long = (iso) => parse(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const weekday = (iso) => parse(iso).toLocaleDateString('en-GB', { weekday: 'short' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const minIso = (a, b) => (a < b ? a : b);

const labelCls = 'mb-2 block text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
const inputCls = 'h-12 w-full rounded-md bg-surface-raised px-4 text-base text-ink placeholder:text-ink-muted ring-1 ring-line outline-none focus:ring-2 focus:ring-ink aria-[invalid=true]:ring-sale';

const Icon = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Check = ({ className = 'h-4 w-4' }) => <Icon className={className}><path d="M5 12l5 5L20 7" /></Icon>;

// ─── Header chips ─────────────────────────────────────────────────────────────
function Chips({ goal, today, achieved, achievedOn }) {
    const left = daysBetween(today, goal.deadline);
    let due;
    if (achieved) due = <span className="rounded-pill bg-new px-4 py-1.5 font-medium text-on-badge">Achieved{achievedOn ? ` ${short(achievedOn)}` : ''}</span>;
    else if (left < 0) due = <span className="rounded-pill px-4 py-1.5 font-semibold text-red-700 ring-1 ring-sale dark:text-red-300">Overdue · was due {long(goal.deadline)}</span>;
    else due = <span className="rounded-pill bg-tint px-4 py-1.5 font-medium">Due {long(goal.deadline)} · {left === 0 ? 'today' : `${plural(left, 'day')} left`}</span>;
    return (
        <div className="mt-3 flex flex-wrap gap-2">
            {goal.is_milestone && (
                <span className="flex items-center gap-2 rounded-pill bg-ink px-4 py-1.5 font-medium text-surface">
                    <span className="h-2.5 w-2.5 rotate-45 bg-brand" aria-hidden="true" />Milestone
                </span>
            )}
            {due}
            <span className="rounded-pill px-4 py-1.5 font-medium ring-1 ring-line">{goal.priority[0].toUpperCase() + goal.priority.slice(1)} priority</span>
        </div>
    );
}

// ─── Progress ─────────────────────────────────────────────────────────────────
const STAGES = [['Started', 1], ['Halfway', 50], ['Almost there', 75], ['Achieved', 100]];

function ProgressCard({ done, total }) {
    const pct = total ? Math.round((done / total) * 100) : 0;
    const left = total - done;
    const r = 84, c = 2 * Math.PI * r;
    const segments = Math.min(Math.max(total, 1), 24);
    const filled = total ? Math.round((done / total) * segments) : 0;
    return (
        <section aria-label="Goal progress" className="mb-6 flex flex-col items-center gap-8 rounded-lg bg-surface-raised p-6 sm:flex-row sm:p-8">
            <div className="relative h-[200px] w-[200px] shrink-0">
                <svg viewBox="0 0 200 200" className="-rotate-90" aria-hidden="true">
                    <circle cx="100" cy="100" r={r} fill="none" strokeWidth="24" className="stroke-tint" />
                    <circle cx="100" cy="100" r={r} fill="none" strokeWidth="24" className="stroke-brand" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
                </svg>
                <span className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-5xl">{pct}%</span>
                    <span className="text-ink-muted">of goal</span>
                </span>
            </div>
            <div className="w-full min-w-0 flex-1">
                <h2 className="text-2xl font-medium">{total ? `${done} of ${plural(total, 'task')} done` : 'No tasks yet'}</h2>
                <p className="mt-1 text-lg text-ink-muted">
                    {!total ? 'Add tasks to plan how this goal gets done.' : left ? `${plural(left, 'task')} left to achieve this goal` : 'Every task is done — goal achieved.'}
                </p>
                <div className="mt-5 flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: segments }, (_, i) => (
                        <span key={i} className={`h-5 flex-1 rounded-[5px] ${i < filled ? 'bg-brand' : 'bg-tint'}`} />
                    ))}
                </div>
                <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STAGES.map(([name, at]) => {
                        const reached = total > 0 && pct >= at;
                        return (
                            <li key={name} className={`flex items-center gap-2 ${reached ? 'font-semibold' : 'text-ink-muted'}`}>
                                {reached
                                    ? <span className="flex h-6 w-6 items-center justify-center rounded-pill bg-ink text-surface"><Check className="h-3.5 w-3.5" /></span>
                                    : <span className="h-6 w-6 rounded-pill ring-1 ring-ink-muted" />}
                                {name}<span className="sr-only">{reached ? ' (reached)' : ' (not yet)'}</span>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </section>
    );
}

// ─── Tasks ────────────────────────────────────────────────────────────────────
function TaskRow({ task, today, onToggle, onEdit, busy, readOnly }) {
    const overdue = !task.is_done && task.deadline < today;
    const est = estimateLabel(task.estimate_minutes);
    const doneOn = task.completed_at?.slice(0, 10);
    const sub = task.is_done
        ? `Done${doneOn ? ` · ${doneOn === today ? 'today' : daysBetween(doneOn, today) < 7 ? weekday(doneOn) : short(doneOn)}` : ''}`
        : `Due ${short(task.deadline)}${est ? ` · ${est}` : ''}`;

    return (
        <li className={`flex items-center gap-4 rounded-md px-4 py-3.5 sm:px-5 ${task.is_done ? 'bg-surface-sunk' : 'ring-1 ring-line'} ${busy ? 'opacity-60' : ''}`}>
            <button type="button" onClick={() => onToggle(task)} disabled={busy || readOnly} aria-pressed={task.is_done}
                aria-label={task.is_done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
                className={`group flex h-9 w-9 shrink-0 items-center justify-center rounded-pill ${task.is_done ? 'bg-brand text-ink' : 'ring-1 ring-ink-muted enabled:hover:bg-tint enabled:hover:ring-ink'} disabled:cursor-default`}>
                <Check className={`h-4 w-4 ${task.is_done ? '' : 'opacity-0 group-hover:opacity-50 group-disabled:opacity-0!'}`} />
            </button>
            <button type="button" onClick={() => onEdit(task)} disabled={readOnly} className="min-w-0 flex-1 text-left disabled:cursor-default">
                <span className={`block truncate text-lg ${task.is_done ? 'text-ink-muted line-through' : 'font-medium'}`}>{task.title}</span>
                <span className={`flex flex-wrap items-center gap-2 ${overdue ? 'font-medium text-red-700 dark:text-red-300' : 'text-ink-muted'}`}>
                    {sub}
                    {task.priority === 'high' && !task.is_done && <span className="text-ink">· High priority</span>}
                    {task.category && <CategoryChip category={task.category} />}
                </span>
            </button>
            {task.is_done
                ? <span className="shrink-0 rounded-pill bg-ink px-4 py-1 text-sm font-semibold text-surface">Done</span>
                : overdue
                    ? <span className="shrink-0 rounded-pill px-4 py-1 text-sm font-semibold text-red-700 ring-1 ring-sale dark:text-red-300">Overdue</span>
                    : <span className="shrink-0 rounded-pill bg-surface-sunk px-4 py-1 text-sm">To do</span>}
        </li>
    );
}

function TasksCard({ tasks, today, onAdd, onEdit, readOnly }) {
    const toggleTask = useProjectStore((s) => s.toggleTask);
    const [busyId, setBusyId] = useState(null);
    const open = tasks.filter((t) => !t.is_done).sort((a, b) => a.deadline.localeCompare(b.deadline));
    const done = tasks.filter((t) => t.is_done).sort((a, b) => (a.completed_at ?? '').localeCompare(b.completed_at ?? ''));

    async function toggle(task) {
        setBusyId(task.id);
        try { await toggleTask(task.id); } finally { setBusyId(null); }
    }

    return (
        <section aria-labelledby="tasksTitle" className="rounded-lg bg-surface-raised p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="tasksTitle" className="text-2xl font-medium">Tasks</h2>
                <p className="text-ink-muted">{readOnly ? 'You can view this project but not change it' : 'Tick a task to move the goal forward'}</p>
            </div>
            {tasks.length === 0 ? (
                <p className="rounded-md bg-surface-sunk px-5 py-8 text-center text-ink-muted">No tasks yet. Break this goal into small steps you can tick off.</p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {[...open, ...done].map((t) => (
                        <TaskRow key={t.id} task={t} today={today} onToggle={toggle} onEdit={onEdit} busy={busyId === t.id} readOnly={readOnly} />
                    ))}
                </ul>
            )}
            {!readOnly && <button type="button" onClick={onAdd}
                className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-md border border-dashed border-brand text-lg hover:bg-tint">
                <Icon><path d="M12 5v14M5 12h14" /></Icon> Add task
            </button>}
        </section>
    );
}

// ─── Side cards ───────────────────────────────────────────────────────────────
function ImpactCard({ project, goal, liveDone, liveTotal, achieved }) {
    // Project totals with this goal's server counts swapped for the live ones.
    const others = project.goals.filter((g) => g.id !== goal.id);
    const pDone = others.reduce((s, g) => s + g.done_tasks, 0) + liveDone;
    const pTotal = others.reduce((s, g) => s + g.total_tasks, 0) + liveTotal;
    const now = pTotal ? Math.round((pDone / pTotal) * 100) : 0;
    const extra = liveTotal ? 0 : 1; // completing an empty goal records one task
    const then = Math.round(((pDone + (liveTotal - liveDone || 1)) / (pTotal + extra)) * 100);

    return (
        <section aria-labelledby="impactTitle" className="rounded-lg bg-tint p-6 sm:p-7">
            <h2 id="impactTitle" className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">Impact on the project</h2>
            <p className="mt-3 text-lg leading-relaxed">
                {achieved
                    ? <>This goal is achieved and counts toward {project.name}’s {now}%.</>
                    : <>When this goal is achieved, {project.name} goes from {now}% to {then}%.</>}
            </p>
            <div className="mt-4 flex h-3 overflow-hidden rounded-pill bg-surface-raised" aria-hidden="true">
                <span className="h-full bg-ink" style={{ width: `${now}%` }} />
                {!achieved && then > now && (
                    <span className="h-full" style={{ width: `${then - now}%`, background: 'repeating-linear-gradient(135deg, #d1a985 0 4px, transparent 4px 8px)' }} />
                )}
            </div>
            <p className="mt-3 flex justify-between">
                <Link to={`/projects/${project.id}`} className="text-ink-muted hover:text-ink hover:underline">{project.name}</Link>
                <span className="font-semibold">{now}%</span>
            </p>
        </section>
    );
}

function WeekCard({ tasks, today }) {
    const start = addDays(today, -((parse(today).getDay() + 6) % 7)); // Monday
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const counts = days.map((d) => tasks.filter((t) => t.is_done && t.completed_at?.slice(0, 10) === d).length);
    const total = counts.reduce((a, b) => a + b, 0);
    const max = Math.max(1, ...counts);
    return (
        <section aria-labelledby="weekTitle" className="rounded-lg bg-surface-raised p-6 sm:p-7">
            <div className="flex items-baseline justify-between">
                <h2 id="weekTitle" className="text-xl font-medium">Tasks done this week</h2>
                <span className="font-display text-3xl">{total}</span>
            </div>
            <ol className="mt-6 grid grid-cols-7 gap-2">
                {days.map((d, i) => (
                    <li key={d} className="flex flex-col items-center gap-2">
                        <span className="flex h-16 w-full items-end" aria-hidden="true">
                            <span className={`w-full rounded-[6px] ${counts[i] ? 'bg-brand' : 'bg-tint'}`}
                                style={{ height: counts[i] ? `${Math.max(30, (counts[i] / max) * 100)}%` : '4px' }} />
                        </span>
                        <span className={`text-sm ${d === today ? 'font-semibold' : 'text-ink-muted'}`}>
                            {d === today ? 'Today' : parse(d).toLocaleDateString('en-GB', { weekday: 'narrow' })}
                        </span>
                        <span className="sr-only">{plural(counts[i], 'task')} done on {long(d)}</span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

function PaceCard({ goal, open, today, achieved }) {
    const days = daysBetween(today, goal.deadline);
    let title, text;
    if (achieved) { title = 'Achieved'; text = 'Every task is done. Nice work.'; }
    else if (open === 0) { title = 'Nothing planned yet'; text = 'Add the tasks it takes to reach this goal.'; }
    else if (days < 0) { title = 'Past the deadline'; text = `${plural(open, 'task')} left and the deadline was ${plural(-days, 'day')} ago. Finish them or move the date.`; }
    else if (days === 0) { title = 'Due today'; text = `${plural(open, 'task')} left to finish today.`; }
    else if (open <= days) {
        const every = Math.floor(days / open);
        title = 'On pace';
        text = `${plural(open, 'task')} over ${plural(days, 'day')}. ${every <= 1 ? 'One task a day keeps you ahead of the deadline.' : `One task every ${every} days is enough.`}`;
    } else { title = 'Tight'; text = `${plural(open, 'task')} in ${plural(days, 'day')} — about ${Math.ceil(open / days)} a day to make the deadline.`; }

    return (
        <section aria-label="Pace" className="flex gap-4 rounded-lg bg-surface-raised p-6 sm:p-7">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-pill bg-tint text-brand-deep">
                <Icon className="h-5 w-5"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon>
            </span>
            <div>
                <h2 className="text-xl font-semibold">{title}</h2>
                <p className="mt-1 leading-relaxed text-ink-muted">{text}</p>
            </div>
        </section>
    );
}

// ─── Edit goal dialog ─────────────────────────────────────────────────────────
function EditGoalDialog({ goal, open, onClose, onDeleted }) {
    const updateGoal = useProjectStore((s) => s.updateGoal);
    const deleteGoal = useProjectStore((s) => s.deleteGoal);
    const addToast = useToastStore((s) => s.add);
    const ref = useRef(null);
    const [form, setForm] = useState(null);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const d = ref.current;
        if (open && !d.open) {
            setForm({ title: goal.title, description: goal.description ?? '', deadline: goal.deadline, priority: goal.priority, is_milestone: goal.is_milestone });
            setErrors({});
            d.showModal();
        }
        if (!open && d.open) d.close();
    }, [open]);

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await updateGoal(goal.id, { ...form, description: form.description || null, start_date: minIso(goal.start_date ?? form.deadline, form.deadline) });
            onClose();
        } catch (err) {
            if (err.response?.status === 422) setErrors(err.response.data.errors ?? {});
            else addToast('Couldn’t save the goal.');
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        const ok = await confirm({ title: `Delete “${goal.title}”?`, message: 'The goal and all of its tasks will be deleted. This can’t be undone.', confirmLabel: 'Delete goal', tone: 'danger' });
        if (!ok) return;
        try { await deleteGoal(goal.id); onDeleted(); } catch { addToast('Couldn’t delete the goal.'); }
    }

    return (
        <dialog ref={ref} aria-labelledby="editGoalTitle" onCancel={(e) => { e.preventDefault(); onClose(); }}
            onClick={(e) => { if (e.target === ref.current) onClose(); }}
            className="m-auto w-[calc(100%-2rem)] max-w-[540px] rounded-lg bg-surface-raised p-0 text-ink shadow-soft ring-1 ring-line backdrop:bg-[#252b37]/50 backdrop:backdrop-blur-[2px]">
            {open && form && (
                <form onSubmit={submit} className="flex flex-col gap-5 p-7">
                    <h2 id="editGoalTitle" className="text-2xl font-semibold">Edit goal</h2>
                    <div>
                        <label htmlFor="eg-title" className={labelCls}>Goal</label>
                        <input id="eg-title" required className={inputCls} value={form.title} onChange={(e) => set('title', e.target.value)} aria-invalid={!!errors.title || undefined} />
                        {errors.title && <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{errors.title[0]}</p>}
                    </div>
                    <div>
                        <label htmlFor="eg-desc" className={labelCls}>What does done look like?</label>
                        <textarea id="eg-desc" rows={3} className={`${inputCls} h-auto resize-y py-3`} value={form.description} onChange={(e) => set('description', e.target.value)} />
                    </div>
                    <div>
                        <label htmlFor="eg-deadline" className={labelCls}>Deadline</label>
                        <input id="eg-deadline" type="date" required className={inputCls} value={form.deadline} onChange={(e) => set('deadline', e.target.value)} aria-invalid={!!errors.deadline || undefined} />
                        {errors.deadline && <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{errors.deadline[0]}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        <div role="radiogroup" aria-label="Priority" className="flex rounded-pill bg-surface-sunk p-1">
                            {PRIORITIES.map((p) => (
                                <button key={p.value} type="button" role="radio" aria-checked={form.priority === p.value} onClick={() => set('priority', p.value)}
                                    className={`min-h-9 rounded-pill px-4 text-sm ${form.priority === p.value ? 'bg-ink text-surface' : 'hover:bg-tint'}`}>{p.label}</button>
                            ))}
                        </div>
                        <label className="flex cursor-pointer items-center gap-2">
                            <input type="checkbox" checked={form.is_milestone} onChange={(e) => set('is_milestone', e.target.checked)} className="h-4 w-4 accent-[var(--ink)]" />
                            Milestone
                        </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button type="button" onClick={remove} className="min-h-12 rounded-pill px-4 font-semibold text-red-700 hover:bg-tint dark:text-red-300">Delete goal</button>
                        <div className="ml-auto flex gap-3">
                            <button type="button" onClick={onClose} className="min-h-12 rounded-pill px-6 font-semibold ring-1 ring-line hover:bg-tint">Cancel</button>
                            <button type="submit" disabled={busy} className="min-h-12 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85 disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
                        </div>
                    </div>
                </form>
            )}
        </dialog>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function GoalDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { currentGoal: goal, loading, error, fetchGoal, refreshGoal } = useProjectStore();
    const addToast = useToastStore((s) => s.add);
    const [drawer, setDrawer] = useState(null); // null | { task?: object }
    const [editingGoal, setEditingGoal] = useState(false);
    const today = todayIso();

    useEffect(() => { fetchGoal(id); }, [id]);
    useEffect(() => { if (error) addToast(error); }, [error]);

    const ready = !loading && goal && String(goal.id) === String(id);
    const canEdit = goal?.project?.can?.edit ?? false;
    const tasks = goal?.tasks ?? [];
    const done = tasks.filter((t) => t.is_done).length;
    const achieved = tasks.length > 0 && done === tasks.length;
    const achievedOn = achieved ? tasks.map((t) => t.completed_at ?? '').sort().pop()?.slice(0, 10) : null;

    // Sibling goals for the task drawer, with this goal's counts kept live.
    const goals = useMemo(() => (goal?.project?.goals ?? []).map((g) => (
        g.id === goal.id ? { ...g, title: goal.title, deadline: goal.deadline, is_milestone: goal.is_milestone, done_tasks: done, total_tasks: tasks.length } : g
    )), [goal, done, tasks.length]);

    return (
        <Layout maxWidth="max-w-7xl">
            <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-2 text-ink-muted">
                <Link to="/projects" className="underline underline-offset-4 hover:text-ink">Projects</Link>
                <span aria-hidden="true">›</span>
                {ready && goal.project
                    ? <Link to={`/projects/${goal.project.id}`} className="underline underline-offset-4 hover:text-ink">{goal.project.name}</Link>
                    : <span>…</span>}
                <span aria-hidden="true">›</span>
                <span>Goal</span>
            </nav>

            {!ready ? (
                <div className="flex flex-col gap-6">
                    <Skeleton className="h-12 w-96" />
                    <Skeleton className="h-64 rounded-lg" />
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]"><Skeleton className="h-96 rounded-lg" /><Skeleton className="h-96 rounded-lg" /></div>
                </div>
            ) : (
                <>
                    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                        <div className="min-w-0">
                            <h1 className="break-words text-4xl font-bold">{goal.title}</h1>
                            <Chips goal={goal} today={today} achieved={achieved} achievedOn={achievedOn} />
                            {goal.description && <p className="mt-3 max-w-2xl text-ink-muted">{goal.description}</p>}
                        </div>
                        <div className="flex gap-3">
                            {canEdit ? (
                                <button type="button" onClick={() => setEditingGoal(true)} className="flex min-h-12 items-center gap-2 rounded-pill bg-surface-raised px-5 font-medium ring-1 ring-line hover:bg-tint">
                                    <Icon><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Icon>Edit goal
                                </button>
                            ) : <span className="flex min-h-12 items-center rounded-pill bg-tint px-5 text-sm font-medium">View only</span>}
                            <Link to={`/projects/${goal.project_id}`} className="flex min-h-12 items-center gap-2 rounded-pill bg-surface-raised px-5 font-medium ring-1 ring-line hover:bg-tint">
                                <Icon><path d="M15 6l-6 6 6 6" /></Icon>All goals
                            </Link>
                        </div>
                    </header>

                    <ProgressCard done={done} total={tasks.length} />

                    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
                        <TasksCard tasks={tasks} today={today} onAdd={() => setDrawer({})} onEdit={(task) => setDrawer({ task })} readOnly={!canEdit} />
                        <div className="flex flex-col gap-6">
                            {goal.project && <ImpactCard project={goal.project} goal={goal} liveDone={done} liveTotal={tasks.length} achieved={achieved} />}
                            <WeekCard tasks={tasks} today={today} />
                            <PaceCard goal={goal} open={tasks.length - done} today={today} achieved={achieved} />
                        </div>
                    </div>

                    <TaskDrawer open={!!drawer} task={drawer?.task} onClose={() => setDrawer(null)} goalId={goal.id}
                        goals={goals} projectName={goal.project?.name} today={today} onSaved={() => refreshGoal(goal.id)} />
                    <EditGoalDialog goal={goal} open={editingGoal} onClose={() => { setEditingGoal(false); refreshGoal(goal.id); }}
                        onDeleted={() => navigate(`/projects/${goal.project_id}`)} />
                </>
            )}
        </Layout>
    );
}
