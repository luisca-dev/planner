import React from 'react';
import { Icon } from './Icon';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  zIndexClass?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  zIndexClass = 'z-40',
  children,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} w-full sm:max-w-md sm:mx-auto bg-deep-obsidian/60 flex items-end`}
      onClick={onClose}
    >
      <div
        className="w-full max-h-[90vh] overflow-y-auto bg-light-surface-container-lowest rounded-t-xl p-gutter-lg flex flex-col gap-gutter-md animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
              {subtitle && (
                <p className="font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="w-8 h-8 rounded-full bg-light-surface-container-low flex items-center justify-center text-light-on-surface shrink-0"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
