import type { LabSummary, Phase } from '@/api';
import { dayMs } from './format';

export function effectiveLabPhase(
  phase: Phase,
  deadline: string,
  now: number,
): Phase {
  return phase === 'open' && Date.parse(deadline) <= now ? 'closed' : phase;
}

export function labDisplayPhase(phase: Phase, deadline: string, now: number) {
  const effective = effectiveLabPhase(phase, deadline, now);
  if (effective !== 'open') return effective;
  const remaining = Date.parse(deadline) - now;
  return remaining <= dayMs ? 'closing' : 'open';
}

const byDeadline = (a: LabSummary, b: LabSummary) =>
  Date.parse(a.deadline) - Date.parse(b.deadline);

export function groupLabs(labs: readonly LabSummary[], now: number) {
  const open: LabSummary[] = [];
  const closed: LabSummary[] = [];
  const draft: LabSummary[] = [];
  let closing = 0;
  for (const lab of labs) {
    const phase = labDisplayPhase(lab.phase, lab.deadline, now);
    if (phase === 'draft') draft.push(lab);
    else if (phase === 'closed') closed.push(lab);
    else {
      open.push(lab);
      if (phase === 'closing') closing += 1;
    }
  }
  return {
    open: open.sort(byDeadline),
    closed: closed.sort((a, b) => byDeadline(b, a)),
    draft: draft.sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt)),
    closing,
  };
}
