import { Lock, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { asProblem, localProblem, request } from '@/api';
import type { Lab, Problem, Submission } from '@/api';
import { UnavailableAction } from '@/components/layout';
import { Modal, ModalClose } from '@/components/modal';
import { ProblemAlert } from '@/components/problem-alert';
import { Timestamp } from '@/components/status';
import { useToast } from '@/components/toast';
import { effectiveLabPhase } from '@/lib/lab-phase';
import { Button } from '@/ui/button';
import { Field, FileField, Form, RadioGroup, Textarea } from '@/ui/field';
import { Stack } from '@/ui/layout';

const maxBytes = 65_536;
const notice =
  'Mã nguồn được soát bằng luật cứng và mô hình AI. Mô hình chỉ nhận đề bài, các ràng buộc cần soát và mã nguồn đã loại bỏ comment và thông tin định danh sinh viên. Mô hình không quyết điểm. TA duyệt trước khi công bố.';
const inputTypes = [
  { value: 'paste', label: 'Dán mã' },
  { value: 'file', label: 'Tải tệp .cpp' },
];

export function SubmitDialog({
  lab,
  submitted,
  label = 'Nộp bài',
  variant = 'default',
}: {
  lab: Lab;
  submitted: () => void;
  label?: string;
  variant?: 'default' | 'outline';
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('paste');
  const [code, setCode] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  const attempt = useRef<{ code: string | File; key: string }>(null);
  const icon = <Upload className="icon" aria-hidden />;

  function changeOpen(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setFile(null);
      setProblem(undefined);
      setMode('paste');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      pending ||
      effectiveLabPhase(lab.phase, lab.deadline, Date.now()) !== 'open'
    )
      return;
    const value = mode === 'paste' ? code : file;
    if (value === null || (typeof value === 'string' && !value.trim())) {
      setProblem(
        localProblem('validation', 'Chọn tệp hoặc dán mã nguồn.', 400),
      );
      return;
    }
    if (typeof value !== 'string' && !/\.cpp$/i.test(value.name)) {
      setProblem(localProblem('validation', 'Chọn tệp có đuôi .cpp.', 400));
      return;
    }
    if (
      typeof value === 'string'
        ? new TextEncoder().encode(value).length > maxBytes
        : value.size > maxBytes + 3
    ) {
      setProblem(localProblem('payload-too-large', 'Mã nguồn quá 64 KB.', 413));
      return;
    }
    if (attempt.current?.code !== value)
      attempt.current = { code: value, key: crypto.randomUUID() };
    const headers = { 'Idempotency-Key': attempt.current.key };
    setProblem(undefined);
    setPending(true);
    try {
      const input =
        typeof value === 'string'
          ? { json: { code: value } }
          : (() => {
              const body = new FormData();
              body.append('codeFile', value);
              return { body };
            })();
      await request<{ submission: Submission; notice: string }>(
        `/labs/${encodeURIComponent(lab.id)}/submissions`,
        { method: 'POST', headers, ...input },
      );
      attempt.current = null;
      setCode('');
      setFile(null);
      setMode('paste');
      setOpen(false);
      toast('Đã nộp bài');
      submitted();
    } catch (error) {
      setProblem(asProblem(error));
    } finally {
      setPending(false);
    }
  }

  if (lab.phase !== 'open')
    return (
      <UnavailableAction
        size="lg"
        className="h-10 px-4"
        icon={<Lock className="icon" aria-hidden />}
        reason="Lab đã đóng nhận bài."
      >
        Nộp bài
      </UnavailableAction>
    );
  return (
    <Modal
      trigger={
        <Button size="lg" variant={variant} className="h-10 px-4" icon={icon}>
          {label}
        </Button>
      }
      title="Nộp bài"
      description={
        <>
          <span className="block font-medium text-foreground">
            {lab.title} · hạn{' '}
            <Timestamp iso={lab.deadline} precision="minute" />
          </span>
          <span className="mt-1 block max-w-[70ch] text-sm">{notice}</span>
        </>
      }
      open={open}
      closeDisabled={pending}
      onOpenChange={changeOpen}
      wide
    >
      <Form
        aria-label="Nộp bài"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <Stack>
          {problem && (
            <ProblemAlert
              problem={problem}
              context="submission"
              {...(problem.slug === 'validation' &&
                problem.detail === '' && { title: problem.title })}
              {...(problem.slug === 'conflict' &&
                problem.detail.startsWith('Idempotency-Key') && {
                  title: 'Mã nguồn khác lần nộp đang được thử lại',
                })}
            />
          )}
          <RadioGroup
            label="Cách nộp"
            value={mode}
            disabled={pending}
            onValueChange={(value) => {
              setMode(value);
              setFile(null);
              setProblem(undefined);
            }}
            options={inputTypes}
          />
          {mode === 'paste' ? (
            <Field id="submission-code" label="Mã nguồn" hint="Tối đa 64 KB.">
              {(attrs) => (
                <Textarea
                  {...attrs}
                  mode="code"
                  rows={14}
                  value={code}
                  disabled={pending}
                  onChange={(event) => setCode(event.currentTarget.value)}
                />
              )}
            </Field>
          ) : (
            <FileField
              id="submission-file"
              label="Tệp mã nguồn"
              accept=".cpp"
              hint="Một tệp .cpp, tối đa 64 KB."
              disabled={pending}
              onFile={setFile}
            />
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <ModalClose disabled={pending}>Huỷ</ModalClose>
            <Button type="submit" loading={pending}>
              {pending ? 'Đang nộp…' : 'Nộp bài'}
            </Button>
          </div>
        </Stack>
      </Form>
    </Modal>
  );
}
