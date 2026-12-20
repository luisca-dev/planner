import type { ActivityDoc, TeamMemberDoc } from '../types/mia';

export interface MiaNotification {
  id: string;
  kind: 'activity' | 'team';
  targetTab: 'activities' | 'team';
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
  teamMembers: TeamMemberDoc[]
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
        message: `${member.fullName} (${member.roleTitle}) fue aprobado(a).`,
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
        message: `${member.fullName} (${member.roleTitle}) no fue aprobado(a).`,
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
