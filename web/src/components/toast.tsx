import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { Toast as RadixToast } from 'radix-ui';
import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type { Problem } from '@/api';
import { problemMessage } from '@/lib/problem-copy';
import type { ProblemContext } from '@/lib/problem-copy';
import { cn } from '@/lib/utils';
import { Button } from '@/ui/button';

const ToastContext = createContext<
  (notice: string | Problem, context?: ProblemContext) => void
>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<
    { id: string; message: string; slug?: string }[]
  >([]);
  const announce = useCallback(
    (notice: string | Problem, context?: ProblemContext) => {
      const message =
        typeof notice === 'string'
          ? notice
          : (problemMessage(notice.slug, context) ?? 'Có lỗi không mong đợi');
      const item = {
        id: crypto.randomUUID(),
        message,
        ...(typeof notice !== 'string' && { slug: notice.slug }),
      };
      setItems((current) => [item, ...current]);
    },
    [],
  );
  return (
    <ToastContext.Provider value={announce}>
      <RadixToast.Provider
        label="Thông báo"
        duration={4000}
        swipeDirection="right"
      >
        {children}
        {items.map(({ id, message, slug }) => (
          <RadixToast.Root
            key={id}
            type="foreground"
            onOpenChange={(open) => {
              if (!open)
                setItems((current) => current.filter((item) => item.id !== id));
            }}
            className={cn(
              'raised-surface flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium',
              slug
                ? 'border-danger-border bg-danger-soft text-danger-text'
                : 'border-success-border bg-success-soft text-success-text',
            )}
          >
            {slug ? (
              <CircleAlert className="icon" aria-hidden />
            ) : (
              <CircleCheck className="icon" aria-hidden />
            )}
            <RadixToast.Title className="min-w-0 wrap-anywhere">
              {message}
              {slug && (
                <>
                  {' '}
                  <code>({slug})</code>
                </>
              )}
            </RadixToast.Title>
            <RadixToast.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto size-8 shrink-0 text-current"
                aria-label="Đóng thông báo"
              >
                <X className="icon" aria-hidden />
              </Button>
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport
          label="Thông báo"
          className="fixed top-6 right-6 z-60 flex w-96 max-w-[calc(100%-3rem)] flex-col gap-2"
        />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
