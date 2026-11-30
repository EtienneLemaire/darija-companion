import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { applyUpdate, dismissUpdate, usePwaState } from '../platform/pwa';
import { Button, useToast } from '../ui';
import s from './UpdatePrompt.module.css';

/**
 * "Nouvelle version disponible" (PWA_PLAN.md §4). Mounted in AppLayout only, so never during a
 * review or an exercise (FocusLayout). Also says "C'est installé ✓" after `appinstalled`.
 */
export function UpdatePrompt() {
  const { needRefresh, installed } = usePwaState();
  const toast = useToast();
  const announced = useRef(false);

  useEffect(() => {
    if (installed && !announced.current) {
      announced.current = true;
      toast('C’est installé ✓');
    }
  }, [installed, toast]);

  if (!needRefresh) return null;
  return createPortal(
    <div className={s.bar} role="status">
      <span className={s.text}>Nouvelle version disponible.</span>
      <Button variant="ghost" size="sm" className={s.later} onClick={dismissUpdate}>
        Plus tard
      </Button>
      <Button variant="onDark" size="sm" onClick={() => void applyUpdate()}>
        Recharger
      </Button>
    </div>,
    document.body,
  );
}
