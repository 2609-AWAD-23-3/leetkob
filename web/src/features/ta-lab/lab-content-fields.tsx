import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Stack } from '@/components/layout';
import { Button } from '@/ui/button';

export type TestRow = {
  key: string;
  id: string;
  input: string;
  expectedOutput: string;
};

export type ConstraintRow = {
  key: string;
  id: string;
  text: string;
  deduction: string;
};

export function newTest(index: number): TestRow {
  return {
    key: crypto.randomUUID(),
    id: `t${index}`,
    input: '',
    expectedOutput: '',
  };
}

export function newConstraint(index: number): ConstraintRow {
  return { key: crypto.randomUUID(), id: `C${index}`, text: '', deduction: '' };
}

export function nextIndex(ids: readonly string[], prefix: string) {
  let index = ids.length + 1;
  while (ids.includes(`${prefix}${index}`)) index += 1;
  return index;
}

export function Row({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-medium">{label}</legend>
      <Stack>
        {children}
        <div>
          <Button
            variant="ghost"
            size="sm"
            icon={<Trash2 className="icon" aria-hidden />}
            aria-label={`Xoá ${label.toLowerCase()}`}
            onClick={onRemove}
          >
            Xoá
          </Button>
        </div>
      </Stack>
    </fieldset>
  );
}
