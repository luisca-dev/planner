import type { AcquisitionDoc, ActivityDoc, TeamMemberDoc } from '../types/mia';
import { formatTeamRole } from './conflicts';

export interface MiaNotification {
  id: string;
  kind: 'activity' | 'team' | 'acquisition';
  targetTab: 'activities' | 'team' | 'inventory';
  targetId: string;
  tone: 'success' | 'warning' | 'error';
  icon: string;
  title: string;
  message: string;
  note?: string;
  updatedAt: string;
}

export function buildDepartmentNotifications(
  departmentId: string,
  activities: ActivityDoc[],
  teamMembers: TeamMemberDoc[],
  acquisitions: AcquisitionDoc[] = []
): MiaNotification[] {
  const items: MiaNotification[] = [];

  for (const act of activities) {
    if (act.departmentId !== departmentId) continue;
    const stamp = act.updatedAt || act.createdAt || '';
    const id = `${act._id}:${act.status}:${stamp}`;

    if (act.status === 'Aprobada') {
      const votePart = act.approvalVote ? ` · Voto: ${act.approvalVote}` : '';
      items.push({
        id,
        kind: 'activity',
        targetTab: 'activities',
        targetId: act._id,
        tone: 'success',
        icon: 'check_circle',
        title: '¡Propuesta aprobada!',
        message: `"${act.title}" fue aprobada por Mayordomía.${votePart}`,
        note: act.mayordomiaNote,
        updatedAt: stamp,
      });
    } else if (act.status === 'Observada') {
      items.push({
        id,
        kind: 'activity',
        targetTab: 'activities',
        targetId: act._id,
        tone: 'warning',
        icon: 'rate_review',
        title: 'Propuesta observada',
        message: `"${act.title}" requiere ajustes antes de aprobarse.`,
        note: act.mayordomiaNote,
        updatedAt: stamp,
      });
    } else if (act.status === 'Propuesta' && act.jointRole === 'collaborator') {
      items.push({
        id,
        kind: 'activity',
        targetTab: 'activities',
        targetId: act._id,
        tone: 'warning',
        icon: 'groups',
        title: 'Invitación a actividad en conjunto',
        message: `${act.organizerDepartmentName || 'Otro departamento'} te invitó a "${act.title}". Registra tu presupuesto individual.`,
        updatedAt: stamp,
      });
    } else if (act.status === 'Cancelada') {
      items.push({
        id,
        kind: 'activity',
        targetTab: 'activities',
        targetId: act._id,
        tone: 'error',
        icon: 'cancel',
        title: 'Propuesta rechazada / cancelada',
        message: `"${act.title}" fue marcada como cancelada.`,
        note: act.mayordomiaNote,
        updatedAt: stamp,
      });
    }
  }

  for (const member of teamMembers) {
    if (member.departmentId !== departmentId) continue;
    const stamp = member.updatedAt || member.createdAt || '';
    const id = `${member._id}:${member.status}:${stamp}`;

    if (member.status === 'Aprobado') {
      items.push({
        id,
        kind: 'team',
        targetTab: 'team',
        targetId: member._id,
        tone: 'success',
        icon: 'how_to_reg',
        title: 'Miembro aprobado',
        message: `${member.fullName} (${formatTeamRole(member)}) fue aprobado(a).`,
        updatedAt: stamp,
      });
    } else if (member.status === 'Rechazado') {
      items.push({
        id,
        kind: 'team',
        targetTab: 'team',
        targetId: member._id,
        tone: 'error',
        icon: 'person_off',
        title: 'Miembro rechazado',
        message: `${member.fullName} (${formatTeamRole(member)}) no fue aprobado(a).`,
        updatedAt: stamp,
      });
    }
  }

  for (const acq of acquisitions) {
    if (acq.departmentId !== departmentId) continue;
    const stamp = acq.updatedAt || acq.createdAt || '';
    const id = `${acq._id}:${acq.status}:${stamp}`;

    if (acq.status === 'Aprobada') {
      const votePart = acq.approvalVote ? ` · Voto: ${acq.approvalVote}` : '';
      items.push({
        id,
        kind: 'acquisition',
        targetTab: 'inventory',
        targetId: acq._id,
        tone: 'success',
        icon: 'check_circle',
        title: '¡Adquisición aprobada!',
        message: `"${acq.name}" fue aprobada por Mayordomía.${votePart}`,
        note: acq.mayordomiaNote,
        updatedAt: stamp,
      });
    } else if (acq.status === 'Comprada') {
      items.push({
        id,
        kind: 'acquisition',
        targetTab: 'inventory',
        targetId: acq._id,
        tone: 'success',
        icon: 'shopping_bag',
        title: 'Adquisición comprada',
        message: `"${acq.name}" fue marcada como comprada.`,
        note: acq.mayordomiaNote,
        updatedAt: stamp,
      });
    } else if (acq.status === 'Observada') {
      items.push({
        id,
        kind: 'acquisition',
        targetTab: 'inventory',
        targetId: acq._id,
        tone: 'warning',
        icon: 'rate_review',
        title: 'Adquisición observada',
        message: `"${acq.name}" requiere ajustes antes de aprobarse.`,
        note: acq.mayordomiaNote,
        updatedAt: stamp,
      });
    } else if (acq.status === 'Cancelada') {
      items.push({
        id,
        kind: 'acquisition',
        targetTab: 'inventory',
        targetId: acq._id,
        tone: 'error',
        icon: 'cancel',
        title: 'Adquisición rechazada / cancelada',
        message: `"${acq.name}" fue marcada como cancelada.`,
        note: acq.mayordomiaNote,
        updatedAt: stamp,
      });
    }
  }

  return items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export function loadSeenNotificationIds(username: string): Set<string> {
  if (!username) return new Set();
  try {
    const raw = window.localStorage.getItem(`mia_seen_notifs_${username}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    // Ignore storage errors (e.g. Safari private mode)
  }
  return new Set();
}

export function saveSeenNotificationIds(username: string, ids: Set<string>): void {
  if (!username) return;
  try {
    window.localStorage.setItem(`mia_seen_notifs_${username}`, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage errors (e.g. Safari private mode)
  }
}
