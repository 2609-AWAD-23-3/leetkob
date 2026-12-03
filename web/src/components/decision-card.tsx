import { RadioGroup } from 'radix-ui';
import { useId } from 'react';
import { RadioGroupRoot } from '@/ui/radio-group-root';
import { cn } from '@/lib/utils';

export type Decision = 'pass' | 'violation';
const options = ['pass', 'violation'] as const;
const tones = {
  pass: '[--choice:var(--constraint-pass)]',
  violation: '[--choice:var(--constraint-violation)]',
};

export function DecisionCard({
  value,
  onChange,
  deduction,
  disabled,
}: {
  value?: Decision;
  onChange: (value: Decision) => void;
  deduction: number;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset disabled={disabled}>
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
        className="grid gap-2 sm:grid-cols-2"
      >
        {options.map((option) => (
          <label
            key={option}
            className={cn(
              'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors',
              tones[option],
              value === option
                ? 'border-[color:var(--choice)] bg-[color:color-mix(in_srgb,var(--choice)_10%,var(--card))] ring-1 ring-[color:var(--choice)]'
                : 'hover:bg-accent',
            )}
          >
            <RadioGroup.Item
              value={option}
              className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-input data-[state=checked]:border-[color:var(--choice)] data-[state=checked]:bg-[color:var(--choice)]"
            >
              <RadioGroup.Indicator className="size-1.5 rounded-full bg-card" />
            </RadioGroup.Item>
            <span>
              <span
                className={cn(
                  'block text-sm font-semibold',
                  value === option && 'text-[color:var(--choice)]',
                )}
              >
                {option}
              </span>
              <span className="block text-xs text-muted-foreground">
                {option === 'pass'
                  ? 'Không trừ điểm'
                  : `Trừ ${deduction}, cần dòng bằng chứng`}
              </span>
            </span>
          </label>
        ))}
      </RadioGroupRoot>
    </fieldset>
  );
}
