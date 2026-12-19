import React from 'react';
import { useMia } from '../context/MiaContext';
import { APP_BRAND } from '../constants/app';
import { Icon } from './Icon';
import { MiaLogo } from './MiaLogo';
import { SyncStatusBadge } from './SyncStatusBadge';

interface AppHeaderProps {
  onOpenSettings: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ onOpenSettings }) => {
  const { currentUser, currentDepartment, syncStatus, logout } = useMia();
  const canOpenSettings = currentUser?.role === 'mayordomia';

  return (
    <header className="sticky top-0 z-20 bg-deep-obsidian text-blanco-puro px-page-margin py-3.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-gutter-sm min-w-0">
        <MiaLogo size={24} />
        <div className="flex flex-col min-w-0">
          <span className="font-headline text-label-lg text-blanco-puro leading-none">
            {APP_BRAND.shortName}
          </span>
          <span className="font-label text-label-sm text-light-on-primary-container truncate">
            {currentUser?.ministerio || currentUser?.cargo || currentDepartment?.name || ''}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <SyncStatusBadge
          syncStatus={syncStatus}
          interactive={canOpenSettings}
          onClick={onOpenSettings}
          title="Configuración de sincronización y respaldos"
        />

        <button
          type="button"
          onClick={logout}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary-container text-blanco-puro hover:opacity-90"
        >
          <Icon name="logout" className="text-[18px]" />
        </button>
      </div>
    </header>
  );
};
