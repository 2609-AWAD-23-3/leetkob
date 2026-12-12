import { ChevronLeft, House, RotateCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { ErrorScreen } from '@/components/error-screen';
import { usePageTitle } from '@/lib/page-title';

const errors = {
  403: [
    'forbidden',
    'Không có quyền xem trang này',
    'Trang này dành cho vai trò khác.',
  ],
  404: [
    'not-found',
    'Không tìm thấy',
    'Trang không tồn tại, hoặc thuộc lớp bạn không tham gia.',
  ],
  500: ['internal', 'Máy chủ đang gặp lỗi', 'Thử lại sau ít phút.'],
} as const;

export function errorPageTitle(status: keyof typeof errors) {
  return errors[status][1];
}

export function ErrorPage({
  status,
  problem,
  retry,
}: {
  status: keyof typeof errors;
  problem?: Problem;
  retry?: () => void;
}) {
  const [slug, title, detail] = errors[status];
  const navigate = useNavigate();
  usePageTitle(title);
  const home = (
    <Button
      asChild
      variant={retry ? 'outline' : 'default'}
      icon={<House className="icon" aria-hidden />}
    >
      <Link to="/">Về Lớp học</Link>
    </Button>
  );
  return (
    <ErrorScreen
      code={String(problem?.status || status)}
      title={title}
      problem={problem}
      slug={problem?.slug ?? slug}
      message={problem ? undefined : detail}
      primary={
        retry ? (
          <Button
            onClick={retry}
            icon={<RotateCw className="icon" aria-hidden />}
          >
            Thử lại
          </Button>
        ) : (
          home
        )
      }
      secondary={
        retry ? (
          home
        ) : (
          <Button
            variant="ghost"
            onClick={() => void navigate(-1)}
            icon={<ChevronLeft className="icon" aria-hidden />}
          >
            Quay lại
          </Button>
        )
      }
    />
  );
}
