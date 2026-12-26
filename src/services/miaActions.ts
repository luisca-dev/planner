import type { DepartmentDoc, TeamMemberStatus, ToastMessage, UserDoc } from '../types/mia';
import { completeUserProfileDoc, type UserProfileInput } from './actions/users';
import {
  cancelActivityDoc,
  proposeActivityDoc,
  reviewActivityDoc,
  updateActivityDoc,
  type ActivityFormInput,
  type ActivityReviewInput,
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

export type {
  UserProfileInput,
  ActivityFormInput,
  ActivityReviewInput,
  TeamMemberFormInput,
  AcquisitionFormInput,
  AcquisitionReviewInput,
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
      const { doc, toastMessage } = await reviewAcquisitionDoc(db, acquisitionId, input);
      applyOne(doc);
      showToast(toastMessage, 'success');
    },
  };
}

export type MiaActions = ReturnType<typeof createMiaActions>;
