import type { ComponentProps } from 'react';
import { RadioGroup as RadixRadio } from 'radix-ui';

export function RadioGroupRoot(props: ComponentProps<typeof RadixRadio.Root>) {
  return (
    <RadixRadio.Root
      {...props}
      onKeyDownCapture={(event) => {
        props.onKeyDownCapture?.(event);
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey
        )
          return;
        const horizontal =
          event.key === 'ArrowLeft' || event.key === 'ArrowRight';
        const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
        if (
          (!horizontal && !vertical) ||
          (props.orientation === 'horizontal' && vertical) ||
          (props.orientation === 'vertical' && horizontal)
        )
          return;

        // Select on keydown so releasing the key before Radix moves focus
        // asynchronously still selects the radio under focus.
        const radios = [
          ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
            'button[role="radio"]:not(:disabled)',
          ),
        ];
        const current = radios.findIndex((radio) => radio === event.target);
        if (current < 0) return;
        const rtl = event.currentTarget.dir === 'rtl';
        const forward = vertical
          ? event.key === 'ArrowDown'
          : (event.key === 'ArrowRight') !== rtl;
        const index = current + (forward ? 1 : -1);
        const next =
          radios[
            props.loop === false
              ? index
              : (index + radios.length) % radios.length
          ];
        event.preventDefault();
        event.stopPropagation();
        next?.focus();
        if (next?.getAttribute('aria-checked') === 'false') next.click();
      }}
    >
      {props.children}
    </RadixRadio.Root>
  );
}
