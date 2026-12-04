import { Tabs as RadixTabs } from 'radix-ui';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

type Tab = { id: string; label: string; count?: number };
const tabStyle =
  'inline-flex cursor-pointer items-center gap-2 border-b-2 border-transparent px-3 py-2 font-medium text-muted-foreground hover:text-foreground aria-selected:border-primary aria-selected:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground';

function TabLabel({ label, count }: Tab) {
  return (
    <>
      {label}
      {count !== undefined && (
        <>
          {' '}
          <span
            className={cn(
              'rounded-(--radius-pill) px-2 py-px text-xs tabular-nums',
              count > 0
                ? 'bg-primary text-primary-foreground'
                : 'bg-neutral-badge text-neutral-badge-foreground',
            )}
          >
            {count}
          </span>
        </>
      )}
    </>
  );
}

export function Tabs({
  label,
  tabs,
  defaultValue,
}: {
  label: string;
  tabs: readonly (Tab & { content: ReactNode })[];
  defaultValue: string;
}) {
  return (
    <RadixTabs.Root defaultValue={defaultValue}>
      <RadixTabs.List
        aria-label={label}
        className="flex gap-1 border-b border-border"
      >
        {tabs.map((tab) => (
          <RadixTabs.Trigger className={tabStyle} key={tab.id} value={tab.id}>
            <TabLabel {...tab} />
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {tabs.map((tab) => (
        <RadixTabs.Content key={tab.id} value={tab.id} className="pt-4">
          {tab.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}

export function PageTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly (Tab & { to: string })[];
}) {
  return (
    <nav className="flex gap-1 border-b border-border" aria-label={label}>
      {tabs.map((tab) => (
        <NavLink end className={tabStyle} to={tab.to} key={tab.id}>
          <TabLabel {...tab} />
        </NavLink>
      ))}
    </nav>
  );
}
