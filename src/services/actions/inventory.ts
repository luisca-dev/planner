import type {
  AcquisitionDoc,
  DepartmentDoc,
  InventoryCondition,
  InventoryItemDoc,
  InventoryLoanDoc,
  InventoryOrigin,
  UserDoc,
} from '../../types/mia';

export interface InventoryItemFormInput {
  name: string;
  kind: 'individual' | 'quantity';
  code?: string;
  group?: string;
  condition?: InventoryCondition;
  conditionNote?: string;
  quantity: number;
  estimatedLifeYears: number;
  usedYears: number;
  origin: InventoryOrigin;
  location?: string;
}

export interface InventoryLoanFormInput {
  itemId: string;
  borrowerName: string;
  quantity: number;
  checkoutDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  notes?: string;
}

export async function createInventoryItemDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  currentDepartment: DepartmentDoc,
  input: InventoryItemFormInput
): Promise<InventoryItemDoc> {
  const now = new Date().toISOString();
  const isIndividual = input.kind === 'individual';
  const qty = isIndividual ? 1 : Math.max(1, Math.round(input.quantity || 1));
  const condition: InventoryCondition = input.condition || 'Bueno';
  const doc: InventoryItemDoc = {
    _id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'inventory_item',
    departmentId: currentDepartment._id,
    departmentName: currentDepartment.name,
    name: input.name.trim(),
    kind: input.kind,
    code: isIndividual ? input.code?.trim() || undefined : undefined,
    group: input.group?.trim() || undefined,
    condition,
    conditionNote: condition !== 'Bueno' ? input.conditionNote?.trim() || undefined : undefined,
    quantity: qty,
    availableQuantity: qty,
    estimatedLifeYears: Math.max(0, Math.round(input.estimatedLifeYears || 0)),
    usedYears: Math.max(0, Math.round(input.usedYears || 0)),
    origin: input.origin,
    location: input.location?.trim() || 'En almacén',
    status: 'Activo',
    createdBy: currentUser.username,
    createdAt: now,
    updatedAt: now,
  };
  const res = await db.put(doc);
  return { ...doc, _rev: res.rev };
}

export async function updateInventoryItemDoc(
  db: PouchDB.Database,
  itemId: string,
  input: InventoryItemFormInput
): Promise<InventoryItemDoc> {
  const existing = await db.get<InventoryItemDoc>(itemId);
  const loaned = Math.max(0, existing.quantity - existing.availableQuantity);
  const isIndividual = input.kind === 'individual';
  const nextQty = isIndividual ? 1 : Math.max(loaned || 1, Math.round(input.quantity || 1));
  const nextAvailable = isIndividual ? (loaned > 0 ? 0 : 1) : Math.max(0, nextQty - loaned);

  const condition: InventoryCondition = input.condition || existing.condition || 'Bueno';
  const updated: InventoryItemDoc = {
    ...existing,
    name: input.name.trim(),
    kind: input.kind,
    code: isIndividual ? input.code?.trim() || undefined : undefined,
    group: input.group?.trim() || undefined,
    condition,
    conditionNote: condition !== 'Bueno' ? input.conditionNote?.trim() || undefined : undefined,
    quantity: nextQty,
    availableQuantity: nextAvailable,
    estimatedLifeYears: Math.max(0, Math.round(input.estimatedLifeYears || 0)),
    usedYears: Math.max(0, Math.round(input.usedYears || 0)),
    origin: input.origin,
    location: input.location?.trim() || existing.location || 'En almacén',
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}

export interface InventoryDecommissionOptions {
  quantity?: number;
  reason?: string;
  by?: string;
}

export async function decommissionInventoryItemDoc(
  db: PouchDB.Database,
  itemId: string,
  options: InventoryDecommissionOptions = {}
): Promise<{ doc: InventoryItemDoc; removedQuantity: number }> {
  const existing = await db.get<InventoryItemDoc>(itemId);
  const now = new Date().toISOString();
  const reason = options.reason?.trim() || '';
  const history = Array.isArray(existing.decommissionHistory)
    ? existing.decommissionHistory
    : [];

  if (existing.kind === 'individual') {
    if (existing.availableQuantity < existing.quantity) {
      throw new Error('No puedes dar de baja un bien que tiene unidades en préstamo.');
    }
    const updated: InventoryItemDoc = {
      ...existing,
      status: 'Baja',
      decommissionedQuantity: 1,
      decommissionNote: reason || existing.decommissionNote,
      decommissionHistory: [
        ...history,
        {
          quantity: 1,
          reason,
          date: now,
          by: options.by || '',
        },
      ],
      updatedAt: now,
    };
    const res = await db.put(updated);
    return { doc: { ...updated, _rev: res.rev }, removedQuantity: 1 };
  }

  if (existing.availableQuantity <= 0) {
    throw new Error('No hay unidades disponibles para dar de baja (todas están en préstamo).');
  }

  const qty = Math.round(options.quantity ?? existing.availableQuantity);
  if (qty < 1 || qty > existing.availableQuantity) {
    throw new Error(
      `La cantidad debe estar entre 1 y ${existing.availableQuantity} ${
        existing.availableQuantity === 1 ? 'unidad disponible' : 'unidades disponibles'
      }.`
    );
  }

  const nextQty = Math.max(0, existing.quantity - qty);
  const nextAvailable = Math.max(0, existing.availableQuantity - qty);
  const nextDecommissioned = (existing.decommissionedQuantity || 0) + qty;

  const updated: InventoryItemDoc = {
    ...existing,
    quantity: nextQty,
    availableQuantity: nextAvailable,
    decommissionedQuantity: nextDecommissioned,
    decommissionNote: reason || existing.decommissionNote,
    decommissionHistory: [
      ...history,
      {
        quantity: qty,
        reason,
        date: now,
        by: options.by || '',
      },
    ],
    status: nextQty === 0 ? 'Baja' : 'Activo',
    updatedAt: now,
  };
  const res = await db.put(updated);
  return { doc: { ...updated, _rev: res.rev }, removedQuantity: qty };
}

export async function toggleDepartmentYearEndDeliveryDocs(
  db: PouchDB.Database,
  items: InventoryItemDoc[],
  delivered: boolean
): Promise<InventoryItemDoc[]> {
  if (items.length === 0) return [];
  const now = new Date().toISOString();
  const updatedDocs: InventoryItemDoc[] = [];

  for (const item of items) {
    const existing = await db.get<InventoryItemDoc>(item._id);
    if (existing.status === 'Baja') continue;
    const updated: InventoryItemDoc = {
      ...existing,
      yearEndDelivered: delivered,
      yearEndDeliveredAt: delivered ? now : undefined,
      updatedAt: now,
    };
    const res = await db.put(updated);
    updatedDocs.push({ ...updated, _rev: res.rev });
  }

  return updatedDocs;
}

export async function createInventoryLoanDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  currentDepartment: DepartmentDoc,
  input: InventoryLoanFormInput
): Promise<{ docs: Array<InventoryItemDoc | InventoryLoanDoc> }> {
  const item = await db.get<InventoryItemDoc>(input.itemId);
  if (item.status === 'Baja') {
    throw new Error('Este bien está dado de baja y no puede prestarse.');
  }
  const qty =
    item.kind === 'individual' ? 1 : Math.max(1, Math.round(input.quantity || 1));
  if (item.availableQuantity < qty) {
    throw new Error(
      `Solo hay ${item.availableQuantity} ${item.availableQuantity === 1 ? 'unidad disponible' : 'unidades disponibles'}.`
    );
  }

  const now = new Date().toISOString();
  const updatedItem: InventoryItemDoc = {
    ...item,
    availableQuantity: item.availableQuantity - qty,
    updatedAt: now,
  };
  const itemRes = await db.put(updatedItem);

  const loan: InventoryLoanDoc = {
    _id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'inventory_loan',
    departmentId: currentDepartment._id,
    departmentName: currentDepartment.name,
    itemId: item._id,
    itemName: item.name,
    itemCode: item.code,
    itemKind: item.kind,
    quantity: qty,
    borrowerName: input.borrowerName.trim(),
    checkoutDate: input.checkoutDate,
    returnDate: input.returnDate,
    status: 'En préstamo',
    notes: input.notes?.trim() || undefined,
    createdBy: currentUser.username,
    createdAt: now,
    updatedAt: now,
  };
  const loanRes = await db.put(loan);

  return {
    docs: [
      { ...updatedItem, _rev: itemRes.rev },
      { ...loan, _rev: loanRes.rev },
    ],
  };
}

export async function returnInventoryLoanDoc(
  db: PouchDB.Database,
  loanId: string
): Promise<{ docs: Array<InventoryItemDoc | InventoryLoanDoc> }> {
  const loan = await db.get<InventoryLoanDoc>(loanId);
  if (loan.status === 'Devuelto') {
    return { docs: [loan] };
  }

  const now = new Date().toISOString();
  const updatedLoan: InventoryLoanDoc = {
    ...loan,
    status: 'Devuelto',
    returnedAt: now,
    updatedAt: now,
  };
  const loanRes = await db.put(updatedLoan);
  const resultDocs: Array<InventoryItemDoc | InventoryLoanDoc> = [
    { ...updatedLoan, _rev: loanRes.rev },
  ];

  try {
    const item = await db.get<InventoryItemDoc>(loan.itemId);
    const updatedItem: InventoryItemDoc = {
      ...item,
      availableQuantity: Math.min(item.quantity, item.availableQuantity + loan.quantity),
      updatedAt: now,
    };
    const itemRes = await db.put(updatedItem);
    resultDocs.unshift({ ...updatedItem, _rev: itemRes.rev });
  } catch {
    // Item may have been deleted externally; loan return still succeeds.
  }

  return { docs: resultDocs };
}

export async function createInventoryItemsFromAcquisition(
  db: PouchDB.Database,
  acq: AcquisitionDoc
): Promise<InventoryItemDoc[]> {
  const now = new Date().toISOString();
  const isIndividual = acq.kind === 'individual';
  const count = isIndividual ? Math.max(1, Math.round(acq.quantity || 1)) : 1;
  const created: InventoryItemDoc[] = [];

  for (let i = 0; i < count; i += 1) {
    const id = count === 1 ? `inv_acq_${acq._id}` : `inv_acq_${acq._id}_${i + 1}`;
    try {
      await db.get(id);
      // Already created; skip to stay idempotent.
      continue;
    } catch {
      // Not found — proceed to create.
    }

    const qty = isIndividual ? 1 : Math.max(1, Math.round(acq.quantity || 1));
    const doc: InventoryItemDoc = {
      _id: id,
      type: 'inventory_item',
      departmentId: acq.departmentId,
      departmentName: acq.departmentName,
      name: count === 1 ? acq.name : `${acq.name} (${i + 1}/${count})`,
      kind: acq.kind,
      code: undefined,
      condition: 'Bueno',
      quantity: qty,
      availableQuantity: qty,
      estimatedLifeYears: isIndividual ? 5 : 0,
      usedYears: 0,
      origin: 'acquisition',
      location: 'En almacén',
      status: 'Activo',
      sourceAcquisitionId: acq._id,
      createdBy: acq.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    const res = await db.put(doc);
    created.push({ ...doc, _rev: res.rev });
  }

  return created;
}
