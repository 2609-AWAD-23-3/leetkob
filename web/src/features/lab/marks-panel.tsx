import { useState } from 'react';
import type { Appeal, MyMark } from '@/api';
import type { useResource } from '@/api/use-resource';
import { AppealBadge, Badge } from '@/components/badges';
import { EmptyState, Panel } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { ScoreFigure, ScoreReceipt } from '@/components/score-receipt';
import { Loading, Timestamp } from '@/components/status';
import { Button } from '@/ui/button';
import { formatNumber } from '@/lib/format';
import { Stack } from '@/ui/layout';
import { AppealDialog } from './appeal-dialog';
import { SubmissionDetail } from './submission-detail';

export function MarksPanel({
  marks,
  onAppealSubmitted,
}: {
  marks: ReturnType<typeof useResource<MyMark>>;
  onAppealSubmitted: () => void;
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
        <p className="px-5 py-2.5 text-sm text-muted-foreground">
          Công bố lúc <Timestamp iso={publishedAt} precision="minute" />
        </p>
        {submissionId === null ? (
          <div
            data-slot="score-summary"
            className="flex flex-wrap items-end justify-between gap-4 bg-muted px-5 py-5"
          >
            <div>
              <p className="text-base font-semibold">
                Bạn không nộp bài cho lab này
              </p>
            </div>
            <ScoreFigure score={mark.score} />
          </div>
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
                reason: deductionReason(deduction.reason, removed, lines),
                evidence: deduction.evidence,
                action: (
                  <Stack gap={1} className="w-full items-start">
                    {lines.length > 0 && (
                      <SubmissionDetail
                        id={submissionId}
                        lines={lines}
                        label="Xem trong bài nộp"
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
                            onAppealSubmitted();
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
          <section aria-label="Lịch sử điểm" className="border-t px-5 py-4">
            <h3 className="text-panel-title font-semibold">Lịch sử điểm</h3>
            <ol className="score-history mt-3 space-y-4">
              {mark.history.map((change, index) => (
                <li key={`${change.at}-${index}`} className="text-sm">
                  <p>
                    <span className="mr-2 text-sm font-medium">Điểm</span>
                    <span className="score-number text-lg">
                      <span className="text-muted-foreground">
                        {formatNumber(change.scoreBefore)}
                      </span>{' '}
                      → {formatNumber(change.scoreAfter)}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {change.by.displayName} ·{' '}
                    <Timestamp iso={change.at} precision="minute" />
                  </p>
                  <p className="mt-1 wrap-anywhere whitespace-pre-wrap">
                    {change.reason}
                  </p>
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
            className={
              record.published ? 'bg-success-soft text-success-text' : undefined
            }
          />
        )
      }
      flush
    >
      {body}
    </Panel>
  );
}

function deductionReason(
  reason: string | null,
  removed: boolean,
  lines: number[],
) {
  if (reason?.trim()) return reason;
  if (removed) return undefined;
  return lines.length
    ? `TA xác nhận vi phạm ở dòng ${lines.join(', ')}.`
    : 'TA đã xác nhận vi phạm ràng buộc này.';
}

function AppealResult({
  appeal,
  removed,
}: {
  appeal: Appeal;
  removed: boolean;
}) {
  return (
    <Stack gap={2} className="appeal-thread w-full text-sm leading-relaxed">
      <div className="flex flex-wrap items-center gap-1.5">
        <AppealBadge state={appeal.status} />
        {removed && appeal.status !== 'accepted' && (
          <Badge kind="neutral" value="Đã gỡ khoản trừ" />
        )}
      </div>
      <div>
        <p className="text-muted-foreground">
          <span className="font-semibold text-foreground">
            Khiếu nại của bạn
          </span>{' '}
          · <Timestamp iso={appeal.createdAt} precision="minute" />
        </p>
        <p className="wrap-anywhere whitespace-pre-wrap">
          {appeal.explanation}
        </p>
      </div>
      {appeal.decidedBy && appeal.decidedAt && (
        <div className="appeal-reply">
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">
              Phản hồi của {appeal.decidedBy.displayName}
            </span>{' '}
            · <Timestamp iso={appeal.decidedAt} precision="minute" />
          </p>
          {appeal.decisionReason && (
            <p className="wrap-anywhere whitespace-pre-wrap">
              {appeal.decisionReason}
            </p>
          )}
        </div>
      )}
    </Stack>
  );
}
