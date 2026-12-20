import React from 'react';
import type { MiaNotification } from '../utils/notifications';
import { Icon } from './Icon';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: MiaNotification[];
  seenIds: Set<string>;
  onSelectNotification: (notification: MiaNotification) => void;
  onMarkAllRead: () => void;
}

const TONE_ICON_BG: Record<MiaNotification['tone'], string> = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
};

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  seenIds,
  onSelectNotification,
  onMarkAllRead,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !seenIds.has(n.id)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-deep-obsidian/60 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[82dvh] bg-light-surface-container-lowest rounded-t-2xl sm:rounded-xl border border-light-outline-variant shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-page-margin py-3.5 border-b border-light-outline-variant flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="notifications" className="text-[20px] text-light-secondary" />
            <h2 id="notifications-modal-title" className="font-headline text-title-md text-light-on-surface">
              Novedades
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-blanco-puro font-label text-[11px] font-bold">
                {unreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="font-label text-label-sm text-light-secondary hover:underline px-2 py-1"
              >
                Marcar leídas
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar notificaciones"
              className="w-8 h-8 rounded-full flex items-center justify-center text-light-outline hover:bg-light-surface-container-low"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-page-margin flex flex-col gap-2.5">
          {notifications.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <Icon name="notifications_none" className="text-[36px] text-light-outline" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                No tienes notificaciones por ahora.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const isUnread = !seenIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNotification(item)}
                  className={`w-full text-left rounded-lg border p-3 flex items-start gap-3 transition-colors ${
                    isUnread
                      ? 'bg-light-secondary-container/35 border-light-secondary/40 hover:bg-light-secondary-container/50'
                      : 'bg-light-surface-container-lowest border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${TONE_ICON_BG[item.tone]}`}
                  >
                    <Icon name={item.icon} className="text-[19px]" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-sm text-light-on-surface truncate">
                        {item.title}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-light-secondary" aria-label="No leída" />
                        )}
                        <Icon name="chevron_right" className="text-[18px] text-light-outline" />
                      </div>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {item.message}
                    </p>
                    {item.note && (
                      <p className="font-body text-body-sm text-light-on-surface mt-1 bg-light-surface-container-low rounded px-2 py-1">
                        {item.note}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
