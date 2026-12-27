import React, { useEffect, useState } from 'react';
import { EXTERNAL_SPACE, VIRTUAL_SPACE } from '../../../constants/db';
import type { ActivityDoc } from '../../../types/mia';
import {
  formatConflictDatesSummary,
  formatDateRange,
  getConflictOverlapDates,
  getIndoorSpaces,
  getSharedConflictSpaces,
} from '../../../utils/conflicts';
import { isRecurringActivity } from '../../../utils/recurrence';
import { Icon } from '../../../components/Icon';

interface ActivityConflictsCardProps {
  activity: ActivityDoc;
  approvedDate: string;
  approvedEndDate: string;
  liveConflicts: ActivityDoc[];
  viewMonthStart?: string;
  viewMonthEnd?: string;
  viewMonthLabel?: string;
}

export const ActivityConflictsCard: React.FC<ActivityConflictsCardProps> = ({
  activity,
  approvedDate,
  approvedEndDate,
  liveConflicts,
  viewMonthStart,
  viewMonthEnd,
  viewMonthLabel,
}) => {
  const [showOtherMonthConflicts, setShowOtherMonthConflicts] = useState(false);

  useEffect(() => {
    setShowOtherMonthConflicts(false);
  }, [activity._id, viewMonthStart]);

  const selectedIndoorSpaces = getIndoorSpaces(activity);

  if (selectedIndoorSpaces.length === 0) {
    const isVirtual = Boolean(
      activity.spaces?.includes(VIRTUAL_SPACE) || activity.space?.includes(VIRTUAL_SPACE)
    );
    const rawVirtualLink = activity.virtualLink?.trim();
    const isClickableUrl = Boolean(rawVirtualLink && /^https?:\/\//i.test(rawVirtualLink));
    return (
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 flex items-start gap-2.5">
        <Icon
          name={isVirtual ? 'videocam' : 'public'}
          className="text-[18px] text-light-outline shrink-0 mt-0.5"
        />
        <div className="text-body-sm text-light-on-surface-variant min-w-0">
          <p className="font-label text-label-md text-light-on-surface break-words">
            {activity.space ||
              (isVirtual
                ? VIRTUAL_SPACE
                : activity.externalLocation
                  ? `${EXTERNAL_SPACE}: ${activity.externalLocation}`
                  : EXTERNAL_SPACE)}
          </p>
          {isVirtual && rawVirtualLink && isClickableUrl && (
            <a
              href={rawVirtualLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-0.5 text-light-secondary underline break-all"
            >
              {rawVirtualLink}
            </a>
          )}
          <p>No ocupa ambientes internos de la iglesia, por lo que no genera conflictos.</p>
        </div>
      </div>
    );
  }

  if (liveConflicts.length === 0) {
    return (
      <div className="rounded-lg border border-success/30 bg-success-container/60 p-3 flex items-center gap-2.5 text-on-success-container">
        <Icon name="check_circle" className="text-[18px] shrink-0" />
        <span className="font-label text-label-md">
          Sin conflictos de fecha, horario ni ambiente
        </span>
      </div>
    );
  }

  const hasViewWindow = Boolean(viewMonthStart && viewMonthEnd);
  const conflictEntries = liveConflicts.map((c) => {
    const shared = getSharedConflictSpaces(activity, c);
    const overlapDates = getConflictOverlapDates(
      {
        ...activity,
        status: 'Aprobada' as const,
        approvedDate: approvedDate || activity.requestedDate,
        approvedEndDate:
          approvedEndDate && approvedEndDate > (approvedDate || activity.requestedDate)
            ? approvedEndDate
            : undefined,
      },
      c
    );
    const inViewMonthDates = hasViewWindow
      ? overlapDates.filter((d) => d >= viewMonthStart! && d <= viewMonthEnd!)
      : overlapDates;
    const otherMonthDates = hasViewWindow
      ? overlapDates.filter((d) => d < viewMonthStart! || d > viewMonthEnd!)
      : [];
    return { c, shared, overlapDates, inViewMonthDates, otherMonthDates };
  });

  const currentMonthConflicts = hasViewWindow
    ? conflictEntries.filter((e) => e.inViewMonthDates.length > 0)
    : conflictEntries;
  const otherMonthConflicts = hasViewWindow
    ? conflictEntries.filter((e) => e.inViewMonthDates.length === 0)
    : [];

  const renderConflictItem = (
    entry: (typeof conflictEntries)[number],
    datesToShow: string[],
    borderClass: string
  ) => {
    const { c, shared } = entry;
    const datesLabel =
      isRecurringActivity(activity.recurrence) || isRecurringActivity(c.recurrence)
        ? datesToShow.length > 0
          ? `Cruces: ${formatConflictDatesSummary(datesToShow)}`
          : ''
        : formatDateRange(
            c.approvedDate || c.requestedDate,
            c.approvedEndDate || c.requestedEndDate
          );
    return (
      <li
        key={c._id}
        className={`bg-blanco-puro/80 rounded-md p-2 text-body-sm text-light-on-surface border ${borderClass}`}
      >
        <p className="font-label text-label-md">
          {c.departmentName} — {c.title}
        </p>
        <p className="font-mono text-mono-sm text-light-on-surface-variant">
          {shared.join(', ')}
          {datesLabel ? ` · ${datesLabel}` : ''} · {c.timeSlot} ({c.status})
        </p>
      </li>
    );
  };

  if (currentMonthConflicts.length === 0 && otherMonthConflicts.length > 0) {
    return (
      <div className="rounded-lg border border-warning/40 bg-warning-container/60 p-3.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-on-warning-container">
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="check_circle" className="text-[19px] shrink-0" />
            <h4 className="font-title text-title-md truncate">
              Sin conflictos en {viewMonthLabel || 'este mes'}
            </h4>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowOtherMonthConflicts((v) => !v)}
          aria-expanded={showOtherMonthConflicts}
          className="inline-flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-blanco-puro/70 hover:bg-blanco-puro text-on-warning-container font-label text-label-sm border border-warning/30 transition-colors"
        >
          <span>
            {showOtherMonthConflicts
              ? 'Ocultar conflictos de otros meses'
              : `Ver ${otherMonthConflicts.length} conflicto(s) en otros meses`}
          </span>
          <Icon
            name={showOtherMonthConflicts ? 'expand_less' : 'expand_more'}
            className="text-[18px] shrink-0"
          />
        </button>
        {showOtherMonthConflicts && (
          <ul className="flex flex-col gap-1.5">
            {otherMonthConflicts.map((entry) =>
              renderConflictItem(entry, entry.otherMonthDates, 'border-warning/25')
            )}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-light-error/40 bg-light-error-container p-3.5 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-light-on-error-container">
        <Icon name="warning" className="text-[20px] shrink-0" />
        <h4 className="font-title text-title-md">
          {viewMonthLabel
            ? `${currentMonthConflicts.length} conflicto(s) en ${viewMonthLabel}`
            : `${currentMonthConflicts.length} conflicto(s) de fecha, hora y ambiente`}
        </h4>
      </div>
      <ul className="flex flex-col gap-1.5">
        {currentMonthConflicts.map((entry) =>
          renderConflictItem(
            entry,
            hasViewWindow ? entry.inViewMonthDates : entry.overlapDates,
            'border-light-error/20'
          )
        )}
      </ul>
      {otherMonthConflicts.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1 border-t border-light-error/20">
          <button
            type="button"
            onClick={() => setShowOtherMonthConflicts((v) => !v)}
            aria-expanded={showOtherMonthConflicts}
            className="inline-flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-blanco-puro/60 hover:bg-blanco-puro/90 text-light-on-error-container font-label text-label-sm border border-light-error/20 transition-colors"
          >
            <span>
              {showOtherMonthConflicts
                ? 'Ocultar conflictos de otros meses'
                : `Ver ${otherMonthConflicts.length} conflicto(s) en otros meses`}
            </span>
            <Icon
              name={showOtherMonthConflicts ? 'expand_less' : 'expand_more'}
              className="text-[18px] shrink-0"
            />
          </button>
          {showOtherMonthConflicts && (
            <ul className="flex flex-col gap-1.5">
              {otherMonthConflicts.map((entry) =>
                renderConflictItem(entry, entry.otherMonthDates, 'border-light-error/20')
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
