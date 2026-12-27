import React, { useMemo, useState } from 'react';
import type {
  ActivityRecurrence,
  MonthlyOrdinal,
  RecurrenceFrequency,
  WeekdayIndex,
} from '../types/mia';
import {
  MAX_RECURRENCE_OCCURRENCES,
  ORDINAL_OPTIONS,
  WEEKDAY_MED_ES,
  WEEKDAY_SHORT_ES,
  expandActivityOccurrences,
  formatRecurrenceSummary,
  getDefaultRecurrenceForDate,
} from '../utils/recurrence';
import { formatDateRange, formatDisplayDate } from '../utils/conflicts';
import { DatePicker } from './DatePicker';
import { Icon } from './Icon';

interface RecurrencePickerProps {
  value: ActivityRecurrence | undefined;
  startDate: string;
  endDate: string;
  onChange: (next: ActivityRecurrence | undefined) => void;
}

const FREQUENCY_OPTIONS: ReadonlyArray<{ value: RecurrenceFrequency; label: string }> = [
  { value: 'none', label: 'No se repite' },
  { value: 'daily', label: 'Todos los días' },
  { value: 'weekly', label: 'Semanal (elegir días)' },
  { value: 'monthly_weekday', label: 'Mensual (por día de la semana)' },
];

export const RecurrencePicker: React.FC<RecurrencePickerProps> = ({
  value,
  startDate,
  endDate,
  onChange,
}) => {
  const [showDates, setShowDates] = useState(false);

  const frequency: RecurrenceFrequency = value?.frequency || 'none';
  const weekdays = value?.weekdays || [];
  const monthlyOrdinals = value?.monthlyOrdinals || [];
  const untilDate = value?.untilDate || '';
  const excludedDates = useMemo(
    () => [...(value?.excludedDates || [])].sort(),
    [value?.excludedDates]
  );

  const toggleExcludedDate = (isoDate: string) => {
    if (!value) return;
    const nextSet = new Set(value.excludedDates || []);
    if (nextSet.has(isoDate)) {
      nextSet.delete(isoDate);
    } else {
      nextSet.add(isoDate);
    }
    const nextExcluded = Array.from(nextSet).sort();
    onChange({
      ...value,
      excludedDates: nextExcluded.length > 0 ? nextExcluded : undefined,
    });
  };

  const occurrences = useMemo(() => {
    if (!value || value.frequency === 'none' || !value.untilDate) return [];
    return expandActivityOccurrences({
      requestedDate: startDate,
      requestedEndDate: endDate,
      recurrence: value,
    });
  }, [value, startDate, endDate]);

  const summary = useMemo(() => formatRecurrenceSummary(value), [value]);

  const handleFrequencyChange = (nextFreq: RecurrenceFrequency) => {
    if (nextFreq === 'none') {
      setShowDates(false);
      onChange(undefined);
      return;
    }
    const base = getDefaultRecurrenceForDate(startDate, nextFreq, untilDate);
    if (value?.excludedDates && value.excludedDates.length > 0) {
      base.excludedDates = value.excludedDates;
    }
    // Preservar días/ordinales si ya existen al alternar entre semanal y mensual
    if (nextFreq === 'weekly' && value?.weekdays && value.weekdays.length > 0) {
      base.weekdays = value.weekdays;
    }
    if (nextFreq === 'monthly_weekday') {
      if (value?.weekdays && value.weekdays.length > 0) {
        base.weekdays = value.weekdays;
      }
      if (value?.monthlyOrdinals && value.monthlyOrdinals.length > 0) {
        base.monthlyOrdinals = value.monthlyOrdinals;
      }
    }
    onChange(base);
  };

  const toggleWeekday = (day: WeekdayIndex) => {
    if (!value) return;
    const exists = weekdays.includes(day);
    const nextDays = exists ? weekdays.filter((d) => d !== day) : [...weekdays, day].sort((a, b) => a - b);
    onChange({
      ...value,
      weekdays: nextDays,
    });
  };

  const toggleOrdinal = (ord: MonthlyOrdinal) => {
    if (!value) return;
    const order: Record<MonthlyOrdinal, number> = { 1: 1, 2: 2, 3: 3, 4: 4, [-1]: 5 };
    const exists = monthlyOrdinals.includes(ord);
    const nextOrds = exists
      ? monthlyOrdinals.filter((o) => o !== ord)
      : [...monthlyOrdinals, ord].sort((a, b) => order[a] - order[b]);
    onChange({
      ...value,
      monthlyOrdinals: nextOrds,
    });
  };

  const validationError = useMemo(() => {
    if (frequency === 'none') return null;
    if ((frequency === 'weekly' || frequency === 'monthly_weekday') && weekdays.length === 0) {
      return 'Selecciona al menos un día de la semana.';
    }
    if (frequency === 'monthly_weekday' && monthlyOrdinals.length === 0) {
      return 'Selecciona al menos una semana del mes (1º, 2º, 3º, 4º o Últ.).';
    }
    if (!untilDate) {
      return 'Elige hasta qué fecha se repetirá la actividad.';
    }
    if (untilDate < startDate) {
      return 'La fecha límite debe ser igual o posterior a la fecha de inicio.';
    }
    if (occurrences.length === 0) {
      return 'Esta regla no genera ninguna fecha entre el inicio y la fecha límite.';
    }
    return null;
  }, [frequency, weekdays.length, monthlyOrdinals.length, untilDate, startDate, occurrences.length]);

  const previewLimit = 24;
  const visibleOccurrences = occurrences.slice(0, previewLimit);
  const remainingCount = Math.max(0, occurrences.length - previewLimit);

  return (
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
      {/* Fila Repetir */}
      <div className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
        <span className="font-label text-label-md text-light-on-surface-variant shrink-0 inline-flex items-center gap-1.5">
          <Icon name="repeat" className="text-[18px] text-light-outline" />
          Repetir
        </span>
        <div className="relative min-w-0 max-w-[65%]">
          <select
            value={frequency}
            onChange={(e) => handleFrequencyChange(e.target.value as RecurrenceFrequency)}
            aria-label="Frecuencia de repetición"
            className="w-full appearance-none bg-transparent pr-6 py-1 text-right font-label text-label-md text-light-on-surface focus:outline-none cursor-pointer truncate"
          >
            {FREQUENCY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <Icon
            name="unfold_more"
            className="text-[18px] text-light-outline pointer-events-none absolute right-0 top-1/2 -translate-y-1/2"
          />
        </div>
      </div>

      {/* Selector de días para Semanal (orden IASD: D L M X J V S) */}
      {frequency === 'weekly' && (
        <div className="px-gutter-md pb-3 pt-1 border-t border-light-outline-variant/60 flex flex-col gap-2">
          <span className="font-label text-label-sm text-light-outline">
            Días de repetición (Dom a Sáb)
          </span>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_SHORT_ES.map((label, idx) => {
              const dayIdx = idx as WeekdayIndex;
              const active = weekdays.includes(dayIdx);
              const isSaturday = dayIdx === 6;
              return (
                <button
                  key={`${label}_${dayIdx}`}
                  type="button"
                  onClick={() => toggleWeekday(dayIdx)}
                  aria-pressed={active}
                  aria-label={WEEKDAY_MED_ES[dayIdx]}
                  className={`h-9 rounded-full font-label text-label-sm border transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary border-light-primary font-semibold'
                      : isSaturday
                        ? 'bg-light-surface-container-lowest text-light-secondary border-light-outline-variant font-semibold hover:bg-light-secondary-container/30'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selector para Mensual por día de la semana (multiselección de ordinales y días) */}
      {frequency === 'monthly_weekday' && (
        <div className="px-gutter-md pb-3 pt-2 border-t border-light-outline-variant/60 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-outline">
              Semana del mes (puedes elegir varias)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ORDINAL_OPTIONS.map((opt) => {
                const active = monthlyOrdinals.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleOrdinal(opt.value)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary font-semibold'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    {opt.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-outline">
              Día de la semana (Dom a Sáb)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_MED_ES.map((label, idx) => {
                const dayIdx = idx as WeekdayIndex;
                const active = weekdays.includes(dayIdx);
                const isSaturday = dayIdx === 6;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleWeekday(dayIdx)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary font-semibold'
                        : isSaturday
                          ? 'bg-light-surface-container-lowest text-light-secondary border-light-outline-variant font-semibold hover:bg-light-secondary-container/30'
                          : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fila Repetir hasta + Vista previa */}
      {frequency !== 'none' && (
        <>
          <div className="px-gutter-md py-3 border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant shrink-0">
              Repetir hasta
            </span>
            <div className="w-[180px] max-w-[60%]">
              <DatePicker
                value={untilDate}
                onChange={(d) =>
                  onChange(value ? { ...value, untilDate: d < startDate ? startDate : d } : undefined)
                }
                minDate={startDate}
                ariaLabel="Repetir hasta"
              />
            </div>
          </div>

          <div className="px-gutter-md pb-3 pt-1 flex flex-col gap-2 bg-light-surface-container-low/40 border-t border-light-outline-variant/60">
            {validationError ? (
              <p className="font-body text-body-sm text-light-error flex items-start gap-1.5">
                <Icon name="error_outline" className="text-[16px] shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </p>
            ) : (
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-light-on-surface">
                    {summary}
                  </p>
                  <p className="font-mono text-label-sm text-light-secondary tabular-nums">
                    {occurrences.length === 1
                      ? '1 fecha programada'
                      : `${occurrences.length} fechas programadas`}
                    {excludedDates.length > 0
                      ? ` · ${excludedDates.length} ${excludedDates.length === 1 ? 'excluida' : 'excluidas'}`
                      : ''}
                    {occurrences.length >= MAX_RECURRENCE_OCCURRENCES ? ' (máx. alcanzado)' : ''}
                  </p>
                </div>
                {occurrences.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDates((prev) => !prev)}
                    className="shrink-0 font-label text-label-sm text-light-secondary hover:underline py-0.5"
                  >
                    {showDates ? 'Ocultar' : 'Ver fechas'}
                  </button>
                )}
              </div>
            )}

            {showDates && occurrences.length > 0 && !validationError && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  {visibleOccurrences.map((occ) => (
                    <button
                      key={`${occ.start}_${occ.end}`}
                      type="button"
                      disabled={occurrences.length <= 1}
                      onClick={() => toggleExcludedDate(occ.start)}
                      title="Excluir esta fecha de la serie"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-mono text-[11px] text-light-on-surface-variant hover:border-light-error hover:text-light-error disabled:opacity-60 tabular-nums transition-colors"
                    >
                      <span>{formatDateRange(occ.start, occ.end)}</span>
                      <Icon name="close" className="text-[12px]" />
                    </button>
                  ))}
                  {remainingCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-mono text-[11px] tabular-nums">
                      +{remainingCount} más
                    </span>
                  )}
                </div>

                {excludedDates.length > 0 && (
                  <div className="flex flex-col gap-1 pt-1.5 border-t border-light-outline-variant/60">
                    <span className="font-label text-[10px] uppercase tracking-wide text-light-outline">
                      Fechas excluidas ({excludedDates.length}) — toca para restaurar
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {excludedDates.map((iso) => (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => toggleExcludedDate(iso)}
                          title="Restaurar esta fecha en la serie"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-error-container/60 border border-light-error/30 font-mono text-[11px] text-light-on-error-container line-through hover:bg-success-container hover:text-on-success-container hover:no-underline tabular-nums transition-colors"
                        >
                          <span>{formatDisplayDate(iso)}</span>
                          <Icon name="add" className="text-[12px]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
