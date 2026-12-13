import type { TaLab } from '@/api';
import { DeductionBadge } from '@/components/badges';
import { EmptyState, PageColumns, Panel } from '@/components/layout';
import { Timestamp } from '@/components/status';
import { Table } from '@/components/table';
import { formatNumber } from '@/lib/format';
import { DeadlinePanel } from './deadline';
import { LabContentPanel } from './lab-content';

export function StatementTab({
  lab,
  published,
  changed,
  refreshKey,
}: {
  lab: TaLab;
  published: boolean | undefined;
  changed: () => void;
  refreshKey: number;
}) {
  return (
    <PageColumns
      asideLabel="Giới hạn và tests"
      aside={
        <>
          <Panel title="Giới hạn">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Mở nhận bài</dt>
              <dd>
                <Timestamp iso={lab.opensAt} />
              </dd>
              <dt className="text-muted-foreground">CPU</dt>
              <dd>
                <span className="tabular-nums">{lab.limits.cpuTimeMs}</span> ms
              </dd>
              <dt className="text-muted-foreground">Bộ nhớ</dt>
              <dd>
                <span className="tabular-nums">{lab.limits.memoryMb}</span> MB
              </dd>
              <dt className="text-muted-foreground">Cost cap</dt>
              <dd>
                <span className="tabular-nums">
                  {formatNumber(lab.modelCostCapUsd)}
                </span>{' '}
                USD
              </dd>
            </dl>
          </Panel>
          <Panel
            title="Tests"
            side={
              <span className="text-xs text-muted-foreground">
                {lab.tests.length} test
              </span>
            }
            flush
          >
            <Table
              flush
              compact
              caption="Tests của lab"
              rows={lab.tests}
              rowId={({ id }) => id}
              columns={[
                {
                  id: 'id',
                  label: 'Mã',
                  cell: ({ id }) => <code className="text-xs">{id}</code>,
                },
                {
                  id: 'input',
                  label: 'Input',
                  cell: ({ input }) => <TestText value={input} />,
                },
                {
                  id: 'output',
                  label: 'Output',
                  cell: ({ expectedOutput }) => (
                    <TestText value={expectedOutput} />
                  ),
                },
              ]}
            />
          </Panel>
        </>
      }
    >
      <LabContentPanel
        labId={lab.id}
        statement={lab.statement}
        changed={changed}
        refreshKey={refreshKey}
      />
      <DeadlinePanel lab={lab} published={published} changed={changed} />
      <Panel
        title="Ràng buộc"
        side={
          <span className="text-xs text-muted-foreground">
            trừ trên thang 10
          </span>
        }
        flush
      >
        {lab.constraints.length === 0 ? (
          <EmptyState title="Chưa có ràng buộc" compact />
        ) : (
          <ul>
            {lab.constraints.map(({ id, text, deduction }) => (
              <li
                key={id}
                className="flex items-start gap-4 border-b px-5 py-3.5 last:border-b-0"
              >
                <code className="mt-0.5 text-xs text-muted-foreground">
                  {id}
                </code>
                <p className="flex-1 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                  {text}
                </p>
                <DeductionBadge amount={deduction} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </PageColumns>
  );
}

function TestText({ value }: { value: string }) {
  if (value === '')
    return <span className="text-xs text-muted-foreground">trống</span>;
  return (
    <code className="line-clamp-2 text-xs whitespace-pre-wrap">{value}</code>
  );
}
