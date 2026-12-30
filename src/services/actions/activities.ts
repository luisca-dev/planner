import type {
  ActivityDoc,
  ActivityRecurrence,
  ActivityStatus,
  DepartmentDoc,
  UserDoc,
} from '../../types/mia';
import { EXTERNAL_SPACE, VIRTUAL_SPACE } from '../../constants/db';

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
  virtualLink?: string;
  strategicPriorityIds: string[];
  requestedBudget: number;
  collaboratorDepartmentIds?: string[];
}

export interface ActivityReviewInput {
  status: ActivityStatus;
  approvedDate?: string;
  approvedEndDate?: string;
  approvedBudget?: number;
  approvalVote?: string;
  mayordomiaNote?: string;
}

export interface ActivitySpacesInput {
  spaces: string[];
  externalLocation?: string;
  virtualLink?: string;
}

export interface ActivityMutationResult {
  docs: ActivityDoc[];
  toastMessage: string;
}

function formatSpacesLabel(
  spacesList: string[],
  externalLocation?: string,
  virtualLink?: string
): string {
  const trimmedExternal = externalLocation?.trim();
  const trimmedVirtual = virtualLink?.trim();
  return spacesList
    .map((s) => {
      if (s === EXTERNAL_SPACE && trimmedExternal) return `${EXTERNAL_SPACE}: ${trimmedExternal}`;
      if (s === VIRTUAL_SPACE && trimmedVirtual) return `${VIRTUAL_SPACE}: ${trimmedVirtual}`;
      return s;
    })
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
  const trimmedVirtualLink = input.spaces.includes(VIRTUAL_SPACE)
    ? input.virtualLink?.trim() || undefined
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
    space: formatSpacesLabel(input.spaces, trimmedExternalLocation, trimmedVirtualLink),
    spaces: input.spaces,
    externalLocation: trimmedExternalLocation,
    virtualLink: trimmedVirtualLink,
    strategicPriorityId: input.strategicPriorityIds[0],
    strategicPriorityIds: input.strategicPriorityIds,
    requestedBudget: input.requestedBudget,
  };
}

function attachBulkRevs(
  docs: ActivityDoc[],
  results: Array<{ ok?: boolean; id?: string; rev?: string } | { error?: boolean | string }>
): ActivityDoc[] {
  return docs.map((doc, idx) => {
    const res = results[idx] as { ok?: boolean; rev?: string } | undefined;
    return res && res.rev ? { ...doc, _rev: res.rev } : doc;
  });
}

function buildCollaboratorDoc(
  organizerDoc: ActivityDoc,
  collabDept: DepartmentDoc,
  createdBy: string,
  now: string,
  idx: number
): ActivityDoc {
  return {
    _id: `act_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'activity',
    departmentId: collabDept._id,
    departmentName: collabDept.name,
    title: organizerDoc.title,
    description: '',
    requestedDate: organizerDoc.requestedDate,
    requestedEndDate: organizerDoc.requestedEndDate,
    recurrence: organizerDoc.recurrence,
    timeSlot: organizerDoc.timeSlot,
    startTime: organizerDoc.startTime,
    endTime: organizerDoc.endTime,
    allDay: organizerDoc.allDay,
    space: organizerDoc.space,
    spaces: organizerDoc.spaces,
    externalLocation: organizerDoc.externalLocation,
    virtualLink: organizerDoc.virtualLink,
    strategicPriorityId: organizerDoc.strategicPriorityId,
    strategicPriorityIds: organizerDoc.strategicPriorityIds,
    requestedBudget: 0,
    status: 'Propuesta',
    jointGroupId: organizerDoc.jointGroupId || organizerDoc._id,
    jointRole: 'collaborator',
    parentActivityId: organizerDoc._id,
    organizerDepartmentId: organizerDoc.departmentId,
    organizerDepartmentName: organizerDoc.departmentName,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
}

export async function proposeActivityDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  currentDepartment: DepartmentDoc,
  departments: DepartmentDoc[],
  input: ActivityFormInput
): Promise<ActivityMutationResult> {
  const now = new Date().toISOString();
  const organizerId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const deptMap = new Map(departments.map((d) => [d._id, d]));
  const collaboratorIds = Array.from(
    new Set(
      (input.collaboratorDepartmentIds || []).filter(
        (id) => id && id !== currentDepartment._id && deptMap.has(id)
      )
    )
  );
  const isJoint = collaboratorIds.length > 0;

  const organizerDoc: ActivityDoc = {
    _id: organizerId,
    type: 'activity',
    departmentId: currentDepartment._id,
    departmentName: currentDepartment.name,
    ...normalizeActivityInput(input),
    status: 'Propuesta',
    ...(isJoint
      ? {
          jointGroupId: organizerId,
          jointRole: 'organizer' as const,
          collaboratorDepartmentIds: collaboratorIds,
        }
      : {}),
    createdBy: currentUser.username,
    createdAt: now,
    updatedAt: now,
  };

  if (isJoint) {
    const collabDocs = collaboratorIds
      .map((id, idx) => {
        const dept = deptMap.get(id);
        return dept ? buildCollaboratorDoc(organizerDoc, dept, currentUser.username, now, idx) : null;
      })
      .filter((d): d is ActivityDoc => d !== null);

    if (collabDocs.length > 0) {
      const docsToWrite = [organizerDoc, ...collabDocs];
      const results = await db.bulkDocs(docsToWrite);
      return {
        docs: attachBulkRevs(docsToWrite, results),
        toastMessage: 'Actividad en conjunto enviada a Mayordomía y departamentos invitados',
      };
    }

    delete organizerDoc.jointGroupId;
    delete organizerDoc.jointRole;
    delete organizerDoc.collaboratorDepartmentIds;
  }

  const res = await db.put(organizerDoc);
  return {
    docs: [{ ...organizerDoc, _rev: res.rev }],
    toastMessage: 'Propuesta enviada a Mayordomía',
  };
}

export async function updateActivityDoc(
  db: PouchDB.Database,
  activityId: string,
  input: ActivityFormInput,
  departments: DepartmentDoc[],
  currentUser: UserDoc | null
): Promise<ActivityMutationResult> {
  const existing = await db.get<ActivityDoc>(activityId);
  const now = new Date().toISOString();

  // Collaborator can update their own participation details (description, budget, schedule & spaces)
  if (existing.jointRole === 'collaborator') {
    const trimmedExternalLocation = input.spaces.includes(EXTERNAL_SPACE)
      ? input.externalLocation?.trim() || undefined
      : undefined;
    const trimmedVirtualLink = input.spaces.includes(VIRTUAL_SPACE)
      ? input.virtualLink?.trim() || undefined
      : undefined;
    const updatedCollab: ActivityDoc = {
      ...existing,
      description: input.description.trim(),
      timeSlot: input.timeSlot,
      startTime: input.allDay ? undefined : input.startTime,
      endTime: input.allDay ? undefined : input.endTime,
      allDay: Boolean(input.allDay),
      space: formatSpacesLabel(input.spaces, trimmedExternalLocation, trimmedVirtualLink),
      spaces: input.spaces,
      externalLocation: trimmedExternalLocation,
      virtualLink: trimmedVirtualLink,
      requestedBudget: input.requestedBudget,
      approvedBudget: undefined,
      status: existing.status === 'Observada' ? 'Propuesta' : existing.status,
      updatedAt: now,
    };
    const res = await db.put(updatedCollab);
    return {
      docs: [{ ...updatedCollab, _rev: res.rev }],
      toastMessage: 'Participación en conjunto actualizada',
    };
  }

  const deptMap = new Map(departments.map((d) => [d._id, d]));
  const nextCollabIds = Array.from(
    new Set(
      (input.collaboratorDepartmentIds || []).filter(
        (id) => id && id !== existing.departmentId && deptMap.has(id)
      )
    )
  );
  const jointGroupId =
    existing.jointGroupId || (nextCollabIds.length > 0 ? existing._id : undefined);
  const jointRole =
    nextCollabIds.length > 0 || existing.jointGroupId ? ('organizer' as const) : undefined;

  const updated: ActivityDoc = {
    ...existing,
    ...normalizeActivityInput(input),
    approvedDate: undefined,
    approvedEndDate: undefined,
    approvedBudget: undefined,
    jointGroupId,
    jointRole,
    collaboratorDepartmentIds: jointGroupId ? nextCollabIds : undefined,
    status: existing.status === 'Observada' ? 'Propuesta' : existing.status,
    updatedAt: now,
  };

  if (!jointGroupId) {
    const res = await db.put(updated);
    return {
      docs: [{ ...updated, _rev: res.rev }],
      toastMessage: 'Propuesta actualizada',
    };
  }

  const allResult = await db.allDocs({ include_docs: true });
  const groupCollabs = allResult.rows
    .map((r) => r.doc as unknown as ActivityDoc | undefined)
    .filter(
      (d): d is ActivityDoc =>
        Boolean(d && d.type === 'activity' && d.jointGroupId === jointGroupId && d._id !== existing._id)
    );

  const nextSet = new Set(nextCollabIds);
  const activeCollabByDept = new Map<string, ActivityDoc>();
  const docsToWrite: ActivityDoc[] = [updated];

  for (const collab of groupCollabs) {
    if (nextSet.has(collab.departmentId)) {
      if (collab.status !== 'Cancelada') {
        activeCollabByDept.set(collab.departmentId, collab);
        if (collab.status !== 'Completada') {
          docsToWrite.push({
            ...collab,
            title: updated.title,
            requestedDate: updated.requestedDate,
            requestedEndDate: updated.requestedEndDate,
            recurrence: updated.recurrence,
            strategicPriorityId: updated.strategicPriorityId,
            strategicPriorityIds: updated.strategicPriorityIds,
            updatedAt: now,
          });
        }
      }
    } else if (collab.status !== 'Cancelada') {
      docsToWrite.push({
        ...collab,
        status: 'Cancelada',
        mayordomiaNote: 'Removido de la actividad en conjunto por el organizador',
        updatedAt: now,
      });
    }
  }

  const actorUsername = currentUser?.username || existing.createdBy;
  nextCollabIds.forEach((collabDeptId, idx) => {
    if (activeCollabByDept.has(collabDeptId)) return;
    const collabDept = deptMap.get(collabDeptId);
    if (!collabDept) return;
    docsToWrite.push(buildCollaboratorDoc(updated, collabDept, actorUsername, now, idx));
  });

  const results = await db.bulkDocs(docsToWrite);
  return {
    docs: attachBulkRevs(docsToWrite, results),
    toastMessage: 'Propuesta actualizada',
  };
}

export async function cancelActivityDoc(
  db: PouchDB.Database,
  activityId: string
): Promise<ActivityMutationResult> {
  const existing = await db.get<ActivityDoc>(activityId);
  const now = new Date().toISOString();

  if (existing.jointRole === 'organizer' && existing.jointGroupId) {
    const allResult = await db.allDocs({ include_docs: true });
    const docsToWrite: ActivityDoc[] = [
      {
        ...existing,
        status: 'Cancelada',
        updatedAt: now,
      },
    ];
    for (const row of allResult.rows) {
      const doc = row.doc as unknown as ActivityDoc | undefined;
      if (
        doc &&
        doc.type === 'activity' &&
        doc.jointGroupId === existing.jointGroupId &&
        doc._id !== existing._id &&
        doc.status !== 'Cancelada'
      ) {
        docsToWrite.push({
          ...doc,
          status: 'Cancelada',
          mayordomiaNote: doc.mayordomiaNote || 'Cancelada por el departamento organizador',
          updatedAt: now,
        });
      }
    }
    const results = await db.bulkDocs(docsToWrite);
    return {
      docs: attachBulkRevs(docsToWrite, results),
      toastMessage: 'Actividad en conjunto cancelada',
    };
  }

  if (existing.jointRole === 'collaborator' && existing.parentActivityId) {
    const docsToWrite: ActivityDoc[] = [
      {
        ...existing,
        status: 'Cancelada',
        updatedAt: now,
      },
    ];
    try {
      const parent = await db.get<ActivityDoc>(existing.parentActivityId);
      if (parent.collaboratorDepartmentIds?.includes(existing.departmentId)) {
        docsToWrite.push({
          ...parent,
          collaboratorDepartmentIds: parent.collaboratorDepartmentIds.filter(
            (id) => id !== existing.departmentId
          ),
          updatedAt: now,
        });
      }
    } catch {
      // Parent might not exist locally
    }
    const results = await db.bulkDocs(docsToWrite);
    return {
      docs: attachBulkRevs(docsToWrite, results),
      toastMessage: 'Participación cancelada',
    };
  }

  const updated: ActivityDoc = {
    ...existing,
    status: 'Cancelada',
    updatedAt: now,
  };
  const res = await db.put(updated);
  return {
    docs: [{ ...updated, _rev: res.rev }],
    toastMessage: 'Actividad cancelada',
  };
}

export async function reviewActivityDoc(
  db: PouchDB.Database,
  activityId: string,
  input: ActivityReviewInput
): Promise<ActivityMutationResult> {
  const existing = await db.get<ActivityDoc>(activityId);
  const now = new Date().toISOString();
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
    updatedAt: now,
  };

  const toastByStatus: Record<ActivityStatus, string> = {
    Aprobada: 'Actividad aprobada',
    Observada: 'Actividad observada',
    Cancelada: 'Actividad rechazada / cancelada',
    Completada: 'Actividad marcada como completada',
    Propuesta: 'Actividad devuelta a propuesta',
  };
  const toastMessage = toastByStatus[input.status] || 'Actividad actualizada';

  if (
    existing.jointRole === 'organizer' &&
    existing.jointGroupId &&
    isApprovedStatus &&
    nextApprovedDate
  ) {
    const allResult = await db.allDocs({ include_docs: true });
    const docsToWrite: ActivityDoc[] = [updated];
    for (const row of allResult.rows) {
      const doc = row.doc as unknown as ActivityDoc | undefined;
      if (
        doc &&
        doc.type === 'activity' &&
        doc.jointGroupId === existing.jointGroupId &&
        doc._id !== existing._id &&
        doc.status !== 'Cancelada'
      ) {
        docsToWrite.push({
          ...doc,
          approvedDate: nextApprovedDate,
          approvedEndDate: nextApprovedEndDate,
          updatedAt: now,
        });
      }
    }
    const results = await db.bulkDocs(docsToWrite);
    return {
      docs: attachBulkRevs(docsToWrite, results),
      toastMessage,
    };
  }

  const res = await db.put(updated);
  return {
    docs: [{ ...updated, _rev: res.rev }],
    toastMessage,
  };
}

export async function updateActivitySpacesDoc(
  db: PouchDB.Database,
  activityId: string,
  input: ActivitySpacesInput
): Promise<ActivityMutationResult> {
  const existing = await db.get<ActivityDoc>(activityId);
  const trimmedExternalLocation = input.spaces.includes(EXTERNAL_SPACE)
    ? input.externalLocation?.trim() || undefined
    : undefined;
  const trimmedVirtualLink = input.spaces.includes(VIRTUAL_SPACE)
    ? input.virtualLink?.trim() || undefined
    : undefined;

  const updated: ActivityDoc = {
    ...existing,
    spaces: input.spaces,
    space: formatSpacesLabel(input.spaces, trimmedExternalLocation, trimmedVirtualLink),
    externalLocation: trimmedExternalLocation,
    virtualLink: trimmedVirtualLink,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return {
    docs: [{ ...updated, _rev: res.rev }],
    toastMessage: 'Ambientes actualizados',
  };
}

export async function updateActivityRecurrenceDoc(
  db: PouchDB.Database,
  activityId: string,
  recurrence: ActivityRecurrence | undefined
): Promise<ActivityMutationResult> {
  const existing = await db.get<ActivityDoc>(activityId);
  const now = new Date().toISOString();
  const nextRecurrence =
    recurrence && recurrence.frequency !== 'none' && recurrence.untilDate
      ? recurrence
      : undefined;

  const updated: ActivityDoc = {
    ...existing,
    recurrence: nextRecurrence,
    ...(nextRecurrence ? { requestedEndDate: undefined, approvedEndDate: undefined } : {}),
    updatedAt: now,
  };
  const toastMessage = nextRecurrence ? 'Frecuencia actualizada' : 'Repetición eliminada';

  if (existing.jointRole === 'organizer' && existing.jointGroupId) {
    const allResult = await db.allDocs({ include_docs: true });
    const docsToWrite: ActivityDoc[] = [updated];
    for (const row of allResult.rows) {
      const doc = row.doc as unknown as ActivityDoc | undefined;
      if (
        doc &&
        doc.type === 'activity' &&
        doc.jointGroupId === existing.jointGroupId &&
        doc._id !== existing._id &&
        doc.status !== 'Cancelada'
      ) {
        docsToWrite.push({
          ...doc,
          recurrence: nextRecurrence,
          ...(nextRecurrence ? { requestedEndDate: undefined, approvedEndDate: undefined } : {}),
          updatedAt: now,
        });
      }
    }
    const results = await db.bulkDocs(docsToWrite);
    return {
      docs: attachBulkRevs(docsToWrite, results),
      toastMessage,
    };
  }

  const res = await db.put(updated);
  return {
    docs: [{ ...updated, _rev: res.rev }],
    toastMessage,
  };
}

export async function unlinkJointActivityMemberDoc(
  db: PouchDB.Database,
  memberActivityId: string
): Promise<ActivityMutationResult> {
  const member = await db.get<ActivityDoc>(memberActivityId);
  if (member.jointRole !== 'collaborator' || !member.jointGroupId) {
    return { docs: [member], toastMessage: 'Solo se pueden desvincular colaboradores' };
  }

  const now = new Date().toISOString();
  const unlinkedMember: ActivityDoc = {
    ...member,
    status: 'Cancelada',
    mayordomiaNote: 'Desvinculado de la actividad en conjunto',
    jointGroupId: undefined,
    jointRole: undefined,
    parentActivityId: undefined,
    organizerDepartmentId: undefined,
    organizerDepartmentName: undefined,
    updatedAt: now,
  };

  const allResult = await db.allDocs({ include_docs: true });
  const groupPeers = allResult.rows
    .map((r) => r.doc as unknown as ActivityDoc | undefined)
    .filter(
      (d): d is ActivityDoc =>
        Boolean(
          d &&
            d.type === 'activity' &&
            d.jointGroupId === member.jointGroupId &&
            d._id !== member._id
        )
    );

  const docsToWrite: ActivityDoc[] = [unlinkedMember];
  const remainingActiveCollabs = groupPeers.filter(
    (d) => d.jointRole === 'collaborator' && d.status !== 'Cancelada'
  );
  const organizer = groupPeers.find((d) => d.jointRole === 'organizer');

  if (organizer) {
    const nextCollabIds = (organizer.collaboratorDepartmentIds || []).filter(
      (id) => id !== member.departmentId
    );
    if (remainingActiveCollabs.length === 0 && nextCollabIds.length === 0) {
      docsToWrite.push({
        ...organizer,
        jointGroupId: undefined,
        jointRole: undefined,
        collaboratorDepartmentIds: undefined,
        updatedAt: now,
      });
    } else {
      docsToWrite.push({
        ...organizer,
        collaboratorDepartmentIds: nextCollabIds,
        updatedAt: now,
      });
    }
  }

  const results = await db.bulkDocs(docsToWrite);
  return {
    docs: attachBulkRevs(docsToWrite, results),
    toastMessage: `${member.departmentName} desvinculado y marcado como Cancelada`,
  };
}

export async function linkJointActivityDoc(
  db: PouchDB.Database,
  baseActivityId: string,
  targetActivityId: string
): Promise<ActivityMutationResult> {
  const base = await db.get<ActivityDoc>(baseActivityId);
  const target = await db.get<ActivityDoc>(targetActivityId);

  let organizer = base;
  if (base.jointRole === 'collaborator' && base.parentActivityId) {
    try {
      organizer = await db.get<ActivityDoc>(base.parentActivityId);
    } catch {
      organizer = base;
    }
  }

  if (target._id === organizer._id) {
    throw new Error('No puedes asociar una actividad consigo misma.');
  }
  if (target.departmentId === organizer.departmentId) {
    throw new Error('Solo puedes asociar actividades de otro departamento.');
  }
  if (target.jointGroupId) {
    throw new Error('Esa actividad ya forma parte de otro evento en conjunto.');
  }

  const now = new Date().toISOString();
  const groupId = organizer.jointGroupId || organizer._id;
  const wasCancelled = target.status === 'Cancelada';
  const nextCollabIds = Array.from(
    new Set([...(organizer.collaboratorDepartmentIds || []), target.departmentId])
  );

  const updatedOrganizer: ActivityDoc = {
    ...organizer,
    jointGroupId: groupId,
    jointRole: 'organizer',
    collaboratorDepartmentIds: nextCollabIds,
    updatedAt: now,
  };

  const updatedTarget: ActivityDoc = {
    ...target,
    status: wasCancelled ? 'Propuesta' : target.status,
    mayordomiaNote:
      wasCancelled && target.mayordomiaNote === 'Desvinculado de la actividad en conjunto'
        ? undefined
        : target.mayordomiaNote,
    jointGroupId: groupId,
    jointRole: 'collaborator',
    parentActivityId: organizer._id,
    organizerDepartmentId: organizer.departmentId,
    organizerDepartmentName: organizer.departmentName,
    updatedAt: now,
  };

  const docsToWrite = [updatedOrganizer, updatedTarget];
  const results = await db.bulkDocs(docsToWrite);
  return {
    docs: attachBulkRevs(docsToWrite, results),
    toastMessage: wasCancelled
      ? `${target.departmentName} reactivado y asociado a la actividad en conjunto`
      : `${target.departmentName} asociado a la actividad en conjunto`,
  };
}

export async function toggleActivityExcludedDateDoc(
  db: PouchDB.Database,
  activityId: string,
  isoDate: string
): Promise<ActivityMutationResult> {
  const existing = await db.get<ActivityDoc>(activityId);
  const rec = existing.recurrence;
  if (!rec || rec.frequency === 'none' || !rec.untilDate) {
    return { docs: [existing], toastMessage: 'La actividad no es recurrente' };
  }

  const now = new Date().toISOString();
  const currentSet = new Set(rec.excludedDates || []);
  const restored = currentSet.has(isoDate);
  if (restored) {
    currentSet.delete(isoDate);
  } else {
    currentSet.add(isoDate);
  }
  const nextExcluded = Array.from(currentSet).sort();
  const nextRecurrence: ActivityRecurrence = {
    ...rec,
    excludedDates: nextExcluded.length > 0 ? nextExcluded : undefined,
  };

  const updated: ActivityDoc = {
    ...existing,
    recurrence: nextRecurrence,
    updatedAt: now,
  };
  const toastMessage = restored
    ? 'Ocurrencia restaurada en la serie'
    : 'Ocurrencia excluida de la serie';

  if (existing.jointRole === 'organizer' && existing.jointGroupId) {
    const allResult = await db.allDocs({ include_docs: true });
    const docsToWrite: ActivityDoc[] = [updated];
    for (const row of allResult.rows) {
      const doc = row.doc as unknown as ActivityDoc | undefined;
      if (
        doc &&
        doc.type === 'activity' &&
        doc.jointGroupId === existing.jointGroupId &&
        doc._id !== existing._id &&
        doc.status !== 'Cancelada' &&
        doc.recurrence
      ) {
        docsToWrite.push({
          ...doc,
          recurrence: {
            ...doc.recurrence,
            excludedDates: nextExcluded.length > 0 ? nextExcluded : undefined,
          },
          updatedAt: now,
        });
      }
    }
    const results = await db.bulkDocs(docsToWrite);
    return {
      docs: attachBulkRevs(docsToWrite, results),
      toastMessage,
    };
  }

  const res = await db.put(updated);
  return {
    docs: [{ ...updated, _rev: res.rev }],
    toastMessage,
  };
}
