// La webcam et MediaPipe Hands, servis par le site lui-même : aucune image, aucun point ne part sur le réseau. Rien ne se charge tant que la personne n'a pas demandé la caméra.
const DOSSIER = new URL('mediapipe/', document.baseURI).href;
const script = u => new Promise((ok, non) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); non(new Error('mediapipe')) }; document.head.append(s) });
let prepare = null, recevoir = null;
// leger : le petit modèle, pour les téléphones
const preparer = leger => prepare ||= (async () => { if (!window.Hands) await script(DOSSIER + 'hands.js'); const d = new window.Hands({ locateFile: f => DOSSIER + f }); d.setOptions({ maxNumHands: 2, modelComplexity: leger ? 0 : 1, minDetectionConfidence: .6, minTrackingConfidence: .5 }); d.onResults(r => recevoir?.(r)); await d.initialize(); return d })().catch(e => { prepare = null; throw e });

// Une panne de caméra, dite avec le mot qui permet d'agir. Le nom seul ne suffit pas : macOS qui refuse et la personne qui refuse donnent la même erreur.
export function raison(e) {
  const n = e?.name || '', m = e?.message || ''; if (n === 'SansAcces') return 'sansacces'; if (/NotAllowed|Security/.test(n)) return /system/i.test(m) ? 'systeme' : 'refus';
  if (/NotFound|Overconstrained/.test(n)) return 'absente'; if (/NotReadable|Abort|TrackStart/.test(n)) return 'occupee'; return 'panne';
}
export const cam = { cadre: 16 / 9, lum: 1, ms: 0 }; // proportions, clarté moyenne de l'image (0 à 1), durée de la dernière lecture

// surMains([{ cote, pts }]) : 21 points vus comme dans un miroir (x droite, y haut, hauteur = 1)
export async function ouvrirCamera(video, { leger = false, surMains, surEtape, surFin }) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sans accès'), { name: 'SansAcces' });
  surEtape('demande'); const pret = preparer(leger); pret.catch(() => { }); // le programme se charge pendant que la personne répond
  const flux = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
  let actif = true; const fermer = () => { actif = false; recevoir = null; flux.getTracks().forEach(t => t.stop()); video.srcObject = null };
  try {
    surEtape('charge'); video.srcObject = flux; await video.play(); const d = await pret; if (!actif) return fermer;
    flux.getVideoTracks()[0].addEventListener('ended', () => { if (actif) { fermer(); surFin() } });
    recevoir = r => {
      const a = cam.cadre = video.videoWidth / video.videoHeight;
      // MediaPipe suppose une image déjà retournée : son "Right" est la main gauche de la personne
      surMains((r.multiHandLandmarks || []).map((m, i) => ({ cote: r.multiHandedness[i].label === 'Right' ? 'gauche' : 'droite', score: r.multiHandedness[i].score, pts: m.map(p => ({ x: (1 - p.x) * a, y: 1 - p.y, z: p.z * a })) })));
    };
    const petit = document.createElement('canvas'); petit.width = 24; petit.height = 14; const ctx = petit.getContext('2d', { willReadFrequently: true }); let derniere = -1, tLum = 0;
    const clarte = () => { ctx.drawImage(video, 0, 0, 24, 14); const p = ctx.getImageData(0, 0, 24, 14).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += p[i] * .25 + p[i + 1] * .65 + p[i + 2] * .1; cam.lum = s / (p.length / 4) / 255 };
    (async function boucle() { while (actif) { if (video.readyState >= 2 && video.currentTime !== derniere && !document.hidden) { derniere = video.currentTime; try { const t0 = performance.now(); await d.send({ image: video }); cam.ms = performance.now() - t0; if (performance.now() - tLum > 500) { tLum = performance.now(); clarte() } } catch (e) { console.error(e); fermer(); surFin(e); return } } await new Promise(r => 'requestVideoFrameCallback' in video && !document.hidden ? video.requestVideoFrameCallback(r) : setTimeout(r, 40)) } })();
    return fermer;
  } catch (e) { fermer(); throw e }
}
