import React from 'react';
import { UI_LABELS } from '../../../constants/app';
import { formatCurrency } from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';

export interface MinistryBudgetInfo {
  maxBudget: number;
  alreadyApproved: number;
  thisAmount: number;
  projectedTotal: number;
  excess: number;
  isOverBudget: boolean;
  pct: number;
}

interface MinistryBudgetCardProps {
  info: MinistryBudgetInfo;
  alreadyApprovedLabel: string;
  currentItemLabel: string;
}

export const MinistryBudgetCard: React.FC<MinistryBudgetCardProps> = ({
  info,
  alreadyApprovedLabel,
  currentItemLabel,
}) => (
  <div
    className={`rounded-lg border p-3.5 flex flex-col gap-2 ${
      info.isOverBudget
        ? 'border-warning/50 bg-warning-container text-on-warning-container'
        : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface'
    }`}
  >
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Icon
          name={info.isOverBudget ? 'account_balance_wallet' : 'savings'}
          className="text-[18px] shrink-0"
        />
        <h4 className="font-title text-title-md">Presupuesto del ministerio</h4>
      </div>
      {info.maxBudget > 0 ? (
        <span className="font-mono text-label-md font-semibold">{info.pct}%</span>
      ) : (
        <span className="font-label text-label-sm text-light-outline">
          {UI_LABELS.noBudgetCap}
        </span>
      )}
    </div>

    {info.maxBudget > 0 && (
      <div className="w-full h-2 rounded-full bg-blanco-puro/70 overflow-hidden">
        <div
          className={`h-full transition-all ${
            info.isOverBudget ? 'bg-light-error' : 'bg-light-secondary'
          }`}
          style={{ width: `${Math.min(100, info.pct)}%` }}
        />
      </div>
    )}

    <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-mono-sm">
      <span className="opacity-80">Asignado anual:</span>
      <span className="text-right font-semibold">
        {info.maxBudget > 0 ? formatCurrency(info.maxBudget) : '—'}
      </span>
      <span className="opacity-80">{alreadyApprovedLabel}</span>
      <span className="text-right">{formatCurrency(info.alreadyApproved)}</span>
      <span className="opacity-80">{currentItemLabel}</span>
      <span className="text-right">{formatCurrency(info.thisAmount)}</span>
      <span className="font-semibold">Total proyectado:</span>
      <span className="text-right font-bold">{formatCurrency(info.projectedTotal)}</span>
    </div>

    {info.isOverBudget && (
      <div className="mt-1 rounded-md bg-light-error-container text-light-on-error-container px-2.5 py-2 flex items-center gap-2 font-label text-label-md">
        <Icon name="error" className="text-[18px] shrink-0" />
        <span>Supera el presupuesto asignado por {formatCurrency(info.excess)}</span>
      </div>
    )}
  </div>
);
