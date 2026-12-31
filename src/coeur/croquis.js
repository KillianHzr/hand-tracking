// Le petit dessin d'un geste appris : la silhouette des 21 points réellement enregistrés.
const DOIGTS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
export function croquis(p, { trait = 2.4, plein = 'currentColor', fond = 'none' } = {}) {
  const xs = p.map(q => q.x), ys = p.map(q => -q.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), e = 40 / Math.max(b - a, d - c), X = q => ((q.x - (a + b) / 2) * e + 26).toFixed(1), Y = q => ((-q.y - (c + d) / 2) * e + 26).toFixed(1);
  const L = Math.hypot(p[0].x - p[9].x, p[0].y - p[9].y) * e, l = Math.max(3.2, L * .2), ligne = i => 'M' + i.map(k => X(p[k]) + ' ' + Y(p[k])).join('L'), paume = 'M' + [0, 1, 5, 9, 13, 17].map(k => X(p[k]) + ' ' + Y(p[k])).join('L') + 'Z';
  // paume d'abord, puis les doigts, les plus lointains dessous ; un liseré du fond sépare deux doigts qui se croisent
  const doigts = [...DOIGTS].sort((u, v) => p[v[3]].z - p[u[3]].z).map(i => `<path d="${ligne(i)}" stroke="var(--liseré,transparent)" stroke-width="${(l + 2).toFixed(1)}"/><path d="${ligne(i)}" stroke="${plein}" stroke-width="${l.toFixed(1)}"/>`).join('');
  return `<svg viewBox="0 0 52 52" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${doigts}<path d="${paume}" fill="${plein}" stroke="${plein}" stroke-width="${(l * 1.1).toFixed(1)}"/></svg>`;
}
