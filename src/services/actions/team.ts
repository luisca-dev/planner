import type {
  DepartmentDoc,
  TeamMemberDoc,
  TeamMemberStatus,
  ToastMessage,
  UserDoc,
} from '../../types/mia';

export interface TeamMemberFormInput {
  fullName: string;
  dni?: string;
  phone?: string;
  address?: string;
  profession?: string;
  roleTitle: string;
  roleDetail?: string;
}

export async function proposeTeamMemberDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  currentDepartment: DepartmentDoc,
  input: TeamMemberFormInput
): Promise<TeamMemberDoc> {
  const now = new Date().toISOString();
  const doc: TeamMemberDoc = {
    _id: `team_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'team_member',
    departmentId: currentDepartment._id,
    fullName: input.fullName.trim(),
    dni: input.dni?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    address: input.address?.trim() || undefined,
    profession: input.profession?.trim() || undefined,
    roleTitle: input.roleTitle.trim(),
    roleDetail: input.roleDetail?.trim() || undefined,
    status: 'Propuesto',
    proposedBy: currentUser.username,
    createdAt: now,
    updatedAt: now,
  };
  const res = await db.put(doc);
  return { ...doc, _rev: res.rev };
}

export async function updateTeamMemberDoc(
  db: PouchDB.Database,
  memberId: string,
  input: TeamMemberFormInput
): Promise<TeamMemberDoc> {
  const existing = await db.get<TeamMemberDoc>(memberId);
  const updated: TeamMemberDoc = {
    ...existing,
    fullName: input.fullName.trim(),
    dni: input.dni?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    address: input.address?.trim() || undefined,
    profession: input.profession?.trim() || undefined,
    roleTitle: input.roleTitle.trim(),
    roleDetail: input.roleDetail?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}

export async function reviewTeamMembersDocs(
  db: PouchDB.Database,
  memberIds: string[],
  status: TeamMemberStatus,
  approvalVote?: string,
  mayordomiaNote?: string
): Promise<{ docs: TeamMemberDoc[]; toastMessage: string; toastType: ToastMessage['type'] }> {
  const now = new Date().toISOString();
  const vote = approvalVote?.trim();
  const note = mayordomiaNote?.trim();
  const docsToUpdate: TeamMemberDoc[] = [];

  for (const memberId of memberIds) {
    const existing = await db.get<TeamMemberDoc>(memberId);
    docsToUpdate.push({
      ...existing,
      status,
      approvalVote: vote || existing.approvalVote,
      mayordomiaNote: note ? note : undefined,
      updatedAt: now,
    });
  }

  let savedDocs = docsToUpdate;
  if (docsToUpdate.length > 0) {
    const results = await db.bulkDocs(docsToUpdate);
    savedDocs = docsToUpdate.map((doc, idx) => {
      const r = results[idx];
      if (r && 'rev' in r && r.rev) {
        return { ...doc, _rev: r.rev };
      }
      return doc;
    });
  }

  const label = memberIds.length === 1 ? '1 miembro' : `${memberIds.length} miembros`;
  if (status === 'Aprobado') {
    return {
      docs: savedDocs,
      toastMessage: `${label} aprobado(s) con voto registrado`,
      toastType: 'success',
    };
  }
  if (status === 'Rechazado') {
    return {
      docs: savedDocs,
      toastMessage: `${label} rechazado(s)`,
      toastType: 'warning',
    };
  }
  return {
    docs: savedDocs,
    toastMessage: `${label} actualizado(s) a ${status}`,
    toastType: 'success',
  };
}
