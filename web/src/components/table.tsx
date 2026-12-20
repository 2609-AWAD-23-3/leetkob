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
  widthClassName?: string;
  numeric?: boolean;
  action?: boolean;
};

export type TableGroup<T> = {
  label: string;
  rows: readonly T[];
};

type TableProps<T> = {
  columns: readonly Column<T>[];
  rowId: (row: T) => string;
  rowState?: ((row: T) => 'new' | 'current' | undefined) | undefined;
  compact?: boolean;
  flush?: boolean;
  empty?: ReactNode;
  loading?: boolean | undefined;
  problem?: Problem | undefined;
  caption?: string | undefined;
  tableClassName?: string;
  onLoadMore?: (() => void) | undefined;
} & (
  | { rows: readonly T[]; groups?: never }
  | { groups: readonly TableGroup<T>[]; rows?: never }
);

const cellClass =
  'border-b border-border px-4 align-middle group-last:border-b-0';
export function Table<T>({
  columns,
  rows,
  groups,
  rowId,
  rowState,
  compact,
  flush,
  empty,
  loading,
  problem,
  caption,
  tableClassName,
  onLoadMore,
}: TableProps<T>) {
  const bodies: readonly { label?: string; rows: readonly T[] }[] = groups ?? [
    { rows: rows ?? [] },
  ];
  const visibleBodies = bodies.filter(({ rows }) => rows.length > 0);
  if (visibleBodies.length === 0) {
    if (problem)
      return flush ? (
        <div className="p-3">
          <ProblemAlert problem={problem} />
        </div>
      ) : (
        <ProblemAlert problem={problem} />
      );
    if (loading) return <Loading label="Đang tải dữ liệu" />;
    return empty ?? <EmptyState title="Chưa có dữ liệu" />;
  }
  const fixed = columns.some(
    ({ widthClassName }) => widthClassName !== undefined,
  );

  return (
    <div
      className={cn(
        'overflow-x-auto bg-card',
        !flush &&
          'rounded-lg border border-border-strong shadow-(--shadow-card)',
      )}
    >
      {problem && (
        <div className="p-3">
          <ProblemAlert problem={problem} />
        </div>
      )}
      <table
        data-slot="table"
        aria-busy={loading || undefined}
        className={cn(
          'w-full border-collapse text-table-body',
          fixed && 'table-fixed',
          tableClassName,
        )}
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        {fixed && (
          <colgroup>
            {columns.map(({ id, widthClassName }) => (
              <col key={id} className={widthClassName} />
            ))}
          </colgroup>
        )}
        <thead className="bg-muted text-table-label text-muted-foreground">
          <tr>
            {columns.map(({ id, label, numeric, action }) => (
              <th
                key={id}
                scope="col"
                className={cn(
                  'border-b border-border text-left font-medium whitespace-nowrap',
                  compact ? 'h-9 px-2.5' : 'h-10 px-4',
                  flush && 'first:pl-5 last:pr-5',
                  numeric && 'text-right',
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
        {visibleBodies.map(({ label, rows }) => (
          <tbody key={label ?? ''} aria-label={label}>
            {label && (
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={columns.length}
                  className={cn(
                    'border-y border-border bg-card py-2 text-left font-semibold text-foreground',
                    compact ? 'px-2.5' : 'px-4',
                    flush && 'px-5',
                  )}
                >
                  {label}
                </th>
              </tr>
            )}
            {rows.map((row) => {
              const state = rowState?.(row);
              return (
                <tr
                  key={rowId(row)}
                  data-state={state === 'current' ? 'selected' : undefined}
                  aria-current={state === 'current' ? 'true' : undefined}
                  className={cn(
                    'table-row group',
                    state === 'new' && 'new-row',
                  )}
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
        ))}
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
