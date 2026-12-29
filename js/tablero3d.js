/* app/js/tablero3d.js — Tablero del Secretario (D-62, plan del 2026-11-30 §5.4).
   Script clásico: comparte el ámbito global con los demás; el orden de carga está en index.html y las reglas en app/README.md.
   Todos los nombres globales llevan el prefijo tab3d.

   Qué es: la «verdad a tiempo real» del plan de reconstrucción en una sola pantalla: cifras grandes, muro de sedes, relieve de Caldas
   con una torre por municipio (mapa_bloques.js), quién reconstruye, cuándo se termina y filtros que cambian todo a la vez (D-78). Lo ven todos los roles: la acción `tableroPlan` trae una fila por sede SIN datos personales y aquí se
   agrega en el navegador (contrato en el comentario inicial de simulador.js).

   Funciones públicas:
     pintarTablero3D(contenedor)  pinta el tablero dentro de `contenedor` (idempotente: si ya está pintado solo asegura el reloj).
     detenerTablero3D()           para el reloj de 60 s y suelta el mapa; la navegación la llama al salir de la pantalla.

   Reloj: cada 60 s vuelve a pedir tableroPlan mientras el contenedor esté a la vista y la pestaña visible; tras un error espera
   1 minuto. Dice «Actualizado hace N s». Con «reducir movimiento» no hay animaciones. */

  const TAB3D_REFRESCO_MS = 60 * 1000;
  const TAB3D_CLAVE_TEMA = 'rs_tablero_tema';
  const TAB3D_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const TAB3D_ESTADOS = [
    { k: 'Planeación', c: 'pla' }, { k: 'Contratación', c: 'con' }, { k: 'Ejecución', c: 'eje' }, { k: 'Terminada', c: 'ter' },
    { k: 'Sin intervención', c: 'sin' }, { k: 'Sin respuesta', c: 'snr' } ];
  const TAB3D_ETAPAS = {
    sin_empezar: { t: 'Sin empezar', o: '#EC7A93', l: '#E0587A' }, respondiendo: { t: 'Respondiendo', o: '#F5B84A', l: '#EDA21B' },
    falta_cargar: { t: 'Falta firmar y cargar', o: '#3FD0C0', l: '#1FA899' }, cargada: { t: 'Certificado cargado', o: '#3FBF7F', l: '#1E9B5B' },
    desactualizada: { t: 'Cargado y desactualizado', o: '#F28A4B', l: '#EA580C' } };
  // Colores de los ladrillos del mapa: los del muro, un poco más claros porque van sobre el relieve verde.
  const TAB3D_LADRILLO = { Terminada: '#35C97C', 'Ejecución': '#8C84FF', 'Contratación': '#3FA9F0', 'Planeación': '#FFB31F', 'Sin estado': '#5B9BE0', 'Sin intervención': '#CDD3C8', 'Sin respuesta': '#8FA096' };
  const TAB3D_FILTROS = [
    { k: 'municipio', t: 'Municipio', v: f => f.municipio },
    { k: 'nivel', t: 'Nivel de afectación', v: f => f.nivel },
    { k: 'plan', t: 'Plan de acción', v: f => f.plan_accion },
    { k: 'estado', t: 'Estado de la obra', v: f => f._est },
    { k: 'zona', t: 'Zona', v: f => f.zona } ];
  /* Fase 4.3 (2026-12-09): cada cifra grande es un «foco»: cambia el color y la cantidad del mapa y la lista de sedes. */
  const TAB3D_FOCOS = {
    interv: { t: 'con obra', lista: f => f._si },
    valor: { t: 'con valor reportado', lista: f => f._val > 0 },
    term: { t: 'terminadas', lista: f => f._est === 'Terminada' },
    porat: { t: 'sin obra reportada (nivel 1 a 4)', lista: f => f._niv >= 1 && f._niv <= 4 && !f._si },
    c2: { t: 'ya respondidas en el corte 2', lista: f => !!f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2' } };
  const TAB3D_ORDEN_FOCOS = ['interv', 'term', 'porat', 'valor', 'c2'];
  /* 2026-12-17 (pedido del usuario): modo VISITANTE (publico.js, #publico). Pide `tableroPublico` sin sesión y no muestra valores,
     quién aporta, fechas ni códigos DANE: el servidor tampoco los manda. Solo quedan los filtros de municipio, nivel y estado. */
  let tab3dPublico = false;
  function tab3dModoPublico(on){ tab3dPublico = !!on; }
  const tab3dFiltrosVer = () => tab3dPublico ? TAB3D_FILTROS.filter(d => ['municipio', 'nivel', 'estado'].includes(d.k)) : TAB3D_FILTROS;
  const tab3dFocosVer = () => tab3dPublico ? TAB3D_ORDEN_FOCOS.filter(k => k !== 'valor') : TAB3D_ORDEN_FOCOS;

  let tab3dRaiz = null, tab3dCont = null, tab3dFilas = [], tab3dMunis = [], tab3dMeta = {}, tab3dFirma = '';
  let tab3dMapa = null, tab3dDatosMapa = null, tab3dCargandoMapa = null, tab3dSinMapa = false;
  let tab3dSel = {}, tab3dAbiertos = new Set(), tab3dMunisTodos = false, tab3dListaVer = false;
  let tab3dUlt = 0, tab3dPausa = 0, tab3dCargando = false, tab3dReloj = null, tab3dErrorTx = '', tab3dMuniAbierto = '', tab3dIE = '';
  let tab3dAggMapa = {}, tab3dRowsF = [], tab3dNombres = {}, tab3dPrimera = true;
  let tab3dEscuchas = [], tab3dRO = null;
  let tab3dFoco = '', tab3dProy = null, tab3dListaTodas = false, tab3dCopiF = null;
  // Alcalde: totales por municipio de los OTROS municipios (el servidor no manda su detalle por sede). Internos: [].
  let tab3dAgregados = [], tab3dGTot = null;
  // D-83: alcalde: sedes de los OTROS municipios con solo los campos públicos (sin pesos). Sirven para el panel y la lista, no para las cifras.
  let tab3dPublicas = [];

  /* ─── utilidades ─── */
  const tab3dNorm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  const tab3dQ = id => document.getElementById('tab3d-' + id);
  const tab3dQuieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const tab3dTema = () => (tab3dRaiz && tab3dRaiz.getAttribute('data-tema')) === 'claro' ? 'claro' : 'oscuro';
  const tab3dEnt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const tab3dPct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const tab3dMoneda = n => '$ ' + tab3dEnt(n);
  const tab3dMillones = n => { n = Number(n) || 0; return n >= 1e6 ? '$' + tab3dEnt(n / 1e6) + ' M' : '$' + tab3dEnt(n); };
  const tab3dTitulo = s => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los)\b(?!$)/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase());
  const tab3dNombreMuni = s => tab3dNombres[tab3dNorm(s)] || tab3dTitulo(s);
  const tab3dNivelNum = s => { const m = /(\d)/.exec(String(s || '')); return m ? Number(m[1]) : 0; };
  const tab3dEsSi = v => v === true || /^s[ií]$/i.test(String(v || '').trim());
  const tab3dEsNo = v => v === false || /^no$/i.test(String(v || '').trim());
  function tab3dFechaMes(s){ const m = /^(\d{4})-(\d{2})/.exec(String(s || '')); return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null; }
  function tab3dGuardarTema(){ try { localStorage.removeItem(TAB3D_CLAVE_TEMA); } catch (e) {} }
  // 2026-12-17 (pedido del usuario): el tablero abre siempre en oscuro; el botón cambia el tema solo mientras se está en la pantalla.
  function tab3dLeerTema(){ return 'oscuro'; }

  /* ─── datos: preparación, filtros y agregados ─── */
  function tab3dPrepararFilas(filas){
    return (filas || []).map(f => {
      const si = tab3dEsSi(f.tiene_intervencion), no = tab3dEsNo(f.tiene_intervencion);
      const est = si ? (TAB3D_ESTADOS.slice(0, 4).some(e => e.k === f.estado) ? f.estado : 'Sin estado') : no ? 'Sin intervención' : 'Sin respuesta';
      return Object.assign({}, f, { _m: tab3dNorm(f.municipio), _si: si, _est: est, _niv: tab3dNivelNum(f.nivel),
        _val: Number(f.valor) > 0 ? Number(f.valor) : 0, _mat: Number(f.matricula) || 0 });
    });
  }
  const tab3dValorFiltro = (def, f) => { const v = def.v(f); return v == null || v === '' ? '(sin dato)' : String(v); };
  function tab3dFiltrar(omitir, base){
    return (base || tab3dFilas).filter(f => TAB3D_FILTROS.every(d => {
      if (d.k === omitir) return true;
      const s = tab3dSel[d.k]; return !s || !s.size || s.has(tab3dValorFiltro(d, f));
    }));
  }
  const tab3dHayFiltros = () => TAB3D_FILTROS.some(d => tab3dSel[d.k] && tab3dSel[d.k].size);
  function tab3dAgregar(filas){
    const g = { n: 0, si: 0, no: 0, snr: 0, valor: 0, nValor: 0, term: 0, niv12: 0, niv14: 0, porAtender: 0, matAfect: 0, c2: 0, atendidas: 0, inspeccion: 0, fuera: 0, matFuera: 0, pres: 0, conPres: 0, estados: {}, quien: {}, cambios: {} };
    filas.forEach(f => {
      g.n++; if (f._si) g.si++; else if (f._est === 'Sin intervención') g.no++; else g.snr++;
      if (f._val){ g.valor += f._val; g.nValor++; }
      if (f._est === 'Terminada') g.term++;
      if (f._niv >= 1 && f._niv <= 2) g.niv12++;
      if (f._niv >= 1 && f._niv <= 4){ g.niv14++; g.matAfect += f._mat; if (!f._si) g.porAtender++; }
      if (f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2') g.c2++;
      // Las mismas definiciones del tablero del jefe (2026-12-18)
      if (/^(CON INTERVENCI|INTERVENIDAS|RECONSTRUCCI)/.test(f.plan_accion || '')) g.atendidas++; else if (/^(REALIZAR INSPECCI|PLAN DE ACCI)/.test(f.plan_accion || '')) g.inspeccion++;
      if (f.modalidad && !/^Presencial 100/.test(f.modalidad)){ g.fuera++; g.matFuera += f._mat; }
      if (f.presupuesto_gob != null){ g.conPres++; g.pres += Number(f.presupuesto_gob) || 0; }
      g.estados[f._est] = (g.estados[f._est] || 0) + 1;
      if (f._si && !f.sec){ const q = f.quien || 'Sin dato'; g.quien[q] = (g.quien[q] || 0) + 1; }
      const c = f.cambio_c1_c2 || 'sin_respuesta_c2'; g.cambios[c] = (g.cambios[c] || 0) + 1;
    });
    return g;
  }
  // Los totales del servidor (otros municipios, vista del alcalde) no se pueden filtrar por nivel, plan, estado ni zona: solo
  // cuentan mientras no haya filtros de esos tipos. El filtro de municipio sí los incluye o excluye.
  const tab3dFiltrosNoMuni = () => TAB3D_FILTROS.some(d => d.k !== 'municipio' && tab3dSel[d.k] && tab3dSel[d.k].size);
  function tab3dAggsActivos(sinFiltroMuni){
    if (!tab3dAgregados.length || tab3dFiltrosNoMuni()) return [];
    const s = tab3dSel.municipio;
    return tab3dAgregados.filter(a => sinFiltroMuni || !s || !s.size || [...s].some(v => tab3dNorm(v) === tab3dNorm(a.municipio)));
  }
  const TAB3D_SUMAS = ['n', 'si', 'no', 'snr', 'valor', 'nValor', 'term', 'niv12', 'niv14', 'porAtender', 'matAfect', 'c2', 'atendidas', 'inspeccion', 'fuera', 'matFuera'];
  function tab3dSumarG(g, aggs){
    const out = Object.assign({}, g, { estados: Object.assign({}, g.estados), quien: Object.assign({}, g.quien), cambios: Object.assign({}, g.cambios) });
    aggs.forEach(a => {
      TAB3D_SUMAS.forEach(k => { out[k] += Number(a[k]) || 0; });
      ['estados', 'quien', 'cambios'].forEach(d => Object.keys(a[d] || {}).forEach(k => { out[d][k] = (out[d][k] || 0) + a[d][k]; }));
    });
    return out;
  }
  function tab3dAgregarPorMuni(filas, sinFiltroMuni){
    const por = {}; filas.forEach(f => { (por[f._m] = por[f._m] || []).push(f); });
    const out = {}; Object.keys(por).forEach(k => { out[k] = tab3dAgregar(por[k]); out[k].nombre = tab3dNombreMuni(por[k][0].municipio); });
    tab3dAggsActivos(!!sinFiltroMuni).forEach(a => {
      const k = tab3dNorm(a.municipio);
      if (!out[k]){ out[k] = tab3dSumarG(tab3dAgregar([]), [a]); out[k].nombre = tab3dNombreMuni(a.municipio); }
    });
    return out;
  }
  /* ─── carga y reloj ─── */
  async function tab3dCargar(manual){
    if (tab3dCargando || (!sesion && !tab3dPublico)) return;
    tab3dCargando = true; tab3dPintarEdad();
    let ok = false;
    try {
      const r = tab3dPublico ? await backend('tableroPublico', {}) : await backend('tableroPlan', { token: sesion.token });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Sin respuesta del servidor.');
      const firma = JSON.stringify([r.filas, r.agregados, r.publicas, r.municipios, r.universo]);
      tab3dAgregados = r.agregados || [];
      const cambio = firma !== tab3dFirma; tab3dFirma = firma;
      tab3dMeta = { universo: r.universo || '', cierre: r.cierre || '', generado: r.generado || '' };
      tab3dMunis = r.municipios || [];
      if (cambio || !tab3dFilas.length){ tab3dFilas = tab3dPrepararFilas(r.filas); tab3dPublicas = tab3dPrepararFilas(r.publicas); }
      tab3dErrorTx = ''; ok = true; tab3dUlt = Date.now();
      if (tab3dRaiz && tab3dRaiz.isConnected) tab3dRender(tab3dPrimera || manual === true, cambio || tab3dPrimera);
      tab3dPrimera = false;
    } catch (err) {
      tab3dPausa = Date.now() + 60 * 1000; tab3dUlt = Date.now();
      const primeraVez = !tab3dFilas.length;
      tab3dErrorTx = (err && err.message) || 'No se pudo contactar el servidor.';
      if (typeof avisar === 'function' && (manual === true || primeraVez)) avisar('Tablero: ' + tab3dErrorTx, 'error');
      if (tab3dRaiz && tab3dRaiz.isConnected && primeraVez) tab3dRender(false, true);
    } finally {
      tab3dCargando = false; tab3dPintarEdad();
    }
    return ok;
  }
  function tab3dALaVista(){
    return !!tab3dRaiz && tab3dRaiz.isConnected && document.visibilityState === 'visible' && tab3dRaiz.getClientRects().length > 0;
  }
  function tab3dTick(){
    if (!tab3dRaiz || !tab3dRaiz.isConnected){ tab3dParar(); return; }
    tab3dPintarEdad();
    if (!tab3dALaVista()) return;
    const ahora = Date.now();
    if (!tab3dCargando && ahora >= tab3dPausa && ahora - tab3dUlt >= TAB3D_REFRESCO_MS) tab3dCargar(false);
  }
  function tab3dParar(){
    if (tab3dReloj){ clearInterval(tab3dReloj); tab3dReloj = null; }
    tab3dEscuchas.forEach(([t, ev, fn]) => t.removeEventListener(ev, fn)); tab3dEscuchas = [];
  }
  function tab3dEscuchar(t, ev, fn){ t.addEventListener(ev, fn); tab3dEscuchas.push([t, ev, fn]); }
  function tab3dPintarEdad(){
    const el = tab3dQ('edad'); if (!el) return;
    const s = Math.max(0, Math.round((Date.now() - tab3dUlt) / 1000));
    let t = tab3dCargando ? 'Actualizando…' : tab3dUlt ? 'Actualizado hace ' + (s < 120 ? s + ' s' : Math.round(s / 60) + ' min') : 'Cargando…';
    if (tab3dErrorTx && !tab3dCargando) t += ' · no se pudo actualizar, se reintenta en 1 min';
    if (el.textContent !== t) el.textContent = t;
    el.classList.toggle('tab3d-err', !!tab3dErrorTx);
  }
  function detenerTablero3D(){
    tab3dParar(); tab3dEscenaQuitar(); if (tab3dRO){ tab3dRO.disconnect(); tab3dRO = null; }
    clearInterval(tab3dProy); tab3dProy = null;
    if (tab3dRaiz && document.fullscreenElement === tab3dRaiz && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    if (tab3dCopiF && tab3dCopiF.quitar) tab3dCopiF.quitar(); tab3dCopiF = null;
    if (tab3dMapa){ try { tab3dMapa.destruir(); } catch (e) {} tab3dMapa = null; }
    tab3dRaiz = null; tab3dCont = null; tab3dPrimera = true;
  }

  /* ─── armazón (una sola vez) ─── */
  function pintarTablero3D(contenedor){
    if (!contenedor) return;
    if (tab3dRaiz && tab3dCont === contenedor && contenedor.contains(tab3dRaiz)){
      if (!tab3dReloj) tab3dArrancarReloj();
      if (tab3dALaVista() && Date.now() - tab3dUlt > TAB3D_REFRESCO_MS && Date.now() >= tab3dPausa) tab3dCargar(false);
      return;
    }
    detenerTablero3D();
    tab3dCont = contenedor; tab3dFilas = []; tab3dFirma = ''; tab3dSel = {}; tab3dAbiertos = new Set(); tab3dMuniAbierto = ''; tab3dIE = ''; tab3dErrorTx = '';
    tab3dSinMapa = tab3dMunisTodos = tab3dListaVer = false; tab3dFoco = ''; tab3dListaTodas = false;
    contenedor.innerHTML = tab3dArmazon();
    tab3dRaiz = contenedor.querySelector('.tab3d');
    if (typeof copiFigura === 'function') tab3dCopiF = copiFigura(tab3dQ('clave-copi'), { ancho: 64, cara: 'alegria' });
    if (!tab3dCopiF){ const c = tab3dQ('clave-copi'); if (c) c.hidden = true; }
    tab3dRaiz.setAttribute('data-tema', tab3dLeerTema());
    tab3dEnlazar();
    tab3dEscenaPoner();
    if (window.ResizeObserver){ let w0 = 0; tab3dRO = new ResizeObserver(() => { const c = tab3dQ('flujo'), w = c ? c.clientWidth : 0; if (w && w !== w0){ w0 = w; tab3dFlujoDibujar(tab3dGTot, false); } }); tab3dRO.observe(tab3dRaiz); }
    tab3dArrancarReloj();
    tab3dPintarEdad();
    tab3dCargar(false);
  }
  function tab3dArrancarReloj(){
    tab3dReloj = setInterval(tab3dTick, 1000);
    tab3dEscuchar(document, 'visibilitychange', tab3dTick);
    tab3dEscuchar(document, 'keydown', e => { if (e.key !== 'Escape') return; if (tab3dIE) tab3dElegirIE(''); else if (tab3dMuniAbierto) tab3dCerrarPanel(); else if (tab3dEnGrande() && !document.fullscreenElement) tab3dGrande(false); });
    tab3dEscuchar(document, 'fullscreenchange', () => { if (!document.fullscreenElement && tab3dEnGrande()) tab3dGrande(false); });
  }
  const tab3dIcono = {
    sol: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    luna: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' };
  function tab3dArmazon(){
    return `<div class="tab3d" data-tema="oscuro">
  <section class="tab3d-hero" aria-labelledby="tab3d-hero-t"><div class="tab3d-hero-fondo" id="tab3d-hero-fondo" aria-hidden="true"></div>
    <div class="tab3d-hero-cab"><div class="tab3d-hero-tx"><h1 id="tab3d-hero-t">Caldas se <span>reconstruye</span></h1>
        <ul class="tab3d-clave-l" id="tab3d-clave-l" aria-live="polite"></ul></div>
      <div class="tab3d-hero-ac"><span class="tab3d-edad" id="tab3d-edad" role="status" aria-live="off">Cargando…</span>
        <button type="button" class="tab3d-btn" data-k="actualizar" id="tab3d-actualizar">Actualizar</button>
        <button type="button" class="tab3d-btn" data-k="proyectar" id="tab3d-proyectar" aria-pressed="false">Proyectar</button>
        <button type="button" class="tab3d-btn tab3d-btn-i" data-k="tema" id="tab3d-tema" aria-label="Cambiar entre tema oscuro y claro"><span class="tab3d-ic-sol">${tab3dIcono.sol}</span><span class="tab3d-ic-luna">${tab3dIcono.luna}</span><span class="tab3d-tema-t"></span></button></div></div>
    <p class="tab3d-hero-nota"><span class="tab3d-clave-copi" id="tab3d-clave-copi" aria-hidden="true"></span><span id="tab3d-hero-nota"></span></p>
    <div class="tab3d-kpis" id="tab3d-kpis" role="group" aria-label="Cifras principales: toque una para verla en el mapa y en la lista"></div>
  </section>
  ${tab3dPublico ? '' : '<section class="tab3d-card tab3d-plan" id="tab3d-plan" aria-labelledby="tab3d-plan-t"></section>'}
  <section class="tab3d-filtros" aria-label="Segmentadores: filtran todo el tablero a la vez">
    <div class="tab3d-fgrid" id="tab3d-filtros"></div>
    <div class="tab3d-frase-f"><p id="tab3d-frase" class="tab3d-frase" role="status"></p><button type="button" class="tab3d-btn" data-k="quitar" id="tab3d-quitar">Quitar filtros</button></div>
  </section>
  <section class="tab3d-graficas tab3d-dos" id="tab3d-dos" aria-label="Estado de las sedes"></section>
  <section class="tab3d-card tab3d-mapa" aria-labelledby="tab3d-mapa-t">
    <div class="tab3d-mcab"><div><h3 id="tab3d-mapa-t" class="tab3d-h3">Caldas, torre por torre</h3><p class="tab3d-mapa-s" id="tab3d-mapa-s"></p></div>
      <button type="button" class="tab3d-btn tab3d-bgrande" id="tab3d-bgrande" data-k="grande" aria-pressed="false">Pantalla completa</button>
      <div class="tab3d-mfocos" id="tab3d-mfocos" role="group" aria-label="Qué cuenta el mapa">${tab3dFocosVer().map(k => `<button type="button" data-foco="${k}" aria-pressed="false">${TAB3D_MCHIP[k]}</button>`).join('')}</div></div>
    <div class="tab3d-escena" id="tab3d-escena">
      <div class="tab3d-stage" id="tab3d-stage" role="img" aria-label="Relieve de Caldas con una torre por municipio. Las mismas cifras están en la lista de municipios.">
        <div id="tab3d-etq" class="tab3d-etq" aria-hidden="true"></div>
        <button type="button" class="tab3d-btn tab3d-volver" id="tab3d-volver" data-k="volver" hidden>Ver todo Caldas</button>
        <p class="tab3d-mapa-estado" id="tab3d-mapa-estado">Levantando el mapa…</p>
      </div>
      <ul class="tab3d-mley" aria-hidden="true">${TAB3D_MURO.filter(k => k !== 'Sin estado').map(k => `<li><i style="background:${TAB3D_LADRILLO[k]}"></i>${esc(k)}</li>`).join('')}</ul>
      <aside class="tab3d-panel" id="tab3d-panel" aria-label="Municipios"></aside>
    </div>
  </section>
  <section class="tab3d-graficas" id="tab3d-graficas" aria-label="Quién reconstruye y cuándo se termina"></section>
  <section class="tab3d-card tab3d-lista" id="tab3d-lista" aria-labelledby="tab3d-lista-t"></section>
  <footer class="tab3d-pie" id="tab3d-pie"></footer>
</div>`;
  }

  /* ─── eventos ─── */
  function tab3dEnlazar(){
    const r = tab3dRaiz;
    r.addEventListener('click', e => {
      const b = e.target.closest('[data-k],[data-muni],[data-cerrar],[data-solo],[data-opt],[data-foco],[data-ie]'); if (!b || !r.contains(b)) return;
      if (b.dataset.foco !== undefined){ tab3dElegirFoco(b.dataset.foco === tab3dFoco ? '' : b.dataset.foco); return; }
      if (b.dataset.ie !== undefined){ tab3dElegirIE(b.dataset.ie); return; }
      if (b.dataset.cerrar !== undefined){ tab3dCerrarPanel(); return; }
      if (b.dataset.solo !== undefined){ tab3dSoloMuni(b.dataset.solo); return; }
      if (b.dataset.opt !== undefined){ tab3dAlternarOpcion(b.dataset.f, b.dataset.opt); return; }
      if (b.dataset.muni && b.tagName === 'BUTTON'){ tab3dElegirMuni(b.dataset.muni, true); return; }
      const k = b.dataset.k;
      if (k === 'actualizar'){ tab3dCargar(true); }
      else if (k === 'proyectar'){ tab3dProyectar(); }
      else if (k === 'grande'){ tab3dGrande(); }
      else if (k === 'lista-todas'){ tab3dListaTodas = true; tab3dPintarLista(); }
      else if (k === 'tema'){ const t = tab3dTema() === 'oscuro' ? 'claro' : 'oscuro'; r.setAttribute('data-tema', t); tab3dGuardarTema(t); tab3dPintarTemaBoton(); }
      else if (k === 'quitar'){ tab3dSel = {}; tab3dRender(true, true); }
      else if (k === 'volver'){ if (tab3dMuniAbierto) tab3dCerrarPanel(); else if (tab3dMapa) tab3dMapa.general(); tab3dQ('volver').hidden = true; }
      else if (k === 'munis-todos'){ tab3dMunisTodos = true; tab3dPintarMunis(); }
      else if (k === 'ver-lista'){ tab3dListaVer = true; tab3dPintarLista(); tab3dAnimarLista(); tab3dQ('lista').scrollIntoView({ block: 'start', behavior: tab3dQuieto() ? 'auto' : 'smooth' }); }
      else if (k === 'ocultar-lista'){ tab3dListaVer = false; tab3dPintarLista(); }
    });
    // Pasar por un municipio de la lista lo levanta en el mapa.
    r.addEventListener('pointerover', e => { const b = e.target.closest('.tab3d-mfila'); if (b && tab3dMapa && !tab3dMuniAbierto) tab3dMapa.encima(b.dataset.muni); });
    r.addEventListener('pointerout', e => { if (tab3dMapa && e.target.closest('.tab3d-mfila') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tab3d-mfila'))) tab3dMapa.encima(''); });
    r.addEventListener('toggle', e => {
      const d = e.target; if (!d.dataset || !d.dataset.det) return;
      if (d.open) tab3dAbiertos.add(d.dataset.det); else tab3dAbiertos.delete(d.dataset.det);
      // Los segmentadores se despliegan encima de la página: solo uno a la vez.
      if (d.open && d.matches('.tab3d-fd')) r.querySelectorAll('.tab3d-fd[open]').forEach(x => { if (x !== d) x.open = false; });
    }, true);
    r.addEventListener('keydown', e => {
      const d = e.key === 'Escape' && e.target.closest('.tab3d-fd[open]'); if (!d) return;
      e.stopPropagation(); d.open = false; d.querySelector('summary').focus();
    });
    tab3dEscuchar(document, 'fullscreenchange', () => { if (!document.fullscreenElement && tab3dRaiz && tab3dRaiz.classList.contains('tab3d-proy')) tab3dProyectar(false); });
    tab3dEscuchar(document, 'keydown', e => { if (e.key === 'Escape' && !document.fullscreenElement && tab3dRaiz && tab3dRaiz.classList.contains('tab3d-proy')) tab3dProyectar(false); });
    tab3dEscuchar(document, 'pointerdown', e => { if (!e.target.closest('.tab3d-fd')) r.querySelectorAll('.tab3d-fd[open]').forEach(d => { d.open = false; }); });
    // Tooltip de las gráficas: sale del atributo data-tip, con el mouse o el foco.
    const tip = () => tab3dQ('gtip');
    const mostrar = (el, x, y) => {
      let t = tip(); if (!t){ t = document.createElement('div'); t.id = 'tab3d-gtip'; t.className = 'tab3d-gtip'; t.setAttribute('role', 'tooltip'); r.appendChild(t); }
      t.textContent = el.dataset.tip; t.style.opacity = 1;
      const w = r.getBoundingClientRect(), tw = t.offsetWidth;
      let l = x - w.left + 12; if (l + tw > w.width - 8) l = Math.max(8, x - w.left - tw - 12);
      t.style.left = l + 'px'; t.style.top = (y - w.top + 14) + 'px';
    };
    r.addEventListener('pointermove', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) mostrar(el, e.clientX, e.clientY); else if (tip()) tip().style.opacity = 0; });
    r.addEventListener('pointerleave', () => { if (tip()) tip().style.opacity = 0; });
    r.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el){ const b = el.getBoundingClientRect(); mostrar(el, b.left + b.width / 2, b.top + b.height / 2); } });
    r.addEventListener('focusout', () => { if (tip()) tip().style.opacity = 0; });
  }

  /* ─── render ─── */
  function tab3dRender(animar, datosNuevos){
    if (!tab3dRaiz) return;
    const foco = document.activeElement && tab3dRaiz.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') || (document.activeElement.dataset && document.activeElement.dataset.f ? 'o:' + document.activeElement.dataset.f + ':' + document.activeElement.dataset.opt : '') : '';
    const quieto = tab3dQuieto();
    tab3dRaiz.classList.toggle('tab3d-anima', !!animar && !quieto);
    tab3dRowsF = tab3dFiltrar();
    tab3dGTot = tab3dSumarG(tab3dAgregar(tab3dRowsF), tab3dAggsActivos(false));
    tab3dAggMapa = tab3dAgregarPorMuni(tab3dFiltrar('municipio'), true);
    if (datosNuevos || !Object.keys(tab3dNombres).length) tab3dActualizarNombres();
    tab3dPintarFiltros();
    tab3dPintarKpis(!!animar && !quieto); tab3dPintarPlan();
    tab3dEscenaAvance(tab3dGTot);
    tab3dPintarClave();
    tab3dPintarLista();
    tab3dQ('dos').innerHTML = tab3dMuro(tab3dGTot, tab3dRowsF, tab3dAggsActivos(false)) + tab3dFlujo(tab3dGTot);
    tab3dFlujoDibujar(tab3dGTot, !!animar && !quieto);
    tab3dPintarGraficas();
    tab3dPintarPie();
    tab3dPintarTemaBoton();
    tab3dPintarMapa();
    if (animar) tab3dAnimarLista();
    if (foco){
      const el = tab3dRaiz.querySelector('[data-k="' + foco.replace(/"/g, '') + '"]') || (foco.startsWith('o:') ? tab3dRaiz.querySelector(`[data-f="${foco.split(':')[1]}"][data-opt="${(foco.split(':').slice(2).join(':')).replace(/"/g, '\\"')}"]`) : null);
      if (el && el !== document.activeElement) el.focus({ preventScroll: true });
    }
  }
  function tab3dActualizarNombres(){
    tab3dNombres = {};
    if (tab3dDatosMapa) tab3dDatosMapa.forEach(m => { tab3dNombres[tab3dNorm(m)] = m; });
  }
  function tab3dPintarTemaBoton(){
    const t = tab3dTema(), b = tab3dQ('tema'); if (!b) return;
    b.querySelector('.tab3d-tema-t').textContent = t === 'oscuro' ? 'Tema claro' : 'Tema oscuro';
  }

  /* Segmentadores en acordeón: cada uno es un <details> con sus opciones (con conteo según los demás filtros). */
  function tab3dPintarFiltros(){
    const cont = tab3dQ('filtros');
    cont.innerHTML = tab3dFiltrosVer().map(d => {
      const base = tab3dFiltrar(d.k), cuenta = {};
      base.forEach(f => { const v = tab3dValorFiltro(d, f); cuenta[v] = (cuenta[v] || 0) + 1; });
      const sel = tab3dSel[d.k] || new Set();
      if (d.k === 'municipio') tab3dAgregados.forEach(a => { cuenta[a.municipio] = 0; });
      if (d.k === 'municipio') tab3dAggsActivos(true).forEach(a => { cuenta[a.municipio] = a.n; });
      sel.forEach(v => { if (!(v in cuenta)) cuenta[v] = 0; });
      let vals = Object.keys(cuenta);
      if (d.k === 'estado') vals = TAB3D_ESTADOS.map(e => e.k).filter(v => v in cuenta).concat(vals.filter(v => !TAB3D_ESTADOS.some(e => e.k === v)));
      else if (d.k === 'nivel') vals.sort((a, b) => tab3dNivelNum(a) - tab3dNivelNum(b) || a.localeCompare(b, 'es'));
      else vals.sort((a, b) => a.localeCompare(b, 'es'));
      const rot = v => d.k === 'municipio' ? tab3dNombreMuni(v) : v;
      const resumen = sel.size ? (sel.size === 1 ? rot([...sel][0]) : sel.size + ' elegidos') : 'Todos';
      return `<details class="tab3d-fd${sel.size ? ' tab3d-act' : ''}" data-det="${d.k}"${tab3dAbiertos.has(d.k) ? ' open' : ''}>
        <summary><span class="tab3d-fd-t">${esc(d.t)}</span><span class="tab3d-fd-r">${esc(resumen)}</span></summary>
        <div class="tab3d-opts" role="group" aria-label="${esc(d.t)}">${vals.map(v =>
          `<button type="button" class="tab3d-opt" data-f="${d.k}" data-opt="${esc(v)}" aria-pressed="${sel.has(v)}"><span>${esc(rot(v))}</span><b>${tab3dEnt(cuenta[v])}</b></button>`).join('')}</div></details>`;
    }).join('');
    const total = tab3dFilas.length + tab3dAgregados.reduce((a, x) => a + (Number(x.n) || 0), 0), n = tab3dGTot ? tab3dGTot.n : tab3dRowsF.length, hay = tab3dHayFiltros();
    const partes = TAB3D_FILTROS.filter(d => tab3dSel[d.k] && tab3dSel[d.k].size).map(d =>
      d.t + ': ' + [...tab3dSel[d.k]].map(v => d.k === 'municipio' ? tab3dNombreMuni(v) : v).join(', '));
    const soloSu = tab3dAgregados.length && tab3dFiltrosNoMuni() ? ' · Con estos filtros solo se cuentan las sedes de su municipio: de los demás hay únicamente totales.' : '';
    tab3dQ('frase').textContent = !total ? 'Esperando los datos…' : hay ? `Viendo ${tab3dEnt(n)} de ${tab3dEnt(total)} sedes · ${partes.join(' · ')}${soloSu}` : `Viendo las ${tab3dEnt(total)} sedes, sin filtros.`;
    tab3dQ('quitar').disabled = !hay;
  }
  function tab3dAlternarOpcion(f, v){
    const s = tab3dSel[f] = tab3dSel[f] || new Set();
    if (s.has(v)) s.delete(v); else s.add(v);
    tab3dRender(true, false);
  }
  function tab3dSoloMuni(clave){
    const def = TAB3D_FILTROS[0], fila = tab3dFilas.find(f => f._m === clave) || tab3dAgregados.find(a => tab3dNorm(a.municipio) === clave); if (!fila) return;
    const v = tab3dValorFiltro(def, fila), s = tab3dSel.municipio;
    tab3dSel.municipio = s && s.size === 1 && s.has(v) ? new Set() : new Set([v]);
    tab3dRender(true, false);
  }

  /* Avance del plan (2026-12-18): las cifras que muestra el tablero del jefe, con sus mismas definiciones. Salen de la tabla del
     plan. Los totales de otros municipios de un servidor anterior no las traen: entonces no se muestran. */
  function tab3dPintarPlan(){
    const el = tab3dQ('plan'); if (!el) return;
    const g = tab3dGTot, listo = g.n && tab3dAggsActivos(false).every(a => a.atendidas != null); el.hidden = !listo; if (!listo) return;
    const deben = g.atendidas + g.inspeccion;
    const K = [['Atendidas', tab3dEnt(g.atendidas), 'intervenidas o en reconstrucción'], ['Por atender', tab3dEnt(g.inspeccion), 'en el plan de acción'],
      ['Cobertura', deben ? tab3dPct(g.atendidas, deben) + ' %' : '—', `de las ${tab3dEnt(deben)} que necesitan atención`],
      ['En riesgo grave', tab3dEnt(g.niv12), 'sedes de nivel 1 y 2'], ['Fuera de su aula', tab3dEnt(g.fuera), `sedes · ${tab3dEnt(g.matFuera)} estudiantes`]];
    if (g.conPres) K.push(['Presupuesto Gobernación', tab3dMillones(g.pres), 'costo directo de las cuadrillas']);
    el.innerHTML = `<div class="tab3d-plan-c"><h3 class="tab3d-h3" id="tab3d-plan-t">Avance del plan</h3><p>Según la tabla del plan. Las cifras de arriba son lo que reportan las alcaldías.</p></div>
      <dl class="tab3d-plan-k">${K.map(k => `<div><dt>${esc(k[0])}</dt><dd><b>${esc(k[1])}</b><span>${esc(k[2])}</span></dd></div>`).join('')}</dl>`;
  }

  /* Cifras grandes. Cada una dice sobre qué conjunto se cuenta. */
  function tab3dPintarKpis(animar){
    const g = tab3dGTot, n = g.n;
    const { munisF, cargadas } = tab3dCorte2();
    const K = [
      { fo: 'interv', t: 'Sedes con obra', n: g.si, f: tab3dEnt(g.si), s: `de ${tab3dEnt(n)} sedes (${tab3dPct(g.si, n)} %)` },
      { fo: 'term', t: 'Terminadas', n: g.term, f: tab3dEnt(g.term), s: `de ${tab3dEnt(g.si)} sedes con obra` },
      { fo: 'porat', t: 'Sin obra reportada', n: g.porAtender, f: tab3dEnt(g.porAtender), s: `de ${tab3dEnt(g.niv14)} sedes de nivel 1 a 4` },
      { fo: 'valor', t: 'Valor reportado', n: g.valor, f: tab3dMillones(g.valor), tip: tab3dMoneda(g.valor), s: `en ${tab3dEnt(g.nValor)} de ${tab3dEnt(g.si)} sedes con obra`, dinero: true },
      { fo: 'c2', t: 'Alcaldías que certificaron', n: cargadas, f: String(cargadas), s: `de ${munisF.length} · ${tab3dEnt(g.c2)} sedes ya respondidas` } ].filter(k => !(tab3dPublico && k.dinero));
    tab3dQ('kpis').innerHTML = K.map((k, i) => `<button type="button" class="tab3d-kpi" style="--i:${i}" data-foco="${k.fo}" aria-pressed="${tab3dFoco === k.fo}"${k.tip ? ` data-tip="${esc(k.tip)}"` : ''}>
      <span class="tab3d-kpi-t">${esc(k.t)}</span><b class="tab3d-kpi-n${k.dinero ? ' dinero' : ''}" data-a="${k.n}" data-d="${k.dinero ? 1 : 0}">${esc(k.f)}</b><span class="tab3d-kpi-s">${esc(k.s)}</span></button>`).join('');
    if (animar){
      tab3dQ('kpis').querySelectorAll('.tab3d-kpi-n').forEach(el => {
        const fin = Number(el.dataset.a), dinero = el.dataset.d === '1', fmt = v => dinero ? tab3dMillones(v) : tab3dEnt(v), t0 = performance.now(), dur = 700;
        const paso = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(fin * e); if (p < 1) requestAnimationFrame(paso); else el.textContent = fmt(fin); };
        requestAnimationFrame(paso);
      });
    }
  }

  const tab3dCorte2 = () => {
    const munisF = tab3dMunis.filter(m => !tab3dSel.municipio || !tab3dSel.municipio.size || [...tab3dSel.municipio].some(v => tab3dNorm(v) === tab3dNorm(m.municipio)));
    return { munisF, cargadas: munisF.filter(m => m.etapa_corte2 === 'cargada').length };
  };

  /* ─── foco, lo más importante, lista de sedes y modo para proyectar (fase 4.3) ─── */
  function tab3dElegirFoco(k){
    tab3dFoco = TAB3D_FOCOS[k] ? k : '';
    tab3dListaTodas = false;
    tab3dRender(false, false);
    tab3dAnimarLista();
  }
  // La tabla se arma fila por fila al cambiar los filtros o la cifra elegida.
  function tab3dAnimarLista(){ const l = tab3dQ('lista'); if (!l || tab3dQuieto()) return; l.classList.remove('tab3d-arma'); void l.offsetWidth; l.classList.add('tab3d-arma'); }
  const tab3dEtapaHtml = est => { const i = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'].indexOf(est); return `<span class="tab3d-etapa"><span aria-hidden="true">${[0, 1, 2, 3].map(j => `<i class="${j <= i ? 'tab3d-c-' + tab3dClaseEstado(est) : ''}"></i>`).join('')}</span>${esc(est)}</span>`; };
  function tab3dPintarClave(){
    const el = tab3dQ('clave-l'); if (!el || !tab3dGTot) return;
    const g = tab3dGTot, fr = [];
    const ks = Object.keys(tab3dAggMapa).filter(k => !tab3dMuniFiltrado(k) && tab3dAggMapa[k].porAtender > 0).sort((a, b) => tab3dAggMapa[b].porAtender - tab3dAggMapa[a].porAtender);
    if (ks.length) fr.push(`${tab3dAggMapa[ks[0]].nombre} es el municipio con más sedes sin obra reportada: ${tab3dEnt(tab3dAggMapa[ks[0]].porAtender)} de nivel 1 a 4.`);
    else if (g.niv14) fr.push('Todas las sedes de nivel 1 a 4 tienen una intervención reportada.');
    const { munisF, cargadas } = tab3dCorte2(), ci = tab3dMeta.cierre ? new Date(tab3dMeta.cierre) : null;
    if (munisF.length) fr.push(`${cargadas} de ${munisF.length} alcaldías ya cargaron su certificado${ci && ci > new Date() && !ocultarPlazo() ? `, que cierra el ${ci.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}` : ''}.`);
    el.innerHTML = fr.map(t => `<li>${esc(t)}</li>`).join('') || '<li>Esperando los datos…</li>';
  }
  function tab3dPintarLista(){
    const el = tab3dQ('lista'); if (!el) return;
    const k = tab3dFoco || 'interv', F = TAB3D_FOCOS[k], clave = tab3dMuniAbierto;
    let filas = tab3dRowsF.concat(tab3dFiltrar('', tab3dPublicas)).filter(F.lista);
    if (clave) filas = filas.filter(f => f._m === clave);
    filas.sort((a, b) => String(a.municipio).localeCompare(String(b.municipio), 'es') || String(a.sede).localeCompare(String(b.sede), 'es'));
    const ver = tab3dListaTodas ? filas : filas.slice(0, 25), donde = clave ? ` en ${(tab3dAggMapa[clave] && tab3dAggMapa[clave].nombre) || tab3dNombreMuni(clave)}` : '';
    const nota = tab3dPublicas.length ? '<p class="tab3d-nota">De los otros municipios no se muestra el valor reportado.</p>' : '';
    const tit = `${tab3dEnt(filas.length)} ${filas.length === 1 ? 'sede' : 'sedes'} ${F.t}${donde}`;
    if (!tab3dListaVer){ el.innerHTML = `<div class="tab3d-lista-cab"><h3 class="tab3d-h3" id="tab3d-lista-t">${esc(tit)}</h3>${filas.length ? '<button type="button" class="tab3d-btn" data-k="ver-lista">Ver la lista</button>' : ''}</div>`; return; }
    el.innerHTML = `<div class="tab3d-lista-cab"><h3 class="tab3d-h3" id="tab3d-lista-t">${esc(tit)}</h3><button type="button" class="tab3d-btn" data-k="ocultar-lista">Ocultar la lista</button></div>${nota}
      ${filas.length ? `<div class="tab3d-scroll" tabindex="0" role="region" aria-label="Lista de sedes"><table class="tab3d-tabla tab3d-tabla-s"><thead><tr><th scope="col">Sede</th><th scope="col">Municipio</th><th scope="col">Nivel</th><th scope="col">Estado de la obra</th>${tab3dPublico ? '' : '<th scope="col">Valor reportado</th>'}</tr></thead><tbody>
        ${ver.map((f, i) => `<tr style="--i:${Math.min(i, 24)}"><th scope="row">${esc(f.sede || '')}<small>${esc(f.dane_sede || '')}</small></th><td><button type="button" class="tab3d-enlace" data-muni="${esc(f._m)}">${esc(tab3dNombreMuni(f.municipio))}</button></td><td>${f._niv || '—'}</td><td>${tab3dEtapaHtml(f._est)}</td>${tab3dPublico ? '' : `<td>${f._val ? tab3dMillones(f._val) : '—'}</td>`}</tr>`).join('')}</tbody></table></div>
        ${filas.length > ver.length ? `<button type="button" class="tab3d-btn tab3d-lista-mas" data-k="lista-todas">Ver las ${tab3dEnt(filas.length)} sedes</button>` : ''}`
      : '<p class="tab3d-vacio">No hay sedes que mostrar con estos filtros.</p>'}`;
  }
  function tab3dProyectar(on){
    const r = tab3dRaiz; if (!r) return;
    if (on === undefined) on = !r.classList.contains('tab3d-proy');
    r.classList.toggle('tab3d-proy', on);
    const b = tab3dQ('proyectar'); if (b){ b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Salir de proyectar' : 'Proyectar'; }
    clearInterval(tab3dProy); tab3dProy = null;
    if (on){
      if (r.requestFullscreen && !document.fullscreenElement) r.requestFullscreen().catch(() => {});
      if (!tab3dFoco) tab3dElegirFoco('interv');
      // Recorre las cifras cada 15 s, salvo que el equipo pida menos movimiento.
      if (!tab3dQuieto()) tab3dProy = setInterval(() => {
        if (!tab3dRaiz || !tab3dRaiz.isConnected){ clearInterval(tab3dProy); tab3dProy = null; return; }
        tab3dElegirFoco(TAB3D_ORDEN_FOCOS[(TAB3D_ORDEN_FOCOS.indexOf(tab3dFoco) + 1) % TAB3D_ORDEN_FOCOS.length]);
      }, 15000);
      if (typeof avisar === 'function') avisar('Modo para proyectar: las cifras cambian cada 15 segundos. Pulse Esc para salir.', 'info');
    } else if (document.fullscreenElement === r && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }

  /* ─── debajo del mapa: quién reconstruye y cuándo se terminan ─── */
  function tab3dTablaSr(titulo, cab, filas){
    return `<table class="tab3d-sr"><caption>${esc(titulo)}</caption><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
      filas.map(f => `<tr>${f.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('') + '</tbody></table>';
  }
  const tab3dBloques = (n, c, d) => Array.from({ length: n }, (x, i) => `<i class="${c}" style="--d:${d + i * 22}ms"></i>`).join('');
  // Una fila por entidad: un bloque por obra y, a la derecha, lo que ha reportado.
  function tab3dQuien(){
    const g = tab3dGTot, o = {}, fila = t => o[t] = o[t] || { t, n: 0, v: 0 };
    Object.keys(g.quien).forEach(k => { fila(k).n += g.quien[k]; });
    tab3dRowsF.forEach(f => (f.entidades || []).forEach(e => { if (Number(e.v) > 0) fila(e.t || 'Sin dato').v += Number(e.v); }));
    tab3dAggsActivos(false).forEach(a => Object.keys(a.entidades || {}).forEach(k => { fila(k).v += Number(a.entidades[k]) || 0; }));
    const L = Object.values(o).sort((a, b) => b.n - a.n || b.v - a.v), mx = Math.max(1, ...L.map(x => x.n)), cof = L.some(x => /^Cofinanciaci/i.test(x.t)), grande = mx > 40;
    return `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-quien"><h3 class="tab3d-h3" id="tab3d-g-quien">Quién reconstruye</h3>
      <p class="tab3d-mapa-s">${grande ? 'Obras de cada entidad' : 'Cada bloque es una obra'}. A la derecha, el valor que han reportado.</p>
      ${L.length ? `<ul class="tab3d-quien" aria-hidden="true">${L.map((x, i) => `<li data-tip="${esc(`${x.t}: ${x.n} obras${x.v ? ' · ' + tab3dMoneda(x.v) : ''}`)}"><span class="tq-t">${esc(x.t)}</span><span class="tq-v">${x.v ? tab3dMillones(x.v) : ''}</span>
        <span class="tq-b">${grande ? `<i class="tq-larga" style="width:${100 * x.n / mx}%"></i>` : tab3dBloques(x.n, '', i * 60)}<b>${tab3dEnt(x.n)}</b></span></li>`).join('')}</ul>${cof ? '<p class="tab3d-nota">En las obras con varias entidades, cada aporte se suma a la entidad que lo hace.</p>' : ''}` : '<p class="tab3d-vacio">Todavía no hay obras con estos filtros.</p>'}
      ${tab3dTablaSr('Quién reconstruye', ['Entidad', 'Obras', 'Valor reportado'], L.map(x => [x.t, x.n, x.v ? tab3dMoneda(x.v) : 'Sin valor']))}</article>`;
  }
  // Un mes por columna y un bloque por obra que termina. Máximo 12 columnas: lo anterior y lo posterior se agrupan.
  function tab3dCuando(){
    const real = {}, est = {}, sumar = (o, m, k) => { o[m] = (o[m] || 0) + (k || 1); };
    let con = 0;
    tab3dRowsF.forEach(f => { const b = f._si ? tab3dFechaMes(f.f_terminacion) : null; if (b != null){ con++; sumar(f.term_estimada ? est : real, b); } });
    tab3dAggsActivos(false).forEach(a => [[real, 'fin'], [est, 'est']].forEach(([o, k]) => Object.keys((a.crono || {})[k] || {}).forEach(m => { con += a.crono[k][m]; sumar(o, Number(m), a.crono[k][m]); })));
    const ms = Object.keys(real).concat(Object.keys(est)).map(Number), hoy = new Date(), mh = hoy.getFullYear() * 12 + hoy.getMonth(), sin = Math.max(0, tab3dGTot.si - con);
    const cab = `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-cuando"><h3 class="tab3d-h3" id="tab3d-g-cuando">Cuándo se terminan las obras</h3>`;
    if (!ms.length) return cab + '<p class="tab3d-vacio">Todavía no hay fechas de terminación con estos filtros.</p></article>';
    let a = Math.min(...ms, mh), z = Math.max(...ms, mh); if (z - a > 11){ a = Math.max(a, Math.min(mh - 3, z - 11)); z = Math.min(z, a + 11); } while (z - a < 5) z++;
    const col = []; for (let m = a; m <= z; m++) col.push({ m, r: 0, e: 0 });
    ms.filter((m, i) => ms.indexOf(m) === i).forEach(m => { const c = col[Math.max(0, Math.min(col.length - 1, m - a))]; c.r += real[m] || 0; c.e += est[m] || 0; });
    const mx = Math.max(1, ...col.map(c => c.r + c.e)), lisa = mx > 30, alto = Math.min(18, Math.floor(190 / mx) - 2), pila = (n, c, d) => lisa ? (n ? `<i class="${c}" style="height:${Math.max(3, Math.round(190 * n / mx))}px;--d:${d}ms"></i>` : '') : tab3dBloques(n, c, d), antes = ms.some(m => m < a), luego = ms.some(m => m > z);
    const rot = (c, i) => i === 0 && antes ? 'Antes' : i === col.length - 1 && luego ? 'Después' : TAB3D_MESES[c.m % 12], anio = (c, i) => i === 0 || c.m % 12 === 0 ? Math.floor(c.m / 12) : '';
    const tr = col.reduce((s, c) => s + c.r, 0), te = col.reduce((s, c) => s + c.e, 0);
    return cab + `<p class="tab3d-mapa-s">${lisa ? 'Obras que terminan en cada mes.' : 'Cada bloque es una obra, en el mes en que termina.'}</p>
      <div class="tab3d-cuando" style="--ab:${alto}px" aria-hidden="true">${col.map((c, i) => `<div class="tc-m${c.m === mh ? ' tc-hoy' : ''}" data-tip="${esc(`${rot(c, i)} ${Math.floor(c.m / 12)}: ${c.r} terminadas, ${c.e} por terminar`)}"><b>${c.r + c.e || ''}</b>${pila(c.e, 'tc-e', i * 70 + (lisa ? 0 : c.r * 22))}${pila(c.r, 'tc-r', i * 70)}<span>${rot(c, i)}<small>${c.m === mh ? 'Hoy' : anio(c, i)}</small></span></div>`).join('')}</div>
      <ul class="tab3d-leyenda"><li><i class="tab3d-c-ter"></i>Terminada <b>${tab3dEnt(tr)}</b></li><li><i class="tab3d-c-pla"></i>Fecha estimada <b>${tab3dEnt(te)}</b></li>${sin ? `<li><i class="tab3d-c-snr"></i>Sin fecha <b>${tab3dEnt(sin)}</b></li>` : ''}</ul>
      ${tab3dTablaSr('Obras que terminan por mes', ['Mes', 'Terminadas', 'Con fecha estimada'], col.map((c, i) => [rot(c, i) + ' ' + Math.floor(c.m / 12), c.r, c.e]))}</article>`;
  }
  function tab3dPintarGraficas(){ const g = tab3dQ('graficas'); g.hidden = tab3dPublico; g.innerHTML = tab3dPublico ? '' : tab3dQuien() + tab3dCuando(); }

  /* ─── mapa de bloques (mapa_bloques.js) y municipios al lado ─── */
  // Los nombres con tilde salen de los límites del DANE.
  function tab3dMapaDeDatos(){
    if (tab3dDatosMapa || tab3dCargandoMapa) return;
    tab3dCargandoMapa = fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(d => { tab3dDatosMapa = d.munis.map(m => m.name); if (tab3dRaiz && tab3dRaiz.isConnected){ tab3dActualizarNombres(); tab3dRender(false, false); } })
      .catch(() => { tab3dDatosMapa = []; }).finally(() => { tab3dCargandoMapa = null; });
  }
  function tab3dEtapaDe(clave){
    const m = tab3dMunis.find(x => tab3dNorm(x.municipio) === clave); return m ? m.etapa_corte2 : '';
  }
  const tab3dMuniFiltrado = clave => { const s = tab3dSel.municipio; return !!s && s.size > 0 && ![...s].some(v => tab3dNorm(v) === clave); };
  // Lo que cuenta la cifra elegida en un municipio: cuántas, de cuántas y cómo se escribe.
  function tab3dCuenta(d){
    const k = tab3dFoco || 'interv', n = { interv: d.si, term: d.term, porat: d.porAtender, valor: d.valor, c2: d.c2 }[k], de = { interv: d.n, term: d.si, porat: d.niv14, valor: 0, c2: d.n }[k];
    return { n, de, tx: k === 'valor' ? (n ? tab3dMillones(n) : '—') : `${tab3dEnt(n)} <small>de ${tab3dEnt(de)}</small>`, corto: k === 'valor' ? (n ? tab3dMillones(n) : '') : tab3dEnt(n) };
  }
  const TAB3D_MCHIP = { interv: 'Con obra', term: 'Terminadas', porat: 'Sin obra', valor: 'Valor', c2: 'Segundo corte' };
  const TAB3D_MAPA_TX = { interv: 'sedes con obra', term: 'obras terminadas', porat: 'sedes sin obra reportada', valor: 'valor reportado', c2: 'sedes ya respondidas en el segundo corte' };
  // Un ladrillo por sede, con los colores del muro. De los otros municipios (vista del alcalde) solo hay totales.
  function tab3dLadrillos(){
    const por = {}, F = tab3dFoco ? TAB3D_FOCOS[tab3dFoco].lista : null, orden = e => TAB3D_MURO.indexOf(e), obra = e => orden(e) < 5;
    tab3dFiltrar('municipio').concat(tab3dFiltrar('municipio', tab3dPublicas)).forEach(f => { (por[f._m] = por[f._m] || []).push({ e: f._est, on: tab3dIE && f._m === tab3dMuniAbierto ? tab3dIeDe(f) === tab3dIE : !F || F(f) }); });
    tab3dAggsActivos(true).forEach(a => {
      const k = tab3dNorm(a.municipio); if (por[k]) return; const l = por[k] = []; Object.keys(a.estados || {}).forEach(e => { for (let i = 0; i < a.estados[e]; i++) l.push({ e, on: !F }); });
      if (F){ let q = { interv: a.si, term: a.term, porat: a.porAtender, valor: a.nValor, c2: a.c2 }[tab3dFoco] || 0; l.sort((x, y) => orden(x.e) - orden(y.e)).forEach(o => { const va = tab3dFoco === 'term' ? o.e === 'Terminada' : tab3dFoco === 'porat' ? !obra(o.e) : tab3dFoco === 'c2' || obra(o.e); if (va && q > 0){ o.on = true; q--; } }); }
    });
    const out = {};
    Object.keys(por).forEach(k => { const d = tab3dAggMapa[k], c = tab3dCuenta(d), fuera = tab3dMuniFiltrado(k);
      out[k] = { rotulo: fuera ? '' : c.corto, peso: fuera ? 0 : c.n, ladrillos: por[k].sort((x, y) => orden(x.e) - orden(y.e)).map(o => ({ c: TAB3D_LADRILLO[o.e] || TAB3D_LADRILLO['Sin estado'], on: o.on && !fuera })) }; });
    return out;
  }
  function tab3dPintarMapa(){
    tab3dMapaDeDatos();
    const estado = tab3dQ('mapa-estado'), k = tab3dFoco || 'interv';
    tab3dQ('mapa-s').textContent = `Cada torre es un municipio y cada ladrillo, una sede. El número dice ${k === 'valor' ? 'el valor reportado' : 'cuántas ' + TAB3D_MAPA_TX[k].replace('sedes ', 'sedes están ').replace('están con obra', 'tienen obra').replace('obras terminadas', 'obras están terminadas')}.`;
    if (!tab3dMapa && typeof mapaBloques3D === 'function' && !tab3dSinMapa && tab3dFilas.length){
      tab3dMapa = mapaBloques3D(tab3dQ('stage'), { quieta: tab3dQuieto(), etiquetas: tab3dQ('etq'),
        margen: (w, h) => tab3dEnGrande() ? (w >= 900 ? { arr: 96, der: 440, aba: 56 } : { arr: 108, aba: Math.round(h * .5) }) : null,
        alElegir: c => tab3dElegirMuni(c, false), alPasar: c => tab3dMarcarFila(c), alGirar: () => tab3dGirado(true), alListo: () => estado.classList.add('tab3d-oculto'),
        alFallar: () => { tab3dSinMapa = true; tab3dMapa = null; tab3dQ('escena').classList.add('tab3d-sin3d'); } });
    }
    tab3dQ('mfocos').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.foco === (tab3dFoco || 'interv')));
    if (tab3dMapa){ tab3dMapa.datos(tab3dLadrillos()); tab3dMapa.elegir(tab3dMuniAbierto); }
    tab3dPintarMunis();
  }
  function tab3dGirado(si){ const b = tab3dQ('volver'); if (b) b.hidden = !si && !tab3dMuniAbierto; }

  /* Pantalla completa: el mapa ocupa todo y el panel queda encima. Donde el navegador no la permite (iPhone), cubre la página. */
  const tab3dEnGrande = () => !!(tab3dRaiz && tab3dRaiz.querySelector('.tab3d-mapa.tab3d-full'));
  function tab3dGrande(on){
    const s = tab3dRaiz && tab3dRaiz.querySelector('.tab3d-mapa'); if (!s) return;
    if (on === undefined) on = !s.classList.contains('tab3d-full');
    s.classList.toggle('tab3d-full', on); document.documentElement.classList.toggle('tab3d-cubre', on);
    const b = tab3dQ('bgrande'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Salir' : 'Pantalla completa'; b.setAttribute('aria-label', on ? 'Salir de la pantalla completa' : 'Ver el mapa en pantalla completa');
    if (on && s.requestFullscreen) s.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement === s) document.exitFullscreen().catch(() => {});
    if (!on) s.scrollIntoView({ block: 'nearest' });
    b.focus({ preventScroll: true });
  }

  /* Dentro de un municipio: sus instituciones y, en cada una, sus sedes. El servidor solo entrega el detalle que la persona puede ver. */
  const tab3dIeDe = f => String(f.dane_ie || f.institucion || 'sin');
  const tab3dTiraDe = L => tab3dTira({ estados: L.reduce((a, f) => { a[f._est] = (a[f._est] || 0) + 1; return a; }, {}) });
  function tab3dIes(clave){
    const o = {};
    tab3dFiltrar('municipio').concat(tab3dFiltrar('municipio', tab3dPublicas)).filter(f => f._m === clave).forEach(f => { const k = tab3dIeDe(f); (o[k] = o[k] || { k, t: f.institucion || 'Institución sin nombre', sedes: [] }).sedes.push(f); });
    return Object.values(o).sort((a, b) => a.t.localeCompare(b.t, 'es'));
  }
  const tab3dSedes = n => `${tab3dEnt(n)} ${n === 1 ? 'sede' : 'sedes'}`;
  function tab3dPanelIE(clave){
    const ie = tab3dIes(clave).find(x => x.k === tab3dIE), d = tab3dAggMapa[clave], volver = `<button type="button" class="tab3d-btn tab3d-atras" data-ie="">‹ ${esc(d ? d.nombre : tab3dNombreMuni(clave))}</button>`;
    if (!ie) return volver + '<p class="tab3d-vacio">No hay sedes de esta institución con estos filtros.</p>';
    const si = ie.sedes.filter(f => f._si).length, orden = f => TAB3D_MURO.indexOf(f._est);
    return volver + `<h4 class="tab3d-mnom tab3d-ienom">${esc(ie.t)}</h4><p class="tab3d-mgran"><b>${si}</b> de ${tab3dSedes(ie.sedes.length)} con obra</p>${tab3dTiraDe(ie.sedes)}
      <ul class="tab3d-sedes">${ie.sedes.slice().sort((a, b) => orden(a) - orden(b) || String(a.sede).localeCompare(b.sede, 'es')).map(f => { const m = tab3dFechaMes(f.f_terminacion);
        const x = [f._niv ? 'Nivel ' + f._niv : '', f._si ? f.quien : '', f._val ? tab3dMillones(f._val) : '', f._si && m != null ? `${f.term_estimada ? 'Termina' : 'Terminó'} en ${TAB3D_MESES[m % 12].toLowerCase()} de ${Math.floor(m / 12)}` : ''].filter(Boolean);
        return `<li><b>${esc(f.sede || '')}</b><span class="ts-e"><i class="tab3d-c-${tab3dClaseEstado(f._est)}"></i>${esc(f._est)}</span><small>${x.map(esc).join(' · ')}</small></li>`; }).join('')}</ul>`;
  }
  function tab3dElegirIE(k){
    const antes = tab3dIE; tab3dIE = k; if (tab3dMapa) tab3dMapa.datos(tab3dLadrillos());
    tab3dPintarMunis(); const p = tab3dQ('panel'), f = k ? p.querySelector('[data-ie=""]') : [...p.querySelectorAll('[data-ie]')].find(b => b.dataset.ie === antes);
    if (k) p.scrollTop = 0; if (f) f.focus({ preventScroll: !!k });
  }
  function tab3dMarcarFila(c){ tab3dRaiz.querySelectorAll('.tab3d-mfila').forEach(b => b.classList.toggle('sobre', b.dataset.muni === c)); }
  const tab3dTira = d => `<span class="tab3d-tira" aria-hidden="true">${TAB3D_MURO.filter(e => d.estados[e]).map(e => `<i class="tab3d-c-${tab3dClaseEstado(e)}" style="flex:${d.estados[e]} 0 0"></i>`).join('')}</span>`;

  /* Al lado del mapa: la lista de municipios o, si hay uno elegido, su resumen. */
  function tab3dPintarMunis(){
    const p = tab3dQ('panel'); if (!p) return;
    if (tab3dMuniAbierto){ p.innerHTML = tab3dIE ? tab3dPanelIE(tab3dMuniAbierto) : tab3dPanelMuni(tab3dMuniAbierto); tab3dGirado(false); return; }
    const top = p.querySelector('.tab3d-mlista'), y = top ? top.scrollTop : 0, k = tab3dFoco || 'interv';
    const ks = Object.keys(tab3dAggMapa).filter(c => !tab3dMuniFiltrado(c)).sort((a, b) => tab3dCuenta(tab3dAggMapa[b]).n - tab3dCuenta(tab3dAggMapa[a]).n || tab3dAggMapa[a].nombre.localeCompare(tab3dAggMapa[b].nombre, 'es'));
    p.innerHTML = `<h4 class="tab3d-mt">Municipios <span>${esc(TAB3D_MAPA_TX[k])}</span></h4>
      <div class="tab3d-mlista${tab3dMunisTodos ? ' todos' : ''}">${ks.map(c => { const d = tab3dAggMapa[c]; return `<button type="button" class="tab3d-mfila" data-muni="${esc(c)}" data-k="m:${esc(c)}"><b>${esc(d.nombre)}</b><span class="tab3d-mn">${tab3dCuenta(d).tx}</span>${tab3dTira(d)}</button>`; }).join('') || '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}</div>
      ${ks.length > 6 && !tab3dMunisTodos ? `<button type="button" class="tab3d-btn tab3d-mmas" data-k="munis-todos">Ver los ${ks.length} municipios</button>` : ''}`;
    const n = p.querySelector('.tab3d-mlista'); if (n) n.scrollTop = y; tab3dGirado(false);
  }
  function tab3dPanelMuni(clave){
    const d = tab3dAggMapa[clave], nombre = d ? d.nombre : tab3dNombreMuni(clave), info = tab3dMunis.find(x => tab3dNorm(x.municipio) === clave) || {}, e = TAB3D_ETAPAS[info.etapa_corte2];
    const filtrado = TAB3D_FILTROS.some(f => f.k !== 'municipio' && tab3dSel[f.k] && tab3dSel[f.k].size), suyo = tab3dFilas.some(f => f._m === clave) || tab3dPublicas.some(f => f._m === clave);
    const cab = `<button type="button" class="tab3d-btn tab3d-atras" data-cerrar>‹ Todos los municipios</button><h4 class="tab3d-mnom">${esc(nombre)}</h4>`;
    if (!d || !d.n) return cab + `<p class="tab3d-vacio">${clave === 'MANIZALES' ? 'Manizales tiene su propia secretaría de educación: no está en este plan.' : filtrado && tab3dAgregados.some(a => tab3dNorm(a.municipio) === clave) ? 'De este municipio solo hay totales, y no se pueden filtrar por nivel, plan, estado ni zona.' : 'No hay sedes para mostrar' + (filtrado ? ' con estos filtros.' : '.')}</p>`;
    const solo = tab3dSel.municipio && tab3dSel.municipio.size === 1 && [...tab3dSel.municipio].some(v => tab3dNorm(v) === clave);
    const ies = suyo ? tab3dIes(clave) : [];
    return cab + `<p class="tab3d-mgran"><b>${tab3dEnt(d.si)}</b> de ${tab3dEnt(d.n)} sedes con obra</p>${tab3dTira(d)}
      <ul class="tab3d-mest">${TAB3D_MURO.filter(s => d.estados[s]).map(s => `<li><i class="tab3d-c-${tab3dClaseEstado(s)}"></i>${esc(s)}<b>${d.estados[s]}</b></li>`).join('')}</ul>
      ${suyo ? `<h4 class="tab3d-mt">Instituciones educativas <span>${ies.length}</span></h4><div class="tab3d-ies">${ies.map(x => `<button type="button" class="tab3d-mfila" data-ie="${esc(x.k)}"><b>${esc(x.t)}</b><span class="tab3d-mn"><small>${tab3dSedes(x.sedes.length)}</small></span>${tab3dTiraDe(x.sedes)}</button>`).join('')}</div>` : '<p class="tab3d-vacio tab3d-solo">De los otros municipios solo se muestran los totales.</p>'}
      <dl class="tab3d-mdl"><div><dt>Sin obra reportada</dt><dd>${tab3dEnt(d.porAtender)} <small>de ${tab3dEnt(d.niv14)} de nivel 1 a 4</small></dd></div>
        ${tab3dPublico || !tab3dFilas.some(f => f._m === clave) && tab3dPublicas.length ? '' : `<div><dt>Valor reportado</dt><dd title="${esc(tab3dMoneda(d.valor))}">${d.valor ? tab3dMillones(d.valor) : '—'}</dd></div>`}${e ? `<div><dt>Segundo corte</dt><dd>${esc(e.t)}</dd></div>` : ''}</dl>
      <div class="tab3d-mac"><button type="button" class="tab3d-btn" data-solo="${esc(clave)}">${solo ? 'Quitar el filtro' : 'Filtrar todo el tablero'}</button></div>`;
  }
  function tab3dElegirMuni(clave, moverFoco){
    if (!clave){ tab3dCerrarPanel(); return; }
    tab3dIE = ''; tab3dMuniAbierto = clave; if (tab3dMapa) tab3dMapa.datos(tab3dLadrillos()); tab3dPintarMunis(); tab3dQ('panel').scrollTop = 0; tab3dPintarLista(); if (tab3dMapa) tab3dMapa.elegir(clave);
    if (moverFoco){ const b = tab3dQ('panel').querySelector('[data-cerrar]'); if (b) b.focus({ preventScroll: true }); if (innerWidth < 1100 && !tab3dEnGrande()) tab3dQ('escena').scrollIntoView({ block: 'start', behavior: tab3dQuieto() ? 'auto' : 'smooth' }); }
  }
  function tab3dCerrarPanel(){
    if (!tab3dRaiz) return; const antes = tab3dMuniAbierto; tab3dMuniAbierto = ''; if (tab3dIE){ tab3dIE = ''; if (tab3dMapa) tab3dMapa.datos(tab3dLadrillos()); } if (tab3dMapa) tab3dMapa.elegir('');
    if (!antes){ tab3dGirado(false); return; }
    tab3dPintarMunis(); tab3dPintarLista(); const f = tab3dRaiz.querySelector(`.tab3d-mfila[data-muni="${antes}"]`); if (f) f.focus({ preventScroll: true });
  }
  function tab3dPintarPie(){
    const pub = tab3dPublico ? `<p><b>Reportado por las alcaldías y la Secretaría.</b> Corte de los datos: ${esc(tab3dMeta.generado ? new Date(tab3dMeta.generado).toLocaleString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')}; las cifras cambian a medida que se reportan avances.</p>` : '';
    tab3dQ('pie').innerHTML = pub + `<p><b>Universo:</b> ${esc(tab3dMeta.universo || 'Esperando los datos…')}</p>
      <p>Sin obra reportada = sedes de nivel 1 a 4 en las que la alcaldía no reporta intervención y la Secretaría no ha puesto un estado. En las sedes del plan de acción reconstrucción se cuenta el estado que pone la Secretaría.${tab3dPublico ? '' : ' Las cifras de «Avance del plan» salen del plan de acción de cada sede (tabla del plan): no cambian con las respuestas de las alcaldías, sino cuando la Secretaría actualiza el plan.'}${tab3dPublico ? '' : ' Matrícula afectada = matrícula de las sedes de nivel 1 a 4.'} Por cada sede se usa la respuesta vigente: la del corte 2 si ya respondió; si no, la del corte 1. Datos agregados, sin datos personales.${tab3dAgregados.length ? ' De los otros municipios se muestra lo mismo que ve el público: sin valores en pesos.' : ''}${tab3dMeta.cierre && !ocultarPlazo() ? ' El corte 2 cierra el ' + esc(String(tab3dMeta.cierre).slice(0, 10)) + '.' : ''}</p>`;
  }
