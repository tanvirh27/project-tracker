import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import useAuthStore from '../store/authStore';
import useToastStore from '../store/toastStore';
import AuthShell, { ArrowRight, FormAlert } from '../components/AuthShell';

const ROLE_TEXT = {
    admin: 'an admin, who can invite people and set access',
    member: 'a member, working on the projects you’re given',
    viewer: 'a viewer, who can see progress',
};

const primary = 'flex min-h-14 items-center justify-center gap-2 rounded-pill bg-brand text-lg font-semibold text-on-brand hover:opacity-90 disabled:opacity-50';
const secondary = 'flex min-h-14 items-center justify-center rounded-pill text-lg font-medium ring-1 ring-line hover:bg-tint';

// Landing page for an invite link: /invite/:token
export default function AcceptInvite() {
    const { token } = useParams();
    const navigate = useNavigate();
    const { user, loading, logout } = useAuthStore();
    const addToast = useToastStore((s) => s.add);
    const [invite, setInvite] = useState(null);
    const [missing, setMissing] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.get(`/invites/${token}`).then(({ data }) => setInvite(data.data)).catch(() => setMissing(true));
    }, [token]);

    async function join() {
        setError(''); setBusy(true);
        try {
            const { data } = await api.post(`/invites/${token}/accept`);
            addToast(`You joined ${data.workspace}.`, 'success');
            navigate('/projects', { replace: true });
        } catch (err) {
            setError(err.response?.data?.message ?? 'Couldn’t join the workspace. Please try again.');
            setBusy(false);
        }
    }

    async function switchAccount() {
        await logout();
        navigate(`/login?next=/invite/${token}`);
    }

    const panel = (
        <h2 className="mt-16 max-w-[560px] font-display text-6xl font-light leading-[1.1] xl:text-7xl">work on goals together</h2>
    );

    let body;
    if (missing) {
        body = (
            <>
                <h1 className="text-[34px] font-bold leading-[40px]">This invite link isn’t valid</h1>
                <p className="mt-3 text-lg text-ink-muted">Check you copied the whole link, or ask the person who invited you to send a new one.</p>
                <Link to="/" className={`${secondary} mt-10`}>Go to the app</Link>
            </>
        );
    } else if (!invite || loading) {
        body = <p className="text-ink-muted" role="status">Loading your invite…</p>;
    } else if (invite.status !== 'pending') {
        body = (
            <>
                <h1 className="text-[34px] font-bold leading-[40px]">{invite.status === 'accepted' ? 'This invite was already used' : 'This invite has expired'}</h1>
                <p className="mt-3 text-lg text-ink-muted">
                    {invite.status === 'accepted'
                        ? <>If you accepted it, sign in as {invite.email} to see {invite.workspace}.</>
                        : <>Invites last 7 days. Ask {invite.invited_by ?? 'the person who invited you'} to send a new one.</>}
                </p>
                <Link to={user ? '/projects' : '/login'} className={`${secondary} mt-10`}>{user ? 'Go to projects' : 'Sign in'}</Link>
            </>
        );
    } else {
        const mismatch = user && user.email.toLowerCase() !== invite.email.toLowerCase();
        body = (
            <>
                <p className="text-sm font-medium uppercase tracking-[0.12em] text-ink-muted">You’re invited</p>
                <h1 className="mt-2 text-[34px] font-bold leading-[40px]">Join {invite.workspace}</h1>
                <p className="mt-3 text-lg text-ink-muted">
                    {invite.invited_by ?? 'Someone'} invited <strong className="text-ink">{invite.email}</strong> as {ROLE_TEXT[invite.role]}.
                </p>
                {invite.projects.length > 0 && (
                    <div className="mt-6 rounded-md bg-surface-raised px-5 py-4">
                        <p className="text-sm font-medium uppercase tracking-[0.12em] text-ink-muted">Projects you’ll see</p>
                        <p className="mt-1 text-lg">{invite.projects.join(', ')}</p>
                    </div>
                )}
                <div className="mt-10 flex flex-col gap-4">
                    <FormAlert>{error}</FormAlert>
                    {!user && (
                        invite.has_account ? (
                            <>
                                <Link to={`/login?next=/invite/${token}`} className={primary}>Sign in to join <ArrowRight /></Link>
                                <Link to={`/register?invite=${token}`} className={secondary}>Create a new account instead</Link>
                            </>
                        ) : (
                            <>
                                <Link to={`/register?invite=${token}`} className={primary}>Create account to join <ArrowRight /></Link>
                                <Link to={`/login?next=/invite/${token}`} className={secondary}>I already have an account</Link>
                            </>
                        )
                    )}
                    {user && !mismatch && (
                        <button type="button" onClick={join} disabled={busy} className={primary}>
                            {busy ? 'Joining…' : <>Join workspace <ArrowRight /></>}
                        </button>
                    )}
                    {mismatch && (
                        <>
                            <FormAlert>You’re signed in as {user.email}, but this invite is for {invite.email}.</FormAlert>
                            <button type="button" onClick={switchAccount} className={primary}>Sign in as {invite.email}</button>
                        </>
                    )}
                </div>
            </>
        );
    }

    return <AuthShell tone="tint" panel={panel}>{body}</AuthShell>;
}
