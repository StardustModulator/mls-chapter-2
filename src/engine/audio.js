// Sound is made here, live: a soft pad during the watch-only moments (never under an explanation), and small mechanical noises. Narration is recorded.
export class Audio {
  constructor() { this.on = true; this.voiceOn = true; this.level = 0.5; }
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.on ? 1 : 0; const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0; this.fx = c.createGain(); this.fx.gain.value = 0.5; this.fx.connect(this.master);
    const len = 3.2, ir = c.createBuffer(2, c.sampleRate * len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.master); this.music.connect(this.master); this.music.connect(this.rev); const fs = c.createGain(); fs.gain.value = 0.25; this.fx.connect(fs); fs.connect(this.rev);
    this.voices = []; const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.6; lp.connect(this.music);
    [130.8, 196, 261.6, 329.6].forEach((f, i) => { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 1.004; g.gain.value = [0.16, 0.09, 0.06, 0.028][i]; l.frequency.value = 0.04 + 0.023 * i; lg.gain.value = g.gain.value * 0.6; l.connect(lg); lg.connect(g.gain); o.connect(g); o2.connect(g); g.connect(lp); o.start(); o2.start(); l.start(); this.voices.push([o, o2]); });
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = 0.985 * b + 0.015 * (Math.random() * 2 - 1); nd[i] = b * 3; } this.noise = nb;
    this.pad(this.padOn);
  }
  mood(act) { if (!this.ctx) return; const t = this.ctx.currentTime, R = [130.8, 130.8, 146.8, 174.6][act] || 130.8; [1, 1.5, 2, 2.52].forEach((m, i) => this.voices[i].forEach((o, j) => o.frequency.setTargetAtTime(R * m * (j ? 1.004 : 1), t, 2))); }
  /** The pad plays only while there is nothing to work out. */
  pad(on) { this.padOn = !!on; this.duck(!!this.clip); }
  duck(on) { if (!this.ctx) return; this.music.gain.setTargetAtTime(this.padOn ? (on ? 0.07 : 0.17) * this.level : 0, this.ctx.currentTime, 0.7); }
  mute(v) { this.on = !v; if (this.master) this.master.gain.setTargetAtTime(v ? 0 : 1, this.ctx.currentTime, 0.05); if (this.clip) this.clip.muted = v; }
  tone(f, d = 0.2, g = 0.2, type = 'sine', at = 0, f2) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(a); a.connect(this.fx); o.start(t); o.stop(t + d + 0.05); }
  hiss(d = 0.2, g = 0.3, f = 1800, q = 1, at = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.playbackRate.value = 3; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(a); a.connect(this.fx); s.start(t, Math.random() * 3); s.stop(t + d); }
  /** grab drop tick click good wrong reveal clank thud glass servo whoosh */
  sfx(n, v = 1) {
    if (!this.ctx || !this.on) return; const T = (...a) => { a[2] = (a[2] ?? 0.2) * v; this.tone(...a); }, H = (...a) => { a[1] = (a[1] ?? 0.3) * v; this.hiss(...a); };
    ({ grab: () => T(420, 0.06, 0.12, 'triangle'), drop: () => T(260, 0.08, 0.12, 'triangle'), tick: () => T(1500, 0.025, 0.05, 'square'), click: () => { T(620, 0.05, 0.14, 'triangle'); H(0.03, 0.3, 3000); },
      good: () => { T(329.6, 0.9, 0.12); T(493.9, 1.1, 0.12, 'sine', 0.09); T(659.3, 1.5, 0.1, 'sine', 0.18); }, wrong: () => { T(155.6, 0.35, 0.2, 'triangle'); T(146.8, 0.5, 0.16, 'triangle', 0.08); }, reveal: () => { T(110, 2.6, 0.24); T(220, 2.4, 0.1, 'triangle', 0.02); H(1.2, 0.5, 300, 0.6); },
      clank: () => { T(880, 0.25, 0.1, 'square'); T(1330, 0.3, 0.07, 'triangle'); H(0.12, 0.6, 2400); }, thud: () => { T(90, 0.35, 0.5, 'sine', 0, 42); H(0.12, 0.8, 300); }, glass: () => { for (let i = 0; i < 9; i++) T(1800 + Math.random() * 3600, 0.25 + Math.random() * 0.4, 0.07, 'sine', Math.random() * 0.18); H(0.3, 0.8, 6000, 0.7); }, servo: () => T(190, 0.22, 0.05, 'sawtooth', 0, 260), whoosh: () => H(0.7, 0.9, 700, 0.5) })[n]?.();
  }
  /** Plays a recorded line. Resolves when it ends, or straight away when the voice is off or the recording is missing. */
  voice(src, asked) {
    this.hush(); if (!src || (!this.voiceOn && !asked) || !this.on || this.silent) return Promise.resolve(false);
    if (Array.isArray(src)) return this.packed(...src);
    return new Promise(res => { const a = this.clip = new window.Audio(src); a.volume = 0.95; this.duck(true); const done = ok => { if (this.clip === a) { this.clip = null; this.duck(false); } res(ok); }; a.onended = () => done(true); a.onerror = () => done(false); a.onpause = () => { if (!a.ended) done(false); }; a.play().catch(() => done(false)); });
  }
  /** Web copy: a lesson's lines arrive together in one file, so the page does not need hundreds of small ones. */
  async packed(pack, f) { const turn = this.turn = (this.turn || 0) + 1; this.packs ||= {}; let P; try { P = await (this.packs[pack] ||= fetch(`audio/${pack}.json`).then(r => r.json())); } catch { delete this.packs[pack]; return false; } if (turn !== this.turn) return false; const b = atob(P[f] || ''), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(new Blob([u], { type: 'audio/mpeg' })); return this.voice(this.url, true); }
  hush() { this.turn = (this.turn || 0) + 1; if (this.clip) { const a = this.clip; this.clip = null; a.onpause = null; a.pause(); this.duck(false); a.onended?.(); } }
}
