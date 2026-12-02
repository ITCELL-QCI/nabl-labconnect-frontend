'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/lib/cx';

export type ToastTone = 'default' | 'bad';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastApi {
  /** Shows a message for a few seconds. A new toast replaces the one on screen. */
  toast: (message: string, options?: { tone?: ToastTone }) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
const DURATION_MS = 3800;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seq = useRef(0);

  const toast = useCallback<ToastApi['toast']>((message, options) => {
    clearTimeout(timer.current);
    seq.current += 1;
    setCurrent({ id: seq.current, message, tone: options?.tone ?? 'default' });
    timer.current = setTimeout(() => setCurrent(null), DURATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* The live region is always present so screen readers announce what appears in it. */}
      <div role="status" aria-live="polite">
        {current ? (
          <div
            key={current.id}
            className={cx(
              'fixed bottom-[calc(24px+env(safe-area-inset-bottom,0px))] left-1/2 z-[70] max-w-[min(520px,calc(100%-24px))] -translate-x-1/2 rounded-[10px] px-4 py-[11px] text-[14px] shadow-[0_6px_24px_rgba(0,0,0,.18)] max-[880px]:bottom-[calc(84px+env(safe-area-inset-bottom,0px))]',
              current.tone === 'bad' ? 'bg-bad text-white' : 'bg-ink text-surface',
            )}
          >
            {current.message}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
