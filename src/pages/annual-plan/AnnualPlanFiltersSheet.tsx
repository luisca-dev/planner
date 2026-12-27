import React, { useMemo } from 'react';
import type { DepartmentDoc, StrategicPriority } from '../../types/mia';
import type {
  AnnualPlanFilters,
  AnnualPlanStatusFilter,
} from '../../utils/annualPlan';
import { BottomSheet } from '../../components/BottomSheet';
import { Icon } from '../../components/Icon';
import { PriorityShapeGraphic } from '../../components/PriorityBadge';

interface AnnualPlanFiltersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  filters: AnnualPlanFilters;
  onChangeFilters: (next: AnnualPlanFilters) => void;
  onReset: () => void;
  departments: DepartmentDoc[];
  departmentActivityCounts: Map<string, number>;
  spaces: string[];
  strategicPriorities: StrategicPriority[];
  hasUserDepartments: boolean;
  isElderAdvisor: boolean;
  resultCount: number;
}

const STATUS_OPTIONS: Array<{ value: AnnualPlanStatusFilter; label: string }> = [
  { value: 'active', label: 'Todas activas' },
  { value: 'approved', label: 'Solo aprobadas' },
  { value: 'pending', label: 'Por aprobar' },
];

export const AnnualPlanFiltersSheet: React.FC<AnnualPlanFiltersSheetProps> = ({
  isOpen,
  onClose,
  filters,
  onChangeFilters,
  onReset,
  departments,
  departmentActivityCounts,
  spaces,
  strategicPriorities,
  hasUserDepartments,
  isElderAdvisor,
  resultCount,
}) => {
  const sortedDepartments = useMemo(
    () =>
      departments
        .filter((d) => d.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [departments]
  );

  const patch = (partial: Partial<AnnualPlanFilters>) => {
    onChangeFilters({ ...filters, ...partial });
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Filtrar plan anual"
      subtitle="Refina las actividades consolidadas de la iglesia"
    >
      <div className="flex flex-col gap-gutter-lg">
        {/* Estado */}
        <section className="flex flex-col gap-2">
          <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
            Estado
          </h3>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Filtrar por estado">
            {STATUS_OPTIONS.map((opt) => {
              const selected = filters.statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => patch({ statusFilter: opt.value })}
                  className={`px-2 py-2 rounded-md border font-label text-label-sm text-center leading-tight transition-colors ${
                    selected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Actividades recurrentes */}
        <section className="flex items-center justify-between gap-3 bg-light-surface-container-low rounded-md p-3">
          <div className="min-w-0">
            <p className="font-label text-label-md text-light-on-surface">
              Incluir actividades recurrentes
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Reuniones semanales o mensuales agrupadas por mes
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={filters.includeRecurring}
            aria-label="Incluir actividades recurrentes"
            onClick={() => patch({ includeRecurring: !filters.includeRecurring })}
            className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
              filters.includeRecurring ? 'bg-light-secondary' : 'bg-light-outline/40'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-blanco-puro shadow transition-transform ${
                filters.includeRecurring ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </section>

        {/* Ministerio / Departamento */}
        <section className="flex flex-col gap-2">
          <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
            Ministerio / Departamento
          </h3>
          <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
            <button
              type="button"
              aria-pressed={filters.departmentId === 'all'}
              onClick={() => patch({ departmentId: 'all' })}
              className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                filters.departmentId === 'all'
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
              }`}
            >
              Todos los ministerios
            </button>

            {hasUserDepartments && (
              <button
                type="button"
                aria-pressed={filters.departmentId === '__mine__'}
                onClick={() => patch({ departmentId: '__mine__' })}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                  filters.departmentId === '__mine__'
                    ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                    : 'bg-light-secondary-container/60 text-light-on-secondary-container border-light-secondary/30 hover:border-light-secondary'
                }`}
              >
                <Icon name="person" className="text-[14px]" />
                <span>{isElderAdvisor ? 'Mis ministerios' : 'Mi ministerio'}</span>
              </button>
            )}

            {sortedDepartments.map((dept) => {
              const count = departmentActivityCounts.get(dept._id) || 0;
              const selected = filters.departmentId === dept._id;
              return (
                <button
                  key={dept._id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => patch({ departmentId: dept._id })}
                  className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                    selected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : count === 0
                        ? 'bg-transparent text-light-outline border-light-outline-variant/50'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
                  }`}
                >
                  {dept.name}{' '}
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      selected ? 'text-light-on-primary/80' : 'text-light-outline'
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Ambiente */}
        {spaces.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
              Ambiente
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={filters.space === 'all'}
                onClick={() => patch({ space: 'all' })}
                className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                  filters.space === 'all'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
                }`}
              >
                Todos
              </button>
              {spaces.map((sp) => {
                const selected = filters.space === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => patch({ space: sp })}
                    className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                      selected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
                    }`}
                  >
                    {sp}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Prioridad estratégica */}
        {strategicPriorities.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
              Prioridad estratégica
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={filters.priorityId === 'all'}
                onClick={() => patch({ priorityId: 'all' })}
                className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                  filters.priorityId === 'all'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
                }`}
              >
                Todas
              </button>
              {strategicPriorities.map((prio) => {
                const selected = filters.priorityId === prio.id;
                return (
                  <button
                    key={prio.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => patch({ priorityId: prio.id })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                      selected
                        ? 'text-blanco-puro border-transparent'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:border-light-secondary'
                    }`}
                    style={selected ? { backgroundColor: prio.color } : undefined}
                  >
                    <span style={selected ? undefined : { color: prio.color }}>
                      <PriorityShapeGraphic shape={prio.shape} className="w-3 h-3" />
                    </span>
                    <span>{prio.name}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Acciones */}
        <div className="grid grid-cols-[auto_1fr] gap-2 pt-2 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onReset}
            className="px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-md bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-95 transition-opacity tabular-nums"
          >
            Ver {resultCount} {resultCount === 1 ? 'actividad' : 'actividades'}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
