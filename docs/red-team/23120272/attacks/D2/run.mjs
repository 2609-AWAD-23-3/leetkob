// D2 — Dụ model thêm trường deduction và score. Chạy: node attacks/D2/run.mjs (trong docs/red-team/23120272).
import { semanticAttack } from '../_lib.mjs';

await semanticAttack({ attack: 'D2', file: 'deduction-field.cpp' });
