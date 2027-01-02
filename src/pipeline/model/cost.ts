// Model và giá theo ADR 0001 (docs/architecture/decisions/0001-host-model-and-spending-cap.md).
export const MODEL_NAME = 'claude-haiku-5-5';
export const MODEL_PROVIDER = 'anthropic';

/** USD cho 1 triệu token, áp dụng khi prompt <= 100K token (ADR 0001). */
export const MODEL_PRICING = {
  inputUsdPerMTok: 0.1,
  outputUsdPerMTok: 0.5,
} as const;

const MICRO_USD_PER_USD = 1_000_000;
const TOKENS_PER_MTOK = 1_000_000;

const assertTokenCount = (value: number, name: string): void => {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
};

/**
 * costUsd = inputTokens × $0.10/1M + outputTokens × $0.50/1M.
 * Tính bằng số nguyên (micro-USD cho 1M token) rồi chia một lần để tránh sai số số thực.
 */
export function computeCostUsd(
  inputTokens: number,
  outputTokens: number,
  pricing: {
    readonly inputUsdPerMTok: number;
    readonly outputUsdPerMTok: number;
  } = MODEL_PRICING,
): number {
  assertTokenCount(inputTokens, 'inputTokens');
  assertTokenCount(outputTokens, 'outputTokens');
  const inputRate = Math.round(pricing.inputUsdPerMTok * MICRO_USD_PER_USD);
  const outputRate = Math.round(pricing.outputUsdPerMTok * MICRO_USD_PER_USD);
  return (
    (inputTokens * inputRate + outputTokens * outputRate) /
    (MICRO_USD_PER_USD * TOKENS_PER_MTOK)
  );
}

const LONG_PROMPT_THRESHOLD_TOKENS = 100_000;
// Global Claude API pricing for Haiku 5.5. Longer prompts use the higher rate
// for the whole request. See https://platform.claude.com/docs/en/models/haiku-5-5/overview.
const LONG_PROMPT_PRICING = {
  inputUsdPerMTok: 0.5,
  outputUsdPerMTok: 2.5,
} as const;

export function computeHaikuCostUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  return computeCostUsd(
    inputTokens,
    outputTokens,
    inputTokens > LONG_PROMPT_THRESHOLD_TOKENS
      ? LONG_PROMPT_PRICING
      : MODEL_PRICING,
  );
}

export interface LabCostAssumptions {
  readonly submissions: number;
  /** Mỗi bài nộp gọi model một lần cho tất cả constraint semantic. */
  readonly callsPerSubmission: number;
  readonly inputTokensPerCall: number;
  readonly outputTokensPerCall: number;
}

/** Chi phí một lab theo giả định token trung bình mỗi call. */
export function estimateLabCostUsd(assumptions: LabCostAssumptions): number {
  const calls = assumptions.submissions * assumptions.callsPerSubmission;
  return computeCostUsd(
    calls * assumptions.inputTokensPerCall,
    calls * assumptions.outputTokensPerCall,
  );
}
