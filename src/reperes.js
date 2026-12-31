// Les repères de lumière accrochés à la main. Rien de décoratif : le cadran donne l'angle réel du poignet, l'arc entre les bouts des doigts s'ouvre avec la main,
// le cercle du pincement a pour diamètre la distance entre le pouce et l'index.
import * as T from 'three';
const v = () => new T.Vector3(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), rad = T.MathUtils.degToRad, BOUTS = [4, 8, 12, 16, 20];
const axe = v(), trav = v(), nor = v(), c = v(), p = v(), q = v(), o = v(), courbe = new T.CatmullRomCurve3(BOUTS.map(v), false, 'centripetal');
export function dessinerReperes(S, e, i) { // e : { P (21 points du monde), L, angle, ouv, pince, force, vie }, vie : 0 à 1, l'allumage
  const { autour, devant } = S, { P, L, vie } = e; axe.subVectors(P[9], P[0]).normalize(); trav.subVectors(P[5], P[17]); trav.addScaledVector(axe, -trav.dot(axe)).normalize(); nor.crossVectors(axe, trav).normalize();
  // deux bracelets au poignet, dans le plan perpendiculaire à l'avant-bras : l'avant passe devant la main, l'arrière derrière
  for (const [d, r, ep, k] of [[-.13, .4, 1.5, .85], [-.24, .43, 1, .4]]) { c.copy(P[0]).addScaledVector(axe, d * L); const fin = -Math.PI / 2 + Math.PI * 2 * vie, s = Math.sign(nor.z) || 1; autour.arc(c, trav, nor, r * L, -Math.PI / 2, fin, ep, k * vie, 0, h => Math.sin(h) * s > 0 ? 1 : .22, .1) }
  // le cadran : gradué tous les 5 degrés autour de la main, l'arc part de la verticale et s'arrête à l'angle du poignet
  c.copy(P[0]).lerp(P[9], .5); const R = 1.62 * L, a = e.angle, cd = e.cadran * e.place, ouvre = 62 * vie;
  if (cd > .02) {
  const ad = T.MathUtils.radToDeg(a), d0 = Math.ceil((ad - ouvre) / 5) * 5; for (let d = d0; d <= ad + ouvre; d += 5) { const h = Math.PI / 2 - rad(d), loin = Math.abs(d - ad), fort = d % 30 === 0, bord = Math.min(1, (66 - loin) / 22); devant.rayon(c, X, Y, h, R, R + L * (fort ? .13 : .07), fort ? 1.3 : 1, ((fort ? .62 : .3) + .7 * Math.exp(-loin * loin / 60)) * cd * bord) }
  const h0 = Math.PI / 2, h1 = h0 - a; devant.arc(c, X, Y, R - L * .05, h0, h1, 2, .95 * vie * cd, 0, h => Math.exp(-Math.abs(h - h1) * 1.6), .05); devant.rayon(c, X, Y, h1, R - L * .12, R + L * .2, 2, 1.25 * vie * cd);
  }
  // l'éventail : une courbe par les cinq bouts, d'autant plus vive que la main est ouverte
  BOUTS.forEach((n, k) => courbe.points[k].copy(P[n])); let av = false; const f = Math.max(0, e.ouv * 1.15 - .15) * vie * e.eventail; if (f > .02) for (let k = 0; k <= 36; k++) { courbe.getPoint(k / 36, p); if (av) devant.ligne(q, p, 1.2, .7 * f); q.copy(p); av = true }
  for (const n of BOUTS) { const d = n === 8 ? 1.25 : 1, tendu = n === 4 ? 1 - e.serre * (e.poing ? 1 : 0) : T.MathUtils.clamp((P[n].distanceTo(P[n - 3]) / L - .62) / .22, 0, 1); if (tendu < .03) continue; devant.arc(P[n], X, Y, L * .085 * d, 0, 6.2832, 1.2, .85 * vie * tendu, 0, null, .42) }
  // le pincement : le cercle se referme avec les doigts, puis s'allume
  const ec = P[4].distanceTo(P[8]); o.copy(P[4]).add(P[8]).multiplyScalar(.5); if (ec < L * .95 && !e.poing) { const k = 1 - ec / (L * .95); devant.arc(o, X, Y, Math.max(ec / 2, L * .1) + L * .05 * (1 - e.force), 0, 6.2832, 1.3 + e.force, (k * .9 + e.force * 1.3) * vie, 0, null, .2) }
  return e;
}
// Le lien entre la pince et ce qu'elle tient : trois fils tendus qui prennent la lumière
export function dessinerLien(S, a, b, force, t) { for (let k = -1; k <= 1; k++) { o.copy(a).lerp(b, .5); o.x += k * .16 * force; o.y += (k * .1 + .06 * Math.sin(t * 1.7 + k)) ; q.copy(a); for (let i = 1; i <= 18; i++) { const u = i / 18; p.copy(a).multiplyScalar((1 - u) * (1 - u)).addScaledVector(o, 2 * u * (1 - u)).addScaledVector(b, u * u); S.devant.ligne(q, p, 1, .75 * force * (1 - u * .8)); q.copy(p) } } }
// Entre deux mains : une règle graduée en largeurs de paume
export function dessinerRegle(S, a, b, L, force) { const d = a.distanceTo(b); axe.subVectors(b, a).normalize(); trav.set(-axe.y, axe.x, 0).normalize(); const m = L * .2; p.copy(a).addScaledVector(axe, m); q.copy(b).addScaledVector(axe, -m); S.devant.ligne(p, q, 1.3, .9 * force); for (let k = 0; k * L * .5 <= d - m; k++) { const x = k * L * .5; if (x < m) continue; const g = k % 2 ? .05 : .1; p.copy(a).addScaledVector(axe, x).addScaledVector(trav, L * g); q.copy(a).addScaledVector(axe, x).addScaledVector(trav, -L * g); S.devant.ligne(p, q, 1.1, .7 * force) } }
