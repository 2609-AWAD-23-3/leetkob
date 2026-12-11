import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LabMarkRow } from '@/api';
import { Badge } from '@/components/badges';
import { EmptyState, Meta, Panel } from '@/components/layout';
import { Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { formatNumber } from '@/lib/format';
import { Button } from '@/ui/button';
import { labPath, useLabMarks } from '../data';

export function MarksTab({
  labId,
  marks,
}: {
  labId: string;
  marks: ReturnType<typeof useLabMarks>;
}) {
  const sheet = marks.sheet;
  const columns: readonly Column<LabMarkRow>[] = [
    {
      id: 'student',
      label: 'Sinh viên',
      cell: ({ displayName }) => (
        <span className="font-medium">{displayName}</span>
      ),
    },
    {
      id: 'score',
      label: 'Điểm',
      numeric: true,
      cell: ({ score, submissionId }) =>
        !submissionId ? (
          <span className="font-sans text-muted-foreground">Không nộp</span>
        ) : score === null ? (
          <span className="font-sans text-muted-foreground">Chưa công bố</span>
        ) : (
          <strong className="tabular-nums">{formatNumber(score)}</strong>
        ),
    },
    {
      id: 'deductions',
      label: 'Khoản trừ',
      numeric: true,
      cell: ({ deductionCount }) => deductionCount,
    },
    {
      id: 'appeals',
      label: 'Khiếu nại chờ',
      cell: ({ pendingAppealCount }) =>
        pendingAppealCount > 0 ? (
          <Badge
            kind="appeal"
            value="pending"
            label={`${pendingAppealCount} chờ`}
          />
        ) : null,
    },
    {
      id: 'open',
      label: 'Mở điểm',
      action: true,
      cell: ({ submissionId, displayName }) =>
        submissionId && (
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label={`Mở điểm của ${displayName}`}
          >
            <Link
              to={`${labPath(labId, 'marks')}/${encodeURIComponent(submissionId)}`}
            >
              <ChevronRight className="icon" aria-hidden />
            </Link>
          </Button>
        ),
    },
  ];
  return (
    <Panel
      title="Bảng điểm"
      side={
        sheet?.published && sheet.appealDeadline ? (
          <Meta label="Hạn khiếu nại">
            <Timestamp iso={sheet.appealDeadline} precision="minute" />
          </Meta>
        ) : (
          <Badge kind="neutral" value="Chưa công bố" />
        )
      }
      flush
    >
      <Table
        flush
        columns={columns}
        rows={sheet?.marks ?? []}
        rowId={({ studentId }) => studentId}
        caption="Bảng điểm"
        loading={marks.resource.state === 'loading'}
        problem={
          marks.resource.state === 'error' ? marks.resource.problem : undefined
        }
        empty={<EmptyState title="Lớp chưa có sinh viên" />}
      />
    </Panel>
  );
}
