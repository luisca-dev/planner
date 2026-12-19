import React, { useState } from 'react';
import { useMia } from '../context/MiaContext';
import { APP_BRAND } from '../constants/app';
import { sanitizeDni } from '../utils/conflicts';
import { Icon } from '../components/Icon';
import { MiaLogo } from '../components/MiaLogo';
import { DniInput } from '../components/DniInput';

function normalizeInitialUnit(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) return `UA ${trimmed}`;
  return trimmed;
}

export const CompleteProfile: React.FC = () => {
  const { currentUser, actionUnits, completeUserProfile } = useMia();
  const [dni, setDni] = useState(sanitizeDni(currentUser?.dni || ''));
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [actionUnit, setActionUnit] = useState(normalizeInitialUnit(currentUser?.actionUnit));
  const [address, setAddress] = useState(currentUser?.address || '');
  const [profession, setProfession] = useState(currentUser?.profession || '');
  const [saving, setSaving] = useState(false);

  if (!currentUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await completeUserProfile({ dni, phone, actionUnit, address, profession });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col">
      <div className="bg-deep-obsidian text-blanco-puro px-page-margin py-5 rounded-b-xl flex items-center gap-gutter-sm">
        <MiaLogo size={26} />
        <div>
          <span className="font-headline text-title-md text-blanco-puro block leading-tight">
            {APP_BRAND.shortName}
          </span>
          <span className="font-body text-body-sm text-light-on-primary-container">{APP_BRAND.tagline}</span>
        </div>
      </div>

      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-md">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
              <Icon name="person_edit" className="text-[14px]" />
              1er ingreso · Completa tus datos
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface mt-2">
              Bienvenido, {currentUser.fullName}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Por única vez tras tu primer acceso, completa tu DNI, teléfono y Unidad de Acción para habilitar tu ministerio.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">Número de DNI</span>
              <DniInput withIcon value={dni} onChange={setDni} />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">Número de teléfono</span>
              <div className="relative flex items-center">
                <Icon name="phone" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 987654321"
                  required
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">Unidad de Acción</span>
              <select
                value={actionUnit}
                onChange={(e) => setActionUnit(e.target.value)}
                required
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
              >
                <option value="" disabled>
                  Selecciona tu Unidad de Acción
                </option>
                {actionUnits.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
              <span className="font-body text-body-sm text-light-outline">
                Grupo pequeño de Escuela Sabática al que perteneces.
              </span>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">Dirección</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ej. Av. Larco 420, Trujillo"
                required
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">Profesión</span>
              <input
                type="text"
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="Ej. Docente, Ingeniero, Contador..."
                required
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg disabled:opacity-60"
            >
              <Icon name="check_circle" className="text-[18px]" />
              <span>{saving ? 'Guardando...' : 'Guardar datos y entrar'}</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
