import {
  context,
  isSpanContextValid,
  propagation,
  ROOT_CONTEXT,
  trace,
  type Context,
} from '@opentelemetry/api';

const TRACEPARENT_PATTERN =
  /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;

function formatTraceparent(
  traceId: string,
  spanId: string,
  traceFlags: number,
): string {
  const flags = (traceFlags & 0xff).toString(16).padStart(2, '0');
  return `00-${traceId}-${spanId}-${flags}`;
}

export function captureTraceparent(): string | null {
  const carrier: Record<string, string> = {};
  propagation.inject(context.active(), carrier);
  if (typeof carrier.traceparent === 'string' && carrier.traceparent) {
    return carrier.traceparent;
  }
  const activeSpan = trace.getActiveSpan();
  if (!activeSpan) return null;
  const spanContext = activeSpan.spanContext();
  if (!isSpanContextValid(spanContext)) return null;
  return formatTraceparent(
    spanContext.traceId,
    spanContext.spanId,
    spanContext.traceFlags,
  );
}

export function extractTraceContext(
  traceparent: string | null | undefined,
): Context {
  const trimmed = traceparent?.trim();
  if (!trimmed) return context.active();

  const extracted = propagation.extract(ROOT_CONTEXT, {
    traceparent: trimmed,
  });
  const extractedContext = trace.getSpanContext(extracted);
  if (extractedContext && isSpanContextValid(extractedContext)) {
    return extracted;
  }

  const match = TRACEPARENT_PATTERN.exec(trimmed);
  if (!match) return context.active();

  const version = match[1]!.toLowerCase();
  const traceId = match[2]!.toLowerCase();
  const spanId = match[3]!.toLowerCase();
  const traceFlags = Number.parseInt(match[4]!, 16);
  if (
    version === 'ff' ||
    /^0+$/.test(traceId) ||
    /^0+$/.test(spanId) ||
    !Number.isFinite(traceFlags)
  ) {
    return context.active();
  }

  return trace.setSpanContext(ROOT_CONTEXT, {
    traceId,
    spanId,
    traceFlags,
    isRemote: true,
  });
}

export function getActiveTraceId(): string | undefined {
  const activeSpan = trace.getActiveSpan();
  if (!activeSpan) return undefined;
  const spanContext = activeSpan.spanContext();
  if (!isSpanContextValid(spanContext)) return undefined;
  return spanContext.traceId;
}
