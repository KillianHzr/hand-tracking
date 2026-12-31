// node outils/construire.mjs [dossier de sortie] [--test] : bâtit le site, sans dépendance extérieure. Sans argument, à la racine du dépôt : c'est elle qui est servie en ligne.
// Avec --test, ajoute le mode test (bouton "Tester avec ma main") et retire les statistiques. Une version bâtie ainsi reste sur l'ordinateur : la racine la refuse.
import { build, transform } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';
import textes from '../src/textes.js';
const ICI = path.dirname(path.dirname(fileURLToPath(import.meta.url))), ici = (...a) => path.join(ICI, ...a), TEST = process.argv.includes('--test'), o = path.resolve(process.argv.slice(2).find(a => !a.startsWith('-')) || ICI), RACINE = o === ICI, vers = (...a) => path.join(o, ...a);
if (RACINE && TEST) { console.error('Le mode test ne se bâtit pas à la racine : donne un autre dossier, par exemple dist.'); process.exit(1) }
const MP = ['hands.js', 'hands.binarypb', 'hand_landmark_full.tflite', 'hand_landmark_lite.tflite', 'hands_solution_packed_assets.data', 'hands_solution_packed_assets_loader.js', 'hands_solution_simd_wasm_bin.js', 'hands_solution_simd_wasm_bin.wasm', 'hands_solution_simd_wasm_bin.data', 'hands_solution_wasm_bin.js', 'hands_solution_wasm_bin.wasm'];
for (const d of ['polices', 'mediapipe']) fs.mkdirSync(vers(d), { recursive: true });
for (const f of fs.readdirSync(o)) if (/^(app|style)\.[0-9a-f]{10}\.(js|css)$/.test(f)) fs.unlinkSync(vers(f)); // les empreintes d'avant

const programme = async (entree, define) => (await build({ entryPoints: [ici('src', entree)], bundle: true, format: 'esm', minify: true, target: 'es2022', write: false, logLevel: 'error', define })).outputFiles[0].text;
const empreinte = (nom, texte) => { const [n, e] = nom.split('.'), f = `${n}.${createHash('sha256').update(texte).digest('hex').slice(0, 10)}.${e}`; fs.writeFileSync(vers(f), texte); return f };
const app = empreinte('app.js', await programme('app.js', { MODE_TEST: String(TEST) })), style = empreinte('style.css', (await transform(fs.readFileSync(ici('src/style.css'), 'utf8'), { loader: 'css', minify: true, target: ['chrome111', 'safari16.4', 'firefox113'] })).code);
if (TEST) fs.writeFileSync(vers('test.js'), await programme('test.js'));
// l'ancien site s'appelait app.js, sans empreinte : une vieille page gardée en mémoire qui le demande encore se recharge
if (RACINE) fs.writeFileSync(vers('app.js'), "// Ancienne adresse du programme : une page gardée en mémoire se recharge, une seule fois.\nif (!sessionStorage.neuf) { sessionStorage.neuf = 1; fetch(location.href, { cache: 'reload' }).then(() => location.reload()) }\n");

// le français est écrit dans la page : elle se lit avant que le programme n'arrive
const t = textes.fr, ids = { titre: 'titre', chapo: 'chapo', 'camera-t': 'camera', vie: 'vie' }; let h = fs.readFileSync(ici('src/index.html'), 'utf8');
h = h.replace(/data-t="(\w+)"([^>]*)><\//g, (_, k, r) => `data-t="${k}"${r}>${t[k]}</`).replace(/id="(titre|chapo|camera-t|vie)"([^>]*)><\//g, (_, k, r) => `id="${k}"${r}>${t[ids[k]]}</`).replace(/(id="langue" type="button")><\//, '$1>English</').replace('src="app.js"', `src="${app}"`).replace('href="style.css"', `href="${style}"`);
if (!RACINE) h = h.replace(/<script defer src="https:\/\/stats\.[^\n]*\n/, '').replace('<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"'); fs.writeFileSync(vers('index.html'), h);

fs.cpSync(ici('src/public'), o, { recursive: true, filter: f => !f.endsWith('.DS_Store') });
fs.copyFileSync(ici('node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2'), vers('polices/texte.woff2'));
for (const m of MP) { fs.copyFileSync(ici('node_modules/@mediapipe/hands', m), vers('mediapipe', m)); fs.chmodSync(vers('mediapipe', m), 0o644) }
console.log(`${RACINE ? 'racine' : o} : ${app} ${fs.statSync(vers(app)).size / 1024 | 0} Ko, ${style}${TEST ? ', mode test' : ''}`);
