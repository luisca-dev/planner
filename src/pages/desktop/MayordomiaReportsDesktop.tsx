import React, { useMemo, useState } from 'react';
import { useMia } from '../../context/MiaContext';
import { ACTIVITY_STATUS_META, EXTERNAL_SPACE, VIRTUAL_SPACE } from '../../constants/db';
import type { ActivityDoc } from '../../types/mia';
import {
  findActivityConflicts,
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  getConflictOverlapDates,
  getEffectiveDateRange,
  getSharedConflictSpaces,
} from '../../utils/conflicts';
import { formatRecurrenceSummary, isRecurringActivity } from '../../utils/recurrence';
import { Icon } from '../../components/Icon';
import { InventoryReportTab } from './components/InventoryReportTab';

type ReportTab = 'budget_vs' | 'budget_remaining' | 'conflicts' | 'inventory';

interface MayordomiaReportsDesktopProps {
  onResolveInCalendar: (activityId: string) => void;
}

interface ConflictPair {
  id: string;
  a: ActivityDoc;
  b: ActivityDoc;
  sharedSpaces: string[];
  overlapStart: string;
  overlapEnd: string;
  overlapDates: string[];
  isBothApproved: boolean;
}

const MONTH_OPTIONS = [
  { value: '01', label: 'Enero' },
  { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' },
  { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' },
  { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },
  { value: '12', label: 'Diciembre' },
];

export const MayordomiaReportsDesktop: React.FC<MayordomiaReportsDesktopProps> = ({
  onResolveInCalendar,
}) => {
  const { activities, departments, spaces } = useMia();
  const [activeTab, setActiveTab] = useState<ReportTab>('conflicts');
  const [spaceFilter, setSpaceFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');

  const indoorSpaceOptions = useMemo(
    () => spaces.filter((s) => s !== EXTERNAL_SPACE && s !== VIRTUAL_SPACE),
    [spaces]
  );

  // Deduplicated conflict pairs across all non-cancelled activities.
  // Activities in the same jointGroupId never conflict with each other, and
  // conflicts involving a joint event are deduplicated to one pair per group.
  const allConflictPairs = useMemo<ConflictPair[]>(() => {
    const pairs: ConflictPair[] = [];
    const seen = new Set<string>();
    const groupRep = new Map<string, ActivityDoc>();
    for (const act of activities) {
      if (!act.jointGroupId || act.status === 'Cancelada') continue;
      const existing = groupRep.get(act.jointGroupId);
      if (!existing || act.jointRole === 'organizer') {
        groupRep.set(act.jointGroupId, act);
      }
    }

    for (const a of activities) {
      if (a.status === 'Cancelada') continue;
      const conflicts = findActivityConflicts(a, activities);
      for (const b of conflicts) {
        const repA = a.jointGroupId ? groupRep.get(a.jointGroupId) || a : a;
        const repB = b.jointGroupId ? groupRep.get(b.jointGroupId) || b : b;
        const keyA = repA.jointGroupId || repA._id;
        const keyB = repB.jointGroupId || repB._id;
        if (keyA === keyB) continue;

        const pairKey = keyA < keyB ? `${keyA}__${keyB}` : `${keyB}__${keyA}`;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);

        const first = keyA < keyB ? repA : repB;
        const second = keyA < keyB ? repB : repA;
        const sharedSpaces = getSharedConflictSpaces(first, second);
        const overlapDates = getConflictOverlapDates(first, second);
        const rangeA = getEffectiveDateRange(first);
        const rangeB = getEffectiveDateRange(second);
        const overlapStart =
          overlapDates.length > 0
            ? overlapDates[0]
            : rangeA.start >= rangeB.start
              ? rangeA.start
              : rangeB.start;
        const overlapEnd =
          overlapDates.length > 0
            ? overlapDates[overlapDates.length - 1]
            : rangeA.end <= rangeB.end
              ? rangeA.end
              : rangeB.end;
        const isFirstApproved = first.status === 'Aprobada' || first.status === 'Completada';
        const isSecondApproved = second.status === 'Aprobada' || second.status === 'Completada';

        pairs.push({
          id: pairKey,
          a: first,
          b: second,
          sharedSpaces,
          overlapStart,
          overlapEnd,
          overlapDates,
          isBothApproved: isFirstApproved && isSecondApproved,
        });
      }
    }

    return pairs.sort((x, y) => x.overlapStart.localeCompare(y.overlapStart));
  }, [activities]);

  // Global KPIs
  const kpis = useMemo(() => {
    const spaceCounts = new Map<string, number>();
    const pendingActivityIds = new Set<string>();

    for (const pair of allConflictPairs) {
      for (const sp of pair.sharedSpaces) {
        spaceCounts.set(sp, (spaceCounts.get(sp) || 0) + 1);
      }
      if (pair.a.status === 'Propuesta' || pair.a.status === 'Observada') {
        pendingActivityIds.add(pair.a._id);
      }
      if (pair.b.status === 'Propuesta' || pair.b.status === 'Observada') {
        pendingActivityIds.add(pair.b._id);
      }
    }

    let topSpace = 'Ninguno';
    let topSpaceCount = 0;
    for (const [sp, count] of spaceCounts.entries()) {
      if (count > topSpaceCount) {
        topSpace = sp;
        topSpaceCount = count;
      }
    }

    return {
      totalConflicts: allConflictPairs.length,
      topSpace,
      topSpaceCount,
      pendingCount: pendingActivityIds.size,
    };
  }, [allConflictPairs]);

  // Filtered conflict pairs
  const filteredPairs = useMemo(() => {
    return allConflictPairs.filter((pair) => {
      if (spaceFilter !== 'all' && !pair.sharedSpaces.includes(spaceFilter)) {
        return false;
      }
      if (monthFilter !== 'all') {
        if (pair.overlapDates.length > 0) {
          if (!pair.overlapDates.some((d) => d.slice(5, 7) === monthFilter)) {
            return false;
          }
        } else {
          const startMonth = pair.overlapStart.slice(5, 7);
          const endMonth = pair.overlapEnd.slice(5, 7);
          if (startMonth !== monthFilter && endMonth !== monthFilter) {
            return false;
          }
        }
      }
      if (
        deptFilter !== 'all' &&
        pair.a.departmentId !== deptFilter &&
        pair.b.departmentId !== deptFilter
      ) {
        return false;
      }
      return true;
    });
  }, [allConflictPairs, spaceFilter, monthFilter, deptFilter]);

  const tabs: { key: ReportTab; label: string; icon: string; badge?: number }[] = [
    { key: 'budget_vs', label: 'Presupuesto solicitado vs. aprobado', icon: 'compare_arrows' },
    { key: 'budget_remaining', label: 'Presupuesto restante', icon: 'account_balance_wallet' },
    {
      key: 'conflicts',
      label: 'Conflictos entre actividades',
      icon: 'event_busy',
      badge: allConflictPairs.length,
    },
    { key: 'inventory', label: 'Inventario por departamento', icon: 'inventory_2' },
  ];

  const renderActivityColumn = (act: ActivityDoc) => {
    const meta = ACTIVITY_STATUS_META[act.status];
    const effectiveRange = getEffectiveDateRange(act);
    const amount = act.approvedBudget ?? act.requestedBudget;

    return (
      <div className="flex-1 bg-light-surface rounded-md border border-light-outline-variant/80 p-3.5 flex flex-col justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-secondary font-semibold truncate">
              {act.departmentName}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${meta.badgeClass}`}
            >
              <Icon name={meta.icon} className="text-[13px]" />
              <span>{act.status}</span>
            </span>
          </div>

          <h4 className="font-title text-title-md text-light-on-surface leading-snug">
            {act.title}
          </h4>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-mono-sm text-light-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <Icon name="calendar_today" className="text-[14px] text-light-outline" />
              {formatDateRange(effectiveRange.start, effectiveRange.end)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="schedule" className="text-[14px] text-light-outline" />
              {act.timeSlot}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-light-on-surface">
              {formatCurrency(amount)}
            </span>
          </div>
          {isRecurringActivity(act.recurrence) && (
            <p className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary">
              <Icon name="repeat" className="text-[13px] shrink-0" />
              <span>{formatRecurrenceSummary(act.recurrence)}</span>
            </p>
          )}
          {act.jointGroupId && (
            <p className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-secondary-container">
              <Icon name="groups" className="text-[13px] shrink-0 text-light-secondary" />
              <span>Actividad en conjunto</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onResolveInCalendar(act._id)}
          className="w-full py-2 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-light-surface-container-low transition-colors"
        >
          <Icon name="edit_calendar" className="text-[16px] text-light-secondary" />
          <span>Resolver en calendario</span>
        </button>
      </div>
    );
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-light-surface">
      {/* Reportes Top Tab Bar */}
      <div className="shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-6 pt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 border-b-2 font-label text-label-md whitespace-nowrap transition-colors ${
                active
                  ? 'border-light-secondary text-light-secondary font-semibold'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <Icon name={tab.icon} className="text-[18px]" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-mono text-label-sm">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'inventory' ? (
        <InventoryReportTab />
      ) : activeTab !== 'conflicts' ? (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-8 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
              <Icon name="design_services" className="text-[24px]" />
            </div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Reporte pendiente de implementación
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              El diseño de este reporte ya está disponible en Stitch. Actualmente está implementado el reporte de{' '}
              <button
                type="button"
                onClick={() => setActiveTab('conflicts')}
                className="text-light-secondary font-semibold underline"
              >
                Conflictos entre actividades
              </button>
              .
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-label text-label-sm text-light-outline uppercase tracking-wide">
                  Conflictos activos
                </p>
                <p className="font-headline text-headline-lg text-light-on-surface mt-1 tabular-nums">
                  {kpis.totalConflicts}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Cruces de fecha, horario y ambiente
                </p>
              </div>
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                  kpis.totalConflicts > 0
                    ? 'bg-light-error-container text-light-on-error-container'
                    : 'bg-success-container text-on-success-container'
                }`}
              >
                <Icon name={kpis.totalConflicts > 0 ? 'warning' : 'check_circle'} className="text-[22px]" />
              </div>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-label text-label-sm text-light-outline uppercase tracking-wide">
                  Ambiente con más cruces
                </p>
                <p className="font-headline text-headline-md text-light-on-surface mt-1 truncate">
                  {kpis.topSpace}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {kpis.topSpaceCount > 0
                    ? `${kpis.topSpaceCount} cruce(s) registrado(s)`
                    : 'Sin cruces en ambientes'}
                </p>
              </div>
              <div className="w-11 h-11 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <Icon name="meeting_room" className="text-[22px]" />
              </div>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-label text-label-sm text-light-outline uppercase tracking-wide">
                  Pendientes en conflicto
                </p>
                <p className="font-headline text-headline-lg text-light-on-surface mt-1 tabular-nums">
                  {kpis.pendingCount}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Propuestas u observadas por resolver
                </p>
              </div>
              <div className="w-11 h-11 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                <Icon name="schedule" className="text-[22px]" />
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filtrar por ambiente"
                value={spaceFilter}
                onChange={(e) => setSpaceFilter(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
              >
                <option value="all">Todos los ambientes internos</option>
                {indoorSpaceOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por mes"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
              >
                <option value="all">Todos los meses</option>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por departamento"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
              >
                <option value="all">Todos los departamentos</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-outline">
              <Icon name="info" className="text-[16px]" />
              <span>{EXTERNAL_SPACE} y {VIRTUAL_SPACE} no generan conflictos</span>
            </span>
          </div>

          {/* Conflict List */}
          {filteredPairs.length === 0 ? (
            <div className="bg-success-container/40 border border-success/30 rounded-xl p-10 text-center flex flex-col items-center gap-2">
              <Icon name="check_circle" className="text-[36px] text-success" />
              <h3 className="font-headline text-title-lg text-on-success-container">
                No hay conflictos con estos filtros
              </h3>
              <p className="font-body text-body-md text-on-success-container/80 max-w-md">
                No se detectaron actividades activas que se solapen en fecha, horario y ambiente interno.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {filteredPairs.map((pair) => (
                <article
                  key={pair.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden"
                >
                  <div className="px-4 py-3 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md">
                        <Icon name="meeting_room" className="text-[16px]" />
                        <span>{pair.sharedSpaces.join(', ')}</span>
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface font-semibold">
                        Cruce:{' '}
                        {(isRecurringActivity(pair.a.recurrence) ||
                          isRecurringActivity(pair.b.recurrence)) &&
                        pair.overlapDates.length > 0
                          ? `${formatConflictDatesSummary(pair.overlapDates)} (${pair.overlapDates.length} ${pair.overlapDates.length === 1 ? 'fecha' : 'fechas'})`
                          : formatDateRange(pair.overlapStart, pair.overlapEnd)}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        pair.isBothApproved
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      <Icon name="warning" className="text-[14px]" />
                      <span>
                        {pair.isBothApproved ? 'Doble reserva aprobada' : 'Pendiente de resolución'}
                      </span>
                    </span>
                  </div>

                  <div className="p-4 flex flex-col lg:flex-row items-stretch gap-3">
                    {renderActivityColumn(pair.a)}
                    <div className="flex items-center justify-center shrink-0 px-1 text-light-error">
                      <Icon name="compare_arrows" className="text-[22px]" />
                    </div>
                    {renderActivityColumn(pair.b)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
