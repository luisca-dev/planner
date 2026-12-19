import React, { useState } from 'react';
import { useMia } from '../context/MiaContext';
import { APP_BRAND, PLANNING_LABEL } from '../constants/app';
import type { UserDoc } from '../types/mia';
import { getInitials } from '../utils/conflicts';
import { Icon } from '../components/Icon';
import { MiaLogo } from '../components/MiaLogo';
import { DniInput } from '../components/DniInput';

interface LoginStep2Props {
  user: UserDoc;
  onBack: () => void;
}

export const LoginStep2: React.FC<LoginStep2Props> = ({ user, onBack }) => {
  const { departments, loginStep2Verify } = useMia();
  const hasDni = Boolean(user.dni && user.dni.trim());
  const mode: 'dni' | 'phone' = hasDni ? 'dni' : 'phone';
  const [credential, setCredential] = useState('');
  const [error, setError] = useState('');

  const deptName = departments.find((d) => d._id === user.departmentId)?.name || 'Ministerio';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = loginStep2Verify(user, credential, mode);
    if (!ok) {
      setError(
        mode === 'dni'
          ? 'El DNI ingresado no coincide con nuestro registro.'
          : 'El número de teléfono no coincide con nuestro registro.'
      );
    }
  };

  return (
    <div className="min-h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col justify-between">
      <div className="bg-deep-obsidian text-blanco-puro px-page-margin py-5 rounded-b-xl flex items-center gap-gutter-sm">
        <MiaLogo size={26} />
        <div>
          <span className="font-headline text-title-md text-blanco-puro block leading-tight">
            {APP_BRAND.shortName}
          </span>
          <span className="font-body text-body-sm text-light-on-primary-container">
            {APP_BRAND.fullName}
          </span>
        </div>
      </div>

      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col justify-center">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
              Paso 2 de 2
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface mt-2">Verifica tu identidad</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Encontramos tu registro en la base de datos. Ingresa tu {mode === 'dni' ? 'DNI' : 'teléfono'} para continuar.
            </p>
          </div>

          <div className="flex items-center justify-between p-3 rounded-md bg-light-surface-container-low">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <div className="w-10 h-10 rounded-full bg-deep-obsidian text-blanco-puro flex items-center justify-center font-headline text-label-md shrink-0">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0">
                <p className="font-mono text-label-md text-light-on-surface truncate">{user.username}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">{deptName}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="font-label text-label-md text-light-secondary shrink-0"
            >
              Cambiar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {mode === 'dni' ? 'Número de DNI' : 'Número de teléfono'}
              </span>
              {mode === 'dni' ? (
                <DniInput
                  withIcon
                  enforceExactLength={false}
                  placeholder="Ingresa tu DNI"
                  value={credential}
                  onChange={(val) => {
                    setCredential(val);
                    setError('');
                  }}
                />
              ) : (
                <div className="relative flex items-center">
                  <Icon
                    name="phone"
                    className="text-light-outline text-[20px] absolute left-3 pointer-events-none"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={credential}
                    onChange={(e) => {
                      setCredential(e.target.value);
                      setError('');
                    }}
                    placeholder="Ingresa tu teléfono"
                    required
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 font-mono text-body-md text-light-on-surface focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
                  />
                </div>
              )}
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
              <span>Ingresar a {APP_BRAND.shortName}</span>
              <Icon name="arrow_forward" className="text-[18px]" />
            </button>
          </form>
        </div>
      </main>

      <footer className="px-page-margin pb-gutter-lg text-center">
        <p className="font-body text-body-sm text-light-outline">
          {!user.profileCompleted
            ? 'En tu 1er ingreso te pediremos completar tus datos.'
            : `${PLANNING_LABEL} · ${APP_BRAND.shortName}`}
        </p>
      </footer>
    </div>
  );
};
