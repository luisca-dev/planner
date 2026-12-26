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
  InventoryItemDoc,
  InventoryLoanDoc,
  SpiritualReminderDoc,
  StrategicPriority,
  SyncStatus,
  TeamMemberDoc,
  ToastMessage,
  UserDoc,
} from '../types/mia';
import { LS_SESSION_USER } from '../constants/db';
import { matchesPhone, normalizeName, normalizeUsername } from '../utils/conflicts';
import { useToast } from './ToastContext';
import { usePouchDatabase } from '../hooks/usePouchDatabase';
import { safeGetItem, safeRemoveItem, safeSetItemOk } from '../services/pouchHelpers';
import {
  createMiaActions,
  type AcquisitionFormInput,
  type AcquisitionReviewInput,
  type ActivityFormInput,
  type ActivityReviewInput,
  type InventoryItemFormInput,
  type InventoryLoanFormInput,
  type MiaActions,
  type TeamMemberFormInput,
} from '../services/miaActions';

export type {
  ActivityFormInput,
  ActivityReviewInput,
  TeamMemberFormInput,
  AcquisitionFormInput,
  AcquisitionReviewInput,
  InventoryItemFormInput,
  InventoryLoanFormInput,
};

interface MiaContextValue extends MiaActions {
  db: PouchDB.Database | null;
  ready: boolean;
  users: UserDoc[];
  departments: DepartmentDoc[];
  activities: ActivityDoc[];
  teamMembers: TeamMemberDoc[];
  inventoryItems: InventoryItemDoc[];
  inventoryLoans: InventoryLoanDoc[];
  acquisitions: AcquisitionDoc[];
  spiritualReminders: SpiritualReminderDoc[];
  actionUnits: string[];
  spaces: string[];
  strategicPriorities: StrategicPriority[];
  teamRoles: string[];
  currentUser: UserDoc | null;
  currentDepartment: DepartmentDoc | null;
  isElderAdvisor: boolean;
  advisedDepartments: DepartmentDoc[];
  setSelectedDepartmentId: (departmentId: string | null) => void;
  syncStatus: SyncStatus;
  syncError: string | null;
  isRemoteLocked: boolean;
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
  const { showToast } = useToast();
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    safeGetItem(LS_SESSION_USER)
  );
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string | null>(null);
  const currentUserRef = useRef<UserDoc | null>(null);

  const clearSession = useCallback(() => {
    safeRemoveItem(LS_SESSION_USER);
    setCurrentUserId(null);
    setSelectedDepartmentId(null);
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
    applyLocalDocs,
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

  const advisedDepartments = useMemo(() => {
    if (!currentUser) return [];
    const isElder =
      currentUser.cargo === 'Anciano' || currentUser.departmentId === 'dept_ancianos';
    if (!isElder) return [];

    const normalizedUserName = normalizeName(currentUser.fullName);
    const prefix = `team_consejero_${currentUser.username}_`;
    const deptIds = new Set<string>();

    for (const m of docsState.teamMembers) {
      if (m.status === 'Rechazado') continue;
      if (m.roleTitle.trim().toLowerCase() !== 'anciano consejero') continue;
      const matchesId = m._id.startsWith(prefix);
      const matchesName = normalizedUserName && normalizeName(m.fullName) === normalizedUserName;
      if (matchesId || matchesName) {
        deptIds.add(m.departmentId);
      }
    }

    return docsState.departments
      .filter((d) => deptIds.has(d._id))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [currentUser, docsState.teamMembers, docsState.departments]);

  const isElderAdvisor = advisedDepartments.length > 0;

  const currentDepartment = useMemo(() => {
    if (!currentUser) return null;
    if (isElderAdvisor) {
      return advisedDepartments.find((d) => d._id === selectedDepartmentId) || advisedDepartments[0];
    }
    return docsState.departments.find((d) => d._id === currentUser.departmentId) || null;
  }, [docsState.departments, currentUser, isElderAdvisor, advisedDepartments, selectedDepartmentId]);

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
        departments: docsState.departments,
        applyLocalDocs,
        showToast,
      }),
    [db, currentUser, currentDepartment, docsState.departments, applyLocalDocs, showToast]
  );

  const contextValue = useMemo<MiaContextValue>(
    () => ({
      db,
      ready,
      users: docsState.users,
      departments: docsState.departments,
      activities: docsState.activities,
      teamMembers: docsState.teamMembers,
      inventoryItems: docsState.inventoryItems,
      inventoryLoans: docsState.inventoryLoans,
      acquisitions: docsState.acquisitions,
      spiritualReminders: docsState.spiritualReminders,
      actionUnits: docsState.actionUnits,
      spaces: docsState.spaces,
      strategicPriorities: docsState.strategicPriorities,
      teamRoles: docsState.teamRoles,
      currentUser,
      currentDepartment,
      isElderAdvisor,
      advisedDepartments,
      setSelectedDepartmentId,
      syncStatus,
      syncError,
      isRemoteLocked,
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
      isElderAdvisor,
      advisedDepartments,
      syncStatus,
      syncError,
      isRemoteLocked,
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
