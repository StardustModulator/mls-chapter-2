// Machine parts in one visual family. Everything is original and built from simple solids.
import { THREE, V, col } from './stage.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const std = (c, m, r, o = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...o });
export const mat = {
  shell: () => std(0xf6f5f4, 0.02, 0.38), dark: () => std(0x373b3e, 0.35, 0.42), sand: () => std(0xe5a960, 0.05, 0.42), brass: () => std(0xc18747, 0.75, 0.3), steel: () => std(0xb8c5cd, 0.9, 0.26), rubber: () => std(0x282827, 0.02, 0.8), stone: () => std(0xdfdcd7, 0, 0.85), pale: () => std(0xdce2e6, 0.05, 0.45), clay: () => std(0xb58271, 0.05, 0.6), sky: () => std(0x89a4ab, 0.05, 0.5),
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xa8bcc1, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.38, envMapIntensity: 1.6, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  glow: (c = 'sand', i = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c === 'sand' ? 0xe5a960 : col(c)), toneMapped: false }),
  ghost: (c = 'sky', a = 0.3) => new THREE.MeshBasicMaterial({ color: col(c), transparent: true, opacity: a, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 40 }),
};
const mesh = (g, m, p, r) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial && !m.transparent; if (p) o.position.set(...p); if (r) o.rotation.set(...r); return o; };
export const box = (w, h, d, m = mat.shell(), r = 0.03) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m);
export const cyl = (r, h, m = mat.dark(), r2 = r, seg = 48) => mesh(new THREE.CylinderGeometry(r2, r, h, seg), m);
export const ball = (r, m = mat.shell()) => mesh(new THREE.SphereGeometry(r, 40, 28), m);
export const group = (...o) => { const g = new THREE.Group(); g.add(...o); return g; };
export const setMat = (obj, m) => obj.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial && !m.transparent; } });

/** A joint drum. Its glowing ring shows the axis it turns about (axis 'z' by default). */
export function drum(r = 0.16, h = 0.3, { axis = 'z', ring = 'sand', m } = {}) {
  const g = new THREE.Group(), b = cyl(r, h, m || mat.dark()); b.receiveShadow = false; g.add(b); const rm = g.userData.glow = mat.glow(ring, 1.3);
  for (const s of [-1, 1]) { const t = mesh(new THREE.TorusGeometry(r * 0.62, r * 0.05, 8, 48), rm, [0, s * (h / 2 + 0.001), 0], [Math.PI / 2, 0, 0]); g.add(t, mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.02, 24), mat.brass(), [0, s * h / 2, 0])); }
  if (axis === 'z') g.rotation.x = Math.PI / 2; if (axis === 'x') g.rotation.z = Math.PI / 2; return group(g);
}
/** A tapered beam along +x from 0 to L. */
export function beam(L, w = 0.15, { d = w, taper = 0.75, m } = {}) {
  const s = new THREE.Shape(), a = w / 2, b = a * taper; s.moveTo(0, -a); s.lineTo(L, -b); s.absarc(L, 0, b, -Math.PI / 2, Math.PI / 2); s.lineTo(0, a); s.absarc(0, 0, a, Math.PI / 2, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 4, curveSegments: 20 }); g.translate(0, 0, -d / 2); return mesh(g, m || mat.shell());
}
/** Two-jaw gripper pointing along +x. set(0 closed .. 1 open). gap() is the clear width. */
export function gripper({ s = 1, max = 0.36 } = {}) {
  const g = new THREE.Group(), palm = box(0.1 * s, 0.46 * s, 0.18 * s, mat.dark()); palm.position.x = 0.05 * s; g.add(palm); const J = [1, -1].map(k => { const j = group(box(0.26 * s, 0.05 * s, 0.13 * s, mat.sand(), 0.015), Object.assign(box(0.12 * s, 0.018 * s, 0.12 * s, mat.rubber(), 0.006), {})); j.children[0].position.set(0.21 * s, k * 0.025 * s, 0); j.children[1].position.set(0.27 * s, -k * 0.006 * s, 0); g.add(j); return j; });
  let o = 1; const api = { obj: g, jaws: J, set: v => { o = v; J.forEach((j, i) => { j.position.y = (i ? -1 : 1) * (0.015 * s + v * max * s / 2); }); return api; }, get open() { return o; }, gap: () => 0.03 * s + o * max * s - 0.03 * s, tip: 0.3 * s }; return api.set(1);
}
/** Planar arm in the xy plane. links: lengths. set([q...]) with each angle relative to the previous link.
 *  pts() gives joint points and the tip in world space. tool: 'gripper' | 'point' | null. */
export function arm({ links = [1.2, 1], w = 0.17, tool = 'point', base = true, z = 0, ring = 'sand', ghost = null } = {}) {
  const g = new THREE.Group(); g.position.z = z; let cur = g; const J = [], D = []; let toolApi = null;
  links.forEach((L, i) => { const j = new THREE.Group(); if (i) j.position.x = links[i - 1]; cur.add(j); const ww = w * Math.pow(0.86, i); const b = beam(L, ww, { d: ww * 0.8 }); const d = drum(ww * 0.78, ww * 1.5, { ring }); j.add(b, d); J.push(j); D.push(d); cur = j; });
  const end = new THREE.Group(); end.position.x = links.at(-1); cur.add(end);
  if (tool === 'gripper') { toolApi = gripper({ s: w / 0.2 }); end.add(toolApi.obj); } else if (tool === 'point') { const p = cyl(0.001, 0.16, mat.sand(), w * 0.22); p.rotation.z = Math.PI / 2; p.position.x = 0.1; end.add(ball(w * 0.3, mat.brass())); }
  if (base) { const ped = cyl(w * 1.25, 0.12, mat.dark(), w * 1.1); ped.position.y = -w * 0.95; const col2 = cyl(w * 0.7, 0.3, mat.dark()); col2.position.y = -w * 0.6; g.add(ped, col2); g.userData.pedestal = [ped, col2]; }
  if (ghost) setMat(g, mat.ghost(ghost));
  let q = links.map(() => 0); const api = { obj: g, links, joints: J, drums: D, end, tool: toolApi, get q() { return q; }, set: a => { q = [...a]; J.forEach((j, i) => { j.rotation.z = q[i]; }); return api; }, pts: () => { g.updateWorldMatrix(true, true); return [...J.map(j => j.getWorldPosition(V())), end.getWorldPosition(V())]; }, tip: () => { g.updateWorldMatrix(true, true); return end.getWorldPosition(V()); },
    /** Bend every joint a little so the tip follows a wanted world point (for dragging the tip by hand). */
    follow: (p, { n = 10, max = 0.12, lim } = {}) => { const t = g.parent ? g.parent.worldToLocal(V(p)).sub(g.position) : V(p).sub(g.position); for (let r = 0; r < n; r++) for (let i = links.length - 1; i >= 0; i--) { let a = 0, x = 0, y = 0; const P = [[0, 0]]; links.forEach((L, m) => { a += q[m]; x += L * Math.cos(a); y += L * Math.sin(a); P.push([x, y]); }); const [cx, cy] = P[i]; let d = Math.atan2(t.y - cy, t.x - cx) - Math.atan2(y - cy, x - cx); d = Math.atan2(Math.sin(d), Math.cos(d)); q[i] += Math.max(-max, Math.min(max, d)); if (lim) q[i] = Math.max(lim[i][0], Math.min(lim[i][1], q[i])); } return api.set(q); }, glow: (i, c, k = 1.3) => { D[i].traverse(o => { if (o.userData.glow) o.userData.glow.color.set(c === 'sand' ? 0xe5a960 : col(c)); }); } };
  return api.set(q);
}
/** A six-joint industrial arm standing at the origin, Y up. q = [waist, shoulder, elbow, forearm roll, wrist bend, flange roll] in radians. */
export function arm6({ s = 1, tool = 'gripper', ring = 'sand' } = {}) {
  const g = new THREE.Group(), J = [...Array(6)].map(() => new THREE.Group()), sh = mat.shell(), dk = mat.dark();
  const base = cyl(0.34 * s, 0.16 * s, dk, 0.28 * s); base.position.y = 0.08 * s; const colm = cyl(0.2 * s, 0.5 * s, sh, 0.19 * s); colm.position.y = 0.4 * s; g.add(base, colm);
  J[0].position.y = 0.65 * s; g.add(J[0]); J[0].add(drum(0.22 * s, 0.16 * s, { axis: 'y', ring })); const yoke = box(0.3 * s, 0.34 * s, 0.34 * s, sh, 0.06 * s); yoke.position.y = 0.2 * s; J[0].add(yoke);
  J[1].position.set(0, 0.32 * s, 0); J[0].add(J[1]); J[1].add(drum(0.17 * s, 0.44 * s, { ring }), beam(1.05 * s, 0.24 * s, { d: 0.17 * s, m: sh }));
  J[2].position.x = 1.05 * s; J[1].add(J[2]); J[2].add(drum(0.13 * s, 0.32 * s, { ring }), beam(0.42 * s, 0.2 * s, { d: 0.15 * s, m: sh }));
  J[3].position.x = 0.45 * s; J[2].add(J[3]); J[3].add(drum(0.085 * s, 0.05 * s, { axis: 'x', ring })); const fore = cyl(0.075 * s, 0.4 * s, sh, 0.06 * s); fore.rotation.z = -Math.PI / 2; fore.position.x = 0.22 * s; J[3].add(fore);
  J[4].position.x = 0.45 * s; J[3].add(J[4]); J[4].add(drum(0.07 * s, 0.17 * s, { ring })); const neck = cyl(0.05 * s, 0.12 * s, dk); neck.rotation.z = Math.PI / 2; neck.position.x = 0.09 * s; J[4].add(neck);
  J[5].position.x = 0.16 * s; J[4].add(J[5]); J[5].add(drum(0.06 * s, 0.03 * s, { axis: 'x', ring })); let t = null; if (tool === 'gripper') { t = gripper({ s: 0.55 * s }); J[5].add(t.obj); }
  const end = new THREE.Group(); end.position.x = (t ? 0.17 : 0.03) * s; J[5].add(end); let q = [0, 1.2, -1.4, 0, -0.6, 0];
  const api = { obj: g, joints: J, end, tool: t, get q() { return q; }, set: a => { q = [...a]; J[0].rotation.y = q[0]; J[1].rotation.z = q[1]; J[2].rotation.z = q[2]; J[3].rotation.x = q[3]; J[4].rotation.z = q[4]; J[5].rotation.x = q[5]; return api; }, tip: () => { g.updateWorldMatrix(true, true); return end.getWorldPosition(V()); } }; return api.set(q);
}
/** A finger along +y, curling towards +x. set([q0,q1,...]) bends each joint. */
export function finger({ lens = [0.42, 0.32, 0.24], w = 0.13, ring = 'sand', tip = true } = {}) {
  const g = new THREE.Group(); let cur = g; const J = []; lens.forEach((L, i) => { const j = new THREE.Group(); if (i) j.position.y = lens[i - 1]; cur.add(j); const ww = w * Math.pow(0.9, i), b = beam(L, ww, { d: ww * 0.85, m: i % 2 ? mat.shell() : mat.pale() }); b.rotation.z = Math.PI / 2; j.add(b, drum(ww * 0.62, ww * 1.15, { ring })); J.push(j); cur = j; }); const end = new THREE.Group(); end.position.y = lens.at(-1); cur.add(end); if (tip) end.add(ball(w * 0.48, mat.rubber()));
  let q = lens.map(() => 0); const api = { obj: g, joints: J, end, lens, get q() { return q; }, set: a => { q = [...a]; J.forEach((j, i) => { j.rotation.z = -q[i]; }); return api; }, tip: () => { g.updateWorldMatrix(true, true); return end.getWorldPosition(V()); } }; return api.set(q);
}
/** A hand: n fingers in a ring (n=3 gives a thumb facing two fingers), pointing along +y. curl(0..1) closes all. */
export function hand({ fingers = 3, joints = 3, s = 1, palm = 0.3 } = {}) {
  const g = new THREE.Group(), p = cyl(palm * s, 0.2 * s, mat.dark(), palm * 0.92 * s); p.position.y = -0.1 * s; const rim = mesh(new THREE.TorusGeometry(palm * 0.93 * s, 0.012 * s, 8, 64), mat.glow('sand', 1.1), [0, 0.003, 0], [Math.PI / 2, 0, 0]); g.add(p, rim); const lens = [0.42, 0.32, 0.24, 0.18].slice(0, joints).map(l => l * s); const at = fingers === 3 ? [Math.PI, 0.42, -0.42] : [...Array(fingers)].map((_, i) => i / fingers * Math.PI * 2);
  const F = at.map(a => { const f = finger({ lens, w: 0.13 * s }), h = new THREE.Group(); h.rotation.y = a; f.obj.position.x = palm * 0.72 * s; f.obj.rotation.y = Math.PI; h.add(f.obj); g.add(h); return f; });
  const api = { obj: g, fingers: F, curl: u => { F.forEach(f => f.set(f.lens.map((_, i) => (i ? 0.75 : -0.35 + 0.75 * u) * (i ? 0.25 + u : 1)))); return api; } }; return api.curl(0);
}
/** The glass. Stands on y=0. */
export function glass({ r = 0.17, h = 0.46, glow = false } = {}) {
  const p = [[0, 0], [r * 0.72, 0], [r * 0.76, 0.02], [r * 0.86, h * 0.5], [r, h], [r * 0.95, h], [r * 0.81, h * 0.5], [r * 0.7, 0.045], [0, 0.045]].map(q => new THREE.Vector2(...q)); const g = group(mesh(new THREE.LatheGeometry(p, 64), mat.glass())); if (glow) { const l = mesh(new THREE.SphereGeometry(r * 0.24, 24, 16), mat.glow('sand', 1.8), [0, h * 0.3, 0]), pl = new THREE.PointLight(col('sand'), 0.6, 2.2, 2); pl.position.set(0, h * 0.35, 0); g.add(l, pl); g.userData.ember = l; } return g;
}
/** Break a glass at a place: returns {step(dt)} pieces to run in a tick. */
export function shards(at, n = 46, r = 0.2, floorY = 0) {
  const g = new THREE.Group(), m = mat.glass(); m.opacity = 0.5; const P = [...Array(n)].map((_, i) => { const t = new THREE.BufferGeometry(), z = () => (Math.random() - 0.5) * 0.13; t.setAttribute('position', new THREE.Float32BufferAttribute([z(), z(), 0, z(), z(), 0, z(), z(), 0], 3)); t.computeVertexNormals(); const o = new THREE.Mesh(t, m), a = i / n * 6.283; o.position.set(Math.cos(a) * r * 0.8, Math.random() * 0.4, Math.sin(a) * r * 0.8).add(V(at)); g.add(o); return { o, v: V(Math.cos(a) * (0.5 + Math.random()), 0.6 + Math.random() * 1.6, Math.sin(a) * (0.5 + Math.random())), w: V(Math.random() * 9, Math.random() * 9, 0) }; });
  return { obj: g, step: dt => { for (const p of P) { if (p.rest) continue; p.v.y -= 9.8 * dt; p.o.position.addScaledVector(p.v, dt); p.o.rotation.x += p.w.x * dt; p.o.rotation.y += p.w.y * dt; if (p.o.position.y < floorY + 0.01) { p.o.position.y = floorY + 0.01; p.rest = true; p.o.rotation.set(-Math.PI / 2, 0, p.w.x); } } } };
}
/** A low round studio stage. Its top is at y=0, so things stand on it. */
export const podium = (r = 3, h = 0.14) => { const g = group(cyl(r, h, std(0xfbfbfa, 0, 0.7), r, 160), mesh(new THREE.TorusGeometry(r * 0.992, 0.012, 8, 200), mat.glow('sand'), [0, h / 2 + 0.002, 0], [Math.PI / 2, 0, 0])); g.children[0].castShadow = false; g.position.y = -h / 2; return g; };
/** A stand from the floor up to a planar arm whose base is at height y. */
export const stand = (y, w = 0.17) => { const g = group(cyl(w * 0.62, y, mat.dark(), w * 0.5), cyl(w * 2.1, 0.07, mat.dark(), w * 1.9)); g.children[0].position.y = y / 2; g.children[1].position.y = 0.035; return g; };
export const plinth = (w = 1, h = 0.6, d = w) => { const p = box(w, h, d, mat.stone(), 0.02); p.position.y = h / 2; return p; };
/** Little car along +x, wheels that steer. set({x,z,yaw,steer}) with y up. */
export function car({ s = 1, color } = {}) { const g = new THREE.Group(), b = box(1 * s, 0.2 * s, 0.5 * s, color || mat.sand(), 0.07 * s); b.position.y = 0.2 * s; const c = box(0.5 * s, 0.18 * s, 0.42 * s, mat.dark(), 0.06 * s); c.position.set(-0.06 * s, 0.37 * s, 0); g.add(b, c); const W = [[0.32, 0.25], [0.32, -0.25], [-0.32, 0.25], [-0.32, -0.25]].map(([x, z]) => { const w = group(cyl(0.11 * s, 0.09 * s, mat.rubber()), cyl(0.05 * s, 0.1 * s, mat.brass())); w.children.forEach(o => { o.rotation.x = Math.PI / 2; }); w.position.set(x * s, 0.11 * s, z * s); w.rotation.order = 'YXZ'; g.add(w); return w; }); return { obj: g, wheels: W, set: ({ x = 0, z = 0, yaw = 0, steer = 0 }) => { g.position.set(x, 0, z); g.rotation.y = yaw; W[0].rotation.y = W[1].rotation.y = steer; } }; }
