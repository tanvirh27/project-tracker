import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import useToastStore from '../store/toastStore';
import { swatch } from '../lib/projectOptions';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const parse = (iso) => new Date(`${iso}T00:00:00`);
const fmt = (iso, opts) => parse(iso).toLocaleDateString('en-GB', opts);
const fmtShort = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function periodLabel(from, to) {
    const a = parse(from), b = parse(to);
    const month = (d) => d.toLocaleDateString('en-GB', { month: 'long' });
    if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return `${month(b)} ${b.getFullYear()}`;
    return a.getFullYear() === b.getFullYear()
        ? `${month(a)} – ${month(b)} ${b.getFullYear()}`
        : `${month(a)} ${a.getFullYear()} – ${month(b)} ${b.getFullYear()}`;
}

function result(daysEarly) {
    if (daysEarly === null) return { label: 'No deadline' };
    if (daysEarly === 0) return { label: 'On time' };
    if (daysEarly > 0) return { label: `${plural(daysEarly, 'day')} early` };
    return { label: `${plural(-daysEarly, 'day')} late`, late: true };
}

const PERIODS = [
    { value: 'month', label: 'This month' },
    { value: 'quarter', label: 'Quarter' },
    { value: '6months', label: '6 months' },
];

// ─── Icons ────────────────────────────────────────────────────────────────────
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Svg = ({ className = 'h-5 w-5', children }) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true" {...stroke}>{children}</svg>;
const BADGE_ICONS = {
    shipped: <Svg><path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z" /><path d="M12 15l-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z" /><path d="M9 12H4s.5-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.5 4-2c1.1-1.6 0-5 0-5" /></Svg>,
    busiest_week: <Svg><path d="M13 2 3 14h9l-1 8 10-12h-9z" /></Svg>,
    streak: <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>,
    target: <Svg><circle cx="12" cy="8" r="6" /><path d="M15.5 13 17 22l-5-3-5 3 1.5-9" /></Svg>,
};
const CheckIcon = () => <Svg className="h-3 w-3"><path d="M5 12l5 5L20 7" /></Svg>;

// ─── Pieces ───────────────────────────────────────────────────────────────────
function PeriodSwitch({ value, onChange }) {
    return (
        <div role="group" aria-label="Period" className="flex rounded-pill bg-surface-raised p-1 ring-1 ring-line">
            {PERIODS.map((p) => (
                <button key={p.value} type="button" aria-pressed={value === p.value} onClick={() => onChange(p.value)}
                    className={`min-h-10 rounded-pill px-4 text-sm transition-colors ${
                        value === p.value ? 'bg-ink font-medium text-surface' : 'text-ink hover:bg-surface-sunk'
                    }`}>
                    {p.label}
                </button>
            ))}
        </div>
    );
}

const cardLabel = 'text-xs font-medium uppercase tracking-[0.12em]';

function Donut({ pct }) {
    const r = 34, c = 2 * Math.PI * r;
    return (
        <span className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center">
            <svg width="88" height="88" viewBox="0 0 88 88" className="-rotate-90" aria-hidden="true">
                <circle cx="44" cy="44" r={r} fill="none" strokeWidth="10" className="stroke-tint" />
                <circle cx="44" cy="44" r={r} fill="none" strokeWidth="10" className="stroke-brand"
                    strokeDasharray={c} strokeDashoffset={c * (1 - (pct ?? 0) / 100)} />
            </svg>
            <span className="absolute text-lg font-semibold tabular-nums">{pct === null ? '—' : `${pct}%`}</span>
        </span>
    );
}

function SummaryCards({ s }) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-1 rounded-lg bg-[#252b37] p-6 text-[#faf8f5] ring-1 ring-line">
                <span className={`${cardLabel} text-[#c9c5bf]`}>Goals completed</span>
                <span className="font-display text-6xl font-light leading-[58px] tabular-nums">{s.completed}</span>
                <span className="text-sm text-[#c9c5bf]">Across {plural(s.projects_involved, 'project')}</span>
            </div>
            <div className="flex items-center gap-4 rounded-lg bg-surface-raised p-6">
                <Donut pct={s.on_time_pct} />
                <span className="flex flex-col gap-1">
                    <span className={`${cardLabel} text-ink-muted`}>On time</span>
                    <span className="text-sm text-ink-muted">
                        {s.completed ? `${s.on_time} of ${plural(s.completed, 'goal')} met their deadline` : 'No goals completed yet'}
                    </span>
                </span>
            </div>
            <div className="flex flex-col gap-1 rounded-lg bg-surface-raised p-6">
                <span className={`${cardLabel} text-ink-muted`}>Milestones reached</span>
                <span className="font-display text-6xl font-light leading-[58px] tabular-nums">{s.milestones_reached}</span>
                <span className="text-sm text-ink-muted">{plural(s.projects_shipped, 'project')} shipped</span>
            </div>
            <div className="flex flex-col gap-1 rounded-lg bg-tint p-6">
                <span className={`${cardLabel} text-ink-muted`}>On-time streak</span>
                <span className="flex items-baseline gap-2">
                    <span className="font-display text-6xl font-light leading-[58px] tabular-nums">{s.streak_weeks}</span>
                    <span className="text-xl">{s.streak_weeks === 1 ? 'week' : 'weeks'}</span>
                </span>
                <span className="text-sm text-ink-muted">
                    {s.streak_paused ? 'Paused while goals are overdue' : s.streak_since ? `No missed deadlines since ${fmtShort(s.streak_since)}` : 'Starts with your first deadline'}
                </span>
            </div>
        </div>
    );
}

function CompletionChart({ chart }) {
    const max = Math.max(1, ...chart.buckets.map((b) => b.on_time + b.late));
    const label = (b) => (chart.unit === 'week' ? fmtShort(b.start) : fmt(b.start, { month: 'short' }));
    return (
        <section aria-labelledby="chartTitle" className="flex flex-col gap-6 rounded-lg bg-surface-raised p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="chartTitle" className="text-xl font-medium">Goals completed per {chart.unit}</h2>
                <div className="flex gap-4 text-[12px] text-ink-muted">
                    <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-brand" />On time</span>
                    <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-ink" />Late</span>
                </div>
            </div>
            {max === 1 && chart.buckets.every((b) => b.on_time + b.late === 0) && (
                <p className="text-sm text-ink-muted">No goals completed in this period yet.</p>
            )}
            <div className="flex h-56 items-end gap-3 border-b border-line px-1" role="img"
                aria-label={chart.buckets.map((b) => `${label(b)}: ${b.on_time} on time, ${b.late} late`).join('; ')}>
                {chart.buckets.map((b) => {
                    const total = b.on_time + b.late;
                    return (
                        <div key={b.start} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                            <span className="text-[14px] font-medium tabular-nums">{total}</span>
                            <div className="flex w-full max-w-16 flex-col gap-0.5" style={{ height: `${(total / max) * 85}%` }}>
                                {b.late > 0 && <span className="w-full rounded-t-[8px] bg-ink" style={{ flex: b.late }} />}
                                {b.on_time > 0 && <span className={`w-full bg-brand ${b.late ? '' : 'rounded-t-[8px]'}`} style={{ flex: b.on_time }} />}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="-mt-3 flex gap-3 px-1">
                {chart.buckets.map((b) => (
                    <span key={b.start} className="flex-1 text-center text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">{label(b)}</span>
                ))}
            </div>
        </section>
    );
}

function ByProject({ projects }) {
    return (
        <section aria-labelledby="byTitle" className="flex flex-col gap-4 rounded-lg bg-surface-raised p-6">
            <h2 id="byTitle" className="text-xl font-medium">Completed by project</h2>
            <ul className="flex flex-col gap-4">
                {projects.map((p) => (
                    <li key={p.id}>
                        <Link to={`/projects/${p.id}`} className="flex flex-col gap-2 rounded-md hover:opacity-80">
                            <span className="flex items-center gap-2 text-sm">
                                <span className="h-2 w-2 shrink-0 rounded-pill" style={{ backgroundColor: swatch(p.color) }} />
                                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                                {p.shipped && (
                                    <span className="flex items-center gap-1 rounded-pill bg-tint px-2.5 py-0.5 text-xs font-medium"><CheckIcon />Shipped</span>
                                )}
                                <span className="text-[12px] tabular-nums text-ink-muted">{p.done} / {p.total}</span>
                            </span>
                            <span className="h-2 rounded-pill bg-tint" aria-hidden="true">
                                <span className={`block h-2 rounded-pill ${p.shipped ? 'bg-ink' : 'bg-brand'}`}
                                    style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} />
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Badges({ badges }) {
    return (
        <section aria-labelledby="badgeTitle" className="flex flex-col gap-4">
            <h2 id="badgeTitle" className="text-xl font-medium">Project achievements</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {badges.map((b) => b.type === 'target' ? (
                    <div key={b.type} className="flex flex-col gap-3 rounded-lg border-[1.5px] border-dashed border-brand bg-tint p-6">
                        <span className="flex h-11 w-11 items-center justify-center rounded-pill bg-surface-raised">{BADGE_ICONS.target}</span>
                        <span>
                            <span className="block text-[14px] font-semibold">{b.title}</span>
                            <span className="block text-sm text-ink-muted">{b.text}</span>
                        </span>
                        <span className="mt-auto h-2 rounded-pill bg-surface-raised" role="img" aria-label={`${b.progress}% of the way`}>
                            <span className="block h-2 rounded-pill bg-brand" style={{ width: `${b.progress}%` }} />
                        </span>
                    </div>
                ) : (
                    <div key={b.type} className="flex flex-col gap-3 rounded-lg bg-surface-raised p-6">
                        <span className="flex h-11 w-11 items-center justify-center rounded-pill bg-tint">{BADGE_ICONS[b.type]}</span>
                        <span>
                            <span className="block text-[14px] font-semibold">{b.title}</span>
                            <span className="block text-sm text-ink-muted">{b.text}</span>
                        </span>
                        <span className={`${cardLabel} mt-auto text-ink-muted`}>Earned {fmtShort(b.earned_on)}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}

function RecentTable({ rows }) {
    const [showAll, setShowAll] = useState(false);
    const visible = showAll ? rows : rows.slice(0, 5);
    return (
        <section aria-labelledby="recentTitle" className="flex flex-col gap-4 rounded-lg bg-surface-raised p-6">
            <div className="flex items-center justify-between gap-3">
                <h2 id="recentTitle" className="text-xl font-medium">Recently completed</h2>
                {rows.length > 5 && (
                    <button type="button" onClick={() => setShowAll((v) => !v)} className="text-sm font-medium hover:underline">
                        {showAll ? 'Show fewer' : `View all ${rows.length}`}
                    </button>
                )}
            </div>
            {rows.length === 0 ? (
                <p className="text-sm text-ink-muted">Nothing completed in this period yet. A goal counts as completed when all its tasks are done.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                        <thead>
                            <tr className="bg-surface-sunk text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                                <th scope="col" className="rounded-l-md px-3 py-3 font-medium">Goal</th>
                                <th scope="col" className="px-3 py-3 font-medium">Project</th>
                                <th scope="col" className="px-3 py-3 font-medium">Deadline</th>
                                <th scope="col" className="px-3 py-3 font-medium">Completed</th>
                                <th scope="col" className="rounded-r-md px-3 py-3 font-medium">Result</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map((r) => {
                                const res = result(r.days_early);
                                return (
                                    <tr key={r.id} className="border-b border-line">
                                        <td className="px-3 py-3.5">
                                            <Link to={`/goals/${r.id}`} className="flex items-center gap-2 font-medium hover:underline">
                                                {r.is_milestone && <span className="h-2.5 w-2.5 shrink-0 rotate-45 bg-ink" aria-label="Milestone" />}
                                                {r.title}
                                            </Link>
                                        </td>
                                        <td className="px-3 py-3.5 text-ink-muted">{r.project.name}</td>
                                        <td className="px-3 py-3.5 tabular-nums">{r.deadline ? fmtShort(r.deadline) : '—'}</td>
                                        <td className="px-3 py-3.5 tabular-nums">{fmtShort(r.completed_on)}</td>
                                        <td className="px-3 py-3.5">
                                            <span className={`inline-block rounded-pill px-3 py-1 text-xs font-semibold ${
                                                res.late ? 'text-red-700 ring-1 ring-sale dark:text-red-300' : 'bg-tint text-ink'
                                            }`}>{res.label}</span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Achievements() {
    const [period, setPeriod] = useState('6months');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const addToast = useToastStore((s) => s.add);

    useEffect(() => {
        setLoading(true);
        api.get('/achievements', { params: { period } })
            .then((res) => setData(res.data.data))
            .catch(() => addToast('Failed to load achievements. Please refresh.'))
            .finally(() => setLoading(false));
    }, [period]);

    return (
        <Layout maxWidth="max-w-7xl">
            <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">
                            {data ? periodLabel(data.from, data.to) : ' '}
                        </p>
                        <h1 className="mt-1 text-[28px] font-semibold leading-10">Completed &amp; achievements</h1>
                    </div>
                    <PeriodSwitch value={period} onChange={setPeriod} />
                </div>

                {loading && !data ? (
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 rounded-lg" />)}
                        </div>
                        <Skeleton className="h-72 rounded-lg" />
                    </div>
                ) : data && (
                    <div className={`flex flex-col gap-5 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
                        <SummaryCards s={data.summary} />
                        <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
                            <CompletionChart chart={data.chart} />
                            <ByProject projects={data.by_project} />
                        </div>
                        <Badges badges={data.badges} />
                        <RecentTable key={period} rows={data.recent} />
                    </div>
                )}
            </div>
        </Layout>
    );
}
