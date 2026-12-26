import React, { useMemo, useState } from 'react';
import { useMia } from '../../../context/MiaContext';
import { getUsefulLifeStatus } from '../../../constants/db';
import type { InventoryLoanDoc } from '../../../types/mia';
import { Icon } from '../../../components/Icon';
import { InventoryConditionBadge } from '../../inventory/shared/InventoryConditionBadge';

type KindFilter = 'all' | 'individual' | 'quantity';

export const InventoryReportTab: React.FC = () => {
  const { inventoryItems, inventoryLoans, departments } = useMia();
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  const deptById = useMemo(
    () => new Map(departments.map((d) => [d._id, d.name])),
    [departments]
  );

  const sortedDepartments = useMemo(
    () => [...departments].sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [departments]
  );

  const activeItems = useMemo(
    () => inventoryItems.filter((item) => item.status !== 'Baja'),
    [inventoryItems]
  );

  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    for (const item of activeItems) {
      if (deptFilter !== 'all' && item.departmentId !== deptFilter) continue;
      if (item.group && item.group.trim()) {
        set.add(item.group.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [activeItems, deptFilter]);

  const activeLoansByItem = useMemo(() => {
    const map = new Map<string, InventoryLoanDoc[]>();
    for (const loan of inventoryLoans) {
      if (loan.status !== 'En préstamo') continue;
      const list = map.get(loan.itemId) || [];
      list.push(loan);
      map.set(loan.itemId, list);
    }
    return map;
  }, [inventoryLoans]);

  const kpis = useMemo(() => {
    const deptIds = new Set<string>();
    let individualCount = 0;
    let quantityCount = 0;
    let criticalCount = 0;
    let badConditionCount = 0;
    let activeLoansCount = 0;

    for (const item of activeItems) {
      deptIds.add(item.departmentId);
      if (item.kind === 'individual') individualCount += 1;
      else quantityCount += 1;

      const life = getUsefulLifeStatus(item.usedYears, item.estimatedLifeYears);
      if (life.level === 'critical') criticalCount += 1;
      if (item.condition === 'Malo' || item.condition === 'En mantenimiento') {
        badConditionCount += 1;
      }
    }

    for (const loan of inventoryLoans) {
      if (loan.status === 'En préstamo') activeLoansCount += 1;
    }

    return {
      totalItems: activeItems.length,
      deptsWithItemsCount: deptIds.size,
      individualCount,
      quantityCount,
      criticalCount,
      badConditionCount,
      activeLoansCount,
      alertsTotal: criticalCount + badConditionCount + activeLoansCount,
    };
  }, [activeItems, inventoryLoans]);

  const filteredItems = useMemo(() => {
    return activeItems
      .filter((item) => {
        if (deptFilter !== 'all' && item.departmentId !== deptFilter) return false;
        if (groupFilter !== 'all' && (item.group?.trim() || '') !== groupFilter) return false;
        if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const deptA = deptById.get(a.departmentId) || a.departmentName || '';
        const deptB = deptById.get(b.departmentId) || b.departmentName || '';
        const cmp = deptA.localeCompare(deptB, 'es');
        if (cmp !== 0) return cmp;
        return a.name.localeCompare(b.name, 'es');
      });
  }, [activeItems, deptFilter, groupFilter, kindFilter, deptById]);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-blanco-puro p-4 rounded-lg border border-light-outline-variant">
          <div className="font-label text-[12px] text-light-on-surface-variant">
            Total de Bienes Registrados
          </div>
          <div className="font-mono font-bold text-[22px] text-light-on-surface tabular-nums mt-1">
            {kpis.totalItems} {kpis.totalItems === 1 ? 'ítem' : 'ítems'}
          </div>
          <div className="font-label text-[11px] text-light-on-surface-variant mt-1">
            En {kpis.deptsWithItemsCount}{' '}
            {kpis.deptsWithItemsCount === 1 ? 'departamento' : 'departamentos'}
          </div>
        </div>

        <div className="bg-blanco-puro p-4 rounded-lg border border-light-outline-variant">
          <div className="font-label text-[12px] text-light-on-surface-variant">
            Individuales con Código
          </div>
          <div className="font-mono font-bold text-[22px] text-light-secondary tabular-nums mt-1">
            {kpis.individualCount} {kpis.individualCount === 1 ? 'bien' : 'bienes'}
          </div>
          <div className="font-label text-[11px] text-light-on-surface-variant mt-1">
            Con seguimiento de vida útil
          </div>
        </div>

        <div className="bg-blanco-puro p-4 rounded-lg border border-light-outline-variant">
          <div className="font-label text-[12px] text-light-on-surface-variant">
            Registros por Cantidad
          </div>
          <div className="font-mono font-bold text-[22px] text-light-on-surface tabular-nums mt-1">
            {kpis.quantityCount} {kpis.quantityCount === 1 ? 'lote' : 'lotes'}
          </div>
          <div className="font-label text-[11px] text-light-on-surface-variant mt-1">
            Mobiliario, carpas y útiles
          </div>
        </div>

        <div className="p-4 rounded-lg border border-warning/40 bg-warning-container/20">
          <div className="font-label text-[12px] text-on-warning-container font-semibold">
            Alertas: Vida útil / Estado / Préstamos
          </div>
          <div className="font-mono font-bold text-[22px] text-warning tabular-nums mt-1">
            {kpis.alertsTotal} {kpis.alertsTotal === 1 ? 'alerta' : 'alertas'}
          </div>
          <div className="font-label text-[11px] text-on-warning-container mt-1">
            {kpis.criticalCount} vida útil · {kpis.badConditionCount} estado · {kpis.activeLoansCount} en préstamo
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <section className="bg-blanco-puro rounded-lg border border-light-outline-variant p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label
              htmlFor="inv-filter-dept"
              className="font-label text-[12px] font-semibold text-light-on-surface-variant"
            >
              Departamento:
            </label>
            <select
              id="inv-filter-dept"
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setGroupFilter('all');
              }}
              className="h-9 px-3 rounded-md border border-light-outline-variant bg-blanco-puro font-body text-[13px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary/30"
            >
              <option value="all">Todos los departamentos</option>
              {sortedDepartments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {availableGroups.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="inv-filter-group"
                className="font-label text-[12px] font-semibold text-light-on-surface-variant"
              >
                Área:
              </label>
              <select
                id="inv-filter-group"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="h-9 px-3 rounded-md border border-light-outline-variant bg-blanco-puro font-body text-[13px] text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary/30"
              >
                <option value="all">Todas las áreas</option>
                {availableGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label="Filtro por tipo de registro"
          >
            <span className="font-label text-[12px] font-semibold text-light-on-surface-variant mr-1">
              Tipo:
            </span>
            {(
              [
                { key: 'all', label: 'Todos' },
                { key: 'individual', label: 'Individuales' },
                { key: 'quantity', label: 'Por cantidad' },
              ] as const
            ).map((btn) => {
              const active = kindFilter === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setKindFilter(btn.key)}
                  aria-pressed={active}
                  className={`h-9 px-3.5 rounded-md font-label text-[12px] transition-colors ${
                    active
                      ? 'bg-deep-obsidian text-blanco-puro font-semibold'
                      : 'bg-light-surface-container-low text-light-on-surface font-medium hover:bg-light-outline-variant/40'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="font-label text-[12px] text-light-on-surface-variant tabular-nums">
          Mostrando {filteredItems.length}{' '}
          {filteredItems.length === 1 ? 'registro' : 'registros'}
        </div>
      </section>

      {/* Inventory Table */}
      {filteredItems.length === 0 ? (
        <div className="bg-blanco-puro border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-2">
          <Icon name="inventory_2" className="text-[36px] text-light-outline" />
          <h3 className="font-headline text-title-md text-light-on-surface">
            Sin bienes registrados con estos filtros
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Cuando los departamentos registren bienes o se marquen adquisiciones como compradas, aparecerán aquí consolidados.
          </p>
        </div>
      ) : (
        <section className="bg-blanco-puro rounded-lg border border-light-outline-variant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface font-label text-[12px] font-semibold text-light-on-surface-variant">
                  <th className="py-3 px-4">Departamento</th>
                  <th className="py-3 px-3">Nombre del Bien</th>
                  <th className="py-3 px-3">Tipo</th>
                  <th className="py-3 px-3">Código / Disponibles</th>
                  <th className="py-3 px-3 w-52">Estado de Vida Útil</th>
                  <th className="py-3 px-4">Estado de Préstamo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 text-[13px] tabular-nums">
                {filteredItems.map((item) => {
                  const deptName =
                    deptById.get(item.departmentId) || item.departmentName || 'Sin departamento';
                  const life = getUsefulLifeStatus(item.usedYears, item.estimatedLifeYears);
                  const isCritical = life.level === 'critical';
                  const isWarning = life.level === 'warning';
                  const condition = item.condition || 'Bueno';
                  const isRowAlert = isCritical || condition === 'Malo';
                  const loans = activeLoansByItem.get(item._id) || [];
                  const loanedQty = Math.max(0, item.quantity - item.availableQuantity);
                  const borrowerSummary = Array.from(
                    new Set(loans.map((l) => l.borrowerName).filter(Boolean))
                  ).join(', ');

                  const barColorClass = isCritical
                    ? 'bg-light-error'
                    : isWarning
                      ? 'bg-warning'
                      : life.pct <= 35
                        ? 'bg-success'
                        : 'bg-light-secondary';

                  return (
                    <tr
                      key={item._id}
                      className={
                        isRowAlert
                          ? 'hover:bg-light-surface/60 bg-light-error-container/15'
                          : 'hover:bg-light-surface/60'
                      }
                    >
                      <td className="py-3.5 px-4 font-semibold text-light-on-surface">
                        {deptName}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-medium text-light-on-surface">{item.name}</div>
                        {item.group && (
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-light-secondary-container/60 text-light-on-secondary-container font-label text-[11px]">
                            {item.group}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        {item.kind === 'individual' ? (
                          <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[11px] font-semibold">
                            Individual
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface font-label text-[11px] font-semibold">
                            Por cantidad
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[12px] text-light-on-surface">
                        {item.kind === 'individual' ? (
                          item.code || 'Sin código'
                        ) : (
                          <div className="flex flex-col">
                            <span>
                              {item.availableQuantity} / {item.quantity} disponibles
                            </span>
                            {(item.decommissionedQuantity || 0) > 0 && (
                              <span className="font-label text-[11px] text-light-error">
                                {item.decommissionedQuantity} de baja
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        {life.level === 'none' ? (
                          <div className="font-label text-[11px] text-light-on-surface-variant">
                            No aplica (por lote)
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between font-label text-[11px] mb-1 gap-2">
                              <span
                                className={
                                  isCritical
                                    ? 'font-bold text-light-error'
                                    : isWarning
                                      ? 'font-semibold text-warning'
                                      : 'font-semibold text-light-on-surface'
                                }
                              >
                                {item.usedYears} de {item.estimatedLifeYears} años
                                {isCritical ? ' (Crítica)' : ''}
                              </span>
                              <span
                                className={
                                  isCritical
                                    ? 'text-light-error'
                                    : isWarning
                                      ? 'text-warning'
                                      : 'text-light-on-surface-variant'
                                }
                              >
                                {life.pct}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-light-surface-container-low overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColorClass}`}
                                style={{ width: `${life.pct}%` }}
                              />
                            </div>
                          </>
                        )}
                        <InventoryConditionBadge
                          condition={condition}
                          note={item.conditionNote}
                          compact
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        {loans.length > 0 || loanedQty > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[11px] font-semibold">
                            {item.kind === 'individual'
                              ? `Prestado${borrowerSummary ? ` · ${borrowerSummary}` : ''}`
                              : `${loanedQty} prestadas${borrowerSummary ? ` · ${borrowerSummary}` : ''}`}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[11px] font-semibold">
                            {item.location || 'En almacén'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
