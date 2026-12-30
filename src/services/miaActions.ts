import type {
  ActivityRecurrence,
  DepartmentDoc,
  InventoryItemDoc,
  TeamMemberStatus,
  ToastMessage,
  UserDoc,
} from '../types/mia';
import { completeUserProfileDoc, type UserProfileInput } from './actions/users';
import {
  cancelActivityDoc,
  linkJointActivityDoc,
  proposeActivityDoc,
  reviewActivityDoc,
  toggleActivityExcludedDateDoc,
  unlinkJointActivityMemberDoc,
  updateActivityDoc,
  updateActivityRecurrenceDoc,
  updateActivitySpacesDoc,
  type ActivityFormInput,
  type ActivityReviewInput,
  type ActivitySpacesInput,
} from './actions/activities';
import {
  proposeTeamMemberDoc,
  reviewTeamMembersDocs,
  updateTeamMemberDoc,
  type TeamMemberFormInput,
} from './actions/team';
import {
  cancelAcquisitionDoc,
  proposeAcquisitionDoc,
  reviewAcquisitionDoc,
  updateAcquisitionDoc,
  type AcquisitionFormInput,
  type AcquisitionReviewInput,
} from './actions/acquisitions';
import {
  createInventoryItemDoc,
  createInventoryLoanDoc,
  decommissionInventoryItemDoc,
  returnInventoryLoanDoc,
  toggleDepartmentYearEndDeliveryDocs,
  updateInventoryItemDoc,
  type InventoryItemFormInput,
  type InventoryLoanFormInput,
} from './actions/inventory';

export type {
  UserProfileInput,
  ActivityFormInput,
  ActivityReviewInput,
  ActivitySpacesInput,
  TeamMemberFormInput,
  AcquisitionFormInput,
  AcquisitionReviewInput,
  InventoryItemFormInput,
  InventoryLoanFormInput,
};

export interface MiaActionsDeps {
  db: PouchDB.Database | null;
  currentUser: UserDoc | null;
  currentDepartment: DepartmentDoc | null;
  departments: DepartmentDoc[];
  applyLocalDocs: (docs: Array<Record<string, unknown>>) => void;
  showToast: (message: string, type?: ToastMessage['type']) => void;
}

export function createMiaActions({
  db,
  currentUser,
  currentDepartment,
  departments,
  applyLocalDocs,
  showToast,
}: MiaActionsDeps) {
  const applyOne = (doc: unknown) => {
    applyLocalDocs([doc as Record<string, unknown>]);
  };

  return {
    completeUserProfile: async (data: UserProfileInput) => {
      if (!db || !currentUser) return;
      const saved = await completeUserProfileDoc(db, currentUser, data);
      applyOne(saved);
      showToast('Datos guardados. ¡Bienvenido a MIA!', 'success');
    },

    proposeActivity: async (input: ActivityFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      const { docs, toastMessage } = await proposeActivityDoc(
        db,
        currentUser,
        currentDepartment,
        departments,
        input
      );
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    updateActivity: async (activityId: string, input: ActivityFormInput) => {
      if (!db) return;
      const { docs, toastMessage } = await updateActivityDoc(
        db,
        activityId,
        input,
        departments,
        currentUser
      );
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    cancelActivity: async (activityId: string) => {
      if (!db) return;
      const { docs, toastMessage } = await cancelActivityDoc(db, activityId);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    reviewActivity: async (activityId: string, input: ActivityReviewInput) => {
      if (!db) return;
      const { docs, toastMessage } = await reviewActivityDoc(db, activityId, input);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    toggleActivityExcludedDate: async (activityId: string, isoDate: string) => {
      if (!db) return;
      const { docs, toastMessage } = await toggleActivityExcludedDateDoc(db, activityId, isoDate);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    updateActivitySpaces: async (activityId: string, input: ActivitySpacesInput) => {
      if (!db) return;
      const { docs, toastMessage } = await updateActivitySpacesDoc(db, activityId, input);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    updateActivityRecurrence: async (
      activityId: string,
      recurrence: ActivityRecurrence | undefined
    ) => {
      if (!db) return;
      const { docs, toastMessage } = await updateActivityRecurrenceDoc(db, activityId, recurrence);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    unlinkJointActivityMember: async (memberActivityId: string) => {
      if (!db) return;
      const { docs, toastMessage } = await unlinkJointActivityMemberDoc(db, memberActivityId);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    linkJointActivity: async (baseActivityId: string, targetActivityId: string) => {
      if (!db) return;
      try {
        const { docs, toastMessage } = await linkJointActivityDoc(
          db,
          baseActivityId,
          targetActivityId
        );
        applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
        showToast(toastMessage, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'No se pudo asociar la actividad', 'error');
        throw err;
      }
    },

    proposeTeamMember: async (input: TeamMemberFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      const saved = await proposeTeamMemberDoc(db, currentUser, currentDepartment, input);
      applyOne(saved);
      showToast('Miembro propuesto para aprobación', 'success');
    },

    updateTeamMember: async (memberId: string, input: TeamMemberFormInput) => {
      if (!db) return;
      const saved = await updateTeamMemberDoc(db, memberId, input);
      applyOne(saved);
      showToast('Miembro propuesto actualizado', 'success');
    },

    reviewTeamMembers: async (
      memberIds: string[],
      status: TeamMemberStatus,
      approvalVote?: string,
      mayordomiaNote?: string
    ) => {
      if (!db || memberIds.length === 0) return;
      const { docs, toastMessage, toastType } = await reviewTeamMembersDocs(
        db,
        memberIds,
        status,
        approvalVote,
        mayordomiaNote
      );
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, toastType);
    },

    proposeAcquisition: async (input: AcquisitionFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      const saved = await proposeAcquisitionDoc(db, currentUser, currentDepartment, input);
      applyOne(saved);
      showToast('Propuesta de adquisición enviada', 'success');
    },

    updateAcquisition: async (acquisitionId: string, input: AcquisitionFormInput) => {
      if (!db) return;
      const saved = await updateAcquisitionDoc(db, acquisitionId, input);
      applyOne(saved);
      showToast('Propuesta de adquisición actualizada', 'success');
    },

    cancelAcquisition: async (acquisitionId: string) => {
      if (!db) return;
      const saved = await cancelAcquisitionDoc(db, acquisitionId);
      applyOne(saved);
      showToast('Propuesta de adquisición cancelada', 'success');
    },

    reviewAcquisition: async (acquisitionId: string, input: AcquisitionReviewInput) => {
      if (!db) return;
      const { docs, toastMessage } = await reviewAcquisitionDoc(db, acquisitionId, input);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast(toastMessage, 'success');
    },

    createInventoryItem: async (input: InventoryItemFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      const saved = await createInventoryItemDoc(db, currentUser, currentDepartment, input);
      applyOne(saved);
      showToast('Bien registrado en el inventario', 'success');
    },

    updateInventoryItem: async (itemId: string, input: InventoryItemFormInput) => {
      if (!db) return;
      const saved = await updateInventoryItemDoc(db, itemId, input);
      applyOne(saved);
      showToast('Bien actualizado', 'success');
    },

    decommissionInventoryItem: async (itemId: string, quantity?: number, reason?: string) => {
      if (!db) return;
      try {
        const { doc, removedQuantity } = await decommissionInventoryItemDoc(db, itemId, {
          quantity,
          reason,
          by: currentUser?.username || '',
        });
        applyOne(doc);
        showToast(
          doc.kind === 'quantity' && doc.status !== 'Baja'
            ? `Se dieron de baja ${removedQuantity} ${removedQuantity === 1 ? 'unidad' : 'unidades'}`
            : 'Bien dado de baja',
          'success'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'No se pudo dar de baja el bien', 'error');
        throw err;
      }
    },

    toggleYearEndDelivery: async (items: InventoryItemDoc[], delivered: boolean) => {
      if (!db || items.length === 0) return;
      const updated = await toggleDepartmentYearEndDeliveryDocs(db, items, delivered);
      applyLocalDocs(updated as unknown as Array<Record<string, unknown>>);
      showToast(
        delivered
          ? 'Entrega de fin de año registrada'
          : 'Entrega de fin de año marcada en curso',
        'success'
      );
    },

    createInventoryLoan: async (input: InventoryLoanFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      try {
        const { docs } = await createInventoryLoanDoc(db, currentUser, currentDepartment, input);
        applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
        showToast('Solicitud de préstamo registrada', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'No se pudo registrar el préstamo', 'error');
        throw err;
      }
    },

    returnInventoryLoan: async (loanId: string) => {
      if (!db) return;
      const { docs } = await returnInventoryLoanDoc(db, loanId);
      applyLocalDocs(docs as unknown as Array<Record<string, unknown>>);
      showToast('Devolución registrada en inventario', 'success');
    },
  };
}

export type MiaActions = ReturnType<typeof createMiaActions>;
