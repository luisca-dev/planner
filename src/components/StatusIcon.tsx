import React from 'react';
import { Icon } from './Icon';

interface StatusIconProps {
  icon: string;
  badgeClass: string;
  label: string;
}

export const StatusIcon: React.FC<StatusIconProps> = ({ icon, badgeClass, label }) => {
  return (
    <span
      title={label}
      aria-label={label}
      className={`inline-flex items-center justify-center w-5 h-5 rounded-full align-middle mr-1.5 ${badgeClass}`}
    >
      <Icon name={icon} className="text-[13px]" />
    </span>
  );
};
