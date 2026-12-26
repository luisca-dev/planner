import type {
  AcquisitionDoc,
  ActionUnitsDoc,
  ActivityDoc,
  DepartmentDoc,
  InventoryItemDoc,
  InventoryLoanDoc,
  SpacesDoc,
  SpiritualReminderDoc,
  StrategicPrioritiesDoc,
  StrategicPriority,
  TeamMemberDoc,
  TeamRolesDoc,
  UserDoc,
} from '../types/mia';
import {
  ACTION_UNITS_DOC_ID,
  SPACES_DOC_ID,
  STRATEGIC_PRIORITIES_DOC_ID,
  TEAM_ROLES_DOC_ID,
} from '../constants/db';

export interface MiaDocsState {
  users: UserDoc[];
  departments: DepartmentDoc[];
  activities: ActivityDoc[];
  teamMembers: TeamMemberDoc[];
  inventoryItems: InventoryItemDoc[];
  inventoryLoans: InventoryLoanDoc[];
  acquisitions: AcquisitionDoc[];
  spiritualReminders: SpiritualReminderDoc[];
  actionUnits: string[];
  spaces: string[];
  strategicPriorities: StrategicPriority[];
  teamRoles: string[];
}

export const EMPTY_DOCS_STATE: MiaDocsState = {
  users: [],
  departments: [],
  activities: [],
  teamMembers: [],
  inventoryItems: [],
  inventoryLoans: [],
  acquisitions: [],
  spiritualReminders: [],
  actionUnits: [],
  spaces: [],
  strategicPriorities: [],
  teamRoles: [],
};

export type DocChangeEvent = {
  id: string;
  deleted?: boolean;
  doc?: Record<string, unknown>;
};

const compareActivities = (a: ActivityDoc, b: ActivityDoc): number =>
  (a.approvedDate || a.requestedDate).localeCompare(b.approvedDate || b.requestedDate);

const compareAcquisitions = (a: AcquisitionDoc, b: AcquisitionDoc): number =>
  (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);

const compareInventoryItems = (a: InventoryItemDoc, b: InventoryItemDoc): number =>
  a.name.localeCompare(b.name, 'es');

const compareInventoryLoans = (a: InventoryLoanDoc, b: InventoryLoanDoc): number => {
  if (a.status !== b.status) {
    return a.status === 'En préstamo' ? -1 : 1;
  }
  const dateCmp = (b.checkoutDate || '').localeCompare(a.checkoutDate || '');
  if (dateCmp !== 0) return dateCmp;
  return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
};

function normalizeActivityDoc(raw: Record<string, unknown>): ActivityDoc {
  const act = raw as unknown as ActivityDoc;
  if ((act.status as string) === 'Postergada') {
    return { ...act, status: 'Observada' };
  }
  return act;
}

export function partitionAllDocs(rawDocs: Record<string, unknown>[]): MiaDocsState {
  const docs = rawDocs.filter(
    (d) => d && typeof d._id === 'string' && !d._id.startsWith('_design')
  );

  const users: UserDoc[] = [];
  const departments: DepartmentDoc[] = [];
  const activities: ActivityDoc[] = [];
  const teamMembers: TeamMemberDoc[] = [];
  const inventoryItems: InventoryItemDoc[] = [];
  const inventoryLoans: InventoryLoanDoc[] = [];
  const acquisitions: AcquisitionDoc[] = [];
  const spiritualReminders: SpiritualReminderDoc[] = [];
  let actionUnits: string[] | null = null;
  let spaces: string[] | null = null;
  let strategicPriorities: StrategicPriority[] | null = null;
  let teamRoles: string[] | null = null;

  for (const d of docs) {
    if (d.type === 'user') {
      users.push(d as unknown as UserDoc);
    } else if (d.type === 'department') {
      departments.push(d as unknown as DepartmentDoc);
    } else if (d.type === 'activity') {
      activities.push(normalizeActivityDoc(d));
    } else if (d.type === 'team_member') {
      teamMembers.push(d as unknown as TeamMemberDoc);
    } else if (d.type === 'inventory_item') {
      inventoryItems.push(d as unknown as InventoryItemDoc);
    } else if (d.type === 'inventory_loan') {
      inventoryLoans.push(d as unknown as InventoryLoanDoc);
    } else if (d.type === 'acquisition') {
      acquisitions.push(d as unknown as AcquisitionDoc);
    } else if (d.type === 'spiritual_reminder') {
      const rem = d as unknown as SpiritualReminderDoc;
      if (rem.active !== false) spiritualReminders.push(rem);
    } else if (d._id === ACTION_UNITS_DOC_ID || d.type === 'action_units') {
      const unitsDoc = d as unknown as ActionUnitsDoc;
      if (Array.isArray(unitsDoc.units) && unitsDoc.units.length > 0) {
        actionUnits = unitsDoc.units;
      }
    } else if (d._id === SPACES_DOC_ID || d.type === 'spaces') {
      const spacesDoc = d as unknown as SpacesDoc;
      if (Array.isArray(spacesDoc.spaces) && spacesDoc.spaces.length > 0) {
        spaces = spacesDoc.spaces;
      }
    } else if (d._id === STRATEGIC_PRIORITIES_DOC_ID || d.type === 'strategic_priorities') {
      const prioDoc = d as unknown as StrategicPrioritiesDoc;
      if (Array.isArray(prioDoc.priorities) && prioDoc.priorities.length > 0) {
        strategicPriorities = prioDoc.priorities;
      }
    } else if (d._id === TEAM_ROLES_DOC_ID || d.type === 'team_roles') {
      const rolesDoc = d as unknown as TeamRolesDoc;
      if (Array.isArray(rolesDoc.roles) && rolesDoc.roles.length > 0) {
        teamRoles = rolesDoc.roles;
      }
    }
  }

  activities.sort(compareActivities);
  inventoryItems.sort(compareInventoryItems);
  inventoryLoans.sort(compareInventoryLoans);
  acquisitions.sort(compareAcquisitions);

  return {
    users,
    departments,
    activities,
    teamMembers,
    inventoryItems,
    inventoryLoans,
    acquisitions,
    spiritualReminders,
    actionUnits: actionUnits ?? [],
    spaces: spaces ?? [],
    strategicPriorities: strategicPriorities ?? [],
    teamRoles: teamRoles ?? [],
  };
}

function upsertById<T extends { _id: string; _rev?: string }>(
  list: T[],
  next: T,
  sortFn?: (a: T, b: T) => number
): T[] | null {
  const idx = list.findIndex((item) => item._id === next._id);
  if (idx !== -1) {
    const existing = list[idx];
    if (existing._rev && next._rev && existing._rev === next._rev) {
      return null;
    }
    const updated = [...list];
    updated[idx] = next;
    if (sortFn) updated.sort(sortFn);
    return updated;
  }
  const appended = [...list, next];
  if (sortFn) appended.sort(sortFn);
  return appended;
}

function removeById<T extends { _id: string }>(list: T[], id: string): T[] | null {
  const idx = list.findIndex((item) => item._id === id);
  if (idx === -1) return null;
  return list.filter((item) => item._id !== id);
}

export function applyDocChange(prev: MiaDocsState, change: DocChangeEvent): MiaDocsState {
  if (!change.id || change.id.startsWith('_design')) return prev;

  if (change.deleted) {
    if (change.id === ACTION_UNITS_DOC_ID) {
      return prev.actionUnits.length > 0 ? { ...prev, actionUnits: [] } : prev;
    }
    if (change.id === SPACES_DOC_ID) {
      return prev.spaces.length > 0 ? { ...prev, spaces: [] } : prev;
    }
    if (change.id === STRATEGIC_PRIORITIES_DOC_ID) {
      return prev.strategicPriorities.length > 0 ? { ...prev, strategicPriorities: [] } : prev;
    }
    if (change.id === TEAM_ROLES_DOC_ID) {
      return prev.teamRoles.length > 0 ? { ...prev, teamRoles: [] } : prev;
    }

    const nextUsers = removeById(prev.users, change.id);
    if (nextUsers) return { ...prev, users: nextUsers };

    const nextDepts = removeById(prev.departments, change.id);
    if (nextDepts) return { ...prev, departments: nextDepts };

    const nextActs = removeById(prev.activities, change.id);
    if (nextActs) return { ...prev, activities: nextActs };

    const nextTeam = removeById(prev.teamMembers, change.id);
    if (nextTeam) return { ...prev, teamMembers: nextTeam };

    const nextInvItems = removeById(prev.inventoryItems, change.id);
    if (nextInvItems) return { ...prev, inventoryItems: nextInvItems };

    const nextInvLoans = removeById(prev.inventoryLoans, change.id);
    if (nextInvLoans) return { ...prev, inventoryLoans: nextInvLoans };

    const nextAcqs = removeById(prev.acquisitions, change.id);
    if (nextAcqs) return { ...prev, acquisitions: nextAcqs };

    const nextRems = removeById(prev.spiritualReminders, change.id);
    if (nextRems) return { ...prev, spiritualReminders: nextRems };

    return prev;
  }

  const d = change.doc;
  if (!d) return prev;

  if (d.type === 'user') {
    const next = upsertById(prev.users, d as unknown as UserDoc);
    return next ? { ...prev, users: next } : prev;
  }
  if (d.type === 'department') {
    const next = upsertById(prev.departments, d as unknown as DepartmentDoc);
    return next ? { ...prev, departments: next } : prev;
  }
  if (d.type === 'activity') {
    const next = upsertById(prev.activities, normalizeActivityDoc(d), compareActivities);
    return next ? { ...prev, activities: next } : prev;
  }
  if (d.type === 'team_member') {
    const next = upsertById(prev.teamMembers, d as unknown as TeamMemberDoc);
    return next ? { ...prev, teamMembers: next } : prev;
  }
  if (d.type === 'inventory_item') {
    const next = upsertById(
      prev.inventoryItems,
      d as unknown as InventoryItemDoc,
      compareInventoryItems
    );
    return next ? { ...prev, inventoryItems: next } : prev;
  }
  if (d.type === 'inventory_loan') {
    const next = upsertById(
      prev.inventoryLoans,
      d as unknown as InventoryLoanDoc,
      compareInventoryLoans
    );
    return next ? { ...prev, inventoryLoans: next } : prev;
  }
  if (d.type === 'acquisition') {
    const next = upsertById(prev.acquisitions, d as unknown as AcquisitionDoc, compareAcquisitions);
    return next ? { ...prev, acquisitions: next } : prev;
  }
  if (d.type === 'spiritual_reminder') {
    const rem = d as unknown as SpiritualReminderDoc;
    if (rem.active === false) {
      const removed = removeById(prev.spiritualReminders, rem._id);
      return removed ? { ...prev, spiritualReminders: removed } : prev;
    }
    const next = upsertById(prev.spiritualReminders, rem);
    return next ? { ...prev, spiritualReminders: next } : prev;
  }

  if (d._id === ACTION_UNITS_DOC_ID || d.type === 'action_units') {
    const unitsDoc = d as unknown as ActionUnitsDoc;
    if (Array.isArray(unitsDoc.units) && unitsDoc.units.length > 0) {
      return unitsDoc.units === prev.actionUnits ? prev : { ...prev, actionUnits: unitsDoc.units };
    }
    return prev;
  }
  if (d._id === SPACES_DOC_ID || d.type === 'spaces') {
    const spacesDoc = d as unknown as SpacesDoc;
    if (Array.isArray(spacesDoc.spaces) && spacesDoc.spaces.length > 0) {
      return spacesDoc.spaces === prev.spaces ? prev : { ...prev, spaces: spacesDoc.spaces };
    }
    return prev;
  }
  if (d._id === STRATEGIC_PRIORITIES_DOC_ID || d.type === 'strategic_priorities') {
    const prioDoc = d as unknown as StrategicPrioritiesDoc;
    if (Array.isArray(prioDoc.priorities) && prioDoc.priorities.length > 0) {
      return prioDoc.priorities === prev.strategicPriorities
        ? prev
        : { ...prev, strategicPriorities: prioDoc.priorities };
    }
    return prev;
  }
  if (d._id === TEAM_ROLES_DOC_ID || d.type === 'team_roles') {
    const rolesDoc = d as unknown as TeamRolesDoc;
    if (Array.isArray(rolesDoc.roles) && rolesDoc.roles.length > 0) {
      return rolesDoc.roles === prev.teamRoles ? prev : { ...prev, teamRoles: rolesDoc.roles };
    }
    return prev;
  }

  return prev;
}

export function applyDocChanges(prev: MiaDocsState, changes: DocChangeEvent[]): MiaDocsState {
  return changes.reduce(applyDocChange, prev);
}
