import React from 'react';
import { Icon } from './Icon';

interface SectionHeaderProps {
  title: string;
  subtitle: React.ReactNode;
  action?: {
    label: string;
    icon: string;
    onClick: () => void;
  };
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, subtitle, action }) => {
  return (
    <section className="flex items-start justify-between gap-gutter-sm min-h-[52px]">
      <div className="min-w-0">
        <h1 className="font-headline text-headline-lg text-light-on-surface leading-tight">{title}</h1>
        <div className="font-body text-body-sm text-light-on-surface-variant mt-0.5 tabular-nums">
          {subtitle}
        </div>
      </div>

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-md bg-light-secondary text-light-on-secondary shrink-0 font-label text-label-md"
        >
          <Icon name={action.icon} className="text-[18px]" />
          <span>{action.label}</span>
        </button>
      )}
    </section>
  );
};
