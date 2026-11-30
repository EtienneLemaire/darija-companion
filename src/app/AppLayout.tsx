import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SidebarReview } from '../features/home/ReviewHero';
import { useAndroidBackButton } from '../platform/native';
import { BottomNav, Sidebar } from '../ui';
import s from './AppLayout.module.css';
import { UpdatePrompt } from './UpdatePrompt';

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
      <Sidebar footer={<SidebarReview />} />
      <div className={s.content}>
        <Outlet />
      </div>
      <BottomNav />
      <UpdatePrompt />
    </div>
  );
}
