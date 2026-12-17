/* app/js/mapa_bloques.js — Mapa de Caldas en bloques para el tablero (2026-12-16): el mismo mundo del ingreso visto desde arriba.
   Script clásico; comparte el ámbito global. Lo usa tablero3d.js. Reemplaza a mapa3d.js, que queda guardado y sin uso.

   mapaBloques3D(caja, {quieta, etiquetas, alElegir, alPasar, alListo, alFallar}) → {datos, elegir, general, destruir}
     datos(por)   por = { CLAVE: { ladrillos: [{c: '#hex', on}], rotulo, peso } }. Un ladrillo es una sede; el orden es de abajo hacia arriba
                  y on:false lo deja apagado (no cumple la cifra elegida).
     elegir(c)    levanta el municipio, apaga los demás y acerca la cámara; '' vuelve a la vista general.
   Se dibuja solo cuando algo cambia. El relieve sale de data/caldas3d.json; los bloques de alrededor son decorado, sin dato.
   Con «reducir movimiento» todo queda en su sitio de una vez. Si no hay WebGL llama a alFallar y la lista de municipios basta. */

  function mapaBloques3D(caja, op){
    const quieta = !!op.quieta, P = 6, LAD = 2, LALTO = 1.45, tirar = [];
    let vivo = true, T = null, ren, esc, cam, cv, raf = 0, reserva = 0, lenta = false, ult = 0, perdido = false, visto = false, io = null, ro = null;
    let terreno, arb, ladr = null, sol, B = [], M = [], porClave = {}, elegido = '', encima = '', datosP = null, entrada = 0, listo = false;
    let m4, v3, W = 1, H = 1, LW = 1, LA = 0, LB = 1, sombra = true, color0, arbD = [];
    const lim = (v, a, b) => Math.max(a, Math.min(b, v)), sale = q => 1 - Math.pow(1 - q, 3);
    const rebota = q => { const c = 1.2; return 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); };
    const azar = (() => { let s = 7707; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; })();
    const norma = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    const GEN = { az: -.16, el: .84, dist: 150, x: 0, y: 2, z: 0 }, c = Object.assign({}, GEN), meta = Object.assign({}, GEN);

    function bloque(b, alto){
      const s = new T.Shape(), h = .5 - b; s.moveTo(-h, -h); s.lineTo(h, -h); s.lineTo(h, h); s.lineTo(-h, h); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: alto - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1, curveSegments: 1 });
      g.rotateX(-Math.PI / 2); g.translate(0, b - alto, 0); tirar.push(g); return g;   // la cara de arriba queda en y = 0
    }

    function hacerTerreno(D){
      const ncx = D.ncx, ncy = D.ncy, vw = ncx + 1, K = P * D.h;
      const cel = new Uint8Array(ncx * ncy).fill(255);
      { let p = 0; for (let i = 0; i < D.runs.length; i += 2){ cel.fill(D.runs[i], p, p + D.runs[i + 1]); p += D.runs[i + 1]; } }
      const b = atob(D.z), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
      const alt = new Int16Array(u8.buffer), vid = new Int32Array(vw * (ncy + 1)).fill(-1);
      for (let r = 0; r < ncy; r++) for (let q = 0; q < ncx; q++) if (cel[r * ncx + q] !== 255){ const a = r * vw + q; vid[a] = vid[a + 1] = vid[a + vw] = vid[a + vw + 1] = 0; }
      { let n = 0; for (let i = 0; i < vid.length; i++) if (vid[i] === 0) vid[i] = n++; }
      const nx = Math.ceil(ncx / P), ny = Math.ceil(ncy / P), G = new Map(), kk = (i, j) => i + ',' + j;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++){
        const cu = {}; let n = 0, s = 0;
        for (let v = 0; v < P; v++) for (let u = 0; u < P; u++){ const r = j * P + v, q = i * P + u; if (r >= ncy || q >= ncx) continue; const id = cel[r * ncx + q]; if (id !== 255){ n++; s += alt[vid[r * vw + q]]; cu[id] = (cu[id] || 0) + 1; } }
        if (n < P * P * .45) continue;
        G.set(kk(i, j), { i, j, x: i - nx / 2 + .5, z: -(j - ny / 2 + .5), m: s / n, k: Number(Object.keys(cu).sort((a, d) => cu[d] - cu[a])[0]) });
      }
      const V4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], V8 = V4.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
      const lisa = [...G.values()].map(o => { let a = o.m * 2, n = 2; V8.forEach(([u, v]) => { const w = G.get(kk(o.i + u, o.j + v)); if (w){ a += w.m; n++; } }); return a / n; });
      [...G.values()].forEach((o, i) => { o.m = o.m * .35 + lisa[i] * .65; o.y = 2.2 + Math.pow(Math.max(0, Math.min(o.m, 3300) - 150) / 1000, 1.2) * 1.55; });
      // El Nevado del Ruiz queda en el límite: se completa la falda, también por fuera, para que sea montaña y no torre.
      const cum = [...G.values()].reduce((a, o) => o.m > a.m ? o : a), falda = o => Math.max(0, 1 - Math.hypot(o.x - cum.x, o.z - cum.z) / 9);
      G.forEach(o => { const f = falda(o); if (f){ o.y += 4.6 * Math.pow(f, 1.5); o.m = Math.max(Math.min(o.m, 3500), 2400 + f * 2100); } });
      // Distancia al borde del municipio: 0 = lindero. La torre va en el punto más adentro.
      let capa = [...G.values()].filter(o => V4.some(([u, v]) => { const w = G.get(kk(o.i + u, o.j + v)); return !w || w.k !== o.k; })); capa.forEach(o => { o.d = 0; });
      while (capa.length){ const sig = []; capa.forEach(o => V4.forEach(([u, v]) => { const w = G.get(kk(o.i + u, o.j + v)); if (w && w.k === o.k && w.d == null){ w.d = o.d + 1; sig.push(w); } })); capa = sig; }
      M = D.munis.map((m, k) => ({ k, nombre: m.name, clave: norma(m.name), bl: [], alza: 0, meta: 0 }));
      G.forEach(o => M[o.k].bl.push(o));
      M.forEach(m => {
        if (!m.bl.length) return; porClave[m.clave] = m;
        const cx = m.bl.reduce((a, o) => a + o.x, 0) / m.bl.length, cz = m.bl.reduce((a, o) => a + o.z, 0) / m.bl.length;
        const t = m.bl.slice().sort((a, d) => (d.d * 4 - Math.hypot(d.x - cx, d.z - cz)) - (a.d * 4 - Math.hypot(a.x - cx, a.z - cz)))[0];
        m.x = t.x; m.z = t.z; m.cx = cx; m.cz = cz; m.radio = Math.max(...m.bl.map(o => Math.hypot(o.x - cx, o.z - cz)));
        const pl = m.bl.filter(o => Math.abs(o.x - t.x) < 1.6 && Math.abs(o.z - t.z) < 1.6 && o.d > 0); if (!pl.length) pl.push(t);
        m.y = pl.reduce((a, o) => a + o.y, 0) / pl.length; pl.forEach(o => { o.y = m.y; o.plaza = true; });
      });
      // Alrededor: cerros bajos que se pierden en la bruma, para que Caldas no flote en el vacío.
      const fuera = new Map();
      for (let j = -26; j < ny + 40; j++) for (let i = -40; i < nx + 40; i++) if (!G.has(kk(i, j))){
        const h = Math.sin(i * .21 + j * .13) + Math.sin(j * .27 - i * .09 + 2) + Math.sin((i + j) * .11 + 4) * .8;
        const o = { x: i - nx / 2 + .5, z: -(j - ny / 2 + .5) }, f = falda(o);
        fuera.set(kk(i, j), { f, i, j, x: i - nx / 2 + .5, z: -(j - ny / 2 + .5), y: Math.round((-1.2 + h * .55 + azar() * .25 + 11.5 * Math.pow(f, 1.25)) * 4) / 4, k: -1 });
      }
      B = [...G.values(), ...fuera.values()];
      const ramp = [[0, '#8DB453'], [900, '#63A34E'], [1700, '#3F8F4E'], [2500, '#2F7A4C'], [3200, '#6B8B62'], [3600, '#A9B39D'], [3900, '#F0F4F2'], [4400, '#FFFFFF']].map(([m, h]) => [m, new T.Color(h)]);
      const q = new T.Color(), arena = new T.Color('#D9C79A'), lejos = new T.Color('#2A6B4C'), nieve = new T.Color('#FFFFFF');
      const mat = new T.MeshLambertMaterial({ color: 0xffffff }); tirar.push(mat);
      terreno = new T.InstancedMesh(bloque(.08, 9), mat, B.length); terreno.castShadow = terreno.receiveShadow = true; terreno.frustumCulled = false;
      color0 = new Float32Array(B.length * 3);
      B.forEach((o, i) => {
        o.n = i;
        if (o.k < 0){ q.copy(lejos); if (o.f > .72) q.lerp(nieve, (o.f - .72) * 2.4); q.multiplyScalar(.8 + azar() * .3); }
        else {
          let k = 1; while (k < ramp.length - 1 && o.m > ramp[k][0]) k++;
          q.copy(ramp[k - 1][1]).lerp(ramp[k][1], lim((o.m - ramp[k - 1][0]) / (ramp[k][0] - ramp[k - 1][0]), 0, 1));
          q.multiplyScalar((.92 + azar() * .16) * (.84 + (o.k * 5 % 4) * .11));                // cada municipio, un verde apenas distinto
          if (o.d === 0 && o.m < 3300) q.multiplyScalar(.55); if (o.plaza) q.lerp(arena, .75);               // el lindero va oscuro
        }
        q.toArray(color0, i * 3); terreno.setColorAt(i, q); m4.makeTranslation(o.x, o.y, o.z); terreno.setMatrixAt(i, m4);
      });
      esc.add(terreno);
      // Árboles pequeños, lejos de las torres
      const sitios = [...G.values()].filter(o => !o.plaza && o.d > 0 && o.m < 3000 && azar() < .2);
      const ga = new T.IcosahedronGeometry(.42, 1), ma = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }); tirar.push(ga, ma);
      arb = new T.InstancedMesh(ga, ma, sitios.length); arb.castShadow = true; arb.frustumCulled = false;
      arbD = sitios.map((o, i) => { const s = .7 + azar() * .7, d = { o, k: o.k, x: o.x + (azar() - .5) * .5, z: o.z + (azar() - .5) * .5, s }; q.setHSL(.3 + azar() * .07, .42, .2 + azar() * .1); arb.setColorAt(i, q); d.n = i; return d; });
      esc.add(arb); arbD.forEach(d => ponArbol(d, 0));
    }
    function ponArbol(d, y){ m4.makeScale(d.s, d.s * 1.15, d.s); m4.setPosition(d.x, d.o.y + .32 * d.s + y, d.z); arb.setMatrixAt(d.n, m4); }

    /* Torres: un ladrillo por sede */
    function hacerLadrillos(){
      if (ladr){ esc.remove(ladr); ladr.dispose(); ladr = null; }
      const max = Math.max(1, ...Object.values(datosP).map(d => d.ladrillos.length)), L = max > 60 ? 3 : 2, lista = [];
      M.forEach(m => {
        const d = datosP[m.clave]; m.lad = [];
        if (!d) return;
        d.ladrillos.forEach((l, i) => { const p = Math.floor(i / (L * L)), q = i % (L * L), o = { x: m.x + (q % L - (L - 1) / 2) * LAD, z: m.z + ((L - 1) / 2 - Math.floor(q / L)) * LAD, y: m.y + (p + 1) * LALTO, p, m, l, n: lista.length, t0: .25 + p * .16 + (m.x + 50) * .012 + q * .03 }; m.lad.push(o); lista.push(o); });
        m.cima = m.y + Math.ceil(d.ladrillos.length / (L * L)) * LALTO;
      });
      if (!lista.length) return;
      if (!hacerLadrillos.g){ hacerLadrillos.g = bloque(.07, 1); hacerLadrillos.m = new T.MeshLambertMaterial({ color: 0xffffff }); tirar.push(hacerLadrillos.m); }
      ladr = new T.InstancedMesh(hacerLadrillos.g, hacerLadrillos.m, lista.length); ladr.castShadow = ladr.receiveShadow = true; ladr.frustumCulled = false;
      ladr.userData.lista = lista; esc.add(ladr); colorear(); ponLadrillos();
    }
    function ponLadrillos(){
      if (!ladr) return;
      ladr.userData.lista.forEach(o => { const q = lim((entrada - o.t0) / .55, 0, 1), s = q <= 0 ? 0 : Math.min(1, q * 4); m4.makeScale(LAD * .95 * s, LALTO * .95 * s, LAD * .95 * s); m4.setPosition(o.x, o.y + (1 - rebota(q)) * 9 + o.m.alza, o.z); ladr.setMatrixAt(o.n, m4); });
      ladr.instanceMatrix.needsUpdate = true; sombra = true;
    }
    function colorear(){
      const q = new T.Color(), gris = new T.Color('#274B3D'), g2 = new T.Color('#4E6A5E');
      B.forEach(o => { if (o.k < 0) return; const m = M[o.k]; q.fromArray(color0, o.n * 3); if (elegido && elegido !== m.clave) q.lerp(gris, .62); else if (encima === m.clave || elegido === m.clave) q.multiplyScalar(1.28); terreno.setColorAt(o.n, q); });
      terreno.instanceColor.needsUpdate = true;
      if (!ladr) return;
      ladr.userData.lista.forEach(o => { q.set(o.l.c); if (!o.l.on) q.copy(g2); if (elegido && elegido !== o.m.clave) q.lerp(gris, .6); ladr.setColorAt(o.n, q); });
      ladr.instanceColor.needsUpdate = true;
    }

    /* Cámara y etiquetas */
    function ponCam(o){ cam.position.set(o.x + Math.sin(o.az) * Math.cos(o.el) * o.dist, o.y + Math.sin(o.el) * o.dist, o.z + Math.cos(o.az) * Math.cos(o.el) * o.dist); cam.lookAt(o.x, o.y, o.z); cam.updateMatrixWorld(); }
    function encuadre(){
      // La distancia mínima con la que Caldas cabe completa
      const o = Object.assign({}, GEN), pts = B.filter(b => b.k >= 0 && b.d === 0), mx = W < 600 ? .97 : .94;
      const mide = () => { ponCam(o); let a = 9, b = -9, d = 9, e = -9; pts.forEach(p => { v3.set(p.x, p.y + 2, p.z).project(cam); a = Math.min(a, v3.x); b = Math.max(b, v3.x); d = Math.min(d, v3.y); e = Math.max(e, v3.y); }); return [a, b, d, e]; };
      for (let i = 0; i < 7; i++){ const [a, b, d, e] = mide(); o.x += (a + b) / 2 * o.dist * .268 * cam.aspect; o.z -= (d + e) / 2 * o.dist * .268 / Math.sin(o.el); o.dist *= Math.max((b - a) / 2 / mx, (e - d) / 2 / .87); }
      Object.assign(GEN, { x: o.x, z: o.z, dist: o.dist }); esc.fog.near = o.dist * 1.02; esc.fog.far = o.dist * 1.62;
    }
    function apuntar(){
      const m = porClave[elegido];
      if (m) Object.assign(meta, { x: (m.cx + m.x) / 2, z: (m.cz + m.z) / 2, y: m.y + 2, dist: lim(m.radio * 5.2 / Math.min(1.25, cam.aspect), GEN.dist * .36, GEN.dist * .7), el: .62 });
      else Object.assign(meta, { x: GEN.x, y: GEN.y, z: GEN.z, dist: GEN.dist, el: GEN.el, az: GEN.az });
    }
    function etiquetar(){
      const caja2 = op.etiquetas; if (!caja2 || !datosP) return;
      const puestos = [], orden = M.filter(m => m.bl.length).sort((a, b) => peso(b) - peso(a));
      orden.forEach(m => {
        let s = m.el; if (!s){ s = m.el = document.createElement('span'); caja2.appendChild(s); }
        const d = datosP[m.clave], tx = (d && d.rotulo ? `<b>${esc2(d.rotulo)}</b>` : '') + esc2(m.nombre); if (m.tx !== tx){ m.tx = tx; s.innerHTML = tx; m.w = 0; }
        v3.set(m.x, m.y + m.alza - .4, m.z + 3).project(cam); const x = (v3.x * .5 + .5) * W, y = (-v3.y * .5 + .5) * H;
        if (!m.w){ m.w = s.offsetWidth; m.h = s.offsetHeight; }
        const r = [x - m.w / 2 - 2, y - 2, x + m.w / 2 + 2, y + m.h + 2], fijo = m.clave === elegido || m.clave === encima;
        const ok = fijo || (!elegido && r[0] > 2 && r[2] < LW - 2 && r[1] > LA + 2 && r[3] < LB - 2 && !puestos.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]));
        s.className = ok ? (fijo ? 'ver act' : 'ver') : ''; s.style.transform = `translate(${(x - m.w / 2).toFixed(1)}px,${y.toFixed(1)}px)`; if (ok) puestos.push(r);
      });
    }
    const esc2 = t => String(t).replace(/[&<>"]/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[q]));
    const peso = m => m.clave === elegido ? 1e9 : m.clave === encima ? 1e8 : datosP[m.clave] ? datosP[m.clave].peso || datosP[m.clave].ladrillos.length : -1;

    /* Bucle: solo mientras algo se mueve */
    // Si el navegador frena las animaciones (panel lateral, ahorro de energía), el respaldo pinta igual.
    function pedir(){ if (raf || !vivo || !listo || perdido) return; raf = requestAnimationFrame(cuadro); clearTimeout(reserva); reserva = setTimeout(() => { if (raf){ cancelAnimationFrame(raf); lenta = true; cuadro(performance.now()); lenta = false; } }, 300); }
    function cuadro(ms){
      raf = 0; if (!vivo || perdido) return;
      const dt = lenta ? 1 : ult ? Math.min(.06, (ms - ult) / 1000) : .016; ult = ms; let sigue = false;
      const k = quieta ? 1 : 1 - Math.exp(-dt * 5);
      ['az', 'el', 'dist', 'x', 'y', 'z'].forEach(q => { const d = meta[q] - c[q]; if (Math.abs(d) > (q === 'dist' ? .05 : .002)){ c[q] += d * k; sigue = true; } else c[q] = meta[q]; });
      let mov = false;
      M.forEach(m => {
        m.meta = m.clave === elegido ? 1.5 : m.clave === encima && !elegido ? .8 : 0; const d = m.meta - m.alza; if (!d) return;
        m.alza = quieta || Math.abs(d) < .01 ? m.meta : m.alza + d * (1 - Math.exp(-dt * 11)); mov = true; if (m.alza !== m.meta) sigue = true;
        m.bl.forEach(o => { m4.makeTranslation(o.x, o.y + m.alza, o.z); terreno.setMatrixAt(o.n, m4); }); arbD.forEach(a => { if (a.k === m.k) ponArbol(a, m.alza); });
      });
      if (mov){ terreno.instanceMatrix.needsUpdate = arb.instanceMatrix.needsUpdate = true; sombra = true; }
      if (entrada < 4 && visto){ entrada = quieta ? 4 : entrada + dt; mov = sigue = true; }
      if (mov) ponLadrillos();
      ponCam(c); if (sombra){ ren.shadowMap.needsUpdate = true; sombra = false; }
      ren.render(esc, cam); etiquetar();
      if (sigue) pedir(); else ult = 0;
    }
    function medir(){
      if (!listo || !vivo) return; const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return;
      W = w; H = h; ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); ren.setSize(w, h, false);
      // Caldas se encuadra en la parte libre; lo tapado por el panel o el título (pantalla completa) se pinta, pero no cuenta.
      const g = (op.margen && op.margen(w, h)) || {}, arr = g.arr || 0, lw = Math.max(120, w - (g.der || 0)), lh = Math.max(120, h - arr - (g.aba || 0));
      LW = lw; LA = arr; LB = arr + lh; cam.clearViewOffset(); cam.aspect = lw / lh; cam.updateProjectionMatrix();
      const gen = !elegido; encuadre(); if (lw !== w || lh !== h) cam.setViewOffset(lw, lh, 0, -arr, w, h); apuntar(); if (gen) Object.assign(c, meta); if (raf){ cancelAnimationFrame(raf); raf = 0; } cuadro(performance.now());
    }

    /* Mouse y dedo: tocar elige; arrastrar de lado gira */
    const dedo = { p: null };
    function cual(e){
      const r = cv.getBoundingClientRect(), rc = cual.r || (cual.r = new T.Raycaster()); rc.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, cam);
      const h = rc.intersectObjects(ladr ? [ladr, terreno] : [terreno], false)[0]; if (!h) return '';
      const m = h.object === ladr ? ladr.userData.lista[h.instanceId].m : B[h.instanceId].k >= 0 ? M[B[h.instanceId].k] : null;
      return m ? m.clave : '';
    }
    function pasar(k){ if (k === encima) return; encima = k; cv.style.cursor = k ? 'pointer' : 'grab'; colorear(); pedir(); if (op.alPasar) op.alPasar(k); }
    function enlazar(){
      let ultimo = 0;
      cv.addEventListener('pointerdown', e => { dedo.p = { x: e.clientX, y: e.clientY, az: meta.az, el: meta.el, mov: false }; });
      cv.addEventListener('pointermove', e => {
        const p = dedo.p;
        if (p){ const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.mov && Math.hypot(dx, dy) > 6){ p.mov = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} } if (p.mov){ meta.az = lim(p.az - dx * .006, -1.2, 1.2); if (e.pointerType === 'mouse') meta.el = lim(p.el + dy * .004, .4, 1.25); pedir(); if (op.alGirar) op.alGirar(); } return; }
        if (e.pointerType !== 'mouse' || e.timeStamp - ultimo < 40) return; ultimo = e.timeStamp; pasar(cual(e));
      });
      cv.addEventListener('pointerup', e => { const p = dedo.p; dedo.p = null; if (p && !p.mov && op.alElegir){ const k = cual(e); if (k || elegido) op.alElegir(k === elegido ? '' : k); } });
      cv.addEventListener('pointercancel', () => { dedo.p = null; }); cv.addEventListener('pointerleave', () => { if (!dedo.p) pasar(''); });
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; }); cv.addEventListener('webglcontextrestored', () => { perdido = false; sombra = true; pedir(); });
    }

    function montar(D){
      cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cursor = 'grab';
      ren = new T.WebGLRenderer({ canvas: cv, antialias: true }); caja.prepend(cv);
      ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; ren.toneMapping = T.NeutralToneMapping; ren.toneMappingExposure = 1.12;
      m4 = new T.Matrix4(); v3 = new T.Vector3(); esc = new T.Scene(); esc.background = new T.Color('#D9B978'); esc.fog = new T.Fog('#D9B978', 1, 2);
      cam = new T.PerspectiveCamera(30, 1, 5, 600);
      esc.add(new T.HemisphereLight(0xe2efe4, 0x47685a, 1.75)); sol = new T.DirectionalLight(0xffd39a, 5.2); sol.position.set(-74, 52, 30); sol.castShadow = true;
      sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0008; sol.shadow.normalBias = .06; sol.shadow.radius = 3; Object.assign(sol.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 1, far: 220 }); esc.add(sol, sol.target);
      hacerTerreno(D); listo = true; enlazar(); if (quieta){ visto = true; entrada = 4; }
      if (datosP) hacerLadrillos();
      ro = new ResizeObserver(medir); ro.observe(caja); medir();
      io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)){ visto = true; pedir(); } }, { threshold: .3 }); io.observe(caja);
      if (op.alListo) op.alListo();
    }
    Promise.all([ import(new URL('vendor/three/three.module.min.js', document.baseURI).href), fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }) ])
      .then(([mod, D]) => { if (!vivo) return; T = mod; montar(D); })
      .catch(err => { console.info('Tablero sin mapa 3D:', err && err.message); destruir(); if (op.alFallar) op.alFallar(); });

    function destruir(){
      if (!vivo) return; vivo = false; clearTimeout(reserva); cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect();
      [terreno, arb, ladr].forEach(m => { if (m) m.dispose(); }); tirar.forEach(x => x.dispose()); if (sol) sol.dispose();
      if (ren){ ren.dispose(); ren.forceContextLoss(); } if (cv) cv.remove(); if (op.etiquetas) op.etiquetas.innerHTML = '';
    }
    return {
      datos(por){ const firma = JSON.stringify(Object.keys(por).map(k => [k, por[k].ladrillos.map(l => l.c)])), igual = firma === this.firma; this.firma = firma; datosP = por; if (!listo) return;
        if (igual && ladr){ ladr.userData.lista.forEach(o => { o.l = por[o.m.clave].ladrillos[o.m.lad.indexOf(o)]; }); colorear(); } else { if (entrada >= 4 && !quieta) entrada = 0; hacerLadrillos(); colorear(); } pedir(); },
      elegir(k){ elegido = porClave[k] || !listo ? k : ''; if (!listo) return; apuntar(); colorear(); pedir(); },
      encima(k){ if (listo) pasar(porClave[k] ? k : ''); }, general(){ apuntar(); pedir(); }, destruir };
  }
