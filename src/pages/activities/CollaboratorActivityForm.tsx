import React from 'react';
import { CURRENCY_SYMBOL, UI_LABELS } from '../../constants/app';
import type { ActivityDoc, ActivityRecurrence } from '../../types/mia';
import {
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  getConflictOverlapDates,
  getSharedConflictSpaces,
} from '../../utils/conflicts';
import { formatRecurrenceSummary, isRecurringActivity } from '../../utils/recurrence';
import { Icon } from '../../components/Icon';
import { ActivitySpacesPicker } from './ActivitySpacesPicker';

interface ConflictCandidate {
  _id?: string;
  departmentId: string;
  requestedDate: string;
  requestedEndDate?: string;
  recurrence?: ActivityRecurrence;
  timeSlot: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  space: string;
  spaces?: string[];
  jointGroupId?: string;
}

interface CollaboratorActivityFormProps {
  activity: ActivityDoc;
  departmentName: string;
  allDay: boolean;
  onChangeAllDay: (value: boolean) => void;
  startTime: string;
  onChangeStartTime: (value: string) => void;
  endTime: string;
  onChangeEndTime: (value: string) => void;
  timeSlot: string;
  invalidTimeRange: boolean;
  spaces: string[];
  selectedSpaces: string[];
  onToggleSpace: (space: string) => void;
  externalLocation: string;
  onChangeExternalLocation: (value: string) => void;
  virtualLink: string;
  onChangeVirtualLink: (value: string) => void;
  missingExternalLocation: boolean;
  candidate: ConflictCandidate;
  liveConflicts: ActivityDoc[];
  description: string;
  onChangeDescription: (value: string) => void;
  budgetStr: string;
  onChangeBudgetStr: (value: string) => void;
  hasBudgetCap: boolean;
  exceedsBudget: boolean;
  projectedTotal: number;
  remainingAfter: number;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const CollaboratorActivityForm: React.FC<CollaboratorActivityFormProps> = ({
  activity,
  departmentName,
  allDay,
  onChangeAllDay,
  startTime,
  onChangeStartTime,
  endTime,
  onChangeEndTime,
  timeSlot,
  invalidTimeRange,
  spaces,
  selectedSpaces,
  onToggleSpace,
  externalLocation,
  onChangeExternalLocation,
  virtualLink,
  onChangeVirtualLink,
  missingExternalLocation,
  candidate,
  liveConflicts,
  description,
  onChangeDescription,
  budgetStr,
  onChangeBudgetStr,
  hasBudgetCap,
  exceedsBudget,
  projectedTotal,
  remainingAfter,
  submitting,
  onSubmit,
  onCancel,
}) => (
  <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
    <div className="flex items-start gap-gutter-sm p-3 rounded-md bg-light-secondary-container text-light-on-secondary-container">
      <Icon name="groups" className="text-[20px] shrink-0 mt-0.5" />
      <div className="flex flex-col gap-0.5">
        <span className="font-label text-label-md">
          Actividad en conjunto · Organiza:{' '}
          {activity.organizerDepartmentName || 'Otro departamento'}
        </span>
        <p className="font-body text-body-sm">
          El título y las fechas son administrados por el organizador. Aquí puedes ajustar el
          horario, los espacios, el aporte y el presupuesto individual de {departmentName}.
        </p>
      </div>
    </div>

    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-2">
      <h2 className="font-headline text-title-md text-light-on-surface">{activity.title}</h2>
      <div className="flex flex-col gap-1.5 text-body-sm pt-1 border-t border-light-outline-variant/60">
        <div>
          <span className="block font-label text-label-sm text-light-outline">Fechas</span>
          <span className="font-mono text-label-md text-light-on-surface">
            {formatDateRange(activity.requestedDate, activity.requestedEndDate)}
          </span>
        </div>
        {isRecurringActivity(activity.recurrence) && (
          <div>
            <span className="block font-label text-label-sm text-light-outline">Repetición</span>
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary">
              <Icon name="repeat" className="text-[14px]" />
              <span>{formatRecurrenceSummary(activity.recurrence)}</span>
            </span>
          </div>
        )}
      </div>
    </div>

    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-light-on-surface-variant">
          Horario de {departmentName}
        </span>
        <label className="inline-flex items-center gap-2 font-label text-label-sm text-light-on-surface-variant cursor-pointer">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => onChangeAllDay(e.target.checked)}
            className="rounded border-light-outline-variant text-light-secondary focus:ring-light-secondary"
          />
          <span>Todo el día</span>
        </label>
      </div>
      {!allDay && (
        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-outline">Inicio</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => onChangeStartTime(e.target.value)}
              required={!allDay}
              aria-label="Hora inicio"
              className="w-full box-border rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-outline">Fin</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => onChangeEndTime(e.target.value)}
              required={!allDay}
              aria-label="Hora fin"
              className="w-full box-border rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>
        </div>
      )}
      {invalidTimeRange ? (
        <span className="font-body text-body-sm text-light-error">
          La hora de fin debe ser posterior a la hora de inicio.
        </span>
      ) : (
        <span className="font-body text-body-sm text-light-outline tabular-nums">
          Horario seleccionado: {timeSlot}
        </span>
      )}
    </div>

    <ActivitySpacesPicker
      label={`Espacios de ${departmentName}`}
      spaces={spaces}
      selectedSpaces={selectedSpaces}
      onToggleSpace={onToggleSpace}
      externalLocation={externalLocation}
      onChangeExternalLocation={onChangeExternalLocation}
      virtualLink={virtualLink}
      onChangeVirtualLink={onChangeVirtualLink}
    />

    {liveConflicts.length > 0 && (
      <div className="flex items-start gap-gutter-sm p-3 rounded-md bg-light-error-container text-light-on-error-container">
        <Icon name="warning" className="text-[20px] shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-md">Conflicto de ambiente detectado</span>
          <p className="font-body text-body-sm">
            Se solapa con{' '}
            {liveConflicts
              .map((c) => {
                const overlapDates = getConflictOverlapDates(candidate, c);
                const datesPart =
                  overlapDates.length > 0 ? ` · ${formatConflictDatesSummary(overlapDates)}` : '';
                return `${c.departmentName} (${getSharedConflictSpaces(candidate, c).join(', ')} · ${c.timeSlot}${datesPart})`;
              })
              .join('; ')}
            .
          </p>
        </div>
      </div>
    )}

    <label className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md text-light-on-surface-variant">
        Aporte / descripción de {departmentName}
      </span>
      <textarea
        rows={3}
        value={description}
        onChange={(e) => onChangeDescription(e.target.value)}
        placeholder="Detalla en qué participará o en qué invertirá su presupuesto tu departamento..."
        className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
      />
    </label>

    <label className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md text-light-on-surface-variant">
        Presupuesto individual de {departmentName} ({CURRENCY_SYMBOL})
      </span>
      <div className="relative flex items-center">
        <Icon
          name="payments"
          className="text-light-outline text-[20px] absolute left-3 pointer-events-none"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          value={budgetStr}
          onChange={(e) => onChangeBudgetStr(e.target.value)}
          className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
        />
      </div>
      <span
        className={`font-body text-body-sm tabular-nums ${
          exceedsBudget ? 'text-light-error' : 'text-light-outline'
        }`}
      >
        {!hasBudgetCap
          ? `Total comprometido acumulado: ${formatCurrency(projectedTotal)} (sin tope asignado).`
          : exceedsBudget
            ? `Supera el presupuesto máximo anual por ${formatCurrency(Math.abs(remainingAfter))}.`
            : `Tras esta solicitud quedarían ${formatCurrency(remainingAfter)} disponibles.`}
      </span>
    </label>

    <div className="flex flex-col gap-gutter-sm pt-gutter-sm">
      <button
        type="submit"
        disabled={
          submitting || invalidTimeRange || selectedSpaces.length === 0 || missingExternalLocation
        }
        className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg disabled:opacity-50"
      >
        <Icon name="save" className="text-[18px]" />
        <span>{submitting ? 'Guardando...' : 'Guardar mi participación'}</span>
      </button>

      <button
        type="button"
        onClick={onCancel}
        className="w-full inline-flex items-center justify-center px-gutter-md py-3 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg"
      >
        {UI_LABELS.cancel}
      </button>
    </div>
  </form>
);
