import React from 'react';
import { Icon } from './Icon';

export type MainTab = 'home' | 'team' | 'inventory' | 'activities';

interface BottomNavProps {
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const items: { id: MainTab; label: string; icon: string }[] = [
    { id: 'home', label: 'Inicio', icon: 'home' },
    { id: 'team', label: 'Ministerio', icon: 'groups' },
    { id: 'inventory', label: 'Inventario', icon: 'inventory_2' },
    { id: 'activities', label: 'Actividades', icon: 'event_note' },
  ];

  return (
    <nav
      aria-label="Navegación principal"
      className="shrink-0 w-full bg-light-surface-container-lowest border-t border-light-outline-variant z-30 px-gutter-sm pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-4"
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeTab(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              active ? 'text-light-secondary' : 'text-light-outline hover:text-light-on-surface'
            }`}
          >
            <Icon name={item.icon} className="text-[22px]" filled={active} />
            <span className="font-label text-label-sm">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
