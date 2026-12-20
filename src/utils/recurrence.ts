import type {
  ActivityRecurrence,
  MonthlyOrdinal,
  RecurrenceFrequency,
  WeekdayIndex,
} from '../types/mia';

// Regla obligatoria IASD: semana de Domingo (0) a Sábado (6)
export const WEEKDAY_SHORT_ES: readonly string[] = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export const WEEKDAY_MED_ES: readonly string[] = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const WEEKDAY_FULL_ES: readonly string[] = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

const SHORT_MONTHS_ES: readonly string[] = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic',
];

export const ORDINAL_OPTIONS: ReadonlyArray<{
  value: MonthlyOrdinal;
  short: string;
  label: string;
}> = [
  { value: 1, short: '1º', label: '1er' },
  { value: 2, short: '2º', label: '2do' },
  { value: 3, short: '3º', label: '3er' },
  { value: 4, short: '4º', label: '4to' },
  { value: -1, short: 'Últ.', label: 'último' },
];

export const MAX_RECURRENCE_OCCURRENCES = 366;

export interface DateRange {
  start: string;
  end: string;
}

export interface RecurrencibleActivity {
  requestedDate: string;
  requestedEndDate?: string;
  approvedDate?: string;
  approvedEndDate?: string;
  status?: string;
  recurrence?: ActivityRecurrence;
}

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10) - 1;
  const day = parseInt(m[3], 10);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function formatUtcIso(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDateLocal(isoDate: string): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  return `${parts.day} ${SHORT_MONTHS_ES[parts.month] || String(parts.month + 1)} ${parts.year}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  const ms = Date.UTC(parts.year, parts.month, parts.day) + days * 86400000;
  return formatUtcIso(ms);
}

function countSpanDays(startIso: string, endIso: string): number {
  const s = parseIsoParts(startIso);
  const e = parseIsoParts(endIso);
  if (!s || !e) return 0;
  const startMs = Date.UTC(s.year, s.month, s.day);
  const endMs = Date.UTC(e.year, e.month, e.day);
  return Math.max(0, Math.round((endMs - startMs) / 86400000));
}

function getEffectiveRangeLocal(activity: RecurrencibleActivity): DateRange {
  const isApproved = activity.status === 'Aprobada' || activity.status === 'Completada';
  const start = (isApproved ? activity.approvedDate : undefined) || activity.requestedDate;
  const rawEnd = isApproved
    ? activity.approvedEndDate ||
      (activity.approvedDate ? start : activity.requestedEndDate) ||
      start
    : activity.requestedEndDate || start;
  const end = rawEnd >= start ? rawEnd : start;
  return { start, end };
}

export function isRecurringActivity(recurrence?: ActivityRecurrence): boolean {
  return Boolean(recurrence && recurrence.frequency !== 'none' && recurrence.untilDate);
}

export function getWeekdayFromIso(iso: string): WeekdayIndex {
  const parts = parseIsoParts(iso);
  if (!parts) return 0;
  return new Date(Date.UTC(parts.year, parts.month, parts.day)).getUTCDay() as WeekdayIndex;
}

export function getOrdinalOfDate(iso: string): MonthlyOrdinal {
  const parts = parseIsoParts(iso);
  if (!parts) return 1;
  const occ = Math.floor((parts.day - 1) / 7) + 1;
  if (occ >= 1 && occ <= 4) return occ as MonthlyOrdinal;
  return -1;
}

export function getDefaultRecurrenceForDate(
  isoDate: string,
  frequency: RecurrenceFrequency,
  existingUntilDate = ''
): ActivityRecurrence {
  const weekday = getWeekdayFromIso(isoDate);
  const ordinal = getOrdinalOfDate(isoDate);
  return {
    frequency,
    weekdays: [weekday],
    monthlyOrdinals: [ordinal],
    untilDate: existingUntilDate,
  };
}

function sortOrdinals(ordinals: MonthlyOrdinal[]): MonthlyOrdinal[] {
  const order: Record<MonthlyOrdinal, number> = { 1: 1, 2: 2, 3: 3, 4: 4, [-1]: 5 };
  return Array.from(new Set(ordinals)).sort((a, b) => order[a] - order[b]);
}

function sortWeekdays(weekdays: WeekdayIndex[]): WeekdayIndex[] {
  return Array.from(new Set(weekdays)).sort((a, b) => a - b);
}

export function expandActivityOccurrences(
  activity: RecurrencibleActivity,
  windowRange?: DateRange
): DateRange[] {
  const base = getEffectiveRangeLocal(activity);
  if (!base.start) return [];

  const fitsWindow = (r: DateRange): boolean =>
    !windowRange || (r.start <= windowRange.end && windowRange.start <= r.end);

  const rec = activity.recurrence;
  if (!isRecurringActivity(rec) || !rec) {
    return fitsWindow(base) ? [base] : [];
  }

  const startParts = parseIsoParts(base.start);
  const untilParts = parseIsoParts(rec.untilDate);
  if (!startParts || !untilParts || rec.untilDate < base.start) {
    return [];
  }

  const spanDays = countSpanDays(base.start, base.end);
  const excluded = new Set(rec.excludedDates || []);
  const startDates: string[] = [];

  if (rec.frequency === 'daily') {
    let cursorMs = Date.UTC(startParts.year, startParts.month, startParts.day);
    const untilMs = Date.UTC(untilParts.year, untilParts.month, untilParts.day);
    while (cursorMs <= untilMs && startDates.length < MAX_RECURRENCE_OCCURRENCES) {
      const iso = formatUtcIso(cursorMs);
      if (!excluded.has(iso)) {
        startDates.push(iso);
      }
      cursorMs += 86400000;
    }
  } else if (rec.frequency === 'weekly') {
    const weekdays = rec.weekdays || [];
    if (weekdays.length === 0) return [];
    const weekdaySet = new Set<number>(weekdays);
    let cursorMs = Date.UTC(startParts.year, startParts.month, startParts.day);
    const untilMs = Date.UTC(untilParts.year, untilParts.month, untilParts.day);
    while (cursorMs <= untilMs && startDates.length < MAX_RECURRENCE_OCCURRENCES) {
      const dow = new Date(cursorMs).getUTCDay();
      if (weekdaySet.has(dow)) {
        const iso = formatUtcIso(cursorMs);
        if (!excluded.has(iso)) {
          startDates.push(iso);
        }
      }
      cursorMs += 86400000;
    }
  } else if (rec.frequency === 'monthly_weekday') {
    const weekdays = sortWeekdays(rec.weekdays || []);
    const ordinals = sortOrdinals(rec.monthlyOrdinals || []);
    if (weekdays.length === 0 || ordinals.length === 0) return [];

    let y = startParts.year;
    let m = startParts.month;
    const endY = untilParts.year;
    const endM = untilParts.month;

    while (
      (y < endY || (y === endY && m <= endM)) &&
      startDates.length < MAX_RECURRENCE_OCCURRENCES
    ) {
      const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const firstDow = new Date(Date.UTC(y, m, 1)).getUTCDay();
      const lastDow = new Date(Date.UTC(y, m, daysInMonth)).getUTCDay();
      const monthCandidates = new Set<string>();

      for (const ord of ordinals) {
        for (const dow of weekdays) {
          let day: number;
          if (ord > 0) {
            day = 1 + ((dow - firstDow + 7) % 7) + (ord - 1) * 7;
            if (day > daysInMonth) continue;
          } else {
            day = daysInMonth - ((lastDow - dow + 7) % 7);
            if (day < 1) continue;
          }
          const iso = toIsoDate(y, m, day);
          if (iso >= base.start && iso <= rec.untilDate && !excluded.has(iso)) {
            monthCandidates.add(iso);
          }
        }
      }

      const sortedMonth = Array.from(monthCandidates).sort();
      for (const iso of sortedMonth) {
        if (startDates.length >= MAX_RECURRENCE_OCCURRENCES) break;
        startDates.push(iso);
      }

      if (m === 11) {
        y += 1;
        m = 0;
      } else {
        m += 1;
      }
    }
  }

  return startDates
    .map((occStart) => ({
      start: occStart,
      end: spanDays > 0 ? addDaysIso(occStart, spanDays) : occStart,
    }))
    .filter(fitsWindow);
}

function joinSpanishList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} y ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

export function formatRecurrenceSummary(recurrence?: ActivityRecurrence): string {
  if (!recurrence || recurrence.frequency === 'none') return '';

  let ruleText = '';
  if (recurrence.frequency === 'daily') {
    ruleText = 'Todos los días';
  } else if (recurrence.frequency === 'weekly') {
    const days = sortWeekdays(recurrence.weekdays || []).map((d) => WEEKDAY_FULL_ES[d]);
    if (days.length === 0) {
      ruleText = 'Semanal (sin días)';
    } else if (days.length === 7) {
      ruleText = 'Todos los días';
    } else {
      ruleText = `Cada ${joinSpanishList(days)}`;
    }
  } else if (recurrence.frequency === 'monthly_weekday') {
    const ordinals = sortOrdinals(recurrence.monthlyOrdinals || []);
    const days = sortWeekdays(recurrence.weekdays || []).map((d) => WEEKDAY_FULL_ES[d]);
    if (ordinals.length === 0 || days.length === 0) {
      ruleText = 'Mensual (incompleto)';
    } else {
      const ordLabels = ordinals.map((o) => {
        const found = ORDINAL_OPTIONS.find((opt) => opt.value === o);
        return found ? found.label : String(o);
      });
      const ordStr = joinSpanishList(ordLabels);
      const capitalized = ordStr.charAt(0).toUpperCase() + ordStr.slice(1);
      ruleText = `${capitalized} ${joinSpanishList(days)} de cada mes`;
    }
  }

  if (recurrence.untilDate) {
    return `${ruleText} · hasta ${formatDisplayDateLocal(recurrence.untilDate)}`;
  }
  return ruleText;
}
