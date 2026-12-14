import {
  isSpanContextValid,
  logs as otelLogs,
  SeverityNumber,
  trace,
  type AnyValue,
} from '@opentelemetry/api';
import pino, {
  type DestinationStream,
  type Logger,
  type LoggerOptions,
} from 'pino';
import type { LogLevel } from './config.js';

export type { Logger, LoggerOptions } from 'pino';

export const REDACTED_LOG_PATHS: string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'req.body',
  'authorization',
  'token',
  'accessToken',
  'password',
  'currentPassword',
  'newPassword',
  'apiKey',
  'modelApiKey',
  'MODEL_API_KEY',
  'OTEL_EXPORTER_OTLP_HEADERS',
  'code',
  'sourceCode',
  'prompt',
  'system',
  'user',
  'output',
  'modelOutput',
  'username',
  'displayName',
  'studentName',
  'email',
  'mssv',
  'studentNumber',
  'student_number',
  '*.authorization',
  '*.token',
  '*.accessToken',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.apiKey',
  '*.modelApiKey',
  '*.MODEL_API_KEY',
  '*.OTEL_EXPORTER_OTLP_HEADERS',
  '*.code',
  '*.sourceCode',
  '*.prompt',
  '*.system',
  '*.user',
  '*.output',
  '*.modelOutput',
  '*.username',
  '*.displayName',
  '*.studentName',
  '*.email',
  '*.mssv',
  '*.studentNumber',
  '*.student_number',
];

const SEVERITY_BY_LABEL: Record<string, SeverityNumber> = {
  trace: SeverityNumber.TRACE,
  debug: SeverityNumber.DEBUG,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
  fatal: SeverityNumber.FATAL,
};

function toLogAttributeValue(
  value: unknown,
): string | number | boolean | undefined {
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (value === null || value === undefined) return undefined;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function forwardLineToOtel(line: string, defaultService: string): void {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object') return;

  const levelLabel =
    typeof parsed.level === 'string' ? parsed.level.toLowerCase() : 'info';
  const severityNumber = SEVERITY_BY_LABEL[levelLabel] ?? SeverityNumber.INFO;
  const service =
    typeof parsed.service === 'string' ? parsed.service : defaultService;
  const body = typeof parsed.msg === 'string' ? parsed.msg : line.trim();

  const attributes: Record<string, AnyValue> = {};
  for (const [key, val] of Object.entries(parsed)) {
    if (key === 'msg' || key === 'time' || key === 'level') continue;
    const attrVal = toLogAttributeValue(val);
    if (attrVal !== undefined) attributes[key] = attrVal;
  }

  const timeMs =
    typeof parsed.time === 'string' ? Date.parse(parsed.time) : Number.NaN;
  const timestamp = Number.isFinite(timeMs) ? timeMs : Date.now();

  otelLogs.getLogger(service).emit({
    severityNumber,
    severityText: levelLabel.toUpperCase(),
    body,
    attributes,
    timestamp,
  });
}

export function createOtelLogStream(
  service: string,
  destination: DestinationStream = process.stdout,
): DestinationStream {
  return {
    write(chunk: string): boolean | void {
      forwardLineToOtel(chunk, service);
      return destination.write(chunk);
    },
  };
}

export interface CreateLoggerOptionsInput {
  readonly service: string;
  readonly level?: LogLevel | undefined;
}

export function createLoggerOptions(
  input: CreateLoggerOptionsInput,
): LoggerOptions {
  return {
    level: input.level ?? 'info',
    base: { service: input.service },
    messageKey: 'msg',
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    redact: {
      paths: REDACTED_LOG_PATHS,
      censor: '[REDACTED]',
    },
    mixin() {
      const span = trace.getActiveSpan();
      if (!span) return {};
      const spanContext = span.spanContext();
      if (!isSpanContextValid(spanContext)) return {};
      return {
        trace_id: spanContext.traceId,
        span_id: spanContext.spanId,
      };
    },
  };
}

export interface CreateLoggerInput extends CreateLoggerOptionsInput {
  readonly destination?: DestinationStream | undefined;
}

export function createLogger(input: CreateLoggerInput): Logger {
  const options = createLoggerOptions(input);
  const stream = createOtelLogStream(
    input.service,
    input.destination ?? process.stdout,
  );
  return pino(options, stream);
}
