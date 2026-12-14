import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useProjectStore from '../store/projectStore';
import useToastStore from '../store/toastStore';
import { confirm } from '../store/confirmStore';
import Layout from '../components/Layout';
import ProjectCard, { projectStage } from '../components/ProjectCard';
import { Skeleton } from '../components/Skeleton';
import { CATEGORIES } from '../lib/projectOptions';

const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const FILTERS = [
    { key: 'all', title: 'All projects', hint: 'Everything you’re tracking' },
    { key: 'ready', title: 'Ready to complete', hint: 'All goals achieved' },
    { key: 'not_started', title: 'Not started', hint: 'No goals yet' },
    { key: 'completed', title: 'Completed', hint: 'Marked as finished' },
];

const SORTS = {
    end: ['End date', (a, b) => (a.end_date ?? '9999').localeCompare(b.end_date ?? '9999') || a.name.localeCompare(b.name)],
    name: ['Name', (a, b) => a.name.localeCompare(b.name)],
    progress: ['Progress', (a, b) => (b.progress ?? 0) - (a.progress ?? 0)],
    newest: ['Newest', (a, b) => b.created_at.localeCompare(a.created_at)],
};

const Icon = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Plus = ({ className }) => <Icon className={className}><path d="M12 5v14M5 12h14" /></Icon>;

export default function Projects() {
    const { projects, loading, error, fetchProjects, updateProject, deleteProject, loadNavProjects } = useProjectStore();
    const addToast = useToastStore((s) => s.add);
    const [filter, setFilter] = useState('all');
    const [category, setCategory] = useState('');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('end');
    const [showArchived, setShowArchived] = useState(false);
    const [busy, setBusy] = useState([]);
    const today = todayIso();

    useEffect(() => { fetchProjects(); }, []);
    useEffect(() => { if (error) addToast(error); }, [error]);

    const withStage = useMemo(() => projects.map((p) => ({ ...p, stage: projectStage(p) })), [projects]);
    const live = withStage.filter((p) => p.stage !== 'archived');
    const archived = withStage.filter((p) => p.stage === 'archived');
    const counts = {
        all: live.length,
        ready: live.filter((p) => p.stage === 'ready').length,
        not_started: live.filter((p) => p.stage === 'not_started').length,
        completed: live.filter((p) => p.stage === 'completed').length,
    };
    const ready = live.filter((p) => p.stage === 'ready' && p.can?.manage);
    const usedCategories = CATEGORIES.filter((c) => live.some((p) => p.category === c.value));

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (showArchived ? archived : live)
            .filter((p) => showArchived || filter === 'all' || p.stage === filter)
            .filter((p) => !category || p.category === category)
            .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q))
            .sort(SORTS[sort][1]);
    }, [withStage, filter, category, query, sort, showArchived]);

    const filtered = showArchived || filter !== 'all' || category || query.trim();
    const clear = () => { setFilter('all'); setCategory(''); setQuery(''); setShowArchived(false); };

    async function withBusy(ids, fn) {
        setBusy((b) => [...b, ...ids]);
        try { await fn(); } finally { setBusy((b) => b.filter((id) => !ids.includes(id))); loadNavProjects(); }
    }

    async function complete(p) {
        await withBusy([p.id], async () => {
            try { await updateProject(p.id, { status: 'completed' }); addToast(`“${p.name}” marked complete.`, 'success'); }
            catch { addToast('Couldn’t update the project.'); }
        });
    }

    async function completeAll() {
        const ok = await confirm({
            title: `Mark ${plural(ready.length, 'project')} complete?`,
            message: 'Every goal in them is achieved. You can reopen a project from its edit page.',
            confirmLabel: 'Mark all complete',
        });
        if (!ok) return;
        await withBusy(ready.map((p) => p.id), async () => {
            const results = await Promise.allSettled(ready.map((p) => updateProject(p.id, { status: 'completed' })));
            const failed = results.filter((r) => r.status === 'rejected').length;
            if (failed) addToast(`${plural(failed, 'project')} couldn’t be updated.`);
            else addToast(`${plural(ready.length, 'project')} marked complete.`, 'success');
        });
    }

    async function archive(p) {
        const restoring = p.status === 'archived';
        if (!restoring && !(await confirm({ title: `Archive “${p.name}”?`, message: 'It moves out of your project list but keeps its goals and history. You can restore it any time.', confirmLabel: 'Archive project' }))) return;
        await withBusy([p.id], async () => {
            try { await updateProject(p.id, { status: restoring ? 'active' : 'archived' }); addToast(restoring ? 'Project restored.' : 'Project archived.', 'success'); }
            catch { addToast('Couldn’t update the project.'); }
        });
    }

    async function remove(p) {
        const ok = await confirm({ title: `Delete “${p.name}”?`, message: 'The project, its goals and their tasks will be deleted. This can’t be undone.', confirmLabel: 'Delete project', tone: 'danger' });
        if (!ok) return;
        await withBusy([p.id], async () => {
            try { await deleteProject(p.id); addToast('Project deleted.', 'success'); }
            catch { addToast('Couldn’t delete the project.'); }
        });
    }

    const summary = [
        plural(counts.all, 'project'),
        counts.ready && `${counts.ready} ready to complete`,
        counts.not_started && `${counts.not_started} not started`,
    ].filter(Boolean).join(' · ');

    return (
        <Layout maxWidth="max-w-7xl">
            <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-4xl font-bold">Projects</h1>
                    {!loading && <p className="mt-1 text-lg text-ink-muted">{summary}</p>}
                </div>
                <Link to="/projects/new" className="flex min-h-12 items-center gap-2 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85">
                    <Plus />New project
                </Link>
            </header>

            {loading ? (
                <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-80 rounded-lg" />)}</div>
                </div>
            ) : projects.length === 0 ? (
                <div className="flex flex-col items-center rounded-lg bg-surface-raised px-6 py-20 text-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-pill bg-tint"><Plus className="h-6 w-6" /></span>
                    <h2 className="mt-5 text-2xl font-semibold">Start your first project</h2>
                    <p className="mt-2 max-w-md text-ink-muted">Name it, set the dates, and break it into goals with deadlines.</p>
                    <Link to="/projects/new" className="mt-6 flex min-h-12 items-center rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85">Create a project</Link>
                </div>
            ) : (
                <>
                    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4" role="group" aria-label="Filter by stage">
                        {FILTERS.map((f) => {
                            const on = !showArchived && filter === f.key;
                            return (
                                <button key={f.key} type="button" aria-pressed={on} onClick={() => { setFilter(f.key); setShowArchived(false); }}
                                    className={`flex items-center gap-4 rounded-lg px-5 py-5 text-left sm:px-7 ${on ? 'bg-ink text-surface' : 'bg-surface-raised hover:ring-1 hover:ring-brand'}`}>
                                    <span className="font-display text-5xl font-light">{counts[f.key]}</span>
                                    <span className="min-w-0">
                                        <span className="block font-semibold">{f.title}</span>
                                        <span className={`block text-sm ${on ? 'opacity-75' : 'text-ink-muted'}`}>{f.hint}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {ready.length > 0 && (
                        <section aria-label="Projects ready to complete" className="mb-6 flex flex-wrap items-center gap-5 rounded-lg bg-tint px-6 py-5 sm:px-8">
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-pill bg-surface-raised text-brand-deep">
                                <Icon className="h-6 w-6"><circle cx="12" cy="8" r="5" /><path d="M8.5 12.5L7 21l5-3 5 3-1.5-8.5" /></Icon>
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-lg font-semibold">{ready.length === 1 ? `“${ready[0].name}” has reached 100%` : `${ready.length} projects have reached 100%`}</p>
                                <p className="text-ink-muted">Every goal in {ready.length === 1 ? 'it' : 'them'} is achieved. Mark {ready.length === 1 ? 'it' : 'them'} complete to close {ready.length === 1 ? 'it' : 'them'} out.</p>
                            </div>
                            <button type="button" onClick={ready.length === 1 ? () => complete(ready[0]) : completeAll}
                                className="min-h-12 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85">
                                {ready.length === 1 ? 'Mark complete' : 'Mark all complete'}
                            </button>
                        </section>
                    )}

                    <div className="mb-6 flex flex-wrap items-center gap-3">
                        <label className="relative min-w-[220px] flex-1 sm:max-w-sm">
                            <span className="sr-only">Search projects</span>
                            <Icon className="pointer-events-none absolute left-5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-muted"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Icon>
                            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects"
                                className="h-12 w-full rounded-pill bg-surface-raised pl-12 pr-5 ring-1 ring-line outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-ink" />
                        </label>
                        {usedCategories.length > 0 && (
                            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
                                {[{ value: '', label: 'All' }, ...usedCategories].map((c) => {
                                    const on = category === c.value;
                                    return (
                                        <button key={c.value || 'all'} type="button" aria-pressed={on} onClick={() => setCategory(c.value)}
                                            className={`min-h-12 rounded-pill px-5 ${on ? 'bg-tint font-semibold ring-1 ring-brand' : 'bg-surface-raised ring-1 ring-line hover:bg-tint'}`}>
                                            {c.label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {archived.length > 0 && (
                            <button type="button" aria-pressed={showArchived} onClick={() => setShowArchived((s) => !s)}
                                className={`min-h-12 rounded-pill px-5 ${showArchived ? 'bg-ink text-surface' : 'text-ink-muted ring-1 ring-line hover:bg-tint'}`}>
                                Archived · {archived.length}
                            </button>
                        )}
                        <label className="relative ml-auto">
                            <span className="sr-only">Sort projects</span>
                            <select value={sort} onChange={(e) => setSort(e.target.value)}
                                className="h-12 cursor-pointer appearance-none rounded-pill bg-surface-raised pl-5 pr-11 ring-1 ring-line outline-none focus:ring-2 focus:ring-ink">
                                {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>Sort: {label}</option>)}
                            </select>
                            <Icon className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2"><path d="M6 9l6 6 6-6" /></Icon>
                        </label>
                    </div>

                    {visible.length === 0 ? (
                        <div className="flex flex-col items-center rounded-lg bg-surface-raised px-6 py-14 text-center">
                            <p className="text-lg font-semibold">No projects match</p>
                            <p className="mt-1 text-ink-muted">Try a different search or filter.</p>
                            <button type="button" onClick={clear} className="mt-5 min-h-12 rounded-pill px-6 font-medium ring-1 ring-line hover:bg-tint">Clear filters</button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                            {visible.map((p) => (
                                <ProjectCard key={p.id} project={p} today={today} busy={busy.includes(p.id)}
                                    onComplete={complete} onArchive={archive} onDelete={remove} />
                            ))}
                            {!filtered && (
                                <Link to="/projects/new"
                                    className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-brand text-lg font-medium hover:bg-surface-raised">
                                    <span className="flex h-16 w-16 items-center justify-center rounded-pill bg-tint"><Plus className="h-6 w-6" /></span>
                                    Start a new project
                                </Link>
                            )}
                        </div>
                    )}
                </>
            )}
        </Layout>
    );
}
