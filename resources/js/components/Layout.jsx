import React, { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import useThemeStore from '../store/themeStore';
import useProjectStore from '../store/projectStore';
import { swatch } from '../lib/projectOptions';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Svg = ({ className = 'h-[18px] w-[18px]', children }) => (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" {...stroke}>{children}</svg>
);

const GridIcon = () => <Svg><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></Svg>;
const FolderIcon = () => <Svg><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Svg>;
const CalendarIcon = () => <Svg><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></Svg>;
const AwardIcon = () => <Svg><circle cx="12" cy="8" r="6" /><path d="M15.5 13 17 22l-5-3-5 3 1.5-9" /></Svg>;
const SettingsIcon = () => <Svg><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></Svg>;
const PlusIcon = () => <Svg className="h-4 w-4"><path d="M12 5v14M5 12h14" /></Svg>;
const SunIcon = () => <Svg className="h-4 w-4"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Svg>;
const MoonIcon = () => <Svg className="h-4 w-4"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Svg>;
const LogoutIcon = () => <Svg className="h-4 w-4"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Svg>;

const NAV = [
    { to: '/', label: 'Dashboard', icon: <GridIcon />, end: true },
    { to: '/projects', label: 'Projects', icon: <FolderIcon /> },
    { to: '/upcoming', label: 'Due & upcoming', icon: <CalendarIcon /> },
    { to: '/achievements', label: 'Achievements', icon: <AwardIcon /> },
];

function Wordmark() {
    return (
        <Link to="/" className="flex items-center gap-3 text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-pill bg-brand text-on-brand">
                <Svg className="h-5 w-5"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Svg>
            </span>
            <span className="font-display text-[18px] font-light lowercase">project tracker</span>
        </Link>
    );
}

const navClass = ({ isActive }) =>
    `flex min-h-11 items-center gap-3 rounded-pill px-4 text-[14px] transition-colors ${
        isActive ? 'bg-ink font-medium text-surface' : 'text-ink hover:bg-surface-sunk'
    }`;

function IconButton({ onClick, label, children }) {
    return (
        <button type="button" onClick={onClick} title={label} aria-label={label}
            className="flex h-9 w-9 items-center justify-center rounded-pill text-ink-muted hover:bg-surface-raised hover:text-ink">
            {children}
        </button>
    );
}

export default function Layout({ children, maxWidth = 'max-w-6xl' }) {
    const { user, logout } = useAuthStore();
    const { dark, toggle } = useThemeStore();
    const navProjects = useProjectStore((s) => s.navProjects);
    const loadNavProjects = useProjectStore((s) => s.loadNavProjects);
    const { pathname } = useLocation();

    // Refresh the sidebar list on each page change so progress stays current.
    useEffect(() => { loadNavProjects(); }, [pathname]);

    const themeLabel = dark ? 'Switch to light mode' : 'Switch to dark mode';
    const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase();

    return (
        <div className="min-h-screen bg-surface text-ink lg:flex">
            {/* ── Sidebar (desktop) ── */}
            <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col gap-8 overflow-y-auto border-r border-line px-5 py-7 lg:flex">
                <div className="px-1"><Wordmark /></div>

                <nav aria-label="Main" className="flex flex-col gap-1">
                    {NAV.map((n) => (
                        <NavLink key={n.to} to={n.to} end={n.end} className={navClass}>
                            {n.icon}{n.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="flex flex-col gap-1">
                    <span className="px-4 pb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">Your projects</span>
                    {navProjects.map((p) => (
                        <NavLink key={p.id} to={`/projects/${p.id}`}
                            className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-pill px-4 text-sm transition-colors ${
                                isActive ? 'bg-surface-sunk font-medium' : 'hover:bg-surface-sunk'
                            }`}>
                            <span className="h-2.5 w-2.5 shrink-0 rounded-pill ring-1 ring-line" style={{ backgroundColor: swatch(p.color) }} />
                            <span className="min-w-0 flex-1 truncate">{p.name}</span>
                            <span className="text-xs tabular-nums text-ink-muted">{Math.round(p.progress)}%</span>
                        </NavLink>
                    ))}
                    <Link to="/projects/new" className="flex min-h-10 items-center gap-3 rounded-pill px-4 text-sm font-medium text-ink hover:bg-surface-sunk">
                        <span className="text-brand-deep"><PlusIcon /></span>Add project
                    </Link>
                </div>

                <NavLink to="/settings" className={(s) => `mt-auto ${navClass(s)}`}>
                    <SettingsIcon />Settings
                </NavLink>

                <div className="mt-3 flex flex-col gap-3 rounded-lg bg-tint p-3">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface-raised font-semibold">{initial}</span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{user?.name}</span>
                            <span className="block truncate text-xs text-ink-muted">{user?.email}</span>
                        </span>
                    </div>
                    <div className="flex gap-2">
                        <button type="button" onClick={toggle} aria-label={themeLabel}
                            className="flex min-h-9 flex-1 items-center justify-center gap-2 rounded-pill bg-surface-raised text-xs font-medium hover:opacity-85">
                            {dark ? <SunIcon /> : <MoonIcon />}{dark ? 'Light' : 'Dark'}
                        </button>
                        <button type="button" onClick={logout}
                            className="flex min-h-9 flex-1 items-center justify-center gap-2 rounded-pill bg-surface-raised text-xs font-medium hover:opacity-85">
                            <LogoutIcon />Sign out
                        </button>
                    </div>
                </div>
            </aside>

            {/* ── Top bar (mobile / tablet) ── */}
            <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur lg:hidden">
                <div className="flex items-center justify-between gap-3 px-4 pt-3">
                    <Wordmark />
                    <div className="flex items-center gap-1">
                        <IconButton onClick={toggle} label={themeLabel}>{dark ? <SunIcon /> : <MoonIcon />}</IconButton>
                        <IconButton onClick={logout} label="Sign out"><LogoutIcon /></IconButton>
                    </div>
                </div>
                <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
                    {NAV.map((n) => (
                        <NavLink key={n.to} to={n.to} end={n.end}
                            className={({ isActive }) => `shrink-0 whitespace-nowrap rounded-pill px-3.5 py-2 text-sm ${isActive ? 'bg-ink font-medium text-surface' : 'text-ink hover:bg-surface-sunk'}`}>
                            {n.label}
                        </NavLink>
                    ))}
                    <NavLink to="/settings"
                        className={({ isActive }) => `shrink-0 whitespace-nowrap rounded-pill px-3.5 py-2 text-sm ${isActive ? 'bg-ink font-medium text-surface' : 'text-ink hover:bg-surface-sunk'}`}>
                        Settings
                    </NavLink>
                </nav>
            </header>

            <main className="min-w-0 flex-1">
                <div className={`mx-auto ${maxWidth} px-4 py-6 sm:px-8 sm:py-8`}>
                    {children}
                </div>
            </main>
        </div>
    );
}
