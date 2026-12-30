import React, { useMemo, useState } from 'react';
import type { ActivityDoc, ActivityStatus } from '../../../types/mia';
import { formatCurrency, formatDisplayDate, getEffectiveDate } from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';
import { ConfirmModal } from '../../../components/ConfirmModal';

const STATUS_PILL_DOT: Record<ActivityStatus, string> = {
  Aprobada: 'bg-success',
  Propuesta: 'bg-warning',
  Completada: 'bg-light-secondary',
  Observada: 'bg-warning',
  Cancelada: 'bg-light-error',
};

interface ActivityJointMembersCardProps {
  activity: ActivityDoc;
  allActivities: ActivityDoc[];
  jointMembers: ActivityDoc[];
  jointTotalBudget: number;
  onSelectActivity?: (activityId: string) => void;
  onUnlinkMember?: (memberActivityId: string) => Promise<void>;
  onLinkActivity?: (baseActivityId: string, targetActivityId: string) => Promise<void>;
}

export const ActivityJointMembersCard: React.FC<ActivityJointMembersCardProps> = ({
  activity,
  allActivities,
  jointMembers,
  jointTotalBudget,
  onSelectActivity,
  onUnlinkMember,
  onLinkActivity,
}) => {
  const [unlinkTarget, setUnlinkTarget] = useState<ActivityDoc | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const [search, setSearch] = useState('');
  const [linkingId, setLinkingId] = useState<string | null>(null);

  const effectiveDate = getEffectiveDate(activity);

  const groupDeptIds = useMemo(() => {
    const set = new Set<string>([activity.departmentId]);
    for (const m of jointMembers) {
      if (m.status !== 'Cancelada') set.add(m.departmentId);
    }
    return set;
  }, [activity.departmentId, jointMembers]);

  const candidates = useMemo(() => {
    if (!isLinking) return [];
    const q = search.trim().toLowerCase();
    return allActivities
      .filter((a) => {
        if (a._id === activity._id) return false;
        if (a.jointGroupId) return false;
        if (groupDeptIds.has(a.departmentId)) return false;
        if (q) {
          const hay = `${a.departmentName} ${a.title}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sameA = getEffectiveDate(a) === effectiveDate ? 0 : 1;
        const sameB = getEffectiveDate(b) === effectiveDate ? 0 : 1;
        if (sameA !== sameB) return sameA - sameB;
        const cancA = a.status === 'Cancelada' ? 1 : 0;
        const cancB = b.status === 'Cancelada' ? 1 : 0;
        if (cancA !== cancB) return cancA - cancB;
        return getEffectiveDate(a).localeCompare(getEffectiveDate(b));
      })
      .slice(0, 12);
  }, [isLinking, allActivities, activity._id, groupDeptIds, search, effectiveDate]);

  const handleLink = async (targetId: string) => {
    if (!onLinkActivity) return;
    setLinkingId(targetId);
    try {
      await onLinkActivity(activity._id, targetId);
      setIsLinking(false);
      setSearch('');
    } catch {
      // Toast shown by MiaActions
    } finally {
      setLinkingId(null);
    }
  };

  if (jointMembers.length === 0 && !onLinkActivity) return null;

  return (
    <>
      <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm font-semibold text-light-on-surface">
            <Icon name="groups" className="text-[16px] text-light-secondary" />
            {jointMembers.length > 0
              ? `Actividad en conjunto (${jointMembers.length})`
              : 'Actividad individual'}
          </span>
          {jointMembers.length > 0 ? (
            <span className="font-mono text-[11px] text-light-secondary font-semibold tabular-nums">
              Total: {formatCurrency(jointTotalBudget)}
            </span>
          ) : (
            onLinkActivity && (
              <button
                type="button"
                onClick={() => setIsLinking((v) => !v)}
                className="inline-flex items-center gap-1 font-label text-[11px] text-light-secondary hover:underline"
              >
                <Icon name={isLinking ? 'close' : 'link'} className="text-[14px]" />
                <span>{isLinking ? 'Cerrar' : 'Asociar actividad'}</span>
              </button>
            )
          )}
        </div>

        {jointMembers.length > 0 && (
          <div className="flex flex-col gap-1">
            {jointMembers.map((member) => {
              const active = member._id === activity._id;
              const memberAmount = member.approvedBudget ?? member.requestedBudget ?? 0;
              const canUnlink = Boolean(onUnlinkMember && member.jointRole === 'collaborator');
              return (
                <div key={member._id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectActivity?.(member._id)}
                    className={`flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-sm border flex items-center justify-between gap-2 transition-colors ${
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
                      <span className="font-label text-label-sm truncate">
                        {member.departmentName}
                      </span>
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
                  {canUnlink && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUnlinkTarget(member);
                      }}
                      title={`Desvincular a ${member.departmentName}`}
                      aria-label={`Desvincular a ${member.departmentName}`}
                      className="w-7 h-7 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-outline hover:border-light-error hover:text-light-error flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Icon name="link_off" className="text-[15px]" />
                    </button>
                  )}
                </div>
              );
            })}

            {onLinkActivity && (
              <button
                type="button"
                onClick={() => setIsLinking((v) => !v)}
                className="self-start inline-flex items-center gap-1 font-label text-[11px] text-light-secondary hover:underline pt-0.5"
              >
                <Icon name={isLinking ? 'close' : 'add'} className="text-[14px]" />
                <span>{isLinking ? 'Cancelar asociación' : 'Asociar otro ministerio'}</span>
              </button>
            )}
          </div>
        )}

        {isLinking && onLinkActivity && (
          <div className="flex flex-col gap-2 pt-1.5 border-t border-light-outline-variant/70">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por departamento o título..."
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:outline-none"
            />
            {candidates.length === 0 ? (
              <p className="font-body text-[11px] text-light-outline">
                No hay actividades independientes disponibles para asociar.
              </p>
            ) : (
              <div className="flex flex-col gap-1 max-h-[200px] overflow-y-auto">
                {candidates.map((cand) => {
                  const candDate = getEffectiveDate(cand);
                  const isSameDate = candDate === effectiveDate;
                  const isCancelled = cand.status === 'Cancelada';
                  return (
                    <button
                      key={cand._id}
                      type="button"
                      disabled={linkingId === cand._id}
                      onClick={() => handleLink(cand._id)}
                      title={
                        isCancelled
                          ? 'Reactivar esta actividad como Propuesta y asociarla'
                          : 'Asociar esta actividad'
                      }
                      className="w-full text-left px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-secondary hover:bg-light-secondary-container/20 flex items-center justify-between gap-2 disabled:opacity-50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="font-label text-label-sm text-light-on-surface truncate">
                            {cand.departmentName} — {cand.title}
                          </p>
                          {isCancelled && (
                            <span className="px-1.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-[9px] shrink-0">
                              Cancelada
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-light-outline tabular-nums">
                          {formatDisplayDate(candDate)} · {cand.timeSlot}
                          {isSameDate ? ' · Misma fecha' : ''}
                          {isCancelled ? ' · Se reactivará' : ''}
                        </p>
                      </div>
                      <Icon name="link" className="text-[16px] text-light-secondary shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(unlinkTarget)}
        onClose={() => setUnlinkTarget(null)}
        onConfirm={() => {
          if (unlinkTarget && onUnlinkMember) {
            onUnlinkMember(unlinkTarget._id);
          }
        }}
        title="Desvincular ministerio"
        message={
          unlinkTarget
            ? `¿Deseas desvincular a ${unlinkTarget.departmentName} de esta actividad en conjunto? Su actividad quedará marcada como Cancelada (podrás reactivarla o volver a vincularla luego).`
            : ''
        }
        confirmText="Sí, desvincular"
        type="warning"
      />
    </>
  );
};
