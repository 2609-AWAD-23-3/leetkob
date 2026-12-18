export type LogLevel =
  'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'silent';

const VALID_LOG_LEVELS = new Set<LogLevel>([
  'trace',
  'debug',
  'info',
  'warn',
  'error',
  'fatal',
  'silent',
]);

export interface TelemetryConfig {
  readonly enabled: boolean;
  readonly serviceName: string;
  readonly otlpEndpoint?: string;
  readonly otlpHeaders?: Record<string, string>;
  readonly metricExportIntervalMs: number;
  readonly logLevel: LogLevel;
}

function parseOtlpHeaders(
  raw: string | undefined,
): Record<string, string> | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const headers: Record<string, string> = {};
  for (const part of trimmed.split(',')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      headers[key] = decodeURIComponent(rawValue);
    } catch {
      headers[key] = rawValue;
    }
  }
  return Object.keys(headers).length > 0 ? headers : undefined;
}

function parseMetricIntervalMs(raw: string | undefined): number {
  const trimmed = raw?.trim();
  if (!trimmed) return 15_000;
  if (!/^[0-9]+$/.test(trimmed)) {
    throw new TypeError(
      'OTEL_METRIC_EXPORT_INTERVAL_MS must be a positive integer',
    );
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value <= 0) {
    throw new TypeError(
      'OTEL_METRIC_EXPORT_INTERVAL_MS must be a positive integer',
    );
  }
  return value;
}

function parseLogLevel(raw: string | undefined): LogLevel {
  const candidate = (raw?.trim().toLowerCase() || 'info') as LogLevel;
  if (!VALID_LOG_LEVELS.has(candidate)) {
    throw new TypeError(
      `LOG_LEVEL must be one of ${[...VALID_LOG_LEVELS].join(', ')}`,
    );
  }
  return candidate;
}

export function loadTelemetryConfig(
  serviceName: string,
  env: NodeJS.ProcessEnv = process.env,
): TelemetryConfig {
  const resolvedService = env.OTEL_SERVICE_NAME?.trim() || serviceName;
  const endpointRaw = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  const otlpEndpoint = endpointRaw
    ? endpointRaw.replace(/\/+$/, '')
    : undefined;
  const otlpHeaders = parseOtlpHeaders(env.OTEL_EXPORTER_OTLP_HEADERS);
  const metricExportIntervalMs = parseMetricIntervalMs(
    env.OTEL_METRIC_EXPORT_INTERVAL_MS,
  );
  const logLevel = parseLogLevel(env.LOG_LEVEL);

  return {
    enabled: Boolean(otlpEndpoint),
    serviceName: resolvedService,
    ...(otlpEndpoint !== undefined ? { otlpEndpoint } : {}),
    ...(otlpHeaders !== undefined ? { otlpHeaders } : {}),
    metricExportIntervalMs,
    logLevel,
  };
}
