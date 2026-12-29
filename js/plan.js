/* app/js/plan.js — «Tabla del plan» (plan del 2026-11-30, §2.1, §2.2, §2.3 y §5.3).
   Script clásico: comparte el ámbito global con los demás. Fuera de las declaraciones no ejecuta nada al cargarse.

   Pública:    pintarPlan(contenedor)        dibuja la tabla en el contenedor (si ya había una con cambios sin guardar
                                             y la misma sesión, conserva filtros, orden y cambios pendientes)
               planHayCambios()              true si hay cambios sin guardar (la navegación la consulta antes de salir)
               planSalirPantallaCompleta()   quita la clase `plan-pc` del <body> (llamarla al salir de la sección)
   Acciones:   listarPlan, guardarCambiosPlan, historialPlan (contrato en simulador.js). La tabla NO decide columnas,
               grupos, permisos ni listas: todo lo manda el servidor (`editable`, `lista`, `ancho`).
   Todo identificador global empieza por `plan`; lo interno vive dentro de `planModulo`. */

const planModulo = (function () {
  'use strict';

  const ORIGENES = { IMPORTACION: 'Importación', EDICION: 'Edición', CORTE2: 'Corte 2', CORTE2_RECTOR: 'Corte 2 (rector)', CORTE1: 'Corte 1',
    CORTE2_REGLA: 'Automático por la respuesta' };
  const COLORES = { gris: 'gris', azul: 'azul', verde: 'verde', ambar: 'ambar', 'ámbar': 'ambar' };
  const FILLS_XLSX = ['FFE4E8E6', 'FFD6E6F5', 'FFD5ECDD', 'FFFBE7B5'];
  const MAX_LISTA_VALORES = 400;
  // Título propio de la app (2026-12-20). El servidor conserva «¿Hay intervención?» porque ese nombre llega a la hoja del jefe (Power BI).
  const PLAN_TIT_INTERV = '¿Tiene o tendrá intervención?';
  const DIAS_RECIENTES = 7;
  const SOBRA = 8; // filas de reserva arriba y abajo del tramo visible
  const COLATOR = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

  let S = null;            // estado de la tabla actual
  let oyentesGlobales = false;
  let relojPC = 0;

  /* ───────────── utilidades ───────────── */
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const vacio = v => v == null || v === '';
  const clavePend = (dane, col) => dane + '|' + col;
  const fechaHora = iso => { const d = new Date(iso); return iso && !isNaN(d) ? d.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : String(iso || ''); };
  const hoyISO = () => new Date().toLocaleDateString('sv-SE');
  const token = () => (typeof sesion !== 'undefined' && sesion && sesion.token) || '';
  const IC = {
    filtro: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M1.5 2h13l-5 6v5l-3 1.5V8z"/></svg>',
    candado: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1zm-2 3.5a2 2 0 1 1 4 0V6H6V4.5z"/></svg>',
    lapiz: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M11.5 1.5l3 3-8.5 8.5-3.8.8.8-3.8z"/></svg>',
  };

  async function confirmarLocal(opts) {
    if (typeof confirmar === 'function' && document.getElementById('dlg')) return confirmar(opts);
    return window.confirm(opts.titulo);
  }
  function aviso(txt, tipo) { if (typeof avisar === 'function' && document.getElementById('avisos')) avisar(txt, tipo); }
  function ocuparBtn(btn, txt) { return typeof ocupar === 'function' ? ocupar(btn, txt) : (() => {}); }

  /* ───────────── estado ───────────── */
  function nuevoEstado(cont, tk) {
    return {
      cont, tk, cargado: false, cargando: false, grupos: [], cols: [], vcols: [], nFijas: 2, rows: [], porDane: new Map(), view: [],
      anchos: {}, filtros: {}, orden: null, busca: '', pend: new Map(), marcas: new Map(), act: { r: 0, c: 0 }, ed: null,
      guardando: false, universo: '', generado: '', rh: 34, hh: 0, rango: [0, -1], blobs: new WeakMap(), pc: false,
      lado: null, menu: null, dom: {}, raf: 0, hayEditables: false, filaFoco: null,
      tcols: [], vista: (v => (VISTAS.some(x => x.id === v) ? v : 'infra'))(leerLS('plan-vista')), sel: null, llena: -1, paso: null, deshacer: [], rehacer: [], senal: '', recientes: {}, soloRec: false, hist: new Map(), tHist: 0,
    };
  }

  /* ───────────── API pública ───────────── */
  function pintar(cont) {
    if (!cont) return;
    const tk = token();
    if (S && S.pend.size && S.tk === tk) {
      // conserva filtros, orden y cambios pendientes: solo se vuelve a dibujar el marco
      S.cont = cont; dibujarMarco(); if (S.cargado) { construirTabla(); } actualizar(true);
      return;
    }
    if (S && S.pc) salirPC();
    S = nuevoEstado(cont, tk);
    if (!oyentesGlobales) {
      window.addEventListener('beforeunload', e => { if (hayCambios()) { e.preventDefault(); e.returnValue = ''; return ''; } });
      matchMedia('(max-width:760px)').addEventListener('change', () => { if (S && S.cargado && !S.ed && S.dom.grid && S.dom.grid.isConnected) { aplicarVista(); construirTabla(); } });
      oyentesGlobales = true;
    }
    dibujarMarco();
    actualizar(false);
  }
  function hayCambios() { return !!(S && S.pend.size); }

  /* ───────────── marco de la pantalla ───────────── */
  function dibujarMarco() {
    const c = S.cont; S.lado = null;
    S.rh = (window.matchMedia && matchMedia('(pointer:coarse)').matches) ? 44 : 34;
    c.innerHTML = `
<section class="plan-root${S.pc ? ' plan-root-pc' : ''}" aria-label="Tabla del plan">
  ${encabezado({ icono: 'tabla', titulo: 'Tabla del plan', acciones: `<button type="button" class="plan-btn" id="plan-b-act">Actualizar</button>
      <button type="button" class="plan-btn" id="plan-b-exp">Exportar a Excel</button>
      <button type="button" class="plan-btn" id="plan-b-tab" hidden>Exportar para el tablero</button>
      <button type="button" class="plan-btn" id="plan-b-histo" aria-pressed="false" hidden>Histórico de cambios</button>
      <button type="button" class="plan-btn" id="plan-b-pc" aria-pressed="false">Pantalla completa</button>` })}
  <div class="plan-filtros">
    <label class="plan-busca"><span class="plan-sr">Buscar en toda la tabla</span>
      <input type="search" id="plan-busca" placeholder="Buscar en toda la tabla (sede, municipio, DANE…)" autocomplete="off" value="${h(S.busca)}"></label>
    <p class="plan-cont" id="plan-cont" aria-live="polite"></p>
    <div class="plan-chips" id="plan-chips"></div>
    <button type="button" class="plan-btn plan-btn-mini" id="plan-b-quitar">Quitar filtros</button>
  </div>
  <div class="plan-vistas" id="plan-vistas"></div>
  <div class="plan-cambios" id="plan-cambios" role="status" hidden></div>
  <div class="plan-revisar" id="plan-revisar" hidden></div>
  <div class="plan-t140" id="plan-t140" role="status" hidden></div>
  <div class="plan-detalle">
    <div class="plan-det-tx" id="plan-det" aria-live="off">Cargando la tabla…</div>
    <div class="plan-det-acc">
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-edit" hidden>Editar celda</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-abajo" hidden>Copiar hacia abajo</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-ficha" disabled>Ficha de la sede</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-hist" disabled>Historial de la celda</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-filtro" disabled>Filtro de la columna</button>
    </div>
    <div class="plan-err" id="plan-err" role="alert"></div>
  </div>
  <div class="plan-zona">
    <div class="plan-grid-caja" id="plan-caja"><p class="plan-cargando" role="status">Cargando la tabla del plan…</p></div>
    <aside class="plan-lado" id="plan-lado" aria-label="Historial de cambios" hidden></aside>
  </div>
  <div class="plan-pie" id="plan-pie"></div>
  <div class="plan-histo" id="plan-histo" hidden></div>
</section>`;
    const d = S.dom = { raiz: c.querySelector('.plan-root'), caja: c.querySelector('#plan-caja'), cont: c.querySelector('#plan-cont'),
      chips: c.querySelector('#plan-chips'), cambios: c.querySelector('#plan-cambios'), revisar: c.querySelector('#plan-revisar'),
      det: c.querySelector('#plan-det'), err: c.querySelector('#plan-err'), lado: c.querySelector('#plan-lado'), pie: c.querySelector('#plan-pie'),
      bAct: c.querySelector('#plan-b-act'), bExp: c.querySelector('#plan-b-exp'), bTab: c.querySelector('#plan-b-tab'), bHisto: c.querySelector('#plan-b-histo'), histo: c.querySelector('#plan-histo'), bQuitar: c.querySelector('#plan-b-quitar'), bPC: c.querySelector('#plan-b-pc'),
      vistas: c.querySelector('#plan-vistas'), bFicha: c.querySelector('#plan-b-ficha'), bAbajo: c.querySelector('#plan-b-abajo'),
      bEdit: c.querySelector('#plan-b-edit'), bHist: c.querySelector('#plan-b-hist'), bFiltro: c.querySelector('#plan-b-filtro'), busca: c.querySelector('#plan-busca') };
    d.bAct.onclick = () => actualizar(false);
    d.bExp.onclick = () => exportarXlsx(d.bExp);
    d.bTab.onclick = () => exportarTablero(d.bTab);
    d.bQuitar.onclick = quitarFiltros;
    d.bHisto.onclick = () => verHistorico(d.histo.hidden);
    d.bPC.onclick = () => (S.pc ? salirPC() : entrarPC());
    d.bEdit.onclick = () => { if (S.view.length) iniciarEdicion(S.act.r, S.act.c, null); };
    d.bFicha.onclick = () => (S.lado && S.lado.tipo === 'ficha' ? cerrarHistorial() : abrirFicha());
    d.bAbajo.onclick = () => copiarAbajo(true);
    d.bHist.onclick = () => abrirHistorial(S.act.r, S.act.c, false);
    d.bFiltro.onclick = () => abrirMenuFiltro(S.act.c, d.bFiltro);
    let t = 0;
    d.busca.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { S.busca = d.busca.value; recalcular(); }, 160); });
    d.bPC.setAttribute('aria-pressed', S.pc ? 'true' : 'false');
    d.bPC.textContent = S.pc ? 'Salir de pantalla completa' : 'Pantalla completa';
    actualizarBarraCambios(); actualizarRevisar();
  }

  /* ───────────── carga ───────────── */
  async function actualizar(silencioso) {
    if (S.cargando) return;
    const miS = S;
    if (!token()) { aviso('Inicie sesión para ver la tabla del plan.', 'error'); if (!S.cargado) miS.dom.caja.innerHTML = '<p class="plan-cargando">Sin sesión.</p>'; return; }
    S.cargando = true;
    const fin = silencioso ? () => {} : ocuparBtn(S.dom.bAct, 'Actualizando…');
    let r;
    try { r = await backend('listarPlan', { token: token() }); }
    catch (e) { r = { ok: false, error: (e && e.message) || 'No se pudo contactar el servidor.' }; }
    finally { fin(); miS.cargando = false; }
    if (S !== miS) return;
    if (!r || r.ok === false) {
      aviso((r && r.error) || 'No se pudo cargar la tabla.', 'error');
      if (!S.cargado) S.dom.caja.innerHTML = `<p class="plan-cargando plan-cargando-err" role="alert">${h((r && r.error) || 'No se pudo cargar la tabla.')} <button type="button" class="plan-btn" id="plan-reint">Reintentar</button></p>`;
      const rb = S.dom.caja.querySelector('#plan-reint'); if (rb) rb.onclick = () => actualizar(false);
      return;
    }
    const primera = !S.cargado;
    // filas con cambio pendiente que cambiaron en el servidor mientras tanto
    const cambiadas = [];
    if (!primera && S.pend.size) {
      const vistas = new Set();
      S.pend.forEach(p => {
        if (vistas.has(p.dane)) return; vistas.add(p.dane);
        const vieja = S.porDane.get(p.dane), nueva = (r.filas || []).find(f => String(f.dane_sede) === p.dane);
        if (vieja && nueva && nueva.version !== vieja.version) cambiadas.push(vieja.sede || p.dane);
      });
    }
    S.grupos = r.grupos || []; S.cols = (r.columnas || []).map(c => c.clave === 'rec_tiene_intervencion' ? { ...c, titulo: PLAN_TIT_INTERV } : c); S.rows = (r.filas || []).slice();
    S.universo = r.universo || ''; S.generado = r.generado || '';
    S.porDane = new Map(S.rows.map(f => [String(f.dane_sede), f])); S.blobs = new WeakMap(); S.hist = new Map();
    // retira pendientes de sedes que ya no vienen
    [...S.pend.keys()].forEach(k => { if (!S.porDane.has(S.pend.get(k).dane)) { S.pend.delete(k); S.marcas.delete(k); } });
    prepararColumnas();
    S.cargado = true;
    construirTabla();
    actualizarBarraCambios(); actualizarRevisar();
    S.dom.bHisto.hidden = rol === 'alcalde'; cargarRecientes();
    if (typeof top140Aviso === 'function') top140Aviso(S.cont, actualizar); // solicitudes del Top 140 (2026-12-17)
    if (cambiadas.length) aviso(`${cambiadas.length === 1 ? 'Una fila con cambio pendiente cambió' : cambiadas.length + ' filas con cambio pendiente cambiaron'} en el servidor (${cambiadas.slice(0, 3).join(', ')}${cambiadas.length > 3 ? '…' : ''}). Revise antes de guardar: si otra persona tocó la misma celda, saldrá como conflicto.`, 'info');
    else if (!silencioso && !primera) aviso('Tabla actualizada.', 'ok');
  }

  function prepararColumnas() {
    const cols = S.cols.slice(), v = [];
    ['dane_sede', 'sede'].forEach(k => { const c = cols.find(x => x.clave === k); if (c) v.push(c); });
    cols.forEach(c => { if (!v.includes(c)) v.push(c); });
    S.tcols = v;
    v.forEach(c => {
      if (S.anchos[c.clave] == null) S.anchos[c.clave] = anchoIni(c);
      if (c.clave === 'autorizado') c.editable = false; // decisión 1 (2026-12-10): solo se cambia desde Autorizar, aunque un servidor viejo diga lo contrario
      c.msg = c.clave === 'autorizado' ? (VER_AUTORIZACION ? 'Se cambia en Autorizar' : 'Por ahora solo se consulta') : c.editable ? '' : (c.grupo === 'rec' ? 'Se cambia solo con la recolección del alcalde'
        : c.grupo === 'ident' ? 'Sale de la base maestra' : /_final$/.test(c.clave) ? 'Se calcula sola con la cuadrilla, el nivel y lo que reporta la alcaldía; en las sedes del plan de acción es el Estado de la Secretaría' : c.grupo === 'prio' ? 'Viene de la priorización del 17 de diciembre de 2026' : 'Su perfil solo permite consultar esta columna');
    });
    S.hayEditables = v.some(c => c.editable);
    S.dom.bTab.hidden = !colT('x_estado_final'); // solo la Secretaría y cuando el servidor ya tiene las columnas del Excel del jefe
    Object.keys(S.filtros).forEach(k => { if (!v.some(c => c.clave === k)) delete S.filtros[k]; });
    if (S.orden && !v.some(c => c.clave === S.orden.clave)) S.orden = null;
    aplicarVista();
  }

  /* ───────────── construcción de la rejilla ───────────── */
  const colorDe = clave => { const g = S.grupos.find(x => x.clave === clave); return COLORES[g && g.color] || 'gris'; };
  const tituloGrupo = clave => { const g = S.grupos.find(x => x.clave === clave); return g ? g.titulo : clave; };

  function construirTabla() {
    const d = S.dom, n = S.vcols.length;
    if (!n) { d.caja.innerHTML = '<p class="plan-cargando">El servidor no devolvió columnas.</p>'; return; }
    d.caja.innerHTML = `<div class="plan-grid" id="plan-grid" role="grid" tabindex="0" aria-label="Tabla del plan de reconstrucción de sedes"
      aria-rowcount="${S.view.length + 2}" aria-colcount="${n}" aria-multiselectable="true">
      <div class="plan-enc" id="plan-enc"></div>
      <div class="plan-cuerpo" id="plan-cuerpo"><div class="plan-filas" id="plan-filas"></div></div>
      <p class="plan-vacio" id="plan-vacio" hidden>Ninguna sede coincide con los filtros. Use «Quitar filtros» para volver a ver todas.</p>
    </div>`;
    d.grid = d.caja.querySelector('#plan-grid'); d.enc = d.caja.querySelector('#plan-enc');
    d.cuerpo = d.caja.querySelector('#plan-cuerpo'); d.filas = d.caja.querySelector('#plan-filas'); d.vacio = d.caja.querySelector('#plan-vacio');
    d.grid.style.setProperty('--plan-rh', S.rh + 'px');
    aplicarAnchos();
    dibujarEncabezado();
    S.hh = d.enc.offsetHeight;
    d.grid.addEventListener('scroll', () => { if (!S.raf) S.raf = requestAnimationFrame(() => { S.raf = 0; pintarFilas(false); posicionarEditor(); }); }, { passive: true });
    d.grid.addEventListener('keydown', teclasGrid);
    d.grid.addEventListener('mousedown', ratonGrid);
    d.grid.addEventListener('dblclick', e => { const c = e.target.closest('.plan-c'); if (!c) return; if (+c.dataset.c < S.nFijas) abrirFicha(); else iniciarEdicion(+c.parentNode.dataset.r, +c.dataset.c, null); });
    d.grid.addEventListener('contextmenu', e => { const c = e.target.closest('.plan-c'); if (!c) return; e.preventDefault(); activar(+c.parentNode.dataset.r, +c.dataset.c, false); abrirHistorial(S.act.r, S.act.c, false); });
    d.grid.addEventListener('paste', e => { if (S.ed) return; e.preventDefault(); pegar((e.clipboardData || window.clipboardData).getData('text')); });
    d.grid.addEventListener('copy', e => { const t = textoBloque(); if (t != null) { e.preventDefault(); e.clipboardData.setData('text/plain', t); } });
    d.enc.addEventListener('click', clicEncabezado);
    d.enc.addEventListener('pointerdown', inicioRedim);
    d.enc.addEventListener('dblclick', e => { const r = e.target.closest('.plan-res'); if (!r) return; const col = S.vcols[+r.dataset.res]; S.anchos[col.clave] = anchoIni(col); aplicarAnchos(); posicionarEditor(); });
    d.bEdit.hidden = d.bAbajo.hidden = !S.hayEditables;
    recalcular();
    ponerPie();
  }

  function aplicarAnchos() {
    const g = S.dom.grid; if (!g) return;
    let tot = 0;
    S.vcols.forEach((c, i) => { const w = S.anchos[c.clave]; g.style.setProperty('--w' + i, w + 'px'); tot += w; });
    g.style.setProperty('--wtot', tot + 'px');
    let f = 0; for (let i = 0; i < S.nFijas; i++) f += S.anchos[S.vcols[i].clave];
    g.style.setProperty('--wf', f + 'px');
  }
  const anchoCol = c => S.anchos[S.vcols[c].clave];
  const izqCol = c => { let x = 0; for (let i = 0; i < c; i++) x += anchoCol(i); return x; };

  function dibujarEncabezado() {
    const v = S.vcols, f = S.nFijas;
    // fila de grupos: segmentos consecutivos del mismo grupo, cortados donde terminan las columnas congeladas
    const segs = [];
    v.forEach((c, i) => {
      const u = segs[segs.length - 1];
      if (u && u.g === c.grupo && i !== f) u.b = i + 1; else segs.push({ g: c.grupo, a: i, b: i + 1 });
    });
    let gh = '<div class="plan-fila-g" role="row">', visto = new Set();
    segs.forEach(s => {
      const w = 'calc(' + Array.from({ length: s.b - s.a }, (_, k) => `var(--w${s.a + k})`).join(' + ') + ')';
      const fz = s.a < f, primero = !visto.has(s.g); visto.add(s.g);
      const izq = fz ? (s.a === 0 ? 'left:0;' : `left:var(--w${s.a - 1});`) : '';
      gh += `<div class="plan-g plan-g-${colorDe(s.g)}${fz ? ' plan-fz' : ''}${primero ? '' : ' plan-g-cont'}" role="columnheader" aria-colspan="${s.b - s.a}" style="width:${w};${izq}"${primero ? '' : ' aria-hidden="true"'}><span class="${fz ? '' : 'plan-g-tx'}">${primero ? h(tituloGrupo(s.g)) : ''}</span></div>`;
    });
    gh += '</div>';
    let ch = '<div class="plan-fila-c" role="row">';
    v.forEach((c, i) => {
      const fz = i < f, fil = filtroActivo(c.clave), ord = S.orden && S.orden.clave === c.clave ? S.orden.dir : '';
      const marca = S.hayEditables ? (c.editable ? `<span class="plan-ic-ed" title="Se puede editar">${IC.lapiz}</span>` : `<span class="plan-ic-bl" title="${h(c.msg)}">${IC.candado}</span>`) : '';
      ch += `<div class="plan-h plan-h-${colorDe(c.grupo)}${fz ? ' plan-fz plan-fz' + i : ''}${c.editable ? ' plan-h-ed' : ''}" role="columnheader" aria-colindex="${i + 1}"
        aria-sort="${ord === 'asc' ? 'ascending' : ord === 'desc' ? 'descending' : 'none'}" style="width:var(--w${i})">
        <button type="button" class="plan-ord" tabindex="-1" data-ord="${i}" title="Ordenar por ${h(c.titulo)}">${marca}<span class="plan-ht">${h(c.titulo)}</span><span class="plan-flecha" aria-hidden="true">${ord === 'asc' ? '▲' : ord === 'desc' ? '▼' : ''}</span></button>
        <button type="button" class="plan-fb${fil ? ' act' : ''}" tabindex="-1" data-fil="${i}" aria-haspopup="dialog" aria-label="Filtrar ${h(c.titulo)}${fil ? ' (hay un filtro activo)' : ''}" title="${fil ? 'Filtro activo en esta columna' : 'Filtrar esta columna'}">${IC.filtro}</button>
        <span class="plan-res" data-res="${i}" aria-hidden="true" title="Arrastre para cambiar el ancho (doble clic: ancho original)"></span></div>`;
    });
    ch += '</div>';
    S.dom.enc.innerHTML = gh + ch;
  }

  function clicEncabezado(e) {
    const o = e.target.closest('[data-ord]'), f = e.target.closest('[data-fil]');
    if (o) { const c = S.vcols[+o.dataset.ord]; const u = S.orden && S.orden.clave === c.clave ? S.orden.dir : ''; S.orden = u === '' ? { clave: c.clave, dir: 'asc' } : u === 'asc' ? { clave: c.clave, dir: 'desc' } : null; recalcular(); }
    else if (f) { abrirMenuFiltro(+f.dataset.fil, f); }
  }

  /* ancho por columna, arrastrando */
  function inicioRedim(e) {
    const r = e.target.closest('.plan-res'); if (!r) return;
    e.preventDefault();
    const i = +r.dataset.res, col = S.vcols[i], x0 = e.clientX, w0 = S.anchos[col.clave];
    try { r.setPointerCapture(e.pointerId); } catch (x) {}
    r.classList.add('arrastra');
    const mover = ev => { S.anchos[col.clave] = clamp(w0 + ev.clientX - x0, 60, 700); aplicarAnchos(); posicionarEditor(); };
    const soltar = () => { r.classList.remove('arrastra'); r.removeEventListener('pointermove', mover); r.removeEventListener('pointerup', soltar); r.removeEventListener('pointercancel', soltar); };
    r.addEventListener('pointermove', mover); r.addEventListener('pointerup', soltar); r.addEventListener('pointercancel', soltar);
  }

  /* ───────────── valores y filas visibles ───────────── */
  function efectivo(row, col) { const p = S.pend.get(clavePend(String(row.dane_sede), col.clave)); return p ? p.valor : row[col.clave]; }
  function texto(col, v) {
    if (vacio(v)) return '';
    if (col.tipo === 'dinero') { const n = Number(v); return isFinite(n) ? '$' + Math.round(n).toLocaleString('es-CO') : String(v); }
    if (col.tipo === 'numero') { const n = Number(v); return isFinite(n) && typeof v !== 'string' ? n.toLocaleString('es-CO') : String(v); }
    return String(v);
  }
  const claveValor = (row, col) => (vacio(row[col.clave]) ? '' : String(row[col.clave]));
  const etiquetaValor = (col, k) => (k === '' ? '(vacío)' : (col.tipo === 'dinero' || col.tipo === 'numero') && isFinite(Number(k)) ? texto(col, Number(k)) : k);

  function filtroActivo(clave) { const f = S.filtros[clave]; return !!(f && ((f.vals && f.vals.size >= 0 && f.vals !== null) || f.texto)); }
  function pasaFiltros(row, excluir) {
    if (S.soloRec && !S.recientes[row.dane_sede]) return false;
    if (S.senal && !Object.values(senales(row)).some(x => x.t === S.senal)) return false;
    for (const col of S.tcols) {
      if (col.clave === excluir) continue;
      const f = S.filtros[col.clave]; if (!f) continue;
      const k = claveValor(row, col);
      if (f.vals && !f.vals.has(k)) return false;
      if (f.texto && !norm(texto(col, row[col.clave])).includes(norm(f.texto))) return false;
    }
    return true;
  }
  function blob(row) {
    let b = S.blobs.get(row);
    if (b == null) { b = S.tcols.map(c => norm(texto(c, row[c.clave]))).join(' | '); S.blobs.set(row, b); }
    return b;
  }
  function pasaBusca(row) {
    const q = norm(S.busca); if (!q) return true;
    const b = blob(row); return q.split(/\s+/).every(p => b.includes(p));
  }

  function recalcular() {
    if (!S.cargado) return;
    let v = S.rows.filter(r => pasaFiltros(r, null) && pasaBusca(r));
    if (S.orden) {
      const col = S.tcols.find(c => c.clave === S.orden.clave), dir = S.orden.dir === 'desc' ? -1 : 1;
      const num = col.tipo === 'numero' || col.tipo === 'dinero';
      v = v.map((r, i) => [r, i]).sort((a, b) => {
        const x = a[0][col.clave], y = b[0][col.clave], vx = vacio(x), vy = vacio(y);
        if (vx || vy) return vx && vy ? a[1] - b[1] : vx ? 1 : -1;
        const c = num ? Number(x) - Number(y) : COLATOR.compare(String(x), String(y));
        return c ? c * dir : a[1] - b[1];
      }).map(p => p[0]);
    }
    // conserva la celda activa si su fila sigue visible
    const dane = S.filaFoco;
    S.view = v;
    if (dane) { const i = v.findIndex(r => String(r.dane_sede) === dane); S.act.r = i >= 0 ? i : clamp(S.act.r, 0, Math.max(0, v.length - 1)); }
    else S.act.r = clamp(S.act.r, 0, Math.max(0, v.length - 1));
    const d = S.dom;
    d.cuerpo.style.height = v.length * S.rh + 'px';
    d.grid.setAttribute('aria-rowcount', v.length + 2);
    d.vacio.hidden = v.length > 0;
    dibujarEncabezado();
    S.sel = null; S.rango = [0, -1]; pintarFilas(true);
    actualizarContador(); actualizarDetalle();
  }

  function quitarFiltros() {
    S.filtros = {}; S.senal = ''; S.soloRec = false; S.busca = ''; if (S.dom.busca) S.dom.busca.value = ''; recalcular();
  }

  function descripcionFiltros() {
    const partes = [];
    if (S.soloRec) partes.push({ clave: null, tipo: 'rec', t: `Cambiaron en ${DIAS_RECIENTES} días` });
    if (S.senal) partes.push({ clave: null, tipo: 'senal', t: SENALES[S.senal] });
    S.tcols.forEach(c => {
      const f = S.filtros[c.clave]; if (!f) return;
      if (f.vals) { const a = [...f.vals]; partes.push({ clave: c.clave, tipo: 'vals', t: c.clave === 'clasificacion_atencion' && t140Puesto() ? 'Prioridad 1' : `${c.titulo}: ${a.length <= 2 ? a.map(k => etiquetaValor(c, k)).join(' o ') : a.length + ' valores'}` }); }
      if (f.texto) partes.push({ clave: c.clave, tipo: 'texto', t: `${c.titulo} contiene «${f.texto}»` });
    });
    if (S.busca.trim()) partes.push({ clave: null, tipo: 'busca', t: `Búsqueda «${S.busca.trim()}»` });
    return partes;
  }
  function actualizarContador() {
    const d = S.dom, n = S.view.length, m = S.rows.length, p = descripcionFiltros();
    d.cont.textContent = p.length ? `${n.toLocaleString('es-CO')} de ${m.toLocaleString('es-CO')} sedes · filtradas por ${p.map(x => x.t).join(' · ')}` : `${m.toLocaleString('es-CO')} de ${m.toLocaleString('es-CO')} sedes · sin filtros`;
    d.chips.innerHTML = p.map((x, i) => `<button type="button" class="plan-chip" data-q="${i}" aria-label="Quitar filtro: ${h(x.t)}">${h(x.t)} <span aria-hidden="true">×</span></button>`).join('');
    d.chips.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
      const x = p[+b.dataset.q];
      if (x.tipo === 'rec') S.soloRec = false; else if (x.tipo === 'senal') S.senal = ''; else if (x.tipo === 'busca') { S.busca = ''; d.busca.value = ''; } else if (x.tipo === 'texto') { delete S.filtros[x.clave].texto; limpiarFiltro(x.clave); } else { S.filtros[x.clave].vals = null; limpiarFiltro(x.clave); }
      recalcular();
    });
    d.bQuitar.disabled = !p.length; pintarVistas();
  }
  function limpiarFiltro(clave) { const f = S.filtros[clave]; if (f && !f.vals && !f.texto) delete S.filtros[clave]; }
  function ponerPie() {
    const gen = S.generado ? ` · Datos del servidor: ${fechaHora(S.generado)}` : '';
    const ayuda = S.hayEditables
      ? 'Arrastre o use Mayús+flechas: seleccionar · Cuadrito verde o Ctrl+D: copiar hacia abajo · Ctrl+Z: deshacer · Enter o F2: editar · Supr: vaciar · Ctrl+C y Ctrl+V: copiar y pegar · Ctrl+Enter: ficha de la sede · Mayús+F10: historial · Alt+↓: filtro'
      : 'Arrastre o use Mayús+flechas: seleccionar · Ctrl+C: copiar · Ctrl+Enter: ficha de la sede · Mayús+F10: historial de la celda · Alt+↓: filtro de la columna · tabla de solo lectura';
    S.dom.pie.innerHTML = `<span class="plan-universo">${h(S.universo)}${h(gen)}</span><span class="plan-ayuda">${ayuda}</span>`;
  }

  /* ───────────── filas virtuales ───────────── */
  function htmlFila(i) {
    const row = S.view[i], dane = String(row.dane_sede), v = S.vcols, sn = senalesVista(row), rec = S.recientes[dane] || {};
    const conCambio = v.some(col => S.pend.has(clavePend(dane, col.clave)));
    let s = `<div class="plan-f${i % 2 ? ' par' : ''}${conCambio ? ' plan-f-cambio' : ''}" role="row" aria-rowindex="${i + 3}" data-r="${i}" style="top:${i * S.rh}px">`;
    for (let c = 0; c < v.length; c++) {
      const col = v[c], k = clavePend(dane, col.clave), p = S.pend.get(k), m = S.marcas.get(k);
      const val = p ? p.valor : row[col.clave];
      let cls = 'plan-c plan-t-' + col.tipo;
      if (c < S.nFijas) cls += ' plan-fz plan-fz' + c;
      if (!col.editable) cls += ' plan-bloq';
      if (p) cls += ' plan-pend';
      if (m) cls += ' plan-' + m.tipo;
      const rc = !p && rec[col.clave]; if (rc) cls += ' plan-rec';
      const act = i === S.act.r && c === S.act.c;
      if (act) cls += ' act';
      const se = sn[col.clave]; if (se && se.t === 'ojo') cls += ' plan-ojo';
      let tit = m ? m.texto : p ? `Cambio sin guardar. Valor guardado: ${p.anterior === '' || p.anterior == null ? '(vacío)' : texto(col, p.anterior)}` : se ? se.m : !col.editable ? col.msg : '';
      if (rc) tit = `Cambió ${hcCuando(rc[0])}, por ${rc[1]}.${tit ? ' ' + tit : ''}`;
      s += `<div role="gridcell" id="plan-c-${i}-${c}" class="${cls}" data-c="${c}" aria-colindex="${c + 1}"${act ? ' aria-selected="true"' : ''}${col.editable ? '' : ' aria-readonly="true"'}${tit ? ` title="${h(tit)}"` : ''} style="width:var(--w${c})">${contenidoCelda(col, val, se, row)}</div>`;
    }
    return s + '</div>';
  }
  function pintarFilas(forzar) {
    const g = S.dom.grid, n = S.view.length; if (!g) return;
    const top = g.scrollTop - S.hh, va = Math.max(0, Math.floor(top / S.rh)), vb = Math.min(n - 1, Math.ceil((top + g.clientHeight) / S.rh));
    const [A, B] = S.rango;
    if (!forzar && va >= A && vb <= B) return;
    const a = Math.max(0, va - SOBRA), b = Math.min(n - 1, vb + SOBRA);
    S.rango = [a, b];
    let s = ''; for (let i = a; i <= b; i++) s += htmlFila(i);
    S.dom.filas.innerHTML = s;
    marcarActivaAria(); pintarSel();
  }
  function marcarActivaAria() {
    const g = S.dom.grid; if (!g) return;
    if (S.view.length) g.setAttribute('aria-activedescendant', `plan-c-${S.act.r}-${S.act.c}`); else g.removeAttribute('aria-activedescendant');
  }

  /* ───────────── celda activa ───────────── */
  function activar(r, c, mostrar) {
    if (!S.view.length) { S.act = { r: 0, c: clamp(c, 0, S.vcols.length - 1) }; actualizarDetalle(); return; }
    r = clamp(r, 0, S.view.length - 1); c = clamp(c, 0, S.vcols.length - 1);
    const prev = S.dom.filas.querySelector('.plan-c.act');
    if (prev) { prev.classList.remove('act'); prev.removeAttribute('aria-selected'); }
    S.sel = null; S.act = { r, c }; S.filaFoco = String(S.view[r].dane_sede);
    if (mostrar !== false) asegurarVisible(r, c);
    pintarFilas(false);
    const el = document.getElementById(`plan-c-${r}-${c}`);
    if (el) { el.classList.add('act'); el.setAttribute('aria-selected', 'true'); }
    marcarActivaAria(); pintarSel(); actualizarDetalle(); S.dom.err.textContent = '';
  }
  function asegurarVisible(r, c) {
    const g = S.dom.grid, rh = S.rh, hh = S.hh;
    const t = r * rh + hh;
    if (t - hh < g.scrollTop) g.scrollTop = t - hh;
    else if (t + rh > g.scrollTop + g.clientHeight) g.scrollTop = t + rh - g.clientHeight;
    if (c >= S.nFijas) {
      let f = 0; for (let i = 0; i < S.nFijas; i++) f += anchoCol(i);
      const L = izqCol(c), W = anchoCol(c);
      if (L < g.scrollLeft + f) g.scrollLeft = L - f;
      else if (L + W > g.scrollLeft + g.clientWidth) g.scrollLeft = Math.min(L - f, L + W - g.clientWidth);
    }
  }
  function textoCelda(r, c, crudo) {
    const row = S.view[r], col = S.vcols[c]; if (!row || !col) return null;
    const v = efectivo(row, col); return crudo ? (vacio(v) ? '' : String(v)) : texto(col, v);
  }
  function actualizarDetalle() {
    const d = S.dom, row = S.view[S.act.r], col = S.vcols[S.act.c];
    d.bHist.disabled = d.bFicha.disabled = !row; d.bFiltro.disabled = !col; d.bAbajo.disabled = !row || !editableEn(rect());
    if (S.lado && S.lado.tipo === 'ficha') pintarFicha();
    if (!row || !col) { d.det.textContent = S.view.length ? '' : 'Sin sedes para mostrar.'; return; }
    if (varias()) { d.det.innerHTML = resumenBloque(); d.bEdit.disabled = true; return; }
    const k = clavePend(String(row.dane_sede), col.clave), m = S.marcas.get(k), p = S.pend.get(k), v = efectivo(row, col);
    let t = `<b>${h(row.sede || row.dane_sede)}</b> · ${h(col.titulo)}: <span class="plan-det-v">${h(texto(col, v)) || '<i>(vacío)</i>'}</span>`;
    if (!col.editable) t += ` <span class="plan-det-bl">${IC.candado} ${h(col.msg)}</span>`;
    const rc = !p && (S.recientes[row.dane_sede] || {})[col.clave];
    if (rc) t += ` <span class="plan-det-rec">Cambió ${h(hcCuando(rc[0]))}, por ${h(rc[1])}</span>`;
    if (p) t += ' <span class="plan-det-pend">Cambio sin guardar</span>';
    if (m) t += ` <span class="plan-det-mal">${h(m.texto)}</span>`;
    const sn = senalesVista(row)[col.clave]; if (sn) t += ` <span class="plan-det-sn">${h(sn.m)}</span>`;
    d.det.innerHTML = t;
    d.bEdit.disabled = !col.editable;
  }

  /* ───────────── ratón y teclado ───────────── */
  function ratonGrid(e) {
    const c = e.target.closest('.plan-c');
    if (e.button === 2 || !c) return;
    e.preventDefault();
    const r = +c.parentNode.dataset.r, k = +c.dataset.c, asa = !!e.target.closest('.plan-asa');
    if (S.ed) terminarEdicion(true);
    if (asa) arrastrar('llenar');
    else if (e.shiftKey) { extender(r, k, false); arrastrar('sel'); }
    else { activar(r, k, false); arrastrar('sel'); }
    S.dom.grid.focus({ preventScroll: true });
  }
  function mover(dr, dc) { activar(S.act.r + dr, S.act.c + dc, true); }
  function teclasGrid(e) {
    if (S.ed) return;
    if (e.target !== S.dom.grid) return; // botones del encabezado y demás conservan su comportamiento
    const k = e.key, ctrl = e.ctrlKey || e.metaKey, n = S.view.length, nc = S.vcols.length;
    const pagina = Math.max(1, Math.floor((S.dom.grid.clientHeight - S.hh) / S.rh) - 1);
    if (teclasBloque(e, k, ctrl, n, nc, pagina)) { e.preventDefault(); return; }
    let usado = true;
    if (k === 'ArrowDown' && e.altKey) abrirMenuFiltro(S.act.c, S.dom.bFiltro);
    else if (k === 'ArrowDown') ctrl ? activar(n - 1, S.act.c) : mover(1, 0);
    else if (k === 'ArrowUp') ctrl ? activar(0, S.act.c) : mover(-1, 0);
    else if (k === 'ArrowRight') ctrl ? activar(S.act.r, nc - 1) : mover(0, 1);
    else if (k === 'ArrowLeft') ctrl ? activar(S.act.r, 0) : mover(0, -1);
    else if (k === 'Home') ctrl ? activar(0, 0) : activar(S.act.r, 0);
    else if (k === 'End') ctrl ? activar(n - 1, nc - 1) : activar(S.act.r, nc - 1);
    else if (k === 'PageDown') mover(pagina, 0);
    else if (k === 'PageUp') mover(-pagina, 0);
    else if (k === 'Tab') {
      let r = S.act.r, c = S.act.c + (e.shiftKey ? -1 : 1);
      if (c >= nc) { c = 0; r++; } else if (c < 0) { c = nc - 1; r--; }
      if (r < 0 || r >= n) usado = false; else activar(r, c);
    }
    else if (k === 'Enter') { const col = S.vcols[S.act.c]; if (col && col.editable) iniciarEdicion(S.act.r, S.act.c, null); else mover(e.shiftKey ? -1 : 1, 0); }
    else if (k === 'F2') iniciarEdicion(S.act.r, S.act.c, null);
    else if (k === 'Delete') vaciarActiva();
    else if (k === 'Backspace') { const col = S.vcols[S.act.c]; if (col && col.editable) iniciarEdicion(S.act.r, S.act.c, ''); else usado = false; }
    else if ((k === 'F10' && e.shiftKey) || k === 'ContextMenu') abrirHistorial(S.act.r, S.act.c, false);
    else if (k.length === 1 && !ctrl && !e.altKey) { const col = S.vcols[S.act.c]; if (col && col.editable) iniciarEdicion(S.act.r, S.act.c, k); else if (col) avisarBloqueo(col); }
    else usado = false;
    if (usado) e.preventDefault();
  }
  function avisarBloqueo(col) { S.dom.err.textContent = `${col.titulo}: ${col.msg}.`; }

  /* ───────────── validación y cambios pendientes ───────────── */
  function normalizarValor(col, crudo) {
    let t = String(crudo == null ? '' : crudo).trim();
    if (col.tipo === 'lista') {
      const lista = col.lista || [];
      if (t === '') return lista.includes('') ? { v: '' } : { e: 'Este campo no puede quedar vacío: elija un valor de la lista.' };
      let o = lista.find(x => x === t) || lista.find(x => norm(x) === norm(t));
      return o !== undefined ? { v: o } : { e: 'El valor no está en la lista de esta columna.' };
    }
    if (col.clave === 'puesto_municipio') {
      if (t === '') return { v: '' };
      const n = Number(t.replace(',', '.'));
      return Number.isInteger(n) && n >= 1 && n <= 26 ? { v: n } : { e: 'Escriba un número entero de 1 a 26, o déjelo vacío.' };
    }
    if (col.tipo === 'numero' || col.tipo === 'dinero') {
      if (t === '') return { v: '' };
      if (col.clave === 'x_presupuesto') { if (norm(t) === 'presupuesto no encontrado') return { v: 'Presupuesto no encontrado' }; t = t.replace(/[$\s]/g, ''); }
      const n = Number(t.replace(/\./g, '').replace(',', '.'));
      return isFinite(n) ? { v: n } : { e: 'Escriba un número.' };
    }
    if (col.tipo === 'celular') {
      t = t.replace(/[\s\-.()]/g, ''); if (t === '') return { v: '' };
      return /^3\d{9}$/.test(t) ? { v: t } : { e: 'El celular debe tener 10 dígitos y empezar por 3.' };
    }
    if (col.tipo === 'correo') {
      if (t === '') return { v: '' };
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? { v: t } : { e: 'Correo no válido (ejemplo: nombre@dominio.org).' };
    }
    if (col.tipo === 'fecha') {
      if (t === '') return { v: '' };
      return /^\d{4}-\d{2}-\d{2}$/.test(t) && !isNaN(new Date(t)) ? { v: t } : { e: 'Escriba la fecha como AAAA-MM-DD.' };
    }
    if (col.tipo === 'sino') {
      if (t === '') return { v: '' };
      const n = norm(t); return n === 'si' ? { v: 'Sí' } : n === 'no' ? { v: 'No' } : { e: 'Escriba Sí o No.' };
    }
    return { v: t };
  }
  function fijarPend(row, col, valor) {
    const dane = String(row.dane_sede), k = clavePend(dane, col.clave), orig = row[col.clave], p = S.pend.get(k);
    if (S.paso && !S.paso.has(k)) S.paso.set(k, p || null);
    S.marcas.delete(k);
    if (String(vacio(orig) ? '' : orig) === String(vacio(valor) ? '' : valor)) { S.pend.delete(k); return; }
    S.pend.set(k, { key: k, dane, columna: col.clave, valor, version: p ? p.version : row.version, anterior: p ? p.anterior : (vacio(orig) ? '' : orig) });
  }
  function aplicarValor(r, c, crudo) {
    const row = S.view[r], col = S.vcols[c];
    if (!col.editable) return col.msg;
    const n = normalizarValor(col, crudo); if (n.e) return n.e;
    enPaso(() => fijarPend(row, col, n.v)); refrescarTodo();
    return '';
  }
  function vaciarActiva() {
    if (varias()) { vaciarBloque(); return; }
    const col = S.vcols[S.act.c]; if (!col) return;
    if (!col.editable) { avisarBloqueo(col); return; }
    const err = aplicarValor(S.act.r, S.act.c, '');
    S.dom.err.textContent = err ? `${col.titulo}: ${err}` : '';
  }

  function pegar(txt) {
    if (!S.view.length) return;
    const filas = String(txt || '').replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map(l => l.split('\t').map(x => /^".*"$/s.test(x) ? x.slice(1, -1).replace(/""/g, '"') : x));
    if (!S.hayEditables) { aviso('Esta tabla es de solo lectura para su perfil: no se puede pegar.', 'error'); return; }
    if (S.guardando) { aviso('Espere a que termine de guardar.', 'info'); return; }
    const q = rect(), hf = filas.length, wf = filas.reduce((a, x) => Math.max(a, x.length), 1), H = q.b - q.a + 1, W = q.c1 - q.c0 + 1;
    const rep = varias() && H % hf === 0 && W % wf === 0, alto = rep ? H : hf, ancho = rep ? W : wf;
    let ok = 0, fuera = 0, bloq = 0; const malos = [];
    const una = (i, j) => {
      const v = filas[i % hf][j % wf], r = q.a + i, c = q.c0 + j; if (v === undefined) return;
      if (r >= S.view.length || c >= S.vcols.length) { fuera++; return; }
      const col = S.vcols[c], row = S.view[r];
      if (!col.editable) { bloq++; return; }
      const n = normalizarValor(col, v);
      if (n.e) { malos.push(`${row.sede || row.dane_sede} · ${col.titulo}: ${n.e}`); return; }
      fijarPend(row, col, n.v); ok++;
    };
    enPaso(() => { for (let i = 0; i < alto; i++) for (let j = 0; j < ancho; j++) una(i, j); });
    S.act = { r: q.a, c: q.c0 }; S.filaFoco = String(S.view[q.a].dane_sede);
    S.sel = { r: Math.min(q.a + alto, S.view.length) - 1, c: Math.min(q.c0 + ancho, S.vcols.length) - 1 };
    refrescarTodo();
    const rech = malos.length + bloq + fuera;
    const pego = ok === 1 ? 'Se pegó 1 valor' : `Se pegaron ${ok} valores`;
    if (ok && !rech) aviso(`${pego}. Revise y pulse Guardar.`, 'ok');
    else {
      let m = `${ok ? pego + ' y' : 'No se pegó ningún valor:'} ${rech === 1 ? 'se rechazó 1' : `se rechazaron ${rech}`}.`;
      if (bloq) m += bloq === 1 ? ' 1 caía en una columna que no se puede editar.' : ` ${bloq} caían en columnas que no se pueden editar.`;
      if (fuera) m += fuera === 1 ? ' 1 quedaba fuera de la tabla.' : ` ${fuera} quedaban fuera de la tabla.`;
      if (malos.length) m += ` ${malos.length === 1 ? 'Motivo' : 'Ejemplos'}: ${malos.slice(0, 3).join(' | ').replace(/[.]+$/, '')}${malos.length > 3 ? ` (y ${malos.length - 3} más)` : ''}.`;
      aviso(m, ok ? 'info' : 'error');
    }
  }

  /* ───────────── edición en la celda ───────────── */
  function iniciarEdicion(r, c, inicial) {
    if (!S.view.length) return;
    const col = S.vcols[c];
    if (!col.editable) { avisarBloqueo(col); return; }
    if (S.guardando) return;
    if (S.ed) terminarEdicion(true);
    activar(r, c, true);
    const row = S.view[r], val = efectivo(row, col);
    if (col.tipo === 'lista') { abrirLista(r, c, inicial, val); return; }
    const el = document.createElement('input');
    el.type = 'text'; el.className = 'plan-ed'; el.autocomplete = 'off'; el.maxLength = 254;
    el.setAttribute('aria-label', `Editar ${col.titulo} de ${row.sede || row.dane_sede}`);
    el.setAttribute('inputmode', col.tipo === 'celular' ? 'tel' : col.tipo === 'numero' ? 'numeric' : col.tipo === 'correo' ? 'email' : 'text');
    el.value = inicial != null ? inicial : (vacio(val) ? '' : String(val));
    const ed = S.ed = { tipo: 'texto', r, c, el, leer: () => el.value };
    S.dom.cuerpo.appendChild(el); posicionarEditor();
    el.focus(); if (inicial == null) el.select(); else el.setSelectionRange(el.value.length, el.value.length);
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelarEdicion(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (terminarEdicion(true)) mover(e.shiftKey ? -1 : 1, 0); }
      else if (e.key === 'Tab') { e.preventDefault(); if (terminarEdicion(true)) { const nc = S.vcols.length; let rr = S.act.r, cc = S.act.c + (e.shiftKey ? -1 : 1); if (cc >= nc) { cc = 0; rr++; } else if (cc < 0) { cc = nc - 1; rr--; } activar(rr, cc); } }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (terminarEdicion(true)) mover(e.key === 'ArrowDown' ? 1 : -1, 0); }
    });
    el.addEventListener('input', () => { S.dom.err.textContent = ''; el.removeAttribute('aria-invalid'); });
    el.addEventListener('paste', e => {
      const t = (e.clipboardData || window.clipboardData).getData('text');
      if (/[\t\n]/.test(t.replace(/\n$/, ''))) { e.preventDefault(); cancelarEdicion(); pegar(t); }
    });
    el.addEventListener('blur', () => {
      if (S.ed !== ed) return;
      const err = aplicarValor(ed.r, ed.c, ed.leer());
      if (err) aviso(`${S.vcols[ed.c].titulo}: ${err} Se descartó lo escrito.`, 'error');
      cerrarEditor(false);
    });
  }
  function terminarEdicion(guardar) {
    const ed = S.ed; if (!ed) return true;
    if (guardar) {
      const err = aplicarValor(ed.r, ed.c, ed.leer());
      if (err) { S.dom.err.textContent = `${S.vcols[ed.c].titulo}: ${err}`; if (ed.el.setAttribute) ed.el.setAttribute('aria-invalid', 'true'); return false; }
    }
    cerrarEditor(true); return true;
  }
  function cancelarEdicion() { cerrarEditor(true); S.dom.err.textContent = ''; }
  function cerrarEditor(enfocar) {
    const ed = S.ed; if (!ed) return;
    S.ed = null; ed.el.remove();
    if (enfocar && S.dom.grid) S.dom.grid.focus({ preventScroll: true });
  }
  function posicionarEditor() {
    const ed = S.ed; if (!ed || ed.tipo !== 'texto') { if (ed && ed.tipo === 'lista') posicionarLista(ed); return; }
    const g = S.dom.grid; let left = izqCol(ed.c);
    if (ed.c < S.nFijas) left += g.scrollLeft;
    Object.assign(ed.el.style, { left: left + 'px', top: ed.r * S.rh + 'px', width: anchoCol(ed.c) + 'px', height: S.rh + 'px' });
  }

  /* lista desplegable propia (teclado, ratón y lector de pantalla) */
  function abrirLista(r, c, tecla, val) {
    const col = S.vcols[c], row = S.view[r], ops = (col.lista || []).slice();
    if (!ops.length) return;
    let sel = Math.max(0, ops.indexOf(vacio(val) ? '' : String(val)));
    if (tecla) { const i = ops.findIndex(o => norm(o).startsWith(norm(tecla))); if (i >= 0) sel = i; }
    const el = document.createElement('div');
    el.className = 'plan-lista'; el.setAttribute('role', 'listbox'); el.tabIndex = -1;
    el.setAttribute('aria-label', `Opciones de ${col.titulo} para ${row.sede || row.dane_sede}`);
    el.innerHTML = ops.map((o, i) => `<div role="option" class="plan-op" id="plan-o-${i}" data-i="${i}">${o === '' ? '<i>(vacío)</i>' : h(o)}</div>`).join('');
    const ed = S.ed = { tipo: 'lista', r, c, el, ops, sel, buffer: '', leer: () => ed.ops[ed.sel] };
    const marcar = () => { el.querySelectorAll('.plan-op').forEach((x, i) => { const s = i === ed.sel; x.classList.toggle('sel', s); x.setAttribute('aria-selected', s ? 'true' : 'false'); }); el.setAttribute('aria-activedescendant', 'plan-o-' + ed.sel); const x = el.children[ed.sel]; if (x && x.scrollIntoView) x.scrollIntoView({ block: 'nearest' }); };
    S.dom.raiz.appendChild(el); posicionarLista(ed); marcar(); el.focus();
    let tb = 0;
    el.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelarEdicion(); }
      else if (k === 'Enter') { e.preventDefault(); if (terminarEdicion(true)) mover(e.shiftKey ? -1 : 1, 0); }
      else if (k === 'Tab') { e.preventDefault(); if (terminarEdicion(true)) { const nc = S.vcols.length; let rr = S.act.r, cc = S.act.c + (e.shiftKey ? -1 : 1); if (cc >= nc) { cc = 0; rr++; } else if (cc < 0) { cc = nc - 1; rr--; } activar(rr, cc); } }
      else if (k === 'ArrowDown') { e.preventDefault(); ed.sel = Math.min(ops.length - 1, ed.sel + 1); marcar(); }
      else if (k === 'ArrowUp') { e.preventDefault(); ed.sel = Math.max(0, ed.sel - 1); marcar(); }
      else if (k === 'Home') { e.preventDefault(); ed.sel = 0; marcar(); }
      else if (k === 'End') { e.preventDefault(); ed.sel = ops.length - 1; marcar(); }
      else if (k.length === 1 && !e.ctrlKey && !e.altKey) {
        e.preventDefault(); clearTimeout(tb); ed.buffer += k; tb = setTimeout(() => { ed.buffer = ''; }, 700);
        const i = ops.findIndex(o => norm(o).startsWith(norm(ed.buffer))); if (i >= 0) { ed.sel = i; marcar(); }
      }
    });
    el.addEventListener('mousedown', e => { e.preventDefault(); const o = e.target.closest('.plan-op'); if (!o) return; ed.sel = +o.dataset.i; if (terminarEdicion(true)) S.dom.grid.focus({ preventScroll: true }); });
    el.addEventListener('blur', () => { if (S.ed === ed) cerrarEditor(false); });
  }
  function posicionarLista(ed) {
    const cel = document.getElementById(`plan-c-${ed.r}-${ed.c}`), g = S.dom.grid.getBoundingClientRect();
    const b = cel ? cel.getBoundingClientRect() : { left: g.left + 20, top: g.top + 80, bottom: g.top + 110, width: 200 };
    const ancho = Math.min(Math.max(b.width, 240), window.innerWidth - 16), alto = Math.min(ed.ops.length * 36 + 8, 280);
    let top = b.bottom + 2; if (top + alto > window.innerHeight - 8) top = Math.max(8, b.top - alto - 2);
    Object.assign(ed.el.style, { left: clamp(b.left, 8, window.innerWidth - ancho - 8) + 'px', top: top + 'px', minWidth: ancho + 'px', maxHeight: alto + 'px' });
  }

  /* ───────────── barra de cambios, conflictos y rechazos ───────────── */
  function actualizarBarraCambios() {
    const b = S.dom.cambios, n = S.pend.size;
    if (!n) { b.hidden = true; b.innerHTML = ''; return; }
    b.hidden = false;
    b.innerHTML = `<span class="plan-cambios-tx"><b>${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar</b> · aún no están en el servidor</span>
      <span class="plan-cambios-acc"><button type="button" class="plan-btn plan-btn-pri" id="plan-b-guardar"${S.guardando ? ' disabled' : ''}>Guardar</button>
      <button type="button" class="plan-btn" id="plan-b-z"${S.deshacer.length && !S.guardando ? '' : ' disabled'}>Deshacer</button>
      <button type="button" class="plan-btn" id="plan-b-desc"${S.guardando ? ' disabled' : ''}>Descartar</button></span>`;
    b.querySelector('#plan-b-guardar').onclick = () => guardar(null);
    b.querySelector('#plan-b-desc').onclick = descartar;
    b.querySelector('#plan-b-z').onclick = () => { deshacerPaso('deshacer', 'rehacer'); S.dom.grid.focus({ preventScroll: true }); };
  }
  async function descartar() {
    const n = S.pend.size; if (!n) return;
    if (!(await confirmarLocal({ titulo: `¿Descartar ${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar?`, html: '<p>Las celdas vuelven a mostrar lo que hay en el servidor. No se puede deshacer.</p>', aceptar: 'Descartar', peligro: true }))) return;
    S.pend.clear(); S.marcas.clear(); S.deshacer = []; S.rehacer = []; refrescarTodo();
  }

  async function guardar(claves) {
    if (S.guardando) return;
    const lista = [...S.pend.values()].filter(p => !claves || claves.includes(p.key));
    if (!lista.length) return;
    if (S.ed) terminarEdicion(true);
    const miS = S; S.guardando = true; actualizarBarraCambios();
    const btn = S.dom.cambios.querySelector('#plan-b-guardar');
    const fin = ocuparBtn(btn, 'Guardando…');
    let r;
    try { r = await backend('guardarCambiosPlan', { token: token(), cambios: lista.map(p => ({ dane_sede: p.dane, columna: p.columna, valor: p.valor, version: p.version })) }); }
    catch (e) {
      fin(); miS.guardando = false; actualizarBarraCambios();
      aviso((e && e.sinConfirmar) ? 'No se pudo confirmar si los cambios se guardaron. Pulse «Actualizar» y revise antes de volver a guardar.' : ((e && e.message) || 'No se pudo contactar el servidor.') + ' Sus cambios siguen pendientes.', 'error');
      return;
    }
    fin(); miS.guardando = false;
    if (S !== miS) return;
    if (!r || r.ok === false) { actualizarBarraCambios(); aviso((r && r.error) || 'No se pudo guardar. Sus cambios siguen pendientes.', 'error'); return; }
    (r.filas || []).forEach(f => {
      const dane = String(f.dane_sede), vieja = S.porDane.get(dane);
      if (vieja) { Object.keys(vieja).forEach(k => delete vieja[k]); Object.assign(vieja, f); S.blobs.delete(vieja); }
    });
    const conf = new Map((r.conflictos || []).map(x => [clavePend(String(x.dane_sede), x.columna), x]));
    const rech = new Map((r.rechazados || []).map(x => [clavePend(String(x.dane_sede), x.columna), x]));
    lista.forEach(p => {
      const c = conf.get(p.key), x = rech.get(p.key);
      if (c) S.marcas.set(p.key, { tipo: 'conf', conf: c, texto: `${c.por || 'Otra persona'} la cambió a «${vacio(c.valor_actual) ? '(vacío)' : c.valor_actual}» el ${fechaHora(c.fecha)}; su cambio no se guardó` });
      else if (x) S.marcas.set(p.key, { tipo: 'rech', texto: x.motivo || 'El servidor rechazó este cambio.' });
      else { S.pend.delete(p.key); S.marcas.delete(p.key); }
    });
    S.dom.err.textContent = ''; S.deshacer = []; S.rehacer = []; S.hist = new Map();
    recalcular(); actualizarBarraCambios(); actualizarRevisar(); cargarRecientes();
    const ap = r.aplicados != null ? r.aplicados : lista.length - conf.size - rech.size;
    if (ap) aviso(ap === 1 ? 'Se guardó 1 cambio.' : `Se guardaron ${ap} cambios.`, 'ok');
    if (conf.size) aviso(`${conf.size} ${conf.size === 1 ? 'celda tuvo' : 'celdas tuvieron'} un conflicto: otra persona cambió ${conf.size === 1 ? 'ese dato' : 'esos datos'} mientras usted editaba. No se sobrescribió nada; revise el panel «Para revisar», debajo de la barra de cambios.`, 'error');
    if (rech.size) aviso(`El servidor rechazó ${rech.size} ${rech.size === 1 ? 'cambio' : 'cambios'}. Cada uno quedó marcado con el motivo.`, 'error');
    if (conf.size) await actualizar(true); // trae las versiones nuevas para poder reintentar
    // 0 aplicados sin conflictos ni rechazos = el pedido se repitió solo (transporte.js reintenta las escrituras
    // idempotentes) y el primero ya había guardado: la fila local sigue con el valor viejo. Se trae lo del servidor.
    else if (r.aplicados === 0 && !rech.size) await actualizar(true);
  }

  function actualizarRevisar() {
    const d = S.dom.revisar, items = [...S.marcas.entries()].filter(([k]) => S.pend.has(k));
    if (!items.length) { d.hidden = true; d.innerHTML = ''; return; }
    d.hidden = false;
    d.innerHTML = `<h3>Para revisar (${items.length})</h3><ul>` + items.map(([k, m], i) => {
      const p = S.pend.get(k), col = S.tcols.find(c => c.clave === p.columna) || { titulo: p.columna }, row = S.porDane.get(p.dane) || {};
      return `<li class="plan-rev-${m.tipo}"><div class="plan-rev-tx"><b>${h(row.sede || p.dane)}</b> · ${h(col.titulo)}<br>Su valor: «${h(vacio(p.valor) ? '(vacío)' : p.valor)}». ${h(m.texto)}.</div>
        <div class="plan-rev-acc"><button type="button" class="plan-btn plan-btn-mini" data-ir="${i}">Ir a la celda</button>
        ${m.tipo === 'conf' ? `<button type="button" class="plan-btn plan-btn-mini plan-btn-pri" data-reint="${i}">Volver a intentar con mi valor</button>` : ''}
        <button type="button" class="plan-btn plan-btn-mini" data-quitar="${i}">${m.tipo === 'conf' ? 'Dejar el valor de la otra persona' : 'Quitar mi cambio'}</button></div></li>`;
    }).join('') + '</ul>';
    d.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => irA(items[+b.dataset.ir][0]));
    d.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { const k = items[+b.dataset.quitar][0]; S.pend.delete(k); S.marcas.delete(k); pintarFilas(true); actualizarBarraCambios(); actualizarRevisar(); actualizarDetalle(); });
    d.querySelectorAll('[data-reint]').forEach(b => b.onclick = () => {
      const k = items[+b.dataset.reint][0], p = S.pend.get(k), row = S.porDane.get(p.dane);
      if (row) p.version = row.version; // la versión ya refrescada: este cambio sabe lo que la otra persona hizo
      S.marcas.delete(k); pintarFilas(true); actualizarRevisar(); guardar([k]);
    });
  }
  function irA(k) {
    const p = S.pend.get(k); if (!p) return;
    irCelda(p.dane, p.columna);
  }

  /* ───────────── filtros por columna ───────────── */
  function cerrarMenu() {
    if (!S.menu) return;
    document.removeEventListener('mousedown', S.menu.fuera, true); S.menu.el.remove();
    const volver = S.menu.ancla; S.menu = null;
    if (volver && volver.isConnected && !volver.disabled) volver.focus(); else if (S.dom.grid) S.dom.grid.focus({ preventScroll: true });
  }
  function abrirMenuFiltro(ci, ancla) {
    if (!S.cargado) return;
    cerrarMenu();
    const col = S.vcols[ci]; if (!col) return;
    const conteo = new Map();
    S.rows.forEach(r => { if (!pasaFiltros(r, col.clave) || !pasaBusca(r)) return; const k = claveValor(r, col); conteo.set(k, (conteo.get(k) || 0) + 1); });
    const num = col.tipo === 'numero' || col.tipo === 'dinero';
    const claves = [...conteo.keys()].sort((a, b) => (a === '') - (b === '') || (num ? Number(a) - Number(b) : COLATOR.compare(a, b)));
    const f = S.filtros[col.clave] || {}, dir = S.orden && S.orden.clave === col.clave ? S.orden.dir : '';
    const sel = new Set(f.vals ? [...f.vals].filter(k => conteo.has(k)) : claves);
    const lista = claves.length <= MAX_LISTA_VALORES;
    const rangoTxt = num || col.tipo === 'fecha' ? ['de menor a mayor', 'de mayor a menor'] : ['de A a Z', 'de Z a A'];
    const el = document.createElement('div');
    el.className = 'plan-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ordenar y filtrar: ' + col.titulo);
    el.innerHTML = `<div class="plan-menu-tit">${h(col.titulo)}<button type="button" class="plan-menu-x" aria-label="Cerrar">×</button></div>
      <div class="plan-menu-ord"><button type="button" class="plan-btn plan-btn-mini" data-o="asc" aria-pressed="${dir === 'asc'}">Ordenar ${rangoTxt[0]}</button>
        <button type="button" class="plan-btn plan-btn-mini" data-o="desc" aria-pressed="${dir === 'desc'}">Ordenar ${rangoTxt[1]}</button></div>
      <label class="plan-menu-l">Texto que contiene<input type="text" id="plan-m-texto" autocomplete="off" value="${h(f.texto || '')}"></label>
      ${lista ? `<label class="plan-menu-l">Buscar en los valores<input type="search" id="plan-m-bus" autocomplete="off"></label>
        <div class="plan-menu-sel"><button type="button" class="plan-btn plan-btn-mini" data-t="todo">Marcar todos</button><button type="button" class="plan-btn plan-btn-mini" data-t="nada">Quitar marcas</button></div>
        <div class="plan-menu-lista" role="group" aria-label="Valores de ${h(col.titulo)}">${claves.map((k, i) => `<label class="plan-opc"><input type="checkbox" data-i="${i}"${sel.has(k) ? ' checked' : ''}><span class="plan-opc-t">${h(etiquetaValor(col, k))}</span><span class="plan-opc-n">${conteo.get(k)}</span></label>`).join('')}</div>`
        : `<p class="plan-menu-nota">Esta columna tiene ${claves.length.toLocaleString('es-CO')} valores distintos: use «Texto que contiene».</p>`}
      <div class="plan-menu-pie"><button type="button" class="plan-btn plan-btn-pri" data-a="ok">Aplicar</button><button type="button" class="plan-btn" data-a="quitar">Quitar filtro</button></div>`;
    S.dom.raiz.appendChild(el);
    const fuera = e => { if (!el.contains(e.target) && !(ancla && ancla.contains && ancla.contains(e.target))) cerrarMenu(); };
    S.menu = { el, fuera, ancla };
    setTimeout(() => document.addEventListener('mousedown', fuera, true), 0);
    const r = ancla.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
    el.style.width = w + 'px'; el.style.left = clamp(r.left, 8, window.innerWidth - w - 8) + 'px';
    el.style.maxHeight = (window.innerHeight - 16) + 'px'; // si no cabe debajo del encabezado, sube lo necesario: la lista siempre se ve (2026-12-23)
    el.style.top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - el.offsetHeight - 8)) + 'px';
    el.querySelector('.plan-menu-x').onclick = cerrarMenu;
    el.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMenu(); } else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); aplicar(); } };
    el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { S.orden = S.orden && S.orden.clave === col.clave && S.orden.dir === b.dataset.o ? null : { clave: col.clave, dir: b.dataset.o }; cerrarMenu(); recalcular(); });
    if (lista) {
      el.querySelectorAll('input[data-i]').forEach(cb => cb.onchange = () => { const k = claves[+cb.dataset.i]; cb.checked ? sel.add(k) : sel.delete(k); });
      const bus = el.querySelector('#plan-m-bus');
      bus.oninput = () => { const q = norm(bus.value); el.querySelectorAll('.plan-opc').forEach((l, i) => { l.hidden = !!q && !norm(etiquetaValor(col, claves[i])).includes(q); }); };
      el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => el.querySelectorAll('.plan-opc').forEach((l, i) => { if (l.hidden) return; const cb = l.querySelector('input'); cb.checked = b.dataset.t === 'todo'; cb.checked ? sel.add(claves[i]) : sel.delete(claves[i]); }));
    }
    const aplicar = () => {
      const t = el.querySelector('#plan-m-texto').value.trim();
      let vals = null;
      if (lista) { if (!sel.size) { aviso('Marque al menos un valor, o use «Quitar filtro».', 'error'); return; } vals = sel.size === claves.length ? null : new Set(sel); }
      if (!vals && !t) delete S.filtros[col.clave]; else S.filtros[col.clave] = { vals, texto: t };
      cerrarMenu(); recalcular();
    };
    el.querySelector('[data-a="ok"]').onclick = aplicar;
    el.querySelector('[data-a="quitar"]').onclick = () => { delete S.filtros[col.clave]; cerrarMenu(); recalcular(); };
    (el.querySelector('#plan-m-texto')).focus();
  }

  /* ───────────── histórico de toda la tabla (2026-12-27; historico.js) ───────────── */
  function verHistorico(si) {
    const d = S.dom; if (S.ed && !terminarEdicion(true)) cancelarEdicion();
    d.histo.hidden = !si; d.raiz.classList.toggle('plan-ve-histo', si); // la tabla queda como estaba, con sus filtros y sus cambios sin guardar
    d.bHisto.setAttribute('aria-pressed', String(si)); d.bHisto.textContent = si ? 'Volver a la tabla' : 'Histórico de cambios';
    if (si) pintarHistorico(d.histo, { alIrASede: (dane, col) => { verHistorico(false); if (!S.view.some(x => String(x.dane_sede) === dane)) quitarFiltros(); irCelda(dane, col); } });
    else { d.histo.innerHTML = ''; if (d.grid) { S.rango = [0, -1]; pintarFilas(true); } }
    window.scrollTo(0, 0);
  }
  /* las celdas que cambiaron en los últimos 7 días: se piden aparte, después de mostrar la tabla. Si falla, la tabla sigue igual. */
  async function cargarRecientes() {
    if (rol === 'alcalde') return;
    const miS = S; let r = null;
    try { r = await backend('cambiosPlan', { token: token(), marcas: DIAS_RECIENTES }); } catch (e) { return; }
    if (S !== miS || !r || !r.ok || !S.dom.grid || S.ed) return;
    S.recientes = r.marcas || {}; if (S.soloRec) recalcular(); else { pintarFilas(true); pintarVistas(); actualizarDetalle(); }
  }

  /* ───────────── historial por celda ───────────── */
  async function abrirHistorial(r, c, fila) {
    const row = S.view[r], col = S.vcols[c]; if (!row || !col) return;
    const miS = S, sol = { dane: String(row.dane_sede), sede: row.sede || row.dane_sede, clave: col.clave, titulo: col.titulo, fila: !!fila, ficha: !!S.lado && (S.lado.tipo === 'ficha' || !!S.lado.ficha), n: Date.now() };
    S.lado = sol; S.dom.lado.setAttribute('aria-label', 'Historial de cambios');
    const d = S.dom.lado; d.hidden = false; S.dom.raiz.classList.add('con-lado');
    const cab = () => `<div class="plan-lado-cab"><div><h3>Historial de cambios</h3><p>${h(sol.sede)}<br><span>${sol.fila ? 'Toda la fila' : 'Columna: ' + h(sol.titulo)}</span></p></div>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-l-x">${sol.ficha ? 'Volver a la ficha' : 'Cerrar'}</button></div>
      <div class="plan-lado-acc"><button type="button" class="plan-btn plan-btn-mini" id="plan-l-fila" aria-pressed="${sol.fila}">${sol.fila ? 'Ver solo esta celda' : 'Ver toda la fila'}</button></div>`;
    d.innerHTML = cab() + '<div class="plan-lado-cu" role="status">Cargando el historial…</div>';
    const enlazar = () => {
      d.querySelector('#plan-l-x').onclick = sol.ficha ? abrirFicha : cerrarHistorial;
      d.querySelector('#plan-l-fila').onclick = () => { // la fila o la columna pudieron moverse con un filtro o un cambio de vista
        const f = S.view.findIndex(x => String(x.dane_sede) === sol.dane), k = S.vcols.findIndex(x => x.clave === sol.clave);
        if (f < 0 || k < 0) aviso('Esa celda no está en la vista actual.', 'info'); else abrirHistorial(f, k, !sol.fila);
      };
    };
    enlazar(); d.querySelector('#plan-l-x').focus();
    let res;
    try { res = await backend('historialPlan', Object.assign({ token: token(), dane_sede: sol.dane }, sol.fila ? {} : { columna: sol.clave })); }
    catch (e) { res = { ok: false, error: (e && e.message) || 'No se pudo contactar el servidor.' }; }
    if (S !== miS || S.lado !== sol) return;
    const cu = d.querySelector('.plan-lado-cu');
    if (!res || res.ok === false) { cu.innerHTML = `<p class="plan-rev-err" role="alert">${h((res && res.error) || 'No se pudo cargar el historial.')}</p>`; return; }
    const cambios = res.cambios || [], pend = S.pend.get(clavePend(sol.dane, sol.clave));
    cu.removeAttribute('role');
    cu.innerHTML = (pend && !sol.fila ? '<p class="plan-nota-pend">Hay un cambio sin guardar en esta celda; aparecerá aquí cuando lo guarde.</p>' : '')
      + (cambios.length ? `<ol class="plan-hist">${cambios.map(x => liHist(x, sol.fila)).join('')}</ol>` : '<p>Esta celda no tiene cambios registrados.</p>');
  }
  const enCel = () => matchMedia('(max-width:760px)').matches; // en el celular la ficha tapa la tabla
  function cerrarHistorial() {
    S.lado = null; S.dom.lado.hidden = true; S.dom.lado.innerHTML = ''; S.dom.raiz.classList.remove('con-lado'); if (S.dom.grid) fijasConLado();
    if (S.dom.grid) S.dom.grid.focus({ preventScroll: true });
  }

  /* ───────────── fase 3: vistas, señales, bloques y ficha ───────────── */
  function leerLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function escribirLS(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  const VISTAS = [
    { id: 'infra', t: 'Afectación y modalidad', cols: ['municipio', 'matricula', 'nivel_afectacion', 'rec_nivel_actual', 'modalidad_actual', 'plan_accion', 'clasificacion_atencion'] },
    { id: 'autoriza', t: 'Autorizaciones', cols: ['municipio', 'institucion', 'autorizado', 'nivel_afectacion', 'modalidad_actual', 'rector_*'] },
    { id: 'obra', t: 'Avance del trabajo', cols: ['municipio', 'nivel_afectacion', 'x_cuadrilla', 'x_quien_final', 'x_estado_final', 'x_sec_*', 'x_presupuesto', 'rec_*'] }, // 2026-12-21: antes «Plan de obra»
    { id: 'gob', t: 'Gobernación y prioridad', cols: ['municipio', 'plan_accion', 'x_*'] }, // 2026-12-18: columnas del Excel del jefe
    { id: 'todas', t: 'Todas las columnas' }].filter(v => VER_AUTORIZACION || v.id !== 'autoriza'); // D-77
  // el ancho del servidor, pero nunca menos que la palabra más larga del título
  /* el título cabe en dos líneas: se busca el corte que deja la línea más larga lo más corta posible */
  const anchoIni = c => {
    const p = String(c.titulo || '').split(/\s+/), largo = p.map((_, i) => Math.max(p.slice(0, i).join(' ').length, p.slice(i).join(' ').length));
    return clamp(Math.max(Number(c.ancho) || 120, 64 + 8 * Math.min(...largo)), 60, 600);
  };
  /* Filtro rápido «Top 140» (2026-12-21): es el filtro de la columna Clasificación de atención con un solo valor; así se combina,
     se quita, se guarda y se exporta igual que los demás. */
  const planEsT140 = v => /^PRIORIDAD 1\b|TOP 140$/.test(v || ''); // el nombre de hoy y el de antes del 2026-12-28
  // Filtros guardados antes del 2026-12-28: si el servidor ya usa el nombre nuevo de la opción, se busca con ese.
  const PLAN_NOMBRES = { 'ESTUDIOS Y DISEÑOS - PRIORIDAD 1: TOP 140': 'PRIORIDAD 1 - VALORACIÓN', 'ESTUDIOS Y DISEÑOS - PRIORIDAD 2: RESERVA': 'PRIORIDAD 2 - VALORACIÓN',
    'ESTUDIOS ESPECIALIZADOS - EVALUACIÓN TÉCNICA': 'PRIORIDAD 3 - ESTUDIOS ESPECIALIZADOS', 'REALIZAR INSPECCIÓN, ESTUDIOS Y DISEÑOS': 'PLAN DE ACCIÓN RECONSTRUCCIÓN' };
  const planValorHoy = (col, v) => (PLAN_NOMBRES[v] && (col.lista || []).includes(PLAN_NOMBRES[v]) ? PLAN_NOMBRES[v] : v);
  const t140Puesto = () => { const f = S.filtros.clasificacion_atencion; return !!(f && f.vals && f.vals.size === 1 && planEsT140([...f.vals][0])); };
  function alternarT140() {
    const k = 'clasificacion_atencion', puesto = t140Puesto(), f = S.filtros[k] || (S.filtros[k] = { vals: null, texto: '' });
    f.vals = puesto ? null : new Set([(S.rows.find(r => planEsT140(r[k])) || {})[k] || 'PRIORIDAD 1 - VALORACIÓN']); limpiarFiltro(k); recalcular();
  }
  const SENALES = { ojo: 'Por revisar', falta: 'Con datos faltantes' };
  const colT = k => S.tcols.find(c => c.clave === k);
  function colsVista(v) { return v.cols ? v.cols.flatMap(k => S.tcols.filter(c => (k.endsWith('*') ? c.clave.startsWith(k.slice(0, -1)) : c.clave === k))) : S.tcols; }
  function aplicarVista() { // en el celular queda fija solo la sede: las dos fijas tapaban toda la rejilla
    const t = S.tcols, v = VISTAS.find(x => x.id === S.vista), sede = colT('sede'), cel = matchMedia('(max-width:760px)').matches && !!sede, uno = cel || (!!sede && !!S.lado && S.lado.tipo === 'ficha');
    const fij = uno ? [sede] : t.filter(c => c.clave === 'dane_sede' || c.clave === 'sede');
    if (cel && S.anchos.sede > 140) S.anchos.sede = 140; else if (!cel && sede && S.anchos.sede === 140) S.anchos.sede = Number(sede.ancho) || 260;
    let r = v ? colsVista(v) : t; if (!r.length) r = t;
    S.vcols = fij.concat(r.filter(c => !fij.includes(c))); S.nFijas = fij.length; S.sel = null;
    S.act.c = clamp(S.act.c, 0, Math.max(0, S.vcols.length - 1));
  }
  function cambiarVista(id) {
    if (S.ed && !terminarEdicion(true)) cancelarEdicion();
    const cl = (S.vcols[S.act.c] || {}).clave; S.vista = id; escribirLS('plan-vista', id); aplicarVista();
    const i = S.vcols.findIndex(c => c.clave === cl); S.act.c = i >= 0 ? i : Math.min(S.nFijas, S.vcols.length - 1);
    construirTabla(); if (S.view.length) { asegurarVisible(S.act.r, S.act.c); pintarFilas(false); }
  }
  function fijasConLado() { // con el panel abierto queda fija solo la sede: así sobra espacio para las demás columnas
    const n = S.nFijas; const sel = S.sel; cambiarVista(S.vista); if (S.nFijas === n) S.sel = sel;
  }
  /* señales: solo avisan, no cambian datos */
  function senales(row) {
    const o = {}, val = k => { const c = colT(k); if (!c) return null; const v = efectivo(row, c); return vacio(v) ? '' : String(v); };
    ['nivel_afectacion', 'modalidad_actual', 'plan_accion', 'autorizado'].forEach(k => { if (val(k) === '') o[k] = { t: 'falta', m: 'Falta este dato.' }; });
    const a = norm(val('autorizado') || ''), niv = val('nivel_afectacion') || '', mod = val('modalidad_actual') || '';
    if (a === 'si' && /^Nivel [12]\b/.test(niv)) o.autorizado = { t: 'ojo', m: 'Por revisar: figura autorizada y su afectación es ' + niv.slice(0, 7).toLowerCase() + '.' };
    else if (a === 'no' && /^Presencial 100/.test(mod)) o.autorizado = { t: 'ojo', m: 'Por revisar: no está autorizada y figura con clases presenciales al 100 %.' };
    return o;
  }
  function senalesVista(row) { // lo que se marca en una columna oculta se avisa en el nombre de la sede
    const sn = senales(row), ver = new Set(S.vcols.map(c => c.clave)), oc = Object.keys(sn).filter(k => !ver.has(k));
    if (oc.length) {
      const t = S.senal || (oc.some(k => sn[k].t === 'ojo') ? 'ojo' : 'falta'), de = oc.filter(k => sn[k].t === t);
      if (de.length) sn.sede = { t, m: de.map(k => t === 'falta' ? 'Falta: ' + colT(k).titulo + '.' : sn[k].m).join(' ') };
    }
    return sn;
  }
  function tono(k, v) {
    v = String(v);
    if (k === 'nivel_afectacion' || k === 'rec_nivel_actual') { const n = /^Nivel (\d)/.exec(v); return n ? ['rojo', 'naranja', 'ambar', 'azul', 'verde'][n[1] - 1] || 'gris' : ''; }
    if (k === 'autorizado') return norm(v) === 'si' ? 'verde' : norm(v) === 'no' ? 'rojo' : '';
    if (k === 'modalidad_actual') return /^Presencial 100/.test(v) ? 'verde' : /^Remota/.test(v) ? 'naranja' : /^Presencial/.test(v) ? 'azul' : 'gris';
    if (k === 'rec_estado_obra' || k === 'x_sec_estado') return { 'Planeación': 'gris', 'Contratación': 'ambar', 'Ejecución': 'azul', 'Terminada': 'verde' }[v] || '';
    return '';
  }
  function contenidoCelda(col, val, se, row) {
    const t = texto(col, val);
    // La alcaldía no ha contestado esta sede. Solo se ve en pantalla: no viaja al copiar ni al exportar. Las del Top 140 no se le preguntan.
    if (!t && col.clave === 'rec_tiene_intervencion' && row && !row.x_sec_estado && !planEsT140(row.clasificacion_atencion)) return '<span class="plan-sinresp">Sin respuesta</span>';
    if (!t) return se && se.t === 'falta' ? '<span class="plan-falta">Falta</span>' : '';
    const to = tono(col.clave, val); if (se && se.t === 'falta') return `<span class="plan-falta">Falta</span> ${h(t)}`;
    return (se && se.t === 'ojo' ? '<span class="plan-ojo-m" aria-hidden="true">!</span><span class="plan-sr">Por revisar: </span>' : '') + (to ? `<span class="plan-et plan-et-${to}">${h(t)}</span>` : h(t));
  }
  function pintarVistas() {
    const d = S.dom.vistas; if (!d || !S.cargado) return;
    const foco = d.contains(document.activeElement) ? document.activeElement.dataset.k : '', x = d.scrollLeft, n = { ojo: 0, falta: 0 };
    S.rows.forEach(r => { const a = Object.values(senales(r)); Object.keys(n).forEach(t => { if (a.some(s => s.t === t)) n[t]++; }); });
    const b = (k, t, p, extra) => `<button type="button" class="plan-btn plan-btn-mini${extra || ''}" data-k="${k}"${p == null ? ' aria-haspopup="dialog"' : ` aria-pressed="${p}"`}>${t}</button>`;
    d.innerHTML = `<div class="plan-vs" role="group" aria-label="Columnas que se muestran">${VISTAS.filter(v => v.id === 'gob' ? colT('x_estado_final') : !v.cols || colsVista(v).length).map(v => b('v:' + v.id, v.t, S.vista === v.id)).join('')}</div>
      <div class="plan-vs" role="group" aria-label="Señales y filtros">${colT('clasificacion_atencion') ? b('t', `Prioridad 1 (${S.rows.filter(r => planEsT140(r.clasificacion_atencion)).length})`, t140Puesto(), ' plan-t140-b') : ''}${Object.keys(S.recientes).length || S.soloRec ? b('r', `Cambiaron en ${DIAS_RECIENTES} días (${S.rows.filter(r => S.recientes[r.dane_sede]).length})`, S.soloRec, ' plan-rec-b') : ''}${Object.keys(n).filter(t => n[t] || S.senal === t).map(t => b('s:' + t, `${SENALES[t]} (${n[t]})`, S.senal === t, ' plan-sn-' + t)).join('')}${b('g', 'Filtros guardados', null)}</div>`;
    d.scrollLeft = x;
    d.querySelectorAll('[data-k]').forEach(e => { e.onclick = () => { const [q, id] = e.dataset.k.split(':');
      if (q === 'v') cambiarVista(id); else if (q === 't') alternarT140(); else if (q === 'r') { S.soloRec = !S.soloRec; recalcular(); } else if (q === 's') { S.senal = S.senal === id ? '' : id; recalcular(); } else abrirGuardados(e); }; });
    if (foco) { const e = d.querySelector(`[data-k="${foco}"]`); if (e) e.focus({ preventScroll: true }); }
  }
  /* filtros guardados en este navegador, por usuario */
  const claveGuardados = () => { const u = typeof sesion !== 'undefined' && sesion || {}; return 'plan-filtros:' + (u.usuario || u.correo || u.email || u.nombre || u.rol || ''); };
  function listaGuardados() { try { return JSON.parse(leerLS(claveGuardados())) || []; } catch (e) { return []; } }
  function abrirGuardados(ancla) {
    cerrarMenu();
    const l = listaGuardados(), el = document.createElement('div');
    el.className = 'plan-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Filtros guardados');
    el.innerHTML = `<div class="plan-menu-tit">Filtros guardados<button type="button" class="plan-menu-x" aria-label="Cerrar">×</button></div>
      <label class="plan-menu-l">Nombre para lo que ve ahora<input type="text" id="plan-g-n" maxlength="60" autocomplete="off"></label>
      <div class="plan-menu-pie"><button type="button" class="plan-btn plan-btn-pri" data-a="ok">Guardar</button></div>
      ${l.length ? `<ul class="plan-gs">${l.map((x, i) => `<li><button type="button" class="plan-btn plan-btn-mini" data-u="${i}">${h(x.n)}</button><button type="button" class="plan-btn plan-btn-mini" data-b="${i}" aria-label="Borrar ${h(x.n)}">Borrar</button></li>`).join('')}</ul>` : '<p class="plan-menu-nota">Todavía no ha guardado filtros. Quedan en este navegador.</p>'}`;
    S.dom.raiz.appendChild(el);
    const fuera = e => { if (!el.contains(e.target) && !ancla.contains(e.target)) cerrarMenu(); };
    S.menu = { el, fuera, ancla }; setTimeout(() => document.addEventListener('mousedown', fuera, true), 0);
    const r = ancla.getBoundingClientRect(), w = Math.min(320, innerWidth - 16), top = Math.min(r.bottom + 4, innerHeight - 220);
    Object.assign(el.style, { width: w + 'px', left: clamp(r.left, 8, innerWidth - w - 8) + 'px', top: top + 'px', maxHeight: (innerHeight - top - 10) + 'px' });
    const inp = el.querySelector('#plan-g-n');
    const guardarF = () => {
      const n = inp.value.trim(); if (!n) { aviso('Escriba un nombre para guardar el filtro.', 'error'); inp.focus(); return; }
      const f = {}; Object.keys(S.filtros).forEach(k => { const x = S.filtros[k]; f[k] = { vals: x.vals ? [...x.vals] : null, texto: x.texto || '' }; });
      escribirLS(claveGuardados(), JSON.stringify(l.filter(x => x.n !== n).concat({ n, f, b: S.busca, o: S.orden, v: S.vista, s: S.senal })));
      cerrarMenu(); aviso(`Se guardó el filtro «${n}».`, 'ok');
    };
    el.querySelector('.plan-menu-x').onclick = cerrarMenu; el.querySelector('[data-a="ok"]').onclick = guardarF;
    el.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMenu(); } else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); guardarF(); } };
    el.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { l.splice(+b.dataset.b, 1); escribirLS(claveGuardados(), JSON.stringify(l)); abrirGuardados(ancla); }; });
    el.querySelectorAll('[data-u]').forEach(b => { b.onclick = () => {
      const x = l[+b.dataset.u]; S.filtros = {};
      Object.keys(x.f || {}).forEach(k => { if (colT(k)) S.filtros[k] = { vals: x.f[k].vals ? new Set(x.f[k].vals.map(v => planValorHoy(colT(k), v))) : null, texto: x.f[k].texto }; });
      S.busca = x.b || ''; S.dom.busca.value = S.busca; S.orden = x.o && colT(x.o.clave) ? x.o : null; S.senal = SENALES[x.s] ? x.s : '';
      cerrarMenu(); cambiarVista(x.v || 'todas');
    }; });
    inp.focus();
  }
  /* bloque de celdas: ancla = S.act, esquina opuesta = S.sel */
  function rect() { const s = S.sel || S.act, a = S.act; return { a: Math.min(a.r, s.r), b: Math.max(a.r, s.r), c0: Math.min(a.c, s.c), c1: Math.max(a.c, s.c) }; }
  function varias() { return !!S.sel && (S.sel.r !== S.act.r || S.sel.c !== S.act.c); }
  function editableEn(q) { return S.vcols.slice(q.c0, q.c1 + 1).some(c => c.editable); }
  function extender(r, c, mostrar) {
    if (!S.view.length) return;
    S.sel = { r: clamp(r, 0, S.view.length - 1), c: clamp(c, 0, S.vcols.length - 1) };
    if (mostrar) asegurarVisible(S.sel.r, S.sel.c);
    pintarFilas(false); pintarSel(); actualizarDetalle();
  }
  function pintarSel() {
    const F = S.dom.filas; if (!F) return;
    F.querySelectorAll('.sel,.llena').forEach(e => { e.classList.remove('sel', 'llena'); if (!e.classList.contains('act')) e.removeAttribute('aria-selected'); });
    F.querySelectorAll('.plan-asa').forEach(e => e.remove());
    if (!S.view.length) return;
    const q = rect(), v = varias(), fin = Math.max(q.b, S.llena), cel = (r, c) => document.getElementById(`plan-c-${r}-${c}`);
    if (v || fin > q.b) for (let r = Math.max(q.a, S.rango[0]); r <= Math.min(fin, S.rango[1]); r++) for (let c = q.c0; c <= q.c1; c++) {
      const e = cel(r, c); if (e) { e.classList.add(r > q.b ? 'llena' : 'sel'); if (r <= q.b) e.setAttribute('aria-selected', 'true'); } }
    if (editableEn(q)) { const e = cel(q.b, q.c1); if (e) e.insertAdjacentHTML('beforeend', '<span class="plan-asa" aria-hidden="true" title="Arrastre hacia abajo para copiar"></span>'); }
  }
  function celdaEn(x, y) {
    const g = S.dom.grid, b = g.getBoundingClientRect();
    const r = clamp(Math.floor((clamp(y, b.top + S.hh, b.top + g.clientHeight - 1) - b.top - S.hh + g.scrollTop) / S.rh), 0, S.view.length - 1);
    let px = clamp(x, b.left, b.left + g.clientWidth - 1) - b.left; if (px >= izqCol(S.nFijas)) px += g.scrollLeft;
    let c = 0, a = 0; while (c < S.vcols.length - 1 && a + anchoCol(c) <= px) { a += anchoCol(c); c++; }
    return { r, c };
  }
  function arrastrar(modo) {
    let x = 0, y = 0, movio = false;
    const g = S.dom.grid, q0 = rect();
    const paso = () => { const p = celdaEn(x, y), s = S.sel || S.act;
      if (modo === 'sel') { if (p.r !== s.r || p.c !== s.c) extender(p.r, p.c, false); }
      else { const f = Math.max(q0.b, p.r); if (f !== S.llena) { S.llena = f; pintarSel(); } } };
    const fin = () => {
      document.removeEventListener('mousemove', mueve); document.removeEventListener('mouseup', fin); clearInterval(reloj);
      const f = S.llena; S.llena = -1;
      if (modo === 'llenar' && f > q0.b) { llenar(q0.a, q0.b - q0.a + 1, q0.b + 1, f, q0.c0, q0.c1); S.act = { r: q0.a, c: q0.c0 }; extender(f, q0.c1, false); } else pintarSel();
    };
    const mueve = e => { if (!(e.buttons & 1) || !g.isConnected) { fin(); return; } x = e.clientX; y = e.clientY; movio = true; paso(); };
    const reloj = setInterval(() => {
      if (!movio) return; const b = g.getBoundingClientRect();
      const dy = y > b.top + g.clientHeight - 4 ? S.rh : y < b.top + S.hh - 2 ? -S.rh : 0, dx = modo !== 'sel' ? 0 : x > b.left + g.clientWidth - 4 ? 40 : x < b.left + 4 ? -40 : 0;
      if (dx || dy) { g.scrollTop += dy; g.scrollLeft += dx; pintarFilas(false); paso(); }
    }, 50);
    document.addEventListener('mousemove', mueve); document.addEventListener('mouseup', fin);
  }
  function teclasBloque(e, k, ctrl, n, nc, pag) {
    const l = k.toLowerCase();
    if (ctrl && !e.altKey && (l === 'z' || l === 'y')) { if (l === 'y' || e.shiftKey) deshacerPaso('rehacer', 'deshacer'); else deshacerPaso('deshacer', 'rehacer'); return true; }
    if (k === 'Escape') { if (varias()) { S.sel = null; pintarSel(); actualizarDetalle(); return true; } if (S.lado) { cerrarHistorial(); return true; } return false; }
    if (!n) return false;
    if (ctrl && !e.altKey) {
      if (l === 'a') { activar(0, 0, false); extender(n - 1, nc - 1, false); return true; }
      if (l === 'd') { copiarAbajo(false); return true; }
      if (k === 'Enter') { abrirFicha(); return true; }
    }
    if (e.shiftKey && !e.altKey) {
      const s = S.sel || S.act, p = { ArrowDown: [ctrl ? n - 1 : s.r + 1, s.c], ArrowUp: [ctrl ? 0 : s.r - 1, s.c], ArrowRight: [s.r, ctrl ? nc - 1 : s.c + 1], ArrowLeft: [s.r, ctrl ? 0 : s.c - 1],
        Home: [ctrl ? 0 : s.r, 0], End: [ctrl ? n - 1 : s.r, nc - 1], PageDown: [s.r + pag, s.c], PageUp: [s.r - pag, s.c] }[k];
      if (p) { extender(p[0], p[1], true); return true; }
    }
    return false;
  }
  function refrescarTodo() { pintarFilas(true); actualizarBarraCambios(); actualizarRevisar(); actualizarDetalle(); pintarVistas(); }
  function enPaso(fn) { // agrupa los cambios de una acción para deshacerlos juntos; solo cubre lo que no se ha guardado
    S.paso = new Map();
    try { return fn(); } finally {
      const vp = x => (x ? '=' + x.valor : ''), ch = [...S.paso].filter(([k, p]) => vp(p) !== vp(S.pend.get(k))); S.paso = null;
      if (ch.length) { S.deshacer.push(new Map(ch)); if (S.deshacer.length > 50) S.deshacer.shift(); S.rehacer = []; }
    }
  }
  function deshacerPaso(de, a) {
    if (S.guardando) return;
    const m = S[de].pop(); if (!m) { aviso(de === 'deshacer' ? 'No hay cambios sin guardar para deshacer.' : 'No hay nada para rehacer.', 'info'); return; }
    const inv = new Map();
    m.forEach((p, k) => { inv.set(k, S.pend.get(k) || null); S.marcas.delete(k); if (p && S.porDane.has(p.dane)) S.pend.set(k, p); else S.pend.delete(k); });
    S[a].push(inv); refrescarTodo();
  }
  function ponerVarios(lista, verbo) {
    if (S.guardando) { aviso('Espere a que termine de guardar.', 'info'); return; }
    let ok = 0; const malos = [], cuantas = n => `${verbo} ${n} ${n === 1 ? 'celda' : 'celdas'}`;
    enPaso(() => lista.forEach(({ r, c, v }) => { const row = S.view[r], col = S.vcols[c], n = normalizarValor(col, v);
      if (n.e) malos.push(`${row.sede || row.dane_sede} · ${col.titulo}: ${n.e}`); else { const a = efectivo(row, col); if (String(vacio(a) ? '' : a) !== String(vacio(n.v) ? '' : n.v)) ok++; fijarPend(row, col, n.v); } }));
    refrescarTodo();
    if (malos.length) aviso(`${cuantas(ok)}. ${malos.length === 1 ? 'Una celda no se pudo' : malos.length + ' celdas no se pudieron'} cambiar. ${malos.slice(0, 2).join(' | ')}`, ok ? 'info' : 'error');
    else if (ok) aviso(`${cuantas(ok)}. Revise y pulse Guardar.`, 'ok');
    else aviso('Esas celdas ya tenían ese valor: no hubo cambios.', 'info');
  }
  function llenar(ori, nOri, desde, hasta, c0, c1) {
    const l = [];
    for (let r = desde; r <= hasta; r++) for (let c = c0; c <= c1; c++) if (S.vcols[c].editable) l.push({ r, c, v: efectivo(S.view[ori + (r - desde) % nOri], S.vcols[c]) });
    if (l.length) ponerVarios(l, 'Se copió el valor en'); else avisarBloqueo(S.vcols[c0]);
  }
  function copiarAbajo(boton) { // con bloque: la primera fila baja; con una celda: Ctrl+D copia la de arriba y el botón copia a la siguiente
    if (!S.view.length) return;
    const q = rect();
    if (q.b > q.a) llenar(q.a, 1, q.a + 1, q.b, q.c0, q.c1);
    else if (boton) { if (q.a + 1 < S.view.length) { llenar(q.a, 1, q.a + 1, q.a + 1, q.c0, q.c1); activar(q.a + 1, q.c0, true); } }
    else if (q.a > 0) llenar(q.a - 1, 1, q.a, q.a, q.c0, q.c1);
  }
  function vaciarBloque() {
    const q = rect(), l = []; for (let r = q.a; r <= q.b; r++) for (let c = q.c0; c <= q.c1; c++) if (S.vcols[c].editable) l.push({ r, c, v: '' });
    if (l.length) ponerVarios(l, 'Contenido borrado en'); else avisarBloqueo(S.vcols[q.c0]);
  }
  function textoBloque() {
    if (!S.view.length) return null; const q = rect(), f = [];
    for (let r = q.a; r <= q.b; r++) { const l = []; for (let c = q.c0; c <= q.c1; c++) { const t = textoCelda(r, c, true) || ''; l.push(/[\t\n"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t); } f.push(l.join('\t')); }
    return f.join('\n');
  }
  function resumenBloque() {
    const q = rect(), f = S.view.slice(q.a, q.b + 1), nf = f.length, nc = q.c1 - q.c0 + 1, num = x => x.toLocaleString('es-CO');
    const suma = col => { const v = new Set(); // los valores del municipio se repiten en sus sedes: se suman una vez
      return f.reduce((a, r) => { if (col.clave.startsWith('rec_mun_')) { if (v.has(r.municipio)) return a; v.add(r.municipio); } return a + (Number(efectivo(r, col)) || 0); }, 0); }, m = colT('matricula');
    let t = `<b>${num(nf * nc)} celdas</b> · ${num(nf)} ${nf === 1 ? 'sede' : 'sedes'}`; if (m) t += ` · Matrícula: <b>${num(suma(m))}</b>`;
    S.vcols.slice(q.c0, q.c1 + 1).filter(c => c.tipo === 'dinero').forEach(c => { t += ` · ${h(c.titulo)}: <b>${h(texto(c, suma(c)))}</b>`; });
    return t;
  }
  function irCelda(dane, clave, editar) {
    const r = S.view.findIndex(x => String(x.dane_sede) === dane); let c = S.vcols.findIndex(x => x.clave === clave);
    if (r < 0) { aviso('Esa sede no está en la vista actual: quite los filtros para verla.', 'info'); return; }
    if (c < 0) { cambiarVista('todas'); c = S.vcols.findIndex(x => x.clave === clave); if (c < 0) return; }
    activar(r, c, true); S.dom.grid.focus({ preventScroll: true }); if (editar) iniciarEdicion(r, c, null);
  }
  /* ficha de la sede */
  function liHist(x, conCol) {
    const v = k => (vacio(k) ? '<i>(vacío)</i>' : h(k));
    return `<li><div class="plan-hist-f"><time datetime="${h(x.fecha)}">${h(fechaHora(x.fecha))}</time><span class="plan-orig">${h(ORIGENES[x.origen] || x.origen || '')}</span></div>
      <div class="plan-hist-q">${h(x.nombre || '')}${x.usuario ? ` <span>(${h(x.usuario)})</span>` : ''}${x.rol ? ` · <span>${h(x.rol)}</span>` : ''}</div>
      ${conCol || x.columna === '*' ? `<div class="plan-hist-c">${h(x.columna === 'rec_tiene_intervencion' ? PLAN_TIT_INTERV : x.titulo || x.columna)}</div>` : ''}
      <div class="plan-hist-v"><span class="antes">${v(x.valor_anterior)}</span> <span aria-label="cambió a">→</span> <span class="desp">${v(x.valor_nuevo)}</span></div></li>`;
  }
  const FICHA = [
    ['Daño', ['nivel_afectacion', 'rec_nivel_actual', 'modalidad_actual', 'plan_accion', 'clasificacion_atencion']],
    ['Autorización', ['autorizado']],
    ['Estado de la Secretaría', ['x_estado_final', 'x_sec_estado', 'x_sec_f_planeacion', 'x_sec_f_contratacion', 'x_sec_f_ejecucion', 'x_sec_f_terminacion']],
    ['Obra', ['rec_tiene_intervencion', 'rec_quien_interviene', 'rec_estado_obra', 'rec_valor_obra', 'rec_fecha_planeacion', 'rec_fecha_contratacion', 'rec_fecha_ejecucion', 'rec_fecha_terminacion', 'rec_terminacion_estimada', 'rec_fecha_respuesta', 'rec_acuerdo', 'rec_observacion'], 'La alcaldía no ha reportado obra.'],
    ['Donantes y aportes', ['rec_nombre_quien', 'rec_aportes'], 'No hay aportes reportados.'],
    ['Rector', ['rector_nombre', 'rector_celular', 'rector_correo']]];
  function abrirFicha() {
    if (!S.view.length) return;
    S.lado = { tipo: 'ficha' }; const d = S.dom.lado; d.hidden = false; d.innerHTML = ''; d.setAttribute('aria-label', 'Ficha de la sede');
    S.dom.raiz.classList.add('con-lado'); pintarFicha(); fijasConLado(); (enCel() ? d.querySelector('[data-k=x]') || d : S.dom.grid).focus({ preventScroll: true });
  }
  function pintarFicha() {
    const d = S.dom.lado, row = S.view[S.act.r]; if (!row) { d.innerHTML = '<p class="plan-lado-cu">Sin sede para mostrar.</p>'; return; }
    const dane = String(row.dane_sede), sn = senales(row), cu = d.querySelector('.plan-lado-cu'), misma = S.lado.dane === dane, y = misma && cu ? cu.scrollTop : 0;
    const foco = d.contains(document.activeElement) ? document.activeElement.dataset.k : ''; S.lado.dane = dane;
    const sec = FICHA.map(([t, ks, nada]) => {
      let cs = ks.map(colT).filter(Boolean); if (!cs.length) return '';
      if (nada) cs = cs.filter(c => !vacio(efectivo(row, c)));
      return `<section class="plan-fd"><h4>${t}</h4>${cs.length ? '<dl>' + cs.map(c => `<div><dt>${h(c.titulo)}</dt><dd><span>${contenidoCelda(c, efectivo(row, c), sn[c.clave]) || '<i>(vacío)</i>'}</span>${c.editable ? ` <button type="button" class="plan-btn plan-btn-mini" data-k="e:${c.clave}" aria-label="Cambiar ${h(c.titulo)}">Cambiar</button>` : ''}${sn[c.clave] && sn[c.clave].t === 'ojo' ? `<span class="plan-fd-n">${h(sn[c.clave].m)}</span>` : ''}</dd></div>`).join('') + '</dl>' : `<p>${nada}</p>`}</section>`;
    }).join('');
    const hi = S.hist.get(dane);
    const hh = !hi ? '<p role="status">Cargando el historial…</p>' : hi.error ? `<p class="plan-rev-err">${h(hi.error)}</p>` : hi.length ? `<ol class="plan-hist">${hi.slice(0, 8).map(x => liHist(x, true)).join('')}</ol>${hi.length > 8 ? '<button type="button" class="plan-btn plan-btn-mini" data-k="h">Ver todo el historial</button>' : ''}` : '<p>Sin cambios registrados.</p>';
    d.innerHTML = `<div class="plan-lado-cab"><div><h3>${h(row.sede || dane)}</h3><p>${h([row.municipio, row.institucion].filter(Boolean).join(' · '))}<br><span>DANE ${h(dane)}${vacio(row.matricula) ? '' : ' · ' + h(row.matricula) + ' estudiantes'}</span></p></div>
      <button type="button" class="plan-btn plan-btn-mini" data-k="x" aria-label="Cerrar la ficha">Cerrar</button></div>
      <div class="plan-lado-acc"><button type="button" class="plan-btn plan-btn-mini" data-k="a"${S.act.r ? '' : ' disabled'}>Anterior</button> <button type="button" class="plan-btn plan-btn-mini" data-k="s"${S.act.r < S.view.length - 1 ? '' : ' disabled'}>Siguiente</button></div>
      <div class="plan-lado-cu">${sec}<section class="plan-fd"><h4>Historial</h4>${hh}</section></div>`;
    d.querySelector('.plan-lado-cu').scrollTop = y;
    d.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { const [q, cl] = b.dataset.k.split(':');
      if (q === 'x') cerrarHistorial(); else if (q === 'a') mover(-1, 0); else if (q === 's') mover(1, 0); else if (q === 'h') abrirHistorial(S.act.r, S.act.c, true); else { if (enCel()) { cerrarHistorial(); S.dom.caja.scrollIntoView({ block: 'center', behavior: 'instant' }); } irCelda(dane, cl, true); } }; });
    if (foco) { const b = d.querySelector(`[data-k="${foco}"]`); if (b) b.focus({ preventScroll: true }); }
    if (!hi) { clearTimeout(S.tHist); const miS = S; S.tHist = setTimeout(async () => {
      if (S !== miS || !S.lado || S.lado.dane !== dane) return; let r;
      try { r = await backend('historialPlan', { token: token(), dane_sede: dane }); } catch (e) { r = { ok: false, error: (e && e.message) || '' }; }
      if (S !== miS) return; S.hist.set(dane, r && r.ok !== false ? r.cambios || [] : { error: (r && r.error) || 'No se pudo cargar el historial.' });
      if (S.lado && S.lado.tipo === 'ficha' && S.lado.dane === dane) pintarFicha();
    }, 500); }
  }

  /* ───────────── pantalla completa ───────────── */
  function entrarPC() {
    S.pc = true; document.body.classList.add('plan-pc'); S.dom.raiz.classList.add('plan-root-pc');
    S.dom.bPC.textContent = 'Salir de pantalla completa'; S.dom.bPC.setAttribute('aria-pressed', 'true');
    document.addEventListener('keydown', escPC);
    clearInterval(relojPC); relojPC = setInterval(() => { if (!S || !S.dom.raiz || !S.dom.raiz.isConnected || !S.dom.raiz.offsetParent && getComputedStyle(S.dom.raiz).position !== 'fixed') salirPC(); }, 1000);
    setTimeout(() => { if (S.dom.grid) { S.hh = S.dom.enc.offsetHeight; pintarFilas(true); } }, 0);
  }
  function salirPC() {
    document.body.classList.remove('plan-pc'); document.removeEventListener('keydown', escPC); clearInterval(relojPC);
    if (S) { S.pc = false; if (S.dom.raiz) { S.dom.raiz.classList.remove('plan-root-pc'); S.dom.bPC.textContent = 'Pantalla completa'; S.dom.bPC.setAttribute('aria-pressed', 'false'); } }
  }
  function escPC(e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (S && (S.ed || S.menu)) return;
    const dlg = document.getElementById('dlg'); if (dlg && !dlg.classList.contains('oculto')) return;
    if (S && S.lado) { cerrarHistorial(); return; }
    salirPC();
  }

  /* ───────────── exportar a Excel (.xlsx armado aquí, sin librerías) ───────────── */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipStore(archivos) {
    const u8 = new TextEncoder(), ahora = new Date();
    const hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
    const fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
    const locales = [], central = []; let off = 0;
    archivos.forEach(a => {
      const nom = u8.encode(a.nombre), datos = u8.encode(a.texto), crc = crc32(datos), n = datos.length;
      const l = new DataView(new ArrayBuffer(30));
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(10, hora, true); l.setUint16(12, fecha, true);
      l.setUint32(14, crc, true); l.setUint32(18, n, true); l.setUint32(22, n, true); l.setUint16(26, nom.length, true);
      locales.push(new Uint8Array(l.buffer), nom, datos);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, hora, true); c.setUint16(14, fecha, true);
      c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nom.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nom); off += 30 + nom.length + n;
    });
    const tc = central.reduce((s, p) => s + p.length, 0), fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true); fin.setUint32(12, tc, true); fin.setUint32(16, off, true);
    return new Blob(locales.concat(central, [new Uint8Array(fin.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const xe = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const refCol = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const celdaTx = (ref, t, est) => (vacio(t) ? '' : `<c r="${ref}" t="inlineStr"${est ? ` s="${est}"` : ''}><is><t xml:space="preserve">${xe(t)}</t></is></c>`);

  function exportarXlsx(btn) {
    if (!S.cargado || !S.view.length) { aviso('No hay sedes para exportar con los filtros actuales.', 'error'); return; }
    const fin = ocuparBtn(btn, 'Preparando…');
    setTimeout(() => {
      try {
        const v = S.tcols, filas = S.view, nc = v.length, colores = ['gris', 'azul', 'verde', 'ambar'];
        let sd = '<row r="1" ht="32" customHeight="1">' + v.map((c, i) => celdaTx(refCol(i) + '1', c.titulo, 1 + Math.max(0, colores.indexOf(colorDe(c.grupo))))).join('') + '</row>';
        filas.forEach((row, j) => {
          const rn = j + 2; sd += `<row r="${rn}">`;
          v.forEach((c, i) => {
            const val = efectivo(row, c), ref = refCol(i) + rn; if (vacio(val)) return;
            const numerico = (c.tipo === 'numero' || c.tipo === 'dinero') && isFinite(Number(val)) && c.clave !== 'dane_sede';
            sd += numerico ? `<c r="${ref}"${c.tipo === 'dinero' ? ' s="5"' : ''}><v>${Number(val)}</v></c>` : celdaTx(ref, val);
          });
          sd += '</row>';
        });
        const anchos = v.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(8, Math.round(S.anchos[c.clave] / 6.5))}" customWidth="1"/>`).join('');
        const hoja1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${refCol(nc - 1)}${filas.length + 1}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="${Math.min(2, nc)}" ySplit="1" topLeftCell="${refCol(Math.min(2, nc))}2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${anchos}</cols><sheetData>${sd}</sheetData><autoFilter ref="A1:${refCol(nc - 1)}${filas.length + 1}"/></worksheet>`;
        const pend = S.pend.size, desc = descripcionFiltros().map(x => x.t).join(' · ') || 'Sin filtros';
        const crit = [['Documento', 'Tabla del plan de reconstrucción de sedes'], ['Exportado el', new Date().toLocaleString('es-CO')], ['Datos del servidor', S.generado ? fechaHora(S.generado) : ''],
          ['Universo', S.universo], ['Sedes exportadas', `${filas.length} de ${S.rows.length}`], ['Filtros y búsqueda', desc],
          ['Orden', S.orden ? `${(v.find(c => c.clave === S.orden.clave) || {}).titulo} (${S.orden.dir === 'asc' ? 'ascendente' : 'descendente'})` : 'El de la tabla'],
          ['Cambios sin guardar incluidos', String(pend)], ['Nota', 'Los valores monetarios y numéricos van como números; fechas y códigos DANE, como texto.']];
        const hoja2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="90" customWidth="1"/></cols><sheetData>${crit.map((f, i) => `<row r="${i + 1}">${celdaTx('A' + (i + 1), f[0], 6)}${celdaTx('B' + (i + 1), f[1])}</row>`).join('')}</sheetData></worksheet>`;
        const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
        const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${FILLS_XLSX.map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${[2, 3, 4, 5].map(f => `<xf numFmtId="0" fontId="1" fillId="${f}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
        const blob = zipStore([
          { nombre: '[Content_Types].xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
          { nombre: '_rels/.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNs}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
          { nombre: 'xl/workbook.xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${relNs}"><sheets><sheet name="Plan" sheetId="1" r:id="rId1"/><sheet name="Criterio" sheetId="2" r:id="rId2"/></sheets></workbook>` },
          { nombre: 'xl/_rels/workbook.xml.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNs}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relNs}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${relNs}/styles" Target="styles.xml"/></Relationships>` },
          { nombre: 'xl/styles.xml', texto: estilos }, { nombre: 'xl/worksheets/sheet1.xml', texto: hoja1 }, { nombre: 'xl/worksheets/sheet2.xml', texto: hoja2 },
        ]);
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = `plan_reconstruccion_${hoyISO()}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        aviso(`Se exportaron ${filas.length} sedes${pend ? ` (incluye ${pend} cambios sin guardar)` : ''}. La hoja «Criterio» dice qué filtros se aplicaron.`, 'ok');
      } catch (e) { aviso('No se pudo armar el archivo de Excel: ' + ((e && e.message) || e), 'error'); }
      finally { fin(); }
    }, 30);
  }

  /* La misma hoja «Las 975 sedes» que lee el tablero del jefe: 34 columnas, encabezado en la fila 5. La arma el servidor con lo
     guardado (backend/HojaTablero.gs); aquí solo se vuelve archivo. Es el respaldo de la hoja de Google que se actualiza sola. */
  async function exportarTablero(btn) {
    if (S.pend.size) { aviso('Tiene cambios sin guardar. Guárdelos o deséchelos antes de exportar: este archivo sale con lo guardado.', 'error'); return; }
    const fin = ocuparBtn(btn, 'Preparando…');
    try {
      const r = await backend('hojaTablero', { token: token() });
      if (!r || !r.ok) { aviso((r && r.error) || 'No se pudo preparar el archivo.', 'error'); return; }
      const nc = r.columnas.length, ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships', xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
      const cab = ['LAS 975 SEDES: PRIORIZACIÓN, LOTE 1, ATENDIDAS Y NO INCLUIDAS', 'Exportada de la aplicación de reconstrucción de sedes. Los cambios se hacen en la aplicación.',
        'Fecha de corte: ' + fechaHora(r.generado), 'Universo: sedes oficiales, activas y con matrícula de los 26 municipios no certificados de Caldas (sin Manizales)'];
      let sd = cab.map((t, i) => `<row r="${i + 1}">${celdaTx('A' + (i + 1), t, i ? 0 : 1)}</row>`).join('') + `<row r="5" ht="48" customHeight="1">${r.columnas.map((t, i) => celdaTx(refCol(i) + '5', t, 2)).join('')}</row>`;
      r.filas.forEach((f, j) => {
        const n = j + 6;
        sd += `<row r="${n}">${f.map((v, i) => (r.numericas[i] && v !== '' && isFinite(Number(v)) ? `<c r="${refCol(i) + n}"${r.columnas[i].startsWith('Código') ? ' s="3"' : ''}><v>${Number(v)}</v></c>` : celdaTx(refCol(i) + n, v))).join('')}</row>`;
      });
      const anchos = r.columnas.map((t, i) => `<col min="${i + 1}" max="${i + 1}" width="${r.numericas[i] ? 16 : 26}" customWidth="1"/>`).join(''), tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
      const blob = zipStore([
        { nombre: '[Content_Types].xml', texto: `${xml}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}styles+xml"/></Types>` },
        { nombre: '_rels/.rels', texto: `${xml}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
        { nombre: 'xl/workbook.xml', texto: `${xml}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${xe(r.hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
        { nombre: 'xl/_rels/workbook.xml.rels', texto: `${xml}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>` },
        { nombre: 'xl/styles.xml', texto: `${xml}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF12392B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
        { nombre: 'xl/worksheets/sheet1.xml', texto: `${xml}<worksheet xmlns="${ns}spreadsheetml/2006/main"><dimension ref="A1:${refCol(nc - 1)}${r.filas.length + 5}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos}</cols><sheetData>${sd}</sheetData><autoFilter ref="A5:${refCol(nc - 1)}${r.filas.length + 5}"/></worksheet>` },
      ]);
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = `las_975_sedes_tablero_${hoyISO()}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      aviso(`Se exportó la hoja «${r.hoja}» con ${r.filas.length} sedes. No lleva nombre, celular ni correo de los rectores.`, 'ok');
    } catch (e) { aviso('No se pudo preparar el archivo: ' + ((e && e.message) || e), 'error'); }
    finally { fin(); }
  }

  /* un libro de Excel con una hoja de texto: título fijo y filtros puestos (lo usa el histórico) */
  function libroSimple(nombre, hoja, enc, filas, anchos) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', fin = refCol(enc.length - 1);
    const fila = (f, n, e) => `<row r="${n}">${f.map((v, i) => celdaTx(refCol(i) + n, v, e)).join('')}</row>`;
    const blob = zipStore([
      { nombre: '[Content_Types].xml', texto: `${X}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/></Types>` },
      { nombre: '_rels/.rels', texto: `${X}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { nombre: 'xl/workbook.xml', texto: `${X}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${xe(hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
      { nombre: 'xl/_rels/workbook.xml.rels', texto: `${X}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>` },
      { nombre: 'xl/styles.xml', texto: `${X}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E6B45"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>` },
      { nombre: 'xl/worksheets/sheet1.xml', texto: `${X}<worksheet xmlns="${ns}spreadsheetml/2006/main"><dimension ref="A1:${fin}${filas.length + 1}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${fila(enc, 1, 1)}${filas.map((f, i) => fila(f, i + 2)).join('')}</sheetData><autoFilter ref="A1:${fin}${filas.length + 1}"/></worksheet>` }
    ]);
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    return blob;
  }

  return { pintar, hayCambios, libroSimple, salirPC: () => { if (S) salirPC(); else document.body.classList.remove('plan-pc'); }, _estado: () => S };
})();

function pintarPlan(contenedor) { planModulo.pintar(contenedor); }
function planHayCambios() { return planModulo.hayCambios(); }
function planSalirPantallaCompleta() { planModulo.salirPC(); }
function planLibroSimple(...a) { return planModulo.libroSimple(...a); }
