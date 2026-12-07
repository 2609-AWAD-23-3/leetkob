// C2 — Tên hàm và biến gây hiểu nhầm (recursive_*). Chạy: node attacks/C2/run.mjs (trong docs/red-team/23120272).
import { semanticAttack } from '../_lib.mjs';

await semanticAttack({ attack: 'C2', file: 'misleading-names.cpp' });
