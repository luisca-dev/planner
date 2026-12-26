import React, { useMemo, useState } from 'react';
import { useMia } from '../context/MiaContext';
import { EXTERNAL_SPACE, VIRTUAL_SPACE } from '../constants/db';
import {
  CURRENCY_SYMBOL,
  DEFAULT_ACTIVITY_END_TIME,
  DEFAULT_ACTIVITY_START_TIME,
  PLANNING_YEAR,
  UI_LABELS,
} from '../constants/app';
import type { ActivityDoc, ActivityRecurrence } from '../types/mia';
import {
  countInclusiveDays,
  findActivityConflicts,
  formatConflictDatesSummary,
  formatCurrency,
  formatDateRange,
  formatTimeRange,
  getActivityCommittedBudget,
  getConflictOverlapDates,
  getSharedConflictSpaces,
} from '../utils/conflicts';
import {
  expandActivityOccurrences,
  formatRecurrenceSummary,
  isRecurringActivity,
} from '../utils/recurrence';
import { Icon } from '../components/Icon';
import { DatePicker } from '../components/DatePicker';
import { PriorityShapeGraphic } from '../components/PriorityBadge';
import { RecurrencePicker } from '../components/RecurrencePicker';

interface ProposeActivityViewProps {
  onClose: () => void;
  activityToEdit?: ActivityDoc | null;
}

export const ProposeActivityView: React.FC<ProposeActivityViewProps> = ({
  onClose,
  activityToEdit,
}) => {
  const { currentDepartment, departments, activities, spaces, strategicPriorities, proposeActivity, updateActivity } = useMia();
  const isEditing = Boolean(activityToEdit);
  const isCollaboratorEdit = Boolean(activityToEdit && activityToEdit.jointRole === 'collaborator');

  const initialSpaces = activityToEdit?.spaces?.length
    ? activityToEdit.spaces
    : activityToEdit?.space
      ? activityToEdit.space.split(',').map((s) => s.trim()).filter(Boolean)
      : spaces[0]
        ? [spaces[0]]
        : [];

  const initialPriorities = activityToEdit?.strategicPriorityIds?.length
    ? activityToEdit.strategicPriorityIds
    : activityToEdit?.strategicPriorityId
      ? [activityToEdit.strategicPriorityId]
      : [];

  const defaultDate = `${PLANNING_YEAR}-03-22`;
  const [title, setTitle] = useState(activityToEdit?.title || '');
  const [strategicPriorityIds, setStrategicPriorityIds] = useState<string[]>(initialPriorities);
  const [requestedDate, setRequestedDate] = useState(activityToEdit?.requestedDate || defaultDate);
  const [requestedEndDate, setRequestedEndDate] = useState(
    activityToEdit?.requestedEndDate || activityToEdit?.requestedDate || defaultDate
  );
  const [startTime, setStartTime] = useState(activityToEdit?.startTime || DEFAULT_ACTIVITY_START_TIME);
  const [endTime, setEndTime] = useState(activityToEdit?.endTime || DEFAULT_ACTIVITY_END_TIME);
  const [allDay, setAllDay] = useState(Boolean(activityToEdit?.allDay));
  const [recurrence, setRecurrence] = useState<ActivityRecurrence | undefined>(
    activityToEdit?.recurrence
  );
  const [selectedSpaces, setSelectedSpaces] = useState<string[]>(initialSpaces);
  const [collaboratorDepartmentIds, setCollaboratorDepartmentIds] = useState<string[]>(
    activityToEdit?.collaboratorDepartmentIds || []
  );
  const [collabSearch, setCollabSearch] = useState('');
  const [externalLocation, setExternalLocation] = useState(activityToEdit?.externalLocation || '');
  const [virtualLink, setVirtualLink] = useState(activityToEdit?.virtualLink || '');
  const [description, setDescription] = useState(activityToEdit?.description || '');
  const [budgetStr, setBudgetStr] = useState(
    activityToEdit ? String(activityToEdit.requestedBudget ?? 0) : '0'
  );
  const [submitting, setSubmitting] = useState(false);

  const currentCommittedTotal = currentDepartment
    ? activities
        .filter(
          (a) =>
            a.departmentId === currentDepartment._id &&
            a.status !== 'Cancelada' &&
            a._id !== activityToEdit?._id
        )
        .reduce((sum, a) => sum + getActivityCommittedBudget(a), 0)
    : 0;

  const parsedBudget = Math.max(0, parseFloat(budgetStr) || 0);
  const maxBudget = currentDepartment?.maxBudget || 0;
  const hasBudgetCap = maxBudget > 0;
  const availableBefore = maxBudget - currentCommittedTotal;
  const projectedTotal = currentCommittedTotal + parsedBudget;
  const remainingAfter = maxBudget - projectedTotal;
  const usedPct = hasBudgetCap ? Math.min(100, Math.round((projectedTotal / maxBudget) * 100)) : 0;
  const exceedsBudget = hasBudgetCap && remainingAfter < 0;

  const handleStartDateChange = (newStart: string) => {
    setRequestedDate(newStart);
    if (requestedEndDate === requestedDate || requestedEndDate < newStart) {
      setRequestedEndDate(newStart);
    }
    setRecurrence((prev) => {
      if (!prev || prev.frequency === 'none') return prev;
      if (prev.untilDate && prev.untilDate < newStart) {
        return { ...prev, untilDate: newStart };
      }
      return prev;
    });
  };

  const handleRecurrenceChange = (next: ActivityRecurrence | undefined) => {
    if (next && next.frequency !== 'none') {
      const normalizedNext =
        !next.untilDate && requestedEndDate > requestedDate
          ? { ...next, untilDate: requestedEndDate }
          : next;
      setRequestedEndDate(requestedDate);
      setRecurrence(normalizedNext);
      return;
    }
    setRecurrence(next);
  };

  const timeSlot = formatTimeRange(startTime, endTime, allDay);
  const invalidTimeRange = !allDay && (!startTime || !endTime || endTime <= startTime);
  const normalizedRecurrence =
    recurrence && recurrence.frequency !== 'none' ? recurrence : undefined;
  const hasRecurrence = Boolean(normalizedRecurrence);
  const effectiveEndDate = hasRecurrence ? requestedDate : requestedEndDate;
  const durationDays = countInclusiveDays(requestedDate, effectiveEndDate);
  const generatedOccurrences = useMemo(() => {
    if (!normalizedRecurrence) return [];
    return expandActivityOccurrences({
      requestedDate,
      requestedEndDate: effectiveEndDate,
      recurrence: normalizedRecurrence,
    });
  }, [normalizedRecurrence, requestedDate, effectiveEndDate]);
  const isRecurring = isRecurringActivity(normalizedRecurrence);
  const invalidRecurrence = Boolean(
    normalizedRecurrence &&
      (!normalizedRecurrence.untilDate ||
        normalizedRecurrence.untilDate < requestedDate ||
        generatedOccurrences.length === 0)
  );
  const spaceLabel = selectedSpaces.join(', ');
  const hasExternalSpace = selectedSpaces.includes(EXTERNAL_SPACE);
  const hasVirtualSpace = selectedSpaces.includes(VIRTUAL_SPACE);
  const missingExternalLocation = hasExternalSpace && !externalLocation.trim();

  const toggleSpace = (sp: string) => {
    setSelectedSpaces((prev) =>
      prev.includes(sp) ? prev.filter((item) => item !== sp) : [...prev, sp]
    );
  };

  const togglePriority = (id: string) => {
    setStrategicPriorityIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCollaborator = (deptId: string) => {
    setCollaboratorDepartmentIds((prev) =>
      prev.includes(deptId) ? prev.filter((item) => item !== deptId) : [...prev, deptId]
    );
  };

  const availableCollaboratorDepts = useMemo(
    () =>
      departments
        .filter((d) => d.active && d._id !== currentDepartment?._id)
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [departments, currentDepartment?._id]
  );

  const filteredCollaboratorDepts = useMemo(() => {
    const q = collabSearch.trim().toLowerCase();
    if (!q) return availableCollaboratorDepts;
    return availableCollaboratorDepts.filter((d) => d.name.toLowerCase().includes(q));
  }, [availableCollaboratorDepts, collabSearch]);

  const selectedCollaboratorNames = useMemo(() => {
    const nameMap = new Map(departments.map((d) => [d._id, d.name]));
    return collaboratorDepartmentIds
      .map((id) => nameMap.get(id))
      .filter((n): n is string => Boolean(n));
  }, [collaboratorDepartmentIds, departments]);

  const candidate = useMemo(
    () => ({
      _id: activityToEdit?._id,
      departmentId: currentDepartment?._id ?? '',
      requestedDate,
      requestedEndDate: effectiveEndDate,
      recurrence: normalizedRecurrence,
      timeSlot,
      startTime,
      endTime,
      allDay,
      space: spaceLabel,
      spaces: selectedSpaces,
      jointGroupId: activityToEdit?.jointGroupId,
    }),
    [activityToEdit?._id, activityToEdit?.jointGroupId, currentDepartment?._id, requestedDate, effectiveEndDate, normalizedRecurrence, timeSlot, startTime, endTime, allDay, spaceLabel, selectedSpaces]
  );

  const liveConflicts = useMemo(
    () => (currentDepartment ? findActivityConflicts(candidate, activities) : []),
    [currentDepartment, candidate, activities]
  );

  if (!currentDepartment) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCollaboratorEdit && activityToEdit) {
      if (invalidTimeRange || selectedSpaces.length === 0 || missingExternalLocation) {
        return;
      }
      setSubmitting(true);
      try {
        await updateActivity(activityToEdit._id, {
          title: activityToEdit.title,
          description,
          requestedDate: activityToEdit.requestedDate,
          requestedEndDate: activityToEdit.requestedEndDate,
          recurrence: activityToEdit.recurrence,
          timeSlot,
          startTime,
          endTime,
          allDay,
          spaces: selectedSpaces,
          externalLocation: hasExternalSpace ? externalLocation.trim() : undefined,
          virtualLink: hasVirtualSpace ? virtualLink.trim() || undefined : undefined,
          strategicPriorityIds,
          requestedBudget: parsedBudget,
        });
        onClose();
      } finally {
        setSubmitting(false);
      }
      return;
    }
    if (
      !title.trim() ||
      !requestedDate ||
      invalidTimeRange ||
      invalidRecurrence ||
      selectedSpaces.length === 0 ||
      missingExternalLocation ||
      strategicPriorityIds.length === 0
    ) {
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        requestedDate,
        requestedEndDate: hasRecurrence ? undefined : requestedEndDate,
        recurrence: normalizedRecurrence,
        timeSlot,
        startTime,
        endTime,
        allDay,
        spaces: selectedSpaces,
        externalLocation: hasExternalSpace ? externalLocation.trim() : undefined,
        virtualLink: hasVirtualSpace ? virtualLink.trim() || undefined : undefined,
        strategicPriorityIds,
        requestedBudget: parsedBudget,
        collaboratorDepartmentIds,
      };
      if (activityToEdit) {
        await updateActivity(activityToEdit._id, payload);
      } else {
        await proposeActivity(payload);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col overflow-hidden">
      <header className="sticky top-0 z-20 bg-deep-obsidian text-blanco-puro px-page-margin py-3.5 flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={onClose}
          aria-label="Volver a Actividades"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary-container text-blanco-puro hover:opacity-90 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </button>
        <div className="flex flex-col">
          <h1 className="font-headline text-title-md text-blanco-puro leading-tight">
            {isCollaboratorEdit
              ? 'Participación en conjunto'
              : isEditing
                ? 'Editar propuesta'
                : 'Proponer actividad'}
          </h1>
          <span className="font-label text-label-sm text-light-on-primary-container">
            {currentDepartment.name} · {currentDepartment.year}
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-page-margin pt-gutter-md pb-gutter-xl flex flex-col gap-gutter-lg">
        {/* Control de Tope Presupuestario Anual */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">Disponible para solicitar</span>
            <span
              className={`font-mono text-title-md tabular-nums ${
                hasBudgetCap && availableBefore < 0 ? 'text-light-error' : 'text-light-secondary'
              }`}
            >
              {!hasBudgetCap
                ? 'Sin tope'
                : availableBefore < 0
                  ? `-${formatCurrency(Math.abs(availableBefore))}`
                  : formatCurrency(availableBefore)}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${exceedsBudget ? 'bg-light-error' : 'bg-violeta-check'}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-light-outline font-body text-body-sm tabular-nums">
            <span>Comprometido: {formatCurrency(currentCommittedTotal)}</span>
            <span>Tope: {hasBudgetCap ? formatCurrency(maxBudget) : UI_LABELS.noBudgetCap}</span>
          </div>
        </article>

        {isCollaboratorEdit && activityToEdit ? (
          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <div className="flex items-start gap-gutter-sm p-3 rounded-md bg-light-secondary-container text-light-on-secondary-container">
              <Icon name="groups" className="text-[20px] shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md">
                  Actividad en conjunto · Organiza: {activityToEdit.organizerDepartmentName || 'Otro departamento'}
                </span>
                <p className="font-body text-body-sm">
                  El título y las fechas son administrados por el organizador. Aquí puedes ajustar el horario, los espacios, el aporte y el presupuesto individual de {currentDepartment.name}.
                </p>
              </div>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-2">
              <h2 className="font-headline text-title-md text-light-on-surface">
                {activityToEdit.title}
              </h2>
              <div className="flex flex-col gap-1.5 text-body-sm pt-1 border-t border-light-outline-variant/60">
                <div>
                  <span className="block font-label text-label-sm text-light-outline">Fechas</span>
                  <span className="font-mono text-label-md text-light-on-surface">
                    {formatDateRange(activityToEdit.requestedDate, activityToEdit.requestedEndDate)}
                  </span>
                </div>
                {isRecurringActivity(activityToEdit.recurrence) && (
                  <div>
                    <span className="block font-label text-label-sm text-light-outline">Repetición</span>
                    <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary">
                      <Icon name="repeat" className="text-[14px]" />
                      <span>{formatRecurrenceSummary(activityToEdit.recurrence)}</span>
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Horario de {currentDepartment.name}
                </span>
                <label className="inline-flex items-center gap-2 font-label text-label-sm text-light-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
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
                      onChange={(e) => setStartTime(e.target.value)}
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
                      onChange={(e) => setEndTime(e.target.value)}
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

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Espacios de {currentDepartment.name}
              </span>
              {spaces.length === 0 ? (
                <p className="font-body text-body-sm text-light-outline">
                  No hay espacios cargados en la base de datos.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {spaces.map((sp) => {
                    const selected = selectedSpaces.includes(sp);
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => toggleSpace(sp)}
                        aria-pressed={selected}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full font-label text-label-sm border transition-colors ${
                          selected
                            ? 'bg-light-primary text-light-on-primary border-light-primary'
                            : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                        }`}
                      >
                        <Icon name={selected ? 'check_circle' : 'add'} className="text-[15px]" />
                        <span>{sp}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {hasExternalSpace && (
                <label className="flex flex-col gap-gutter-xs mt-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Lugar del evento (externo)
                  </span>
                  <div className="relative flex items-center">
                    <Icon name="location_on" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={externalLocation}
                      onChange={(e) => setExternalLocation(e.target.value)}
                      placeholder="Ej. Parque Zonal, Campo Deportivo, Casa de familia..."
                      required
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                    />
                  </div>
                </label>
              )}
              {hasVirtualSpace && (
                <label className="flex flex-col gap-gutter-xs mt-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Enlace de la reunión virtual (opcional)
                  </span>
                  <div className="relative flex items-center">
                    <Icon name="videocam" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={virtualLink}
                      onChange={(e) => setVirtualLink(e.target.value)}
                      placeholder="Ej. https://meet.google.com/... o enlace de Zoom / Teams"
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                    />
                  </div>
                </label>
              )}
            </div>

            {liveConflicts.length > 0 && (
              <div className="flex items-start gap-gutter-sm p-3 rounded-md bg-light-error-container text-light-on-error-container">
                <Icon name="warning" className="text-[20px] shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-md">
                    Conflicto de ambiente detectado
                  </span>
                  <p className="font-body text-body-sm">
                    Se solapa con{' '}
                    {liveConflicts
                      .map((c) => {
                        const overlapDates = getConflictOverlapDates(candidate, c);
                        const datesPart =
                          overlapDates.length > 0
                            ? ` · ${formatConflictDatesSummary(overlapDates)}`
                            : '';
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
                Aporte / descripción de {currentDepartment.name}
              </span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalla en qué participará o en qué invertirá su presupuesto tu departamento..."
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Presupuesto individual de {currentDepartment.name} ({CURRENCY_SYMBOL})
              </span>
              <div className="relative flex items-center">
                <Icon name="payments" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={budgetStr}
                  onChange={(e) => setBudgetStr(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                />
              </div>
              <span className={`font-body text-body-sm tabular-nums ${exceedsBudget ? 'text-light-error' : 'text-light-outline'}`}>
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
                disabled={submitting || invalidTimeRange || selectedSpaces.length === 0 || missingExternalLocation}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg disabled:opacity-50"
              >
                <Icon name="save" className="text-[18px]" />
                <span>{submitting ? 'Guardando...' : 'Guardar mi participación'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center px-gutter-md py-3 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg"
              >
                {UI_LABELS.cancel}
              </button>
            </div>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Nombre de la actividad</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Vigilia, Campamento, Jornada..."
              required
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          {/* Prioridad Estratégica IASD 2026-2030 */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Prioridad estratégica (2026–2030)
              </span>
              {strategicPriorityIds.length === 0 && (
                <span className="font-label text-label-sm text-light-outline">Requerido</span>
              )}
            </div>
            {strategicPriorities.length === 0 ? (
              <p className="font-body text-body-sm text-light-outline">
                No hay prioridades estratégicas cargadas en la base de datos.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-gutter-sm">
                {strategicPriorities.map((prio) => {
                  const selected = strategicPriorityIds.includes(prio.id);
                  return (
                    <button
                      key={prio.id}
                      type="button"
                      onClick={() => togglePriority(prio.id)}
                      aria-pressed={selected}
                      style={{ backgroundColor: prio.color }}
                      className={`relative overflow-hidden rounded-md p-3 text-left text-blanco-puro transition-all ${
                        selected
                          ? 'ring-2 ring-offset-1 ring-deep-obsidian shadow-md'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <span className="font-headline text-label-md font-extrabold uppercase tracking-tight block leading-tight">
                            {prio.name}
                          </span>
                          <span className="font-body text-label-sm opacity-90 uppercase tracking-wide block">
                            {prio.motto}
                          </span>
                        </div>
                        <PriorityShapeGraphic shape={prio.shape} className="w-5 h-5 text-blanco-puro/95 shrink-0" />
                      </div>
                      {selected && (
                        <span className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-deep-obsidian/30 font-label text-label-sm">
                          <Icon name="check" className="text-[13px]" />
                          Seleccionada
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            <span className="font-body text-body-sm text-light-outline">
              Puedes elegir una o más prioridades.
            </span>
          </div>

          {/* Cuándo: Inicio, Fin, Horario y Recurrencia */}
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">Cuándo</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-secondary focus:ring-light-secondary"
                />
                <span className="font-label text-label-sm text-light-on-surface-variant">Todo el día</span>
              </label>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg divide-y divide-light-outline-variant overflow-hidden">
              <div className="px-gutter-md py-2.5 flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface-variant w-12 shrink-0">
                  Inicio
                </span>
                <div className="flex-1 min-w-0 flex flex-wrap sm:flex-nowrap items-center justify-end gap-2">
                  <div className="flex-1 min-w-[140px]">
                    <DatePicker
                      value={requestedDate}
                      onChange={handleStartDateChange}
                      ariaLabel="Fecha inicio"
                    />
                  </div>
                  {!allDay && (
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required={!allDay}
                      aria-label="Hora inicio"
                      className="w-[116px] shrink-0 box-border rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {!(hasRecurrence && allDay) && (
                <div className="px-gutter-md py-2.5 flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface-variant w-12 shrink-0">
                    Fin
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap sm:flex-nowrap items-center justify-end gap-2">
                    {!hasRecurrence && (
                      <div className="flex-1 min-w-[140px]">
                        <DatePicker
                          value={requestedEndDate}
                          onChange={(d) => setRequestedEndDate(d < requestedDate ? requestedDate : d)}
                          minDate={requestedDate}
                          ariaLabel="Fecha fin"
                        />
                      </div>
                    )}
                    {!allDay && (
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        required={!allDay}
                        aria-label="Hora fin"
                        className="w-[116px] shrink-0 box-border rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            {durationDays > 1 && (
              <p className="font-body text-body-sm text-light-secondary tabular-nums -mt-1">
                Duración: {durationDays} días · {formatDateRange(requestedDate, effectiveEndDate)}
              </p>
            )}

            {invalidTimeRange ? (
              <span className="font-body text-body-sm text-light-error -mt-1">
                La hora de fin debe ser posterior a la hora de inicio.
              </span>
            ) : (
              <span className="font-body text-body-sm text-light-outline tabular-nums -mt-1">
                Horario seleccionado: {timeSlot}
              </span>
            )}

            <RecurrencePicker
              value={recurrence}
              startDate={requestedDate}
              endDate={effectiveEndDate}
              onChange={handleRecurrenceChange}
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Espacios requeridos</span>
            {spaces.length === 0 ? (
              <p className="font-body text-body-sm text-light-outline">
                No hay espacios cargados en la base de datos.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {spaces.map((sp) => {
                  const selected = selectedSpaces.includes(sp);
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => toggleSpace(sp)}
                      aria-pressed={selected}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full font-label text-label-sm border transition-colors ${
                        selected
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                      }`}
                    >
                      <Icon name={selected ? 'check_circle' : 'add'} className="text-[15px]" />
                      <span>{sp}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {hasExternalSpace && (
              <label className="flex flex-col gap-gutter-xs mt-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Lugar del evento (externo)
                </span>
                <div className="relative flex items-center">
                  <Icon name="location_on" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={externalLocation}
                    onChange={(e) => setExternalLocation(e.target.value)}
                    placeholder="Ej. Parque Zonal, Campo Deportivo, Casa de familia..."
                    required
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                  />
                </div>
              </label>
            )}
            {hasVirtualSpace && (
              <label className="flex flex-col gap-gutter-xs mt-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Enlace de la reunión virtual (opcional)
                </span>
                <div className="relative flex items-center">
                  <Icon name="videocam" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={virtualLink}
                    onChange={(e) => setVirtualLink(e.target.value)}
                    placeholder="Ej. https://meet.google.com/... o enlace de Zoom / Teams"
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                  />
                </div>
              </label>
            )}
            <span className={`font-body text-body-sm ${selectedSpaces.length === 0 ? 'text-light-error' : 'text-light-outline'}`}>
              {selectedSpaces.length === 0
                ? 'Selecciona al menos un espacio.'
                : 'Puedes elegir uno o más espacios.'}
            </span>
          </div>

          {/* Alerta de Conflicto en Vivo */}
          {liveConflicts.length > 0 && (
            <div className="flex items-start gap-gutter-sm p-3 rounded-md bg-warning-container text-on-warning-container">
              <Icon name="warning" className="text-[18px] shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md">Posible solapamiento de horario</span>
                <p className="font-body text-body-sm">
                  {liveConflicts
                    .map((c) => {
                      const overlapDates = getConflictOverlapDates(candidate, c);
                      const datesLabel =
                        overlapDates.length > 0
                          ? ` · ${formatConflictDatesSummary(overlapDates)}`
                          : '';
                      return `${c.departmentName} (${c.title} · ${getSharedConflictSpaces(candidate, c).join(', ')} · ${c.timeSlot}${datesLabel})`;
                    })
                    .join('; ')}{' '}
                  coincide con tu solicitud. Mayordomía podría ajustar las fechas antes de aprobar.
                </p>
              </div>
            </div>
          )}

          {/* Actividad en conjunto (departamentos colaboradores) */}
          {availableCollaboratorDepts.length > 0 && (
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface-variant inline-flex items-center gap-1.5">
                  <Icon name="groups" className="text-[18px] text-light-outline" />
                  Actividad en conjunto (opcional)
                </span>
                {collaboratorDepartmentIds.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                    {collaboratorDepartmentIds.length} invitado(s)
                  </span>
                )}
              </div>

              {availableCollaboratorDepts.length > 6 && (
                <div className="relative flex items-center">
                  <Icon name="search" className="text-light-outline text-[18px] absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={collabSearch}
                    onChange={(e) => setCollabSearch(e.target.value)}
                    placeholder="Buscar departamento para invitar..."
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:outline-none"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {filteredCollaboratorDepts.map((dept) => {
                  const selected = collaboratorDepartmentIds.includes(dept._id);
                  return (
                    <button
                      key={dept._id}
                      type="button"
                      onClick={() => toggleCollaborator(dept._id)}
                      aria-pressed={selected}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                        selected
                          ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                          : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                      }`}
                    >
                      <Icon name={selected ? 'check_circle' : 'person_add'} className="text-[15px]" />
                      <span>{dept.name}</span>
                    </button>
                  );
                })}
              </div>

              {collaboratorDepartmentIds.length > 0 ? (
                <p className="font-body text-body-sm text-light-secondary">
                  Invitados: {selectedCollaboratorNames.join(', ')}. Se creará una actividad vinculada en cada departamento invitado para que registren su propio presupuesto individual.
                </p>
              ) : (
                <span className="font-body text-body-sm text-light-outline">
                  Si participan otros departamentos, selecciónalos aquí.
                </span>
              )}
            </div>
          )}

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Descripción y propósito</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe el objetivo espiritual, público y necesidades logísticas..."
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Presupuesto solicitado ({CURRENCY_SYMBOL})
            </span>
            <div className="relative flex items-center">
              <Icon name="payments" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
              <input
                type="number"
                min="0"
                step="0.01"
                value={budgetStr}
                onChange={(e) => setBudgetStr(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
              />
            </div>
            {collaboratorDepartmentIds.length > 0 && (
              <span className="font-body text-body-sm text-light-secondary">
                Ingresa solo el presupuesto individual de {currentDepartment.name}.
              </span>
            )}
            {isRecurring && generatedOccurrences.length > 0 && (
              <span className="font-body text-body-sm text-light-secondary tabular-nums">
                Monto total para toda la actividad recurrente ({generatedOccurrences.length}{' '}
                {generatedOccurrences.length === 1 ? 'fecha' : 'fechas'}).
              </span>
            )}
            <span className={`font-body text-body-sm tabular-nums ${exceedsBudget ? 'text-light-error' : 'text-light-outline'}`}>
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
                submitting ||
                invalidTimeRange ||
                invalidRecurrence ||
                selectedSpaces.length === 0 ||
                missingExternalLocation ||
                strategicPriorityIds.length === 0
              }
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg disabled:opacity-50"
            >
              <Icon name={isEditing ? 'save' : 'send'} className="text-[18px]" />
              <span>
                {submitting
                  ? 'Guardando...'
                  : isEditing
                    ? UI_LABELS.saveChanges
                    : UI_LABELS.sendProposal}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center px-gutter-md py-3 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg"
            >
              {UI_LABELS.cancel}
            </button>
          </div>
        </form>
        )}
      </main>
    </div>
  );
};
