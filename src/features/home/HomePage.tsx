import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { formatLongDate, formatShortDate, lessonNumberLabel } from '../../domain/dates';
import {
  BACKUP_REMINDER_SNOOZE_DAYS,
  dismissedRecently,
  installHintVisible,
} from '../../domain/reminders';
import {
  useBackupReminder,
  useCurrentLesson,
  useLessonSummaries,
  useNotebookEmpty,
  useSituationSummaries,
} from '../../hooks/data';
import { isMobile, runtime } from '../../platform/runtime';
import {
  Button,
  Callout,
  ChipLink,
  EmptyState,
  Icon,
  IconLink,
  LessonCard,
  LinkButton,
  Page,
  PageTitle,
  Section,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { BACKUP_REMINDER_KEY, dismissNow, INSTALL_HINT_KEY, readDismissedAt } from '../install/dismissals';
import { useInstall } from '../install/useInstall';
import { welcomeDone } from '../welcome/welcome';
import { ReviewHero } from './ReviewHero';
import s from './HomePage.module.css';

const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

export function HomePage() {
  const summaries = useLessonSummaries();
  // Only situations with something in them, fullest first: an empty one opens an empty page.
  const situations = useSituationSummaries()
    ?.filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);
  const backup = useBackupReminder();
  const current = useCurrentLesson();
  const quickAdd = useQuickAdd();
  const installer = useInstall();
  const [installDismissedAt, setInstallDismissedAt] = useState(() => readDismissedAt(INSTALL_HINT_KEY));
  const [backupDismissedAt, setBackupDismissedAt] = useState(() => readDismissedAt(BACKUP_REMINDER_KEY));
  const showBackup = !!backup?.due && !dismissedRecently(backupDismissedAt, BACKUP_REMINDER_SNOOZE_DAYS);
  // At most one reminder (SIMPLIFICATION_PLAN.md §5.3): the overdue backup first, then the install hint.
  const showInstall =
    !showBackup &&
    installer.available &&
    installHintVisible({ runtime: runtime(), mobile: isMobile(), dismissedAt: installDismissedAt });
  const later = (key: string, set: (t: number) => void) => () => {
    const now = Date.now();
    dismissNow(key, now);
    set(now);
  };

  // First opening: offer the Vocabulaire de départ first (once).
  const empty = useNotebookEmpty();
  if (empty && !welcomeDone()) return <Navigate to="/bienvenue" replace />;

  const latest = summaries?.[0];
  // From Home, new items go to the current lesson (inferred from the dates, §3.2), if any.
  const add = () => quickAdd.open({ lessonId: current?.id ?? null });

  return (
    <Page>
      <div className={s.top}>
        <div className={s.greeting}>
          <div className={s.date}>{formatLongDate(new Date())}</div>
          <PageTitle large>Ahlan.</PageTitle>
        </div>
        <div className={s.topActions}>
          <IconLink to="/bibliotheque?focus=1" label="Rechercher">
            <Icon name="search" size={20} />
          </IconLink>
        </div>
      </div>

      <ReviewHero />

      {showBackup && backup && (
        <Callout
          tone="accent"
          actions={
            <>
              <Button variant="ghost" size="sm" onClick={later(BACKUP_REMINDER_KEY, setBackupDismissedAt)}>
                Plus tard
              </Button>
              <LinkButton to="/reglages" variant="accentOutline" size="sm">
                Sauvegarder
              </LinkButton>
            </>
          }
        >
          {backup.lastBackupAt
            ? `Ta dernière sauvegarde date du ${dayMonth.format(backup.lastBackupAt)}.`
            : 'Pas encore de sauvegarde.'}
          <br />
          <span className="muted">Un export JSON, et tes leçons sont à l’abri.</span>
        </Callout>
      )}

      {showInstall && (
        <Callout
          tone="accent"
          actions={
            <>
              <Button variant="ghost" size="sm" onClick={later(INSTALL_HINT_KEY, setInstallDismissedAt)}>
                Plus tard
              </Button>
              <Button size="sm" onClick={installer.install}>
                Installer
              </Button>
            </>
          }
          className={s.install}
        >
          <div className={s.installTitle}>Installe Darija Companion</div>
          Elle marche ensuite sans internet, comme une vraie app.
        </Callout>
      )}
      {installer.sheet}

      {summaries === undefined ? null : latest ? (
        <>
          <Button size="lg" block onClick={add}>
            + Ajouter un mot
          </Button>
          <Section title="Continuer">
            <LessonCard
              to={`/lecons/${latest.lesson.id}`}
              number={lessonNumberLabel(latest.lesson.number)}
              title={latest.lesson.title}
              meta={[
                formatShortDate(latest.lesson.date),
                `${latest.itemCount} élément${latest.itemCount > 1 ? 's' : ''}`,
                latest.incompleteCount ? `${latest.incompleteCount} à compléter` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          </Section>
        </>
      ) : (
        <Section title="Pour commencer">
          <EmptyState
            title="Aucune leçon"
            action={
              <>
                <LinkButton to="/lecons/nouvelle" size="sm">
                  Créer ma première leçon
                </LinkButton>
                <Button variant="secondary" size="sm" onClick={add}>
                  + Ajouter un mot
                </Button>
              </>
            }
          >
            Crée la leçon de la semaine, puis ajoute les mots vus en cours.
            {runtime() !== 'apk' && (
              <>
                <br />
                Tout reste sur ton appareil. Pense à exporter une sauvegarde de temps en temps (Réglages).
              </>
            )}
          </EmptyState>
        </Section>
      )}

      {situations && situations.length > 0 && (
        <Section title="Situations">
          <div className={s.chips}>
            {situations.slice(0, 3).map(({ category: c }) => (
              <ChipLink key={c.id} to={`/pratiquer/situation/${c.id}`}>
                {c.name}
              </ChipLink>
            ))}
          </div>
        </Section>
      )}
    </Page>
  );
}
