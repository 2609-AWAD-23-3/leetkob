import type { ReactNode } from 'react';
import { useId } from 'react';
import type { Problem } from '@/api';
import { problemMessage } from '@/lib/problem-copy';
import { problemHint } from './problem-alert';

/**
 * Minh hoạ trang lỗi: mã lỗi lớn viền mảnh phía sau, logo LeeTKOB “buồn” ở giữa.
 * Logo giữ hai dấu ngoặc nhọn của `<✓>`, dấu tích đổi thành miệng trễ xuống.
 */
function ErrorArt({ code }: { code: string }) {
  // Logo thay chữ số 0 ở giữa (404 → 4 ☹ 4). Mã khác (429, “!”) chỉ còn logo;
  // ErrorScreen vẫn ghi mã thật ở dòng “Lỗi …” nên không mất thông tin.
  const [first, middle, last] = code.length === 3 ? [...code] : [];
  const digits = middle === '0';
  return (
    <svg
      viewBox="0 0 320 168"
      aria-hidden
      className="error-art h-auto w-full max-w-[22rem]"
    >
      {digits && first && last && (
        <>
          <text x="66" y="138" textAnchor="middle" className="error-art-code">
            {first}
          </text>
          <text x="254" y="138" textAnchor="middle" className="error-art-code">
            {last}
          </text>
        </>
      )}
      <g transform="translate(160 86)">
        <circle r="54" className="error-art-badge" />
        <g
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={6}
          className="error-art-ink"
        >
          <path d="M-17 -14 -31 0l14 14" />
          <path d="M17 -14 31 0l-14 14" />
        </g>
        <circle cx="-7" cy="-6" r="3.2" className="error-art-eye" />
        <circle cx="7" cy="-6" r="3.2" className="error-art-eye" />
        <path
          d="M-8.5 12q8.5-7 17 0"
          fill="none"
          strokeLinecap="round"
          strokeWidth={4}
          className="error-art-mouth"
        />
      </g>
    </svg>
  );
}

/**
 * Trang lỗi toàn trang: căn giữa, minh hoạ trung tính, một câu giải thích kèm tên lỗi
 * của server, nút chính và nút phụ. Alert trong bảng (`ProblemAlert`) giữ nguyên cho màn TA.
 */
export function ErrorScreen({
  code,
  title,
  problem,
  slug = problem?.slug,
  message,
  primary,
  secondary,
}: {
  code: string;
  title: string;
  problem?: Problem | undefined;
  slug?: string | undefined;
  message?: string | undefined;
  primary: ReactNode;
  secondary?: ReactNode;
}) {
  const id = useId();
  const raw =
    message ??
    problemMessage(slug) ??
    problem?.title ??
    'Có lỗi không mong đợi';
  // Cùng định dạng với ProblemAlert ở mọi trang lỗi: “câu (slug)”, không chấm trước ngoặc.
  const sentence = raw.replace(/\.$/, '');
  const hint = message === undefined ? problemHint(slug) : undefined;
  return (
    <section role="alert" aria-labelledby={id} className="error-screen">
      <ErrorArt code={code} />
      {/^\d{3}$/.test(code) && code[1] !== '0' && (
        <p className="font-mono text-xs text-muted-foreground">Lỗi {code}</p>
      )}
      <h1
        id={id}
        className="mt-2 text-[length:var(--title-size)] leading-tight font-semibold tracking-[var(--title-tracking)]"
      >
        {title}
      </h1>
      <p className="max-w-[46ch] text-base text-muted-foreground">
        {sentence}
        {slug && (
          <>
            {' '}
            <code className="text-sm text-muted-foreground">({slug})</code>
          </>
        )}
        {hint && <span className="mt-1 block text-sm">{hint}</span>}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        {primary}
        {secondary}
      </div>
    </section>
  );
}
