import React, { useEffect, useMemo, useState } from 'react';
import { useMia } from '../../context/MiaContext';
import { ACTIVITY_STATUSES } from '../../constants/db';
import { PLANNING_YEAR } from '../../constants/app';
import type { ActivityDoc, ActivityStatus } from '../../types/mia';
import {
  findActivityConflicts,
  getConflictOverlapDates,
  getEffectiveDate,
} from '../../utils/conflicts';
import { expandActivityOccurrences, isRecurringActivity } from '../../utils/recurrence';
import { Icon } from '../../components/Icon';
import { DepartmentSidebar, type DepartmentStat } from './components/DepartmentSidebar';
import { ActivityReviewPanel } from './components/ActivityReviewPanel';
import { RecurringActivitiesStrip } from './components/RecurringActivitiesStrip';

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

const DEFAULT_ACTIVE_STATUSES: ActivityStatus[] = ['Aprobada', 'Propuesta', 'Completada'];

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
    toggleActivityExcludedDate,
    updateActivitySpaces,
    updateActivityRecurrence,
    unlinkJointActivityMember,
    linkJointActivity,
  } = useMia();

  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [spaceFilter, setSpaceFilter] = useState<string>('all');
  const [selectedStatuses, setSelectedStatuses] = useState<Set<ActivityStatus>>(
    () => new Set(DEFAULT_ACTIVE_STATUSES)
  );
  const [onlyConflicts, setOnlyConflicts] = useState(false);

  const toggleStatus = (st: ActivityStatus) => {
    setSelectedStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(st)) {
        // Keep at least one status active so the calendar is never unexpectedly blank.
        if (next.size === 1) return prev;
        next.delete(st);
      } else {
        next.add(st);
      }
      return next;
    });
  };

  const ensureStatusVisible = (st: ActivityStatus) => {
    setSelectedStatuses((prev) => {
      if (prev.has(st)) return prev;
      const next = new Set(prev);
      next.add(st);
      return next;
    });
  };

  const isDefaultStatuses =
    selectedStatuses.size === DEFAULT_ACTIVE_STATUSES.length &&
    DEFAULT_ACTIVE_STATUSES.every((st) => selectedStatuses.has(st));
  const [showRecurringInGrid, setShowRecurringInGrid] = useState(false);
  const [isRecurringStripExpanded, setIsRecurringStripExpanded] = useState(true);
  const [showDeptPanel, setShowDeptPanel] = useState(true);

  const initialYm = useMemo(() => {
    const firstPending = activities.find((a) => a.status === 'Propuesta');
    return parseYearMonth(
      firstPending ? getEffectiveDate(firstPending) : activities[0]?.requestedDate
    );
  }, [activities]);

  const [viewYear, setViewYear] = useState<number>(initialYm.year);
  const [viewMonth, setViewMonth] = useState<number>(initialYm.month);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedOccurrenceDate, setSelectedOccurrenceDate] = useState<string | null>(null);

  const selectedActivity = useMemo(
    () => activities.find((a) => a._id === selectedId) || null,
    [activities, selectedId]
  );

  useEffect(() => {
    if (!initialActivityId) return;
    const target = activities.find((a) => a._id === initialActivityId);
    if (!target) return;
    ensureStatusVisible(target.status);
    const ym = parseYearMonth(getEffectiveDate(target));
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedId(target._id);
    setSelectedOccurrenceDate(null);
    onConsumeInitialActivity?.();
  }, [initialActivityId, activities, onConsumeInitialActivity]);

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

  const deptById = useMemo(() => new Map(departments.map((d) => [d._id, d])), [departments]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0=Dom .. 6=Sáb
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthStart = toIsoDate(viewYear, viewMonth, 1);
  const monthEnd = toIsoDate(viewYear, viewMonth, daysInMonth);

  const activityFlags = useMemo(() => {
    const flags = new Map<string, { hasConflict: boolean; overBudget: boolean }>();
    for (const act of activities) {
      const isApprovedOrDone = act.status === 'Aprobada' || act.status === 'Completada';
      const rawConflicts = findActivityConflicts(act, activities);
      const relevantConflicts = isApprovedOrDone
        ? rawConflicts.filter((c) => c.status === 'Aprobada' || c.status === 'Completada')
        : rawConflicts;
      const hasConflict = relevantConflicts.some((other) =>
        getConflictOverlapDates(act, other).some(
          (overlapDate) => overlapDate >= monthStart && overlapDate <= monthEnd
        )
      );

      const dept = deptById.get(act.departmentId);
      const maxBudget = dept?.maxBudget ?? 0;
      const baseApproved = deptApprovedBaseMap.get(act.departmentId) || 0;
      const thisAmount = act.approvedBudget ?? act.requestedBudget;
      const projected = isApprovedOrDone ? baseApproved : baseApproved + thisAmount;
      const overBudget = !isApprovedOrDone && maxBudget > 0 && projected > maxBudget;
      flags.set(act._id, { hasConflict, overBudget });
    }
    return flags;
  }, [activities, deptById, deptApprovedBaseMap, monthStart, monthEnd]);

  const scopedActivities = useMemo(() => {
    return activities.filter((act) => {
      if (deptFilter !== 'all' && act.departmentId !== deptFilter) return false;
      if (spaceFilter !== 'all') {
        const actSpaces = act.spaces && act.spaces.length > 0 ? act.spaces : [act.space];
        if (!actSpaces.some((s) => s.includes(spaceFilter))) return false;
      }
      return true;
    });
  }, [activities, deptFilter, spaceFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<ActivityStatus, number> = {
      Aprobada: 0,
      Propuesta: 0,
      Completada: 0,
      Observada: 0,
      Cancelada: 0,
    };
    for (const act of scopedActivities) {
      counts[act.status] += 1;
    }
    return counts;
  }, [scopedActivities]);

  const filteredActivities = useMemo(() => {
    return scopedActivities.filter((act) => {
      if (!selectedStatuses.has(act.status)) return false;
      if (onlyConflicts && !activityFlags.get(act._id)?.hasConflict) return false;
      return true;
    });
  }, [scopedActivities, selectedStatuses, onlyConflicts, activityFlags]);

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

  const { activitiesByDay, recurringInMonth, recurringByDay } = useMemo(() => {
    const dayUniqueMap = new Map<string, Map<string, ActivityDoc>>();
    const dayRecurringMap = new Map<string, Map<string, ActivityDoc>>();
    const monthRecurringMap = new Map<string, ActivityDoc>();
    const monthStart = toIsoDate(viewYear, viewMonth, 1);
    const monthEnd = toIsoDate(viewYear, viewMonth, daysInMonth);
    const windowRange = { start: monthStart, end: monthEnd };

    for (const act of filteredActivities) {
      const occurrences = expandActivityOccurrences(act, windowRange);
      if (occurrences.length === 0) continue;
      const groupKey = act.jointGroupId || act._id;
      const isRec = isRecurringActivity(act.recurrence);

      if (isRec) {
        const currentRec = monthRecurringMap.get(groupKey);
        if (!currentRec || act.jointRole === 'organizer') {
          monthRecurringMap.set(groupKey, act);
        }
      }

      const targetContainer = isRec ? dayRecurringMap : dayUniqueMap;
      for (const cell of calendarCells) {
        if (!cell.iso) continue;
        const dayIso = cell.iso;
        if (occurrences.some((occ) => occ.start <= dayIso && dayIso <= occ.end)) {
          let dayMap = targetContainer.get(dayIso);
          if (!dayMap) {
            dayMap = new Map<string, ActivityDoc>();
            targetContainer.set(dayIso, dayMap);
          }
          const current = dayMap.get(groupKey);
          if (!current || act.jointRole === 'organizer') {
            dayMap.set(groupKey, act);
          }
        }
      }
    }

    const result = new Map<string, ActivityDoc[]>();
    const recListByDay = new Map<string, ActivityDoc[]>();
    for (const cell of calendarCells) {
      if (!cell.iso) continue;
      const uniqueActs = Array.from(dayUniqueMap.get(cell.iso)?.values() || []);
      const recActs = Array.from(dayRecurringMap.get(cell.iso)?.values() || []);
      if (recActs.length > 0) {
        recListByDay.set(cell.iso, recActs);
      }
      // Unique activities always appear first so recurring series never bury them.
      const combined = showRecurringInGrid ? [...uniqueActs, ...recActs] : uniqueActs;
      if (combined.length > 0) {
        result.set(cell.iso, combined);
      }
    }

    return {
      activitiesByDay: result,
      recurringInMonth: Array.from(monthRecurringMap.values()),
      recurringByDay: recListByDay,
    };
  }, [calendarCells, filteredActivities, viewYear, viewMonth, daysInMonth, showRecurringInGrid]);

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
    ensureStatusVisible(act.status);
    const ym = parseYearMonth(getEffectiveDate(act));
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedId(act._id);
    setSelectedOccurrenceDate(null);
  };

  const pendingProposals = activities.filter((a) => a.status === 'Propuesta');

  const deptStats = useMemo(() => {
    const map = new Map<string, DepartmentStat>();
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

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Collapsible Left Pane: Departments Overview */}
      {showDeptPanel && (
        <DepartmentSidebar
          departments={departments}
          deptStats={deptStats}
          selectedDeptId={deptFilter}
          onSelectDept={setDeptFilter}
          onCollapse={() => setShowDeptPanel(false)}
          itemPluralLabel="actividades"
          totalApproved={totalApprovedActs}
          totalNonCancelled={totalNonCancelledActs}
          totalPending={totalPendingActs}
        />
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

            <button
              type="button"
              onClick={() => setShowRecurringInGrid((v) => !v)}
              aria-pressed={showRecurringInGrid}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-md border transition-colors ${
                showRecurringInGrid
                  ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/30'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <Icon name="repeat" className="text-[16px]" />
              <span>Recurrentes en grilla</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filtrar por estado">
            <button
              type="button"
              onClick={() => setSelectedStatuses(new Set(DEFAULT_ACTIVE_STATUSES))}
              aria-hidden={isDefaultStatuses}
              tabIndex={isDefaultStatuses ? -1 : 0}
              className={`px-2 py-1 rounded-full font-label text-label-sm text-light-secondary hover:underline shrink-0 ${
                isDefaultStatuses ? 'invisible pointer-events-none' : ''
              }`}
            >
              Restablecer
            </button>
            {ACTIVITY_STATUSES.map((st) => {
              const active = selectedStatuses.has(st);
              const count = statusCounts[st];
              const showCount = (st === 'Observada' || st === 'Cancelada') && count > 0;
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleStatus(st)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      active ? 'bg-light-on-primary' : STATUS_PILL_DOT[st]
                    }`}
                  />
                  <span>{st}</span>
                  {showCount && (
                    <span
                      className={`font-mono text-[10px] ${
                        active ? 'text-light-on-primary/75' : 'text-light-outline'
                      }`}
                    >
                      ({count})
                    </span>
                  )}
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

        {/* Collapsible strip for recurring series in the visible month */}
        <RecurringActivitiesStrip
          recurringActivities={recurringInMonth}
          selectedId={selectedId}
          selectedJointGroupId={selectedActivity?.jointGroupId}
          jointGroupsById={jointGroupsById}
          activityFlags={activityFlags}
          statusDotClass={STATUS_PILL_DOT}
          expanded={isRecurringStripExpanded}
          onToggleExpanded={() => setIsRecurringStripExpanded((v) => !v)}
          onSelectActivity={(id) => {
            setSelectedId(id);
            setSelectedOccurrenceDate(null);
          }}
        />

        {/* Unified Calendar Grid (Domingo -> Sábado) */}
        <div className="flex-1 px-6 pb-5 overflow-y-auto min-h-0">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg min-h-[540px]">
            {/* Weekday header: strictly Domingo to Sábado */}
            <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-light-outline-variant bg-light-surface-container-low rounded-t-lg">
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
            <div className="grid grid-cols-7 auto-rows-[minmax(112px,auto)] divide-x divide-y divide-light-outline-variant/60">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="bg-light-surface-container-low/40 p-1.5 min-h-[112px]"
                    />
                  );
                }

                const dayActs = activitiesByDay.get(cell.iso) || [];
                const dayRecurring = recurringByDay.get(cell.iso) || [];
                const isSaturday = idx % 7 === 6;

                return (
                  <div
                    key={cell.iso}
                    className={`p-1.5 min-h-[112px] flex flex-col gap-1 ${
                      isSaturday
                        ? 'bg-light-secondary-container/15'
                        : 'bg-light-surface-container-lowest'
                    }`}
                  >
                    <div className="flex items-center justify-between px-1 gap-1">
                      <span
                        className={`font-mono text-label-sm tabular-nums ${
                          isSaturday ? 'text-light-secondary font-bold' : 'text-light-outline'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {!showRecurringInGrid && dayRecurring.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setIsRecurringStripExpanded(true)}
                            title={`Recurrentes este día: ${dayRecurring
                              .map((a) => `${a.departmentName} · ${a.title}`)
                              .join(', ')}`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-light-secondary-container/70 text-light-on-secondary-container font-mono text-[10px] hover:bg-light-secondary-container transition-colors"
                          >
                            <Icon name="repeat" className="text-[11px]" />
                            <span>{dayRecurring.length}</span>
                          </button>
                        )}
                        {dayActs.length > 0 && (
                          <span className="font-mono text-[10px] text-light-outline">
                            {dayActs.length}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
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
                            onClick={() => {
                              setSelectedId(act._id);
                              setSelectedOccurrenceDate(cell.iso);
                            }}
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
                              <Icon name="repeat" className="text-[12px] shrink-0 opacity-80" />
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
        <ActivityReviewPanel
          activity={selectedActivity}
          activities={activities}
          deptById={deptById}
          spaces={spaces}
          strategicPriorities={strategicPriorities}
          viewMonthStart={monthStart}
          viewMonthEnd={monthEnd}
          viewMonthLabel={`${MONTH_NAMES[viewMonth]} ${viewYear}`}
          selectedOccurrenceDate={selectedOccurrenceDate}
          onReview={reviewActivity}
          onToggleExcludedDate={toggleActivityExcludedDate}
          onUpdateSpaces={updateActivitySpaces}
          onUpdateRecurrence={updateActivityRecurrence}
          onUnlinkJointMember={unlinkJointActivityMember}
          onLinkJointActivity={linkJointActivity}
          onSelectActivity={(id) => {
            setSelectedId(id);
            setSelectedOccurrenceDate(null);
          }}
          onClose={() => {
            setSelectedId(null);
            setSelectedOccurrenceDate(null);
          }}
        />
      )}
    </div>
  );
};
