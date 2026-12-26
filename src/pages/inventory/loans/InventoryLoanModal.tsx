import React, { useEffect, useState } from 'react';
import type { DepartmentDoc, InventoryItemDoc } from '../../../types/mia';
import type { InventoryLoanFormInput } from '../../../services/miaActions';
import { Icon } from '../../../components/Icon';
import { BottomSheet } from '../../../components/BottomSheet';
import { DatePicker } from '../../../components/DatePicker';

interface InventoryLoanModalProps {
  isOpen: boolean;
  availableItems: InventoryItemDoc[];
  departments: DepartmentDoc[];
  initialItemId?: string | null;
  onClose: () => void;
  onSave: (input: InventoryLoanFormInput) => Promise<void>;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export const InventoryLoanModal: React.FC<InventoryLoanModalProps> = ({
  isOpen,
  availableItems,
  departments,
  initialItemId,
  onClose,
  onSave,
}) => {
  const [borrowerName, setBorrowerName] = useState('');
  const [itemId, setItemId] = useState('');
  const [quantityStr, setQuantityStr] = useState('1');
  const [checkoutDate, setCheckoutDate] = useState(getTodayIso);
  const [returnDate, setReturnDate] = useState(() => addDaysIso(getTodayIso(), 2));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const today = getTodayIso();
    const defaultItem =
      (initialItemId && availableItems.find((i) => i._id === initialItemId)) ||
      availableItems[0];
    setBorrowerName('');
    setItemId(defaultItem?._id || '');
    setQuantityStr('1');
    setCheckoutDate(today);
    setReturnDate(addDaysIso(today, 2));
    setNotes('');
  }, [isOpen, initialItemId, availableItems]);

  const selectedItem = availableItems.find((i) => i._id === itemId) || null;
  const maxQty = selectedItem ? selectedItem.availableQuantity : 1;
  const parsedQty =
    selectedItem?.kind === 'quantity'
      ? Math.min(maxQty, Math.max(1, Math.round(parseFloat(quantityStr) || 1)))
      : 1;

  const handleCheckoutChange = (nextDate: string) => {
    setCheckoutDate(nextDate);
    if (returnDate < nextDate) {
      setReturnDate(nextDate);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowerName.trim() || !selectedItem) return;
    setSaving(true);
    try {
      await onSave({
        itemId: selectedItem._id,
        borrowerName,
        quantity: parsedQty,
        checkoutDate,
        returnDate: returnDate < checkoutDate ? checkoutDate : returnDate,
        notes,
      });
      onClose();
    } catch {
      // Toast already displayed by MiaActions; keep modal open.
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Solicitar préstamo"
      subtitle="Control de salida y retorno de bienes"
    >
      {availableItems.length === 0 ? (
        <div className="flex flex-col items-center text-center gap-gutter-sm py-4">
          <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-outline flex items-center justify-center">
            <Icon name="inventory_2" className="text-[24px]" />
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            No hay bienes disponibles para prestar en este momento.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-md border border-light-outline-variant font-label text-label-lg text-light-on-surface"
          >
            Cerrar
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Solicitante
            </span>
            <input
              type="text"
              list="mia-borrower-departments"
              value={borrowerName}
              onChange={(e) => setBorrowerName(e.target.value)}
              placeholder="Ej. Ministerio de Música, Conquistadores..."
              required
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
            <datalist id="mia-borrower-departments">
              {departments.map((d) => (
                <option key={d._id} value={d.name} />
              ))}
            </datalist>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Bien solicitado
            </span>
            <select
              value={itemId}
              onChange={(e) => {
                setItemId(e.target.value);
                setQuantityStr('1');
              }}
              required
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            >
              {availableItems.map((item) => {
                const condSuffix =
                  item.condition === 'Malo' || item.condition === 'En mantenimiento'
                    ? ` · ${item.condition}`
                    : '';
                return (
                  <option key={item._id} value={item._id}>
                    {item.kind === 'individual'
                      ? `${item.name}${item.code ? ` (#${item.code.replace(/^#/, '')})` : ''}${condSuffix}`
                      : `${item.name} (${item.availableQuantity} disp.)${condSuffix}`}
                  </option>
                );
              })}
            </select>
          </label>

          {selectedItem &&
            (selectedItem.condition === 'Malo' ||
              selectedItem.condition === 'En mantenimiento') && (
              <div
                className={`flex items-start gap-gutter-sm p-3 rounded-md ${
                  selectedItem.condition === 'Malo'
                    ? 'bg-light-error-container text-light-on-error-container'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                <Icon
                  name={selectedItem.condition === 'Malo' ? 'report_problem' : 'build'}
                  className="text-[18px] shrink-0 mt-0.5"
                />
                <div className="flex flex-col gap-0.5">
                  <p className="font-label text-label-md">
                    Advertencia: bien en estado «{selectedItem.condition}»
                  </p>
                  <p className="font-body text-body-sm">
                    {selectedItem.conditionNote
                      ? `${selectedItem.conditionNote}. `
                      : ''}
                    Puedes registrar el préstamo igualmente bajo responsabilidad del solicitante.
                  </p>
                </div>
              </div>
            )}

          {selectedItem?.kind === 'quantity' && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Cantidad a prestar (máx. {maxQty})
              </span>
              <input
                type="number"
                min="1"
                max={maxQty}
                step="1"
                value={quantityStr}
                onChange={(e) => setQuantityStr(e.target.value)}
                required
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Fecha de salida
              </span>
              <DatePicker
                value={checkoutDate}
                onChange={handleCheckoutChange}
                ariaLabel="Seleccionar fecha de salida"
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Fecha de retorno
              </span>
              <DatePicker
                value={returnDate}
                onChange={setReturnDate}
                minDate={checkoutDate}
                ariaLabel="Seleccionar fecha de retorno"
              />
            </div>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Nota (opcional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Para actividad de sábado por la tarde"
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={saving || !borrowerName.trim() || !selectedItem}
            className="w-full py-3.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Icon name="swap_horiz" className="text-[18px]" />
            <span>
              {saving ? 'Registrando...' : 'Registrar solicitud de préstamo'}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-md border border-light-outline-variant font-label text-label-lg text-light-on-surface"
          >
            Cancelar
          </button>
        </form>
      )}
    </BottomSheet>
  );
};
