import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { StudentClass } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useSession } from '@/app/session';
import { PageHeader } from '@/components/layout';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Form, Input, useFieldErrors } from '@/ui/field';
import { problemMessage } from '@/lib/problem-copy';
import { Stack } from '@/ui/layout';

export function JoinPage() {
  const [pending, setPending] = useState(false);
  const { form, errors, setErrors, clearError } =
    useFieldErrors<'inviteCode'>();
  const [joined, setJoined] = useState<StudentClass>();
  const session = useSession();
  const { retryNames } = useCatalog();
  const toast = useToast();
  usePageTitle('Vào lớp');

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || joined) return;
    const values = new FormData(event.currentTarget);
    const inviteCode = String(values.get('inviteCode') ?? '').trim();
    setErrors(inviteCode ? {} : { inviteCode: 'Nhập mã mời của lớp.' });
    if (!inviteCode) return;
    setPending(true);
    try {
      const result = await request<{ class: StudentClass }>('/classes/join', {
        method: 'POST',
        json: { inviteCode },
      });
      setJoined(result.class);
      session.retry();
      retryNames();
      toast(`Đã vào ${result.class.name}`);
    } catch (error) {
      const problem = asProblem(error);
      if (problem.slug === 'invite-code-invalid')
        setErrors({
          inviteCode: problemMessage(problem.slug) ?? problem.title,
        });
      toast(problem);
    } finally {
      setPending(false);
    }
  }

  const me =
    session.resource.state === 'ready' ? session.resource.data : undefined;
  if (joined && me?.memberships.some(({ classId }) => classId === joined.id))
    return (
      <Navigate to={`/classes/${encodeURIComponent(joined.id)}`} replace />
    );
  const loading = pending || joined !== undefined;
  return (
    <>
      <PageHeader title="Vào lớp" />
      <div className="surface w-full max-w-[28rem] p-6">
        <Form
          ref={form}
          aria-label="Vào lớp"
          noValidate
          onSubmit={(event) => void join(event)}
        >
          <Stack>
            <Field
              id="invite-code"
              label="Mã mời của lớp"
              hint="Lấy mã mời 8 ký tự từ TA."
              error={errors.inviteCode}
            >
              {(attrs) => (
                <Input
                  {...attrs}
                  name="inviteCode"
                  autoComplete="off"
                  autoCapitalize="characters"
                  monospace
                  required
                  disabled={loading}
                  onChange={() => clearError('inviteCode')}
                />
              )}
            </Field>
            <div>
              <Button
                type="submit"
                loading={loading}
                icon={<KeyRound className="icon" aria-hidden />}
              >
                {loading ? 'Đang vào lớp…' : 'Vào lớp'}
              </Button>
            </div>
          </Stack>
        </Form>
      </div>
    </>
  );
}
