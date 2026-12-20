import React, { useState } from 'react';
import { useMia } from '../../context/MiaContext';
import { APP_BRAND, PLANNING_LABEL } from '../../constants/app';
import { getInitials } from '../../utils/conflicts';
import { Icon } from '../../components/Icon';
import { MiaLogo } from '../../components/MiaLogo';
import { SyncStatusBadge } from '../../components/SyncStatusBadge';
import { MayordomiaActivitiesDesktop } from './MayordomiaActivitiesDesktop';
import { MayordomiaTeamDesktop } from './MayordomiaTeamDesktop';
import { MayordomiaAcquisitionsDesktop } from './MayordomiaAcquisitionsDesktop';
import { MayordomiaReportsDesktop } from './MayordomiaReportsDesktop';

type DesktopSection = 'activities' | 'team' | 'acquisitions' | 'reports';

interface MayordomiaDesktopShellProps {
  onOpenSettings: () => void;
}

export const MayordomiaDesktopShell: React.FC<MayordomiaDesktopShellProps> = ({
  onOpenSettings,
}) => {
  const { currentUser, activities, teamMembers, acquisitions, syncStatus, logout } = useMia();
  const [activeSection, setActiveSection] = useState<DesktopSection>('activities');
  const [focusActivityId, setFocusActivityId] = useState<string | null>(null);

  const pendingActivitiesCount = activities.filter((a) => a.status === 'Propuesta').length;
  const pendingTeamCount = teamMembers.filter(
    (m) => m.status === 'Propuesto' || m.status === 'En Junta'
  ).length;
  const pendingAcquisitionsCount = acquisitions.filter(
    (a) => a.status === 'Propuesta' || a.status === 'Observada'
  ).length;

  const sectionTitle: Record<DesktopSection, string> = {
    activities: 'Aprobación de Actividades — Calendario Unificado',
    team: 'Aprobación de Equipos de Trabajo',
    acquisitions: 'Aprobación de Adquisiciones de Inventario',
    reports: 'Reportes de Mayordomía',
  };

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-light-surface">
      {/* Left Navigation Sidebar */}
      <aside className="w-64 shrink-0 bg-deep-obsidian text-blanco-puro flex flex-col">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <MiaLogo size={28} />
          <div className="min-w-0">
            <p className="font-headline text-title-md text-blanco-puro leading-none">
              {APP_BRAND.shortName}
            </p>
            <p className="font-label text-label-sm text-light-on-primary-container truncate mt-1">
              {APP_BRAND.fullName}
            </p>
          </div>
        </div>

        <nav aria-label="Navegación de Mayordomía" className="flex-1 p-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setActiveSection('activities')}
            className={`w-full px-3 py-2.5 rounded-md font-label text-label-md flex items-center justify-between gap-2 transition-colors ${
              activeSection === 'activities'
                ? 'bg-light-secondary text-blanco-puro'
                : 'text-light-on-primary-container hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon name="event_available" className="text-[20px] shrink-0" />
              <span className="truncate">Actividades</span>
            </span>
            {pendingActivitiesCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-label-sm">
                {pendingActivitiesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('team')}
            className={`w-full px-3 py-2.5 rounded-md font-label text-label-md flex items-center justify-between gap-2 transition-colors ${
              activeSection === 'team'
                ? 'bg-light-secondary text-blanco-puro'
                : 'text-light-on-primary-container hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon name="groups" className="text-[20px] shrink-0" />
              <span className="truncate">Equipos de Trabajo</span>
            </span>
            {pendingTeamCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-label-sm">
                {pendingTeamCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('acquisitions')}
            className={`w-full px-3 py-2.5 rounded-md font-label text-label-md flex items-center justify-between gap-2 transition-colors ${
              activeSection === 'acquisitions'
                ? 'bg-light-secondary text-blanco-puro'
                : 'text-light-on-primary-container hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon name="shopping_cart_checkout" className="text-[20px] shrink-0" />
              <span className="truncate">Adquisiciones</span>
            </span>
            {pendingAcquisitionsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-label-sm">
                {pendingAcquisitionsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('reports')}
            className={`w-full px-3 py-2.5 rounded-md font-label text-label-md flex items-center justify-between gap-2 transition-colors ${
              activeSection === 'reports'
                ? 'bg-light-secondary text-blanco-puro'
                : 'text-light-on-primary-container hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon name="bar_chart" className="text-[20px] shrink-0" />
              <span className="truncate">Reportes</span>
            </span>
          </button>
        </nav>

        <div className="p-4 border-t border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-light-primary-container flex items-center justify-center font-headline text-label-sm shrink-0">
              {getInitials(currentUser?.fullName || 'Mayordomía')}
            </div>
            <div className="min-w-0">
              <p className="font-label text-label-md text-blanco-puro truncate">
                {currentUser?.fullName || 'Mayordomía'}
              </p>
              <p className="font-label text-label-sm text-light-on-primary-container truncate">
                Mayordomía
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="w-8 h-8 rounded-full bg-light-primary-container flex items-center justify-center hover:opacity-90 shrink-0"
          >
            <Icon name="logout" className="text-[18px]" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface truncate">
              {sectionTitle[activeSection]}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm shrink-0">
              {PLANNING_LABEL}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <SyncStatusBadge
              syncStatus={syncStatus}
              interactive
              onClick={onOpenSettings}
              title="Configuración de sincronización y respaldos"
            />
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-hidden">
          {activeSection === 'activities' && (
            <MayordomiaActivitiesDesktop
              initialActivityId={focusActivityId}
              onConsumeInitialActivity={() => setFocusActivityId(null)}
            />
          )}
          {activeSection === 'team' && <MayordomiaTeamDesktop />}
          {activeSection === 'acquisitions' && <MayordomiaAcquisitionsDesktop />}
          {activeSection === 'reports' && (
            <MayordomiaReportsDesktop
              onResolveInCalendar={(activityId) => {
                setFocusActivityId(activityId);
                setActiveSection('activities');
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
};
