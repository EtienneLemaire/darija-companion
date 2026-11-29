import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAndroidBackButton } from '../platform/native';

/** Full-screen pages without navigation (review session). The Android back button still works. */
export function FocusLayout() {
  useAndroidBackButton();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return <Outlet />;
}
