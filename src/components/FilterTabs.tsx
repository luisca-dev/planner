import { Icon } from './Icon';

export interface FilterTabItem<T extends string> {
  key: T;
  label: string;
  icon?: string;
}

interface FilterTabsProps<T extends string> {
  tabs: FilterTabItem<T>[];
  activeKey: T;
  onChange: (key: T) => void;
  ariaLabel?: string;
}

export function FilterTabs<T extends string>({
  tabs,
  activeKey,
  onChange,
  ariaLabel,
}: FilterTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-gutter-sm overflow-x-auto pb-1 no-scrollbar"
    >
      {tabs.map((tab) => {
        const selected = activeKey === tab.key;
        return (
          <button
            key={tab.key}
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full whitespace-nowrap font-label text-label-md transition-colors ${
              selected
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface-variant'
            }`}
          >
            {tab.icon && <Icon name={tab.icon} className="text-[15px]" />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
