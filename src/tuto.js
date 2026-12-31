// Le tuto : cinq gestes, un à la fois. On ne passe au suivant que si le moteur a vraiment répondu. Aucune page ici : ce qui se voit est écrit par app.js.
export const ETAPES = ['montre', 'ferme', 'ouvre', 'pointe', 'pince'];
const TENIR = [.5, .25, .25, .7, 0], ASSEZ = .6; // secondes à tenir ; tour à faire, en radians
export function creerTuto({ surChange }) {
  let i = -1, tenu = 0, ici = 0, bien = 0, tour = 0, conseil = '', vide = 0;
  const aller = k => { i = k; tenu = ici = bien = tour = vide = 0; conseil = ''; surChange() };
  return {
    get i() { return i }, get actif() { return i >= 0 }, get etape() { return ETAPES[i] }, get bien() { return bien > 0 }, get conseil() { return conseil }, get part() { return i === 4 ? Math.min(1, tour / ASSEZ) : i < 0 ? 0 : Math.min(1, tenu / TENIR[i]) },
    commencer() { aller(0) }, arreter() { if (i >= 0) aller(-1) },
    // f : { la, pose, ecart, vise, tourne (radians depuis la dernière image), gene (bord, pres, loin), lum }
    pas(dt, f) {
      if (i < 0) return; if (bien > 0) { bien -= dt; if (bien <= 0) aller(i + 1 < ETAPES.length ? i + 1 : -1); return } ici += dt; vide = f.la ? 0 : vide + dt;
      const e = ETAPES[i], ok = f.la && (e === 'montre' || e === 'ferme' && f.pose === 'poing' && f.ecart < .12 || e === 'ouvre' && f.pose === 'ouverte' && f.ecart > .8 || e === 'pointe' && f.pose === 'pointe' && f.vise);
      tenu = ok ? tenu + dt : Math.max(0, tenu - dt * 1.5); if (e === 'pince' && f.la && f.pose === 'pince') tour += f.tourne;
      if (ici > .5 && (e === 'pince' ? tour >= ASSEZ : tenu >= TENIR[i])) { bien = i === 3 ? 1.5 : 1.15; conseil = ''; surChange(); return }
      const c = conseiller(f, vide, ici, e); if (c !== conseil) { conseil = c; surChange() }
    },
  };
}
// Ce qui empêche de voir la main, ou une autre façon de dire le geste quand il tarde
export function conseiller(f, vide, ici = 0, e = '') {
  if (vide > 1.2 && f.lum < .025) return 'noir'; if (vide > 2 && f.lum < .1) return 'sombre'; if (vide > (e === 'montre' ? 4 : 1.8)) return e === 'montre' ? 'cherche' : 'perdue';
  if (f.gene) return f.gene; return f.la && ici > 7 && e && e !== 'montre' ? 'aide' + e[0].toUpperCase() + e.slice(1) : '';
}
