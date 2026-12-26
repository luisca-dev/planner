import type {
  AcquisitionCategory,
  AcquisitionPriority,
  AcquisitionStatus,
  ActivityStatus,
  InventoryCondition,
  InventoryItemStatus,
  InventoryLoanStatus,
  SyncStatus,
} from '../types/mia';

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
export const VIRTUAL_SPACE = 'Reunión virtual';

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
  Observada: {
    pluralLabel: 'Observadas',
    icon: 'rate_review',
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
  'Observada',
  'Cancelada',
];

export const ACQUISITION_CATEGORIES: AcquisitionCategory[] = [
  'Materiales',
  'Equipos',
  'Muebles',
  'Otros implementos',
];

export const ACQUISITION_PRIORITIES: AcquisitionPriority[] = ['Alta', 'Media', 'Baja'];

export const ACQUISITION_STATUS_META: Record<AcquisitionStatus, ActivityStatusMeta> = {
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
  Comprada: {
    pluralLabel: 'Compradas',
    icon: 'shopping_bag',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  Observada: {
    pluralLabel: 'Observadas',
    icon: 'rate_review',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  Cancelada: {
    pluralLabel: 'Canceladas',
    icon: 'cancel',
    badgeClass: 'bg-light-error-container text-light-on-error-container',
  },
};

export const ACQUISITION_STATUSES: AcquisitionStatus[] = [
  'Aprobada',
  'Propuesta',
  'Comprada',
  'Observada',
  'Cancelada',
];

export const INVENTORY_ITEM_STATUSES: InventoryItemStatus[] = ['Activo', 'Baja'];
export const INVENTORY_CONDITIONS: InventoryCondition[] = [
  'Bueno',
  'Regular',
  'Malo',
  'En mantenimiento',
];
export const INVENTORY_CONDITION_META: Record<
  InventoryCondition,
  { icon: string; badgeClass: string }
> = {
  Bueno: {
    icon: 'check_circle',
    badgeClass: 'bg-success-container text-on-success-container',
  },
  Regular: {
    icon: 'info',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  'En mantenimiento': {
    icon: 'build',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  Malo: {
    icon: 'report_problem',
    badgeClass: 'bg-light-error-container text-light-on-error-container',
  },
};
export const INVENTORY_LOAN_STATUSES: InventoryLoanStatus[] = ['En préstamo', 'Devuelto'];

export const INVENTORY_LOAN_STATUS_META: Record<
  InventoryLoanStatus,
  { icon: string; badgeClass: string }
> = {
  'En préstamo': {
    icon: 'swap_horiz',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  Devuelto: {
    icon: 'check_circle',
    badgeClass: 'bg-success-container text-on-success-container',
  },
};

export function getUsefulLifeStatus(usedYears: number, estimatedLifeYears: number): {
  pct: number;
  level: 'none' | 'normal' | 'warning' | 'critical';
} {
  if (!estimatedLifeYears || estimatedLifeYears <= 0) {
    return { pct: 0, level: 'none' };
  }
  const pct = Math.min(100, Math.max(0, Math.round((Math.max(0, usedYears) / estimatedLifeYears) * 100)));
  if (usedYears >= estimatedLifeYears) return { pct: 100, level: 'critical' };
  if (pct >= 80) return { pct, level: 'warning' };
  return { pct, level: 'normal' };
}

export const TOAST_TIMEOUT_MS = 4500;
