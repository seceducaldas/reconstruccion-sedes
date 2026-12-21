/* Historia de la reconstrucción (plan por fases del 2026-12-04, fase 4.1).
   Línea de tiempo con lo que registra el sistema (historiaPlan, cifras en vivo) y los hitos que no viven en él,
   con su fuente escrita: el primer plan de 13 sedes y las cuadrillas de la Gobernación salen del libro
   «PLAN RECONSTRUCCION» del 2026-11-30, hoja «Fuentes de datos». Esas cifras no se recalculan aquí.
   Desde 2026-12-16 se cuenta con el paisaje 3D del ingreso (ingreso3d.js, opción «guia»): al bajar la página, la escuela se cae con
   el sismo y se vuelve a levantar momento a momento. Con «reducir movimiento» el paisaje queda quieto y el texto es el mismo. */
  let histEscena = null;
  /* Qué muestra la escena en cada momento. t = cuánto va armada la escuela (0 a 9); am = luz del día; luces = municipios encendidos. */
  const HIST_ESCENA = {
    inicio:    { t: 9,   caida: 0, limpia: 0, grua: 0, luces: 0,  am: .82, az: .34, el: .17, dist: 36, sismo: 0 },
    sismo:     { t: 9,   caida: 1, limpia: 0, grua: 0, luces: 0,  am: .3,  az: .2,  el: .13, dist: 29, sismo: 0 },
    conceptos: { t: 9,   caida: 1, limpia: 0, grua: 0, luces: 0,  am: .36, az: -.12, el: .3, dist: 33, sismo: 0 },
    plan:      { t: 1.9, caida: 0, limpia: 0, grua: 1, luces: 0,  am: .5,  az: .12, el: .24, dist: 31, sismo: 0 },
    corte1:    { t: 3.1, caida: 0, limpia: 0, grua: 1, luces: 9,  am: .12, az: .05, el: .36, dist: 66, sismo: 0 },
    cuadrillas:{ t: 4.2, caida: 0, limpia: 0, grua: 1, luces: 9,  am: .6,  az: .42, el: .16, dist: 27, sismo: 0 },
    corte2:    { t: 5.1, caida: 0, limpia: 0, grua: 1, luces: 9,  am: .7,  az: .16, el: .2,  dist: 34, sismo: 0 },
    hoy:       { t: 5.9, caida: 0, limpia: 0, grua: 1, luces: 9,  am: .85, az: .3,  el: .15, dist: 28, sismo: 0 },
    sigue:     { t: 9,   caida: 0, limpia: 0, grua: 1, luces: 9,  am: 1,   az: .2,  el: .15, dist: 33, sismo: 0 },
  };
  let histGen = 0;
  const histNum = n => Number(n || 0).toLocaleString('es-CO');
  const HIST_MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function histFecha(iso, conAnio){
    const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || ''));
    if (!m) return '';
    const d = (/T/.test(iso) && !/T00:00:00/.test(iso)) ? new Date(iso) : null;
    const [a, mes, dia] = d ? [d.getFullYear(), d.getMonth(), d.getDate()] : [+m[1], +m[2] - 1, +m[3]];
    return `${dia} de ${HIST_MESES[mes]}${conAnio === false ? '' : ' de ' + a}`;
  }

  async function pintarHistoria(contenedor){
    const gen = ++histGen, cab = sub => encabezado({ icono: 'historia', titulo: 'Historia de la reconstrucción', sub });
    contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab('')}<div class="ia-esq" role="status" aria-label="Cargando"></div></div>`;
    let r;
    try { r = await backend('historiaPlan', { token: sesion && sesion.token }); }
    catch (err) { r = { ok: false, error: (err && err.message) || 'No se pudo contactar el servidor.' }; }
    if (gen !== histGen) return;
    if (!r || !r.ok){
      contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab('')}<div class="sg-aviso no" role="alert"><b>No se pudo traer la historia.</b> ${esc((r && r.error) || 'Error desconocido.')}</div>
        <p><button type="button" class="sg-btn sec" data-reintentar="1">Intentar de nuevo</button></p></div>`;
      contenedor.querySelector('[data-reintentar]').addEventListener('click', () => pintarHistoria(contenedor));
      return;
    }

    const p = r.plan || {}, nv = p.niveles || {}, k = r.conceptos || {}, por = k.por || {}, au = r.autorizacion || {}, c1 = r.corte1, c2 = r.corte2;
    const n12 = (nv['1'] || 0) + (nv['2'] || 0), n34 = (nv['3'] || 0) + (nv['4'] || 0);
    const FUENTE_PLAN = 'Libro «PLAN RECONSTRUCCION» del 30 de noviembre de 2026, hoja «Fuentes de datos»';
    const dato = (n, tx) => `<li><b>${histNum(n)}</b><span>${tx}</span></li>`;
    const hito = (o, i) => `<li class="hi-hito${o.hoy ? ' hoy' : ''}" data-k="${o.k}" id="hi-${i}"><article class="hi-carta">
      <p class="hi-cuando">${o.cuando}</p>${i ? `<h2>${o.titulo}</h2>` : `<h1>${o.titulo}</h1>`}${o.texto ? `<p>${o.texto}</p>` : ''}
      ${o.datos ? `<ul class="hi-datos">${o.datos}</ul>` : ''}${o.fuente ? `<p class="hi-fuente">Fuente: ${o.fuente}</p>` : ''}${o.ir ? `<p><button type="button" class="sg-btn hi-ir" data-ir="${o.ir[0]}">${o.ir[1]}</button></p>` : ''}</article></li>`;

    const hitos = [
      { k: 'inicio', cuando: 'Caldas, 2026', titulo: 'Historia de la reconstrucción', texto: `Lo que ha pasado con las ${histNum(p.sedes)} sedes educativas desde el sismo. Baje para recorrerla.` },
      { k: 'sismo', cuando: '10 de agosto de 2026', titulo: 'El sismo', texto: 'Después del sismo, el censo clasificó cada sede educativa oficial por su nivel de afectación.',
        datos: dato(p.sedes, 'sedes en el plan') + dato(n12, 'en nivel 1 o 2 (prioritarias)') + dato(n34, 'en nivel 3 o 4'), fuente: 'censo del sismo, tal como está en la tabla del plan' },
      { k: 'conceptos', cuando: k.desde ? `Desde el ${histFecha(k.desde)}` : 'Después del sismo', titulo: 'Los conceptos técnicos',
        texto: 'Cada concepto técnico dice si la sede puede funcionar: apta, parcial o no apta.',
        datos: dato(k.total, 'conceptos registrados') + dato(por.Apta, 'apta') + dato(por.Parcial, 'parcial') + dato(por['No apta'], 'no apta'),
        fuente: `conceptos del sistema${k.historicos ? ` (${histNum(k.historicos)} traídos del Excel de certificados${k.nuevos ? ` y ${histNum(k.nuevos)} dados en la aplicación` : ''})` : ''}${k.hasta ? `; el último, del ${histFecha(k.hasta)}` : ''}` },
      { k: 'plan', cuando: '24 de septiembre de 2026', titulo: 'El primer plan de acción', texto: 'Con el oficio de esa fecha se enviaron las primeras 13 sedes a reconstrucción.',
        datos: dato(13, 'sedes enviadas a reconstrucción') + dato(5, 'sin intervención en ese momento') + dato(8, 'ya intervenidas'), fuente: `${FUENTE_PLAN} (primer plan de acción, lote 1)` },
      c1 ? { k: 'corte1', cuando: '30 de septiembre al 29 de octubre de 2026', titulo: 'El primer corte: los alcaldes certifican',
        texto: `Cada alcaldía respondió, sede por sede, si había una intervención y quién la hacía, y cargó su certificación firmada.${c1.primera_carga ? ` La primera llegó el ${histFecha(c1.primera_carga)} y la última el ${histFecha(c1.ultima_carga)}.` : ''}`,
        datos: dato(c1.certificados, `de ${histNum(c1.municipios)} alcaldías certificaron`) + dato(c1.respondidas, 'sedes respondidas') + dato(c1.con_intervencion, 'con intervención'),
        fuente: 'certificaciones cargadas en el sistema', ir: ['cortes:c1', 'Ver el primer corte'] } : null,
      { k: 'cuadrillas', cuando: 'Según el último reporte de entregables', titulo: 'Las cuadrillas de la Gobernación', texto: 'Las cuadrillas de la Gobernación intervinieron directamente algunas sedes.',
        datos: dato(20, 'intervenciones') + dato(19, 'sedes') + dato(17, 'quedan como «Atendida · cuadrilla Gobernación»'), fuente: `${FUENTE_PLAN} (último reporte de entregables de las cuadrillas)` },
      c2 ? { k: 'corte2', hoy: c2.abierto, cuando: c2.abierto ? ocultarPlazo() ? 'En curso' : `En curso · cierra el ${histFecha(c2.cierre)}` : `Cerró el ${histFecha(c2.cierre)}`, titulo: 'Las alcaldías vuelven a certificar',
        texto: 'Las alcaldías actualizan cada sede: quién aporta, cuánto, en qué etapa va la obra y las fechas, y confirman los datos del rector.',
        datos: dato(c2.respondidas, `de ${histNum(c2.sedes)} sedes respondidas`) + dato(c2.certificados, `de ${histNum(c2.municipios)} alcaldías ya cargaron`),
        fuente: 'respuestas del corte 2 en el sistema', ir: sesion && ROLES[rol] && ROLES[rol].ve.includes('avance2') ? ['avance2', 'Ver el avance del corte 2'] : null } : null,
      { k: 'hoy', hoy: true, cuando: 'Hoy', titulo: 'Las sedes autorizadas', texto: 'Una sede autorizada puede volver a prestar el servicio. La tabla del plan lleva la cuenta.',
        datos: dato(p.autorizadas, `de ${histNum(p.sedes)} sedes autorizadas en el plan`), fuente: 'tabla del plan' },
      { k: 'sigue', cuando: 'Lo que sigue', titulo: 'Que todas vuelvan a estar en pie', datos: dato(Math.max(0, p.sedes - p.autorizadas), `de ${histNum(p.sedes)} sedes faltan por autorizar`), fuente: 'tabla del plan', ir: ['tablero3d', 'Ver el tablero'] },
    ].filter(Boolean);

    histSoltar();
    contenedor.innerHTML = `<div class="c1-raiz hi-raiz hi-viaje"><div class="hi-marco"><div class="hi-fondo" aria-hidden="true"></div>
        <nav class="hi-riel" aria-label="Momentos"><i class="hi-avance"></i>${hitos.map((h, i) => `<button type="button" data-i="${i}" aria-label="${esc(h.titulo)}"></button>`).join('')}<span class="hi-copi" aria-hidden="true"></span></nav></div>
      <ol class="hi-linea">${hitos.map(hito).join('')}</ol>
      <p class="c1-nota hi-nota">Universo: sedes oficiales activas de los municipios no certificados (sin Manizales, que es secretaría certificada aparte). Actualizado el ${esc(histFecha(r.generado))}.</p></div>`;
    const raiz = contenedor.firstElementChild;
    raiz.querySelectorAll('[data-ir]').forEach(b => {
      if (!ROLES[rol] || !ROLES[rol].ve.includes(b.dataset.ir)) { b.parentNode.remove(); return; }
      b.addEventListener('click', () => irA(b.dataset.ir));
    });
    histViaje(raiz, hitos.map(h => h.k));
  }

  function histSoltar(){ if (histEscena){ histEscena.soltar(); histEscena = null; } }

  /* Une la escena con el desplazamiento: cada tarjeta que llega al centro es un momento. */
  function histViaje(raiz, claves){
    const quieta = matchMedia('(prefers-reduced-motion: reduce)').matches, cartas = [...raiz.querySelectorAll('.hi-hito')], riel = raiz.querySelector('.hi-riel'), puntos = [...riel.querySelectorAll('button')],
      iPlan = claves.indexOf('plan'), lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = q => q * q * (3 - 2 * q);
    let meta = 0, pos = 0, antes = null, activo = -1, vivo = true;
    const copi = typeof copiFigura === 'function' ? copiFigura(riel.querySelector('.hi-copi'), { ancho: 56, cara: 'alegria', saluda: false }) : null;
    // En qué momento va la lectura: 0 es la primera tarjeta en el centro; 1,5, a mitad de camino entre la segunda y la tercera.
    const medir = () => {
      const c = innerHeight * .55, m = cartas.map(x => { const r = x.firstElementChild.getBoundingClientRect(); return r.top + r.height / 2; });
      let i = 0; while (i < m.length - 1 && m[i + 1] <= c) i++;
      meta = m[0] > c ? 0 : i >= m.length - 1 ? m.length - 1 : i + lim((c - m[i]) / (m[i + 1] - m[i]), 0, 1);
      const n = Math.round(meta);
      if (n !== activo){ activo = n; puntos.forEach((b, j) => { b.setAttribute('aria-current', j === n ? 'step' : 'false'); b.classList.toggle('ya', j <= n); });
        cartas.forEach((x, j) => x.classList.toggle('on', j === n)); if (!quieta) histContar(cartas[n]); if (copi){ copi.cara(claves[n] === 'sismo' ? 'sorpresa' : 'alegria'); copi.anim(n === claves.length - 1 ? 'celebra' : 'salta'); } }
      riel.style.setProperty('--p', quieta ? n / (claves.length - 1) : meta / (claves.length - 1));
    };
    const guia = dt => {
      pos += (meta - pos) * (dt ? 1 - Math.exp(-dt * 4.5) : 0); if (Math.abs(meta - pos) < .002) pos = meta;
      const i = Math.min(claves.length - 2, Math.floor(pos)), f = pos - i, A = HIST_ESCENA[claves[i]], B = HIST_ESCENA[claves[i + 1]], q = suave(f), g = {};
      Object.keys(A).forEach(k => { g[k] = A[k] + (B[k] - A[k]) * q; });
      if (claves[i + 1] === 'sismo'){ g.caida = suave(lim((f - .45) / .5, 0, 1)); g.sismo = Math.sin(lim((f - .2) / .75, 0, 1) * Math.PI); }
      // De los escombros a la obra nueva: primero se retiran y después sube la primera hilada.
      if (i + 1 === iPlan){ const nueva = f > .5; g.t = nueva ? .5 + (B.t - .5) * suave((f - .5) / .5) : A.t; g.caida = nueva ? 0 : 1; g.limpia = nueva ? 0 : suave(f / .5); g.grua = suave(lim((f - .3) / .7, 0, 1)); }
      const firma = [g.t, g.caida, g.limpia].map(v => v.toFixed(3)).join();
      g.cambia = firma !== antes; antes = firma;
      return g;
    };
    const ir = i => { const r = cartas[i].firstElementChild.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight * .55, behavior: quieta ? 'auto' : 'smooth' }); };
    riel.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ir(+b.dataset.i); });
    addEventListener('scroll', medir, { passive: true, capture: true }); addEventListener('resize', medir);
    const escena = typeof ingEscena3D === 'function' ? ingEscena3D(raiz.querySelector('.hi-fondo'), { quieta, guia: quieta ? () => Object.assign({ cambia: true }, HIST_ESCENA.sigue) : guia, centroX: w => (w < 820 ? .5 : .67) }) : null;
    const reloj = setInterval(() => { if (!raiz.isConnected || !raiz.offsetParent) histSoltar(); }, 1200);   // al cambiar de pantalla se libera el 3D
    histEscena = { soltar(){ if (!vivo) return; vivo = false; clearInterval(reloj); removeEventListener('scroll', medir, { capture: true }); removeEventListener('resize', medir); if (escena) escena.destruir(); if (copi) copi.quitar(); } };
    medir();
  }

  // Las cifras suben desde cero la primera vez que su tarjeta llega al centro.
  function histContar(carta){
    if (!carta || carta.dataset.conto) return; carta.dataset.conto = '1';
    carta.querySelectorAll('.hi-datos b').forEach(b => {
      const fin = b.textContent, n = Number(fin.replace(/\D/g, '')); if (!n) return;
      const t0 = performance.now(), f = t => { const q = Math.min(1, (t - t0) / 900); b.textContent = q >= 1 ? fin : histNum(Math.round(n * (1 - Math.pow(1 - q, 3)))); if (q < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f); setTimeout(() => { b.textContent = fin; }, 1300);
    });
  }
