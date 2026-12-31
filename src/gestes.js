// Ce que fait la main, et ce qu'elle commande. Aucune page, aucune image ici : ce fichier se rejoue hors navigateur (outils/essai-gestes.mjs).
// Points : x vers la droite, y vers le haut, z vers celui qui regarde, hauteur du cadre = 1. Tout est rapporté à la paume : la distance à la caméra ne change rien.
import { lisser } from './coeur/filtre.js';
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), paume = p => Math.max(dist(p[0], p[9]), dist(p[5], p[17]) * 1.35, .001);
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), BOUT = [8, 12, 16, 20], BASE = [5, 9, 13, 17];

// un doigt va de 0 (replié) à 1 (tendu). Deux lectures, et la plus prudente compte : le bout s'éloigne de sa base, et il s'éloigne du poignet.
// Seuils lus sur 822 images d'une vraie main : replié, 0,18 à 0,31 et moins de 1,35 ; tendu, 0,62 à 1,04 et plus de 1,6.
export function lire(p, avant) {
  const L = paume(p), d = BOUT.map((b, i) => dist(p[b], p[BASE[i]]) / L), w = BOUT.map((b, i) => dist(p[b], p[0]) / Math.max(dist(p[BASE[i]], p[0]), .001));
  const e = d.map((v, i) => borne(Math.min((v - .3) / .35, (w[i] - 1.1) / .5))), ouv = (e[0] + e[1] + e[2] + e[3]) / 4, autres = (e[1] + e[2] + e[3]) / 3;
  const pincement = Math.hypot(p[4].x - p[8].x, p[4].y - p[8].y, (p[4].z - p[8].z) * .5) / L;
  // l'index d'une pince reste loin de sa base, alors qu'un poing l'y ramène ; et il plie, alors qu'une main plate garde l'index droit à côté du pouce
  const droit = dist(p[8], p[5]) / Math.max(dist(p[5], p[6]) + dist(p[6], p[7]) + dist(p[7], p[8]), .001);
  const pince = d[0] > .42 && w[0] > .88 && (avant === 'pince' ? pincement < .52 : pincement < .34 && (droit < .93 || pincement < .2));
  const cornes = e[0] > .6 && e[3] > .6 && e[1] < .4 && e[2] < .4, pointe = e[0] > .4 && Math.max(e[1], e[2], e[3]) < .5 && e[0] - autres > (avant === 'pointe' ? .25 : .35);
  const pose = pince ? 'pince' : cornes ? 'cornes' : pointe ? 'pointe' : ouv < (avant === 'poing' ? .22 : .14) ? 'poing' : 'ouverte';
  return { pose, ouv, pincement, L, e, angle: Math.atan2(p[9].x - p[0].x, p[9].y - p[0].y) };
}
export const ecartVoulu = ouv => borne((ouv - .12) / .5); // main ouverte aux deux tiers : le moteur est déjà grand ouvert

// Suit chaque main d'une image à l'autre par sa place, pas par le nom que lui donne la reconnaissance : une main qui se retourne ne devient pas une autre main.
export function creerSuivi({ stable = .07 } = {}) {
  let S = [], nes = 0;
  return {
    get mains() { return S }, vider() { S = [] },
    // detections : [{ cote, pts }], une image neuve de la caméra ; t en secondes
    voir(detections, t) {
      // la même main vue deux fois dans une image n'en fait qu'une
      const reste = detections.filter((m, i) => !detections.slice(0, i).some(n => { const L = paume(n.pts); return [0, 9].every(k => Math.hypot(m.pts[k].x - n.pts[k].x, m.pts[k].y - n.pts[k].y) < L * .6) })), vus = [];
      for (const s of S) { let k = -1, dm = Math.max(.35, s.L * 2.2); reste.forEach((m, i) => { const d = Math.hypot(m.pts[9].x - s.pts[9].x, m.pts[9].y - s.pts[9].y); if (d < dm) { dm = d; k = i } }); if (k >= 0) vus.push([s, reste.splice(k, 1)[0]]) }
      // une main neuve quand une ancienne manque : c'est la même qui a sauté, l'ancienne s'efface aussitôt
      for (const m of reste) { const perdue = S.filter(s => !vus.some(v => v[0] === s)).sort((a, b) => a.t - b.t)[0]; if (perdue) S = S.filter(s => s !== perdue); const pris = c => S.some(s => s.cote === c && t - s.t < .5); const c = !pris(m.cote) ? m.cote : m.cote === 'gauche' ? 'droite' : 'gauche'; if (pris(c)) continue; S = S.filter(s => s.cote !== c); const s = { id: ++nes, cote: c, lisser: lisser(2.2, 16), pose: null, candidat: null, ne: t, n: 0 }; S.push(s); vus.push([s, m]) }
      for (const [s, m] of vus) { s.pts = s.lisser(m.pts, t); s.t = t; s.n++; s.score = m.score; const l = lire(s.pts, s.pose); s.ouv = l.ouv; s.L = l.L; s.angle = l.angle; s.pincement = l.pincement; s.doigts = l.e;
        // une pose compte dès qu'elle est vue deux fois de suite et depuis 70 ms : la même durée sur une machine lente ou rapide
        if (l.pose !== s.candidat) { s.candidat = l.pose; s.depuis = t; s.vues = 1 } else s.vues++; if (s.pose === null || s.vues >= 2 && t - s.depuis >= stable && s.pose !== l.pose) { s.pose = l.pose; s.tPose = t } }
    },
    // une image perdue ne lâche rien : la main reste un tiers de seconde
    presentes(t) { S = S.filter(s => t - s.t < .35); return S.filter((s, i) => !i || s.n > 2 && t - s.ne > .25) }, // la seconde main compte dès qu'elle dure un quart de seconde : la reconnaissance en voit parfois une qui n'existe pas
  };
}

// Du geste à l'écartement voulu : il suit l'ouverture de la main. Pointer, pincer ou faire les cornes le fige à ce qu'il valait avant que les doigts ne se ferment.
export const REPOS = .16;
export function creerCommande() {
  let but = REPOS, fige = null, tFige = -9, tLibre = -9, tMain = -9, H = [], qui = null;
  return {
    get but() { return but }, get fige() { return fige !== null }, poser(v) { but = v; fige = null; H = [] },
    // mains : [{ cote, pose, ouv }] ; rend l'écartement voulu, de 0 (monté) à 1 (éclaté)
    pas(mains, t) {
      if (!mains.length) { fige = null; H = []; if (t - tMain > 6) but = REPOS; return but } tMain = t;
      // deux mains : celle qui agit commande ; à défaut, la dernière à avoir bougé ses doigts
      for (const m of mains) if (Math.abs(m.ouv - (m.ref ??= m.ouv)) > .22) { m.ref = m.ouv; qui = m.cote } const m = mains.find(m => m.pose !== 'ouverte' && m.pose !== 'poing') || mains.find(m => m.cote === qui) || mains[0];
      if (m.pose === 'ouverte' || m.pose === 'poing') { if (fige !== null) { fige = null; tLibre = t } if (t - tLibre > .3) { const v = m.pose === 'poing' ? 0 : ecartVoulu(m.ouv); if (Math.abs(v - but) > .035 || v === 0 || v === 1) but = v } }
      else if (fige === null) { const av = H.filter(h => h.t <= t - .4).at(-1) || H[0]; fige = av ? av.v : but; but = fige; tFige = t }
      H.push({ t, v: but }); while (H.length && H[0].t < t - .6) H.shift(); return but;
    },
  };
}
