import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMia } from '../../context/MiaContext';
import {
  ACQUISITION_CATEGORIES,
  ACQUISITION_PRIORITIES,
  ACQUISITION_STATUSES,
  ACQUISITION_STATUS_META,
} from '../../constants/db';
import { CURRENCY_SYMBOL, UI_LABELS } from '../../constants/app';
import type {
  AcquisitionCategory,
  AcquisitionPriority,
  AcquisitionStatus,
} from '../../types/mia';
import { formatCurrency } from '../../utils/conflicts';
import { Icon } from '../../components/Icon';
import { StatusIcon } from '../../components/StatusIcon';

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
  const [deptSearch, setDeptSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [deptCompletionFilter, setDeptCompletionFilter] = useState<'all' | 'with' | 'without'>('all');

  const [categoryFilter, setCategoryFilter] = useState<AcquisitionCategory | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<AcquisitionPriority | 'all'>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'individual' | 'quantity'>('all');
  const [statusFilter, setStatusFilter] = useState<AcquisitionStatus | 'Todas'>('Todas');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Right-hand decision form state (sync-safe)
  const [approvedCostInput, setApprovedCostInput] = useState('');
  const [approvalVote, setApprovalVote] = useState('');
  const [voteError, setVoteError] = useState(false);
  const [mayordomiaNote, setMayordomiaNote] = useState('');
  const [saving, setSaving] = useState(false);
  const loadedAcquisitionIdRef = useRef<string | null>(null);

  const selectedAcquisition = useMemo(
    () => acquisitions.find((a) => a._id === selectedId) || null,
    [acquisitions, selectedId]
  );

  useEffect(() => {
    if (!selectedAcquisition) {
      loadedAcquisitionIdRef.current = null;
      return;
    }
    if (loadedAcquisitionIdRef.current === selectedAcquisition._id) {
      return;
    }
    loadedAcquisitionIdRef.current = selectedAcquisition._id;
    const costVal = selectedAcquisition.approvedCost ?? selectedAcquisition.estimatedCost;
    setApprovedCostInput(String(costVal));
    setApprovalVote(selectedAcquisition.approvalVote || '');
    setVoteError(false);
    setMayordomiaNote(selectedAcquisition.mayordomiaNote || '');
  }, [selectedAcquisition]);

  const deptById = useMemo(
    () => new Map(departments.map((d) => [d._id, d])),
    [departments]
  );

  const deptStats = useMemo(() => {
    const map = new Map<string, { total: number; approved: number; pending: number }>();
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

  // Live budget check for selected acquisition's department
  const liveBudgetInfo = useMemo(() => {
    if (!selectedAcquisition) return null;
    const dept = deptById.get(selectedAcquisition.departmentId);
    const maxBudget = dept?.maxBudget ?? 0;

    let approvedActivitiesTotal = 0;
    for (const act of activities) {
      if (
        act.departmentId === selectedAcquisition.departmentId &&
        (act.status === 'Aprobada' || act.status === 'Completada')
      ) {
        approvedActivitiesTotal += act.approvedBudget ?? act.requestedBudget;
      }
    }

    let otherApprovedAcqTotal = 0;
    for (const acq of acquisitions) {
      if (
        acq._id !== selectedAcquisition._id &&
        acq.departmentId === selectedAcquisition.departmentId &&
        (acq.status === 'Aprobada' || acq.status === 'Comprada')
      ) {
        otherApprovedAcqTotal += acq.approvedCost ?? acq.estimatedCost ?? 0;
      }
    }

    const parsedInput = parseFloat(approvedCostInput);
    const thisAmount =
      Number.isFinite(parsedInput) && parsedInput >= 0
        ? parsedInput
        : selectedAcquisition.estimatedCost;
    const alreadyApproved = approvedActivitiesTotal + otherApprovedAcqTotal;
    const projectedTotal = alreadyApproved + thisAmount;
    const excess = maxBudget > 0 ? Math.max(0, projectedTotal - maxBudget) : 0;
    const pct = maxBudget > 0 ? Math.min(100, Math.round((projectedTotal / maxBudget) * 100)) : 0;

    return {
      maxBudget,
      alreadyApproved,
      thisAmount,
      projectedTotal,
      excess,
      isOverBudget: excess > 0,
      pct,
    };
  }, [selectedAcquisition, deptById, activities, acquisitions, approvedCostInput]);

  const handleDecision = async (status: AcquisitionStatus) => {
    if (!selectedAcquisition) return;
    if (status === 'Aprobada' && !approvalVote.trim()) {
      setVoteError(true);
      return;
    }
    setVoteError(false);
    setSaving(true);
    try {
      const parsedCost = parseFloat(approvedCostInput);
      await reviewAcquisition(selectedAcquisition._id, {
        status,
        approvedCost: Number.isFinite(parsedCost) ? parsedCost : selectedAcquisition.estimatedCost,
        approvalVote,
        mayordomiaNote,
      });
    } finally {
      setSaving(false);
    }
  };

  const totalNonCancelled = acquisitions.filter((a) => a.status !== 'Cancelada').length;
  const totalApprovedCount = acquisitions.filter(
    (a) => a.status === 'Aprobada' || a.status === 'Comprada'
  ).length;
  const totalPendingCount = acquisitions.filter((a) => isPendingStatus(a.status)).length;

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Collapsible Left Pane: Departments */}
      {showDeptPanel && (
        <aside className="w-64 shrink-0 border-r border-light-outline-variant bg-light-surface-container-lowest flex flex-col overflow-hidden">
          <div className="p-3.5 border-b border-light-outline-variant flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline text-title-md text-light-on-surface leading-tight">
                  Departamentos
                </h2>
                <p className="font-mono text-[11px] text-light-outline mt-0.5">
                  {deptsWithAcqCount} de {departments.length} con adquisiciones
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
                  { key: 'with', label: `Con (${deptsWithAcqCount})` },
                  { key: 'without', label: `Sin (${departments.length - deptsWithAcqCount})` },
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
                  {totalApprovedCount} aprob. · {totalNonCancelled} total
                </p>
              </div>
              {totalPendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-[11px] shrink-0">
                  {totalPendingCount}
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
                        {hasAny ? `${st.approved} aprob. · ${st.total} total` : 'Sin adquisiciones'}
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
              <p className="font-label text-label-sm text-light-outline uppercase">Monto solicitado</p>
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
              <p className="font-label text-label-sm text-light-outline uppercase">Monto aprobado</p>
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
              <p className="font-label text-label-sm text-light-outline uppercase">Prioridad alta</p>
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
                            {acq.category} · {acq.kind === 'individual' ? 'Individual' : 'Por cantidad'}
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
                            <StatusIcon icon={badge.icon} badgeClass={badge.badgeClass} label={acq.status} />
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
        <aside className="w-[380px] shrink-0 border-l border-light-outline-variant bg-light-surface-container-lowest overflow-y-auto p-5 flex flex-col gap-4">
          {/* Header */}
          <div className="flex flex-col gap-2 border-b border-light-outline-variant pb-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-secondary font-semibold truncate">
                {selectedAcquisition.departmentName}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                    ACQUISITION_STATUS_META[selectedAcquisition.status].badgeClass
                  }`}
                >
                  <Icon
                    name={ACQUISITION_STATUS_META[selectedAcquisition.status].icon}
                    className="text-[14px]"
                  />
                  <span>{selectedAcquisition.status}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Cerrar panel de adquisición"
                  title="Cerrar panel"
                  className="w-6 h-6 rounded-full text-light-outline hover:bg-light-surface-container-low flex items-center justify-center"
                >
                  <Icon name="close" className="text-[16px]" />
                </button>
              </div>
            </div>

            <h3 className="font-headline text-headline-md text-light-on-surface leading-snug">
              {selectedAcquisition.name}
            </h3>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                {selectedAcquisition.category}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                {selectedAcquisition.kind === 'individual' ? 'Individual' : 'Por cantidad'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                  PRIORITY_BADGE_CLASS[selectedAcquisition.priority]
                }`}
              >
                Prioridad {selectedAcquisition.priority}
              </span>
            </div>

            {selectedAcquisition.approvalVote && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-container/70 text-on-success-container font-label text-label-sm w-fit">
                <Icon name="how_to_vote" className="text-[15px] shrink-0" />
                <span>{selectedAcquisition.approvalVote}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="bg-light-surface-container-low rounded-md p-2.5">
                <span className="block font-label text-label-sm text-light-outline">Cantidad</span>
                <span className="font-mono text-label-md text-light-on-surface font-semibold">
                  {selectedAcquisition.quantity}{' '}
                  {selectedAcquisition.quantity === 1 ? 'unidad' : 'unidades'}
                </span>
              </div>
              <div className="bg-light-surface-container-low rounded-md p-2.5">
                <span className="block font-label text-label-sm text-light-outline">
                  Costo estimado
                </span>
                <span className="font-mono text-label-md text-light-on-surface font-semibold">
                  {formatCurrency(selectedAcquisition.estimatedCost)}
                </span>
              </div>
            </div>

            <div className="bg-light-surface-container-low rounded-md p-2.5">
              <span className="block font-label text-label-sm text-light-outline mb-0.5">
                Justificación y uso previsto
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {selectedAcquisition.justification}
              </p>
            </div>
          </div>

          {/* Ministry Budget Card */}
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
                <span className="opacity-80">Ya aprobado:</span>
                <span className="text-right">{formatCurrency(liveBudgetInfo.alreadyApproved)}</span>
                <span className="opacity-80">Esta adquisición:</span>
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

          {/* Decision Form */}
          <div className="flex flex-col gap-3 pt-1">
            <h4 className="font-title text-title-md text-light-on-surface">
              Decisión de Mayordomía
            </h4>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Costo aprobado ({CURRENCY_SYMBOL})
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={approvedCostInput}
                onChange={(e) => setApprovedCostInput(e.target.value)}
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
                  Ingresa el voto o junta con el que se aprueba la adquisición.
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nota u observación de Mayordomía
              </span>
              <textarea
                rows={2}
                value={mayordomiaNote}
                onChange={(e) => setMayordomiaNote(e.target.value)}
                placeholder="Observaciones de junta, proveedor sugerido o motivo..."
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
                <span>{saving ? 'Guardando...' : 'Aprobar adquisición'}</span>
              </button>

              {selectedAcquisition.status === 'Aprobada' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDecision('Comprada')}
                  className="w-full py-2 px-4 rounded-md bg-light-secondary text-blanco-puro font-label text-label-md inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
                >
                  <Icon name="shopping_bag" className="text-[17px]" />
                  <span>Marcar como Comprada</span>
                </button>
              )}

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
      )}
    </div>
  );
};
