import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackHandler } from '../platform/backButton';
import s from './BottomSheet.module.css';
import { cx } from './cx';

interface BottomSheetProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Sticky footer actions, kept above the keyboard. */
  footer?: ReactNode;
  closeLabel?: string;
  /** Size to content instead of filling the screen. */
  auto?: boolean;
  /**
   * Push a history entry while open, so web Back closes the sheet (default). Turn it off when the
   * sheet's open state is in the URL: that URL entry is already what Back leaves.
   */
  history?: boolean;
}

/** Dark backdrop, grab handle, scrollable body, sticky footer. Back (Android button, back gesture, browser back) closes it. */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
  footer,
  closeLabel = 'Fermer',
  auto,
  history = true,
}: BottomSheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useBackHandler(open, () => onCloseRef.current(), { history });

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    // Focus the sheet unless a child already took focus (autoFocus field).
    requestAnimationFrame(() => {
      if (sheetRef.current && !sheetRef.current.contains(document.activeElement)) sheetRef.current.focus();
    });
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={s.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetRef}
        className={cx(s.sheet, auto && s.auto)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className={s.handleRow}>
          <div className={s.handle} />
        </div>
        <div className={s.head}>
          <h1 id={titleId} className={s.title}>
            {title}
          </h1>
          <button type="button" className={s.close} onClick={onClose}>
            {closeLabel}
          </button>
        </div>
        <div className={s.body}>{children}</div>
        {footer && <div className={s.footer}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
