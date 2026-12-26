import React from 'react';
import { getUsefulLifeStatus } from '../../../constants/db';
import type { InventoryItemDoc } from '../../../types/mia';
import { Icon } from '../../../components/Icon';
import { InventoryConditionBadge } from '../shared/InventoryConditionBadge';

interface InventoryItemCardProps {
  item: InventoryItemDoc;
  isElderAdvisor: boolean;
  onLoan: (itemId: string) => void;
  onEdit: (item: InventoryItemDoc) => void;
  onDecommission: (item: InventoryItemDoc) => void;
}

export const InventoryItemCard: React.FC<InventoryItemCardProps> = ({
  item,
  isElderAdvisor,
  onLoan,
  onEdit,
  onDecommission,
}) => {
  const isIndividual = item.kind === 'individual';
  const isDecommissioned = item.status === 'Baja';
  const loaned = Math.max(0, item.quantity - item.availableQuantity);
  const isLoanedOut = item.availableQuantity === 0;
  const decommissionedCount = item.decommissionedQuantity || 0;
  const life = getUsefulLifeStatus(item.usedYears, item.estimatedLifeYears);
  const condition = item.condition || 'Bueno';
  const hasConditionAlert = condition !== 'Bueno';
  const barColorClass =
    life.level === 'critical'
      ? 'bg-light-error'
      : life.level === 'warning'
        ? 'bg-warning'
        : 'bg-violeta-check';

  const codeLabel = item.code ? `#${item.code.replace(/^#/, '')}` : 'Sin código';
  const canLoan = item.availableQuantity > 0;
  const canDecommission = isIndividual ? loaned === 0 : item.availableQuantity > 0;

  return (
    <article
      className={`bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm ${
        isDecommissioned ? 'opacity-65' : ''
      }`}
    >
      <header className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {isIndividual ? (
              <>
                <Icon name="qr_code_2" className="text-[16px] text-light-outline shrink-0" />
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {codeLabel}
                </span>
              </>
            ) : (
              <span className="font-label text-label-sm text-light-outline uppercase">
                {isDecommissioned
                  ? 'Dado de baja'
                  : item.origin === 'acquisition'
                    ? 'Nueva adquisición'
                    : 'Por cantidad'}
              </span>
            )}
            {item.group && (
              <span className="px-2 py-0.5 rounded-full bg-light-secondary-container/60 text-light-on-secondary-container font-label text-label-sm">
                {item.group}
              </span>
            )}
            {isIndividual && item.origin === 'acquisition' && (
              <span className="font-label text-label-sm text-light-secondary uppercase">
                · Nueva adquisición
              </span>
            )}
            {!isIndividual && !isDecommissioned && (
              <InventoryConditionBadge condition={condition} note={item.conditionNote} />
            )}
          </div>
          <h2 className="font-title text-title-md text-light-on-surface mt-0.5 leading-snug">
            {item.name}
          </h2>
        </div>

        {isIndividual ? (
          <div className="flex flex-col items-end gap-1 shrink-0">
            {isDecommissioned ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md">
                Baja
              </span>
            ) : isLoanedOut ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md">
                <Icon name="swap_horiz" className="text-[14px]" />
                <span>Prestado</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md">
                Disponible
              </span>
            )}
            {!isDecommissioned && (
              <InventoryConditionBadge condition={condition} note={item.conditionNote} />
            )}
          </div>
        ) : (
          <span className="font-mono text-title-md text-light-secondary tabular-nums shrink-0">
            {item.quantity} uds
          </span>
        )}
      </header>

      {hasConditionAlert && item.conditionNote && !isDecommissioned && (
        <p className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low rounded-md px-2.5 py-1.5">
          {item.conditionNote}
        </p>
      )}

      {isIndividual ? (
        life.level !== 'none' && (
          <div className="flex flex-col gap-1 pt-gutter-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Vida útil estimada
              </span>
              <span
                className={`font-mono text-mono-sm tabular-nums ${
                  life.level === 'critical'
                    ? 'text-light-error font-semibold'
                    : life.level === 'warning'
                      ? 'text-warning font-semibold'
                      : 'text-light-on-surface'
                }`}
              >
                {item.usedYears} de {item.estimatedLifeYears} años
                {life.level === 'critical' && !isDecommissioned ? ' · Evaluar baja' : ''}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
              <div
                className={`h-full rounded-full ${barColorClass}`}
                style={{ width: `${life.pct}%` }}
              />
            </div>
          </div>
        )
      ) : (
        <div className="flex items-center justify-between gap-2 pt-gutter-xs border-t border-light-outline-variant">
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {item.availableQuantity} disponibles
            {loaned > 0 ? ` · ${loaned} prestadas` : ''}
            {decommissionedCount > 0 ? ` · ${decommissionedCount} de baja` : ''}
          </span>
          {life.level !== 'none' ? (
            <span
              className={`font-mono text-mono-sm tabular-nums ${
                life.level === 'critical'
                  ? 'text-light-error font-semibold'
                  : life.level === 'warning'
                    ? 'text-warning font-semibold'
                    : 'text-light-outline'
              }`}
            >
              {item.usedYears} de {item.estimatedLifeYears} años
            </span>
          ) : (
            <span className="font-body text-body-sm text-light-outline truncate">
              {item.location || 'En almacén'}
            </span>
          )}
        </div>
      )}

      {(isDecommissioned || (!isIndividual && decommissionedCount > 0)) &&
        item.decommissionNote && (
          <p className="font-body text-body-sm text-light-error bg-light-error-container/30 rounded-md px-2.5 py-1.5">
            {isIndividual ? 'Motivo de baja: ' : 'Última baja: '}
            {item.decommissionNote}
          </p>
        )}

      <div
        className={`pt-gutter-xs border-t border-light-outline-variant flex items-center gap-gutter-sm ${
          isIndividual ? 'justify-between' : 'justify-end'
        }`}
      >
        {isIndividual && (
          <span className="font-body text-body-sm text-light-outline truncate">
            {item.location || 'En almacén'}
          </span>
        )}
        {!isElderAdvisor && !isDecommissioned && (
          <div className="flex items-center gap-3 shrink-0">
            {canLoan && (
              <button
                type="button"
                onClick={() => onLoan(item._id)}
                className="font-label text-label-sm text-light-secondary hover:underline"
              >
                Prestar
              </button>
            )}
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="font-label text-label-sm text-light-on-surface-variant hover:underline"
            >
              Editar
            </button>
            {canDecommission && (
              <button
                type="button"
                onClick={() => onDecommission(item)}
                className="font-label text-label-sm text-light-error hover:underline"
              >
                Dar de baja
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
