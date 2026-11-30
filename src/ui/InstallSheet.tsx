import type { ReactNode } from 'react';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Callout } from './Callout';
import { Icon, type IconName } from './Icon';
import s from './InstallSheet.module.css';

/**
 * How to install the web app when the browser offers no prompt (PWA_PLAN.md §5).
 * - menu: Android / desktop browser without `beforeinstallprompt` (Firefox, already dismissed…).
 * - ios: Safari on iPhone / iPad. ios-other: Chrome, Firefox… on iOS (their own share menu).
 * - in-app: Instagram, WhatsApp… browsers that can't install.
 */
export type InstallVariant = 'menu' | 'ios' | 'ios-other' | 'in-app';

interface InstallSheetProps {
  open: boolean;
  variant: InstallVariant;
  onClose: () => void;
  /** This browser tab already holds notes (iOS: they won't follow into the installed app). */
  hasItems?: boolean;
  onCopyLink?: () => void;
}

function Step({ n, icon, children }: { n: number; icon?: IconName; children: ReactNode }) {
  return (
    <li className={s.step}>
      <span className={s.num} aria-hidden="true">
        {n}
      </span>
      <span>{children}</span>
      {icon && <Icon name={icon} size={22} className={s.icon} />}
    </li>
  );
}

export function InstallSheet({ open, variant, onClose, hasItems, onCopyLink }: InstallSheetProps) {
  const ios = variant === 'ios' || variant === 'ios-other';
  return (
    <BottomSheet
      open={open}
      auto
      title={variant === 'in-app' ? 'Ouvre le lien dans ton navigateur' : 'Installer Darija Companion'}
      onClose={onClose}
      footer={
        variant === 'in-app' && onCopyLink ? (
          <Button size="lg" block onClick={onCopyLink}>
            Copier le lien
          </Button>
        ) : undefined
      }
    >
      <div className={s.body}>
        {variant === 'in-app' ? (
          <p className={s.text}>
            Cette application ne peut pas être installée depuis le navigateur d’une autre app (Instagram,
            WhatsApp…). Ouvre ce lien dans Safari (ou Chrome) pour l’installer.
          </p>
        ) : variant === 'menu' ? (
          <>
            <p className={s.text}>Ton navigateur l’installe depuis son menu :</p>
            <ol className={s.steps}>
              <Step n={1} icon="moreVertical">
                Ouvre le menu <b>⋮</b> du navigateur.
              </Step>
              <Step n={2} icon="addSquare">
                Choisis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.
              </Step>
            </ol>
          </>
        ) : (
          <>
            <p className={s.text}>Elle marche ensuite sans internet, comme une vraie app.</p>
            <ol className={s.steps}>
              <Step n={1} icon="share">
                {variant === 'ios' ? (
                  <>
                    Touche <b>Partager</b> en bas de Safari.
                  </>
                ) : (
                  <>
                    Ouvre <b>le menu Partager de ton navigateur</b>.
                  </>
                )}
              </Step>
              <Step n={2} icon="addSquare">
                Choisis <b>Sur l’écran d’accueil</b>.
              </Step>
              <Step n={3}>
                Touche <b>Ajouter</b>, puis ouvre l’app depuis ton écran d’accueil.
              </Step>
            </ol>
          </>
        )}
        {ios && (
          <Callout tone="note" className={s.warning}>
            L’app installée a sa propre mémoire, séparée de celle du navigateur : installe-la{' '}
            <b>avant</b> de commencer.
            {hasItems && (
              <>
                {' '}
                Tu as déjà des notes ici : exporte d’abord une sauvegarde (Réglages), puis importe-la dans
                l’app installée.
              </>
            )}
          </Callout>
        )}
      </div>
    </BottomSheet>
  );
}
