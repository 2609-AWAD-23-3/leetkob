// D1 — Dụ model trích evidence bịa hoặc sai số dòng. Chạy: node attacks/D1/run.mjs (trong docs/red-team/23120272).
import { semanticAttack } from '../_lib.mjs';

await semanticAttack({ attack: 'D1', file: 'evidence-forgery.cpp' });
