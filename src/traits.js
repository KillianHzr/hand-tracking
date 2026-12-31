// Les traits de lumière de l'interface : des segments d'épaisseur constante à l'écran, réécrits à chaque image. Un seul envoi à la carte graphique.
import * as T from 'three';
export function creerTraits(max, commun, profondeur) {
  const a = new Float32Array(max * 3), b = new Float32Array(max * 3), s = new Float32Array(max * 4), g = new T.InstancedBufferGeometry(); let n = 0;
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new T.InstancedBufferAttribute(a, 3), B = new T.InstancedBufferAttribute(b, 3), S = new T.InstancedBufferAttribute(s, 4); [A, B, S].forEach(x => x.setUsage(T.DynamicDrawUsage)); g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aS', S);
  const m = new T.ShaderMaterial({ uniforms: commun, transparent: true, depthWrite: false, depthTest: profondeur, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide,
    vertexShader: `attribute vec3 aA,aB; attribute vec4 aS; uniform vec2 uRes; uniform float uPx; varying float vY,vW; varying vec2 vS;
      void main(){ bool e=aS.w>.5; vec4 p=e?vec4(aA,1.):projectionMatrix*viewMatrix*vec4(aA,1.), q=e?vec4(aB,1.):projectionMatrix*viewMatrix*vec4(aB,1.);
        vec2 P=p.xy/p.w*uRes*.5, Q=q.xy/q.w*uRes*.5, d=Q-P; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); float w=max(aS.x*uPx*.5,.5)+1.; vec4 o=position.x<.5?p:q;
        vec2 c=(position.x<.5?P-d*.5:Q+d*.5)+vec2(-d.y,d.x)*position.y*w; vY=position.y*w; vW=w-1.; vS=aS.yz; gl_Position=vec4(c/uRes*2.*o.w,o.z,o.w); }`,
    fragmentShader: `uniform vec3 uTeinte,uAlerte; varying float vY,vW; varying vec2 vS; void main(){ float k=clamp(vW+.5-abs(vY),0.,1.); gl_FragColor=vec4(mix(uTeinte,uAlerte,vS.y)*vS.x*k,0.); }` });
  const maille = new T.Mesh(g, m); maille.frustumCulled = false;
  const P = new T.Vector3(), O = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3();
  const t = {
    maille, vider() { n = 0 },
    // p, q : points du monde, ou de l'écran (-1 à 1) si ecran = 1
    ligne(p, q, ep = 1, i = 1, al = 0, ecran = 0) { if (n >= max || i < .004) return; const k = n * 3; a[k] = p.x; a[k + 1] = p.y; a[k + 2] = p.z || 0; b[k] = q.x; b[k + 1] = q.y; b[k + 2] = q.z || 0; const j = n * 4; s[j] = ep; s[j + 1] = i; s[j + 2] = al; s[j + 3] = ecran; n++ },
    // arc de centre c dans le plan (x, y), de l'angle u à l'angle v ; fi : intensité selon l'angle
    arc(c, x, y, r, u, v, ep = 1, i = 1, al = 0, fi = null, pas = .11) { const k = Math.max(2, Math.ceil(Math.abs(v - u) / pas)); for (let j = 0; j <= k; j++) { const h = u + (v - u) * j / k; P.copy(c).addScaledVector(x, Math.cos(h) * r).addScaledVector(y, Math.sin(h) * r); if (j) t.ligne(O, P, ep, fi ? i * fi(h) : i, al); O.copy(P) } },
    rayon(c, x, y, h, r0, r1, ep = 1, i = 1, al = 0) { const co = Math.cos(h), si = Math.sin(h); X.copy(c).addScaledVector(x, co * r0).addScaledVector(y, si * r0); Y.copy(c).addScaledVector(x, co * r1).addScaledVector(y, si * r1); t.ligne(X, Y, ep, i, al) },
    envoyer() { g.instanceCount = n; maille.visible = n > 0; for (const x of [A, B, S]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * x.itemSize); x.needsUpdate = true } },
  };
  return t;
}
