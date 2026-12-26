import React from 'react';
import { INVENTORY_CONDITION_META } from '../../../constants/db';
import type { InventoryCondition } from '../../../types/mia';
import { Icon } from '../../../components/Icon';

interface InventoryConditionBadgeProps {
  condition?: InventoryCondition;
  note?: string;
  compact?: boolean;
}

export const InventoryConditionBadge: React.FC<InventoryConditionBadgeProps> = ({
  condition,
  note,
  compact = false,
}) => {
  if (!condition || condition === 'Bueno') return null;
  const meta = INVENTORY_CONDITION_META[condition];

  if (compact) {
    return (
      <div className="mt-1.5 flex flex-col items-start gap-0.5">
        <span
          title={note || undefined}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${meta.badgeClass}`}
        >
          <Icon name={meta.icon} className="text-[12px]" />
          <span>{condition}</span>
        </span>
        {note && (
          <span className="font-body text-[11px] text-light-on-surface-variant line-clamp-1">
            {note}
          </span>
        )}
      </div>
    );
  }

  return (
    <span
      title={note || undefined}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-label-sm ${meta.badgeClass}`}
    >
      <Icon name={meta.icon} className="text-[13px]" />
      <span>{condition}</span>
    </span>
  );
};
