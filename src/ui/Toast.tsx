import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import s from './Toast.module.css';

type ShowToast = (message: string) => void;
const ToastContext = createContext<ShowToast>(() => {});

/** Small transient confirmation ("Enregistré : l-flous"), announced to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback<ShowToast>((m) => {
    window.clearTimeout(timer.current);
    setMessage(m);
    setKey((k) => k + 1);
    timer.current = window.setTimeout(() => setMessage(null), 2200);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {createPortal(
        <div className={s.region} role="status" aria-live="polite">
          {message && (
            <div key={key} className={s.toast}>
              {message}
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
