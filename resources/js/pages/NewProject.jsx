import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useProjectStore from '../store/projectStore';
import WizardHeader, { WIZARD_STEPS } from '../components/WizardHeader';

import { CATEGORIES, COLORS, PRIORITIES, swatch } from '../lib/projectOptions';

const STEPS = WIZARD_STEPS;

// ─── Date helpers (ISO yyyy-mm-dd strings, local time) ───────────────────────
const DAY = 86400000;
const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const parse = (iso) => (iso ? new Date(`${iso}T00:00:00`) : null);
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const fmt = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    iso ? parse(iso).toLocaleDateString('en-GB', opts) : '';
const fmtShort = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
const addDays = (iso, n) => {
    const d = parse(iso);
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

let keySeq = 0;
const blankGoal = () => ({ key: ++keySeq, title: '', deadline: '', priority: 'medium', is_milestone: false });
const isBlank = (g) => !g.title.trim() && !g.deadline;

// ─── Shared styles ────────────────────────────────────────────────────────────
const labelCls = 'text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
const inputCls =
    'h-12 w-full rounded-md bg-surface-raised px-4 text-base text-ink placeholder-ink-muted outline-none ring-1 ring-line focus:ring-2 focus:ring-focus';
const errorCls = 'mt-1 text-xs text-red-600 dark:text-red-400';

// ─── Icons (thin outline, 1.5px) ─────────────────────────────────────────────
function Icon({ d, className = 'h-[18px] w-[18px]', children }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {d ? <path d={d} /> : children}
        </svg>
    );
}
const ArrowRight = () => <Icon d="M5 12h14M12 5l7 7-7 7" />;
const ArrowLeft = () => <Icon d="M19 12H5M12 19l-7-7 7-7" />;
const Plus = () => <Icon d="M12 5v14M5 12h14" />;
const Calendar = ({ className }) => (
    <Icon className={className ?? 'h-4 w-4'}>
        <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
    </Icon>
);
const Flag = () => (
    <Icon className="h-4 w-4"><path d="M4 22V4M4 4h12l-2 4 2 4H4" /></Icon>
);
const Trash = () => (
    <Icon className="h-4 w-4"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></Icon>
);
const Info = () => (
    <Icon><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></Icon>
);

// ─── Step 1: project details ─────────────────────────────────────────────────
function TimeFrame({ start, end }) {
    if (!start || !end || end < start) {
        return (
            <div className="flex flex-col gap-2 rounded-lg bg-surface-sunk p-6">
                <span className="text-[14px] font-semibold">Time frame</span>
                <p className="text-sm text-ink-muted">Add a target end date to see how long you have.</p>
            </div>
        );
    }

    const total = daysBetween(start, end);
    const weeks = Math.max(1, Math.ceil((total + 1) / 7));
    const segments = Math.min(weeks, 12);
    const elapsed = daysBetween(start, todayIso());
    const currentSeg = elapsed < 0 ? -1 : Math.floor((elapsed / Math.max(total, 1)) * segments);

    return (
        <div className="flex flex-col gap-4 rounded-lg bg-surface-sunk p-6">
            <span className="text-[14px] font-semibold">Time frame</span>
            <div className="flex items-baseline gap-2">
                <span className="font-display text-5xl font-light leading-[44px]">{total}</span>
                <span className="text-sm text-ink-muted">
                    {total === 1 ? 'day' : 'days'} · about {weeks} {weeks === 1 ? 'week' : 'weeks'}
                </span>
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }} aria-hidden="true">
                {Array.from({ length: segments }, (_, i) => (
                    <span key={i} className={`h-6 rounded-[6px] ${
                        i < currentSeg ? 'bg-ink' : i === currentSeg ? 'bg-brand' : 'bg-tint'
                    }`} />
                ))}
            </div>
            <div className="flex justify-between text-xs text-ink-muted">
                <span>{fmtShort(start)}</span>
                {currentSeg >= 0 && currentSeg < segments && <span>You are here</span>}
                <span>{fmtShort(end)}</span>
            </div>
        </div>
    );
}

function DetailsStep({ details, setDetails, errors, onCancel, onContinue }) {
    const set = (key) => (e) => setDetails((d) => ({ ...d, [key]: e.target.value }));
    const category = CATEGORIES.find((c) => c.value === details.category);

    return (
        <main className="mx-auto flex w-full max-w-[1200px] flex-wrap items-start gap-8 px-4 pb-16 pt-12 sm:px-10">
            <form
                noValidate
                onSubmit={(e) => { e.preventDefault(); onContinue(); }}
                className="flex min-w-0 flex-[3_1_520px] flex-col gap-7 rounded-lg bg-surface-raised p-6 sm:p-10"
            >
                <div className="flex flex-col gap-2">
                    <span className={labelCls}>Step 1 of {STEPS.length}</span>
                    <h1 className="text-[28px] font-semibold leading-10">Start a new project</h1>
                    <p className="text-base leading-[23px] text-ink-muted">
                        Give it a name and a time frame. You’ll add goals and deadlines next.
                    </p>
                </div>

                <div className="flex flex-col gap-2">
                    <label htmlFor="pname" className={labelCls}>Project name</label>
                    <input id="pname" type="text" autoFocus value={details.name} onChange={set('name')}
                        placeholder="e.g. Website redesign" className={inputCls} aria-invalid={!!errors.name} />
                    {errors.name && <p className={errorCls}>{errors.name}</p>}
                </div>

                <div className="flex flex-col gap-2">
                    <label htmlFor="pdesc" className={labelCls}>What does done look like?</label>
                    <textarea id="pdesc" rows={3} value={details.description} onChange={set('description')}
                        placeholder="Optional"
                        className={`${inputCls} h-auto resize-y py-3 leading-[23px]`} />
                </div>

                <fieldset className="flex flex-col gap-3">
                    <legend className={`${labelCls} mb-3`}>Category</legend>
                    <div className="flex flex-wrap gap-2">
                        {CATEGORIES.map((c) => {
                            const on = details.category === c.value;
                            return (
                                <button key={c.value} type="button" aria-pressed={on}
                                    onClick={() => setDetails((d) => ({ ...d, category: on ? '' : c.value }))}
                                    className={`min-h-11 rounded-pill px-[18px] text-sm transition-colors ${
                                        on ? 'bg-ink font-medium text-surface ring-1 ring-ink' : 'bg-surface-raised text-ink ring-1 ring-line hover:bg-surface-sunk'
                                    }`}>
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                        <label htmlFor="pstart" className={labelCls}>Start date</label>
                        <input id="pstart" type="date" value={details.start_date} onChange={set('start_date')}
                            className={inputCls} aria-invalid={!!errors.start_date} />
                        {errors.start_date && <p className={errorCls}>{errors.start_date}</p>}
                    </div>
                    <div className="flex flex-col gap-2">
                        <label htmlFor="pend" className={labelCls}>Target end date</label>
                        <input id="pend" type="date" value={details.end_date} min={details.start_date || undefined}
                            onChange={set('end_date')} className={inputCls} aria-invalid={!!errors.end_date} />
                        {errors.end_date && <p className={errorCls}>{errors.end_date}</p>}
                    </div>
                </div>

                <fieldset>
                    <legend className={`${labelCls} mb-3`}>Project colour</legend>
                    <div className="flex flex-wrap gap-3">
                        {COLORS.map((c) => {
                            const on = details.color === c.value;
                            return (
                                <button key={c.value} type="button" aria-label={c.label} aria-pressed={on}
                                    onClick={() => setDetails((d) => ({ ...d, color: c.value }))}
                                    className={`h-11 w-11 rounded-pill border-[3px] border-surface-raised transition-shadow ${
                                        on ? 'ring-2 ring-ink' : 'ring-1 ring-line hover:ring-ink-muted'
                                    }`}
                                    style={{ backgroundColor: c.value }} />
                            );
                        })}
                    </div>
                </fieldset>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
                    <button type="button" onClick={onCancel}
                        className="flex min-h-11 items-center rounded-pill px-[22px] text-[14px] font-medium text-ink ring-1 ring-line hover:bg-surface-sunk">
                        Cancel
                    </button>
                    <button type="submit"
                        className="flex min-h-12 items-center gap-2 rounded-pill bg-ink px-[26px] text-[14px] font-medium text-surface hover:opacity-85">
                        Continue to goals <ArrowRight />
                    </button>
                </div>
            </form>

            <aside aria-label="Preview" className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
                <span className={labelCls}>Preview on your dashboard</span>
                <div className="flex flex-col gap-4 rounded-lg bg-surface-raised p-6 shadow-soft">
                    <div className="flex items-center gap-2.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-pill ring-1 ring-line" style={{ backgroundColor: swatch(details.color) }} />
                        <span className={`min-w-0 flex-1 truncate font-semibold ${details.name ? '' : 'text-ink-muted'}`}>
                            {details.name || 'Untitled project'}
                        </span>
                        {category && <span className="rounded-pill bg-tint px-3 py-1 text-xs font-medium">{category.label}</span>}
                    </div>
                    {details.description && (
                        <p className="line-clamp-3 text-sm leading-[20px] text-ink-muted">{details.description}</p>
                    )}
                    <div className="h-2 rounded-pill bg-tint" />
                    <div className="flex justify-between text-[12px] text-ink-muted">
                        <span>0 goals yet</span>
                        {details.start_date && (
                            <span>{fmtShort(details.start_date)}{details.end_date ? ` → ${fmtShort(details.end_date)}` : ''}</span>
                        )}
                    </div>
                </div>

                <TimeFrame start={details.start_date} end={details.end_date} />

                <div className="flex items-start gap-3.5 px-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-tint text-ink">
                        <Info />
                    </span>
                    <p className="text-sm leading-[20px] text-ink-muted">
                        Goals you add next must fall between the start and end dates. You can change the dates later.
                    </p>
                </div>
            </aside>
        </main>
    );
}

// ─── Step 2: goals & deadlines ───────────────────────────────────────────────
function TimelinePreview({ start, end, goals }) {
    const dated = goals
        .filter((g) => g.deadline && g.deadline >= start)
        .sort((a, b) => (a.deadline < b.deadline ? -1 : 1));
    const last = end || dated.reduce((m, g) => (g.deadline > m ? g.deadline : m), start);
    const total = Math.max(daysBetween(start, last), 1);
    const pos = (iso) => Math.min(97, Math.max(3, (daysBetween(start, iso) / total) * 100));

    const today = todayIso();
    const todayPct = today >= start && today <= last ? (daysBetween(start, today) / total) * 100 : null;
    const ticks = Array.from({ length: 5 }, (_, i) => addDays(start, Math.round((total * i) / 4)));
    const msCount = dated.filter((g) => g.is_milestone).length;

    return (
        <section aria-labelledby="tlTitle" className="flex flex-col gap-5 rounded-lg bg-surface-raised px-6 pb-8 pt-7 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="tlTitle" className="text-xl font-medium">Timeline preview</h2>
                <div className="flex gap-5 text-[12px] text-ink-muted">
                    <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-pill bg-brand" />Goal</span>
                    <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rotate-45 bg-ink" />Milestone</span>
                </div>
            </div>

            <div role="img"
                aria-label={`${dated.length} ${dated.length === 1 ? 'goal' : 'goals'} placed between ${fmt(start)} and ${fmt(last)}, ${msCount} of them ${msCount === 1 ? 'a milestone' : 'milestones'}`}
                className="relative h-[124px]">
                <div className="absolute inset-x-0 top-16 h-2 rounded-pill bg-tint" />
                {todayPct !== null && (
                    <>
                        <div className="absolute top-16 h-2 rounded-pill bg-brand" style={{ left: 0, width: `${todayPct}%` }} />
                        <div className="absolute top-12 h-10 w-0.5 bg-ink" style={{ left: `${todayPct}%` }} />
                        <span className="absolute top-[100px] -translate-x-1/2 text-xs font-semibold" style={{ left: `${todayPct}%` }}>Today</span>
                    </>
                )}
                {dated.map((g, i) => (
                    <div key={g.key} className="absolute flex w-[120px] -translate-x-1/2 flex-col items-center"
                        style={{ left: `${pos(g.deadline)}%`, top: i % 2 ? 22 : 0 }}>
                        <span className="max-w-full truncate text-center text-xs leading-4 text-ink">{g.title || 'Untitled goal'}</span>
                        <span className={`${i % 2 ? 'mt-[18px]' : 'mt-[40px]'} block ${
                            g.is_milestone
                                ? 'h-3.5 w-3.5 rotate-45 bg-ink ring-[3px] ring-surface-raised'
                                : 'h-4 w-4 rounded-pill bg-brand ring-[3px] ring-surface-raised'
                        }`} />
                    </div>
                ))}
            </div>

            <div className="flex justify-between text-xs uppercase tracking-[0.08em] text-ink-muted">
                {ticks.map((t, i) => <span key={i}>{fmtShort(t)}</span>)}
            </div>
        </section>
    );
}

function GoalRow({ goal, index, errors, onChange, onRemove, minDate, maxDate }) {
    const set = (patch) => onChange(goal.key, patch);
    const titleId = `goal-${goal.key}-title`;
    const dateId = `goal-${goal.key}-date`;

    return (
        <div className="flex flex-wrap items-center gap-4 rounded-[20px] bg-surface-raised px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-tint font-display text-[14px]">
                {String(index + 1).padStart(2, '0')}
            </span>

            <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-1">
                <label htmlFor={titleId} className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">Goal</label>
                <input id={titleId} type="text" value={goal.title} placeholder="What will be done?"
                    onChange={(e) => set({ title: e.target.value })} aria-invalid={!!errors?.title}
                    className="h-11 rounded-md bg-surface-raised px-3.5 text-[14px] text-ink placeholder-ink-muted outline-none ring-1 ring-line focus:ring-2 focus:ring-focus" />
                {errors?.title && <p className={errorCls}>{errors.title}</p>}
            </div>

            <div className="flex flex-[0_1_200px] flex-col gap-1">
                <label htmlFor={dateId} className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">Deadline</label>
                <span className="flex h-11 items-center gap-2 rounded-md px-3.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-focus">
                    <span className="text-ink-muted"><Calendar /></span>
                    <input id={dateId} type="date" value={goal.deadline} min={minDate} max={maxDate || undefined}
                        onChange={(e) => set({ deadline: e.target.value })} aria-invalid={!!errors?.deadline}
                        className="w-full min-w-0 bg-transparent text-[14px] text-ink outline-none" />
                </span>
                {errors?.deadline && <p className={errorCls}>{errors.deadline}</p>}
            </div>

            <div role="group" aria-label="Priority" className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">Priority</span>
                <div className="flex gap-0.5 rounded-pill bg-surface-sunk p-[3px]">
                    {PRIORITIES.map((p) => {
                        const on = goal.priority === p.value;
                        return (
                            <button key={p.value} type="button" aria-pressed={on} onClick={() => set({ priority: p.value })}
                                className={`min-h-[38px] rounded-pill px-3.5 text-[12px] transition ${
                                    on ? 'bg-surface-raised font-semibold text-ink shadow-[0_1px_4px_rgba(37,43,55,0.12)]' : 'text-ink-muted hover:text-ink'
                                }`}>
                                {p.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <button type="button" aria-pressed={goal.is_milestone} onClick={() => set({ is_milestone: !goal.is_milestone })}
                className={`flex min-h-11 items-center gap-2 self-end rounded-pill px-4 text-[12px] font-medium transition-colors ${
                    goal.is_milestone ? 'bg-ink text-surface ring-1 ring-ink' : 'bg-surface-raised text-ink ring-1 ring-line hover:bg-surface-sunk'
                }`}>
                <Flag /> Milestone
            </button>

            <button type="button" onClick={() => onRemove(goal.key)}
                aria-label={`Remove ${goal.title || `goal ${index + 1}`}`}
                className="flex h-11 w-11 items-center justify-center self-end rounded-pill bg-surface-raised text-ink-muted ring-1 ring-line hover:text-red-600 dark:hover:text-red-400">
                <Trash />
            </button>
        </div>
    );
}

function GoalsStep({ details, goals, setGoals, goalErrors, formError, submitting, onBack, onSubmit }) {
    const filled = goals.filter((g) => !isBlank(g));
    const msCount = filled.filter((g) => g.is_milestone).length;

    const change = (key, patch) => setGoals((gs) => gs.map((g) => (g.key === key ? { ...g, ...patch } : g)));
    const remove = (key) => setGoals((gs) => gs.filter((g) => g.key !== key));
    const add = () => setGoals((gs) => [...gs, blankGoal()]);

    return (
        <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-8 px-4 pb-16 pt-12 sm:px-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-[1_1_480px] flex-col gap-2">
                    <span className={labelCls}>Step 2 of {STEPS.length} · {details.name}</span>
                    <h1 className="text-[28px] font-semibold leading-10">Set goals with deadlines</h1>
                    <p className="text-base leading-[23px] text-ink-muted">
                        Break the project into goals. Flag the big ones as milestones so they stand out on your timeline.
                    </p>
                </div>
                <div className="flex items-center gap-2.5 rounded-pill bg-tint px-[18px] py-2.5 text-sm">
                    <Calendar />
                    {fmt(details.start_date)}{details.end_date ? ` → ${fmt(details.end_date)}` : ' → open-ended'}
                </div>
            </div>

            {filled.some((g) => g.deadline) && (
                <TimelinePreview start={details.start_date} end={details.end_date} goals={filled} />
            )}

            <section aria-labelledby="glTitle" className="flex flex-col gap-3">
                <h2 id="glTitle" className="text-xl font-medium">
                    Goals <span className="font-normal text-ink-muted">· {filled.length}</span>
                </h2>

                {goals.map((g, i) => (
                    <GoalRow key={g.key} goal={g} index={i} errors={goalErrors[g.key]}
                        onChange={change} onRemove={remove}
                        minDate={details.start_date} maxDate={details.end_date} />
                ))}

                <button type="button" onClick={add}
                    className="flex min-h-16 items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-dashed border-brand text-[14px] font-medium text-ink hover:bg-surface-sunk">
                    <Plus /> {goals.length ? 'Add another goal' : 'Add a goal'}
                </button>
            </section>

            {formError && (
                <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    {formError}
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
                <button type="button" onClick={onBack}
                    className="flex min-h-11 items-center gap-2 rounded-pill bg-surface-raised px-[22px] text-[14px] font-medium text-ink ring-1 ring-line hover:bg-surface-sunk">
                    <ArrowLeft /> Back
                </button>
                <div className="flex flex-wrap items-center gap-4">
                    <span className="text-sm text-ink-muted">
                        {filled.length} {filled.length === 1 ? 'goal' : 'goals'} · {msCount} {msCount === 1 ? 'milestone' : 'milestones'}
                    </span>
                    <button type="button" onClick={onSubmit} disabled={submitting}
                        className="flex min-h-12 items-center gap-2 rounded-pill bg-brand px-[26px] text-[14px] font-semibold text-on-brand hover:opacity-90 disabled:opacity-50">
                        {submitting ? 'Creating…' : 'Create project'} {!submitting && <ArrowRight />}
                    </button>
                </div>
            </div>
        </main>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function NewProject() {
    const navigate = useNavigate();
    const createProject = useProjectStore((s) => s.createProject);

    const [step, setStep] = useState(1);
    const [details, setDetails] = useState({
        name: '', description: '', category: '', start_date: todayIso(), end_date: '', color: COLORS[0].value,
    });
    const [goals, setGoals] = useState(() => [blankGoal()]);
    const [detailErrors, setDetailErrors] = useState({});
    const [goalErrors, setGoalErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    function validateDetails() {
        const e = {};
        if (!details.name.trim()) e.name = 'Give your project a name.';
        if (!details.start_date) e.start_date = 'Choose a start date.';
        if (details.end_date && details.start_date && details.end_date < details.start_date) {
            e.end_date = 'The end date must be on or after the start date.';
        }
        setDetailErrors(e);
        return Object.keys(e).length === 0;
    }

    function validateGoals(list) {
        const e = {};
        list.forEach((g) => {
            const ge = {};
            if (!g.title.trim()) ge.title = 'Add a title.';
            if (!g.deadline) ge.deadline = 'Pick a deadline.';
            else if (g.deadline < details.start_date) ge.deadline = `On or after ${fmt(details.start_date)}.`;
            else if (details.end_date && g.deadline > details.end_date) ge.deadline = `On or before ${fmt(details.end_date)}.`;
            if (Object.keys(ge).length) e[g.key] = ge;
        });
        setGoalErrors(e);
        return Object.keys(e).length === 0;
    }

    function continueToGoals() {
        if (validateDetails()) {
            setStep(2);
            window.scrollTo(0, 0);
        }
    }

    async function submit() {
        setFormError('');
        const list = goals.filter((g) => !isBlank(g));
        if (!validateGoals(list)) return;

        setSubmitting(true);
        try {
            const project = await createProject({
                name: details.name.trim(),
                description: details.description.trim() || null,
                category: details.category || null,
                color: details.color,
                start_date: details.start_date,
                end_date: details.end_date || null,
                goals: list.map(({ title, deadline, priority, is_milestone }) => ({
                    title: title.trim(), deadline, priority, is_milestone,
                })),
            });
            navigate(`/projects/${project.id}/review`);
        } catch (err) {
            const errors = err.response?.status === 422 ? err.response.data.errors ?? {} : null;
            if (!errors) {
                setFormError(err.response?.data?.message ?? 'Failed to create project. Please try again.');
                return;
            }
            // Project-level errors send the user back to step 1.
            const projectFields = ['name', 'description', 'category', 'color', 'start_date', 'end_date'];
            const de = {};
            projectFields.forEach((f) => { if (errors[f]) de[f] = errors[f][0]; });
            if (Object.keys(de).length) {
                setDetailErrors(de);
                setStep(1);
                return;
            }
            // Goal errors are keyed by index in the submitted list: map back to rows.
            const ge = {};
            Object.entries(errors).forEach(([field, msgs]) => {
                const m = field.match(/^goals\.(\d+)\.(\w+)$/);
                if (!m || !list[+m[1]]) return;
                const key = list[+m[1]].key;
                ge[key] = { ...ge[key], [m[2]]: msgs[0] };
            });
            setGoalErrors(ge);
            if (!Object.keys(ge).length) setFormError(err.response.data.message ?? 'Please check the form.');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="min-h-screen bg-surface text-ink">
            <WizardHeader step={step} />
            {step === 1 ? (
                <DetailsStep
                    details={details}
                    setDetails={setDetails}
                    errors={detailErrors}
                    onCancel={() => navigate('/projects')}
                    onContinue={continueToGoals}
                />
            ) : (
                <GoalsStep
                    details={details}
                    goals={goals}
                    setGoals={setGoals}
                    goalErrors={goalErrors}
                    formError={formError}
                    submitting={submitting}
                    onBack={() => setStep(1)}
                    onSubmit={submit}
                />
            )}
        </div>
    );
}
