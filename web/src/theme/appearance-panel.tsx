import { Check, Palette, RotateCcw, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { Button } from '@/ui/button';
import { useSystemReducedMotion } from '@/lib/motion-preference';
import { cn } from '@/lib/utils';
import {
  fonts,
  textSizes,
  textSpacings,
  themes,
  useAppearance,
} from './appearance';
import type { Font, Theme } from './appearance';

/** Mẫu chữ có dấu để thấy phông hiển thị tiếng Việt thế nào. */
const sample = 'Aa ượ ữ ặ';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

/** Nhóm radio gốc của trình duyệt: phím mũi tên và Tab hoạt động sẵn. */
function Choice<Value extends string>({
  name,
  value,
  current,
  onChange,
  className,
  children,
  label,
  check = false,
}: {
  name: string;
  value: Value;
  current: string;
  onChange: (value: Value) => void;
  className?: string;
  children: ReactNode;
  label: string;
  check?: boolean;
}) {
  return (
    <label className={cn('appearance-choice', className)}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={current === value}
        aria-label={label}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      {children}
      {check && <Check className="appearance-check" aria-hidden />}
    </label>
  );
}

export function AppearancePanel({ showLabel = true }: { showLabel?: boolean }) {
  const appearance = useAppearance();
  const name = useId();
  const systemReduced = useSystemReducedMotion();
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size={showLabel ? 'sm' : 'icon'}
          className={showLabel ? 'h-8 w-full justify-start px-2' : undefined}
          aria-label="Giao diện"
          title="Giao diện"
          icon={<Palette className="icon" aria-hidden />}
        >
          {showLabel && (
            <>
              <span>Giao diện</span>
              <span className="ml-auto truncate text-xs font-normal text-muted-foreground">
                {themes[appearance.theme]}
              </span>
            </>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="right"
          align="end"
          sideOffset={12}
          collisionPadding={12}
          aria-label="Giao diện"
          onOpenAutoFocus={(event) => {
            // Tự focus mặc định có thể cuộn trang trước khi bảng được đặt vị trí.
            event.preventDefault();
            const panel = event.currentTarget as HTMLElement | null;
            panel
              ?.querySelector<HTMLInputElement>('input:checked')
              ?.focus({ preventScroll: true });
          }}
          className="raised-surface appearance-panel z-50 flex max-h-[calc(100dvh-24px)] w-[22rem] max-w-[calc(100vw-24px)] flex-col gap-3.5 overflow-y-auto rounded-xl p-4 text-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-panel-title font-semibold">Giao diện</p>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={appearance.reset}
                icon={<RotateCcw className="icon" aria-hidden />}
              >
                Đặt lại
              </Button>
              <Popover.Close asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label="Đóng bảng Giao diện"
                >
                  <X className="icon" aria-hidden />
                </Button>
              </Popover.Close>
            </div>
          </div>
          <Section title="Chủ đề">
            <div className="flex flex-col gap-1">
              {(Object.keys(themes) as Theme[]).map((theme) => (
                <Choice
                  key={theme}
                  name={name + 'theme'}
                  check
                  value={theme}
                  current={appearance.theme}
                  onChange={appearance.changeTheme}
                  label={'Chủ đề: ' + themes[theme]}
                  className="gap-3 py-0.5 pr-3 pl-0.5"
                >
                  <span
                    aria-hidden
                    className="theme-swatch"
                    data-swatch={theme}
                  >
                    <span />
                    <span />
                  </span>
                  <span className="font-medium">{themes[theme]}</span>
                </Choice>
              ))}
            </div>
          </Section>
          <Section title="Phông chữ">
            {(Object.keys(fonts) as Font[]).map((font) => (
              <Choice
                key={font}
                name={name + 'font'}
                check
                value={font}
                current={appearance.font}
                onChange={appearance.changeFont}
                label={'Phông chữ: ' + fonts[font]}
                className="justify-between px-3 py-1.5"
              >
                <span className="font-medium">{fonts[font]}</span>
                <span
                  aria-hidden
                  className="font-sample ml-auto text-base text-muted-foreground"
                  data-font-sample={font}
                >
                  {sample}
                </span>
              </Choice>
            ))}
          </Section>
          <Section title="Cỡ chữ">
            <div className="segmented">
              {(Object.keys(textSizes) as (keyof typeof textSizes)[]).map(
                (size) => (
                  <Choice
                    key={size}
                    name={name + 'size'}
                    value={size}
                    current={appearance.textSize}
                    onChange={appearance.changeTextSize}
                    label={'Cỡ chữ: ' + textSizes[size]}
                    className="justify-center px-2 py-1.5"
                  >
                    {textSizes[size]}
                  </Choice>
                ),
              )}
            </div>
          </Section>
          <Section title="Khoảng cách chữ">
            <div className="segmented">
              {(Object.keys(textSpacings) as (keyof typeof textSpacings)[]).map(
                (spacing) => (
                  <Choice
                    key={spacing}
                    name={name + 'spacing'}
                    value={spacing}
                    current={appearance.textSpacing}
                    onChange={appearance.changeTextSpacing}
                    label={'Khoảng cách chữ: ' + textSpacings[spacing]}
                    className="justify-center px-2 py-1.5"
                  >
                    {textSpacings[spacing]}
                  </Choice>
                ),
              )}
            </div>
          </Section>
          <div className="flex items-start justify-between gap-4 border-t pt-3">
            <div>
              <p className="font-medium">Nền động</p>
              <p className="text-xs text-muted-foreground">
                {systemReduced
                  ? 'Hệ điều hành đang bật giảm chuyển động.'
                  : 'Mảng màu mờ trôi chậm sau nền mọi trang.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={appearance.motion && !systemReduced}
              aria-label="Nền động"
              disabled={systemReduced}
              onClick={() => appearance.changeMotion(!appearance.motion)}
              className="switch"
            >
              <span aria-hidden />
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
