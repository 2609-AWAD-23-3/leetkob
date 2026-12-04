import { Check, Settings2 } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { Button } from '@/ui/button';
import { textSizes, textSpacings, useAppearance } from './appearance';

export function DisplayMenu({ showLabel = true }: { showLabel?: boolean }) {
  const { textSize, textSpacing, changeTextSize, changeTextSpacing } =
    useAppearance();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          size={showLabel ? 'sm' : 'icon'}
          className={showLabel ? 'gap-0.5 px-1 text-xs' : undefined}
          variant="ghost"
          aria-label="Hiển thị"
          title="Hiển thị"
          icon={<Settings2 className="icon" aria-hidden />}
        >
          {showLabel && 'Hiển thị'}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={8}
          collisionPadding={12}
          align="end"
          className="z-50 min-w-44 max-w-[calc(100vw-24px)] rounded-lg border bg-popover p-1 text-sm shadow-(--shadow-overlay)"
        >
          <DropdownMenu.Label className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
            Cỡ chữ
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup aria-label="Cỡ chữ" value={textSize}>
            {(Object.keys(textSizes) as (keyof typeof textSizes)[]).map(
              (size) => (
                <DropdownMenu.RadioItem
                  key={size}
                  value={size}
                  aria-label={'Cỡ chữ: ' + textSizes[size]}
                  className="display-option"
                  onSelect={() => changeTextSize(size)}
                >
                  <DropdownMenu.ItemIndicator asChild>
                    <Check className="icon" aria-hidden />
                  </DropdownMenu.ItemIndicator>
                  <span>{textSizes[size]}</span>
                </DropdownMenu.RadioItem>
              ),
            )}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="my-1 border-t" />
          <DropdownMenu.Label className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
            Khoảng cách chữ
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            aria-label="Khoảng cách chữ"
            value={textSpacing}
          >
            {(Object.keys(textSpacings) as (keyof typeof textSpacings)[]).map(
              (spacing) => (
                <DropdownMenu.RadioItem
                  key={spacing}
                  value={spacing}
                  aria-label={'Khoảng cách chữ: ' + textSpacings[spacing]}
                  className="display-option"
                  onSelect={() => changeTextSpacing(spacing)}
                >
                  <DropdownMenu.ItemIndicator asChild>
                    <Check className="icon" aria-hidden />
                  </DropdownMenu.ItemIndicator>
                  <span>{textSpacings[spacing]}</span>
                </DropdownMenu.RadioItem>
              ),
            )}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
