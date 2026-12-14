import React, { useEffect, useMemo, useRef, useState } from 'react';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import { confirm } from '../store/confirmStore';
import { PRIORITIES } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ────────────────────────────────
const parse = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`);
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return toIso(d); };
const label = (iso) => parse(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export const ESTIMATES = [
    { value: 15, label: '15m' },
    { value: 30, label: '30m' },
    { value: 60, label: '1h' },
    { value: 120, label: '2h' },
    { value: 240, label: '4h+' },
];
export const estimateLabel = (m) => {
    if (!m) return null;
    const preset = ESTIMATES.find((e) => e.value === m);
    if (preset) return preset.label;
    return m < 60 ? `${m}m` : `${Math.round((m / 60) * 10) / 10}h`;
};

const labelCls = 'mb-2.5 block text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
const inputCls = 'w-full rounded-md bg-surface-raised px-5 text-base text-ink placeholder:text-ink-muted ring-1 ring-line outline-none focus:ring-2 focus:ring-ink aria-[invalid=true]:ring-sale';

const Icon = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const FieldError = ({ children }) => (children ? <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{children}</p> : null);

function dueOptions(today, goalDeadline) {
    // The Monday after tomorrow, so "Next week" never repeats "Tomorrow".
    let nextMonday = addDays(today, ((8 - parse(today).getDay()) % 7) || 7);
    if (nextMonday <= addDays(today, 1)) nextMonday = addDays(nextMonday, 7);
    const opts = [
        { key: 'today', title: 'Today', date: today },
        { key: 'tomorrow', title: 'Tomorrow', date: addDays(today, 1) },
        goalDeadline && { key: 'goal', title: 'Goal deadline', date: goalDeadline },
        { key: 'next', title: 'Next week', date: nextMonday },
    ].filter(Boolean);
    // Drop repeats (e.g. the goal is due tomorrow) so every chip is a different day.
    return opts.filter((o, i) => opts.findIndex((x) => x.date === o.date) === i);
}

/**
 * Side panel for adding or editing a task.
 * goals: the project's goals ({ id, title, deadline, is_milestone, done_tasks, total_tasks }).
 */
export default function TaskDrawer({ open, onClose, task, goalId, goals, projectName, today, onSaved }) {
    const createTask = useProjectStore((s) => s.createTask);
    const updateTask = useProjectStore((s) => s.updateTask);
    const deleteTask = useProjectStore((s) => s.deleteTask);
    const addToast = useToastStore((s) => s.add);
    const ref = useRef(null);
    const titleRef = useRef(null);
    const editing = !!task;

    const blank = (gid) => ({ title: '', goal_id: gid, deadline: '', due: '', estimate_minutes: null, priority: 'medium', description: '' });
    const [form, setForm] = useState(blank(goalId));
    const [again, setAgain] = useState(false);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    const goal = goals.find((g) => g.id === Number(form.goal_id)) ?? goals.find((g) => g.id === goalId);
    const options = useMemo(() => dueOptions(today, goal?.deadline), [today, goal?.deadline]);

    useEffect(() => {
        const d = ref.current;
        if (open && !d.open) {
            setErrors({});
            if (task) {
                setForm({
                    title: task.title, goal_id: task.goal_id, deadline: task.deadline ?? '', due: '',
                    estimate_minutes: task.estimate_minutes ?? null, priority: task.priority ?? 'medium', description: task.description ?? '',
                });
            } else {
                const g = goals.find((x) => x.id === goalId);
                const first = dueOptions(today, g?.deadline).find((o) => o.key === 'tomorrow');
                setForm({ ...blank(goalId), deadline: first.date, due: 'tomorrow' });
            }
            d.showModal();
        }
        if (!open && d.open) d.close();
    }, [open]);

    const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
    const pickDue = (o) => setForm((f) => ({ ...f, due: o.key, deadline: o.date }));

    // Keep the chip in sync with the date (e.g. after switching goal, or a typed date).
    const activeDue = form.due === 'custom' ? 'custom' : (options.find((o) => o.date === form.deadline)?.key ?? (form.deadline ? 'custom' : ''));

    async function submit(e) {
        e.preventDefault();
        const errs = {};
        if (!form.title.trim()) errs.title = ['Say what needs doing.'];
        if (!form.deadline) errs.deadline = ['Pick when it’s due.'];
        setErrors(errs);
        if (Object.keys(errs).length) return;

        setBusy(true);
        const payload = {
            title: form.title.trim(), deadline: form.deadline, priority: form.priority,
            estimate_minutes: form.estimate_minutes, description: form.description || null,
        };
        try {
            if (editing) {
                await updateTask(task.id, payload);
                onSaved?.();
                onClose();
                return;
            }
            await createTask(Number(form.goal_id), payload);
            onSaved?.();
            if (again) {
                addToast(`Added “${payload.title}”.`, 'success');
                setForm((f) => ({ ...f, title: '', description: '' }));
                titleRef.current?.focus();
            } else {
                onClose();
            }
        } catch (err) {
            if (err.response?.status === 422) setErrors(err.response.data.errors ?? {});
            else addToast('Couldn’t save the task. Please try again.');
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        const ok = await confirm({ title: `Delete “${task.title}”?`, message: 'This task will be removed from the goal.', confirmLabel: 'Delete task', tone: 'danger' });
        if (!ok) return;
        try {
            await deleteTask(task.id);
            onSaved?.();
            onClose();
        } catch {
            addToast('Couldn’t delete the task.');
        }
    }

    // Preview of how a new task changes the chosen goal.
    const preview = !editing && goal ? (() => {
        const done = goal.done_tasks, total = goal.total_tasks + 1;
        const before = goal.total_tasks ? Math.round((goal.done_tasks / goal.total_tasks) * 100) : 0;
        const after = Math.round((done / total) * 100);
        return { done, total, before, after, left: total - done };
    })() : null;

    return (
        <dialog ref={ref} aria-labelledby="taskDrawerTitle" onCancel={(e) => { e.preventDefault(); onClose(); }}
            onClick={(e) => { if (e.target === ref.current) onClose(); }}
            className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[600px] bg-surface p-0 text-ink shadow-soft backdrop:bg-[#252b37]/50 backdrop:backdrop-blur-[2px]">
            {open && (
                <form onSubmit={submit} noValidate className="flex h-full flex-col">
                    <header className="flex items-start justify-between gap-4 border-b border-line bg-surface-raised px-6 py-6 sm:px-8">
                        <div className="min-w-0">
                            {projectName && <p className="truncate text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">{projectName}</p>}
                            <h2 id="taskDrawerTitle" className="mt-1 text-2xl font-semibold">{editing ? 'Edit task' : 'New task'}</h2>
                        </div>
                        <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill ring-1 ring-line hover:bg-tint">
                            <Icon><path d="M6 6l12 12M18 6L6 18" /></Icon>
                        </button>
                    </header>

                    <div className="flex flex-1 flex-col gap-7 overflow-y-auto px-6 py-7 sm:px-8">
                        <div>
                            <label htmlFor="task-title" className={labelCls}>What needs doing? <span className="text-brand-deep" aria-hidden="true">*</span></label>
                            <input id="task-title" ref={titleRef} autoFocus required value={form.title} onChange={(e) => set('title', e.target.value)}
                                placeholder="e.g. Share the design file with the dev team" className={`${inputCls} h-14`} aria-invalid={!!errors.title || undefined} />
                            <FieldError>{errors.title?.[0]}</FieldError>
                        </div>

                        <div>
                            <label htmlFor="task-goal" className={labelCls}>Goal it moves forward</label>
                            <div className={`relative flex items-center gap-4 rounded-md bg-surface-raised px-5 py-4 ring-1 ring-line ${editing ? '' : 'focus-within:ring-2 focus-within:ring-ink'}`}>
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-pill bg-tint" aria-hidden="true">
                                    {goal?.is_milestone ? <span className="h-3.5 w-3.5 rotate-45 bg-ink" /> : <span className="h-3 w-3 rounded-pill bg-brand" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-semibold">{goal?.title}</span>
                                    {goal && (
                                        <span className="block text-sm text-ink-muted">
                                            {goal.is_milestone ? 'Milestone · ' : ''}due {label(goal.deadline)} · {goal.done_tasks} of {goal.total_tasks} tasks done
                                        </span>
                                    )}
                                </span>
                                {!editing && goals.length > 1 && <Icon className="h-5 w-5 shrink-0 text-ink-muted"><path d="M6 9l6 6 6-6" /></Icon>}
                                {/* Native select over the card keeps the picker accessible. */}
                                <select id="task-goal" value={form.goal_id} disabled={editing || goals.length < 2}
                                    onChange={(e) => set('goal_id', Number(e.target.value))}
                                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default">
                                    {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                                </select>
                            </div>
                            {editing && <p className="mt-1.5 text-sm text-ink-muted">A task stays with the goal it was added to.</p>}
                        </div>

                        <fieldset>
                            <legend className={labelCls}>Due</legend>
                            <div className="flex flex-wrap gap-2.5">
                                {[...options, { key: 'custom', title: 'Pick a date', sub: 'Calendar' }].map((o) => {
                                    const on = activeDue === o.key;
                                    return (
                                        <button key={o.key} type="button" aria-pressed={on}
                                            onClick={() => (o.key === 'custom' ? set('due', 'custom') : pickDue(o))}
                                            className={`rounded-md px-5 py-2.5 text-left ${on ? 'bg-ink text-surface' : 'bg-surface-raised ring-1 ring-line hover:bg-tint'}`}>
                                            <span className="block font-semibold">{o.title}</span>
                                            <span className={`block text-sm ${on ? 'opacity-80' : 'text-ink-muted'}`}>{o.date ? label(o.date) : o.sub}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {activeDue === 'custom' && (
                                <div className="mt-3">
                                    <label htmlFor="task-date" className="sr-only">Due date</label>
                                    <input id="task-date" type="date" value={form.deadline} onChange={(e) => setForm((f) => ({ ...f, due: 'custom', deadline: e.target.value }))}
                                        className={`${inputCls} h-12 max-w-[260px]`} aria-invalid={!!errors.deadline || undefined} />
                                </div>
                            )}
                            <FieldError>{errors.deadline?.[0]}</FieldError>
                        </fieldset>

                        <div className="flex flex-wrap gap-x-10 gap-y-7">
                            <fieldset>
                                <legend className={labelCls}>Time it takes</legend>
                                <div className="flex flex-wrap gap-2">
                                    {ESTIMATES.map((e) => {
                                        const on = form.estimate_minutes === e.value;
                                        return (
                                            <button key={e.value} type="button" aria-pressed={on}
                                                onClick={() => set('estimate_minutes', on ? null : e.value)}
                                                className={`min-h-12 min-w-14 rounded-pill px-4 ${on ? 'bg-tint font-semibold ring-1 ring-brand' : 'bg-surface-raised ring-1 ring-line hover:bg-tint'}`}>
                                                {e.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </fieldset>
                            <fieldset>
                                <legend className={labelCls}>Priority</legend>
                                <div role="radiogroup" aria-label="Priority" className="flex rounded-pill bg-surface-raised p-1 ring-1 ring-line">
                                    {PRIORITIES.map((p) => (
                                        <button key={p.value} type="button" role="radio" aria-checked={form.priority === p.value}
                                            onClick={() => set('priority', p.value)}
                                            className={`min-h-10 rounded-pill px-4 ${form.priority === p.value ? 'bg-ink font-semibold text-surface' : 'hover:bg-tint'}`}>
                                            {p.label}
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                        </div>

                        <div>
                            <label htmlFor="task-notes" className={labelCls}>Notes <span className="normal-case tracking-normal">· optional</span></label>
                            <textarea id="task-notes" rows={3} value={form.description} onChange={(e) => set('description', e.target.value)}
                                placeholder="Links, details, what “done” means…" className={`${inputCls} resize-y py-4 leading-relaxed`} />
                        </div>

                        {preview && (
                            <div className="rounded-md bg-surface-raised p-6 ring-1 ring-line" aria-live="polite">
                                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                                    <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">How this changes the goal</h3>
                                    <span className="font-semibold">{preview.done} of {preview.total} tasks · {preview.after}%</span>
                                </div>
                                {preview.total <= 24 && (
                                    <div className="mb-3 flex gap-1.5" aria-hidden="true">
                                        {Array.from({ length: preview.total }, (_, i) => (
                                            <span key={i} className={`h-4 flex-1 rounded-[4px] ${i === preview.total - 1 ? 'border-2 border-dashed border-ink' : i < preview.done ? 'bg-brand' : 'bg-tint'}`} />
                                        ))}
                                    </div>
                                )}
                                <p className="leading-relaxed">
                                    {preview.before !== preview.after
                                        ? <>Adding this task makes the goal {preview.before}% → {preview.after}%. </>
                                        : <>This is the goal’s first task. </>}
                                    You’ll then need {preview.left} {preview.left === 1 ? 'task' : 'tasks'} to achieve it.
                                </p>
                            </div>
                        )}
                    </div>

                    <footer className="flex flex-wrap items-center gap-3 border-t border-line bg-surface-raised px-6 py-5 sm:px-8">
                        {editing ? (
                            <button type="button" onClick={remove} className="min-h-12 rounded-pill px-4 font-semibold text-red-700 hover:bg-tint dark:text-red-300">Delete task</button>
                        ) : (
                            <label className="flex cursor-pointer items-center gap-3">
                                <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} className="h-5 w-5 accent-[var(--ink)]" />
                                Add another after this
                            </label>
                        )}
                        <div className="ml-auto flex gap-3">
                            <button type="button" onClick={onClose} className="min-h-12 rounded-pill px-6 font-medium ring-1 ring-line hover:bg-tint">Cancel</button>
                            <button type="submit" disabled={busy} className="flex min-h-12 items-center gap-2 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85 disabled:opacity-50">
                                {!editing && <Icon><path d="M12 5v14M5 12h14" /></Icon>}
                                {busy ? 'Saving…' : editing ? 'Save changes' : 'Add task'}
                            </button>
                        </div>
                    </footer>
                </form>
            )}
        </dialog>
    );
}
