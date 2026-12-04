import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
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

/**
 * A tab link. `activeTo` overrides the route match: screens without a tab of their own light their
 * parent tab (a fiche lights Bibliothèque, the Mémo lights Leçons).
 */
function TabLink({
  entry: e,
  activeTo,
  base,
  active,
  children,
}: {
  entry: NavEntry;
  activeTo?: string;
  base: string;
  active: string;
  children: ReactNode;
}) {
  if (activeTo) {
    const on = e.to === activeTo;
    return (
      <Link to={e.to} aria-current={on ? 'page' : undefined} className={cx(base, on && active)}>
        {children}
      </Link>
    );
  }
  return (
    <NavLink to={e.to} end={e.end} className={({ isActive }) => cx(base, isActive && active)}>
      {children}
    </NavLink>
  );
}

/** 5 tabs, 78px, active = primary. Shown below 900px. */
export function BottomNav({ entries = NAV_ENTRIES, activeTo }: { entries?: NavEntry[]; activeTo?: string }) {
  return (
    <nav className={cx(s.bottomNav, s.mobileOnly)} aria-label="Navigation principale">
      {entries.map((e) => (
        <TabLink key={e.to} entry={e} activeTo={activeTo} base={s.tab} active={s.active}>
          <Icon name={e.icon} size={22} />
          {e.label}
        </TabLink>
      ))}
    </nav>
  );
}

/** Compact sidebar, shown from 900px. */
export function Sidebar({
  entries = NAV_ENTRIES,
  footer,
  activeTo,
}: {
  entries?: NavEntry[];
  footer?: ReactNode;
  activeTo?: string;
}) {
  return (
    <aside className={cx(s.sidebar, s.desktopOnly)}>
      <div className={s.brand}>Darija Companion</div>
      <nav aria-label="Navigation principale" className={s.sideNav}>
        {entries.map((e) => (
          <TabLink key={e.to} entry={e} activeTo={activeTo} base={s.sideLink} active={s.active}>
            <Icon name={e.icon} size={20} />
            {e.sideLabel ?? e.label}
          </TabLink>
        ))}
      </nav>
      {footer && <div className={s.sideHero}>{footer}</div>}
    </aside>
  );
}
