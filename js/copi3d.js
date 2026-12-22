/* app/js/copi3d.js — Copi en 3D en vivo (2026-12-02, pedido del usuario). Tomado de programaInventarios/web/fuente/copi3d.js:
   el modelo de trabajoMascota (copi3d/copi.glb) dibujado con three.js (vendor/three).
   - three.js y el modelo se descargan SOLO cuando un Copi aparece en pantalla.
   - Un solo contexto WebGL para toda la página; se pausa con la pestaña oculta o con Copi fuera de vista.
   - Sin WebGL, o si el modelo no carga, queda el Copi 2D de copi.js (?copi-3d=0 lo fuerza, para probarlo).
   copi.js lo llama con copi3dAdjuntar(c). Va ANTES de copi.js en index.html. */
(function () {
  "use strict";
  // Dibujo compartido con el 2D: lo publica copi.js (COPI_DIBUJO).
  let OJOS, BOCAS, CARAS, COPI_NAV, COPI_REDUCE;
  function c3Dibujo() { const d = window.COPI_DIBUJO; OJOS = d.OJOS; BOCAS = d.BOCAS; CARAS = d.CARAS; COPI_NAV = d.NAVIDAD; COPI_REDUCE = d.reduce(); }
const C3_ON=(()=>{try{return new URLSearchParams(location.search).get("copi-3d")!=="0"}catch(e){return true}})();
const C3={T:null,modelo:null,ren:null,cargando:null,fallo:!C3_ON,insts:new Set(),raf:0,ult:0,AW:320,AH:405};
const C3_REST_YAW=-.22,C3_ELEVA=.072;   // giro de reposo (se ve de tres cuartos) y cuánto sube la antena sobre el gorro (36 u × 0,002 m)
let C3_OPS=null;
function c3Ops(){if(C3_OPS)return C3_OPS;const p=s=>[...new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`,"image/svg+xml").documentElement.children];
  C3_OPS={o:{},b:{}};for(const k in OJOS)C3_OPS.o[k]=p(OJOS[k]);for(const k in BOCAS)C3_OPS.b[k]=p(BOCAS[k]);return C3_OPS}
/* una pieza del dibujo SVG de copi.js (circle, ellipse, path) sobre un canvas; «cerrar» convierte los ojos redondos en rayas (parpadeo) */
function c3Pieza(ctx,e,cerrar){const g=n=>parseFloat(e.getAttribute(n)),f=e.getAttribute("fill"),st=e.getAttribute("stroke");ctx.beginPath();
  if(e.tagName==="circle"){if(cerrar&&!st){ctx.strokeStyle=f;ctx.lineWidth=3.2;ctx.lineCap="round";ctx.moveTo(g("cx")-g("r"),g("cy"));ctx.lineTo(g("cx")+g("r"),g("cy"));ctx.stroke()}
    else{ctx.arc(g("cx"),g("cy"),g("r"),0,7);ctx.fillStyle=f;ctx.fill()}}
  else if(e.tagName==="ellipse"){ctx.ellipse(g("cx"),g("cy"),g("rx"),g("ry"),0,0,7);ctx.fillStyle=f;ctx.fill()}
  else if(e.tagName==="path"){const p=new Path2D(e.getAttribute("d"));if(f&&f!=="none"){ctx.fillStyle=f;ctx.fill(p)}
    if(st){ctx.strokeStyle=st;ctx.lineWidth=g("stroke-width")||3;ctx.lineCap="round";ctx.stroke(p)}}}
function c3Falla(){C3.fallo=true;cancelAnimationFrame(C3.raf);C3.raf=0;for(const I of [...C3.insts])I.baja()}
function c3Cargar(){
  if(C3.cargando)return C3.cargando;
  return C3.cargando=(async()=>{
    await cargarAdorno();
    const T=await import(new URL("vendor/three/three.module.min.js",document.baseURI).href);
    const {GLTFLoader}=await import(new URL("vendor/three/GLTFLoader.js",document.baseURI).href);
    const gltf=await new GLTFLoader().loadAsync("./copi3d/copi.glb");
    const ren=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
    ren.setPixelRatio(1);ren.setSize(C3.AW,C3.AH,false);ren.setClearColor(0x000000,0);
    ren.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();c3Falla()});
    C3.T=T;C3.modelo=gltf.scene;C3.ren=ren;
  })().catch(e=>{C3.fallo=true;throw e})}
/* Se llama desde activarCopi (copi.js) con cada Copi nuevo: cuando se ve, carga lo necesario y lo cambia por el 3D */
function c3Adjuntar(c){
  c3Dibujo();
  if(C3.fallo||!window.IntersectionObserver)return;
  const io=new IntersectionObserver(es=>{const v=es.some(x=>x.isIntersecting);
    if(c.t3){c.t3.vis=v;if(v)c3Despierta();return}
    if(v&&!c.cargando3){c.cargando3=true;c3Cargar().then(()=>{if(!C3.fallo&&c.btn.isConnected&&!c.t3){c3Montar(c);io.disconnect();c3Despierta();
        const o=new IntersectionObserver(es2=>{if(c.t3){c.t3.vis=es2.some(x=>x.isIntersecting);if(c.t3.vis)c3Despierta()}});o.observe(c.btn);c.t3.io=o}}).catch(()=>{})}});
  io.observe(c.btn)}
function c3Despierta(){if(!C3.raf&&!document.hidden&&!C3.fallo)C3.raf=requestAnimationFrame(c3Loop)}
function c3Loop(ms){C3.raf=0;if(document.hidden||C3.fallo)return;const t=ms/1000;let alguna=false;
  if(t-C3.ult<.028){C3.raf=requestAnimationFrame(c3Loop);return}
  for(const I of [...C3.insts]){if(!I.cv.isConnected){I.baja();continue}if(!I.vis)continue;alguna=true;const dt=Math.min(.05,t-(I.t||t));I.t=t;I.tick(t,dt);if(!COPI_REDUCE||I.sucia){I.pintar();I.sucia=false}}
  C3.ult=t;if(alguna&&(!COPI_REDUCE||[...C3.insts].some(I=>I.sucia)))C3.raf=requestAnimationFrame(c3Loop)}
document.addEventListener("visibilitychange",()=>{if(!document.hidden){C3.insts.forEach(I=>I.t=0);c3Despierta()}});

function c3Montar(c){
  const T=C3.T,btn=c.btn,AW=C3.AW,AH=C3.AH;
  const cv=document.createElement("canvas");cv.className="copi3d";cv.setAttribute("aria-hidden","true");btn.appendChild(cv);btn.classList.add("c3");
  const ctx=cv.getContext("2d");
  const tam=()=>{const pr=Math.min(window.devicePixelRatio||1,2),w=Math.max(48,Math.min(AW,Math.round((btn.clientWidth||60)*pr)));
    if(cv.width!==w){cv.width=w;cv.height=Math.round(w*AH/AW);I.sucia=true}};
  const raiz=C3.modelo.clone(true),esc=new T.Scene(),cam=new T.PerspectiveCamera(24,AW/AH,.1,20);
  cam.position.set(0,.48,2.84);cam.lookAt(0,.48,0);
  esc.add(new T.HemisphereLight(0xffffff,0x9fb4a8,1.7));
  const sol=new T.DirectionalLight(0xffffff,2.1);sol.position.set(-1.2,1.8,2.4);esc.add(sol);
  const rel=new T.DirectionalLight(0xeaf4ee,.7);rel.position.set(1.8,.6,1.2);esc.add(rel);
  esc.add(raiz);
  const N=n=>raiz.getObjectByName(n);
  const nodo={raiz:N("raiz"),cuerpo:N("cuerpo"),antena:N("antena"),L:N("brazoL"),R:N("brazoR"),gorro:N("nav_gorro"),estrella:N("nav_estrella"),luces:N("nav_luces"),tallo:N("nav_tallo"),pant:N("Pantalla")};
  const ants={};["reposo","pregunta","aviso","piensa","explica","celebra"].forEach(k=>ants[k]=N("ant_"+k));
  const focos=[];for(let i=0;i<7;i++){const n=N("luz"+i);n&&n.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.emissive.copy(o.material.color);focos.push(o.material)}})}
  raiz.traverse(o=>{if(o.isMesh&&o!==nodo.pant&&!focos.includes(o.material))o.material=o.material.clone()});
  // la pantalla: textura dibujada por código
  const FW=376,FH=248,fc=document.createElement("canvas");fc.width=FW;fc.height=FH;const fx=fc.getContext("2d");
  const tex=new T.CanvasTexture(fc);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
  nodo.pant.material=new T.MeshBasicMaterial({map:tex,toneMapped:false});
  // Navidad
  const nav=COPI_NAV;
  [nodo.gorro,nodo.luces,nodo.tallo].forEach(n=>n&&(n.visible=nav));
  if(nav)nodo.antena.position.y+=C3_ELEVA;
  const I={c,cv,vis:false,t:0,sucia:true,io:null,
    cara_:c.est.cara,mx:0,my:0,gx:0,gy:0,parp:0,boca:null,hab:null,anim_:null,sen:null,conf:null,
    v:{L:.1,R:-.1,yaw:C3_REST_YAW,pit:0},base:{antY:nodo.antena.position.y}};
  const base=nodo.raiz.position.clone();
  /* ── la cara ── */
  const pintaCara=()=>{const [o,b]=CARAS[I.cara_]||CARAS.alegria,O=c3Ops();
    fx.setTransform(1,0,0,1,0,0);fx.fillStyle="#1F2A25";fx.fillRect(0,0,FW,FH);
    fx.setTransform(FW/62,0,0,FH/40,-29*FW/62,-56*FH/40);
    fx.globalAlpha=.8;fx.fillStyle="#D9ECE1";fx.beginPath();fx.roundRect(35,81,7,3,1.5);fx.roundRect(78,81,7,3,1.5);fx.fill();fx.globalAlpha=1;
    fx.translate(I.gx*3.2,I.gy*2.4);
    O.o[o].forEach(e=>c3Pieza(fx,e,I.parp>0));O.b[I.boca||b].forEach(e=>c3Pieza(fx,e,false));
    tex.needsUpdate=true;I.sucia=true;c3Despierta()};
  /* ── API que usa copi.js ── */
  I.cara=n=>{I.cara_=n;pintaCara()};
  I.antena=n=>{const e=nav&&n==="reposo";for(const k in ants)ants[k]&&(ants[k].visible=k===n&&!e);if(nodo.estrella)nodo.estrella.visible=e;I.sucia=true};
  I.anim=n=>{if(COPI_REDUCE)return;I.anim_={n,t0:I.t||performance.now()/1000,d:{saluda:1.5,salta:.7,celebra:1.7,niega:.6}[n]||1};if(n==="celebra")I.confeti();c3Despierta()};
  I.hablar=ms=>{if(COPI_REDUCE)return;I.hab={fin:(I.t||performance.now()/1000)+ms/1000,sig:0,k:0};c3Despierta()};
  I.mirar=(dx,dy)=>{if(I.sen)return;I.mx=dx;I.my=dy;c3Despierta()};
  I.parpadear=()=>{if(COPI_REDUCE)return;I.parp=.17;pintaCara();c3Despierta()};
  I.senalar=el=>{if(!el){I.sen=null;I.mx=I.my=0;c3Despierta();return}
    const a=btn.getBoundingClientRect(),r=el.getBoundingClientRect();if(!a.width)return;
    let dx=r.left+r.width/2-(a.left+a.width/2),dy=-(r.top+r.height/2-(a.top+a.height*.45));const d=Math.hypot(dx,dy)||1;
    I.sen={dx:dx/d,dy:dy/d,f:Math.min(1,d/260)};c3Despierta();if(COPI_REDUCE){I.pose(0,.016,true);I.sucia=true}};
  I.confeti=()=>{if(COPI_REDUCE||I.conf)return;const n=38,pos=new Float32Array(n*3),vel=[],col=new Float32Array(n*3),cs=["#F2B705","#1E6B45","#5AB0E8","#E5383B","#FFFFFF"].map(h=>new T.Color(h));
    for(let i=0;i<n;i++){pos.set([(Math.random()-.5)*.2,.78,.15],i*3);vel.push([(Math.random()-.5)*1.5,.9+Math.random()*1.4,(Math.random()-.2)*.8]);const k=cs[i%5];col.set([k.r,k.g,k.b],i*3)}
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setAttribute("color",new T.BufferAttribute(col,3));
    const m=new T.PointsMaterial({size:Math.max(5,5*AW/cv.width*(Math.min(window.devicePixelRatio||1,2))*.8),sizeAttenuation:false,vertexColors:true,transparent:true}),p=new T.Points(g,m);p.frustumCulled=false;esc.add(p);
    I.conf={p,pos,vel,t0:I.t||performance.now()/1000}};
  /* ── pose: lo que se calcula en cada cuadro ── */
  I.pose=(t=0,dt=.016,fijo=false)=>{
    const R=COPI_REDUCE,V=I.v,k=fijo?1:1-Math.exp(-dt*13),ks=fijo?1:1-Math.exp(-dt*7);
    let tL=.12+(R?0:Math.sin(t*1.9)*.035),tR=-.12-(R?0:Math.sin(t*1.9+1)*.035),yaw=C3_REST_YAW,pit=0,sal=0,gx=I.mx,gy=I.my;
    const s=I.sen;
    if(s){const f=Math.atan2(s.dx,-s.dy);if(s.dx>=0)tL=Math.max(.2,Math.min(3.05,f));else tR=Math.min(-.2,Math.max(-3.05,f));
      yaw=C3_REST_YAW*.3+Math.max(-.75,Math.min(.75,s.dx*.9*Math.max(.55,s.f)));pit=Math.max(-.3,Math.min(.3,-s.dy*.32));gx=s.dx;gy=-s.dy}
    else{yaw+=I.mx*.38;pit+=I.my*.2}
    const a=I.anim_;
    if(a&&!R){const q=(t-a.t0)/a.d;if(q>=1)I.anim_=null;else{const env=q<.12?q/.12:q>.88?(1-q)/.12:1,w=(t-a.t0)*13;
      if(a.n==="saluda"){tL=Math.max(tL,env*(2.45+.32*Math.sin(w)));yaw+=.1*env}
      else if(a.n==="salta")sal=.085*Math.sin(q*Math.PI);
      else if(a.n==="celebra"){tL=Math.max(tL,env*(2.7+.3*Math.sin(w)));tR=Math.min(tR,-env*(2.7+.3*Math.sin(w+1.5)));sal=.075*Math.abs(Math.sin(q*Math.PI*3))}
      else if(a.n==="niega")yaw+=.34*Math.sin(q*Math.PI*4)*(1-q)}}
    V.L+=(tL-V.L)*k;V.R+=(tR-V.R)*k;V.yaw+=(yaw-V.yaw)*ks;V.pit+=(pit-V.pit)*ks;
    nodo.L.rotation.z=V.L;nodo.R.rotation.z=V.R;nodo.cuerpo.rotation.y=V.yaw;nodo.cuerpo.rotation.x=V.pit;
    nodo.raiz.position.y=base.y+sal+(R?0:Math.sin(t*1.7)*.011);
    nodo.cuerpo.scale.y=1+(R?0:Math.sin(t*2.2)*.008);
    nodo.antena.rotation.z=R?0:Math.sin(t*2.1)*.07;nodo.antena.rotation.x=R?0:Math.sin(t*1.6+.7)*.04;
    // cara: mirada y parpadeo
    const qx=Math.round(gx*4)/4,qy=Math.round(gy*4)/4;let cambia=false;
    if(qx!==I.gx||qy!==I.gy){I.gx=qx;I.gy=qy;cambia=true}
    if(I.parp>0){I.parp-=dt;if(I.parp<=0){I.parp=0;cambia=true}}
    const h=I.hab;if(h){if(t>h.fin){I.hab=null;I.boca=null;cambia=true}else if(t>=h.sig){h.sig=t+.115;I.boca=["abierta","cerrada","o","abierta","cerrada"][h.k++%5];cambia=true}}
    if(cambia)pintaCara();
    if(nav&&!R){const f=nodo.estrella;if(f){f.scale.setScalar(1+.13*Math.sin(t*3));f.rotation.z=.12*Math.sin(t*1.8)}
      nodo.gorro.rotation.z=.035*Math.sin(t*2);focos.forEach((m,i)=>{m.emissiveIntensity=.12+.95*(.5+.5*Math.sin(t*4-i*1.25))})}
    else if(nav)focos.forEach(m=>m.emissiveIntensity=.8);
    const cf=I.conf;if(cf){const q=(t-cf.t0)/1.7;if(q>=1){esc.remove(cf.p);cf.p.geometry.dispose();cf.p.material.dispose();I.conf=null}
      else{for(let i=0;i<cf.vel.length;i++){const v=cf.vel[i];v[1]-=2.4*dt;cf.pos[i*3]+=v[0]*dt;cf.pos[i*3+1]+=v[1]*dt;cf.pos[i*3+2]+=v[2]*dt}
        cf.p.geometry.attributes.position.needsUpdate=true;cf.p.material.opacity=1-Math.pow(q,3)}}};
  I.tick=(t,dt)=>{tam();I.pose(t,dt)};
  I.pintar=()=>{const R=C3.ren;R.render(esc,cam);ctx.clearRect(0,0,cv.width,cv.height);ctx.imageSmoothingQuality="high";ctx.drawImage(R.domElement,0,0,AW,AH,0,0,cv.width,cv.height)};
  I.baja=()=>{C3.insts.delete(I);I.io&&I.io.disconnect();cv.remove();btn.classList.remove("c3");if(c.t3===I)c.t3=null;tex.dispose();
    raiz.traverse(o=>{if(o.isMesh&&o.material)o.material.dispose()})};
  // estado inicial
  C3.insts.add(I);c.t3=I;tam();I.antena(c.est.antena);pintaCara();I.pose(0,.016,true);
  if(c._sen)I.senalar(c._sen);
  return I}
  window.copi3dAdjuntar = c3Adjuntar;
})();
