export type SyncStatus = 'local' | 'syncing' | 'online' | 'error';

export type ActivityStatus =
  | 'Propuesta'
  | 'Aprobada'
  | 'Completada'
  | 'Observada'
  | 'Cancelada';

export type TeamMemberStatus = 'Propuesto' | 'Aprobado' | 'Rechazado' | 'En Junta';

export type AcquisitionCategory =
  | 'Materiales'
  | 'Equipos'
  | 'Muebles'
  | 'Otros implementos';

export type AcquisitionStatus =
  | 'Propuesta'
  | 'Aprobada'
  | 'Observada'
  | 'Comprada'
  | 'Cancelada';

export type AcquisitionPriority = 'Alta' | 'Media' | 'Baja';

export type InventoryOrigin = 'initial' | 'acquisition';
export type InventoryItemStatus = 'Activo' | 'Baja';
export type InventoryCondition = 'Bueno' | 'Regular' | 'Malo' | 'En mantenimiento';
export type InventoryLoanStatus = 'En préstamo' | 'Devuelto';

export type UserRole = 'director' | 'mayordomia' | 'tesoreria';

export interface BaseDoc {
  _id: string;
  _rev?: string;
  type: 'user' | 'department' | 'activity' | 'team_member' | 'inventory_item' | 'inventory_loan' | 'acquisition' | 'action_units' | 'spiritual_reminder' | 'spaces' | 'strategic_priorities' | 'team_roles';
  createdAt: string;
  updatedAt: string;
}

export interface UserDoc extends BaseDoc {
  type: 'user';
  username: string; // nombre.apellido
  fullName: string;
  departmentId: string;
  role: UserRole;
  dni?: string;
  phone?: string;
  actionUnit?: string;
  address?: string;
  profession?: string;
  cargo?: string;
  ministerio?: string;
  area?: string;
  status?: TeamMemberStatus;
  approvalVote?: string;
  mismoCargo2026?: boolean;
  sexo?: 'M' | 'F';
  profileCompleted: boolean;
}

export interface DepartmentDoc extends BaseDoc {
  type: 'department';
  name: string;
  area?: string;
  year: number;
  maxBudget: number;
  active: boolean;
}

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly_weekday';

// 0 = Domingo, 1 = Lunes, ..., 6 = Sábado (orden IASD)
export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

// 1 = 1º, 2 = 2º, 3 = 3º, 4 = 4º, -1 = Último
export type MonthlyOrdinal = 1 | 2 | 3 | 4 | -1;

export interface ActivityRecurrence {
  frequency: RecurrenceFrequency;
  /** Días de la semana activos (para 'weekly' y 'monthly_weekday') */
  weekdays?: WeekdayIndex[];
  /** Ordinal(es) del mes para 'monthly_weekday' (ej. [1, 3] para 1er y 3er sábado) */
  monthlyOrdinals?: MonthlyOrdinal[];
  /** Fecha límite inclusiva de la recurrencia (YYYY-MM-DD) */
  untilDate: string;
  /** Opcional: fechas puntuales (YYYY-MM-DD) excluidas de la serie */
  excludedDates?: string[];
}

export type JointActivityRole = 'organizer' | 'collaborator';

export interface ActivityDoc extends BaseDoc {
  type: 'activity';
  departmentId: string;
  departmentName: string;
  title: string;
  description: string;
  requestedDate: string; // YYYY-MM-DD
  requestedEndDate?: string; // YYYY-MM-DD
  approvedDate?: string; // YYYY-MM-DD
  approvedEndDate?: string; // YYYY-MM-DD
  recurrence?: ActivityRecurrence;
  timeSlot: string;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  allDay?: boolean;
  space: string;
  spaces?: string[];
  externalLocation?: string;
  virtualLink?: string;
  strategicPriorityId?: string;
  strategicPriorityIds?: string[];
  requestedBudget: number;
  approvedBudget?: number;
  status: ActivityStatus;
  approvalVote?: string;
  mayordomiaNote?: string;
  jointGroupId?: string;
  jointRole?: JointActivityRole;
  parentActivityId?: string;
  organizerDepartmentId?: string;
  organizerDepartmentName?: string;
  collaboratorDepartmentIds?: string[];
  createdBy: string;
}

export interface TeamMemberDoc extends BaseDoc {
  type: 'team_member';
  departmentId: string;
  fullName: string;
  dni?: string;
  phone?: string;
  address?: string;
  profession?: string;
  roleTitle: string;
  roleDetail?: string;
  status: TeamMemberStatus;
  approvalVote?: string;
  mayordomiaNote?: string;
  proposedBy: string;
}

export interface InventoryDecommissionEntry {
  quantity: number;
  reason: string;
  date: string;
  by: string;
}

export interface InventoryItemDoc extends BaseDoc {
  type: 'inventory_item';
  departmentId: string;
  departmentName?: string;
  name: string;
  kind: 'individual' | 'quantity';
  code?: string;
  group?: string;
  condition?: InventoryCondition;
  conditionNote?: string;
  quantity: number;
  availableQuantity: number;
  estimatedLifeYears: number;
  usedYears: number;
  origin?: InventoryOrigin;
  location?: string;
  status?: InventoryItemStatus;
  decommissionNote?: string;
  decommissionedQuantity?: number;
  decommissionHistory?: InventoryDecommissionEntry[];
  yearEndDelivered?: boolean;
  yearEndDeliveredAt?: string;
  sourceAcquisitionId?: string;
  createdBy?: string;
}

export interface InventoryLoanDoc extends BaseDoc {
  type: 'inventory_loan';
  departmentId: string;
  departmentName?: string;
  itemId: string;
  itemName: string;
  itemCode?: string;
  itemKind: 'individual' | 'quantity';
  quantity: number;
  borrowerName: string;
  checkoutDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  returnedAt?: string;
  status: InventoryLoanStatus;
  notes?: string;
  createdBy: string;
}

export interface AcquisitionDoc extends BaseDoc {
  type: 'acquisition';
  departmentId: string;
  departmentName: string;
  name: string;
  category: AcquisitionCategory;
  kind: 'individual' | 'quantity';
  quantity: number;
  estimatedCost: number;
  approvedCost?: number;
  justification: string;
  priority: AcquisitionPriority;
  status: AcquisitionStatus;
  approvalVote?: string;
  mayordomiaNote?: string;
  createdBy: string;
}

export interface ActionUnitsDoc extends BaseDoc {
  _id: 'config_action_units';
  type: 'action_units';
  units: string[];
}

export interface SpiritualReminderDoc extends BaseDoc {
  type: 'spiritual_reminder';
  title: string;
  subtitle: string;
  icon?: string;
  accent?: 'secondary' | 'warning';
  active: boolean;
}

export interface SpacesDoc extends BaseDoc {
  _id: 'config_spaces';
  type: 'spaces';
  spaces: string[];
}

export type PriorityShape =
  | 'circle'
  | 'triangle'
  | 'semicircle'
  | 'square'
  | 'dots'
  | 'triangles'
  | 'semicircles'
  | 'squares';

export interface StrategicPriority {
  id: string;
  name: string;
  motto: string;
  color: string;
  accentColor: string;
  shape: PriorityShape;
}

export interface StrategicPrioritiesDoc extends BaseDoc {
  _id: 'config_strategic_priorities';
  type: 'strategic_priorities';
  period: string;
  priorities: StrategicPriority[];
}

export interface TeamRolesDoc extends BaseDoc {
  _id: 'config_team_roles';
  type: 'team_roles';
  roles: string[];
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'warning' | 'error';
}
