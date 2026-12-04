import { AlertDialog } from 'radix-ui';
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { ProblemAlert } from './problem-alert';
import { useToast } from './toast';

export function ConfirmDialog({
  trigger,
  title,
  children,
  confirmLabel,
  loadingLabel = 'Đang lưu…',
  destructive,
  onConfirm,
  getProblem,
  success,
}: {
  trigger: ReactElement;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  loadingLabel?: string | undefined;
  destructive?: boolean | undefined;
  onConfirm: () => Promise<void>;
  getProblem?: ((error: unknown) => Problem) | undefined;
  success?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem | 'internal'>();
  const toast = useToast();

  async function confirm() {
    setPending(true);
    setProblem(undefined);
    try {
      await onConfirm();
      setOpen(false);
      if (success) toast(success);
    } catch (error) {
      setProblem(getProblem?.(error) ?? 'internal');
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          setOpen(next);
          setProblem(undefined);
        }
      }}
    >
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <div className="overlay" aria-hidden />
        <AlertDialog.Content className="confirmation">
          <AlertDialog.Title className="text-xl leading-(--leading-tight) font-bold">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div>{children}</div>
          </AlertDialog.Description>
          {problem === 'internal' ? (
            <ProblemAlert slug="internal" />
          ) : (
            problem && <ProblemAlert problem={problem} />
          )}
          <div className="flex justify-end gap-3 pt-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" disabled={pending}>
                Huỷ
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant={destructive ? 'destructive' : 'default'}
              loading={pending}
              onClick={() => void confirm()}
            >
              {pending ? loadingLabel : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
