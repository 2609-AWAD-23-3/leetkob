import { lazy, Suspense, useEffect, useState } from 'react';
import { useReducedMotion } from '@/lib/motion-preference';

const Particles = lazy(() =>
  import('@/ui/particles').then(({ Particles }) => ({ default: Particles })),
);

function Dust({ quantity, size }: { quantity: number; size: number }) {
  const [color, setColor] = useState('');
  const reduced = useReducedMotion();
  useEffect(() => {
    const root = document.documentElement;
    function readColor() {
      setColor(getComputedStyle(root).getPropertyValue('--glow').trim());
    }
    readColor();
    const observer = new MutationObserver(readColor);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return !reduced && color ? (
    <Suspense fallback={null}>
      <Particles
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

export function HeroBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="hero-glow hero-glow-warm -top-32 -left-24 size-[620px]" />
      <div className="hero-glow hero-glow-cool -right-32 -bottom-40 size-[680px]" />
      <div className="hero-glow hero-glow-gold top-1/3 right-1/3 size-[360px]" />
      <Dust quantity={90} size={0.6} />
    </div>
  );
}

export function EmptyBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <Dust quantity={30} size={0.5} />
    </div>
  );
}
