// Double la finesse de la main (tessellation de Phong) : le modèle WebXR a 2 300 triangles, ses contours se voyaient en grand.
import * as T from 'three';
export function affiner(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, ix = geo.index.array;
  const pos = [], nor = [], si = [], sw = [], out = [], milieu = new Map(), lire = (a, i, n) => Array.from({ length: n }, (_, k) => a.getComponent(i, k));
  for (let i = 0; i < P.count; i++) { pos.push(lire(P, i, 3)); nor.push(lire(N, i, 3)); si.push(lire(SI, i, 4)); sw.push(lire(SW, i, 4)) }
  const mil = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (milieu.has(k)) return milieu.get(k); const A = pos[a], B = pos[b], m = A.map((v, i) => (v + B[i]) / 2);
    const proj = (O, n) => { const d = (m[0] - O[0]) * n[0] + (m[1] - O[1]) * n[1] + (m[2] - O[2]) * n[2]; return m.map((v, i) => v - d * n[i]) }, p = proj(A, nor[a]), q = proj(B, nor[b]);
    const n = nor[a].map((v, i) => v + nor[b][i]), l = Math.hypot(...n) || 1, poids = new Map(); [[a, .5], [b, .5]].forEach(([v, w]) => si[v].forEach((o, i) => poids.set(o, (poids.get(o) || 0) + sw[v][i] * w)));
    const top = [...poids].sort((x, y) => y[1] - x[1]).slice(0, 4), s = top.reduce((x, y) => x + y[1], 0); while (top.length < 4) top.push([0, 0]);
    pos.push(m.map((v, i) => v * .3 + (p[i] + q[i]) / 2 * .7)); nor.push(n.map(v => v / l)); si.push(top.map(t => t[0])); sw.push(top.map(t => t[1] / s)); milieu.set(k, pos.length - 1); return pos.length - 1 };
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], x = mil(a, b), y = mil(b, c), z = mil(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos.flat(), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor.flat(), 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si.flat(), 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw.flat(), 4)); g.setIndex(out); return g;
}
