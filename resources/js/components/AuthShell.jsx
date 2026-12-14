import React, { useState } from 'react';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
export const Svg = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" {...stroke}>{children}</svg>
);
export const ArrowRight = () => <Svg><path d="M5 12h14M12 5l7 7-7 7" /></Svg>;

export function Wordmark({ light = false }) {
    return (
        <span className={`flex items-center gap-3 ${light ? 'text-[#faf8f5]' : 'text-ink'}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-brand text-on-brand">
                <Svg className="h-6 w-6"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Svg>
            </span>
            <span className="font-display text-[23px] font-light lowercase">project tracker</span>
        </span>
    );
}

/**
 * Two-panel auth layout: a brand panel (left, hidden on small screens) and the form (right).
 * `tone` "dark" uses a fixed charcoal panel; "tint" follows the theme's pale tan.
 */
export default function AuthShell({ tone = 'tint', panel, children }) {
    const dark = tone === 'dark';
    return (
        <div className="flex min-h-screen bg-surface p-3 text-ink sm:p-5">
            <aside className={`hidden w-1/2 max-w-[760px] flex-col rounded-[28px] p-10 lg:flex xl:p-14 ${
                dark ? 'bg-[#252b37] text-[#faf8f5]' : 'bg-tint text-ink'
            }`}>
                <Wordmark light={dark} />
                {panel}
            </aside>

            <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
                <div className="mb-10 lg:hidden"><Wordmark /></div>
                <div className="w-full max-w-[440px]">{children}</div>
            </main>
        </div>
    );
}

// ─── Form bits shared by sign in / register ──────────────────────────────────
export const labelCls = 'mb-2 block text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
export const inputCls =
    'h-14 w-full rounded-md bg-surface-raised px-5 text-base text-ink placeholder-ink-muted outline-none ring-1 ring-line focus:ring-2 focus:ring-focus aria-[invalid=true]:ring-sale';

export function FieldError({ children }) {
    return children ? <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{children}</p> : null;
}

export function PasswordInput({ id, value, onChange, autoComplete, placeholder, invalid, describedBy }) {
    const [show, setShow] = useState(false);
    return (
        <div className="relative">
            <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange} required
                autoComplete={autoComplete} placeholder={placeholder} aria-invalid={invalid || undefined}
                aria-describedby={describedBy} className={`${inputCls} pr-14`} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-pill text-ink-muted hover:text-ink">
                {show
                    ? <Svg><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.9M6.6 6.6A17.6 17.6 0 0 0 2.5 12S6 19 12 19a9.6 9.6 0 0 0 5.4-1.6" /></Svg>
                    : <Svg><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></Svg>}
            </button>
        </div>
    );
}

export function FormAlert({ children }) {
    return children ? (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{children}</p>
    ) : null;
}
