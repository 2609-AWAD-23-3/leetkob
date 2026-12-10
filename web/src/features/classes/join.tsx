import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { Problem, StudentClass } from '@/api';
import { useCatalog } from '@/api/catalog';
import { useSession } from '@/app/session';
import { PageHeader, Panel } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Form, Input } from '@/ui/field';
import { Stack } from '@/ui/layout';

export function JoinPage() {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem>();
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
    setPending(true);
    setProblem(undefined);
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
      setProblem(asProblem(error));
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
      <PageHeader
        title="Vào lớp"
        action={
          <Button type="submit" form="join-form" loading={loading}>
            {loading ? 'Đang vào lớp…' : 'Vào lớp'}
          </Button>
        }
      />
      <Panel title="Mã mời">
        <Form
          id="join-form"
          aria-label="Vào lớp"
          onSubmit={(event) => void join(event)}
        >
          <Stack>
            {problem && <ProblemAlert problem={problem} />}
            <Field
              id="invite-code"
              label="Mã mời của lớp"
              hint="Lấy mã mời 8 ký tự từ TA."
            >
              {(attrs) => (
                <Input
                  {...attrs}
                  name="inviteCode"
                  autoComplete="off"
                  autoCapitalize="characters"
                  className="max-w-sm font-mono"
                  required
                  disabled={loading}
                />
              )}
            </Field>
          </Stack>
        </Form>
      </Panel>
    </>
  );
}
