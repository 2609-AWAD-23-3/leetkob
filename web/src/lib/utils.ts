import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Cỡ chữ theo vai trò trong tokens.css. Không khai báo thì tailwind-merge coi
// `text-stat` là màu và bỏ nó khi gặp `text-phase-…`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        'panel-title',
        'section-title',
        'stat',
        'table-body',
        'table-label',
        'code',
        'login-title',
        'score',
      ],
    },
  },
});

export function cn(...values: ClassValue[]): string {
  return twMerge(clsx(values));
}
