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
  reloadAllDocs: () => Promise<void>;
  showToast: (message: string, type?: ToastMessage['type']) => void;
}

export function createMiaActions({
  db,
  currentUser,
  currentDepartment,
  reloadAllDocs,
  showToast,
}: MiaActionsDeps) {
  return {
    completeUserProfile: async (data: UserProfileInput) => {
      if (!db || !currentUser) return;
      await completeUserProfileDoc(db, currentUser, data);
      await reloadAllDocs();
      showToast('Datos guardados. ¡Bienvenido a MIA!', 'success');
    },

    proposeActivity: async (input: ActivityFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      await proposeActivityDoc(db, currentUser, currentDepartment, input);
      await reloadAllDocs();
      showToast('Propuesta enviada a Mayordomía', 'success');
    },

    updateActivity: async (activityId: string, input: ActivityFormInput) => {
      if (!db) return;
      await updateActivityDoc(db, activityId, input);
      await reloadAllDocs();
      showToast('Propuesta actualizada', 'success');
    },

    cancelActivity: async (activityId: string) => {
      if (!db) return;
      await cancelActivityDoc(db, activityId);
      await reloadAllDocs();
      showToast('Actividad cancelada', 'success');
    },

    reviewActivity: async (activityId: string, input: ActivityReviewInput) => {
      if (!db) return;
      const { toastMessage } = await reviewActivityDoc(db, activityId, input);
      await reloadAllDocs();
      showToast(toastMessage, 'success');
    },

    proposeTeamMember: async (input: TeamMemberFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      await proposeTeamMemberDoc(db, currentUser, currentDepartment, input);
      await reloadAllDocs();
      showToast('Miembro propuesto para aprobación', 'success');
    },

    updateTeamMember: async (memberId: string, input: TeamMemberFormInput) => {
      if (!db) return;
      await updateTeamMemberDoc(db, memberId, input);
      await reloadAllDocs();
      showToast('Miembro propuesto actualizado', 'success');
    },

    reviewTeamMembers: async (
      memberIds: string[],
      status: TeamMemberStatus,
      approvalVote?: string,
      mayordomiaNote?: string
    ) => {
      if (!db || memberIds.length === 0) return;
      const { toastMessage, toastType } = await reviewTeamMembersDocs(
        db,
        memberIds,
        status,
        approvalVote,
        mayordomiaNote
      );
      await reloadAllDocs();
      showToast(toastMessage, toastType);
    },

    proposeAcquisition: async (input: AcquisitionFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      await proposeAcquisitionDoc(db, currentUser, currentDepartment, input);
      await reloadAllDocs();
      showToast('Propuesta de adquisición enviada', 'success');
    },

    updateAcquisition: async (acquisitionId: string, input: AcquisitionFormInput) => {
      if (!db) return;
      await updateAcquisitionDoc(db, acquisitionId, input);
      await reloadAllDocs();
      showToast('Propuesta de adquisición actualizada', 'success');
    },

    cancelAcquisition: async (acquisitionId: string) => {
      if (!db) return;
      await cancelAcquisitionDoc(db, acquisitionId);
      await reloadAllDocs();
      showToast('Propuesta de adquisición cancelada', 'success');
    },

    reviewAcquisition: async (acquisitionId: string, input: AcquisitionReviewInput) => {
      if (!db) return;
      const { toastMessage } = await reviewAcquisitionDoc(db, acquisitionId, input);
      await reloadAllDocs();
      showToast(toastMessage, 'success');
    },
  };
}

export type MiaActions = ReturnType<typeof createMiaActions>;
