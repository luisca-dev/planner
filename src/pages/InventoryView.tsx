import React, { useEffect, useState } from 'react';
import { useMia } from '../context/MiaContext';
import {
  ACQUISITION_CATEGORIES,
  ACQUISITION_PRIORITIES,
  ACQUISITION_STATUSES,
  ACQUISITION_STATUS_META,
} from '../constants/db';
import { CURRENCY_SYMBOL, UI_LABELS } from '../constants/app';
import type {
  AcquisitionCategory,
  AcquisitionDoc,
  AcquisitionPriority,
  AcquisitionStatus,
} from '../types/mia';
import { formatCurrency } from '../utils/conflicts';
import { Icon } from '../components/Icon';
import { SectionHeader } from '../components/SectionHeader';
import { FilterTabs } from '../components/FilterTabs';
import { StatusIcon } from '../components/StatusIcon';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmModal } from '../components/ConfirmModal';

interface InventoryViewProps {
  focusAcquisitionId?: string | null;
  focusNonce?: number;
}

type FilterKey = 'Todas' | AcquisitionStatus;

const PRIORITY_BADGE_CLASS: Record<AcquisitionPriority, string> = {
  Alta: 'bg-light-error-container text-light-on-error-container',
  Media: 'bg-warning-container text-on-warning-container',
  Baja: 'bg-light-surface-container-low text-light-on-surface-variant',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  focusAcquisitionId,
  focusNonce,
}) => {
  const {
    currentDepartment,
    acquisitions,
    proposeAcquisition,
    updateAcquisition,
    cancelAcquisition,
  } = useMia();

  const [filter, setFilter] = useState<FilterKey>('Todas');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAcq, setEditingAcq] = useState<AcquisitionDoc | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<AcquisitionCategory>('Materiales');
  const [kind, setKind] = useState<'individual' | 'quantity'>('quantity');
  const [quantityStr, setQuantityStr] = useState('1');
  const [costStr, setCostStr] = useState('0');
  const [priority, setPriority] = useState<AcquisitionPriority>('Media');
  const [justification, setJustification] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!focusAcquisitionId) return;
    setFilter('Todas');
    setHighlightedId(focusAcquisitionId);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`acquisition-card-${focusAcquisitionId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    const clearTimer = window.setTimeout(() => {
      setHighlightedId((prev) => (prev === focusAcquisitionId ? null : prev));
    }, 2800);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusAcquisitionId, focusNonce]);

  if (!currentDepartment) return null;

  const myAcquisitions = acquisitions.filter((a) => a.departmentId === currentDepartment._id);
  const activeAcquisitions = myAcquisitions.filter((a) => a.status !== 'Cancelada');
  const totalEstimated = activeAcquisitions.reduce(
    (sum, a) =>
      sum +
      (a.status === 'Aprobada' || a.status === 'Comprada'
        ? (a.approvedCost ?? a.estimatedCost ?? 0)
        : (a.estimatedCost || 0)),
    0
  );

  const tabs: { key: FilterKey; label: string; icon?: string }[] = [
    { key: 'Todas', label: `Todas (${myAcquisitions.length})` },
    ...ACQUISITION_STATUSES.map((status) => {
      const count = myAcquisitions.filter((a) => a.status === status).length;
      return {
        key: status,
        label: `${ACQUISITION_STATUS_META[status].pluralLabel} (${count})`,
        icon: ACQUISITION_STATUS_META[status].icon,
      };
    }),
  ];

  const visible =
    filter === 'Todas' ? myAcquisitions : myAcquisitions.filter((a) => a.status === filter);

  const openCreateModal = () => {
    setEditingAcq(null);
    setName('');
    setCategory('Materiales');
    setKind('quantity');
    setQuantityStr('1');
    setCostStr('0');
    setPriority('Media');
    setJustification('');
    setIsModalOpen(true);
  };

  const openEditModal = (acq: AcquisitionDoc) => {
    setEditingAcq(acq);
    setName(acq.name || '');
    setCategory(acq.category || 'Materiales');
    setKind(acq.kind || 'quantity');
    setQuantityStr(String(acq.quantity || 1));
    setCostStr(String(acq.estimatedCost ?? 0));
    setPriority(acq.priority || 'Media');
    setJustification(acq.justification || '');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingAcq(null);
  };

  const parsedQuantity = Math.max(1, Math.round(parseFloat(quantityStr) || 0));
  const parsedCost = Math.max(0, parseFloat(costStr) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !justification.trim() || parsedQuantity < 1) return;
    setSaving(true);
    try {
      const payload = {
        name,
        category,
        kind,
        quantity: parsedQuantity,
        estimatedCost: parsedCost,
        justification,
        priority,
      };
      if (editingAcq) {
        await updateAcquisition(editingAcq._id, payload);
      } else {
        await proposeAcquisition(payload);
      }
      closeModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <SectionHeader
        title="Inventario"
        subtitle={
          activeAcquisitions.length === 0
            ? 'Adquisiciones de materiales, equipos y muebles'
            : `Adquisiciones: ${activeAcquisitions.length} · Total est. ${formatCurrency(totalEstimated)}`
        }
        action={{
          label: UI_LABELS.propose,
          icon: 'add',
          onClick: openCreateModal,
        }}
      />

      <FilterTabs
        tabs={tabs}
        activeKey={filter}
        onChange={setFilter}
        ariaLabel="Estados de adquisición"
      />

      <section className="flex flex-col gap-gutter-md">
        {visible.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col items-center text-center gap-gutter-sm">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
              <Icon name="shopping_cart_checkout" className="text-[24px]" />
            </div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              {myAcquisitions.length === 0
                ? 'Sin adquisiciones propuestas'
                : 'No hay adquisiciones en este estado'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Propón materiales, equipos, muebles u otros implementos necesarios para las actividades de tu ministerio.
            </p>
          </div>
        ) : (
          visible.map((acq) => {
            const badge = ACQUISITION_STATUS_META[acq.status];
            const isApproved = acq.status === 'Aprobada' || acq.status === 'Comprada';
            const canEditOrCancel = acq.status === 'Propuesta' || acq.status === 'Observada';

            return (
              <article
                id={`acquisition-card-${acq._id}`}
                key={acq._id}
                className={`bg-light-surface-container-lowest border rounded-lg p-gutter-md flex flex-col gap-gutter-sm transition-shadow ${
                  highlightedId === acq._id
                    ? 'border-light-secondary ring-2 ring-light-secondary/40'
                    : 'border-light-outline-variant'
                }`}
              >
                <header className="flex items-start justify-between gap-gutter-sm">
                  <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                    <h2 className="font-title text-title-md text-light-on-surface leading-snug">
                      <StatusIcon icon={badge.icon} badgeClass={badge.badgeClass} label={acq.status} />
                      {acq.name}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {acq.category} · {acq.quantity} {acq.quantity === 1 ? 'unidad' : 'unidades'} (
                      {acq.kind === 'individual' ? 'Individual' : 'Por cantidad'})
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                      PRIORITY_BADGE_CLASS[acq.priority]
                    }`}
                  >
                    Prioridad {acq.priority}
                  </span>
                </header>

                {acq.justification && (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {acq.justification}
                  </p>
                )}

                {acq.mayordomiaNote && (
                  <div
                    className={`flex items-start gap-gutter-sm p-2.5 rounded-md ${
                      acq.status === 'Observada'
                        ? 'bg-warning-container text-on-warning-container'
                        : acq.status === 'Cancelada'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    <Icon
                      name={acq.status === 'Observada' ? 'rate_review' : 'comment'}
                      className="text-[18px] shrink-0 mt-0.5"
                    />
                    <p className="font-body text-body-sm">
                      <span className="font-semibold">
                        {acq.status === 'Observada' ? 'Observación de Mayordomía: ' : 'Nota de Mayordomía: '}
                      </span>
                      {acq.mayordomiaNote}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <div>
                    <p className="font-label text-label-sm text-light-outline">
                      {isApproved ? 'Costo aprobado' : 'Costo estimado'}
                    </p>
                    <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {formatCurrency(isApproved ? (acq.approvedCost ?? acq.estimatedCost) : acq.estimatedCost)}
                    </p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-light-outline">
                      {isApproved && acq.approvalVote ? 'Voto' : 'Estado'}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface truncate">
                      {isApproved && acq.approvalVote ? acq.approvalVote : acq.status}
                    </p>
                  </div>
                </div>

                {canEditOrCancel && (
                  <div className="pt-gutter-xs flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() => openEditModal(acq)}
                      className="inline-flex items-center gap-1 font-label text-label-md text-light-secondary hover:underline"
                    >
                      <Icon name="edit" className="text-[16px]" />
                      <span>Editar propuesta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTargetId(acq._id)}
                      className="font-label text-label-md text-light-error hover:underline"
                    >
                      Cancelar propuesta
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      <BottomSheet
        isOpen={isModalOpen}
        onClose={closeModal}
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

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Tipo de bien</span>
            <div className="grid grid-cols-2 gap-gutter-sm">
              {[
                { value: 'quantity' as const, label: 'Por cantidad', hint: 'Sillas, biblias, cables...' },
                { value: 'individual' as const, label: 'Individual', hint: 'Laptop, consola, proyector...' },
              ].map((opt) => {
                const selected = kind === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setKind(opt.value)}
                    aria-pressed={selected}
                    className={`p-2.5 rounded-md border text-left transition-colors ${
                      selected
                        ? 'border-light-primary bg-light-primary/5 text-light-on-surface'
                        : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant'
                    }`}
                  >
                    <p className="font-label text-label-md text-light-on-surface">{opt.label}</p>
                    <p className="font-body text-body-sm text-light-outline">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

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
            onClick={closeModal}
            className="w-full py-3 rounded-md border border-light-outline-variant font-label text-label-lg text-light-on-surface"
          >
            Cancelar
          </button>
        </form>
      </BottomSheet>

      <ConfirmModal
        isOpen={Boolean(cancelTargetId)}
        onClose={() => setCancelTargetId(null)}
        onConfirm={() => {
          if (cancelTargetId) cancelAcquisition(cancelTargetId);
        }}
        title="Cancelar propuesta"
        message="¿Seguro que deseas marcar esta propuesta de adquisición como Cancelada?"
        confirmText="Sí, cancelar"
        type="danger"
      />
    </div>
  );
};
