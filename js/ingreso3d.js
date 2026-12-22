/* app/js/ingreso3d.js — Escena del ingreso: «Caldas se reconstruye» (2026-12-02).
   Script clásico: solo declaraciones; nada se ejecuta al cargar. La monta ingreso.js.

   ingEscena3D(caja, {quieta, centroX}) → {destruir(), celebrar(), encuadrar()}
     caja     elemento donde se pone el lienzo (lo llena; el fondo CSS de la caja es el respaldo).
     quieta   true = un solo cuadro, el final, sin animación (prefers-reduced-motion).
     guia     (Historia, 2026-12-16) función(dt) que manda la escena: {t, luces, am, caida, limpia, grua, sismo, az, el, dist, cambia}.
     subir    (Tablero) función que devuelve cuánto se sube la escena, en fracción del alto.
     centroX  función que devuelve en qué fracción del ancho (0 a 1) debe quedar la escuela, según dónde esté la tarjeta.

   Qué se ve: el relieve de Caldas en bloques (data/caldas3d.json), mirado desde el norte, con el Nevado del Ruiz al fondo y
   mar de nubes. En Aguadas se arma una escuela bloque a bloque mientras amanece, y se encienden las luces de los 26 municipios
   (Manizales no: es secretaría aparte). Si no hay WebGL o algo no carga, la caja queda con la clase «sin3d» y se ve su fondo. */

  function ingEscena3D(caja, opciones){
    const op = opciones || {}, quieta = !!op.quieta;
    const DUR = 7.6;                       // segundos que tarda en armarse
    const tirar = [];                      // lo que hay que soltar al salir
    let vivo = true, T = null, ren = null, esc = null, cam = null, raf = 0, reloj = 0, ultimo = 0, perdido = false, respaldo = 0;
    let mx = 0, my = 0, sx = 0, sy = 0, fiesta = -9, tv = 20, pr = 1, lentos = 0, medidos = 0, cuadro = null;
    const ESC = { x: 0, y: 0, z: 0 };      // centro del patio de la escuela

    /* ── utilidades ── */
    const lim = (v, a, b) => Math.max(a, Math.min(b, v));
    const suave = (a, b, v) => { const q = lim((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
    const sale = q => 1 - Math.pow(1 - q, 3);
    const rebota = q => { const c = 1.35; return 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); };
    const azar = (() => { let s = 20260810; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; })();

    /* Caja con aristas biseladas (el bisel recoge la luz y hace que cada bloque se lea). */
    function geoBloque(b, alto){
      const pos = [], h = .5, i = h - b;
      const V = (eje, s) => { const p = s.map(q => q * i); p[eje] = s[eje] * h; return p; };
      const cara = ps => {
        const n = ps.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]);
        for (let k = 1; k < ps.length - 1; k++){
          const [A, B, C] = [ps[0], ps[k], ps[k + 1]];
          const u = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], v = [C[0]-A[0], C[1]-A[1], C[2]-A[2]];
          const c = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
          pos.push(...(c[0]*n[0] + c[1]*n[1] + c[2]*n[2] > 0 ? [A, B, C] : [A, C, B]).flat());
        }
      };
      const S = [-1, 1];
      for (let a = 0; a < 3; a++){
        const p = (a + 1) % 3, q = (a + 2) % 3;
        S.forEach(s => {
          if (alto && a === 1 && s < 0) return;                       // la base del terreno nunca se ve
          cara([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v]) => { const g = []; g[a] = s; g[p] = u; g[q] = v; return V(a, g); }));
        });
        S.forEach(s => S.forEach(t => {                               // arista entre los ejes p y q
          if (alto && ((p === 1 && s < 0) || (q === 1 && t < 0))) return;
          const g = r => { const o = []; o[a] = r; o[p] = s; o[q] = t; return o; };
          cara([V(p, g(-1)), V(p, g(1)), V(q, g(1)), V(q, g(-1))]);
        }));
      }
      S.forEach(x => S.forEach(y => S.forEach(z => { if (!(alto && y < 0)) cara([V(0, [x,y,z]), V(1, [x,y,z]), V(2, [x,y,z])]); })));
      if (alto) for (let k = 1; k < pos.length; k += 3) pos[k] = pos[k] > 0 ? pos[k] - .5 : -alto;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    }
    function brillo(){
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
    }
    /* Ruido que se repite, para las nubes. */
    function ruido(){
      const n = 256, d = new Float32Array(n * n);
      [[8, 1], [16, .5], [32, .26], [64, .13]].forEach(([c, a]) => {
        const g = Array.from({ length: c * c }, azar);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
          const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, f = u - i, k = v - j, F = f * f * (3 - 2 * f), K = k * k * (3 - 2 * k);
          const q = (a2, b2) => g[(b2 % c) * c + a2 % c];
          d[y * n + x] += a * ((q(i, j) * (1 - F) + q(i + 1, j) * F) * (1 - K) + (q(i, j + 1) * (1 - F) + q(i + 1, j + 1) * F) * K);
        }
      });
      const o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++){ o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = lim(d[i] / 1.89, 0, 1) * 255; o[i * 4 + 3] = 255; }
      const t = new T.DataTexture(o, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
    }

    const C = h => new T.Color(h);
    const U = {};                          // uniformes compartidos
    const piezas = [];                     // bloques que caen: {t0, d, x,y,z, rx,ry, sx,sy,sz, caida}
    let mallaP = null, terreno = null, terY = null, terD = null, nuevas = 0, bandera = null, banPos = null, grua = null, carga = null, vidrios = null,
        luz = null, sol = null, hemi = null, halos = null, polvo = null, casitas = null, casD = [], aves = [], arboles = null, arbD = [];
    let m4, q4, eu, v1, v2;

    /* ── el terreno ── */
    function hacerTerreno(D){
      const P = 5, ncx = D.ncx, ncy = D.ncy, vw = ncx + 1;
      const cel = new Uint8Array(ncx * ncy).fill(255);
      { let p = 0; for (let i = 0; i < D.runs.length; i += 2){ cel.fill(D.runs[i], p, p + D.runs[i + 1]); p += D.runs[i + 1]; } }
      const b = atob(D.z), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
      const alt = new Int16Array(u8.buffer), vid = new Int32Array(vw * (ncy + 1)).fill(-1);
      for (let r = 0; r < ncy; r++) for (let c = 0; c < ncx; c++) if (cel[r * ncx + c] !== 255){ const a = r * vw + c; vid[a] = vid[a + 1] = vid[a + vw] = vid[a + vw + 1] = 0; }
      { let n = 0; for (let i = 0; i < vid.length; i++) if (vid[i] === 0) vid[i] = n++; }
      const K = P * D.h, lonE = -75.462, latE = 5.6;                  // la escuela se arma en Aguadas, en el norte
      const X = lon => -(lon - lonE) / K, Z = lat => (lat - latE) / K; // se mira de norte a sur: el oriente queda a la izquierda
      const Y = m => Math.pow(Math.max(0, m - 150) / 1000, 1.12) * 2.05 + Math.pow(Math.max(0, m - 2700) / 1000, 1.25) * 2.3;
      const bl = [];
      for (let r = 0; r + P <= ncy; r += P) for (let c = 0; c + P <= ncx; c += P){
        let n = 0, s = 0;
        for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) if (cel[(r + j) * ncx + c + i] !== 255){ n++; s += alt[vid[(r + j) * vw + c + i]]; }
        if (n < P * P * .45) continue;
        bl.push({ x: X(D.lon0 + (c + P / 2) * D.h), z: Z(D.lat0 + (r + P / 2) * D.h), m: s / n, y: 0 });
      }
      // Un suavizado de vecinos: el macizo del Ruiz se lee como montaña y no como torres
      const mapa = new Map(bl.map(o => [Math.round(o.x * 2) + ',' + Math.round(o.z * 2), o])), de = bl.map(o => {
        let a = o.m * 2, n = 2; [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]].forEach(([i, j]) => { const v = mapa.get((Math.round(o.x * 2) + i) + ',' + (Math.round(o.z * 2) + j)); if (v){ a += v.m; n++; } }); return a / n; });
      bl.forEach((o, i) => { o.m += (de[i] - o.m) * .75; });
      const yE = 4.6; ESC.y = yE;
      bl.forEach(o => {
        const d = Math.hypot(o.x * .86, o.z), k = suave(6.6, 12, d);
        o.y = Math.round((Y(o.m) * k + yE * (1 - k)) * 5) / 5;
        if (d < 6.6) o.y = yE;
        o.d = d; o.llano = 1 - k;
      });
      // El Nevado del Ruiz está en el límite del departamento: se completa la falda para que no quede cortado a pico
      const alto = bl.reduce((a, o) => o.m > a.m ? o : a), nx = alto.x * .8, nz = alto.z + 4.5;
      bl.forEach(o => { const d = Math.hypot(o.x - nx, o.z - nz); if (d < 12){ const c = 5.5 + 13.5 * Math.pow(1 - d / 12, 1.15) + azar() * .5; o.y = Math.round((o.y * .12 + c * .88) * 5) / 5; o.m = Math.max(Math.min(o.m, 3300), 2500 + c * 120); } });
      bl.sort((a, b) => (b.z + b.x * .2) - (a.z + a.x * .2));         // de adelante hacia atrás: lo tapado no se pinta (de 95 a 22 ms por cuadro)
      const g = geoBloque(.07, 16), mat = new T.MeshLambertMaterial({ color: 0xffffff });
      // La base de los bloques se pierde en la niebla del valle
      mat.onBeforeCompile = sh => {
        sh.uniforms.bruma = U.bruma; sh.uniforms.luzNv = U.am;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAl;').replace('#include <project_vertex>', '#include <project_vertex>\nvAl=(instanceMatrix*vec4(transformed,1.)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAl; uniform vec3 bruma; uniform float luzNv;').replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,bruma,smoothstep(3.1,.2,vAl)*.94); float nv=smoothstep(12.2,15.,vAl); gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*.56+vec3(.50,.50,.50),nv*luzNv);');
      };
      terreno = new T.InstancedMesh(g, mat, bl.length); terreno.receiveShadow = true; terreno.castShadow = true; terreno.frustumCulled = false;
      const ramp = [[0, '#6E9A4A'], [900, '#4E8F4C'], [1600, '#2E7D4F'], [2300, '#256F4A'], [2900, '#3F7A50'], [3500, '#7B9266'], [3800, '#A3AD98'], [4000, '#EEF2F0'], [4300, '#FFFFFF']].map(([m, h]) => [m, C(h)]);
      const col = new T.Color(), prado = C('#5FA04E');
      terY = new Float32Array(bl.length); terD = new Float32Array(bl.length);
      bl.forEach((o, i) => {
        let k = 1; while (k < ramp.length - 1 && o.m > ramp[k][0]) k++;
        col.copy(ramp[k - 1][1]).lerp(ramp[k][1], lim((o.m - ramp[k - 1][0]) / (ramp[k][0] - ramp[k - 1][0]), 0, 1));
        col.lerp(prado, o.llano * .55).multiplyScalar(.9 + azar() * .2);
        terreno.setColorAt(i, col); m4.makeTranslation(o.x, o.y, o.z); terreno.setMatrixAt(i, m4);
        terY[i] = o.y; terD[i] = o.d * .034 + azar() * .18;
      });
      esc.add(terreno);

      /* los municipios: caseríos que se encienden */
      const suelo = (x, z) => { let m = null, dm = 1.1; bl.forEach(o => { const d = Math.abs(o.x - x) + Math.abs(o.z - z); if (d < dm){ dm = d; m = o; } }); return m ? m.y : -9; };
      const ms = D.munis.filter(m => m.code !== '17001').map(m => ({ x: X(m.lon), z: Z(m.lat) }))
        .map(m => { const d = Math.hypot(m.x - nx, m.z - nz); return d < 12.5 ? { x: nx + (m.x - nx) / d * 12.5, z: nz + (m.z - nz) / d * 12.5 } : m; })  // ningún caserío sobre el cono.filter(m => Math.hypot(m.x, m.z) > 7);
      const pos = [], fase = [];
      casitas = new T.InstancedMesh(geoBloque(.06), new T.MeshLambertMaterial({ color: 0xffffff }), ms.length * 10); casitas.frustumCulled = false; casitas.castShadow = true;
      let n = 0;
      ms.map(m => ({ ...m, d: Math.hypot(m.x, m.z) })).sort((a, c) => a.d - c.d).forEach((m, i) => {
        const y = suelo(m.x, m.z), t0 = 2.2 + i / ms.length * 4.6;
        for (let k = 0; k < 5; k++){
          const a = k * 1.26 + i, r = k ? .85 : 0, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, h = k ? .5 + azar() * .2 : .95;
          [[h, '#FFF6E0', 0, .62], [.16, '#B4512E', h, .76]].forEach(([al, c, yy, w]) => { casD.push({ x, z, y: y + yy + al / 2, al, w, t0 }); casitas.setColorAt(n++, col.set(c)); });
        }
        pos.push(m.x, y + 1.5, m.z); fase.push(t0);
      });
      casitas.count = n; esc.add(casitas);
      const gh = new T.BufferGeometry(); gh.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gh.setAttribute('fase', new T.Float32BufferAttribute(fase, 1));
      halos = new T.Points(gh, new T.ShaderMaterial({ transparent: true, depthWrite: false,
        uniforms: { t: U.t, tam: U.tam, tex: { value: U.brillo }, fiesta: U.fiesta },
        vertexShader: `attribute float fase; uniform float t,tam,fiesta; varying float a; void main(){ float q=clamp((t-fase)/.7,0.,1.); float f=1.+1.6*exp(-max(t-fase,0.)*2.2)*q;
          a=q*(.82+.18*sin(t*1.7+fase*9.))*(1.+fiesta*.9); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=tam*f*(1.+fiesta*.8)*3600./(-p.z+16.); }`,
        fragmentShader: `uniform sampler2D tex; varying float a; void main(){ float g=texture2D(tex,gl_PointCoord).a; gl_FragColor=vec4(mix(vec3(1.,.70,.18),vec3(1.,.96,.78),g*g),min(g*a,1.)); }` }));
      halos.frustumCulled = false; halos.renderOrder = 6; esc.add(halos);
      return suelo;
    }

    /* ── la escuela ── */
    const AM = '#F2B705', VE = '#1E6B45', BL = '#FBF5E6', TE = ['#B9532D', '#C4603A', '#A94A28', '#CC6B42'];
    const bloque = (x, y, z, w, h, d, color, t0, extra) => piezas.push(Object.assign({ x, y, z, w, h, d, color, t0, dur: .62, caida: 4.2, rx: 0, ry: 0 }, extra));
    function pared(eje, fijo, a, b, filas, huecos, t0, dt){
      const AL = .25, LA = .5;
      for (let f = 0; f < filas; f++){
        const y0 = f * AL, ym = y0 + AL / 2;
        let tramos = [[a, b]];
        huecos.filter(h => ym > h[2] && ym < h[3]).forEach(h => { tramos = tramos.flatMap(([p, q]) => h[0] >= q || h[1] <= p ? [[p, q]] : [[p, h[0]], [h[1], q]].filter(s => s[1] - s[0] > .02)); });
        tramos.forEach(([p, q]) => {
          let c = p, prim = f % 2 ? LA / 2 : LA;
          while (c < q - .01){
            const w = Math.min(prim, q - c), m = c + w / 2; prim = LA; c += w;
            const col = f < 3 ? VE : f === 3 ? AM : BL;
            const t = t0 + f * dt + (m - a) / (b - a) * .55 + azar() * .1;
            eje === 'x' ? bloque(m, ym, fijo, w - .015, AL - .012, .26, col, t) : bloque(fijo, ym, m, .26, AL - .012, w - .015, col, t);
          }
        });
      }
    }
    function hacerEscuela(){
      const L = 4.75, AT = -1.9, FR = 1.1, N = 10, H = N * .25;     // media longitud, fondo, frente, hiladas y alto
      // Cimientos: losas
      for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) bloque(-5.5 + i, -.14, -2.45 + j * 1.0, .97, .34, .97, (i + j) % 2 ? '#CFC8B8' : '#C4BCAA', .55 + (i + j) * .055 + azar() * .1, { caida: 2 });
      for (let i = 0; i < 3; i++) bloque(0, -.22 - i * .0, 3.32 + i * .34, 2.4, .26 - i * .08, .34, '#D9D2C2', 1.5 + i * .1, { caida: 1.6 });
      const v = [], vent = (c, w) => [c - w / 2, c + w / 2, 1, 1.95];
      [-3.7, -2.15, 2.15, 3.7].forEach(c => v.push(vent(c, .95)));
      pared('x', FR, -L, L, N, [...v, [-.6, .6, 0, 2]], 1.5, .21);
      pared('x', AT, -L, L, N, [], 1.3, .21);
      pared('z', -L, AT + .13, FR - .13, N, [vent(-.4, .95)], 1.4, .21);
      pared('z', L, AT + .13, FR - .13, N, [vent(-.4, .95)], 1.7, .21);
      // Cubierta a dos aguas: la de adelante baja hasta cubrir el corredor
      const CU = { z: -.4, y: H + 1.62 }, bor = [[2.55, H - .22, 1], [AT - .5, H - .05, -1]];
      bor.forEach(([zb, yb, s]) => {
        const dz = zb - CU.z, dy = yb - CU.y, lar = Math.hypot(dz, dy), filas = Math.round(lar / .36), ang = Math.atan2(-dy, Math.abs(dz)) * s;
        for (let f = 0; f < filas; f++) for (let i = 0; i < 21; i++){
          const q = (f + .5) / filas;
          bloque((i - 10) * .5, CU.y + dy * q + .06, CU.z + dz * q, .485, .13, lar / filas + .03, TE[(i * 7 + f * 3 + (azar() * 3 | 0)) % 4], 5.75 - q * 1.5 + Math.abs(i - 10) * .028 + azar() * .1 + (s > 0 ? .12 : 0), { rx: ang, caida: 5 });
        }
      });
      for (let i = 0; i < 21; i++) bloque((i - 10) * .5, CU.y + .13, CU.z, .49, .15, .3, '#94401F', 6.05 + Math.abs(i - 10) * .02, { caida: 4 });
      // Hastiales
      [-L, L].forEach(x => { for (let f = 0; f < 6; f++){ const y = H + f * .25 + .12, k = 1 - (y - H + .2) / 1.62, a = CU.z + (AT - CU.z) * k, b = CU.z + (FR + .3 - CU.z) * k; if (b - a > .2) bloque(x, y, (a + b) / 2, .25, .24, b - a, BL, 4 + f * .08); } });
      // Corredor: columnas, baranda (chambrana) y ventanas con marco
      const cx = [-4.75, -3.1, -1.4, 1.4, 3.1, 4.75];
      cx.forEach((x, i) => { bloque(x, H / 2 - .12, 2.3, .17, H - .2, .17, VE, 3.4 + i * .07); bloque(x, .16, 2.3, .28, .3, .28, AM, 3.3 + i * .07); bloque(x, H - .2, 2.3, .34, .12, .22, AM, 4 + i * .05); });
      [[-4.75, -3.1], [-3.1, -1.4], [1.4, 3.1], [3.1, 4.75]].forEach(([a, b], i) => {
        [.42, .86].forEach(y => bloque((a + b) / 2, y, 2.3, b - a - .18, .07, .07, VE, 4.2 + i * .08));
        for (let k = 1; k < 6; k++) bloque(a + (b - a) * k / 6, .64, 2.3, .05, .4, .05, AM, 4.3 + i * .08 + k * .02);
      });
      [-3.7, -2.15, 2.15, 3.7].forEach(x => {
        [[0, .97, 1.08, .08], [0, 1.98, 1.08, .08]].forEach(([dx, y, w, h]) => bloque(x + dx, y, FR + .13, w, h, .1, VE, 4.1));
        [-.5, 0, .5].forEach(dx => bloque(x + dx, 1.47, FR + .13, dx ? .08 : .05, .96, .08, VE, 4.15));
      });
      [-.62, .62].forEach(dx => bloque(dx, 1, FR + .13, .1, 2, .12, VE, 3.9)); bloque(0, 2.04, FR + .13, 1.34, .1, .12, VE, 4);
      bloque(.3, .98, FR + .04, .56, 1.94, .08, '#2C8A5A', 3.95); bloque(.12, 1, FR + .1, .07, .07, .06, AM, 4.3);
      // Asta de la bandera
      bloque(6.9, -.05, 3.2, 1, .2, 1, '#D9D2C2', 4.6, { caida: 2 }); bloque(6.9, 2.9, 3.2, .1, 5.8, .1, '#F4F1E8', 4.9, { caida: 6, dur: .9 }); bloque(6.9, 5.85, 3.2, .2, .2, .2, AM, 5.5);
      // Pila de bloques por usar, junto a la grúa
      for (let k = 0; k < 9; k++) bloque(-7.2 + (k % 3) * .52, .13 + (k / 3 | 0) * .26, 2.4, .5, .25, .5, k % 2 ? BL : '#C4603A', .3 + k * .05, { caida: 2 });

      const g = geoBloque(.045);
      mallaP = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color: 0xffffff }), piezas.length);
      mallaP.castShadow = mallaP.receiveShadow = true; mallaP.frustumCulled = false;
      const c = new T.Color(); piezas.forEach((p, i) => { c.set(p.color); if (p.color === BL) c.multiplyScalar(.95 + azar() * .05); mallaP.setColorAt(i, c); });
      const G = U.grupo; G.add(mallaP);

      // Vidrios encendidos
      vidrios = new T.MeshBasicMaterial({ color: 0x2a3a33, toneMapped: false });
      const pl = new T.PlaneGeometry(1, 1);
      [[-3.7, 1.48, FR - .02, .95, .95], [-2.15, 1.48, FR - .02, .95, .95], [2.15, 1.48, FR - .02, .95, .95], [3.7, 1.48, FR - .02, .95, .95], [-.28, 1, FR - .02, .62, 2]].forEach(([x, y, z, w, h]) => { const m = new T.Mesh(pl, vidrios); m.position.set(x, y, z); m.scale.set(w, h, 1); m.userData.vid = 1; m.visible = false; G.add(m); });
      [[-L, 1], [L, 1]].forEach(([x]) => { const m = new T.Mesh(pl, vidrios); m.position.set(x * .995, 1.48, -.4); m.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; m.scale.set(.95, .95, 1); m.userData.vid = 1; m.visible = false; G.add(m); });
      luz = new T.PointLight(0xffb545, 0, 13, 1.7); luz.position.set(0, 1.7, 2.6); G.add(luz);

      // Bandera de Colombia
      const tb = new T.DataTexture(new Uint8Array([200, 16, 46, 255, 0, 48, 135, 255, 255, 205, 0, 255, 255, 205, 0, 255]), 1, 4); tb.magFilter = T.NearestFilter; tb.colorSpace = T.SRGBColorSpace; tb.needsUpdate = true; U.tirar.push(tb);
      const gb = new T.PlaneGeometry(2.4, 1.6, 22, 6); gb.translate(1.2, 0, 0); banPos = gb.attributes.position.array.slice();
      bandera = new T.Mesh(gb, new T.MeshLambertMaterial({ map: tb, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: tb, emissiveIntensity: .42, toneMapped: false })); bandera.position.set(6.95, 4.9, 3.2); bandera.castShadow = true; bandera.visible = false; G.add(bandera);

      hacerGrua(G, g);
    }

    function hacerGrua(G, g){
      grua = new T.Group(); grua.position.set(-7.4, 0, -1.8); G.add(grua);
      const caj = [], barra = (a, b, e, lista) => lista.push([a, b, e]);
      const arma = (lista, color) => {
        const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .12 }), lista.length), A = new T.Vector3(), B = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), d = new T.Vector3();
        lista.forEach(([a, b, e], i) => { A.set(...a); B.set(...b); d.copy(B).sub(A); const l = d.length(); q.setFromUnitVectors(up, d.normalize()); A.lerp(B, .5); m4.compose(A, q, s.set(e, l, e)); m.setMatrixAt(i, m4); });
        m.castShadow = true; m.frustumCulled = false; return m;
      };
      const alto = 8.6, r = .32;
      [[-r, -r], [r, -r], [r, r], [-r, r]].forEach(([x, z], i, t) => {
        barra([x, 0, z], [x, alto, z], .09, caj); const [x2, z2] = t[(i + 1) % 4];
        for (let k = 0; k < 11; k++){ const u = alto / 11; barra([x, k * u, z], [x2, k * u + u, z2], .045, caj); barra([x, k * u, z], [x2, k * u, z2], .045, caj); }
      });
      grua.add(arma(caj, 0xffbe0a));
      const br = new T.Group(); br.position.y = alto; grua.add(br); U.brazo = br; const b2 = [], p = .24;
      const R0 = -3, R1 = 8.4;
      barra([R0, 0, -p], [R1, 0, -p], .08, b2); barra([R0, 0, p], [R1, 0, p], .08, b2); barra([0, .62, 0], [R1 - .4, .5, 0], .07, b2);
      for (let x = 0; x < R1 - .6; x += .7){ barra([x, 0, -p], [x + .35, .55, 0], .04, b2); barra([x + .35, .55, 0], [x + .7, 0, -p], .04, b2); barra([x, 0, p], [x + .35, .55, 0], .04, b2); barra([x + .35, .55, 0], [x + .7, 0, p], .04, b2); barra([x, 0, -p], [x, 0, p], .04, b2); }
      barra([0, 0, 0], [0, 1.9, 0], .12, b2); barra([0, 1.9, 0], [R1 * .62, .55, 0], .035, b2); barra([0, 1.9, 0], [R0 + .3, .1, 0], .035, b2);
      br.add(arma(b2, 0xffbe0a));
      const con = arma([[[R0 + .1, -.55, 0], [R0 + .1, .25, 0], 1]], 0x8b8f8c); con.scale.set(1, 1, .7); br.add(con);
      const cab = arma([[[.45, -.75, .45], [.45, -.05, .45], .62]], 0xfbf5e6); br.add(cab);
      carga = new T.Group(); carga.position.set(5.9, 0, 0); br.add(carga);
      const cable = arma([[[0, 0, 0], [0, -1, 0], .03]], 0x2d3a34); U.cable = cable; carga.add(cable);
      const bq = arma([[[0, -.25, 0], [0, .25, 0], .62]], 0xc4603a); U.bq = bq; carga.add(bq);
    }

    function hacerArboles(suelo){
      const sitios = [];
      for (let i = 0; i < 420 && sitios.length < 120; i++){
        const a = azar() * 6.283, r = 7.2 + azar() * 13, x = Math.cos(a) * r, z = Math.sin(a) * r * .9;
        if (z > 3 && Math.abs(x) < 6 && r < 9.5) continue;              // despeja la vista del frente
        const y = suelo(x, z); if (y < 1.6) continue;
        sitios.push([x, y, z, .55 + azar() * .6]);
      }
      const gc = new T.IcosahedronGeometry(.62, 1), gt = new T.CylinderGeometry(.08, .11, .7, 5), c = new T.Color();
      arboles = [new T.InstancedMesh(gc, new T.MeshLambertMaterial({ flatShading: true }), sitios.length), new T.InstancedMesh(gt, new T.MeshLambertMaterial({ color: 0x6d4b32 }), sitios.length)];
      sitios.forEach(([x, y, z, s], i) => { arbD.push({ x, y, z, s, t0: 1 + Math.hypot(x, z) * .1 + azar() * .4 }); arboles[0].setColorAt(i, c.set(['#2F7F45', '#3F8F46', '#1E6B45', '#6A9C3A', '#D9A520'][azar() * 4.15 | 0])); });
      arboles.forEach(m => { m.castShadow = true; m.frustumCulled = false; esc.add(m); });
    }

    function hacerCielo(){
      const S = { am: U.am, t: U.ta, dsol: { value: new T.Vector3(-.13, .02, -1).normalize() } };
      const cielo = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: S,
        vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 d; uniform float am,t; uniform vec3 dsol;
          float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
          void main(){ vec3 n=normalize(d); float y=max(n.y,0.);
            vec3 dia=mix(vec3(.98,.76,.45),vec3(.90,.74,.45),smoothstep(0.,.05,y)); dia=mix(dia,vec3(.52,.66,.47),smoothstep(.03,.12,y)); dia=mix(dia,vec3(.17,.46,.36),smoothstep(.09,.22,y)); dia=mix(dia,vec3(.05,.27,.20),smoothstep(.18,.42,y));
            vec3 noc=mix(vec3(.17,.34,.28),vec3(.03,.13,.11),smoothstep(0.,.3,y));
            vec3 c=mix(noc,dia,am); float s=max(dot(n,dsol),0.);
            c=mix(c,vec3(1.,.74,.32),am*pow(s,18.)*.6); c=mix(c,vec3(1.,.90,.58),am*pow(s,170.)*.9); c=mix(c,vec3(1.,.985,.88),am*smoothstep(.9994,.99965,s));
            vec2 g=n.xz/(n.y+.4)*70.; float e=step(.985,h(floor(g)))*smoothstep(.35,.0,length(fract(g)-.5)); c+=e*(1.-am*.85)*smoothstep(.1,.4,y)*.55*(.7+.3*sin(t*2.+h(floor(g)+3.)*40.));
            c+=(h(gl_FragCoord.xy)-.5)/200.; gl_FragColor=vec4(c,1.); }` }));
      cielo.frustumCulled = false; cielo.renderOrder = -5; esc.add(cielo);
      // Mar de nubes: varias capas delgadas
      const tx = ruido(); U.tirar.push(tx); U.nubes = [];
      const gn = new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2);
      for (let k = 0; k < 4; k++){
        const m = new T.Mesh(gn, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tx: { value: tx }, t: U.ta, am: U.am, k: { value: k / 3 }, dsol: S.dsol },
          vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
          fragmentShader: `varying vec3 w; uniform sampler2D tx; uniform float t,am,k; uniform vec3 dsol;
            void main(){ vec2 p=w.xz*.0085; float a=texture2D(tx,p+vec2(t*.0016,t*.0007)).r, b=texture2D(tx,p*2.7-vec2(t*.0021,0.)).r; float n=a*.68+b*.32;
              float dist=length(w-cameraPosition), lej=smoothstep(70.,230.,dist);
              float q=smoothstep(.36+k*.2,.56+k*.2,n)*(k<.01?.95:.62); q=mix(q,k<.01?1.:.5,lej);
              float s=max(dot(normalize(w-cameraPosition),dsol),0.);
              vec3 d=mix(vec3(.72,.70,.56),vec3(1.,.93,.78),clamp((n-.3)*1.9+k*.25,0.,1.)); d+=vec3(.5,.25,.02)*pow(s,10.)*.35; d=mix(d,vec3(.97,.77,.46),lej);
              vec3 o=mix(vec3(.10,.24,.20),vec3(.26,.44,.37),clamp((n-.3)*1.9,0.,1.)); o=mix(o,vec3(.17,.34,.28),lej);
              gl_FragColor=vec4(mix(o,d,am),q*(1.-smoothstep(150.,320.,dist))); }` }));
        m.position.y = .2 + k * .4; m.renderOrder = 1 + k * .1; m.frustumCulled = false; esc.add(m); U.nubes.push(m);
      }
      // Polvo dorado cerca de la cámara
      const n = 70, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(azar() - .5) * 34, 4 + azar() * 12, -6 + azar() * 22], i * 3);
      const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(p, 3));
      polvo = new T.Points(gp, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: U.ta, tam: U.tam, am: U.am, tex: { value: U.brillo } },
        vertexShader: 'uniform float t,tam; varying float a; void main(){ vec3 q=position; q.x+=sin(t*.23+position.z)*1.4; q.y+=sin(t*.31+position.x*2.)*.8; a=.35+.65*abs(sin(t*.6+position.x*3.)); vec4 p=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*p; gl_PointSize=tam*150./-p.z; }',
        fragmentShader: 'uniform sampler2D tex; uniform float am; varying float a; void main(){ float g=texture2D(tex,gl_PointCoord).a; gl_FragColor=vec4(vec3(1.,.8,.4)*g*a*am*.55,1.); }' }));
      polvo.frustumCulled = false; polvo.renderOrder = 8; esc.add(polvo);
      // Aves
      const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute([0,0,0, -.7,.0,.12, 0,0,.26, 0,0,0, 0,0,.26, .7,0,.12], 3));
      for (let i = 0; i < 6; i++){ const a = new T.Mesh(ga.clone(), new T.MeshBasicMaterial({ color: 0x1d3a2e, side: T.DoubleSide, fog: false })); a.userData = { f: azar() * 6, dx: i * 1.5 - (i % 2) * .8, dy: (i % 3) * .5, dz: (i % 2) * 1.6 }; esc.add(a); aves.push(a); }
    }

    /* ── montar ── */
    function montar(D){
      const cv = document.createElement('canvas'); cv.className = 'in-lienzo'; cv.setAttribute('aria-hidden', 'true');
      ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
      cuadro = cv; caja.appendChild(cv);
      pr = Math.min(window.devicePixelRatio || 1, 1.75);
      ren.setPixelRatio(pr); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.AgXToneMapping; ren.toneMappingExposure = 1.12;
      m4 = new T.Matrix4(); q4 = new T.Quaternion(); eu = new T.Euler(); v1 = new T.Vector3(); v2 = new T.Vector3();
      Object.assign(U, { t: { value: 0 }, ta: { value: 0 }, am: { value: 0 }, tam: { value: 1 }, fiesta: { value: 0 }, bruma: { value: new T.Vector3() }, brillo: brillo(), tirar: [], grupo: new T.Group() }); U.tirar.push(U.brillo);
      esc = new T.Scene(); esc.fog = new T.Fog(0x2c5747, 34, 150);
      cam = new T.PerspectiveCamera(30, 1, .5, 900);
      hemi = new T.HemisphereLight(0xcfe6d6, 0x3d5a41, 1); esc.add(hemi);
      sol = new T.DirectionalLight(0xffc070, 1); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; sol.shadow.radius = 5;
      Object.assign(sol.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 1, far: 90 }); esc.add(sol, sol.target);
      const suelo = hacerTerreno(D);
      U.grupo.position.set(ESC.x, ESC.y, ESC.z); U.grupo.rotation.y = .6; esc.add(U.grupo);
      sol.target.position.set(0, ESC.y, 0); sol.position.set(-26, ESC.y + 15, 3);
      hacerEscuela(); hacerArboles(suelo); hacerCielo();
      cv.addEventListener('webglcontextlost', alPerder); cv.addEventListener('webglcontextrestored', alVolver);
      addEventListener('resize', encuadrar); document.addEventListener('visibilitychange', alVer);
      if (!quieta) addEventListener('pointermove', alMover, { passive: true });
      // Fuera de la vista (página desplazada) no se gasta: se retoma al volver.
      if (window.IntersectionObserver){ U.io = new IntersectionObserver(e => { U.fuera = !e[e.length - 1].isIntersecting; if (!U.fuera){ ultimo = 0; pedir(); } }); U.io.observe(caja); }
      if (window.ResizeObserver){ U.ro = new ResizeObserver(encuadrar); U.ro.observe(caja); }
      encuadrar();
      if (quieta){ reloj = 40; pose(0); ren.render(esc, cam); caja.classList.add('con3d'); }
      else { pose(0); ren.render(esc, cam); caja.classList.add('con3d'); pedir(); }
    }

    function encuadrar(){
      if (!ren || !vivo) return;
      const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return;
      ren.setPixelRatio(pr); ren.setSize(w, h, false); cam.aspect = w / h; U.tam.value = h * pr / 760 * (w < 700 ? 1.5 : 1);
      const cx = op.centroX ? op.centroX(w) : .5;
      cam.setViewOffset(w, h, Math.round((.5 - cx) * w), Math.round((op.subir ? op.subir(w) : 0) * h), w, h);   // subir: fracción del alto
      U.cerca = w / h * cx * 2;                                        // ancho libre a la izquierda de la tarjeta, en altos de pantalla
      if (caja.classList.contains('con3d')){ pose(0); ren.render(esc, cam); }   // cambiar el tamaño borra el lienzo: se pinta de una vez
    }
    const alMover = e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; };
    const alVer = () => { ultimo = 0; if (!document.hidden) pedir(); };
    const alPerder = e => { e.preventDefault(); perdido = true; caja.classList.replace('con3d', 'sin3d'); cancelAnimationFrame(raf); raf = 0; };
    const alVolver = () => { perdido = false; caja.classList.remove('sin3d'); caja.classList.add('con3d'); if (quieta) encuadrar(); else pedir(); };
    // Si el navegador frena las animaciones (panel lateral, ahorro de energía), el respaldo pinta igual cada 350 ms.
    function pedir(){
      if (raf || !vivo || perdido || document.hidden || quieta || U.fuera) return;
      raf = requestAnimationFrame(bucle); clearTimeout(respaldo);
      respaldo = setTimeout(() => { if (raf){ cancelAnimationFrame(raf); bucle(performance.now()); } }, 350);
    }
    function bucle(ms){
      raf = 0; if (!vivo || perdido || document.hidden) return;
      const dt = ultimo ? (ms - ultimo) / 1000 : .034;                    // más de .03: con .016 el ahorro de abajo se saltaba todos los cuadros al volver a la pestaña
      if ((op.guia ? U.quieto : reloj > DUR + 2) && dt < .03 && fiesta < -5){ pedir(); return; }  // ya armada, basta con ~30 cuadros por segundo
      ultimo = ms; reloj += Math.min(dt, medidos > 6 ? 1.5 : .12);     // al comienzo el equipo compila: no se salta nada
      pose(Math.min(dt, .12)); ren.render(esc, cam);
      // Equipo lento: menos resolución y, si no alcanza, sombras fijas
      if (++medidos > 12 && medidos < 400 && dt < .3){ lentos += dt > .05 ? 1 : -.5; if (lentos < 0) lentos = 0; if (lentos > 18){ lentos = 0; if (pr > 1) pr = 1; else if (pr > .75) pr = .75; else { ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; } encuadrar(); } }
      pedir();
    }

    /* ── un cuadro ── */
    function pose(dt){
      const g = op.guia ? op.guia(dt) : null; if (g){ tv += dt; reloj = g.t; U.quieto = !g.cambia && !g.sismo; }
      const t = reloj, ta = g ? tv : t, tt = g ? 40 : t, fin = !g && t > DUR + 1.6;   // t arma la escuela; ta mueve nubes y bandera; tt, el terreno
      U.t.value = g ? g.luces : t; U.ta.value = ta; const am = U.am.value = g ? g.am : suave(.6, 8, t); const f = U.fiesta.value = lim(1 - Math.abs(t - fiesta - .7) / .9, 0, 1);
      // Luz: de la madrugada al amanecer
      esc.fog.color.set(0x3a6250).lerp(U.niebla || (U.niebla = C('#F0C078')), am); esc.fog.near = 36; esc.fog.far = 205 - 10 * am;
      sol.intensity = .35 + am * 4.9; sol.color.set(0x9fc7b8).lerp(U.cSol || (U.cSol = C('#FFC27A')), suave(0, .7, am));
      hemi.intensity = .9 + am * .6; ren.toneMappingExposure = 1.02 + f * .12;
      U.bruma.value.set(.17 + .74 * am, .33 + .50 * am, .27 + .39 * am);
      // Terreno: sube en onda desde la escuela
      if (!U.terListo){
        const a = terreno.instanceMatrix.array; let falta = false;
        for (let i = 0; i < terY.length; i++){ const q = lim((tt - terD[i] + .25) / 1.1, 0, 1); if (q < 1) falta = true; a[i * 16 + 13] = terY[i] - 7 * Math.pow(1 - q, 3); }
        terreno.instanceMatrix.needsUpdate = true; U.terListo = !falta;
      }
      if (g && g.cambia) escombros(g);
      if (g ? !U.armada : (!fin || !U.armada)){
        if (!g) piezas.forEach((p, i) => {
          if (p.ok) return; const q = lim((t - p.t0) / p.dur, 0, 1), e = rebota(q); if (q >= 1) p.ok = 1;
          eu.set(p.rx + (1 - q) * .5, p.ry + (1 - q) * .7, 0); q4.setFromEuler(eu); const s = q <= 0 ? 0 : Math.min(1, q * 3.2);
          m4.compose(v1.set(p.x, p.y + (1 - e) * p.caida, p.z), q4, v2.set(p.w * s, p.h * s, p.d * s)); mallaP.setMatrixAt(i, m4);
        }); mallaP.instanceMatrix.needsUpdate = true;
        casD.forEach((p, i) => { const s = rebota(lim((tt - p.t0 + .5) / .6, 0, 1)); m4.makeScale(p.w * s, p.al * s, p.w * s); m4.setPosition(p.x, p.y - p.al / 2 * (1 - s), p.z); casitas.setMatrixAt(i, m4); }); casitas.instanceMatrix.needsUpdate = true;
        arbD.forEach((p, i) => { const s = p.s * rebota(lim((tt - p.t0) / .7, 0, 1)); m4.makeScale(s, s * 1.1, s); m4.setPosition(p.x, p.y + .95 * s, p.z); arboles[0].setMatrixAt(i, m4); m4.makeScale(s, s, s); m4.setPosition(p.x, p.y + .3 * s, p.z); arboles[1].setMatrixAt(i, m4); }); arboles.forEach(m => m.instanceMatrix.needsUpdate = true);
        U.armada = fin || !!g;
      }
      // Ventanas y luz del corredor
      const lz = g && g.caida ? 0 : suave(5.2, 7.4, t); const vd = t > 3.2 && !(g && g.caida > .3); if (vd !== !!U.vid){ U.vid = vd; U.grupo.children.forEach(m => { if (m.userData.vid) m.visible = vd; }); }
      vidrios.color.setRGB(.05 + 1.05 * lz, .09 + .62 * lz, .07 + .16 * lz); luz.intensity = lz * (13 + 10 * f);
      // Bandera: sube y ondea
      const sb = suave(5.9, 7.5, t); bandera.visible = t > 5.8 && !(g && g.caida > .02); bandera.position.y = 1.6 + 3.35 * sb;
      if (bandera.visible){ const a = bandera.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3){ const x = banPos[i], k = x / 2.4; a[i + 2] = Math.sin(x * 2.5 - ta * 4.2) * .26 * k + Math.sin(x * 5 - ta * 6 + banPos[i + 1]) * .05 * k; a[i + 1] = banPos[i + 1] - k * k * .18 + Math.sin(x * 2 - t * 4.2) * .05 * k; } bandera.geometry.attributes.position.needsUpdate = true; bandera.geometry.computeVertexNormals(); }
      // Grúa
      const sg = g ? g.grua : sale(lim((t - .2) / 1.5, 0, 1)); grua.visible = sg > .01; grua.position.y = -11 * (1 - sg);
      U.brazo.rotation.y = fin || g ? -.35 + Math.sin(ta * .22) * .5 : -.2 + Math.sin(t * 1.05) * .42;
      const lc = 2.6 + Math.sin(ta * (fin || g ? .4 : 1.5)) * 1.1; carga.position.x = 5.6 + Math.sin(ta * .5) * 1.5; U.cable.scale.y = lc; U.bq.position.y = -lc - .2; carga.rotation.z = Math.sin(ta * 1.3) * .03;
      // Aves
      aves.forEach(a => { const u = a.userData, k = ((ta * 1.1 + 9) % 70) - 22; a.position.set(26 - k * 1.1 + u.dx, 14.5 + u.dy + Math.sin(ta * .5 + u.f) * .4, -22 + u.dz); a.rotation.y = 1.4; const p = a.geometry.attributes.position; const y = Math.sin(t * 7 + u.f) * .34; p.setY(1, y); p.setY(5, y); p.needsUpdate = true; });
      // Cámara: se acerca mientras se arma y sigue un poco al mouse
      const e = sale(lim(t / (DUR + 1), 0, 1)), k = 1 - Math.exp(-dt * 2.4); sx += (mx - sx) * k; sy += (my - sy) * k;
      const abre = lim(1.5 / (U.cerca || 1.5), .86, 1.75), dist = (g ? g.dist : 31 + 12 * (1 - e)) * abre - f * 2.2;
      const az = (g ? g.az : .2 + (1 - e) * .34) + Math.sin(ta * .09) * .022 + sx * .05, el = (g ? g.el : .15 + (1 - e) * .12) - sy * .02;
      v1.set(0, ESC.y + 5.6, -1);
      cam.position.set(v1.x + Math.sin(az) * Math.cos(el) * dist, v1.y + Math.sin(el) * dist - 1.2, v1.z + Math.cos(az) * Math.cos(el) * dist); cam.lookAt(v1);
      if (g && g.sismo){ const s = g.sismo; cam.position.x += Math.sin(ta * 47) * .22 * s; cam.position.y += Math.sin(ta * 61 + 1) * .16 * s; cam.rotation.z += Math.sin(ta * 39) * .008 * s; U.grupo.position.x = ESC.x + Math.sin(ta * 53) * .1 * s; }
    }

    /* La escuela de la Historia: caida = cuánto se desplomó (0 a 1); limpia = cuánto se retiró de los escombros. */
    function escombros(g){
      piezas.forEach((p, i) => {
        if (!p.r) p.r = [azar(), azar(), azar(), azar()];
        const q = lim((g.t - p.t0) / p.dur, 0, 1), e = rebota(q), s = (q <= 0 ? 0 : Math.min(1, q * 3.2)) * (1 - g.limpia);
        // Se cae lo alto: la cubierta y la parte de arriba de los muros; lo bajo queda en pie.
        const alto = lim((p.y - .9 + p.r[0] * 1.1) / 1.6, 0, 1), k = suave(p.r[1] * .45, .55 + p.r[1] * .45, g.caida) * alto, piso = .12 + p.r[2] * .55;
        eu.set(p.rx + (1 - q) * .5 + k * (p.r[0] - .5) * 3, p.ry + (1 - q) * .7 + k * (p.r[3] - .5) * 2.4, k * (p.r[2] - .5) * 2.6); q4.setFromEuler(eu);
        m4.compose(v1.set(p.x + k * (p.r[3] - .5) * 2.2, p.y + (1 - e) * p.caida + (piso - p.y) * k * k, p.z + k * (p.r[0] - .35) * 2.6), q4, v2.set(p.w * s, p.h * s, p.d * s)); mallaP.setMatrixAt(i, m4);
      }); mallaP.instanceMatrix.needsUpdate = true;
    }

    function destruir(){
      if (!vivo) return; vivo = false; clearTimeout(respaldo); cancelAnimationFrame(raf); raf = 0;
      removeEventListener('resize', encuadrar); removeEventListener('pointermove', alMover); document.removeEventListener('visibilitychange', alVer);
      if (U.ro) U.ro.disconnect(); if (U.io) U.io.disconnect();
      if (esc) esc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isLight && o.dispose) o.dispose(); });
      (U.tirar || []).forEach(x => x.dispose());
      if (ren){ cuadro.removeEventListener('webglcontextlost', alPerder); cuadro.removeEventListener('webglcontextrestored', alVolver); ren.dispose(); ren.forceContextLoss(); }
      if (cuadro) cuadro.remove(); caja.classList.remove('con3d', 'sin3d');
    }

    cargarAdorno().then(() => Promise.all([
      import(new URL('vendor/three/three.module.min.js', document.baseURI).href),
      fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
    ])).then(([mod, D]) => { if (!vivo) return; T = mod; montar(D); })
      .catch(err => { console.info('Ingreso sin escena 3D:', err && err.message); destruir(); caja.classList.add('sin3d'); });

    return { destruir, encuadrar, celebrar(){ fiesta = reloj; pedir(); }, ir(t){ reloj = t; } };
  }
