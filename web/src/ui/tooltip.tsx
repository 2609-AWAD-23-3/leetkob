import { Tooltip as RadixTooltip } from 'radix-ui';
import type { ReactElement } from 'react';

export function Tooltip({
  children,
  text,
  side,
}: {
  children: ReactElement;
  text: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
}) {
  return (
    <RadixTooltip.Provider>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            sideOffset={6}
            side={side}
            className="pointer-events-auto z-80 max-w-[320px] rounded-md bg-foreground px-2.5 py-1.5 text-sm wrap-anywhere text-background shadow-sm"
          >
            {text}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
}
