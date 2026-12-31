// Les fenêtres : de vrais blocs de la page, qu'une main pince, lance et range au bord. Lancée vers un bord, une fenêtre s'y replie ; on la reprend, elle se rouvre.
export function creerFenetres(noeuds, { calme = false } = {}) {
  let W = innerWidth, H = innerHeight, libre = true; const F = noeuds.map(n => ({ n, x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, px: 0, py: 0, bord: 0, tenue: 0, prise: null, rx: 0, ry: 0, cx: null, cy: null }));
  const M = 40, TETE = 48; const mesurer = f => { f.w = f.n.offsetWidth; f.h = f.n.offsetHeight };
  // une fenêtre rangée ou rouverte ne recouvre pas ses voisines du même bord
  function ranger() { for (const c of [-1, 1]) { const l = F.filter(f => f.cote === c && !f.prise).sort((a, b) => a.cy - b.cy); l.forEach(mesurer); let y = 84; for (const f of l) { f.cy = Math.max(f.cy, y); y = f.cy + f.h + 16 } let bas = H - 34; for (const f of [...l].reverse()) { if (f.cy + f.h > bas) f.cy = bas - f.h; bas = f.cy - 16 } l.forEach(f => { f.cx = c > 0 ? W - f.w - M : M }) } }
  return {
    F, ranger,
    placer(plan) { W = innerWidth; H = innerHeight; libre = !!plan; F.forEach((f, i) => { f.n.classList.toggle('libre', libre); if (!libre) { f.n.style.transform = ''; return } const [c, y, plie] = plan[i]; f.cote = c; f.n.classList.toggle('pliee', !!plie); mesurer(f); f.cy = y * H; f.cx = c > 0 ? W - f.w - M : M; f.vx = f.vy = 0 }); if (libre) { ranger(); F.forEach(f => { f.x = f.cx; f.y = f.cy }) } },
    sous(x, y, marge = 14) { return libre ? [...F].reverse().find(f => x > f.x - marge && x < f.x + f.w + marge && y > f.y - marge && y < f.y + f.h + marge) : null },
    saisir(f, x, y) { f.prise = { dx: f.x - x, dy: f.y - y, x, y }; if (f.n.classList.contains('pliee')) { f.n.classList.remove('pliee'); mesurer(f) } f.n.classList.add('prise') },
    mener(f, x, y, dt) { if (!f.prise) return; const vx = (x - f.prise.x) / Math.max(dt, .004), vy = (y - f.prise.y) / Math.max(dt, .004); f.vx += (vx - f.vx) * .35; f.vy += (vy - f.vy) * .35; f.prise.x = x; f.prise.y = y; f.cx = x + f.prise.dx; f.cy = y + f.prise.dy },
    lacher(f) { if (!f.prise) return; f.prise = null; f.n.classList.remove('prise'); const but = f.x + f.w / 2 + f.vx * .22; f.cote = but > W / 2 ? 1 : -1; const vif = f.vx * f.cote > 420; if (vif) { f.n.classList.add('pliee'); mesurer(f) } f.cy = Math.min(H - f.h - 34, Math.max(84, f.y + f.vy * .16)); ranger() },
    pas(dt, regard) { if (!libre) return; for (const f of F) { const k = f.prise ? 190 : 62, a = f.prise ? 26 : 13.5; let ax = (f.cx - f.x) * k - (f.sx || 0) * a, ay = (f.cy - f.y) * k - (f.sy || 0) * a; f.sx = (f.sx || 0) + ax * dt; f.sy = (f.sy || 0) + ay * dt; f.x += f.sx * dt; f.y += f.sy * dt; f.tenue += ((f.prise ? 1 : 0) - f.tenue) * (1 - Math.exp(-dt * 12));
      const u = 1 - Math.exp(-dt * 8), px = (f.x + f.w / 2) / W - .5, borne = v => Math.max(-1, Math.min(1, v)); f.ry += ((calme ? 0 : -px * 15 + borne(f.sx / 1600) * 16 + regard.x * 3) - f.ry) * u; f.rx += ((calme ? 0 : -borne(f.sy / 1600) * 12 - regard.y * 3) - f.rx) * u;
      f.n.style.transform = `translate3d(${f.x.toFixed(1)}px,${f.y.toFixed(1)}px,0) perspective(1100px) rotateX(${f.rx.toFixed(2)}deg) rotateY(${f.ry.toFixed(2)}deg) scale(${(1 + .035 * f.tenue).toFixed(3)})` } },
    rects: () => libre ? F.map(f => [f.x, f.y, f.x + f.w, f.y + f.h]) : F.map(f => { const r = f.n.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }),
  };
}
