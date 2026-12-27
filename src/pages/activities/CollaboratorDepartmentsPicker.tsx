import React, { useMemo, useState } from 'react';
import type { DepartmentDoc } from '../../types/mia';
import { Icon } from '../../components/Icon';

interface CollaboratorDepartmentsPickerProps {
  availableDepartments: DepartmentDoc[];
  selectedIds: string[];
  onToggle: (deptId: string) => void;
}

export const CollaboratorDepartmentsPicker: React.FC<CollaboratorDepartmentsPickerProps> = ({
  availableDepartments,
  selectedIds,
  onToggle,
}) => {
  const [collabSearch, setCollabSearch] = useState('');

  const filteredDepartments = useMemo(() => {
    const q = collabSearch.trim().toLowerCase();
    if (!q) return availableDepartments;
    return availableDepartments.filter((d) => d.name.toLowerCase().includes(q));
  }, [availableDepartments, collabSearch]);

  const selectedNames = useMemo(() => {
    const nameMap = new Map(availableDepartments.map((d) => [d._id, d.name]));
    return selectedIds
      .map((id) => nameMap.get(id))
      .filter((n): n is string => Boolean(n));
  }, [selectedIds, availableDepartments]);

  if (availableDepartments.length === 0) return null;

  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-light-on-surface-variant inline-flex items-center gap-1.5">
          <Icon name="groups" className="text-[18px] text-light-outline" />
          Actividad en conjunto (opcional)
        </span>
        {selectedIds.length > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
            {selectedIds.length} invitado(s)
          </span>
        )}
      </div>

      {availableDepartments.length > 6 && (
        <div className="relative flex items-center">
          <Icon
            name="search"
            className="text-light-outline text-[18px] absolute left-3 pointer-events-none"
          />
          <input
            type="text"
            value={collabSearch}
            onChange={(e) => setCollabSearch(e.target.value)}
            placeholder="Buscar departamento para invitar..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:outline-none"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {filteredDepartments.map((dept) => {
          const selected = selectedIds.includes(dept._id);
          return (
            <button
              key={dept._id}
              type="button"
              onClick={() => onToggle(dept._id)}
              aria-pressed={selected}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                selected
                  ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
              }`}
            >
              <Icon name={selected ? 'check_circle' : 'person_add'} className="text-[15px]" />
              <span>{dept.name}</span>
            </button>
          );
        })}
      </div>

      {selectedIds.length > 0 ? (
        <p className="font-body text-body-sm text-light-secondary">
          Invitados: {selectedNames.join(', ')}. Se creará una actividad vinculada en cada
          departamento invitado para que registren su propio presupuesto individual.
        </p>
      ) : (
        <span className="font-body text-body-sm text-light-outline">
          Si participan otros departamentos, selecciónalos aquí.
        </span>
      )}
    </div>
  );
};
