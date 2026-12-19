import React, { useState } from 'react';
import { useMia } from '../context/MiaContext';
import { APP_BRAND, PLANNING_LABEL } from '../constants/app';
import type { UserDoc } from '../types/mia';
import { Icon } from '../components/Icon';
import { MiaLogo } from '../components/MiaLogo';
import { SyncStatusBadge } from '../components/SyncStatusBadge';

interface LoginStep1Props {
  onUserFound: (user: UserDoc) => void;
  onOpenSettings: () => void;
}

export const LoginStep1: React.FC<LoginStep1Props> = ({ onUserFound, onOpenSettings }) => {
  const { loginStep1Lookup, syncStatus, isRemoteLocked } = useMia();
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = loginStep1Lookup(username);
    if (!found) {
      setError('No encontramos ese usuario. Verifica nombre.apellido o revisa la conexión en Offline / Online.');
      return;
    }
    setError('');
    onUserFound(found);
  };

  return (
    <div className="min-h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col justify-between">
      <div className="bg-deep-obsidian text-blanco-puro px-page-margin pt-8 pb-7 rounded-b-xl flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <MiaLogo size={28} />
            <span className="font-headline text-title-lg text-blanco-puro">{APP_BRAND.shortName}</span>
          </div>

          <SyncStatusBadge
            syncStatus={syncStatus}
            interactive={!isRemoteLocked}
            onClick={onOpenSettings}
            className="px-3 py-1.5"
          />
        </div>

        <div>
          <h1 className="font-headline text-headline-lg text-blanco-puro">{APP_BRAND.fullName}</h1>
          <p className="font-body text-body-sm text-light-on-primary-container mt-1">
            {APP_BRAND.tagline}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['Ministerios', 'Inventario', 'Actividades'].map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm"
            >
              <Icon name="check" className="text-[14px] text-violeta-check" />
              {item}
            </span>
          ))}
        </div>
      </div>

      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col justify-center gap-gutter-md">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
              Paso 1 de 2
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface mt-2">Iniciar sesión</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Ingresa tu credencial asignada para continuar.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">Usuario</span>
              <div className="relative flex items-center">
                <Icon name="person" className="text-light-outline text-[20px] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                  }}
                  placeholder="Ejemplo: juan.perez"
                  autoCapitalize="none"
                  autoCorrect="off"
                  required
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 font-mono text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                />
              </div>
            </label>

            {error && (
              <div className="flex items-start gap-2 p-2.5 rounded-md bg-light-error-container text-light-on-error-container">
                <Icon name="error" className="text-[18px] shrink-0 mt-0.5" />
                <p className="font-body text-body-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
            >
              <span>Continuar</span>
              <Icon name="arrow_forward" className="text-[18px]" />
            </button>
          </form>
        </div>
      </main>

      <footer className="px-page-margin pb-gutter-lg text-center">
        <p className="font-body text-body-sm text-light-outline">
          {PLANNING_LABEL} · Los accesos son administrados por Mayordomía.
        </p>
      </footer>
    </div>
  );
};
