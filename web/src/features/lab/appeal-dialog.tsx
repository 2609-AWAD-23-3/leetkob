import { MessageSquareWarning } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { asProblem, localProblem, request } from '@/api';
import type { Appeal, MarkDeduction, Problem } from '@/api';
import { Modal, ModalClose } from '@/components/modal';
import { ProblemAlert } from '@/components/problem-alert';
import { useToast } from '@/components/toast';
import { formatNumber } from '@/lib/format';
import { Button } from '@/ui/button';
import { Field, Form, Textarea } from '@/ui/field';
import { Stack } from '@/ui/layout';

export function AppealDialog({
  submissionId,
  deduction,
  submitted,
}: {
  submissionId: string;
  deduction: MarkDeduction;
  submitted: (appeal: Appeal) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  const toast = useToast();
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const explanation = text;
    if (
      !/\S/u.test(explanation) ||
      !explanation.isWellFormed() ||
      [...explanation].length > 2000
    ) {
      setProblem(
        localProblem('validation', 'Nhập lời giải thích từ 1–2000 ký tự.', 400),
      );
      return;
    }
    setPending(true);
    setProblem(undefined);
    try {
      const { appeal } = await request<{ appeal: Appeal }>(
        `/submissions/${encodeURIComponent(submissionId)}/appeals`,
        {
          method: 'POST',
          json: { constraintId: deduction.constraintId, explanation },
        },
      );
      setOpen(false);
      setText('');
      toast('Đã gửi khiếu nại');
      submitted(appeal);
    } catch (error) {
      setProblem(asProblem(error));
    } finally {
      setPending(false);
    }
  }
  return (
    <Modal
      title="Khiếu nại khoản trừ"
      description={
        <>
          <span className="font-mono font-medium text-foreground">
            {deduction.constraintId} · −{formatNumber(deduction.deduction)}
          </span>{' '}
          {deduction.constraintText}
        </>
      }
      trigger={
        <Button
          variant="outline"
          size="sm"
          icon={<MessageSquareWarning className="icon" aria-hidden />}
          aria-label={`Khiếu nại ${deduction.constraintId}`}
        >
          Khiếu nại
        </Button>
      }
      open={open}
      closeDisabled={pending}
      onOpenChange={(next) => {
        if (!pending) {
          setOpen(next);
          setProblem(undefined);
        }
      }}
    >
      <Form
        aria-label="Khiếu nại khoản trừ"
        noValidate
        onSubmit={(event) => void send(event)}
      >
        <Stack>
          {problem && (
            <ProblemAlert
              problem={problem}
              {...(problem.slug === 'validation' &&
                problem.detail === '' && { title: problem.title })}
            />
          )}
          <Field id="appeal-explanation" label="Lý do">
            {(attrs) => (
              <Textarea
                {...attrs}
                mode="reading"
                rows={4}
                value={text}
                disabled={pending}
                onChange={(event) => setText(event.currentTarget.value)}
              />
            )}
          </Field>
          <div className="flex flex-wrap justify-end gap-3">
            <ModalClose disabled={pending}>Huỷ</ModalClose>
            <Button type="submit" loading={pending}>
              {pending ? 'Đang gửi…' : 'Gửi khiếu nại'}
            </Button>
          </div>
        </Stack>
      </Form>
    </Modal>
  );
}
