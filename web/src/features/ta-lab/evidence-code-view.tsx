import { useRef } from 'react';
import type { ComponentProps, PointerEvent } from 'react';
import { CodeView } from '@/components/code-view';

type Drag = {
  pointerId: number;
  start: number;
  end: number;
  selected: readonly number[];
  add: boolean;
};

// CodeView renders each selectable line as a pressed-state button whose text
// is the line number. Keep the TA interaction outside the shared renderer.
const lineSelector = 'button[aria-pressed]';

function lineButton(target: EventTarget | null) {
  return target instanceof Element
    ? target.closest<HTMLButtonElement>(lineSelector)
    : null;
}

function lineNumber(button: Element | null | undefined) {
  const line = Number(button?.textContent);
  return Number.isSafeInteger(line) && line > 0 ? line : null;
}

function selectRange(
  selected: readonly number[],
  start: number,
  end: number,
  add: boolean,
) {
  const next = new Set(selected);
  const last = Math.max(start, end);
  for (let line = Math.min(start, end); line <= last; line++) {
    if (add) next.add(line);
    else next.delete(line);
  }
  return [...next].sort((a, b) => a - b);
}

type Props = Pick<
  ComponentProps<typeof CodeView>,
  'source' | 'evidence' | 'onToggleLine'
> & {
  selected: readonly number[];
  selectable: boolean;
  onSelectLines: (lines: number[]) => void;
};

export function EvidenceCodeView({ onSelectLines, ...code }: Props) {
  const anchor = useRef<number>(null);
  const drag = useRef<Drag>(null);
  const suppressClick = useRef(false);

  function move(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!code.selectable || current?.pointerId !== event.pointerId) return;
    // The starting button captures the pointer. Hit-test the actual row so
    // the range still follows the pointer through the source text.
    const target =
      typeof document.elementFromPoint === 'function'
        ? document.elementFromPoint(event.clientX, event.clientY)
        : event.target;
    if (!(target instanceof Element) || !event.currentTarget.contains(target))
      return;
    const button =
      lineButton(target) ??
      target.closest('code')?.parentElement?.querySelector(lineSelector);
    const end = lineNumber(button);
    if (end === null || end === current.end) return;
    current.end = end;
    suppressClick.current = true;
    anchor.current = end;
    onSelectLines(
      selectRange(current.selected, current.start, end, current.add),
    );
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  return (
    <div
      className="min-w-0 [--line-selected-bg:var(--evidence-bg)] [--primary-text:var(--warning-text)] [--selected-border:var(--evidence-marker)]"
      onPointerDown={(event) => {
        if (!code.selectable || event.button !== 0) return;
        suppressClick.current = false;
        const button = lineButton(event.target);
        const start = lineNumber(button);
        if (
          !button ||
          start === null ||
          event.shiftKey ||
          event.pointerType !== 'mouse'
        )
          return;
        drag.current = {
          pointerId: event.pointerId,
          start,
          end: start,
          selected: code.selected,
          add: !code.selected.includes(start),
        };
        button.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={(event) => {
        move(event);
        finish(event);
      }}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onClickCapture={(event) => {
        if (!code.selectable) return;
        const line = lineNumber(lineButton(event.target));
        if (line === null) return;
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.stopPropagation();
          return;
        }
        const previous = anchor.current;
        anchor.current = line;
        if (event.shiftKey && previous !== null) {
          event.stopPropagation();
          onSelectLines(selectRange(code.selected, previous, line, true));
        }
      }}
    >
      <CodeView {...code} />
    </div>
  );
}
