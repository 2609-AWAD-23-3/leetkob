import { useState } from 'react';
import { asProblem, localProblem, request } from '@/api';
import type { LabDeadlineChange, TaLab } from '@/api';
import { useResource } from '@/api/use-resource';
import { FormDialog } from '@/components/form-dialog';
import { Panel, Stack } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { DeadlineHint, Loading, Timestamp } from '@/components/status';
import { vnLocalToIso } from '@/lib/format';
import { Button } from '@/ui/button';
import { Field, Input, Textarea } from '@/ui/field';
import { labPath } from '../data';

export function DeadlinePanel({
  lab,
  published,
  changed,
}: {
  lab: TaLab;
  published: boolean | undefined;
  changed: () => void;
}) {
  const path = `${labPath(lab.id)}/deadline`;
  const history = useResource<{ history: LabDeadlineChange[] }>(path);
  return (
    <Panel
      title="Hạn nộp"
      side={
        published === false && (
          <ExtendDeadlineDialog
            lab={lab}
            path={path}
            changed={() => {
              changed();
              history.retry();
            }}
          />
        )
      }
    >
      <Stack>
        <p className="text-sm">
          Hạn hiện tại{' '}
          <DeadlineHint deadline={lab.deadline} phase={lab.phase} />
        </p>
        {published && (
          <p className="text-sm text-muted-foreground">
            Điểm đã công bố. Hạn nộp đã khoá.
          </p>
        )}
        {history.resource.state === 'loading' && (
          <Loading label="Đang tải lịch sử gia hạn" />
        )}
        {history.resource.state === 'error' && (
          <ProblemAlert problem={history.resource.problem} />
        )}
        {history.resource.state === 'ready' &&
          history.resource.data.history.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Lịch sử gia hạn</h3>
              <ul className="divide-y">
                {history.resource.data.history.map((entry) => (
                  <li key={entry.deadline} className="space-y-1 py-2 text-sm">
                    <p>
                      <Timestamp iso={entry.previousDeadline} /> →{' '}
                      <Timestamp iso={entry.deadline} />
                    </p>
                    <p className="text-muted-foreground">
                      {entry.changedBy.displayName} ·{' '}
                      <Timestamp iso={entry.changedAt} />
                    </p>
                    <p className="wrap-anywhere whitespace-pre-wrap">
                      {entry.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
      </Stack>
    </Panel>
  );
}

function ExtendDeadlineDialog({
  lab,
  path,
  changed,
}: {
  lab: TaLab;
  path: string;
  changed: () => void;
}) {
  const [deadline, setDeadline] = useState('');
  const [reason, setReason] = useState('');
  return (
    <FormDialog
      title="Gia hạn nộp bài"
      description={
        <>
          Hạn hiện tại <Timestamp iso={lab.deadline} />. Sinh viên có thể nộp
          bài đến hạn mới.
        </>
      }
      trigger={
        <Button variant="outline" size="sm">
          Gia hạn
        </Button>
      }
      submitLabel="Xác nhận gia hạn"
      pendingLabel="Đang gia hạn…"
      success="Đã gia hạn nộp bài"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (!open) {
          setDeadline('');
          setReason('');
        }
      }}
      onSubmit={async () => {
        const iso = vnLocalToIso(deadline);
        if (
          !iso ||
          Date.parse(iso) <= Math.max(Date.now(), Date.parse(lab.deadline))
        )
          throw localProblem(
            'validation',
            'Hạn mới phải sau hạn hiện tại và ở trong tương lai.',
            400,
          );
        const explanation = reason.trim();
        if (!explanation || [...explanation].length > 2000)
          throw localProblem(
            'validation',
            'Nhập lý do từ 1 đến 2.000 ký tự.',
            400,
          );
        await request(path, {
          method: 'PATCH',
          json: { deadline: iso, reason: explanation },
        });
        changed();
      }}
    >
      <Field
        id="extension-deadline"
        label="Hạn mới"
        hint="Giờ Việt Nam (GMT+7)"
      >
        {(attrs) => (
          <Input
            {...attrs}
            type="datetime-local"
            value={deadline}
            onChange={(event) => setDeadline(event.currentTarget.value)}
          />
        )}
      </Field>
      <Field id="extension-reason" label="Lý do">
        {(attrs) => (
          <Textarea
            {...attrs}
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
          />
        )}
      </Field>
    </FormDialog>
  );
}
