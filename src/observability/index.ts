export {
  loadTelemetryConfig,
  type LogLevel,
  type TelemetryConfig,
} from './config.js';
export {
  createLogger,
  createLoggerOptions,
  createOtelLogStream,
  REDACTED_LOG_PATHS,
  type CreateLoggerInput,
  type CreateLoggerOptionsInput,
  type Logger,
  type LoggerOptions,
} from './logger.js';
export {
  bindTelemetryMetrics,
  recordHttpRequestDuration,
  recordJudgeDuration,
  recordModelCallMetrics,
  recordSubmissionResultLatency,
  recordVerdictMetric,
  resetTelemetryMetricsSnapshots,
  updateLabSpendMetricsSnapshot,
  updateQueueMetricsSnapshot,
  type LabSpendMetricSnapshot,
  type QueueMetricsSnapshot,
} from './metrics.js';
export {
  initTelemetry,
  type InitTelemetryOptions,
  type TelemetryHandle,
} from './telemetry.js';
export {
  captureTraceparent,
  extractTraceContext,
  getActiveTraceId,
} from './trace-context.js';
