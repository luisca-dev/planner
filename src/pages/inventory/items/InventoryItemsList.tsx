import React from 'react';
import type { InventoryItemDoc } from '../../../types/mia';
import { Icon } from '../../../components/Icon';
import { InventoryEmptyState } from '../shared/InventoryEmptyState';
import { InventoryItemCard } from './InventoryItemCard';

interface InventoryItemsListProps {
  activeItemsCount: number;
  visibleItems: InventoryItemDoc[];
  visibleDecommissioned: InventoryItemDoc[];
  departmentGroups: string[];
  hasItemsWithoutGroup: boolean;
  groupFilter: string;
  onChangeGroupFilter: (val: string) => void;
  isElderAdvisor: boolean;
  onCreateItem: () => void;
  onLoan: (itemId: string) => void;
  onEdit: (item: InventoryItemDoc) => void;
  onDecommission: (item: InventoryItemDoc) => void;
}

export const InventoryItemsList: React.FC<InventoryItemsListProps> = ({
  activeItemsCount,
  visibleItems,
  visibleDecommissioned,
  departmentGroups,
  hasItemsWithoutGroup,
  groupFilter,
  onChangeGroupFilter,
  isElderAdvisor,
  onCreateItem,
  onLoan,
  onEdit,
  onDecommission,
}) => {
  return (
    <section className="flex flex-col gap-gutter-md">
      {!isElderAdvisor && (
        <div className="flex items-center justify-between gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Control de bienes y vida útil
          </p>
          <button
            type="button"
            onClick={onCreateItem}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-light-secondary text-light-secondary font-label text-label-md shrink-0 hover:bg-light-secondary/5"
          >
            <Icon name="add" className="text-[16px]" />
            <span>Registrar bien</span>
          </button>
        </div>
      )}

      {departmentGroups.length > 0 && (
        <select
          aria-label="Filtrar por área o categoría"
          value={groupFilter}
          onChange={(e) => onChangeGroupFilter(e.target.value)}
          className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:outline-none"
        >
          <option value="all">Todas las áreas ({departmentGroups.length})</option>
          {departmentGroups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          {hasItemsWithoutGroup && <option value="__none__">Sin área asignada</option>}
        </select>
      )}

      {visibleItems.length === 0 && visibleDecommissioned.length === 0 ? (
        <InventoryEmptyState
          icon="inventory_2"
          title={
            activeItemsCount === 0
              ? 'Sin bienes registrados'
              : 'No hay bienes en esta categoría'
          }
          description="Registra los bienes recibidos a inicio de año o marca adquisiciones como compradas para incorporarlos automáticamente."
        />
      ) : (
        <>
          {visibleItems.map((item) => (
            <InventoryItemCard
              key={item._id}
              item={item}
              isElderAdvisor={isElderAdvisor}
              onLoan={onLoan}
              onEdit={onEdit}
              onDecommission={onDecommission}
            />
          ))}
          {visibleDecommissioned.length > 0 && (
            <div className="flex flex-col gap-gutter-sm pt-2">
              <span className="font-label text-label-sm text-light-outline uppercase tracking-wide">
                Dados de baja ({visibleDecommissioned.length})
              </span>
              {visibleDecommissioned.map((item) => (
                <InventoryItemCard
                  key={item._id}
                  item={item}
                  isElderAdvisor={isElderAdvisor}
                  onLoan={onLoan}
                  onEdit={onEdit}
                  onDecommission={onDecommission}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};
