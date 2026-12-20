import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import PouchDB from 'pouchdb-browser';
import LZString from 'lz-string';

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItemOk(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Ignore storage quota / privacy mode errors
    return false;
  }
}

function parseMagicLinkFromLocation(): string | null {
  try {
    const rawHash = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim();
    const rawQuery = (new URLSearchParams(window.location.search).get('db') || '').trim();
    const candidate = rawHash || rawQuery;
    if (!candidate) return null;

    const tries = [candidate];
    try {
      const decoded = decodeURIComponent(candidate);
      if (decoded !== candidate) tries.push(decoded);
    } catch {
      // Ignore malformed URI sequences
    }

    for (const token of tries) {
      const decompressed = LZString.decompressFromEncodedURIComponent(token);
      if (decompressed) {
        const clean = decompressed.trim();
        if (clean.startsWith('http://') || clean.startsWith('https://')) {
          return clean;
        }
      }
    }
  } catch {
    // Ignore location parsing errors
  }
  return null;
}

function getLocalDbName(remoteUrl: string | null): string {
  const clean = (remoteUrl || '').trim();
  if (!clean) return DB_NAME;
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${DB_NAME}_${(hash >>> 0).toString(36)}`;
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}
import type {
  AcquisitionCategory,
  AcquisitionDoc,
  AcquisitionPriority,
  AcquisitionStatus,
  ActionUnitsDoc,
  ActivityDoc,
  ActivityRecurrence,
  ActivityStatus,
  DepartmentDoc,
  SpacesDoc,
  SpiritualReminderDoc,
  StrategicPrioritiesDoc,
  StrategicPriority,
  SyncStatus,
  TeamMemberDoc,
  TeamMemberStatus,
  TeamRolesDoc,
  ToastMessage,
  UserDoc,
} from '../types/mia';
import {
  ACTION_UNITS_DOC_ID,
  DB_NAME,
  EXTERNAL_SPACE,
  LS_REMOTE_DB,
  LS_REMOTE_DB_LOCKED,
  LS_SESSION_USER,
  SPACES_DOC_ID,
  STRATEGIC_PRIORITIES_DOC_ID,
  TEAM_ROLES_DOC_ID,
  TOAST_TIMEOUT_MS,
} from '../constants/db';
import {
  findActivityConflicts,
  formatDateRange,
  matchesPhone,
  normalizeUsername,
} from '../utils/conflicts';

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

export interface TeamMemberFormInput {
  fullName: string;
  dni: string;
  phone: string;
  address: string;
  profession: string;
  roleTitle: string;
}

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

interface MiaContextValue {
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
  completeUserProfile: (data: {
    dni: string;
    phone: string;
    actionUnit: string;
    address: string;
    profession: string;
  }) => Promise<void>;
  logout: () => void;
  proposeActivity: (input: ActivityFormInput) => Promise<void>;
  updateActivity: (activityId: string, input: ActivityFormInput) => Promise<void>;
  cancelActivity: (activityId: string) => Promise<void>;
  reviewActivity: (activityId: string, input: ActivityReviewInput) => Promise<void>;
  proposeTeamMember: (input: TeamMemberFormInput) => Promise<void>;
  updateTeamMember: (memberId: string, input: TeamMemberFormInput) => Promise<void>;
  reviewTeamMembers: (
    memberIds: string[],
    status: TeamMemberStatus,
    approvalVote?: string,
    mayordomiaNote?: string
  ) => Promise<void>;
  proposeAcquisition: (input: AcquisitionFormInput) => Promise<void>;
  updateAcquisition: (acquisitionId: string, input: AcquisitionFormInput) => Promise<void>;
  cancelAcquisition: (acquisitionId: string) => Promise<void>;
  reviewAcquisition: (acquisitionId: string, input: AcquisitionReviewInput) => Promise<void>;
  reloadAllDocs: () => Promise<void>;
}

const MiaContext = createContext<MiaContextValue | undefined>(undefined);

function formatSpacesLabel(spacesList: string[], externalLocation?: string): string {
  const trimmed = externalLocation?.trim();
  return spacesList
    .map((s) => (s === EXTERNAL_SPACE && trimmed ? `${EXTERNAL_SPACE}: ${trimmed}` : s))
    .join(', ');
}

export const MiaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<PouchDB.Database | null>(null);
  const [ready, setReady] = useState(false);
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [activities, setActivities] = useState<ActivityDoc[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMemberDoc[]>([]);
  const [acquisitions, setAcquisitions] = useState<AcquisitionDoc[]>([]);
  const [spiritualReminders, setSpiritualReminders] = useState<SpiritualReminderDoc[]>([]);
  const [actionUnits, setActionUnits] = useState<string[]>([]);
  const [spaces, setSpaces] = useState<string[]>([]);
  const [strategicPriorities, setStrategicPriorities] = useState<StrategicPriority[]>([]);
  const [teamRoles, setTeamRoles] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    safeGetItem(LS_SESSION_USER)
  );
  const [remoteDbUrl, setRemoteDbUrl] = useState<string | null>(() => {
    const fromLink = parseMagicLinkFromLocation();
    if (fromLink) return fromLink;
    const saved = safeGetItem(LS_REMOTE_DB);
    return saved ? saved.trim() || null : null;
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isRemoteLocked, setIsRemoteLocked] = useState<boolean>(
    () => Boolean(parseMagicLinkFromLocation()) || safeGetItem(LS_REMOTE_DB_LOCKED) === '1'
  );
  const [syncTrigger, setSyncTrigger] = useState(0);
  const [idbUnavailable, setIdbUnavailable] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const activitiesRef = useRef<ActivityDoc[]>([]);
  const currentUserRef = useRef<UserDoc | null>(null);
  const syncHandlerRef = useRef<PouchDB.Replication.Sync<Record<string, unknown>> | null>(null);
  const switchRemoteDbRef = useRef<(newUrl: string | null) => Promise<void>>(async () => {});

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_TIMEOUT_MS);
  }, []);

  const triggerSync = useCallback(() => {
    setSyncTrigger((n) => n + 1);
  }, []);

  // 1. Parse /#<LZString> (or legacy ?db=<LZString>) magic link on load & hashchange
  useEffect(() => {
    const applyMagicLinkFromLocation = (isHashChange: boolean) => {
      const hasToken =
        Boolean(window.location.hash.replace(/^#\/?/, '').trim()) ||
        Boolean(new URLSearchParams(window.location.search).get('db'));
      if (!hasToken) return;

      const nextUrl = parseMagicLinkFromLocation();
      if (!nextUrl) {
        showToast('Error al leer enlace compartido de base de datos', 'error');
        return;
      }

      const prevUrl = (safeGetItem(LS_REMOTE_DB) || '').trim();
      if (!isHashChange && prevUrl !== '' && nextUrl !== prevUrl) {
        safeRemoveItem(LS_SESSION_USER);
        setCurrentUserId(null);
      }

      const storedUrl = safeSetItemOk(LS_REMOTE_DB, nextUrl);
      safeSetItemOk(LS_REMOTE_DB_LOCKED, '1');
      setRemoteDbUrl(nextUrl);
      setIsRemoteLocked(true);

      if (storedUrl) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      if (isHashChange) {
        void switchRemoteDbRef.current(nextUrl);
      } else {
        setSyncTrigger((n) => n + 1);
      }
      showToast('¡Base de datos remota configurada automáticamente!', 'success');
    };

    applyMagicLinkFromLocation(false);
    const onHashChange = () => applyMagicLinkFromLocation(true);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [showToast]);

  // 2. Initialize PouchDB (with direct remote HTTP fallback for Safari Private Browsing)
  useEffect(() => {
    let cancelled = false;

    const openDb = async () => {
      try {
        const initialUrl = parseMagicLinkFromLocation() || safeGetItem(LS_REMOTE_DB);
        const idb = new PouchDB(getLocalDbName(initialUrl));
        await Promise.race([
          idb.info(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('IndexedDB timeout')), 2000)
          ),
        ]);
        if (!cancelled) {
          setIdbUnavailable(false);
          setDb(idb);
        }
      } catch (err) {
        console.warn('IndexedDB unavailable, using direct remote fallback:', err);
        if (cancelled) return;
        setIdbUnavailable(true);
        const remoteUrl = parseMagicLinkFromLocation() || safeGetItem(LS_REMOTE_DB);
        if (remoteUrl) {
          const remoteOnlyDb = new PouchDB(remoteUrl, { skip_setup: true });
          setDb(remoteOnlyDb);
          setSyncStatus('online');
        } else {
          setSyncStatus('local');
          setReady(true);
        }
      }
    };

    openDb();
    return () => {
      cancelled = true;
    };
  }, []);

  const reloadAllDocs = useCallback(async () => {
    if (!db) return;
    const res = await db.allDocs({ include_docs: true });
    const docs = res.rows
      .map((r) => r.doc as unknown as Record<string, unknown>)
      .filter((d) => d && typeof d._id === 'string' && !d._id.startsWith('_design'));

    const nextUsers: UserDoc[] = [];
    const nextDepts: DepartmentDoc[] = [];
    const nextActs: ActivityDoc[] = [];
    const nextTeam: TeamMemberDoc[] = [];
    const nextAcquisitions: AcquisitionDoc[] = [];
    const nextReminders: SpiritualReminderDoc[] = [];
    let nextUnits: string[] | null = null;
    let nextSpaces: string[] | null = null;
    let nextPriorities: StrategicPriority[] | null = null;
    let nextTeamRoles: string[] | null = null;

    for (const d of docs) {
      if (d.type === 'user') nextUsers.push(d as unknown as UserDoc);
      else if (d.type === 'department') nextDepts.push(d as unknown as DepartmentDoc);
      else if (d.type === 'activity') {
        const act = d as unknown as ActivityDoc;
        if ((act.status as string) === 'Postergada') {
          act.status = 'Observada';
        }
        nextActs.push(act);
      }
      else if (d.type === 'team_member') nextTeam.push(d as unknown as TeamMemberDoc);
      else if (d.type === 'acquisition') nextAcquisitions.push(d as unknown as AcquisitionDoc);
      else if (d.type === 'spiritual_reminder') {
        const rem = d as unknown as SpiritualReminderDoc;
        if (rem.active !== false) nextReminders.push(rem);
      } else if (d._id === ACTION_UNITS_DOC_ID || d.type === 'action_units') {
        const unitsDoc = d as unknown as ActionUnitsDoc;
        if (Array.isArray(unitsDoc.units) && unitsDoc.units.length > 0) {
          nextUnits = unitsDoc.units;
        }
      } else if (d._id === SPACES_DOC_ID || d.type === 'spaces') {
        const spacesDoc = d as unknown as SpacesDoc;
        if (Array.isArray(spacesDoc.spaces) && spacesDoc.spaces.length > 0) {
          nextSpaces = spacesDoc.spaces;
        }
      } else if (d._id === STRATEGIC_PRIORITIES_DOC_ID || d.type === 'strategic_priorities') {
        const prioDoc = d as unknown as StrategicPrioritiesDoc;
        if (Array.isArray(prioDoc.priorities) && prioDoc.priorities.length > 0) {
          nextPriorities = prioDoc.priorities;
        }
      } else if (d._id === TEAM_ROLES_DOC_ID || d.type === 'team_roles') {
        const rolesDoc = d as unknown as TeamRolesDoc;
        if (Array.isArray(rolesDoc.roles) && rolesDoc.roles.length > 0) {
          nextTeamRoles = rolesDoc.roles;
        }
      }
    }

    nextActs.sort((a, b) => (a.approvedDate || a.requestedDate).localeCompare(b.approvedDate || b.requestedDate));
    nextAcquisitions.sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
    activitiesRef.current = nextActs;

    setUsers(nextUsers);
    setDepartments(nextDepts);
    setActivities(nextActs);
    setTeamMembers(nextTeam);
    setAcquisitions(nextAcquisitions);
    setSpiritualReminders(nextReminders);
    setActionUnits(nextUnits ?? []);
    setSpaces(nextSpaces ?? []);
    setStrategicPriorities(nextPriorities ?? []);
    setTeamRoles(nextTeamRoles ?? []);
  }, [db]);

  // 3. Initial load + optional local seed + live changes listener
  useEffect(() => {
    if (!db) return;
    let active = true;

    const init = async () => {
      try {
        await reloadAllDocs();
      } catch (err) {
        console.error('Error initializing MIA DB', err);
      } finally {
        if (active) setReady(true);
      }
    };

    init();

    const changes = db
      .changes({
        since: 'now',
        live: true,
        include_docs: true,
      })
      .on('change', (change) => {
        if (!active) return;
        const doc = change.doc as unknown as ActivityDoc | undefined;
        if (doc && doc.type === 'activity' && !change.deleted) {
          const me = currentUserRef.current;
          if (me && doc.departmentId !== me.departmentId && doc.status !== 'Cancelada') {
            const myActs = activitiesRef.current.filter(
              (a) => a.departmentId === me.departmentId && a.status !== 'Cancelada'
            );
            const conflicts = findActivityConflicts(doc, myActs);
            if (conflicts.length > 0) {
              showToast(
                `Conflicto detectado: ${doc.departmentName} solicitó ${doc.space} el ${formatDateRange(doc.approvedDate || doc.requestedDate, doc.approvedEndDate || doc.requestedEndDate)} (${doc.timeSlot}).`,
                'warning'
              );
            }
          }
        }
        reloadAllDocs();
      });

    return () => {
      active = false;
      changes.cancel();
    };
  }, [db, reloadAllDocs, showToast]);

  // 4. Live bidirectional CouchDB sync (or direct remote switch when IndexedDB is unavailable)
  useEffect(() => {
    const remoteUrl = remoteDbUrl || safeGetItem(LS_REMOTE_DB);

    if (idbUnavailable) {
      if (remoteUrl) {
        const remoteOnlyDb = new PouchDB(remoteUrl, { skip_setup: true });
        setDb(remoteOnlyDb);
        setSyncStatus('online');
        setSyncError(null);
      } else {
        setDb(null);
        setSyncStatus('local');
        setSyncError(null);
        setReady(true);
      }
      return;
    }

    if (!db) return;
    if (!remoteUrl) {
      setSyncStatus('local');
      setSyncError(null);
      return;
    }

    const remoteDB = new PouchDB(remoteUrl, { skip_setup: true });
    setSyncStatus('syncing');

    const syncHandler = db
      .sync(remoteDB, {
        live: true,
        retry: true,
        back_off_function: (delay) => (delay === 0 ? 1000 : Math.min(delay * 3, 30000)),
      })
      .on('change', () => {
        setSyncStatus('syncing');
        setSyncError(null);
      })
      .on('paused', (err) => {
        if (err) {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Error de conexión');
        } else {
          setSyncStatus('online');
          setSyncError(null);
        }
      })
      .on('active', () => {
        setSyncStatus('syncing');
        setSyncError(null);
      })
      .on('denied', (err) => {
        setSyncStatus('error');
        setSyncError(`Acceso denegado: ${err instanceof Error ? err.message : 'Verifica permisos'}`);
      })
      .on('error', (err) => {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Error de sincronización');
      });

    syncHandlerRef.current = syncHandler;

    return () => {
      syncHandler.cancel();
      if (syncHandlerRef.current === syncHandler) {
        syncHandlerRef.current = null;
      }
    };
  }, [db, idbUnavailable, remoteDbUrl, syncTrigger]);

  const switchRemoteDb = useCallback(
    async (newUrl: string | null) => {
      const prevUrl = (safeGetItem(LS_REMOTE_DB) || remoteDbUrl || '').trim();
      const nextUrl = (newUrl || '').trim();

      syncHandlerRef.current?.cancel();
      syncHandlerRef.current = null;

      if (nextUrl) {
        safeSetItemOk(LS_REMOTE_DB, nextUrl);
        setRemoteDbUrl(nextUrl);
      } else {
        safeRemoveItem(LS_REMOTE_DB);
        setRemoteDbUrl(null);
      }

      if (nextUrl !== prevUrl) {
        safeRemoveItem(LS_SESSION_USER);
        setCurrentUserId(null);
        activitiesRef.current = [];
        setUsers([]);
        setDepartments([]);
        setActivities([]);
        setTeamMembers([]);
        setAcquisitions([]);
        setSpiritualReminders([]);
        setActionUnits([]);
        setSpaces([]);
        setStrategicPriorities([]);
        setTeamRoles([]);

        if (!idbUnavailable) {
          const nextDb = new PouchDB(getLocalDbName(nextUrl || null));
          setDb(nextDb);
        }
      }

      setSyncTrigger((n) => n + 1);
    },
    [idbUnavailable, remoteDbUrl]
  );

  switchRemoteDbRef.current = switchRemoteDb;

  const currentUser = users.find((u) => u._id === currentUserId) || null;
  currentUserRef.current = currentUser;

  const currentDepartment = currentUser
    ? departments.find((d) => d._id === currentUser.departmentId) || null
    : null;

  const loginStep1Lookup = useCallback(
    (usernameInput: string): UserDoc | null => {
      const normalized = normalizeUsername(usernameInput);
      if (!normalized) return null;
      return users.find((u) => normalizeUsername(u.username) === normalized) || null;
    },
    [users]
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

  const completeUserProfile = useCallback(
    async (data: {
      dni: string;
      phone: string;
      actionUnit: string;
      address: string;
      profession: string;
    }) => {
      if (!db || !currentUser) return;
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
      await db.put(updated);
      await reloadAllDocs();
      showToast('Datos guardados. ¡Bienvenido a MIA!', 'success');
    },
    [db, currentUser, reloadAllDocs, showToast]
  );

  const logout = useCallback(() => {
    safeRemoveItem(LS_SESSION_USER);
    setCurrentUserId(null);
  }, []);

  const proposeActivity = useCallback(
    async (input: ActivityFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      const now = new Date().toISOString();
      const endDate =
        input.requestedEndDate && input.requestedEndDate > input.requestedDate
          ? input.requestedEndDate
          : undefined;
      const trimmedExternalLocation = input.spaces.includes(EXTERNAL_SPACE)
        ? input.externalLocation?.trim() || undefined
        : undefined;
      const normalizedRecurrence =
        input.recurrence && input.recurrence.frequency !== 'none'
          ? input.recurrence
          : undefined;
      const collaboratorIds = Array.from(
        new Set(
          (input.collaboratorDepartmentIds || []).filter(
            (id) => id && id !== currentDepartment._id
          )
        )
      );
      const organizerId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const isJoint = collaboratorIds.length > 0;
      const spaceLabel = formatSpacesLabel(input.spaces, trimmedExternalLocation);

      const organizerDoc: ActivityDoc = {
        _id: organizerId,
        type: 'activity',
        departmentId: currentDepartment._id,
        departmentName: currentDepartment.name,
        title: input.title.trim(),
        description: input.description.trim(),
        requestedDate: input.requestedDate,
        requestedEndDate: endDate,
        recurrence: normalizedRecurrence,
        timeSlot: input.timeSlot,
        startTime: input.allDay ? undefined : input.startTime,
        endTime: input.allDay ? undefined : input.endTime,
        allDay: Boolean(input.allDay),
        space: spaceLabel,
        spaces: input.spaces,
        externalLocation: trimmedExternalLocation,
        strategicPriorityId: input.strategicPriorityIds[0],
        strategicPriorityIds: input.strategicPriorityIds,
        requestedBudget: input.requestedBudget,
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
        const deptMap = new Map(departments.map((d) => [d._id, d]));
        const validCollabIds: string[] = [];
        const collabDocs: ActivityDoc[] = [];

        collaboratorIds.forEach((collabDeptId, idx) => {
          const collabDept = deptMap.get(collabDeptId);
          if (!collabDept) return;
          validCollabIds.push(collabDept._id);
          collabDocs.push({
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
            strategicPriorityId: organizerDoc.strategicPriorityId,
            strategicPriorityIds: organizerDoc.strategicPriorityIds,
            requestedBudget: 0,
            status: 'Propuesta',
            jointGroupId: organizerId,
            jointRole: 'collaborator',
            parentActivityId: organizerId,
            organizerDepartmentId: currentDepartment._id,
            organizerDepartmentName: currentDepartment.name,
            createdBy: currentUser.username,
            createdAt: now,
            updatedAt: now,
          });
        });

        if (collabDocs.length > 0) {
          organizerDoc.collaboratorDepartmentIds = validCollabIds;
          await db.bulkDocs([organizerDoc, ...collabDocs]);
          await reloadAllDocs();
          showToast('Actividad en conjunto enviada a Mayordomía y departamentos invitados', 'success');
          return;
        }
        delete organizerDoc.jointGroupId;
        delete organizerDoc.jointRole;
        delete organizerDoc.collaboratorDepartmentIds;
      }

      await db.put(organizerDoc);
      await reloadAllDocs();
      showToast('Propuesta enviada a Mayordomía', 'success');
    },
    [db, currentUser, currentDepartment, departments, reloadAllDocs, showToast]
  );

  const updateActivity = useCallback(
    async (activityId: string, input: ActivityFormInput) => {
      if (!db) return;
      const existing = await db.get<ActivityDoc>(activityId);
      const now = new Date().toISOString();

      // Collaborator can only update their own participation description & individual budget
      if (existing.jointRole === 'collaborator') {
        const updatedCollab: ActivityDoc = {
          ...existing,
          description: input.description.trim(),
          requestedBudget: input.requestedBudget,
          approvedBudget: undefined,
          status: existing.status === 'Observada' ? 'Propuesta' : existing.status,
          updatedAt: now,
        };
        await db.put(updatedCollab);
        await reloadAllDocs();
        showToast('Presupuesto individual actualizado', 'success');
        return;
      }

      const endDate =
        input.requestedEndDate && input.requestedEndDate > input.requestedDate
          ? input.requestedEndDate
          : undefined;
      const trimmedExternalLocation = input.spaces.includes(EXTERNAL_SPACE)
        ? input.externalLocation?.trim() || undefined
        : undefined;
      const normalizedRecurrence =
        input.recurrence && input.recurrence.frequency !== 'none'
          ? input.recurrence
          : undefined;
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
      const spaceLabel = formatSpacesLabel(input.spaces, trimmedExternalLocation);

      const updated: ActivityDoc = {
        ...existing,
        title: input.title.trim(),
        description: input.description.trim(),
        requestedDate: input.requestedDate,
        requestedEndDate: endDate,
        recurrence: normalizedRecurrence,
        timeSlot: input.timeSlot,
        startTime: input.allDay ? undefined : input.startTime,
        endTime: input.allDay ? undefined : input.endTime,
        allDay: Boolean(input.allDay),
        space: spaceLabel,
        spaces: input.spaces,
        externalLocation: trimmedExternalLocation,
        strategicPriorityId: input.strategicPriorityIds[0],
        strategicPriorityIds: input.strategicPriorityIds,
        requestedBudget: input.requestedBudget,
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
        await db.put(updated);
        await reloadAllDocs();
        showToast('Propuesta actualizada', 'success');
        return;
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
                timeSlot: updated.timeSlot,
                startTime: updated.startTime,
                endTime: updated.endTime,
                allDay: updated.allDay,
                space: updated.space,
                spaces: updated.spaces,
                externalLocation: updated.externalLocation,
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
        docsToWrite.push({
          _id: `act_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'activity',
          departmentId: collabDept._id,
          departmentName: collabDept.name,
          title: updated.title,
          description: '',
          requestedDate: updated.requestedDate,
          requestedEndDate: updated.requestedEndDate,
          recurrence: updated.recurrence,
          timeSlot: updated.timeSlot,
          startTime: updated.startTime,
          endTime: updated.endTime,
          allDay: updated.allDay,
          space: updated.space,
          spaces: updated.spaces,
          externalLocation: updated.externalLocation,
          strategicPriorityId: updated.strategicPriorityId,
          strategicPriorityIds: updated.strategicPriorityIds,
          requestedBudget: 0,
          status: 'Propuesta',
          jointGroupId,
          jointRole: 'collaborator',
          parentActivityId: existing._id,
          organizerDepartmentId: existing.departmentId,
          organizerDepartmentName: existing.departmentName,
          createdBy: actorUsername,
          createdAt: now,
          updatedAt: now,
        });
      });

      await db.bulkDocs(docsToWrite);
      await reloadAllDocs();
      showToast('Propuesta actualizada', 'success');
    },
    [db, departments, currentUser, reloadAllDocs, showToast]
  );

  const cancelActivity = useCallback(
    async (activityId: string) => {
      if (!db) return;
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
        await db.bulkDocs(docsToWrite);
        await reloadAllDocs();
        showToast('Actividad en conjunto cancelada', 'success');
        return;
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
        await db.bulkDocs(docsToWrite);
        await reloadAllDocs();
        showToast('Participación cancelada', 'success');
        return;
      }

      await db.put({
        ...existing,
        status: 'Cancelada',
        updatedAt: now,
      });
      await reloadAllDocs();
      showToast('Actividad cancelada', 'success');
    },
    [db, reloadAllDocs, showToast]
  );

  const reviewActivity = useCallback(
    async (activityId: string, input: ActivityReviewInput) => {
      if (!db) return;
      const existing = await db.get<ActivityDoc>(activityId);
      const now = new Date().toISOString();
      const isApprovedStatus = input.status === 'Aprobada' || input.status === 'Completada';
      const nextApprovedDate = isApprovedStatus
        ? (input.approvedDate ?? existing.approvedDate ?? existing.requestedDate)
        : undefined;
      const nextApprovedEndDate =
        isApprovedStatus && nextApprovedDate && input.approvedEndDate && input.approvedEndDate > nextApprovedDate
          ? input.approvedEndDate
          : undefined;
      const nextApprovedBudget = isApprovedStatus
        ? (typeof input.approvedBudget === 'number' && !Number.isNaN(input.approvedBudget)
            ? Math.max(0, input.approvedBudget)
            : existing.approvedBudget)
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
        await db.bulkDocs(docsToWrite);
      } else {
        await db.put(updated);
      }

      await reloadAllDocs();

      const toastByStatus: Record<ActivityStatus, string> = {
        Aprobada: 'Actividad aprobada',
        Observada: 'Actividad observada',
        Cancelada: 'Actividad rechazada / cancelada',
        Completada: 'Actividad marcada como completada',
        Propuesta: 'Actividad devuelta a propuesta',
      };
      showToast(toastByStatus[input.status] || 'Actividad actualizada', 'success');
    },
    [db, reloadAllDocs, showToast]
  );

  const proposeTeamMember = useCallback(
    async (input: TeamMemberFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
      const now = new Date().toISOString();
      const doc: TeamMemberDoc = {
        _id: `team_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'team_member',
        departmentId: currentDepartment._id,
        fullName: input.fullName.trim(),
        dni: input.dni.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        profession: input.profession.trim(),
        roleTitle: input.roleTitle.trim(),
        status: 'Propuesto',
        proposedBy: currentUser.username,
        createdAt: now,
        updatedAt: now,
      };
      await db.put(doc);
      await reloadAllDocs();
      showToast('Miembro propuesto para aprobación', 'success');
    },
    [db, currentUser, currentDepartment, reloadAllDocs, showToast]
  );

  const updateTeamMember = useCallback(
    async (memberId: string, input: TeamMemberFormInput) => {
      if (!db) return;
      const existing = await db.get<TeamMemberDoc>(memberId);
      const updated: TeamMemberDoc = {
        ...existing,
        fullName: input.fullName.trim(),
        dni: input.dni.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        profession: input.profession.trim(),
        roleTitle: input.roleTitle.trim(),
        updatedAt: new Date().toISOString(),
      };
      await db.put(updated);
      await reloadAllDocs();
      showToast('Miembro propuesto actualizado', 'success');
    },
    [db, reloadAllDocs, showToast]
  );

  const reviewTeamMembers = useCallback(
    async (
      memberIds: string[],
      status: TeamMemberStatus,
      approvalVote?: string,
      mayordomiaNote?: string
    ) => {
      if (!db || memberIds.length === 0) return;
      const now = new Date().toISOString();
      const vote = approvalVote?.trim();
      const note = mayordomiaNote?.trim();
      const docsToUpdate: TeamMemberDoc[] = [];

      for (const memberId of memberIds) {
        const existing = await db.get<TeamMemberDoc>(memberId);
        docsToUpdate.push({
          ...existing,
          status,
          approvalVote: status === 'Aprobado' ? vote || existing.approvalVote : vote || existing.approvalVote,
          mayordomiaNote: note ? note : undefined,
          updatedAt: now,
        });
      }

      if (docsToUpdate.length > 0) {
        await db.bulkDocs(docsToUpdate);
      }
      await reloadAllDocs();
      const label = memberIds.length === 1 ? '1 miembro' : `${memberIds.length} miembros`;
      if (status === 'Aprobado') {
        showToast(`${label} aprobado(s) con voto registrado`, 'success');
      } else if (status === 'Rechazado') {
        showToast(`${label} rechazado(s)`, 'warning');
      } else {
        showToast(`${label} actualizado(s) a ${status}`, 'success');
      }
    },
    [db, reloadAllDocs, showToast]
  );

  const proposeAcquisition = useCallback(
    async (input: AcquisitionFormInput) => {
      if (!db || !currentUser || !currentDepartment) return;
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
      await db.put(doc);
      await reloadAllDocs();
      showToast('Propuesta de adquisición enviada', 'success');
    },
    [db, currentUser, currentDepartment, reloadAllDocs, showToast]
  );

  const updateAcquisition = useCallback(
    async (acquisitionId: string, input: AcquisitionFormInput) => {
      if (!db) return;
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
      await db.put(updated);
      await reloadAllDocs();
      showToast('Propuesta de adquisición actualizada', 'success');
    },
    [db, reloadAllDocs, showToast]
  );

  const cancelAcquisition = useCallback(
    async (acquisitionId: string) => {
      if (!db) return;
      const existing = await db.get<AcquisitionDoc>(acquisitionId);
      await db.put({
        ...existing,
        status: 'Cancelada',
        updatedAt: new Date().toISOString(),
      });
      await reloadAllDocs();
      showToast('Propuesta de adquisición cancelada', 'success');
    },
    [db, reloadAllDocs, showToast]
  );

  const reviewAcquisition = useCallback(
    async (acquisitionId: string, input: AcquisitionReviewInput) => {
      if (!db) return;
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
        approvalVote:
          input.status === 'Aprobada' || input.status === 'Comprada'
            ? vote || existing.approvalVote
            : vote || existing.approvalVote,
        mayordomiaNote: note ? note : undefined,
        updatedAt: new Date().toISOString(),
      };
      await db.put(updated);
      await reloadAllDocs();

      const toastByStatus: Record<AcquisitionStatus, string> = {
        Aprobada: 'Adquisición aprobada',
        Comprada: 'Adquisición marcada como comprada',
        Observada: 'Adquisición observada',
        Cancelada: 'Adquisición rechazada / cancelada',
        Propuesta: 'Adquisición devuelta a propuesta',
      };
      showToast(toastByStatus[input.status] || 'Adquisición actualizada', 'success');
    },
    [db, reloadAllDocs, showToast]
  );

  return (
    <MiaContext.Provider
      value={{
        db,
        ready,
        users,
        departments,
        activities,
        teamMembers,
        acquisitions,
        spiritualReminders,
        actionUnits,
        spaces,
        strategicPriorities,
        teamRoles,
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
        completeUserProfile,
        logout,
        proposeActivity,
        updateActivity,
        cancelActivity,
        reviewActivity,
        proposeTeamMember,
        updateTeamMember,
        reviewTeamMembers,
        proposeAcquisition,
        updateAcquisition,
        cancelAcquisition,
        reviewAcquisition,
        reloadAllDocs,
      }}
    >
      {children}
    </MiaContext.Provider>
  );
};

export function useMia(): MiaContextValue {
  const ctx = useContext(MiaContext);
  if (!ctx) throw new Error('useMia must be used within MiaProvider');
  return ctx;
}
