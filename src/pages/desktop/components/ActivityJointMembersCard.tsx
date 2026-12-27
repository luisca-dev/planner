import React from 'react';
import type { ActivityDoc, ActivityStatus } from '../../../types/mia';
import { formatCurrency } from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';

const STATUS_PILL_DOT: Record<ActivityStatus, string> = {
  Aprobada: 'bg-success',
  Propuesta: 'bg-warning',
  Completada: 'bg-light-secondary',
  Observada: 'bg-warning',
  Cancelada: 'bg-light-error',
};

interface ActivityJointMembersCardProps {
  currentActivityId: string;
  jointMembers: ActivityDoc[];
  jointTotalBudget: number;
  onSelectActivity?: (activityId: string) => void;
}

export const ActivityJointMembersCard: React.FC<ActivityJointMembersCardProps> = ({
  currentActivityId,
  jointMembers,
  jointTotalBudget,
  onSelectActivity,
}) => {
  if (jointMembers.length === 0) return null;

  return (
    <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-label text-label-sm font-semibold text-light-on-surface">
          <Icon name="groups" className="text-[16px] text-light-secondary" />
          Actividad en conjunto ({jointMembers.length})
        </span>
        <span className="font-mono text-[11px] text-light-secondary font-semibold tabular-nums">
          Total: {formatCurrency(jointTotalBudget)}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        {jointMembers.map((member) => {
          const active = member._id === currentActivityId;
          const memberAmount = member.approvedBudget ?? member.requestedBudget ?? 0;
          return (
            <button
              key={member._id}
              type="button"
              onClick={() => onSelectActivity?.(member._id)}
              className={`w-full text-left px-2.5 py-1.5 rounded-sm border flex items-center justify-between gap-2 transition-colors ${
                active
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:border-light-secondary'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    active ? 'bg-violeta-check' : STATUS_PILL_DOT[member.status]
                  }`}
                />
                <span className="font-label text-label-sm truncate">{member.departmentName}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${
                    active
                      ? 'bg-blanco-puro/20 text-blanco-puro'
                      : 'bg-light-surface-container-low text-light-outline'
                  }`}
                >
                  {member.jointRole === 'organizer' ? 'Org.' : 'Colab.'}
                </span>
              </div>
              <span className="font-mono text-[11px] tabular-nums shrink-0">
                {formatCurrency(memberAmount)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
