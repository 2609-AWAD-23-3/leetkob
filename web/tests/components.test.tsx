import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { asProblem, localProblem } from '@/api';
import { Badge, badgeValues } from '@/components/badges';
import { Button } from '@/ui/button';
import { CodeView } from '@/components/code-view';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Modal, ModalClose } from '@/components/modal';
import {
  Field,
  FileField,
  focusFirstInvalid,
  Form,
  Input,
  RadioGroup,
  Select,
  Textarea,
} from '@/ui/field';
import {
  Cluster,
  Heading,
  PageColumns,
  PageHeader,
  Panel,
  Reading,
  Split,
  Stack,
} from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
import {
  EmptyState,
  IdChip,
  LiveStatus,
  Loading,
  Steps,
  Timestamp,
} from '@/components/status';
import { Table } from '@/components/table';
import { PageTabs, Tabs } from '@/ui/tabs';
import { ToastProvider, useToast } from '@/components/toast';

it('Button có các biến thể, trạng thái bận và asChild giữ thẻ liên kết', () => {
  render(
    <>
      <Button variant="default">Nộp bài</Button>
      <Button variant="outline">Huỷ</Button>
      <Button variant="destructive">Xoá</Button>
      <Button variant="ghost" size="sm">
        Đăng xuất
      </Button>
      <Button loading>Đang nộp…</Button>
      <Button asChild>
        <a href="/app/">Về trang đầu</a>
      </Button>
    </>,
  );
  expect(screen.getByRole('button', { name: 'Nộp bài' })).toHaveClass(
    'bg-primary',
  );
  expect(screen.getByRole('button', { name: 'Huỷ' })).toHaveClass(
    'bg-secondary',
  );
  expect(screen.getByRole('button', { name: 'Xoá' })).toHaveClass(
    'bg-destructive',
  );
  expect(screen.getByRole('button', { name: 'Đăng xuất' })).toHaveClass(
    'h-(--control-height-sm)',
  );
  expect(screen.getByRole('button', { name: 'Đang nộp…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Đang nộp…' })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  expect(screen.getByRole('link')).toHaveAttribute('href', '/app/');
});

it('Button phân biệt disabled và loading cho mọi biến thể', async () => {
  const variants = ['default', 'outline', 'destructive', 'ghost'] as const;
  const activate = vi.fn();
  const user = userEvent.setup();
  render(
    <>
      {variants.map((variant) => (
        <div key={variant}>
          <Button variant={variant} disabled>
            {variant} unavailable
          </Button>
          <Button variant={variant} loading>
            {variant} loading
          </Button>
        </div>
      ))}
      <Button aria-disabled onClick={activate}>
        Chưa mở
      </Button>
      <Button asChild disabled>
        <a href="#not-open">Không đi tới</a>
      </Button>
    </>,
  );
  for (const variant of variants) {
    const inactive = screen.getByRole('button', {
      name: variant + ' unavailable',
    });
    const pending = screen.getByRole('button', { name: variant + ' loading' });
    expect(inactive).toBeDisabled();
    // Không khả dụng có nền trong suốt và chữ nhạt để khác hẳn nút outline đang dùng được.
    expect(inactive).toHaveClass('bg-transparent', 'text-muted-foreground');
    expect(inactive).not.toHaveClass('bg-primary');
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute('aria-busy', 'true');
    expect(pending).not.toHaveClass('bg-transparent');
  }
  const unavailable = screen.getByRole('button', { name: 'Chưa mở' });
  await user.tab();
  expect(unavailable).toHaveFocus();
  await user.keyboard('{Enter} ');
  fireEvent.click(unavailable);
  expect(activate).not.toHaveBeenCalled();
  expect(
    fireEvent.click(screen.getByRole('link', { name: 'Không đi tới' })),
  ).toBe(false);
});

it('Loading giữ chỗ và chỉ hiện thông báo sau 180 ms', () => {
  vi.useFakeTimers();
  try {
    const { rerender } = render(<Loading label="Đang tải lab" />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(179));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    rerender(<p>Đã nhận dữ liệu</p>);
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(<Loading label="Đang tải lab" />);
    act(() => vi.advanceTimersByTime(180));
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải lab…');
  } finally {
    vi.useRealTimers();
  }
});

it('Field nối label, hint và lỗi; focus vào ô sai đầu tiên; Select và code textarea dùng được', () => {
  render(
    <Form aria-label="Tạo lab">
      <Field id="name" label="Tên" hint="Nhập tên lab" error="Nhập tên.">
        {(attrs) => <Input {...attrs} />}
      </Field>
      <Field id="source" label="Mã nguồn">
        {(attrs) => <Textarea mode="code" {...attrs} />}
      </Field>
      <Field id="phase" label="Trạng thái">
        {(attrs) => (
          <Select {...attrs}>
            <option>Đang mở</option>
            <option>Đã đóng</option>
          </Select>
        )}
      </Field>
    </Form>,
  );
  const field = screen.getByLabelText('Tên');
  expect(field).toHaveAccessibleDescription('Nhập tên lab Nhập tên.');
  expect(field).toHaveAttribute('aria-invalid', 'true');
  focusFirstInvalid(screen.getByRole<HTMLFormElement>('form'));
  expect(field).toHaveFocus();
  expect(screen.getByLabelText('Mã nguồn')).toHaveAttribute(
    'spellcheck',
    'false',
  );
  expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveValue(
    'Đang mở',
  );
});

it('Field tệp chọn, hiện tên và bỏ chọn; RadioGroup chọn bằng phím', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <>
      <FileField label="Tệp mã nguồn" id="source" onFile={change} />
      <RadioGroup
        label="Quyết định"
        defaultValue="pass"
        options={[
          { value: 'pass', label: 'pass' },
          { value: 'violation', label: 'violation' },
        ]}
      />
    </>,
  );
  const file = new File(['int main() {}'], 'lab.cpp');
  await user.upload(screen.getByLabelText('Tệp mã nguồn'), file);
  expect(screen.getByText('lab.cpp')).toBeVisible();
  expect(change).toHaveBeenLastCalledWith(file);
  await user.click(screen.getByRole('button', { name: 'Bỏ chọn' }));
  expect(change).toHaveBeenLastCalledWith(null);
  await user.click(screen.getByRole('radio', { name: 'pass' }));
  await user.keyboard('{ArrowRight}');
  await waitFor(() =>
    expect(screen.getByRole('radio', { name: 'violation' })).toBeChecked(),
  );
});

it('Badge hiện đủ 16 giá trị theo họ, cùng trung tính và bài được tính', () => {
  render(
    <>
      {badgeValues.job.map((value) => (
        <Badge key={value} kind="job" value={value} />
      ))}
      {badgeValues.verdict.map((value) => (
        <Badge key={value} kind="verdict" value={value} />
      ))}
      {badgeValues.review.map((value) => (
        <Badge key={value} kind="review" value={value} />
      ))}
      {badgeValues.appeal.map((value) => (
        <Badge key={value} kind="appeal" value={value} />
      ))}
      <Badge kind="neutral" value="Đang mở" />
      <Badge kind="counted" value="tentative" />
      <Badge kind="counted" value="final" />
    </>,
  );
  for (const value of [
    'queued · chờ chấm',
    'judging · đang chấm',
    'judged · đã chấm',
    'failed · lỗi chấm',
    ...badgeValues.verdict,
    ...badgeValues.review,
    'Chờ quyết định',
    'Đã chấp nhận',
    'Đã từ chối',
    'Đang mở',
    'Đang được tính',
    'Được tính',
  ])
    expect(screen.getByText(value)).toBeVisible();
  expect(screen.getByText('WA')).toHaveClass('bg-danger-soft');
  expect(screen.getByText('unsure')).toHaveClass('border-dashed');
});

it('ProblemAlert hiện đúng câu, slug, fallback title và không đọc detail tiếng Anh', () => {
  const close = vi.fn();
  render(
    <>
      <ProblemAlert
        problem={localProblem('appeal-before-publish', 'English title', 409)}
        onClose={close}
      />
      <ProblemAlert problem={localProblem('new-slug', 'Server title', 409)} />
      <ProblemAlert variant="info" title="Thông tin" />
    </>,
  );
  const [known, unknown] = screen.getAllByRole('alert');
  expect(known).toHaveTextContent(
    'Chưa công bố điểm, chưa thể khiếu nại (appeal-before-publish)',
  );
  expect(unknown).toHaveTextContent('Server title (new-slug)');
  expect(screen.getByRole('status')).toHaveTextContent('Thông tin');
  fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
  expect(close).toHaveBeenCalledOnce();
});

it('Table giữ dữ liệu khi lỗi, hỗ trợ compact, trống, tải và tải thêm', () => {
  const columns = [
    { id: 'name', label: 'Tên', cell: (row: string) => row },
    {
      id: 'action',
      label: '',
      action: true,
      cell: () => <Button variant="ghost">Mở</Button>,
    },
  ];
  const more = vi.fn();
  const { rerender } = render(
    <Table columns={columns} rows={[]} rowId={String} loading />,
  );
  expect(screen.getByLabelText('Đang tải dữ liệu')).toHaveAttribute(
    'aria-busy',
    'true',
  );
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  rerender(<Table columns={columns} rows={[]} rowId={String} />);
  expect(screen.getByText('Chưa có dữ liệu')).toBeVisible();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  rerender(
    <Table
      compact
      columns={columns}
      rows={['Đếm từ']}
      rowId={String}
      rowState={() => 'current'}
      problem={localProblem('internal', 'Server error', 500)}
      onLoadMore={more}
    />,
  );
  expect(
    screen.getByRole('columnheader', { name: 'Thao tác' }),
  ).toHaveAttribute('scope', 'col');
  expect(screen.getByRole('cell', { name: 'Đếm từ' })).toHaveClass(
    'h-(--row-height-compact)',
  );
  expect(screen.getByRole('alert')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Tải thêm' }));
  expect(more).toHaveBeenCalledOnce();
});

it('CodeView hiển thị text thuần, số dòng bấm được, evidence và dòng TA chọn', () => {
  const toggle = vi.fn();
  render(
    <CodeView
      source={'<img src=x>\nreturn a -> b;\nevidence_only();'}
      start={23}
      evidence={[24, 25]}
      selected={[24]}
      selectable
      onToggleLine={toggle}
      notes={{ 24: 'Ghi chú' }}
      skipBefore="dòng 1–22"
    />,
  );
  const line = screen.getByRole('button', {
    name: 'Chọn dòng 24 làm bằng chứng',
  });
  expect(line).toHaveAttribute('aria-pressed', 'true');
  const selectedEvidence = line.closest('[data-evidence]');
  expect(selectedEvidence).toHaveAttribute('data-selected', 'true');
  expect(selectedEvidence?.firstElementChild).toHaveClass('bg-evidence-marker');
  const selectedCode = screen.getByText('return a -> b;');
  expect(selectedCode).toHaveClass('bg-line-selected');
  expect(selectedCode).not.toHaveClass('bg-evidence');
  expect(screen.getByText('evidence_only();')).toHaveClass('bg-evidence');
  expect(screen.getByText('<img src=x>')).toBeVisible();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(screen.getByText('Ghi chú')).toBeVisible();
  fireEvent.click(line);
  expect(toggle).toHaveBeenCalledWith(24);
});

it('CodeView chỉ tự cuộn tới dòng evidence đầu tiên có trong đoạn mã khi được yêu cầu', () => {
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  const evidence = [99, 25, 24];
  const source = 'auto a = 1;\nfirst_evidence();\nlast_evidence();';
  const { rerender } = render(
    <CodeView source={source} start={23} evidence={evidence} />,
  );
  expect(scroll).not.toHaveBeenCalled();

  rerender(
    <CodeView
      source={source}
      start={23}
      evidence={evidence}
      scrollToEvidence
    />,
  );
  const code = screen.getByRole('region', { name: 'Mã nguồn' });
  expect(code).toHaveClass('max-w-full', 'overflow-x-auto');
  const first = within(code).getByText('first_evidence();');
  expect(first).toHaveClass('whitespace-pre');
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    block: 'center',
    inline: 'nearest',
  });
  expect(scroll.mock.contexts[0]).toBe(first.closest('[data-evidence="true"]'));
});

it('Modal giữ tiêu đề và footer ngoài vùng cuộn, các cách đóng trả focus về nút mở', async () => {
  const user = userEvent.setup();
  render(
    <Modal
      title="Chi tiết"
      trigger={<Button>Mở chi tiết</Button>}
      footer={<ModalClose />}
    >
      <p>Nội dung cuộn</p>
    </Modal>,
  );
  const trigger = screen.getByRole('button', { name: 'Mở chi tiết' });
  for (const name of ['Đóng hộp thoại', 'Đóng', 'Escape']) {
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Chi tiết' });
    const body = within(dialog)
      .getByText('Nội dung cuộn')
      .closest('[data-slot="modal-body"]');
    expect(body).toHaveClass('overflow-y-auto');
    expect(body).not.toContainElement(within(dialog).getByRole('heading'));
    expect(body).not.toContainElement(
      within(dialog).getByRole('button', { name: 'Đóng' }),
    );

    if (name === 'Escape') await user.keyboard('{Escape}');
    else await user.click(within(dialog).getByRole('button', { name }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  }
});

it('AlertDialog lấy focus Huỷ, Esc trả focus và giữ lỗi bên trong khi lưu thất bại', async () => {
  const user = userEvent.setup();
  render(
    <ConfirmDialog
      title="Publish điểm lab Đếm từ?"
      confirmLabel="Publish"
      trigger={<Button>Mở xác nhận</Button>}
      getProblem={asProblem}
      onConfirm={async () => {
        throw localProblem('forbidden', 'Forbidden', 403);
      }}
    >
      Sinh viên sẽ thấy điểm.
    </ConfirmDialog>,
  );
  const trigger = screen.getByRole('button', { name: 'Mở xác nhận' });
  await user.click(trigger);
  const dialog = await screen.findByRole('alertdialog');
  expect(within(dialog).getByRole('button', { name: 'Huỷ' })).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  await waitFor(() => expect(trigger).toHaveFocus());
  await user.click(trigger);
  await user.click(screen.getByRole('button', { name: 'Publish' }));
  expect(
    await within(screen.getByRole('alertdialog')).findByRole('alert'),
  ).toHaveTextContent('forbidden');
});

it('Toast thành công có vùng thông báo và đóng được', async () => {
  function Trigger() {
    const toast = useToast();
    return <Button onClick={() => toast('Đã nộp bài')}>Hiện thông báo</Button>;
  }
  render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Hiện thông báo' }));
  const region = screen.getByRole('region', { name: 'Thông báo' });
  expect(within(region).getByText('Đã nộp bài')).toBeVisible();
  fireEvent.click(
    within(region).getByRole('button', { name: 'Đóng thông báo' }),
  );
  expect(within(region).queryByText('Đã nộp bài')).not.toBeInTheDocument();
});

it('Toast lỗi ở góc trên phải, có slug và tự đóng sau bốn giây', async () => {
  function Trigger() {
    const toast = useToast();
    return (
      <Button
        onClick={() => toast(localProblem('network', 'Network error', 0))}
      >
        Hiện lỗi
      </Button>
    );
  }
  vi.useFakeTimers();
  try {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hiện lỗi' }));
    const region = screen.getByRole('region', { name: 'Thông báo' });
    expect(region.querySelector('ol')).toHaveClass('top-6', 'right-6');
    expect(within(region).getByText('(network)')).toBeVisible();
    await act(async () => vi.advanceTimersByTimeAsync(3999));
    expect(within(region).getByText('(network)')).toBeVisible();
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(within(region).queryByText('(network)')).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

it('Loading có aria-busy; EmptyState, Timestamp, Steps, LiveStatus và IdChip có tên truy cập', async () => {
  const retry = vi.fn();
  const id = '3f9c2a17-6b1e-4f0a-9d42-0c5e8b7a1d63';
  const iso = '2026-12-14T14:42:08.000Z';
  const writeText = vi.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeText);
  render(
    <>
      <Loading label="Đang tải lab" />
      <EmptyState title="Chưa có bài nộp" />
      <Timestamp iso={iso} />
      <IdChip id={id} />
      <Steps current="judging" />
      <LiveStatus state="connected" />
      <LiveStatus state="reconnecting" seconds={5} />
      <LiveStatus state="offline" onRetry={retry} />
    </>,
  );
  expect(screen.getByLabelText('Đang tải lab')).toHaveAttribute(
    'aria-busy',
    'true',
  );
  expect(screen.queryByText('Đang tải lab…')).not.toBeInTheDocument();
  expect(screen.getByText('Chưa có bài nộp')).toBeVisible();
  expect(screen.getByText('GMT+7').closest('time')).toHaveTextContent(
    '14/12/2026 21:42:08 GMT+7',
  );
  expect(screen.getByText('GMT+7').closest('time')).toHaveAttribute(
    'datetime',
    iso,
  );
  expect(screen.getByText('judging · đang chấm')).toHaveAttribute(
    'aria-current',
    'step',
  );
  expect(screen.getByText('Trực tiếp')).toHaveAttribute('role', 'status');
  expect(screen.getByText('Đang kết nối lại (5 s)')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(retry).toHaveBeenCalledOnce();
  await user.click(
    screen.getByRole('button', { name: `Sao chép submission ID ${id}` }),
  );
  expect(writeText).toHaveBeenCalledWith(id);
});

it('IdChip dùng nhãn riêng cho thao tác sao chép mà vẫn chép ID đầy đủ', async () => {
  const id = 'review-item-42';
  const user = userEvent.setup();
  const writeText = vi.spyOn(navigator.clipboard, 'writeText');
  render(<IdChip id={id} label="ID mục review" />);

  await user.click(
    screen.getByRole('button', { name: `Sao chép ID mục review ${id}` }),
  );
  expect(writeText).toHaveBeenCalledExactlyOnceWith(id);
});

it('Tabs điều hướng trong trang bằng phím; PageTabs và primitive giữ cấu trúc', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/lab']}>
      <Stack>
        <Cluster>
          <Heading>Đếm từ</Heading>
        </Cluster>
        <Split>Hai đầu</Split>
      </Stack>
      <PageHeader
        title="Lab"
        meta={<span>Đang mở</span>}
        action={<Button>Nộp bài</Button>}
      />
      <PageColumns aside={<Reading>Điểm</Reading>} asideLabel="Thông tin phụ">
        <Panel title="Đề bài">Nội dung</Panel>
      </PageColumns>
      <PageTabs
        label="Lab"
        tabs={[{ id: 'review', label: 'Review queue', to: '/lab', count: 3 }]}
      />
      <Tabs
        label="Cách nộp"
        defaultValue="paste"
        tabs={[
          { id: 'paste', label: 'Dán mã', content: 'Ô mã' },
          { id: 'file', label: 'Tải tệp', content: 'Ô tệp' },
        ]}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Đếm từ' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeVisible();
  expect(screen.getByText('Đang mở')).toBeVisible();
  expect(
    screen.getByRole('complementary', { name: 'Thông tin phụ' }),
  ).toHaveTextContent('Điểm');
  expect(screen.getByRole('link', { name: 'Review queue 3' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await user.click(screen.getByRole('tab', { name: 'Dán mã' }));
  await user.keyboard('{ArrowRight}');
  await waitFor(() =>
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Ô tệp'),
  );
});

it('không render HTML thô trong web/src', () => {
  const root = resolve('src');
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (/\.tsx?$/.test(file))
      expect(readFileSync(join(root, file), 'utf8')).not.toContain(
        'dangerouslySetInnerHTML',
      );
  }
});
