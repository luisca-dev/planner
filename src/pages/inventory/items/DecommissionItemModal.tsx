import React, { useEffect, useState } from 'react';
import type { InventoryItemDoc } from '../../../types/mia';
import { Icon } from '../../../components/Icon';
import { BottomSheet } from '../../../components/BottomSheet';

interface DecommissionItemModalProps {
  item: InventoryItemDoc | null;
  onClose: () => void;
  onConfirm: (itemId: string, quantity?: number, reason?: string) => Promise<void>;
}

export const DecommissionItemModal: React.FC<DecommissionItemModalProps> = ({
  item,
  onClose,
  onConfirm,
}) => {
  const [quantityStr, setQuantityStr] = useState('1');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setQuantityStr('1');
    setReason('');
  }, [item]);

  if (!item) return null;

  const isQuantity = item.kind === 'quantity';
  const loaned = Math.max(0, item.quantity - item.availableQuantity);
  const maxQty = item.availableQuantity;
  const parsedQty = isQuantity
    ? Math.min(maxQty, Math.max(1, Math.round(parseFloat(quantityStr) || 0)))
    : 1;
  const willDecommissionAll = isQuantity && parsedQty === item.quantity;
  const canSubmit = isQuantity ? parsedQty >= 1 && maxQty >= 1 && Boolean(reason.trim()) : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      await onConfirm(item._id, isQuantity ? parsedQty : 1, reason);
      onClose();
    } catch {
      // Toast already shown by MiaActions; keep modal open.
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      isOpen={Boolean(item)}
      onClose={onClose}
      title={isQuantity ? 'Dar de baja unidades' : 'Dar de baja bien'}
      subtitle={item.name}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        {isQuantity ? (
          <div className="bg-light-surface-container-low rounded-md p-3 flex flex-col gap-1">
            <p className="font-body text-body-sm text-light-on-surface tabular-nums">
              Disponibles para baja: <span className="font-semibold">{maxQty}</span> de{' '}
              <span className="font-semibold">{item.quantity}</span>{' '}
              {item.quantity === 1 ? 'unidad activa' : 'unidades activas'}
            </p>
            {loaned > 0 && (
              <p className="font-body text-body-sm text-warning tabular-nums">
                {loaned} {loaned === 1 ? 'unidad está' : 'unidades están'} en préstamo y no pueden darse de baja hasta ser devueltas.
              </p>
            )}
          </div>
        ) : (
          <div className="bg-light-surface-container-low rounded-md p-3 flex flex-col gap-0.5">
            <p className="font-title text-body-md text-light-on-surface">{item.name}</p>
            <p className="font-mono text-mono-sm text-light-outline">
              {item.code ? `#${item.code.replace(/^#/, '')}` : 'Sin código'}
            </p>
          </div>
        )}

        {isQuantity && (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Cantidad a dar de baja (máx. {maxQty})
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
            {willDecommissionAll && (
              <span className="font-body text-body-sm text-light-error">
                Esto dará de baja el lote completo.
              </span>
            )}
          </label>
        )}

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {isQuantity ? 'Motivo de la baja' : 'Motivo de la baja (opcional)'}
          </span>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              isQuantity
                ? 'Ej. 3 sillas con estructura rota'
                : 'Ej. Equipo irreparable o reemplazado por uno nuevo'
            }
            required={isQuantity}
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={saving || !canSubmit}
          className="w-full py-3.5 rounded-md bg-light-error text-light-on-error font-label text-label-lg flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Icon name="delete_forever" className="text-[18px]" />
          <span>
            {saving
              ? 'Registrando baja...'
              : isQuantity
                ? `Dar de baja ${parsedQty} ${parsedQty === 1 ? 'unidad' : 'unidades'}`
                : 'Confirmar baja'}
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
    </BottomSheet>
  );
};
