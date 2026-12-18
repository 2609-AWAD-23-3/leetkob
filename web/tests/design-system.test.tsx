import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import {
  AppealBadge,
  ConstraintBadge,
  DeductionBadge,
  PhaseBadge,
  StatusBadge,
  VerdictBadge,
} from '@/components/badges';
import { DecisionCard } from '@/components/decision-card';
import type { Decision } from '@/components/decision-card';
import { ScoreReceipt } from '@/components/score-receipt';
import { DeadlineHint, Timestamp } from '@/components/status';
import { SubmissionRow } from '@/components/submission-row';

it('badge công khai giữ nhãn, tách màu ngữ nghĩa và hiện chip từng test', () => {
  render(
    <>
      <StatusBadge status="judging" />
      <VerdictBadge
        verdict="AC"
        tests={[
          { id: 't1', verdict: 'WA' },
          { id: 't2', verdict: 'AC' },
        ]}
      />
      <ConstraintBadge decision="pass" />
      <ConstraintBadge decision="violation" />
      <AppealBadge state="accepted" />
    </>,
  );
  // Nhãn trạng thái là nền màu nhạt có chữ cùng họ, không còn viền mảnh.
  expect(screen.getByText('judging · đang chấm')).toHaveClass(
    'bg-info-soft',
    'text-info-text',
  );
  const tests = screen.getByRole('group', { name: 'Kết quả từng test' });
  expect(tests).toHaveTextContent('t1 WA');
  expect(tests).toHaveTextContent('t2 AC');
  expect(screen.getByText('pass')).toHaveClass('bg-success-soft');
  expect(screen.getByText('violation')).toHaveClass('bg-danger-soft');
  expect(screen.getByText('Đã chấp nhận')).toHaveClass('bg-success-soft');
});

it('giải thích verdict khi rê hoặc focus và đọc tên test theo mã', async () => {
  const user = userEvent.setup();
  render(<VerdictBadge verdict="AC" tests={[{ id: 't1', verdict: 'AC' }]} />);
  const verdict = screen.getByRole('group', { name: 'AC' });
  const test = screen.getByRole('group', { name: 'Test 1: AC' });

  await user.hover(verdict);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Accepted: đúng mọi test.',
  );
  await user.keyboard('{Escape}');
  await user.unhover(verdict);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

  await user.tab();
  expect(verdict).toHaveFocus();
  expect(verdict).toHaveAccessibleDescription('Accepted: đúng mọi test.');
  await user.tab();
  expect(test).toHaveFocus();
  expect(screen.getByRole('tooltip')).toHaveTextContent(
    'Test 1: Accepted: kết quả đúng.',
  );
  expect(test).toHaveAccessibleDescription('Test 1: Accepted: kết quả đúng.');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('DecisionCard chọn radio qua bàn phím và lấy màu của lựa chọn', async () => {
  function Example() {
    const [choice, setChoice] = useState<Decision>();
    return <DecisionCard value={choice} onChange={setChoice} deduction={4} />;
  }
  const user = userEvent.setup();
  render(<Example />);
  const pass = screen.getByRole('radio', { name: /pass/ });
  const violation = screen.getByRole('radio', { name: /violation/ });
  expect(pass).not.toBeChecked();
  expect(violation).not.toBeChecked();
  expect(screen.getByText('Chưa quyết định')).toHaveClass(
    'border-warning-border',
    'border-dashed',
  );
  await user.click(violation);
  expect(violation).toBeChecked();
  expect(violation).toHaveClass('data-[state=checked]:bg-(--danger-solid)');
  await user.keyboard('{ArrowLeft}');
  expect(pass).toBeChecked();
  expect(pass).toHaveClass('data-[state=checked]:bg-(--success-solid)');
  expect(screen.queryByText('Chưa quyết định')).not.toBeInTheDocument();
});

it('DeductionBadge định dạng số theo tiếng Việt và dùng màu điểm trừ', () => {
  render(<DeductionBadge amount={1.5} />);
  expect(screen.getByText('−1,5')).toHaveClass('text-deduction');
});

it('ScoreReceipt tính tổng, dùng màu khoản trừ và giữ lý do dưới dạng text', () => {
  render(
    <ScoreReceipt
      deductions={[
        {
          id: 'C2',
          description: 'Bảng băm',
          amount: 4,
          reason: '<em>Lý do</em>',
          lines: [21, 25],
        },
      ]}
    />,
  );
  expect(screen.getByText('6')).toBeVisible();
  expect(screen.getByText('−4')).toHaveClass('text-deduction');
  expect(screen.getByText('<em>Lý do</em>')).toBeVisible();
  expect(screen.getByText('dòng 21, 25')).toBeVisible();
});

it('SubmissionRow gộp judged vào verdict và giữ các nhãn trung tính', () => {
  const id = '3f9c2a17-6b1e-4f0a-9d42-0c5e8b7a1d63';
  render(
    <div>
      <ul>
        <SubmissionRow
          id={id}
          submittedAt="2025-12-14T14:42:08.000Z"
          status="judged"
          verdict="AC"
          counted="final"
          fresh
        />
      </ul>
    </div>,
  );
  const row = screen.getByRole('listitem');
  expect(row).toHaveClass('new-row');
  expect(
    within(row).getByRole('button', { name: `Sao chép submission ID ${id}` }),
  ).toBeVisible();
  expect(row).toHaveTextContent('14/12/2025 21:42:08 GMT+7');
  expect(row).not.toHaveTextContent('judged');
  expect(row).toHaveTextContent('AC');
  expect(within(row).getByText('Được tính')).toHaveClass('bg-phase-closed');
});

it('hàng bài nộp rút gọn theo ngày Việt Nam và giữ mốc đầy đủ tới giây', () => {
  const now = vi
    .spyOn(Date, 'now')
    .mockReturnValue(Date.parse('2026-12-14T18:00:00.000Z'));
  try {
    const submittedAt = '2026-12-14T14:42:08.000Z';
    render(
      <ul>
        <SubmissionRow id="row" submittedAt={submittedAt} status="queued" />
      </ul>,
    );
    const time = screen.getByText('GMT+7').closest('time');
    expect(time).toHaveTextContent('hôm qua 21:42:08 GMT+7');
    expect(time).toHaveAttribute('datetime', submittedAt);
    expect(time).toHaveAttribute('title', '14/12/2026 21:42:08 GMT+7');
  } finally {
    now.mockRestore();
  }
});

it('pha mở đổi từ lam sang hổ phách ở 24 giờ, xám khi tới hạn và tím khi nháp', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-13T14:41:08.000Z'));
  const deadline = '2026-12-14T14:42:08.000Z';
  const view = render(<PhaseBadge phase="open" deadline={deadline} />);
  try {
    expect(screen.getByText('Đang mở')).toHaveClass('bg-phase-open');

    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('Sắp hết hạn')).toHaveClass('bg-phase-closing');

    vi.setSystemTime(new Date('2026-12-14T14:41:08.000Z'));
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('Đã đóng')).toHaveClass('bg-phase-closed');

    view.rerender(<PhaseBadge phase="draft" deadline={deadline} />);
    expect(screen.getByText('Sắp mở')).toHaveClass('bg-phase-draft');
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

it('hạn nộp có dòng tương đối cập nhật mỗi phút và mốc GMT+7 tới phút', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-14T14:40:08.000Z'));
  const deadline = '2026-12-14T14:42:08.000Z';
  const view = render(
    <>
      <DeadlineHint deadline={deadline} phase="open" />
      <DeadlineHint deadline="2026-12-11T14:39:08.000Z" phase="closed" />
      <Timestamp iso={deadline} />
    </>,
  );
  try {
    const [limit, , submission] = screen.getAllByText('GMT+7');
    expect(limit?.closest('time')).toHaveTextContent('14/12/2026 21:42 GMT+7');
    expect(limit?.closest('time')).toHaveAttribute('datetime', deadline);
    expect(submission?.closest('time')).toHaveTextContent(
      '14/12/2026 21:42:08 GMT+7',
    );
    expect(screen.getByText('còn 2 phút')).toBeVisible();
    expect(screen.getByText('đóng 3 ngày trước')).toBeVisible();

    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.queryByText('còn 2 phút')).not.toBeInTheDocument();
    expect(screen.getByText('còn 1 phút')).toBeVisible();
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('vừa đóng')).toBeVisible();
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

it('giữ ranh giới import giữa UI, component, API và các feature', () => {
  const root = resolve('src');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file),
  );
  for (const file of files) {
    const [layer, feature] = file.split(sep);
    if (!['ui', 'components', 'features', 'api'].includes(layer ?? ''))
      continue;
    const path = join(root, file);
    const source = readFileSync(path, 'utf8');
    const staticImports =
      /^(import|export)\s+(type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm;
    for (const [, , typeOnly, spec] of source.matchAll(staticImports)) {
      if (!spec) continue;
      const target = spec.startsWith('@/')
        ? resolve(root, spec.slice(2))
        : spec.startsWith('.')
          ? resolve(dirname(path), spec)
          : null;
      if (!target) continue;
      const [targetLayer, targetFeature] = relative(root, target).split(sep);
      const edge = `${file} → ${spec}`;
      if (layer === 'ui')
        expect(['components', 'features', 'api', 'app'], edge).not.toContain(
          targetLayer,
        );
      if (layer === 'components') {
        expect(['ui', 'lib', 'theme', 'components', 'api'], edge).toContain(
          targetLayer,
        );
        if (targetLayer === 'api') expect(Boolean(typeOnly), edge).toBe(true);
      }
      if (layer === 'features' && targetLayer === 'features')
        expect(targetFeature, edge).toBe(feature);
      if (layer === 'api')
        expect(['ui', 'features', 'components', 'app'], edge).not.toContain(
          targetLayer,
        );
    }
  }
});
