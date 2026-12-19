import React from 'react';
import { DNI_LENGTH } from '../constants/app';
import { sanitizeDni } from '../utils/conflicts';
import { Icon } from './Icon';

interface DniInputProps {
  value: string;
  onChange: (value: string) => void;
  withIcon?: boolean;
  placeholder?: string;
  required?: boolean;
  enforceExactLength?: boolean;
  className?: string;
}

export const DniInput: React.FC<DniInputProps> = ({
  value,
  onChange,
  withIcon = false,
  placeholder = 'Ej. 45891234',
  required = true,
  enforceExactLength = true,
  className,
}) => {
  const inputEl = (
    <input
      type="tel"
      inputMode="numeric"
      maxLength={DNI_LENGTH}
      minLength={enforceExactLength ? DNI_LENGTH : undefined}
      pattern={enforceExactLength ? `\\d{${DNI_LENGTH}}` : undefined}
      title={`Ingresa ${DNI_LENGTH} dígitos numéricos`}
      value={value}
      onChange={(e) => onChange(sanitizeDni(e.target.value))}
      placeholder={placeholder}
      required={required}
      className={
        className ||
        `w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest ${
          withIcon ? 'pl-10 pr-gutter-md py-3' : 'px-3 py-2.5'
        } font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none`
      }
    />
  );

  if (!withIcon) return inputEl;

  return (
    <div className="relative flex items-center">
      <Icon name="badge" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
      {inputEl}
    </div>
  );
};
