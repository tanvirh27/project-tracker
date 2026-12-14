import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import AuthShell, { ArrowRight, FormAlert, PasswordInput, Svg, inputCls, labelCls } from '../components/AuthShell';

// Illustrative preview of the product on the brand panel (decorative, not real data).
function PreviewCards() {
    return (
        <div aria-hidden="true" className="mt-auto flex max-w-[560px] flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-[24px] bg-[#ffffff] p-6 text-[#252b37]">
                <span className="flex items-center gap-3 text-lg font-semibold">
                    <span className="h-3 w-3 rounded-pill bg-[#d1a985]" />
                    <span className="flex-1">Website redesign</span>
                    <span className="font-display text-2xl font-normal">68%</span>
                </span>
                <span className="h-2 rounded-pill bg-[#f1e6dc]"><span className="block h-2 w-[68%] rounded-pill bg-[#d1a985]" /></span>
                <span className="flex justify-between text-sm text-[#5f646d]"><span>13 of 19 goals done</span><span>Ends 22 Jan</span></span>
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-4 rounded-[20px] bg-[#3d4452] px-5 py-4">
                    <span className="h-3.5 w-3.5 shrink-0 rotate-45 bg-[#d1a985]" />
                    <span><span className="block font-semibold">Beta handoff</span><span className="block text-sm text-[#c9c5bf]">in 5 days</span></span>
                </div>
                <div className="flex items-center gap-4 rounded-[20px] bg-[#d1a985] px-5 py-4 text-[#252b37]">
                    <Svg className="h-5 w-5 shrink-0"><path d="M5 12l5 5L20 7" /></Svg>
                    <span><span className="block font-semibold">14 completed</span><span className="block text-sm">this month</span></span>
                </div>
            </div>
        </div>
    );
}

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(true);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const login = useAuthStore((s) => s.login);
    const navigate = useNavigate();
    const [params] = useSearchParams();
    // Only follow same-site paths, never "//other.site".
    const next = /^\/(?!\/)/.test(params.get('next') ?? '') ? params.get('next') : '/';
    const invite = next.match(/^\/invite\/([^/?#]+)/)?.[1];

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            await login(email, password, remember);
            navigate(next, { replace: true });
        } catch (err) {
            setError(err.response?.status === 401
                ? 'That email and password don’t match. Please try again.'
                : err.response?.data?.message ?? 'Sign in failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    }

    const panel = (
        <>
            <h2 className="mt-16 max-w-[560px] font-display text-6xl font-light leading-[1.1] xl:text-7xl">every goal, right on time</h2>
            <p className="mt-8 max-w-[520px] text-lg leading-8 text-[#c9c5bf]">
                Plan projects, set deadlines and see what’s due — and what you’ve achieved — at a glance.
            </p>
            <PreviewCards />
        </>
    );

    return (
        <AuthShell tone="dark" panel={panel}>
            <h1 className="text-[34px] font-bold leading-[40px]">Welcome back</h1>
            <p className="mt-2 text-lg text-ink-muted">Sign in to pick up where you left off.</p>

            <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-6">
                <FormAlert>{error}</FormAlert>

                <div>
                    <label htmlFor="email" className={labelCls}>Email</label>
                    <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                        autoComplete="email" placeholder="you@example.com" className={inputCls} aria-invalid={!!error || undefined} />
                </div>

                <div>
                    <label htmlFor="password" className={labelCls}>Password</label>
                    <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password" placeholder="Your password" invalid={!!error} />
                </div>

                <label className="flex w-fit cursor-pointer items-center gap-3 text-base">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                        className="h-5 w-5 cursor-pointer rounded-[4px] accent-[var(--ink)]" />
                    Keep me signed in
                </label>

                <button type="submit" disabled={submitting}
                    className="flex min-h-14 items-center justify-center gap-2 rounded-pill bg-ink text-lg font-semibold text-surface hover:opacity-85 disabled:opacity-50">
                    {submitting ? 'Signing in…' : <>Sign in <ArrowRight /></>}
                </button>

                <p className="text-center text-base text-ink-muted">
                    New here?{' '}
                    <Link to={invite ? `/register?invite=${invite}` : '/register'} className="font-semibold text-ink underline underline-offset-4 hover:text-brand-deep">Create an account</Link>
                </p>
            </form>
        </AuthShell>
    );
}
