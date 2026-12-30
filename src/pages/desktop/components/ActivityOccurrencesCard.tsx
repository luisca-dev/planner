import React, { useEffect, useState } from 'react';
import type { ActivityDoc, ActivityRecurrence } from '../../../types/mia';
import { formatDisplayDate } from '../../../utils/conflicts';
import {
  expandActivityOccurrences,
  formatRecurrenceSummary,
  isRecurringActivity,
} from '../../../utils/recurrence';
import { Icon } from '../../../components/Icon';
import { RecurrencePicker } from '../../../components/RecurrencePicker';

interface ActivityOccurrencesCardProps {
  activity: ActivityDoc;
  viewMonthStart?: string;
  viewMonthEnd?: string;
  viewMonthLabel?: string;
  selectedOccurrenceDate?: string | null;
  onToggleExcludedDate?: (activityId: string, isoDate: string) => Promise<void>;
  onUpdateRecurrence?: (
    activityId: string,
    recurrence: ActivityRecurrence | undefined
  ) => Promise<void>;
}

export const ActivityOccurrencesCard: React.FC<ActivityOccurrencesCardProps> = ({
  activity,
  viewMonthStart,
  viewMonthEnd,
  viewMonthLabel,
  selectedOccurrenceDate,
  onToggleExcludedDate,
  onUpdateRecurrence,
}) => {
  const [showOccurrencesManager, setShowOccurrencesManager] = useState(false);
  const [showAllOccurrences, setShowAllOccurrences] = useState(false);
  const [togglingDate, setTogglingDate] = useState<string | null>(null);
  const [isEditingRecurrence, setIsEditingRecurrence] = useState(false);
  const [draftRecurrence, setDraftRecurrence] = useState<ActivityRecurrence | undefined>(undefined);
  const [savingRecurrence, setSavingRecurrence] = useState(false);

  useEffect(() => {
    setShowOccurrencesManager(false);
    setShowAllOccurrences(false);
    setIsEditingRecurrence(false);
    setDraftRecurrence(activity.recurrence);
  }, [activity._id, viewMonthStart]);

  const isRecurring = isRecurringActivity(activity.recurrence);
  const canEditRecurrence =
    Boolean(onUpdateRecurrence) && activity.jointRole !== 'collaborator';

  if (!isRecurring && !canEditRecurrence) return null;

  const baseDate = activity.approvedDate || activity.requestedDate;
  const draftNormalized =
    draftRecurrence && draftRecurrence.frequency !== 'none' ? draftRecurrence : undefined;
  const draftInvalid = Boolean(
    draftNormalized &&
      (!draftNormalized.untilDate ||
        draftNormalized.untilDate < baseDate ||
        expandActivityOccurrences({
          requestedDate: baseDate,
          requestedEndDate: baseDate,
          recurrence: draftNormalized,
        }).length === 0)
  );

  const openRecurrenceEditor = () => {
    setDraftRecurrence(activity.recurrence);
    setIsEditingRecurrence(true);
  };

  const handleSaveRecurrence = async () => {
    if (!onUpdateRecurrence || draftInvalid) return;
    setSavingRecurrence(true);
    try {
      await onUpdateRecurrence(activity._id, draftNormalized);
      setIsEditingRecurrence(false);
    } finally {
      setSavingRecurrence(false);
    }
  };

  if (!isRecurring) {
    return (
      <div className="flex flex-col gap-2">
        {!isEditingRecurrence ? (
          <button
            type="button"
            onClick={openRecurrenceEditor}
            className="self-start inline-flex items-center gap-1.5 font-label text-[11px] text-light-secondary hover:underline"
          >
            <Icon name="repeat" className="text-[15px]" />
            <span>Configurar repetición</span>
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <RecurrencePicker
              value={draftRecurrence}
              startDate={baseDate}
              endDate={baseDate}
              onChange={setDraftRecurrence}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingRecurrence(false)}
                className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingRecurrence || draftInvalid}
                onClick={handleSaveRecurrence}
                className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm disabled:opacity-50"
              >
                {savingRecurrence ? 'Guardando...' : 'Guardar frecuencia'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const handleToggleDate = async (isoDate: string) => {
    if (!onToggleExcludedDate) return;
    setTogglingDate(isoDate);
    try {
      await onToggleExcludedDate(activity._id, isoDate);
    } finally {
      setTogglingDate(null);
    }
  };

  const allOccurrences = expandActivityOccurrences(activity);
  const excludedDates = [...(activity.recurrence?.excludedDates || [])].sort();
  const canManageOccurrences =
    Boolean(onToggleExcludedDate) && activity.jointRole !== 'collaborator';
  const isSelectedDateActive = Boolean(
    selectedOccurrenceDate && allOccurrences.some((occ) => occ.start === selectedOccurrenceDate)
  );
  const hasViewWindow = Boolean(viewMonthStart && viewMonthEnd);
  const monthOccurrences = hasViewWindow
    ? allOccurrences.filter((occ) => occ.start >= viewMonthStart! && occ.start <= viewMonthEnd!)
    : allOccurrences;
  const visibleOccurrences =
    showAllOccurrences || !hasViewWindow || monthOccurrences.length === 0
      ? allOccurrences
      : monthOccurrences;

  return (
    <div className="bg-light-secondary-container/40 border border-light-secondary/30 rounded-md p-2.5 flex flex-col gap-2 text-light-on-secondary-container">
      <div className="flex items-start gap-2">
        <Icon name="repeat" className="text-[16px] shrink-0 mt-0.5 text-light-secondary" />
        <div className="min-w-0 flex-1">
          <p className="font-label text-label-sm font-semibold">
            {formatRecurrenceSummary(activity.recurrence)}
          </p>
          <p className="font-mono text-[11px] opacity-90 tabular-nums">
            {allOccurrences.length}{' '}
            {allOccurrences.length === 1 ? 'fecha programada' : 'fechas programadas'}
            {excludedDates.length > 0
              ? ` · ${excludedDates.length} ${excludedDates.length === 1 ? 'excluida' : 'excluidas'}`
              : ''}{' '}
            · Presupuesto total de la serie
          </p>
        </div>
        {canEditRecurrence && !isEditingRecurrence && (
          <button
            type="button"
            onClick={openRecurrenceEditor}
            className="font-label text-[11px] text-light-secondary hover:underline shrink-0"
          >
            Editar
          </button>
        )}
      </div>

      {isEditingRecurrence && (
        <div className="flex flex-col gap-2 pt-1.5 border-t border-light-secondary/20">
          <RecurrencePicker
            value={draftRecurrence}
            startDate={baseDate}
            endDate={baseDate}
            onChange={setDraftRecurrence}
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditingRecurrence(false)}
              className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-blanco-puro font-label text-label-sm text-light-on-surface"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={savingRecurrence || draftInvalid}
              onClick={handleSaveRecurrence}
              className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm disabled:opacity-50"
            >
              {savingRecurrence ? 'Guardando...' : 'Guardar frecuencia'}
            </button>
          </div>
        </div>
      )}

      {canManageOccurrences && !isEditingRecurrence && (
        <div className="flex flex-col gap-1.5 pt-1.5 border-t border-light-secondary/20">
          {isSelectedDateActive && selectedOccurrenceDate && allOccurrences.length > 1 && (
            <button
              type="button"
              disabled={togglingDate === selectedOccurrenceDate}
              onClick={() => handleToggleDate(selectedOccurrenceDate)}
              className="w-full px-2.5 py-1.5 rounded-md bg-blanco-puro/80 hover:bg-blanco-puro border border-light-error/30 text-light-error font-label text-label-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
            >
              <Icon name="event_busy" className="text-[15px] shrink-0" />
              <span>Excluir solo el {formatDisplayDate(selectedOccurrenceDate)}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowOccurrencesManager((v) => !v)}
            aria-expanded={showOccurrencesManager}
            className="w-full flex items-center justify-between px-1 py-0.5 font-label text-label-sm text-light-secondary hover:underline"
          >
            <span>
              {showOccurrencesManager ? 'Ocultar gestión de ocurrencias' : 'Gestionar ocurrencias'}
            </span>
            <Icon
              name={showOccurrencesManager ? 'expand_less' : 'expand_more'}
              className="text-[16px]"
            />
          </button>

          {showOccurrencesManager && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex flex-wrap gap-1">
                {visibleOccurrences.map((occ) => (
                  <button
                    key={occ.start}
                    type="button"
                    disabled={allOccurrences.length <= 1 || togglingDate === occ.start}
                    onClick={() => handleToggleDate(occ.start)}
                    title="Excluir esta fecha de la serie"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blanco-puro/90 border border-light-outline-variant/80 font-mono text-[10px] text-light-on-surface hover:border-light-error hover:text-light-error disabled:opacity-50 transition-colors"
                  >
                    <span>{formatDisplayDate(occ.start)}</span>
                    <Icon name="close" className="text-[12px]" />
                  </button>
                ))}
              </div>

              {hasViewWindow &&
                monthOccurrences.length > 0 &&
                allOccurrences.length > monthOccurrences.length && (
                  <button
                    type="button"
                    onClick={() => setShowAllOccurrences((v) => !v)}
                    className="self-start font-label text-[11px] text-light-secondary hover:underline"
                  >
                    {showAllOccurrences
                      ? `Mostrar solo ${viewMonthLabel || 'este mes'} (${monthOccurrences.length})`
                      : `Ver todas las fechas (${allOccurrences.length})`}
                  </button>
                )}

              {excludedDates.length > 0 && (
                <div className="flex flex-col gap-1 pt-1.5 border-t border-light-secondary/15">
                  <span className="font-label text-[10px] uppercase tracking-wide text-light-on-secondary-container/80">
                    Fechas excluidas ({excludedDates.length}) — clic para restaurar
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {excludedDates.map((iso) => (
                      <button
                        key={iso}
                        type="button"
                        disabled={togglingDate === iso}
                        onClick={() => handleToggleDate(iso)}
                        title="Restaurar esta fecha en la serie"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-error-container/70 border border-light-error/30 font-mono text-[10px] text-light-on-error-container line-through hover:bg-success-container hover:text-on-success-container hover:no-underline disabled:opacity-50 transition-colors"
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
      )}
    </div>
  );
};
