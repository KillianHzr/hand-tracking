// One Euro : ferme quand la main est immobile, vif quand elle bouge.
export function lisser(min = 1.6, beta = 14) {
  let av = null, dv = null, t0 = 0; const al = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
  return (pts, t) => {
    if (!av || t - t0 > .4) { av = pts.map(p => ({ ...p })); dv = pts.map(() => ({ x: 0, y: 0, z: 0 })); t0 = t; return av.map(p => ({ ...p })) }
    const dt = Math.max(t - t0, .004); t0 = t;
    // une seule vitesse pour toute la main : les doigts ne se décrochent pas
    let v = 0; pts.forEach((p, i) => { for (const k of ['x', 'y', 'z']) { const d = (p[k] - av[i][k]) / dt; dv[i][k] += (d - dv[i][k]) * al(1.2, dt) } v += Math.hypot(dv[i].x, dv[i].y) }); v /= pts.length;
    const a = al(min + beta * v, dt), az = al((min + beta * v) * .5, dt); pts.forEach((p, i) => { av[i].x += (p.x - av[i].x) * a; av[i].y += (p.y - av[i].y) * a; av[i].z += (p.z - av[i].z) * az }); return av.map(p => ({ ...p }));
  };
}
