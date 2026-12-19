import React from 'react';
import { Icon } from './Icon';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning';
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  type = 'warning',
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 w-full sm:max-w-md sm:mx-auto bg-deep-obsidian/60 flex items-center justify-center p-page-margin">
      <div className="w-full bg-light-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md shadow-xl animate-slide-up">
        <div className="flex items-start gap-gutter-sm">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              type === 'danger'
                ? 'bg-light-error-container text-light-on-error-container'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            <Icon name="warning" className="text-[20px]" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="font-headline text-title-lg text-light-on-surface">{title}</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">{message}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`py-2.5 px-3 rounded-md font-label text-label-lg ${
              type === 'danger'
                ? 'bg-light-error text-light-on-error'
                : 'bg-light-primary text-light-on-primary'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
