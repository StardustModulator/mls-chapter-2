import './css/style.css';
import { Stage, THREE, freeCard } from './engine/stage.js';
import { Kit } from './engine/kit.js';
import { UI, h, rich, texTo, plainText } from './engine/ui.js';
import { Audio } from './engine/audio.js';
import { Progress } from './engine/progress.js';
import { SCENES, ACTS } from './scenes/index.js';
import { home, recallScreen, notesScreen, readScreen, bookDrawer } from './screens.js';
import GLOSSARY from './glossary.js';
import VOICE from './voice.json';
import FILMS from './films.js';

const params = new URLSearchParams(location.search);
export const voiceKey = t => { let a = 2166136261; for (const c of t) { a ^= c.codePointAt(0); a = Math.imul(a, 16777619); } return (a >>> 0).toString(36); };

class App {
  constructor() {
    this.test = params.has('test'); this.speed = +(params.get('speed') || 1); this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.stage = new Stage(document.getElementById('stage'), { reduced: this.reduced }); this.audio = new Audio(); this.audio.silent = this.test; this.progress = new Progress(); this.ui = new UI(this, document.getElementById('ui')); this.tex = texTo; this.glossary = Object.assign({}, ...SCENES.map(s => s.terms || {}), GLOSSARY); this.scenes = SCENES; this.acts = ACTS;
    this.t = 0; this.last = performance.now(); this.errors = []; this.passed = new Set(); this.audio.voiceOn = this.progress.d.voice !== false; this.audio.on = this.progress.d.sound !== false; this.switches(); addEventListener('error', e => this.errors.push(e.message)); addEventListener('unhandledrejection', e => this.errors.push(String(e.reason?.stack || e.reason)));
    addEventListener('hashchange', () => this.route()); addEventListener('keydown', e => this.key(e)); addEventListener('pointerdown', () => this.audio.unlock(), { once: true });
    const loop = now => { requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now; this.frame(dt); }; requestAnimationFrame(loop); this.route();
  }
  frame(dt) {
    const n = Math.max(1, Math.round(this.speed)); for (let i = 0; i < n; i++) { this.t += dt; const { k, beat } = this; if (k) { k._step(dt, this.t); k.b?._step(dt, this.t); beat?.update?.(k, k.s, dt, this.t); this.scene?.update?.(k, k.s, dt, this.t); } this.homeTick?.(dt, this.t); }
    if (this.waiting) this._goal(); if (!this.videoOn) this.stage.render(dt, this.t);
  }
  /** Enter goes on. Escape closes what is open on top, and never throws you out of a lesson. */
  key(e) {
    const a = document.activeElement, over = document.querySelector('.pop') || document.querySelector('.drawer');
    if (e.key === 'Escape') { if (over) this.shut(over); else if (/^#\/(read|notes)/.test(location.hash)) location.hash = '#/'; return; }
    if (e.key !== 'Enter' || e.repeat || over || (a?.closest?.('button, summary, input:not([type=range]), textarea') && !a.disabled)) return;
    e.preventDefault(); (this.ui.$.acts.querySelector('.main') || document.querySelector('.filmbtn .lit'))?.click();
  }
  shut(el) { el.remove(); if (el.from?.isConnected) el.from.focus(); }
  switches() { for (const [n, on, t] of [['voice', this.audio.voiceOn, 'Voice'], ['sound', this.audio.on, 'Sound']]) { const el = document.querySelector(`[data-a=${n}]`); el.setAttribute('aria-pressed', on); el.title = `${t} ${on ? 'on' : 'off'}`; } document.body.classList.toggle('quietly', !this.audio.on); }
  action(a, el) {
    this.audio.unlock(); if (a === 'close') { const b = this.back; if (b && this.scene?.id !== b[0]) this.go(...b); else location.hash = '#/'; } if (a === 'prev' && this.at > 0) this.go(this.scene.id, this.at - 1); if (a === 'book') bookDrawer(this, this.scene, el);
    if (a === 'voice') { this.audio.voiceOn = !this.audio.voiceOn; if (!this.audio.voiceOn) this.audio.hush(); } if (a === 'sound') this.audio.mute(this.audio.on);
    if (a === 'voice' || a === 'sound') { this.progress.d.voice = this.audio.voiceOn; this.progress.d.sound = this.audio.on; this.progress.save(); this.switches(); }
  }
  /** Where an optional lesson was opened from: [lesson, step]. Kept if the page is reloaded. */
  get back() { try { return JSON.parse(sessionStorage.getItem('mls.ch2.p01.back')); } catch { return this._back; } }
  set back(v) { this._back = v; try { sessionStorage.setItem('mls.ch2.p01.back', JSON.stringify(v)); } catch { /* no storage: it lasts until the tab closes */ } }
  go(id, i = 0) { const to = `#/${id}/${i + 1}`; if (location.hash === to) this.route(); else location.hash = to; }
  // ---- routes ------------------------------------------------------------------
  route() {
    const [, id, n] = location.hash.split('/'); this.leave(); if (id && this.back?.[0] === id) this.back = null; document.body.dataset.view = SCENES.some(x => x.id === id) ? 'scene' : 'home'; document.querySelector('.drawer')?.remove();
    if (!id) { this.back = null; this.leaveScene(); return home(this); } if (id === 'recall') { this.leaveScene(); return recallScreen(this); } if (id === 'notes') { this.leaveScene(); return notesScreen(this); } if (id === 'read') { this.leaveScene(); return readScreen(this); }
    const sc = SCENES.find(s => s.id === id); if (!sc) { location.hash = '#/'; return; } this.run(sc, Math.max(0, Math.min(sc.beats.length - 1, (+n || 1) - 1)));
  }
  leave() { this.token = {}; this.ui.restore(); this.waiting = null; this.audio.hush(); this.homeTick = null; this.ui.$.screen.hidden = true; this.ui.$.screen.innerHTML = ''; this.ui.$.screen.className = 'screen'; this.ui.clear(); this.videoOn = false; if (this.k?.b) { try { this.beat?.exit?.(this.k, this.k.s); } finally { this.k.b.dispose(); this.k.b = null; } } this.beat = null; this.stage.orbit.on = false; }
  leaveScene() { this.audio.pad(false); if (this.k) { this.scene?.dispose?.(this.k, this.k.s); this.k.dispose(); this.k = null; freeCard([this.stage.scene.environment, this.stage.key.shadow.map?.texture, this.stage.key.shadow.map?.depthTexture]); } this.scene = null; this.camStop?.(); this.stage.sway = 0; }
  /** Runs one beat. Jumping into the middle first replays each earlier beat's fast setup, so the set is right. */
  run(sc, i) {
    const cont = this.scene === sc && this.k && this.at === i - 1;
    if (!cont) { this.leaveScene(); this.scene = sc; const k = this.k = new Kit(this); k.s = {}; this.stage.set(sc.set || {}); this.audio.mood(sc.act); k.s = sc.setup?.(k) || {}; if (sc.cam) k.cam({ ...sc.cam, dur: 0 }); for (let j = 0; j < i; j++) sc.beats[j].skip?.(k, k.s); }
    this.at = i; const k = this.k, b = this.beat = sc.beats[i], token = this.token; k.b = new Kit(this); k.b.s = k.s; this.progress.reach(sc.id, i, sc.beats.length); (sc.ideas || []).forEach(x => { if (i === 0) this.progress.meet(x.id); });
    this.ui.title(sc.title, sc.pages, this.back && SCENES.find(x => x.id === this.back[0])?.title); this.ui.pips(sc.beats.length, i); this.ui.mode(!!b.film && !b.video); this.audio.pad(!!b.film && !b.video); this.stage.sway = b.film ? 1 : 0; this.stage.shiftGoal = b.shift ? { x: b.shift[0], y: b.shift[1] } : { x: 0, y: 0 };
    if (b.look) this.stage.set({ ...(sc.set || {}), ...b.look }); else this.stage.set(sc.set || {}); if (b.cam) k.cam(b.cam); if (b.video) return this.video(b, token); this.ui.say(b.head, b.say); this.speak(b); this.play(sc, b, i, token);
  }
  spoken(b) { return b.voice ?? [b.head, b.say].filter(Boolean).map(x => plainText(x).replace(/([^.?!])$/, '$1.')).join('\n'); }
  speak(b, asked) { return this.audio.voice(this.voiceSrc(this.spoken(b)), asked); }
  voiceSrc(t) { const f = t && VOICE[voiceKey(t)]; return f ? (window.VOICE_PACKS ? [window.VOICE_PACKS[f], f] : 'audio/' + f) : null; }
  async play(sc, b, i, token) {
    const k = this.k, s = k.s, live = () => this.token === token; const entered = Promise.resolve(b.enter?.(k, s)); entered.catch(e => { this.errors.push(`${sc.id}/${i + 1} enter: ${e.stack || e}`); console.error(e); });
    const lastOne = i === sc.beats.length - 1, todo = b.goal || b.steps || b.ask, id = `${sc.id}/${i}`, was = this.progress.scene(sc.id); if (!was.done && i < (was.clear || 0)) this.passed.add(id); const m = this.ui.mainButton(todo ? (b.goal ? 'Try it first' : b.steps ? 'Work through the steps' : 'Answer first') : '', () => this.next()); m.disabled = true; this.done = false; const open = () => { this.done = true; this.passed.add(id); this.progress.clear(sc.id, i); ready(); }, ready = () => { m.disabled = false; this.ui.hidden(); m.textContent = b.next || (lastOne ? (this.back ? 'Finish and go back' : 'Finish lesson') : 'Continue'); this.ready = true; }; if (!todo) open(); else if (this.passed.has(id)) ready(); // seen before: you may go straight on
    if (b.simple) { const sb = this.ui.button('Explain it more simply', () => { sb.remove(); const d = h('div', 'simple'); d.append(h('b', '', 'More simply'), h('span', '', rich(b.simple))); this.ui.$.say.append(d); this.ui.show(d); this.audio.voice(this.voiceSrc(plainText(b.simple))); }, { quiet: true }); }
    if (this.voiceSrc(this.spoken(b))) this.ui.button('Listen again', () => this.speak(b, true), { quiet: true }).classList.add('listen');
    if (b.wait) await entered; if (!live()) return; if (b.name) this.ui.name(b.name); if (b.recap) { const u = h('ul', 'recap'); b.recap.forEach(x => u.append(h('li', '', rich(x)))); this.ui.$.work.append(u); }
    const label = t => { if (m.disabled) m.textContent = t; }; let early = b.deeper && this.passed.has(id); const first = p => { if (early) { early = false; this.deeper(b.deeper); } return p; };
    if (b.goal) { await first(this.goal(b.goal, k, s)); if (!live()) return; if (b.steps || b.ask) label(b.steps ? 'Work through the steps' : 'Answer first'); }
    if (b.steps) { await first(this.ui.steps(b.steps, k, s)); if (!live()) return; if (b.ask) label('Answer first'); }
    for (const a of b.ask ? [].concat(b.ask) : []) { const r = await first(this.ui.ask(a, { onPick: o => a.onPick?.(o, k, s) })); if (!live()) return; if (a.key) s[a.key] = r.value; this.score(a, r); await a.then?.(k, s, r); if (!live()) return; }
    if (b.more) { const d = h('details', 'more'), sm = h('summary', '', b.more.title || 'More'); d.append(sm, h('div', '', rich(b.more.text))); this.ui.$.work.append(d); d.ontoggle = () => { if (d.open) this.ui.show(d); }; if (todo) this.ui.show(d); }
    if (b.deeper) this.ui.show(this.deeper(b.deeper), !todo); if (todo) open();
  }
  next() { const sc = this.scene, i = this.at; this.ready = false; if (!this.done && !this.videoOn) this.at = -1; /* went on without doing it again: rebuild the set for the next beat */ if (i < sc.beats.length - 1) return this.go(sc.id, i + 1); this.progress.finish(sc.id); if (this.back) { const [id, at] = this.back; this.back = null; return this.go(id, at); } const n = SCENES.slice(SCENES.indexOf(sc) + 1).find(x => !!x.extra === !!sc.extra); if (n) this.go(n.id, this.progress.scene(n.id).done ? 0 : this.progress.scene(n.id).at || 0); else location.hash = '#/'; }
  /** Optional lessons that belong to a beat. Finishing one brings you back to where you were. */
  deeper(ids) { const L = SCENES.filter(x => ids.includes(x.id)); if (!L.length) return; this.ui.$.work.querySelector('.deeper')?.remove(); const d = h('div', 'deeper'); d.append(h('span', '', 'Optional, go deeper:')); for (const x of L) { const b = h('button', this.progress.scene(x.id).done ? 'done' : '', x.title); b.type = 'button'; b.onclick = () => { this.back = [this.scene.id, this.at]; this.go(x.id, 0); }; d.append(b); } this.ui.$.work.append(d); return d; }
  score(a, r) { if (!a.idea || a.predict) return; this.progress.score(a.idea, a.recall ? 'recall' : ['number', 'order', 'write'].includes(a.type) ? 'make' : 'pick', r.ok, r.first); }
  goal(g, k, s) {
    return new Promise(res => {
      const box = h('section', 'goal'), q = h('h2', 'q', rich(typeof g.text === 'function' ? g.text(s) : g.text)), fb = h('div', 'fb'); fb.setAttribute('aria-live', 'polite'); box.append(q, fb); this.ui.$.work.append(box); this.ui.show(box, true); let hi = 0; const H = g.hints || [];
      const finish = shown => { if (this.waiting !== w) return; this.waiting = null; hb?.remove(); box.classList.add('over'); this.audio.sfx('good'); this.ui.flash('sage'); const a = typeof g.after === 'function' ? g.after(s) : g.after; fb.innerHTML = ''; if (a) { fb.append(h('p', 'good', rich(a))); this.ui.show(fb); } if (g.idea) this.progress.score(g.idea, 'make', true, !shown && hi === 0); res(); };
      const hb = H.length || g.solve ? this.ui.button('Hint', b => { if (hi < H.length) { fb.innerHTML = ''; fb.append(h('p', '', rich(H[hi++]))); if (hi >= H.length) { if (g.solve) b.textContent = 'Show me'; else b.remove(); } } else { b.disabled = true; w.shown = true; Promise.resolve(g.solve(k, s)); } }, { quiet: true }) : null; const w = this.waiting = { g, k, s, finish, hold: 0, shown: false };
    });
  }
  _goal() { const w = this.waiting; let ok = false; try { ok = w.g.done(w.s, w.k); } catch (e) { this.errors.push('goal: ' + e.stack); this.waiting = null; } w.hold = ok ? w.hold + 1 : 0; if (w.hold > (w.g.hold ?? 6)) w.finish(w.shown); }
  video(b, token) {
    this.videoOn = true; const S = this.ui.$.screen; S.hidden = false; S.classList.add('cinema'); const v = h('video', 'film'); v.src = b.video; v.playsInline = true; v.preload = 'auto'; if (b.poster) v.poster = b.poster; v.muted = !this.audio.on; const cap = h('div', 'filmcap'), bt = h('div', 'filmbtn'); S.append(v, cap, bt);
    const F = FILMS[b.video.replace(/^.*\/|\.\w+$/g, '')], lines = F ? F.map(([a, z, t]) => ({ a, b: z, t })) : b.lines || []; v.ontimeupdate = () => { const l = lines.find(x => v.currentTime >= x.a && v.currentTime < x.b); const t = l ? l.t : ''; if (cap.dataset.t !== t) { cap.dataset.t = t; cap.innerHTML = t ? `<p>${rich(t)}</p>` : ''; } };
    const btn = (t, f, c) => { const x = h('button', c, t); x.type = 'button'; x.onclick = f; bt.append(x); return x; }; const go = btn('Skip the film', () => { v.pause(); this.next(); }, 'quiet'); const pl = btn('Pause', () => { if (v.paused) v.play(); else v.pause(); }, 'quiet'); v.onplay = () => { pl.textContent = 'Pause'; }; v.onpause = () => { pl.textContent = 'Play'; };
    v.onended = () => { go.textContent = b.next || 'Continue'; go.className = 'main lit'; pl.textContent = 'Watch again'; }; v.onerror = () => { v.ontimeupdate = null; pl.remove(); go.className = 'main lit'; cap.innerHTML = '<p>This film is missing from the films folder. You can continue without it.</p>'; go.textContent = 'Continue'; }; v.play().catch(() => { pl.textContent = 'Play the film'; pl.className = 'main lit'; const f = () => { pl.className = 'quiet'; v.removeEventListener('play', f); }; v.addEventListener('play', f); }); this.ready = true;
  }
}
const app = new App();
// Hooks for the automatic play-through in tools/play.mjs.
window.__reach = { app, THREE, voiceKey, plainText, info: () => ({ scene: app.scene?.id, at: app.at, ready: app.ready, asking: !!app.ui.current && !app.ui.current.over(), goal: !!app.waiting, step: !!app.ui.stepBtn?.isConnected, errors: app.errors }),
  solve: async () => { if (app.waiting) { app.waiting.shown = true; await app.waiting.g.solve?.(app.k, app.k.s); return 'goal'; } if (app.ui.current && !app.ui.current.over()) { app.ui.current.solve(); return 'ask'; } if (app.ui.stepBtn?.isConnected) { app.ui.stepBtn.click(); return 'step'; } return 'none'; } };
