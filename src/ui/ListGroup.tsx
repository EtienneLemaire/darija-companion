import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ItemStatus } from '../domain/types';
import { STATUS_LABEL } from '../domain/types';
import { MissingChip, TypeTag } from './Chip';
import s from './ListGroup.module.css';
import { cx } from './cx';

export function ListGroup({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(s.group, className)} {...rest} />;
}

export function StatusDot({ status }: { status: ItemStatus }) {
  return <span className={cx(s.dot, s[`dot_${status}`])} title={STATUS_LABEL[status]} aria-hidden="true" />;
}

export function StatusLegend() {
  return (
    <div className={s.legend}>
      {(['due', 'learning', 'known', 'new'] as const).map((st) => (
        <span key={st}>
          <StatusDot status={st} />
          {STATUS_LABEL[st]}
        </span>
      ))}
    </div>
  );
}

export interface ItemRowProps {
  /** Darija Latin, shown in teal. */
  title: ReactNode;
  /** French meaning (· source). */
  subtitle?: ReactNode;
  /** Arabic script; a node lets a caller highlight part of it. */
  arabic?: ReactNode;
  /** Show the dashed "+ arabe" chip when Arabic is missing. */
  showMissingArabic?: boolean;
  tag?: string | null;
  status?: ItemStatus;
  to?: string;
  onClick?: () => void;
  selected?: boolean;
  trailing?: ReactNode;
}

/** One line of a list group: dj / fr · source / arabic or "+ arabe" / type tag / status dot. */
export function ItemRow({
  title,
  subtitle,
  arabic,
  showMissingArabic,
  tag,
  status,
  to,
  onClick,
  selected,
  trailing,
}: ItemRowProps) {
  const content = (
    <>
      {status && <StatusDot status={status} />}
      <div className={s.main}>
        <div className={s.titleLine}>
          <span className={s.title}>{title}</span>
          {tag && <TypeTag>{tag}</TypeTag>}
        </div>
        {subtitle && <div className={s.subtitle}>{subtitle}</div>}
      </div>
      {arabic ? (
        <div className={cx('ar', s.arabic)} lang="ar">
          {arabic}
        </div>
      ) : (
        showMissingArabic && <MissingChip />
      )}
      {trailing}
    </>
  );
  const className = cx(s.row, selected && s.selected);
  if (to)
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" className={className} onClick={onClick}>
        {content}
      </button>
    );
  return <div className={className}>{content}</div>;
}
