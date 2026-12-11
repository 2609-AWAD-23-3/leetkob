import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactElement, ReactNode } from 'react';
import { Button } from '@/ui/button';
import { cn } from '@/lib/utils';

export function Modal({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  children,
  wide,
  footer,
  closeDisabled,
}: {
  trigger: ReactElement;
  title: string;
  description?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
  closeDisabled?: boolean;
}) {
  return (
    <Dialog.Root
      {...(open !== undefined && { open })}
      {...(onOpenChange && { onOpenChange })}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay z-[70]" />
        <Dialog.Content
          className={cn(
            'confirmation z-[70] gap-0 overflow-hidden p-0',
            wide && 'sm:w-3xl 2xl:w-5xl',
          )}
          {...(description === undefined && { 'aria-describedby': undefined })}
        >
          <Dialog.Title className="shrink-0 px-6 pt-6 pr-16 pb-4 text-xl leading-(--leading-tight) font-bold wrap-anywhere">
            {title}
          </Dialog.Title>
          <div
            data-slot="modal-body"
            className="min-h-0 min-w-0 overflow-y-auto overscroll-contain px-6 pb-6"
          >
            {description !== undefined && (
              <Dialog.Description className="mb-4 text-sm text-muted-foreground wrap-anywhere">
                {description}
              </Dialog.Description>
            )}
            {children}
          </div>
          {footer && (
            <footer className="flex shrink-0 justify-end gap-3 border-t px-6 py-3">
              {footer}
            </footer>
          )}
          <Dialog.Close asChild>
            <Button
              aria-label="Đóng hộp thoại"
              className="absolute top-3.5 right-4"
              disabled={closeDisabled}
              size="icon"
              variant="ghost"
              icon={<X className="icon" aria-hidden />}
            />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ModalMeta({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-0 z-10 bg-surface-raised pb-2">{children}</div>
  );
}

export function ModalClose({
  children = 'Đóng',
  disabled,
}: {
  children?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <Dialog.Close asChild>
      <Button variant="outline" {...(disabled !== undefined && { disabled })}>
        {children}
      </Button>
    </Dialog.Close>
  );
}
