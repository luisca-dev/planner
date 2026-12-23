import type { UserDoc } from '../../types/mia';

export interface UserProfileInput {
  dni: string;
  phone: string;
  actionUnit: string;
  address: string;
  profession: string;
}

export async function completeUserProfileDoc(
  db: PouchDB.Database,
  currentUser: UserDoc,
  data: UserProfileInput
): Promise<UserDoc> {
  const updated: UserDoc = {
    ...currentUser,
    dni: data.dni.trim(),
    phone: data.phone.trim(),
    actionUnit: data.actionUnit.trim(),
    address: data.address.trim(),
    profession: data.profession.trim(),
    profileCompleted: true,
    updatedAt: new Date().toISOString(),
  };
  const res = await db.put(updated);
  return { ...updated, _rev: res.rev };
}
