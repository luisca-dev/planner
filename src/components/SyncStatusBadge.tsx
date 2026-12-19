import React from 'react';
import type { SyncStatus } from '../types/mia';
import { SYNC_STATUS_LABELS } from '../constants/db';

interface SyncStatusBadgeProps {
  syncStatus: SyncStatus;
  interactive?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
}

const DOT_CLASS_BY_STATUS: Record<SyncStatus, string> = {
  online: 'bg-emerald-400',
  syncing: 'bg-amber-400 animate-pulse',
  error: 'bg-rose-400',
  local: 'bg-slate-400',
};

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  syncStatus,
  interactive = false,
  onClick,
  title,
  className = 'px-2.5 py-1.5',
}) => {
  const content = (
    <>
      <span className={`w-2 h-2 rounded-full ${DOT_CLASS_BY_STATUS[syncStatus]}`} />
      <span className="font-label text-label-sm">{SYNC_STATUS_LABELS[syncStatus]}</span>
    </>
  );

  const baseClass = `inline-flex items-center gap-1.5 rounded-full bg-light-primary-container text-light-on-primary-container ${className}`;

  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className={`${baseClass} hover:opacity-90 transition-opacity`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
};
