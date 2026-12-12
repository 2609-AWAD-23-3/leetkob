import { PencilLine } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { asProblem, request } from '@/api';
import type { Mark } from '@/api';
import { AppealBadge } from '@/components/badges';
import { CodeView } from '@/components/code-view';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  EmptyState,
  PageColumns,
  PageHeader,
  Panel,
  Stack,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { ScoreReceipt } from '@/components/score-receipt';
import { IdChip, Loading, Timestamp } from '@/components/status';
import { formatNumber } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import { Field, Input, Textarea } from '@/ui/field';
import { detailNavigation, enc, labPath, useLabMarks } from './data';
import { DetailBack } from './detail-back';
import { reasonValid, useSubmissionMark } from './submission-data';

const kinds: Record<Mark['history'][number]['kind'], string> = {
  adjustment: 'Chỉnh điểm',
  'appeal-accepted': 'Chấp nhận khiếu nại',
};

export function MarkPage() {
  const { labId = '', submissionId = '' } = useParams();
  return (
    <MarkView
      key={`${labId}/${submissionId}`}
      labId={labId}
      submissionId={submissionId}
    />
  );
}

function MarkView({
  labId,
  submissionId,
}: {
  labId: string;
  submissionId: string;
}) {
  const submission = useSubmissionMark(submissionId);
  const marks = useLabMarks(labId);
  const row = marks.bySubmission.get(submissionId);
  const name = row?.displayName ?? '';
  usePageTitle(name ? `Điểm · ${name}` : 'Điểm');
  const [score, setScore] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ score?: string; reason?: string }>({});
  const mark = submission.mark;
  const published = marks.sheet?.published ?? false;
  const back = <DetailBack fallback={labPath(labId, 'marks')} />;

  if (!mark)
    return (
      <>
        <PageHeader title="Điểm" action={back} />
        {submission.problem ? (
          <ProblemAlert problem={submission.problem} />
        ) : (
          <Loading label="Đang tải điểm" />
        )}
      </>
    );

  const next = Number(score);
  const cents = next * 100;
  function check() {
    const found: typeof errors = {};
    if (
      score.trim() === '' ||
      !Number.isFinite(next) ||
      next < 0 ||
      next > 10 ||
      Math.abs(cents - Math.round(cents)) >= 1e-9
    )
      found.score = 'Điểm từ 0 đến 10, tối đa hai chữ số thập phân.';
    if (!reasonValid(reason)) found.reason = 'Nhập lý do từ 1–2000 ký tự.';
    setErrors(found);
    return Object.keys(found).length === 0;
  }
  const evidence = mark.deductions
    .filter(({ status }) => status === 'active')
    .flatMap(({ evidence: lines }) => lines.map(({ line }) => line));

  return (
    <>
      <PageHeader
        title={name || 'Điểm'}
        reserveMeta
        meta={
          <>
            <span className="inline-flex items-center gap-1">
              Bài <IdChip id={submissionId} />
            </span>
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {back}
            {published && (
              <ConfirmDialog
                title={`Chỉnh điểm ${name}`}
                confirmLabel={`Lưu điểm ${formatNumber(mark.score)} → ${formatNumber(next)}`}
                success="Đã chỉnh điểm"
                getProblem={asProblem}
                onConfirm={async () => {
                  await request(
                    `/submissions/${enc(submissionId)}/mark-adjustments`,
                    {
                      method: 'POST',
                      json: { score: next, reason },
                    },
                  );
                  setScore('');
                  setReason('');
                  submission.retry();
                  marks.retry();
                }}
                trigger={
                  <Button
                    icon={<PencilLine className="icon" aria-hidden />}
                    onClick={(event) => {
                      if (!check()) event.preventDefault();
                    }}
                  >
                    Chỉnh điểm
                  </Button>
                }
              >
                <p className="text-sm">
                  Lịch sử giữ điểm cũ và lý do. Sinh viên thấy điểm mới ngay.
                </p>
              </ConfirmDialog>
            )}
          </div>
        }
      />
      <PageColumns
        asideLabel="Điểm và lịch sử"
        aside={
          <>
            <Panel title="Điểm" flush>
              <ScoreReceipt
                baseScore={mark.baseScore}
                score={mark.score}
                deductions={mark.deductions.map((item) => ({
                  id: item.constraintId,
                  description: item.constraintText,
                  amount: item.deduction,
                  reason: item.reason ?? undefined,
                  lines: item.evidence.map(({ line }) => line),
                  removed: item.status === 'removed',
                  action: item.appeal && (
                    <Link
                      to={`/appeals/${enc(item.appeal.id)}`}
                      state={detailNavigation}
                    >
                      <AppealBadge state={item.appeal.status} />
                    </Link>
                  ),
                }))}
              />
            </Panel>
            {published ? (
              <Panel title="Chỉnh điểm">
                <Stack>
                  <Field
                    id="adjust-score"
                    label="Điểm mới"
                    hint="0–10, tối đa hai chữ số thập phân."
                    error={errors.score}
                  >
                    {(attrs) => (
                      <Input
                        {...attrs}
                        type="number"
                        inputMode="decimal"
                        step="0.25"
                        min={0}
                        max={10}
                        className="tabular-nums"
                        value={score}
                        onChange={(event) =>
                          setScore(event.currentTarget.value)
                        }
                      />
                    )}
                  </Field>
                  <Field id="adjust-reason" label="Lý do" error={errors.reason}>
                    {(attrs) => (
                      <Textarea
                        {...attrs}
                        mode="reading"
                        rows={3}
                        value={reason}
                        onChange={(event) =>
                          setReason(event.currentTarget.value)
                        }
                      />
                    )}
                  </Field>
                </Stack>
              </Panel>
            ) : (
              <ProblemAlert
                variant="info"
                title="Chỉnh điểm được sau khi Publish"
              />
            )}
            <Panel title="Lịch sử điểm" flush>
              {mark.history.length === 0 ? (
                <EmptyState title="Chưa có thay đổi" compact />
              ) : (
                <ol>
                  {[...mark.history].reverse().map((event) => (
                    <li
                      key={`${event.at}-${event.kind}-${event.scoreAfter}`}
                      className="flex flex-col gap-1 border-b px-5 py-3 text-sm last:border-b-0"
                    >
                      <span className="flex justify-between gap-3">
                        <span className="font-medium">{kinds[event.kind]}</span>
                        <span className="tabular-nums">
                          {formatNumber(event.scoreBefore)} →{' '}
                          <strong>{formatNumber(event.scoreAfter)}</strong>
                        </span>
                      </span>
                      <span className="whitespace-pre-wrap wrap-anywhere">
                        {event.reason}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {event.by.displayName} · <Timestamp iso={event.at} />
                      </span>
                    </li>
                  ))}
                </ol>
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
            <CodeView source={submission.code} evidence={evidence} />
          )}
        </Panel>
      </PageColumns>
    </>
  );
}
