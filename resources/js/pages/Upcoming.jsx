import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import { swatch } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ───────────────────────────────
const DAY = 86400000;
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (iso) => new Date(`${iso}T00:00:00`);
const addDays = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return toIso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const fmt = (iso, opts) => parse(iso).toLocaleDateString('en-GB', opts);
const fmtShort = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
const fmtRange = (a, b) => {
    const sameMonth = parse(a).getMonth() === parse(b).getMonth();
    return sameMonth ? `${fmt(a, { day: 'numeric' })} – ${fmtShort(b)}` : `${fmtShort(a)} – ${fmtShort(b)}`;
};

// ─── Icons ────────────────────────────────────────────────────────────────────
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Svg = ({ className = 'h-4 w-4', children }) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true" {...stroke}>{children}</svg>;
const ClockIcon = () => <Svg className="h-3.5 w-3.5"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
const ChevronLeft = () => <Svg><path d="M15 18l-6-6 6-6" /></Svg>;
const ChevronRight = () => <Svg><path d="M9 18l6-6-6-6" /></Svg>;

const Dot = ({ color, className = 'h-2 w-2' }) => (
    <span className={`${className} shrink-0 rounded-pill`} style={{ backgroundColor: swatch(color) }} aria-hidden="true" />
);
const Diamond = ({ className = 'h-2.5 w-2.5 bg-ink' }) => <span className={`${className} shrink-0 rotate-45`} aria-label="Milestone" />;

// ─── Pieces ───────────────────────────────────────────────────────────────────
function FilterChips({ projects, value, onChange }) {
    const chip = (active) => `flex min-h-10 items-center gap-2 rounded-pill px-4 text-sm transition-colors ${
        active ? 'bg-ink font-medium text-surface' : 'bg-surface-raised text-ink ring-1 ring-line hover:bg-surface-sunk'
    }`;
    return (
        <div role="group" aria-label="Filter by project" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className={chip(value === null)}>
                All projects
            </button>
            {projects.map((p) => (
                <button key={p.id} type="button" aria-pressed={value === p.id} onClick={() => onChange(p.id)} className={chip(value === p.id)}>
                    <Dot color={p.color} />{p.name}
                </button>
            ))}
        </div>
    );
}

function SummaryCard({ value, title, sub, tone }) {
    const tones = {
        alert: 'bg-surface-raised ring-1 ring-sale',
        tint: 'bg-tint',
        default: 'bg-surface-raised',
    };
    return (
        <div className={`flex items-center gap-4 rounded-lg px-6 py-5 ${tones[tone ?? 'default']}`}>
            <span className="font-display text-[38px] font-light leading-none tabular-nums">{value}</span>
            <span className="min-w-0">
                <span className="block text-[14px] font-semibold">{title}</span>
                <span className="block truncate text-sm text-ink-muted">{sub}</span>
            </span>
        </div>
    );
}

function GoalTile({ g, late }) {
    return (
        <Link to={`/goals/${g.id}`}
            className="flex flex-col gap-2 rounded-md bg-surface-raised p-4 ring-1 ring-line transition hover:ring-brand">
            <span className="flex items-start justify-between gap-2">
                <span className="text-[14px] font-medium leading-5">{g.title}</span>
                {g.is_milestone && <Diamond className="mt-1 h-2.5 w-2.5 bg-ink" />}
            </span>
            <span className="flex items-center justify-between gap-2 text-[12px]">
                <span className="flex min-w-0 items-center gap-1.5 text-ink-muted">
                    <Dot color={g.project.color} /><span className="truncate">{g.project.name}</span>
                </span>
                <span className={`flex shrink-0 items-center gap-1 font-semibold ${late ? 'text-red-700 dark:text-red-300' : ''}`}>
                    <ClockIcon />{fmtShort(g.deadline)}
                </span>
            </span>
        </Link>
    );
}

function Column({ title, goals, tone, late }) {
    const box = tone === 'alert' ? 'bg-surface-raised ring-1 ring-sale' : 'bg-surface-sunk';
    const dot = tone === 'alert' ? 'bg-sale' : tone === 'muted' ? 'bg-line' : 'bg-brand';
    return (
        <section aria-label={`${title}: ${goals.length}`} className={`flex flex-col gap-3 self-start rounded-lg p-4 ${box}`}>
            <h2 className="flex items-center gap-2 px-1 text-[14px] font-semibold">
                <span className={`h-2 w-2 rounded-pill ${dot}`} aria-hidden="true" />
                <span className="flex-1">{title}</span>
                <span className="flex h-6 min-w-6 items-center justify-center rounded-pill bg-surface-raised px-2 text-xs tabular-nums">{goals.length}</span>
            </h2>
            {goals.length === 0
                ? <p className="px-1 pb-1 text-sm text-ink-muted">Nothing here.</p>
                : goals.map((g) => <GoalTile key={g.id} g={g} late={late} />)}
        </section>
    );
}

function MonthCalendar({ goals, today }) {
    const [cursor, setCursor] = useState(() => { const d = parse(today); return new Date(d.getFullYear(), d.getMonth(), 1); });
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const lead = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const byDate = useMemo(() => {
        const m = {};
        goals.forEach((g) => { (m[g.deadline] ??= []).push(g); });
        return m;
    }, [goals]);

    const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => toIso(new Date(year, month, i + 1)))];
    const shift = (n) => setCursor(new Date(year, month + n, 1));

    return (
        <section aria-labelledby="monthTitle" className="flex flex-col gap-4 rounded-lg bg-surface-raised p-6">
            <div className="flex items-center justify-between gap-3">
                <h2 id="monthTitle" className="text-xl font-medium" aria-live="polite">
                    {cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                </h2>
                <div className="flex gap-2">
                    <button type="button" onClick={() => shift(-1)} aria-label="Previous month"
                        className="flex h-10 w-10 items-center justify-center rounded-pill ring-1 ring-line hover:bg-surface-sunk"><ChevronLeft /></button>
                    <button type="button" onClick={() => shift(1)} aria-label="Next month"
                        className="flex h-10 w-10 items-center justify-center rounded-pill ring-1 ring-line hover:bg-surface-sunk"><ChevronRight /></button>
                </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <span key={d} className="pb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">{d}</span>
                ))}
                {cells.map((iso, i) => {
                    if (!iso) return <span key={`e${i}`} />;
                    const dayGoals = byDate[iso] ?? [];
                    const isToday = iso === today;
                    const overdue = !isToday && iso < today && dayGoals.length > 0;
                    const has = dayGoals.length > 0;
                    const label = `${fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' })}${has ? `: ${dayGoals.map((g) => g.title).join(', ')}` : ''}`;
                    return (
                        <span key={iso} title={has ? dayGoals.map((g) => g.title).join(', ') : undefined} aria-label={label}
                            className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-md text-[14px] tabular-nums ${
                                isToday ? 'bg-ink font-semibold text-surface'
                                    : overdue ? 'font-semibold text-red-700 ring-1 ring-sale dark:text-red-300'
                                        : has ? 'bg-tint font-semibold'
                                            : iso < today ? 'text-ink-muted' : ''
                            }`}>
                            {parse(iso).getDate()}
                            {has && !overdue && (
                                <span className="flex h-1.5 gap-0.5">
                                    {dayGoals.slice(0, 3).map((g) => (
                                        <span key={g.id} className={`h-1.5 w-1.5 ${g.is_milestone ? 'rotate-45' : 'rounded-pill'}`}
                                            style={{ backgroundColor: swatch(g.project.color) }} />
                                    ))}
                                </span>
                            )}
                        </span>
                    );
                })}
            </div>
            <div className="mt-auto flex flex-wrap gap-5 text-[12px] text-ink-muted">
                <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[4px] bg-ink" />Today</span>
                <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[4px] ring-1 ring-sale" />Overdue</span>
                <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-[4px] bg-tint" />Has deadlines</span>
            </div>
        </section>
    );
}

function Timelines({ projects, today }) {
    // Each bar runs from the project's start to its end date (or its last deadline).
    const rows = projects.map((p) => {
        const deadlines = (p.goals ?? []).map((g) => g.deadline).filter(Boolean).sort();
        const end = p.end_date ?? deadlines[deadlines.length - 1] ?? addDays(p.start_date, 30);
        return { p, start: p.start_date, end: end < p.start_date ? p.start_date : end };
    });
    if (rows.length === 0) return null;

    const first = parse(rows.reduce((m, r) => (r.start < m ? r.start : m), rows[0].start));
    // Always show at least ~2 months ahead of today so "today" isn't pinned to the edge.
    const lastIso = rows.reduce((m, r) => (r.end > m ? r.end : m), addDays(today, 60));
    const rangeStart = toIso(new Date(first.getFullYear(), first.getMonth(), 1));
    const lastD = parse(lastIso);
    const rangeEnd = toIso(new Date(lastD.getFullYear(), lastD.getMonth() + 1, 0));
    const total = Math.max(daysBetween(rangeStart, rangeEnd), 1);
    const pct = (iso) => Math.min(100, Math.max(0, (daysBetween(rangeStart, iso) / total) * 100));

    const months = [];
    for (let d = parse(rangeStart); toIso(d) <= rangeEnd; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(toIso(d));
    const todayPct = today >= rangeStart && today <= rangeEnd ? pct(today) : null;

    return (
        <section aria-labelledby="tlTitle" className="flex flex-col gap-5 rounded-lg bg-surface-raised p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="tlTitle" className="text-xl font-medium">Project timelines</h2>
                <span className="text-[12px] text-ink-muted">
                    {fmt(rangeStart, { month: 'short', year: 'numeric' })} – {fmt(rangeEnd, { month: 'short', year: 'numeric' })} · filled part is progress
                </span>
            </div>

            <div className="grid grid-cols-[minmax(110px,160px)_1fr] gap-x-4">
                <span />
                <div className="relative mb-2 h-4">
                    {months.map((m) => (
                        <span key={m} className="absolute text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted" style={{ left: `${pct(m)}%` }}>
                            {fmt(m, { month: 'short' })}
                        </span>
                    ))}
                </div>

                {rows.map(({ p, start, end }) => {
                    const left = pct(start);
                    const width = Math.max(pct(end) - left, 1.5);
                    const progress = Math.min(100, Math.max(0, p.progress));
                    const milestones = (p.goals ?? []).filter((g) => g.is_milestone && g.deadline);
                    return (
                        <React.Fragment key={p.id}>
                            <Link to={`/projects/${p.id}`} className="flex min-w-0 items-center gap-2 py-3 text-sm font-medium hover:underline">
                                <Dot color={p.color} /><span className="truncate">{p.name}</span>
                            </Link>
                            <div className="relative h-12">
                                {months.map((m) => <span key={m} aria-hidden="true" className="absolute inset-y-0 w-px bg-line" style={{ left: `${pct(m)}%` }} />)}
                                <div role="img" aria-label={`${p.name}: ${fmtShort(start)} to ${fmtShort(end)}, ${Math.round(progress)}% done`}
                                    className="absolute top-1/2 h-6 -translate-y-1/2 overflow-hidden rounded-pill bg-tint"
                                    style={{ left: `${left}%`, width: `${width}%` }}>
                                    <span className="block h-full" style={{ width: `${progress}%`, backgroundColor: swatch(p.color) }} />
                                </div>
                                {milestones.map((g) => (
                                    <span key={g.id} title={`${g.title} · ${fmtShort(g.deadline)}`}
                                        className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-ink ring-2 ring-surface-raised"
                                        style={{ left: `${pct(g.deadline)}%` }} />
                                ))}
                                {todayPct !== null && (
                                    <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${todayPct}%` }} />
                                )}
                            </div>
                        </React.Fragment>
                    );
                })}
            </div>

            <div className="flex gap-5 text-[12px] text-ink-muted">
                <span className="flex items-center gap-2"><span className="h-3.5 w-0.5 bg-ink" />Today</span>
                <span className="flex items-center gap-2"><Diamond className="h-2.5 w-2.5 bg-ink" />Milestone</span>
            </div>
        </section>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Upcoming() {
    const { projects, loading, error, fetchProjects } = useProjectStore();
    const addToast = useToastStore((s) => s.add);
    const [filter, setFilter] = useState(null);

    useEffect(() => { fetchProjects(); }, []);
    useEffect(() => { if (error) addToast(error); }, [error]);

    const today = toIso(new Date());
    const visibleProjects = filter ? projects.filter((p) => p.id === filter) : projects;

    // Open goals (not completed) with deadlines, each carrying its project.
    const goals = useMemo(() => visibleProjects
        .flatMap((p) => (p.goals ?? []).map((g) => ({ ...g, project: { id: p.id, name: p.name, color: p.color } })))
        .filter((g) => g.deadline && g.status !== 'completed')
        .sort((a, b) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0)), [visibleProjects]);

    const weekEnd = addDays(today, 6);
    const nextStart = addDays(today, 7);
    const nextEnd = addDays(today, 13);
    const overdue = goals.filter((g) => g.deadline < today);
    const thisWeek = goals.filter((g) => g.deadline >= today && g.deadline <= weekEnd);
    const nextWeek = goals.filter((g) => g.deadline >= nextStart && g.deadline <= nextEnd);
    const later = goals.filter((g) => g.deadline > nextEnd);
    const milestones = goals.filter((g) => g.is_milestone && g.deadline >= today);

    return (
        <Layout maxWidth="max-w-7xl">
            <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">
                            Today is {fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}
                        </p>
                        <h1 className="mt-1 text-[28px] font-semibold leading-10">Due &amp; upcoming</h1>
                    </div>
                    {projects.length > 1 && <FilterChips projects={projects} value={filter} onChange={setFilter} />}
                </div>

                {loading && projects.length === 0 ? (
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
                        </div>
                        <Skeleton className="h-80 rounded-lg" />
                    </div>
                ) : projects.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-raised px-6 py-20 text-center">
                        <h2 className="text-xl font-medium">No deadlines yet</h2>
                        <p className="mb-4 text-sm text-ink-muted">Create a project with goals and their deadlines will show up here.</p>
                        <Link to="/projects/new" className="rounded-pill bg-ink px-5 py-2.5 text-sm font-semibold text-surface hover:opacity-85">New project</Link>
                    </div>
                ) : (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <SummaryCard value={overdue.length} title="Overdue" sub={overdue.length ? 'needs attention' : 'all on track'} tone={overdue.length ? 'alert' : undefined} />
                            <SummaryCard value={thisWeek.length} title="This week" sub={fmtRange(today, weekEnd)} />
                            <SummaryCard value={nextWeek.length} title="Next week" sub={fmtRange(nextStart, nextEnd)} />
                            <SummaryCard value={milestones.length} title="Milestones" tone="tint"
                                sub={milestones.length ? `next on ${fmtShort(milestones[0].deadline)}` : 'none coming up'} />
                        </div>

                        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <Column title="Overdue" goals={overdue} tone="alert" late />
                            <Column title="This week" goals={thisWeek} />
                            <Column title="Next week" goals={nextWeek} />
                            <Column title="Later" goals={later} tone="muted" />
                        </div>

                        <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
                            <MonthCalendar goals={goals} today={today} />
                            <Timelines projects={visibleProjects} today={today} />
                        </div>
                    </>
                )}
            </div>
        </Layout>
    );
}
