import React, { useEffect, useState } from 'react';
import { ACQUISITION_CATEGORIES, ACQUISITION_PRIORITIES } from '../../../constants/db';
import { CURRENCY_SYMBOL, UI_LABELS } from '../../../constants/app';
import type {
  AcquisitionCategory,
  AcquisitionDoc,
  AcquisitionPriority,
} from '../../../types/mia';
import type { AcquisitionFormInput } from '../../../services/miaActions';
import { Icon } from '../../../components/Icon';
import { BottomSheet } from '../../../components/BottomSheet';
import { ItemKindSelector } from '../shared/ItemKindSelector';

interface AcquisitionFormModalProps {
  isOpen: boolean;
  editingAcq: AcquisitionDoc | null;
  onClose: () => void;
  onPropose: (input: AcquisitionFormInput) => Promise<void>;
  onUpdate: (acquisitionId: string, input: AcquisitionFormInput) => Promise<void>;
}

export const AcquisitionFormModal: React.FC<AcquisitionFormModalProps> = ({
  isOpen,
  editingAcq,
  onClose,
  onPropose,
  onUpdate,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AcquisitionCategory>('Materiales');
  const [kind, setKind] = useState<'individual' | 'quantity'>('quantity');
  const [quantityStr, setQuantityStr] = useState('1');
  const [costStr, setCostStr] = useState('0');
  const [priority, setPriority] = useState<AcquisitionPriority>('Media');
  const [justification, setJustification] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingAcq) {
      setName(editingAcq.name || '');
      setCategory(editingAcq.category || 'Materiales');
      setKind(editingAcq.kind || 'quantity');
      setQuantityStr(String(editingAcq.quantity || 1));
      setCostStr(String(editingAcq.estimatedCost ?? 0));
      setPriority(editingAcq.priority || 'Media');
      setJustification(editingAcq.justification || '');
    } else {
      setName('');
      setCategory('Materiales');
      setKind('quantity');
      setQuantityStr('1');
      setCostStr('0');
      setPriority('Media');
      setJustification('');
    }
  }, [isOpen, editingAcq]);

  const parsedQuantity = Math.max(1, Math.round(parseFloat(quantityStr) || 0));
  const parsedCost = Math.max(0, parseFloat(costStr) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !justification.trim() || parsedQuantity < 1) return;
    setSaving(true);
    try {
      const payload: AcquisitionFormInput = {
        name,
        category,
        kind,
        quantity: parsedQuantity,
        estimatedCost: parsedCost,
        justification,
        priority,
      };
      if (editingAcq) {
        await onUpdate(editingAcq._id, payload);
      } else {
        await onPropose(payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={editingAcq ? 'Editar adquisición' : 'Proponer adquisición'}
      subtitle="Materiales, equipos, muebles u otros implementos"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Nombre del bien o material
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Micrófonos inalámbricos, sillas, proyector..."
            required
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Categoría</span>
          <div className="flex flex-wrap gap-2">
            {ACQUISITION_CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={selected}
                  className={`px-3 py-2 rounded-full font-label text-label-sm border transition-colors ${
                    selected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <ItemKindSelector
          value={kind}
          onChange={setKind}
          order="quantity-first"
          quantityHint="Sillas, biblias, cables..."
          individualHint="Laptop, consola, proyector..."
        />

        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Cantidad</span>
            <input
              type="number"
              min="1"
              step="1"
              value={quantityStr}
              onChange={(e) => setQuantityStr(e.target.value)}
              required
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Costo total est. ({CURRENCY_SYMBOL})
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={costStr}
              onChange={(e) => setCostStr(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Prioridad</span>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {ACQUISITION_PRIORITIES.map((p) => {
              const selected = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  aria-pressed={selected}
                  className={`py-2 rounded-md font-label text-label-md border transition-colors ${
                    selected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Justificación y uso previsto
          </span>
          <textarea
            rows={3}
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            placeholder="Explica para qué actividades o necesidades del ministerio se requiere..."
            required
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={saving || !name.trim() || !justification.trim() || parsedQuantity < 1}
          className="w-full py-3.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Icon name={editingAcq ? 'save' : 'send'} className="text-[18px]" />
          <span>
            {saving ? 'Guardando...' : editingAcq ? UI_LABELS.saveChanges : UI_LABELS.sendProposal}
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
