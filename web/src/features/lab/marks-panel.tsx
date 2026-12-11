import { useState } from 'react';
import type { Appeal, MyMark } from '@/api';
import type { useResource } from '@/api/use-resource';
import { AppealBadge, Badge } from '@/components/badges';
import { EmptyState, Panel, Reading } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { ScoreReceipt } from '@/components/score-receipt';
import { Loading, Timestamp } from '@/components/status';
import { Button } from '@/ui/button';
import { formatNumber } from '@/lib/format';
import { Stack } from '@/ui/layout';
import { AppealDialog } from './appeal-dialog';
import { SubmissionDetail } from './submission-detail';

export function MarksPanel({
  marks,
}: {
  marks: ReturnType<typeof useResource<MyMark>>;
}) {
  const [sent, setSent] = useState<ReadonlyMap<string, Appeal>>(new Map());
  const { resource, retry, retrying } = marks;
  const record = resource.state === 'ready' ? resource.data : undefined;
  let body;
  if (resource.state === 'loading')
    body = (
      <div className="p-3">
        <Loading label="Đang tải điểm" />
      </div>
    );
  else if (resource.state === 'error')
    body = (
      <div className="p-3">
        <ProblemAlert
          problem={resource.problem}
          detail={
            <Button
              variant="outline"
              size="sm"
              loading={retrying}
              onClick={retry}
            >
              Thử tải lại điểm
            </Button>
          }
        />
      </div>
    );
  else if (!resource.data.published)
    body = (
      <EmptyState title="Chưa có điểm" compact>
        Điểm hiện ở đây sau khi TA công bố.
      </EmptyState>
    );
  else {
    const { mark, appealDeadline, publishedAt } = resource.data;
    const submissionId = mark.submissionId;
    body = (
      <>
        <p className="px-5 py-2 text-xs text-muted-foreground">
          Công bố <Timestamp iso={publishedAt} precision="minute" />
        </p>
        {submissionId === null ? (
          <EmptyState title="Bạn không nộp bài cho lab này" compact>
            <span className="text-score font-semibold text-foreground tabular-nums">
              {formatNumber(mark.score)} / 10
            </span>
          </EmptyState>
        ) : (
          <ScoreReceipt
            summaryFirst
            baseScore={mark.baseScore}
            score={mark.score}
            appealDeadline={appealDeadline}
            deductions={mark.deductions.map((deduction) => {
              const lines = deduction.evidence.map(({ line }) => line);
              const appeal =
                deduction.appeal ?? sent.get(deduction.constraintId);
              const removed = deduction.status === 'removed';
              return {
                id: deduction.constraintId,
                description: deduction.constraintText,
                amount: deduction.deduction,
                removed,
                ...(deduction.reason !== null && { reason: deduction.reason }),
                evidence: deduction.evidence,
                action: (
                  <Stack gap={1} className="items-start">
                    {lines.length > 0 && (
                      <SubmissionDetail
                        id={submissionId}
                        lines={lines}
                        label="Xem bằng chứng"
                      />
                    )}
                    {removed && !appeal && (
                      <Badge kind="neutral" value="Đã gỡ khoản trừ" />
                    )}
                    {appeal ? (
                      <AppealResult appeal={appeal} removed={removed} />
                    ) : (
                      deduction.status === 'active' && (
                        <AppealDialog
                          submissionId={submissionId}
                          deduction={deduction}
                          submitted={(value) => {
                            setSent((previous) =>
                              new Map(previous).set(value.constraintId, value),
                            );
                            retry();
                          }}
                        />
                      )
                    )}
                  </Stack>
                ),
              };
            })}
          />
        )}
        {mark.history.length > 0 && (
          <section aria-label="Lịch sử điểm" className="border-t px-5 py-3">
            <h3 className="text-sm font-semibold">Lịch sử điểm</h3>
            <ol className="space-y-3 pt-2">
              {mark.history.map((change, index) => (
                <li key={`${change.at}-${index}`} className="text-sm">
                  <p className="font-medium">
                    {formatNumber(change.scoreBefore)} →{' '}
                    {formatNumber(change.scoreAfter)} · {change.by.displayName}
                  </p>
                  <p className="text-muted-foreground">
                    <Timestamp iso={change.at} />
                  </p>
                  <Reading>{change.reason}</Reading>
                </li>
              ))}
            </ol>
          </section>
        )}
      </>
    );
  }
  return (
    <Panel
      title="Điểm"
      side={
        record && (
          <Badge
            kind="neutral"
            value={record.published ? 'Đã công bố' : 'Chưa công bố'}
          />
        )
      }
      flush
    >
      {body}
    </Panel>
  );
}

function AppealResult({
  appeal,
  removed,
}: {
  appeal: Appeal;
  removed: boolean;
}) {
  return (
    <Stack
      gap={1}
      className="w-full border-t border-dashed pt-2 text-xs leading-relaxed"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <AppealBadge state={appeal.status} />
        {removed && <Badge kind="neutral" value="Đã gỡ khoản trừ" />}
      </div>
      <p className="text-muted-foreground">
        Đã gửi <Timestamp iso={appeal.createdAt} />
      </p>
      <p className="wrap-anywhere whitespace-pre-wrap">{appeal.explanation}</p>
      {appeal.decidedBy && appeal.decidedAt && (
        <p className="text-muted-foreground">
          {appeal.decidedBy.displayName} · <Timestamp iso={appeal.decidedAt} />
        </p>
      )}
      {appeal.decisionReason && (
        <p className="wrap-anywhere whitespace-pre-wrap">
          {appeal.decisionReason}
        </p>
      )}
    </Stack>
  );
}
