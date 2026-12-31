// The stage: renderer, light, sand, camera, lines, labels and dragging.
import * as THREE from 'three';

// The renderer listens for 'dispose' on everything it sends to the graphics card. We listen in, so that leaving a lesson
// can free all of it, even parts that a lesson took off the stage earlier.
const onCard = new Set();
for (const K of [THREE.BufferGeometry, THREE.InstancedMesh, THREE.Texture]) { const { addEventListener: on } = K.prototype; K.prototype.addEventListener = function (type, f) { if (type === 'dispose') onCard.add(this); return on.call(this, type, f); }; }
export const freeCard = keep => { for (const x of [...onCard]) if (!keep.includes(x)) { onCard.delete(x); x.dispose(); } };

// Ink colours for drawing on a bright set: palette shades dark enough to read. sand = what you move or what acts,
// sky = what the machine measures or predicts, clay = error, sage = correct, bone = neutral ink.
export const C = {
  sand: 0xc18747, ochre: 0x9e6f3a, umber: 0x7f5b34, clay: 0x946b5d, cocoa: 0x745348, sky: 0x58696d, haze: 0x97a2a8, ice: 0x89a4ab, sage: 0x6b7067, bone: 0x434240, stone: 0x8b898d, black: 0x000000, white: 0xffffff,
};
export const col = c => (typeof c === 'string' ? C[c] ?? new THREE.Color(c).getHex() : c);
export const V = (x = 0, y = 0, z = 0) => (Array.isArray(x) ? new THREE.Vector3(...x) : x?.isVector3 ? x.clone() : new THREE.Vector3(x, y, z));

export const ease = {
  linear: u => u,
  io: u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  out: u => 1 - Math.pow(1 - u, 3),
  in: u => u * u * u,
  back: u => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2),
};


export class Stage {
  constructor(el, { reduced = false } = {}) {
    this.el = el; this.reduced = reduced;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(r.domElement);
    this.labels = document.createElement('div'); this.labels.className = 'labels'; el.appendChild(this.labels);
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0xebeff1);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
    this.camPos = V(0, 2.2, 9); this.camLook = V(0, 1, 0); this.shift = { x: 0, y: 0 }; this.shiftGoal = { x: 0, y: 0 };
    this.orbit = { on: false, yaw: 0, pitch: 0, ty: 0, tp: 0 };
    this._env(); this._lights(); this._floor();
    this.drags = []; this.labelList = []; this._pointer(); this.resize();
    new ResizeObserver(() => this.resize()).observe(el);
  }
  _env() {
    // A bright photo studio: big soft panels all round, so every shape reads.
    const p = new THREE.PMREMGenerator(this.renderer), e = new THREE.Scene(); e.background = new THREE.Color(0xb8c5cd).multiplyScalar(0.62);
    const card = (c, i, w, h, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); e.add(m); };
    card(0xfbfbfa, 5, 9, 6, [4, 9, 4]); card(0xf5fbfc, 2.6, 5, 9, [-10, 3, 2]); card(0xf8e7d2, 2.4, 4, 8, [10, 3, -2]); card(0x373b3e, 0.5, 1.4, 9, [-6, 2, 9]); card(0xe7e5e1, 1.1, 20, 20, [0, -8, 0]);
    this.scene.environment = p.fromScene(e, 0.035).texture; this.scene.environmentIntensity = 0.72;
  }
  _lights() {
    const k = this.key = new THREE.DirectionalLight(0xfff6ea, 2.1); k.position.set(4.5, 9, 6); k.castShadow = true;
    k.shadow.mapSize.set(4096, 4096); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.radius = 5; k.shadow.blurSamples = 25; const c = k.shadow.camera; c.left = c.bottom = -8; c.right = c.top = 8; c.near = 0.5; c.far = 34;
    const fill = this.fill = new THREE.HemisphereLight(0xfbfdfe, 0xe7e5e1, 0.55), rim = this.rim = new THREE.DirectionalLight(0xdaeff4, 0.7); rim.position.set(-6, 4, -6);
    this.scene.add(k, k.target, fill, rim); this.lightBase = { key: 2.1, rim: 0.7, fill: 0.55, env: 0.72 };
  }
  _floor() { // A seamless white sweep: you only see the shadow.
    const f = this.floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: 0x212325, opacity: 0.2 })); f.rotation.x = -Math.PI / 2; f.position.y = -0.003; f.receiveShadow = true; this.scene.add(f);
  }
  /** The set. floor:false removes the ground for flat diagrams. bg: a palette hex. light: 1 is normal. target: where the light aims. */
  set({ floor = true, light = 1, bg = 0xebeff1, target = [0, 0, 0], key = [4.5, 9, 6] } = {}) {
    this.floor.visible = floor; this.scene.background.set(bg); this.key.target.position.set(...target); this.key.position.set(target[0] + key[0], key[1], target[2] + key[2]);
    this.key.intensity = this.lightBase.key * light; this.rim.intensity = this.lightBase.rim * light; this.fill.intensity = this.lightBase.fill * light; this.scene.environmentIntensity = this.lightBase.env * light;
  }
  resize() {
    const w = Math.max(2, this.el.clientWidth), h = Math.max(2, this.el.clientHeight); this.w = w; this.h = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  render(dt, t) {
    const c = this.camera, o = this.orbit;
    o.yaw += (o.ty - o.yaw) * Math.min(1, dt * 7); o.pitch += (o.tp - o.pitch) * Math.min(1, dt * 7);
    const d = this.camPos.clone().sub(this.camLook);
    if (Math.abs(o.yaw) + Math.abs(o.pitch) > 1e-4) {
      const s = new THREE.Spherical().setFromVector3(d); s.theta += o.yaw; s.phi = Math.min(1.54, Math.max(0.05, s.phi + o.pitch)); d.setFromSpherical(s);
    }
    c.position.copy(this.camLook).add(d);
    if (this.sway && !this.reduced) { c.position.x += Math.sin(t * 0.31) * 0.035 * this.sway; c.position.y += Math.sin(t * 0.23 + 1) * 0.025 * this.sway; }
    c.lookAt(this.camLook);
    // Slide the picture away from the words without changing the perspective.
    this.shift.x += (this.shiftGoal.x - this.shift.x) * Math.min(1, dt * 4); this.shift.y += (this.shiftGoal.y - this.shift.y) * Math.min(1, dt * 4);
    // On a tall narrow screen, widen the lens so nothing falls off the sides.
    const P = this.pad = this.pad || { r: 0, t: 0, b: 0 }, g = this.padGoal || P; P.r += (g.r - P.r) * Math.min(1, dt * 5); P.t += (g.t - P.t) * Math.min(1, dt * 5); P.b += (g.b - P.b) * Math.min(1, dt * 5); const a = (this.w - P.r) / (this.h - P.t - P.b * 0.5), fv = this.fov ?? 32; c.fov = a < 1.35 ? 2 * Math.atan(Math.tan(fv * Math.PI / 360) * 1.35 / a) * 180 / Math.PI : fv;
    c.setViewOffset(this.w, this.h, -this.shift.x * this.w + P.r / 2, -this.shift.y * this.h - (P.t - P.b) / 2, this.w, this.h); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this._drawLabels(); this.renderer.render(this.scene, c);
  }
  /** Tell the stage how much of the window the words cover, so the subject sits in the middle of what is left. */
  room(r, t, b, now) { this.padGoal = { r, t, b }; if (now || !this.pad) this.pad = { r, t, b }; }
  project(p) { const v = p.clone().project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, z: v.z }; }
  _drawLabels() {
    for (const l of this.labelList) {
      if (!l.visible) { l.el.style.opacity = 0; continue; }
      const p = l.at.isVector3 ? l.at : V(typeof l.at === 'function' ? l.at() : l.at), q = this.project(p);
      l.el.style.opacity = q.z < 1 ? l.opacity : 0; l.el.style.transform = `translate(${(q.x + l.dx).toFixed(1)}px,${(q.y + l.dy).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
  _ray(e) { const b = this.renderer.domElement.getBoundingClientRect(), r = this.rc || (this.rc = new THREE.Raycaster()); r.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.camera); return r; }
  _pick(e) {
    // Screen-space picking, so small things stay easy to grab.
    const b = this.renderer.domElement.getBoundingClientRect(); let best = null, bd = 1e9; const touch = e.pointerType === 'touch' ? 14 : 0;
    for (const d of this.drags) { if (!d.enabled) continue; const q = this.project(d.where()); const r = Math.hypot(q.x - (e.clientX - b.left), q.y - (e.clientY - b.top)); if (r < d.px + touch && r < bd) { bd = r; best = d; } }
    return best;
  }
  _pointer() {
    const el = this.renderer.domElement; let act = null, orb = null; el.style.touchAction = 'none';
    const hit = (d, e) => { const r = this._ray(e), n = d.normal === 'screen' ? this.camera.getWorldDirection(new THREE.Vector3()) : d.normal; const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, d.origin); const p = new THREE.Vector3(); return r.ray.intersectPlane(pl, p) ? p : null; };
    el.addEventListener('pointerdown', e => {
      const d = this._pick(e); el.setPointerCapture?.(e.pointerId);
      if (d) { act = d; d.origin = d.where(); const p = hit(d, e); d.off = p ? d.origin.clone().sub(p) : V(); d.active = true; this.lastDrag = d; d.start?.(); el.style.cursor = 'grabbing'; }
      else if (this.orbit.on) orb = { x: e.clientX, y: e.clientY, ty: this.orbit.ty, tp: this.orbit.tp };
    });
    el.addEventListener('pointermove', e => {
      if (act) { const p = hit(act, e); if (p) act.move(p.add(act.off), e); }
      else if (orb && this.orbit.on) { const L = this.orbit.max ?? 1.1; this.orbit.ty = Math.max(-L, Math.min(L, orb.ty - (e.clientX - orb.x) * 0.006)); this.orbit.tp = Math.max(-0.7, Math.min(0.7, orb.tp - (e.clientY - orb.y) * 0.004)); }
      else { const d = this._pick(e); for (const q of this.drags) q.hover = q === d; el.style.cursor = d ? 'grab' : this.orbit.on ? 'move' : 'default'; }
    });
    const up = () => { if (act) { act.active = false; act.end?.(); act = null; el.style.cursor = 'default'; } orb = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    window.addEventListener('keydown', e => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!m || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      const d = this.lastDrag && this.drags.includes(this.lastDrag) && this.lastDrag.enabled ? this.lastDrag : this.drags.find(q => q.enabled); if (!d) return; e.preventDefault();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), upv = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
      if (d.normal !== 'screen') { right.projectOnPlane(d.normal).normalize(); upv.projectOnPlane(d.normal).normalize(); }
      const step = e.shiftKey ? 0.2 : 0.05; d.start?.(); d.move(d.where().add(right.multiplyScalar(m[0] * step)).add(upv.multiplyScalar(m[1] * step)), e); d.end?.();
    });
  }
}
export { THREE };
