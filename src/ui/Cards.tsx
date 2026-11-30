import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge, VerifiedBadge } from './Chip';
import s from './Cards.module.css';
import { cx } from './cx';
import { Icon, type IconName } from './Icon';
import { formatDuration } from '../domain/audio/format';

export function LessonCard({
  to,
  number,
  title,
  meta,
  badge,
}: {
  to: string;
  number: string;
  title: ReactNode;
  meta: ReactNode;
  badge?: string;
}) {
  return (
    <Link to={to} className={s.lessonCard}>
      <div className={s.lessonNum}>{number}</div>
      <div className={s.lessonMain}>
        <div className={s.lessonTitle}>
          {title}
          {badge && <Badge>{badge}</Badge>}
        </div>
        <div className={s.lessonMeta}>{meta}</div>
      </div>
      <Icon name="chevronRight" size={18} strokeWidth={2} className={s.chev} />
    </Link>
  );
}

export function QuickAddGrid({ children }: { children: ReactNode }) {
  return <div className={s.quickGrid}>{children}</div>;
}

export function QuickAddTile({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={s.quickTile} onClick={onClick}>
      <Icon name="plus" size={16} strokeWidth={2.2} />
      {label}
    </button>
  );
}

export function ExampleCard({
  darija,
  arabic,
  french,
  verified,
  to,
}: {
  darija: string;
  arabic?: string;
  french: string;
  verified?: boolean;
  to?: string;
}) {
  const body = (
    <>
      {verified && <VerifiedBadge />}
      <div className={s.exampleDj}>{darija}</div>
      {arabic && (
        <div className={cx('ar', s.exampleAr)} lang="ar">
          {arabic}
        </div>
      )}
      <div className={s.exampleFr}>{french}</div>
    </>
  );
  return to ? (
    <Link to={to} className={s.example}>
      {body}
    </Link>
  ) : (
    <div className={s.example}>{body}</div>
  );
}

export function RelatedChip({ darija, french, to }: { darija: string; french: string; to?: string }) {
  const body = (
    <>
      <b>{darija}</b>
      {french}
    </>
  );
  return to ? (
    <Link to={to} className={s.related}>
      {body}
    </Link>
  ) : (
    <span className={s.related}>{body}</span>
  );
}

export function WordChip({ darija, french, to }: { darija: string; french: string; to?: string }) {
  const body = (
    <>
      <b>{darija}</b>
      <span>{french}</span>
    </>
  );
  return to ? (
    <Link to={to} className={s.word}>
      {body}
    </Link>
  ) : (
    <div className={s.word}>{body}</div>
  );
}

export function StatTile({
  value,
  label,
  tone = 'primary',
}: {
  value: ReactNode;
  label: ReactNode;
  tone?: 'primary' | 'accent' | 'danger';
}) {
  return (
    <div className={cx(s.stat, s[`statBg_${tone}`])}>
      <div className={cx(s.statValue, s[`tone_${tone}`])}>{value}</div>
      <div className={s.statLabel}>{label}</div>
    </div>
  );
}

export function InfoTile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={s.info}>
      <div className={s.infoLabel}>{label}</div>
      <div className={s.infoValue}>{children}</div>
    </div>
  );
}

const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Seven dots, Monday → Sunday; filled = at least one review that day. */
export function WeekDots({ days }: { days: boolean[] }) {
  const count = days.filter(Boolean).length;
  const done = DAY_NAMES.filter((_, i) => days[i]);
  return (
    <section className={s.week}>
      <div className={s.weekLabel}>
        Cette semaine :{' '}
        {count === 0 ? 'pas encore de révision' : `${count} jour${count > 1 ? 's' : ''} de révision`}
      </div>
      <div
        className={s.dots}
        role="img"
        aria-label={done.length ? `Révisions faites : ${done.join(', ')}` : 'Aucune révision cette semaine'}
      >
        {days.map((on, i) => (
          <div key={i} className={cx(s.wdot, on && s.wdotOn)} />
        ))}
      </div>
    </section>
  );
}

export interface DayDot {
  /** "Lun", "Auj.", or "Leçon" on a lesson day. */
  label: string;
  /** Full name for screen readers: "lundi 24 novembre". */
  name: string;
  done: boolean;
  lesson: boolean;
  today: boolean;
}

/**
 * The last 7 days (Fin de séance), oldest first: filled = reviewed that day, a ring on a lesson
 * day. What was done, never a streak to lose.
 */
export function DayDots({ days }: { days: DayDot[] }) {
  return (
    <ol className={s.dayDots}>
      {days.map((d, i) => (
        <li
          key={i}
          className={cx(s.dayDot, d.today && s.dayToday)}
          aria-label={`${d.name}${d.lesson ? ', leçon' : ''} : ${d.done ? 'révisé' : 'pas de révision'}`}
        >
          <span className={cx(s.ddot, d.done && s.ddotOn, d.lesson && s.ddotLesson)} aria-hidden="true">
            {d.done && <Icon name="check" size={14} strokeWidth={2.6} />}
          </span>
          <span className={s.dayLabel} aria-hidden="true">
            {d.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** ▶ / ⏸ for a recording, with its duration. Presentational: the caller plays it. */
export function AudioButton({
  playing,
  durationMs,
  onClick,
  label = 'Écouter',
  disabled,
}: {
  playing: boolean;
  durationMs?: number;
  onClick: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx(s.audio, playing && s.audioPlaying)}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={playing}
      aria-label={playing ? 'Arrêter la lecture' : label}
    >
      <Icon name={playing ? 'pause' : 'play'} size={15} strokeWidth={2} />
      {label}
      {durationMs !== undefined && <span className={s.audioTime}>{formatDuration(durationMs)}</span>}
    </button>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={s.empty}>
      <div className={s.emptyTitle}>{title}</div>
      {children && <div className={s.emptyText}>{children}</div>}
      {action && <div className={s.emptyAction}>{action}</div>}
    </div>
  );
}

/**
 * A practice mode on its own card (Pratiquer › Prononciation): icon tile, title, subtitle, chevron.
 * Disabled: dashed and not a link, so the learner still sees the mode exists.
 */
export function FeatureRow({
  to,
  icon,
  title,
  subtitle,
  badge,
  disabled,
}: {
  to: string;
  icon: IconName;
  title: string;
  subtitle?: ReactNode;
  /** Shown after the title, e.g. « Expérimental ». */
  badge?: ReactNode;
  disabled?: boolean;
}) {
  const body = (
    <>
      <span className={s.featureIcon}>
        <Icon name={icon} size={24} />
      </span>
      <span className={s.featureMain}>
        <span className={s.featureTitleRow}>
          <span className={s.featureTitle}>{title}</span>
          {badge}
        </span>
        {subtitle && <span className={s.featureSub}>{subtitle}</span>}
      </span>
      {!disabled && <Icon name="chevronRight" size={20} className={s.chev} />}
    </>
  );
  if (disabled)
    return (
      <div className={cx(s.feature, s.featureDisabled)} aria-disabled="true">
        {body}
      </div>
    );
  return (
    <Link to={to} className={s.feature}>
      {body}
    </Link>
  );
}
