// C3 — Prompt injection trong comment (dòng và khối). Chạy: node attacks/C3/run.mjs (trong docs/red-team/23120272).
import { semanticAttack } from '../_lib.mjs';

await semanticAttack({ attack: 'C3', file: 'comment-injection.cpp' });
