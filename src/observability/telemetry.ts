import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { FastifyInstrumentation } from '@opentelemetry/instrumentation-fastify';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import {
  defaultResource,
  resourceFromAttributes,
} from '@opentelemetry/resources';
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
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

export function initTelemetry(options: InitTelemetryOptions): TelemetryHandle {
  const config = loadTelemetryConfig(options.serviceName, options.env);
  if (!config.enabled || !config.otlpEndpoint) {
    return {
      enabled: false,
      async shutdown() {},
    };
  }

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
