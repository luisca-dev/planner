import type {
  ActivityDoc,
  ActivityRecurrence,
  ActivityStatus,
  DepartmentDoc,
  UserDoc,
} from '../../types/mia';
import { EXTERNAL_SPACE } from '../../constants/db';

export interface ActivityFormInput {
  title: string;
  description: string;
  requestedDate: string;
  requestedEndDate?: string;
  recurrence?: ActivityRecurrence;
  timeSlot: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  spaces: string[];
  externalLocation?: string;
  strategicPriorityIds: string[];
  requestedBudget: number;
}

export interface ActivityReviewInput {
  status: ActivityStatus;
  approvedDate?: string;
  approvedEndDate?: string;
  approvedBudget?: number;
  approvalVote?: string;
  mayordomiaNote?: string;
}

function formatSpacesLabel(spacesList: string[], externalLocation?: string): string {
  const trimmed = externalLocation?.trim();
  return spacesList
    .map((s) => (s === EXTERNAL_SPACE && trimmed ? `${EXTERNAL_SPACE}: ${trimmed}` : s))
    .join(', ');
}

function normalizeActivityInput(input: ActivityFormInput) {
  const normalizedRecurrence =
    input.recurrence && input.recurrence.frequency !== 'none'
      ? input.recurrence
      : undefined;
  const endDate =
    !normalizedRecurrence &&
    input.requestedEndDate &&
    input.requestedEndDate > input.requestedDate
      ? input.requestedEndDate
      : undefined;
  const trimmedExternalLocation = input.spaces.includes(EXTERNAL_SPACE)
    ? input.externalLocation?.trim() || undefined
    : undefined;

  return {
    title: input.title.trim(),
    description: input.description.trim(),
    requestedDate: input.requestedDate,
    requestedEndDate: endDate,
    recurrence: normalizedRecurrence,
    timeSlot: input.timeSlot,
    startTime: input.allDay ? undefined : input.startTime,
    endTime: input.allDay ? undefined : input.endTime,
    allDay: Boolean(input.allDay),
    space: formatSpacesLabel(input.spaces, trimmedExternalLocation),
    spaces: input.spaces,
    externalLocation: trimmedExternalLocation,
    strategicPriorityId: input.strategicPriorityIds[0],
    strategicPriorityIds: input.strategicPriorityIds,
    requestedBudget: input.requestedBudget,
  };
}

export async function proposeActivityDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  currentDepartment: DepartmentDoc,
  input: ActivityFormInput
): Promise<ActivityDoc> {
  const now = new Date().toISOString();
  const doc: ActivityDoc = {
    _id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'activity',
    departmentId: currentDepartment._id,
    departmentName: currentDepartment.name,
    ...normalizeActivityInput(input),
    status: 'Propuesta',
    createdBy: currentUser.username,
    createdAt: now,
    updatedAt: now,
  };
  const res = await db.put(doc);
  return { ...doc, _rev: res.rev };
}

export async function updateActivityDoc(
  db: PouchDB.Database,
  activityId: string,
  input: ActivityFormInput
): Promise<ActivityDoc> {
  const existing = await db.get<ActivityDoc>(activityId);
  const updated: ActivityDoc = {
    ...existing,
    ...normalizeActivityInput(input),
    approvedDate: undefined,
    approvedEndDate: undefined,
    approvedBudget: undefined,
    status: existing.status === 'Observada' ? 'Propuesta' : existing.status,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}

export async function cancelActivityDoc(
  db: PouchDB.Database,
  activityId: string
): Promise<ActivityDoc> {
  const existing = await db.get<ActivityDoc>(activityId);
  const updated: ActivityDoc = {
    ...existing,
    status: 'Cancelada',
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}

export async function reviewActivityDoc(
  db: PouchDB.Database,
  activityId: string,
  input: ActivityReviewInput
): Promise<{ doc: ActivityDoc; toastMessage: string }> {
  const existing = await db.get<ActivityDoc>(activityId);
  const isApprovedStatus = input.status === 'Aprobada' || input.status === 'Completada';
  const isRecurring = Boolean(existing.recurrence && existing.recurrence.frequency !== 'none');
  const nextApprovedDate = isApprovedStatus
    ? (input.approvedDate ?? existing.approvedDate ?? existing.requestedDate)
    : undefined;
  const nextApprovedEndDate =
    isApprovedStatus &&
    !isRecurring &&
    nextApprovedDate &&
    input.approvedEndDate &&
    input.approvedEndDate > nextApprovedDate
      ? input.approvedEndDate
      : undefined;
  const nextApprovedBudget = isApprovedStatus
    ? typeof input.approvedBudget === 'number' && !Number.isNaN(input.approvedBudget)
      ? Math.max(0, input.approvedBudget)
      : existing.approvedBudget
    : undefined;
  const note = input.mayordomiaNote?.trim();
  const vote = input.approvalVote?.trim();

  const updated: ActivityDoc = {
    ...existing,
    status: input.status,
    approvedDate: nextApprovedDate,
    approvedEndDate: nextApprovedEndDate,
    approvedBudget: nextApprovedBudget,
    approvalVote: input.status === 'Aprobada' ? vote || undefined : vote || existing.approvalVote,
    mayordomiaNote: note ? note : undefined,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);

  const toastByStatus: Record<ActivityStatus, string> = {
    Aprobada: 'Actividad aprobada',
    Observada: 'Actividad observada',
    Cancelada: 'Actividad rechazada / cancelada',
    Completada: 'Actividad marcada como completada',
    Propuesta: 'Actividad devuelta a propuesta',
  };

  return {
    doc: { ...updated, _rev: res.rev },
    toastMessage: toastByStatus[input.status] || 'Actividad actualizada',
  };
}
