import React from 'react';
import { Icon } from '../../../components/Icon';

interface InventoryEmptyStateProps {
  icon: string;
  title: string;
  description: string;
}

export const InventoryEmptyState: React.FC<InventoryEmptyStateProps> = ({
  icon,
  title,
  description,
}) => {
  return (
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col items-center text-center gap-gutter-sm">
      <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
        <Icon name={icon} className="text-[24px]" />
      </div>
      <h2 className="font-headline text-title-md text-light-on-surface">{title}</h2>
      <p className="font-body text-body-sm text-light-on-surface-variant">{description}</p>
    </div>
  );
};
