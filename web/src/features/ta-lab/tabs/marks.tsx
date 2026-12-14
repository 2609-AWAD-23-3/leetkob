import { ChevronRight, Download } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { asProblem, downloadSpreadsheet } from '@/api';
import type { LabMarkRow, SpreadsheetFormat } from '@/api';
import { Badge } from '@/components/badges';
import { EmptyState, Meta, Panel } from '@/components/layout';
import { Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import type { Column } from '@/components/table';
import { useToast } from '@/components/toast';
import { formatNumber } from '@/lib/format';
import { Button } from '@/ui/button';
import { detailNavigation, labPath, useLabMarks } from '../data';

export function MarksTab({
  labId,
  marks,
}: {
  labId: string;
  marks: ReturnType<typeof useLabMarks>;
}) {
  const sheet = marks.sheet;
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  async function exportMarks(format: SpreadsheetFormat) {
    if (!sheet?.published || exporting) return;
    setExporting(true);
    try {
      await downloadSpreadsheet(
        `${labPath(labId, 'marks')}/export.${format}`,
        format,
      );
    } catch (error) {
      toast(asProblem(error));
    } finally {
      setExporting(false);
    }
  }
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
      label: 'Điểm trừ',
      numeric: true,
      cell: ({ submissionId, deductionTotal }) =>
        submissionId && deductionTotal != null
          ? formatNumber(deductionTotal)
          : '—',
    },
    {
      id: 'appeals',
      label: 'Khiếu nại',
      cell: ({
        pendingAppealCount,
        acceptedAppealCount,
        rejectedAppealCount,
      }) => {
        const statuses = [
          ['pending', pendingAppealCount, 'chờ'],
          ['accepted', acceptedAppealCount, 'chấp nhận'],
          ['rejected', rejectedAppealCount, 'từ chối'],
        ] as const;
        const present = statuses.filter(([, count]) => count > 0);
        return present.length ? (
          <div className="flex flex-wrap gap-1">
            {present.map(([status, count, label]) => (
              <Badge
                key={status}
                kind="appeal"
                value={status}
                label={`${count} ${label}`}
              />
            ))}
          </div>
        ) : (
          '—'
        );
      },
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
              state={detailNavigation}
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
        sheet?.published ? (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button
                variant="outline"
                size="sm"
                loading={exporting}
                icon={<Download className="icon" aria-hidden />}
              >
                {exporting ? 'Đang xuất…' : 'Xuất bảng điểm'}
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="raised-surface z-50 min-w-40 rounded-lg p-1 text-sm"
              >
                <DropdownMenu.Item
                  className="menu-option cursor-pointer px-3 py-2"
                  onSelect={() => void exportMarks('xlsx')}
                >
                  Excel (.xlsx)
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className="menu-option cursor-pointer px-3 py-2"
                  onSelect={() => void exportMarks('csv')}
                >
                  CSV (.csv)
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        ) : (
          <Badge kind="neutral" value="Chưa công bố" />
        )
      }
      flush
    >
      {sheet?.published && sheet.appealDeadline && (
        <div className="border-b px-5 py-2.5 text-sm text-muted-foreground">
          <Meta label="Hạn khiếu nại">
            <Timestamp iso={sheet.appealDeadline} precision="minute" />
          </Meta>
        </div>
      )}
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
