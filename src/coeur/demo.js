// Fait jouer la main simulée : une suite d'étapes, écrites comme une partition.
import { POSES, melange, mainSimulee } from './poses.js';
const doux = t => t * t * t * (t * (t * 6 - 15) + 10);
export const ancre = (p, k = 0) => ({ x: (p[4].x + p[8].x) / 2 * (1 - k) + p[8].x * k, y: (p[4].y + p[8].y) / 2 * (1 - k) + p[8].y * k });
export function jouer(etapes, { boucle = true, cadre = () => ({ aspect: 1.6, taille: .2 }) } = {}) {
  // ax, ay : où doit tomber la pince (ou le bout de l'index si la main pointe) ; on en déduit la place de la paume
  // étape : { ms, x, y, tz, tx, ty, pose, arc, fait } ; x et y en part de l'écran (y vers le haut), fait : appelé en entrant dans l'étape
  let i = 0, t = 0, fini = false, de = null, ici = null; const lire = e => typeof e === 'function' ? e() : e; let e = lire(etapes[0]);
  const viser = (e, d) => { if (e.ax === undefined) return e; const c = cadre(), o = ancre(mainSimulee(e.pose ? POSES[e.pose] : d.pose, { x: 0, y: 0, taille: c.taille, tz: e.tz ?? d.tz, tx: e.tx ?? d.tx, ty: e.ty ?? d.ty }), e.pose === 'pointe' ? 1 : 0); return { ...e, x: e.ax - o.x / c.aspect, y: e.ay - o.y, vise: { x: e.ax, y: e.ay, k: e.pose === 'pointe' ? 1 : 0 } } };
  const cible = (e0, d) => { const e = viser(e0, d); return cible_(e, d) }, cible_ = (e, d) => ({ x: e.x ?? d.x, y: e.y ?? d.y, tz: e.tz ?? d.tz, tx: e.tx ?? d.tx, ty: e.ty ?? d.ty, pose: e.pose ? POSES[e.pose] : d.pose, vise: e.vise ?? (e.x === undefined && e.y === undefined ? d.vise : undefined) });
  const depart = { x: .5, y: -.4, tz: 0, tx: 0, ty: 0, pose: POSES.repos }; de = depart; let a = cible(e, de); let entre = false;
  return {
    get fini() { return fini }, get etape() { return i },
    avancer(dt) {
      if (fini) return ici; if (!entre) { entre = true; e.fait?.() }
      t += dt * 1000; while (t >= e.ms) { t -= e.ms; de = a; i++; if (i >= etapes.length) { if (!boucle) { fini = true; i--; t = e.ms; break } i = 0 } e = lire(etapes[i]); a = cible(e, de); e.fait?.() }
      const u = Math.min(1, t / e.ms), k = doux(u), kp = doux(Math.min(1, u * (e.vif || 1.25))), m = (p, q) => p + (q - p) * k; let x = m(de.x, a.x), y = m(de.y, a.y);
      if (e.trace) { const c = cadre(), kt = u - Math.sin(u * 2 * Math.PI) / (2 * Math.PI) * .6, p = e.trace(kt), o = ancre(mainSimulee(a.pose, { x: 0, y: 0, taille: c.taille, tz: a.tz, tx: a.tx, ty: a.ty })); x = p.x - o.x / c.aspect; y = p.y - o.y; a.x = x; a.y = y; a.vise = { x: p.x, y: p.y, k: 0 } }
      if (e.arc) { const dx = a.x - de.x, dy = a.y - de.y, b = Math.sin(k * Math.PI) * e.arc; x += -dy * b; y += dx * b }
      const pose = melange(de.pose, a.pose, kp), tz = m(de.tz, a.tz), tx = m(de.tx, a.tx), ty = m(de.ty, a.ty);
      if (!e.trace && de.vise && a.vise && Math.hypot(de.vise.x - a.vise.x, de.vise.y - a.vise.y) < .02) { const c = cadre(), o = ancre(mainSimulee(pose, { x: 0, y: 0, taille: c.taille, tz, tx, ty }), a.vise.k); x = m(de.vise.x, a.vise.x) - o.x / c.aspect; y = m(de.vise.y, a.vise.y) - o.y } // la pince se ferme sans que son point bouge
      return ici = { x, y, tz, tx, ty, pose };
    },
  };
}
// Une main vivante ne se fige jamais tout à fait : un souffle, sans hasard, sur la place et les angles.
export function points(e, t, { aspect, taille }) {
  const s = (f, p) => Math.sin(t * f + p); return mainSimulee(e.pose, { x: e.x * aspect + .0022 * s(1.3, 0) + .001 * s(2.9, 1), y: e.y + .0026 * s(1.1, 2) + .001 * s(3.3, .5), taille, tz: e.tz + .7 * s(.9, 1), tx: e.tx + 1.2 * s(.7, 3), ty: e.ty + 1.4 * s(.8, .2) });
}
