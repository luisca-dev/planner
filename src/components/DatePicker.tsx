import React, { useMemo, useState } from 'react';
import { formatDisplayDate } from '../utils/conflicts';
import { Icon } from './Icon';
import { BottomSheet } from './BottomSheet';

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  minDate?: string; // YYYY-MM-DD
  ariaLabel?: string;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// Strictly Sunday (0) to Saturday (6) — Saturday is the 7th day of the week
const WEEKDAYS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (match) {
    return {
      year: parseInt(match[1], 10),
      month: parseInt(match[2], 10) - 1,
      day: parseInt(match[3], 10),
    };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function toIsoDate(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  minDate,
  ariaLabel = 'Seleccionar fecha',
}) => {
  const parsed = useMemo(() => parseIsoDate(value), [value]);
  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  const openModal = () => {
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setIsOpen(true);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Domingo .. 6 = Sábado
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-label={ariaLabel}
        className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-3 font-mono text-body-md text-light-on-surface flex items-center justify-between gap-2 focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none text-left"
      >
        <span className="tabular-nums truncate">{value ? formatDisplayDate(value) : 'Elegir fecha'}</span>
        <Icon name="calendar_month" className="text-[18px] text-light-outline shrink-0" />
      </button>

      <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} zIndexClass="z-50">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Mes anterior"
            className="w-9 h-9 rounded-full bg-light-surface-container-low flex items-center justify-center text-light-on-surface"
          >
            <Icon name="chevron_left" className="text-[20px]" />
          </button>
          <span className="font-headline text-title-md text-light-on-surface">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Mes siguiente"
            className="w-9 h-9 rounded-full bg-light-surface-container-low flex items-center justify-center text-light-on-surface"
          >
            <Icon name="chevron_right" className="text-[20px]" />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center border-b border-light-outline-variant pb-1">
          {WEEKDAYS.map((dayLabel, idx) => (
            <span
              key={dayLabel}
              className={`font-label text-label-sm py-1 ${
                idx === 6 ? 'text-light-secondary font-bold' : 'text-light-outline'
              }`}
            >
              {dayLabel}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center font-mono text-label-md tabular-nums">
          {cells.map((dayNum, idx) => {
            if (dayNum === null) {
              return <span key={`empty_${idx}`} className="py-2" />;
            }
            const iso = toIsoDate(viewYear, viewMonth, dayNum);
            const isSelected = iso === value;
            const isSaturday = idx % 7 === 6;
            const isDisabled = Boolean(minDate && iso < minDate);
            return (
              <button
                key={iso}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  onChange(iso);
                  setIsOpen(false);
                }}
                className={`py-2 rounded-sm transition-colors ${
                  isDisabled
                    ? 'text-light-outline/40 cursor-not-allowed'
                    : isSelected
                      ? 'bg-light-primary text-light-on-primary ring-2 ring-light-secondary font-semibold'
                      : isSaturday
                        ? 'text-light-secondary font-semibold hover:bg-light-secondary-container/40'
                        : 'text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {dayNum}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="w-full py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg"
        >
          Cerrar
        </button>
      </BottomSheet>
    </>
  );
};
