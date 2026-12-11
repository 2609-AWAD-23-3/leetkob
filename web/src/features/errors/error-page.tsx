import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { ErrorPanel, PageHeader } from '@/components/layout';
import { ProblemAlert } from '@/components/problem-alert';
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
  usePageTitle(title);
  return (
    <>
      <PageHeader title={title} />
      <ErrorPanel>
        <ProblemAlert
          problem={problem}
          slug={problem?.slug ?? slug}
          title={detail}
          detail={false}
          action={
            retry ? (
              <Button size="sm" onClick={retry}>
                Thử lại
              </Button>
            ) : (
              <Button
                asChild
                variant="outline"
                size="sm"
                icon={<ChevronLeft className="icon" aria-hidden />}
              >
                <Link to="/">Về trang đầu</Link>
              </Button>
            )
          }
        />
      </ErrorPanel>
    </>
  );
}
