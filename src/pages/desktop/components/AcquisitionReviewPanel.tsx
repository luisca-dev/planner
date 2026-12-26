import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ACQUISITION_STATUS_META } from '../../../constants/db';
import { CURRENCY_SYMBOL } from '../../../constants/app';
import type { AcquisitionReviewInput } from '../../../services/miaActions';
import type {
  AcquisitionDoc,
  AcquisitionPriority,
  AcquisitionStatus,
  ActivityDoc,
  DepartmentDoc,
} from '../../../types/mia';
import { formatCurrency } from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';
import { MinistryBudgetCard, type MinistryBudgetInfo } from './MinistryBudgetCard';

interface AcquisitionReviewPanelProps {
  acquisition: AcquisitionDoc;
  activities: ActivityDoc[];
  acquisitions: AcquisitionDoc[];
  deptById: Map<string, DepartmentDoc>;
  onReview: (acquisitionId: string, input: AcquisitionReviewInput) => Promise<void>;
  onClose: () => void;
  priorityBadgeClass: Record<AcquisitionPriority, string>;
}

export const AcquisitionReviewPanel: React.FC<AcquisitionReviewPanelProps> = ({
  acquisition,
  activities,
  acquisitions,
  deptById,
  onReview,
  onClose,
  priorityBadgeClass,
}) => {
  const [approvedCostInput, setApprovedCostInput] = useState('');
  const [approvalVote, setApprovalVote] = useState('');
  const [voteError, setVoteError] = useState(false);
  const [mayordomiaNote, setMayordomiaNote] = useState('');
  const [saving, setSaving] = useState(false);
  const loadedAcquisitionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (loadedAcquisitionIdRef.current === acquisition._id) {
      return;
    }
    loadedAcquisitionIdRef.current = acquisition._id;
    const costVal = acquisition.approvedCost ?? acquisition.estimatedCost;
    setApprovedCostInput(String(costVal));
    setApprovalVote(acquisition.approvalVote || '');
    setVoteError(false);
    setMayordomiaNote(acquisition.mayordomiaNote || '');
  }, [acquisition]);

  const liveBudgetInfo = useMemo<MinistryBudgetInfo>(() => {
    const dept = deptById.get(acquisition.departmentId);
    const maxBudget = dept?.maxBudget ?? 0;

    let approvedActivitiesTotal = 0;
    for (const act of activities) {
      if (
        act.departmentId === acquisition.departmentId &&
        (act.status === 'Aprobada' || act.status === 'Completada')
      ) {
        approvedActivitiesTotal += act.approvedBudget ?? act.requestedBudget;
      }
    }

    let otherApprovedAcqTotal = 0;
    for (const acq of acquisitions) {
      if (
        acq._id !== acquisition._id &&
        acq.departmentId === acquisition.departmentId &&
        (acq.status === 'Aprobada' || acq.status === 'Comprada')
      ) {
        otherApprovedAcqTotal += acq.approvedCost ?? acq.estimatedCost ?? 0;
      }
    }

    const parsedInput = parseFloat(approvedCostInput);
    const thisAmount =
      Number.isFinite(parsedInput) && parsedInput >= 0
        ? parsedInput
        : acquisition.estimatedCost;
    const alreadyApproved = approvedActivitiesTotal + otherApprovedAcqTotal;
    const projectedTotal = alreadyApproved + thisAmount;
    const excess = maxBudget > 0 ? Math.max(0, projectedTotal - maxBudget) : 0;
    const pct = maxBudget > 0 ? Math.min(100, Math.round((projectedTotal / maxBudget) * 100)) : 0;

    return {
      maxBudget,
      alreadyApproved,
      thisAmount,
      projectedTotal,
      excess,
      isOverBudget: excess > 0,
      pct,
    };
  }, [acquisition, deptById, activities, acquisitions, approvedCostInput]);

  const handleDecision = async (status: AcquisitionStatus) => {
    if (status === 'Aprobada' && !approvalVote.trim()) {
      setVoteError(true);
      return;
    }
    setVoteError(false);
    setSaving(true);
    try {
      const parsedCost = parseFloat(approvedCostInput);
      await onReview(acquisition._id, {
        status,
        approvedCost: Number.isFinite(parsedCost) ? parsedCost : acquisition.estimatedCost,
        approvalVote,
        mayordomiaNote,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside className="w-[380px] shrink-0 border-l border-light-outline-variant bg-light-surface-container-lowest overflow-y-auto p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-light-outline-variant pb-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-md text-light-secondary font-semibold truncate">
            {acquisition.departmentName}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                ACQUISITION_STATUS_META[acquisition.status].badgeClass
              }`}
            >
              <Icon
                name={ACQUISITION_STATUS_META[acquisition.status].icon}
                className="text-[14px]"
              />
              <span>{acquisition.status}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de adquisición"
              title="Cerrar panel"
              className="w-6 h-6 rounded-full text-light-outline hover:bg-light-surface-container-low flex items-center justify-center"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          </div>
        </div>

        <h3 className="font-headline text-headline-md text-light-on-surface leading-snug">
          {acquisition.name}
        </h3>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
            {acquisition.category}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
            {acquisition.kind === 'individual' ? 'Individual' : 'Por cantidad'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
              priorityBadgeClass[acquisition.priority]
            }`}
          >
            Prioridad {acquisition.priority}
          </span>
        </div>

        {acquisition.approvalVote && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-container/70 text-on-success-container font-label text-label-sm w-fit">
            <Icon name="how_to_vote" className="text-[15px] shrink-0" />
            <span>{acquisition.approvalVote}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="bg-light-surface-container-low rounded-md p-2.5">
            <span className="block font-label text-label-sm text-light-outline">Cantidad</span>
            <span className="font-mono text-label-md text-light-on-surface font-semibold">
              {acquisition.quantity}{' '}
              {acquisition.quantity === 1 ? 'unidad' : 'unidades'}
            </span>
          </div>
          <div className="bg-light-surface-container-low rounded-md p-2.5">
            <span className="block font-label text-label-sm text-light-outline">
              Costo estimado
            </span>
            <span className="font-mono text-label-md text-light-on-surface font-semibold">
              {formatCurrency(acquisition.estimatedCost)}
            </span>
          </div>
        </div>

        <div className="bg-light-surface-container-low rounded-md p-2.5">
          <span className="block font-label text-label-sm text-light-outline mb-0.5">
            Justificación y uso previsto
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {acquisition.justification}
          </p>
        </div>
      </div>

      {/* Ministry Budget Card */}
      <MinistryBudgetCard
        info={liveBudgetInfo}
        alreadyApprovedLabel="Ya aprobado:"
        currentItemLabel="Esta adquisición:"
      />

      {/* Decision Form */}
      <div className="flex flex-col gap-3 pt-1">
        <h4 className="font-title text-title-md text-light-on-surface">
          Decisión de Mayordomía
        </h4>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Costo aprobado ({CURRENCY_SYMBOL})
          </span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={approvedCostInput}
            onChange={(e) => setApprovedCostInput(e.target.value)}
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Voto / Junta de aprobación <span className="text-light-error">*</span>
          </span>
          <input
            type="text"
            value={approvalVote}
            onChange={(e) => {
              setApprovalVote(e.target.value);
              if (voteError && e.target.value.trim()) setVoteError(false);
            }}
            placeholder="Ej. Junta Administrativa 2026 — 21 de Noviembre"
            className={`w-full rounded-md border bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:outline-none focus:ring-2 ${
              voteError
                ? 'border-light-error focus:ring-light-error/20'
                : 'border-light-outline-variant focus:border-light-secondary focus:ring-light-secondary/20'
            }`}
          />
          {voteError && (
            <span className="font-label text-label-sm text-light-error">
              Ingresa el voto o junta con el que se aprueba la adquisición.
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Nota u observación de Mayordomía
          </span>
          <textarea
            rows={2}
            value={mayordomiaNote}
            onChange={(e) => setMayordomiaNote(e.target.value)}
            placeholder="Observaciones de junta, proveedor sugerido o motivo..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none resize-none"
          />
        </label>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleDecision('Aprobada')}
            className="w-full py-2.5 px-4 rounded-md bg-success text-on-success font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            <Icon name="check_circle" className="text-[18px]" />
            <span>{saving ? 'Guardando...' : 'Aprobar adquisición'}</span>
          </button>

          {acquisition.status === 'Aprobada' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('Comprada')}
              className="w-full py-2 px-4 rounded-md bg-light-secondary text-blanco-puro font-label text-label-md inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
            >
              <Icon name="shopping_bag" className="text-[17px]" />
              <span>Marcar como Comprada</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('Observada')}
              className="py-2 px-3 rounded-md bg-warning-container text-on-warning-container font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <Icon name="rate_review" className="text-[16px]" />
              <span>Observar</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision('Cancelada')}
              className="py-2 px-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <Icon name="cancel" className="text-[16px]" />
              <span>Rechazar</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
