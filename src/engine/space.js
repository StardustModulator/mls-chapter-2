// Shared tools for Chapter 2: book coordinates, axes, the mug, exact rigid motions, screws and turning arrows.
// The book uses x, y, z with z up. The stage has y up. Always convert with B(x,y,z) and unB(v), never by hand.
import { THREE, V, col } from './stage.js';
import { mat, box, cyl, ball, group } from './machines.js';

/** Book coordinates to a stage point: x right, y away from you, z up. Right-handed. */
export const B = (x = 0, y = 0, z = 0) => (Array.isArray(x) ? V(x[0], x[2] ?? 0, -(x[1] ?? 0)) : V(x, z, -y));
/** Stage point to book coordinates [x, y, z]. */
export const unB = v => [v.x, -v.z, v.y].map(a => (Math.abs(a) < 1e-9 ? 0 : a));
/** Numbers as people write them: 2 not 2.0, a real minus sign. */
export const num = (v, d = 1) => { const s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace(/\.0+$/, ''); return s.replace('-', '−'); };
export const triple = (p, d = 1) => `(${p.map(v => num(v, d)).join(', ')})`;
export const dist = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));

// ---- rigid motions, all in stage space unless a name says "book" -------------------------------
/** The screw motion about the line through `at` along `dir`: turn by `angle` radians, slide by `slide` along dir. Returns a Matrix4. */
export function screw(at, dir, angle, slide = 0) {
  const a = V(at), n = V(dir).normalize();
  return new THREE.Matrix4().makeTranslation(a.x + n.x * slide, a.y + n.y * slide, a.z + n.z * slide).multiply(new THREE.Matrix4().makeRotationAxis(n, angle)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
}
/** The one screw that takes pose A to pose B (Matrix4s without scale). {at, dir, angle in 0..π, slide}. A pure slide has angle 0 and at null. */
export function screwBetween(A, Bm) {
  const D = Bm.clone().multiply(A.clone().invert()), q = new THREE.Quaternion().setFromRotationMatrix(D), t = new THREE.Vector3().setFromMatrixPosition(D);
  if (q.w < 0) { q.x *= -1; q.y *= -1; q.z *= -1; q.w *= -1; } const s = Math.hypot(q.x, q.y, q.z), angle = 2 * Math.atan2(s, q.w);
  if (angle < 1e-6) return { at: null, dir: t.length() > 1e-9 ? t.clone().normalize() : V(0, 1, 0), angle: 0, slide: t.length() };
  const n = V(q.x / s, q.y / s, q.z / s), slide = t.dot(n), p = t.clone().addScaledVector(n, -slide), at = p.clone().multiplyScalar(0.5).add(n.clone().cross(p).multiplyScalar(0.5 / Math.tan(angle / 2)));
  return { at, dir: n, angle, slide };
}
export const pose = (at = [0, 0, 0], euler = [0, 0, 0]) => new THREE.Matrix4().compose(V(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)), V(1, 1, 1));
/** Put an object in a pose. The object must sit directly in the kit's root (k.add). */
export const place = (o, m) => { m.decompose(o.position, o.quaternion, o.scale); o.updateMatrixWorld(true); return o; };
export const poseOf = o => { o.updateMatrixWorld(true); return new THREE.Matrix4().compose(o.position, o.quaternion, V(1, 1, 1)); };
export const move = (m, p) => V(p).applyMatrix4(m);
/** How far apart two poses are: {gap: metres between origins, turn: radians between them}. For "did it land" checks. */
export const missBy = (A, Bm) => ({ gap: new THREE.Vector3().setFromMatrixPosition(A).distanceTo(new THREE.Vector3().setFromMatrixPosition(Bm)), turn: 2 * Math.acos(Math.min(1, Math.abs(new THREE.Quaternion().setFromRotationMatrix(A).dot(new THREE.Quaternion().setFromRotationMatrix(Bm))))) });
/** Velocity of the stage point p for a body turning at rate w (rad/s) about the line (at, dir) and sliding along it at speed h. */
export const velocity = (p, at, dir, w, h = 0) => { const n = V(dir).normalize(); return n.clone().cross(V(p).sub(V(at))).multiplyScalar(w).addScaledVector(n, h); };
/** Gathers pushes [{at, f}] and pure twists [t] into one push along a line plus one twist about it. {f, at, along, across, turnAt0}. If f is 0: at is null and turnAt0 is the pure twist. */
export function gather(pushes, twists = []) {
  const f = V(), t = V(); for (const p of pushes) { f.add(V(p.f)); t.add(V(p.at).cross(V(p.f))); } for (const x of twists) t.add(V(x));
  const F = f.length(); if (F < 1e-9) return { f, at: null, along: 0, across: t.length(), turnAt0: t }; const n = f.clone().multiplyScalar(1 / F), along = t.dot(n);
  return { f, at: f.clone().cross(t).multiplyScalar(1 / (F * F)), dir: n, along, across: t.clone().addScaledVector(n, -along).length(), turnAt0: t };
}

// ---- things to look at --------------------------------------------------------------------------
/** The hero of this course: a mug with a handle and one sand dot on its rim, so every turn shows. Its centre is the origin. Height 1·s. */
export function mug({ s = 1, m, ghost, dot = true } = {}) {
  const g = new THREE.Group(), M = ghost ? mat.ghost(ghost === true ? 'sky' : ghost, 0.28) : m || mat.shell(), add = (geo, ma, p, r) => { const o = new THREE.Mesh(geo, ma); o.castShadow = o.receiveShadow = !ghost; if (p) o.position.set(...p); if (r) o.rotation.set(...r); g.add(o); return o; };
  const R = 0.4 * s, H = 1 * s, w = 0.045 * s, e = 0.03 * s; const P = [[0, -H / 2], [R - e, -H / 2], [R, -H / 2 + e], [R, H / 2 - w / 2], [R - w * 0.15, H / 2 - w * 0.12], [R - w / 2, H / 2], [R - w * 0.85, H / 2 - w * 0.12], [R - w, H / 2 - w / 2], [R - w, -H / 2 + w * 1.6], [R - w * 1.6, -H / 2 + w], [0, -H / 2 + w]].map(q => new THREE.Vector2(...q));
  add(new THREE.LatheGeometry(P, 72), M); const c = new THREE.CatmullRomCurve3([[R - w * 0.4, 0.27], [R + 0.17, 0.3], [R + 0.27, 0.12], [R + 0.24, -0.1], [R + 0.1, -0.24], [R - w * 0.4, -0.27]].map(([x, y], i) => V(i === 0 || i === 5 ? x : R + (x - R) * s, y * s, 0))); add(new THREE.TubeGeometry(c, 48, 0.05 * s, 14), M);
  if (!ghost) { const band = add(new THREE.CylinderGeometry(R + 0.004 * s, R + 0.004 * s, 0.09 * s, 72, 1, true), mat.sand(), [0, -0.3 * s, 0]); band.castShadow = false; if (dot) add(new THREE.SphereGeometry(0.055 * s, 20, 14), mat.dark(), [0, H / 2, R - w / 2]); }
  g.userData = { rim: V(0, H / 2, R - w / 2), handle: V(R + 0.25 * s, 0.05 * s, 0), base: V(0, -H / 2, 0), H, R }; return g;
}
/** A solid block with a marked corner, for lessons that need corners with addresses. Sizes are in BOOK order (x, y, z). Its corner of least x, y, z is the origin. */
export function brick([a, b, c] = [2, 1, 1], { ghost, m, mark = true } = {}) { const g = new THREE.Group(), o = box(a, c, b, ghost ? mat.ghost(ghost === true ? 'sky' : ghost, 0.26) : m || mat.shell(), 0.04); o.castShadow = o.receiveShadow = !ghost; o.position.copy(B(a / 2, b / 2, c / 2)); g.add(o); if (mark && !ghost) { const d = ball(0.09, mat.sand()); d.position.copy(B(a, 0, c)); g.add(d); } return g; }
/** Three axes at right angles with one shared unit. size: length. unit: stage length of 1. kit: k or k.b. Labels are built in. */
export function axes(kit, { at = [0, 0, 0], size = 4, unit = 1, names = ['x', 'y', 'z'], ticks = true, color = 'bone', w = 0.016, flat = false, neg = 0 } = {}) {
  const o = V(at), D = flat ? [V(1, 0, 0), V(0, 1, 0)] : [B(1, 0, 0), B(0, 1, 0), B(0, 0, 1)], parts = [], g = kit.dot(o, { color, r: 0.06 }); parts.push(g); const L = [];
  D.forEach((d, i) => { const A = kit.arrow(o.clone().addScaledVector(d, -neg * unit), o.clone().addScaledVector(d, size * unit), { color, w, head: 0.2 }); parts.push(A); const l = kit.label(names[i], o.clone().addScaledVector(d, size * unit + 0.24), { color, box: false, size: 19 }); L.push(l); parts.push(l); if (ticks) for (let n = 1; n < size; n++) { const s = i === 0 ? D[1] : D[0], c = o.clone().addScaledVector(d, n * unit), t = kit.line([c.clone().addScaledVector(s, -0.07), c.clone().addScaledVector(s, 0.07)], { color, w: w * 0.8, max: 2 }); parts.push(t); } });
  return { labels: L, dirs: D, remove: () => parts.forEach(p => (p.remove ? p.remove() : p.removeFromParent())), show: v => parts.forEach(p => (p.show ? p.show(v) : (p.visible = v))) };
}
/** The shadows of a point on the three axes, drawn as dashed drop lines. set([x,y,z]) in book numbers. */
export function shadows(kit, { at = [0, 0, 0], unit = 1, color = 'sky', dots = true } = {}) {
  const o = V(at), P = p => o.clone().add(B(...p).multiplyScalar(unit)), ls = [...Array(5)].map(() => kit.line([], { color, w: 0.011, dash: 0.09, max: 90 })), ds = dots ? [0, 1, 2].map(() => kit.dot(o, { color, r: 0.075 })) : [];
  const api = { set: ([x, y, z]) => { ls[0].set([P([x, y, z]), P([x, y, 0])]); ls[1].set([P([x, y, 0]), P([x, 0, 0])]); ls[2].set([P([x, y, 0]), P([0, y, 0])]); ls[3].set([P([x, y, z]), P([0, 0, z])]); ls[4].set([]); [[x, 0, 0], [0, y, 0], [0, 0, z]].forEach((p, i) => ds[i]?.position.copy(P(p))); return api; }, show: v => { ls.forEach(l => l.show(v)); ds.forEach(d => { d.visible = v; }); return api; }, remove: () => { ls.forEach(l => l.remove()); ds.forEach(d => d.removeFromParent()); } };
  return api;
}
const across = n => { const a = Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), u = a.cross(n).normalize(); return [u, n.clone().cross(u)]; };
/** A curved arrow round a line: the picture of a turn or a twist. set({at, dir, r, angle, from}) angle in radians, its sign gives the sense (right-hand rule about dir). */
export function turnArrow(kit, { color = 'sand', w = 0.024, head = 0.2, front = false } = {}) {
  const l = kit.line([], { color, w, max: 80, front }), h = kit.arrow([0, 0, 0], [0, 0, 0], { color, w: 0.001, head, front }); let shown = true;
  const api = { objs: [l.obj, h.obj], set: ({ at, dir, r = 0.7, angle = 4.4, from = 0 }) => { const n = V(dir).normalize(), [u, v] = across(n), c = V(at), P = a => c.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a)), L = Math.min(Math.abs(angle) * r, head) / r, sg = Math.sign(angle) || 1, end = from + angle - sg * L; l.set(Math.abs(angle) < 0.02 ? [] : Array.from({ length: 49 }, (_, i) => P(from + (end - from) * i / 48))); const a = P(end), b = P(from + angle), t = b.clone().sub(a).normalize(); const H = Math.min(head, Math.abs(angle) * r), tip = a.clone().addScaledVector(t, H); h.set(tip.clone().addScaledVector(t, -2 * H), tip); h.obj.children[0].visible = false; h.obj.children[1].scale.x = h.obj.children[1].scale.z = H * 0.42; /* k.arrow caps the head at half its length, so the hidden shaft starts two heads back */ if (!shown) api.show(false); return api; }, color: c => { l.color(c); h.color(c); return api; }, fade: a => { l.fade(a); h.fade(a); return api; }, show: v => { shown = v; l.show(v); h.show(v); return api; }, remove: () => { l.remove(); h.remove(); } };
  return api;
}
/** A long straight line in space: the axis of a screw, or the line a push acts along. */
export function axisLine(kit, { color = 'sand', w = 0.02, len = 7, dash = 0 } = {}) { const l = kit.line([], { color, w, dash, max: 120 }); const api = { ...l, set: (at, dir) => { const c = V(at), n = V(dir).normalize(); l.set([c.clone().addScaledVector(n, -len / 2), c.clone().addScaledVector(n, len / 2)]); return api; } }; return api; }
/** The curved path a point takes under a screw motion, as points ready for k.line. */
export const helix = (p, at, dir, angle, slide, n = 90) => Array.from({ length: n + 1 }, (_, i) => move(screw(at, dir, angle * i / n, slide * i / n), p));
