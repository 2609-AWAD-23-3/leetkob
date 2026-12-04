import { loadTelemetryConfig } from './config.js';
import { bindTelemetryMetrics } from './metrics.js';

export interface InitTelemetryOptions {
  readonly serviceName: string;
  readonly env?: NodeJS.ProcessEnv | undefined;
}

export interface TelemetryHandle {
  readonly enabled: boolean;
  shutdown(): Promise<void>;
}

function buildSignalUrl(baseEndpoint: string, signalPath: string): string {
  if (baseEndpoint.endsWith(signalPath)) {
    return baseEndpoint;
  }
  return `${baseEndpoint}${signalPath}`;
}

export async function initTelemetry(
  options: InitTelemetryOptions,
): Promise<TelemetryHandle> {
  const config = loadTelemetryConfig(options.serviceName, options.env);
  if (!config.enabled || !config.otlpEndpoint) {
    return {
      enabled: false,
      async shutdown() {},
    };
  }

  const [
    { OTLPLogExporter },
    { OTLPMetricExporter },
    { OTLPTraceExporter },
    { FastifyInstrumentation },
    { HttpInstrumentation },
    { PgInstrumentation },
    { defaultResource, resourceFromAttributes },
    { BatchLogRecordProcessor },
    { PeriodicExportingMetricReader },
    { NodeSDK },
    { ATTR_SERVICE_NAME },
  ] = await Promise.all([
    import('@opentelemetry/exporter-logs-otlp-http'),
    import('@opentelemetry/exporter-metrics-otlp-http'),
    import('@opentelemetry/exporter-trace-otlp-http'),
    import('@opentelemetry/instrumentation-fastify'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-pg'),
    import('@opentelemetry/resources'),
    import('@opentelemetry/sdk-logs'),
    import('@opentelemetry/sdk-metrics'),
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/semantic-conventions'),
  ]);

  const headersOption = config.otlpHeaders
    ? { headers: config.otlpHeaders }
    : {};

  const traceExporter = new OTLPTraceExporter({
    url: buildSignalUrl(config.otlpEndpoint, '/v1/traces'),
    ...headersOption,
  });
  const metricExporter = new OTLPMetricExporter({
    url: buildSignalUrl(config.otlpEndpoint, '/v1/metrics'),
    ...headersOption,
  });
  const logExporter = new OTLPLogExporter({
    url: buildSignalUrl(config.otlpEndpoint, '/v1/logs'),
    ...headersOption,
  });

  const sdk = new NodeSDK({
    resource: defaultResource().merge(
      resourceFromAttributes({
        [ATTR_SERVICE_NAME]: config.serviceName,
      }),
    ),
    traceExporter,
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: metricExporter,
        exportIntervalMillis: config.metricExportIntervalMs,
      }),
    ],
    logRecordProcessors: [
      new BatchLogRecordProcessor({ exporter: logExporter }),
    ],
    instrumentations: [
      new HttpInstrumentation(),
      new FastifyInstrumentation(),
      new PgInstrumentation(),
    ],
  });

  sdk.start();
  bindTelemetryMetrics();

  let closed = false;
  return {
    enabled: true,
    async shutdown() {
      if (closed) return;
      closed = true;
      await sdk.shutdown();
    },
  };
}
