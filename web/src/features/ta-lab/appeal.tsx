import { Check } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { Appeal } from '@/api';
import { useResource } from '@/api/use-resource';
import { AppealBadge, DeductionBadge } from '@/components/badges';
import { CodeView } from '@/components/code-view';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Meta,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
  Stack,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading, Timestamp } from '@/components/status';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, RadioGroup, Textarea } from '@/ui/field';
import { enc, labPath, useLabMarks } from './data';
import { DetailBack } from './detail-back';
import { reasonValid, useSubmissionMark } from './submission-data';

type Decision = 'accepted' | 'rejected';

export function AppealPage() {
  const { appealId = '' } = useParams();
  return <AppealView key={appealId} appealId={appealId} />;
}

function AppealView({ appealId }: { appealId: string }) {
  const [search] = useSearchParams();
  const appeal = useResource<{ appeal: Appeal }>(`/appeals/${enc(appealId)}`);
  const data =
    appeal.resource.state === 'ready' ? appeal.resource.data.appeal : undefined;
  const submission = useSubmissionMark(data?.submissionId);
  const marks = useLabMarks(data?.labId ?? '', !data);
  const name = data
    ? (marks.bySubmission.get(data.submissionId)?.displayName ?? '')
    : '';
  usePageTitle(data ? `Khiếu nại · ${name}` : 'Khiếu nại');
  const [decision, setDecision] = useState<Decision>();
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ decision?: string; reason?: string }>(
    {},
  );
  const inboxFilter = search.get('status');
  const inbox =
    inboxFilter === 'accepted' || inboxFilter === 'rejected'
      ? `/ta/appeals?status=${inboxFilter}`
      : '/ta/appeals';
  const fallback =
    search.get('from') === 'inbox'
      ? inbox
      : data
        ? labPath(data.labId, 'appeals')
        : '/';
  const back = <DetailBack fallback={fallback} />;

  if (!data || appeal.resource.state !== 'ready')
    return (
      <>
        <PageHeader title="Khiếu nại" action={back} />
        {appeal.resource.state === 'error' ? (
          <ProblemAlert problem={appeal.resource.problem} />
        ) : (
          <Loading label="Đang tải khiếu nại" />
        )}
      </>
    );

  const deduction = submission.mark?.deductions.find(
    ({ constraintId }) => constraintId === data.constraintId,
  );
  const pending = data.status === 'pending';
  const verb = decision === 'rejected' ? 'Từ chối' : 'Chấp nhận';

  function check() {
    const next: typeof errors = {};
    if (!decision) next.decision = 'Chọn chấp nhận hoặc từ chối.';
    if (!reasonValid(reason)) next.reason = 'Nhập lý do từ 1–2000 ký tự.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  return (
    <>
      <PageHeader
        title={`${name || 'Khiếu nại'} · ${data.constraintId}`}
        reserveMeta
        meta={
          <>
            <AppealBadge state={data.status} />
            <Meta label="Gửi lúc">
              <Timestamp iso={data.createdAt} />
            </Meta>
            <Link
              className="hover:underline"
              to={labPath(data.labId, 'appeals')}
            >
              Khiếu nại của lab
            </Link>
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {back}
            {pending && (
              <ConfirmDialog
                title={`${verb} khiếu nại ${data.constraintId} của ${name}?`}
                confirmLabel={`${verb} khiếu nại`}
                destructive={decision === 'rejected'}
                success="Đã lưu quyết định"
                getProblem={asProblem}
                onConfirm={async () => {
                  await request(`/appeals/${enc(data.id)}/decision`, {
                    method: 'POST',
                    json: { decision, reason },
                  });
                  appeal.retry();
                  submission.retry();
                  marks.retry();
                }}
                trigger={
                  <Button
                    icon={<Check className="icon" aria-hidden />}
                    onClick={(event) => {
                      if (!check()) event.preventDefault();
                    }}
                  >
                    Lưu quyết định
                  </Button>
                }
              >
                <p className="text-sm">
                  {decision === 'rejected'
                    ? 'Khoản trừ giữ nguyên. Sinh viên thấy lý do của bạn.'
                    : 'Khoản trừ được gỡ và điểm đổi ngay. Sinh viên thấy lý do của bạn.'}{' '}
                  Không đổi lại được quyết định này.
                </p>
              </ConfirmDialog>
            )}
          </div>
        }
      />
      {submission.problem && <ProblemAlert problem={submission.problem} />}
      <PageColumns
        asideLabel="Khiếu nại và quyết định"
        aside={
          <>
            <Panel
              title="Khoản trừ"
              side={
                deduction && <DeductionBadge amount={deduction.deduction} />
              }
            >
              <Stack>
                <Reading>
                  {deduction?.constraintText ?? data.constraintId}
                </Reading>
                {deduction?.reason && (
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">
                      Lý do trừ
                    </p>
                    <Reading>{deduction.reason}</Reading>
                  </div>
                )}
                <div>
                  <p className="mb-1 text-xs text-muted-foreground">
                    Giải thích của sinh viên
                  </p>
                  <Reading>{data.explanation}</Reading>
                </div>
              </Stack>
            </Panel>
            <Panel title="Quyết định">
              {pending ? (
                <Stack>
                  <Field
                    id="appeal-decision"
                    label="Quyết định"
                    error={errors.decision}
                  >
                    {() => (
                      <RadioGroup
                        label="Quyết định khiếu nại"
                        value={decision ?? ''}
                        onValueChange={(value) => {
                          if (value === 'accepted' || value === 'rejected')
                            setDecision(value);
                        }}
                        options={[
                          {
                            value: 'accepted',
                            label: 'Chấp nhận',
                            hint: 'Gỡ khoản trừ',
                          },
                          {
                            value: 'rejected',
                            label: 'Từ chối',
                            hint: 'Giữ khoản trừ',
                          },
                        ]}
                      />
                    )}
                  </Field>
                  <Field
                    id="appeal-reason"
                    label="Lý do"
                    hint="Sinh viên thấy lý do này."
                    error={errors.reason}
                  >
                    {(attrs) => (
                      <Textarea
                        {...attrs}
                        mode="reading"
                        rows={4}
                        value={reason}
                        onChange={(event) =>
                          setReason(event.currentTarget.value)
                        }
                      />
                    )}
                  </Field>
                </Stack>
              ) : (
                <Stack gap={2}>
                  <AppealBadge state={data.status} />
                  {data.decisionReason && (
                    <Reading>{data.decisionReason}</Reading>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {data.decidedBy?.displayName}
                    {data.decidedAt && (
                      <>
                        {' · '}
                        <Timestamp iso={data.decidedAt} />
                      </>
                    )}
                  </p>
                </Stack>
              )}
            </Panel>
          </>
        }
      >
        <Panel title="Mã nguồn" flush>
          {submission.code === undefined ? (
            <div className="p-5">
              <Loading label="Đang tải mã nguồn" />
            </div>
          ) : (
            <CodeView
              source={submission.code}
              evidence={deduction?.evidence.map(({ line }) => line) ?? []}
            />
          )}
        </Panel>
      </PageColumns>
    </>
  );
}
