import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import Layout from '../components/Layout';
import { Skeleton } from '../components/Skeleton';
import useAuthStore from '../store/authStore';
import useThemeStore from '../store/themeStore';
import useToastStore from '../store/toastStore';
import { confirm } from '../store/confirmStore';
import { swatch } from '../lib/projectOptions';

// ─── Shared bits ──────────────────────────────────────────────────────────────
const labelCls = 'mb-2 block text-xs font-medium uppercase tracking-[0.12em] text-ink-muted';
const inputCls = 'h-12 w-full rounded-md bg-surface-raised px-4 text-base text-ink placeholder:text-ink-muted ring-1 ring-line outline-none focus:ring-2 focus:ring-ink aria-[invalid=true]:ring-sale';
const cardCls = 'rounded-lg bg-surface-raised p-6 sm:p-8';
const primaryBtn = 'flex min-h-12 items-center justify-center gap-2 rounded-pill bg-ink px-6 font-semibold text-surface hover:opacity-85 disabled:opacity-50';
const secondaryBtn = 'flex min-h-12 items-center justify-center gap-2 rounded-pill px-6 font-medium ring-1 ring-line hover:bg-tint disabled:opacity-50';

const Icon = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const FieldError = ({ children }) => (children ? <p className="mt-1.5 text-sm text-red-700 dark:text-red-300">{children}</p> : null);
const firstError = (err) => Object.fromEntries(Object.entries(err.response?.data?.errors ?? {}).map(([k, v]) => [k, v[0]]));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const ROLE_LABEL = { owner: 'Owner', admin: 'Admin', member: 'Member', viewer: 'Viewer' };
const ROLE_HINT = {
    admin: 'Admins can invite people and set access, and can edit project details on projects they can edit.',
    member: 'Members work only on the projects you choose below.',
    viewer: 'Viewers can see progress on the projects you choose, but can’t change anything.',
};

function initials(name = '') {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

function Avatar({ name, dark, pending, className = 'h-12 w-12' }) {
    return (
        <span className={`flex shrink-0 items-center justify-center rounded-pill text-sm font-semibold ${className} ${
            pending ? 'border-2 border-dashed border-brand bg-surface-raised' : dark ? 'bg-ink text-surface' : 'bg-tint ring-1 ring-line'}`}>
            {initials(name)}
        </span>
    );
}

function Segmented({ label, options, value, onChange, disabled }) {
    return (
        <div role="radiogroup" aria-label={label} className="flex rounded-pill bg-surface-sunk p-1">
            {options.map((o) => {
                const on = value === o.value;
                return (
                    <button key={o.value} type="button" role="radio" aria-checked={on} disabled={disabled || o.disabled}
                        onClick={() => onChange(o.value)} title={o.title}
                        className={`min-h-10 flex-1 whitespace-nowrap rounded-pill px-4 text-sm disabled:cursor-not-allowed ${
                            on ? 'bg-ink font-semibold text-surface' : 'hover:bg-tint disabled:opacity-40 disabled:hover:bg-transparent'}`}>
                        {o.label}
                    </button>
                );
            })}
        </div>
    );
}

async function copy(text, addToast) {
    try { await navigator.clipboard.writeText(text); addToast('Invite link copied.', 'success'); }
    catch { window.prompt('Copy this invite link:', text); }
}

// ─── Profile ──────────────────────────────────────────────────────────────────
function ProfileTab() {
    const { user, setUser } = useAuthStore();
    const { dark, toggle } = useThemeStore();
    const addToast = useToastStore((s) => s.add);
    const [profile, setProfile] = useState({ name: user?.name ?? '', email: user?.email ?? '' });
    const [pw, setPw] = useState({ current_password: '', password: '', password_confirmation: '' });
    const [errors, setErrors] = useState({});
    const [pwErrors, setPwErrors] = useState({});
    const [busy, setBusy] = useState('');

    async function saveProfile(e) {
        e.preventDefault();
        setErrors({}); setBusy('profile');
        try {
            const { data } = await api.put('/user/profile', profile);
            setUser(data);
            addToast('Profile saved.', 'success');
        } catch (err) {
            if (err.response?.status === 422) setErrors(firstError(err)); else addToast('Couldn’t save your profile.');
        } finally { setBusy(''); }
    }

    async function savePassword(e) {
        e.preventDefault();
        setPwErrors({}); setBusy('password');
        try {
            await api.put('/user/password', pw);
            setPw({ current_password: '', password: '', password_confirmation: '' });
            addToast('Password changed.', 'success');
        } catch (err) {
            if (err.response?.status === 422) setPwErrors(firstError(err));
            else addToast(err.response?.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'Couldn’t change your password.');
        } finally { setBusy(''); }
    }

    const dirty = profile.name !== user?.name || profile.email !== user?.email;

    return (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <form onSubmit={saveProfile} className={cardCls} aria-labelledby="profileTitle">
                <div className="mb-6 flex items-center gap-4">
                    <Avatar name={user?.name} dark className="h-14 w-14 text-lg" />
                    <h2 id="profileTitle" className="text-2xl font-medium">Your profile</h2>
                </div>
                <div className="flex flex-col gap-5">
                    <div>
                        <label htmlFor="pf-name" className={labelCls}>Full name</label>
                        <input id="pf-name" className={inputCls} value={profile.name} required autoComplete="name"
                            onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} aria-invalid={!!errors.name || undefined} />
                        <FieldError>{errors.name}</FieldError>
                    </div>
                    <div>
                        <label htmlFor="pf-email" className={labelCls}>Email</label>
                        <input id="pf-email" type="email" className={inputCls} value={profile.email} required autoComplete="email"
                            onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} aria-invalid={!!errors.email || undefined} />
                        <FieldError>{errors.email}</FieldError>
                    </div>
                    <button type="submit" disabled={!dirty || busy === 'profile'} className={`${primaryBtn} self-start`}>
                        {busy === 'profile' ? 'Saving…' : 'Save profile'}
                    </button>
                </div>
            </form>

            <div className="flex flex-col gap-6">
                <form onSubmit={savePassword} className={cardCls} aria-labelledby="pwTitle">
                    <h2 id="pwTitle" className="mb-6 text-2xl font-medium">Change password</h2>
                    <div className="flex flex-col gap-5">
                        {[['current_password', 'Current password', 'current-password'], ['password', 'New password', 'new-password'], ['password_confirmation', 'Repeat new password', 'new-password']].map(([key, label, auto]) => (
                            <div key={key}>
                                <label htmlFor={`pw-${key}`} className={labelCls}>{label}</label>
                                <input id={`pw-${key}`} type="password" className={inputCls} value={pw[key]} autoComplete={auto} required
                                    onChange={(e) => setPw((p) => ({ ...p, [key]: e.target.value }))} aria-invalid={!!pwErrors[key] || undefined} />
                                <FieldError>{pwErrors[key]}</FieldError>
                            </div>
                        ))}
                        <button type="submit" disabled={busy === 'password' || !pw.current_password || !pw.password} className={`${primaryBtn} self-start`}>
                            {busy === 'password' ? 'Changing…' : 'Change password'}
                        </button>
                    </div>
                </form>

                <section className={cardCls} aria-labelledby="appearanceTitle">
                    <h2 id="appearanceTitle" className="mb-4 text-2xl font-medium">Appearance</h2>
                    <Segmented label="Theme" value={dark ? 'dark' : 'light'} onChange={(v) => { if ((v === 'dark') !== dark) toggle(); }}
                        options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
                </section>
            </div>
        </div>
    );
}

// ─── Workspace ────────────────────────────────────────────────────────────────
function WorkspaceTab({ workspaces, reload }) {
    const addToast = useToastStore((s) => s.add);
    const own = workspaces.find((w) => w.role === 'owner');
    const joined = workspaces.filter((w) => w.role !== 'owner');
    const [name, setName] = useState(own?.name ?? '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => { setName(own?.name ?? ''); }, [own?.name]);

    async function save(e) {
        e.preventDefault();
        setError(''); setBusy(true);
        try { await api.put(`/workspaces/${own.id}`, { name }); await reload(); addToast('Workspace renamed.', 'success'); }
        catch (err) { setError(firstError(err).name ?? 'Couldn’t rename the workspace.'); }
        finally { setBusy(false); }
    }

    async function leave(w) {
        const ok = await confirm({ title: `Leave ${w.name}?`, message: `You’ll lose access to ${w.owner.name}’s projects until they invite you again.`, confirmLabel: 'Leave workspace', tone: 'danger' });
        if (!ok) return;
        try { await api.delete(`/workspaces/${w.id}/leave`); await reload(); addToast(`You left ${w.name}.`, 'success'); }
        catch { addToast('Couldn’t leave the workspace.'); }
    }

    return (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {own && (
                <form onSubmit={save} className={cardCls} aria-labelledby="wsTitle">
                    <h2 id="wsTitle" className="text-2xl font-medium">Your workspace</h2>
                    <p className="mt-1 text-ink-muted">Every project you create lives here. People you invite see the name in their invite.</p>
                    <div className="mt-6">
                        <label htmlFor="ws-name" className={labelCls}>Workspace name</label>
                        <input id="ws-name" className={inputCls} value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} aria-invalid={!!error || undefined} />
                        <FieldError>{error}</FieldError>
                    </div>
                    <button type="submit" disabled={busy || !name.trim() || name === own.name} className={`${primaryBtn} mt-5`}>{busy ? 'Saving…' : 'Save name'}</button>
                </form>
            )}
            <section className={cardCls} aria-labelledby="joinedTitle">
                <h2 id="joinedTitle" className="text-2xl font-medium">Workspaces you’ve joined</h2>
                {joined.length === 0 ? (
                    <p className="mt-2 text-ink-muted">None yet. When someone invites you to their workspace, it shows up here.</p>
                ) : (
                    <ul className="mt-4">
                        {joined.map((w) => (
                            <li key={w.id} className="flex items-center gap-4 border-t border-line py-4">
                                <Avatar name={w.owner.name} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-semibold">{w.name}</span>
                                    <span className="block text-sm text-ink-muted">{ROLE_LABEL[w.role]} · owned by {w.owner.name}</span>
                                </span>
                                <button type="button" onClick={() => leave(w)} className="min-h-10 rounded-pill px-4 text-sm font-semibold text-red-700 ring-1 ring-line hover:ring-sale dark:text-red-300">Leave</button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

// ─── People & access ──────────────────────────────────────────────────────────
function InviteCard({ workspaceId, yourRole, projects, onInvited }) {
    const addToast = useToastStore((s) => s.add);
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('member');
    const [picked, setPicked] = useState([]);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(null); // { email, url, emailed }

    const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    const pickedNames = projects.filter((p) => picked.includes(p.id)).map((p) => p.name);

    async function submit(e) {
        e.preventDefault();
        setErrors({}); setBusy(true);
        try {
            const { data } = await api.post(`/workspaces/${workspaceId}/invitations`, {
                email, role, projects: picked.map((id) => ({ id, access: role === 'viewer' ? 'view' : 'edit' })),
            });
            setSent({ email: data.data.email, url: data.invite_url, emailed: data.emailed });
            setEmail(''); setPicked([]);
            onInvited();
        } catch (err) {
            if (err.response?.status === 422) setErrors(firstError(err));
            else addToast(err.response?.status === 429 ? 'You’ve sent a lot of invites. Wait a minute and try again.' : err.response?.data?.message ?? 'Couldn’t send the invite.');
        } finally { setBusy(false); }
    }

    return (
        <form onSubmit={submit} noValidate className={`${cardCls} mb-6`} aria-labelledby="inviteTitle">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="inviteTitle" className="text-2xl font-medium">Invite people</h2>
                <p className="text-ink-muted">They’ll get an email with a link to join</p>
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
                <div>
                    <label htmlFor="inv-email" className={labelCls}>Email</label>
                    <input id="inv-email" type="email" className={inputCls} value={email} placeholder="name@company.com" required
                        onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email || undefined} aria-describedby="inv-role-hint" />
                    <FieldError>{errors.email}</FieldError>
                </div>
                <div>
                    <span className={labelCls} id="inv-role-label">Workspace role</span>
                    <Segmented label="Workspace role" value={role} onChange={setRole} options={[
                        { value: 'admin', label: 'Admin', disabled: yourRole !== 'owner', title: yourRole !== 'owner' ? 'Only the owner can invite admins' : undefined },
                        { value: 'member', label: 'Member' },
                        { value: 'viewer', label: 'Viewer' },
                    ]} />
                </div>
            </div>
            <p id="inv-role-hint" className="mt-3 text-sm text-ink-muted">{ROLE_HINT[role]}</p>

            <fieldset className="mt-6">
                <legend className={labelCls}>Give access to</legend>
                {projects.length === 0 ? (
                    <p className="text-ink-muted">You don’t have any projects yet. They can still join, and you can give access later.</p>
                ) : (
                    <div className="flex flex-wrap gap-2.5">
                        {projects.map((p) => {
                            const on = picked.includes(p.id);
                            return (
                                <button key={p.id} type="button" aria-pressed={on} onClick={() => toggle(p.id)}
                                    className={`flex min-h-12 items-center gap-3 rounded-pill px-4 ${on ? 'bg-tint font-semibold ring-1 ring-brand' : 'ring-1 ring-line hover:bg-surface-sunk'}`}>
                                    <span className={`flex h-6 w-6 items-center justify-center rounded-pill ${on ? 'bg-ink text-surface' : 'ring-1 ring-ink-muted'}`}>
                                        {on && <Icon className="h-3.5 w-3.5"><path d="M5 12l5 5L20 7" /></Icon>}
                                    </span>
                                    <span className="h-2 w-2 rounded-pill" style={{ background: swatch(p.color) }} aria-hidden="true" />
                                    {p.name}
                                </button>
                            );
                        })}
                    </div>
                )}
                <FieldError>{errors.projects}</FieldError>
            </fieldset>

            {sent && (
                <div role="status" className="mt-6 flex flex-wrap items-center gap-3 rounded-md bg-surface-sunk px-5 py-4">
                    <Icon className="h-5 w-5 text-brand-deep"><path d="M4 6h16v12H4zM4 7l8 6 8-6" /></Icon>
                    <p className="min-w-0 flex-1">
                        {sent.emailed ? <>Invite sent to <strong>{sent.email}</strong>.</> : <>Couldn’t email <strong>{sent.email}</strong> — share the link yourself.</>}
                        {' '}The link works for 7 days.
                    </p>
                    <button type="button" onClick={() => copy(sent.url, addToast)} className="min-h-10 rounded-pill bg-surface-raised px-4 text-sm font-semibold ring-1 ring-line hover:bg-tint">Copy invite link</button>
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
                <p className="text-ink-muted">
                    {pickedNames.length ? `Access to ${plural(pickedNames.length, 'project')}: ${pickedNames.join(', ')}` : 'No projects selected yet'}
                </p>
                <button type="submit" disabled={busy || !email.trim()} className={primaryBtn}>
                    <Icon><path d="M4 6h16v12H4zM4 7l8 6 8-6" /></Icon>{busy ? 'Sending…' : 'Send invite'}
                </button>
            </div>
        </form>
    );
}

function ProjectDots({ projects, all, colors }) {
    const shown = projects.slice(0, 4);
    return (
        <span className="flex items-center gap-2">
            <span className="flex -space-x-0.5" aria-hidden="true">
                {shown.map((p) => <span key={p.id} className="h-3 w-3 rounded-pill ring-2 ring-surface-raised" style={{ background: swatch(colors[p.id]) }} />)}
            </span>
            <span className="whitespace-nowrap text-ink-muted">{all ? 'All projects' : projects.length ? plural(projects.length, 'project') : 'No projects'}</span>
        </span>
    );
}

function MembersTable({ rows, selected, onSelect, colors, projectCount }) {
    return (
        <section className={cardCls} aria-labelledby="membersTitle">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="membersTitle" className="text-2xl font-medium">Members</h2>
                <p className="text-ink-muted">Select a person to set their project access</p>
            </div>
            <div className="-mx-2 overflow-x-auto px-2">
                <table className="w-full min-w-[560px] text-left">
                    <thead>
                        <tr className="border-b border-line text-xs uppercase tracking-[0.12em] text-ink-muted">
                            <th scope="col" className="py-3 pl-3 font-medium">Person</th>
                            <th scope="col" className="py-3 font-medium">Role</th>
                            <th scope="col" className="py-3 font-medium">Projects</th>
                            <th scope="col" className="py-3 pr-3 font-medium">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => {
                            const on = selected === r.key;
                            return (
                                <tr key={r.key} className={`border-b border-line ${on ? 'bg-tint' : 'hover:bg-surface-sunk'}`}>
                                    <td className="py-3.5 pl-3">
                                        <button type="button" onClick={() => onSelect(r.key)} aria-pressed={on}
                                            className="flex items-center gap-3 text-left after:absolute">
                                            <Avatar name={r.name} dark={r.role === 'owner'} pending={r.pending} />
                                            <span className="min-w-0">
                                                <span className="block font-semibold">{r.is_you ? 'You' : r.name}</span>
                                                <span className="block text-sm text-ink-muted">{r.email}</span>
                                            </span>
                                        </button>
                                    </td>
                                    <td className="py-3.5">{ROLE_LABEL[r.role]}</td>
                                    <td className="py-3.5"><ProjectDots projects={r.projects} all={r.role === 'owner' || (projectCount > 0 && r.projects.length === projectCount)} colors={colors} /></td>
                                    <td className="py-3.5 pr-3">
                                        <span className={`whitespace-nowrap rounded-pill px-3 py-1 text-sm font-medium ${
                                            r.expired ? 'text-red-700 ring-1 ring-sale dark:text-red-300' : r.pending ? 'bg-tint' : 'bg-surface-sunk'}`}>
                                            {r.expired ? 'Invite expired' : r.pending ? 'Invite sent' : 'Active'}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

function AccessPanel({ row, projects, yourRole, youId, onChanged }) {
    const addToast = useToastStore((s) => s.add);
    const [busy, setBusy] = useState(false);
    if (!row) return null;

    const isOwner = row.role === 'owner';
    const isSelf = row.user_id === youId;
    // Owners change anyone; admins change members, viewers and themselves.
    const canChange = !isOwner && (yourRole === 'owner' || row.role !== 'admin' || isSelf);
    const accessOf = (pid) => row.projects.find((p) => p.id === pid)?.access ?? 'none';

    async function run(fn, ok) {
        setBusy(true);
        try { await fn(); await onChanged(); if (ok) addToast(ok, 'success'); }
        catch (err) { addToast(err.response?.data?.message ?? 'Couldn’t save that change.'); }
        finally { setBusy(false); }
    }

    function setAccess(pid, access) {
        if (row.pending) {
            const next = projects.map((p) => ({ id: p.id, access: p.id === pid ? access : accessOf(p.id) })).filter((p) => p.access !== 'none');
            return run(() => api.put(`/invitations/${row.id}`, { projects: next }));
        }
        return run(() => api.put(`/workspace-members/${row.id}/projects/${pid}`, { access }));
    }

    function setRole(role) {
        return run(() => (row.pending ? api.put(`/invitations/${row.id}`, { role }) : api.put(`/workspace-members/${row.id}`, { role })), 'Role updated.');
    }

    async function remove() {
        const ok = row.pending
            ? await confirm({ title: `Cancel the invite to ${row.email}?`, message: 'The link they were sent will stop working.', confirmLabel: 'Cancel invite', cancelLabel: 'Keep invite', tone: 'danger' })
            : await confirm({ title: `Remove ${row.name} from the workspace?`, message: 'They’ll lose access to every project here straight away.', confirmLabel: 'Remove', tone: 'danger' });
        if (!ok) return;
        run(() => (row.pending ? api.delete(`/invitations/${row.id}`) : api.delete(`/workspace-members/${row.id}`)), row.pending ? 'Invite cancelled.' : 'Removed from workspace.');
    }

    async function resend() {
        setBusy(true);
        try {
            const { data } = await api.post(`/invitations/${row.id}/resend`);
            await onChanged();
            addToast(data.emailed ? `New invite sent to ${row.email}.` : 'Couldn’t send the email — copy the link instead.', data.emailed ? 'success' : 'error');
            copy(data.invite_url, addToast);
        } catch { addToast('Couldn’t resend the invite.'); }
        finally { setBusy(false); }
    }

    return (
        <section aria-labelledby="panelTitle" className={`rounded-lg bg-surface-raised p-6 ring-1 ring-brand sm:p-8 ${busy ? 'opacity-70' : ''}`}>
            <div className="flex items-center gap-4">
                <Avatar name={row.name} dark={isOwner} pending={row.pending} className="h-14 w-14" />
                <div className="min-w-0">
                    <h2 id="panelTitle" className="truncate text-xl font-semibold">{row.is_you ? `${row.name} (you)` : row.name}</h2>
                    <p className="truncate text-ink-muted">{row.email} · {ROLE_LABEL[row.role]}{row.pending ? ' · invite sent' : ''}</p>
                </div>
            </div>

            {isOwner ? (
                <p className="mt-6 rounded-md bg-surface-sunk px-5 py-4 leading-relaxed">The owner can edit every project in this workspace. Ownership can’t be changed here.</p>
            ) : (
                <>
                    <div className="mt-6">
                        <span className={labelCls}>Role</span>
                        <Segmented label="Role" value={row.role} onChange={setRole} disabled={!canChange || busy} options={[
                            { value: 'admin', label: 'Admin', disabled: yourRole !== 'owner' },
                            { value: 'member', label: 'Member' },
                            { value: 'viewer', label: 'Viewer' },
                        ]} />
                    </div>

                    <h3 className={`${labelCls} mt-6 border-b border-line pb-3`}>Project access</h3>
                    {projects.length === 0 ? <p className="text-ink-muted">No projects in this workspace yet.</p> : (
                        <ul>
                            {projects.map((p) => (
                                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5">
                                    <span className="flex min-w-0 items-center gap-2.5 font-medium">
                                        <span className="h-2.5 w-2.5 shrink-0 rounded-pill" style={{ background: swatch(p.color) }} aria-hidden="true" />{p.name}
                                    </span>
                                    <div className="w-full sm:w-auto">
                                        <Segmented label={`Access to ${p.name}`} value={accessOf(p.id)} onChange={(v) => setAccess(p.id, v)} disabled={!canChange || busy}
                                            options={[
                                                { value: 'edit', label: 'Edit', disabled: row.role === 'viewer', title: row.role === 'viewer' ? 'Viewers can only view' : undefined },
                                                { value: 'view', label: 'View' },
                                                { value: 'none', label: 'No access' },
                                            ]} />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}

                    <p className="mt-5 flex gap-3 rounded-md bg-surface-sunk px-5 py-4 leading-relaxed">
                        <Icon className="mt-1 h-4 w-4 shrink-0 text-brand-deep"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></Icon>
                        <span><strong>Edit</strong> can add goals and tasks and tick them off. <strong>View</strong> can see progress only.</span>
                    </p>
                    {!canChange && <p className="mt-3 text-sm text-ink-muted">Only the owner can change another admin.</p>}

                    {canChange && (
                        <div className="mt-6 flex flex-wrap gap-3">
                            {row.pending && <button type="button" onClick={resend} disabled={busy} className={secondaryBtn}>Resend &amp; copy link</button>}
                            {!isSelf && (
                                <button type="button" onClick={remove} disabled={busy}
                                    className="min-h-12 rounded-pill px-6 font-semibold text-red-700 ring-1 ring-sale hover:bg-sale hover:text-on-sale dark:text-red-300">
                                    {row.pending ? 'Cancel invite' : 'Remove from workspace'}
                                </button>
                            )}
                        </div>
                    )}
                </>
            )}
        </section>
    );
}

function WhoIsOn({ projects, rows }) {
    if (!projects.length) return null;
    return (
        <section aria-labelledby="whoTitle" className="mt-10">
            <h2 id="whoTitle" className="mb-4 text-2xl font-medium">Who’s on each project</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {projects.map((p) => {
                    const people = rows.filter((r) => r.role === 'owner' || r.projects.some((x) => x.id === p.id));
                    const editors = people.filter((r) => r.role === 'owner' || r.projects.find((x) => x.id === p.id)?.access === 'edit').length;
                    return (
                        <Link key={p.id} to={`/projects/${p.id}`} className="rounded-lg bg-surface-raised p-6 hover:ring-1 hover:ring-brand">
                            <h3 className="flex items-center gap-2.5 text-lg font-semibold">
                                <span className="h-2.5 w-2.5 shrink-0 rounded-pill" style={{ background: swatch(p.color) }} aria-hidden="true" />
                                <span className="truncate">{p.name}</span>
                            </h3>
                            <div className="mt-4 flex -space-x-2" aria-hidden="true">
                                {people.slice(0, 6).map((r) => (
                                    <span key={r.key} className="rounded-pill ring-2 ring-surface-raised">
                                        <Avatar name={r.name} dark={r.role === 'owner'} pending={r.pending} className="h-10 w-10 text-xs" />
                                    </span>
                                ))}
                            </div>
                            <p className="mt-4 text-ink-muted">{plural(people.length, 'person').replace('persons', 'people')} · {editors} can edit</p>
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}

function PeopleTab({ workspace, onCount }) {
    const user = useAuthStore((s) => s.user);
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState(false);
    const [selected, setSelected] = useState(null);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get(`/workspaces/${workspace.id}/people`);
            setData(data.data); setFailed(false);
        } catch { setFailed(true); }
    }, [workspace.id]);

    useEffect(() => { setData(null); setSelected(null); load(); }, [load]);

    const rows = useMemo(() => {
        if (!data) return [];
        const members = data.members.map((m) => ({
            key: `m-${m.id ?? 'owner'}`, id: m.id, user_id: m.user.id, name: m.user.name, email: m.user.email,
            role: m.role, is_you: m.is_you, projects: m.projects, pending: false,
        }));
        const invites = data.invitations.map((i) => ({
            key: `i-${i.id}`, id: i.id, name: i.email.split('@')[0], email: i.email, role: i.role,
            projects: i.projects, pending: true, expired: i.expired,
        }));
        return [...members, ...invites];
    }, [data]);

    useEffect(() => { onCount(rows.length); }, [rows.length]);
    useEffect(() => {
        // Keep a sensible selection: the current one if it still exists, else the first person who isn't the owner.
        if (rows.length && !rows.some((r) => r.key === selected)) setSelected((rows.find((r) => r.role !== 'owner') ?? rows[0]).key);
    }, [rows]);

    if (failed) return <p className={`${cardCls} text-ink-muted`}>Couldn’t load people. <button type="button" onClick={load} className="font-semibold underline">Try again</button></p>;
    if (!data) return <div className="flex flex-col gap-6"><Skeleton className="h-80 rounded-lg" /><Skeleton className="h-96 rounded-lg" /></div>;

    const colors = Object.fromEntries(data.projects.map((p) => [p.id, p.color]));

    return (
        <>
            <InviteCard workspaceId={workspace.id} yourRole={data.workspace.your_role} projects={data.projects} onInvited={load} />
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_480px]">
                <MembersTable rows={rows} selected={selected} onSelect={setSelected} colors={colors} projectCount={data.projects.length} />
                <AccessPanel row={rows.find((r) => r.key === selected)} projects={data.projects} yourRole={data.workspace.your_role} youId={user?.id} onChanged={load} />
            </div>
            <WhoIsOn projects={data.projects} rows={rows} />
        </>
    );
}

function ComingSoon({ title, text }) {
    return (
        <section className={`${cardCls} flex flex-col items-center py-16 text-center`}>
            <span className="rounded-pill bg-tint px-4 py-1 text-sm font-semibold">Coming soon</span>
            <h2 className="mt-4 text-2xl font-medium">{title}</h2>
            <p className="mt-2 max-w-md text-ink-muted">{text}</p>
        </section>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
const TABS = [
    { key: 'profile', label: 'Profile' },
    { key: 'workspace', label: 'Workspace' },
    { key: 'people', label: 'People & access' },
    { key: 'notifications', label: 'Notifications' },
    { key: 'plan', label: 'Plan' },
];

export default function Settings() {
    const { tab = 'profile' } = useParams();
    const navigate = useNavigate();
    const [workspaces, setWorkspaces] = useState(null);
    const [workspaceId, setWorkspaceId] = useState(null);
    const [peopleCount, setPeopleCount] = useState(null);

    const loadWorkspaces = useCallback(async () => {
        const { data } = await api.get('/workspaces');
        setWorkspaces(data.data);
    }, []);
    useEffect(() => { loadWorkspaces().catch(() => setWorkspaces([])); }, [loadWorkspaces]);
    useEffect(() => { if (!TABS.some((t) => t.key === tab)) navigate('/settings', { replace: true }); }, [tab]);

    const manageable = (workspaces ?? []).filter((w) => w.role === 'owner' || w.role === 'admin');
    const current = manageable.find((w) => w.id === workspaceId) ?? manageable[0];

    return (
        <Layout maxWidth="max-w-7xl">
            <header className="mb-6">
                <h1 className="text-4xl font-bold">Settings</h1>
                <p className="mt-1 text-lg text-ink-muted">Manage your workspace and who can work on each project.</p>
            </header>

            <nav aria-label="Settings sections" className="mb-8 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]">
                {TABS.map((t) => (
                    <NavLink key={t.key} to={t.key === 'profile' ? '/settings' : `/settings/${t.key}`} end
                        className={() => `flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 pb-3 pt-1 text-lg ${
                            tab === t.key ? 'border-ink font-semibold' : 'border-transparent text-ink-muted hover:text-ink'}`}
                        aria-current={tab === t.key ? 'page' : undefined}>
                        {t.label}
                        {t.key === 'people' && peopleCount !== null && <span className="rounded-pill bg-tint px-2 text-sm font-semibold">{peopleCount}</span>}
                    </NavLink>
                ))}
            </nav>

            {tab === 'profile' && <ProfileTab />}
            {tab === 'workspace' && (workspaces ? <WorkspaceTab workspaces={workspaces} reload={loadWorkspaces} /> : <Skeleton className="h-64 rounded-lg" />)}
            {tab === 'people' && (
                !workspaces ? <Skeleton className="h-96 rounded-lg" />
                    : !current ? <p className={`${cardCls} text-ink-muted`}>You can only manage people in workspaces you own or administer.</p>
                    : (
                        <>
                            {manageable.length > 1 && (
                                <label className="mb-6 flex flex-wrap items-center gap-3">
                                    <span className="font-medium">Workspace</span>
                                    <select value={current.id} onChange={(e) => setWorkspaceId(Number(e.target.value))}
                                        className="h-12 rounded-pill bg-surface-raised px-5 ring-1 ring-line outline-none focus:ring-2 focus:ring-ink">
                                        {manageable.map((w) => <option key={w.id} value={w.id}>{w.name}{w.role === 'admin' ? ` (admin, owned by ${w.owner.name})` : ''}</option>)}
                                    </select>
                                </label>
                            )}
                            <PeopleTab workspace={current} onCount={setPeopleCount} />
                        </>
                    )
            )}
            {tab === 'notifications' && <ComingSoon title="Notifications" text="Reminders before deadlines and a weekly summary of what’s due are on the way. Nothing is sent by email yet apart from invites." />}
            {tab === 'plan' && <ComingSoon title="Plan" text="Project tracker is free while it’s in early access. Plans and billing will appear here when they’re available." />}
        </Layout>
    );
}
