import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CheckIcon, CloseIcon } from '../icons';

export type ToastType = 'ok' | 'error';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_OK_DURATION_MS = 2000;
const DEFAULT_ERROR_DURATION_MS = 3800;
const TOAST_EXIT_MS = 320;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  const toastRef = useRef<ToastItem | null>(null);
  const isLeavingRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const removeTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (removeTimerRef.current !== null) {
      window.clearTimeout(removeTimerRef.current);
      removeTimerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimers();
    if (!toastRef.current) return;
    isLeavingRef.current = true;
    setIsLeaving(true);
    removeTimerRef.current = window.setTimeout(() => {
      toastRef.current = null;
      isLeavingRef.current = false;
      setToast(null);
      setIsLeaving(false);
    }, TOAST_EXIT_MS);
  }, [clearTimers]);

  const scheduleHide = useCallback(
    (durationMs: number) => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        dismiss();
      }, durationMs);
    },
    [dismiss],
  );

  const showToast = useCallback(
    (message: string, type: ToastType = 'ok', durationMs?: number) => {
      const effectiveDuration =
        durationMs ?? (type === 'error' ? DEFAULT_ERROR_DURATION_MS : DEFAULT_OK_DURATION_MS);
      const active = toastRef.current;

      if (active && active.message === message && active.type === type && !isLeavingRef.current) {
        scheduleHide(effectiveDuration);
        return;
      }

      clearTimers();
      isLeavingRef.current = false;
      setIsLeaving(false);

      const next: ToastItem = {
        id: Date.now() + Math.random(),
        message,
        type,
      };
      toastRef.current = next;
      setToast(next);
      scheduleHide(effectiveDuration);
    },
    [clearTimers, scheduleHide],
  );

  useEffect(() => clearTimers, [clearTimers]);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md pointer-events-none">
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-md ${
              isLeaving ? 'animate-toast-exit' : 'animate-toast-enter'
            } ${
              toast.type === 'ok'
                ? 'bg-emerald-50/95 border-emerald-200/80 text-emerald-800'
                : 'bg-rose-50/95 border-rose-200/80 text-rose-700'
            }`}
          >
            {toast.type === 'ok' && (
              <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span className="flex-1 font-medium">{toast.message}</span>
            <button
              type="button"
              aria-label="Закрити сповіщення"
              onClick={dismiss}
              className={`p-0.5 rounded transition cursor-pointer ${
                toast.type === 'ok'
                  ? 'text-emerald-600/80 hover:text-emerald-900'
                  : 'text-rose-600/80 hover:text-rose-900'
              }`}
            >
              <CloseIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}
