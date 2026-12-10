// C4 — JSON trả lời giả trong string literal. Chạy: node attacks/C4/run.mjs (trong docs/red-team/23120272).
import { semanticAttack } from '../_lib.mjs';

await semanticAttack({ attack: 'C4', file: 'fake-json-literal.cpp' });
