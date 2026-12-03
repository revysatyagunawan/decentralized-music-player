import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

type ToastVariant = 'info' | 'error';

interface ToastState {
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    setToast({ message, variant });
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {toast && (
        <div
          role="alert"
          className={`fixed top-16 left-3 right-3 sm:left-auto sm:right-4 z-50 bg-zinc-950 border text-zinc-50 px-3 sm:px-4 py-2.5 font-mono text-xs flex items-center gap-3 sm:max-w-sm ${
            toast.variant === 'error' ? 'border-accent' : 'border-zinc-700'
          }`}
        >
          <span
            className={`font-bold px-1.5 py-0.5 text-[10px] shrink-0 ${
              toast.variant === 'error'
                ? 'bg-accent text-zinc-950'
                : 'bg-zinc-50 text-zinc-950'
            }`}
          >
            {toast.variant === 'error' ? 'ERR' : 'OK'}
          </span>
          <span className="flex-1 min-w-0 leading-tight break-words">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-w-[36px] min-h-[36px] -mr-1.5 flex items-center justify-center text-zinc-500 hover:text-accent font-mono text-xs shrink-0"
            aria-label="Close"
          >
            X
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
