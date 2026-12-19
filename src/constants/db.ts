import type { ActivityStatus, SyncStatus } from '../types/mia';

export const SYNC_STATUS_LABELS: Record<SyncStatus, string> = {
  online: 'Online',
  syncing: 'Sincronizando',
  error: 'Sin conexión',
  local: 'Offline',
};

export const DB_NAME = 'mia_planner_db';
export const ACTION_UNITS_DOC_ID = 'config_action_units';
export const SPACES_DOC_ID = 'config_spaces';
export const STRATEGIC_PRIORITIES_DOC_ID = 'config_strategic_priorities';
export const TEAM_ROLES_DOC_ID = 'config_team_roles';
export const EXTERNAL_SPACE = 'Lugar externo';

export const LS_REMOTE_DB = 'mia_remote_db';
export const LS_REMOTE_DB_LOCKED = 'mia_remote_db_locked';
export const LS_SESSION_USER = 'mia_session_user';
export const EXPORT_FILENAME_PREFIX = 'Respaldo_MIA_';

export interface ActivityStatusMeta {
  pluralLabel: string;
  icon: string;
  badgeClass: string;
}

export const ACTIVITY_STATUS_META: Record<ActivityStatus, ActivityStatusMeta> = {
  Aprobada: {
    pluralLabel: 'Aprobadas',
    icon: 'check_circle',
    badgeClass: 'bg-success-container text-on-success-container',
  },
  Propuesta: {
    pluralLabel: 'Propuestas',
    icon: 'schedule',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  Completada: {
    pluralLabel: 'Completadas',
    icon: 'task_alt',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  Postergada: {
    pluralLabel: 'Postergadas',
    icon: 'event_repeat',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  Cancelada: {
    pluralLabel: 'Canceladas',
    icon: 'cancel',
    badgeClass: 'bg-light-error-container text-light-on-error-container',
  },
};

export const ACTIVITY_STATUSES: ActivityStatus[] = [
  'Aprobada',
  'Propuesta',
  'Completada',
  'Postergada',
  'Cancelada',
];

export const TOAST_TIMEOUT_MS = 4500;
