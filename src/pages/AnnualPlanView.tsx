import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMia } from '../context/MiaContext';
import { ACTIVITY_STATUS_META, EXTERNAL_SPACE, VIRTUAL_SPACE } from '../constants/db';
import { PLANNING_YEAR } from '../constants/app';
import {
  DEFAULT_ANNUAL_PLAN_FILTERS,
  buildAnnualPlanMonths,
  getActivityPriorityIds,
  getActivitySpacesList,
  getAvailablePlanYears,
  type AnnualPlanFilters,
  type AnnualPlanPunctualEntry,
  type AnnualPlanRecurringEntry,
} from '../utils/annualPlan';
import { formatDateRange } from '../utils/conflicts';
import { formatRecurrenceSummary } from '../utils/recurrence';
import { Icon } from '../components/Icon';
import { PriorityIcons } from '../components/PriorityBadge';
import { StatusIcon } from '../components/StatusIcon';
import {
  AnnualPlanActivitySheet,
  type AnnualPlanSelection,
} from './annual-plan/AnnualPlanActivitySheet';
import { AnnualPlanFiltersSheet } from './annual-plan/AnnualPlanFiltersSheet';

interface AnnualPlanViewProps {
  onClose: () => void;
}

function getPrimarySpaceIcon(spaceLabel: string): string {
  if (spaceLabel === VIRTUAL_SPACE || spaceLabel.startsWith(`${VIRTUAL_SPACE}:`)) {
    return 'videocam';
  }
  if (spaceLabel === EXTERNAL_SPACE || spaceLabel.startsWith(`${EXTERNAL_SPACE}:`)) {
    return 'location_on';
  }
  return 'meeting_room';
}

export const AnnualPlanView: React.FC<AnnualPlanViewProps> = ({ onClose }) => {
  const {
    activities,
    departments,
    spaces,
    strategicPriorities,
    currentDepartment,
    isElderAdvisor,
    advisedDepartments,
  } = useMia();

  const userDepartmentIds = useMemo(() => {
    if (isElderAdvisor) {
      return new Set(advisedDepartments.map((d) => d._id));
    }
    return currentDepartment ? new Set([currentDepartment._id]) : new Set<string>();
  }, [isElderAdvisor, advisedDepartments, currentDepartment]);

  const defaultYear = currentDepartment?.year || PLANNING_YEAR;
  const availableYears = useMemo(
    () => getAvailablePlanYears(activities, defaultYear),
    [activities, defaultYear]
  );

  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [filters, setFilters] = useState<AnnualPlanFilters>(DEFAULT_ANNUAL_PLAN_FILTERS);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [selection, setSelection] = useState<AnnualPlanSelection | null>(null);
  const [collapsedRecurringMonths, setCollapsedRecurringMonths] = useState<Set<number>>(
    () => new Set()
  );

  const mainRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const monthSectionRefs = useRef<Array<HTMLElement | null>>([]);
  const monthChipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!availableYears.includes(selectedYear)) {
      setSelectedYear(defaultYear);
    }
  }, [availableYears, selectedYear, defaultYear]);

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const plan = useMemo(
    () =>
      buildAnnualPlanMonths({
        activities,
        year: selectedYear,
        filters,
        userDepartmentIds,
      }),
    [activities, selectedYear, filters, userDepartmentIds]
  );

  const activeSheetFilterCount = useMemo(() => {
    let count = 0;
    if (filters.statusFilter !== DEFAULT_ANNUAL_PLAN_FILTERS.statusFilter) count += 1;
    if (filters.departmentId !== DEFAULT_ANNUAL_PLAN_FILTERS.departmentId) count += 1;
    if (filters.space !== DEFAULT_ANNUAL_PLAN_FILTERS.space) count += 1;
    if (filters.priorityId !== DEFAULT_ANNUAL_PLAN_FILTERS.priorityId) count += 1;
    if (!filters.includeRecurring) count += 1;
    return count;
  }, [filters]);

  const hasActiveFilters =
    activeSheetFilterCount > 0 || filters.search.trim().length > 0;

  const visibleMonths = useMemo(
    () => (hasActiveFilters ? plan.months.filter((m) => m.totalCount > 0) : plan.months),
    [hasActiveFilters, plan.months]
  );

  const firstPopulatedMonth = useMemo(
    () => plan.months.find((m) => m.totalCount > 0)?.monthIndex ?? 0,
    [plan.months]
  );

  const [activeMonthIndex, setActiveMonthIndex] = useState<number>(firstPopulatedMonth);

  // Keep activeMonthIndex pointing at a visible month when filters or year change.
  useEffect(() => {
    if (visibleMonths.length === 0) return;
    const isStillVisible = visibleMonths.some((m) => m.monthIndex === activeMonthIndex);
    if (!isStillVisible) {
      setActiveMonthIndex(visibleMonths[0].monthIndex);
    }
  }, [visibleMonths, activeMonthIndex]);

  // Gently keep active month chip visible inside horizontal strip.
  useEffect(() => {
    const chip = monthChipRefs.current[activeMonthIndex];
    if (chip) {
      chip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeMonthIndex]);

  // Scroll-spy handler on main vertical list.
  const handleMainScroll = () => {
    if (isProgrammaticScrollRef.current) return;
    const container = mainRef.current;
    if (!container) return;
    const threshold = container.scrollTop + 72;
    let current = visibleMonths[0]?.monthIndex ?? 0;
    for (const m of visibleMonths) {
      const sectionEl = monthSectionRefs.current[m.monthIndex];
      if (!sectionEl) continue;
      if (sectionEl.offsetTop <= threshold) {
        current = m.monthIndex;
      } else {
        break;
      }
    }
    setActiveMonthIndex((prev) => (prev === current ? prev : current));
  };

  const handleJumpToMonth = (monthIndex: number) => {
    const sectionEl = monthSectionRefs.current[monthIndex];
    const container = mainRef.current;
    setActiveMonthIndex(monthIndex);
    if (!sectionEl || !container) return;

    isProgrammaticScrollRef.current = true;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    container.scrollTo({ top: sectionEl.offsetTop, behavior: 'smooth' });
    scrollTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 450);
  };

  const toggleRecurringMonth = (monthIndex: number) => {
    setCollapsedRecurringMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthIndex)) {
        next.delete(monthIndex);
      } else {
        next.add(monthIndex);
      }
      return next;
    });
  };

  const resetFilters = () => {
    setFilters(DEFAULT_ANNUAL_PLAN_FILTERS);
    setIsSearchOpen(false);
  };

  const yearIndex = availableYears.indexOf(selectedYear);
  const canPrevYear = yearIndex > 0;
  const canNextYear = yearIndex >= 0 && yearIndex < availableYears.length - 1;

  const selectedDeptLabel = useMemo(() => {
    if (filters.departmentId === 'all') return null;
    if (filters.departmentId === '__mine__') {
      return isElderAdvisor ? 'Mis ministerios' : 'Mi ministerio';
    }
    return departments.find((d) => d._id === filters.departmentId)?.name || 'Ministerio';
  }, [filters.departmentId, departments, isElderAdvisor]);

  const selectedPriorityLabel = useMemo(() => {
    if (filters.priorityId === 'all') return null;
    return strategicPriorities.find((p) => p.id === filters.priorityId)?.name || 'Prioridad';
  }, [filters.priorityId, strategicPriorities]);

  const openPunctualSheet = (entry: AnnualPlanPunctualEntry, monthIndex: number, monthName: string) => {
    setSelection({
      activity: entry.activity,
      participants: entry.participants,
      monthIndex,
      monthName,
    });
  };

  const openRecurringSheet = (entry: AnnualPlanRecurringEntry, monthIndex: number, monthName: string) => {
    setSelection({
      activity: entry.activity,
      participants: entry.participants,
      monthIndex,
      monthName,
      monthOccurrenceDates: entry.monthOccurrenceDates,
      totalYearOccurrences: entry.totalYearOccurrences,
    });
  };

  return (
    <div className="h-full w-full bg-light-surface flex flex-col overflow-hidden">
      {/* Encabezado superior */}
      <header className="shrink-0 bg-deep-obsidian text-blanco-puro px-page-margin py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Volver al inicio"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary-container text-blanco-puro hover:opacity-90 shrink-0"
          >
            <Icon name="arrow_back" className="text-[20px]" />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-title-md text-blanco-puro leading-tight truncate">
              Plan anual de la iglesia
            </h1>
            <p className="font-label text-label-sm text-light-on-primary-container tabular-nums truncate">
              {selectedYear} · {plan.totalUniqueActivities}{' '}
              {plan.totalUniqueActivities === 1 ? 'actividad' : 'actividades'} ·{' '}
              {plan.totalDepartmentsRepresented}{' '}
              {plan.totalDepartmentsRepresented === 1 ? 'ministerio' : 'ministerios'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsSearchOpen((v) => !v)}
            aria-label={isSearchOpen ? 'Cerrar búsqueda' : 'Buscar actividades'}
            aria-pressed={isSearchOpen || filters.search.length > 0}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors ${
              isSearchOpen || filters.search.length > 0
                ? 'bg-light-secondary text-blanco-puro'
                : 'bg-light-primary-container text-blanco-puro hover:opacity-90'
            }`}
          >
            <Icon name="search" className="text-[19px]" />
          </button>

          <button
            type="button"
            onClick={() => setIsFiltersOpen(true)}
            aria-label={
              activeSheetFilterCount > 0
                ? `Filtros (${activeSheetFilterCount} activos)`
                : 'Filtros'
            }
            className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors ${
              activeSheetFilterCount > 0
                ? 'bg-light-secondary text-blanco-puro'
                : 'bg-light-primary-container text-blanco-puro hover:opacity-90'
            }`}
          >
            <Icon name="tune" className="text-[19px]" />
            {activeSheetFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-blanco-puro font-label text-[10px] font-bold flex items-center justify-center leading-none shadow tabular-nums">
                {activeSheetFilterCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Selector de año compacto (solo si hay más de un año con actividades) */}
      {availableYears.length > 1 && (
        <div className="shrink-0 bg-light-primary-container text-blanco-puro px-page-margin py-1.5 flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-primary-container">
            Año del calendario
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canPrevYear}
              onClick={() => canPrevYear && setSelectedYear(availableYears[yearIndex - 1])}
              aria-label="Año anterior"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 disabled:opacity-35"
            >
              <Icon name="chevron_left" className="text-[18px]" />
            </button>
            <span className="font-mono text-label-md font-semibold tabular-nums min-w-[44px] text-center">
              {selectedYear}
            </span>
            <button
              type="button"
              disabled={!canNextYear}
              onClick={() => canNextYear && setSelectedYear(availableYears[yearIndex + 1])}
              aria-label="Año siguiente"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 disabled:opacity-35"
            >
              <Icon name="chevron_right" className="text-[18px]" />
            </button>
          </div>
        </div>
      )}

      {/* Búsqueda inline */}
      {(isSearchOpen || filters.search.length > 0) && (
        <div className="shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-2">
          <div className="flex items-center gap-2 rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1.5 focus-within:border-light-secondary">
            <Icon name="search" className="text-[18px] text-light-outline shrink-0" />
            <input
              ref={searchInputRef}
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Buscar actividad, ministerio o ambiente..."
              aria-label="Buscar en el plan anual"
              className="flex-1 min-w-0 bg-transparent font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none"
            />
            {filters.search.length > 0 && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, search: '' }))}
                aria-label="Limpiar búsqueda"
                className="w-6 h-6 rounded-full flex items-center justify-center text-light-outline hover:bg-light-surface-container shrink-0"
              >
                <Icon name="close" className="text-[16px]" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tira horizontal de meses (calendario compacto para saltar rápido) */}
      <div
        role="tablist"
        aria-label="Meses del año"
        className="shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {plan.months.map((m) => {
          const isActive = m.monthIndex === activeMonthIndex;
          const isEmpty = m.totalCount === 0;
          const isDisabled = hasActiveFilters && isEmpty;
          return (
            <button
              key={m.monthKey}
              ref={(el) => {
                monthChipRefs.current[m.monthIndex] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`${m.monthName}: ${m.totalCount} ${m.totalCount === 1 ? 'actividad' : 'actividades'}`}
              disabled={isDisabled}
              onClick={() => handleJumpToMonth(m.monthIndex)}
              className={`min-w-[48px] px-2 py-1.5 rounded-md flex flex-col items-center justify-center gap-0.5 border shrink-0 transition-colors ${
                isActive && !isDisabled
                  ? 'bg-deep-obsidian text-blanco-puro border-deep-obsidian shadow-sm'
                  : isDisabled
                    ? 'bg-transparent text-light-outline/50 border-transparent cursor-default'
                    : isEmpty
                      ? 'bg-transparent text-light-outline/70 border-transparent hover:bg-light-surface-container-low'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant/70 hover:border-light-secondary'
              }`}
            >
              <span className="font-label text-label-sm leading-none">{m.monthShort}</span>
              <span
                className={`font-mono text-[10px] leading-none tabular-nums ${
                  isActive && !isDisabled ? 'text-light-on-primary-container' : 'text-light-outline'
                }`}
              >
                {m.totalCount > 0 ? m.totalCount : '–'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Barra compacta de filtros rápidos */}
      <div className="shrink-0 bg-light-surface border-b border-light-outline-variant/70 px-page-margin py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          aria-pressed={filters.statusFilter === 'approved'}
          onClick={() =>
            setFilters((prev) => ({
              ...prev,
              statusFilter: prev.statusFilter === 'approved' ? 'active' : 'approved',
            }))
          }
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
            filters.statusFilter === 'approved'
              ? 'bg-success-container text-on-success-container border-success/30'
              : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant/80'
          }`}
        >
          <Icon name="check_circle" className="text-[14px]" />
          <span>Solo aprobadas</span>
        </button>

        <button
          type="button"
          aria-pressed={filters.includeRecurring}
          onClick={() =>
            setFilters((prev) => ({ ...prev, includeRecurring: !prev.includeRecurring }))
          }
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
            filters.includeRecurring
              ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/30'
              : 'bg-light-surface-container-lowest text-light-outline border-light-outline-variant/80'
          }`}
        >
          <Icon name="repeat" className="text-[14px]" />
          <span>
            Recurrentes
            {filters.includeRecurring && plan.totalRecurringSeries > 0
              ? ` (${plan.totalRecurringSeries})`
              : ''}
          </span>
        </button>

        {filters.statusFilter === 'pending' && (
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, statusFilter: 'active' }))}
            aria-label="Quitar filtro Por aprobar"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap shrink-0"
          >
            <span>Por aprobar</span>
            <Icon name="close" className="text-[14px]" />
          </button>
        )}

        {selectedDeptLabel && (
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, departmentId: 'all' }))}
            aria-label={`Quitar filtro de ministerio ${selectedDeptLabel}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
          >
            <span className="max-w-[140px] truncate">{selectedDeptLabel}</span>
            <Icon name="close" className="text-[14px]" />
          </button>
        )}

        {filters.space !== 'all' && (
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, space: 'all' }))}
            aria-label={`Quitar filtro de ambiente ${filters.space}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
          >
            <span className="max-w-[140px] truncate">{filters.space}</span>
            <Icon name="close" className="text-[14px]" />
          </button>
        )}

        {selectedPriorityLabel && (
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, priorityId: 'all' }))}
            aria-label={`Quitar filtro de prioridad ${selectedPriorityLabel}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
          >
            <span className="max-w-[140px] truncate">{selectedPriorityLabel}</span>
            <Icon name="close" className="text-[14px]" />
          </button>
        )}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="px-2 py-1 font-label text-label-sm text-light-secondary hover:underline whitespace-nowrap shrink-0"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* Lista vertical híbrida: headers de mes sticky + actividades agrupadas por día */}
      <main
        ref={mainRef}
        onScroll={handleMainScroll}
        className="relative flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-gutter-xl"
      >
        {hasActiveFilters && visibleMonths.length === 0 ? (
          <div className="px-page-margin py-12 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-outline flex items-center justify-center">
              <Icon name="event_busy" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Sin coincidencias
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-xs">
                No hay actividades en {selectedYear} que coincidan con los filtros seleccionados.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-1 px-4 py-2 rounded-md bg-light-secondary text-light-on-secondary font-label text-label-md"
            >
              Limpiar filtros
            </button>
          </div>
        ) : !hasActiveFilters && plan.totalUniqueActivities === 0 ? (
          <div className="px-page-margin pt-gutter-lg">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg text-center flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
                <Icon name="calendar_month" className="text-[26px]" />
              </div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Aún no hay actividades para {selectedYear}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Cuando los ministerios registren sus actividades, aparecerán consolidadas aquí mes por mes.
              </p>
            </div>
          </div>
        ) : (
          visibleMonths.map((m) => {
            const isRecurringExpanded = !collapsedRecurringMonths.has(m.monthIndex);
            return (
              <section
                key={m.monthKey}
                ref={(el) => {
                  monthSectionRefs.current[m.monthIndex] = el;
                }}
                aria-label={`${m.monthName} ${selectedYear}`}
              >
                {/* Sticky Month Header */}
                <div className="sticky top-0 z-10 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant/80 px-page-margin py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-md font-mono text-label-sm flex items-center justify-center shrink-0 tabular-nums ${
                        m.totalCount > 0
                          ? 'bg-deep-obsidian text-blanco-puro'
                          : 'bg-light-surface-container text-light-outline'
                      }`}
                    >
                      {m.monthKey}
                    </span>
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <h2 className="font-headline text-title-lg text-light-on-surface leading-none truncate">
                        {m.monthName}
                      </h2>
                      <span className="font-mono text-label-sm text-light-outline tabular-nums shrink-0">
                        {selectedYear}
                      </span>
                    </div>
                  </div>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                    {m.totalCount > 0
                      ? `${m.totalCount} ${m.totalCount === 1 ? 'actividad' : 'actividades'}`
                      : 'Sin actividades'}
                  </span>
                </div>

                {/* Month Body */}
                <div className="px-page-margin py-3 flex flex-col gap-3">
                  {m.totalCount === 0 && (
                    <p className="py-1 font-body text-body-sm text-light-outline">
                      Sin actividades programadas en {m.monthName.toLowerCase()}.
                    </p>
                  )}

                  {/* Actividades recurrentes del mes */}
                  {m.recurringEntries.length > 0 && (
                    <div className="bg-light-surface-container-low/80 border border-light-outline-variant/80 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        aria-expanded={isRecurringExpanded}
                        onClick={() => toggleRecurringMonth(m.monthIndex)}
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-light-surface-container/60 transition-colors"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Icon name="repeat" className="text-[16px] text-light-secondary shrink-0" />
                          <span className="font-label text-label-sm text-light-on-surface truncate">
                            Recurrentes en {m.monthName} ({m.recurringEntries.length})
                          </span>
                        </span>
                        <Icon
                          name={isRecurringExpanded ? 'expand_less' : 'expand_more'}
                          className="text-[18px] text-light-outline shrink-0"
                        />
                      </button>

                      {isRecurringExpanded && (
                        <div className="border-t border-light-outline-variant/60 divide-y divide-light-outline-variant/60">
                          {m.recurringEntries.map((entry) => {
                            const act = entry.activity;
                            const isJoint = entry.participants.length > 1;
                            const prioIds = getActivityPriorityIds(act);
                            const actPriorities = strategicPriorities.filter((p) =>
                              prioIds.includes(p.id)
                            );
                            const statusMeta = ACTIVITY_STATUS_META[act.status];
                            const dayNumbers = entry.monthOccurrenceDates.map((iso) =>
                              parseInt(iso.slice(8, 10), 10)
                            );
                            const summaryText = formatRecurrenceSummary(act.recurrence);
                            return (
                              <button
                                key={entry.key}
                                type="button"
                                onClick={() => openRecurringSheet(entry, m.monthIndex, m.monthName)}
                                className="w-full px-3 py-2.5 text-left hover:bg-light-surface-container/60 active:bg-light-surface-container transition-colors flex flex-col gap-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                    <span
                                      className={`font-label text-label-sm font-semibold truncate ${
                                        entry.involvesUserDept
                                          ? 'text-light-secondary'
                                          : 'text-light-on-surface-variant'
                                      }`}
                                    >
                                      {act.departmentName}
                                    </span>
                                    {isJoint && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/70 text-light-on-surface-variant font-label text-[10px] shrink-0">
                                        <Icon name="groups" className="text-[11px] text-light-secondary" />
                                        <span>+{entry.participants.length - 1}</span>
                                      </span>
                                    )}
                                    {entry.involvesUserDept && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[10px] shrink-0">
                                        Mi min.
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center shrink-0">
                                    <PriorityIcons priorities={actPriorities} />
                                    <StatusIcon
                                      icon={statusMeta.icon}
                                      badgeClass={statusMeta.badgeClass}
                                      label={act.status}
                                    />
                                  </div>
                                </div>

                                <p className="font-title text-body-md font-semibold text-light-on-surface leading-snug">
                                  {act.title}
                                </p>

                                <p className="font-body text-body-sm text-light-on-surface-variant break-words">
                                  {[summaryText, act.timeSlot, act.space]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>

                                <p className="font-mono text-[11px] text-light-secondary tabular-nums">
                                  Días: {dayNumbers.join(' · ')}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actividades puntuales agrupadas por día */}
                  {m.dayGroups.length > 0 && (
                    <div className="flex flex-col gap-3">
                      {m.dayGroups.map((dg) => (
                        <div
                          key={dg.isoDate}
                          className="grid grid-cols-[46px_1fr] gap-2.5 items-start"
                        >
                          {/* Riel de fecha estilo calendario (IASD: sábado destacado) */}
                          <div className="flex flex-col items-center pt-1.5 select-none">
                            <span
                              className={`font-label text-[10px] tracking-wider uppercase leading-none ${
                                dg.isSaturday
                                  ? 'text-light-secondary font-bold'
                                  : 'text-light-outline'
                              }`}
                            >
                              {dg.weekdayShort}
                            </span>
                            <span
                              className={`font-headline text-headline-md leading-tight tabular-nums ${
                                dg.isSaturday ? 'text-light-secondary' : 'text-light-on-surface'
                              }`}
                            >
                              {dg.dayNumber}
                            </span>
                          </div>

                          {/* Tarjetas de actividades del día */}
                          <div className="flex flex-col gap-2 min-w-0">
                            {dg.entries.map((entry) => {
                              const act = entry.activity;
                              const isJoint = entry.participants.length > 1;
                              const prioIds = getActivityPriorityIds(act);
                              const actPriorities = strategicPriorities.filter((p) =>
                                prioIds.includes(p.id)
                              );
                              const statusMeta = ACTIVITY_STATUS_META[act.status];
                              const spaceLabel =
                                getActivitySpacesList(act).join(', ') || act.space;
                              return (
                                <button
                                  key={entry.key}
                                  type="button"
                                  onClick={() => openPunctualSheet(entry, m.monthIndex, m.monthName)}
                                  className="w-full text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-lg px-3 py-2.5 flex flex-col gap-1.5 hover:border-light-secondary active:bg-light-surface-container-low/40 transition-colors min-w-0"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                      <span
                                        className={`font-label text-label-sm font-semibold truncate ${
                                          entry.involvesUserDept
                                            ? 'text-light-secondary'
                                            : 'text-light-on-surface-variant'
                                        }`}
                                      >
                                        {act.departmentName}
                                      </span>
                                      {isJoint && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-[10px] shrink-0">
                                          <Icon name="groups" className="text-[11px] text-light-secondary" />
                                          <span>+{entry.participants.length - 1}</span>
                                        </span>
                                      )}
                                      {entry.involvesUserDept && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[10px] shrink-0">
                                          Mi min.
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center shrink-0">
                                      <PriorityIcons priorities={actPriorities} />
                                      <StatusIcon
                                        icon={statusMeta.icon}
                                        badgeClass={statusMeta.badgeClass}
                                        label={act.status}
                                      />
                                    </div>
                                  </div>

                                  <p className="font-title text-title-md text-light-on-surface leading-snug break-words">
                                    {act.title}
                                  </p>

                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-body-sm text-light-on-surface-variant min-w-0">
                                    {entry.isMultiDay && (
                                      <span className="inline-flex items-center gap-1 max-w-full">
                                        <Icon name="date_range" className="text-[14px] text-light-secondary shrink-0" />
                                        <span className="truncate">
                                          {formatDateRange(entry.effectiveStart, entry.effectiveEnd)}
                                          {entry.continuesFromPrevMonth ? ' (continúa)' : ''}
                                        </span>
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1 shrink-0">
                                      <Icon name="schedule" className="text-[14px] text-light-outline shrink-0" />
                                      <span>{act.timeSlot}</span>
                                    </span>
                                    {spaceLabel && (
                                      <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                                        <Icon
                                          name={getPrimarySpaceIcon(spaceLabel)}
                                          className="text-[14px] text-light-outline shrink-0"
                                        />
                                        <span className="truncate">{spaceLabel}</span>
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })
        )}
      </main>

      <AnnualPlanActivitySheet
        selection={selection}
        year={selectedYear}
        strategicPriorities={strategicPriorities}
        userDepartmentIds={userDepartmentIds}
        onClose={() => setSelection(null)}
      />

      <AnnualPlanFiltersSheet
        isOpen={isFiltersOpen}
        onClose={() => setIsFiltersOpen(false)}
        filters={filters}
        onChangeFilters={setFilters}
        onReset={resetFilters}
        departments={departments}
        departmentActivityCounts={plan.departmentActivityCounts}
        spaces={spaces}
        strategicPriorities={strategicPriorities}
        hasUserDepartments={userDepartmentIds.size > 0}
        isElderAdvisor={isElderAdvisor}
        resultCount={plan.totalUniqueActivities}
      />
    </div>
  );
};
