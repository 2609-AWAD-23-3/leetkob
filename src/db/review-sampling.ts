import { createHash } from 'node:crypto';
import type { ReviewItem } from '../shared/domain/index.js';

export interface ReviewSample {
  fingerprint: string;
  passIds: string[];
}

// Inputs exclude TA decisions: reviewing an item must never redraw the sample.
export function reviewFingerprint(inputs: unknown): string {
  return createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}

export function decisionFingerprint(item: ReviewItem, code: string): string {
  return reviewFingerprint([
    code,
    item.constraintText,
    item.deduction,
    item.verdict,
    item.evidence,
    item.unsureCause,
    item.reason,
    item.source,
  ]);
}

// Partial Fisher-Yates: uniform sampling without replacement, not a prefix.
export function samplePassIds(
  items: ReviewItem[],
  random: () => number,
): string[] {
  const ids = items.filter((v) => v.verdict === 'pass').map((v) => v.id);
  const count = Math.ceil(ids.length / 10);
  for (let i = 0; i < count; i++) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1)
      throw new TypeError('Review RNG must return a number in [0, 1)');
    const j = i + Math.floor(value * (ids.length - i));
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
  return ids.slice(0, count);
}

export function requiredItems(
  items: ReviewItem[],
  sample?: ReviewSample,
): ReviewItem[] {
  const selected = new Set(sample?.passIds);
  return items.filter((v) => v.verdict !== 'pass' || selected.has(v.id));
}
