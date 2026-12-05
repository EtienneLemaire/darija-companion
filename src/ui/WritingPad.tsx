import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Icon } from './Icon';
import s from './WritingPad.module.css';
import { cx } from './cx';

export interface WritingPadHandle {
  clear: () => void;
}

interface WritingPadProps {
  /** Pad height in CSS px; the width follows the container. */
  height?: number;
  /** Faint letter to trace over (« Guidé »). */
  guide?: string;
  /** The model, drawn as an outline over the learner's ink once they compare. */
  model?: string | null;
  /** Font size of the guide and the model. */
  glyphSize?: number;
  /** Small reference in the corner (the word to copy). */
  corner?: string;
  /** Show « de droite à gauche ». */
  direction?: boolean;
  label: string;
  /** Ink width in CSS px. */
  ink?: number;
}

/**
 * Write with a finger, a stylus or the mouse. Nothing is read from the drawing: the learner compares it
 * with the model and judges it themselves.
 */
export const WritingPad = forwardRef<WritingPadHandle, WritingPadProps>(function WritingPad(
  { height = 320, guide, model, glyphSize = 200, corner, direction, label, ink = 8 },
  ref,
) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useImperativeHandle(ref, () => ({
    clear: () => {
      const el = canvas.current;
      el?.getContext('2d')?.clearRect(0, 0, el.width, el.height);
    },
  }));

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const style = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = ink;
      ctx.strokeStyle = getComputedStyle(el).color;
    };
    const size = () => {
      const w = Math.round(el.clientWidth * dpr);
      const h = Math.round(el.clientHeight * dpr);
      if (el.width === w && el.height === h) return;
      el.width = w; // resets the drawing: only happens when the layout changes
      el.height = h;
      style();
    };
    size();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
    ro?.observe(el);

    let drawing = false;
    const pos = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      drawing = true;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events */
      }
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 0.1, p.y + 0.1);
      ctx.stroke();
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!drawing) return;
      const p = pos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    const end = () => {
      drawing = false;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    return () => {
      ro?.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
    };
  }, [ink]);

  const glyph = { fontSize: glyphSize, lineHeight: `${height}px` };
  return (
    <div className={s.pad} style={{ height }}>
      <div className={s.baseline} style={{ top: Math.round(height * 0.62) }} aria-hidden="true" />
      {direction && (
        <span className={s.direction} aria-hidden="true">
          <Icon name="arrowLeft" size={14} />
          de droite à gauche
        </span>
      )}
      {corner && (
        <span className={cx('ar', s.corner)} lang="ar" aria-hidden="true">
          {corner}
        </span>
      )}
      {guide && (
        <div className={s.overlay} aria-hidden="true">
          <span className={cx('ar', s.guide)} lang="ar" style={glyph}>
            {guide}
          </span>
        </div>
      )}
      <canvas ref={canvas} className={s.canvas} aria-label={label} role="img" />
      {model && (
        <div className={cx(s.overlay, s.passive)} aria-hidden="true">
          <span className={cx('ar', s.model)} lang="ar" style={glyph}>
            {model}
          </span>
        </div>
      )}
    </div>
  );
});
