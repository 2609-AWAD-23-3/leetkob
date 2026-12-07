import { CircleAlert, Info, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { Timestamp } from './status';
import { cn } from '@/lib/utils';

const copy: Readonly<Partial<Record<string, string>>> = {
  unauthenticated: 'Phiên đăng nhập đã hết',
  forbidden: 'Không có quyền xem trang này',
  'not-found': 'Không tìm thấy',
  validation: 'Dữ liệu chưa hợp lệ',
  'invalid-json': 'Yêu cầu bị lỗi định dạng',
  'rate-limited': 'Thử quá nhiều lần, đợi một lát',
  'payload-too-large': 'Tệp quá lớn, tối đa 64 KB',
  'unsupported-media-type': 'Định dạng yêu cầu không được hỗ trợ',
  internal: 'Máy chủ đang gặp lỗi',
  'invite-code-invalid': 'Mã mời không đúng hoặc đã được đổi',
  'not-a-ta': 'Tài khoản này không phải TA',
  'appeal-before-publish': 'Chưa công bố điểm, chưa thể khiếu nại',
  'submission-not-found': 'Không tìm thấy bài nộp này',
  'appeal-already-exists': 'Khoản trừ này đã được khiếu nại',
  'appeal-window-closed': 'Đã hết hạn khiếu nại',
  'deduction-not-found': 'Bài này không có khoản trừ đó',
  'submission-not-counted': 'Bài này không phải bài được tính',
  'appeal-already-decided': 'Khiếu nại này đã được quyết định trước đó',
  'lab-not-published': 'Lab chưa công bố, chưa thể chỉnh điểm',
  'before-deadline': 'Chưa tới hạn nộp, chưa thể Publish',
  'pending-reviews': 'Còn mục chưa chấm hoặc chưa review, chưa thể Publish',
  'student-has-submissions': 'Sinh viên đã nộp bài, không gỡ khỏi lớp được',
  network: 'Không kết nối được máy chủ',
};
const conflict = {
  submission: 'Lab đã đóng nhận bài',
  lab: 'Yêu cầu tạo lab trùng với lần gửi trước nhưng khác nội dung',
  username: 'Tên đăng nhập đã có người dùng',
  review: 'Lab đã công bố, quyết định review đã khoá',
};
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
    'Quyết định pass hoặc violation cho các mục “Chưa quyết định” rồi Publish lại.',
  network: 'Kiểm tra mạng rồi bấm Thử lại.',
};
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
  variant = 'danger',
  context,
  onClose,
}: {
  problem?: Problem | undefined;
  title?: string | undefined;
  slug?: string | undefined;
  detail?: ReactNode;
  variant?: keyof typeof tone | undefined;
  context?: 'login' | keyof typeof conflict | undefined;
  onClose?: (() => void) | undefined;
}) {
  const { icon: Icon, classes } = tone[variant];
  const extensions = problem?.extensions;
  let message =
    title ?? (slug && Object.hasOwn(copy, slug) ? copy[slug] : undefined);
  let hint: ReactNode =
    detail ?? (slug && Object.hasOwn(hints, slug) ? hints[slug] : undefined);
  if (slug === 'unauthenticated' && context === 'login') {
    message = title ?? 'Sai tên đăng nhập hoặc mật khẩu';
    hint = detail;
  }
  if (slug === 'conflict' && context && context !== 'login')
    message = title ?? conflict[context];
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
        Hạn nộp <Timestamp iso={extensions.deadline} />.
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
        Hạn khiếu nại <Timestamp iso={extensions.appealDeadline} />.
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
