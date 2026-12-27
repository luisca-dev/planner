import React, { useMemo } from 'react';
import { useMia } from '../context/MiaContext';
import { ACTIVITY_STATUS_META } from '../constants/db';
import { UI_LABELS } from '../constants/app';
import { summarizeChurchAnnualPlan } from '../utils/annualPlan';
import {
  findActivityConflicts,
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  getAcquisitionCommittedCost,
  getActivityCommittedBudget,
  getConflictOverlapDates,
  getSharedConflictSpaces,
  isActivityApproved,
  isTeamMemberPending,
} from '../utils/conflicts';
import { formatRecurrenceSummary, isRecurringActivity } from '../utils/recurrence';
import { Icon } from '../components/Icon';
import { PriorityIcons } from '../components/PriorityBadge';
import { StatusIcon } from '../components/StatusIcon';
import type { MainTab } from '../components/BottomNav';
import type { MiaNotification } from '../utils/notifications';

interface HomeViewProps {
  onNavigateTab: (tab: MainTab) => void;
  onOpenPropose: () => void;
  onOpenAnnualPlan?: () => void;
  unreadNotifications?: MiaNotification[];
  onOpenNotifications?: () => void;
  onDismissNotifications?: () => void;
  onSelectNotification?: (notification: MiaNotification) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigateTab,
  onOpenPropose,
  onOpenAnnualPlan,
  unreadNotifications = [],
  onOpenNotifications,
  onDismissNotifications,
  onSelectNotification,
}) => {
  const {
    currentUser,
    currentDepartment,
    isElderAdvisor,
    activities,
    teamMembers,
    inventoryItems,
    inventoryLoans,
    acquisitions,
    spiritualReminders,
    strategicPriorities,
  } = useMia();

  const annualSummary = useMemo(
    () =>
      currentDepartment
        ? summarizeChurchAnnualPlan(activities, currentDepartment.year)
        : { totalActivities: 0, totalDepartments: 0 },
    [activities, currentDepartment]
  );

  if (!currentUser || !currentDepartment) return null;

  const myActivities = activities.filter((a) => a.departmentId === currentDepartment._id);
  const activeActivities = myActivities.filter((a) => a.status !== 'Cancelada');
  const myTeam = teamMembers.filter((m) => m.departmentId === currentDepartment._id);
  const myInventoryItems = inventoryItems.filter(
    (i) => i.departmentId === currentDepartment._id && i.status !== 'Baja'
  );
  const myActiveLoans = inventoryLoans.filter(
    (l) => l.departmentId === currentDepartment._id && l.status === 'En préstamo'
  );
  const myAcquisitions = acquisitions.filter(
    (a) => a.departmentId === currentDepartment._id && a.status !== 'Cancelada'
  );
  const totalAcquisitionsCost = myAcquisitions.reduce(
    (sum, a) => sum + getAcquisitionCommittedCost(a),
    0
  );

  const totalPending = activeActivities
    .filter((a) => !isActivityApproved(a.status))
    .reduce((sum, a) => sum + (a.requestedBudget || 0), 0);
  const totalApproved = activeActivities
    .filter((a) => isActivityApproved(a.status))
    .reduce((sum, a) => sum + getActivityCommittedBudget(a), 0);
  const totalCommitted = activeActivities.reduce(
    (sum, a) => sum + getActivityCommittedBudget(a),
    0
  );

  const maxBudget = currentDepartment.maxBudget || 0;
  const remaining = maxBudget - totalCommitted;
  const isOverBudget = maxBudget > 0 && remaining < 0;
  const committedPct = maxBudget > 0 ? Math.round((totalCommitted / maxBudget) * 100) : 0;

  const conflictCount = activeActivities.filter(
    (a) => findActivityConflicts(a, activities).length > 0
  ).length;
  const pendingTeamCount = myTeam.filter((m) => isTeamMemberPending(m.status)).length;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Saludo y Contexto */}
      <section className="flex items-start justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Hola, {currentUser.fullName}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {isElderAdvisor
              ? `Anciano consejero · ${currentDepartment.name} · Año ${currentDepartment.year}`
              : currentUser.ministerio
                ? `${currentUser.cargo || 'Director'} · ${currentUser.ministerio} · Año ${currentDepartment.year}`
                : `${currentUser.cargo || currentDepartment.name} · Año ${currentDepartment.year}`}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm shrink-0 ${
            isElderAdvisor
              ? 'bg-light-secondary-container text-light-on-secondary-container'
              : 'bg-success-container text-on-success-container'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isElderAdvisor ? 'bg-light-secondary' : 'bg-success'
            }`}
          />
          {isElderAdvisor ? 'Consejería' : 'Activo'}
        </span>
      </section>

      {/* Banner llamativo de novedades de Mayordomía */}
      {unreadNotifications.length === 1 && (() => {
        const n = unreadNotifications[0];
        const toneCard =
          n.tone === 'success'
            ? 'bg-success-container text-on-success-container border-success/30'
            : n.tone === 'warning'
              ? 'bg-warning-container text-on-warning-container border-warning/30'
              : 'bg-light-error-container text-light-on-error-container border-light-error/30';
        return (
          <section className={`rounded-lg border p-gutter-md flex items-start gap-gutter-sm ${toneCard}`}>
            <Icon name={n.icon} className="text-[28px] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <h2 className="font-headline text-title-md leading-snug">{n.title}</h2>
              <p className="font-body text-body-sm">{n.message}</p>
              {n.note && (
                <p className="font-body text-body-sm opacity-90 bg-blanco-puro/40 rounded px-2 py-1 mt-0.5">
                  {n.note}
                </p>
              )}
              <div className="flex items-center gap-3 pt-1">
                {onSelectNotification && (
                  <button
                    type="button"
                    onClick={() => onSelectNotification(n)}
                    className="font-label text-label-md underline"
                  >
                    Ver
                  </button>
                )}
                {onDismissNotifications && (
                  <button
                    type="button"
                    onClick={onDismissNotifications}
                    className="font-label text-label-sm opacity-80 hover:opacity-100"
                  >
                    Entendido
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {unreadNotifications.length > 1 && (() => {
        const approvedCount = unreadNotifications.filter((n) => n.tone === 'success').length;
        const observedCount = unreadNotifications.filter((n) => n.tone === 'warning').length;
        const rejectedCount = unreadNotifications.filter((n) => n.tone === 'error').length;
        const summaryParts: string[] = [];
        if (approvedCount > 0) summaryParts.push(`${approvedCount} aprobada(s)`);
        if (observedCount > 0) summaryParts.push(`${observedCount} observada(s)`);
        if (rejectedCount > 0) summaryParts.push(`${rejectedCount} rechazada(s)`);
        const hasAttention = observedCount > 0 || rejectedCount > 0;
        return (
          <section
            className={`rounded-lg border p-gutter-md flex items-start gap-gutter-sm ${
              hasAttention
                ? 'bg-warning-container text-on-warning-container border-warning/30'
                : 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/30'
            }`}
          >
            <Icon name="notifications_active" className="text-[28px] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <h2 className="font-headline text-title-md leading-snug">
                Tienes {unreadNotifications.length} novedades de Mayordomía
              </h2>
              <p className="font-body text-body-sm">{summaryParts.join(' · ')}</p>
              <div className="flex items-center gap-3 pt-1">
                {onOpenNotifications && (
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    className="font-label text-label-md underline"
                  >
                    Ver novedades
                  </button>
                )}
                {onDismissNotifications && (
                  <button
                    type="button"
                    onClick={onDismissNotifications}
                    className="font-label text-label-sm opacity-80 hover:opacity-100"
                  >
                    Marcar leídas
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Vida espiritual (data-driven: oculto si no hay recordatorios en DB) */}
      {spiritualReminders.length > 0 && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md text-light-on-surface">Vida espiritual</h2>
            <Icon name="church" className="text-[20px] text-light-secondary" />
          </div>
          <div className="grid grid-cols-1 gap-2">
            {spiritualReminders.map((rem) => (
              <div key={rem._id} className="flex items-center gap-gutter-sm p-2.5 rounded-md bg-light-surface-container-low">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    rem.accent === 'warning'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-secondary-container text-light-on-secondary-container'
                  }`}
                >
                  <Icon name={rem.icon || 'church'} className="text-[18px]" />
                </div>
                <div>
                  <p className="font-label text-label-md text-light-on-surface">{rem.title}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{rem.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Presupuesto Operativo Anual */}
      <section className="bg-deep-obsidian text-blanco-puro rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-title-md text-blanco-puro">
              Presupuesto Operativo {currentDepartment.year}
            </h2>
            <p className="font-body text-body-sm text-light-on-primary-container">
              Tope máximo asignado al departamento
            </p>
          </div>
          <span className="font-mono text-title-lg text-blanco-puro tabular-nums shrink-0">
            {maxBudget > 0 ? formatCurrency(maxBudget) : 'Sin tope'}
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-light-primary-container overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverBudget ? 'bg-rose-500' : 'bg-violeta-check'
            }`}
            style={{ width: `${Math.min(100, committedPct)}%` }}
          />
        </div>

        <div className="flex items-center justify-between font-label text-label-sm text-light-on-primary-container tabular-nums">
          <span>{committedPct}% comprometido</span>
          {maxBudget <= 0 ? (
            <span>Tope pendiente</span>
          ) : isOverBudget ? (
            <span className="text-rose-300 font-semibold">
              Déficit: -{formatCurrency(Math.abs(remaining))}
            </span>
          ) : (
            <span>Quedan {formatCurrency(remaining)}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm pt-2 border-t border-light-primary-container">
          <div>
            <p className="font-label text-label-sm text-light-on-primary-container">Por aprobar</p>
            <p className="font-mono text-title-md text-blanco-puro tabular-nums">{formatCurrency(totalPending)}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-primary-container">Aprobado</p>
            <p className="font-mono text-title-md text-blanco-puro tabular-nums">{formatCurrency(totalApproved)}</p>
          </div>
        </div>
      </section>

      {/* Resumen Rápido */}
      <section className="grid grid-cols-2 gap-gutter-sm">
        <button
          type="button"
          onClick={() => onNavigateTab('activities')}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md text-left flex flex-col gap-1 hover:border-light-secondary transition-colors"
        >
          <div className="flex items-center justify-between text-light-outline">
            <Icon name="event_note" className="text-[20px] text-light-secondary" />
            <Icon name="chevron_right" className="text-[18px]" />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {activeActivities.length}
          </span>
          <span className="font-label text-label-md text-light-on-surface">Actividades</span>
          <span className={`font-body text-body-sm ${conflictCount > 0 ? 'text-light-error' : 'text-light-outline'}`}>
            {conflictCount > 0 ? `${conflictCount} con conflicto` : 'Sin conflictos'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('team')}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md text-left flex flex-col gap-1 hover:border-light-secondary transition-colors"
        >
          <div className="flex items-center justify-between text-light-outline">
            <Icon name="groups" className="text-[20px] text-light-secondary" />
            <Icon name="chevron_right" className="text-[18px]" />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {myTeam.length}
          </span>
          <span className="font-label text-label-md text-light-on-surface">Equipo</span>
          <span className="font-body text-body-sm text-light-outline">
            {pendingTeamCount === 1 ? '1 propuesto' : `${pendingTeamCount} propuestos`}
          </span>
        </button>
      </section>

      {/* Inventario y adquisiciones */}
      <button
        type="button"
        onClick={() => onNavigateTab('inventory')}
        className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md text-left flex items-center justify-between gap-gutter-sm hover:border-light-secondary transition-colors"
      >
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="w-10 h-10 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
            <Icon name="inventory_2" className="text-[20px]" />
          </div>
          <div className="min-w-0">
            <p className="font-label text-label-md text-light-on-surface">
              Inventario y adquisiciones
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums truncate">
              {myInventoryItems.length === 0 && myAcquisitions.length === 0
                ? 'Sin bienes ni adquisiciones registrados'
                : [
                    myInventoryItems.length > 0
                      ? `${myInventoryItems.length} ${myInventoryItems.length === 1 ? 'bien' : 'bienes'}`
                      : null,
                    myActiveLoans.length > 0
                      ? `${myActiveLoans.length} en préstamo`
                      : null,
                    myAcquisitions.length > 0
                      ? `${myAcquisitions.length} ${myAcquisitions.length === 1 ? 'adquisición' : 'adquisiciones'} (${formatCurrency(totalAcquisitionsCost)})`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
          </div>
        </div>
        <Icon name="chevron_right" className="text-[20px] text-light-outline shrink-0" />
      </button>

      {/* Plan anual de la iglesia */}
      {onOpenAnnualPlan && (
        <button
          type="button"
          onClick={onOpenAnnualPlan}
          className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md text-left flex items-center justify-between gap-gutter-sm hover:border-light-secondary transition-colors"
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-10 h-10 rounded-full bg-deep-obsidian text-blanco-puro flex items-center justify-center shrink-0">
              <Icon name="calendar_month" className="text-[20px]" />
            </div>
            <div className="min-w-0">
              <p className="font-label text-label-md text-light-on-surface">
                Plan anual de la iglesia
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums truncate">
                {annualSummary.totalActivities > 0
                  ? `Mostrar plan anual ${currentDepartment.year} · ${annualSummary.totalActivities} ${annualSummary.totalActivities === 1 ? 'actividad' : 'actividades'} · ${annualSummary.totalDepartments} ${annualSummary.totalDepartments === 1 ? 'ministerio' : 'ministerios'}`
                  : `Mostrar plan anual consolidado ${currentDepartment.year}`}
              </p>
            </div>
          </div>
          <Icon name="chevron_right" className="text-[20px] text-light-outline shrink-0" />
        </button>
      )}

      {/* Próximas actividades */}
      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-light-on-surface">Próximas actividades</h2>
          {!isElderAdvisor && (
            <button
              type="button"
              onClick={onOpenPropose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-light-secondary text-light-on-secondary font-label text-label-md"
            >
              <Icon name="add" className="text-[18px]" />
              <span>{UI_LABELS.propose}</span>
            </button>
          )}
        </div>

        {activeActivities.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              Aún no hay actividades registradas para este año.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {activeActivities.slice(0, 4).map((act) => {
              const conflicts = findActivityConflicts(act, activities);
              const hasConflict = conflicts.length > 0;
              const prioIds = act.strategicPriorityIds?.length
                ? act.strategicPriorityIds
                : act.strategicPriorityId
                  ? [act.strategicPriorityId]
                  : [];
              const actPriorities = strategicPriorities.filter((p) => prioIds.includes(p.id));
              const isApproved = act.status === 'Aprobada' || act.status === 'Completada';
              return (
                <article
                  key={act._id}
                  onClick={() => onNavigateTab('activities')}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-2 cursor-pointer"
                >
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-title-md text-light-on-surface leading-snug">
                      <PriorityIcons priorities={actPriorities} />
                      <StatusIcon
                        icon={hasConflict ? 'warning' : ACTIVITY_STATUS_META[act.status].icon}
                        badgeClass={
                          hasConflict
                            ? 'bg-light-error-container text-light-on-error-container'
                            : ACTIVITY_STATUS_META[act.status].badgeClass
                        }
                        label={hasConflict ? 'Conflicto' : act.status}
                      />
                      {act.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {isApproved
                        ? formatDateRange(act.approvedDate || act.requestedDate, act.approvedEndDate || act.requestedEndDate)
                        : formatDateRange(act.requestedDate, act.requestedEndDate)}{' '}
                      · {act.space}
                    </p>
                    {isRecurringActivity(act.recurrence) && (
                      <p className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary">
                        <Icon name="repeat" className="text-[13px] shrink-0" />
                        <span className="truncate">{formatRecurrenceSummary(act.recurrence)}</span>
                      </p>
                    )}
                    {act.jointRole === 'organizer' && act.collaboratorDepartmentIds && act.collaboratorDepartmentIds.length > 0 && (
                      <p className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-secondary-container">
                        <Icon name="groups" className="text-[13px] shrink-0 text-light-secondary" />
                        <span className="truncate">
                          En conjunto (+{act.collaboratorDepartmentIds.length}{' '}
                          {act.collaboratorDepartmentIds.length === 1 ? 'dpto' : 'dptos'})
                        </span>
                      </p>
                    )}
                    {act.jointRole === 'collaborator' && (
                      <p className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-secondary-container">
                        <Icon name="groups" className="text-[13px] shrink-0 text-light-secondary" />
                        <span className="truncate">
                          En conjunto · Organiza: {act.organizerDepartmentName || 'Otro dpto'}
                        </span>
                      </p>
                    )}
                  </div>

                  {hasConflict ? (
                    <p className="font-body text-body-sm text-light-error">
                      Solapamiento con{' '}
                      {conflicts
                        .map((c) => {
                          const overlapDates = getConflictOverlapDates(act, c);
                          const datesPart =
                            overlapDates.length > 0
                              ? ` · ${formatConflictDatesSummary(overlapDates)}`
                              : '';
                          return `${c.departmentName} (${getSharedConflictSpaces(act, c).join(', ')} · ${c.timeSlot}${datesPart})`;
                        })
                        .join('; ')}
                      .
                    </p>
                  ) : (
                    <p className="font-mono text-mono-sm text-light-outline tabular-nums">
                      {isApproved
                        ? `Presupuesto aprobado: ${formatCurrency(act.approvedBudget ?? act.requestedBudget)}`
                        : `Presupuesto solicitado: ${formatCurrency(act.requestedBudget)}`}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
