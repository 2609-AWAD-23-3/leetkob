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
}: {
  trigger: ReactElement;
  title: string;
  description?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  wide?: boolean;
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
          className={cn('confirmation z-[70]', wide && 'sm:w-3xl')}
          {...(description === undefined && { 'aria-describedby': undefined })}
        >
          <Dialog.Title className="text-xl leading-(--leading-tight) font-bold">
            {title}
          </Dialog.Title>
          {description !== undefined && (
            <Dialog.Description className="text-sm text-muted-foreground">
              {description}
            </Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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
