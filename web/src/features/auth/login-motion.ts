import { animate } from 'motion';

export function animateLogin(panel: HTMLElement) {
  const animation = animate(
    panel,
    { y: [16, 0], scale: [0.98, 1] },
    { type: 'spring', stiffness: 220, damping: 22 },
  );
  return () => animation.cancel();
}
