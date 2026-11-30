import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Gender, ItemStatus } from '../domain/types';
import { STATUS_LABEL } from '../domain/types';
import { MissingChip, TypeTag } from './Chip';
import { GenderTag } from './Gender';
import { Icon } from './Icon';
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

/** Small speaker icon: this item has a recording of its pronunciation. */
export function AudioMark() {
  return (
    <span
      className={s.audioMark}
      role="img"
      aria-label="Prononciation enregistrée"
      title="Prononciation enregistrée"
    >
      <Icon name="audio" size={14} />
    </span>
  );
}

export interface ItemRowProps {
  /** Darija Latin, shown in teal. */
  title: ReactNode;
  /** A word's gender: "m." / "f." after the title. */
  gender?: Gender;
  /** French meaning (· source). */
  subtitle?: ReactNode;
  /** Arabic script; a node lets a caller highlight part of it. */
  arabic?: ReactNode;
  /** Show the dashed "+ arabe" chip when Arabic is missing. */
  showMissingArabic?: boolean;
  tag?: string | null;
  /** The item has a recording (small speaker icon; not playable from the list). */
  audio?: boolean;
  status?: ItemStatus;
  to?: string;
  onClick?: () => void;
  selected?: boolean;
  trailing?: ReactNode;
  /**
   * A control beside the row (e.g. an "À demander" mini button). Rendered outside the clickable
   * area, since a button can't sit inside the row's own link or button.
   */
  action?: ReactNode;
}

/** One line of a list group: dj / fr · source / arabic or "+ arabe" / type tag / status dot. */
export function ItemRow({
  title,
  gender,
  subtitle,
  arabic,
  showMissingArabic,
  tag,
  audio,
  status,
  to,
  onClick,
  selected,
  trailing,
  action,
}: ItemRowProps) {
  const content = (
    <>
      {status && <StatusDot status={status} />}
      <div className={s.main}>
        <div className={s.titleLine}>
          <span className={s.title}>
            {title}
            <GenderTag gender={gender} />
          </span>
          {tag && <TypeTag>{tag}</TypeTag>}
          {audio && <AudioMark />}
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
  const row = to ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
  if (!action) return row;
  return (
    <div className={s.withAction}>
      {row}
      <div className={s.action}>{action}</div>
    </div>
  );
}
