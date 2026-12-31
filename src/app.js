import * as T from 'three';
import { creerScene, ZM } from './scene.js'; import { creerFenetres } from './fenetres.js'; import { dessinerReperes, dessinerLien, dessinerRegle } from './reperes.js'; import textes from './textes.js';
import { lire, creerSuivi, creerCommande, REPOS } from './gestes.js'; import { creerTuto, conseiller, ETAPES } from './tuto.js'; import { ouvrirCamera, raison, cam } from './camera.js';
import { jouer, points, ancre } from './coeur/demo.js'; import { POSES, mainSimulee } from './coeur/poses.js'; import { croquis } from './coeur/croquis.js';

const $ = s => document.querySelector(s), P0 = new URLSearchParams(location.search), tel = matchMedia('(pointer: coarse)').matches, calme = matchMedia('(prefers-reduced-motion: reduce)').matches, manuel = P0.has('manuel'), corps = document.body;
const rad = T.MathUtils.degToRad, borne = T.MathUtils.clamp, vers = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k)), V = () => new T.Vector3();
let S, F, aspect = 1.6, portrait = false, petit = false;

// ---------- le moteur : ce qu'on lui demande, ce qu'il fait
const M = { ecart: REPOS, but: REPOS, vit: 0, cible: new T.Quaternion(), om: V(), libre: 9, angle: .4, tours: 8, tourne: false, travers: 0, voit: false, zoom: 1, butZoom: 1, metal: -1, rev: 0, d: V(), serre: 0, vise: null, quel: 0, tour: 0 };
const POSE = () => portrait ? new T.Quaternion().setFromEuler(new T.Euler(rad(-52), rad(-20), rad(-14), 'XYZ')) : new T.Quaternion().setFromEuler(new T.Euler(rad(13), rad(-34), 0, 'XYZ'));
const Qt = new T.Quaternion(), AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1), tourner = (axe, a) => { M.cible.premultiply(Qt.setFromAxisAngle(axe, a)) };
let horloge = 0; const maintenant = () => (manuel ? horloge : performance.now()) / 1000;
const suivi = creerSuivi(), commande = creerCommande();

// ---------- ce que la page dit. mode : accueil, demande, charge, erreur, tuto, libre
let mode = 'accueil', panne = '', conseil = '', N = {}, Tx, lang = (() => { const v = P0.get('lang') || (() => { try { return localStorage.getItem('langue') } catch { } })() || (/^fr/i.test(navigator.language) ? 'fr' : 'en'); return textes[v] ? v : 'fr' })();
const ecrire = (n, t) => { if (n.textContent !== t) n.textContent = t }, montrerSi = (n, t) => { n.hidden = !t; if (t) ecrire(n, t) }, maj = s => s[0].toUpperCase() + s.slice(1), filme = () => mode === 'tuto' || mode === 'libre' || mode === 'test';
const UA = navigator.userAgent, NAV = /iPhone|iPad/.test(UA) || /Mac/.test(UA) && tel ? 'Ios' : /Android/.test(UA) ? 'Android' : /Firefox/.test(UA) ? 'Firefox' : /Safari/.test(UA) && !/Chrome|Chromium/.test(UA) ? 'Safari' : 'Chrome';
const tuto = creerTuto({ surChange() { if (tuto.bien) onde(); else if (!tuto.actif && mode === 'tuto') { fait = true; aller('libre'); return } voir(true); if (S && petit) composer(false, true) } }); let fait = false, essaye = null; // essaye : le mode test, sur ce Mac seulement (test.js)
function aller(m) { if (m === mode) return; mode = m; conseil = ''; if (m === 'libre' || m === 'tuto') M.butZoom = 1; if (m === 'libre') N.main = Object.keys(E).length > 0; if (m !== 'tuto') tuto.arreter(); voir(true); if (S) composer(); essaye?.surMode(m) }
function voir(dire) {
  if (mode.startsWith('test')) { corps.dataset.mode = mode; $('#gestes').hidden = $('#pas').hidden = true; return }
  let t, p = '', c = '', b = '', b1 = '', b2 = ''; const k = (a, z) => tel && Tx[a + 'Tel'] ? Tx[a + 'Tel'] : Tx[z || a];
  if (mode === 'accueil') { t = k('titre'); p = Tx.chapo; b = k('camera') }
  else if (mode === 'demande') { t = k('demande'); p = Tx.demande2; b1 = Tx.annuler } else if (mode === 'charge') { t = Tx.charge; p = Tx.charge2(tel ? 12 : 16); b1 = Tx.annuler }
  else if (mode === 'erreur') { t = Tx[panne]; p = panne === 'refus' ? Tx['refus' + NAV] : panne === 'systeme' ? /Mac/.test(UA) ? Tx.systemeMac : Tx.systemeAutre : k(panne + '2'); b = Tx.encore }
  else if (mode === 'tuto') { const e = tuto.etape; t = tuto.bien ? Tx.bien : Tx[e]; p = tuto.bien ? e === 'pointe' ? N.dit + '.' : Tx['bien' + maj(e)] : Tx[e + '2']; c = tuto.conseil; b1 = Tx.passer; b2 = Tx.couper }
  else { t = N.main ? Tx.libre : Tx.leve; c = conseil; b1 = Tx.revoir; b2 = Tx.couper }
  if (!corps.classList.contains('metal')) ecrire($('#titre'), t); montrerSi($('#chapo'), p); montrerSi($('#conseil'), c && Tx[c]); $('#camera').hidden = !b; ecrire($('#camera-t'), b); montrerSi($('#vie'), b && k('vie')); montrerSi($('#b1'), b1); montrerSi($('#b2'), b2);
  corps.dataset.mode = mode; $('#gestes').hidden = mode !== 'libre'; $('#pas').hidden = mode !== 'tuto'; if (mode === 'tuto') ecrire($('#sur'), Tx.sur(tuto.i + 1, ETAPES.length)); ecrire($('#demarrer'), M.tourne ? Tx.arreter : Tx.demarrer); ecrire($('#traverser'), M.voit ? Tx.refermer : Tx.traverser);
  if (dire) ecrire($('#dit'), [t, p, c && Tx[c]].filter(Boolean).join(' '));
}
const cases = [...document.querySelectorAll('#gestes li')]; cases.forEach(n => { n.innerHTML = croquis(mainSimulee(POSES[n.dataset.g], { x: 0, y: 0, ty: n.dataset.g === 'pince' ? 40 : 0 })) + '<b></b><span></span>' });
function traduire() { Tx = textes[lang]; document.documentElement.lang = lang; document.querySelectorAll('[data-t]').forEach(n => ecrire(n, Tx[n.dataset.t])); ecrire($('#langue'), lang === 'fr' ? 'English' : 'Français'); $('#langue').lang = lang === 'fr' ? 'en' : 'fr'; cases.forEach(n => { const [a, b] = Tx.b[n.dataset.g]; ecrire(n.querySelector('b'), a); ecrire(n.querySelector('span'), b) }); LIGNES.forEach(l => { l.n.textContent = Tx.noms[l[0]]; l.w = 0 }); voir() }

// ---------- la caméra : on la demande, on dit ce qui la bloque, on repart seul quand elle revient
let essai = 0, fermer = null, tex = null;
async function allumer() {
  const moi = ++essai; try {
    const f = await ouvrirCamera($('#video'), { leger: tel, surMains(m) { if (moi === essai) { suivi.voir(m, maintenant()); suivi.images = (suivi.images || 0) + 1; essaye?.surImage(m) } }, surEtape(e) { if (moi === essai) aller(e) }, surFin(e) { if (moi === essai) echouer(e ? 'panne' : 'coupee') } });
    if (moi !== essai) return f(); fermer = f; S.video(tex ||= new T.VideoTexture($('#video'))); suivi.vider(); commande.poser(REPOS); M.but = REPOS; if (essaye?.attend) aller('test'); else if (fait) aller('libre'); else { tuto.commencer(); aller('tuto') }
  } catch (e) { if (moi === essai) { console.info('caméra :', e.name, e.message); echouer(raison(e)) } }
}
function eteindre() { essai++; fermer?.(); fermer = null; suivi.vider(); M.tourne = M.voit = false; M.butZoom = 1; for (const c in E) partir(c) }
function echouer(r) { eteindre(); panne = r; if (mode === 'erreur') voir(true); else aller('erreur') }
$('#camera').onclick = allumer; $('#langue').onclick = () => { lang = lang === 'fr' ? 'en' : 'fr'; try { localStorage.setItem('langue', lang) } catch { } traduire(); if (S) composer() };
$('#b1').onclick = () => { if (mode === 'tuto') { fait = true; aller('libre') } else if (mode === 'libre') { tuto.commencer(); aller('tuto') } else { eteindre(); aller('accueil') } }; $('#b2').onclick = () => { eteindre(); aller('accueil') };
$('#demarrer').onclick = () => { M.tourne = !M.tourne; voir() }; $('#traverser').onclick = () => { M.voit = !M.voit; voir() };
navigator.permissions?.query({ name: 'camera' }).then(p => { p.onchange = () => { if (p.state === 'granted' && mode === 'erreur' && /refus|systeme/.test(panne)) allumer() } }).catch(() => { });
navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (mode === 'erreur' && /absente|coupee/.test(panne)) allumer() });

// ---------- les mains : de la reconnaissance à la commande. E.droite et E.gauche sont là, ou n'existent pas
const E = {}, A = V(), COUDE = V();
function placer(m, dt, t) {
  const i = m.cote === 'gauche' ? 0 : 1, neuve = !E[m.cote], e = E[m.cote] ||= { i, id: m.id, cote: m.cote, P: Array.from({ length: 21 }, V), E: Array.from({ length: 21 }, () => ({ x: 0, y: 0 })), vie: 0, force: 0, cadran: 0, eventail: 0, serre: 0, o: V(), pose: '' };
  const cad = m.simulee ? aspect : cam.cadre, k = m.simulee || aspect < cad ? 1 : aspect / cad, h = S.haut(ZM); // l'image de la webcam remplit l'écran : la main et sa lumière tombent au même endroit
  m.pts.forEach((p, n) => { const x = (p.x - cad / 2) * k, y = (p.y - .5) * k; e.P[n].set(x * h, y * h, ZM + p.z * k * h); e.E[n].x = x / aspect + .5; e.E[n].y = y + .5 });
  e.simulee = !!m.simulee; e.L = m.L * k * h; e.Le = m.L * k; e.L0 = m.L; e.ouv = m.ouv; e.angle = m.angle; e.hors = m.pts.filter(p => p.x < 0 || p.x > cad || p.y < 0 || p.y > 1).length; if (m.pose !== e.pose) { e.pose = m.pose; e.tPose = t; if (!neuve && t - (M.tOnde || -9) > .8) onde(e) }
  const pince = e.pose === 'pince', poing = e.pose === 'poing'; e.poing = poing; e.vie = Math.min(1, e.vie + dt * 2.2); e.force = vers(e.force, pince ? 1 : 0, 18, dt); e.cadran = vers(e.cadran, e.pose === 'ouverte' ? 1 : 0, 9, dt); e.eventail = vers(e.eventail, e.pose === 'ouverte' ? 1 : 0, 9, dt); e.serre = vers(e.serre, pince || poing ? 1 : 0, 14, dt);
  const a = ancre(e.E, 0); e.x = a.x; e.y = a.y; e.o.copy(e.P[4]).add(e.P[8]).multiplyScalar(.5); if (poing) e.o.copy(e.P[9]); { const haut = e.E[9].y + e.Le * 2.1; e.place = vers(e.place ?? 1, haut < .93 ? 1 : 0, 10, dt) } // le cadran n'apparaît que s'il tient dans l'écran
  if (m.simulee) chair(e, m.y); else S.masque(i, e.E, e.Le * .15);
  // pincer tourne le moteur, où que soit la main : elle n'attrape plus les fenêtres, qui avalaient le geste
  if (pince && !e.moteur) { e.ax = e.x; e.ay = e.y; e.aa = m.angle; M.om.set(0, 0, 0) } e.moteur = pince; if (neuve) onde(e);
}
function partir(c) { const e = E[c]; if (!e) return; delete E[c]; if (e.simulee) cacher(); S.masque(e.i, null) }
// la main en volume : elle ne sert qu'à montrer un geste
function chair(e, y) { const H = S.mains[1]; if (!H) return; H.groupe.visible = y > -.3; H.poser(e.P); H.bras.poser(COUDE.set(.1, -1, .16).normalize(), 6); A.subVectors(e.P[0], e.P[9]).normalize(); S.coupe[2].set(e.P[0].x, e.P[0].y, e.P[0].z, e.L); S.coupe[3].set(A.x, A.y, A.z, 0) }
const cacher = () => { if (S.mains[1]) S.mains[1].groupe.visible = false; S.coupe[2].w = 0 };
// une onde de lumière part de la main et traverse le moteur : chaque geste compris se voit
function onde(e = Object.values(E)[0]) { if (e) M.d.copy(e.P[9]); M.rev = calme ? 30 : 0; M.tOnde = maintenant() }

let duo = null;
function commander(la, dt, t) {
  const tient = la.filter(e => e.moteur); let mu = false; M.tour = 0; M.but = commande.pas(la, t);
  if (tient.length === 2) { // deux pinces : les écarter agrandit
    const [a, b] = tient, d = Math.hypot((a.x - b.x) * aspect, a.y - b.y), an = Math.atan2(b.y - a.y, (b.x - a.x) * aspect); duo ||= { d, an, z: M.butZoom }; M.butZoom = borne(duo.z * d / Math.max(duo.d, .05), .8, 1.9); let da = an - duo.an; da = Math.atan2(Math.sin(da), Math.cos(da)); tourner(AZ, da * .9); M.tour += Math.abs(da); duo.an = an; mu = true; tient.forEach(e => { e.ax = e.x; e.ay = e.y; e.aa = e.angle });
  } else { duo = null; for (const e of tient) { const dx = (e.x - e.ax) * aspect, dy = e.y - e.ay, da = e.aa - e.angle; e.ax = e.x; e.ay = e.y; e.aa = e.angle; tourner(AY, dx * 5); tourner(AX, -dy * 5); tourner(AZ, da * .9); M.tour += Math.hypot(dx, dy) * 5; const u = 1 - Math.exp(-dt * 12); M.om.x += (-dy * 5 / dt - M.om.x) * u; M.om.y += (dx * 5 / dt - M.om.y) * u; mu = true } }
  if (mu) M.libre = 0; else { M.libre += dt; M.om.multiplyScalar(Math.exp(-dt * 2.4)); if (M.om.lengthSq() > 1e-4) { tourner(AY, M.om.y * dt); tourner(AX, M.om.x * dt) } if (!la.length && M.libre > 3 || mode !== 'libre' && mode !== 'tuto' && M.libre > 1.4) { M.cible.slerp(POSE(), 1 - Math.exp(-dt * 1.6)); if (!la.length) M.butZoom = 1 } }
}

// ---------- la main qui montre : à l'arrivée elle commande vraiment le moteur, dans le tuto elle fait seulement voir le geste demandé
let demo = null, cleDemo = ''; const G = () => S.centre, base = { x: .5, y: -.45, taille: .15 };
const coin = () => { if (petit && portrait) return { x: .5, y: .15, taille: .085 }; const libre = 1 - $('.actions').getBoundingClientRect().bottom / innerHeight, taille = borne(libre * .3, .08, .15); return { x: Math.min(.17, 230 / innerWidth), y: Math.max(.1, libre - 1.4 * taille - .02), taille } }; // sous le texte, sans jamais le toucher
const PARTITION = {
  accueil() { const p = (x, y) => ({ ax: G().x + x * (portrait ? .8 : 1), ay: G().y + y }), o = { x: G().x + (portrait ? .1 : .11), y: G().y - .17 }; if (calme) return [{ ms: 1, ...o, pose: 'ouverte' }, { ms: 1e9 }]; return [{ ms: 1, x: o.x, y: -.45, pose: 'ouverte' }, { ms: 1100, ...o, tz: 4 }, { ms: 1500 }, { ms: 620, pose: 'poing', tz: -2 }, { ms: 1300 }, { ms: 620, pose: 'ouverte', tz: 4 }, { ms: 1700 }, { ms: 520, ...p(.12, -.05), tz: -4, pose: 'approche' }, { ms: 260, pose: 'pince', vif: 1.5 }, { ms: 1400, ...p(-.1, .02), tz: -22, arc: .06, pose: 'pince' }, { ms: 1300, ...p(.1, -.05), tz: -4, pose: 'pince' }, { ms: 300, pose: 'approche', vif: 1.6 }, { ms: 700, y: -.45, pose: 'repos' }, { ms: 900 }] },
  montre: () => [{ ms: 1, ...base, pose: 'ouverte' }, { ms: 900, ...coin(), tz: 0 }, ...[0, 1, 2, 3, 4, 5].flatMap(() => [{ ms: 700, tz: -14 }, { ms: 700, tz: 12 }, { ms: 700, tz: -8 }, { ms: 1800, tz: 0 }])],
  ferme: () => [{ ms: 1, ...base, pose: 'ouverte' }, { ms: 700, ...coin() }, ...[0, 1, 2, 3, 4, 5].flatMap(() => [{ ms: 620, pose: 'poing' }, { ms: 1100 }, { ms: 450, pose: 'ouverte' }, { ms: 500 }])],
  ouvre: () => [{ ms: 1, ...base, pose: 'poing' }, { ms: 700, ...coin() }, ...[0, 1, 2, 3, 4, 5].flatMap(() => [{ ms: 560, pose: 'ouverte' }, { ms: 1300 }, { ms: 450, pose: 'poing' }, { ms: 400 }])],
  pointe: () => { const c = coin(); return [{ ms: 1, ...base, pose: 'pointe' }, { ms: 700, x: c.x, y: c.y }, ...[0, 1, 2, 3, 4, 5].flatMap(() => [{ ms: 700, x: c.x + .025, y: c.y + .02, tz: -10 }, { ms: 700 }, { ms: 700, x: c.x - .02, y: c.y, tz: 6 }, { ms: 600 }])] },
  pince: () => { const c = coin(), l = portrait ? .16 : .05; return [{ ms: 1, ...base, ty: 38, pose: 'approche' }, { ms: 700, x: c.x - l, y: c.y }, ...[0, 1, 2, 3, 4, 5].flatMap(() => [{ ms: 260, pose: 'pince' }, { ms: 250 }, { ms: 1000, x: c.x + l, tz: -8 }, { ms: 250 }, { ms: 260, pose: 'approche' }, { ms: 600, x: c.x - l, tz: 4 }])] },
};
function demontrer(dt, t) { // rend la main de l'arrivée, celle qui commande ; celle du tuto n'est qu'une image
  const cle = !filme() ? 'accueil' : mode === 'tuto' && !tuto.bien ? tuto.etape + (tuto.conseil ? '!' : '') : ''; if (cle !== cleDemo) { cleDemo = cle; demo = null; if (E.droite?.simulee) partir('droite'); cacher(); if (cle) { base.x = cle === 'accueil' ? G().x + .1 : coin().x; const taille = cle === 'accueil' ? portrait ? .1 : petit ? .14 : .155 : coin().taille; demo = { taille, j: jouer(PARTITION[cle.replace('!', '')](), { boucle: true, cadre: () => ({ aspect, taille }) }), pose: '' } } }
  if (!demo) return null; const e = demo.j.avancer(dt), pts = points(e, t, { aspect, taille: demo.taille }); if (cle !== 'accueil') { const h = S.haut(ZM), f = demo.e ||= { P: Array.from({ length: 21 }, V), L: demo.taille * h }; pts.forEach((p, n) => f.P[n].set((p.x - aspect / 2) * h, (p.y - .5) * h, ZM + p.z * h)); chair(f, e.y); return null }
  if (e.y < -.3) { cacher(); return null } const l = lire(pts, demo.pose); demo.pose = l.pose; return { cote: 'droite', pts, simulee: true, y: e.y, ...l };
}

// ---------- pointer : le rayon part de l'oeil, passe par le bout de l'index, et s'arrête sur la première pièce. À côté du moteur, il prend la plus proche.
const O = V(), R1 = new T.Ray(), R2 = new T.Ray(), I = new T.Matrix4(), M4 = new T.Matrix4(), a3 = V(), b3 = V(), c3 = V(), pi = V(); let tVise = -9, autre = null;
function viser(x, y) {
  O.set(x * 2 - 1, y * 2 - 1, .5).unproject(S.cam); R1.origin.copy(S.cam.position); R1.direction.copy(O).sub(S.cam.position).normalize(); let best = null, bd = 1e9, pres = null, pd = 1e9;
  for (const ty of S.moteur.types) { if (M.travers > .5 && !ty.dedans) continue; const g = ty.geo, ix = g.index?.array, p = g.attributes.position, n = ix ? ix.length : p.count; for (let k = 0; k < ty.n; k++) {
    M4.multiplyMatrices(S.U.uMoteur.value, ty.mat[k]); R2.copy(R1).applyMatrix4(I.copy(M4).invert()); if (R2.intersectBox(g.boundingBox, pi)) for (let i = 0; i < n; i += 3) { a3.fromBufferAttribute(p, ix ? ix[i] : i); b3.fromBufferAttribute(p, ix ? ix[i + 1] : i + 1); c3.fromBufferAttribute(p, ix ? ix[i + 2] : i + 2); if (R2.intersectTriangle(a3, b3, c3, false, pi)) { const d = pi.applyMatrix4(M4).distanceTo(R1.origin); if (d < bd) { bd = d; best = { ty, k } } } }
    if (!ty.dedans || M.ecart > .4 || M.travers > .5) { const c = S.ecran(S.piece(ty, k, A)), d = Math.hypot((c.x - x) * aspect, c.y - y); if (d < pd) { pd = d; pres = { ty, k } } } } }
  return best || pres;
}
const nomDe = ty => Tx.noms[ty.nom] || Tx.noms.tige; // les tiges de gauche et de droite sont deux formes, un seul nom
function pointer(la, dt, t) {
  const e = la.find(e => e.pose === 'pointe'); if (!e) { M.vise = null; autre = null; tVise = -9 }
  else if (t - tVise > .07) { tVise = t; const b = S.ecran(e.P[8]), v = viser(borne(b.x, .02, .98), borne(b.y, .02, .98)); if (!M.vise || v.ty === M.vise) { M.vise = v.ty; M.quel = v.k; autre = null } else if (!autre) autre = { t }; else if (t - autre.t > .1) { M.vise = v.ty; M.quel = v.k; autre = null } } // une pièce ne change que si le doigt l'a vraiment quittée
  for (const ty of S.moteur.types) ty.vise = vers(ty.vise, ty === M.vise ? 1 : 0, 16, dt); M.montre = vers(M.montre || 0, M.vise ? 1 : 0, 16, dt); if (M.vise) { ecrire(nomN, nomDe(M.vise)); N.dit = nomN.textContent; nomN.w = nomN.offsetWidth }
  if (e && M.vise) { S.piece(M.vise, M.quel, O); const p = S.ecran(O), b = S.ecran(e.P[8]), W = innerWidth, H = innerHeight, k = M.montre; S.devant.ligne(e.P[8], O, 2, 1.1 * k); S.devant.arc(O, AX, AY, .16, 0, 6.2832, 2, 1.3 * k, 0, null, .2);
    const haut = p.y > b.y, x = borne(p.x * W - (nomN.w || 0) / 2, 20, W - (nomN.w || 0) - 20), y = borne((1 - p.y) * H + (haut ? -74 : 34), 70, H - (mode === 'libre' ? 160 : 80)), s = nomN; s.x = s.x === undefined || k < .15 ? x : vers(s.x, x, 14, dt); s.y = s.y === undefined || k < .15 ? y : vers(s.y, y, 14, dt) }
  poserTxt(nomN, nomN.x || 0, nomN.y || 0, M.montre);
}

// ---------- le nom des pièces
// [pièce, laquelle, où : -1 au-dessus, 1 au-dessous, 0 sur le côté, rayon de la pièce]
const LIGNES = [['moyeu', 0, 1, .17], ['nez', 0, -1, .45], ['came', 0, 1, .31], ['culasse', 0, 0, .16], ['bougie', 4, 0, .05], ['turbine', 0, -1, .285], ['fond', 0, 1, .45], ['echappement', 0, -1, .78]], zone = $('#noms'); let blocs = [];
const texte = (c = '') => { const n = document.createElement('span'); n.className = c; zone.append(n); return n }, angles = [texte('angle'), texte('angle')], regleN = texte('angle'), nomN = texte('nom'); regleN.style.fontSize = '18px'; LIGNES.forEach(l => { l.n = texte(); l.o = 0 });
const px = (x, y) => ({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2, z: 0 }), poserTxt = (n, x, y, o) => { n.style.opacity = o.toFixed(2); if (o > .01) n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` };
function etiquettes(dt, la) {
  const W = innerWidth, H = innerHeight, k = borne((M.ecart - .8) / .16, 0, 1), cx = S.centre.x * W, vifs = !la.some(e => e.pose === 'pointe'), ech = S.base * S.echelle / S.haut(0) * H, coupe = (r, b) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1];
  if (k > 0 || LIGNES.some(l => l.o > .01)) for (const l of LIGNES) {
    if (!l.w) l.w = l.n.offsetWidth; const t = S.moteur.par[l[0]], p = S.ecran(S.piece(t, l[1], A)), cy = l[2]; l.px = p.x * W; l.py = (1 - p.y) * H; const c = l.px < cx ? -1 : 1;
    const ax = cy ? l.px : l.px + c * (l[3] * ech + 26), ay = cy ? l.py + cy * (l[3] * ech * 1.12 + 26) : l.py - 16; if (l.o < .02 || l.x === undefined) { l.x = ax; l.y = ay } else { l.x = vers(l.x, ax, 14, dt); l.y = vers(l.y, ay, 14, dt) }
    const x0 = cy ? l.x - l.w / 2 : c > 0 ? l.x + 8 : l.x - 8 - l.w, r = [x0 - 6, l.y - 11, x0 + l.w + 6, l.y + 11];
    const gene = r[0] < 8 || r[2] > W - 8 || r[1] < 60 || r[3] > H - 20 || blocs.some(b => coupe(r, b)) || la.some(e => e.E.some(q => q.x * W > r[0] - 18 && q.x * W < r[2] + 18 && (1 - q.y) * H > r[1] - 18 && (1 - q.y) * H < r[3] + 18)) || LIGNES.some(o => o !== l && o.o > l.o && o.r && coupe(r, o.r)); l.r = r;
    l.o = vers(l.o, k > .5 && vifs && !gene && !(portrait && ['bougie', 'came', 'fond'].includes(l[0])) ? 1 : 0, 9, dt); poserTxt(l.n, x0, l.y - 10, l.o);
    if (l.o > .02) { const a = cy ? px(l.px, l.py + cy * l[3] * ech * .9) : px(l.px + c * l[3] * ech * .8, l.py), f = cy ? px(l.x, l.y - cy * 13) : px(l.x, l.y); S.devant.ligne(a, f, 1, .8 * l.o, 0, 1) } }
}

// ---------- la mise en place : où vit le moteur selon ce que la page dit
const but = { x: .5, y: .5, base: 1.7 };
function composer(net, garde) {
  const w = Math.max(innerWidth, 320), h = Math.max(innerHeight, 320); petit = w < 700 || h < 480; portrait = w / h < .8; aspect = w / h; S.cadrer(w, h, Math.min(devicePixelRatio, densite)); F.placer(petit ? null : [[1, .1], [1, .5]]);
  if (petit && portrait) { const a = $('.voix h1').parentNode, haut = (mode === 'accueil' || mode === 'erreur' ? $('#chapo') : $('.actions')).getBoundingClientRect().bottom, bas = mode === 'libre' ? $('#gestes').getBoundingClientRect().top : mode === 'tuto' ? h * .74 : a && !$('#camera').hidden ? $('#camera').getBoundingClientRect().top : h - 40; but.x = .5; but.y = 1 - (haut + bas) / 2 / h; but.base = Math.min(.45 * S.haut(0) * aspect, (bas - haut) / h * S.haut(0) * .5) }
  else { const m = mode === 'libre' ? 'libre' : mode === 'tuto' || mode === 'test' ? 'tuto' : 'accueil'; but.x = { accueil: petit ? .74 : .685, tuto: petit ? .74 : .62, libre: petit ? .6 : .5 }[m]; but.y = m === 'libre' ? .55 : .5; but.base = petit ? 1.6 : w < 1100 ? 1.35 : { accueil: 1.85, tuto: 1.9, libre: 1.75 }[m] }
  if (net) { S.centre = { x: but.x, y: but.y }; S.base = but.base } if (!garde) cleDemo = '?';
}
const mesurerBlocs = () => { const r = n => { if (!n || !n.offsetParent && getComputedStyle(n).position !== 'fixed') return null; const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); return b.width ? [b.left - 10, b.top - 6, b.right + 10, b.bottom + 6] : null }; blocs = [...['#titre', '#chapo', '#conseil', '.actions', 'header', '#gestes', '#test'].map(s => r($(s))), ...(mode === 'libre' && !petit ? F.rects().map((b, i) => Object.assign(b, { tenue: !!F.F[i].prise })) : [])].filter(Boolean) };
// les fenêtres se rangent aussi à la souris, par leur titre : c'est tout ce que la souris fait
let tire = null; addEventListener('pointerdown', e => { if (e.button || mode !== 'libre' || !e.target.closest?.('.fen h2')) return; tire = F.sous(e.clientX, e.clientY, 0); if (tire) F.saisir(tire, e.clientX, e.clientY) }); addEventListener('pointermove', e => { if (tire) F.mener(tire, e.clientX, e.clientY, 1 / 60) }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (tire) { F.lacher(tire); tire = null } });

// ---------- ce qu'on lit, et rien d'autre que ce qui est mesuré
const C = { g: $('#v-geste'), o: $('#v-ouv'), p: $('#v-poi'), d: $('#v-dist'), i: $('#v-ips'), pi: $('#v-pie'), e: $('#v-eca'), v: $('#v-vit') }; let ips = 0, nImg = 0, tImg = performance.now(), dernier = -1, vide = 0, gene = '', tGene = 0;
const degres = a => { const d = Math.round(a * 180 / Math.PI); return (d < 0 ? '−' : '') + Math.abs(d) + '°' }, nombre = (x, n) => x.toLocaleString(lang, { minimumFractionDigits: n, maximumFractionDigits: n });
function lireTout(la, dt, t) {
  const e = la.find(e => e.i) || la[0], [a, b] = la, dis = b ? a.o.distanceTo(b.o) / ((a.L + b.L) / 2) : 0;
  angles.forEach((n, i) => { const h = la.find(e => e.i === i); if (h && !h.simulee && h.vie > .6 && h.cadran * h.place > .5 && !portrait) { ecrire(n, degres(h.angle)); const c = h.P[0].clone().lerp(h.P[9], .5), r = 1.98 * h.L, an = Math.PI / 2 - h.angle, p = S.ecran(c.add(A.set(Math.cos(an) * r, Math.sin(an) * r, 0))); poserTxt(n, p.x * innerWidth - n.offsetWidth / 2, (1 - p.y) * innerHeight - 10, 1) } else poserTxt(n, 0, 0, 0) });
  if (b) { ecrire(regleN, nombre(dis, 1) + ' ' + Tx.paumes); const p = S.ecran(A.copy(a.o).lerp(b.o, .5)); poserTxt(regleN, p.x * innerWidth - regleN.offsetWidth / 2, (1 - p.y) * innerHeight + 12, 1) } else poserTxt(regleN, 0, 0, 0);
  if (dernier >= 0 && t - dernier < .09) return; dernier = t; mesurerBlocs(); // dix lectures par seconde suffisent à l'oeil
  if (mode === 'tuto') [...$('#pas').querySelectorAll('i')].forEach((n, i) => n.style.setProperty('--p', i < tuto.i || i === tuto.i && tuto.bien ? 1 : i === tuto.i ? tuto.part.toFixed(2) : 0)); if (mode !== 'libre') return;
  const agit = la.find(e => !/ouverte|poing/.test(e.pose)) || e; cases.forEach(n => { const g = n.dataset.g, oui = !!agit && agit.pose === g; n.classList.toggle('oui', oui); ecrire(n.querySelector('span'), oui && g === 'pointe' && M.vise ? nomDe(M.vise) : Tx.b[g][1]) });
  ecrire(C.g, e ? Tx.g[e.pose] || '' : Tx.aucune); ecrire(C.o, e ? Math.round(e.ouv * 100) + ' %' : '0 %'); ecrire(C.p, e ? degres(e.angle) : '0°'); ecrire(C.d, b ? nombre(dis, 1) + ' ' + Tx.paumes : '0'); $('#l-dist').hidden = !b; $('#l-ips').hidden = manuel || !ips; ecrire(C.i, String(ips)); ecrire(C.pi, String(S.moteur.piece)); ecrire(C.e, Math.round(borne(M.ecart, 0, 1) * 100) + ' %'); ecrire(C.v, Math.round(M.tours) + ' ' + Tx.tr);
}
function guider(la, dt) { // le tuto, et ce qui empêche de voir la main
  const e = la[0], L = e?.L0 || 0, g = !e ? '' : e.hors > 6 ? 'bord' : L > .75 ? 'pres' : L < .07 ? 'loin' : ''; tGene = g && g === gene ? tGene + dt : 0; gene = g; vide = e ? 0 : vide + dt; // une gêne ne se dit que si elle dure
  const f = { la: !!e, pose: e?.pose, ecart: M.ecart, vise: !!M.vise, tourne: M.tour, gene: tGene > 1 ? g : '', lum: cam.lum }; if (mode === 'tuto') tuto.pas(dt, f); else if (mode === 'libre') { const c = conseiller(f, vide), main = vide < .8; if (c !== conseil || main !== N.main) { conseil = c; N.main = main; voir(!!c) } }
}

// ---------- l'image
let densite = 1.5, av = 0, lent = 0; const regard = { x: 0, y: 0 }, H = V(), K = V();
function image(now) {
  if (!manuel) requestAnimationFrame(image); if (document.hidden) { av = now; return } const brut = (now - av) / 1000; if (brut < .0125 && !manuel) return; const dt = borne(brut, .001, .05), reel = borne(brut, .001, .4), t = now / 1000; av = now;
  nImg++; const r = performance.now(); if (r - tImg > 700) { ips = Math.round(nImg * 1000 / (r - tImg)); nImg = 0; tImg = r } if (!manuel) { lent += ((brut > .026 ? 1 : 0) - lent) * .015; if (lent > .6 && densite > 1) { densite = 1; lent = 0; S.cadrer(innerWidth, innerHeight, Math.min(devicePixelRatio, 1)) } }
  S.autour.vider(); S.devant.vider(); S.centre.x = vers(S.centre.x, but.x, 4, dt); S.centre.y = vers(S.centre.y, but.y, 4, dt); S.base = vers(S.base, but.base, 4, dt);
  const d = demontrer(reel, t), vues = filme() ? suivi.presentes(maintenant()).filter(s => s.pose) : d ? [d] : []; for (const c of ['gauche', 'droite']) if (E[c] && !vues.some(m => m.cote === c && m.id === E[c].id && !!m.simulee === E[c].simulee)) partir(c); vues.forEach(m => placer(m, dt, t)); const la = Object.values(E); commander(la, dt, t);
  M.rev = calme ? 30 : Math.min(16, M.rev + dt * (3.4 + M.rev * 2.6)); S.U.uRev.value.set(M.d.x, M.d.y, M.d.z, M.rev); S.U.uVeille.value = vers(S.U.uVeille.value, 1, 3, dt); // une fois allumé, le moteur le reste : l'onde s'ajoute, elle n'éteint plus rien
  S.U.uPince.value.forEach((p, i) => { if (!la.some(e => e.i === i)) p.w = vers(p.w, 0, 10, dt) });
  // le moteur, amorti
  const w = 11; M.vit += ((M.but - M.ecart) * w * w - 2 * w * .92 * M.vit) * dt; M.ecart = borne(M.ecart + M.vit * dt, 0, 1.04); M.zoom = vers(M.zoom, M.butZoom, 9, dt); M.tours = vers(M.tours, M.metal >= 0 ? 110 : M.tourne ? 60 : 8, M.tourne ? 1.6 : 1.1, dt); M.angle += M.tours * 2 * Math.PI / 60 * dt; M.travers = vers(M.travers, M.voit ? 1 : 0, 5, dt);
  // les cornes, tenues un quart de seconde
  const cornu = la.find(e => e.pose === 'cornes' && t - e.tPose > .25); if (cornu && M.metal < 0 && !cornu.joue && (mode === 'libre' || mode === 'test')) { M.metal = 0; cornu.joue = true } la.forEach(e => { if (e.pose !== 'cornes') e.joue = false });
  let secoue = 0, bond = 0; if (M.metal >= 0) { M.metal += dt; const u = M.metal, env = borne(u / .3, 0, 1) * borne((3.1 - u) / .7, 0, 1); S.U.uMetal.value = env; if (!calme) { secoue = Math.sin(u * 2 * Math.PI * 1.7) * .5 * env; bond = (.5 - .5 * Math.cos(u * 2 * Math.PI * 1.7)) * .2 * env } if (u > 3.1) { M.metal = -1; S.U.uMetal.value = 0 } } const metal = M.metal >= .05 && M.metal < 2.9; if (metal !== !!N.metal) { N.metal = metal; corps.classList.toggle('metal', metal); if (metal && mode === 'libre') $('#titre').textContent = Tx.metal; else voir() }
  const e = la[0], cible = e ? { x: e.x - .5, y: e.y - .5 } : { x: 0, y: 0 }, kr = calme ? 0 : filme() ? .3 : 1; regard.x = vers(regard.x, cible.x * kr, 2.6, dt); regard.y = vers(regard.y, cible.y * kr, 2.6, dt); S.cam.position.set(regard.x * .9, regard.y * .6, S.cam.position.z); S.cam.lookAt(0, 0, 0); S.cam.updateMatrixWorld();
  // rien ne peut faire disparaître le moteur : une valeur perdue revient à sa place de départ
  if (!Number.isFinite(M.ecart + M.vit + M.but)) { M.ecart = M.but = REPOS; M.vit = 0; commande.poser(REPOS) } if (!Number.isFinite(M.zoom + M.butZoom)) M.zoom = M.butZoom = 1; if (!Number.isFinite(M.angle + M.tours)) { M.angle = 0; M.tours = 8 } if (!Number.isFinite(M.om.lengthSq())) M.om.set(0, 0, 0); if (!Number.isFinite(M.cible.length()) || M.cible.length() < .1) M.cible.copy(POSE()); M.cible.normalize(); if (!Number.isFinite(S.q.length())) S.q.copy(M.cible); if (!Number.isFinite(regard.x + regard.y)) regard.x = regard.y = 0;
  // un poing serre le moteur : il se tasse un peu et brille, même s'il était déjà monté
  M.serre = vers(M.serre, la.some(e => e.poing) && M.ecart < .3 ? 1 : 0, 10, dt); S.U.uForce.value = 1 + .45 * M.serre; { const pres = la.reduce((m, e) => Math.max(m, e.simulee ? 0 : borne((e.Le - .26) / .2, 0, 1)), 0); S.pres(M.pres = vers(M.pres || 0, pres, 6, dt)) }
  S.q.slerp(Qt.setFromAxisAngle(AX, secoue).multiply(M.cible), 1 - Math.exp(-dt * 15)); { const l = Math.max(.45, S.tenir(blocs.filter(b => !b.tenue), innerWidth, innerHeight, S.base * (M.tient ?? 1)) / S.base), b = Math.min(1 - .3 * M.ecart, l); M.tient = M.tient === undefined ? b : vers(M.tient, b, b < M.tient ? 24 : 3, dt) } S.echelle = M.zoom * M.tient * (1 - .06 * M.serre); S.placer(); S.moteur.poser(M.angle, Math.min(1, M.ecart + bond)); pointer(la, dt, t);
  for (const ty of S.moteur.types) { const x = M.travers, g = (ty.dedans ? 1 + .5 * x : 1 - .93 * x) * (1 - .6 * M.montre * (1 - ty.vise)); ty.fond.visible = ty.dedans || x < .4; for (let k = 0; k < ty.n; k++) { let feu = 0; if (M.tours > 14 && (ty.nom === 'cylindre' || ty.nom === 'culasse' || ty.nom === 'piston')) { const ph = T.MathUtils.euclideanModulo(M.angle + k * 2 * Math.PI / 9 + (k % 2) * 2 * Math.PI, 4 * Math.PI); feu = Math.min(1, ph / .35) * Math.exp(-ph * 1.1) * borne((M.tours - 14) / 40, 0, 1) } ty.aE.setXYZW(k, g * (1 + feu * .9), ty.vise * (ty === M.vise && k !== M.quel ? .6 : 1.15) + feu * .22, feu * .55, 1 + 6 * x) } }
  // les axes de l'éclaté : chaque pièce garde un fil vers sa place
  if (M.ecart > .06) { const f = Math.min(1, M.ecart * 1.4) * .34 * (1 - .6 * S.U.uMetal.value), m = S.U.uMoteur.value; const b = S.moteur.par; H.set(0, 0, -.5 + b.echappement.ax * M.ecart).applyMatrix4(m); K.set(0, 0, .95 + b.moyeu.ax * b.moyeu.e).applyMatrix4(m); S.autour.ligne(H, K, 1, f); for (let k = 0; k < 9; k++) { const a = -k * S.moteur.PAS, r1 = .95 + 1.02 * b.bougie.e; H.set(-Math.sin(a) * .62, Math.cos(a) * .62, 0).applyMatrix4(m); K.set(-Math.sin(a) * r1, Math.cos(a) * r1, 0).applyMatrix4(m); S.autour.ligne(H, K, 1, f) } }
  la.forEach(e => { dessinerReperes(S, e, e.i); if (e.moteur && e.force > .1) dessinerLien(S, e.o, S.corps, e.force * .9, t); S.U.uPince.value[e.i].set(e.o.x, e.o.y, e.o.z, Math.max(e.force, .8 * e.serre) * 1.6) }); if (la.length === 2) dessinerRegle(S, la[0].o, la[1].o, (la[0].L + la[1].L) / 2, Math.min(la[0].vie, la[1].vie));
  F.pas(dt, regard); etiquettes(dt, la); guider(la, reel); lireTout(la, dt, t);
  S.web = vers(S.web, filme() ? 1 : 0, 3, dt); if (S.web < .002) S.web = 0; if (S.web) { const a = cam.cadre; S.cadre.set(aspect > a ? 1 : aspect / a, aspect > a ? a / aspect : 1); const f = la.find(e => e.force > .05); S.foyer.set(f ? f.x : S.foyer.x, f ? f.y : S.foyer.y, 26, f ? f.force * 1.1 : 0) }
  S.dessiner(t, 1 + .25 * M.ecart); essaye?.surDessin(la, reel);
}
S = await creerScene($('#scene'), { teinte: P0.get('teinte') ? '#' + P0.get('teinte') : undefined }); F = creerFenetres(['#f-main', '#f-moteur'].map($), { calme }); traduire(); composer(true); await document.fonts.ready; composer(true); M.cible.copy(POSE()); S.q.copy(M.cible); addEventListener('resize', () => composer(true));
if (!manuel) { av = performance.now(); requestAnimationFrame(image) } corps.classList.add('pret'); window.HANDS = { scene: S, M, F, E, tuto, suivi, commande, cam, allumer, eteindre, aller, nomDe, get texte() { return Tx }, get ips() { return ips }, get mode() { return mode }, avancer(ms, pas = 1000 / 60) { for (let i = 0; i < Math.round(ms / pas); i++) image(horloge += pas) } };
// le mode test n'existe que dans la version bâtie avec --test, et seulement sur ce Mac : une version publiée ne contient ni ce code ni ce fichier
if (MODE_TEST && /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) import(new URL('test.js', document.baseURI).href).then(async m => { essaye = await m.creerTest(window.HANDS); window.TESTS = () => essaye }).catch(e => console.info('mode test indisponible', e.message));
