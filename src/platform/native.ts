import { Capacitor } from '@capacitor/core';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { handleOverlayBack } from './backButton';
import { historyIndex } from './navigation';

export const isNative = () => Capacitor.isNativePlatform();

/** Status bar colour / icons and splash hide. No-op in the browser. */
export async function initNativeShell(): Promise<void> {
  if (!isNative()) return;
  const [{ StatusBar, Style }, { SplashScreen }] = await Promise.all([
    import('@capacitor/status-bar'),
    import('@capacitor/splash-screen'),
  ]);
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Light }); // dark icons on the light background
    await StatusBar.setBackgroundColor({ color: '#F3F5F4' });
  } catch {
    /* older WebViews: ignore */
  }
  await SplashScreen.hide();
}

/** Wire the Android hardware back button to overlays → router → exit on Home. */
export function useAndroidBackButton(): void {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isNative()) return;
    let remove: (() => void) | undefined;
    let cancelled = false;
    void import('@capacitor/app').then(async ({ App }) => {
      const handle = await App.addListener('backButton', () => {
        if (handleOverlayBack()) return;
        if (location.pathname === '/') {
          void App.exitApp();
        } else if (historyIndex() > 0) {
          navigate(-1);
        } else {
          navigate('/', { replace: true });
        }
      });
      if (cancelled) void handle.remove();
      else remove = () => void handle.remove();
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [navigate, location.pathname]);
}
