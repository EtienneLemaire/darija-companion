import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLeave } from '../platform/navigation';
import { Icon } from './Icon';
import s from './Page.module.css';
import { cx } from './cx';

export function Page({
  withHeader,
  wide,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { withHeader?: boolean; wide?: boolean }) {
  return <main className={cx(s.page, withHeader && s.withHeader, wide && s.wide, className)} {...rest} />;
}

interface PageHeaderProps {
  backLabel: string;
  /**
   * The parent screen. Back returns to it: back in history when we came from it, otherwise it
   * replaces this page (never pushed, or Back would come back here).
   */
  backTo?: string;
  /** Custom "back" handler, used when backTo is omitted (default: back in history). */
  onBack?: () => void;
  /** Without backTo: where back goes when there is no history (app opened on this page). Default Home. */
  fallback?: string;
  action?: ReactNode;
}

/** Back link + optional action pill ("Modifier"). */
export function PageHeader({ backLabel, backTo, onBack, fallback = '/', action }: PageHeaderProps) {
  const leave = useLeave();
  return (
    <div className={s.header}>
      {backTo ? (
        <Link
          to={backTo}
          replace
          className={s.back}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            leave.up(backTo);
          }}
        >
          <Icon name="chevronLeft" size={18} strokeWidth={2} />
          {backLabel}
        </Link>
      ) : (
        <button type="button" className={s.back} onClick={onBack ?? (() => leave.back(fallback))}>
          <Icon name="chevronLeft" size={18} strokeWidth={2} />
          {backLabel}
        </button>
      )}
      {action}
    </div>
  );
}

export function ActionPill({
  to,
  onClick,
  children,
}: {
  to?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  if (to)
    return (
      <Link to={to} className={s.action}>
        {children}
      </Link>
    );
  return (
    <button type="button" className={s.action} onClick={onClick}>
      {children}
    </button>
  );
}

export function PageTitle({ large, children }: { large?: boolean; children: ReactNode }) {
  return <h1 className={cx(s.title, large && s.titleLarge)}>{children}</h1>;
}

/** Uppercase muted section header. */
export function SectionTitle({ small, children }: { small?: boolean; children: ReactNode }) {
  return <h2 className={cx(s.sectionTitle, small && s.sectionTitleSmall)}>{children}</h2>;
}

export function Section({
  title,
  small,
  aside,
  children,
  className,
}: {
  title?: ReactNode;
  small?: boolean;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx(s.section, className)}>
      {title &&
        (aside ? (
          <div className={s.sectionHead}>
            <SectionTitle small={small}>{title}</SectionTitle>
            {aside}
          </div>
        ) : (
          <SectionTitle small={small}>{title}</SectionTitle>
        ))}
      {children}
    </section>
  );
}
