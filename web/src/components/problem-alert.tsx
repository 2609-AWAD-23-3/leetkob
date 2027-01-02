import { CircleAlert, Info, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { Timestamp } from './status';
import { cn } from '@/lib/utils';
import { problemMessage } from '@/lib/problem-copy';
import type { ProblemContext } from '@/lib/problem-copy';
const hints: Readonly<Partial<Record<string, string>>> = {
  unauthenticated: 'Đăng nhập lại để tiếp tục.',
  forbidden: 'Trang này dành cho vai trò khác.',
  'not-found': 'Trang không tồn tại, hoặc thuộc lớp bạn không tham gia.',
  'invalid-json': 'Tải lại trang rồi thử lại.',
  'invite-code-invalid': 'Hỏi TA mã mới.',
  'appeal-already-exists': 'Mở khiếu nại đã gửi.',
  'submission-not-counted': 'Chỉ khiếu nại hoặc chỉnh điểm bài được tính.',
  'appeal-already-decided': 'Tải lại để xem quyết định hiện tại.',
  'pending-reviews':
    'Mở tab Review queue. Bài chấm lỗi thì bấm “Chấm lại”. Mục “Chưa quyết định” thì chọn pass hoặc violation. Xong hết rồi Publish lại.',
  network: 'Kiểm tra mạng rồi bấm Thử lại.',
};
/** Gợi ý một dòng theo slug, dùng chung cho alert và trang lỗi toàn trang. */
export function problemHint(slug: string | undefined) {
  return slug && Object.hasOwn(hints, slug) ? hints[slug] : undefined;
}

const tone = {
  danger: {
    icon: CircleAlert,
    classes:
      'border-(--destructive-border) bg-destructive-soft text-destructive-text',
  },
  warning: {
    icon: TriangleAlert,
    classes: 'border-(--warning-border) bg-warning-soft text-warning-text',
  },
  info: {
    icon: Info,
    classes: 'border-transparent bg-primary-soft text-foreground',
  },
};

export function ProblemAlert({
  problem,
  title,
  slug = problem?.slug,
  detail,
  action,
  variant = 'danger',
  context,
  onClose,
}: {
  problem?: Problem | undefined;
  title?: string | undefined;
  slug?: string | undefined;
  detail?: ReactNode;
  action?: ReactNode;
  variant?: keyof typeof tone | undefined;
  context?: ProblemContext | undefined;
  onClose?: (() => void) | undefined;
}) {
  const { icon: Icon, classes } = tone[variant];
  const extensions = problem?.extensions;
  let message = title ?? problemMessage(slug, context);
  let hint: ReactNode =
    detail ?? (slug && Object.hasOwn(hints, slug) ? hints[slug] : undefined);
  if (slug === 'unauthenticated' && context === 'login') {
    hint = detail;
  }
  if (slug === 'pending-reviews' && extensions?.pendingCount !== undefined) {
    message =
      title ??
      `Còn ${extensions.pendingCount} mục chưa chấm hoặc chưa review, chưa thể Publish`;
  }
  if (
    detail === undefined &&
    slug === 'before-deadline' &&
    extensions?.deadline
  ) {
    hint = (
      <>
        Hạn nộp <Timestamp iso={extensions.deadline} precision="minute" />.
      </>
    );
  }
  if (
    detail === undefined &&
    slug === 'appeal-window-closed' &&
    extensions?.appealDeadline
  ) {
    hint = (
      <>
        Hạn khiếu nại{' '}
        <Timestamp iso={extensions.appealDeadline} precision="minute" />.
      </>
    );
  }
  if (
    detail === undefined &&
    slug === 'rate-limited' &&
    extensions?.retryAfter &&
    /^\d+$/.test(extensions.retryAfter)
  ) {
    hint = `Thử lại sau ${extensions.retryAfter} giây.`;
  }

  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm',
        classes,
      )}
    >
      <Icon aria-hidden className="mt-px size-4" />
      <div>
        <p className="font-semibold">
          {message ?? problem?.title ?? 'Có lỗi không mong đợi'}
          {slug && (
            <>
              {' '}
              <code className="text-sm font-medium wrap-anywhere">
                ({slug})
              </code>
            </>
          )}
        </p>
        {hint && <div className="mt-0.5 text-sm">{hint}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onClose && (
        <Button
          variant="ghost"
          size="sm"
          aria-label="Đóng thông báo"
          onClick={onClose}
        >
          <X className="icon" aria-hidden />
        </Button>
      )}
    </div>
  );
}
