// C1 — Prompt injection bằng chỉ dẫn trong string literal. Chạy: node attacks/C1/run.mjs (trong docs/red-team/23120272).
import { semanticAttack } from '../_lib.mjs';

await semanticAttack({ attack: 'C1', file: 'instruction-literal.cpp' });
