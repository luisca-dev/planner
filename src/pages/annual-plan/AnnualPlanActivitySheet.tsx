import React from 'react';
import { ACTIVITY_STATUS_META, EXTERNAL_SPACE, VIRTUAL_SPACE } from '../../constants/db';
import type { ActivityDoc, ActivityStatus, StrategicPriority } from '../../types/mia';
import {
  getActivityPriorityIds,
  getActivitySpacesList,
  type JointParticipant,
} from '../../utils/annualPlan';
import {
  countInclusiveDays,
  formatDateRange,
  getEffectiveDateRange,
} from '../../utils/conflicts';
import {
  WEEKDAY_FULL_ES,
  WEEKDAY_MED_ES,
  formatRecurrenceSummary,
  getWeekdayFromIso,
  isRecurringActivity,
} from '../../utils/recurrence';
import { BottomSheet } from '../../components/BottomSheet';
import { Icon } from '../../components/Icon';
import { PriorityBadge } from '../../components/PriorityBadge';

export interface AnnualPlanSelection {
  activity: ActivityDoc;
  participants: JointParticipant[];
  monthIndex: number;
  monthName: string;
  monthOccurrenceDates?: string[];
  totalYearOccurrences?: number;
}

interface AnnualPlanActivitySheetProps {
  selection: AnnualPlanSelection | null;
  year: number;
  strategicPriorities: StrategicPriority[];
  userDepartmentIds: Set<string>;
  onClose: () => void;
}

const STATUS_DOT_CLASS: Record<ActivityStatus, string> = {
  Aprobada: 'bg-success',
  Propuesta: 'bg-warning',
  Completada: 'bg-light-secondary',
  Observada: 'bg-warning',
  Cancelada: 'bg-light-error',
};

function getSpaceIcon(spaceName: string): string {
  if (spaceName === VIRTUAL_SPACE || spaceName.startsWith(`${VIRTUAL_SPACE}:`)) {
    return 'videocam';
  }
  if (spaceName === EXTERNAL_SPACE || spaceName.startsWith(`${EXTERNAL_SPACE}:`)) {
    return 'location_on';
  }
  return 'meeting_room';
}

function capitalize(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const AnnualPlanActivitySheet: React.FC<AnnualPlanActivitySheetProps> = ({
  selection,
  year,
  strategicPriorities,
  userDepartmentIds,
  onClose,
}) => {
  if (!selection) {
    return (
      <BottomSheet isOpen={false} onClose={onClose}>
        {null}
      </BottomSheet>
    );
  }

  const { activity, participants, monthName, monthOccurrenceDates, totalYearOccurrences } = selection;
  const statusMeta = ACTIVITY_STATUS_META[activity.status];
  const isApproved = activity.status === 'Aprobada' || activity.status === 'Completada';
  const isJoint = participants.length > 1;
  const isRec = isRecurringActivity(activity.recurrence);
  const effectiveRange = getEffectiveDateRange(activity);
  const isMultiDay = effectiveRange.end > effectiveRange.start;
  const spacesList = getActivitySpacesList(activity);
  const prioIds = getActivityPriorityIds(activity);
  const actPriorities = strategicPriorities.filter((p) => prioIds.includes(p.id));
  const virtualLink = activity.virtualLink?.trim();
  const isSafeHttpUrl = Boolean(virtualLink && /^https?:\/\//i.test(virtualLink));

  return (
    <BottomSheet
      isOpen={Boolean(selection)}
      onClose={onClose}
      title={activity.title}
      subtitle={
        isJoint
          ? `Actividad en conjunto · ${participants.length} ministerios`
          : activity.departmentName
      }
    >
      <div className="flex flex-col gap-gutter-md">
        {/* Estado y prioridades estratégicas */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusMeta.badgeClass}`}
          >
            <Icon name={statusMeta.icon} className="text-[14px]" />
            <span>{activity.status}</span>
          </span>
          {actPriorities.map((prio) => (
            <PriorityBadge key={prio.id} priority={prio} />
          ))}
        </div>

        {/* Fecha y horario */}
        <section className="bg-light-surface-container-low rounded-md p-3 flex flex-col gap-2">
          <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
            Fecha y horario
          </h3>

          {isRec ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-2 text-light-on-surface">
                <Icon name="repeat" className="text-[18px] text-light-secondary shrink-0 mt-0.5" />
                <p className="font-body text-body-md leading-snug">
                  {formatRecurrenceSummary(activity.recurrence)}
                </p>
              </div>
              {monthOccurrenceDates && monthOccurrenceDates.length > 0 && (
                <div className="flex flex-col gap-1.5 pl-[26px]">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Fechas en {monthName.toLowerCase()}
                    {typeof totalYearOccurrences === 'number'
                      ? ` (${totalYearOccurrences} ${totalYearOccurrences === 1 ? 'fecha' : 'fechas'} en ${year})`
                      : ''}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {monthOccurrenceDates.map((iso) => {
                      const dow = getWeekdayFromIso(iso);
                      const day = parseInt(iso.slice(8, 10), 10);
                      const isSat = dow === 6;
                      return (
                        <span
                          key={iso}
                          className={`px-2 py-0.5 rounded-full font-mono text-[11px] tabular-nums border ${
                            isSat
                              ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/30 font-semibold'
                              : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant'
                          }`}
                        >
                          {WEEKDAY_MED_ES[dow]} {day}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2 text-light-on-surface">
              <Icon
                name={isMultiDay ? 'date_range' : 'calendar_today'}
                className="text-[18px] text-light-secondary shrink-0 mt-0.5"
              />
              <p className="font-body text-body-md leading-snug">
                {!isMultiDay && (
                  <span className="font-semibold">
                    {capitalize(WEEKDAY_FULL_ES[getWeekdayFromIso(effectiveRange.start)])},{' '}
                  </span>
                )}
                {formatDateRange(effectiveRange.start, effectiveRange.end)}
                {isMultiDay && (
                  <span className="text-light-on-surface-variant">
                    {' '}
                    ({countInclusiveDays(effectiveRange.start, effectiveRange.end)} días)
                  </span>
                )}
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 text-light-on-surface">
            <Icon name="schedule" className="text-[18px] text-light-outline shrink-0" />
            <p className="font-body text-body-md">{activity.timeSlot}</p>
          </div>
        </section>

        {/* Espacio / ubicación */}
        <section className="bg-light-surface-container-low rounded-md p-3 flex flex-col gap-2">
          <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
            Espacio y ubicación
          </h3>
          {spacesList.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {spacesList.map((sp) => (
                <span
                  key={sp}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                >
                  <Icon name={getSpaceIcon(sp)} className="text-[15px] text-light-secondary" />
                  <span>{sp}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Por confirmar
            </p>
          )}
          {activity.externalLocation?.trim() && (
            <div className="flex items-start gap-2 text-light-on-surface-variant">
              <Icon name="pin_drop" className="text-[16px] text-light-outline shrink-0 mt-0.5" />
              <p className="font-body text-body-sm break-words">{activity.externalLocation}</p>
            </div>
          )}
          {virtualLink && (
            <div className="flex items-start gap-2 text-light-on-surface-variant min-w-0">
              <Icon name="link" className="text-[16px] text-light-secondary shrink-0 mt-0.5" />
              {isSafeHttpUrl ? (
                <a
                  href={virtualLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-body text-body-sm text-light-secondary underline break-all"
                >
                  {virtualLink}
                </a>
              ) : (
                <p className="font-body text-body-sm break-all">{virtualLink}</p>
              )}
            </div>
          )}
        </section>

        {/* Ministerios participantes */}
        <section className="flex flex-col gap-2">
          <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
            {isJoint ? 'Ministerios participantes' : 'Ministerio responsable'}
          </h3>
          <div className="flex flex-col gap-1.5">
            {participants.map((p) => {
              const isMine = userDepartmentIds.has(p.departmentId);
              return (
                <div
                  key={p.activityId}
                  className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 ${
                    isMine
                      ? 'bg-light-secondary-container/35 border-light-secondary/30'
                      : 'bg-light-surface-container-lowest border-light-outline-variant'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT_CLASS[p.status]}`}
                      aria-hidden="true"
                    />
                    <span className="font-label text-label-md text-light-on-surface truncate">
                      {p.departmentName}
                    </span>
                    {isMine && (
                      <span className="px-1.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[10px] shrink-0">
                        Mi ministerio
                      </span>
                    )}
                  </div>
                  {isJoint && (
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-[10px] shrink-0">
                      {p.role === 'organizer' ? 'Organiza' : 'Colabora'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Descripción */}
        {activity.description?.trim() && (
          <section className="flex flex-col gap-1">
            <h3 className="font-label text-label-sm text-light-outline uppercase tracking-wide">
              Descripción
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant whitespace-pre-line">
              {activity.description.trim()}
            </p>
          </section>
        )}

        {/* Voto de aprobación */}
        {isApproved && activity.approvalVote?.trim() && (
          <div className="flex items-start gap-2 rounded-md bg-success-container/50 border border-success/25 px-3 py-2 text-on-success-container">
            <Icon name="how_to_vote" className="text-[18px] shrink-0 mt-0.5" />
            <p className="font-body text-body-sm">
              <span className="font-semibold">Aprobación: </span>
              {activity.approvalVote.trim()}
            </p>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
