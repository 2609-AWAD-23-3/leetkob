import { useState } from 'react';
import { localProblem } from '@/api';
import { fontLabel, useAppearance } from '@/theme/appearance';
import { DisplayMenu } from '@/theme/display-menu';
import {
  Badge,
  badgeValues,
  DecisionBadge,
  DeductionBadge,
  SubmissionResultBadge,
} from '@/components/badges';
import { Button } from '@/ui/button';
import { CodeView } from '@/components/code-view';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Cluster, PageHeader, Panel, Split, Stack } from '@/components/layout';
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
import { Tabs } from '@/ui/tabs';
import { useToast } from '@/components/toast';
import { usePageTitle } from '@/lib/page-title';
import { DecisionCard } from '@/components/decision-card';
import type { Decision } from '@/components/decision-card';
import { ScoreReceipt } from '@/components/score-receipt';
import { SubmissionRow } from '@/components/submission-row';
import { ButtonExamples, FieldExamples } from './ui-preview-fields';
import { LabExample } from './ui-preview-lab';

const iso = '2026-12-14T14:42:08.000Z';
const problem = localProblem('appeal-before-publish', 'Conflict', 409);
const rows = [
  {
    id: '3f9c2a17-6b1e-4f0a-9d42-0c5e8b7a1d63',
    student: 'Sinh viên A',
    verdict: 'AC',
  },
  {
    id: '9b04e5d1-6b1e-4f0a-9d42-0c5e8b7a1d63',
    student: 'Sinh viên B',
    verdict: 'WA',
  },
] as const;
const columns = [
  {
    id: 'student',
    label: 'Sinh viên',
    cell: (row: (typeof rows)[number]) => row.student,
  },
  {
    id: 'id',
    label: 'Submission ID',
    cell: (row: (typeof rows)[number]) => <IdChip id={row.id} />,
  },
  { id: 'time', label: 'Nộp lúc', cell: () => <Timestamp iso={iso} /> },
  {
    id: 'status',
    label: 'Kết quả',
    cell: (row: (typeof rows)[number]) => (
      <SubmissionResultBadge status="judged" verdict={row.verdict} />
    ),
  },
];

function BadgeExamples() {
  return (
    <Stack gap={3}>
      <h2 className="text-lg font-semibold">Badge</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-3">
        <Panel title="Trạng thái chấm">
          <Cluster>
            {badgeValues.job.map((value) => (
              <Badge key={value} kind="job" value={value} />
            ))}
          </Cluster>
        </Panel>
        <Panel title="Verdict test">
          <Cluster>
            {badgeValues.verdict.map((value) => (
              <Badge key={value} kind="verdict" value={value} />
            ))}
          </Cluster>
        </Panel>
        <Panel title="Soát ràng buộc">
          <Cluster>
            {badgeValues.review.map((value) => (
              <Badge key={value} kind="review" value={value} />
            ))}
          </Cluster>
        </Panel>
        <Panel title="Khiếu nại">
          <Cluster>
            {badgeValues.appeal.map((value) => (
              <Badge key={value} kind="appeal" value={value} />
            ))}
          </Cluster>
        </Panel>
        <Panel title="Quyết định của TA">
          <Cluster>
            <DecisionBadge />
            <DecisionBadge decision="pass" />
            <DecisionBadge decision="violation" />
          </Cluster>
        </Panel>
        <Panel title="Mức trừ điểm">
          <Cluster>
            <DeductionBadge amount={3} />
            <DeductionBadge amount={1.5} />
          </Cluster>
        </Panel>
      </div>
      <Cluster>
        {[
          'Đang mở',
          'Đã đóng',
          'Chưa công bố',
          'Đã công bố',
          'Đã gỡ khoản trừ',
        ].map((value) => (
          <Badge key={value} kind="neutral" value={value} />
        ))}
        {badgeValues.counted.map((value) => (
          <Badge key={value} kind="counted" value={value} />
        ))}
      </Cluster>
    </Stack>
  );
}

function OtherExamples() {
  const [selected, setSelected] = useState([23, 25]);
  const [decision, setDecision] = useState<Decision>();
  const toast = useToast();
  const status = (
    <Stack gap={3}>
      <h2 className="text-lg font-semibold">Loading và LiveStatus</h2>
      <Loading label="Đang tải bài nộp" />
      <Cluster>
        <LiveStatus state="connected" />
        <LiveStatus state="reconnecting" seconds={5} />
        <LiveStatus state="offline" onRetry={() => toast('Đã kết nối')} />
      </Cluster>
    </Stack>
  );
  return (
    <Stack gap={6}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,39rem),1fr))] gap-6">
        <Stack gap={6}>
          <Stack gap={3}>
            <h2 className="text-lg font-semibold">Table compact</h2>
            <Table
              compact
              columns={columns}
              rows={rows}
              rowId={({ id }) => id}
              rowState={(row) => (row.verdict === 'AC' ? 'current' : 'new')}
            />
          </Stack>
          <Stack gap={3}>
            <h2 className="text-lg font-semibold">ProblemAlert</h2>
            <ProblemAlert problem={problem} />
            <ProblemAlert
              title="Không đọc được phiên bản đang chạy"
              variant="warning"
            />
            <ProblemAlert
              title="Mẫu 10% pass được chọn sau hạn nộp"
              variant="info"
            />
          </Stack>
          <Panel title="Quyết định và điểm">
            <DecisionCard
              value={decision}
              onChange={setDecision}
              deduction={4}
            />
          </Panel>
          {status}
          <Tabs
            label="Trang lab"
            defaultValue="queue"
            tabs={[
              {
                id: 'queue',
                label: 'Review queue',
                count: 8,
                content: <EmptyState title="Chưa có mục cần review" compact />,
              },
              {
                id: 'verdicts',
                label: 'Mọi verdict',
                content: (
                  <Table columns={columns} rows={rows} rowId={({ id }) => id} />
                ),
              },
              {
                id: 'appeals',
                label: 'Khiếu nại',
                count: 0,
                content: <EmptyState title="Chưa có khiếu nại" compact />,
              },
            ]}
          />
        </Stack>
        <Stack gap={6}>
          <Stack gap={3}>
            <h2 className="text-lg font-semibold">Table trống</h2>
            <Table
              columns={columns}
              rows={[]}
              rowId={({ id }) => id}
              empty={
                <EmptyState title="Chưa có bài nộp">
                  Bài nộp hiện ở đây sau khi sinh viên nộp.
                </EmptyState>
              }
            />
          </Stack>
          <Stack gap={3}>
            <h2 className="text-lg font-semibold">CodeView</h2>
            <CodeView
              source={
                'while (cin >> word) {\n    int h = hash(word);\n    ++count[h];\n    // xử lý va chạm\n    node[h] = new Node(word);\n}'
              }
              start={21}
              evidence={[24, 25]}
              notes={{
                24: 'Dòng bằng chứng của pipeline.',
                25: 'Dòng bằng chứng của pipeline.',
              }}
              skipBefore="dòng 1–20"
              selectable
              selected={selected}
              onToggleLine={(line) =>
                setSelected((current) =>
                  current.includes(line)
                    ? current.filter((item) => item !== line)
                    : [...current, line],
                )
              }
            />
          </Stack>
          <Stack gap={3}>
            <h2 className="text-lg font-semibold">IdChip, Timestamp, Steps</h2>
            <Split>
              <IdChip id={rows[0].id} />
              <Timestamp iso={iso} />
            </Split>
            <Steps current="judging" />
          </Stack>
          <Panel title="Điểm" flush>
            <ScoreReceipt
              baseScore={10}
              score={9}
              deductions={[
                {
                  id: 'C2',
                  description: 'Tự cài đặt bảng băm.',
                  reason: 'Phần xử lý va chạm dùng thư viện.',
                  amount: 4,
                  lines: [25],
                  removed: true,
                },
              ]}
              appealDeadline={iso}
            />
          </Panel>
          <Panel title="Bài nộp của tôi" flush>
            <ul>
              <SubmissionRow
                id={rows[0].id}
                submittedAt={iso}
                status="judged"
                verdict="AC"
                counted="final"
                tests={[
                  { id: 't1', verdict: 'AC' },
                  { id: 't2', verdict: 'AC' },
                ]}
              />
            </ul>
          </Panel>
          <Stack gap={3} className="items-start">
            <h2 className="text-lg font-semibold">Toast</h2>
            <Button
              variant="outline"
              onClick={() => toast('Đã Publish điểm lab Đếm từ')}
            >
              Hiện thông báo
            </Button>
          </Stack>
        </Stack>
      </div>
      <Stack gap={3} className="items-start">
        <h2 className="text-lg font-semibold">ConfirmDialog</h2>
        <ConfirmDialog
          title="Publish điểm lab Đếm từ?"
          confirmLabel="Publish"
          trigger={<Button variant="outline">Mở hộp xác nhận</Button>}
          onConfirm={async () => {}}
          success="Đã Publish điểm lab Đếm từ"
        >
          Sau Publish, sinh viên sẽ thấy điểm.
        </ConfirmDialog>
      </Stack>
    </Stack>
  );
}

export default function UIPreview() {
  const appearance = useAppearance();
  usePageTitle('Bộ component');
  return (
    <main className="page-shell">
      <PageHeader
        title="Bộ component"
        action={
          <Cluster>
            <Button
              variant="outline"
              onClick={appearance.cycleFont}
              aria-label={
                'Đổi font (hiện tại: ' + fontLabel[appearance.font] + ')'
              }
            >
              Aa
            </Button>
            <Button variant="outline" onClick={appearance.toggleTheme}>
              {appearance.theme === 'dark'
                ? 'Bật giao diện sáng'
                : 'Bật giao diện tối'}
            </Button>
            <DisplayMenu />
          </Cluster>
        }
      />
      <Tabs
        label="Bộ component"
        defaultValue="fields"
        tabs={[
          {
            id: 'fields',
            label: 'Button, Field, Badge',
            content: (
              <Stack gap={6}>
                <ButtonExamples />
                <FieldExamples />
                <BadgeExamples />
              </Stack>
            ),
          },
          {
            id: 'data',
            label: 'Bảng, thông báo, code, lớp nổi',
            content: <OtherExamples />,
          },
          { id: 'lab', label: 'Lab có điểm', content: <LabExample /> },
        ]}
      />
    </main>
  );
}
