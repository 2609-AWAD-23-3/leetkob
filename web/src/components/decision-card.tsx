import { RadioGroup } from 'radix-ui';
import { Check, X } from 'lucide-react';
import { useId } from 'react';
import { RadioGroupRoot } from '@/ui/radio-group-root';
import { cn } from '@/lib/utils';
import { DecisionBadge } from './badges';
import { formatNumber } from '@/lib/format';

export type Decision = 'pass' | 'violation';
const options = ['pass', 'violation'] as const;
const tones = {
  pass: 'border-(--success-outline) text-success-text data-[state=unchecked]:hover:bg-success-soft data-[state=checked]:border-(--success-solid) data-[state=checked]:bg-(--success-solid) data-[state=checked]:text-(--success-solid-foreground)',
  violation:
    'border-(--danger-outline) text-danger-text data-[state=unchecked]:hover:bg-danger-soft data-[state=checked]:border-(--danger-solid) data-[state=checked]:bg-(--danger-solid) data-[state=checked]:text-(--danger-solid-foreground)',
};

export function DecisionCard({
  value,
  onChange,
  deduction,
  disabled,
}: {
  value?: Decision | undefined;
  onChange: (value: Decision) => void;
  deduction: number;
  disabled?: boolean | undefined;
}) {
  const id = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend id={id} className="mb-2 text-sm font-medium">
        Quyết định của TA
      </legend>
      <RadioGroupRoot
        aria-labelledby={id}
        disabled={disabled}
        value={value ?? ''}
        onValueChange={(next) => {
          if (next === 'pass' || next === 'violation') onChange(next);
        }}
        className="inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-border-strong bg-card p-1"
      >
        {options.map((option) => {
          const Icon = option === 'pass' ? Check : X;
          return (
            <RadioGroup.Item
              key={option}
              value={option}
              aria-describedby={`${id}-${option}`}
              className={cn(
                'inline-flex min-h-(--control-height-sm) cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed',
                tones[option],
              )}
            >
              <Icon className="icon" aria-hidden />
              {option}
            </RadioGroup.Item>
          );
        })}
      </RadioGroupRoot>
      <span className="sr-only" id={`${id}-pass`}>
        Không trừ điểm
      </span>
      <p className="text-xs text-muted-foreground" id={`${id}-violation`}>
        violation: trừ {formatNumber(deduction)} điểm, cần dòng bằng chứng
      </p>
      {!value && <DecisionBadge />}
    </fieldset>
  );
}
