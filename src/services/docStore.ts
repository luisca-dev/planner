import type {
  AcquisitionDoc,
  ActionUnitsDoc,
  ActivityDoc,
  DepartmentDoc,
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
  acquisitions: [],
  spiritualReminders: [],
  actionUnits: [],
  spaces: [],
  strategicPriorities: [],
  teamRoles: [],
};

const compareActivities = (a: ActivityDoc, b: ActivityDoc): number =>
  (a.approvedDate || a.requestedDate).localeCompare(b.approvedDate || b.requestedDate);

const compareAcquisitions = (a: AcquisitionDoc, b: AcquisitionDoc): number =>
  (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);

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
  acquisitions.sort(compareAcquisitions);

  return {
    users,
    departments,
    activities,
    teamMembers,
    acquisitions,
    spiritualReminders,
    actionUnits: actionUnits ?? [],
    spaces: spaces ?? [],
    strategicPriorities: strategicPriorities ?? [],
    teamRoles: teamRoles ?? [],
  };
}
