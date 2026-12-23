import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import PouchDB from 'pouchdb-browser';
import type { ActivityDoc, SyncStatus, ToastMessage, UserDoc } from '../types/mia';
import { LS_REMOTE_DB, LS_REMOTE_DB_LOCKED } from '../constants/db';
import { findActivityConflicts, formatDateRange } from '../utils/conflicts';
import {
  getLocalDbName,
  parseMagicLinkFromLocation,
  safeGetItem,
  safeRemoveItem,
  safeSetItemOk,
} from '../services/pouchHelpers';
import {
  applyDocChanges,
  EMPTY_DOCS_STATE,
  partitionAllDocs,
  type DocChangeEvent,
  type MiaDocsState,
} from '../services/docStore';

interface UsePouchDatabaseOptions {
  showToast: (message: string, type?: ToastMessage['type']) => void;
  currentUserRef: MutableRefObject<UserDoc | null>;
  onRemoteChanged: () => void;
}

export function usePouchDatabase({
  showToast,
  currentUserRef,
  onRemoteChanged,
}: UsePouchDatabaseOptions) {
  const [db, setDb] = useState<PouchDB.Database | null>(null);
  const [ready, setReady] = useState(false);
  const [docsState, setDocsState] = useState<MiaDocsState>(EMPTY_DOCS_STATE);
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

  const activitiesRef = useRef<ActivityDoc[]>([]);
  const syncHandlerRef = useRef<PouchDB.Replication.Sync<Record<string, unknown>> | null>(null);
  const switchRemoteDbRef = useRef<(newUrl: string | null) => Promise<void>>(async () => {});
  const onRemoteChangedRef = useRef(onRemoteChanged);
  onRemoteChangedRef.current = onRemoteChanged;
  activitiesRef.current = docsState.activities;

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
        onRemoteChangedRef.current();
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
    const rawDocs = res.rows.map((r) => r.doc as unknown as Record<string, unknown>);
    const nextState = partitionAllDocs(rawDocs);
    activitiesRef.current = nextState.activities;
    setDocsState(nextState);
  }, [db]);

  const applyLocalDocs = useCallback((docs: Array<Record<string, unknown>>) => {
    if (docs.length === 0) return;
    const events: DocChangeEvent[] = docs.map((d) => ({
      id: String(d._id),
      doc: d,
    }));
    setDocsState((prev) => {
      const next = applyDocChanges(prev, events);
      activitiesRef.current = next.activities;
      return next;
    });
  }, []);

  // 3. Initial load + batched live changes listener
  useEffect(() => {
    if (!db) return;
    let active = true;
    let pendingChanges: DocChangeEvent[] = [];
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flushChanges = () => {
      flushTimer = null;
      if (!active || pendingChanges.length === 0) {
        pendingChanges = [];
        return;
      }
      const batch = pendingChanges;
      pendingChanges = [];
      setDocsState((prev) => {
        const next = applyDocChanges(prev, batch);
        activitiesRef.current = next.activities;
        return next;
      });
    };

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

        pendingChanges.push({
          id: change.id,
          deleted: change.deleted,
          doc: change.doc as unknown as Record<string, unknown> | undefined,
        });
        if (!flushTimer) {
          flushTimer = setTimeout(flushChanges, 50);
        }
      });

    return () => {
      active = false;
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      pendingChanges = [];
      changes.cancel();
    };
  }, [db, reloadAllDocs, showToast, currentUserRef]);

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
        onRemoteChangedRef.current();
        activitiesRef.current = [];
        setDocsState(EMPTY_DOCS_STATE);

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

  return {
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
  };
}
