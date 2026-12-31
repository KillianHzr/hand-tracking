// Pose la main articulée de WebXR sur 21 points. Chaque os suit son segment ; l'épaisseur suit la taille de la paume.
import * as T from 'three';
import repos from './repos.json';
import { VERS25 } from './poses.js'; import { affiner } from './affiner.js';
const NOMS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...['index', 'middle', 'ring', 'pinky'].flatMap(d => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(p => d + '-finger-' + p))];
const CHAINES = [[1, 2, 3, 4], [6, 7, 8, 9], [11, 12, 13, 14], [16, 17, 18, 19], [21, 22, 23, 24]];
const v = () => new T.Vector3(), q = () => new T.Quaternion();
const repere = (o, bas, a, b, cote) => { const y = v().subVectors(bas, o).normalize(), x0 = v().subVectors(b, a).multiplyScalar(cote).normalize(), z = v().crossVectors(x0, y).normalize(), x = v().crossVectors(y, z).normalize(); return q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)) };

export class Main3D {
  constructor(gltf, cote, matiere) { // cote : 1 main droite, -1 main gauche
    this.groupe = new T.Group(); this.cote = cote;
    const s = gltf.scene; s.updateMatrixWorld(true);
    s.traverse(o => { if (o.isSkinnedMesh) this.maille = o });
    this.maille.geometry = affiner(this.maille.geometry); this.os = NOMS.map(n => s.getObjectByName(n));
    this.p0 = this.os.map(o => o.getWorldPosition(v())); this.m0 = this.os.map(o => o.matrixWorld.clone());
    this.r0 = repere(this.p0[0], this.p0[11], this.p0[6], this.p0[21], cote); this.i0 = this.r0.clone().invert();
    this.L0 = this.p0[0].distanceTo(this.p0[11]);
    this.c0 = this.p0.map(p => p.clone().sub(this.p0[0]).applyQuaternion(this.i0)); // repos dans le repère de la paume
    this.maille.material = matiere; this.maille.castShadow = true; this.maille.receiveShadow = true; this.maille.frustumCulled = false;
    // Les os sont posés directement en coordonnées du monde.
    const racine = new T.Group(); racine.matrixAutoUpdate = false; this.os.forEach(o => { racine.add(o); o.matrixAutoUpdate = false });
    this.groupe.add(racine, this.maille); this.maille.matrixAutoUpdate = false; this.maille.matrix.identity(); this.maille.bindMode = 'detached'; this.maille.bindMatrixInverse.identity(); this.maille.bindMatrix.copy(this.maille.matrixWorld.clone());
    this.cible = Array.from({ length: 25 }, v); this.monde = Array.from({ length: 25 }, v);
  }
  // pts : 21 points déjà placés dans le monde (Vector3)
  poser(pts) {
    const C = this.cible; VERS25.forEach((i, k) => C[i].copy(pts[k]));
    const Qp = repere(C[0], C[11], C[6], C[21], this.cote), L = Math.max(C[0].distanceTo(C[11]), C[6].distanceTo(C[21]) * 1.35), s = L / this.L0;
    [5, 10, 15, 20].forEach(i => C[i].copy(this.c0[i]).multiplyScalar(s).applyQuaternion(Qp).add(C[0]));
    const inv = Qp.clone().invert(), rot = Array(25); [0, 5, 10, 15, 20].forEach(i => rot[i] = q());
    for (const ch of CHAINES) { let r = q(); ch.forEach((i, n) => { if (n < 3) { const a = v().subVectors(this.c0[ch[n + 1]], this.c0[i]).normalize().applyQuaternion(r), b = v().subVectors(C[ch[n + 1]], C[i]).applyQuaternion(inv).normalize(); r = q().setFromUnitVectors(a, b).multiply(r) } rot[i] = r }) }
    const t = new T.Matrix4(), e = v().setScalar(s), u = v().setScalar(1), z = v();
    this.os.forEach((o, i) => { const Q = Qp.clone().multiply(rot[i]).multiply(this.i0); o.matrix.compose(C[i], Q, e).multiply(t.makeTranslation(-this.p0[i].x, -this.p0[i].y, -this.p0[i].z)).multiply(this.m0[i]); o.matrixWorldNeedsUpdate = true });
    this.rotation = Qp; this.taille = L;
  }
}
