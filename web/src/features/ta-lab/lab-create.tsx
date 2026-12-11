import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { asProblem, localProblem, request } from '@/api';
import type { NewLab, Problem, TaLab } from '@/api';
import { classLabel, useCatalog } from '@/api/catalog';
import { FormProblem } from '@/components/form-dialog';
import { PageHeader, Panel, Stack } from '@/components/layout';
import { useToast } from '@/components/toast';
import { isoToVnLocal, vnLocalToIso } from '@/lib/format';
import { usePageTitle } from '@/lib/page-title';
import { Button } from '@/ui/button';
import {
  Field,
  FileField,
  focusFirstInvalid,
  Form,
  Input,
  RadioGroup,
  Textarea,
} from '@/ui/field';

type TestRow = {
  key: string;
  id: string;
  input: string;
  expectedOutput: string;
};
type ConstraintRow = {
  key: string;
  id: string;
  text: string;
  deduction: string;
};
type Source = 'inline' | 'file';
type Errors = Partial<Record<string, string>>;

const limits = {
  cpu: { min: 1000, max: 5000 },
  memory: { min: 64, max: 512 },
  cap: { min: 0, max: 100 },
};

function newTest(index: number): TestRow {
  return {
    key: crypto.randomUUID(),
    id: `t${index}`,
    input: '',
    expectedOutput: '',
  };
}
function newConstraint(index: number): ConstraintRow {
  return { key: crypto.randomUUID(), id: `C${index}`, text: '', deduction: '' };
}

function nextIndex(ids: readonly string[], prefix: string) {
  let index = ids.length + 1;
  while (ids.includes(`${prefix}${index}`)) index += 1;
  return index;
}

function inRange(value: string, { min, max }: { min: number; max: number }) {
  const number = Number(value);
  return value.trim() !== '' &&
    Number.isFinite(number) &&
    number >= min &&
    number <= max
    ? number
    : undefined;
}

export function LabCreatePage() {
  const { classId = '' } = useParams();
  const { classes, retryLabs } = useCatalog();
  const entry = classes.find(({ id }) => id === classId);
  const className = entry ? classLabel(entry) : classId;
  usePageTitle('Tạo lab');
  const navigate = useNavigate();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [statement, setStatement] = useState('');
  const [opensAt, setOpensAt] = useState(() =>
    isoToVnLocal(new Date().toISOString()),
  );
  const [deadline, setDeadline] = useState('');
  const [cpu, setCpu] = useState('1000');
  const [memory, setMemory] = useState('256');
  const [cap, setCap] = useState('1');
  const [testSource, setTestSource] = useState<Source>('inline');
  const [tests, setTests] = useState<TestRow[]>([newTest(1)]);
  const [testsFile, setTestsFile] = useState<File | null>(null);
  const [constraintSource, setConstraintSource] = useState<Source>('inline');
  const [constraints, setConstraints] = useState<ConstraintRow[]>([]);
  const [constraintsFile, setConstraintsFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<Problem>();
  const [pending, setPending] = useState(false);
  // One Idempotency-Key per intended lab: a retry of the same data reuses it
  // (labs.md "Idempotency"); any change of the data starts a new one.
  const key = useRef<{ fingerprint: string; value: string }>(undefined);

  function validate() {
    const next: Errors = {};
    if (!title.trim()) next.title = 'Nhập tên lab.';
    if (!statement.trim()) next.statement = 'Nhập đề bài.';
    const open = opensAt ? vnLocalToIso(opensAt) : null;
    const due = vnLocalToIso(deadline);
    if (!due) next.deadline = 'Chọn hạn nộp.';
    else if (Date.parse(due) <= Date.now())
      next.deadline = 'Hạn nộp phải ở tương lai.';
    else if (open && Date.parse(open) >= Date.parse(due))
      next.deadline = 'Hạn nộp phải sau giờ mở nhận bài.';
    const cpuTimeMs = inRange(cpu, limits.cpu);
    if (cpuTimeMs === undefined || !Number.isInteger(cpuTimeMs))
      next.cpu = `Trong khoảng ${limits.cpu.min}–${limits.cpu.max}.`;
    const memoryMb = inRange(memory, limits.memory);
    if (memoryMb === undefined || !Number.isInteger(memoryMb))
      next.memory = `Trong khoảng ${limits.memory.min}–${limits.memory.max}.`;
    const modelCostCapUsd = inRange(cap, limits.cap);
    if (modelCostCapUsd === undefined)
      next.cap = `Trong khoảng ${limits.cap.min}–${limits.cap.max}.`;
    if (testSource === 'file' && !testsFile)
      next.testsFile = 'Chọn tệp tests JSON.';
    if (testSource === 'inline') {
      if (tests.length === 0) next.tests = 'Cần ít nhất một test.';
      tests.forEach((test) => {
        if (!test.id.trim()) next[`test-${test.key}`] = 'Nhập mã test.';
      });
    }
    if (constraintSource === 'file' && !constraintsFile)
      next.constraintsFile = 'Chọn tệp constraints JSON.';
    if (constraintSource === 'inline')
      constraints.forEach((row) => {
        if (!row.id.trim() || !row.text.trim())
          next[`constraint-${row.key}`] = 'Nhập mã và nội dung ràng buộc.';
        else if (
          inRange(row.deduction, { min: 0, max: 10 }) === undefined ||
          Number(row.deduction) <= 0
        )
          next[`deduction-${row.key}`] = 'Mức trừ lớn hơn 0 và tối đa 10.';
      });
    const lab: NewLab = {
      title: title.trim(),
      statement,
      deadline: due ?? '',
      limits: { cpuTimeMs: cpuTimeMs ?? 0, memoryMb: memoryMb ?? 0 },
      modelCostCapUsd: modelCostCapUsd ?? 0,
      ...(open && { opensAt: open }),
      ...(testSource === 'inline' && {
        tests: tests.map(({ id, input, expectedOutput }) => ({
          id: id.trim(),
          input,
          expectedOutput,
        })),
      }),
      ...(constraintSource === 'inline' && {
        constraints: constraints.map(({ id, text, deduction }) => ({
          id: id.trim(),
          text,
          deduction: Number(deduction),
        })),
      }),
    };
    return { next, lab };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const { next, lab } = validate();
    setErrors(next);
    setProblem(undefined);
    if (Object.keys(next).length > 0) {
      setProblem(
        localProblem('validation', 'Kiểm tra lại các ô bị đánh dấu.', 400),
      );
      requestAnimationFrame(() => focusFirstInvalid(form));
      return;
    }
    const files = [
      testSource === 'file' && testsFile,
      constraintSource === 'file' && constraintsFile,
    ];
    const fingerprint = JSON.stringify([
      lab,
      files.map((file) => file && [file.name, file.size, file.lastModified]),
    ]);
    if (key.current?.fingerprint !== fingerprint)
      key.current = { fingerprint, value: crypto.randomUUID() };
    let body: FormData | undefined;
    if (files.some(Boolean)) {
      body = new FormData();
      body.append('lab', JSON.stringify(lab));
      if (testSource === 'file' && testsFile)
        body.append('testsFile', testsFile, testsFile.name);
      if (constraintSource === 'file' && constraintsFile)
        body.append('constraintsFile', constraintsFile, constraintsFile.name);
    }
    setPending(true);
    try {
      const created = await request<{ lab: TaLab }>(
        `/classes/${encodeURIComponent(classId)}/labs`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': key.current.value },
          ...(body ? { body } : { json: lab }),
        },
      );
      retryLabs(classId);
      toast('Đã tạo lab');
      void navigate(`/labs/${encodeURIComponent(created.lab.id)}`);
    } catch (error) {
      setProblem(asProblem(error));
      requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    } finally {
      setPending(false);
    }
  }

  return (
    <Form
      aria-label="Tạo lab"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <Stack gap={6}>
        <PageHeader
          title="Tạo lab"
          meta={<span>{className}</span>}
          action={
            <div className="flex gap-3">
              <Button asChild variant="outline">
                <Link to={`/classes/${encodeURIComponent(classId)}`}>Huỷ</Link>
              </Button>
              <Button type="submit" loading={pending}>
                {pending ? 'Đang tạo…' : 'Tạo lab'}
              </Button>
            </div>
          }
        />
        {problem && <FormProblem problem={problem} />}
        <fieldset disabled={pending} className="min-w-0">
          <Stack gap={6}>
            <Panel title="Đề bài">
              <Stack>
                <Field id="lab-title" label="Tên lab" error={errors.title}>
                  {(attrs) => (
                    <Input
                      {...attrs}
                      autoComplete="off"
                      maxLength={200}
                      value={title}
                      onChange={(event) => setTitle(event.currentTarget.value)}
                    />
                  )}
                </Field>
                <Field
                  id="lab-statement"
                  label="Đề bài"
                  error={errors.statement}
                >
                  {(attrs) => (
                    <Textarea
                      {...attrs}
                      mode="reading"
                      rows={8}
                      value={statement}
                      onChange={(event) =>
                        setStatement(event.currentTarget.value)
                      }
                    />
                  )}
                </Field>
              </Stack>
            </Panel>
            <Panel title="Thời gian và giới hạn">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="lab-opens-at"
                  label="Mở nhận bài"
                  optional
                  hint="Giờ Việt Nam (GMT+7). Để trống: mở ngay khi tạo."
                >
                  {(attrs) => (
                    <Input
                      {...attrs}
                      type="datetime-local"
                      value={opensAt}
                      onChange={(event) =>
                        setOpensAt(event.currentTarget.value)
                      }
                    />
                  )}
                </Field>
                <Field
                  id="lab-deadline"
                  label="Hạn nộp"
                  hint="Giờ Việt Nam (GMT+7)."
                  error={errors.deadline}
                >
                  {(attrs) => (
                    <Input
                      {...attrs}
                      type="datetime-local"
                      value={deadline}
                      onChange={(event) =>
                        setDeadline(event.currentTarget.value)
                      }
                    />
                  )}
                </Field>
                <NumberField
                  id="lab-cpu"
                  label="CPU (ms)"
                  hint={`${limits.cpu.min}–${limits.cpu.max} ms cho mỗi test.`}
                  error={errors.cpu}
                  value={cpu}
                  onChange={setCpu}
                  step="100"
                />
                <NumberField
                  id="lab-memory"
                  label="Bộ nhớ (MB)"
                  hint={`${limits.memory.min}–${limits.memory.max} MB.`}
                  error={errors.memory}
                  value={memory}
                  onChange={setMemory}
                  step="1"
                />
                <NumberField
                  id="lab-cost-cap"
                  label="Cost cap mô hình (USD)"
                  hint="Tổng chi phí gọi mô hình cho lab này, 0–100 USD. Hết cap thì mục còn lại thành unsure."
                  error={errors.cap}
                  value={cap}
                  onChange={setCap}
                  step="0.01"
                />
              </div>
            </Panel>
            <Panel title="Tests">
              <Stack>
                <SourcePicker
                  label="Nguồn tests"
                  value={testSource}
                  onChange={setTestSource}
                />
                {testSource === 'file' ? (
                  <FileField
                    id="lab-tests-file"
                    label="Tệp tests JSON"
                    hint='Dạng {"tests":[{"id":"t1","input":"2 3\n","expectedOutput":"5\n"}]}.'
                    accept=".json,application/json"
                    error={errors.testsFile}
                    onFile={setTestsFile}
                  />
                ) : (
                  <>
                    {errors.tests && (
                      <p className="text-sm font-medium text-destructive-text">
                        {errors.tests}
                      </p>
                    )}
                    {tests.map((test, index) => (
                      <Row
                        key={test.key}
                        label={`Test ${index + 1}`}
                        onRemove={() =>
                          setTests((rows) => rows.filter((row) => row !== test))
                        }
                      >
                        <Field
                          id={`test-id-${test.key}`}
                          label="Mã test"
                          error={errors[`test-${test.key}`]}
                        >
                          {(attrs) => (
                            <Input
                              {...attrs}
                              className="max-w-40 font-mono"
                              value={test.id}
                              onChange={(event) => {
                                const id = event.currentTarget.value;
                                setTests((rows) =>
                                  rows.map((row) =>
                                    row === test ? { ...row, id } : row,
                                  ),
                                );
                              }}
                            />
                          )}
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field id={`test-input-${test.key}`} label="Input">
                            {(attrs) => (
                              <Textarea
                                {...attrs}
                                mode="code"
                                rows={3}
                                value={test.input}
                                onChange={(event) => {
                                  const input = event.currentTarget.value;
                                  setTests((rows) =>
                                    rows.map((row) =>
                                      row === test ? { ...row, input } : row,
                                    ),
                                  );
                                }}
                              />
                            )}
                          </Field>
                          <Field
                            id={`test-output-${test.key}`}
                            label="Output mong đợi"
                          >
                            {(attrs) => (
                              <Textarea
                                {...attrs}
                                mode="code"
                                rows={3}
                                value={test.expectedOutput}
                                onChange={(event) => {
                                  const expectedOutput =
                                    event.currentTarget.value;
                                  setTests((rows) =>
                                    rows.map((row) =>
                                      row === test
                                        ? { ...row, expectedOutput }
                                        : row,
                                    ),
                                  );
                                }}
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
                  </>
                )}
              </Stack>
            </Panel>
            <Panel
              title="Ràng buộc"
              side={
                <span className="text-xs text-muted-foreground">
                  trừ trên thang 10
                </span>
              }
            >
              <Stack>
                <SourcePicker
                  label="Nguồn ràng buộc"
                  value={constraintSource}
                  onChange={setConstraintSource}
                />
                {constraintSource === 'file' ? (
                  <FileField
                    id="lab-constraints-file"
                    label="Tệp constraints JSON"
                    hint='Dạng {"constraints":[{"id":"C1","text":"…","deduction":2}]}.'
                    accept=".json,application/json"
                    error={errors.constraintsFile}
                    onFile={setConstraintsFile}
                  />
                ) : (
                  <>
                    {constraints.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        Chưa có ràng buộc. Lab không có ràng buộc thì không có
                        khoản trừ.
                      </p>
                    )}
                    {constraints.map((row, index) => (
                      <Row
                        key={row.key}
                        label={`Ràng buộc ${index + 1}`}
                        onRemove={() =>
                          setConstraints((rows) =>
                            rows.filter((item) => item !== row),
                          )
                        }
                      >
                        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)_8rem]">
                          <Field
                            id={`constraint-id-${row.key}`}
                            label="Mã"
                            error={errors[`constraint-${row.key}`]}
                          >
                            {(attrs) => (
                              <Input
                                {...attrs}
                                className="font-mono"
                                value={row.id}
                                onChange={(event) => {
                                  const id = event.currentTarget.value;
                                  setConstraints((rows) =>
                                    rows.map((item) =>
                                      item === row ? { ...item, id } : item,
                                    ),
                                  );
                                }}
                              />
                            )}
                          </Field>
                          <Field
                            id={`constraint-text-${row.key}`}
                            label="Nội dung"
                          >
                            {(attrs) => (
                              <Textarea
                                {...attrs}
                                mode="reading"
                                rows={2}
                                className="min-h-0"
                                value={row.text}
                                onChange={(event) => {
                                  const text = event.currentTarget.value;
                                  setConstraints((rows) =>
                                    rows.map((item) =>
                                      item === row ? { ...item, text } : item,
                                    ),
                                  );
                                }}
                              />
                            )}
                          </Field>
                          <NumberField
                            id={`constraint-deduction-${row.key}`}
                            label="Mức trừ"
                            error={errors[`deduction-${row.key}`]}
                            value={row.deduction}
                            step="0.25"
                            onChange={(deduction) =>
                              setConstraints((rows) =>
                                rows.map((item) =>
                                  item === row ? { ...item, deduction } : item,
                                ),
                              )
                            }
                          />
                        </div>
                      </Row>
                    ))}
                    <div>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<Plus className="icon" aria-hidden />}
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
                  </>
                )}
              </Stack>
            </Panel>
          </Stack>
        </fieldset>
      </Stack>
    </Form>
  );
}

function SourcePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Source;
  onChange: (value: Source) => void;
}) {
  return (
    <RadioGroup
      label={label}
      value={value}
      onValueChange={(next) => {
        if (next === 'inline' || next === 'file') onChange(next);
      }}
      options={[
        { value: 'inline', label: 'Nhập trực tiếp' },
        { value: 'file', label: 'Tải tệp JSON' },
      ]}
    />
  );
}

function Row({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      <Stack>
        {children}
        <div>
          <Button
            variant="ghost"
            size="sm"
            icon={<Trash2 className="icon" aria-hidden />}
            aria-label={`Xoá ${label.toLowerCase()}`}
            onClick={onRemove}
          >
            Xoá
          </Button>
        </div>
      </Stack>
    </fieldset>
  );
}

function NumberField({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  step,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  value: string;
  onChange: (value: string) => void;
  step: string;
}) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      {(attrs) => (
        <Input
          {...attrs}
          type="number"
          inputMode="decimal"
          step={step}
          className="tabular-nums"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
    </Field>
  );
}
