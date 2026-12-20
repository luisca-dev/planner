import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMia } from '../../context/MiaContext';
import { ACTIVITY_STATUS_META, ACTIVITY_STATUSES, EXTERNAL_SPACE } from '../../constants/db';
import { CURRENCY_SYMBOL, PLANNING_YEAR, UI_LABELS } from '../../constants/app';
import type { ActivityDoc, ActivityStatus } from '../../types/mia';
import {
  findActivityConflicts,
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  getConflictOverlapDates,
  getEffectiveDate,
  getIndoorSpaces,
  getSharedConflictSpaces,
} from '../../utils/conflicts';
import {
  expandActivityOccurrences,
  formatRecurrenceSummary,
  isRecurringActivity,
} from '../../utils/recurrence';
import { Icon } from '../../components/Icon';
import { DatePicker } from '../../components/DatePicker';
import { PriorityBadge } from '../../components/PriorityBadge';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// Regla obligatoria IASD: semana de Domingo a Sábado
const WEEKDAYS_DESKTOP = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const STATUS_PILL_DOT: Record<ActivityStatus, string> = {
  Aprobada: 'bg-success',
  Propuesta: 'bg-warning',
  Completada: 'bg-light-secondary',
  Observada: 'bg-warning',
  Cancelada: 'bg-light-error',
};

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseYearMonth(iso?: string): { year: number; month: number } {
  if (iso) {
    const match = /^(\d{4})-(\d{2})/.exec(iso);
    if (match) {
      return { year: parseInt(match[1], 10), month: parseInt(match[2], 10) - 1 };
    }
  }
  return { year: PLANNING_YEAR, month: 0 };
}

interface MayordomiaActivitiesDesktopProps {
  initialActivityId?: string | null;
  onConsumeInitialActivity?: () => void;
}

export const MayordomiaActivitiesDesktop: React.FC<MayordomiaActivitiesDesktopProps> = ({
  initialActivityId,
  onConsumeInitialActivity,
}) => {
  const {
    activities,
    departments,
    spaces,
    strategicPriorities,
    reviewActivity,
  } = useMia();

  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [spaceFilter, setSpaceFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | 'Todos'>('Todos');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [showDeptPanel, setShowDeptPanel] = useState(true);
  const [deptSearch, setDeptSearch] = useState('');
  const [deptCompletionFilter, setDeptCompletionFilter] = useState<'all' | 'with' | 'without'>('all');

  const initialYm = useMemo(() => {
    const firstPending = activities.find((a) => a.status === 'Propuesta');
    return parseYearMonth(firstPending ? getEffectiveDate(firstPending) : activities[0]?.requestedDate);
  }, [activities]);

  const [viewYear, setViewYear] = useState<number>(initialYm.year);
  const [viewMonth, setViewMonth] = useState<number>(initialYm.month);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Form state for right-hand decision panel
  const [approvedDate, setApprovedDate] = useState('');
  const [approvedEndDate, setApprovedEndDate] = useState('');
  const [approvedBudgetInput, setApprovedBudgetInput] = useState('');
  const [approvalVote, setApprovalVote] = useState('');
  const [voteError, setVoteError] = useState(false);
  const [mayordomiaNote, setMayordomiaNote] = useState('');
  const [saving, setSaving] = useState(false);
  const loadedActivityIdRef = useRef<string | null>(null);

  const selectedActivity = useMemo(
    () => activities.find((a) => a._id === selectedId) || null,
    [activities, selectedId]
  );

  useEffect(() => {
    if (!initialActivityId) return;
    const target = activities.find((a) => a._id === initialActivityId);
    if (!target) return;
    const ym = parseYearMonth(getEffectiveDate(target));
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedId(target._id);
    onConsumeInitialActivity?.();
  }, [initialActivityId, activities, onConsumeInitialActivity]);

  useEffect(() => {
    if (!selectedActivity) {
      loadedActivityIdRef.current = null;
      return;
    }
    if (loadedActivityIdRef.current === selectedActivity._id) {
      return;
    }
    loadedActivityIdRef.current = selectedActivity._id;
    setApprovedDate(selectedActivity.approvedDate || selectedActivity.requestedDate || '');
    setApprovedEndDate(selectedActivity.approvedEndDate || selectedActivity.requestedEndDate || '');
    const budgetVal = selectedActivity.approvedBudget ?? selectedActivity.requestedBudget;
    setApprovedBudgetInput(String(budgetVal));
    setApprovalVote(selectedActivity.approvalVote || '');
    setVoteError(false);
    setMayordomiaNote(selectedActivity.mayordomiaNote || '');
  }, [selectedActivity]);

  // Precompute conflicts & department budget overruns for quick calendar badges
  const deptApprovedBaseMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const act of activities) {
      if (act.status === 'Aprobada' || act.status === 'Completada') {
        const amount = act.approvedBudget ?? act.requestedBudget;
        map.set(act.departmentId, (map.get(act.departmentId) || 0) + amount);
      }
    }
    return map;
  }, [activities]);

  const deptById = useMemo(() => {
    const map = new Map(departments.map((d) => [d._id, d]));
    return map;
  }, [departments]);

  const activityFlags = useMemo(() => {
    const flags = new Map<string, { hasConflict: boolean; overBudget: boolean }>();
    for (const act of activities) {
      const isApprovedOrDone = act.status === 'Aprobada' || act.status === 'Completada';
      const rawConflicts = findActivityConflicts(act, activities);
      const relevantConflicts = isApprovedOrDone
        ? rawConflicts.filter((c) => c.status === 'Aprobada' || c.status === 'Completada')
        : rawConflicts;
      const hasConflict = relevantConflicts.length > 0;

      const dept = deptById.get(act.departmentId);
      const maxBudget = dept?.maxBudget ?? 0;
      const baseApproved = deptApprovedBaseMap.get(act.departmentId) || 0;
      const thisAmount = act.approvedBudget ?? act.requestedBudget;
      const projected = isApprovedOrDone ? baseApproved : baseApproved + thisAmount;
      const overBudget = !isApprovedOrDone && maxBudget > 0 && projected > maxBudget;
      flags.set(act._id, { hasConflict, overBudget });
    }
    return flags;
  }, [activities, deptById, deptApprovedBaseMap]);

  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (deptFilter !== 'all' && act.departmentId !== deptFilter) return false;
      if (spaceFilter !== 'all') {
        const actSpaces = act.spaces && act.spaces.length > 0 ? act.spaces : [act.space];
        if (!actSpaces.some((s) => s.includes(spaceFilter))) return false;
      }
      if (statusFilter !== 'Todos' && act.status !== statusFilter) return false;
      if (onlyConflicts && !activityFlags.get(act._id)?.hasConflict) return false;
      return true;
    });
  }, [activities, deptFilter, spaceFilter, statusFilter, onlyConflicts, activityFlags]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0=Dom .. 6=Sáb
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - firstWeekday + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        cells.push({ day: null, iso: null });
      } else {
        cells.push({ day: dayNum, iso: toIsoDate(viewYear, viewMonth, dayNum) });
      }
    }
    return cells;
  }, [totalCells, firstWeekday, daysInMonth, viewYear, viewMonth]);

  const activitiesByDay = useMemo(() => {
    const map = new Map<string, Map<string, ActivityDoc>>();
    const monthStart = toIsoDate(viewYear, viewMonth, 1);
    const monthEnd = toIsoDate(viewYear, viewMonth, daysInMonth);
    const windowRange = { start: monthStart, end: monthEnd };

    for (const act of filteredActivities) {
      const occurrences = expandActivityOccurrences(act, windowRange);
      if (occurrences.length === 0) continue;
      const groupKey = act.jointGroupId || act._id;
      for (const cell of calendarCells) {
        if (!cell.iso) continue;
        const dayIso = cell.iso;
        if (occurrences.some((occ) => occ.start <= dayIso && dayIso <= occ.end)) {
          let dayMap = map.get(dayIso);
          if (!dayMap) {
            dayMap = new Map<string, ActivityDoc>();
            map.set(dayIso, dayMap);
          }
          const current = dayMap.get(groupKey);
          if (!current || act.jointRole === 'organizer') {
            dayMap.set(groupKey, act);
          }
        }
      }
    }

    const result = new Map<string, ActivityDoc[]>();
    for (const [dayIso, dayMap] of map.entries()) {
      result.set(dayIso, Array.from(dayMap.values()));
    }
    return result;
  }, [calendarCells, filteredActivities, viewYear, viewMonth, daysInMonth]);

  const jointGroupsById = useMemo(() => {
    const map = new Map<string, ActivityDoc[]>();
    for (const act of activities) {
      if (!act.jointGroupId) continue;
      const list = map.get(act.jointGroupId) || [];
      list.push(act);
      map.set(act.jointGroupId, list);
    }
    for (const [gid, list] of map.entries()) {
      list.sort((a, b) => {
        if (a.jointRole === 'organizer' && b.jointRole !== 'organizer') return -1;
        if (b.jointRole === 'organizer' && a.jointRole !== 'organizer') return 1;
        return a.departmentName.localeCompare(b.departmentName, 'es');
      });
      map.set(gid, list);
    }
    return map;
  }, [activities]);

  const selectedJointMembers = useMemo(() => {
    if (!selectedActivity?.jointGroupId) return [];
    return jointGroupsById.get(selectedActivity.jointGroupId) || [];
  }, [selectedActivity, jointGroupsById]);

  const selectedJointTotalBudget = useMemo(() => {
    return selectedJointMembers
      .filter((m) => m.status !== 'Cancelada')
      .reduce((sum, m) => sum + (m.approvedBudget ?? m.requestedBudget ?? 0), 0);
  }, [selectedJointMembers]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToActivity = (act: ActivityDoc) => {
    const ym = parseYearMonth(getEffectiveDate(act));
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedId(act._id);
  };

  // Live evaluation of selected activity with edited approvedDate / approvedBudget
  const liveConflicts = useMemo(() => {
    if (!selectedActivity) return [];
    const candidate = {
      ...selectedActivity,
      status: 'Aprobada' as const,
      approvedDate: approvedDate || selectedActivity.requestedDate,
      approvedEndDate:
        approvedEndDate && approvedEndDate > (approvedDate || selectedActivity.requestedDate)
          ? approvedEndDate
          : undefined,
    };
    return findActivityConflicts(candidate, activities);
  }, [selectedActivity, approvedDate, approvedEndDate, activities]);

  const liveBudgetInfo = useMemo(() => {
    if (!selectedActivity) return null;
    const dept = deptById.get(selectedActivity.departmentId);
    const maxBudget = dept?.maxBudget ?? 0;

    let otherApproved = 0;
    for (const act of activities) {
      if (
        act._id !== selectedActivity._id &&
        act.departmentId === selectedActivity.departmentId &&
        (act.status === 'Aprobada' || act.status === 'Completada')
      ) {
        otherApproved += act.approvedBudget ?? act.requestedBudget;
      }
    }

    const parsedInput = parseFloat(approvedBudgetInput);
    const thisAmount = Number.isFinite(parsedInput) && parsedInput >= 0
      ? parsedInput
      : selectedActivity.requestedBudget;
    const projectedTotal = otherApproved + thisAmount;
    const excess = maxBudget > 0 ? Math.max(0, projectedTotal - maxBudget) : 0;
    const pct = maxBudget > 0 ? Math.min(100, Math.round((projectedTotal / maxBudget) * 100)) : 0;

    return {
      maxBudget,
      otherApproved,
      thisAmount,
      projectedTotal,
      excess,
      isOverBudget: excess > 0,
      pct,
    };
  }, [selectedActivity, deptById, activities, approvedBudgetInput]);

  const handleDecision = async (status: ActivityStatus) => {
    if (!selectedActivity) return;
    if (status === 'Aprobada' && !approvalVote.trim()) {
      setVoteError(true);
      return;
    }
    setVoteError(false);
    setSaving(true);
    try {
      const parsedBudget = parseFloat(approvedBudgetInput);
      await reviewActivity(selectedActivity._id, {
        status,
        approvedDate: approvedDate || selectedActivity.requestedDate,
        approvedEndDate:
          approvedEndDate && approvedEndDate > (approvedDate || selectedActivity.requestedDate)
            ? approvedEndDate
            : undefined,
        approvedBudget: Number.isFinite(parsedBudget) ? parsedBudget : selectedActivity.requestedBudget,
        approvalVote,
        mayordomiaNote,
      });
    } finally {
      setSaving(false);
    }
  };

  const pendingProposals = activities.filter((a) => a.status === 'Propuesta');

  const deptStats = useMemo(() => {
    const map = new Map<string, { total: number; approved: number; pending: number }>();
    for (const d of departments) {
      map.set(d._id, { total: 0, approved: 0, pending: 0 });
    }
    for (const act of activities) {
      if (act.status === 'Cancelada') continue;
      const st = map.get(act.departmentId) || { total: 0, approved: 0, pending: 0 };
      st.total += 1;
      if (act.status === 'Aprobada' || act.status === 'Completada') st.approved += 1;
      if (act.status === 'Propuesta' || act.status === 'Observada') st.pending += 1;
      map.set(act.departmentId, st);
    }
    return map;
  }, [departments, activities]);

  const deptsWithActivitiesCount = useMemo(
    () => departments.filter((d) => (deptStats.get(d._id)?.total || 0) > 0).length,
    [departments, deptStats]
  );

  const totalNonCancelledActs = useMemo(
    () => activities.filter((a) => a.status !== 'Cancelada').length,
    [activities]
  );

  const totalApprovedActs = useMemo(
    () => activities.filter((a) => a.status === 'Aprobada' || a.status === 'Completada').length,
    [activities]
  );

  const totalPendingActs = useMemo(
    () => activities.filter((a) => a.status === 'Propuesta' || a.status === 'Observada').length,
    [activities]
  );

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    return departments.filter((d) => {
      if (q && !d.name.toLowerCase().includes(q)) return false;
      const total = deptStats.get(d._id)?.total || 0;
      if (deptCompletionFilter === 'with' && total === 0) return false;
      if (deptCompletionFilter === 'without' && total > 0) return false;
      return true;
    });
  }, [departments, deptSearch, deptCompletionFilter, deptStats]);
  const selectedPriorities = useMemo(() => {
    if (!selectedActivity) return [];
    const ids =
      selectedActivity.strategicPriorityIds && selectedActivity.strategicPriorityIds.length > 0
        ? selectedActivity.strategicPriorityIds
        : selectedActivity.strategicPriorityId
          ? [selectedActivity.strategicPriorityId]
          : [];
    return strategicPriorities.filter((p) => ids.includes(p.id));
  }, [selectedActivity, strategicPriorities]);

  const selectedIndoorSpaces = selectedActivity ? getIndoorSpaces(selectedActivity) : [];

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Collapsible Left Pane: Departments Overview */}
      {showDeptPanel && (
        <aside className="w-64 shrink-0 border-r border-light-outline-variant bg-light-surface-container-lowest flex flex-col overflow-hidden">
          <div className="p-3.5 border-b border-light-outline-variant flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline text-title-md text-light-on-surface leading-tight">
                  Departamentos
                </h2>
                <p className="font-mono text-[11px] text-light-outline mt-0.5">
                  {deptsWithActivitiesCount} de {departments.length} con actividades
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeptPanel(false)}
                aria-label="Ocultar panel de departamentos"
                title="Ocultar panel"
                className="w-7 h-7 rounded-md text-light-outline hover:bg-light-surface-container-low flex items-center justify-center shrink-0"
              >
                <Icon name="chevron_left" className="text-[18px]" />
              </button>
            </div>

            <div className="relative">
              <Icon
                name="search"
                className="text-[16px] text-light-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                placeholder="Buscar departamento..."
                className="w-full rounded-md border border-light-outline-variant bg-light-surface pl-8 pr-2.5 py-1.5 text-body-sm text-light-on-surface focus:border-light-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { key: 'all', label: 'Todos' },
                  { key: 'with', label: `Con (${deptsWithActivitiesCount})` },
                  { key: 'without', label: `Sin (${departments.length - deptsWithActivitiesCount})` },
                ] as const
              ).map((pill) => {
                const active = deptCompletionFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setDeptCompletionFilter(pill.key)}
                    className={`py-1 px-1.5 rounded-md font-label text-[11px] transition-colors truncate ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setDeptFilter('all')}
              className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 ${
                deptFilter === 'all'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <div className="min-w-0">
                <p className="font-label text-label-md truncate">Todos los departamentos</p>
                <p
                  className={`font-mono text-[11px] ${
                    deptFilter === 'all' ? 'text-light-on-primary-container' : 'text-light-outline'
                  }`}
                >
                  {totalApprovedActs} aprob. · {totalNonCancelledActs} total
                </p>
              </div>
              {totalPendingActs > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-[11px] shrink-0">
                  {totalPendingActs}
                </span>
              )}
            </button>

            {filteredDepartments.map((dept) => {
              const st = deptStats.get(dept._id) || { total: 0, approved: 0, pending: 0 };
              const active = deptFilter === dept._id;
              const hasAny = st.total > 0;
              return (
                <button
                  key={dept._id}
                  type="button"
                  onClick={() => setDeptFilter(dept._id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        hasAny
                          ? 'bg-success'
                          : active
                            ? 'bg-white/40'
                            : 'bg-light-outline-variant'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="font-label text-label-md truncate">{dept.name}</p>
                      <p
                        className={`font-mono text-[11px] ${
                          active
                            ? 'text-light-on-primary-container'
                            : hasAny
                              ? 'text-light-on-surface-variant'
                              : 'text-light-outline'
                        }`}
                      >
                        {hasAny ? `${st.approved} aprob. · ${st.total} total` : 'Sin actividades'}
                      </p>
                    </div>
                  </div>
                  {st.pending > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-[11px] shrink-0">
                      {st.pending}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Center: Filters + Unified Calendar */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Filter bar */}
        <div className="shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {!showDeptPanel && (
              <button
                type="button"
                onClick={() => setShowDeptPanel(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                <Icon name="dock_to_left" className="text-[17px] text-light-secondary" />
                <span>
                  Departamentos ({deptsWithActivitiesCount}/{departments.length})
                </span>
              </button>
            )}

            <select
              aria-label="Filtrar por ambiente"
              value={spaceFilter}
              onChange={(e) => setSpaceFilter(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            >
              <option value="all">Todos los ambientes</option>
              {spaces.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyConflicts((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-md border transition-colors ${
                onlyConflicts
                  ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <Icon name="warning" className="text-[16px]" />
              <span>Solo con conflicto</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['Todos', ...ACTIVITY_STATUSES] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Calendar toolbar */}
        <div className="shrink-0 px-6 py-3 flex items-center justify-between gap-4 bg-light-surface">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Mes anterior"
              className="w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Icon name="chevron_left" className="text-[20px]" />
            </button>
            <h2 className="font-headline text-headline-md text-light-on-surface min-w-[170px] text-center">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Mes siguiente"
              className="w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Icon name="chevron_right" className="text-[20px]" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden xl:flex items-center gap-3 font-label text-label-sm text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-warning" />
                Propuesta
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-success" />
                Aprobada
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="warning" className="text-[14px] text-light-error" />
                Conflicto / Exceso
              </span>
            </div>

            {pendingProposals.length > 0 && (
              <button
                type="button"
                onClick={() => jumpToActivity(pendingProposals[0])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-warning-container text-on-warning-container font-label text-label-md hover:opacity-90"
              >
                <Icon name="schedule" className="text-[16px]" />
                <span>{pendingProposals.length} pendiente(s)</span>
              </button>
            )}
          </div>
        </div>

        {/* Unified Calendar Grid (Domingo -> Sábado) */}
        <div className="flex-1 px-6 pb-5 overflow-y-auto flex flex-col min-h-0">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden flex flex-col flex-1 min-h-[540px]">
            {/* Weekday header: strictly Domingo to Sábado */}
            <div className="grid grid-cols-7 border-b border-light-outline-variant bg-light-surface-container-low shrink-0">
              {WEEKDAYS_DESKTOP.map((dayName, idx) => (
                <div
                  key={dayName}
                  className={`py-2 px-2.5 text-center font-label text-label-md ${
                    idx === 6 ? 'text-light-secondary font-bold' : 'text-light-on-surface-variant'
                  }`}
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7 flex-1 auto-rows-fr divide-x divide-y divide-light-outline-variant/60">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="bg-light-surface-container-low/40 p-1.5 min-h-[96px]"
                    />
                  );
                }

                const dayActs = activitiesByDay.get(cell.iso) || [];
                const isSaturday = idx % 7 === 6;

                return (
                  <div
                    key={cell.iso}
                    className={`p-1.5 min-h-[96px] flex flex-col gap-1 overflow-hidden ${
                      isSaturday ? 'bg-light-secondary-container/15' : 'bg-light-surface-container-lowest'
                    }`}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span
                        className={`font-mono text-label-sm tabular-nums ${
                          isSaturday ? 'text-light-secondary font-bold' : 'text-light-outline'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {dayActs.length > 0 && (
                        <span className="font-mono text-[10px] text-light-outline">
                          {dayActs.length}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 overflow-y-auto no-scrollbar">
                      {dayActs.map((act) => {
                        const groupMembers = act.jointGroupId
                          ? (jointGroupsById.get(act.jointGroupId) || []).filter(
                              (m) => m.status !== 'Cancelada'
                            )
                          : [];
                        const isJointPill = groupMembers.length > 1;
                        const isSelected =
                          act._id === selectedId ||
                          Boolean(
                            selectedActivity?.jointGroupId &&
                              act.jointGroupId &&
                              selectedActivity.jointGroupId === act.jointGroupId
                          );
                        const hasConflict = isJointPill
                          ? groupMembers.some((m) => activityFlags.get(m._id)?.hasConflict)
                          : Boolean(activityFlags.get(act._id)?.hasConflict);
                        const overBudget = isJointPill
                          ? groupMembers.some((m) => activityFlags.get(m._id)?.overBudget)
                          : Boolean(activityFlags.get(act._id)?.overBudget);
                        const hasAlert = hasConflict || overBudget;
                        const pillTitle = isJointPill
                          ? `${groupMembers.map((m) => m.departmentName).join(', ')}: ${act.title} (${act.timeSlot})`
                          : `${act.departmentName}: ${act.title} (${act.timeSlot})`;
                        const deptDisplay = isJointPill
                          ? `${act.departmentName} +${groupMembers.length - 1}`
                          : act.departmentName;

                        return (
                          <button
                            key={act.jointGroupId || act._id}
                            type="button"
                            onClick={() => setSelectedId(act._id)}
                            title={pillTitle}
                            className={`w-full text-left px-1.5 py-1 rounded-sm border transition-all flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-light-primary text-light-on-primary border-light-primary shadow-sm'
                                : hasAlert
                                  ? 'bg-light-error-container/45 text-light-on-surface border-light-error/40 hover:bg-light-error-container/70'
                                  : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant/60 hover:bg-light-surface-container'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isSelected ? 'bg-violeta-check' : STATUS_PILL_DOT[act.status]
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-label text-[11px] leading-tight truncate">
                                <span className="font-semibold">{deptDisplay}</span> · {act.title}
                              </p>
                            </div>
                            {isJointPill && (
                              <Icon
                                name="groups"
                                className={`text-[12px] shrink-0 ${
                                  isSelected ? 'text-violeta-check' : 'text-light-secondary'
                                }`}
                              />
                            )}
                            {isRecurringActivity(act.recurrence) && (
                              <Icon
                                name="repeat"
                                className="text-[12px] shrink-0 opacity-80"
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
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right Pane: Inspection & Approval Panel (shown when an activity is selected) */}
      {selectedActivity && (
        <aside className="w-[380px] shrink-0 border-l border-light-outline-variant bg-light-surface-container-lowest overflow-y-auto p-5 flex flex-col gap-4">
          <>
            {/* Activity Header & Original Request */}
            <div className="flex flex-col gap-2 border-b border-light-outline-variant pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-secondary font-semibold truncate">
                  {selectedActivity.departmentName}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      ACTIVITY_STATUS_META[selectedActivity.status].badgeClass
                    }`}
                  >
                    <Icon name={ACTIVITY_STATUS_META[selectedActivity.status].icon} className="text-[14px]" />
                    <span>{selectedActivity.status}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Cerrar panel de actividad"
                    title="Cerrar panel"
                    className="w-6 h-6 rounded-full text-light-outline hover:bg-light-surface-container-low flex items-center justify-center"
                  >
                    <Icon name="close" className="text-[16px]" />
                  </button>
                </div>
              </div>

              <h3 className="font-headline text-headline-md text-light-on-surface leading-snug">
                {selectedActivity.title}
              </h3>

              {selectedActivity.description && (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedActivity.description}
                </p>
              )}

              {selectedActivity.approvalVote && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-container/70 text-on-success-container font-label text-label-sm w-fit">
                  <Icon name="how_to_vote" className="text-[15px] shrink-0" />
                  <span>{selectedActivity.approvalVote}</span>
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
                  <span className="block font-label text-label-sm text-light-outline">Fecha solicitada</span>
                  <span className="font-mono text-label-md text-light-on-surface">
                    {formatDateRange(selectedActivity.requestedDate, selectedActivity.requestedEndDate)}
                  </span>
                </div>
                <div className="bg-light-surface-container-low rounded-md p-2.5">
                  <span className="block font-label text-label-sm text-light-outline">Horario</span>
                  <span className="font-mono text-label-md text-light-on-surface">
                    {selectedActivity.timeSlot}
                  </span>
                </div>
                <div className="bg-light-surface-container-low rounded-md p-2.5">
                  <span className="block font-label text-label-sm text-light-outline">Ambientes</span>
                  <span className="font-body text-label-md text-light-on-surface">
                    {selectedActivity.space || 'No especificado'}
                  </span>
                </div>
                <div className="bg-light-surface-container-low rounded-md p-2.5">
                  <span className="block font-label text-label-sm text-light-outline">Solicitado</span>
                  <span className="font-mono text-label-md text-light-on-surface font-semibold">
                    {formatCurrency(selectedActivity.requestedBudget)}
                  </span>
                </div>
              </div>

              {isRecurringActivity(selectedActivity.recurrence) && (
                <div className="bg-light-secondary-container/40 border border-light-secondary/30 rounded-md p-2.5 flex items-start gap-2 text-light-on-secondary-container">
                  <Icon name="repeat" className="text-[16px] shrink-0 mt-0.5 text-light-secondary" />
                  <div className="min-w-0">
                    <p className="font-label text-label-sm font-semibold">
                      {formatRecurrenceSummary(selectedActivity.recurrence)}
                    </p>
                    <p className="font-mono text-[11px] opacity-90 tabular-nums">
                      {expandActivityOccurrences(selectedActivity).length}{' '}
                      {expandActivityOccurrences(selectedActivity).length === 1
                        ? 'fecha programada'
                        : 'fechas programadas'}{' '}
                      · Presupuesto total de la serie
                    </p>
                  </div>
                </div>
              )}

              {selectedJointMembers.length > 0 && (
                <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm font-semibold text-light-on-surface">
                      <Icon name="groups" className="text-[16px] text-light-secondary" />
                      Actividad en conjunto ({selectedJointMembers.length})
                    </span>
                    <span className="font-mono text-[11px] text-light-secondary font-semibold tabular-nums">
                      Total: {formatCurrency(selectedJointTotalBudget)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {selectedJointMembers.map((member) => {
                      const active = member._id === selectedActivity._id;
                      const memberAmount = member.approvedBudget ?? member.requestedBudget ?? 0;
                      return (
                        <button
                          key={member._id}
                          type="button"
                          onClick={() => setSelectedId(member._id)}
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
            {selectedIndoorSpaces.length === 0 ? (
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 flex items-start gap-2.5">
                <Icon name="public" className="text-[18px] text-light-outline shrink-0 mt-0.5" />
                <div className="text-body-sm text-light-on-surface-variant">
                  <p className="font-label text-label-md text-light-on-surface">
                    {selectedActivity.externalLocation
                      ? `${EXTERNAL_SPACE}: ${selectedActivity.externalLocation}`
                      : EXTERNAL_SPACE}
                  </p>
                  <p>No ocupa ambientes internos de la iglesia, por lo que no genera conflictos.</p>
                </div>
              </div>
            ) : liveConflicts.length > 0 ? (
              <div className="rounded-lg border border-light-error/40 bg-light-error-container p-3.5 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-light-on-error-container">
                  <Icon name="warning" className="text-[20px] shrink-0" />
                  <h4 className="font-title text-title-md">
                    {liveConflicts.length} conflicto(s) de fecha, hora y ambiente
                  </h4>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {liveConflicts.map((c) => {
                    const shared = getSharedConflictSpaces(selectedActivity, c);
                    const overlapDates = getConflictOverlapDates(
                      {
                        ...selectedActivity,
                        status: 'Aprobada' as const,
                        approvedDate: approvedDate || selectedActivity.requestedDate,
                        approvedEndDate:
                          approvedEndDate && approvedEndDate > (approvedDate || selectedActivity.requestedDate)
                            ? approvedEndDate
                            : undefined,
                      },
                      c
                    );
                    const datesLabel =
                      isRecurringActivity(selectedActivity.recurrence) || isRecurringActivity(c.recurrence)
                        ? overlapDates.length > 0
                          ? `Cruces: ${formatConflictDatesSummary(overlapDates)}`
                          : ''
                        : formatDateRange(
                            c.approvedDate || c.requestedDate,
                            c.approvedEndDate || c.requestedEndDate
                          );
                    return (
                      <li
                        key={c._id}
                        className="bg-blanco-puro/80 rounded-md p-2 text-body-sm text-light-on-surface border border-light-error/20"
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
                  })}
                </ul>
              </div>
            ) : (
              <div className="rounded-lg border border-success/30 bg-success-container/60 p-3 flex items-center gap-2.5 text-on-success-container">
                <Icon name="check_circle" className="text-[18px] shrink-0" />
                <span className="font-label text-label-md">
                  Sin conflictos de fecha, horario ni ambiente
                </span>
              </div>
            )}

            {/* 2. Live Ministry Budget Alert */}
            {liveBudgetInfo && (
              <div
                className={`rounded-lg border p-3.5 flex flex-col gap-2 ${
                  liveBudgetInfo.isOverBudget
                    ? 'border-warning/50 bg-warning-container text-on-warning-container'
                    : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      name={liveBudgetInfo.isOverBudget ? 'account_balance_wallet' : 'savings'}
                      className="text-[18px] shrink-0"
                    />
                    <h4 className="font-title text-title-md">Presupuesto del ministerio</h4>
                  </div>
                  {liveBudgetInfo.maxBudget > 0 ? (
                    <span className="font-mono text-label-md font-semibold">
                      {liveBudgetInfo.pct}%
                    </span>
                  ) : (
                    <span className="font-label text-label-sm text-light-outline">
                      {UI_LABELS.noBudgetCap}
                    </span>
                  )}
                </div>

                {liveBudgetInfo.maxBudget > 0 && (
                  <div className="w-full h-2 rounded-full bg-blanco-puro/70 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        liveBudgetInfo.isOverBudget ? 'bg-light-error' : 'bg-light-secondary'
                      }`}
                      style={{ width: `${Math.min(100, liveBudgetInfo.pct)}%` }}
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-mono-sm">
                  <span className="opacity-80">Asignado anual:</span>
                  <span className="text-right font-semibold">
                    {liveBudgetInfo.maxBudget > 0 ? formatCurrency(liveBudgetInfo.maxBudget) : '—'}
                  </span>
                  <span className="opacity-80">Ya aprobado (otras):</span>
                  <span className="text-right">{formatCurrency(liveBudgetInfo.otherApproved)}</span>
                  <span className="opacity-80">Esta actividad:</span>
                  <span className="text-right">{formatCurrency(liveBudgetInfo.thisAmount)}</span>
                  <span className="font-semibold">Total proyectado:</span>
                  <span className="text-right font-bold">
                    {formatCurrency(liveBudgetInfo.projectedTotal)}
                  </span>
                </div>

                {liveBudgetInfo.isOverBudget && (
                  <div className="mt-1 rounded-md bg-light-error-container text-light-on-error-container px-2.5 py-2 flex items-center gap-2 font-label text-label-md">
                    <Icon name="error" className="text-[18px] shrink-0" />
                    <span>
                      Supera el presupuesto asignado por {formatCurrency(liveBudgetInfo.excess)}
                    </span>
                  </div>
                )}
              </div>
            )}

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
          </>
        </aside>
      )}
    </div>
  );
};
