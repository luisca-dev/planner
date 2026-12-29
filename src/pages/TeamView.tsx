import React, { useState } from 'react';
import { useMia } from '../context/MiaContext';
import { useFocusHighlight } from '../hooks/useFocusHighlight';
import { UI_LABELS } from '../constants/app';
import type { TeamMemberDoc } from '../types/mia';
import { formatTeamRole, getInitials, isTeamMemberPending, sanitizeDni } from '../utils/conflicts';
import { Icon } from '../components/Icon';
import { SectionHeader } from '../components/SectionHeader';
import { FilterTabs } from '../components/FilterTabs';
import { StatusIcon } from '../components/StatusIcon';
import { BottomSheet } from '../components/BottomSheet';
import { DniInput } from '../components/DniInput';

type TeamFilter = 'Todos' | 'Aprobado' | 'Propuesto';

interface TeamViewProps {
  focusMemberId?: string | null;
  focusNonce?: number;
}

export const TeamView: React.FC<TeamViewProps> = ({ focusMemberId, focusNonce }) => {
  const {
    currentDepartment,
    isElderAdvisor,
    teamMembers,
    teamRoles,
    proposeTeamMember,
    updateTeamMember,
  } = useMia();
  const [filter, setFilter] = useState<TeamFilter>('Todos');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberDoc | null>(null);
  const [fullName, setFullName] = useState('');
  const [dni, setDni] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [profession, setProfession] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [roleDetail, setRoleDetail] = useState('');
  const [saving, setSaving] = useState(false);
  const highlightedId = useFocusHighlight(
    focusMemberId,
    focusNonce,
    'team-card',
    () => setFilter('Todos')
  );

  if (!currentDepartment) return null;

  const openCreateModal = () => {
    setEditingMember(null);
    setFullName('');
    setDni('');
    setPhone('');
    setAddress('');
    setProfession('');
    setRoleTitle('');
    setRoleDetail('');
    setIsModalOpen(true);
  };

  const openEditModal = (member: TeamMemberDoc) => {
    setEditingMember(member);
    setFullName(member.fullName || '');
    setDni(sanitizeDni(member.dni || ''));
    setPhone(member.phone || '');
    setAddress(member.address || '');
    setProfession(member.profession || '');
    setRoleTitle(member.roleTitle || '');
    setRoleDetail(member.roleDetail || '');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingMember(null);
  };

  const myTeam = teamMembers.filter((m) => m.departmentId === currentDepartment._id);
  const approvedCount = myTeam.filter((m) => m.status === 'Aprobado').length;
  const pendingCount = myTeam.filter((m) => isTeamMemberPending(m.status)).length;

  const visible =
    filter === 'Todos'
      ? myTeam
      : filter === 'Propuesto'
        ? myTeam.filter((m) => isTeamMemberPending(m.status))
        : myTeam.filter((m) => m.status === filter);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !fullName.trim() ||
      !roleTitle.trim() ||
      (dni.length > 0 && dni.length !== 8)
    ) {
      return;
    }
    setSaving(true);
    try {
      const payload = { fullName, dni, phone, address, profession, roleTitle, roleDetail };
      if (editingMember) {
        await updateTeamMember(editingMember._id, payload);
      } else {
        await proposeTeamMember(payload);
      }
      setFullName('');
      setDni('');
      setPhone('');
      setAddress('');
      setProfession('');
      setRoleTitle('');
      setRoleDetail('');
      closeModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <SectionHeader
        title="Ministerio"
        subtitle={
          <span className="inline-flex items-center gap-1.5 flex-wrap">
            <span>Equipo de trabajo: {approvedCount}</span>
            <Icon name="check_circle" className="text-[15px] text-success" />
            <span>, {pendingCount}</span>
            <Icon name="schedule" className="text-[15px] text-warning" />
          </span>
        }
        action={
          isElderAdvisor
            ? undefined
            : {
                label: UI_LABELS.propose,
                icon: 'person_add',
                onClick: openCreateModal,
              }
        }
      />

      <FilterTabs
        tabs={[
          { key: 'Todos' as TeamFilter, label: `Todos (${myTeam.length})` },
          { key: 'Aprobado' as TeamFilter, label: `Aprobados (${approvedCount})`, icon: 'check_circle' },
          { key: 'Propuesto' as TeamFilter, label: `Propuestos (${pendingCount})`, icon: 'schedule' },
        ]}
        activeKey={filter}
        onChange={setFilter}
        ariaLabel="Estados de miembros"
      />

      <section className="flex flex-col gap-gutter-sm">
        {visible.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay miembros en esta categoría.
            </p>
          </div>
        ) : (
          visible.map((member) => {
            const statusLabel =
              member.status === 'Aprobado'
                ? 'Aprobado'
                : member.status === 'Rechazado'
                  ? 'Rechazado'
                  : 'Propuesto';
            const statusStyle =
              member.status === 'Aprobado'
                ? { cls: 'bg-success-container text-on-success-container', icon: 'check_circle' }
                : member.status === 'Rechazado'
                  ? { cls: 'bg-light-error-container text-light-on-error-container', icon: 'cancel' }
                  : { cls: 'bg-warning-container text-on-warning-container', icon: 'schedule' };

            const isEditable = !isElderAdvisor && isTeamMemberPending(member.status);

            return (
              <article
                id={`team-card-${member._id}`}
                key={member._id}
                className={`bg-light-surface-container-lowest border rounded-lg p-gutter-md flex items-center gap-gutter-sm transition-shadow ${
                  highlightedId === member._id
                    ? 'border-light-secondary ring-2 ring-light-secondary/40'
                    : 'border-light-outline-variant'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center font-headline text-label-md shrink-0">
                  {getInitials(member.fullName)}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-title text-title-md text-light-on-surface leading-snug">
                    <StatusIcon icon={statusStyle.icon} badgeClass={statusStyle.cls} label={statusLabel} />
                    {member.fullName}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate">{formatTeamRole(member)}</p>
                  {(member.dni || member.phone) && (
                    <p className="font-mono text-mono-sm text-light-outline tabular-nums truncate">
                      {[member.dni ? `DNI: ${member.dni}` : '', member.phone ? `Cel: ${member.phone}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                  {member.status === 'Aprobado' && member.approvalVote && (
                    <p className="font-body text-label-sm text-success truncate">
                      {member.approvalVote}
                    </p>
                  )}
                  {member.mayordomiaNote && (
                    <p className="font-body text-label-sm text-light-on-surface-variant truncate">
                      Nota: {member.mayordomiaNote}
                    </p>
                  )}
                </div>
                {isEditable && (
                  <button
                    type="button"
                    onClick={() => openEditModal(member)}
                    aria-label={`Editar a ${member.fullName}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-light-secondary hover:bg-light-secondary-container/40 font-label text-label-sm shrink-0"
                  >
                    <Icon name="edit" className="text-[16px]" />
                    <span>Editar</span>
                  </button>
                )}
              </article>
            );
          })
        )}
      </section>

      <BottomSheet
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingMember ? 'Editar miembro' : 'Proponer miembro'}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Nombre completo del hermano</span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ej. Mateo Vargas"
              required
              className="w-full rounded-md border border-light-outline-variant px-3 py-2.5 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Número de DNI (opcional)
            </span>
            <DniInput
              value={dni}
              onChange={setDni}
              required={false}
              enforceExactLength={dni.length > 0}
            />
            <span className="font-body text-body-sm text-light-outline">
              Opcional al proponer; puedes completarlo luego para ubicar al hermano en Secretaría y Tesorería.
            </span>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Número de celular (opcional)
            </span>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej. 987654321"
              className="w-full rounded-md border border-light-outline-variant px-3 py-2.5 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Dirección (opcional)
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ej. Av. Larco 420, Trujillo"
              className="w-full rounded-md border border-light-outline-variant px-3 py-2.5 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Profesión (opcional)
            </span>
            <input
              type="text"
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              placeholder="Ej. Docente, Ingeniero, Contador..."
              className="w-full rounded-md border border-light-outline-variant px-3 py-2.5 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">Cargo o responsabilidad</span>
            <select
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              required
              disabled={teamRoles.length === 0 && !roleTitle}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none disabled:opacity-60"
            >
              <option value="" disabled>
                {teamRoles.length === 0 ? 'Sin cargos cargados en la DB' : 'Selecciona un cargo'}
              </option>
              {roleTitle && !teamRoles.includes(roleTitle) && (
                <option value={roleTitle}>{roleTitle}</option>
              )}
              {teamRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Detalle o especialidad del cargo (opcional)
            </span>
            <input
              type="text"
              value={roleDetail}
              onChange={(e) => setRoleDetail(e.target.value)}
              placeholder="Ej. Escuela Sabática Joven, Nuevo Tiempo, Clase de Cuna..."
              className="w-full rounded-md border border-light-outline-variant px-3 py-2.5 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-gutter-sm py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg disabled:opacity-50"
          >
            <Icon name={editingMember ? 'save' : 'send'} className="text-[18px]" />
            <span>
              {saving
                ? 'Guardando...'
                : editingMember
                  ? UI_LABELS.saveChanges
                  : UI_LABELS.sendProposal}
            </span>
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
