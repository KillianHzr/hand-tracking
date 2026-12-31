// Le moteur en étoile : neuf cylindres, une bielle maîtresse, huit biellettes. Dessiné au code, aucune pièce importée.
// Axe du moteur = z, avant = +z, le haut des culasses est à 1. Chaque pièce est une instance : on peut la compter, la nommer, l'écarter.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const { PI, cos, sin, sqrt, atan2 } = Math, V2 = (x, y) => new T.Vector2(x, y), V3 = (x, y, z) => new T.Vector3(x, y, z), N = 9, PAS = 2 * PI / N;
const nu = g => { const h = g.index ? g.toNonIndexed() : g; for (const k in h.attributes) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k); return h };
const fondre = (...g) => mergeGeometries(g.flat().map(nu)), place = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V3(1, 1, 1)));
const tour = (p, s = 40) => new T.LatheGeometry(p.map(q => V2(q[0], q[1])), s), axeZ = g => g.rotateX(PI / 2); // profil [rayon, hauteur] autour de y, puis couché sur z (y devient z)
const cyl = (r, h, s = 28, r2 = r) => new T.CylinderGeometry(r2, r, h, s), boite = (x, y, z) => new T.BoxGeometry(x, y, z);
const extr = (s, z0, z1, c = 24) => { const g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: c }); g.translate(0, 0, z0); return g };
const rond = (x, y, r) => { const h = new T.Path(); h.absarc(x, y, r, 0, 2 * PI, true); return h };
const disque = (r, trous = []) => { const s = new T.Shape(); s.absarc(0, 0, r, 0, 2 * PI, false); s.holes.push(...trous); return s };
const tube = (pts, r, s = 24, c = 10) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(...p))), s, r, c);

function roue(n, r, h, dedans = false, bord = 0) { // roue dentée, ou couronne dentée à l'intérieur
  const p = []; for (let i = 0; i < n; i++) for (const [a, k] of [[-.27, -1], [-.14, 1], [.14, 1], [.27, -1]]) { const t = (i + a) / n * 2 * PI, q = r + h * k * (dedans ? -1 : 1); p.push(V2(q * cos(t), q * sin(t))) }
  if (!dedans) return new T.Shape(p); const s = disque(bord); s.holes.push(new T.Path(p.reverse())); return s;
}
const ailettes = (n, y0, y1, r, mur, e) => { const p = []; for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * i / (n - 1), R = typeof r === 'function' ? r(i / (n - 1)) : r; p.push([mur, y - e], [R, y - e], [R, y + e], [mur, y + e]) } return p };

export const CINE = { r: .1, rk: .1, L: .54 }; // rayon de manivelle, rayon des axes de biellettes, longueur des biellettes
export function creerMoteur() {
  const G = {};
  G.cylindre = fondre(tour([[.1, .44], [.108, .44], [.108, .475], [.145, .475], [.145, .492], [.108, .492], ...ailettes(9, .515, .765, t => .142 + .022 * t, .11, .0045), [.11, .79], [.1, .79], [.1, .44]], 44));
  { const t = [[.1, .795], [.112, .795], ...ailettes(6, .812, .915, k => .172 - .012 * k * k, .12, .0045), [.12, .925], [.1, .955], [.05, .972], [0, .975]];
    const boites = [-1, 1].map(s => place(fondre(boite(.075, .06, .13), place(cyl(.024, .02, 14), 0, 0, .075, PI / 2), place(cyl(.03, .1, 16), 0, -.07, -.01)), s * .088, .965, .01, 0, 0, -s * .5)), ports = [-1, 1].map(s => place(cyl(.036, .07, 18), s * .075, .865, -.15, PI / 2)); G.culasse = fondre(tour(t, 44), boites, ports) }
  G.piston = fondre(tour([[.088, -.055], [.096, -.055], [.096, .012], [.09, .012], [.09, .02], [.096, .02], [.096, .03], [.09, .03], [.09, .038], [.096, .038], [.096, .048], [.09, .048], [.09, .054], [.096, .054], [.096, .064], [.07, .066], [.05, .058], [0, .056]], 36), place(cyl(.022, .15, 16), 0, 0, 0, PI / 2));
  const corps = (y0, y1, l) => { const s = new T.Shape([V2(-l, y0), V2(l, y0), V2(l * .72, y1), V2(-l * .72, y1)]), g = new T.Path([V2(-l * .45, y0 + .045), V2(-l * .3, y1 - .045), V2(l * .3, y1 - .045), V2(l * .45, y0 + .045)]); s.holes.push(g); return [extr(s, -.02, .02), extr(new T.Shape([V2(-l * .5, y0 + .03), V2(l * .5, y0 + .03), V2(l * .4, y1 - .03), V2(-l * .4, y1 - .03)]), -.007, .007)] };
  G.biellette = fondre(extr(disque(.03, [rond(0, 0, .016)]), -.024, .024, 14), corps(.026, CINE.L - .03, .021), place(extr(disque(.034, [rond(0, 0, .022)]), -.026, .026, 14), 0, CINE.L));
  { const tr = Array.from({ length: 8 }, (_, i) => rond(CINE.rk * sin((i + 1) * PAS), CINE.rk * cos((i + 1) * PAS), .016)), d = (a, b) => extr(disque(.132, [rond(0, 0, .046), ...tr]), a, b, 30); G.maitresse = fondre(d(-.05, -.03), d(.03, .05), extr(disque(.062, [rond(0, 0, .046)]), -.03, .03), corps(.125, .61, .026), place(extr(disque(.034, [rond(0, 0, .022)]), -.028, .028, 14), 0, .64)) }
  { const m = (z0, z1) => { const s = new T.Shape(); s.absarc(0, CINE.r, .058, -.25, PI + .25, false); s.absarc(0, -.02, .235, PI + .42, 2 * PI - .42, false); s.closePath(); return extr(s, z0, z1, 26) };
    G.vilebrequin = fondre(axeZ(cyl(.044, .13, 28)).translate(0, CINE.r, 0), m(-.115, -.062), m(.062, .115), axeZ(tour([[0, .115], [.066, .115], [.066, .15], [.052, .15], [.052, .3], [.036, .3], [.036, .46], [0, .46]], 28)), axeZ(tour([[0, -.42], [.03, -.42], [.03, -.3], [.05, -.3], [.05, -.15], [.066, -.15], [.066, -.115], [0, -.115]], 28)), extr(roue(14, .058, .007), .325, .395)) }
  const nona = r => { const p = []; for (let i = 0; i < N; i++) for (const d of [-.36, .36]) { const a = PI / 2 + (i + .5 + d * .28) * PAS; p.push(V2(r * cos(a), r * sin(a))) } return new T.Shape(p) };
  const carter = s => { const f = nona(.462); f.holes.push(rond(0, 0, .3)); const l = nona(.485); l.holes.push(rond(0, 0, .43)); const demi = Array.from({ length: N }, (_, i) => { const g = new T.TorusGeometry(.118, .009, 6, 24, PI); g.rotateX(-PI / 2 * s).translate(0, .452, 0).rotateZ(i * PAS); return g }); return fondre(extr(f, s > 0 ? .13 : -.17, s > 0 ? .17 : -.13), extr(l, s > 0 ? 0 : -.018, s > 0 ? .018 : 0), extr((() => { const q = nona(.452); q.holes.push(rond(0, 0, .425)); return q })(), s > 0 ? .018 : -.13, s > 0 ? .13 : -.018), demi) };
  G.carterAvant = carter(1); G.carterArriere = carter(-1);
  { const came = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * 2 * PI, k = Math.max(0, cos(a * 4)) ** 6; came.push(V2((.292 + .02 * k) * cos(a), (.292 + .02 * k) * sin(a))) } const s = new T.Shape(came.slice(0, -1)); s.holes.push(new T.Path(roue(60, .235, .006).getPoints().reverse())); G.came = fondre(extr(s, .182, .205), extr(disque(.275, [rond(0, 0, .25)]), .205, .235, 40)) }
  G.nez = fondre(axeZ(tour([[.41, .172], [.45, .172], [.45, .19], [.405, .19], [.395, .25], [.36, .34], [.28, .43], [.2, .475], [.125, .5], [.125, .585], [.1, .585], [.1, .49], [.19, .455], [.27, .41], [.345, .325], [.385, .24], [.385, .172]], 54)), Array.from({ length: N }, (_, i) => { const s = new T.Shape([V2(.4, .19), V2(.425, .19), V2(.375, .345), V2(.29, .447), V2(.2, .495), V2(.125, .53), V2(.125, .5), V2(.2, .475), V2(.28, .43), V2(.36, .34)]), g = extr(s, -.006, .006); return g.rotateX(PI / 2).rotateZ((i + .5) * PAS + PI / 2) }));
  G.couronne = fondre(extr(roue(54, .2238, .007, true, .258), .325, .395, 40), extr(disque(.3, [rond(0, 0, .258)]), .35, .37, 40));
  G.satellite = (() => { const s = roue(20, .0829, .007); s.holes.push(rond(0, 0, .026)); for (let i = 0; i < 5; i++) s.holes.push(rond(.054 * cos(i * 1.2566), .054 * sin(i * 1.2566), .012)); return extr(s, -.03, .03, 14) })();
  G.arbre = fondre(extr((() => { const s = disque(.2, Array.from({ length: 5 }, (_, i) => rond(.105 * cos(i * 1.2566 + .628), .105 * sin(i * 1.2566 + .628), .03))); return s })(), .405, .42, 40), axeZ(tour([[0, .42], [.085, .42], [.08, .5], [.062, .53], [.062, .66], [.052, .67], [.052, .9], [.04, .915], [0, .915]], 32)), extr(roue(18, .058, .004), .69, .86), ...Array.from({ length: 5 }, (_, i) => place(axeZ(cyl(.024, .085, 14)), .1409 * cos(i * 1.2566), .1409 * sin(i * 1.2566), .37)));
  G.moyeu = fondre(axeZ(tour([[.066, .7], [.17, .7], [.17, .72], [.085, .735], [.085, .84], [.066, .84]], 40)), ...Array.from({ length: 8 }, (_, i) => place(axeZ(cyl(.011, .045, 10)), .142 * cos(i * PI / 4), .142 * sin(i * PI / 4), .715)));
  G.tige = (() => { const a = V3(.05, .39, .235), b = V3(.088, .93, .1), g = cyl(.0135, a.distanceTo(b), 10); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(...a.clone().add(b).multiplyScalar(.5)); return g })();
  G.tigeG = G.tige.clone().applyMatrix4(new T.Matrix4().makeScale(-1, 1, 1)); { const p = G.tigeG.index.array; for (let i = 0; i < p.length; i += 3) [p[i], p[i + 1]] = [p[i + 1], p[i]] }
  G.bougie = fondre(tour([[0, -.03], [.008, -.03], [.008, 0], [.017, 0], [.017, .018], [.01, .018], [.01, .05], [.006, .055], [.006, .07], [0, .07]], 12));
  { const pale = (n, r0, r1, z0, h, c, e) => Array.from({ length: n }, (_, k) => { const p = [], q = []; for (let i = 0; i <= 8; i++) { const t = i / 8, r = r0 + (r1 - r0) * t, a = c * t * t + k / n * 2 * PI; p.push(V2((r) * cos(a - e / r), r * sin(a - e / r))); q.unshift(V2(r * cos(a + e / r), r * sin(a + e / r))) } return extr(new T.Shape([...p, ...q]), z0, z0 + h) });
    G.diffuseur = fondre(extr(disque(.43, [rond(0, 0, .055)]), -.205, -.19, 48), pale(18, .315, .415, -.25, .045, .5, .0035)); G.turbine = fondre(extr(disque(.285, [rond(0, 0, .03)]), -.268, -.258, 44), axeZ(tour([[.03, -.37], [.05, -.37], [.062, -.31], [.1, -.268]], 28)), pale(14, .062, .28, -.335, .07, -.75, .0028)) }
  G.fond = fondre(axeZ(tour([[.43, -.25], [.45, -.25], [.45, -.268], [.42, -.272], [.4, -.36], [.33, -.41], [.2, -.43], [.13, -.47], [.13, -.53], [0, -.53]].reverse(), 54)), [-1, 1].map(s => fondre(place(cyl(.062, .17, 24), s * .2, .1, -.5, PI / 2), place(cyl(.045, .05, 20), s * .2, .1, -.6, PI / 2), place(boite(.07, .05, .1), s * .2, .175, -.49))), place(cyl(.05, .16, 22), 0, -.19, -.48, PI / 2), place(boite(.15, .12, .09), 0, -.2, -.44));
  G.admission = tube([[.075, .4, -.27], [.082, .5, -.31], [.08, .68, -.31], [.076, .81, -.265], [.075, .865, -.19]], .03, 26, 12);
  G.echappement = fondre(new T.TorusGeometry(.74, .046, 14, 110).translate(0, 0, -.4), Array.from({ length: N }, (_, i) => tube([[-.075, .865, -.19], [-.076, .865, -.26], [-.07, .83, -.34], [-.05, .755, -.395]], .03, 18, 12).rotateZ(i * PAS)), place(tour([[.05, 0], [.052, .2], [.06, .3], [.066, .3], [.066, .29]], 24), .52, -.52, -.42, PI, 0, .78));
  G.vis = axeZ(fondre(cyl(.0085, .06, 8), place(cyl(.016, .014, 6), 0, .037)));

  // [forme, nombre, dedans ?, écart vers l'extérieur, écart sur l'axe, départ, nom]
  const L = [['arbre', 1, 1, 0, 1.3, 0], ['moyeu', 1, 0, 0, 1.7, 0], ['nez', 1, 0, 0, .98, .04], ['vis', 18, 0, .1, 1.24, .02], ['couronne', 1, 1, 0, .74, .08], ['satellite', 5, 1, 0, .74, .08], ['came', 1, 1, 0, .52, .12], ['tige', 9, 0, .5, .34, .05], ['tigeG', 9, 0, .5, .34, .05], ['carterAvant', 1, 0, 0, .3, .16],
    ['vilebrequin', 1, 1, 0, 0, 0], ['maitresse', 1, 1, 0, 0, 0], ['biellette', 8, 1, 0, 0, 0], ['piston', 9, 1, .1, 0, .2], ['cylindre', 9, 0, .42, 0, .12], ['culasse', 9, 0, .74, 0, .06], ['bougie', 18, 0, 1.02, 0, .02], ['carterArriere', 1, 0, 0, -.3, .16], ['diffuseur', 1, 1, 0, -.56, .12], ['turbine', 1, 1, 0, -.8, .1], ['fond', 1, 0, 0, -1.06, .06], ['admission', 9, 0, .52, -.42, .05], ['echappement', 1, 0, 0, -1.52, 0]];
  const M = new T.Matrix4(), Q = new T.Matrix4(), Z = new T.Matrix4(), R = new T.Matrix4();
  const types = L.map(([nom, n, dedans, rad, ax, dep]) => ({ nom, n, dedans: !!dedans, rad, ax, dep, geo: G[nom], arete: new T.EdgesGeometry(G[nom], nom === 'echappement' || nom === 'admission' ? 24 : 26), mat: Array.from({ length: n }, () => new T.Matrix4()), gain: 1, vise: 0 }));
  const par = Object.fromEntries(types.map(t => [t.nom, t])), piece = types.reduce((s, t) => s + t.n, 0);
  const doux = t => t * t * (3 - 2 * t), DM = .2;
  // la cinématique : l'axe de chaque piston est la vraie intersection de sa biellette et de son cylindre
  function poser(angle, ecart) {
    const { r, rk, L: l } = CINE, cx = -r * sin(angle), cy = r * cos(angle); // maneton
    const Lm = l + rk, y0 = cy + sqrt(Lm * Lm - cx * cx), inc = atan2(cx, y0 - cy); // la bielle maîtresse vise le cylindre 1 (en haut) ; inc : son tour autour de z
    const u = t => doux(T.MathUtils.clamp((ecart - t.dep) / (1 - DM), 0, 1));
    for (const t of types) { const e = u(t), z = t.ax * e; t.e = e;
      for (let k = 0; k < t.n; k++) { const m = t.mat[k];
        switch (t.nom) {
          case 'vilebrequin': m.makeRotationZ(angle); break;
          case 'maitresse': m.makeRotationZ(inc).setPosition(cx, cy, 0); break;
          case 'biellette': { const a = -(k + 1) * PAS, kx = cx + rk * -sin(a + inc), ky = cy + rk * cos(a + inc), ux = -sin(a), uy = cos(a), d = kx * ux + ky * uy, p = kx * uy - ky * ux, h = d + sqrt(l * l - p * p); t.pin ||= []; t.pin[k] = h; m.makeRotationZ(atan2(-(h * ux - kx), h * uy - ky)).setPosition(kx, ky, 0); break }
          case 'piston': { const h = k ? par.biellette.pin[k - 1] : y0; m.makeRotationZ(-k * PAS).multiply(M.makeTranslation(0, h + t.rad * e, 0)); break }
          case 'arbre': case 'moyeu': m.makeRotationZ(angle * 14 / 68); break; // rapport du réducteur : planétaire 14 dents, couronne 54
          case 'satellite': { const a = angle * 14 / 68 + k * 2 * PI / 5; m.makeRotationZ(a).multiply(M.makeTranslation(.1409, 0, .36)).multiply(Q.makeRotationZ(-angle * 14 / 68 * 54 / 20)); break }
          case 'came': m.makeRotationZ(-angle / 8); break; // une came à quatre bossages tourne à l'envers, huit fois moins vite
          case 'turbine': m.makeRotationZ(angle * 3); break;
          case 'vis': m.makeRotationZ((k + .5) * PI / 9).multiply(M.makeTranslation(0, .432 + t.rad * e, .2)); break;
          case 'bougie': { const s = k % 2 ? 1 : -1; m.makeRotationZ(-(k >> 1) * PAS).multiply(M.makeTranslation(0, .9 + t.rad * e, s * .115)).multiply(Q.makeRotationX(s * 1.1)); break }
          default: m.makeRotationZ(-k * PAS).multiply(M.makeTranslation(0, t.rad * e, 0));
        }
        if (z) m.premultiply(Z.makeTranslation(0, 0, z));
      } }
  }
  poser(0, 0); return { types, par, piece, poser, N, PAS };
}
