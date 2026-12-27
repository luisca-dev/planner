import type {
  ActivityDoc,
  ActivityStatus,
  JointActivityRole,
  WeekdayIndex,
} from '../types/mia';
import { getEffectiveDateRange, normalizeName } from './conflicts';
import {
  WEEKDAY_MED_ES,
  expandActivityOccurrences,
  getWeekdayFromIso,
  isRecurringActivity,
} from './recurrence';

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const MONTH_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Oct',
  'Nov',
  'Dic',
] as const;

export type AnnualPlanStatusFilter = 'active' | 'approved' | 'pending';

export interface AnnualPlanFilters {
  statusFilter: AnnualPlanStatusFilter;
  departmentId: string; // 'all' | '__mine__' | department._id
  space: string; // 'all' | space name
  priorityId: string; // 'all' | strategic priority id
  search: string;
  includeRecurring: boolean;
}

export const DEFAULT_ANNUAL_PLAN_FILTERS: AnnualPlanFilters = {
  statusFilter: 'active',
  departmentId: 'all',
  space: 'all',
  priorityId: 'all',
  search: '',
  includeRecurring: true,
};

export interface JointParticipant {
  activityId: string;
  departmentId: string;
  departmentName: string;
  role: JointActivityRole | 'single';
  status: ActivityStatus;
}

export interface AnnualPlanPunctualEntry {
  key: string; // act.jointGroupId || act._id
  activity: ActivityDoc;
  participants: JointParticipant[];
  displayDate: string; // YYYY-MM-DD clamped to monthStart if started in previous month
  effectiveStart: string;
  effectiveEnd: string;
  continuesFromPrevMonth: boolean;
  continuesToNextMonth: boolean;
  isMultiDay: boolean;
  involvesUserDept: boolean;
}

export interface AnnualPlanDayGroup {
  isoDate: string;
  dayNumber: number;
  weekdayIndex: WeekdayIndex;
  weekdayShort: string; // from WEEKDAY_MED_ES (strictly 0=Dom..6=Sáb)
  isSaturday: boolean; // weekdayIndex === 6
  entries: AnnualPlanPunctualEntry[];
}

export interface AnnualPlanRecurringEntry {
  key: string; // act.jointGroupId || act._id
  activity: ActivityDoc;
  participants: JointParticipant[];
  monthOccurrenceDates: string[]; // sorted YYYY-MM-DD occurrence start dates overlapping this month
  totalYearOccurrences: number;
  involvesUserDept: boolean;
}

export interface AnnualPlanMonthBucket {
  monthIndex: number; // 0..11
  monthKey: string; // '01'..'12'
  monthName: string;
  monthShort: string;
  dayGroups: AnnualPlanDayGroup[];
  recurringEntries: AnnualPlanRecurringEntry[];
  punctualCount: number;
  recurringCount: number;
  totalCount: number; // punctualCount + recurringCount
}

export interface AnnualPlanSummary {
  months: AnnualPlanMonthBucket[];
  totalUniqueActivities: number;
  totalDepartmentsRepresented: number;
  totalRecurringSeries: number;
  departmentActivityCounts: Map<string, number>;
}

export function getActivityPriorityIds(
  act: Pick<ActivityDoc, 'strategicPriorityId' | 'strategicPriorityIds'>
): string[] {
  if (act.strategicPriorityIds && act.strategicPriorityIds.length > 0) {
    return act.strategicPriorityIds;
  }
  return act.strategicPriorityId ? [act.strategicPriorityId] : [];
}

export function getActivitySpacesList(
  act: Pick<ActivityDoc, 'space' | 'spaces'>
): string[] {
  if (act.spaces && act.spaces.length > 0) {
    return act.spaces;
  }
  return (act.space || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function matchesAnnualPlanStatus(
  status: ActivityStatus,
  filter: AnnualPlanStatusFilter
): boolean {
  if (status === 'Cancelada') return false;
  if (filter === 'approved') {
    return status === 'Aprobada' || status === 'Completada';
  }
  if (filter === 'pending') {
    return status === 'Propuesta' || status === 'Observada';
  }
  return true;
}

function extractYear(iso?: string): number | null {
  if (!iso) return null;
  const match = /^(\d{4})-/.exec(iso);
  if (!match) return null;
  const y = parseInt(match[1], 10);
  return Number.isFinite(y) ? y : null;
}

export function getAvailablePlanYears(
  activities: ActivityDoc[],
  defaultYear: number
): number[] {
  const years = new Set<number>([defaultYear]);
  for (const act of activities) {
    if (act.status === 'Cancelada') continue;
    const range = getEffectiveDateRange(act);
    const startYear = extractYear(range.start);
    const endYear = extractYear(range.end);
    const untilYear = extractYear(act.recurrence?.untilDate);
    if (startYear !== null) years.add(startYear);
    if (endYear !== null) years.add(endYear);
    if (untilYear !== null) years.add(untilYear);
    if (startYear !== null && endYear !== null && endYear > startYear && endYear - startYear <= 10) {
      for (let y = startYear; y <= endYear; y++) years.add(y);
    }
    if (startYear !== null && untilYear !== null && untilYear > startYear && untilYear - startYear <= 10) {
      for (let y = startYear; y <= untilYear; y++) years.add(y);
    }
  }
  return Array.from(years).sort((a, b) => a - b);
}

export function buildJointGroupsMap(
  activities: ActivityDoc[]
): Map<string, ActivityDoc[]> {
  const map = new Map<string, ActivityDoc[]>();
  for (const act of activities) {
    if (act.status === 'Cancelada' || !act.jointGroupId) continue;
    const list = map.get(act.jointGroupId) || [];
    list.push(act);
    map.set(act.jointGroupId, list);
  }
  for (const [gid, list] of map.entries()) {
    list.sort((a, b) => {
      if (a.jointRole === 'organizer' && b.jointRole !== 'organizer') return -1;
      if (b.jointRole === 'organizer' && a.jointRole !== 'organizer') return 1;
      return a.departmentName.localeCompare(b.departmentName, 'es');
    });
    map.set(gid, list);
  }
  return map;
}

function buildParticipants(
  act: ActivityDoc,
  jointGroupsById: Map<string, ActivityDoc[]>
): JointParticipant[] {
  if (act.jointGroupId) {
    const members = jointGroupsById.get(act.jointGroupId) || [];
    if (members.length > 0) {
      return members.map((m) => ({
        activityId: m._id,
        departmentId: m.departmentId,
        departmentName: m.departmentName,
        role: m.jointRole || 'collaborator',
        status: m.status,
      }));
    }
  }
  return [
    {
      activityId: act._id,
      departmentId: act.departmentId,
      departmentName: act.departmentName,
      role: 'single',
      status: act.status,
    },
  ];
}

function getMonthBounds(year: number, monthIndex: number): {
  monthKey: string;
  monthStart: string;
  monthEnd: string;
} {
  const monthKey = String(monthIndex + 1).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return {
    monthKey,
    monthStart: `${year}-${monthKey}-01`,
    monthEnd: `${year}-${monthKey}-${String(lastDay).padStart(2, '0')}`,
  };
}

function normalizeStartTime(startTime?: string): string {
  if (!startTime) return '';
  return startTime.trim().padStart(5, '0');
}

function comparePunctualEntries(
  a: AnnualPlanPunctualEntry,
  b: AnnualPlanPunctualEntry
): number {
  const aAllDay = Boolean(a.activity.allDay || !a.activity.startTime);
  const bAllDay = Boolean(b.activity.allDay || !b.activity.startTime);
  if (aAllDay !== bAllDay) return aAllDay ? -1 : 1;
  if (!aAllDay && !bAllDay) {
    const timeCmp = normalizeStartTime(a.activity.startTime).localeCompare(
      normalizeStartTime(b.activity.startTime)
    );
    if (timeCmp !== 0) return timeCmp;
  }
  return a.activity.title.localeCompare(b.activity.title, 'es');
}

export function summarizeChurchAnnualPlan(
  activities: ActivityDoc[],
  year: number
): { totalActivities: number; totalDepartments: number } {
  const yearWindow = { start: `${year}-01-01`, end: `${year}-12-31` };
  const uniqueKeys = new Set<string>();
  const deptIds = new Set<string>();

  for (const act of activities) {
    if (act.status === 'Cancelada') continue;
    if (expandActivityOccurrences(act, yearWindow).length === 0) continue;
    uniqueKeys.add(act.jointGroupId || act._id);
    deptIds.add(act.departmentId);
  }

  return {
    totalActivities: uniqueKeys.size,
    totalDepartments: deptIds.size,
  };
}

export function buildAnnualPlanMonths(params: {
  activities: ActivityDoc[];
  year: number;
  filters: AnnualPlanFilters;
  userDepartmentIds: Set<string>;
}): AnnualPlanSummary {
  const { activities, year, filters, userDepartmentIds } = params;
  const yearWindow = { start: `${year}-01-01`, end: `${year}-12-31` };
  const jointGroupsById = buildJointGroupsMap(activities);

  // Count unique activities per department for the selected year and status filter
  // (ignoring departmentId/space/priority/search so the department picker shows full counts).
  const deptEventSets = new Map<string, Set<string>>();
  for (const act of activities) {
    if (!matchesAnnualPlanStatus(act.status, filters.statusFilter)) continue;
    if (expandActivityOccurrences(act, yearWindow).length === 0) continue;
    const key = act.jointGroupId || act._id;
    let set = deptEventSets.get(act.departmentId);
    if (!set) {
      set = new Set<string>();
      deptEventSets.set(act.departmentId, set);
    }
    set.add(key);
  }
  const departmentActivityCounts = new Map<string, number>();
  for (const [deptId, set] of deptEventSets.entries()) {
    departmentActivityCounts.set(deptId, set.size);
  }

  // Deduplicate activities that match structured filters, preferring organizer doc.
  const matchedByGroupKey = new Map<string, ActivityDoc>();
  for (const act of activities) {
    if (!matchesAnnualPlanStatus(act.status, filters.statusFilter)) continue;
    if (!filters.includeRecurring && isRecurringActivity(act.recurrence)) continue;

    if (filters.departmentId === '__mine__') {
      if (!userDepartmentIds.has(act.departmentId)) continue;
    } else if (filters.departmentId !== 'all') {
      if (act.departmentId !== filters.departmentId) continue;
    }

    if (filters.space !== 'all') {
      const actSpaces = getActivitySpacesList(act);
      if (
        !actSpaces.some(
          (s) => s === filters.space || s.includes(filters.space)
        )
      ) {
        continue;
      }
    }

    if (filters.priorityId !== 'all') {
      const prioIds = getActivityPriorityIds(act);
      if (!prioIds.includes(filters.priorityId)) continue;
    }

    const groupKey = act.jointGroupId || act._id;
    const existing = matchedByGroupKey.get(groupKey);
    if (!existing || act.jointRole === 'organizer') {
      matchedByGroupKey.set(groupKey, act);
    }
  }

  const searchQuery = normalizeName(filters.search);

  // Build initial 12 empty month buckets.
  const monthDayMaps: Array<Map<string, AnnualPlanPunctualEntry[]>> = Array.from(
    { length: 12 },
    () => new Map()
  );
  const monthRecurringLists: Array<AnnualPlanRecurringEntry[]> = Array.from(
    { length: 12 },
    () => []
  );

  let totalUniqueActivities = 0;
  let totalRecurringSeries = 0;
  const representedDeptIds = new Set<string>();

  for (const [groupKey, act] of matchedByGroupKey.entries()) {
    const participants = buildParticipants(act, jointGroupsById);

    if (searchQuery) {
      const searchableFields = [
        act.title,
        act.description || '',
        act.space || '',
        act.externalLocation || '',
        act.departmentName,
        ...participants.map((p) => p.departmentName),
      ];
      const matchesSearch = searchableFields.some((field) =>
        normalizeName(field).includes(searchQuery)
      );
      if (!matchesSearch) continue;
    }

    const yearOccurrences = expandActivityOccurrences(act, yearWindow);
    if (yearOccurrences.length === 0) continue;

    const involvesUserDept =
      userDepartmentIds.has(act.departmentId) ||
      participants.some((p) => userDepartmentIds.has(p.departmentId));

    const isRec = isRecurringActivity(act.recurrence);
    totalUniqueActivities += 1;
    if (isRec) totalRecurringSeries += 1;
    for (const p of participants) {
      representedDeptIds.add(p.departmentId);
    }

    for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
      const { monthStart, monthEnd } = getMonthBounds(year, monthIndex);
      const matchingOccurrences = yearOccurrences.filter(
        (occ) => occ.start <= monthEnd && monthStart <= occ.end
      );
      if (matchingOccurrences.length === 0) continue;

      if (isRec) {
        const monthOccurrenceDates = Array.from(
          new Set(
            matchingOccurrences.map((occ) =>
              occ.start < monthStart ? monthStart : occ.start
            )
          )
        ).sort();
        monthRecurringLists[monthIndex].push({
          key: groupKey,
          activity: act,
          participants,
          monthOccurrenceDates,
          totalYearOccurrences: yearOccurrences.length,
          involvesUserDept,
        });
      } else {
        const occ = matchingOccurrences[0];
        const continuesFromPrevMonth = occ.start < monthStart;
        const continuesToNextMonth = occ.end > monthEnd;
        const displayDate = continuesFromPrevMonth ? monthStart : occ.start;
        const entry: AnnualPlanPunctualEntry = {
          key: groupKey,
          activity: act,
          participants,
          displayDate,
          effectiveStart: occ.start,
          effectiveEnd: occ.end,
          continuesFromPrevMonth,
          continuesToNextMonth,
          isMultiDay: occ.end > occ.start,
          involvesUserDept,
        };
        const dayMap = monthDayMaps[monthIndex];
        const list = dayMap.get(displayDate) || [];
        list.push(entry);
        dayMap.set(displayDate, list);
      }
    }
  }

  const months: AnnualPlanMonthBucket[] = Array.from({ length: 12 }, (_, monthIndex) => {
    const { monthKey } = getMonthBounds(year, monthIndex);
    const dayMap = monthDayMaps[monthIndex];
    const dayGroups: AnnualPlanDayGroup[] = Array.from(dayMap.entries())
      .sort(([isoA], [isoB]) => isoA.localeCompare(isoB))
      .map(([isoDate, entries]) => {
        const dayNumber = parseInt(isoDate.slice(8, 10), 10);
        const weekdayIndex = getWeekdayFromIso(isoDate);
        return {
          isoDate,
          dayNumber,
          weekdayIndex,
          weekdayShort: WEEKDAY_MED_ES[weekdayIndex] || '',
          isSaturday: weekdayIndex === 6,
          entries: entries.sort(comparePunctualEntries),
        };
      });

    const recurringEntries = monthRecurringLists[monthIndex].sort((a, b) => {
      const firstA = a.monthOccurrenceDates[0] || '';
      const firstB = b.monthOccurrenceDates[0] || '';
      const dateCmp = firstA.localeCompare(firstB);
      if (dateCmp !== 0) return dateCmp;
      return a.activity.title.localeCompare(b.activity.title, 'es');
    });

    const punctualCount = dayGroups.reduce((sum, dg) => sum + dg.entries.length, 0);
    const recurringCount = recurringEntries.length;

    return {
      monthIndex,
      monthKey,
      monthName: MONTH_NAMES_ES[monthIndex],
      monthShort: MONTH_SHORT_ES[monthIndex],
      dayGroups,
      recurringEntries,
      punctualCount,
      recurringCount,
      totalCount: punctualCount + recurringCount,
    };
  });

  return {
    months,
    totalUniqueActivities,
    totalDepartmentsRepresented: representedDeptIds.size,
    totalRecurringSeries,
    departmentActivityCounts,
  };
}
