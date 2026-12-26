import React, { useEffect, useState } from 'react';
import LZString from 'lz-string';
import { useMia } from '../context/MiaContext';
import {
  EXPORT_FILENAME_PREFIX,
  LS_REMOTE_DB,
  LS_SESSION_USER,
  SYNC_STATUS_LABELS,
} from '../constants/db';
import { Icon } from '../components/Icon';
import { ConfirmModal } from '../components/ConfirmModal';
import { BottomSheet } from '../components/BottomSheet';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { db, currentUser, users, isRemoteLocked, syncStatus, syncError, switchRemoteDb, showToast, reloadAllDocs } = useMia();
  const isMayordomia = currentUser?.role === 'mayordomia';
  const isEmptyDb = users.length === 0;
  const canBootstrapImport = !isMayordomia && !isRemoteLocked && isEmptyDb;
  const [remoteUrl, setRemoteUrl] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [importing, setImporting] = useState(false);
  const [isConfirmNukeOpen, setIsConfirmNukeOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRemoteUrl(localStorage.getItem(LS_REMOTE_DB) || '');
    }
  }, [isOpen]);

  useEffect(() => {
    if (remoteUrl.trim()) {
      const compressed = LZString.compressToEncodedURIComponent(remoteUrl.trim());
      setShareUrl(`${window.location.origin}${window.location.pathname}#${compressed}`);
    } else {
      setShareUrl('');
    }
  }, [remoteUrl]);

  if (!isOpen) return null;

  const handleSave = async () => {
    const clean = remoteUrl.trim();
    if (clean && !clean.startsWith('http://') && !clean.startsWith('https://')) {
      showToast('La URL debe empezar con http:// o https://', 'error');
      return;
    }
    const prevUrl = (localStorage.getItem(LS_REMOTE_DB) || '').trim();
    setSavingUrl(true);
    try {
      await switchRemoteDb(clean || null);
      if (clean && clean !== prevUrl) {
        showToast('Conectando a la nueva base de datos...', 'success');
      } else {
        onClose();
      }
    } finally {
      setSavingUrl(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    showToast('Enlace mágico copiado al portapapeles', 'success');
  };

  const handleExport = async () => {
    if (!db) return;
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const allDocs = await db.allDocs({ include_docs: true });
      const docs = allDocs.rows
        .map((r) => r.doc)
        .filter((d) => d && !d._id.startsWith('_design'));
      zip.file('mia_docs.json', JSON.stringify(docs, null, 2));
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${EXPORT_FILENAME_PREFIX}${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Respaldo descargado', 'success');
    } catch (err) {
      console.error(err);
      showToast('Error al exportar respaldo', 'error');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !db) return;
    setImporting(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(file);
      const entry = zip.file('mia_docs.json');
      if (!entry) {
        showToast('El archivo ZIP no contiene mia_docs.json', 'error');
        return;
      }
      const raw = await entry.async('string');
      const docs = JSON.parse(raw) as Array<Record<string, unknown>>;
      for (const d of docs) {
        const clean = { ...d };
        delete clean._rev;
        try {
          const existing = await db.get(String(clean._id));
          await db.put({ ...clean, _rev: existing._rev });
        } catch {
          await db.put(clean);
        }
      }
      await reloadAllDocs();
      showToast(`Importados ${docs.length} registros`, 'success');
      if (canBootstrapImport) {
        onClose();
      }
    } catch (err) {
      console.error(err);
      showToast('Error al importar respaldo', 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleNukeDb = async () => {
    if (!db) return;
    try {
      await Promise.race([
        db.destroy(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('IndexedDB destroy timeout')), 2000)
        ),
      ]);
    } catch {
      // Reload even if another tab holds an IndexedDB lock
    }
    localStorage.removeItem(LS_SESSION_USER);
    window.location.reload();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Sincronización y Datos"
      subtitle="Conexión remota y respaldos"
    >

        {/* Estado actual */}
        <div className="p-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Estado de conexión</span>
            <span className="font-mono text-mono-sm text-light-on-surface uppercase">
              {SYNC_STATUS_LABELS[syncStatus]}
            </span>
          </div>
          {syncError && (
            <p className="font-body text-body-sm text-light-error">{syncError}</p>
          )}
        </div>

        {/* URL CouchDB */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md text-light-on-surface">URL de CouchDB</span>

          <input
            type="url"
            value={remoteUrl}
            onChange={(e) => setRemoteUrl(e.target.value)}
            placeholder="https://usuario:clave@servidor.com/db"
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-mono text-body-sm text-light-on-surface focus:border-light-secondary focus:outline-none"
          />

          <button
            type="button"
            onClick={handleSave}
            disabled={savingUrl}
            className="w-full py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg disabled:opacity-60"
          >
            {savingUrl ? 'Cambiando base de datos...' : 'Guardar y sincronizar'}
          </button>

          {isMayordomia && shareUrl && (
            <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Enlace mágico para compartir con directores:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1.5 font-mono text-mono-sm text-light-on-surface-variant"
                />
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="px-3 py-1.5 rounded-md bg-light-secondary text-light-on-secondary font-label text-label-md shrink-0"
                >
                  Copiar
                </button>
              </div>
            </div>
          )}
        </div>

        {canBootstrapImport && (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-start gap-2">
              <Icon name="upload_file" className="text-[20px] text-light-secondary shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Inicializar base de datos vacía
                </span>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No hay usuarios registrados aún. Sube el archivo .zip inicial para poblar esta base de datos.
                </p>
              </div>
            </div>
            <label
              className={`w-full py-2.5 px-3 rounded-md bg-light-secondary text-light-on-secondary font-label text-label-md flex items-center justify-center gap-1.5 ${
                importing || syncStatus === 'syncing' ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              <Icon name="upload" className="text-[18px]" />
              {importing ? 'Importando...' : 'Importar .zip inicial'}
              <input
                type="file"
                accept=".zip"
                disabled={importing || syncStatus === 'syncing'}
                onChange={handleImport}
                className="hidden"
              />
            </label>
          </div>
        )}

        {isMayordomia && (
          <>
            {/* Respaldo y utilidades (solo Mayordomía) */}
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={handleExport}
                className="py-2.5 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface flex items-center justify-center gap-1.5"
              >
                <Icon name="download" className="text-[18px]" />
                Exportar .zip
              </button>

              <label
                className={`py-2.5 px-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface flex items-center justify-center gap-1.5 ${
                  importing ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <Icon name="upload" className="text-[18px]" />
                {importing ? 'Importando...' : 'Importar .zip'}
                <input type="file" accept=".zip" disabled={importing} onChange={handleImport} className="hidden" />
              </label>
            </div>

            <button
              type="button"
              onClick={() => setIsConfirmNukeOpen(true)}
              className="w-full py-2.5 px-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
            >
              Borrar DB local
            </button>
          </>
        )}

      <ConfirmModal
        isOpen={isConfirmNukeOpen}
        onClose={() => setIsConfirmNukeOpen(false)}
        onConfirm={handleNukeDb}
        title="Borrar base de datos local"
        message="Esta acción eliminará los datos locales de este dispositivo y cerrará tu sesión. Los datos ya sincronizados en CouchDB no se pierden."
        confirmText="Borrar todo"
        type="danger"
      />
    </BottomSheet>
  );
};
