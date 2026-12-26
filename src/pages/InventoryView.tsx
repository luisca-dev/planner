import React, { useMemo, useState } from 'react';
import { useMia } from '../context/MiaContext';
import { useFocusHighlight } from '../hooks/useFocusHighlight';
import type { InventoryItemDoc } from '../types/mia';
import type { InventoryItemFormInput } from '../services/miaActions';
import { SectionHeader } from '../components/SectionHeader';
import { FilterTabs } from '../components/FilterTabs';
import { ConfirmModal } from '../components/ConfirmModal';
import { InventoryItemModal } from './inventory/items/InventoryItemModal';
import { InventoryLoanModal } from './inventory/loans/InventoryLoanModal';
import { DecommissionItemModal } from './inventory/items/DecommissionItemModal';
import { InventoryItemsList } from './inventory/items/InventoryItemsList';
import { InventoryLoansList } from './inventory/loans/InventoryLoansList';
import {
  AcquisitionsSection,
  type AcquisitionFilterKey,
} from './inventory/acquisitions/AcquisitionsSection';

interface InventoryViewProps {
  focusAcquisitionId?: string | null;
  focusNonce?: number;
}

type InventoryTabKey = 'todos' | 'individual' | 'quantity' | 'prestamos' | 'adquisiciones';

export const InventoryView: React.FC<InventoryViewProps> = ({
  focusAcquisitionId,
  focusNonce,
}) => {
  const {
    currentDepartment,
    departments,
    isElderAdvisor,
    inventoryItems,
    inventoryLoans,
    acquisitions,
    createInventoryItem,
    updateInventoryItem,
    decommissionInventoryItem,
    toggleYearEndDelivery,
    createInventoryLoan,
    returnInventoryLoan,
    proposeAcquisition,
    updateAcquisition,
    cancelAcquisition,
  } = useMia();

  const [mainTab, setMainTab] = useState<InventoryTabKey>('todos');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [acqFilter, setAcqFilter] = useState<AcquisitionFilterKey>('Todas');
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemDoc | null>(null);
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [loanInitialItemId, setLoanInitialItemId] = useState<string | null>(null);
  const [decommissionTarget, setDecommissionTarget] = useState<InventoryItemDoc | null>(null);
  const [returnTargetLoanId, setReturnTargetLoanId] = useState<string | null>(null);
  const [yearEndConfirmOpen, setYearEndConfirmOpen] = useState(false);

  const highlightedAcqId = useFocusHighlight(
    focusAcquisitionId,
    focusNonce,
    'acquisition-card',
    () => {
      setMainTab('adquisiciones');
      setAcqFilter('Todas');
    }
  );

  const deptId = currentDepartment?._id || '';

  const myItems = useMemo(
    () => inventoryItems.filter((item) => item.departmentId === deptId),
    [inventoryItems, deptId]
  );
  const departmentGroups = useMemo(() => {
    const set = new Set<string>();
    for (const item of myItems) {
      if (item.group && item.group.trim()) {
        set.add(item.group.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [myItems]);
  const hasItemsWithoutGroup = useMemo(
    () => myItems.some((item) => !item.group || !item.group.trim()),
    [myItems]
  );
  const activeItems = useMemo(
    () => myItems.filter((item) => item.status !== 'Baja'),
    [myItems]
  );
  const decommissionedItems = useMemo(
    () => myItems.filter((item) => item.status === 'Baja'),
    [myItems]
  );
  const individualItems = useMemo(
    () => activeItems.filter((item) => item.kind === 'individual'),
    [activeItems]
  );
  const quantityItems = useMemo(
    () => activeItems.filter((item) => item.kind === 'quantity'),
    [activeItems]
  );
  const availableItemsForLoan = useMemo(
    () => activeItems.filter((item) => item.availableQuantity > 0),
    [activeItems]
  );
  const myLoans = useMemo(
    () => inventoryLoans.filter((loan) => loan.departmentId === deptId),
    [inventoryLoans, deptId]
  );
  const activeLoans = useMemo(
    () => myLoans.filter((loan) => loan.status === 'En préstamo'),
    [myLoans]
  );
  const myAcquisitions = useMemo(
    () => acquisitions.filter((a) => a.departmentId === deptId),
    [acquisitions, deptId]
  );

  if (!currentDepartment) return null;

  const isYearEndDelivered =
    activeItems.length > 0 && activeItems.every((item) => Boolean(item.yearEndDelivered));

  const tabs: { key: InventoryTabKey; label: string }[] = [
    { key: 'todos', label: `Todos (${activeItems.length})` },
    { key: 'individual', label: `Individuales (${individualItems.length})` },
    { key: 'quantity', label: `Por cantidad (${quantityItems.length})` },
    { key: 'prestamos', label: `Préstamos (${activeLoans.length})` },
    { key: 'adquisiciones', label: `Adquisiciones (${myAcquisitions.length})` },
  ];

  const matchesGroupFilter = (item: InventoryItemDoc) => {
    if (groupFilter === 'all' || departmentGroups.length === 0) return true;
    const itemGroup = item.group?.trim() || '';
    if (groupFilter === '__none__') return !itemGroup;
    return itemGroup === groupFilter;
  };

  const visibleItems = (
    mainTab === 'individual'
      ? individualItems
      : mainTab === 'quantity'
        ? quantityItems
        : activeItems
  ).filter(matchesGroupFilter);

  const visibleDecommissioned = (
    mainTab === 'todos'
      ? decommissionedItems
      : mainTab === 'individual'
        ? decommissionedItems.filter((i) => i.kind === 'individual')
        : mainTab === 'quantity'
          ? decommissionedItems.filter((i) => i.kind === 'quantity')
          : []
  ).filter(matchesGroupFilter);

  const openCreateItem = () => {
    setEditingItem(null);
    setIsItemModalOpen(true);
  };

  const openEditItem = (item: InventoryItemDoc) => {
    setEditingItem(item);
    setIsItemModalOpen(true);
  };

  const openLoanModal = (itemId?: string) => {
    setLoanInitialItemId(itemId || null);
    setIsLoanModalOpen(true);
  };

  const handleSaveItem = async (input: InventoryItemFormInput, itemId?: string) => {
    if (itemId) {
      await updateInventoryItem(itemId, input);
    } else {
      await createInventoryItem(input);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <SectionHeader
        title="Inventario"
        subtitle={`${activeItems.length} bienes recibidos · ${activeLoans.length} en préstamo`}
        action={
          isElderAdvisor
            ? undefined
            : {
                label: 'Préstamo',
                icon: 'swap_horiz',
                onClick: () => openLoanModal(),
              }
        }
      />

      {/* Resumen Anual */}
      <section className="grid grid-cols-2 gap-gutter-sm">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-3 flex flex-col gap-0.5">
          <span className="font-label text-label-sm text-light-outline">
            Recibidos inicio {currentDepartment.year}
          </span>
          <span className="font-mono text-title-md text-light-on-surface tabular-nums">
            {activeItems.length} {activeItems.length === 1 ? 'bien' : 'bienes'}
          </span>
        </div>

        <button
          type="button"
          disabled={isElderAdvisor || activeItems.length === 0}
          onClick={() => setYearEndConfirmOpen(true)}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-3 flex flex-col gap-0.5 text-left disabled:cursor-default enabled:hover:border-light-secondary transition-colors"
        >
          <span className="font-label text-label-sm text-light-outline">Entrega fin de año</span>
          <span
            className={`font-title text-title-md ${
              isYearEndDelivered ? 'text-success' : 'text-light-secondary'
            }`}
          >
            {isYearEndDelivered ? 'Entregado' : 'En curso'}
          </span>
        </button>
      </section>

      <FilterTabs
        tabs={tabs}
        activeKey={mainTab}
        onChange={setMainTab}
        ariaLabel="Categorías de inventario"
      />

      {mainTab === 'adquisiciones' ? (
        <AcquisitionsSection
          acquisitions={myAcquisitions}
          isElderAdvisor={isElderAdvisor}
          filter={acqFilter}
          onChangeFilter={setAcqFilter}
          highlightedId={highlightedAcqId}
          onPropose={proposeAcquisition}
          onUpdate={updateAcquisition}
          onCancel={cancelAcquisition}
        />
      ) : mainTab === 'prestamos' ? (
        <InventoryLoansList
          loans={myLoans}
          isElderAdvisor={isElderAdvisor}
          onRequestReturn={setReturnTargetLoanId}
        />
      ) : (
        <InventoryItemsList
          activeItemsCount={activeItems.length}
          visibleItems={visibleItems}
          visibleDecommissioned={visibleDecommissioned}
          departmentGroups={departmentGroups}
          hasItemsWithoutGroup={hasItemsWithoutGroup}
          groupFilter={groupFilter}
          onChangeGroupFilter={setGroupFilter}
          isElderAdvisor={isElderAdvisor}
          onCreateItem={openCreateItem}
          onLoan={openLoanModal}
          onEdit={openEditItem}
          onDecommission={setDecommissionTarget}
        />
      )}

      <InventoryItemModal
        isOpen={isItemModalOpen}
        editingItem={editingItem}
        existingGroups={departmentGroups}
        onClose={() => {
          setIsItemModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveItem}
      />

      <InventoryLoanModal
        isOpen={isLoanModalOpen}
        availableItems={availableItemsForLoan}
        departments={departments}
        initialItemId={loanInitialItemId}
        onClose={() => {
          setIsLoanModalOpen(false);
          setLoanInitialItemId(null);
        }}
        onSave={createInventoryLoan}
      />

      <DecommissionItemModal
        item={decommissionTarget}
        onClose={() => setDecommissionTarget(null)}
        onConfirm={decommissionInventoryItem}
      />

      <ConfirmModal
        isOpen={Boolean(returnTargetLoanId)}
        onClose={() => setReturnTargetLoanId(null)}
        onConfirm={() => {
          if (returnTargetLoanId) returnInventoryLoan(returnTargetLoanId);
        }}
        title="Registrar devolución"
        message="¿Confirmas que este bien fue devuelto y vuelve a estar disponible en el inventario?"
        confirmText="Sí, marcar devuelto"
        type="warning"
      />

      <ConfirmModal
        isOpen={yearEndConfirmOpen}
        onClose={() => setYearEndConfirmOpen(false)}
        onConfirm={() => toggleYearEndDelivery(activeItems, !isYearEndDelivered)}
        title={isYearEndDelivered ? 'Reabrir inventario anual' : 'Registrar entrega de fin de año'}
        message={
          isYearEndDelivered
            ? '¿Deseas cambiar el estado de entrega de fin de año nuevamente a "En curso"?'
            : `¿Confirmas que los ${activeItems.length} bienes activos del departamento fueron entregados al cierre del año ${currentDepartment.year}?`
        }
        confirmText={isYearEndDelivered ? 'Marcar en curso' : 'Confirmar entrega'}
        type="warning"
      />
    </div>
  );
};
