import { ChevronDown, CircleAlert, FileText, Upload } from 'lucide-react';
import { Label as RadixLabel, RadioGroup as RadixRadio } from 'radix-ui';
import { useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from './button';
import { RadioGroupRoot } from './radio-group-root';
import { Stack } from './layout';
import { cn } from '@/lib/utils';

export const Label = RadixLabel.Root;

type FieldAttributes = {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
};
type FieldProps = {
  id: string;
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  children: (attributes: FieldAttributes) => ReactNode;
};

export function Field({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: FieldProps) {
  const description = [hint ? `${id}-hint` : '', error ? `${id}-error` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <Stack gap={2}>
      <Label htmlFor={id} className="text-sm font-semibold">
        {label}
        {optional && (
          <span className="font-normal text-muted-foreground">
            {' '}
            (không bắt buộc)
          </span>
        )}
      </Label>
      {children({
        id,
        ...(description && { 'aria-describedby': description }),
        ...(error && { 'aria-invalid': true }),
      })}
      {hint && (
        <span id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </span>
      )}
      {error && (
        <span
          id={`${id}-error`}
          className="flex items-start gap-2 text-sm font-medium text-destructive-text"
        >
          <CircleAlert className="icon mt-0.5" aria-hidden />
          {error}
        </span>
      )}
    </Stack>
  );
}

export function Form(props: ComponentProps<'form'>) {
  return <form {...props} />;
}

export function focusFirstInvalid(form: HTMLFormElement) {
  form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

const inputClasses =
  'w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground focus-visible:border-ring aria-invalid:border-2 aria-invalid:border-destructive disabled:bg-muted disabled:text-muted-foreground';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      {...props}
      className={cn(inputClasses, 'h-(--control-height-md)', className)}
    />
  );
}

export function Textarea({
  mode,
  className,
  ...props
}: ComponentProps<'textarea'> & { mode?: 'code' | 'reading' }) {
  return (
    <textarea
      {...props}
      {...(mode === 'code' && {
        spellCheck: false,
        autoCapitalize: 'off',
        autoCorrect: 'off',
      })}
      className={cn(
        inputClasses,
        'min-h-[120px] resize-y p-3',
        mode === 'code' &&
          'code-text font-mono text-sm leading-(--leading-code) [tab-size:4]',
        mode === 'reading' && 'leading-relaxed',
        className,
      )}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <span className="relative block">
      <select
        {...props}
        className={cn(
          inputClasses,
          'h-(--control-height-md) appearance-none pr-8',
          className,
        )}
      />
      <ChevronDown
        aria-hidden
        className="icon pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}

export function FileField({
  id,
  label,
  hint,
  error,
  optional,
  accept,
  disabled,
  onFile,
}: Omit<FieldProps, 'children'> & {
  accept?: string;
  disabled?: boolean;
  onFile?: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  function change(next: File | null) {
    setFile(next);
    onFile?.(next);
  }
  return (
    <Field
      {...{ id, label, hint, error }}
      {...(optional !== undefined && { optional })}
    >
      {(attrs) => (
        <div
          className={cn(
            'flex flex-wrap items-center gap-3 rounded-md border border-dashed border-input bg-card px-4 py-3 text-sm focus-within:shadow-(--focus-ring)',
            error && 'border-2 border-destructive',
          )}
        >
          <input
            {...attrs}
            ref={input}
            type="file"
            className="sr-only"
            accept={accept}
            disabled={disabled}
            onChange={(event) => change(event.currentTarget.files?.[0] ?? null)}
          />
          {file ? (
            <>
              <FileText className="icon" aria-hidden />
              <span className="font-mono wrap-anywhere">{file.name}</span>
              <span className="tabular-nums">
                {new Intl.NumberFormat('vi-VN', {
                  maximumFractionDigits: 1,
                }).format(file.size / 1024)}{' '}
                KB
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => {
                  if (input.current) input.current.value = '';
                  change(null);
                  input.current?.focus();
                }}
              >
                Bỏ chọn
              </Button>
            </>
          ) : (
            <label
              htmlFor={id}
              aria-hidden
              className="flex cursor-pointer items-center gap-3"
            >
              <Upload className="icon" aria-hidden />
              Chọn tệp
            </label>
          )}
        </div>
      )}
    </Field>
  );
}

type Option = {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
};
export function RadioGroup({
  label,
  options,
  ...props
}: Omit<ComponentProps<typeof RadixRadio.Root>, 'children'> & {
  label: string;
  options: readonly Option[];
}) {
  return (
    <RadioGroupRoot
      {...props}
      aria-label={label}
      className={cn('grid grid-cols-2 gap-3', props.className)}
    >
      {options.map(({ value, label: title, hint, disabled }) => (
        <RadixRadio.Item
          key={value}
          value={value}
          disabled={disabled}
          className="flex cursor-pointer items-start gap-3 rounded-md border-[1.5px] border-border-strong bg-card px-4 py-3 text-left data-[state=checked]:border-primary data-[state=checked]:bg-primary-soft disabled:cursor-not-allowed disabled:text-muted-foreground"
        >
          <span className="mt-[3px] grid size-4 shrink-0 place-items-center rounded-full border border-input">
            <RadixRadio.Indicator className="size-2 rounded-full bg-primary" />
          </span>
          <span>
            <strong className="block font-semibold">{title}</strong>
            {hint && (
              <span className="text-sm text-muted-foreground">{hint}</span>
            )}
          </span>
        </RadixRadio.Item>
      ))}
    </RadioGroupRoot>
  );
}
