import React, { useEffect, useState } from 'react';
import { useMia } from '../context/MiaContext';
import { ACTIVITY_STATUSES, ACTIVITY_STATUS_META } from '../constants/db';
import { UI_LABELS } from '../constants/app';
import type { ActivityDoc, ActivityStatus } from '../types/mia';
import {
  findActivityConflicts,
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  getConflictOverlapDates,
  getSharedConflictSpaces,
} from '../utils/conflicts';
import {
  expandActivityOccurrences,
  formatRecurrenceSummary,
  isRecurringActivity,
} from '../utils/recurrence';
import { Icon } from '../components/Icon';
import { ConfirmModal } from '../components/ConfirmModal';
import { PriorityIcons } from '../components/PriorityBadge';
import { SectionHeader } from '../components/SectionHeader';
import { FilterTabs } from '../components/FilterTabs';
import { StatusIcon } from '../components/StatusIcon';

interface ActivitiesViewProps {
  onOpenPropose: () => void;
  onEditActivity: (activity: ActivityDoc) => void;
  focusActivityId?: string | null;
  focusNonce?: number;
}

type FilterKey = 'Todas' | ActivityStatus;

export const ActivitiesView: React.FC<ActivitiesViewProps> = ({
  onOpenPropose,
  onEditActivity,
  focusActivityId,
  focusNonce,
}) => {
  const { currentDepartment, activities, strategicPriorities, cancelActivity } = useMia();
  const [filter, setFilter] = useState<FilterKey>('Todas');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusActivityId) return;
    setFilter('Todas');
    setHighlightedId(focusActivityId);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`activity-card-${focusActivityId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    const clearTimer = window.setTimeout(() => {
      setHighlightedId((prev) => (prev === focusActivityId ? null : prev));
    }, 2800);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusActivityId, focusNonce]);

  if (!currentDepartment) return null;

  const myActivities = activities.filter((a) => a.departmentId === currentDepartment._id);
  const activeOnly = myActivities.filter((a) => a.status !== 'Cancelada');
  const totalCommitted = activeOnly.reduce(
    (sum, a) =>
      sum +
      (a.status === 'Aprobada' || a.status === 'Completada'
        ? (a.approvedBudget ?? a.requestedBudget ?? 0)
        : (a.requestedBudget || 0)),
    0
  );
  const remaining = currentDepartment.maxBudget - totalCommitted;

  const tabs: { key: FilterKey; label: string; icon?: string }[] = [
    { key: 'Todas', label: `Todas (${myActivities.length})` },
    ...ACTIVITY_STATUSES.map((status) => {
      const count = myActivities.filter((a) => a.status === status).length;
      return {
        key: status,
        label: `${ACTIVITY_STATUS_META[status].pluralLabel} (${count})`,
        icon: ACTIVITY_STATUS_META[status].icon,
      };
    }),
  ];

  const visible = filter === 'Todas' ? myActivities : myActivities.filter((a) => a.status === filter);

  return (
    <div className="flex flex-col gap-gutter-md">
      <SectionHeader
        title="Actividades"
        subtitle={
          currentDepartment.maxBudget <= 0 ? (
            `Presupuesto: ${UI_LABELS.noBudgetCap}`
          ) : remaining < 0 ? (
            <span className="text-light-error font-medium">
              Déficit: -{formatCurrency(Math.abs(remaining))} (tope {formatCurrency(currentDepartment.maxBudget)})
            </span>
          ) : (
            `Disponible: ${formatCurrency(remaining)} de ${formatCurrency(currentDepartment.maxBudget)}`
          )
        }
        action={{
          label: UI_LABELS.propose,
          icon: 'add',
          onClick: onOpenPropose,
        }}
      />

      <FilterTabs
        tabs={tabs}
        activeKey={filter}
        onChange={setFilter}
        ariaLabel="Estados de actividad"
      />

      {/* Lista */}
      <section className="flex flex-col gap-gutter-md">
        {visible.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay actividades en este estado.
            </p>
          </div>
        ) : (
          visible.map((act) => {
            const badge = ACTIVITY_STATUS_META[act.status];
            const conflicts = findActivityConflicts(act, activities);
            const prioIds = act.strategicPriorityIds?.length
              ? act.strategicPriorityIds
              : act.strategicPriorityId
                ? [act.strategicPriorityId]
                : [];
            const actPriorities = strategicPriorities.filter((p) => prioIds.includes(p.id));
            const isApproved = act.status === 'Aprobada' || act.status === 'Completada';
            const canEditOrCancel = act.status === 'Propuesta' || act.status === 'Observada';
            return (
              <article
                id={`activity-card-${act._id}`}
                key={act._id}
                className={`bg-light-surface-container-lowest border rounded-lg p-gutter-md flex flex-col gap-gutter-sm transition-shadow ${
                  highlightedId === act._id
                    ? 'border-light-secondary ring-2 ring-light-secondary/40'
                    : 'border-light-outline-variant'
                }`}
              >
                <header className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-md text-light-on-surface leading-snug">
                    <PriorityIcons priorities={actPriorities} />
                    <StatusIcon icon={badge.icon} badgeClass={badge.badgeClass} label={act.status} />
                    {act.title}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {act.space} · {act.timeSlot}
                  </p>
                  {isRecurringActivity(act.recurrence) && (
                    <p className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary mt-0.5">
                      <Icon name="repeat" className="text-[14px] shrink-0" />
                      <span>
                        {formatRecurrenceSummary(act.recurrence)} (
                        {expandActivityOccurrences(act).length}{' '}
                        {expandActivityOccurrences(act).length === 1 ? 'fecha' : 'fechas'})
                      </span>
                    </p>
                  )}
                </header>

                {act.description && (
                  <p className="font-body text-body-md text-light-on-surface-variant">{act.description}</p>
                )}

                {conflicts.length > 0 && (
                  <div className="flex items-start gap-gutter-sm p-2.5 rounded-md bg-light-error-container text-light-on-error-container">
                    <Icon name="warning" className="text-[18px] shrink-0 mt-0.5" />
                    <p className="font-body text-body-sm">
                      Conflicto:{' '}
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
                  </div>
                )}

                {act.mayordomiaNote && (
                  <div
                    className={`flex items-start gap-gutter-sm p-2.5 rounded-md ${
                      act.status === 'Observada'
                        ? 'bg-warning-container text-on-warning-container'
                        : act.status === 'Cancelada'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    <Icon name={act.status === 'Observada' ? 'rate_review' : 'comment'} className="text-[18px] shrink-0 mt-0.5" />
                    <p className="font-body text-body-sm">
                      <span className="font-semibold">
                        {act.status === 'Observada' ? 'Observación de Mayordomía: ' : 'Nota de Mayordomía: '}
                      </span>
                      {act.mayordomiaNote}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <div>
                    <p className="font-label text-label-sm text-light-outline">
                      {isApproved && act.approvedDate ? 'Fecha aprobada' : 'Fecha solicitada'}
                    </p>
                    <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {isApproved
                        ? formatDateRange(act.approvedDate || act.requestedDate, act.approvedEndDate || act.requestedEndDate)
                        : formatDateRange(act.requestedDate, act.requestedEndDate)}
                    </p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-light-outline">
                      {isApproved ? 'Presupuesto aprobado' : 'Presupuesto solicitado'}
                    </p>
                    <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {formatCurrency(isApproved ? (act.approvedBudget ?? act.requestedBudget) : act.requestedBudget)}
                    </p>
                  </div>
                </div>

                {canEditOrCancel && (
                  <div className="pt-gutter-xs flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() => onEditActivity(act)}
                      className="inline-flex items-center gap-1 font-label text-label-md text-light-secondary hover:underline"
                    >
                      <Icon name="edit" className="text-[16px]" />
                      <span>Editar propuesta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTargetId(act._id)}
                      className="font-label text-label-md text-light-error hover:underline"
                    >
                      Cancelar propuesta
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(cancelTargetId)}
        onClose={() => setCancelTargetId(null)}
        onConfirm={() => {
          if (cancelTargetId) cancelActivity(cancelTargetId);
        }}
        title="Cancelar propuesta"
        message="¿Seguro que deseas marcar esta actividad como Cancelada? Ya no ocupará espacio ni presupuesto."
        confirmText="Sí, cancelar"
        type="danger"
      />
    </div>
  );
};
