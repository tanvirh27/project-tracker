import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useToastStore from '../store/toastStore';
import useAuthStore from '../store/authStore';
import AuthShell, { ArrowRight, FieldError, FormAlert, PasswordInput, inputCls, labelCls } from '../components/AuthShell';

const STEPS = [
    ['Create a project', 'Name it, pick dates and a colour'],
    ['Set goals with deadlines', 'Flag the big ones as milestones'],
    ['See what’s due and what’s done', 'Deadlines, progress and achievements'],
];

// The server only requires 8+ characters; the other checks are guidance.
const RULES = [
    { test: (p) => p.length >= 8, hint: 'Use at least 8 characters' },
    { test: (p) => /[A-Z]/.test(p) && /[a-z]/.test(p), hint: 'Add an uppercase letter' },
    { test: (p) => /\d/.test(p), hint: 'Add a number' },
    { test: (p) => /[^A-Za-z0-9]/.test(p), hint: 'Add a symbol' },
];
const STRENGTH = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];

function Strength({ password }) {
    if (!password) return <p id="pw-help" className="mt-2 text-sm text-ink-muted">At least 8 characters.</p>;
    const passed = RULES.filter((r) => r.test(password)).length;
    const score = password.length < 8 ? 0 : passed;
    const next = RULES.find((r) => !r.test(password));
    return (
        <div className="mt-3">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((i) => (
                    <span key={i} className={`h-1.5 rounded-pill ${i <= score ? 'bg-brand' : 'bg-line'}`} />
                ))}
            </div>
            <p id="pw-help" className="mt-2 flex justify-between gap-3 text-sm" aria-live="polite">
                <span className="text-ink-muted">{next ? next.hint : 'Looks good'}</span>
                <span className="font-semibold">{STRENGTH[score]}</span>
            </p>
        </div>
    );
}

export default function Register() {
    const [form, setForm] = useState({ name: '', email: '', password: '' });
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const register = useAuthStore((s) => s.register);
    const navigate = useNavigate();
    const addToast = useToastStore((s) => s.add);
    const [params] = useSearchParams();
    const inviteToken = params.get('invite');
    const [invite, setInvite] = useState(null);

    // Arriving from an invite: show whose workspace it is and lock the email to the invited address.
    useEffect(() => {
        if (!inviteToken) return;
        api.get(`/invites/${inviteToken}`).then(({ data }) => {
            if (data.data.status !== 'pending') return;
            setInvite(data.data);
            setForm((f) => ({ ...f, email: data.data.email }));
        }).catch(() => {});
    }, [inviteToken]);

    const field = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });

    async function handleSubmit(e) {
        e.preventDefault();
        setErrors({});
        if (form.password.length < 8) {
            setErrors({ password: ['Use at least 8 characters.'] });
            return;
        }
        setSubmitting(true);
        try {
            // No separate confirm field: the eye toggle lets people check what they typed.
            const joined = await register(form.name, form.email, form.password, form.password, invite ? inviteToken : null);
            if (joined) addToast(`You joined ${joined}.`, 'success');
            navigate(joined ? '/projects' : '/');
        } catch (err) {
            if (err.response?.status === 422) setErrors(err.response.data.errors ?? {});
            else setErrors({ general: err.response?.data?.message ?? 'Registration failed. Please try again.' });
        } finally {
            setSubmitting(false);
        }
    }

    const panel = (
        <>
            <h2 className="mt-16 max-w-[560px] font-display text-6xl font-light leading-[1.1] xl:text-7xl">from first goal to finish line</h2>
            <ol className="mt-auto flex max-w-[560px] flex-col gap-4">
                {STEPS.map(([title, text], i) => (
                    <li key={title} className="flex items-center gap-5 rounded-[24px] bg-surface-raised px-6 py-5">
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-pill bg-tint font-display text-xl">
                            {String(i + 1).padStart(2, '0')}
                        </span>
                        <span>
                            <span className="block text-lg font-semibold">{title}</span>
                            <span className="block text-ink-muted">{text}</span>
                        </span>
                    </li>
                ))}
            </ol>
        </>
    );

    return (
        <AuthShell tone="tint" panel={panel}>
            <h1 className="text-[34px] font-bold leading-[40px]">Create your account</h1>
            <p className="mt-2 text-lg text-ink-muted">
                {invite ? <>{invite.invited_by} invited you to <strong className="text-ink">{invite.workspace}</strong>. Create an account to join.</> : 'Set up takes about a minute.'}
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-10 flex flex-col gap-6">
                <FormAlert>{errors.general}</FormAlert>

                <div>
                    <label htmlFor="name" className={labelCls}>Full name</label>
                    <input id="name" type="text" {...field('name')} required autoComplete="name" placeholder="Your name"
                        className={inputCls} aria-invalid={!!errors.name || undefined} />
                    <FieldError>{errors.name?.[0]}</FieldError>
                </div>

                <div>
                    <label htmlFor="email" className={labelCls}>Email</label>
                    <input id="email" type="email" {...field('email')} required autoComplete="email" placeholder="you@example.com"
                        readOnly={!!invite} aria-describedby={invite ? 'email-locked' : undefined}
                        className={`${inputCls} read-only:bg-surface-sunk`} aria-invalid={!!errors.email || undefined} />
                    {invite && <p id="email-locked" className="mt-2 text-sm text-ink-muted">The invite was sent to this address.</p>}
                    <FieldError>{errors.email?.[0]}</FieldError>
                </div>

                <div>
                    <label htmlFor="password" className={labelCls}>Password</label>
                    <PasswordInput id="password" {...field('password')} autoComplete="new-password"
                        invalid={!!errors.password} describedBy="pw-help" />
                    <Strength password={form.password} />
                    <FieldError>{errors.password?.[0]}</FieldError>
                </div>

                <button type="submit" disabled={submitting}
                    className="flex min-h-14 items-center justify-center gap-2 rounded-pill bg-brand text-lg font-semibold text-on-brand hover:opacity-90 disabled:opacity-50">
                    {submitting ? 'Creating account…' : <>Create account <ArrowRight /></>}
                </button>

                <p className="text-center text-base text-ink-muted">
                    Already have an account?{' '}
                    <Link to={invite ? `/login?next=/invite/${inviteToken}` : '/login'} className="font-semibold text-ink underline underline-offset-4 hover:text-brand-deep">Sign in</Link>
                </p>
            </form>
        </AuthShell>
    );
}
