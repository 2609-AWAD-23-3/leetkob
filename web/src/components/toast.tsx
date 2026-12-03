import { CircleCheck, X } from 'lucide-react';
import { Toast as RadixToast } from 'radix-ui';
import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/ui/button';

const ToastContext = createContext<(message: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: string; message: string }[]>([]);
  const announce = useCallback((message: string) => {
    const item = { id: crypto.randomUUID(), message };
    setItems((current) => [...current, item]);
  }, []);
  return (
    <ToastContext.Provider value={announce}>
      <RadixToast.Provider
        label="Thông báo"
        duration={4000}
        swipeDirection="right"
      >
        {children}
        {items.map(({ id, message }) => (
          <RadixToast.Root
            key={id}
            onOpenChange={(open) => {
              if (!open)
                setItems((current) => current.filter((item) => item.id !== id));
            }}
            className="flex min-w-80 items-center gap-3 rounded-lg border border-border bg-popover px-4 py-3 font-medium text-popover-foreground shadow-(--shadow-overlay)"
          >
            <CircleCheck className="icon text-success-text" aria-hidden />
            <RadixToast.Title>{message}</RadixToast.Title>
            <RadixToast.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto size-8"
                aria-label="Đóng thông báo"
              >
                <X className="icon" aria-hidden />
              </Button>
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport
          label="Thông báo"
          className="fixed right-6 bottom-6 z-60 flex max-w-[calc(100%-48px)] flex-col gap-2"
        />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
