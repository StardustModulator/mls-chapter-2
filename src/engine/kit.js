// k: everything a scene needs. Whatever a scene makes through k is removed when the scene ends;
// whatever it makes through k.b (the beat kit) is removed when the beat ends.
import { THREE, V, col, ease, C } from './stage.js';

const UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const cylG = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), sphG = new THREE.SphereGeometry(1, 14, 10), coneG = new THREE.ConeGeometry(1, 1, 20);

export class Kit {
  constructor(app, parent) {
    this.app = app; this.stage = app.stage; this.parent = parent; this.THREE = THREE; this.V = V; this.C = C; this.ease = ease;
    this.root = new THREE.Group(); app.stage.scene.add(this.root);
    this._labels = []; this._drags = []; this._ticks = []; this._dead = false; this._els = [];
  }
  get cameraObject() { return this.stage.camera; }
  get speed() { return this.app.speed; }
  add(...o) { this.root.add(...o); return o[0]; }
  remove(o) { o?.removeFromParent?.(); }
  // ---- time -------------------------------------------------------------
  /** Runs every frame: fn(dt, t). Returns a stop function. */
  tick(fn) { this._ticks.push(fn); return () => { this._ticks = this._ticks.filter(f => f !== fn); }; }
  _step(dt, t) { for (const f of [...this._ticks]) f(dt, t); }
  /** Animate over dur seconds. fn gets 0..1. Resolves at the end; never resolves if the beat is left. */
  tween(dur, fn, e = 'io') {
    const E = typeof e === 'function' ? e : ease[e]; let u = 0; fn(E(0));
    return new Promise(res => { const stop = this.tick(dt => { u = Math.min(1, u + dt / Math.max(1e-3, dur)); fn(E(u)); if (u >= 1) { stop(); res(); } }); });
  }
  wait(s) { return this.tween(s, () => {}, 'linear'); }
  // ---- camera and light -------------------------------------------------
  /** k.cam({pos,look,fov,dur}) glides the camera. dur 0 is a cut. */
  cam({ pos, look, fov, dur = 2.2, e = 'io' } = {}) {
    const s = this.stage, p0 = s.camPos.clone(), l0 = s.camLook.clone(), f0 = s.fov ?? 32, p1 = pos ? V(pos) : p0, l1 = look ? V(look) : l0, f1 = fov ?? f0;
    this.app.camStop?.(); s.orbit.ty = s.orbit.tp = 0; const E = ease[e]; let u = 0;
    if (!dur || this.app.reduced) { s.camPos.copy(p1); s.camLook.copy(l1); s.fov = f1; s.orbit.yaw = s.orbit.pitch = 0; return Promise.resolve(); }
    return new Promise(res => { const stop = this.tick(dt => { u = Math.min(1, u + dt / dur); const w = E(u); s.camPos.lerpVectors(p0, p1, w); s.camLook.lerpVectors(l0, l1, w); s.fov = f0 + (f1 - f0) * w; if (u >= 1) { stop(); res(); } }); this.app.camStop = stop; });
  }
  look(o) { this.stage.set(o); }
  orbit(on = true, max = 1.1) { this.stage.orbit.on = on; this.stage.orbit.max = max; }
  // ---- drawing with light -----------------------------------------------
  /** A polyline with real thickness. pts: array of [x,y,z] or Vector3. Update with .set(pts). */
  line(pts = [], { color = 'bone', w = 0.012, dash = 0, opacity = 1, max = 260, glow = 1, front = false } = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col(color)), transparent: opacity < 1 || front, opacity, fog: false, depthTest: !front, toneMapped: false });
    const g = new THREE.Group(), cy = new THREE.InstancedMesh(cylG, mat, max), sp = new THREE.InstancedMesh(sphG, mat, max + 1); cy.frustumCulled = sp.frustumCulled = false; g.add(cy, sp);
    if (front) { cy.renderOrder = sp.renderOrder = 20; }
    const o = { obj: g, w, mat, pts: [], set: p => {
      const P = p.map(q => (q.isVector3 ? q : V(q))); o.pts = P; let segs = [];
      if (dash) { let on = true, left = dash; for (let i = 1; i < P.length; i++) { let a = P[i - 1].clone(); const b = P[i]; let L = a.distanceTo(b); while (L > 1e-6) { const st = Math.min(left, L), c = a.clone().lerp(b, st / L); if (on) segs.push([a, c]); a = c; L -= st; left -= st; if (left < 1e-6) { on = !on; left = dash; } } } }
      else for (let i = 1; i < P.length; i++) if (P[i].distanceToSquared(P[i - 1]) > 1e-12) segs.push([P[i - 1], P[i]]);
      if (segs.length > max) { const f = segs.length / max; segs = Array.from({ length: max }, (_, i) => dash ? segs[Math.floor(i * f)] : [segs[Math.floor(i * f)][0], segs[Math.min(segs.length - 1, Math.floor((i + 1) * f) - 1)][1]]); }
      const n = segs.length; for (let i = 0; i < n; i++) { const [a, b] = segs[i], d = b.clone().sub(a), L = d.length(); Q.setFromUnitVectors(UP, d.multiplyScalar(1 / L)); M.compose(a.clone().add(b).multiplyScalar(0.5), Q, new THREE.Vector3(o.w, L, o.w)); cy.setMatrixAt(i, M); M.makeScale(o.w, o.w, o.w).setPosition(a); sp.setMatrixAt(i, M); }
      if (n) { M.makeScale(o.w, o.w, o.w).setPosition(segs[n - 1][1]); sp.setMatrixAt(n, M); }
      cy.count = n; sp.count = n ? n + 1 : 0; cy.instanceMatrix.needsUpdate = sp.instanceMatrix.needsUpdate = true; return o; },
      color: (c, gl = glow) => { mat.color.set(col(c)); return o; }, fade: a => { if (!mat.transparent) { mat.transparent = true; mat.needsUpdate = true; } mat.opacity = a; g.visible = a > 0.003; return o; }, show: v => { g.visible = v; return o; }, remove: () => { g.removeFromParent(); cy.dispose(); sp.dispose(); mat.dispose(); } };
    this.root.add(g); return o.set(pts);
  }
  /** An arrow. Update with .set(from, to). Very short arrows hide themselves. */
  arrow(a = [0, 0, 0], b = [0, 1, 0], { color = 'sand', w = 0.018, head = 0.13, glow = 1.1, front = false } = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col(color)), fog: false, toneMapped: false, transparent: true, depthTest: !front });
    const g = new THREE.Group(), s = new THREE.Mesh(cylG, mat), h = new THREE.Mesh(coneG, mat); g.add(s, h); if (front) s.renderOrder = h.renderOrder = 21;
    const o = { obj: g, from: V(), to: V(), set: (p, q) => { o.from.copy(V(p)); o.to.copy(V(q)); const d = o.to.clone().sub(o.from), L = d.length(); g.visible = !o.hidden && L > 0.02; if (L <= 0.02) return o; const hl = Math.min(head, L * 0.5); Q.setFromUnitVectors(UP, d.clone().multiplyScalar(1 / L)); g.quaternion.copy(Q); g.position.copy(o.from); s.scale.set(w, L - hl, w); s.position.set(0, (L - hl) / 2, 0); h.scale.set(hl * 0.36, hl, hl * 0.36); h.position.set(0, L - hl / 2, 0); return o; },
      color: c => { mat.color.set(col(c)); return o; }, fade: v => { mat.opacity = v; o.hidden = v < 0.003; g.visible = !o.hidden && o.from.distanceTo(o.to) > 0.02; return o; }, show: v => { o.hidden = !v; g.visible = v && o.from.distanceTo(o.to) > 0.02; return o; }, remove: () => { g.removeFromParent(); mat.dispose(); } };
    this.root.add(g); return o.set(a, b);
  }
  /** Arc from angle a0 to a1 (radians, counter-clockwise from +x) in plane 'xy' | 'xz' (seen from above, +z towards you is negative y) | {u,v}. */
  arcPts(center, r, a0, a1, plane = 'xy', n = 64) {
    const c = V(center), [u, v] = plane === 'xy' ? [V(1, 0, 0), V(0, 1, 0)] : plane === 'xz' ? [V(1, 0, 0), V(0, 0, -1)] : [V(plane.u), V(plane.v)];
    const m = Math.max(2, Math.ceil(n * Math.min(1, Math.abs(a1 - a0) / 6.28) + 2)); return Array.from({ length: m + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / m; return c.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a)); });
  }
  arc(center, r, a0, a1, opt = {}) { const o = this.line(this.arcPts(center, r, a0, a1, opt.plane, opt.n), opt); o.arc = (c, R, x, y) => o.set(this.arcPts(c, R, x, y, opt.plane, opt.n)); return o; }
  dot(at, { color = 'sand', r = 0.05, glow = 1.3, front = false } = {}) { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: new THREE.Color(col(color)), toneMapped: false, fog: false, transparent: true, depthTest: !front })); m.scale.setScalar(r); m.position.copy(V(at)); if (front) m.renderOrder = 22; m.color = c => { m.material.color.set(col(c)); return m; }; this.root.add(m); return m; }
  /** Filled flat region, e.g. a reachable area. pts are corners of a polygon lying in one plane. */
  fill(pts, { color = 'sand', opacity = 0.14 } = {}) { const g = new THREE.BufferGeometry(), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col(color), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })); const o = { obj: m, set: p => { const P = p.map(q => V(q)), a = [], t = []; if (P.length > 2) { const n = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize(), u = P[1].clone().sub(P[0]).normalize(), v = n.clone().cross(u); const tri = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(q.clone().sub(P[0]).dot(u), q.clone().sub(P[0]).dot(v))), []); P.forEach(q => a.push(q.x, q.y, q.z)); tri.forEach(f => t.push(...f)); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(t); g.computeBoundingSphere(); return o; }, color: c => { m.material.color.set(col(c)); return o; }, fade: v => { m.material.opacity = v; return o; }, show: v => { m.visible = v; return o; }, remove: () => { m.removeFromParent(); g.dispose(); } }; this.root.add(m); return o.set(pts); }
  /** Square grid in a plane. */
  grid({ size = 6, step = 1, plane = 'xy', at = [0, 0, 0], color = 'stone', opacity = 0.16 } = {}) { const p = [], h = size / 2; for (let i = -h; i <= h + 1e-6; i += step) plane === 'xy' ? p.push(-h, i, 0, h, i, 0, i, -h, 0, i, h, 0) : p.push(-h, 0, i, h, 0, i, i, 0, -h, i, 0, h); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col(color), transparent: true, opacity, fog: false, toneMapped: false, depthWrite: false })); o.position.copy(V(at)); this.root.add(o); return o; }
  /** Words pinned to a point in the world. at: Vector3, [x,y,z] or a function. math:true typesets with KaTeX. */
  label(text, at, { color = 'bone', dx = 0, dy = 0, math = false, size, box = true, opacity = 1 } = {}) {
    const el = document.createElement('div'); el.className = 'label' + (box ? ' box' : ''); el.dataset.c = color; if (size) el.style.fontSize = size + 'px'; el.style.opacity = 0; // invisible until the stage has placed it
    const l = { el, at, dx, dy, visible: true, opacity, last: null, set: x => { if (x !== l.last) { l.last = x; math ? this.app.tex(el, x) : (el.innerHTML = x); } return l; }, show: v => { l.visible = v; return l; }, color: c => { el.dataset.c = c; return l; }, remove: () => { el.remove(); this.stage.labelList = this.stage.labelList.filter(q => q !== l); } };
    l.set(text); this.stage.labels.appendChild(el); this.stage.labelList.push(l); this._labels.push(l); return l;
  }
  // ---- hands on ----------------------------------------------------------
  /** Make something draggable. target: Object3D, Vector3 or function giving a point.
   *  plane: 'xy' | 'xz' | 'yz' | 'screen' | {normal:[x,y,z]}. on(p) gets the wanted world point. A ring marks the handle. */
  drag(target, { plane = 'xy', on, start, end, px = 34, ring = true, r = 0.11, color = 'sand', enabled = true } = {}) {
    const N = { xy: V(0, 0, 1), xz: V(0, 1, 0), yz: V(1, 0, 0) }, where = () => target.isVector3 ? target.clone() : typeof target === 'function' ? V(target()) : target.getWorldPosition(new THREE.Vector3());
    const d = { where, normal: plane === 'screen' ? 'screen' : N[plane] || V(plane.normal).normalize(), px, enabled, start: () => { this.app.audio.sfx('grab'); start?.(); }, end: () => { this.app.audio.sfx('drop'); end?.(); }, move: p => on?.(p), enable: v => { d.enabled = v; return d; }, remove: () => { this.stage.drags = this.stage.drags.filter(q => q !== d); d.ring?.removeFromParent(); } };
    if (ring) { const m = d.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 56), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe5a960), transparent: true, depthTest: false, fog: false, toneMapped: false, side: THREE.DoubleSide })); m.renderOrder = 30; this.root.add(m); this.tick((dt, t) => { m.visible = d.enabled; m.position.copy(where()); m.quaternion.copy(this.stage.camera.quaternion); const k = d.active ? 0.85 : d.hover ? 1.25 : 1 + 0.12 * Math.sin(t * 3); m.scale.setScalar(r * k); m.material.opacity = d.active ? 0.5 : 0.95; }); }
    this.stage.drags.push(d); this._drags.push(d); return d;
  }
  // ---- controls in the panel (cleared with the beat) ----------------------
  slider(o) { return this.app.ui.slider(o); }
  button(text, fn, o) { return this.app.ui.button(text, fn, o); }
  toggle(o) { return this.app.ui.toggle(o); }
  readout(o) { return this.app.ui.readout(o); }
  plot(o) { return this.app.ui.plot(o); }
  html(h) { return this.app.ui.html(h); }
  say(t, o) { return this.app.ui.note(t, o); }
  sfx(n, v) { this.app.audio.sfx(n, v); }
  flash(c = 'sage') { this.app.ui.flash(c); }
  dispose() {
    this._dead = true; this._ticks = []; this._labels.forEach(l => l.remove()); this._drags.forEach(d => d.remove());
    this.root.traverse(o => { for (const m of [].concat(o.material || [])) for (const x of [m.map, m.alphaMap, m.bumpMap, m.normalMap, m.roughnessMap]) x?.dispose();  if (o.isInstancedMesh) o.dispose(); if (o.geometry && ![cylG, sphG, coneG].includes(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose(); }); this.root.removeFromParent();
  }
}
// ---- small honest maths ---------------------------------------------------
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Planar chain in the xy plane: joint points for link lengths L and joint angles q (each relative to the one before). */
export const chain = (L, q, base = [0, 0]) => { let a = 0, x = base[0], y = base[1]; const p = [[x, y]]; L.forEach((l, i) => { a += q[i]; x += l * Math.cos(a); y += l * Math.sin(a); p.push([x, y]); }); return p; };
/** Two-link inverse kinematics. Returns [{q:[a,b]},...] : none, one or both elbow answers. */
export const ik2 = (l1, l2, x, y) => { const d2 = x * x + y * y, c = (d2 - l1 * l1 - l2 * l2) / (2 * l1 * l2); if (c > 1 + 1e-9 || c < -1 - 1e-9) return []; const s = Math.sqrt(Math.max(0, 1 - c * c)); return (s < 1e-6 ? [s] : [s, -s]).map(t => { const b = Math.atan2(t, clamp(c, -1, 1)); return { q: [wrap(Math.atan2(y, x) - Math.atan2(l2 * t, l1 + l2 * c)), b] }; }); };
export const near = (a, b, t = 1e-3) => Math.abs(a - b) <= t;
