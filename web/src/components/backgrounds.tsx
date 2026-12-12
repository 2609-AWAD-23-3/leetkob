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
 * Thông số hạt theo theme, lấy từ token trong `tokens.css`: màu `--particle`,
 * diện tích cho mỗi hạt `--particle-density` (px²) và cỡ `--particle-size`.
 * Số hạt giới hạn 12–90 để thưa ở mọi cỡ màn.
 */
function readParticles(style: CSSStyleDeclaration) {
  const density =
    Number(style.getPropertyValue('--particle-density')) || 45_000;
  return {
    color: style.getPropertyValue('--particle').trim(),
    size: Number(style.getPropertyValue('--particle-size')) || 0.5,
    quantity: Math.round(
      Math.min(90, Math.max(12, (innerWidth * innerHeight) / density)),
    ),
  };
}

/**
 * Nền hạt sau toàn bộ app shell. Lớp cố định ở z âm nên card, sidebar và
 * header nền đặc che lên; chỉ hiện ở khe nền trang. Độ mờ và bộ lọc theo
 * token của theme; trang lab mờ thêm vì là trang đọc dài. Tắt nền động hoặc
 * hệ thống giảm chuyển động thì không render canvas và không có vòng lặp;
 * khi in thì ẩn.
 */
export function AppBackground() {
  const reading = useMatch('/labs/*') !== null;
  const particles = useThemeToken(readParticles);
  return (
    <div
      aria-hidden
      data-testid="app-background"
      className={cn(
        'pointer-events-none fixed inset-0 -z-10 overflow-hidden [filter:var(--particle-filter)] print:hidden',
        reading
          ? 'opacity-[calc(var(--particle-opacity)*0.6)]'
          : 'opacity-(--particle-opacity)',
      )}
    >
      <Dust {...particles} />
    </div>
  );
}
