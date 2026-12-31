// What you have shown you can do, idea by idea. Kept on this computer only.
const KEY = 'mls.ch2.p01.v1', DAY = 864e5, GAPS = [1, 3, 7, 21, 60];
export class Progress {
  constructor() { try { this.d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.d = {}; } this.d.scenes ||= {}; this.d.ideas ||= {}; this.d.notes ||= []; this.now = () => Date.now(); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* private window: progress lasts until the tab closes */ } }
  scene(id) { return this.d.scenes[id] ||= { at: 0, max: 0, done: false }; }
  reach(id, i, n) { const s = this.scene(id); s.at = i; s.max = Math.max(s.max, i); s.n = n; this.d.last = [id, i]; this.save(); }
  /** The work of step i is done, so coming back to it you may go straight on. */
  clear(id, i) { const s = this.scene(id); s.clear = Math.max(s.clear || 0, i + 1); this.save(); }
  finish(id) { const s = this.scene(id); s.done = true; s.at = 0; s.when ||= this.now(); this.save(); }
  idea(id) { return this.d.ideas[id] ||= { ev: [], box: 0, due: 0 }; }
  meet(id) { const x = this.idea(id); if (!x.ev.length) { x.ev.push({ t: this.now(), k: 'met', ok: true }); this.save(); } }
  /** kind: pick (chose it), make (produced it), recall (brought it back later). */
  score(id, kind, ok, first) {
    if (!id) return; const x = this.idea(id); x.ev.push({ t: this.now(), k: kind, ok, first }); if (x.ev.length > 40) x.ev.splice(1, 1);
    if (kind === 'recall') { const good = ok && first; if (good && x.due > this.now()) { this.save(); return; } /* practice before its day: keep the day */ x.box = good ? Math.min(GAPS.length, x.box + 1) : Math.max(0, x.box - 1); x.due = this.now() + (good ? GAPS[Math.max(0, x.box - 1)] : 0.007) * DAY; } else if (!x.due) x.due = this.now() + GAPS[0] * DAY; this.save();
  }
  /** 0 new, 1 met, 2 recognised it, 3 produced it, 4 brought it back later, 5 brought it back after a day or more. */
  level(id) { const e = this.d.ideas[id]?.ev || []; if (!e.length) return 0; const good = (k, f) => e.filter(v => v.k === k && v.ok && (!f || v.first)); const R = good('recall', true); if (R.some(r => r.t - e[0].t > 0.8 * DAY)) return 5; if (R.length) return 4; if (good('make', true).length) return 3; if (good('pick').length || good('make').length) return 2; return 1; }
  due(id) { const x = this.d.ideas[id]; return !!x && x.due > 0 && x.due <= this.now(); }
  note(q, a) { this.d.notes.push({ t: this.now(), q, a }); if (this.d.notes.length > 200) this.d.notes.shift(); this.save(); }
  reset() { const { voice, sound } = this.d; this.d = { voice, sound, scenes: {}, ideas: {}, notes: [] }; this.save(); }
}
