import React, { useEffect, useState } from 'react';
import type { InventoryCondition, InventoryItemDoc, InventoryOrigin } from '../../../types/mia';
import type { InventoryItemFormInput } from '../../../services/miaActions';
import { INVENTORY_CONDITIONS } from '../../../constants/db';
import { UI_LABELS } from '../../../constants/app';
import { Icon } from '../../../components/Icon';
import { BottomSheet } from '../../../components/BottomSheet';
import { ItemKindSelector } from '../shared/ItemKindSelector';

interface InventoryItemModalProps {
  isOpen: boolean;
  editingItem: InventoryItemDoc | null;
  existingGroups: string[];
  onClose: () => void;
  onSave: (input: InventoryItemFormInput, itemId?: string) => Promise<void>;
}

export const InventoryItemModal: React.FC<InventoryItemModalProps> = ({
  isOpen,
  editingItem,
  existingGroups,
  onClose,
  onSave,
}) => {
  const [kind, setKind] = useState<'individual' | 'quantity'>('individual');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [group, setGroup] = useState('');
  const [condition, setCondition] = useState<InventoryCondition>('Bueno');
  const [conditionNote, setConditionNote] = useState('');
  const [quantityStr, setQuantityStr] = useState('1');
  const [location, setLocation] = useState('En almacén');
  const [origin, setOrigin] = useState<InventoryOrigin>('initial');
  const [estimatedLifeStr, setEstimatedLifeStr] = useState('5');
  const [usedYearsStr, setUsedYearsStr] = useState('0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setKind(editingItem.kind);
      setName(editingItem.name || '');
      setCode(editingItem.code || '');
      setGroup(editingItem.group || '');
      setCondition(editingItem.condition || 'Bueno');
      setConditionNote(editingItem.conditionNote || '');
      setQuantityStr(String(editingItem.quantity || 1));
      setLocation(editingItem.location || 'En almacén');
      setOrigin(editingItem.origin || 'initial');
      setEstimatedLifeStr(String(editingItem.estimatedLifeYears ?? 0));
      setUsedYearsStr(String(editingItem.usedYears ?? 0));
    } else {
      setKind('individual');
      setName('');
      setCode('');
      setGroup('');
      setCondition('Bueno');
      setConditionNote('');
      setQuantityStr('1');
      setLocation('En almacén');
      setOrigin('initial');
      setEstimatedLifeStr('5');
      setUsedYearsStr('0');
    }
  }, [isOpen, editingItem]);

  const loanedCount = editingItem
    ? Math.max(0, editingItem.quantity - editingItem.availableQuantity)
    : 0;
  const minQty = Math.max(1, loanedCount);
  const parsedQty =
    kind === 'individual' ? 1 : Math.max(minQty, Math.round(parseFloat(quantityStr) || 0));
  const parsedEstLife = Math.max(0, Math.round(parseFloat(estimatedLifeStr) || 0));
  const parsedUsedYears = Math.max(0, Math.round(parseFloat(usedYearsStr) || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(
        {
          name,
          kind,
          code: kind === 'individual' ? code : undefined,
          group,
          condition,
          conditionNote: condition !== 'Bueno' ? conditionNote : undefined,
          quantity: parsedQty,
          estimatedLifeYears: parsedEstLife,
          usedYears: parsedUsedYears,
          origin,
          location,
        },
        editingItem?._id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={editingItem ? 'Editar bien' : 'Registrar bien'}
      subtitle="Bienes recibidos a inicio de año o nuevas adquisiciones"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <ItemKindSelector
          value={kind}
          onChange={(nextKind) => {
            setKind(nextKind);
            if (!editingItem) {
              setEstimatedLifeStr(nextKind === 'individual' ? '5' : '0');
            }
          }}
          disabledKind={
            editingItem && loanedCount > 0
              ? editingItem.kind === 'individual'
                ? 'quantity'
                : 'individual'
              : undefined
          }
        />

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Nombre del bien
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              kind === 'individual'
                ? 'Ej. Laptop Dell Latitude, Consola de Audio...'
                : 'Ej. Sillas plegables, carpas de campamento...'
            }
            required
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
          />
        </label>

        {kind === 'individual' ? (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Código de inventario / barras (opcional)
            </span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ej. INV-0412"
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </label>
        ) : (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Cantidad total de unidades
            </span>
            <input
              type="number"
              min={minQty}
              step="1"
              value={quantityStr}
              onChange={(e) => setQuantityStr(e.target.value)}
              required
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
            {loanedCount > 0 && (
              <span className="font-body text-body-sm text-warning">
                Mínimo {loanedCount} (actualmente en préstamo).
              </span>
            )}
          </label>
        )}

        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Vida útil est. (años)
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={estimatedLifeStr}
              onChange={(e) => setEstimatedLifeStr(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Años de uso actual
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={usedYearsStr}
              onChange={(e) => setUsedYearsStr(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Área / Categoría (opcional)
          </span>
          <input
            type="text"
            list="mia-inv-groups"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            placeholder="Ej. Medicina General, Psicología, Nutrición..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
          />
          {existingGroups.length > 0 && (
            <datalist id="mia-inv-groups">
              {existingGroups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          )}
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Estado físico del bien
          </span>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {INVENTORY_CONDITIONS.map((cond) => {
              const selected = condition === cond;
              const selectedClass =
                cond === 'Malo'
                  ? 'bg-light-error text-light-on-error border-light-error'
                  : cond === 'Regular' || cond === 'En mantenimiento'
                    ? 'bg-warning text-light-on-primary border-warning'
                    : 'bg-light-primary text-light-on-primary border-light-primary';
              return (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setCondition(cond)}
                  aria-pressed={selected}
                  className={`py-2 px-3 rounded-md font-label text-label-sm border transition-colors ${
                    selected
                      ? selectedClass
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  {cond}
                </button>
              );
            })}
          </div>
        </div>

        {condition !== 'Bueno' && (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Detalle del estado (opcional)
            </span>
            <textarea
              rows={2}
              value={conditionNote}
              onChange={(e) => setConditionNote(e.target.value)}
              placeholder="Ej. Falla la batería o requiere calibración"
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:outline-none"
            />
          </label>
        )}

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Ubicación habitual
          </span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Ej. En almacén, En cabina, En cocina..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Origen</span>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {[
              { value: 'initial' as const, label: 'Recibido inicio de año' },
              { value: 'acquisition' as const, label: 'Nueva adquisición' },
            ].map((opt) => {
              const selected = origin === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setOrigin(opt.value)}
                  aria-pressed={selected}
                  className={`py-2 px-3 rounded-md font-label text-label-sm border transition-colors ${
                    selected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="w-full py-3.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Icon name={editingItem ? 'save' : 'add_circle'} className="text-[18px]" />
          <span>
            {saving
              ? 'Guardando...'
              : editingItem
                ? UI_LABELS.saveChanges
                : 'Registrar bien'}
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
