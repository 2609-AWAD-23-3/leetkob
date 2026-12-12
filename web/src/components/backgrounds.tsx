import { lazy, Suspense, useEffect, useState } from 'react';
import { useMatch } from 'react-router-dom';
import { useReducedMotion } from '@/lib/motion-preference';
import { cn } from '@/lib/utils';

const Particles = lazy(() =>
  import('@/ui/particles').then(({ Particles }) => ({ default: Particles })),
);

/** Đọc token của theme hiện tại và đọc lại khi đổi theme. */
function useThemeToken<T>(read: (style: CSSStyleDeclaration) => T): T {
  const [value, setValue] = useState(() =>
    read(getComputedStyle(document.documentElement)),
  );
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setValue(read(getComputedStyle(root)));
    update();
    const observer = new MutationObserver(update);
    // Giấy, Đêm xanh và Tương phản cao chỉ đổi data-theme, không đổi class.
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
    return () => observer.disconnect();
    // `read` là hàm thuần do nơi gọi truyền vào một lần.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

function Dust({
  quantity,
  size,
  color,
}: {
  quantity: number;
  size: number;
  color: string;
}) {
  const reduced = useReducedMotion();
  return !reduced && color ? (
    <Suspense fallback={null}>
      <Particles
        // Đổi theme thì dựng lại để số hạt và cỡ hạt theo token mới.
        key={`${color}-${quantity}-${size}`}
        className="absolute inset-0"
        quantity={quantity}
        size={size}
        ease={70}
        staticity={40}
        color={color}
      />
    </Suspense>
  ) : null;
}

function HeroDust() {
  const color = useThemeToken((style) =>
    style.getPropertyValue('--glow').trim(),
  );
  return <Dust quantity={90} size={0.6} color={color} />;
}

export function HeroBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="hero-glow hero-glow-warm -top-32 -left-24 size-[620px]" />
      <div className="hero-glow hero-glow-cool -right-32 -bottom-40 size-[680px]" />
      <div className="hero-glow hero-glow-gold top-1/3 right-1/3 size-[360px]" />
      <HeroDust />
    </div>
  );
}

/**
 * Nền động toàn app: ba mảng màu lớn, mềm, trôi chậm sau app shell (kiểu
 * cực quang). Màu và độ đậm là token `--aurora-*` theo theme; chuyển động là
 * CSS transform nên không có vòng lặp JS. Lớp cố định ở z âm; card và sidebar
 * nền đặc che lên, header trong suốt nên mảng màu hiện qua. Trang lab dịu hơn vì là trang đọc dài. Tắt nền động
 * hoặc hệ thống giảm chuyển động thì không render; khi in thì ẩn.
 */
export function AppBackground() {
  const reading = useMatch('/labs/*') !== null;
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <div
      aria-hidden
      data-testid="app-background"
      className={cn('aurora', reading && 'aurora-reading')}
    >
      <span className="aurora-blob aurora-blob-1" />
      <span className="aurora-blob aurora-blob-2" />
      <span className="aurora-blob aurora-blob-3" />
    </div>
  );
}
