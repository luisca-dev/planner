import type {
  AcquisitionCategory,
  AcquisitionDoc,
  AcquisitionPriority,
  AcquisitionStatus,
  DepartmentDoc,
  InventoryItemDoc,
  UserDoc,
} from '../../types/mia';
import { createInventoryItemsFromAcquisition } from './inventory';

export interface AcquisitionFormInput {
  name: string;
  category: AcquisitionCategory;
  kind: 'individual' | 'quantity';
  quantity: number;
  estimatedCost: number;
  justification: string;
  priority: AcquisitionPriority;
}

export interface AcquisitionReviewInput {
  status: AcquisitionStatus;
  approvedCost?: number;
  approvalVote?: string;
  mayordomiaNote?: string;
}

export async function proposeAcquisitionDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  currentDepartment: DepartmentDoc,
  input: AcquisitionFormInput
): Promise<AcquisitionDoc> {
  const now = new Date().toISOString();
  const doc: AcquisitionDoc = {
    _id: `acq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'acquisition',
    departmentId: currentDepartment._id,
    departmentName: currentDepartment.name,
    name: input.name.trim(),
    category: input.category,
    kind: input.kind,
    quantity: Math.max(1, Math.round(input.quantity || 1)),
    estimatedCost: Math.max(0, input.estimatedCost || 0),
    justification: input.justification.trim(),
    priority: input.priority,
    status: 'Propuesta',
    createdBy: currentUser.username,
    createdAt: now,
    updatedAt: now,
  };
  const res = await db.put(doc);
  return { ...doc, _rev: res.rev };
}

export async function updateAcquisitionDoc(
  db: PouchDB.Database,
  acquisitionId: string,
  input: AcquisitionFormInput
): Promise<AcquisitionDoc> {
  const existing = await db.get<AcquisitionDoc>(acquisitionId);
  const updated: AcquisitionDoc = {
    ...existing,
    name: input.name.trim(),
    category: input.category,
    kind: input.kind,
    quantity: Math.max(1, Math.round(input.quantity || 1)),
    estimatedCost: Math.max(0, input.estimatedCost || 0),
    approvedCost: undefined,
    justification: input.justification.trim(),
    priority: input.priority,
    status: existing.status === 'Observada' ? 'Propuesta' : existing.status,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}

export async function cancelAcquisitionDoc(
  db: PouchDB.Database,
  acquisitionId: string
): Promise<AcquisitionDoc> {
  const existing = await db.get<AcquisitionDoc>(acquisitionId);
  const updated: AcquisitionDoc = {
    ...existing,
    status: 'Cancelada',
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}

export async function reviewAcquisitionDoc(
  db: PouchDB.Database,
  acquisitionId: string,
  input: AcquisitionReviewInput
): Promise<{ docs: Array<AcquisitionDoc | InventoryItemDoc>; toastMessage: string }> {
  const existing = await db.get<AcquisitionDoc>(acquisitionId);
  const vote = input.approvalVote?.trim();
  const note = input.mayordomiaNote?.trim();

  const updated: AcquisitionDoc = {
    ...existing,
    status: input.status,
    approvedCost:
      typeof input.approvedCost === 'number' && !Number.isNaN(input.approvedCost)
        ? Math.max(0, input.approvedCost)
        : existing.approvedCost,
    approvalVote: vote || existing.approvalVote,
    mayordomiaNote: note ? note : undefined,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  const savedAcq: AcquisitionDoc = { ...updated, _rev: res.rev };

  let createdItems: InventoryItemDoc[] = [];
  if (input.status === 'Comprada' && existing.status !== 'Comprada') {
    createdItems = await createInventoryItemsFromAcquisition(db, savedAcq);
  }

  const toastByStatus: Record<AcquisitionStatus, string> = {
    Aprobada: 'Adquisición aprobada',
    Comprada:
      createdItems.length > 0
        ? 'Adquisición marcada como comprada e incorporada al inventario'
        : 'Adquisición marcada como comprada',
    Observada: 'Adquisición observada',
    Cancelada: 'Adquisición rechazada / cancelada',
    Propuesta: 'Adquisición devuelta a propuesta',
  };

  return {
    docs: [savedAcq, ...createdItems],
    toastMessage: toastByStatus[input.status] || 'Adquisición actualizada',
  };
}
