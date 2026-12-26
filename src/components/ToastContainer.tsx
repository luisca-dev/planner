import React from 'react';
import { useToasts } from '../context/ToastContext';
import { Icon } from './Icon';

export const ToastContainer: React.FC = () => {
  const toasts = useToasts();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 left-0 right-0 z-50 w-full sm:max-w-md sm:mx-auto px-page-margin flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const style =
          toast.type === 'error'
            ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
            : toast.type === 'warning'
              ? 'bg-warning-container text-on-warning-container border-warning/30'
              : 'bg-deep-obsidian text-blanco-puro border-light-primary-container';

        const iconName =
          toast.type === 'error'
            ? 'error'
            : toast.type === 'warning'
              ? 'warning'
              : 'check_circle';

        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-slide-up pointer-events-auto flex items-start gap-2.5 px-3.5 py-3 rounded-md border shadow-lg ${style}`}
          >
            <Icon name={iconName} className="text-[18px] shrink-0 mt-0.5" />
            <p className="font-body text-body-sm leading-snug">{toast.message}</p>
          </div>
        );
      })}
    </div>
  );
};
