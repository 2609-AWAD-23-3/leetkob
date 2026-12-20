import { Dialog } from 'radix-ui';
import { Badge, PhaseBadge } from '@/components/badges';
import { Cluster, PageColumns, Panel, Reading } from '@/components/layout';
import { ScoreReceipt } from '@/components/score-receipt';
import { LiveStatus, Timestamp } from '@/components/status';
import { SubmissionRow } from '@/components/submission-row';
import { Button } from '@/ui/button';
import { Field, Textarea } from '@/ui/field';

const submittedAt = '2026-12-14T14:42:08.000Z';

export function LabExample() {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold">Đếm từ</h2>
          <Cluster>
            <PhaseBadge phase="closed" deadline={submittedAt} />
            <span className="text-sm text-muted-foreground">Dữ liệu mẫu</span>
            <Timestamp iso={submittedAt} />
          </Cluster>
        </div>
        <SubmitExample />
      </header>
      <PageColumns
        asideLabel="Điểm và bài nộp mẫu"
        aside={
          <>
            <Panel
              title="Bài nộp của tôi"
              side={<LiveStatus state="connected" />}
              flush
            >
              <ul>
                <SubmissionRow
                  id="3f9c2a17-6b1e-4f0a-9d42-0c5e8b7a1d63"
                  submittedAt={submittedAt}
                  status="judged"
                  verdict="AC"
                  counted="final"
                />
              </ul>
            </Panel>
            <Panel
              title="Điểm"
              side={<Badge kind="neutral" value="Đã công bố" />}
              flush
            >
              <ScoreReceipt
                appealDeadline="2026-12-21T14:42:08.000Z"
                deductions={[
                  {
                    id: 'C2',
                    description: 'Tự cài đặt bảng băm.',
                    amount: 4,
                    reason: 'Phần xử lý va chạm dùng thư viện.',
                    lines: [25],
                  },
                ]}
              />
            </Panel>
          </>
        }
      >
        <Panel title="Đề bài">
          <Reading>
            Đọc một văn bản tiếng Anh và in mỗi từ cùng số lần xuất hiện theo
            thứ tự từ điển.
          </Reading>
        </Panel>
        <Panel title="Ràng buộc">
          <Reading>Không dùng std::map. Tự cài đặt bảng băm.</Reading>
        </Panel>
      </PageColumns>
    </div>
  );
}

function SubmitExample() {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button>Mở mẫu nộp bài</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="confirmation sm:w-[680px]">
          <Dialog.Title className="text-xl font-semibold">Nộp bài</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground">
            Mẫu giao diện, tối đa 64 KB.
          </Dialog.Description>
          <Field id="ui-submit-code" label="Mã nguồn C++">
            {(attrs) => (
              <Textarea
                {...attrs}
                mode="code"
                rows={8}
                defaultValue="int main() {}"
              />
            )}
          </Field>
          <div className="flex justify-end gap-3">
            <Dialog.Close asChild>
              <Button variant="outline">Huỷ</Button>
            </Dialog.Close>
            <Button disabled>Nộp bài</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
