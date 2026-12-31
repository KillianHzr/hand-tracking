// La main simulée : un squelette réel (main droite de WebXR) que l'on plie par ses articulations.
// Elle rend 21 points dans le même format que la caméra, et passe ensuite par la même reconnaissance.
import repos from './repos.json';
import { Vector3 as V, Quaternion as Q, MathUtils as U } from 'three';

export const VERS25 = [0, 1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22, 23, 24];
const R = repos.map(a => new V(...a)), X = new V(1, 0, 0), Z = new V(0, 0, 1), rad = U.degToRad;
const AXE = [new V(-.165, .478, .863), new V(.059, .448, .892), new V(-.149, .43, .89)];
const DOIGTS = [6, 11, 16, 21];

// doigts : [écart, base, milieu, bout] en degrés ; pouce : [vers la paume, vers l'index, base, milieu, bout]
export const POSES = {
  repos: { p: [6, 0, 4, 8, 6], d: [[-3, 14, 20, 12], [0, 18, 24, 14], [2, 22, 28, 16], [5, 24, 30, 16]] },
  ouverte: { p: [-4, -6, -6, 0, -4], d: [[-7, 2, 4, 2], [-1, 0, 3, 2], [5, 2, 4, 2], [12, 4, 6, 3]] },
  plate: { p: [2, 4, 2, 4, 2], d: [[1, 3, 4, 2], [0, 3, 4, 2], [-2, 3, 4, 2], [-4, 4, 6, 3]] },
  approche: { p: [22, 2, 0, 14, 18], d: [[-2, 34, 34, 18], [0, 36, 34, 18], [2, 38, 34, 18], [5, 38, 34, 18]] },
  pince: { p: [31, 14, 22, 26, 28], d: [[-1, 50, 47, 22], [0, 40, 34, 18], [3, 30, 28, 16], [8, 22, 24, 14]] },
  pointe: { p: [26, 10, 22, 34, 32], d: [[0, 10, 8, 4], [0, 74, 92, 44], [0, 76, 94, 44], [0, 74, 92, 44]] },
  poing: { p: [30, 12, 30, 34, 40], d: [[0, 74, 96, 46], [0, 76, 98, 46], [0, 76, 98, 46], [0, 74, 96, 46]] },
  cornes: { p: [28, 12, 34, 34, 34], d: [[-6, 0, 4, 3], [0, 76, 98, 46], [0, 76, 98, 46], [12, 2, 6, 4]] },
  majeur: { p: [28, 12, 34, 34, 34], d: [[0, 74, 96, 46], [0, 2, 4, 2], [0, 76, 98, 46], [0, 74, 96, 46]] },
  victoire: { p: [30, 14, 38, 34, 34], d: [[-11, 0, 3, 2], [8, 0, 3, 2], [0, 78, 98, 46], [0, 76, 96, 46]] },
  telephone: { p: [-8, -12, -12, -4, -6], d: [[0, 74, 96, 46], [0, 76, 98, 46], [0, 76, 96, 46], [16, 0, 4, 3]] },
};
const plat = q => [...q.p, ...q.d.flat()], gonfle = a => ({ p: a.slice(0, 5), d: [0, 1, 2, 3].map(i => a.slice(5 + i * 4, 9 + i * 4)) });
export const melange = (a, b, t) => { const x = plat(a), y = plat(b); return gonfle(x.map((v, i) => v + (y[i] - v) * t)) };

const tour = (axe, deg) => new Q().setFromAxisAngle(axe.clone().normalize(), rad(deg));
export function articuler(pose) {
  const S = R.map(v => v.clone());
  { // pouce
    let q = tour(new V(0, 1, 0), pose.p[0]).multiply(tour(Z, -pose.p[1])); const o = [];
    [2, 3, 4].forEach((k, i) => { q = q.clone().multiply(tour(AXE[i], -pose.p[2 + i])); o.push(R[k].clone().sub(R[k - 1]).applyQuaternion(q)) });
    [2, 3, 4].forEach((k, i) => S[k].copy(S[k - 1]).add(o[i]));
  }
  DOIGTS.forEach((b, n) => {
    const [e, m, p, d] = pose.d[n]; let q = tour(Z, -e);
    const axe = R[b + 1].clone().sub(R[b]).normalize().cross(Z).normalize(); // axe de pliure, perpendiculaire au doigt
    [m, p, d].forEach((a, i) => { q = q.clone().multiply(tour(axe, -a)); S[b + 1 + i].copy(S[b + i]).add(R[b + 1 + i].clone().sub(R[b + i]).applyQuaternion(q)) });
  });
  return S;
}

// place : x, y du milieu de la paume (hauteur du cadre = 1), taille de la paume, tours autour de z (poignet), x (penche) et y (roule)
export function mainSimulee(pose, { x, y, taille = .22, tz = 0, tx = 0, ty = 0 }) {
  const S = articuler(pose), q = tour(Z, tz).multiply(tour(X, tx)).multiply(tour(new V(0, 1, 0), ty)), c = new V(0, .62, 0);
  return VERS25.map(i => { const v = S[i].clone().sub(c).applyQuaternion(q).multiplyScalar(taille); return { x: v.x + x, y: v.y + y, z: v.z } });
}
