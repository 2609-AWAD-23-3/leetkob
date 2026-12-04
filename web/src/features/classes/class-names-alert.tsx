import type { Problem } from '@/api';
import { ProblemAlert } from '@/components/problem-alert';
import { Button } from '@/ui/button';

// Kept apart from classes.tsx so the shell can import it without the lazy class pages.
export function ClassNamesAlert({
  problem,
  retry,
  retrying,
}: {
  problem: Problem;
  retry: () => void;
  retrying: boolean;
}) {
  return (
    <ProblemAlert
      problem={problem}
      detail={
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={retry}
          loading={retrying}
        >
          {retrying ? 'Đang tải…' : 'Thử tải lại tên lớp'}
        </Button>
      }
    />
  );
}
