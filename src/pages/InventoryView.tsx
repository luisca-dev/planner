import React from 'react';
import { Icon } from '../components/Icon';
import { SectionHeader } from '../components/SectionHeader';

export const InventoryView: React.FC = () => {
  return (
    <div className="flex flex-col gap-gutter-md">
      <SectionHeader
        title="Inventario"
        subtitle="Control de bienes, préstamos y bajas por departamento"
      />

      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col items-center text-center gap-gutter-sm">
        <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
          <Icon name="inventory_2" className="text-[24px]" />
        </div>
        <h2 className="font-headline text-title-lg text-light-on-surface">Disponible en Fase 2</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          En esta primera fase priorizamos la planificación de actividades, detección de conflictos en vivo y registro de equipo de trabajo para la reunión del domingo.
        </p>
      </div>
    </div>
  );
};
