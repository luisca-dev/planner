import React, { useMemo, useState } from 'react';
import type { DepartmentDoc } from '../../../types/mia';
import { Icon } from '../../../components/Icon';

export interface DepartmentStat {
  total: number;
  approved: number;
  pending: number;
}

interface DepartmentSidebarProps {
  departments: DepartmentDoc[];
  deptStats: Map<string, DepartmentStat>;
  selectedDeptId: string;
  onSelectDept: (deptId: string) => void;
  onCollapse: () => void;
  itemPluralLabel: string;
  totalApproved: number;
  totalNonCancelled: number;
  totalPending: number;
}

export const DepartmentSidebar: React.FC<DepartmentSidebarProps> = ({
  departments,
  deptStats,
  selectedDeptId,
  onSelectDept,
  onCollapse,
  itemPluralLabel,
  totalApproved,
  totalNonCancelled,
  totalPending,
}) => {
  const [deptSearch, setDeptSearch] = useState('');
  const [deptCompletionFilter, setDeptCompletionFilter] = useState<'all' | 'with' | 'without'>(
    'all'
  );

  const deptsWithCount = useMemo(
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

  return (
    <aside className="w-64 shrink-0 border-r border-light-outline-variant bg-light-surface-container-lowest flex flex-col overflow-hidden">
      <div className="p-3.5 border-b border-light-outline-variant flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-headline text-title-md text-light-on-surface leading-tight">
              Departamentos
            </h2>
            <p className="font-mono text-[11px] text-light-outline mt-0.5">
              {deptsWithCount} de {departments.length} con {itemPluralLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onCollapse}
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
              { key: 'with', label: `Con (${deptsWithCount})` },
              { key: 'without', label: `Sin (${departments.length - deptsWithCount})` },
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
          onClick={() => onSelectDept('all')}
          className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 ${
            selectedDeptId === 'all'
              ? 'bg-light-primary text-light-on-primary'
              : 'text-light-on-surface hover:bg-light-surface-container-low'
          }`}
        >
          <div className="min-w-0">
            <p className="font-label text-label-md truncate">Todos los departamentos</p>
            <p
              className={`font-mono text-[11px] ${
                selectedDeptId === 'all' ? 'text-light-on-primary-container' : 'text-light-outline'
              }`}
            >
              {totalApproved} aprob. · {totalNonCancelled} total
            </p>
          </div>
          {totalPending > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-[11px] shrink-0">
              {totalPending}
            </span>
          )}
        </button>

        {filteredDepartments.map((dept) => {
          const st = deptStats.get(dept._id) || { total: 0, approved: 0, pending: 0 };
          const active = selectedDeptId === dept._id;
          const hasAny = st.total > 0;
          return (
            <button
              key={dept._id}
              type="button"
              onClick={() => onSelectDept(dept._id)}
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
                    {hasAny ? `${st.approved} aprob. · ${st.total} total` : `Sin ${itemPluralLabel}`}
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
  );
};
