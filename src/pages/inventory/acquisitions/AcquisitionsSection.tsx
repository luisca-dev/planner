import React, { useState } from 'react';
import {
  ACQUISITION_STATUSES,
  ACQUISITION_STATUS_META,
} from '../../../constants/db';
import { UI_LABELS } from '../../../constants/app';
import type {
  AcquisitionDoc,
  AcquisitionPriority,
  AcquisitionStatus,
} from '../../../types/mia';
import type { AcquisitionFormInput } from '../../../services/miaActions';
import {
  formatCurrency,
  getAcquisitionCommittedCost,
  isAcquisitionApproved,
} from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';
import { FilterTabs } from '../../../components/FilterTabs';
import { StatusIcon } from '../../../components/StatusIcon';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { InventoryEmptyState } from '../shared/InventoryEmptyState';
import { AcquisitionFormModal } from './AcquisitionFormModal';

export type AcquisitionFilterKey = 'Todas' | AcquisitionStatus;

const PRIORITY_BADGE_CLASS: Record<AcquisitionPriority, string> = {
  Alta: 'bg-light-error-container text-light-on-error-container',
  Media: 'bg-warning-container text-on-warning-container',
  Baja: 'bg-light-surface-container-low text-light-on-surface-variant',
};

interface AcquisitionsSectionProps {
  acquisitions: AcquisitionDoc[];
  isElderAdvisor: boolean;
  filter: AcquisitionFilterKey;
  onChangeFilter: (next: AcquisitionFilterKey) => void;
  highlightedId: string | null;
  onPropose: (input: AcquisitionFormInput) => Promise<void>;
  onUpdate: (acquisitionId: string, input: AcquisitionFormInput) => Promise<void>;
  onCancel: (acquisitionId: string) => Promise<void>;
}

export const AcquisitionsSection: React.FC<AcquisitionsSectionProps> = ({
  acquisitions,
  isElderAdvisor,
  filter,
  onChangeFilter,
  highlightedId,
  onPropose,
  onUpdate,
  onCancel,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAcq, setEditingAcq] = useState<AcquisitionDoc | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  const activeAcquisitions = acquisitions.filter((a) => a.status !== 'Cancelada');
  const totalEstimated = activeAcquisitions.reduce(
    (sum, a) => sum + getAcquisitionCommittedCost(a),
    0
  );

  const tabs: { key: AcquisitionFilterKey; label: string; icon?: string }[] = [
    { key: 'Todas', label: `Todas (${acquisitions.length})` },
    ...ACQUISITION_STATUSES.map((status) => {
      const count = acquisitions.filter((a) => a.status === status).length;
      return {
        key: status,
        label: `${ACQUISITION_STATUS_META[status].pluralLabel} (${count})`,
        icon: ACQUISITION_STATUS_META[status].icon,
      };
    }),
  ];

  const visible =
    filter === 'Todas' ? acquisitions : acquisitions.filter((a) => a.status === filter);

  const openCreateModal = () => {
    setEditingAcq(null);
    setIsModalOpen(true);
  };

  const openEditModal = (acq: AcquisitionDoc) => {
    setEditingAcq(acq);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingAcq(null);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {activeAcquisitions.length === 0
            ? 'Propuestas de materiales, equipos y muebles'
            : `${activeAcquisitions.length} activas · Total est. ${formatCurrency(totalEstimated)}`}
        </p>
        {!isElderAdvisor && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-light-secondary text-light-secondary font-label text-label-md shrink-0 hover:bg-light-secondary/5"
          >
            <Icon name="add" className="text-[16px]" />
            <span>{UI_LABELS.propose}</span>
          </button>
        )}
      </div>

      <FilterTabs
        tabs={tabs}
        activeKey={filter}
        onChange={onChangeFilter}
        ariaLabel="Estados de adquisición"
      />

      <section className="flex flex-col gap-gutter-md">
        {visible.length === 0 ? (
          <InventoryEmptyState
            icon="shopping_cart_checkout"
            title={
              acquisitions.length === 0
                ? 'Sin adquisiciones propuestas'
                : 'No hay adquisiciones en este estado'
            }
            description="Propón materiales, equipos, muebles u otros implementos necesarios para las actividades de tu ministerio."
          />
        ) : (
          visible.map((acq) => {
            const badge = ACQUISITION_STATUS_META[acq.status];
            const isApproved = isAcquisitionApproved(acq.status);
            const canEditOrCancel =
              !isElderAdvisor && (acq.status === 'Propuesta' || acq.status === 'Observada');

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
                        {acq.status === 'Observada'
                          ? 'Observación de Mayordomía: '
                          : 'Nota de Mayordomía: '}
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
                      {formatCurrency(
                        isApproved ? (acq.approvedCost ?? acq.estimatedCost) : acq.estimatedCost
                      )}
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

      <AcquisitionFormModal
        isOpen={isModalOpen}
        editingAcq={editingAcq}
        onClose={closeModal}
        onPropose={onPropose}
        onUpdate={onUpdate}
      />

      <ConfirmModal
        isOpen={Boolean(cancelTargetId)}
        onClose={() => setCancelTargetId(null)}
        onConfirm={() => {
          if (cancelTargetId) onCancel(cancelTargetId);
        }}
        title="Cancelar propuesta"
        message="¿Seguro que deseas marcar esta propuesta de adquisición como Cancelada?"
        confirmText="Sí, cancelar"
        type="danger"
      />
    </div>
  );
};
