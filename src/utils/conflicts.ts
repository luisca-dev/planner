import type {
  AcquisitionDoc,
  AcquisitionStatus,
  ActivityDoc,
  ActivityRecurrence,
  ActivityStatus,
  TeamMemberStatus,
} from '../types/mia';
import { EXTERNAL_SPACE, VIRTUAL_SPACE } from '../constants/db';
import { CURRENCY_SYMBOL, DNI_LENGTH } from '../constants/app';
import { expandActivityOccurrences } from './recurrence';

const SHORT_MONTHS_ES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic',
];

export interface ActivityCandidate {
  _id?: string;
  departmentId: string;
  requestedDate: string;
  requestedEndDate?: string;
  approvedDate?: string;
  approvedEndDate?: string;
  recurrence?: ActivityRecurrence;
  timeSlot: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  space: string;
  spaces?: string[];
  status?: string;
  jointGroupId?: string;
}

export function getIndoorSpaces(
  candidate: Pick<ActivityCandidate, 'space' | 'spaces'>
): string[] {
  const list =
    candidate.spaces && candidate.spaces.length > 0
      ? candidate.spaces
      : (candidate.space || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  return list.filter(
    (s) =>
      s !== EXTERNAL_SPACE &&
      !s.startsWith(`${EXTERNAL_SPACE}:`) &&
      s !== VIRTUAL_SPACE &&
      !s.startsWith(`${VIRTUAL_SPACE}:`)
  );
}

export function getSharedConflictSpaces(
  a: Pick<ActivityCandidate, 'space' | 'spaces'>,
  b: Pick<ActivityCandidate, 'space' | 'spaces'>
): string[] {
  const setB = new Set(getIndoorSpaces(b));
  return getIndoorSpaces(a).filter((s) => setB.has(s));
}

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(hhmm.trim());
  if (!m) return null;
  let hours = parseInt(m[1], 10);
  const mins = parseInt(m[2], 10);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

export function formatTime12h(hhmm: string): string {
  const mins = toMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTimeRange(startTime?: string, endTime?: string, allDay?: boolean): string {
  if (allDay) return 'Todo el día';
  if (startTime && endTime) {
    return `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;
  }
  return startTime ? formatTime12h(startTime) : 'Todo el día';
}

function parseTimeRangeMinutes(
  candidate: Pick<ActivityCandidate, 'timeSlot' | 'startTime' | 'endTime' | 'allDay'>
): { allDay: boolean; start: number; end: number } {
  if (candidate.allDay || candidate.timeSlot === 'Todo el día') {
    return { allDay: true, start: 0, end: 1440 };
  }
  if (candidate.startTime && candidate.endTime) {
    const s = toMinutes(candidate.startTime);
    const e = toMinutes(candidate.endTime);
    if (s !== null && e !== null) return { allDay: false, start: s, end: e };
  }
  const parts = candidate.timeSlot.split(/[–-]/).map((p) => p.trim());
  if (parts.length === 2) {
    const s = toMinutes(parts[0]);
    const e = toMinutes(parts[1]);
    if (s !== null && e !== null) return { allDay: false, start: s, end: e };
  }
  return { allDay: true, start: 0, end: 1440 };
}

export function getEffectiveDate(
  activity: Pick<ActivityCandidate, 'requestedDate' | 'approvedDate' | 'status'>
): string {
  const isApproved = activity.status === 'Aprobada' || activity.status === 'Completada';
  return (isApproved ? activity.approvedDate : undefined) || activity.requestedDate;
}

export function getEffectiveDateRange(
  activity: Pick<ActivityCandidate, 'requestedDate' | 'requestedEndDate' | 'approvedDate' | 'approvedEndDate' | 'status'>
): { start: string; end: string } {
  const isApproved = activity.status === 'Aprobada' || activity.status === 'Completada';
  const start = (isApproved ? activity.approvedDate : undefined) || activity.requestedDate;
  const rawEnd = isApproved
    ? (activity.approvedEndDate || (activity.approvedDate ? start : activity.requestedEndDate) || start)
    : (activity.requestedEndDate || start);
  const end = rawEnd >= start ? rawEnd : start;
  return { start, end };
}

export function timeSlotsOverlap(slotA: string, slotB: string): boolean {
  if (!slotA || !slotB) return false;
  if (slotA === 'Todo el día' || slotB === 'Todo el día') return true;
  return slotA === slotB;
}

/**
 * Returns sorted unique start dates (YYYY-MM-DD) where two activities overlap
 * on indoor space, time slot, and expanded date occurrences.
 */
export function getConflictOverlapDates(
  a: ActivityCandidate,
  b: ActivityCandidate
): string[] {
  if (a.status === 'Cancelada' || b.status === 'Cancelada') return [];
  if (a.jointGroupId && b.jointGroupId && a.jointGroupId === b.jointGroupId) return [];
  const shared = getSharedConflictSpaces(a, b);
  if (shared.length === 0) return [];

  const timeA = parseTimeRangeMinutes(a);
  const timeB = parseTimeRangeMinutes(b);
  if (!timeA.allDay && !timeB.allDay && !(timeA.start < timeB.end && timeB.start < timeA.end)) {
    return [];
  }

  const occsA = expandActivityOccurrences(a);
  const occsB = expandActivityOccurrences(b);
  if (occsA.length === 0 || occsB.length === 0) return [];

  const overlaps = new Set<string>();
  let jStart = 0;
  for (const occA of occsA) {
    while (jStart < occsB.length && occsB[jStart].end < occA.start) {
      jStart += 1;
    }
    for (let j = jStart; j < occsB.length; j += 1) {
      const occB = occsB[j];
      if (occB.start > occA.end) break;
      const overlapStart = occA.start >= occB.start ? occA.start : occB.start;
      overlaps.add(overlapStart);
    }
  }

  return Array.from(overlaps).sort();
}

export function formatConflictDatesSummary(dates: string[]): string {
  if (dates.length === 0) return '';
  const shortFmt = (iso: string) => {
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const monthIdx = parseInt(parts[1], 10) - 1;
    return `${parseInt(parts[2], 10)} ${SHORT_MONTHS_ES[monthIdx] || parts[1]}`;
  };
  if (dates.length === 1) return formatDisplayDate(dates[0]);
  if (dates.length === 2) return `${shortFmt(dates[0])} y ${shortFmt(dates[1])}`;
  if (dates.length === 3) return `${shortFmt(dates[0])}, ${shortFmt(dates[1])} y ${shortFmt(dates[2])}`;
  return `${shortFmt(dates[0])}, ${shortFmt(dates[1])} y ${dates.length - 2} más`;
}

/**
 * Finds non-cancelled activities that overlap on effective date occurrences,
 * indoor space, and time slot.
 */
export function findActivityConflicts(
  target: ActivityCandidate,
  allActivities: ActivityDoc[]
): ActivityDoc[] {
  const targetRange = getEffectiveDateRange(target);
  const targetSpaces = getIndoorSpaces(target);
  if (!targetRange.start || targetSpaces.length === 0) {
    return [];
  }
  if (target.status === 'Cancelada') {
    return [];
  }

  return allActivities.filter((other) => {
    if (other._id && target._id && other._id === target._id) return false;
    if (other.status === 'Cancelada') return false;
    if (target.jointGroupId && other.jointGroupId && target.jointGroupId === other.jointGroupId) {
      return false;
    }
    return getConflictOverlapDates(target, other).length > 0;
  });
}

export function formatCurrency(amount: number): string {
  return `${CURRENCY_SYMBOL} ${amount.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, monthStr, day] = parts;
  const monthIdx = parseInt(monthStr, 10) - 1;
  return `${parseInt(day, 10)} ${SHORT_MONTHS_ES[monthIdx] || monthStr} ${year}`;
}

export function formatDateRange(startIso: string, endIso?: string): string {
  if (!startIso) return '';
  if (!endIso || endIso <= startIso) return formatDisplayDate(startIso);

  const [sy, sm, sd] = startIso.split('-');
  const [ey, em, ed] = endIso.split('-');
  const sMonth = SHORT_MONTHS_ES[parseInt(sm, 10) - 1] || sm;
  const eMonth = SHORT_MONTHS_ES[parseInt(em, 10) - 1] || em;

  if (sy === ey && sm === em) {
    return `${parseInt(sd, 10)} – ${parseInt(ed, 10)} ${sMonth} ${sy}`;
  }
  if (sy === ey) {
    return `${parseInt(sd, 10)} ${sMonth} – ${parseInt(ed, 10)} ${eMonth} ${sy}`;
  }
  return `${formatDisplayDate(startIso)} – ${formatDisplayDate(endIso)}`;
}

export function countInclusiveDays(startIso: string, endIso?: string): number {
  if (!startIso) return 0;
  const effectiveEnd = endIso && endIso >= startIso ? endIso : startIso;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = effectiveEnd.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
}

export function getDaysUntilMonthEnd(now: Date = new Date()): number {
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(0, lastDay - now.getDate());
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MI';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Strips diacritics, trims whitespace, and lowercases a display name for comparison.
 */
export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function isActivityApproved(status: ActivityStatus): boolean {
  return status === 'Aprobada' || status === 'Completada';
}

export function getActivityCommittedBudget(
  act: Pick<ActivityDoc, 'status' | 'requestedBudget' | 'approvedBudget'>
): number {
  return isActivityApproved(act.status)
    ? (act.approvedBudget ?? act.requestedBudget ?? 0)
    : (act.requestedBudget || 0);
}

export function isAcquisitionApproved(status: AcquisitionStatus): boolean {
  return status === 'Aprobada' || status === 'Comprada';
}

export function getAcquisitionCommittedCost(
  acq: Pick<AcquisitionDoc, 'status' | 'estimatedCost' | 'approvedCost'>
): number {
  return isAcquisitionApproved(acq.status)
    ? (acq.approvedCost ?? acq.estimatedCost ?? 0)
    : (acq.estimatedCost || 0);
}

export function isTeamMemberPending(status: TeamMemberStatus): boolean {
  return status === 'Propuesto' || status === 'En Junta';
}

export function formatTeamRole(member: { roleTitle: string; roleDetail?: string }): string {
  const detail = member.roleDetail?.trim();
  return detail ? `${member.roleTitle} — ${detail}` : member.roleTitle;
}

/**
 * Normalizes a username to lowercase `nombre.apellido`,
 * preserving `ñ` while stripping other diacritics and special characters.
 */
export function normalizeUsername(input: string): string {
  const placeholder = '\u0000';
  return input
    .trim()
    .toLowerCase()
    .replace(/ñ/g, placeholder)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(new RegExp(placeholder, 'g'), 'ñ')
    .replace(/[^a-z0-9.ñ]/g, '');
}

export function sanitizeDni(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, DNI_LENGTH);
}

/**
 * Matches an entered phone number against a stored phone with country code
 * (supports entering either the full international number or local digits without 51/55).
 */
export function matchesPhone(input: string, storedPhone: string): boolean {
  const inDigits = input.replace(/\D/g, '');
  const storedDigits = storedPhone.replace(/\D/g, '');
  if (!inDigits || !storedDigits) return false;
  if (inDigits === storedDigits) return true;
  if ((storedDigits.startsWith('51') || storedDigits.startsWith('55')) && inDigits === storedDigits.slice(2)) {
    return true;
  }
  return false;
}
