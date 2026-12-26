import React, { useMemo, useState } from 'react';
import { useMia } from '../../context/MiaContext';
import {
  ACQUISITION_CATEGORIES,
  ACQUISITION_PRIORITIES,
  ACQUISITION_STATUSES,
  ACQUISITION_STATUS_META,
} from '../../constants/db';
import { CURRENCY_SYMBOL } from '../../constants/app';
import type {
  AcquisitionCategory,
  AcquisitionPriority,
  AcquisitionStatus,
} from '../../types/mia';
import { formatCurrency } from '../../utils/conflicts';
import { Icon } from '../../components/Icon';
import { StatusIcon } from '../../components/StatusIcon';
import { DepartmentSidebar, type DepartmentStat } from './components/DepartmentSidebar';
import { AcquisitionReviewPanel } from './components/AcquisitionReviewPanel';

const PRIORITY_BADGE_CLASS: Record<AcquisitionPriority, string> = {
  Alta: 'bg-light-error-container text-light-on-error-container',
  Media: 'bg-warning-container text-on-warning-container',
  Baja: 'bg-light-surface-container-low text-light-on-surface-variant',
};

function isPendingStatus(status: AcquisitionStatus): boolean {
  return status === 'Propuesta' || status === 'Observada';
}

export const MayordomiaAcquisitionsDesktop: React.FC = () => {
  const {
    departments,
    activities,
    acquisitions,
    reviewAcquisition,
  } = useMia();

  const [showDeptPanel, setShowDeptPanel] = useState(true);
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<AcquisitionCategory | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<AcquisitionPriority | 'all'>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'individual' | 'quantity'>('all');
  const [statusFilter, setStatusFilter] = useState<AcquisitionStatus | 'Todas'>('Todas');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedAcquisition = useMemo(
    () => acquisitions.find((a) => a._id === selectedId) || null,
    [acquisitions, selectedId]
  );

  const deptById = useMemo(() => new Map(departments.map((d) => [d._id, d])), [departments]);

  const deptStats = useMemo(() => {
    const map = new Map<string, DepartmentStat>();
    for (const d of departments) {
      map.set(d._id, { total: 0, approved: 0, pending: 0 });
    }
    for (const acq of acquisitions) {
      if (acq.status === 'Cancelada') continue;
      const st = map.get(acq.departmentId) || { total: 0, approved: 0, pending: 0 };
      st.total += 1;
      if (acq.status === 'Aprobada' || acq.status === 'Comprada') st.approved += 1;
      if (isPendingStatus(acq.status)) st.pending += 1;
      map.set(acq.departmentId, st);
    }
    return map;
  }, [departments, acquisitions]);

  const deptsWithAcqCount = useMemo(
    () => departments.filter((d) => (deptStats.get(d._id)?.total || 0) > 0).length,
    [departments, deptStats]
  );

  const scopedByDept = useMemo(() => {
    if (deptFilter === 'all') return acquisitions;
    return acquisitions.filter((a) => a.departmentId === deptFilter);
  }, [acquisitions, deptFilter]);

  const visibleAcquisitions = useMemo(() => {
    return scopedByDept.filter((acq) => {
      if (categoryFilter !== 'all' && acq.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && acq.priority !== priorityFilter) return false;
      if (kindFilter !== 'all' && acq.kind !== kindFilter) return false;
      if (statusFilter !== 'Todas' && acq.status !== statusFilter) return false;
      return true;
    });
  }, [scopedByDept, categoryFilter, priorityFilter, kindFilter, statusFilter]);

  const kpis = useMemo(() => {
    let pendingCount = 0;
    let totalRequested = 0;
    let totalApproved = 0;
    let highPriorityPending = 0;

    for (const acq of scopedByDept) {
      if (acq.status === 'Cancelada') continue;
      totalRequested += acq.estimatedCost || 0;
      if (isPendingStatus(acq.status)) {
        pendingCount += 1;
        if (acq.priority === 'Alta') highPriorityPending += 1;
      }
      if (acq.status === 'Aprobada' || acq.status === 'Comprada') {
        totalApproved += acq.approvedCost ?? acq.estimatedCost ?? 0;
      }
    }

    return {
      pendingCount,
      totalRequested,
      totalApproved,
      highPriorityPending,
    };
  }, [scopedByDept]);

  const totalNonCancelled = acquisitions.filter((a) => a.status !== 'Cancelada').length;
  const totalApprovedCount = acquisitions.filter(
    (a) => a.status === 'Aprobada' || a.status === 'Comprada'
  ).length;
  const totalPendingCount = acquisitions.filter((a) => isPendingStatus(a.status)).length;

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Collapsible Left Pane: Departments */}
      {showDeptPanel && (
        <DepartmentSidebar
          departments={departments}
          deptStats={deptStats}
          selectedDeptId={deptFilter}
          onSelectDept={setDeptFilter}
          onCollapse={() => setShowDeptPanel(false)}
          itemPluralLabel="adquisiciones"
          totalApproved={totalApprovedCount}
          totalNonCancelled={totalNonCancelled}
          totalPending={totalPendingCount}
        />
      )}

      {/* Center: KPIs + Filters + Acquisitions Table */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-light-surface">
        {/* KPI strip */}
        <div className="shrink-0 px-6 pt-4 pb-3 grid grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="font-label text-label-sm text-light-outline uppercase">Pendientes</p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {kpis.pendingCount}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
              <Icon name="schedule" className="text-[18px]" />
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-label text-label-sm text-light-outline uppercase">
                Monto solicitado
              </p>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums truncate">
                {formatCurrency(kpis.totalRequested)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center shrink-0">
              <Icon name="request_quote" className="text-[18px]" />
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-label text-label-sm text-light-outline uppercase">
                Monto aprobado
              </p>
              <p className="font-headline text-headline-md text-success tabular-nums truncate">
                {formatCurrency(kpis.totalApproved)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
              <Icon name="check_circle" className="text-[18px]" />
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="font-label text-label-sm text-light-outline uppercase">
                Prioridad alta
              </p>
              <p className="font-headline text-headline-md text-light-error tabular-nums">
                {kpis.highPriorityPending}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center shrink-0">
              <Icon name="priority_high" className="text-[18px]" />
            </div>
          </div>
        </div>

        {/* Filter bar */}
        <div className="shrink-0 bg-light-surface-container-lowest border-y border-light-outline-variant px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {!showDeptPanel && (
              <button
                type="button"
                onClick={() => setShowDeptPanel(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                <Icon name="dock_to_left" className="text-[17px] text-light-secondary" />
                <span>
                  Departamentos ({deptsWithAcqCount}/{departments.length})
                </span>
              </button>
            )}

            <select
              aria-label="Filtrar por categoría"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as AcquisitionCategory | 'all')}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            >
              <option value="all">Todas las categorías</option>
              {ACQUISITION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por prioridad"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as AcquisitionPriority | 'all')}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            >
              <option value="all">Todas las prioridades</option>
              {ACQUISITION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  Prioridad {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por tipo de bien"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | 'individual' | 'quantity')}
              className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            >
              <option value="all">Todos los tipos</option>
              <option value="individual">Individual</option>
              <option value="quantity">Por cantidad</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['Todas', ...ACQUISITION_STATUSES] as const).map((st) => {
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

        {/* Table */}
        <div className="flex-1 overflow-auto p-6">
          {visibleAcquisitions.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-2">
              <Icon name="shopping_cart_checkout" className="text-[32px] text-light-outline" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                No hay solicitudes de adquisición con los filtros actuales.
              </p>
            </div>
          ) : (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant uppercase tracking-wide">
                    <th className="py-3 px-4">Bien / Material</th>
                    {deptFilter === 'all' && <th className="py-3 px-3">Departamento</th>}
                    <th className="py-3 px-3 text-right">Cant.</th>
                    <th className="py-3 px-3">Prioridad</th>
                    <th className="py-3 px-3 text-right">Costo ({CURRENCY_SYMBOL})</th>
                    <th className="py-3 px-3">Estado</th>
                    <th className="py-3 px-4">Voto / Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60 text-body-sm">
                  {visibleAcquisitions.map((acq) => {
                    const isSelected = acq._id === selectedId;
                    const badge = ACQUISITION_STATUS_META[acq.status];
                    const isApproved = acq.status === 'Aprobada' || acq.status === 'Comprada';
                    const displayCost = isApproved
                      ? (acq.approvedCost ?? acq.estimatedCost)
                      : acq.estimatedCost;

                    return (
                      <tr
                        key={acq._id}
                        onClick={() => setSelectedId(acq._id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-light-secondary-container/35'
                            : 'hover:bg-light-surface-container-low/70'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <p className="font-title text-body-md text-light-on-surface font-semibold">
                            {acq.name}
                          </p>
                          <p className="font-label text-label-sm text-light-outline">
                            {acq.category} ·{' '}
                            {acq.kind === 'individual' ? 'Individual' : 'Por cantidad'}
                          </p>
                        </td>
                        {deptFilter === 'all' && (
                          <td className="py-3 px-3 text-light-on-surface-variant">
                            {acq.departmentName}
                          </td>
                        )}
                        <td className="py-3 px-3 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {acq.quantity}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full font-label text-label-sm ${
                              PRIORITY_BADGE_CLASS[acq.priority]
                            }`}
                          >
                            {acq.priority}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-mono-sm text-light-on-surface font-semibold tabular-nums">
                          {formatCurrency(displayCost)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${badge.badgeClass}`}
                          >
                            <StatusIcon
                              icon={badge.icon}
                              badgeClass={badge.badgeClass}
                              label={acq.status}
                            />
                            <span>{acq.status}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 max-w-[200px]">
                          {acq.approvalVote || acq.mayordomiaNote ? (
                            <div className="flex flex-col gap-0.5">
                              {acq.approvalVote && (
                                <span className="text-success font-medium truncate">
                                  {acq.approvalVote}
                                </span>
                              )}
                              {acq.mayordomiaNote && (
                                <span className="text-light-on-surface-variant text-label-sm truncate">
                                  {acq.mayordomiaNote}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-light-outline">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Right Pane: Inspection & Decision Panel (shown when an acquisition is selected) */}
      {selectedAcquisition && (
        <AcquisitionReviewPanel
          acquisition={selectedAcquisition}
          activities={activities}
          acquisitions={acquisitions}
          deptById={deptById}
          onReview={reviewAcquisition}
          onClose={() => setSelectedId(null)}
          priorityBadgeClass={PRIORITY_BADGE_CLASS}
        />
      )}
    </div>
  );
};
