import React from 'react';
import { EXTERNAL_SPACE, VIRTUAL_SPACE } from '../../constants/db';
import { Icon } from '../../components/Icon';

interface ActivitySpacesPickerProps {
  label: string;
  spaces: string[];
  selectedSpaces: string[];
  onToggleSpace: (space: string) => void;
  externalLocation: string;
  onChangeExternalLocation: (value: string) => void;
  virtualLink: string;
  onChangeVirtualLink: (value: string) => void;
  showValidationHint?: boolean;
}

export const ActivitySpacesPicker: React.FC<ActivitySpacesPickerProps> = ({
  label,
  spaces,
  selectedSpaces,
  onToggleSpace,
  externalLocation,
  onChangeExternalLocation,
  virtualLink,
  onChangeVirtualLink,
  showValidationHint = false,
}) => {
  const hasExternalSpace = selectedSpaces.includes(EXTERNAL_SPACE);
  const hasVirtualSpace = selectedSpaces.includes(VIRTUAL_SPACE);

  return (
    <div className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md text-light-on-surface-variant">{label}</span>
      {spaces.length === 0 ? (
        <p className="font-body text-body-sm text-light-outline">
          No hay espacios cargados en la base de datos.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {spaces.map((sp) => {
            const selected = selectedSpaces.includes(sp);
            return (
              <button
                key={sp}
                type="button"
                onClick={() => onToggleSpace(sp)}
                aria-pressed={selected}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full font-label text-label-sm border transition-colors ${
                  selected
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                }`}
              >
                <Icon name={selected ? 'check_circle' : 'add'} className="text-[15px]" />
                <span>{sp}</span>
              </button>
            );
          })}
        </div>
      )}

      {hasExternalSpace && (
        <label className="flex flex-col gap-gutter-xs mt-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Lugar del evento (externo)
          </span>
          <div className="relative flex items-center">
            <Icon
              name="location_on"
              className="text-light-outline text-[20px] absolute left-3 pointer-events-none"
            />
            <input
              type="text"
              value={externalLocation}
              onChange={(e) => onChangeExternalLocation(e.target.value)}
              placeholder="Ej. Parque Zonal, Campo Deportivo, Casa de familia..."
              required
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </div>
        </label>
      )}

      {hasVirtualSpace && (
        <label className="flex flex-col gap-gutter-xs mt-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Enlace de la reunión virtual (opcional)
          </span>
          <div className="relative flex items-center">
            <Icon
              name="videocam"
              className="text-light-outline text-[20px] absolute left-3 pointer-events-none"
            />
            <input
              type="text"
              value={virtualLink}
              onChange={(e) => onChangeVirtualLink(e.target.value)}
              placeholder="Ej. https://meet.google.com/... o enlace de Zoom / Teams"
              className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-3 text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-2 focus:ring-light-secondary/20 focus:outline-none"
            />
          </div>
        </label>
      )}

      {showValidationHint && (
        <span
          className={`font-body text-body-sm ${
            selectedSpaces.length === 0 ? 'text-light-error' : 'text-light-outline'
          }`}
        >
          {selectedSpaces.length === 0
            ? 'Selecciona al menos un espacio.'
            : 'Puedes elegir uno o más espacios.'}
        </span>
      )}
    </div>
  );
};
