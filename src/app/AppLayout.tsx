import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SidebarReview } from '../features/home/ReviewHero';
import { useAndroidBackButton } from '../platform/native';
import { BottomNav, Sidebar } from '../ui';
import s from './AppLayout.module.css';
import { UpdatePrompt } from './UpdatePrompt';

/**
 * Screens with no tab of their own light a parent tab (SIMPLIFICATION_PLAN.md §2.3); the routes
 * themselves don't change. `undefined`: the tab matching the path.
 */
function parentTab(pathname: string): string | undefined {
  if (pathname.startsWith('/element/') || pathname === '/dictionnaire') return '/bibliotheque';
  if (pathname === '/bibliotheque/memo' || pathname === '/a-demander') return '/lecons';
  return undefined;
}

/** Bottom nav below 900px, sidebar from 900px. */
export function AppLayout() {
  useAndroidBackButton();
  const { pathname } = useLocation();

  // New page → top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className={s.shell}>
      <Sidebar footer={<SidebarReview />} activeTo={parentTab(pathname)} />
      <div className={s.content}>
        <Outlet />
      </div>
      <BottomNav activeTo={parentTab(pathname)} />
      <UpdatePrompt />
    </div>
  );
}
