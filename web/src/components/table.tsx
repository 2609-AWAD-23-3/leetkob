import type { ReactNode } from 'react';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { ProblemAlert } from './problem-alert';
import { EmptyState, Loading } from './status';
import { cn } from '@/lib/utils';

export type Column<T> = {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
  action?: boolean;
};
type TableProps<T> = {
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowId: (row: T) => string;
  rowState?: ((row: T) => 'new' | 'current' | undefined) | undefined;
  compact?: boolean;
  flush?: boolean;
  empty?: ReactNode;
  loading?: boolean | undefined;
  problem?: Problem | undefined;
  caption?: string | undefined;
  onLoadMore?: (() => void) | undefined;
};

const cellClass =
  'border-b border-border px-4 align-middle group-last:border-b-0';
export function Table<T>({
  columns,
  rows,
  rowId,
  rowState,
  compact,
  flush,
  empty,
  loading,
  problem,
  caption,
  onLoadMore,
}: TableProps<T>) {
  if (rows.length === 0) {
    if (problem) return <ProblemAlert problem={problem} />;
    if (loading) return <Loading label="Đang tải dữ liệu" />;
    return empty ?? <EmptyState title="Chưa có dữ liệu" />;
  }

  return (
    <div
      className={cn(
        'overflow-x-auto bg-card',
        !flush &&
          'rounded-lg border border-border-strong shadow-(--shadow-card)',
      )}
    >
      {problem && <ProblemAlert problem={problem} />}
      <table
        data-slot="table"
        aria-busy={loading || undefined}
        className="w-full border-collapse text-table-body"
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-muted text-table-label text-muted-foreground">
          <tr>
            {columns.map(({ id, label, numeric, action }) => (
              <th
                key={id}
                scope="col"
                className={cn(
                  'border-b border-border text-left font-semibold whitespace-nowrap',
                  compact ? 'h-9 px-2.5' : 'h-10 px-4',
                  flush && 'first:pl-5 last:pr-5',
                  numeric && 'text-right tabular-nums',
                )}
              >
                {action ? (
                  <span className="sr-only">{label || 'Thao tác'}</span>
                ) : (
                  label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const state = rowState?.(row);
            return (
              <tr
                key={rowId(row)}
                data-state={state === 'current' ? 'selected' : undefined}
                aria-current={state === 'current' ? 'true' : undefined}
                className={cn('table-row group', state === 'new' && 'new-row')}
              >
                {columns.map(({ id, cell, numeric }) => (
                  <td
                    key={id}
                    className={cn(
                      cellClass,
                      compact
                        ? 'h-(--row-height-compact) px-2.5'
                        : 'h-(--row-height-comfortable)',
                      flush && 'first:pl-5 last:pr-5',
                      numeric && 'text-right tabular-nums',
                    )}
                  >
                    {cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {onLoadMore && (
        <div className="border-t border-border p-3">
          <Button
            variant="outline"
            size="sm"
            loading={loading ?? false}
            onClick={onLoadMore}
          >
            {loading ? 'Đang tải…' : 'Tải thêm'}
          </Button>
        </div>
      )}
    </div>
  );
}
