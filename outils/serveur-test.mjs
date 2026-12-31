// node outils/serveur-test.mjs [dossier de la page] [port] : sert la page et range les tests filmés sur cet ordinateur, dans tests-main/ (ignoré par git). La page doit être bâtie avec --test ; par défaut, dist/.
// N'écoute que 127.0.0.1. N'accepte que ses propres pages (origine et hôte vérifiés), n'écrit que trois fichiers par test, dans un dossier dont il choisit le nom, avec des tailles limitées.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFile } from 'child_process';
const ICI = path.dirname(path.dirname(fileURLToPath(import.meta.url))), PAGE = fs.realpathSync(process.argv[2] || path.join(ICI, 'dist')), PORT = +(process.argv[3] || 5478), DOS = process.env.TESTS || path.join(ICI, 'tests-main');
const MAX = { video: 80e6, journal: 30e6, fin: 200e3 }, TOTAL = 1.5e9, HOTES = [`127.0.0.1:${PORT}`, `localhost:${PORT}`], ORIGINES = [...HOTES.map(h => 'http://' + h), 'http://127.0.0.1:5470', 'http://localhost:5470'], ID = /^\d{4}-\d\d-\d\d_\d\dh\d\dm\d\d$/;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm', woff2: 'font/woff2', png: 'image/png', json: 'application/json', glb: 'model/gltf-binary' };
fs.mkdirSync(DOS, { recursive: true }); const taille = f => { try { return fs.statSync(f).size } catch { return 0 } }, poids = () => fs.readdirSync(DOS, { recursive: true }).reduce((s, f) => { const x = fs.statSync(path.join(DOS, f)); return s + (x.isFile() ? x.size : 0) }, 0);
const corps = (q, max) => new Promise((ok, non) => { let n = 0; const l = []; q.on('data', d => { n += d.length; if (n > max) { non(413); q.destroy() } else l.push(d) }); q.on('end', () => ok(Buffer.concat(l))); q.on('error', () => non(400)) });
const serveur = http.createServer(async (q, r) => {
  const origine = q.headers.origin, finir = (code, o) => { r.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)) };
  if (!HOTES.includes(q.headers.host)) return finir(403, { erreur: 'hôte' }); if (origine && !ORIGINES.includes(origine)) return finir(403, { erreur: 'origine' });
  if (origine) { r.setHeader('Access-Control-Allow-Origin', origine); r.setHeader('Vary', 'Origin') }
  let u; try { u = decodeURIComponent(new URL(q.url, 'http://x').pathname) } catch { return finir(400, { erreur: 'adresse' }) }
  if (!u.startsWith('/_test/')) { // la page, en lecture seule
    if (q.method !== 'GET' && q.method !== 'HEAD') return finir(405, { erreur: 'lecture seule' }); let f = path.join(PAGE, u.endsWith('/') ? u + 'index.html' : u); try { f = fs.realpathSync(f) } catch { return finir(404, { erreur: 'absent' }) } if (!f.startsWith(PAGE + path.sep) || !fs.statSync(f).isFile()) return finir(404, { erreur: 'absent' });
    r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': taille(f) }); return q.method === 'HEAD' ? r.end() : fs.createReadStream(f).pipe(r) }
  if (q.method === 'OPTIONS') { r.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' }); return r.end() }
  const [, , id, quoi] = u.split('/'); if (q.method === 'GET' && id === 'etat') return finir(200, { ok: true, dossier: DOS });
  if (!origine) return finir(403, { erreur: 'origine absente' }); // écrire ou effacer : seulement depuis la page
  try {
    if (q.method === 'POST' && id === 'nouveau') { if (poids() > TOTAL) return finir(507, { erreur: 'trop de tests gardés' }); const d = new Date(), z = n => String(n).padStart(2, '0'); let k; do { k = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}h${z(d.getMinutes())}m${z(d.getSeconds())}`; d.setSeconds(d.getSeconds() + 1) } while (fs.existsSync(path.join(DOS, k))); fs.mkdirSync(path.join(DOS, k)); return finir(200, { id: k, dossier: path.join(DOS, k) }) }
    if (!ID.test(id || '')) return finir(400, { erreur: 'test inconnu' }); const d = path.join(DOS, id); if (!fs.existsSync(d)) return finir(404, { erreur: 'test inconnu' });
    if (q.method === 'DELETE' && !quoi) { for (const f of fs.readdirSync(d)) fs.unlinkSync(path.join(d, f)); fs.rmdirSync(d); return finir(200, { efface: !fs.existsSync(d) }) }
    if (q.method !== 'POST' || !MAX[quoi]) return finir(404, { erreur: 'inconnu' });
    const f = path.join(d, { video: 'video.webm', journal: 'journal.ndjson', fin: 'bilan.json' }[quoi]), reste = quoi === 'fin' ? MAX.fin : MAX[quoi] - taille(f); if (reste <= 0) return finir(413, { erreur: 'limite atteinte' }); const b = await corps(q, reste);
    if (!fs.existsSync(d)) return finir(404, { erreur: 'effacé' }); if (quoi !== 'fin') { fs.appendFileSync(f, b); return finir(200, { ok: true }) }
    JSON.parse(b.toString()); fs.writeFileSync(f, b); execFile(process.execPath, [path.join(ICI, 'outils/resume-test.mjs'), d], e => finir(200, { ok: true, resume: !e }));
  } catch (e) { finir(typeof e === 'number' ? e : 400, { erreur: 'refusé' }) }
});
serveur.listen(PORT, '127.0.0.1', () => console.log(`page et tests : http://127.0.0.1:${PORT}/ ; enregistrements : ${DOS}`));
