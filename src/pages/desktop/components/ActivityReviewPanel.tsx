import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ACTIVITY_STATUS_META, EXTERNAL_SPACE, VIRTUAL_SPACE } from '../../../constants/db';
import { CURRENCY_SYMBOL } from '../../../constants/app';
import type { ActivityReviewInput } from '../../../services/miaActions';
import type {
  ActivityDoc,
  ActivityStatus,
  DepartmentDoc,
  StrategicPriority,
} from '../../../types/mia';
import {
  findActivityConflicts,
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  getConflictOverlapDates,
  getIndoorSpaces,
  getSharedConflictSpaces,
} from '../../../utils/conflicts';
import {
  expandActivityOccurrences,
  formatRecurrenceSummary,
  isRecurringActivity,
} from '../../../utils/recurrence';
import { Icon } from '../../../components/Icon';
import { DatePicker } from '../../../components/DatePicker';
import { PriorityBadge } from '../../../components/PriorityBadge';
import { MinistryBudgetCard, type MinistryBudgetInfo } from './MinistryBudgetCard';

const STATUS_PILL_DOT: Record<ActivityStatus, string> = {
  Aprobada: 'bg-success',
  Propuesta: 'bg-warning',
  Completada: 'bg-light-secondary',
  Observada: 'bg-warning',
  Cancelada: 'bg-light-error',
};

interface ActivityReviewPanelProps {
  activity: ActivityDoc;
  activities: ActivityDoc[];
  deptById: Map<string, DepartmentDoc>;
  strategicPriorities: StrategicPriority[];
  viewMonthStart?: string;
  viewMonthEnd?: string;
  viewMonthLabel?: string;
  onReview: (activityId: string, input: ActivityReviewInput) => Promise<void>;
  onSelectActivity?: (activityId: string) => void;
  onClose: () => void;
}

export const ActivityReviewPanel: React.FC<ActivityReviewPanelProps> = ({
  activity,
  activities,
  deptById,
  strategicPriorities,
  viewMonthStart,
  viewMonthEnd,
  viewMonthLabel,
  onReview,
  onSelectActivity,
  onClose,
}) => {
  const [approvedDate, setApprovedDate] = useState('');
  const [approvedEndDate, setApprovedEndDate] = useState('');
  const [approvedBudgetInput, setApprovedBudgetInput] = useState('');
  const [approvalVote, setApprovalVote] = useState('');
  const [showOtherMonthConflicts, setShowOtherMonthConflicts] = useState(false);
  const [voteError, setVoteError] = useState(false);
  const [mayordomiaNote, setMayordomiaNote] = useState('');
  const [saving, setSaving] = useState(false);
  const loadedActivityIdRef = useRef<string | null>(null);

  useEffect(() => {
    setShowOtherMonthConflicts(false);
  }, [activity._id, viewMonthStart]);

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

  const liveConflicts = useMemo(() => {
    const candidate = {
      ...activity,
      status: 'Aprobada' as const,
      approvedDate: approvedDate || activity.requestedDate,
      approvedEndDate:
        approvedEndDate && approvedEndDate > (approvedDate || activity.requestedDate)
          ? approvedEndDate
          : undefined,
    };
    return findActivityConflicts(candidate, activities);
  }, [activity, approvedDate, approvedEndDate, activities]);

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

  const selectedIndoorSpaces = getIndoorSpaces(activity);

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
            <span className="block font-label text-label-sm text-light-outline">Ambientes</span>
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

        {isRecurringActivity(activity.recurrence) && (
          <div className="bg-light-secondary-container/40 border border-light-secondary/30 rounded-md p-2.5 flex items-start gap-2 text-light-on-secondary-container">
            <Icon name="repeat" className="text-[16px] shrink-0 mt-0.5 text-light-secondary" />
            <div className="min-w-0">
              <p className="font-label text-label-sm font-semibold">
                {formatRecurrenceSummary(activity.recurrence)}
              </p>
              <p className="font-mono text-[11px] opacity-90 tabular-nums">
                {expandActivityOccurrences(activity).length}{' '}
                {expandActivityOccurrences(activity).length === 1
                  ? 'fecha programada'
                  : 'fechas programadas'}{' '}
                · Presupuesto total de la serie
              </p>
            </div>
          </div>
        )}

        {jointMembers.length > 0 && (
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
                const active = member._id === activity._id;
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
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 1. Live Conflict Alert */}
      {selectedIndoorSpaces.length === 0 ? (() => {
        const isVirtual = Boolean(
          activity.spaces?.includes(VIRTUAL_SPACE) ||
            activity.space?.includes(VIRTUAL_SPACE)
        );
        const rawVirtualLink = activity.virtualLink?.trim();
        const isClickableUrl = Boolean(rawVirtualLink && /^https?:\/\//i.test(rawVirtualLink));
        return (
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 flex items-start gap-2.5">
            <Icon
              name={isVirtual ? 'videocam' : 'public'}
              className="text-[18px] text-light-outline shrink-0 mt-0.5"
            />
            <div className="text-body-sm text-light-on-surface-variant min-w-0">
              <p className="font-label text-label-md text-light-on-surface break-words">
                {activity.space ||
                  (isVirtual
                    ? VIRTUAL_SPACE
                    : activity.externalLocation
                      ? `${EXTERNAL_SPACE}: ${activity.externalLocation}`
                      : EXTERNAL_SPACE)}
              </p>
              {isVirtual && rawVirtualLink && isClickableUrl && (
                <a
                  href={rawVirtualLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-0.5 text-light-secondary underline break-all"
                >
                  {rawVirtualLink}
                </a>
              )}
              <p>No ocupa ambientes internos de la iglesia, por lo que no genera conflictos.</p>
            </div>
          </div>
        );
      })() : liveConflicts.length > 0 ? (() => {
        const hasViewWindow = Boolean(viewMonthStart && viewMonthEnd);
        const conflictEntries = liveConflicts.map((c) => {
          const shared = getSharedConflictSpaces(activity, c);
          const overlapDates = getConflictOverlapDates(
            {
              ...activity,
              status: 'Aprobada' as const,
              approvedDate: approvedDate || activity.requestedDate,
              approvedEndDate:
                approvedEndDate && approvedEndDate > (approvedDate || activity.requestedDate)
                  ? approvedEndDate
                  : undefined,
            },
            c
          );
          const inViewMonthDates = hasViewWindow
            ? overlapDates.filter((d) => d >= viewMonthStart! && d <= viewMonthEnd!)
            : overlapDates;
          const otherMonthDates = hasViewWindow
            ? overlapDates.filter((d) => d < viewMonthStart! || d > viewMonthEnd!)
            : [];
          return { c, shared, overlapDates, inViewMonthDates, otherMonthDates };
        });

        const currentMonthConflicts = hasViewWindow
          ? conflictEntries.filter((e) => e.inViewMonthDates.length > 0)
          : conflictEntries;
        const otherMonthConflicts = hasViewWindow
          ? conflictEntries.filter((e) => e.inViewMonthDates.length === 0)
          : [];

        const renderConflictItem = (
          entry: (typeof conflictEntries)[number],
          datesToShow: string[],
          borderClass: string
        ) => {
          const { c, shared } = entry;
          const datesLabel =
            isRecurringActivity(activity.recurrence) || isRecurringActivity(c.recurrence)
              ? datesToShow.length > 0
                ? `Cruces: ${formatConflictDatesSummary(datesToShow)}`
                : ''
              : formatDateRange(
                  c.approvedDate || c.requestedDate,
                  c.approvedEndDate || c.requestedEndDate
                );
          return (
            <li
              key={c._id}
              className={`bg-blanco-puro/80 rounded-md p-2 text-body-sm text-light-on-surface border ${borderClass}`}
            >
              <p className="font-label text-label-md">
                {c.departmentName} — {c.title}
              </p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant">
                {shared.join(', ')}
                {datesLabel ? ` · ${datesLabel}` : ''} · {c.timeSlot} ({c.status})
              </p>
            </li>
          );
        };

        if (currentMonthConflicts.length === 0 && otherMonthConflicts.length > 0) {
          return (
            <div className="rounded-lg border border-warning/40 bg-warning-container/60 p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-on-warning-container">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon name="check_circle" className="text-[19px] shrink-0" />
                  <h4 className="font-title text-title-md truncate">
                    Sin conflictos en {viewMonthLabel || 'este mes'}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOtherMonthConflicts((v) => !v)}
                aria-expanded={showOtherMonthConflicts}
                className="inline-flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-blanco-puro/70 hover:bg-blanco-puro text-on-warning-container font-label text-label-sm border border-warning/30 transition-colors"
              >
                <span>
                  {showOtherMonthConflicts
                    ? 'Ocultar conflictos de otros meses'
                    : `Ver ${otherMonthConflicts.length} conflicto(s) en otros meses`}
                </span>
                <Icon
                  name={showOtherMonthConflicts ? 'expand_less' : 'expand_more'}
                  className="text-[18px] shrink-0"
                />
              </button>
              {showOtherMonthConflicts && (
                <ul className="flex flex-col gap-1.5">
                  {otherMonthConflicts.map((entry) =>
                    renderConflictItem(entry, entry.otherMonthDates, 'border-warning/25')
                  )}
                </ul>
              )}
            </div>
          );
        }

        return (
          <div className="rounded-lg border border-light-error/40 bg-light-error-container p-3.5 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-light-on-error-container">
              <Icon name="warning" className="text-[20px] shrink-0" />
              <h4 className="font-title text-title-md">
                {viewMonthLabel
                  ? `${currentMonthConflicts.length} conflicto(s) en ${viewMonthLabel}`
                  : `${currentMonthConflicts.length} conflicto(s) de fecha, hora y ambiente`}
              </h4>
            </div>
            <ul className="flex flex-col gap-1.5">
              {currentMonthConflicts.map((entry) =>
                renderConflictItem(
                  entry,
                  hasViewWindow ? entry.inViewMonthDates : entry.overlapDates,
                  'border-light-error/20'
                )
              )}
            </ul>
            {otherMonthConflicts.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-1 border-t border-light-error/20">
                <button
                  type="button"
                  onClick={() => setShowOtherMonthConflicts((v) => !v)}
                  aria-expanded={showOtherMonthConflicts}
                  className="inline-flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-blanco-puro/60 hover:bg-blanco-puro/90 text-light-on-error-container font-label text-label-sm border border-light-error/20 transition-colors"
                >
                  <span>
                    {showOtherMonthConflicts
                      ? 'Ocultar conflictos de otros meses'
                      : `Ver ${otherMonthConflicts.length} conflicto(s) en otros meses`}
                  </span>
                  <Icon
                    name={showOtherMonthConflicts ? 'expand_less' : 'expand_more'}
                    className="text-[18px] shrink-0"
                  />
                </button>
                {showOtherMonthConflicts && (
                  <ul className="flex flex-col gap-1.5">
                    {otherMonthConflicts.map((entry) =>
                      renderConflictItem(entry, entry.otherMonthDates, 'border-light-error/20')
                    )}
                  </ul>
                )}
              </div>
            )}
          </div>
        );
      })() : (
        <div className="rounded-lg border border-success/30 bg-success-container/60 p-3 flex items-center gap-2.5 text-on-success-container">
          <Icon name="check_circle" className="text-[18px] shrink-0" />
          <span className="font-label text-label-md">
            Sin conflictos de fecha, horario ni ambiente
          </span>
        </div>
      )}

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
