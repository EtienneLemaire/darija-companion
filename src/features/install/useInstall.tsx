import { useState, type ReactNode } from 'react';
import { useItemCounts } from '../../hooks/data';
import { promptInstall, usePwaState } from '../../platform/pwa';
import { iosBrowser, isInAppBrowser, isIOS, runtime } from '../../platform/runtime';
import { InstallSheet, useToast, type InstallVariant } from '../../ui';

/**
 * "Installer" (PWA_PLAN.md §5), shared by the Home card and Réglages: the browser's own prompt
 * when it offered one, otherwise a sheet with the steps for this browser.
 */
export function useInstall(): { available: boolean; install: () => void; sheet: ReactNode } {
  const pwa = usePwaState();
  const toast = useToast();
  const counts = useItemCounts();
  const [variant, setVariant] = useState<InstallVariant | null>(null);
  const hasItems = !!counts && counts.word + counts.verb + counts.sentence > 0;

  const install = () => {
    if (isInAppBrowser()) return setVariant('in-app');
    if (isIOS()) return setVariant(iosBrowser() === 'safari' ? 'ios' : 'ios-other');
    if (pwa.canPrompt) {
      void promptInstall().then((outcome) => {
        if (outcome === 'unavailable') setVariant('menu');
      });
      return;
    }
    setVariant('menu');
  };

  const copyLink = () => {
    const url = window.location.origin + '/';
    if (!navigator.clipboard) return toast(url);
    navigator.clipboard.writeText(url).then(
      () => toast('Lien copié'),
      () => toast(url),
    );
  };

  return {
    available: runtime() === 'browser' && !pwa.installed,
    install,
    sheet: (
      <InstallSheet
        open={variant !== null}
        variant={variant ?? 'menu'}
        hasItems={hasItems}
        onClose={() => setVariant(null)}
        onCopyLink={copyLink}
      />
    ),
  };
}
