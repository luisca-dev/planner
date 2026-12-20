export type SyncStatus = 'local' | 'syncing' | 'online' | 'error';

export type ActivityStatus =
  | 'Propuesta'
  | 'Aprobada'
  | 'Completada'
  | 'Observada'
  | 'Cancelada';

export type TeamMemberStatus = 'Propuesto' | 'Aprobado' | 'Rechazado' | 'En Junta';

export type UserRole = 'director' | 'mayordomia' | 'tesoreria';

export interface BaseDoc {
  _id: string;
  _rev?: string;
  type: 'user' | 'department' | 'activity' | 'team_member' | 'inventory_item' | 'action_units' | 'spiritual_reminder' | 'spaces' | 'strategic_priorities' | 'team_roles';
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
  timeSlot: string;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  allDay?: boolean;
  space: string;
  spaces?: string[];
  externalLocation?: string;
  strategicPriorityId?: string;
  strategicPriorityIds?: string[];
  requestedBudget: number;
  approvedBudget?: number;
  status: ActivityStatus;
  approvalVote?: string;
  mayordomiaNote?: string;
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
  status: TeamMemberStatus;
  approvalVote?: string;
  mayordomiaNote?: string;
  proposedBy: string;
}

export interface InventoryItemDoc extends BaseDoc {
  type: 'inventory_item';
  departmentId: string;
  name: string;
  kind: 'individual' | 'quantity';
  code?: string;
  quantity: number;
  availableQuantity: number;
  estimatedLifeYears: number;
  usedYears: number;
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
