import React from 'react';

interface ItemKindSelectorProps {
  value: 'individual' | 'quantity';
  onChange: (next: 'individual' | 'quantity') => void;
  disabledKind?: 'individual' | 'quantity';
  individualHint?: string;
  quantityHint?: string;
  order?: 'individual-first' | 'quantity-first';
}

export const ItemKindSelector: React.FC<ItemKindSelectorProps> = ({
  value,
  onChange,
  disabledKind,
  individualHint = 'Con código (laptop, consola...)',
  quantityHint = 'Lotes (sillas, carpas, palos...)',
  order = 'individual-first',
}) => {
  const individualOpt = {
    value: 'individual' as const,
    label: 'Individual',
    hint: individualHint,
  };
  const quantityOpt = {
    value: 'quantity' as const,
    label: 'Por cantidad',
    hint: quantityHint,
  };
  const options =
    order === 'quantity-first' ? [quantityOpt, individualOpt] : [individualOpt, quantityOpt];

  return (
    <div className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md text-light-on-surface-variant">Tipo de bien</span>
      <div className="grid grid-cols-2 gap-gutter-sm">
        {options.map((opt) => {
          const selected = value === opt.value;
          const disabled = disabledKind === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              aria-pressed={selected}
              className={`p-2.5 rounded-md border text-left transition-colors disabled:opacity-50 ${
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
  );
};
