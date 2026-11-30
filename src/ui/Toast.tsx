import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import s from './Toast.module.css';

/** One button in the toast, e.g. "Annuler" after an action that can be undone. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

type ShowToast = (message: string, action?: ToastAction) => void;
const ToastContext = createContext<ShowToast>(() => {});

/**
 * Small transient confirmation ("Enregistré : l-flous"), announced to screen readers. With an action
 * it stays longer, so there is time to tap it.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [action, setAction] = useState<ToastAction | undefined>(undefined);
  const [key, setKey] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback<ShowToast>((m, a) => {
    window.clearTimeout(timer.current);
    setMessage(m);
    setAction(a);
    setKey((k) => k + 1);
    timer.current = window.setTimeout(() => setMessage(null), a ? 6000 : 2200);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {createPortal(
        <div className={s.region} role="status" aria-live="polite">
          {message && (
            <div key={key} className={s.toast}>
              {message}
              {action && (
                <button
                  type="button"
                  className={s.action}
                  onClick={() => {
                    window.clearTimeout(timer.current);
                    setMessage(null);
                    action.onClick();
                  }}
                >
                  {action.label}
                </button>
              )}
            </div>
          )}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);
