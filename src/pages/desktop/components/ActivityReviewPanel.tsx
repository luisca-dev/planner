import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ACTIVITY_STATUS_META, EXTERNAL_SPACE } from '../../../constants/db';
import { CURRENCY_SYMBOL } from '../../../constants/app';
import type { ActivityReviewInput, ActivitySpacesInput } from '../../../services/miaActions';
import type {
  ActivityDoc,
  ActivityRecurrence,
  ActivityStatus,
  DepartmentDoc,
  StrategicPriority,
} from '../../../types/mia';
import {
  findActivityConflicts,
  formatCurrency,
  formatDateRange,
} from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';
import { DatePicker } from '../../../components/DatePicker';
import { PriorityBadge } from '../../../components/PriorityBadge';
import { ActivitySpacesPicker } from '../../activities/ActivitySpacesPicker';
import { MinistryBudgetCard, type MinistryBudgetInfo } from './MinistryBudgetCard';
import { ActivityOccurrencesCard } from './ActivityOccurrencesCard';
import { ActivityJointMembersCard } from './ActivityJointMembersCard';
import { ActivityConflictsCard } from './ActivityConflictsCard';

interface ActivityReviewPanelProps {
  activity: ActivityDoc;
  activities: ActivityDoc[];
  deptById: Map<string, DepartmentDoc>;
  spaces: string[];
  strategicPriorities: StrategicPriority[];
  viewMonthStart?: string;
  viewMonthEnd?: string;
  viewMonthLabel?: string;
  selectedOccurrenceDate?: string | null;
  onReview: (activityId: string, input: ActivityReviewInput) => Promise<void>;
  onToggleExcludedDate?: (activityId: string, isoDate: string) => Promise<void>;
  onUpdateSpaces?: (activityId: string, input: ActivitySpacesInput) => Promise<void>;
  onUpdateRecurrence?: (
    activityId: string,
    recurrence: ActivityRecurrence | undefined
  ) => Promise<void>;
  onUnlinkJointMember?: (memberActivityId: string) => Promise<void>;
  onLinkJointActivity?: (baseActivityId: string, targetActivityId: string) => Promise<void>;
  onSelectActivity?: (activityId: string) => void;
  onClose: () => void;
}

export const ActivityReviewPanel: React.FC<ActivityReviewPanelProps> = ({
  activity,
  activities,
  deptById,
  spaces,
  strategicPriorities,
  viewMonthStart,
  viewMonthEnd,
  viewMonthLabel,
  selectedOccurrenceDate,
  onReview,
  onToggleExcludedDate,
  onUpdateSpaces,
  onUpdateRecurrence,
  onUnlinkJointMember,
  onLinkJointActivity,
  onSelectActivity,
  onClose,
}) => {
  const [approvedDate, setApprovedDate] = useState('');
  const [approvedEndDate, setApprovedEndDate] = useState('');
  const [approvedBudgetInput, setApprovedBudgetInput] = useState('');
  const [approvalVote, setApprovalVote] = useState('');
  const [voteError, setVoteError] = useState(false);
  const [mayordomiaNote, setMayordomiaNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [isEditingSpaces, setIsEditingSpaces] = useState(false);
  const [draftSpaces, setDraftSpaces] = useState<string[]>([]);
  const [draftExternalLocation, setDraftExternalLocation] = useState('');
  const [draftVirtualLink, setDraftVirtualLink] = useState('');
  const [savingSpaces, setSavingSpaces] = useState(false);
  const loadedActivityIdRef = useRef<string | null>(null);

  useEffect(() => {
    setIsEditingSpaces(false);
    setDraftSpaces(
      activity.spaces && activity.spaces.length > 0
        ? activity.spaces
        : activity.space
          ? activity.space.split(',').map((s) => s.trim()).filter(Boolean)
          : []
    );
    setDraftExternalLocation(activity.externalLocation || '');
    setDraftVirtualLink(activity.virtualLink || '');
  }, [activity._id, activity.space, activity.spaces, activity.externalLocation, activity.virtualLink]);

  useEffect(() => {
    if (loadedActivityIdRef.current === activity._id) {
      return;
    }
    loadedActivityIdRef.current = activity._id;
    setApprovedDate(activity.approvedDate || activity.requestedDate || '');
    setApprovedEndDate(activity.approvedEndDate || activity.requestedEndDate || '');
    const budgetVal = activity.approvedBudget ?? activity.requestedBudget;
    setApprovedBudgetInput(String(budgetVal));
    setApprovalVote(activity.approvalVote || '');
    setVoteError(false);
    setMayordomiaNote(activity.mayordomiaNote || '');
  }, [activity]);

  const effectiveCandidate = useMemo(
    () => ({
      ...activity,
      status: 'Aprobada' as const,
      approvedDate: approvedDate || activity.requestedDate,
      approvedEndDate:
        approvedEndDate && approvedEndDate > (approvedDate || activity.requestedDate)
          ? approvedEndDate
          : undefined,
      ...(isEditingSpaces
        ? {
            spaces: draftSpaces,
            space: draftSpaces.join(', '),
          }
        : {}),
    }),
    [activity, approvedDate, approvedEndDate, isEditingSpaces, draftSpaces]
  );

  const liveConflicts = useMemo(
    () => findActivityConflicts(effectiveCandidate, activities),
    [effectiveCandidate, activities]
  );

  const missingDraftExternal =
    draftSpaces.includes(EXTERNAL_SPACE) && !draftExternalLocation.trim();
  const canSaveSpaces = draftSpaces.length > 0 && !missingDraftExternal;

  const toggleDraftSpace = (sp: string) => {
    setDraftSpaces((prev) =>
      prev.includes(sp) ? prev.filter((item) => item !== sp) : [...prev, sp]
    );
  };

  const handleSaveSpaces = async () => {
    if (!onUpdateSpaces || !canSaveSpaces) return;
    setSavingSpaces(true);
    try {
      await onUpdateSpaces(activity._id, {
        spaces: draftSpaces,
        externalLocation: draftExternalLocation,
        virtualLink: draftVirtualLink,
      });
      setIsEditingSpaces(false);
    } finally {
      setSavingSpaces(false);
    }
  };

  const liveBudgetInfo = useMemo<MinistryBudgetInfo>(() => {
    const dept = deptById.get(activity.departmentId);
    const maxBudget = dept?.maxBudget ?? 0;

    let otherApproved = 0;
    for (const act of activities) {
      if (
        act._id !== activity._id &&
        act.departmentId === activity.departmentId &&
        (act.status === 'Aprobada' || act.status === 'Completada')
      ) {
        otherApproved += act.approvedBudget ?? act.requestedBudget;
      }
    }

    const parsedInput = parseFloat(approvedBudgetInput);
    const thisAmount =
      Number.isFinite(parsedInput) && parsedInput >= 0
        ? parsedInput
        : activity.requestedBudget;
    const projectedTotal = otherApproved + thisAmount;
    const excess = maxBudget > 0 ? Math.max(0, projectedTotal - maxBudget) : 0;
    const pct = maxBudget > 0 ? Math.min(100, Math.round((projectedTotal / maxBudget) * 100)) : 0;

    return {
      maxBudget,
      alreadyApproved: otherApproved,
      thisAmount,
      projectedTotal,
      excess,
      isOverBudget: excess > 0,
      pct,
    };
  }, [activity, deptById, activities, approvedBudgetInput]);

  const selectedPriorities = useMemo(() => {
    const ids =
      activity.strategicPriorityIds && activity.strategicPriorityIds.length > 0
        ? activity.strategicPriorityIds
        : activity.strategicPriorityId
          ? [activity.strategicPriorityId]
          : [];
    return strategicPriorities.filter((p) => ids.includes(p.id));
  }, [activity, strategicPriorities]);

  const jointMembers = useMemo(() => {
    if (!activity.jointGroupId) return [];
    return activities
      .filter((a) => a.jointGroupId === activity.jointGroupId)
      .sort((a, b) => {
        if (a.jointRole === 'organizer' && b.jointRole !== 'organizer') return -1;
        if (b.jointRole === 'organizer' && a.jointRole !== 'organizer') return 1;
        return a.departmentName.localeCompare(b.departmentName, 'es');
      });
  }, [activity.jointGroupId, activities]);

  const jointTotalBudget = useMemo(() => {
    return jointMembers
      .filter((m) => m.status !== 'Cancelada')
      .reduce((sum, m) => sum + (m.approvedBudget ?? m.requestedBudget ?? 0), 0);
  }, [jointMembers]);

  const handleDecision = async (status: ActivityStatus) => {
    if (status === 'Aprobada' && !approvalVote.trim()) {
      setVoteError(true);
      return;
    }
    setVoteError(false);
    setSaving(true);
    try {
      const parsedBudget = parseFloat(approvedBudgetInput);
      await onReview(activity._id, {
        status,
        approvedDate: approvedDate || activity.requestedDate,
        approvedEndDate:
          approvedEndDate && approvedEndDate > (approvedDate || activity.requestedDate)
            ? approvedEndDate
            : undefined,
        approvedBudget: Number.isFinite(parsedBudget) ? parsedBudget : activity.requestedBudget,
        approvalVote,
        mayordomiaNote,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside className="w-[380px] shrink-0 border-l border-light-outline-variant bg-light-surface-container-lowest overflow-y-auto p-5 flex flex-col gap-4">
      {/* Activity Header & Original Request */}
      <div className="flex flex-col gap-2 border-b border-light-outline-variant pb-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-md text-light-secondary font-semibold truncate">
            {activity.departmentName}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                ACTIVITY_STATUS_META[activity.status].badgeClass
              }`}
            >
              <Icon name={ACTIVITY_STATUS_META[activity.status].icon} className="text-[14px]" />
              <span>{activity.status}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de actividad"
              title="Cerrar panel"
              className="w-6 h-6 rounded-full text-light-outline hover:bg-light-surface-container-low flex items-center justify-center"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          </div>
        </div>

        <h3 className="font-headline text-headline-md text-light-on-surface leading-snug">
          {activity.title}
        </h3>

        {activity.description && (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {activity.description}
          </p>
        )}

        {activity.approvalVote && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-container/70 text-on-success-container font-label text-label-sm w-fit">
            <Icon name="how_to_vote" className="text-[15px] shrink-0" />
            <span>{activity.approvalVote}</span>
          </div>
        )}

        {selectedPriorities.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {selectedPriorities.map((p) => (
              <PriorityBadge key={p.id} priority={p} />
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-2 text-body-sm">
          <div className="bg-light-surface-container-low rounded-md p-2.5">
            <span className="block font-label text-label-sm text-light-outline">
              Fecha solicitada
            </span>
            <span className="font-mono text-label-md text-light-on-surface">
              {formatDateRange(activity.requestedDate, activity.requestedEndDate)}
            </span>
          </div>
          <div className="bg-light-surface-container-low rounded-md p-2.5">
            <span className="block font-label text-label-sm text-light-outline">Horario</span>
            <span className="font-mono text-label-md text-light-on-surface">
              {activity.timeSlot}
            </span>
          </div>
          <div className="bg-light-surface-container-low rounded-md p-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-label text-label-sm text-light-outline">Ambientes</span>
              {onUpdateSpaces && !isEditingSpaces && (
                <button
                  type="button"
                  onClick={() => setIsEditingSpaces(true)}
                  className="font-label text-[11px] text-light-secondary hover:underline"
                >
                  Editar
                </button>
              )}
            </div>
            <span className="font-body text-label-md text-light-on-surface">
              {activity.space || 'No especificado'}
            </span>
          </div>
          <div className="bg-light-surface-container-low rounded-md p-2.5">
            <span className="block font-label text-label-sm text-light-outline">Solicitado</span>
            <span className="font-mono text-label-md text-light-on-surface font-semibold">
              {formatCurrency(activity.requestedBudget)}
            </span>
          </div>
        </div>

        {isEditingSpaces && onUpdateSpaces && (
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-3 flex flex-col gap-2.5">
            <ActivitySpacesPicker
              label="Editar ambientes"
              spaces={spaces}
              selectedSpaces={draftSpaces}
              onToggleSpace={toggleDraftSpace}
              externalLocation={draftExternalLocation}
              onChangeExternalLocation={setDraftExternalLocation}
              virtualLink={draftVirtualLink}
              onChangeVirtualLink={setDraftVirtualLink}
              showValidationHint
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingSpaces(false)}
                className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-blanco-puro font-label text-label-sm text-light-on-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingSpaces || !canSaveSpaces}
                onClick={handleSaveSpaces}
                className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm disabled:opacity-50"
              >
                {savingSpaces ? 'Guardando...' : 'Guardar ambientes'}
              </button>
            </div>
          </div>
        )}

        <ActivityOccurrencesCard
          activity={activity}
          viewMonthStart={viewMonthStart}
          viewMonthEnd={viewMonthEnd}
          viewMonthLabel={viewMonthLabel}
          selectedOccurrenceDate={selectedOccurrenceDate}
          onToggleExcludedDate={onToggleExcludedDate}
          onUpdateRecurrence={onUpdateRecurrence}
        />

        <ActivityJointMembersCard
          activity={activity}
          allActivities={activities}
          jointMembers={jointMembers}
          jointTotalBudget={jointTotalBudget}
          onSelectActivity={onSelectActivity}
          onUnlinkMember={onUnlinkJointMember}
          onLinkActivity={onLinkJointActivity}
        />
      </div>

      {/* 1. Live Conflict Alert */}
      <ActivityConflictsCard
        activity={effectiveCandidate}
        approvedDate={approvedDate}
        approvedEndDate={approvedEndDate}
        liveConflicts={liveConflicts}
        viewMonthStart={viewMonthStart}
        viewMonthEnd={viewMonthEnd}
        viewMonthLabel={viewMonthLabel}
      />

      {/* 2. Live Ministry Budget Alert */}
      <MinistryBudgetCard
        info={liveBudgetInfo}
        alreadyApprovedLabel="Ya aprobado (otras):"
        currentItemLabel="Esta actividad:"
      />

      {/* 3. Editable Decision Form */}
      <div className="flex flex-col gap-3 pt-1">
        <h4 className="font-title text-title-md text-light-on-surface">
          Decisión de Mayordomía
        </h4>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Fecha aprobada (inicio)
            </span>
            <DatePicker
              value={approvedDate}
              onChange={setApprovedDate}
              ariaLabel="Fecha aprobada de inicio"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Fecha fin (opcional)
            </span>
            <DatePicker
              value={approvedEndDate}
              onChange={setApprovedEndDate}
              minDate={approvedDate}
              ariaLabel="Fecha aprobada de fin"
            />
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Presupuesto aprobado ({CURRENCY_SYMBOL})
          </span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={approvedBudgetInput}
            onChange={(e) => setApprovedBudgetInput(e.target.value)}
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Voto / Junta de aprobación <span className="text-light-error">*</span>
          </span>
          <input
            type="text"
            value={approvalVote}
            onChange={(e) => {
              setApprovalVote(e.target.value);
              if (voteError && e.target.value.trim()) setVoteError(false);
            }}
            placeholder="Ej. Junta Administrativa 2026 — 21 de Noviembre"
            className={`w-full rounded-md border bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:outline-none focus:ring-2 ${
              voteError
                ? 'border-light-error focus:ring-light-error/20'
                : 'border-light-outline-variant focus:border-light-secondary focus:ring-light-secondary/20'
            }`}
          />
          {voteError && (
            <span className="font-label text-label-sm text-light-error">
              Ingresa el voto o junta con el que se aprueba la actividad.
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Nota de Mayordomía
          </span>
          <textarea
            rows={2}
            value={mayordomiaNote}
            onChange={(e) => setMayordomiaNote(e.target.value)}
            placeholder="Observaciones de junta, cambio de fecha o ajuste presupuestario..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none resize-none"
          />
        </label>

        <div className="flex flex-col gap-2 pt-1">
          {activity.status === 'Cancelada' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('Propuesta')}
              className="w-full py-2.5 px-4 rounded-md bg-light-secondary text-light-on-secondary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              <Icon name="restore" className="text-[18px]" />
              <span>{saving ? 'Reactivando...' : 'Reactivar como Propuesta'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => handleDecision('Aprobada')}
            className="w-full py-2.5 px-4 rounded-md bg-success text-on-success font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            <Icon name="check_circle" className="text-[18px]" />
            <span>{saving ? 'Guardando...' : 'Aprobar actividad'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('Observada')}
              className="py-2 px-3 rounded-md bg-warning-container text-on-warning-container font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <Icon name="rate_review" className="text-[16px]" />
              <span>Observar</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('Cancelada')}
              className="py-2 px-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <Icon name="cancel" className="text-[16px]" />
              <span>Rechazar</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
