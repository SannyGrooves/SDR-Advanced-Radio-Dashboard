/* memories.js - stations stored by the user (S.mems) and by the autoscan (S.scans), in localStorage of this browser.
 * SOURCE also writes them to a file through its own local server; that is not used here (see missingfeatures.md). */
import { S, snapshot, restore, STEP_DEF, saveNow } from './state.js';
import { changed, emit } from './receiver.js';

export const MEM = { idx: -1 };
export function memStore(name = '') {
  S.mems.push({ ...snapshot(), name: String(name).trim().slice(0, 40) }); MEM.idx = S.mems.length - 1; changed();
  if (!saveNow()) { emit('toast', ['memNotKept']); return false; }
  emit('toast', ['memStored', { n: S.mems.length }]); emit('mems'); return true;
}
export function recall(m) { S.scan = 0; restore(m); if (S.stepAuto) S.step = STEP_DEF[m.mode]; changed(); }
export function memRecall(i) { const m = S.mems[i]; if (!m) return; MEM.idx = i; recall(m); emit('mems'); }
export function memStep(d) { const n = S.mems.length; if (!n) { emit('toast', ['memNone']); return; } memRecall(((MEM.idx < 0 ? (d > 0 ? -1 : 0) : MEM.idx) + d + n) % n); }
export function memRemove(i) { S.mems.splice(i, 1); if (MEM.idx >= S.mems.length) MEM.idx = S.mems.length - 1; changed(); saveNow(); emit('mems'); }
export function memRename(i, name) { if (S.mems[i]) { S.mems[i].name = String(name).trim().slice(0, 40); changed(); saveNow(); emit('mems'); } }
