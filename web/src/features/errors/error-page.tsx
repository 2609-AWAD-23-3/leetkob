import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Problem } from '@/api';
import { Button } from '@/ui/button';
import { Heading, Stack } from '@/components/layout';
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
    <Stack gap={3} className="max-w-[640px] items-start py-24">
      <p className="font-mono text-sm text-muted-foreground">
        HTTP {status} · {slug}
      </p>
      <Heading className="text-3xl">{title}</Heading>
      <p className="max-w-[52ch] text-muted-foreground">{detail}</p>
      {problem && <ProblemAlert problem={problem} />}
      {retry ? (
        <Button onClick={retry}>Thử lại</Button>
      ) : (
        <Button asChild icon={<ChevronLeft className="icon" aria-hidden />}>
          <Link to="/">Về trang đầu</Link>
        </Button>
      )}
    </Stack>
  );
}
