import React from 'react';
import type { ActivityDoc, ActivityStatus } from '../../../types/mia';
import { formatRecurrenceSummary } from '../../../utils/recurrence';
import { Icon } from '../../../components/Icon';

interface RecurringActivitiesStripProps {
  recurringActivities: ActivityDoc[];
  selectedId: string | null;
  selectedJointGroupId?: string | null;
  jointGroupsById: Map<string, ActivityDoc[]>;
  activityFlags: Map<string, { hasConflict: boolean; overBudget: boolean }>;
  statusDotClass: Record<ActivityStatus, string>;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSelectActivity: (id: string) => void;
}

export const RecurringActivitiesStrip: React.FC<RecurringActivitiesStripProps> = ({
  recurringActivities,
  selectedId,
  selectedJointGroupId,
  jointGroupsById,
  activityFlags,
  statusDotClass,
  expanded,
  onToggleExpanded,
  onSelectActivity,
}) => {
  if (recurringActivities.length === 0) return null;

  const pendingCount = recurringActivities.filter(
    (act) => act.status === 'Propuesta' || act.status === 'Observada'
  ).length;

  return (
    <section
      aria-label="Actividades recurrentes del mes"
      className="shrink-0 mx-6 mb-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggleExpanded}
        aria-expanded={expanded}
        className="w-full px-3.5 py-2 flex items-center justify-between gap-3 bg-light-surface-container-low/60 hover:bg-light-surface-container-low transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Icon name="repeat" className="text-[16px] text-light-secondary shrink-0" />
          <span className="font-label text-label-md text-light-on-surface truncate">
            Recurrentes del mes ({recurringActivities.length})
          </span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-[10px] shrink-0">
              {pendingCount} pendiente{pendingCount === 1 ? '' : 's'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-light-outline shrink-0">
          <span className="font-body text-[11px] hidden sm:inline">
            {expanded ? 'Ocultar' : 'Mostrar'}
          </span>
          <Icon
            name={expanded ? 'expand_less' : 'expand_more'}
            className="text-[18px]"
          />
        </div>
      </button>

      {expanded && (
        <div className="px-3.5 py-2.5 flex flex-wrap gap-1.5">
          {recurringActivities.map((act) => {
            const groupMembers = act.jointGroupId
              ? (jointGroupsById.get(act.jointGroupId) || []).filter(
                  (m) => m.status !== 'Cancelada'
                )
              : [];
            const isJoint = groupMembers.length > 1;
            const isSelected =
              act._id === selectedId ||
              Boolean(
                selectedJointGroupId &&
                  act.jointGroupId &&
                  selectedJointGroupId === act.jointGroupId
              );
            const hasConflict = isJoint
              ? groupMembers.some((m) => activityFlags.get(m._id)?.hasConflict)
              : Boolean(activityFlags.get(act._id)?.hasConflict);
            const overBudget = isJoint
              ? groupMembers.some((m) => activityFlags.get(m._id)?.overBudget)
              : Boolean(activityFlags.get(act._id)?.overBudget);
            const hasAlert = hasConflict || overBudget;
            const deptDisplay = isJoint
              ? `${act.departmentName} +${groupMembers.length - 1}`
              : act.departmentName;
            const summary = formatRecurrenceSummary(act.recurrence);

            return (
              <button
                key={act.jointGroupId || act._id}
                type="button"
                onClick={() => onSelectActivity(act._id)}
                title={`${deptDisplay}: ${act.title} — ${summary}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-left transition-all max-w-full ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary border-light-primary shadow-sm'
                    : hasAlert
                      ? 'bg-light-error-container/40 text-light-on-surface border-light-error/40 hover:bg-light-error-container/65'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant/70 hover:bg-light-surface-container'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isSelected ? 'bg-violeta-check' : statusDotClass[act.status]
                  }`}
                />
                <span className="font-label text-[11px] truncate max-w-[300px]">
                  <span className="font-semibold">{deptDisplay}</span> · {act.title}
                </span>
                {summary && (
                  <span
                    className={`font-body text-[10px] truncate max-w-[160px] hidden xl:inline ${
                      isSelected ? 'text-light-on-primary/75' : 'text-light-outline'
                    }`}
                  >
                    ({summary})
                  </span>
                )}
                {isJoint && (
                  <Icon
                    name="groups"
                    className={`text-[12px] shrink-0 ${
                      isSelected ? 'text-violeta-check' : 'text-light-secondary'
                    }`}
                  />
                )}
                {hasConflict && (
                  <Icon
                    name="event_busy"
                    className={`text-[13px] shrink-0 ${
                      isSelected ? 'text-amber-300' : 'text-light-error'
                    }`}
                  />
                )}
                {overBudget && (
                  <Icon
                    name="payments"
                    className={`text-[13px] shrink-0 ${
                      isSelected ? 'text-amber-300' : 'text-warning'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
