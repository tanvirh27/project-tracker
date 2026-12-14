import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CATEGORIES, swatch } from '../lib/projectOptions';

// ─── Date helpers (ISO yyyy-mm-dd, local time) ────────────────────────────────
const DAY = 86400000;
const parse = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`);
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const fmt = (iso, opts) => parse(iso).toLocaleDateString('en-GB', opts);

// Where a project stands, derived from its status and goals.
export function projectStage(p) {
    const goals = p.goals ?? [];
    if (p.status === 'archived') return 'archived';
    if (p.status === 'completed') return 'completed';
    if (goals.length === 0) return 'not_started';
    if (goals.every((g) => g.status === 'completed')) return 'ready';
    if (p.status === 'on_hold') return 'on_hold';
    return 'in_progress';
}

const STAGE = {
    ready: ['Ready to complete', 'bg-tint font-semibold'],
    not_started: ['Not started', 'bg-surface-sunk text-ink-muted'],
    in_progress: ['In progress', 'bg-tint'],
    on_hold: ['On hold', 'bg-surface-sunk'],
    completed: ['Completed', 'bg-new text-on-badge font-semibold'],
    archived: ['Archived', 'bg-surface-sunk text-ink-muted'],
};

const Icon = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

function Ring({ value, color }) {
    const r = 30, c = 2 * Math.PI * r;
    return (
        <span className="relative h-[76px] w-[76px] shrink-0">
            <svg viewBox="0 0 76 76" className="-rotate-90" aria-hidden="true">
                <circle cx="38" cy="38" r={r} fill="none" strokeWidth="7" className="stroke-tint" />
                <circle cx="38" cy="38" r={r} fill="none" strokeWidth="7" stroke={color} strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-sm font-medium">{value}%</span>
        </span>
    );
}

function Menu({ project, onArchive, onDelete }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (!open) return;
        const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        const esc = (e) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); } };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', esc);
        ref.current?.querySelector('[role=menuitem]')?.focus();
        return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
    }, [open]);

    const item = 'flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left hover:bg-surface-sunk focus:bg-surface-sunk focus:outline-none';
    const run = (fn) => () => { setOpen(false); fn(); };

    return (
        <div ref={ref} className="relative">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
                aria-label={`More actions for ${project.name}`}
                className="flex h-10 w-10 items-center justify-center rounded-pill text-ink-muted hover:bg-surface-sunk hover:text-ink">
                <Icon><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></Icon>
            </button>
            {open && (
                <div role="menu" aria-label={`${project.name} actions`}
                    className="absolute right-0 top-11 z-20 w-48 rounded-md bg-surface-raised p-1.5 shadow-soft ring-1 ring-line">
                    <button role="menuitem" className={item} onClick={run(() => navigate(`/projects/${project.id}/edit`))}>
                        <Icon className="h-4 w-4"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></Icon>Edit project
                    </button>
                    <button role="menuitem" className={item} onClick={run(onArchive)}>
                        <Icon className="h-4 w-4"><path d="M4 7h16v13H4zM2 3h20v4H2zM10 11h4" /></Icon>
                        {project.status === 'archived' ? 'Restore' : 'Archive'}
                    </button>
                    {project.can?.delete && (
                        <button role="menuitem" className={`${item} text-red-700 dark:text-red-300`} onClick={run(onDelete)}>
                            <Icon className="h-4 w-4"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Icon>Delete
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default function ProjectCard({ project, today, onComplete, onArchive, onDelete, busy }) {
    const stage = projectStage(project);
    const [stageLabel, stageCls] = STAGE[stage];
    const value = Math.round(project.progress ?? 0);
    const color = swatch(project.color);
    const category = CATEGORIES.find((c) => c.value === project.category);
    const overdue = (project.goals ?? []).filter((g) => g.status === 'overdue').length;

    const sameYear = project.end_date && project.start_date.slice(0, 4) === project.end_date.slice(0, 4);
    const range = project.end_date
        ? `${fmt(project.start_date, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })} → ${fmt(project.end_date, { day: 'numeric', month: 'short', year: 'numeric' })}`
        : `Started ${fmt(project.start_date, { day: 'numeric', month: 'short', year: 'numeric' })}`;

    let ending = 'No end date';
    if (project.end_date) {
        const left = daysBetween(today, project.end_date);
        const d = fmt(project.end_date, { day: 'numeric', month: 'short' });
        ending = left < 0 ? `Ended ${d}` : left === 0 ? 'Ends today' : left <= 14 ? `${left} ${left === 1 ? 'day' : 'days'} left` : `Ends ${d}`;
    }

    return (
        <article aria-labelledby={`p-${project.id}`} className={`flex flex-col rounded-lg bg-surface-raised p-6 sm:p-7 ${busy ? 'opacity-60' : ''}`}>
            <div className="flex items-start gap-4">
                <Ring value={value} color={color} />
                <div className="min-w-0 flex-1">
                    <h2 id={`p-${project.id}`} className="truncate text-xl font-semibold">
                        <Link to={`/projects/${project.id}`} className="hover:underline">{project.name}</Link>
                    </h2>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-sm">
                        {category && (
                            <span className="flex items-center gap-1.5 rounded-pill bg-surface-sunk px-2.5 py-0.5">
                                <span className="h-2 w-2 rounded-pill" style={{ background: color }} aria-hidden="true" />{category.label}
                            </span>
                        )}
                        <span className={`rounded-pill px-2.5 py-0.5 ${stageCls}`}>{stageLabel}</span>
                        {project.owner && (
                            <span className="rounded-pill bg-tint px-2.5 py-0.5" title={`Shared by ${project.owner.name}`}>
                                {project.can?.edit ? 'Shared' : 'View only'}
                            </span>
                        )}
                        {overdue > 0 && stage === 'in_progress' && (
                            <span className="rounded-pill px-2.5 py-0.5 font-semibold text-red-700 ring-1 ring-sale dark:text-red-300">{overdue} overdue</span>
                        )}
                    </div>
                </div>
                {project.can?.manage && <Menu project={project} onArchive={() => onArchive(project)} onDelete={() => onDelete(project)} />}
            </div>

            <div className="mt-4 min-h-14 flex-1">
                {project.description
                    ? <p className="line-clamp-2 leading-relaxed text-ink-muted">{project.description}</p>
                    : !project.can?.manage
                        ? <p className="text-ink-muted">{project.owner ? `Shared by ${project.owner.name}` : 'No description'}</p>
                    : (
                        <Link to={`/projects/${project.id}/edit`} className="inline-flex items-center gap-2 font-medium text-brand-deep hover:underline">
                            <Icon className="h-4 w-4"><path d="M12 5v14M5 12h14" /></Icon>Add a description
                        </Link>
                    )}
            </div>

            <div className="mt-4 h-1.5 rounded-pill bg-tint" aria-hidden="true">
                <div className="h-1.5 rounded-pill" style={{ width: `${value}%`, background: color === '#f1e6dc' ? '#c9b8a6' : color }} />
            </div>
            <p className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-5 text-sm">
                <span className="flex items-center gap-2 text-ink-muted">
                    <Icon className="h-4 w-4"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>{range}
                </span>
                <span className="font-medium">{ending}</span>
            </p>

            <div className="mt-5 flex gap-3">
                <Link to={`/projects/${project.id}`} className="flex min-h-12 flex-1 items-center justify-center rounded-pill font-medium ring-1 ring-line hover:bg-tint">Open</Link>
                {stage === 'ready' && project.can?.manage && (
                    <button type="button" onClick={() => onComplete(project)} disabled={busy}
                        className="flex min-h-12 flex-[1.2] items-center justify-center gap-2 rounded-pill bg-ink font-semibold text-surface hover:opacity-85 disabled:opacity-50">
                        <Icon><path d="M5 12l5 5L20 7" /></Icon>Mark complete
                    </button>
                )}
                {stage === 'not_started' && project.can?.edit && (
                    <Link to={`/projects/${project.id}?add=goal`}
                        className="flex min-h-12 flex-[1.2] items-center justify-center rounded-pill bg-brand font-semibold text-on-brand hover:opacity-90">
                        Add first goals
                    </Link>
                )}
            </div>
        </article>
    );
}
