import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import s from './Navigation.module.css';
import { cx } from './cx';

export interface NavEntry {
  to: string;
  label: string;
  /** Longer label for the sidebar. */
  sideLabel?: string;
  icon: IconName;
  end?: boolean;
}

// eslint-disable-next-line react-refresh/only-export-components
export const NAV_ENTRIES: NavEntry[] = [
  { to: '/', label: 'Accueil', icon: 'home', end: true },
  { to: '/lecons', label: 'Leçons', sideLabel: 'Mes leçons', icon: 'lessons' },
  { to: '/bibliotheque', label: 'Bibliothèque', icon: 'library' },
  { to: '/pratiquer', label: 'Pratiquer', icon: 'practice' },
  { to: '/reglages', label: 'Réglages', icon: 'settings' },
];

const linkClass =
  (base: string, active: string) =>
  ({ isActive }: { isActive: boolean }) =>
    cx(base, isActive && active);

/** 5 tabs, 78px, active = primary. Shown below 900px. */
export function BottomNav({ entries = NAV_ENTRIES }: { entries?: NavEntry[] }) {
  return (
    <nav className={cx(s.bottomNav, s.mobileOnly)} aria-label="Navigation principale">
      {entries.map((e) => (
        <NavLink key={e.to} to={e.to} end={e.end} className={linkClass(s.tab, s.active)}>
          <Icon name={e.icon} size={22} />
          {e.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Compact sidebar, shown from 900px. */
export function Sidebar({ entries = NAV_ENTRIES, footer }: { entries?: NavEntry[]; footer?: ReactNode }) {
  return (
    <aside className={cx(s.sidebar, s.desktopOnly)}>
      <div className={s.brand}>Darija Companion</div>
      <nav aria-label="Navigation principale" className={s.sideNav}>
        {entries.map((e) => (
          <NavLink key={e.to} to={e.to} end={e.end} className={linkClass(s.sideLink, s.active)}>
            <Icon name={e.icon} size={20} />
            {e.sideLabel ?? e.label}
          </NavLink>
        ))}
      </nav>
      {footer && <div className={s.sideHero}>{footer}</div>}
    </aside>
  );
}
