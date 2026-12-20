import { useId, useState } from 'react';
import type { FormEvent, ReactElement, ReactNode } from 'react';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { Form } from '@/ui/field';
import { Stack } from '@/ui/layout';
import { Modal, ModalClose } from './modal';
import { ProblemAlert } from './problem-alert';
import { useToast } from './toast';

// A dialog with a small form: one submit button, the server error (title and
// slug) kept inside the dialog, a toast on success. The caller resets its own
// fields in onOpenChange or after onSubmit.
export function FormDialog({
  trigger,
  title,
  description,
  label = title,
  submitLabel,
  pendingLabel = 'Đang lưu…',
  onSubmit,
  getProblem,
  success,
  onOpenChange,
  children,
  wide,
  fixedFooter = false,
}: {
  trigger: ReactElement;
  title: string;
  description?: ReactNode;
  label?: string;
  submitLabel: string;
  pendingLabel?: string;
  onSubmit: () => Promise<void>;
  getProblem: (error: unknown) => Problem;
  success?: string;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  wide?: boolean;
  fixedFooter?: boolean;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const toast = useToast();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setProblem(undefined);
    try {
      await onSubmit();
      setOpen(false);
      onOpenChange?.(false);
      if (success) toast(success);
    } catch (error) {
      setProblem(getProblem(error));
    } finally {
      setPending(false);
    }
  }

  const error = problem && <FormProblem problem={problem} />;
  const actions = (
    <div className="flex flex-wrap justify-end gap-3">
      <ModalClose disabled={pending}>Huỷ</ModalClose>
      <Button type="submit" form={formId} loading={pending}>
        {pending ? pendingLabel : submitLabel}
      </Button>
    </div>
  );

  return (
    <Modal
      title={title}
      description={description}
      trigger={trigger}
      open={open}
      closeDisabled={pending}
      {...(wide && { wide })}
      footer={
        fixedFooter ? (
          <Stack className="w-full" gap={3}>
            {error}
            {actions}
          </Stack>
        ) : undefined
      }
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setProblem(undefined);
        onOpenChange?.(next);
      }}
    >
      <Form
        id={formId}
        aria-label={label}
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <Stack>
          {!fixedFooter && error}
          <fieldset disabled={pending} className="min-w-0">
            <Stack>{children}</Stack>
          </fieldset>
          {!fixedFooter && actions}
        </Stack>
      </Form>
    </Modal>
  );
}

// A local check (validation without detail) shows its own sentence; a server
// validation error also lists what the server said about each field.
export function FormProblem({ problem }: { problem: Problem }) {
  if (problem.slug !== 'validation') return <ProblemAlert problem={problem} />;
  if (problem.detail === '' && problem.errors.length === 0)
    return <ProblemAlert problem={problem} title={problem.title} />;
  const details = problem.errors.map(({ detail }) => detail);
  return (
    <ProblemAlert
      problem={problem}
      detail={details.length > 0 ? details.join(' · ') : problem.detail}
    />
  );
}
