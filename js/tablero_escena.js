/* app/js/tablero_escena.js — Lo animado del tablero (2026-12-16): escuela 3D que se arma con el avance, muro de bloques y flujo de sedes.
   Script clásico; comparte el ámbito global. Lo usa tablero3d.js y todos los nombres llevan el prefijo tab3d.

   tab3dEscenaPoner()     monta el paisaje del ingreso (ingreso3d.js) en la cabecera. La escuela se arma según cuántas de las sedes con
                          obra ya están terminadas: con 0 % solo se ven los cimientos y con 100 % está completa. Cambia con los filtros.
   tab3dEscenaAvance(g)   le pasa las cifras filtradas. tab3dEscenaQuitar() la suelta al salir.
   tab3dMuro(g, filas)    un bloque por sede, las terminadas abajo. De los otros municipios (vista del alcalde) solo hay totales.
   tab3dFlujo(g)          de todas las sedes a la etapa de la obra. Se dibuja al ancho de su caja (tab3dFlujoDibujar).
   Con «reducir movimiento» todo queda en su estado final, sin animación. */

  let tab3dEscena = null;
  const TAB3D_MURO = ['Terminada', 'Ejecución', 'Contratación', 'Planeación', 'Sin estado', 'Sin intervención', 'Sin respuesta'];
  const tab3dClaseEstado = k => (TAB3D_ESTADOS.find(e => e.k === k) || { c: 'azu' }).c;

  function tab3dEscenaPoner(){
    const caja = tab3dQ('hero-fondo'); if (!caja || typeof ingEscena3D !== 'function') return;
    const quieta = tab3dQuieto(), E = { meta: null, pos: .4, p: 0, soltar: null };
    const guia = dt => {
      const meta = E.meta == null ? .4 : E.meta;
      E.pos = quieta ? meta : E.pos + (meta - E.pos) * (1 - Math.exp(-dt * 1.1));
      const cambia = quieta || Math.abs(meta - E.pos) > .004; if (!cambia) E.pos = meta;
      return { t: E.pos, luces: 9, am: .62 + .38 * E.p, caida: 0, limpia: 0, grua: E.p < 1 ? 1 : 0, sismo: 0, az: .22, el: .17, dist: 33, cambia: cambia || E.ult !== E.pos && (E.ult = E.pos, true) };
    };
    const esc3 = ingEscena3D(caja, { quieta, guia, centroX: w => (w < 820 ? .5 : .7), subir: w => (w < 500 ? .13 : w < 860 ? .24 : .2) });
    E.encuadrar = esc3.encuadrar; E.soltar = esc3.destruir; tab3dEscena = E;
  }
  function tab3dEscenaAvance(g){
    const p = g.si ? g.term / g.si : 0, tx = tab3dQ('hero-nota');
    if (tx) tx.textContent = g.si ? `La escuela se arma con el avance: ${tab3dEnt(g.term)} de ${tab3dEnt(g.si)} sedes con obra ya están terminadas (${tab3dPct(g.term, g.si)} %).` : 'Todavía no hay sedes con obra en esta vista.';
    if (!tab3dEscena) return;
    tab3dEscena.p = p; tab3dEscena.meta = p >= 1 ? 9 : 1.5 + p * 4.9;        // 1,5 = cimientos; 6,4 = última teja
    if (tab3dQuieto()) tab3dEscena.encuadrar();
  }
  function tab3dEscenaQuitar(){ if (tab3dEscena){ tab3dEscena.soltar(); tab3dEscena = null; } }

  /* ─── muro: un bloque por sede ─── */
  function tab3dMuro(g, filas, aggs){
    const por = {}; TAB3D_MURO.forEach(k => { por[k] = []; });
    filas.forEach(f => (por[f._est] || (por[f._est] = [])).push(`${f.sede || ''} · ${tab3dNombreMuni(f.municipio)} · ${f._est}`));
    aggs.forEach(a => Object.keys(a.estados || {}).forEach(k => { for (let i = 0; i < a.estados[k]; i++) (por[k] || (por[k] = [])).push(`${tab3dNombreMuni(a.municipio)} · ${k}`); }));
    let n = 0; const total = Math.max(1, g.n);
    const bloques = Object.keys(por).map(k => por[k].map(t => `<i class="tab3d-c-${tab3dClaseEstado(k)}" style="--d:${Math.round(900 * n++ / total)}ms" data-tip="${esc(t)}"></i>`).join('')).join('');
    return `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-muro"><h3 class="tab3d-h3" id="tab3d-g-muro">Cada bloque es una sede</h3>
      <p class="tab3d-mapa-s">${tab3dEnt(g.n)} sedes. Las terminadas hacen la base del muro.</p>
      ${g.n ? `<div class="tab3d-muro${g.n < 60 ? ' xl' : g.n < 420 ? ' l' : ''}" aria-hidden="true">${bloques}</div><ul class="tab3d-leyenda">${TAB3D_MURO.filter(k => por[k].length).map(k => `<li><i class="tab3d-c-${tab3dClaseEstado(k)}"></i>${esc(k)} <b>${tab3dEnt(por[k].length)}</b></li>`).join('')}</ul>` : '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}</article>`;
  }

  /* ─── flujo: todas las sedes → respuesta → etapa de la obra ─── */
  function tab3dFlujo(g){
    const e = k => g.estados[k] || 0, filas = [['Sedes', g.n], ['Con obra', g.si], ['Sin intervención', g.no], ['Sin respuesta', g.snr], ...['Planeación', 'Contratación', 'Ejecución', 'Terminada'].map(k => [k, e(k)])];
    return `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-flujo"><h3 class="tab3d-h3" id="tab3d-g-flujo">En qué va cada sede</h3>
      <p class="tab3d-mapa-s">De todas las sedes a la etapa de su obra. El grosor es el número de sedes.</p>
      ${g.n ? '<div class="tab3d-flujo" id="tab3d-flujo" aria-hidden="true"></div>' : '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}${tab3dTablaSr('En qué va cada sede', ['Grupo', 'Sedes'], filas)}</article>`;
  }
  function tab3dFlujoDibujar(g, animar){
    const caja = tab3dQ('flujo'); if (!caja || !g || !g.n) return;
    const W = Math.max(250, caja.clientWidth), H = W < 420 ? 330 : 360, an = W < 420 ? 10 : 16, margen = 106, GAP = 38, e = k => g.estados[k] || 0;
    const x = [0, (W - margen - an) * .46, W - margen - an];
    const cols = [[{ k: 'Sedes', v: g.n, c: 'ter', col: 'var(--t3d-acc)' }],
      [{ k: 'Con obra', v: g.si, col: 'var(--t3d-acc)' }, { k: 'Sin intervención', v: g.no, col: 'var(--t3d-sin)' }, { k: 'Sin respuesta', v: g.snr, col: 'var(--t3d-snr)' }],
      ['Planeación', 'Contratación', 'Ejecución', 'Terminada', 'Sin estado'].map(k => ({ k, v: e(k), col: `var(--t3d-${k === 'Sin estado' ? 'azu' : tab3dClaseEstado(k)})` }))].map(c => c.filter(o => o.v > 0));
    // La misma escala en las tres columnas: así el grosor se compara. La marca la columna con menos espacio libre.
    const esc1 = Math.min(...cols.filter(c => c.length).map(c => (H - 8 - GAP * (c.length - 1)) / c.reduce((a, o) => a + o.v, 0)));
    cols.forEach((c, i) => { const alto = c.reduce((a, o) => a + o.v * esc1, 0) + GAP * (c.length - 1); let y = i ? (H - alto) / 2 : (H - alto) / 2; c.forEach(o => { o.x = x[i]; o.y = y; o.h = Math.max(2, o.v * esc1); o.sale = y; y += o.v * esc1 + GAP; }); });
    const cintas = [], une = (a, b) => { const h = b.v * esc1, y0 = a.sale + h / 2, y1 = b.y + h / 2, x0 = a.x + an, x1 = b.x, m = (x0 + x1) / 2; a.sale += h; cintas.push({ d: `M${x0} ${y0.toFixed(1)}C${m} ${y0.toFixed(1)} ${m} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}`, h: Math.max(1.5, h), b, t: `${b.k}: ${tab3dEnt(b.v)} sedes` }); };
    cols[1].forEach(b => une(cols[0][0], b)); const obra = cols[1].find(o => o.k === 'Con obra'); if (obra) cols[2].forEach(b => une(obra, b));
    const quieto = tab3dQuieto();
    caja.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="${animar && !quieto ? 'anima' : ''}">
      ${cintas.map((c, i) => `<path class="tab3d-cinta" pathLength="1" style="--i:${i}" d="${c.d}" fill="none" stroke="${c.b.col}" stroke-width="${c.h.toFixed(1)}" data-tip="${esc(c.t)}"/>`).join('')}
      ${quieto ? '' : cintas.filter(c => c.b.k !== 'Sin intervención' && c.b.k !== 'Sin respuesta').map((c, i) => [0, 1].map(j => `<rect class="tab3d-viajero" x="-5" y="-3.5" width="10" height="7" rx="1.5"><animateMotion dur="${4.2 + i * .35}s" begin="-${(j * 2.1 + i * .3 + .1).toFixed(1)}s" repeatCount="indefinite" path="${c.d}"/></rect>`).join('')).join('')}
      ${cols.flat().map(o => `<rect x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" width="${an}" height="${o.h.toFixed(1)}" rx="3" fill="${o.col}"/><text x="${(o.x + an + 8).toFixed(1)}" y="${(Math.min(H - 20, Math.max(16, o.y + o.h / 2 - 1))).toFixed(1)}"><tspan class="n">${tab3dEnt(o.v)}</tspan><tspan x="${(o.x + an + 8).toFixed(1)}" dy="16">${esc(o.k)}</tspan></text>`).join('')}</svg>`;
  }
