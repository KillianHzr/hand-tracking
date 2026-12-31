// L'avant-bras : un tube qui part du poignet et file vers le bas de l'écran, pour que la main ne soit jamais coupée.
import * as T from 'three';
const N = 28, M = 18;
export function avantBras(main, matiere) {
  // contour du poignet, lu dans le modèle : le bout de la main, vu dans le repère de la paume
  const g = main.maille.geometry, p = g.attributes.position, L = main.L0, pts = [], v = new T.Vector3(); let bas = 9;
  main.maille.updateMatrixWorld(true);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(main.maille.matrixWorld).sub(main.p0[0]).applyQuaternion(main.i0).divideScalar(L); pts.push(v.clone()); bas = Math.min(bas, v.y) }
  const bord = pts.filter(q => q.y > bas + .085 && q.y < bas + .165), c = bord.reduce((a, q) => a.add(q), new T.Vector3()).divideScalar(bord.length), rx = Math.max(...bord.map(q => Math.abs(q.x - c.x))), rz = Math.max(...bord.map(q => Math.abs(q.z - c.z)));
  // on retire le couvercle du poignet, et ses normales redeviennent celles d'un bras qui continue
  const ix = g.index.array, gard = []; for (let i = 0; i < ix.length; i += 3) { const t = [pts[ix[i]], pts[ix[i + 1]], pts[ix[i + 2]]]; if (t.every(q => q.y > bas + .055)) gard.push(ix[i], ix[i + 1], ix[i + 2]) } g.setIndex(gard);
  const nn = g.attributes.normal, qi = main.i0.clone().invert(); pts.forEach((q, i) => { const k = T.MathUtils.clamp((bas + .26 - q.y) / .14, 0, 1); if (!k) return; const r = new T.Vector3((q.x - c.x) / (rx * rx), 0, (q.z - c.z) / (rz * rz)).normalize(), n = new T.Vector3().fromBufferAttribute(nn, i).applyQuaternion(main.i0); n.lerp(r, k).normalize().applyQuaternion(qi); nn.setXYZ(i, n.x, n.y, n.z) });
  const geo = new T.BufferGeometry(), pos = new Float32Array((N + 1) * M * 3), nor = new Float32Array((N + 1) * M * 3), idx = [];
  for (let j = 0; j < M - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setIndex(idx);
  const maille = new T.Mesh(geo, matiere); maille.castShadow = maille.receiveShadow = true; maille.frustumCulled = false;
  const O = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3(); const n = new T.Vector3(), D0 = new T.Vector3(); let sens = 1;
  return { maille, poser(coude, longueur = 5, sol = false) { // coude : direction (unitaire) vers laquelle le bras file
    const s = main.taille, Q = main.rotation; X.set(1, 0, 0).applyQuaternion(Q); Y.set(0, -1, 0).applyQuaternion(Q); Z.set(0, 0, 1).applyQuaternion(Q); O.copy(main.cible[0]);
    A.copy(O).addScaledVector(X, c.x * s).addScaledVector(Z, c.z * s).addScaledVector(Y, -(bas + .15) * s);
    // le bras prolonge la main et ne plie que de 40 degrés vers le bas de l'écran : au-delà, un poignet ne suit plus
    const angle = Math.acos(T.MathUtils.clamp(Y.dot(coude), -1, 1)), pli = angle < .001 ? 0 : Math.min(angle * .72, .7) / angle; const axe = new T.Vector3().crossVectors(Y, coude); if (axe.lengthSq() < 1e-6) axe.copy(Z); axe.normalize(); D0.copy(Y).applyAxisAngle(axe, angle * pli); if (sol) { D0.y = Math.max(D0.y, .02); D0.normalize() }
    const x = X.clone(), dir = Y.clone(), rq = new T.Quaternion(); B.copy(A); let tp = 0;
    for (let j = 0; j < M; j++) { const t = j / (M - 1), w = T.MathUtils.smoothstep(t, 0, .5), pas = longueur * s * (t * t * .82 + t * .18 - tp); tp = t * t * .82 + t * .18;
      D.copy(Y).lerp(D0, w).normalize(); B.addScaledVector(D, pas); x.applyQuaternion(rq.setFromUnitVectors(dir, D)); dir.copy(D);
      const e = (j ? 1.012 : .97) + .5 * Math.min(1, t * 1.9); // le bras s'élargit vers le coude
      x.addScaledVector(D, -x.dot(D)).normalize(); const z = new T.Vector3().crossVectors(x, D).negate().normalize(); if (j === 0 && z.dot(Z) < 0) sens = -1; else if (j === 0) sens = 1; z.multiplyScalar(sens);
      for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, k = (j * (N + 1) + i) * 3, ca = Math.cos(a), sa = Math.sin(a), ex = rx * s * e, ez = rz * s * (e * .5 + .5 * e * e);
        pos[k] = B.x + x.x * ca * ex + z.x * sa * ez; pos[k + 1] = B.y + x.y * ca * ex + z.y * sa * ez; pos[k + 2] = B.z + x.z * ca * ex + z.z * sa * ez;
        n.copy(x).multiplyScalar(ca / ex).addScaledVector(z, sa / ez).normalize(); nor[k] = n.x; nor[k + 1] = n.y; nor[k + 2] = n.z } }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  } };
}
