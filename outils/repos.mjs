// Lit la main droite de WebXR (generic-hand, MIT) et écrit son squelette au repos dans un repère simple :
// origine au poignet, x vers la droite, y vers les doigts, z vers le dos de la main (donc vers celui qui regarde).
import fs from 'fs'; import * as T from 'three';
const lire = f => { const b = fs.readFileSync(f), n = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + n)) };
export const NOMS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...['index', 'middle', 'ring', 'pinky'].flatMap(d => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(p => d + '-finger-' + p))];
const j = lire('src/public/main/right.glb'), P = NOMS.map(n => j.nodes.find(o => o.name === n));
const p = P.map(o => new T.Vector3(...o.translation)), q = P.map(o => new T.Quaternion(...o.rotation));
const O = p[0].clone(), y = p[11].clone().sub(O).normalize(), x0 = p[21].clone().sub(p[6]).normalize(); // index vers auriculaire : vers la droite, main droite vue de dos
let z = new T.Vector3().crossVectors(x0, y).normalize(); const x = new T.Vector3().crossVectors(y, z).normalize();
const M = new T.Matrix4().makeBasis(x, y, z), inv = new T.Quaternion().setFromRotationMatrix(M).invert();
const L = p[11].distanceTo(O), out = NOMS.map((n, i) => { const v = p[i].clone().sub(O).applyQuaternion(inv).divideScalar(L), r = inv.clone().multiply(q[i]); const ax = new T.Vector3(1, 0, 0).applyQuaternion(r), az = new T.Vector3(0, 0, -1).applyQuaternion(r); return { n, p: v.toArray().map(a => +a.toFixed(4)), x: ax.toArray().map(a => +a.toFixed(3)), z: az.toArray().map(a => +a.toFixed(3)) } });
fs.writeFileSync('src/coeur/repos.json', JSON.stringify(out.map(o => o.p)));
out.forEach((o, i) => { const s = out[i + 1]; const d = s && !/tip/.test(o.n) && i ? new T.Vector3(...s.p).sub(new T.Vector3(...o.p)).normalize().toArray().map(a => +a.toFixed(2)) : ''; console.log(i, o.n, o.p.join(' '), '| x', o.x.join(' '), '| -z', o.z.join(' '), '| dir', String(d)) });
console.log('L', L, 'det', M.determinant());
