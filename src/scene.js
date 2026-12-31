// L'image : le moteur de lumière, les mains, la webcam assombrie, et le tirage final. Une seule source de lumière, du noir partout ailleurs.
import * as T from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { creerMoteur } from './moteur.js'; import { creerTraits } from './traits.js'; import { Main3D } from './coeur/main3d.js'; import { avantBras } from './coeur/bras.js';
export const ZM = 1.7; // plan où vivent les mains, devant le moteur
const FOV = 26, ZC = 11, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), haut = z => 2 * (ZC - z) * Math.tan(T.MathUtils.degToRad(FOV / 2));
const ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };

export async function creerScene(toile, { teinte = '#86abff', alerte = '#ff4a1c' } = {}) {
  const rendu = new T.WebGLRenderer({ canvas: toile, antialias: false, alpha: false,  powerPreference: 'high-performance', stencil: false, depth: false }); rendu.autoClear = false; rendu.setClearColor(0, 0); // canevas opaque, derrière la page : une lumière écrite avec un alpha nul s'affiche dans un navigateur sans fenêtre, mais pas sur un vrai écran
  rendu.shadowMap.enabled = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 4, 22); cam.position.set(0, 0, ZC);
  const U = { uTeinte: { value: new T.Color(teinte) }, uAlerte: { value: new T.Color(alerte) }, uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uMoteur: { value: new T.Matrix4() }, uOeil: { value: cam.position }, uRev: { value: new T.Vector4(0, 0, 0, 0) }, uPince: { value: [new T.Vector4(), new T.Vector4()] }, uMetal: { value: 0 }, uForce: { value: 1 }, uMasque: { value: null }, uWeb: { value: 0 }, uVeille: { value: .62 }, uMain: { value: .5 } };

  // ---------- le moteur
  const moteur = creerMoteur(), corps = v(), q = new T.Quaternion();
  const VERT = `attribute mat4 aM; attribute vec4 aE; uniform mat4 uMoteur; varying vec3 vP,vN; varying vec4 vE; void main(){ mat4 m=uMoteur*aM; vec4 p=m*vec4(position,1.); vP=p.xyz; #N vE=aE; gl_Position=projectionMatrix*viewMatrix*p; }`;
  const TETE = `uniform vec3 uTeinte,uAlerte,uOeil; uniform vec4 uRev,uPince[2]; uniform float uMetal,uForce,uWeb,uVeille,uMain; uniform vec2 uRes; uniform sampler2D uMasque; varying vec3 vP,vN; varying vec4 vE;
    float voile(){ /* le moteur est toujours allumé ; la main ajoute son onde et le porte à pleine lumière */ float d=distance(vP,uRev.xyz)-uRev.w; float dedans=smoothstep(.02,-.55,d), front=exp(-d*d*26.)*smoothstep(0.,.8,uRev.w); return max(dedans,uVeille)+front*2.6; }
    float proche(vec3 n){ float s=0.; for(int i=0;i<2;i++){ vec3 l=uPince[i].xyz-vP; float d2=dot(l,l); s+=uPince[i].w*(n==vec3(0.)?.6:.15+.85*max(dot(n,l)/sqrt(d2+.001),0.))/(1.+d2*2.6); } return s; }
    vec4 sortir(float i){ i*=mix(.42,1.25,smoothstep(-2.6,2.2,vP.z))*uForce; if(uWeb>.5) i*=1.-uMain*texture2D(uMasque,gl_FragCoord.xy/uRes).r; float al=clamp(max(uMetal,vE.z),0.,1.); return vec4(mix(uTeinte,uAlerte*1.15,al)*i,0.); }`;
  const mat = (frag, o = {}) => new T.ShaderMaterial({ uniforms: U, vertexShader: VERT.replace('#N', o.aretes ? 'vN=vec3(0.);' : 'vN=normalize(mat3(m)*normal);'), fragmentShader: TETE + frag, ...ADD, ...o.m });
  const plein = mat(`void main(){ vec3 n=normalize(vN), o=normalize(uOeil-vP); if(!gl_FrontFacing) n=-n; float f=pow(1.-clamp(dot(n,o),0.,1.),2.4), h=pow(max(dot(n,normalize(o+normalize(vec3(-.5,.9,.35)))),0.),26.), k=max(dot(n,normalize(vec3(-.5,.8,.3))),0.);
    gl_FragColor=sortir((.007+.17*f+.03*k+.2*h+.4*proche(n)*(.2+f))*vE.x*voile()+vE.y*.16); }`, { m: { depthFunc: T.LessEqualDepth, side: T.DoubleSide } });
  const net = mat(`void main(){ gl_FragColor=sortir((.42+.8*proche(vec3(0.)))*vE.x*voile()+vE.y*.9); }`, { aretes: 1, m: { depthFunc: T.LessEqualDepth } });
  const cache = mat(`void main(){ gl_FragColor=sortir(.05*vE.w*voile()); }`, { aretes: 1, m: { depthFunc: T.GreaterDepth, stencilWrite: true, stencilFunc: T.NotEqualStencilFunc, stencilRef: 1 } });
  // ce que la main simulée cache reste deviné à travers elle
  const traverse = mat(`void main(){ gl_FragColor=sortir(.11*vE.x); }`, { aretes: 1, m: { depthFunc: T.GreaterDepth, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 1 } });
  const fond = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT.replace('#N', 'vN=normal;'), fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }', colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 2 });
  for (const t of moteur.types) {
    const m = new T.InstancedBufferAttribute(new Float32Array(t.n * 16), 16), e = new T.InstancedBufferAttribute(new Float32Array(t.n * 4), 4); m.setUsage(T.DynamicDrawUsage); e.setUsage(T.DynamicDrawUsage); t.aM = m; t.aE = e; t.lueur = new Float32Array(t.n);
    const faire = (g, C, mt, ordre) => { const i = new T.InstancedBufferGeometry(); i.setAttribute('position', g.attributes.position); if (g.attributes.normal) i.setAttribute('normal', g.attributes.normal); i.setAttribute('aM', m); i.setAttribute('aE', e); i.instanceCount = t.n; const o = new C(i, mt); o.frustumCulled = false; o.renderOrder = ordre; o.matrixAutoUpdate = false; scene.add(o); return o };
    t.fond = faire(t.geo, T.Mesh, fond, 3); if (t.dedans) t.cache = faire(t.arete, T.LineSegments, cache, 4); faire(t.geo, T.Mesh, plein, 5); faire(t.arete, T.LineSegments, net, 6); t.travers = faire(t.arete, T.LineSegments, traverse, 2); t.travers.visible = false;
    t.geo.computeBoundingBox(); t.centre = t.geo.boundingBox.getCenter(v()); { const { min: a, max: b } = t.geo.boundingBox; t.coins = [0, 1, 2, 3, 4, 5, 6, 7].map(i => v(i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z)); if (t.nom === 'echappement') t.coins = Array.from({ length: 12 }, (_, i) => v(Math.cos(i * .5236) * .79, Math.sin(i * .5236) * .79, -.4)) }
  }

  // ---------- les mains de la démonstration : de vraies mailles, éclairées par le seul moteur
  // l'avant-bras se défait en lumière un peu sous le poignet : [poignet, taille de la paume], [direction du bras]
  const coupe = { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) }, contour = { value: new T.Color(0, 0, 0) }, peau = new T.MeshStandardMaterial({ color: '#c4906f', roughness: .62, metalness: 0, stencilWrite: true, stencilRef: 1, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp, alphaToCoverage: true });
  // la lumière du moteur accroche le contour de la main
  peau.onBeforeCompile = m => { m.uniforms.uContour = contour; m.uniforms.uCoupe = coupe; m.vertexShader = 'varying vec3 vMonde;\n' + m.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvMonde = (modelMatrix * vec4(transformed, 1.)).xyz;'); m.fragmentShader = 'uniform vec3 uContour; uniform vec4 uCoupe[4]; varying vec3 vMonde;\n' + m.fragmentShader.replace('#include <opaque_fragment>', 'float bord = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); outgoingLight += uContour * bord;\n#include <opaque_fragment>\nfloat av = 9.; for (int i = 0; i < 2; i++) { if (uCoupe[i * 2].w < .001) continue; vec3 d = vMonde - uCoupe[i * 2].xyz; if (length(d) > uCoupe[i * 2].w * 7.) continue; av = min(av, dot(d, uCoupe[i * 2 + 1].xyz) / uCoupe[i * 2].w); } float reste = av > 8. ? 1. : 1. - smoothstep(.12, .8, av); if (reste < .01) discard; gl_FragColor = vec4(gl_FragColor.rgb * (.4 + .6 * reste), reste);') };
  const lampe = new T.PointLight('#fff', 0, 0, 1.6), contre = new T.DirectionalLight('#fff', .55), lampes = [0, 1].map(() => new T.PointLight('#fff', 0, 3.2, 1.8)), base = new T.AmbientLight('#fff', .05), face = new T.DirectionalLight('#fff', .5); face.position.set(-6, 4, 4); scene.add(face); contre.position.set(-3, 5, -4); scene.add(lampe, contre, base, ...lampes);
  const charge = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), mains = [null, null];
  const main = async () => { const m = new Main3D(await charge.loadAsync('main/right.glb'), 1, peau); m.bras = avantBras(m, peau); m.groupe.add(m.bras.maille); m.groupe.visible = false; m.groupe.traverse(o => { o.renderOrder = 0 }); scene.add(m.groupe); mains[1] = m };

  const autour = creerTraits(1500, U, true), devant = creerTraits(900, U, false); autour.maille.renderOrder = 1; devant.maille.renderOrder = 8; scene.add(autour.maille, devant.maille);

  // ---------- le tirage : un halo large et court, puis la courbe. Quatre petites passes, au quart de l'image.
  const ecran = new T.Scene(), oeil = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), carre = new T.Mesh(new T.PlaneGeometry(2, 2)); carre.frustumCulled = false; ecran.add(carre);
  const passe = (frag, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vU;' + frag, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const cible = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o }), image = cible({ depthBuffer: true, stencilBuffer: true, samples: 4 }), bas = [0, 1, 2, 3].map(() => cible()), remonte = [0, 1, 2].map(() => cible()), masque = cible({ type: T.UnsignedByteType }); U.uMasque.value = masque.texture;
  const descendre = passe(`uniform sampler2D t; uniform vec2 px; uniform float seuil; vec3 l(vec2 o){ return min(texture2D(t,vU+o*px).rgb,vec3(6.)); } void main(){ vec3 c=l(vec2(0.))*4.+l(vec2(1.))+l(vec2(-1.))+l(vec2(1.,-1.))+l(vec2(-1.,1.)); gl_FragColor=vec4(max(c/8.-seuil,0.),1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, seuil: { value: 0 } });
  const monter = passe(`uniform sampler2D t,g; uniform vec2 px; uniform float k; vec3 l(vec2 o){ return texture2D(t,vU+o*px).rgb; } void main(){ vec3 c=(l(vec2(-2.,0.))+l(vec2(2.,0.))+l(vec2(0.,2.))+l(vec2(0.,-2.)))+2.*(l(vec2(1.))+l(vec2(-1.))+l(vec2(1.,-1.))+l(vec2(-1.,1.))); gl_FragColor=vec4(c/12.*k+texture2D(g,vU).rgb,1.); }`, { t: { value: null }, g: { value: null }, px: { value: new T.Vector2() }, k: { value: 1.5 } });
  // la main filmée, retrouvée par ses 21 points : elle passe devant le moteur
  const ptsM = Array.from({ length: 42 }, () => new T.Vector4(0, 0, 0, 0)), OS = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20], [0, 5], [0, 9], [0, 13], [0, 17], [5, 9], [9, 13], [13, 17], [1, 5]];
  const decouper = passe(`uniform vec4 p[42]; uniform float asp,web; uniform vec2 cadre; uniform sampler2D v; float s(vec2 x,vec4 a,vec4 b){ vec2 d=b.xy-a.xy,e=x-a.xy; float h=clamp(dot(e,d)/max(dot(d,d),1e-6),0.,1.); return length(e-d*h)-mix(a.z,b.z,h); }
    vec3 im(vec2 e){ return texture2D(v,vec2(1.-((e.x-.5)*cadre.x+.5),(e.y-.5)*cadre.y+.5)).rgb; } vec3 pt(vec4 q){ return im(vec2(q.x/asp,q.y)); }
    void main(){ vec2 x=vec2(vU.x*asp,vU.y); float m=0.; vec3 c=im(vU); for(int k=0;k<2;k++){ int o=k*21; if(p[o].w<.01) continue; float r=p[o].z,d=9.; ${OS.map(([a, b]) => `d=min(d,s(x,p[o+${a}],p[o+${b}]));`).join('')}
      if(d>r*1.2) continue; float dedans=smoothstep(r*1.1,-r*.35,d); vec3 y=(pt((p[o]+p[o+9])*.5)+pt((p[o+5]+p[o+17])*.5)+pt(p[o+13])+pt((p[o+5]+p[o+6])*.5)+pt((p[o+9]+p[o+10])*.5))/5.; // la couleur de cette main, lue sur la paume et les premières phalanges
      vec3 g=(c-y)-dot(c-y,vec3(.333)); float ecart=length(g)*3.2+abs(dot(c-y,vec3(.333)))*.9, peau=1.-smoothstep(.22,.6,ecart); m=max(m,p[o].w*dedans*mix(peau,1.,smoothstep(0.,-r*.75,d)*.8)); } gl_FragColor=vec4(m); }`, { p: { value: ptsM }, asp: { value: 1 }, web: { value: 0 }, v: { value: null }, cadre: { value: new T.Vector2(1, 1) } });
  const tirer = passe(`uniform sampler2D t,h,v,m; uniform float web,asp,temps,metal,pres; uniform vec2 cadre; uniform vec3 teinte,alerte; uniform vec4 foyer;
    float gris(vec3 c){ return dot(c,vec3(.25,.65,.1)); }
    void main(){ vec4 s=texture2D(t,vU); vec3 halo=texture2D(h,vU).rgb, c=s.rgb+halo*mix(vec3(.05,.105,.26),vec3(.1),metal); 
      if(web>.001){ vec2 u=vec2(1.-((vU.x-.5)*cadre.x+.5),(vU.y-.5)*cadre.y+.5); float k=texture2D(m,vU).r; vec3 lum=mix(teinte,alerte,metal);
        vec3 f=texture2D(v,u).rgb; f*=f; float l=gris(f); vec2 e=(vU-.5)*vec2(1.,.9); c+=lum*l*.11*smoothstep(.75,.1,length(e))*(1.-k*.7)*web;
        if(k>.004){ // la vraie main : ses reliefs et ses contours prennent la lumière, le reste laisse passer le moteur
          vec2 q=vec2(cadre.x/asp,cadre.y); float moy=0.,gx=0.,gy=0.; for(int i=0;i<8;i++){ float h=float(i)*.7854; vec2 d=vec2(cos(h),sin(h)); float n=gris(texture2D(v,u+d*q*.02).rgb), n2=gris(texture2D(v,u+d*q*.0045).rgb); moy+=n; gx+=d.x*n2; gy+=d.y*n2; } moy/=8.;
          float lc=gris(texture2D(v,u).rgb), relief=clamp((lc-moy)*5.,-.5,1.), trait=smoothstep(.12,.75,length(vec2(gx,gy))), bord=smoothstep(.04,.5,k)*(1.-smoothstep(.5,.95,k));
          float lueur=foyer.w*exp(-dot((vU-foyer.xy)*vec2(asp,1.),(vU-foyer.xy)*vec2(asp,1.))*foyer.z), ec=.34+min(gris(halo)*.9,.5)+lueur; ec*=1.-.55*pres; // très près, la main s'efface devant le moteur
          c+=k*web*((mix(vec3(lc*lc),f,.75)*mix(vec3(1.),lum*1.4,.35)*.5+lum*(max(relief,0.)*.55+trait*.75+bord*.1))*ec); c*=1.-k*web*.22*clamp(-relief*2.,0.,1.); } }
      c=1.-exp(-c*1.35); c=pow(c,vec3(1./2.2)); float b=fract(52.9829189*fract(dot(gl_FragCoord.xy+temps,vec2(.06711056,.00583715))))-.5; c+=b/170.*smoothstep(0.,.02,c); gl_FragColor=vec4(c,1.); }`,
    { t: { value: image.texture }, h: { value: null }, v: { value: null }, m: { value: masque.texture }, web: { value: 0 }, asp: { value: 1 }, temps: { value: 0 }, pres: { value: 0 }, metal: U.uMetal, cadre: { value: new T.Vector2(1, 1) }, teinte: U.uTeinte, alerte: U.uAlerte, foyer: { value: new T.Vector4(.5, .5, 30, 0) } });
  const jouer = (m, c) => { carre.material = m; rendu.setRenderTarget(c); rendu.render(ecran, oeil) };

  const tmp = v();
  const s = {
    moteur, q, corps, mains, coupe: coupe.value, autour, devant, cam, U, rendu, haut, centre: { x: .5, y: .5 }, echelle: 1, base: 1.5, web: 0,
    tirer,
    cadrer(w, h, d) { rendu.setPixelRatio(d); rendu.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const W = Math.round(w * d), H = Math.round(h * d); U.uRes.value.set(W, H); U.uPx.value = d; image.setSize(W, H); let x = W >> 1, y = H >> 1; bas.forEach((b, i) => { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); b.setSize(x, y); remonte[i]?.setSize(x, y) }); masque.setSize(Math.round(W / 3), Math.round(H / 3)) },
    // un point de l'écran (0 à 1, y vers le haut) posé sur un plan
    monde(x, y, z = 0, o = v()) { const h = haut(z); return o.set((x - .5) * h * cam.aspect, (y - .5) * h, z) },
    ecran(p, o = {}) { tmp.copy(p).project(cam); o.x = (tmp.x + 1) / 2; o.y = (tmp.y + 1) / 2; return o },
    masque(i, pts, r) { for (let k = 0; k < 21; k++) { const p = ptsM[i * 21 + k]; if (pts) p.set(pts[k].x * cam.aspect, pts[k].y, r * (k === 0 ? 1.5 : k % 4 === 0 ? .72 : k < 5 || k % 4 === 1 ? 1.25 : .95), 1); else p.w = 0 } },
    video(tx) { tirer.uniforms.v.value = decouper.uniforms.v.value = tx }, foyer: tirer.uniforms.foyer.value, pres(v) { U.uMain.value = .5 - .4 * v; tirer.uniforms.pres.value = v }, cadre: tirer.uniforms.cadre.value,
    placer() { s.monde(s.centre.x, s.centre.y, 0, corps); U.uMoteur.value.compose(corps, q, tmp.setScalar(s.base * s.echelle)); lampe.position.copy(corps); lampe.position.z += .5 },
    // la plus grande échelle où aucune pièce n'entre dans un bloc de texte ni ne sort de l'écran. blocs : [gauche, haut, droite, bas] en points d'écran
    tenir(blocs, W, H, ech) {
      const u = haut(0) / H, cx = s.centre.x * W, cy = (1 - s.centre.y) * H, bord = [[-99, -99, 10, H + 99], [W - 10, -99, W + 99, H + 99], [-99, -99, W + 99, 10], [-99, H - 10, W + 99, H + 99]], R = blocs.concat(bord), P = tmp; let lim = 9;
      for (const t of moteur.types) for (const m of t.mat) for (const c of t.coins) { P.copy(c).applyMatrix4(m).applyQuaternion(q); const f = ZC / (ZC - ech * P.z), x = cx + P.x * ech * f / u, y = cy - P.y * ech * f / u;
        for (const r of R) { let w, d; if (r[2] <= cx && y > r[1] - 16 && y < r[3] + 16 && P.x < 0) { w = (cx - r[2]) * u; d = -P.x } else if (r[0] >= cx && y > r[1] - 16 && y < r[3] + 16 && P.x > 0) { w = (r[0] - cx) * u; d = P.x } else if (r[3] <= cy && x > r[0] - 16 && x < r[2] + 16 && P.y > 0) { w = (cy - r[3]) * u; d = P.y } else if (r[1] >= cy && x > r[0] - 16 && x < r[2] + 16 && P.y < 0) { w = (r[1] - cy) * u; d = -P.y } else continue; const e = w * ZC / Math.max(.01, d * ZC + w * P.z); if (e < lim) lim = e } }
      return lim;
    },
    // la place d'une pièce dans le monde
    piece(t, k, o = v()) { return o.copy(t.centre).applyMatrix4(t.mat[k]).applyMatrix4(U.uMoteur.value) },
    dessiner(temps, lumiere) {
      const web = s.web > .001, mainLa = mains.some(m => m?.groupe.visible); for (const t of moteur.types) t.travers.visible = mainLa; U.uWeb.value = web ? 1 : 0; for (const t of moteur.types) { t.mat.forEach((m, k) => m.toArray(t.aM.array, k * 16)); t.aM.needsUpdate = true; t.aE.needsUpdate = true }
      const c = U.uTeinte.value.clone().lerp(U.uAlerte.value, U.uMetal.value); lampe.color.copy(c); contre.color.copy(c); base.color.copy(c); face.color.copy(c).lerp(new T.Color('#fff'), .8); face.intensity = .1 + .5 * lumiere; contour.value.copy(c).multiplyScalar(.1 + .55 * lumiere); lampe.intensity = 26 * lumiere; contre.intensity = .25 + 1.1 * lumiere; lampes.forEach((l, i) => { const p = U.uPince.value[i]; l.color.copy(c).lerp(new T.Color('#fff'), .35); l.position.set(p.x, p.y, p.z + .12); l.intensity = p.w * 1.6 });
      autour.envoyer(); devant.envoyer(); decouper.uniforms.asp.value = tirer.uniforms.asp.value = cam.aspect; decouper.uniforms.cadre.value.copy(tirer.uniforms.cadre.value); if (web) jouer(decouper, masque);
      rendu.setRenderTarget(image); rendu.clear(true, true, true); rendu.render(scene, cam);
      let av = image; bas.forEach((b, i) => { descendre.uniforms.t.value = av.texture; descendre.uniforms.px.value.set(1 / av.width, 1 / av.height).multiplyScalar(i ? 1 : 1.5); descendre.uniforms.seuil.value = i ? 0 : .05; jouer(descendre, b); av = b });
      for (let i = 2; i >= 0; i--) { monter.uniforms.t.value = av.texture; monter.uniforms.g.value = bas[i].texture; monter.uniforms.px.value.set(1 / av.width, 1 / av.height); jouer(monter, remonte[i]); av = remonte[i] }
      tirer.uniforms.h.value = av.texture; tirer.uniforms.web.value = s.web; tirer.uniforms.temps.value = Math.floor(temps * 24) % 64; jouer(tirer, null);
    },
  };
  await main(); return s;
}
