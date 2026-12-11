// Button follows the shadcn/ui Slot + CVA composition pattern.
import { cva } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const buttonStyles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm leading-none font-semibold no-underline transition-colors duration-(--duration-fast)',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground data-[button-state=ready]:hover:bg-primary-hover',
        outline:
          'border-border-strong bg-secondary text-secondary-foreground data-[button-state=ready]:hover:border-input data-[button-state=ready]:hover:bg-secondary-hover',
        destructive:
          'border-transparent bg-destructive text-destructive-foreground data-[button-state=ready]:hover:bg-(--destructive-hover)',
        ghost: 'btn-ghost',
        unavailable: 'border-border bg-transparent text-muted-foreground',
      },
      size: {
        sm: 'h-(--control-height-sm) px-3 text-sm',
        default: 'h-(--control-height-md)',
        lg: 'h-(--control-height-lg) px-6',
        icon: 'size-9 p-0',
      },
      state: {
        ready: 'cursor-pointer',
        loading: 'cursor-progress',
        unavailable: 'cursor-not-allowed',
      },
    },
    defaultVariants: { variant: 'default', size: 'default', state: 'ready' },
  },
);

type ButtonProps = Omit<
  ComponentProps<'button'>,
  'onClick' | 'onClickCapture'
> & {
  onClick?: React.MouseEventHandler<HTMLElement>;
  onClickCapture?: React.MouseEventHandler<HTMLElement>;
  variant?: 'default' | 'outline' | 'destructive' | 'ghost';
  size?: 'sm' | 'default' | 'lg' | 'icon';
  asChild?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({
  variant = 'default',
  size = 'default',
  asChild,
  loading,
  disabled,
  'aria-disabled': ariaDisabled,
  onClickCapture,
  children,
  icon,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const unavailable =
    disabled || ariaDisabled === true || ariaDisabled === 'true';
  const state = unavailable ? 'unavailable' : loading ? 'loading' : 'ready';
  const classes = cn(
    buttonStyles({
      variant: unavailable ? 'unavailable' : variant,
      size,
      state,
    }),
    className,
  );
  const graphic = loading ? (
    <LoaderCircle className="icon button-spinner" aria-hidden />
  ) : (
    icon
  );

  function guardClick(event: MouseEvent<HTMLElement>) {
    if (unavailable || loading) {
      event.preventDefault();
      event.stopPropagation();
    } else onClickCapture?.(event);
  }

  if (asChild) {
    return (
      <Slot.Root
        {...props}
        className={classes}
        data-button-state={state}
        aria-busy={loading || undefined}
        aria-disabled={unavailable || loading || undefined}
        onClickCapture={guardClick}
      >
        {graphic}
        <Slot.Slottable>{children}</Slot.Slottable>
      </Slot.Root>
    );
  }
  return (
    <button
      {...props}
      type={type}
      className={classes}
      data-button-state={state}
      disabled={disabled || loading}
      aria-disabled={ariaDisabled}
      aria-busy={loading || undefined}
      onClickCapture={guardClick}
    >
      {graphic}
      {children}
    </button>
  );
}
