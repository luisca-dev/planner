import React, { useMemo, useState } from 'react';
import { useMia } from '../../context/MiaContext';
import type { TeamMemberStatus } from '../../types/mia';
import { getInitials } from '../../utils/conflicts';
import { Icon } from '../../components/Icon';
import { StatusIcon } from '../../components/StatusIcon';

type TeamStatusFilter = 'Todos' | 'Propuestos' | 'Aprobado' | 'Rechazado';

function isPendingStatus(status: TeamMemberStatus): boolean {
  return status === 'Propuesto' || status === 'En Junta';
}

export const MayordomiaTeamDesktop: React.FC = () => {
  const { departments, teamMembers, reviewTeamMembers } = useMia();

  const [deptSearch, setDeptSearch] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>(() => {
    const firstWithPending = departments.find((d) =>
      teamMembers.some((m) => m.departmentId === d._id && isPendingStatus(m.status))
    );
    return firstWithPending?._id ?? 'all';
  });
  const [statusFilter, setStatusFilter] = useState<TeamStatusFilter>('Todos');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [approvalVote, setApprovalVote] = useState('');
  const [mayordomiaNote, setMayordomiaNote] = useState('');
  const [voteError, setVoteError] = useState(false);
  const [saving, setSaving] = useState(false);

  const deptById = useMemo(
    () => new Map(departments.map((d) => [d._id, d])),
    [departments]
  );

  const deptStats = useMemo(() => {
    const stats = new Map<string, { total: number; pending: number; approved: number }>();
    for (const d of departments) {
      stats.set(d._id, { total: 0, pending: 0, approved: 0 });
    }
    for (const m of teamMembers) {
      const entry = stats.get(m.departmentId) || { total: 0, pending: 0, approved: 0 };
      entry.total += 1;
      if (isPendingStatus(m.status)) entry.pending += 1;
      if (m.status === 'Aprobado') entry.approved += 1;
      stats.set(m.departmentId, entry);
    }
    return stats;
  }, [departments, teamMembers]);

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter((d) => d.name.toLowerCase().includes(q));
  }, [departments, deptSearch]);

  const deptMembers = useMemo(() => {
    if (selectedDeptId === 'all') return teamMembers;
    return teamMembers.filter((m) => m.departmentId === selectedDeptId);
  }, [teamMembers, selectedDeptId]);

  const visibleMembers = useMemo(() => {
    if (statusFilter === 'Todos') return deptMembers;
    if (statusFilter === 'Propuestos') {
      return deptMembers.filter((m) => isPendingStatus(m.status));
    }
    return deptMembers.filter((m) => m.status === statusFilter);
  }, [deptMembers, statusFilter]);

  const handleSelectDept = (deptId: string) => {
    setSelectedDeptId(deptId);
    setSelectedIds(new Set());
    setVoteError(false);
    setMayordomiaNote('');
  };

  const allVisibleSelected =
    visibleMembers.length > 0 && visibleMembers.every((m) => selectedIds.has(m._id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      const next = new Set(selectedIds);
      for (const m of visibleMembers) next.delete(m._id);
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      for (const m of visibleMembers) next.add(m._id);
      setSelectedIds(next);
    }
  };

  const toggleMember = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBatchApprove = async () => {
    if (selectedIds.size === 0) return;
    if (!approvalVote.trim()) {
      setVoteError(true);
      return;
    }
    setVoteError(false);
    setSaving(true);
    try {
      await reviewTeamMembers(
        Array.from(selectedIds),
        'Aprobado',
        approvalVote.trim(),
        mayordomiaNote
      );
      setSelectedIds(new Set());
      setMayordomiaNote('');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchReject = async () => {
    if (selectedIds.size === 0) return;
    setVoteError(false);
    setSaving(true);
    try {
      await reviewTeamMembers(Array.from(selectedIds), 'Rechazado', undefined, mayordomiaNote);
      setSelectedIds(new Set());
      setMayordomiaNote('');
    } finally {
      setSaving(false);
    }
  };

  const totalPending = teamMembers.filter((m) => isPendingStatus(m.status)).length;
  const totalApproved = teamMembers.filter((m) => m.status === 'Aprobado').length;
  const activeDeptName =
    selectedDeptId === 'all'
      ? 'Todos los departamentos'
      : deptById.get(selectedDeptId)?.name || 'Departamento';

  const deptPendingCount = deptMembers.filter((m) => isPendingStatus(m.status)).length;
  const deptApprovedCount = deptMembers.filter((m) => m.status === 'Aprobado').length;
  const deptRejectedCount = deptMembers.filter((m) => m.status === 'Rechazado').length;

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Left Pane: Departments */}
      <aside className="w-80 shrink-0 border-r border-light-outline-variant bg-light-surface-container-lowest flex flex-col overflow-hidden">
        <div className="p-4 border-b border-light-outline-variant flex flex-col gap-3">
          <h2 className="font-headline text-title-md text-light-on-surface">
            Departamentos / Ministerios
          </h2>
          <div className="relative">
            <Icon
              name="search"
              className="text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              placeholder="Buscar departamento..."
              className="w-full rounded-md border border-light-outline-variant bg-light-surface pl-9 pr-3 py-2 text-body-sm text-light-on-surface focus:border-light-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleSelectDept('all')}
            className={`w-full text-left px-3 py-2.5 rounded-md transition-colors flex items-center justify-between gap-2 ${
              selectedDeptId === 'all'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface hover:bg-light-surface-container-low'
            }`}
          >
            <div className="min-w-0">
              <p className="font-label text-label-md truncate">Todos los departamentos</p>
              <p
                className={`font-mono text-mono-sm ${
                  selectedDeptId === 'all' ? 'text-light-on-primary-container' : 'text-light-outline'
                }`}
              >
                {totalApproved} aprobados · {teamMembers.length} total
              </p>
            </div>
            {totalPending > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-label-sm shrink-0">
                {totalPending}
              </span>
            )}
          </button>

          {filteredDepartments.map((dept) => {
            const st = deptStats.get(dept._id) || { total: 0, pending: 0, approved: 0 };
            const active = selectedDeptId === dept._id;
            return (
              <button
                key={dept._id}
                type="button"
                onClick={() => handleSelectDept(dept._id)}
                className={`w-full text-left px-3 py-2.5 rounded-md transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-label text-label-md truncate">{dept.name}</p>
                  <p
                    className={`font-mono text-mono-sm ${
                      active ? 'text-light-on-primary-container' : 'text-light-outline'
                    }`}
                  >
                    {st.approved} aprobados · {st.total} total
                  </p>
                </div>
                {st.pending > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-label-sm shrink-0">
                    {st.pending}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Pane: Member table + Batch approval bar */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-light-surface">
        {/* Header & Status Filter */}
        <div className="shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {activeDeptName}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {deptMembers.length} miembro(s) registrado(s) · {deptPendingCount} pendiente(s) de voto
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: 'Todos', label: `Todos (${deptMembers.length})` },
                { key: 'Propuestos', label: `Propuestos (${deptPendingCount})` },
                { key: 'Aprobado', label: `Aprobados (${deptApprovedCount})` },
                { key: 'Rechazado', label: `Rechazados (${deptRejectedCount})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto p-6">
          {visibleMembers.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-10 text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No hay miembros en esta categoría.
              </p>
            </div>
          ) : (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant uppercase tracking-wide">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todos los miembros visibles"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded accent-violeta-check cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">Miembro</th>
                    {selectedDeptId === 'all' && <th className="py-3 px-3">Departamento</th>}
                    <th className="py-3 px-3">DNI / Celular</th>
                    <th className="py-3 px-3">Profesión</th>
                    <th className="py-3 px-3">Cargo</th>
                    <th className="py-3 px-3">Estado</th>
                    <th className="py-3 px-4">Voto / Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60 text-body-sm">
                  {visibleMembers.map((member) => {
                    const checked = selectedIds.has(member._id);
                    const deptName = deptById.get(member.departmentId)?.name || '—';
                    const statusLabel =
                      member.status === 'Aprobado'
                        ? 'Aprobado'
                        : member.status === 'Rechazado'
                          ? 'Rechazado'
                          : member.status === 'En Junta'
                            ? 'En Junta'
                            : 'Propuesto';
                    const statusStyle =
                      member.status === 'Aprobado'
                        ? { cls: 'bg-success-container text-on-success-container', icon: 'check_circle' }
                        : member.status === 'Rechazado'
                          ? { cls: 'bg-light-error-container text-light-on-error-container', icon: 'cancel' }
                          : { cls: 'bg-warning-container text-on-warning-container', icon: 'schedule' };

                    return (
                      <tr
                        key={member._id}
                        onClick={() => toggleMember(member._id)}
                        className={`cursor-pointer transition-colors ${
                          checked
                            ? 'bg-light-secondary-container/30'
                            : 'hover:bg-light-surface-container-low/60'
                        }`}
                      >
                        <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar a ${member.fullName}`}
                            checked={checked}
                            onChange={() => toggleMember(member._id)}
                            className="w-4 h-4 rounded accent-violeta-check cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center font-headline text-label-sm shrink-0">
                              {getInitials(member.fullName)}
                            </div>
                            <span className="font-title text-body-md text-light-on-surface font-semibold">
                              {member.fullName}
                            </span>
                          </div>
                        </td>
                        {selectedDeptId === 'all' && (
                          <td className="py-3 px-3 text-light-on-surface-variant">{deptName}</td>
                        )}
                        <td className="py-3 px-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          <div>{member.dni || '—'}</div>
                          <div className="text-light-outline">{member.phone || ''}</div>
                        </td>
                        <td className="py-3 px-3 text-light-on-surface-variant">
                          {member.profession || '—'}
                        </td>
                        <td className="py-3 px-3 text-light-on-surface font-medium">
                          {member.roleTitle}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusStyle.cls}`}
                          >
                            <StatusIcon
                              icon={statusStyle.icon}
                              badgeClass={statusStyle.cls}
                              label={statusLabel}
                            />
                            <span>{statusLabel}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 font-body text-body-sm text-light-on-surface-variant">
                          {member.approvalVote || member.mayordomiaNote ? (
                            <div className="flex flex-col gap-0.5">
                              {member.approvalVote && (
                                <span className="text-success font-medium">{member.approvalVote}</span>
                              )}
                              {member.mayordomiaNote && (
                                <span className="text-light-on-surface-variant text-label-sm">
                                  Nota: {member.mayordomiaNote}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-light-outline">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Sticky Bottom Batch Approval Bar */}
        <div className="shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
              {selectedIds.size} seleccionado(s)
            </span>
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds(new Set());
                  setVoteError(false);
                }}
                className="font-label text-label-md text-light-outline hover:text-light-on-surface"
              >
                Limpiar selección
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 flex-1 justify-end">
            <div className="flex flex-col min-w-[240px] max-w-sm flex-1">
              <input
                type="text"
                value={approvalVote}
                onChange={(e) => {
                  setApprovalVote(e.target.value);
                  if (voteError && e.target.value.trim()) setVoteError(false);
                }}
                placeholder="Voto / Junta (ej. Junta Administrativa 2026 — 21 de Noviembre)"
                aria-label="Voto o Junta de aprobación"
                className={`w-full rounded-md border px-3 py-2 text-body-sm text-light-on-surface bg-light-surface focus:outline-none focus:ring-2 ${
                  voteError
                    ? 'border-light-error focus:ring-light-error/20'
                    : 'border-light-outline-variant focus:border-light-secondary focus:ring-light-secondary/20'
                }`}
              />
              {voteError && (
                <span className="font-label text-label-sm text-light-error mt-0.5">
                  Ingresa el voto o junta de aprobación antes de aprobar.
                </span>
              )}
            </div>

            <div className="flex flex-col min-w-[220px] max-w-xs flex-1">
              <input
                type="text"
                value={mayordomiaNote}
                onChange={(e) => setMayordomiaNote(e.target.value)}
                placeholder="Nota de Mayordomía (opcional)"
                aria-label="Nota de Mayordomía"
                className="w-full rounded-md border border-light-outline-variant px-3 py-2 text-body-sm text-light-on-surface bg-light-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={selectedIds.size === 0 || saving}
              onClick={handleBatchReject}
              className="px-4 py-2 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40"
            >
              <Icon name="cancel" className="text-[18px]" />
              <span>Rechazar</span>
            </button>

            <button
              type="button"
              disabled={selectedIds.size === 0 || saving}
              onClick={handleBatchApprove}
              className="px-5 py-2 rounded-md bg-success text-on-success font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-40"
            >
              <Icon name="how_to_vote" className="text-[18px]" />
              <span>{saving ? 'Guardando...' : 'Aprobar seleccionados'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
