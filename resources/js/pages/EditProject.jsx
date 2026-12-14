import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import { confirm } from '../store/confirmStore';
import { CATEGORIES, COLORS, PRIORITIES } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ────────────────────────────────
const DAY = 86400000;
const parse = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`);
const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const short = (iso) => parse(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const minIso = (a, b) => (a < b ? a : b);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const FIELDS = ['name', 'description', 'start_date', 'end_date', 'category', 'color', 'status'];
const toForm = (p) => Object.fromEntries(FIELDS.map((k) => [k, p[k] ?? '']));

const labelCls = 'mb-2 block text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
const inputCls = 'h-12 w-full rounded-md bg-surface-raised px-4 text-base text-ink placeholder:text-ink-muted ring-1 ring-line outline-none focus:ring-2 focus:ring-ink aria-[invalid=true]:ring-sale';
const cardCls = 'rounded-lg bg-surface-raised p-6 sm:p-8';

const STATUSES = [
    { value: 'active', label: 'Active', hint: 'Counted in your active projects' },
    { value: 'on_hold', label: 'On hold', hint: 'Paused for now — pick it up any time' },
    { value: 'completed', label: 'Completed', hint: 'Finished — no more work planned' },
];

const Icon = ({ className = 'h-4 w-4', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

function FieldError({ children }) {
    return children ? <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{children}</p> : null;
}

// ─── Details ──────────────────────────────────────────────────────────────────
function Details({ form, set, errors, project, warning, onMove }) {
    return (
        <section aria-labelledby="detailsTitle" className={cardCls}>
            <h2 id="detailsTitle" className="mb-6 text-2xl font-medium">Details</h2>
            <div className="flex flex-col gap-6">
                <div>
                    <label htmlFor="name" className={labelCls}>Project name</label>
                    <input id="name" className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)}
                        aria-invalid={!!errors.name || undefined} />
                    <FieldError>{errors.name}</FieldError>
                </div>
                <div>
                    <label htmlFor="description" className={labelCls}>What does done look like?</label>
                    <textarea id="description" rows={3} value={form.description} onChange={(e) => set('description', e.target.value)}
                        placeholder="Describe the finish line, so you know when you’ve reached it."
                        className={`${inputCls} h-auto resize-y py-3 leading-relaxed`} />
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                        <label htmlFor="start" className={labelCls}>Start date</label>
                        <input id="start" type="date" className={inputCls} value={form.start_date} onChange={(e) => set('start_date', e.target.value)}
                            aria-invalid={!!errors.start_date || undefined} />
                        <FieldError>{errors.start_date}</FieldError>
                    </div>
                    <div>
                        <label htmlFor="end" className={labelCls}>Target end date</label>
                        <input id="end" type="date" className={inputCls} value={form.end_date} min={form.start_date || undefined}
                            onChange={(e) => set('end_date', e.target.value)} aria-invalid={!!errors.end_date || undefined} />
                        <FieldError>{errors.end_date}</FieldError>
                    </div>
                </div>

                {warning && (
                    <div role="status" className="flex gap-3 rounded-md bg-tint px-5 py-4 leading-relaxed">
                        <Icon className="mt-1 h-[18px] w-[18px] shrink-0 text-brand-deep"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></Icon>
                        <p>
                            {warning.changed
                                ? <>Moving the end date from {short(project.end_date)} to {short(form.end_date)} leaves </>
                                : <>The end date of {short(form.end_date)} leaves </>}
                            {warning.goals.length === 1
                                ? <strong>“{warning.goals[0].title}”</strong>
                                : <strong>{warning.goals.length} goals</strong>}
                            {' '}outside the project.{' '}
                            <button type="button" onClick={onMove} className="font-medium underline underline-offset-4 hover:text-brand-deep">
                                Move {warning.goals.length === 1 ? 'it' : 'them'} to {short(form.end_date)}
                            </button>
                        </p>
                    </div>
                )}

                <div className="flex flex-wrap gap-x-10 gap-y-6">
                    <div role="radiogroup" aria-labelledby="catLabel">
                        <span id="catLabel" className={labelCls}>Category</span>
                        <div className="flex flex-wrap gap-2">
                            {CATEGORIES.map((c) => {
                                const on = form.category === c.value;
                                return (
                                    <button key={c.value} type="button" role="radio" aria-checked={on}
                                        onClick={() => set('category', on ? '' : c.value)}
                                        className={`min-h-11 rounded-pill px-5 text-base ${on ? 'bg-ink text-surface' : 'ring-1 ring-line hover:bg-tint'}`}>
                                        {c.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    <div role="radiogroup" aria-labelledby="colorLabel">
                        <span id="colorLabel" className={labelCls}>Colour</span>
                        <div className="flex gap-2">
                            {COLORS.map((c) => {
                                const on = form.color === c.value;
                                return (
                                    <button key={c.value} type="button" role="radio" aria-checked={on} aria-label={c.label}
                                        onClick={() => set('color', c.value)}
                                        className={`flex h-11 w-11 items-center justify-center rounded-pill ${on ? 'ring-2 ring-ink' : 'ring-1 ring-line'}`}>
                                        <span className="h-8 w-8 rounded-pill" style={{ background: c.value }} />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

// ─── Goals table ──────────────────────────────────────────────────────────────
function DeadlinePill({ goal, today, moved }) {
    if (goal.status === 'completed') {
        return <span className="rounded-pill bg-new px-3 py-1 text-sm font-medium text-on-badge">Done{goal.completed_at ? ` · ${short(goal.completed_at)}` : ''}</span>;
    }
    if (moved) {
        return <span className="rounded-pill bg-tint px-3 py-1 text-sm font-medium ring-1 ring-brand" title="Not saved yet">{short(moved)} · unsaved</span>;
    }
    if (goal.deadline < today) {
        return <span className="rounded-pill px-3 py-1 text-sm font-semibold text-red-700 ring-1 ring-sale dark:text-red-300">Overdue · {short(goal.deadline)}</span>;
    }
    return <span className="rounded-pill bg-tint px-3 py-1 text-sm">{short(goal.deadline)}</span>;
}

function AddGoal({ project, onAdded }) {
    const createGoal = useProjectStore((s) => s.createGoal);
    const addToast = useToastStore((s) => s.add);
    const [open, setOpen] = useState(false);
    const [goal, setGoal] = useState({ title: '', deadline: '', priority: 'medium', is_milestone: false });
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    async function submit(e) {
        e.preventDefault();
        setErrors({});
        setBusy(true);
        try {
            await createGoal(project.id, { ...goal, start_date: minIso(project.start_date, goal.deadline || project.start_date) });
            setGoal({ title: '', deadline: '', priority: 'medium', is_milestone: false });
            setOpen(false);
            onAdded();
        } catch (err) {
            if (err.response?.status === 422) setErrors(err.response.data.errors ?? {});
            else addToast('Couldn’t add the goal. Please try again.');
        } finally {
            setBusy(false);
        }
    }

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)}
                className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-md border border-dashed border-brand text-lg hover:bg-tint">
                <Icon className="h-[18px] w-[18px]"><path d="M12 5v14M5 12h14" /></Icon> Add goal
            </button>
        );
    }

    return (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4 rounded-md bg-surface-sunk p-5" aria-label="New goal">
            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                <div>
                    <label htmlFor="ng-title" className={labelCls}>Goal</label>
                    <input id="ng-title" autoFocus required className={inputCls} value={goal.title} placeholder="e.g. Launch beta"
                        onChange={(e) => setGoal((g) => ({ ...g, title: e.target.value }))} aria-invalid={!!errors.title || undefined} />
                    <FieldError>{errors.title?.[0]}</FieldError>
                </div>
                <div>
                    <label htmlFor="ng-deadline" className={labelCls}>Deadline</label>
                    <input id="ng-deadline" type="date" required className={inputCls} value={goal.deadline}
                        onChange={(e) => setGoal((g) => ({ ...g, deadline: e.target.value }))} aria-invalid={!!errors.deadline || undefined} />
                    <FieldError>{errors.deadline?.[0]}</FieldError>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div role="radiogroup" aria-label="Priority" className="flex rounded-pill bg-surface-raised p-1 ring-1 ring-line">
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
                <div className="ml-auto flex gap-2">
                    <button type="button" onClick={() => { setOpen(false); setErrors({}); }} className="min-h-11 rounded-pill px-5 ring-1 ring-line hover:bg-tint">Cancel</button>
                    <button type="submit" disabled={busy} className="min-h-11 rounded-pill bg-ink px-5 font-semibold text-surface hover:opacity-85 disabled:opacity-50">
                        {busy ? 'Adding…' : 'Add goal'}
                    </button>
                </div>
            </div>
        </form>
    );
}

function Goals({ project, today, moved, onChanged }) {
    const completeGoal = useProjectStore((s) => s.completeGoal);
    const deleteGoal = useProjectStore((s) => s.deleteGoal);
    const addToast = useToastStore((s) => s.add);
    const [tab, setTab] = useState('open');
    const [busyId, setBusyId] = useState(null);

    const goals = project.goals ?? [];
    const open = goals.filter((g) => g.status !== 'completed').sort((a, b) => a.deadline.localeCompare(b.deadline));
    const done = goals.filter((g) => g.status === 'completed')
        .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
    const rows = tab === 'open' ? open : done;

    async function run(goal, action, ok) {
        setBusyId(goal.id);
        try { await action(goal.id); await onChanged(); } catch { addToast(ok); } finally { setBusyId(null); }
    }

    async function complete(goal) {
        const ok = await confirm({ title: `Mark “${goal.title}” as done?`, message: 'Any open tasks in this goal will be checked off.', confirmLabel: 'Mark as done' });
        if (ok) run(goal, completeGoal, 'Couldn’t complete the goal.');
    }

    async function remove(goal) {
        const ok = await confirm({ title: `Delete “${goal.title}”?`, message: 'The goal and all of its tasks will be deleted. This can’t be undone.', confirmLabel: 'Delete goal', tone: 'danger' });
        if (ok) run(goal, deleteGoal, 'Couldn’t delete the goal.');
    }

    return (
        <section aria-labelledby="goalsTitle" className={cardCls}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h2 id="goalsTitle" className="text-2xl font-medium">Goals &amp; deadlines</h2>
                <div role="tablist" aria-label="Goal filter" className="flex rounded-pill bg-surface-sunk p-1">
                    {[['open', `Open · ${open.length}`], ['done', `Done · ${done.length}`]].map(([key, label]) => (
                        <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                            className={`min-h-10 rounded-pill px-5 ${tab === key ? 'bg-surface-raised font-semibold shadow-soft' : 'text-ink-muted hover:text-ink'}`}>
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {rows.length === 0 ? (
                <p className="border-t border-line py-8 text-center text-ink-muted">
                    {tab === 'open' ? (goals.length ? 'Every goal is done. Nice work.' : 'No goals yet. Add the first one below.') : 'No goals finished yet.'}
                </p>
            ) : (
                <div className="relative -mx-2 overflow-x-auto px-2">
                    <table className="w-full min-w-[640px] text-left">
                        <thead>
                            <tr className="border-b border-line text-xs uppercase tracking-[0.12em] text-ink-muted">
                                <th scope="col" className="w-16 py-3 pl-3 font-medium">Done</th>
                                <th scope="col" className="py-3 font-medium">Goal</th>
                                <th scope="col" className="py-3 font-medium">Deadline</th>
                                <th scope="col" className="py-3 font-medium">Priority</th>
                                <th scope="col" className="py-3 font-medium">Type</th>
                                <th scope="col" className="w-14 py-3"><span className="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((g) => (
                                <tr key={g.id} className={`border-b border-line ${busyId === g.id ? 'opacity-50' : ''}`}>
                                    <td className="py-4 pl-3">
                                        {g.status === 'completed' ? (
                                            <span className="flex h-8 w-8 items-center justify-center rounded-pill bg-new text-on-badge" aria-label="Done">
                                                <Icon><path d="M5 12l5 5L20 7" /></Icon>
                                            </span>
                                        ) : (
                                            <button type="button" onClick={() => complete(g)} disabled={busyId === g.id}
                                                aria-label={`Mark ${g.title} as done`}
                                                className="group flex h-8 w-8 items-center justify-center rounded-pill ring-1 ring-ink-muted hover:bg-tint hover:ring-ink">
                                                <Icon className="h-4 w-4 opacity-0 group-hover:opacity-60"><path d="M5 12l5 5L20 7" /></Icon>
                                            </button>
                                        )}
                                    </td>
                                    <td className="py-4 pr-4 font-medium">
                                        <Link to={`/goals/${g.id}`} className="hover:underline">{g.title}</Link>
                                    </td>
                                    <td className="whitespace-nowrap py-4 pr-4"><DeadlinePill goal={g} today={today} moved={moved[g.id]} /></td>
                                    <td className="py-4 pr-4 capitalize text-ink-muted">{g.priority}</td>
                                    <td className="whitespace-nowrap py-4 pr-4">
                                        {g.is_milestone
                                            ? <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rotate-45 bg-ink" aria-hidden="true" />Milestone</span>
                                            : <span className="text-ink-muted">Goal</span>}
                                    </td>
                                    <td className="py-4 pr-1 text-right">
                                        <button type="button" onClick={() => remove(g)} disabled={busyId === g.id} aria-label={`Delete ${g.title}`}
                                            className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-ink-muted ring-1 ring-line hover:text-red-700 hover:ring-sale dark:hover:text-red-300">
                                            <Icon><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Icon>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <AddGoal project={project} onAdded={onChanged} />
        </section>
    );
}

// ─── Sidebar cards ────────────────────────────────────────────────────────────
function ProgressCard({ project, today }) {
    const goals = project.goals ?? [];
    const done = goals.filter((g) => g.status === 'completed').length;
    const overdue = goals.filter((g) => g.status === 'overdue').length;
    const r = 52, c = 2 * Math.PI * r, value = Math.round(Math.min(100, Math.max(0, project.progress ?? 0)));
    let timing = 'No end date';
    if (project.end_date) {
        const left = daysBetween(today, project.end_date);
        timing = left > 0 ? `${plural(left, 'day')} left` : left === 0 ? 'Ends today' : `Ended ${plural(-left, 'day')} ago`;
    }

    return (
        <section aria-labelledby="progTitle" className="rounded-lg bg-[#252b37] p-6 text-[#faf8f5] sm:p-8">
            <h2 id="progTitle" className="mb-5 text-xs font-medium uppercase tracking-[0.12em] text-[#c9c5bf]">Progress</h2>
            <div className="flex items-center gap-6">
                <div className="relative h-[120px] w-[120px] shrink-0">
                    <svg viewBox="0 0 120 120" className="-rotate-90" aria-hidden="true">
                        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" stroke="#3d4452" />
                        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" stroke="#d1a985"
                            strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center font-display text-3xl">{value}%</span>
                </div>
                <div>
                    <p className="text-xl font-semibold">{done} of {plural(goals.length, 'goal')} done</p>
                    <p className="mt-1 text-[#c9c5bf]">{timing}{overdue ? ` · ${overdue} overdue` : ''}</p>
                </div>
            </div>
        </section>
    );
}

function StatusCard({ value, onChange }) {
    return (
        <section aria-labelledby="statusTitle" className={cardCls}>
            <h2 id="statusTitle" className="mb-5 text-2xl font-medium">Status</h2>
            {value === 'archived' && (
                <p className="mb-4 rounded-md bg-surface-sunk px-4 py-3 text-ink-muted">This project is archived. Pick a status to bring it back.</p>
            )}
            <div role="radiogroup" aria-labelledby="statusTitle" className="flex flex-col gap-3">
                {STATUSES.map((s) => {
                    const on = value === s.value;
                    return (
                        <button key={s.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(s.value)}
                            className={`flex items-center gap-4 rounded-md px-5 py-3 text-left ring-1 ${on ? 'bg-tint ring-brand' : 'ring-line hover:bg-surface-sunk'}`}>
                            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-pill ${on ? 'bg-ink' : 'ring-1 ring-ink-muted'}`}>
                                {on && <span className="h-2.5 w-2.5 rounded-pill bg-surface" />}
                            </span>
                            <span>
                                <span className="block font-semibold">{s.label}</span>
                                <span className="block text-sm text-ink-muted">{s.hint}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

// Built from dates the app already stores; there is no separate activity log.
function activityFor(project) {
    const goals = project.goals ?? [];
    const createdOn = project.created_at.slice(0, 10);
    const items = [];
    const byDay = {};
    goals.forEach((g) => { const d = g.created_at.slice(0, 10); byDay[d] = (byDay[d] ?? 0) + 1; });
    Object.entries(byDay).forEach(([d, n]) => {
        if (d !== createdOn) items.push({ date: d, text: `Added ${plural(n, 'goal')}` });
    });
    goals.filter((g) => g.completed_at).forEach((g) => items.push({ date: g.completed_at, text: `Completed “${g.title}”` }));
    const atStart = byDay[createdOn] ?? 0;
    items.push({ date: createdOn, text: atStart ? `Project created with ${plural(atStart, 'goal')}` : 'Project created', first: true });
    return items.sort((a, b) => b.date.localeCompare(a.date) || (a.first ? 1 : -1)).slice(0, 5);
}

function Activity({ project }) {
    const items = useMemo(() => activityFor(project), [project]);
    return (
        <section aria-labelledby="actTitle" className={cardCls}>
            <h2 id="actTitle" className="mb-4 text-2xl font-medium">Recent activity</h2>
            <ul>
                {items.map((it, i) => (
                    <li key={i} className="flex justify-between gap-4 border-t border-line py-4">
                        <span className="min-w-0">{it.text}</span>
                        <span className="shrink-0 text-ink-muted">{short(it.date)}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function DangerZone({ project, onArchive, onDelete, busy }) {
    const canDelete = project.can?.delete ?? true;
    const archived = project.status === 'archived';
    return (
        <section aria-labelledby="dangerTitle" className="rounded-lg bg-surface-raised p-6 ring-1 ring-sale sm:p-8">
            <h2 id="dangerTitle" className="mb-3 text-2xl font-medium">{!canDelete ? (archived ? 'Restore' : 'Archive') : archived ? 'Restore or delete' : 'Archive or delete'}</h2>
            <p className="mb-6 leading-relaxed text-ink-muted">
                {archived
                    ? 'Restoring makes the project active again. Deleting removes it and all its goals for good.'
                    : 'Archive a project you’ve stopped working on — it keeps its goals and history. Deleting removes it and all its goals for good.'}
                {!canDelete && ' Only the owner can delete it.'}
            </p>
            <div className="flex flex-wrap gap-3">
                <button type="button" onClick={onArchive} disabled={busy} className="min-h-12 rounded-pill px-6 font-medium ring-1 ring-line hover:bg-tint disabled:opacity-50">
                    {archived ? 'Restore project' : 'Archive project'}
                </button>
                {canDelete && (
                    <button type="button" onClick={onDelete} disabled={busy}
                        className="min-h-12 rounded-pill px-6 font-semibold text-red-700 ring-1 ring-sale hover:bg-sale hover:text-on-sale disabled:opacity-50 dark:text-red-300">
                        Delete project
                    </button>
                )}
            </div>
        </section>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function EditProject() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { currentProject: project, loading, error, fetchProject, refreshProject, updateProject, updateGoal, deleteProject } = useProjectStore();
    const addToast = useToastStore((s) => s.add);
    const today = todayIso();

    const [form, setForm] = useState(null);
    const [movedIds, setMovedIds] = useState([]); // goals to pull in to the end date on save
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const loadedFor = useRef(null);

    useEffect(() => { fetchProject(id); }, [id]);
    useEffect(() => { if (error) addToast(error); }, [error]);
    useEffect(() => {
        // Initialise the form once per project; later refreshes (goal actions) must not wipe edits.
        if (project && String(project.id) === String(id) && loadedFor.current !== id) {
            loadedFor.current = id;
            setForm(toForm(project));
            setMovedIds([]);
        }
    }, [project, id]);

    const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

    // Deadlines that will change on save: moved goals are clamped to the end date.
    const moved = useMemo(() => {
        if (!project || !form?.end_date) return {};
        return Object.fromEntries((project.goals ?? [])
            .filter((g) => movedIds.includes(g.id) && g.status !== 'completed' && g.deadline > form.end_date)
            .map((g) => [g.id, form.end_date]));
    }, [project, form?.end_date, movedIds]);

    const warning = useMemo(() => {
        if (!project || !form?.end_date) return null;
        const outside = (project.goals ?? []).filter((g) => g.status !== 'completed' && !moved[g.id] && g.deadline > form.end_date);
        return outside.length ? { goals: outside, changed: !!project.end_date && form.end_date !== project.end_date } : null;
    }, [project, form?.end_date, moved]);

    const dirty = !!(form && project && (FIELDS.some((k) => (form[k] ?? '') !== (project[k] ?? '')) || Object.keys(moved).length));

    useEffect(() => {
        if (!dirty) return;
        const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    async function cancel() {
        if (dirty && !(await confirm({ title: 'Discard your changes?', message: 'Your edits to this project haven’t been saved.', confirmLabel: 'Discard changes', tone: 'danger', cancelLabel: 'Keep editing' }))) return;
        navigate(`/projects/${id}`);
    }

    async function save() {
        const errs = {};
        if (!form.name.trim()) errs.name = 'Give the project a name.';
        if (!form.start_date) errs.start_date = 'Pick a start date.';
        if (form.end_date && form.start_date && form.end_date < form.start_date) errs.end_date = 'The end date can’t be before the start date.';
        setErrors(errs);
        if (Object.keys(errs).length) return;

        setSaving(true);
        try {
            const payload = { ...form, name: form.name.trim(), category: form.category || null };
            if (!payload.end_date) delete payload.end_date;
            await updateProject(project.id, payload);
            for (const g of project.goals.filter((x) => moved[x.id])) {
                await updateGoal(g.id, { start_date: minIso(g.start_date ?? moved[g.id], moved[g.id]), deadline: moved[g.id] });
            }
            addToast('Project saved.', 'success');
            navigate(`/projects/${project.id}`);
        } catch (err) {
            if (err.response?.status === 422) {
                setErrors(Object.fromEntries(Object.entries(err.response.data.errors ?? {}).map(([k, v]) => [k, v[0]])));
            } else {
                addToast(err.response?.data?.message ?? 'Couldn’t save the project. Please try again.');
            }
        } finally {
            setSaving(false);
        }
    }

    async function archive() {
        const restoring = project.status === 'archived';
        if (!restoring && !(await confirm({ title: `Archive “${project.name}”?`, message: 'It keeps its goals and history, and you can restore it from this page.', confirmLabel: 'Archive project' }))) return;
        setSaving(true);
        try {
            const updated = await updateProject(project.id, { status: restoring ? 'active' : 'archived' });
            setForm((f) => ({ ...f, status: updated.status }));
            addToast(restoring ? 'Project restored.' : 'Project archived.', 'success');
            if (!restoring) navigate('/projects');
        } catch {
            addToast('Couldn’t update the project.');
        } finally {
            setSaving(false);
        }
    }

    async function remove() {
        const ok = await confirm({ title: `Delete “${project.name}”?`, message: 'The project, its goals and their tasks will be deleted. This can’t be undone.', confirmLabel: 'Delete project', tone: 'danger' });
        if (!ok) return;
        setSaving(true);
        try {
            await deleteProject(project.id);
            addToast('Project deleted.', 'success');
            navigate('/projects');
        } catch {
            addToast('Couldn’t delete the project.');
            setSaving(false);
        }
    }

    const ready = !loading && project && form && String(project.id) === String(id);

    // People without manage rights (shared members, viewers) can't use this page.
    useEffect(() => {
        if (ready && !project.can?.manage) {
            addToast('You don’t have permission to edit this project.');
            navigate(`/projects/${id}`, { replace: true });
        }
    }, [ready]);

    return (
        <Layout maxWidth="max-w-7xl">
            <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-2 text-ink-muted">
                <Link to="/projects" className="underline underline-offset-4 hover:text-ink">Projects</Link>
                <span aria-hidden="true">›</span>
                {ready ? <Link to={`/projects/${id}`} className="hover:text-ink">{project.name}</Link> : <span>…</span>}
            </nav>

            <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-4xl font-bold">Edit project</h1>
                {ready && (
                    <div className="flex flex-wrap items-center gap-3">
                        {dirty && (
                            <span className="flex items-center gap-2 text-ink-muted" role="status">
                                <span className="h-2 w-2 rounded-pill bg-brand" aria-hidden="true" />Unsaved changes
                            </span>
                        )}
                        <button type="button" onClick={cancel} className="min-h-12 rounded-pill bg-surface-raised px-6 font-medium ring-1 ring-line hover:bg-tint">Cancel</button>
                        <button type="button" onClick={save} disabled={!dirty || saving}
                            className="min-h-12 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85 disabled:opacity-40">
                            {saving ? 'Saving…' : 'Save changes'}
                        </button>
                    </div>
                )}
            </header>

            {!ready ? (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <div className="flex flex-col gap-6"><Skeleton className="h-[520px] rounded-lg" /><Skeleton className="h-80 rounded-lg" /></div>
                    <div className="flex flex-col gap-6"><Skeleton className="h-48 rounded-lg" /><Skeleton className="h-72 rounded-lg" /></div>
                </div>
            ) : (
                <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <div className="flex min-w-0 flex-col gap-6">
                        <Details form={form} set={set} errors={errors} project={project} warning={warning}
                            onMove={() => setMovedIds((ids) => [...new Set([...ids, ...warning.goals.map((g) => g.id)])])} />
                        <Goals project={project} today={today} moved={moved} onChanged={() => refreshProject(project.id)} />
                    </div>
                    <div className="flex flex-col gap-6">
                        <ProgressCard project={project} today={today} />
                        <StatusCard value={form.status} onChange={(v) => set('status', v)} />
                        <Activity project={project} />
                        <DangerZone project={project} onArchive={archive} onDelete={remove} busy={saving} />
                    </div>
                </div>
            )}
        </Layout>
    );
}
