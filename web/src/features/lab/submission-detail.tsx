import { useState } from 'react';
import type { Submission, SubmissionStatus } from '@/api';
import { useResource } from '@/api/use-resource';
import { StatusBadge, VerdictBadge } from '@/components/badges';
import { CodeView } from '@/components/code-view';
import { Modal, ModalClose } from '@/components/modal';
import { ProblemAlert } from '@/components/problem-alert';
import { IdChip, Loading, Timestamp } from '@/components/status';
import { Button } from '@/ui/button';
import { cn } from '@/lib/utils';
import { Cluster } from '@/ui/layout';

export function SubmissionDetail({
  id,
  status,
  lines,
  label = 'Xem bài',
}: {
  id: string;
  status?: SubmissionStatus;
  lines?: readonly number[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Modal
      title="Chi tiết bài nộp"
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className={cn(lines && '-ml-3 text-primary-text')}
        >
          {label}
        </Button>
      }
      open={open}
      onOpenChange={setOpen}
      wide
      bodyClassName="flex flex-col overflow-hidden"
      footer={<ModalClose />}
    >
      {open && (
        <DetailBody key={status ?? id} id={id} {...(lines && { lines })} />
      )}
    </Modal>
  );
}

function DetailBody({ id, lines }: { id: string; lines?: readonly number[] }) {
  const { resource, retry, retrying } = useResource<{ submission: Submission }>(
    `/submissions/${encodeURIComponent(id)}`,
  );
  if (resource.state === 'loading') return <Loading label="Đang tải bài nộp" />;
  if (resource.state === 'error')
    return (
      <ProblemAlert
        problem={resource.problem}
        detail={
          <Button
            variant="outline"
            size="sm"
            loading={retrying}
            onClick={retry}
          >
            Thử lại
          </Button>
        }
      />
    );
  const { submission } = resource.data;
  const result = submission.judgeResult;
  return (
    <CodeView
      source={submission.code}
      {...(lines && { evidence: lines, scrollToEvidence: true })}
      header={
        <>
          <Cluster>
            <IdChip id={submission.id} />
            <Timestamp iso={submission.submittedAt} />
            <StatusBadge status={submission.status} />
            {result && (
              <VerdictBadge
                verdict={result.verdict}
                tests={result.tests.map(({ testId, verdict }) => ({
                  id: testId,
                  verdict,
                }))}
              />
            )}
          </Cluster>
          {!!result?.tests.length && (
            <p className="mt-1 text-xs text-muted-foreground">
              Kết quả từng test dùng mã của lab, chẳng hạn t1 là test 1 và t2 là
              test 2.
            </p>
          )}
        </>
      }
    />
  );
}
