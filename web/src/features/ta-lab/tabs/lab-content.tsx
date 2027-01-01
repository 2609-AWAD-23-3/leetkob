import { Plus } from 'lucide-react';
import { useState } from 'react';
import { asProblem, localProblem, request } from '@/api';
import type { LabContent, LabContentSnapshot } from '@/api';
import { useResource } from '@/api/use-resource';
import { FormDialog } from '@/components/form-dialog';
import { Panel, Reading, Stack } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import { Loading, Timestamp } from '@/components/status';
import { Button } from '@/ui/button';
import { Field, Input, Textarea } from '@/ui/field';
import { labPath } from '../data';
import {
  newConstraint,
  newTest,
  nextIndex,
  Row,
  type ConstraintRow,
  type TestRow,
} from '../lab-content-fields';

const fieldLabels = {
  statement: 'Đề bài',
  tests: 'Test case',
  constraints: 'Ràng buộc',
} satisfies Record<keyof LabContent, string>;

export function LabContentPanel({
  labId,
  statement,
  changed,
  refreshKey,
}: {
  labId: string;
  statement: string;
  changed: () => void;
  refreshKey: number;
}) {
  const path = `${labPath(labId)}/content`;
  const { resource, retry, retrying, refreshError } =
    useResource<LabContentSnapshot>(path, true, undefined, {
      refreshKey,
      keepDataOnRefreshError: true,
      queueRefresh: true,
    });
  const data = resource.state === 'ready' ? resource.data : undefined;
  return (
    <Panel
      title="Đề bài"
      side={
        data && (
          <EditContentDialog
            path={path}
            data={data}
            waiting={retrying || Boolean(refreshError)}
            refresh={retry}
            changed={changed}
          />
        )
      }
    >
      <Stack>
        <Reading>{statement}</Reading>
        {resource.state === 'loading' && (
          <Loading label="Đang tải lịch sử chỉnh sửa" />
        )}
        {resource.state === 'error' && (
          <ProblemAlert
            problem={resource.problem}
            action={
              <Button variant="outline" size="sm" onClick={retry}>
                Thử lại
              </Button>
            }
          />
        )}
        {refreshError && (
          <ProblemAlert
            variant="warning"
            title="Chưa kiểm tra được trạng thái chỉnh sửa của lab."
            action={
              <Button variant="outline" size="sm" onClick={retry}>
                Thử lại
              </Button>
            }
          />
        )}
        {data?.blockedBy && (
          <p className="text-sm text-muted-foreground">
            {data.blockedBy === 'published'
              ? 'Lab đã công bố điểm. Nội dung đã khoá.'
              : 'Lab đã có bài nộp. Đề bài và test đã khóa. Bạn vẫn có thể sửa ràng buộc theo giới hạn.'}
          </p>
        )}
        {data && (
          <div>
            <h3 className="text-sm font-semibold">Lịch sử chỉnh sửa</h3>
            {data.history.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Chưa có chỉnh sửa.
              </p>
            ) : (
              <ul className="divide-y">
                {data.history.map((entry) => (
                  <li key={entry.revision} className="space-y-1 py-2 text-sm">
                    <p>
                      {entry.fields
                        .map((field) => fieldLabels[field])
                        .join(', ')}
                    </p>
                    <p className="text-muted-foreground">
                      {entry.changedBy.displayName} ·{' '}
                      <Timestamp iso={entry.changedAt} />
                    </p>
                    {entry.constraintChanges?.map(({ before, after }) => (
                      <p key={before?.id ?? after?.id} className="break-words">
                        {before?.id ?? after?.id} ·{' '}
                        {before
                          ? before.text + ' (−' + before.deduction + ')'
                          : 'Chưa có'}{' '}
                        →{' '}
                        {after
                          ? after.text + ' (−' + after.deduction + ')'
                          : 'Đã xoá'}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Stack>
    </Panel>
  );
}

function EditContentDialog({
  path,
  data,
  waiting,
  refresh,
  changed,
}: {
  path: string;
  data: LabContentSnapshot;
  waiting: boolean;
  refresh: () => void;
  changed: () => void;
}) {
  const [revision, setRevision] = useState(data.revision);
  const [statement, setStatement] = useState('');
  const [tests, setTests] = useState<TestRow[]>([]);
  const [constraints, setConstraints] = useState<ConstraintRow[]>([]);

  function updateTest(key: string, fields: Partial<Omit<TestRow, 'key'>>) {
    setTests((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...fields } : row)),
    );
  }

  function updateConstraint(
    key: string,
    fields: Partial<Omit<ConstraintRow, 'key'>>,
  ) {
    setConstraints((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...fields } : row)),
    );
  }

  return (
    <FormDialog
      wide
      fixedFooter
      title="Sửa nội dung lab"
      description="Trước khi công bố điểm, bạn có thể sửa ràng buộc. Đề và test chỉ sửa được khi chưa có bài nộp."
      trigger={
        <Button
          variant="outline"
          size="sm"
          disabled={waiting || data.blockedBy === 'published'}
        >
          Sửa nội dung
        </Button>
      }
      submitLabel="Lưu nội dung"
      success="Đã lưu nội dung lab"
      getProblem={asProblem}
      onOpenChange={(open) => {
        if (open) {
          setRevision(data.revision);
          setStatement(data.content.statement);
          setTests(
            data.content.tests.map((test) => ({
              ...test,
              key: crypto.randomUUID(),
            })),
          );
          setConstraints(
            data.content.constraints.map((constraint) => ({
              ...constraint,
              key: crypto.randomUUID(),
              deduction: String(constraint.deduction),
            })),
          );
        } else refresh();
      }}
      onSubmit={async () => {
        if (!statement.trim() || tests.length === 0)
          throw localProblem(
            'validation',
            'Nhập đề bài và giữ ít nhất một test case.',
            400,
          );
        const deductions = constraints.map(({ deduction }) =>
          Number(deduction),
        );
        if (
          deductions.some(
            (value, index) =>
              !Number.isFinite(value) ||
              value <= 0 ||
              value > 10 ||
              // Mức trừ cũ chưa đổi được giữ nguyên dù quá hai chữ số.
              (Number(value.toFixed(2)) !== value &&
                value !==
                  data.content.constraints.find(
                    ({ id }) => id === constraints[index]?.id,
                  )?.deduction),
          )
        )
          throw localProblem(
            'validation',
            'Mức trừ từ 0,01 đến 10, tối đa hai chữ số thập phân.',
            400,
          );
        await request(path, {
          method: 'PATCH',
          json: {
            revision,
            statement,
            tests: tests.map(({ id, input, expectedOutput }) => ({
              id,
              input,
              expectedOutput,
            })),
            constraints: constraints.map(({ id, text }, index) => ({
              id,
              text,
              deduction: deductions[index],
            })),
          },
        });
        changed();
      }}
    >
      <fieldset
        disabled={data.blockedBy === 'has-submissions'}
        className="grid min-w-0 gap-4"
      >
        <Field id="edit-lab-statement" label="Đề bài">
          {(attrs) => (
            <Textarea
              {...attrs}
              mode="reading"
              rows={5}
              value={statement}
              onChange={(event) => setStatement(event.currentTarget.value)}
            />
          )}
        </Field>
        {tests.map((test, index) => (
          <Row
            key={test.key}
            label={`Test ${index + 1}`}
            onRemove={() =>
              setTests((rows) => rows.filter(({ key }) => key !== test.key))
            }
          >
            <Field id={`edit-test-id-${test.key}`} label="Mã test">
              {(attrs) => (
                <Input
                  {...attrs}
                  value={test.id}
                  onChange={(event) =>
                    updateTest(test.key, { id: event.currentTarget.value })
                  }
                />
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={`edit-test-input-${test.key}`} label="Input">
                {(attrs) => (
                  <Textarea
                    {...attrs}
                    mode="code"
                    rows={3}
                    value={test.input}
                    onChange={(event) =>
                      updateTest(test.key, { input: event.currentTarget.value })
                    }
                  />
                )}
              </Field>
              <Field
                id={`edit-test-output-${test.key}`}
                label="Output mong đợi"
              >
                {(attrs) => (
                  <Textarea
                    {...attrs}
                    mode="code"
                    rows={3}
                    value={test.expectedOutput}
                    onChange={(event) =>
                      updateTest(test.key, {
                        expectedOutput: event.currentTarget.value,
                      })
                    }
                  />
                )}
              </Field>
            </div>
          </Row>
        ))}
        <div>
          <Button
            variant="outline"
            size="sm"
            icon={<Plus className="icon" aria-hidden />}
            disabled={tests.length >= 100}
            onClick={() =>
              setTests((rows) => [
                ...rows,
                newTest(
                  nextIndex(
                    rows.map(({ id }) => id),
                    't',
                  ),
                ),
              ])
            }
          >
            Thêm test
          </Button>
        </div>
      </fieldset>
      {data.constraintsLimited && (
        <p className="text-sm text-muted-foreground">
          Lab đã mở. Chỉ được làm rõ câu chữ, giảm mức trừ hoặc xoá ràng buộc.
          Giữ nguyên ý nghĩa. Thay đổi sẽ hủy quyết định cũ của ràng buộc đó và
          soát lại nếu còn áp dụng.
        </p>
      )}
      {constraints.map((constraint, index) => (
        <Row
          key={constraint.key}
          label={`Ràng buộc ${index + 1}`}
          onRemove={() =>
            setConstraints((rows) =>
              rows.filter(({ key }) => key !== constraint.key),
            )
          }
        >
          <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)_7rem]">
            <Field id={`edit-constraint-id-${constraint.key}`} label="Mã">
              {(attrs) => (
                <Input
                  {...attrs}
                  value={constraint.id}
                  readOnly={data.constraintsLimited}
                  onChange={(event) =>
                    updateConstraint(constraint.key, {
                      id: event.currentTarget.value,
                    })
                  }
                />
              )}
            </Field>
            <Field
              id={`edit-constraint-text-${constraint.key}`}
              label="Nội dung"
            >
              {(attrs) => (
                <Textarea
                  {...attrs}
                  mode="reading"
                  rows={2}
                  value={constraint.text}
                  onChange={(event) =>
                    updateConstraint(constraint.key, {
                      text: event.currentTarget.value,
                    })
                  }
                />
              )}
            </Field>
            <Field
              id={`edit-constraint-deduction-${constraint.key}`}
              label="Mức trừ"
            >
              {(attrs) => (
                <Input
                  {...attrs}
                  type="number"
                  min="0"
                  max={
                    data.constraintsLimited
                      ? data.content.constraints.find(
                          ({ id }) => id === constraint.id,
                        )?.deduction
                      : 10
                  }
                  step="0.01"
                  value={constraint.deduction}
                  onChange={(event) =>
                    updateConstraint(constraint.key, {
                      deduction: event.currentTarget.value,
                    })
                  }
                />
              )}
            </Field>
          </div>
        </Row>
      ))}
      <div>
        <Button
          variant="outline"
          size="sm"
          icon={<Plus className="icon" aria-hidden />}
          disabled={data.constraintsLimited || constraints.length >= 50}
          onClick={() =>
            setConstraints((rows) => [
              ...rows,
              newConstraint(
                nextIndex(
                  rows.map(({ id }) => id),
                  'C',
                ),
              ),
            ])
          }
        >
          Thêm ràng buộc
        </Button>
      </div>
    </FormDialog>
  );
}
