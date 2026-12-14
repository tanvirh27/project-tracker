import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import WizardHeader from '../components/WizardHeader';
import { Skeleton } from '../components/Skeleton';
import { swatch } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ───────────────────────────────
const DAY = 86400000;
const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const parse = (iso) => new Date(`${iso}T00:00:00`);
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const fmt = (iso, opts) => (iso ? parse(iso).toLocaleDateString('en-GB', opts) : '—');
const fmtLong = (iso) => fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
const fmtDay = (iso) => fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const PRIORITY_LABEL = { low: 'Low priority', medium: 'Med priority', high: 'High priority' };

// ─── Icons (thin outline) ────────────────────────────────────────────────────
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Svg = ({ className = 'h-[18px] w-[18px]', children, ...rest }) => (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...rest}>{children}</svg>
);
const Check = ({ className }) => <Svg className={className} strokeWidth={2}><path d="M5 12l5 5L20 7" /></Svg>;
const ArrowRight = () => <Svg><path d="M5 12h14M12 5l7 7-7 7" /></Svg>;
const Alert = () => <Svg className="h-5 w-5"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></Svg>;
const GridIcon = () => <Svg className="h-5 w-5"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></Svg>;
const TargetIcon = () => <Svg className="h-5 w-5"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Svg>;
const FolderIcon = () => <Svg className="h-5 w-5"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Svg>;

// ─── Pieces ───────────────────────────────────────────────────────────────────
function Stat({ label, value }) {
    return (
        <div className="flex min-w-0 flex-col gap-1 rounded-md bg-surface-sunk px-4 py-3.5">
            <span className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">{label}</span>
            <span className="truncate text-[15px] font-semibold">{value}</span>
        </div>
    );
}

function PlanMarker({ goal }) {
    if (goal.status === 'completed') {
        return (
            <span className="flex h-4 w-4 items-center justify-center rounded-pill bg-new text-on-badge" aria-label="Completed">
                <Check className="h-3 w-3" />
            </span>
        );
    }
    if (goal.status === 'overdue') {
        return <span className="h-4 w-4 rounded-pill border-2 border-sale bg-surface-raised" aria-label="Overdue" />;
    }
    if (goal.is_milestone) {
        return <span className="h-3.5 w-3.5 rotate-45 bg-ink" aria-label="Milestone" />;
    }
    return <span className="h-3.5 w-3.5 rounded-pill bg-brand" aria-hidden="true" />;
}

function PastDeadlineCard({ goals, onDone, onReschedule }) {
    const goal = goals[0];
    const [editing, setEditing] = useState(false);
    const [date, setDate] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => { setEditing(false); setDate(''); setError(''); }, [goal.id]);

    async function run(fn) {
        setBusy(true);
        setError('');
        try { await fn(); }
        catch (err) { setError(err.response?.data?.message ?? 'Something went wrong. Please try again.'); }
        finally { setBusy(false); }
    }

    return (
        <section aria-labelledby="pastTitle" className="flex flex-col gap-5 rounded-lg bg-surface-raised p-6 ring-1 ring-sale sm:p-7">
            <div className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-red-600 ring-1 ring-sale dark:text-red-400">
                    <Alert />
                </span>
                <div className="flex flex-col gap-1">
                    <h2 id="pastTitle" className="text-[15px] font-semibold">
                        {goals.length === 1 ? '1 deadline is already past' : `${goals.length} deadlines are already past`}
                    </h2>
                    <p className="text-[14px] leading-6 text-ink-muted">
                        “{goal.title}” was due {fmtShort(goal.deadline)}. Is it done, or does it need a new date?
                    </p>
                </div>
            </div>

            {editing ? (
                <form className="flex flex-wrap items-end gap-3"
                    onSubmit={(e) => { e.preventDefault(); if (date) run(() => onReschedule(goal, date)); }}>
                    <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">New deadline</span>
                        <input type="date" value={date} min={todayIso()} onChange={(e) => setDate(e.target.value)} required autoFocus
                            className="h-11 rounded-md bg-surface-raised px-3.5 text-[14px] text-ink outline-none ring-1 ring-line focus:ring-2 focus:ring-focus" />
                    </label>
                    <button type="submit" disabled={busy || !date}
                        className="min-h-11 rounded-pill bg-ink px-5 text-[14px] font-medium text-surface hover:opacity-85 disabled:opacity-50">
                        {busy ? 'Saving…' : 'Save date'}
                    </button>
                    <button type="button" onClick={() => setEditing(false)}
                        className="min-h-11 rounded-pill px-5 text-[14px] font-medium text-ink ring-1 ring-line hover:bg-surface-sunk">
                        Cancel
                    </button>
                </form>
            ) : (
                <div className="flex flex-wrap gap-3">
                    <button type="button" disabled={busy} onClick={() => run(() => onDone(goal))}
                        className="flex min-h-11 items-center gap-2 rounded-pill bg-ink px-5 text-[14px] font-medium text-surface hover:opacity-85 disabled:opacity-50">
                        <Check className="h-4 w-4" /> {busy ? 'Saving…' : 'It’s done'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setEditing(true)}
                        className="min-h-11 rounded-pill px-5 text-[14px] font-medium text-ink ring-1 ring-line hover:bg-surface-sunk">
                        Change date
                    </button>
                </div>
            )}
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </section>
    );
}

function UpNext({ goal, projectStart }) {
    const today = todayIso();
    const left = daysBetween(today, goal.deadline);
    const span = Math.max(daysBetween(projectStart, goal.deadline), 1);
    const pct = Math.min(100, Math.max(0, (daysBetween(projectStart, today) / span) * 100));

    return (
        <section aria-labelledby="nextTitle" className="flex flex-col gap-4 rounded-lg bg-[#252b37] p-6 text-[#faf8f5] ring-1 ring-line sm:p-7">
            <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#c9c5bf]">Up next</span>
            <h2 id="nextTitle" className="flex items-center gap-3 text-[19px] font-medium leading-7">
                {goal.is_milestone && <span className="h-3.5 w-3.5 shrink-0 rotate-45 bg-brand" aria-label="Milestone" />}
                {goal.title}
            </h2>
            <p className="flex items-baseline gap-3">
                <span className="font-display text-6xl font-light leading-none">{left}</span>
                <span className="text-[14px] text-[#c9c5bf]">
                    {left === 0 ? 'due today' : `${left === 1 ? 'day' : 'days'} left · due ${fmtDay(goal.deadline)}`}
                </span>
            </p>
            <div className="h-2 rounded-pill bg-[#3d4452]" role="img" aria-label={`${Math.round(pct)}% of the time to this deadline has passed`}>
                <div className="h-2 rounded-pill bg-brand" style={{ width: `${pct}%` }} />
            </div>
        </section>
    );
}

function TrackCard({ to, icon, title, text }) {
    return (
        <Link to={to} className="flex items-center gap-4 rounded-lg bg-surface-raised p-5 ring-1 ring-transparent transition hover:ring-brand sm:p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-tint text-ink">{icon}</span>
            <span className="flex min-w-0 flex-col">
                <span className="text-[15px] font-semibold">{title}</span>
                <span className="text-sm text-ink-muted">{text}</span>
            </span>
        </Link>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ProjectReview() {
    const { id } = useParams();
    const { currentProject: project, loading, error, fetchProject, updateGoal, completeGoal } = useProjectStore();
    const addToast = useToastStore((s) => s.add);

    useEffect(() => { fetchProject(id); }, [id]);
    useEffect(() => { if (error) addToast(error); }, [error]);

    const goals = useMemo(
        () => [...(project?.goals ?? [])].sort((a, b) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0)),
        [project],
    );

    const ready = !loading && project && String(project.id) === String(id);

    if (!ready) {
        return (
            <div className="min-h-screen bg-surface text-ink">
                <WizardHeader step={3} closeTo="/" closeLabel="Close and go to dashboard" />
                <main className="mx-auto w-full max-w-[1240px] space-y-6 px-4 pb-16 pt-12 sm:px-10">
                    {error ? (
                        <p className="text-ink-muted">This project could not be loaded. <Link to="/projects" className="font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4">Back to projects</Link></p>
                    ) : (
                        <>
                            <Skeleton className="h-16 w-2/3" />
                            <Skeleton className="h-64 w-full rounded-lg" />
                        </>
                    )}
                </main>
            </div>
        );
    }

    const today = todayIso();
    const msCount = goals.filter((g) => g.is_milestone).length;
    const highCount = goals.filter((g) => g.priority === 'high').length;
    const overdue = goals.filter((g) => g.status === 'overdue');
    const next = goals.find((g) => g.status !== 'completed' && g.deadline >= today);
    const timeLeft = project.end_date
        ? (daysBetween(today, project.end_date) >= 0 ? plural(daysBetween(today, project.end_date), 'day') : 'Ended')
        : 'Open-ended';

    const summary = goals.length
        ? `${plural(goals.length, 'goal')} and ${plural(msCount, 'milestone')} ${goals.length === 1 && msCount <= 1 ? 'is' : 'are'} on your timeline.`
        : 'No goals yet. Add them from the project page whenever you’re ready.';

    async function markDone(goal) {
        await completeGoal(goal.id);
        addToast(`“${goal.title}” marked as done.`, 'success');
    }

    async function reschedule(goal, deadline) {
        // start_date is sent too: the deadline rule compares against it.
        await updateGoal(goal.id, { start_date: goal.start_date <= deadline ? goal.start_date : deadline, deadline });
        addToast(`“${goal.title}” is now due ${fmtShort(deadline)}.`, 'success');
    }

    return (
        <div className="min-h-screen bg-surface text-ink">
            <WizardHeader step={3} closeTo="/" closeLabel="Close and go to dashboard" />

            <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-8 px-4 pb-16 pt-12 sm:px-10">
                {/* hero */}
                <div className="flex flex-wrap items-center justify-between gap-6">
                    <div className="flex min-w-0 flex-[1_1_560px] items-start gap-6">
                        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-pill bg-tint">
                            <span className="flex h-14 w-14 items-center justify-center rounded-pill bg-brand text-on-brand">
                                <Check className="h-6 w-6" />
                            </span>
                        </span>
                        <div className="flex min-w-0 flex-col gap-2">
                            <span className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">Project created</span>
                            <h1 className="break-words text-[34px] font-bold leading-[40px] text-brand-deep sm:text-5xl sm:leading-[48px]">
                                {project.name} is ready
                            </h1>
                            <p className="text-base leading-[23px] text-ink-muted">
                                {summary}{overdue.length > 0 && ' Check one thing below, then start tracking.'}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Link to={`/projects/${project.id}`}
                            className="flex min-h-12 items-center rounded-pill bg-surface-raised px-6 text-[14px] font-medium text-ink ring-1 ring-line hover:bg-surface-sunk">
                            Edit goals
                        </Link>
                        <Link to="/"
                            className="flex min-h-12 items-center gap-2 rounded-pill bg-ink px-6 text-[14px] font-medium text-surface hover:opacity-85">
                            Go to dashboard <ArrowRight />
                        </Link>
                    </div>
                </div>

                <div className="flex flex-wrap items-start gap-6">
                    {/* left column */}
                    <div className="flex min-w-0 flex-[3_1_560px] flex-col gap-6">
                        <section aria-label="Project summary" className="flex flex-col gap-5 rounded-lg bg-surface-raised p-6 sm:p-7">
                            <div className="flex items-center gap-3">
                                <span className="h-3 w-3 shrink-0 rounded-pill ring-1 ring-line" style={{ backgroundColor: swatch(project.color) }} />
                                <h2 className="min-w-0 flex-1 truncate text-[19px] font-medium">{project.name}</h2>
                                {project.category && (
                                    <span className="rounded-pill bg-tint px-3 py-1 text-xs font-medium capitalize">{project.category}</span>
                                )}
                            </div>
                            {project.description && <p className="text-[14px] leading-6 text-ink-muted">{project.description}</p>}
                            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                                <Stat label="Starts" value={fmtLong(project.start_date)} />
                                <Stat label="Ends" value={project.end_date ? fmtLong(project.end_date) : 'No end date'} />
                                <Stat label="Goals" value={highCount ? `${goals.length} · ${highCount} high` : goals.length} />
                                <Stat label="Time left" value={timeLeft} />
                            </div>
                        </section>

                        <section aria-labelledby="planTitle" className="flex flex-col gap-5 rounded-lg bg-surface-raised p-6 sm:p-7">
                            <h2 id="planTitle" className="text-[19px] font-medium">Your plan</h2>
                            {goals.length === 0 ? (
                                <p className="text-[14px] text-ink-muted">No goals yet.</p>
                            ) : (
                                <ol className="flex flex-col">
                                    {goals.map((g, i) => (
                                        <li key={g.id} className="relative flex items-center gap-4 py-2.5">
                                            {i < goals.length - 1 && (
                                                <span aria-hidden="true" className="absolute left-[7px] top-[calc(50%+12px)] h-[calc(100%-24px)] w-px bg-line" />
                                            )}
                                            <span className="flex w-4 shrink-0 justify-center"><PlanMarker goal={g} /></span>
                                            <span className={`min-w-0 flex-1 truncate text-[15px] font-medium ${g.status === 'completed' ? 'text-ink-muted line-through' : ''}`}>
                                                {g.title}
                                            </span>
                                            <span className="hidden text-sm text-ink-muted sm:inline">{PRIORITY_LABEL[g.priority] ?? ''}</span>
                                            <span className={`w-16 text-right text-[14px] font-medium ${g.status === 'overdue' ? 'text-red-600 dark:text-red-400' : ''}`}>
                                                {fmtShort(g.deadline)}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>
                    </div>

                    {/* right column */}
                    <div className="flex min-w-0 flex-[2_1_360px] flex-col gap-6">
                        {overdue.length > 0 && (
                            <PastDeadlineCard goals={overdue} onDone={markDone} onReschedule={reschedule} />
                        )}
                        {next && <UpNext goal={next} projectStart={project.start_date} />}
                        {!overdue.length && !next && (
                            <section className="flex flex-col gap-2 rounded-lg bg-surface-sunk p-6 sm:p-7">
                                <h2 className="text-[15px] font-semibold">Nothing due yet</h2>
                                <p className="text-[14px] leading-6 text-ink-muted">
                                    Add goals with deadlines from the project page and the next one will show up here.
                                </p>
                            </section>
                        )}
                    </div>
                </div>

                <section aria-labelledby="trackTitle" className="flex flex-col gap-4">
                    <h2 id="trackTitle" className="text-[19px] font-medium">Where you’ll track it</h2>
                    <div className="grid gap-4 md:grid-cols-3">
                        <TrackCard to="/" icon={<GridIcon />} title="Dashboard" text="Average progress across all projects" />
                        <TrackCard to={`/projects/${project.id}`} icon={<TargetIcon />} title="This project" text="Goals, progress and tasks" />
                        <TrackCard to="/projects" icon={<FolderIcon />} title="All projects" text="Every project and its status" />
                    </div>
                </section>
            </main>
        </div>
    );
}
