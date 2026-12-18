import { Button } from '@/ui/button';
import {
  Field,
  FileField,
  Form,
  Input,
  RadioGroup,
  Select,
  Textarea,
} from '@/ui/field';
import { Cluster, Stack } from '@/components/layout';
import { Table } from '@/components/table';
import type { ComponentProps } from 'react';

type Variant = NonNullable<ComponentProps<typeof Button>['variant']>;
const buttons: {
  variant: Variant;
  title: string;
  label: string;
  pending: string;
}[] = [
  {
    variant: 'default',
    title: 'default (chính)',
    label: 'Nộp bài',
    pending: 'Đang nộp…',
  },
  {
    variant: 'outline',
    title: 'outline (phụ)',
    label: 'Xác nhận các pass',
    pending: 'Đang xác nhận…',
  },
  {
    variant: 'destructive',
    title: 'destructive',
    label: 'Gỡ khỏi lớp',
    pending: 'Đang gỡ…',
  },
  {
    variant: 'ghost',
    title: 'ghost',
    label: 'Đăng xuất',
    pending: 'Đang đăng xuất…',
  },
];

export function ButtonExamples() {
  return (
    <Stack gap={3}>
      <h2 className="text-lg font-semibold">Button</h2>
      <Table
        compact
        caption="Trạng thái Button"
        rowId={({ variant }) => variant}
        rows={buttons}
        columns={[
          { id: 'variant', label: 'Biến thể', cell: ({ title }) => title },
          {
            id: 'rest',
            label: 'Mặc định',
            cell: ({ variant, label }) => (
              <Button size="sm" variant={variant}>
                {label}
              </Button>
            ),
          },
          {
            id: 'focus',
            label: 'Focus',
            cell: ({ variant, label }) => (
              <Button
                size="sm"
                className="shadow-(--focus-ring)"
                variant={variant}
              >
                {label}
              </Button>
            ),
          },
          {
            id: 'pending',
            label: 'Đang chạy',
            cell: ({ variant, pending }) => (
              <Button size="sm" variant={variant} loading>
                {pending}
              </Button>
            ),
          },
          {
            id: 'disabled',
            label: 'Disabled',
            cell: ({ variant, label }) => (
              <Button size="sm" variant={variant} disabled>
                {label}
              </Button>
            ),
          },
        ]}
      />
      <Cluster>
        <Button variant="outline" size="sm">
          32 px
        </Button>
        <Button variant="outline">40 px</Button>
        <Button variant="outline" size="lg">
          48 px
        </Button>
      </Cluster>
    </Stack>
  );
}

export function FieldExamples() {
  return (
    <Stack gap={3}>
      <h2 className="text-lg font-semibold">Field</h2>
      <Form className="grid gap-x-5 gap-y-4 min-[960px]:grid-cols-3">
        <Field id="ui-user" label="Tên đăng nhập">
          {(attrs) => <Input {...attrs} defaultValue="sinhvien.a" />}
        </Field>
        <Field id="ui-invite" label="Mã mời" hint="Viền màu lớp khi vào ô">
          {(attrs) => (
            <Input {...attrs} className="font-mono" defaultValue="K7QM2X9P" />
          )}
        </Field>
        <Field id="ui-mark" label="Mức trừ" error="Lớn hơn 0 và tối đa 10.">
          {(attrs) => (
            <Input
              {...attrs}
              className="font-mono"
              type="number"
              defaultValue={12}
            />
          )}
        </Field>
        <div className="min-[960px]:col-span-2">
          <Field
            id="ui-reason"
            label="Lời giải thích"
            error="Viết ít nhất một câu."
          >
            {(attrs) => <Textarea {...attrs} mode="reading" />}
          </Field>
        </div>
        <Stack>
          <Field id="ui-status" label="Trạng thái">
            {(attrs) => (
              <Select {...attrs}>
                <option>Tất cả</option>
                <option>Đã đóng</option>
              </Select>
            )}
          </Field>
          <Field id="ui-class" label="Tên lớp">
            {(attrs) => <Input {...attrs} disabled defaultValue="Lớp 1" />}
          </Field>
        </Stack>
        <FileField
          id="ui-file"
          label="Tệp mã nguồn"
          accept=".cpp"
          hint="Tối đa 64 KB"
        />
        <Field id="ui-code" label="Mã nguồn C++">
          {(attrs) => (
            <Textarea {...attrs} mode="code" defaultValue="int main() {}" />
          )}
        </Field>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">Quyết định</legend>
          <RadioGroup
            label="Quyết định"
            defaultValue="pass"
            options={[
              { value: 'pass', label: 'pass' },
              { value: 'violation', label: 'violation' },
            ]}
          />
        </fieldset>
      </Form>
    </Stack>
  );
}
