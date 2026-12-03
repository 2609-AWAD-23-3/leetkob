import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import {
  AppealBadge,
  ConstraintBadge,
  StatusBadge,
  VerdictBadge,
} from '@/components/badges';
import { DecisionCard } from '@/components/decision-card';
import type { Decision } from '@/components/decision-card';
import { ScoreReceipt } from '@/components/score-receipt';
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
  expect(screen.getByText('judging')).toHaveClass(
    '[--tone:var(--status-judging)]',
  );
  const tests = screen.getByRole('group', { name: 'Kết quả từng test' });
  expect(tests).toHaveTextContent('t1 WA');
  expect(tests).toHaveTextContent('t2 AC');
  expect(screen.getByText('pass')).toHaveClass(
    '[--tone:var(--constraint-pass)]',
  );
  expect(screen.getByText('violation')).toHaveClass(
    '[--tone:var(--constraint-violation)]',
  );
  expect(screen.getByText('Đã chấp nhận')).toHaveClass(
    '[--tone:var(--appeal-accepted)]',
  );
});

it('DecisionCard chọn radio qua bàn phím và lấy màu của lựa chọn', async () => {
  function Example() {
    const [choice, setChoice] = useState<Decision>('pass');
    return <DecisionCard value={choice} onChange={setChoice} deduction={4} />;
  }
  const user = userEvent.setup();
  render(<Example />);
  const pass = screen.getByRole('radio', { name: /pass/ });
  const violation = screen.getByRole('radio', { name: /violation/ });
  expect(pass).toBeChecked();
  expect(pass.closest('label')).toHaveClass(
    '[--choice:var(--constraint-pass)]',
  );
  await user.click(violation);
  expect(violation).toBeChecked();
  expect(violation.closest('label')).toHaveClass(
    '[--choice:var(--constraint-violation)]',
  );
  await user.keyboard('{ArrowLeft}');
  expect(pass).toBeChecked();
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

it('SubmissionRow hiển thị ID, giờ, trạng thái, verdict và bài được tính', () => {
  const id = '3f9c2a17-6b1e-4f0a-9d42-0c5e8b7a1d63';
  render(
    <ul>
      <SubmissionRow
        id={id}
        submittedAt="2026-12-14T14:42:08.000Z"
        status="judged"
        verdict="AC"
        counted="final"
        fresh
      />
    </ul>,
  );
  const row = screen.getByRole('listitem');
  expect(row).toHaveClass('new-row');
  expect(
    within(row).getByRole('button', { name: `Sao chép submission ID ${id}` }),
  ).toBeVisible();
  expect(row).toHaveTextContent('14/12/2026 21:42:08 GMT+7');
  expect(row).toHaveTextContent('judged');
  expect(row).toHaveTextContent('AC');
  expect(row).toHaveTextContent('Được tính');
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
