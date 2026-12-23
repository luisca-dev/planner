import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AcquisitionDoc,
  ActivityDoc,
  DepartmentDoc,
  SpiritualReminderDoc,
  StrategicPriority,
  SyncStatus,
  TeamMemberDoc,
  ToastMessage,
  UserDoc,
} from '../types/mia';
import { LS_SESSION_USER, TOAST_TIMEOUT_MS } from '../constants/db';
import { matchesPhone, normalizeUsername } from '../utils/conflicts';
import { usePouchDatabase } from '../hooks/usePouchDatabase';
import { safeGetItem, safeRemoveItem, safeSetItemOk } from '../services/pouchHelpers';
import {
  createMiaActions,
  type AcquisitionFormInput,
  type AcquisitionReviewInput,
  type ActivityFormInput,
  type ActivityReviewInput,
  type MiaActions,
  type TeamMemberFormInput,
} from '../services/miaActions';

export type {
  ActivityFormInput,
  ActivityReviewInput,
  TeamMemberFormInput,
  AcquisitionFormInput,
  AcquisitionReviewInput,
};

interface MiaContextValue extends MiaActions {
  db: PouchDB.Database | null;
  ready: boolean;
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
  currentUser: UserDoc | null;
  currentDepartment: DepartmentDoc | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  isRemoteLocked: boolean;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  triggerSync: () => void;
  switchRemoteDb: (newUrl: string | null) => Promise<void>;
  loginStep1Lookup: (username: string) => UserDoc | null;
  loginStep2Verify: (user: UserDoc, credential: string, mode: 'dni' | 'phone') => boolean;
  logout: () => void;
  reloadAllDocs: () => Promise<void>;
}

const MiaContext = createContext<MiaContextValue | undefined>(undefined);

export const MiaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    safeGetItem(LS_SESSION_USER)
  );
  const currentUserRef = useRef<UserDoc | null>(null);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_TIMEOUT_MS);
  }, []);

  const clearSession = useCallback(() => {
    safeRemoveItem(LS_SESSION_USER);
    setCurrentUserId(null);
  }, []);

  const {
    db,
    ready,
    docsState,
    syncStatus,
    syncError,
    isRemoteLocked,
    triggerSync,
    switchRemoteDb,
    reloadAllDocs,
  } = usePouchDatabase({
    showToast,
    currentUserRef,
    onRemoteChanged: clearSession,
  });

  const currentUser = useMemo(
    () => docsState.users.find((u) => u._id === currentUserId) || null,
    [docsState.users, currentUserId]
  );
  currentUserRef.current = currentUser;

  const currentDepartment = useMemo(
    () =>
      currentUser
        ? docsState.departments.find((d) => d._id === currentUser.departmentId) || null
        : null,
    [docsState.departments, currentUser]
  );

  const loginStep1Lookup = useCallback(
    (usernameInput: string): UserDoc | null => {
      const normalized = normalizeUsername(usernameInput);
      if (!normalized) return null;
      return docsState.users.find((u) => normalizeUsername(u.username) === normalized) || null;
    },
    [docsState.users]
  );

  const loginStep2Verify = useCallback(
    (user: UserDoc, credential: string, mode: 'dni' | 'phone'): boolean => {
      if (mode === 'phone') {
        if (user.phone && matchesPhone(credential, user.phone)) {
          safeSetItemOk(LS_SESSION_USER, user._id);
          setCurrentUserId(user._id);
          return true;
        }
        return false;
      }
      const inDigits = credential.replace(/\D/g, '');
      const expectedDigits = (user.dni || '').replace(/\D/g, '');
      if (inDigits && expectedDigits && inDigits === expectedDigits) {
        safeSetItemOk(LS_SESSION_USER, user._id);
        setCurrentUserId(user._id);
        return true;
      }
      return false;
    },
    []
  );

  const actions = useMemo(
    () =>
      createMiaActions({
        db,
        currentUser,
        currentDepartment,
        reloadAllDocs,
        showToast,
      }),
    [db, currentUser, currentDepartment, reloadAllDocs, showToast]
  );

  const contextValue = useMemo<MiaContextValue>(
    () => ({
      db,
      ready,
      users: docsState.users,
      departments: docsState.departments,
      activities: docsState.activities,
      teamMembers: docsState.teamMembers,
      acquisitions: docsState.acquisitions,
      spiritualReminders: docsState.spiritualReminders,
      actionUnits: docsState.actionUnits,
      spaces: docsState.spaces,
      strategicPriorities: docsState.strategicPriorities,
      teamRoles: docsState.teamRoles,
      currentUser,
      currentDepartment,
      syncStatus,
      syncError,
      isRemoteLocked,
      toasts,
      showToast,
      triggerSync,
      switchRemoteDb,
      loginStep1Lookup,
      loginStep2Verify,
      logout: clearSession,
      reloadAllDocs,
      ...actions,
    }),
    [
      db,
      ready,
      docsState,
      currentUser,
      currentDepartment,
      syncStatus,
      syncError,
      isRemoteLocked,
      toasts,
      showToast,
      triggerSync,
      switchRemoteDb,
      loginStep1Lookup,
      loginStep2Verify,
      clearSession,
      reloadAllDocs,
      actions,
    ]
  );

  return <MiaContext.Provider value={contextValue}>{children}</MiaContext.Provider>;
};

export function useMia(): MiaContextValue {
  const ctx = useContext(MiaContext);
  if (!ctx) throw new Error('useMia must be used within MiaProvider');
  return ctx;
}
