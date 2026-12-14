import React from 'react';
import { Link } from 'react-router-dom';

export const WIZARD_STEPS = ['Project details', 'Goals & deadlines', 'Review'];

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };

/** Header for the project creation flow: wordmark, step indicator, close. */
export default function WizardHeader({ step, closeTo = '/projects', closeLabel = 'Close and return to projects' }) {
    return (
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-4 py-5 sm:px-10">
            <Link to="/" className="flex items-center gap-3 text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-pill bg-brand text-on-brand">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
                        <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" />
                    </svg>
                </span>
                <span className="font-display text-[19px] font-light lowercase">project tracker</span>
            </Link>

            <ol aria-label="Steps" className="flex flex-wrap items-center gap-3 text-sm">
                {WIZARD_STEPS.map((label, i) => {
                    const n = i + 1;
                    const current = n === step;
                    const done = n < step;
                    return (
                        <React.Fragment key={label}>
                            {i > 0 && <li aria-hidden="true" className="h-px w-8 bg-ink-muted/50" />}
                            <li aria-current={current ? 'step' : undefined}
                                className={`flex items-center gap-2 ${current ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-ink-muted'}`}>
                                <span className={`flex h-7 w-7 items-center justify-center rounded-pill text-[12px] ${
                                    current ? 'bg-ink text-surface' : done ? 'bg-brand text-on-brand' : 'bg-tint text-ink'
                                }`}>
                                    {done ? (
                                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2}>
                                            <path d="M5 12l5 5L20 7" />
                                        </svg>
                                    ) : String(n).padStart(2, '0')}
                                </span>
                                {label}
                                {done && <span className="sr-only">(completed)</span>}
                            </li>
                        </React.Fragment>
                    );
                })}
            </ol>

            <Link to={closeTo} aria-label={closeLabel}
                className="flex h-11 w-11 items-center justify-center rounded-pill bg-surface-raised text-ink ring-1 ring-line hover:bg-tint">
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true" {...stroke}><path d="M18 6 6 18M6 6l12 12" /></svg>
            </Link>
        </header>
    );
}
