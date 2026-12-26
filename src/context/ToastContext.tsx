import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ToastMessage } from '../types/mia';
import { TOAST_TIMEOUT_MS } from '../constants/db';

interface ToastActions {
  showToast: (message: string, type?: ToastMessage['type']) => void;
}

const ToastStateContext = createContext<ToastMessage[] | undefined>(undefined);
const ToastActionsContext = createContext<ToastActions | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_TIMEOUT_MS);
    timersRef.current.add(timer);
  }, []);

  const actions = useMemo<ToastActions>(() => ({ showToast }), [showToast]);

  return (
    <ToastActionsContext.Provider value={actions}>
      <ToastStateContext.Provider value={toasts}>{children}</ToastStateContext.Provider>
    </ToastActionsContext.Provider>
  );
};

export function useToasts(): ToastMessage[] {
  const ctx = useContext(ToastStateContext);
  if (ctx === undefined) throw new Error('useToasts must be used within ToastProvider');
  return ctx;
}

export function useToast(): ToastActions {
  const ctx = useContext(ToastActionsContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
