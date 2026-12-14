/* app/js/tablero3d.js — Tablero del Secretario (D-62, plan del 2026-11-30 §5.4).
   Script clásico: comparte el ámbito global con los demás; el orden de carga está en index.html y las reglas en app/README.md.
   Todos los nombres globales llevan el prefijo tab3d.

   Qué es: la «verdad a tiempo real» del plan de reconstrucción en una sola pantalla: mapa 3D de Caldas (mapa3d.js) con color por un
   porcentaje y altura (columnas) o círculo por una cantidad, cifras grandes, gráficas planas animadas y segmentadores que
   filtran todo a la vez. Lo ven todos los roles: la acción `tableroPlan` trae una fila por sede SIN datos personales y aquí se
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
  const TAB3D_CAMBIOS = [
    { k: 'igual', t: 'Sin cambios', c: 'sin' }, { k: 'a_si', t: 'Pasó a «Sí hay intervención»', c: 'ter' },
    { k: 'a_no', t: 'Pasó a «No hay intervención»', c: 'pla' }, { k: 'cambio_estado', t: 'Cambió el estado de la obra', c: 'con' },
    { k: 'cambio_quien', t: 'Cambió quién interviene', c: 'eje' }, { k: 'sin_respuesta_c2', t: 'Sin respuesta del corte 2', c: 'snr' } ];
  const TAB3D_ETAPAS = {
    sin_empezar: { t: 'Sin empezar', o: '#EC7A93', l: '#E0587A' }, respondiendo: { t: 'Respondiendo', o: '#F5B84A', l: '#EDA21B' },
    falta_cargar: { t: 'Falta firmar y cargar', o: '#3FD0C0', l: '#1FA899' }, cargada: { t: 'Certificado cargado', o: '#3FBF7F', l: '#1E9B5B' },
    desactualizada: { t: 'Cargado y desactualizado', o: '#F28A4B', l: '#EA580C' } };
  // Rampas de los porcentajes: [valor 0 %, valor 100 %]. Más oscuro = más en el claro; más brillante = más en el oscuro.
  const TAB3D_RAMPAS = {
    interv: { o: ['#1B2D47', '#62A7F0'], l: ['#DFF0E6', '#14603A'] },
    poratender: { o: ['#33242A', '#F0735F'], l: ['#FCE8E4', '#B3372C'] },
    term: { o: ['#17302A', '#3FBF7F'], l: ['#E3F1EA', '#1E7A4C'] },
    niv12: { o: ['#33242A', '#EE7B6F'], l: ['#FCE8E4', '#B3372C'] } };
  const TAB3D_SIN_DATOS = { o: '#364355', l: '#CBD3DC' }, TAB3D_APAGADO = { o: '#222C3B', l: '#E3E8ED' };
  const TAB3D_FILTROS = [
    { k: 'municipio', t: 'Municipio', v: f => f.municipio },
    { k: 'nivel', t: 'Nivel de afectación', v: f => f.nivel },
    { k: 'plan', t: 'Plan de acción', v: f => f.plan_accion },
    { k: 'estado', t: 'Estado de la obra', v: f => f._est },
    { k: 'zona', t: 'Zona', v: f => f.zona } ];
  const TAB3D_COLOR = [{ k: 'interv', t: 'Con intervención' }, { k: 'poratender', t: 'Por atender' }, { k: 'etapa2', t: 'Avance del corte 2' }];
  const TAB3D_CANT = [{ k: 'valor', t: 'Valor de obras' }, { k: 'sedes', t: 'Sedes con intervención' }, { k: 'mat', t: 'Matrícula afectada' }];
  /* Fase 4.3 (2026-12-09): cada cifra grande es un «foco»: cambia el color y la cantidad del mapa y la lista de sedes. */
  const TAB3D_FOCOS = {
    interv: { color: 'interv', cant: 'sedes', t: 'con intervención', lista: f => f._si },
    valor: { color: 'interv', cant: 'valor', t: 'con valor reportado', lista: f => f._val > 0 },
    term: { color: 'term', cant: 'term', t: 'terminadas', lista: f => f._est === 'Terminada' },
    niv12: { color: 'niv12', cant: 'niv12', t: 'en nivel 1 y 2', lista: f => f._niv >= 1 && f._niv <= 2 },
    c2: { color: 'etapa2', cant: 'c2', t: 'ya respondidas en el corte 2', lista: f => !!f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2' } };
  const TAB3D_ORDEN_FOCOS = ['interv', 'valor', 'term', 'niv12', 'c2'];
  const TAB3D_CANT_EXTRA = { term: 'Sedes terminadas', niv12: 'Sedes en nivel 1 y 2', c2: 'Sedes respondidas en el corte 2' };
  const TAB3D_COLOR_TX = { interv: 'el porcentaje de sedes con intervención', poratender: 'el porcentaje de sedes por atender (nivel 1 a 4 sin intervención reportada)',
    etapa2: 'la etapa del corte 2 de cada alcaldía', term: 'el porcentaje de sedes terminadas entre las que tienen intervención', niv12: 'el porcentaje de sedes en nivel 1 y 2' };
  const TAB3D_RAMPA_TX = { interv: 'de las sedes con intervención', poratender: 'de las sedes de nivel 1 a 4 sin intervención', term: 'de las sedes con intervención están terminadas', niv12: 'de las sedes están en nivel 1 y 2' };

  let tab3dRaiz = null, tab3dCont = null, tab3dFilas = [], tab3dMunis = [], tab3dMeta = {}, tab3dFirma = '';
  let tab3dMapa = null, tab3dDatosMapa = null, tab3dCargandoMapa = null, tab3dErrMapa = '';
  let tab3dSel = {}, tab3dAbiertos = new Set(), tab3dColorK = 'interv', tab3dCantK = 'valor', tab3dForma = 'col';
  let tab3dUlt = 0, tab3dPausa = 0, tab3dCargando = false, tab3dReloj = null, tab3dErrorTx = '', tab3dMuniAbierto = '';
  let tab3dAggMapa = {}, tab3dRowsF = [], tab3dNombres = {}, tab3dPrevFoco = null, tab3dPrimera = true;
  let tab3dEscuchas = [];
  let tab3dFoco = '', tab3dProy = null, tab3dListaTodas = false, tab3dCopiF = null;
  // Alcalde: totales por municipio de los OTROS municipios (el servidor no manda su detalle por sede). Internos: [].
  let tab3dAgregados = [], tab3dGTot = null;

  /* ─── utilidades ─── */
  const tab3dNorm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  const tab3dQ = id => document.getElementById('tab3d-' + id);
  const tab3dQuieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const tab3dCelular = () => !!(window.matchMedia && matchMedia('(max-width: 720px)').matches);
  const tab3dTema = () => (tab3dRaiz && tab3dRaiz.getAttribute('data-tema')) === 'claro' ? 'claro' : 'oscuro';
  const tab3dEnt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const tab3dPct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const tab3dMoneda = n => '$ ' + tab3dEnt(n);
  const tab3dMillones = n => { n = Number(n) || 0; return n >= 1e6 ? '$' + tab3dEnt(n / 1e6) + ' M' : '$' + tab3dEnt(n); };
  const tab3dTitulo = s => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los)\b(?!$)/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase());
  const tab3dNombreMuni = s => tab3dNombres[tab3dNorm(s)] || tab3dTitulo(s);
  const tab3dHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const tab3dMezcla = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const tab3dNivelNum = s => { const m = /(\d)/.exec(String(s || '')); return m ? Number(m[1]) : 0; };
  const tab3dEsSi = v => v === true || /^s[ií]$/i.test(String(v || '').trim());
  const tab3dEsNo = v => v === false || /^no$/i.test(String(v || '').trim());
  function tab3dFechaMes(s){ const m = /^(\d{4})-(\d{2})/.exec(String(s || '')); return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null; }
  function tab3dGuardarTema(t){ try { localStorage.setItem(TAB3D_CLAVE_TEMA, t); } catch (e) {} }
  function tab3dLeerTema(){ try { return localStorage.getItem(TAB3D_CLAVE_TEMA) === 'oscuro' ? 'oscuro' : 'claro'; } catch (e) { return 'claro'; } }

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
  function tab3dFiltrar(omitir){
    return tab3dFilas.filter(f => TAB3D_FILTROS.every(d => {
      if (d.k === omitir) return true;
      const s = tab3dSel[d.k]; return !s || !s.size || s.has(tab3dValorFiltro(d, f));
    }));
  }
  const tab3dHayFiltros = () => TAB3D_FILTROS.some(d => tab3dSel[d.k] && tab3dSel[d.k].size);
  function tab3dAgregar(filas){
    const g = { n: 0, si: 0, no: 0, snr: 0, valor: 0, nValor: 0, term: 0, niv12: 0, niv14: 0, porAtender: 0, matAfect: 0, c2: 0, estados: {}, quien: {}, cambios: {} };
    filas.forEach(f => {
      g.n++; if (f._si) g.si++; else if (f._est === 'Sin intervención') g.no++; else g.snr++;
      if (f._val){ g.valor += f._val; g.nValor++; }
      if (f._est === 'Terminada') g.term++;
      if (f._niv >= 1 && f._niv <= 2) g.niv12++;
      if (f._niv >= 1 && f._niv <= 4){ g.niv14++; g.matAfect += f._mat; if (!f._si) g.porAtender++; }
      if (f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2') g.c2++;
      g.estados[f._est] = (g.estados[f._est] || 0) + 1;
      if (f._si){ const q = f.quien || 'Sin dato'; g.quien[q] = (g.quien[q] || 0) + 1; }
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
  const TAB3D_SUMAS = ['n', 'si', 'no', 'snr', 'valor', 'nValor', 'term', 'niv12', 'niv14', 'porAtender', 'matAfect', 'c2'];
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
  const tab3dCantidad = d => !d ? 0 : ({ valor: d.valor, sedes: d.si, mat: d.matAfect, term: d.term, niv12: d.niv12, c2: d.c2 })[tab3dCantK] || 0;
  const tab3dCantidadTxt = (k, v) => k === 'valor' ? tab3dMillones(v) : tab3dEnt(v) + (k === 'mat' ? ' estudiantes' : ' sedes');
  function tab3dPorcentajeColor(d){
    if (!d) return null;
    if (tab3dColorK === 'interv') return d.n ? d.si / d.n : null;
    if (tab3dColorK === 'poratender') return d.niv14 ? d.porAtender / d.niv14 : null;
    if (tab3dColorK === 'term') return d.si ? d.term / d.si : null;
    if (tab3dColorK === 'niv12') return d.n ? d.niv12 / d.n : null;
    return null;
  }

  /* ─── carga y reloj ─── */
  async function tab3dCargar(manual){
    if (tab3dCargando || !sesion) return;
    tab3dCargando = true; tab3dPintarEdad();
    let ok = false;
    try {
      const r = await backend('tableroPlan', { token: sesion.token });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Sin respuesta del servidor.');
      const firma = JSON.stringify([r.filas, r.agregados, r.municipios, r.universo]);
      tab3dAgregados = r.agregados || [];
      const cambio = firma !== tab3dFirma; tab3dFirma = firma;
      tab3dMeta = { universo: r.universo || '', cierre: r.cierre || '', generado: r.generado || '' };
      tab3dMunis = r.municipios || [];
      if (cambio || !tab3dFilas.length){ tab3dFilas = tab3dPrepararFilas(r.filas); }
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
    tab3dParar();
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
      if (tab3dMapa && tab3dALaVista()) tab3dMapa.invalidar();
      if (tab3dALaVista() && Date.now() - tab3dUlt > TAB3D_REFRESCO_MS && Date.now() >= tab3dPausa) tab3dCargar(false);
      return;
    }
    detenerTablero3D();
    tab3dCont = contenedor; tab3dFilas = []; tab3dFirma = ''; tab3dSel = {}; tab3dAbiertos = new Set(); tab3dMuniAbierto = ''; tab3dErrorTx = '';
    tab3dColorK = 'interv'; tab3dCantK = 'valor'; tab3dForma = 'col'; tab3dFoco = ''; tab3dListaTodas = false;
    contenedor.innerHTML = tab3dArmazon();
    tab3dRaiz = contenedor.querySelector('.tab3d');
    if (typeof copiFigura === 'function') tab3dCopiF = copiFigura(tab3dQ('clave-copi'), { ancho: 84, cara: 'alegria' });
    if (!tab3dCopiF){ const c = tab3dQ('clave-copi'); if (c) c.hidden = true; }
    tab3dRaiz.setAttribute('data-tema', tab3dLeerTema());
    tab3dEnlazar();
    tab3dArrancarReloj();
    tab3dPintarEdad();
    tab3dCargar(false);
  }
  function tab3dArrancarReloj(){
    tab3dReloj = setInterval(tab3dTick, 1000);
    tab3dEscuchar(document, 'visibilitychange', tab3dTick);
    tab3dEscuchar(document, 'keydown', e => { if (e.key === 'Escape' && tab3dMuniAbierto){ tab3dCerrarPanel(true); } });
    tab3dEscuchar(document, 'pointerdown', e => {
      if (!tab3dMuniAbierto || !tab3dRaiz) return;
      const t = e.target;
      if (t.closest && (t.closest('#tab3d-panel') || t.closest('#tab3d-stage') || t.closest('[data-muni]') || t.closest('#tab3d-muni'))) return;
      tab3dCerrarPanel(true);
    });
  }
  const tab3dIcono = {
    sol: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    luna: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' };
  function tab3dSeg(id, rotulo, opciones){
    return `<div class="tab3d-seg" role="group" aria-label="${esc(rotulo)}"><span class="tab3d-lbl" aria-hidden="true">${esc(rotulo)}</span>` +
      opciones.map(o => `<button type="button" data-k="${id}:${o.k}" data-${id}="${o.k}" aria-pressed="false">${esc(o.t)}</button>`).join('') + '</div>';
  }
  function tab3dArmazon(){
    return `<div class="tab3d" data-tema="claro">
  ${encabezado({ icono: 'mapa', titulo: 'Tablero de Caldas', sub: 'La reconstrucción de las sedes hoy, sin datos personales. Se actualiza cada minuto.',
    acciones: `<span class="tab3d-edad" id="tab3d-edad" role="status" aria-live="off">Cargando…</span>
      <button type="button" class="tab3d-btn" data-k="actualizar" id="tab3d-actualizar">Actualizar</button>
      <button type="button" class="tab3d-btn" data-k="proyectar" id="tab3d-proyectar" aria-pressed="false">Proyectar</button>
      <button type="button" class="tab3d-btn tab3d-btn-i" data-k="tema" id="tab3d-tema" aria-label="Cambiar entre tema oscuro y claro"><span class="tab3d-ic-sol">${tab3dIcono.sol}</span><span class="tab3d-ic-luna">${tab3dIcono.luna}</span><span class="tab3d-tema-t"></span></button>` })}
  <section class="tab3d-filtros" aria-label="Segmentadores: filtran todo el tablero a la vez">
    <div class="tab3d-fgrid" id="tab3d-filtros"></div>
    <div class="tab3d-frase-f"><p id="tab3d-frase" class="tab3d-frase" role="status"></p><button type="button" class="tab3d-btn" data-k="quitar" id="tab3d-quitar">Quitar filtros</button></div>
  </section>
  <section class="tab3d-card tab3d-clave" aria-labelledby="tab3d-clave-t"><span class="tab3d-clave-copi" id="tab3d-clave-copi"></span>
    <div><h3 class="tab3d-h3" id="tab3d-clave-t">Lo más importante</h3><ul class="tab3d-clave-l" id="tab3d-clave-l" aria-live="polite"></ul></div></section>
  <section class="tab3d-kpis" id="tab3d-kpis" aria-label="Cifras principales: toque una para verla en el mapa y en la lista"></section>
  <section class="tab3d-card tab3d-mapa" aria-labelledby="tab3d-mapa-t">
    <div class="tab3d-mapa-cab"><div><h3 id="tab3d-mapa-t" class="tab3d-h3"></h3></div>
      <div class="tab3d-mapa-op"><label class="tab3d-sel"><span class="tab3d-sr">Municipio</span><select id="tab3d-muni" data-k="muni"></select></label>
      <details class="tab3d-mas"><summary>Vista del mapa</summary><div class="tab3d-mas-c">
      ${tab3dSeg('forma', 'Cantidad como', [{ k: 'col', t: 'Columnas' }, { k: 'circ', t: 'Círculos' }])}
      <div class="tab3d-seg" role="group" aria-label="Vista del mapa"><span class="tab3d-lbl" aria-hidden="true">Vista</span>
        <button type="button" data-k="vista:obl" data-vista="obl" aria-pressed="true">Inclinada</button>
        <button type="button" data-k="vista:sur" data-vista="sur" aria-pressed="false">De frente</button>
        <button type="button" data-k="vista:top" data-vista="top" aria-pressed="false">Desde arriba</button></div>
      <label class="tab3d-incl"><span class="tab3d-lbl">Inclinar</span><input type="range" id="tab3d-incl" data-k="incl" min="12" max="155" value="62" aria-label="Inclinar el mapa"></label></div></details></div></div>
    <div class="tab3d-barra">
      ${tab3dSeg('color', 'Color', TAB3D_COLOR)}
      ${tab3dSeg('cant', 'Cantidad', TAB3D_CANT)}
    </div>
    <div class="tab3d-escena">
      <div class="tab3d-stage" id="tab3d-stage">
        <canvas id="tab3d-cv" role="img" aria-label="Mapa 3D de Caldas. Para recorrerlo con teclado use el selector Municipio; las cifras de cada municipio están en la tabla de abajo."></canvas>
        <div id="tab3d-marc" class="tab3d-capa"></div><div id="tab3d-etq" class="tab3d-capa tab3d-etq"></div>
        <div id="tab3d-tip" class="tab3d-tip" role="tooltip"></div>
        <div class="tab3d-zoom"><button type="button" data-k="zmas" aria-label="Acercar el mapa">+</button><button type="button" data-k="zmenos" aria-label="Alejar el mapa">−</button></div>
        <p class="tab3d-ayuda">Para acercar: Ctrl + rueda del ratón, o los botones + y −</p>
        <p class="tab3d-mapa-estado" id="tab3d-mapa-estado">Cargando el mapa…</p>
      </div>
      <div class="tab3d-fondo" id="tab3d-fondo" hidden></div>
      <aside class="tab3d-panel" id="tab3d-panel" role="dialog" aria-label="Resumen del municipio" hidden></aside>
    </div>
    <p class="tab3d-mapa-s" id="tab3d-mapa-s"></p>
    <div class="tab3d-ley" id="tab3d-ley"></div>
    <details class="tab3d-det"><summary>Ver las cifras del mapa como tabla</summary><div id="tab3d-tabla-mapa" class="tab3d-scroll" tabindex="0" role="region" aria-label="Cifras del mapa por municipio"></div></details>
  </section>
  <section class="tab3d-card tab3d-lista" id="tab3d-lista" aria-labelledby="tab3d-lista-t"></section>
  <section class="tab3d-graficas" id="tab3d-graficas" aria-label="Gráficas"></section>
  <footer class="tab3d-pie" id="tab3d-pie"></footer>
</div>`;
  }

  /* ─── eventos ─── */
  function tab3dEnlazar(){
    const r = tab3dRaiz;
    r.addEventListener('click', e => {
      const b = e.target.closest('[data-k],[data-muni],[data-cerrar],[data-solo],[data-opt],[data-foco]'); if (!b || !r.contains(b)) return;
      if (b.dataset.foco !== undefined){ tab3dElegirFoco(b.dataset.foco === tab3dFoco ? '' : b.dataset.foco); return; }
      if (b.dataset.cerrar !== undefined){ tab3dCerrarPanel(true); return; }
      if (b.dataset.solo !== undefined){ tab3dSoloMuni(b.dataset.solo); return; }
      if (b.dataset.opt !== undefined){ tab3dAlternarOpcion(b.dataset.f, b.dataset.opt); return; }
      if (b.dataset.muni && b.tagName === 'BUTTON'){ tab3dElegirMuni(b.dataset.muni, true); return; }
      const k = b.dataset.k;
      if (k === 'actualizar'){ tab3dCargar(true); }
      else if (k === 'proyectar'){ tab3dProyectar(); }
      else if (k === 'lista-todas'){ tab3dListaTodas = true; tab3dPintarLista(); }
      else if (k === 'tema'){ const t = tab3dTema() === 'oscuro' ? 'claro' : 'oscuro'; r.setAttribute('data-tema', t); tab3dGuardarTema(t); tab3dAplicarTemaMapa(); tab3dRepintarMapa(); tab3dPintarTemaBoton(); tab3dPintarGraficas(); }
      else if (k === 'quitar'){ tab3dSel = {}; tab3dRender(true, true); }
      else if (b.dataset.color){ tab3dColorK = b.dataset.color; tab3dRender(false, false); }
      else if (b.dataset.cant){ tab3dCantK = b.dataset.cant; tab3dRender(false, false); }
      else if (b.dataset.forma){ tab3dForma = b.dataset.forma; tab3dRender(false, false); }
      else if (b.dataset.vista && tab3dMapa){ tab3dMapa.vista(b.dataset.vista); tab3dSincronizarIncl(); tab3dPintarControles(); }
      else if (k === 'zmas' && tab3dMapa) tab3dMapa.acercar(0.8);
      else if (k === 'zmenos' && tab3dMapa) tab3dMapa.acercar(1.25);
    });
    r.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'tab3d-muni') tab3dElegirMuni(t.value, true);
    });
    r.addEventListener('input', e => {
      if (e.target.id === 'tab3d-incl' && tab3dMapa){ tab3dMapa.inclinar(Number(e.target.value) / 100); tab3dPintarControles(); }
    });
    r.addEventListener('toggle', e => {
      const d = e.target; if (!d.dataset || !d.dataset.det) return;
      if (d.open) tab3dAbiertos.add(d.dataset.det); else tab3dAbiertos.delete(d.dataset.det);
      // Los segmentadores se despliegan encima de la página: solo uno a la vez.
      if (d.open && d.matches('.tab3d-fd')) r.querySelectorAll('.tab3d-fd[open]').forEach(x => { if (x !== d) x.open = false; });
    }, true);
    r.addEventListener('keydown', e => {
      const d = e.key === 'Escape' && e.target.closest('.tab3d-fd[open],.tab3d-mas[open]'); if (!d) return;
      e.stopPropagation(); d.open = false; d.querySelector('summary').focus();
    });
    tab3dEscuchar(document, 'fullscreenchange', () => { if (!document.fullscreenElement && tab3dRaiz && tab3dRaiz.classList.contains('tab3d-proy')) tab3dProyectar(false); });
    tab3dEscuchar(document, 'keydown', e => { if (e.key === 'Escape' && !document.fullscreenElement && tab3dRaiz && tab3dRaiz.classList.contains('tab3d-proy')) tab3dProyectar(false); });
    tab3dEscuchar(document, 'pointerdown', e => { if (!e.target.closest('.tab3d-fd,.tab3d-mas')) r.querySelectorAll('.tab3d-fd[open],.tab3d-mas[open]').forEach(d => { d.open = false; }); });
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
    tab3dPintarKpis(!!animar && !quieto);
    tab3dPintarClave();
    tab3dPintarLista();
    tab3dPintarGraficas();
    tab3dPintarMapaCab();
    tab3dPintarSelect();
    tab3dPintarControles();
    tab3dPintarPie();
    tab3dPintarTemaBoton();
    tab3dPintarMapa();
    if (tab3dMuniAbierto) tab3dPintarPanel();
    if (foco){
      const el = tab3dRaiz.querySelector('[data-k="' + foco.replace(/"/g, '') + '"]') || (foco.startsWith('o:') ? tab3dRaiz.querySelector(`[data-f="${foco.split(':')[1]}"][data-opt="${(foco.split(':').slice(2).join(':')).replace(/"/g, '\\"')}"]`) : null);
      if (el && el !== document.activeElement) el.focus({ preventScroll: true });
    }
  }
  function tab3dActualizarNombres(){
    tab3dNombres = {};
    if (tab3dDatosMapa) tab3dDatosMapa.munis.forEach(m => { tab3dNombres[tab3dNorm(m.name)] = m.name; });
  }
  function tab3dPintarTemaBoton(){
    const t = tab3dTema(), b = tab3dQ('tema'); if (!b) return;
    b.querySelector('.tab3d-tema-t').textContent = t === 'oscuro' ? 'Tema claro' : 'Tema oscuro';
  }

  /* Segmentadores en acordeón: cada uno es un <details> con sus opciones (con conteo según los demás filtros). */
  function tab3dPintarFiltros(){
    const cont = tab3dQ('filtros');
    cont.innerHTML = TAB3D_FILTROS.map(d => {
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

  /* Cifras grandes. Cada una dice sobre qué conjunto se cuenta. */
  function tab3dPintarKpis(animar){
    const g = tab3dGTot, n = g.n;
    const { munisF, cargadas } = tab3dCorte2();
    const K = [
      { fo: 'interv', c: 'azul', t: 'Sedes con intervención', n: g.si, f: String(tab3dEnt(g.si)), s: `de ${tab3dEnt(n)} sedes (${tab3dPct(g.si, n)} %)` },
      { fo: 'valor', c: 'oro', t: 'Valor total reportado', n: g.valor, f: tab3dMillones(g.valor), tip: tab3dMoneda(g.valor), s: `en ${tab3dEnt(g.nValor)} de ${tab3dEnt(g.si)} sedes con intervención`, dinero: true },
      { fo: 'term', c: 'verde', t: 'Sedes terminadas', n: g.term, f: String(tab3dEnt(g.term)), s: `de ${tab3dEnt(g.si)} sedes con intervención` },
      { fo: 'niv12', c: 'rojo', t: 'Sedes en nivel 1 y 2', n: g.niv12, f: String(tab3dEnt(g.niv12)), s: `de ${tab3dEnt(n)} sedes (colapso o riesgo inminente)` },
      { fo: 'c2', c: 'teal', t: 'Avance del corte 2', n: cargadas, f: String(cargadas), s: `de ${munisF.length} municipios con certificado cargado · ${tab3dEnt(g.c2)} de ${tab3dEnt(n)} sedes ya respondidas` } ];
    tab3dQ('kpis').innerHTML = K.map((k, i) => `<button type="button" class="tab3d-kpi tab3d-k-${k.c}" style="--i:${i}" data-foco="${k.fo}" aria-pressed="${tab3dFoco === k.fo}"${k.tip ? ` data-tip="${esc(k.tip)}"` : ''}>
      <span class="tab3d-kpi-t">${esc(k.t)}</span><b class="tab3d-kpi-n" data-a="${k.n}" data-d="${k.dinero ? 1 : 0}">${esc(k.f)}</b><span class="tab3d-kpi-s">${esc(k.s)}</span></button>`).join('');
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
    if (tab3dFoco){ tab3dColorK = TAB3D_FOCOS[k].color; tab3dCantK = TAB3D_FOCOS[k].cant; }
    else { tab3dColorK = 'interv'; tab3dCantK = 'valor'; }
    tab3dListaTodas = false;
    tab3dRender(false, false);
  }
  function tab3dPintarClave(){
    const el = tab3dQ('clave-l'); if (!el || !tab3dGTot) return;
    const g = tab3dGTot, fr = [];
    if (g.n) fr.push(`${tab3dEnt(g.si)} de ${tab3dEnt(g.n)} sedes tienen una intervención (${tab3dPct(g.si, g.n)} %) y ${tab3dEnt(g.term)} ya están terminadas.`);
    const ks = Object.keys(tab3dAggMapa).filter(k => !tab3dMuniFiltrado(k) && tab3dAggMapa[k].porAtender > 0).sort((a, b) => tab3dAggMapa[b].porAtender - tab3dAggMapa[a].porAtender);
    if (ks.length) fr.push(`${tab3dAggMapa[ks[0]].nombre} es el municipio con más sedes por atender: ${tab3dEnt(tab3dAggMapa[ks[0]].porAtender)} de nivel 1 a 4 sin intervención reportada.`);
    else if (g.niv14) fr.push('Todas las sedes de nivel 1 a 4 tienen una intervención reportada.');
    const { munisF, cargadas } = tab3dCorte2(), ci = tab3dMeta.cierre ? new Date(tab3dMeta.cierre) : null;
    if (munisF.length) fr.push(`${cargadas} de ${munisF.length} alcaldías ya cargaron el certificado del corte 2${ci && ci > new Date() ? `, que cierra el ${ci.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}` : ''}.`);
    el.innerHTML = fr.map(t => `<li>${esc(t)}</li>`).join('') || '<li>Esperando los datos…</li>';
  }
  function tab3dPintarLista(){
    const el = tab3dQ('lista'); if (!el) return;
    const k = tab3dFoco || 'interv', F = TAB3D_FOCOS[k], clave = tab3dMuniAbierto;
    let filas = tab3dRowsF.filter(F.lista);
    if (clave) filas = filas.filter(f => f._m === clave);
    filas.sort((a, b) => String(a.municipio).localeCompare(String(b.municipio), 'es') || String(a.sede).localeCompare(String(b.sede), 'es'));
    const ver = tab3dListaTodas ? filas : filas.slice(0, 25), donde = clave ? ` en ${(tab3dAggMapa[clave] && tab3dAggMapa[clave].nombre) || tab3dNombreMuni(clave)}` : '';
    const nota = tab3dAgregados.length ? '<p class="tab3d-nota">Solo se listan las sedes de su municipio; de los demás municipios el tablero tiene solo totales.</p>' : '';
    el.innerHTML = `<div class="tab3d-lista-cab"><div><h3 class="tab3d-h3" id="tab3d-lista-t">${tab3dEnt(filas.length)} sedes ${esc(F.t)}${esc(donde)}</h3>
        <p class="tab3d-lista-s">${tab3dFoco ? 'Toque otra cifra de arriba para cambiar la lista y el mapa, o la misma para volver.' : 'Toque una cifra de arriba para ver sus sedes aquí y en el mapa.'}${clave ? ' Al cerrar el municipio vuelve la lista completa.' : ''}</p></div>
        ${tab3dFoco ? '<button type="button" class="tab3d-btn" data-foco="">Volver a la vista general</button>' : ''}</div>${nota}
      ${filas.length ? `<div class="tab3d-scroll" tabindex="0" role="region" aria-label="Lista de sedes"><table class="tab3d-tabla tab3d-tabla-s"><thead><tr><th scope="col">Sede</th><th scope="col">Municipio</th><th scope="col">Nivel</th><th scope="col">Estado de la obra</th><th scope="col">Valor reportado</th></tr></thead><tbody>
        ${ver.map(f => `<tr><th scope="row">${esc(f.sede || '')}<small>${esc(f.dane_sede || '')}</small></th><td><button type="button" class="tab3d-enlace" data-muni="${esc(f._m)}">${esc(tab3dNombreMuni(f.municipio))}</button></td><td>${f._niv || '—'}</td><td>${esc(f._est)}</td><td>${f._val ? tab3dMillones(f._val) : '—'}</td></tr>`).join('')}</tbody></table></div>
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

  /* ─── gráficas planas ─── */
  function tab3dTablaSr(titulo, cab, filas){
    return `<table class="tab3d-sr"><caption>${esc(titulo)}</caption><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
      filas.map(f => `<tr>${f.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('') + '</tbody></table>';
  }
  function tab3dBarras(id, titulo, sub, items, o){
    o = o || {};
    const mx = Math.max(1, ...items.map(i => i.v)), tot = o.total != null ? o.total : items.reduce((a, i) => a + i.v, 0);
    const cuerpo = items.length ? `<ul class="tab3d-barras">${items.map((i, ix) => {
      const tx = (o.fmt || tab3dEnt)(i.v), tip = `${i.t}: ${i.tip || tx}${o.unidad ? ' ' + o.unidad : ''}${tot ? ' (' + tab3dPct(i.v, tot) + ' %)' : ''}`;
      return `<li class="tab3d-bfila" style="--i:${ix}"><span class="tab3d-bn">${esc(i.t)}</span>
        <div class="tab3d-pista" data-tip="${esc(tip)}"><i class="tab3d-barra-i tab3d-c-${i.c || 'azu'}" style="width:${Math.max(i.v ? 1.5 : 0, 100 * i.v / mx).toFixed(1)}%"></i></div>
        <span class="tab3d-bv"><b>${esc(tx)}</b></span></li>`;
    }).join('')}</ul>` : '<p class="tab3d-vacio">Sin datos con estos filtros.</p>';
    return `<article class="tab3d-card tab3d-g ${o.ancha ? 'tab3d-g-ancha' : ''}${o.media ? ' tab3d-g-m' : ''}" aria-labelledby="tab3d-g-${id}"><h3 class="tab3d-h3" id="tab3d-g-${id}">${esc(titulo)}</h3><p class="tab3d-mapa-s">${esc(sub)}</p>${cuerpo}` +
      tab3dTablaSr(titulo, ['Categoría', o.cab || 'Sedes'], items.map(i => [i.t, i.tip || (o.fmt || tab3dEnt)(i.v)])) + '</article>';
  }
  function tab3dGraficaEstadoMunicipios(){
    const por = tab3dAgregarPorMuni(tab3dRowsF, false), claves = Object.keys(por);
    claves.sort((a, b) => por[b].si - por[a].si || por[b].n - por[a].n || por[a].nombre.localeCompare(por[b].nombre, 'es'));
    const mx = Math.max(1, ...claves.map(k => por[k].n));
    const leyenda = `<ul class="tab3d-leyenda">${TAB3D_ESTADOS.map(e => `<li><i class="tab3d-c-${e.c}"></i>${esc(e.k)}</li>`).join('')}</ul>`;
    const filas = claves.map((k, ix) => {
      const d = por[k], segs = TAB3D_ESTADOS.concat([{ k: 'Sin estado', c: 'snr' }]).filter(e => d.estados[e.k]).map(e =>
        `<i class="tab3d-seg3 tab3d-c-${e.c}" style="flex:${d.estados[e.k]} 0 0" data-tip="${esc(d.nombre + ' · ' + e.k + ': ' + d.estados[e.k] + ' sedes')}"></i>`).join('');
      return `<li class="tab3d-bfila tab3d-bfila-m" style="--i:${ix}"><button type="button" class="tab3d-bn tab3d-bn-b" data-muni="${esc(k)}" data-k="m:${esc(k)}" aria-label="Ver el resumen de ${esc(d.nombre)}">${esc(d.nombre)}</button>
        <div class="tab3d-pista"><div class="tab3d-pila" style="width:${(100 * d.n / mx).toFixed(1)}%">${segs}</div></div><span class="tab3d-bv"><b>${tab3dEnt(d.n)}</b></span></li>`;
    }).join('');
    const cab = ['Municipio', 'Sedes'].concat(TAB3D_ESTADOS.map(e => e.k));
    return `<article class="tab3d-card tab3d-g tab3d-g-ancha" aria-labelledby="tab3d-g-estados"><h3 class="tab3d-h3" id="tab3d-g-estados">Estado de las obras por municipio</h3>
      <p class="tab3d-mapa-s">Cada barra es un municipio; su largo es el número de sedes y los colores dicen en qué va cada una. Toque un nombre para ver su resumen.</p>${leyenda}
      ${claves.length ? `<ul class="tab3d-barras">${filas}</ul>` : '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}
      ${tab3dTablaSr('Estado de las obras por municipio', cab, claves.map(k => [por[k].nombre, por[k].n].concat(TAB3D_ESTADOS.map(e => por[k].estados[e.k] || 0))))}</article>`;
  }
  function tab3dGraficaCronograma(){
    const ini = {}, fin = {}, est = {};
    let mn = 1e9, mx = -1e9;
    const sumar = (o, m, k) => { o[m] = (o[m] || 0) + (k || 1); if (m < mn) mn = m; if (m > mx) mx = m; };
    tab3dRowsF.forEach(f => {
      const a = tab3dFechaMes(f.f_ejecucion), b = tab3dFechaMes(f.f_terminacion);
      if (a != null) sumar(ini, a);
      if (b != null) sumar(f.term_estimada ? est : fin, b);
    });
    // Totales por mes de los otros municipios (vista del alcalde)
    tab3dAggsActivos(false).forEach(ag => [[ini, 'ini'], [fin, 'fin'], [est, 'est']].forEach(([o, k]) => Object.keys((ag.crono || {})[k] || {}).forEach(m => sumar(o, Number(m), ag.crono[k][m]))));
    if (mn > mx) return `<article class="tab3d-card tab3d-g tab3d-g-ancha"><h3 class="tab3d-h3">Cronograma de las obras por mes</h3><p class="tab3d-vacio">Todavía no hay fechas de ejecución ni de terminación con estos filtros.</p></article>`;
    mx = Math.max(mx, mn + 3); mx = Math.min(mx, mn + 47);
    const meses = []; for (let m = mn; m <= mx; m++) meses.push(m);
    // Chart.js (D-71): barras agrupadas por mes, sin desplazamiento lateral; debajo, la tabla con los mismos datos.
    const graf = graficaHtml('tab3d-crono', {
      titulo: 'Cronograma de las obras por mes', descripcion: 'Gráfica de barras: obras que inician ejecución y que terminan, por mes', cabecera: 'Mes', alto: 240, unidad: ['obra', 'obras'],
      etiquetas: meses.map(m => TAB3D_MESES[m % 12] + ' ' + String(Math.floor(m / 12)).slice(2)),
      filasTabla: meses.map(m => [TAB3D_MESES[m % 12] + ' ' + Math.floor(m / 12), ini[m] || 0, fin[m] || 0, est[m] || 0]),
      series: [{ nombre: 'Inician ejecución', valores: meses.map(m => ini[m] || 0), color: '--t3d-con' }, { nombre: 'Terminan (real)', valores: meses.map(m => fin[m] || 0), color: '--t3d-ter' },
        { nombre: 'Terminan (estimada)', valores: meses.map(m => est[m] || 0), color: '--t3d-pla' }]
    });
    return `<article class="tab3d-card tab3d-g tab3d-g-ancha" aria-labelledby="tab3d-g-crono"><h3 class="tab3d-h3" id="tab3d-g-crono">Cronograma de las obras por mes</h3>
      <p class="tab3d-mapa-s">Cuántas obras empiezan a ejecutarse y cuántas terminan cada mes; la terminación puede ser real o estimada.</p>
      <ul class="tab3d-leyenda" aria-hidden="true"><li><i class="tab3d-c-con"></i>Inician ejecución</li><li><i class="tab3d-c-ter"></i>Terminan (real)</li><li><i class="tab3d-c-pla"></i>Terminan (estimada)</li></ul>
      ${graf}</article>`;
  }
  function tab3dPintarGraficas(){
    const g = tab3dGTot, n = g.n, aggs = tab3dAggsActivos(false);
    const quien = Object.keys(g.quien).map(k => ({ t: k, v: g.quien[k], c: 'con' })).sort((a, b) => b.v - a.v || a.t.localeCompare(b.t, 'es'));
    const val = {}; tab3dRowsF.forEach(f => (f.entidades || []).forEach(e => { if (Number(e.v) > 0) val[e.t || 'Sin dato'] = (val[e.t || 'Sin dato'] || 0) + Number(e.v); }));
    aggs.forEach(a => Object.keys(a.entidades || {}).forEach(k => { val[k] = (val[k] || 0) + Number(a.entidades[k]); }));
    const ent = Object.keys(val).map(k => ({ t: k, v: val[k], c: 'amb', tip: tab3dMoneda(val[k]) })).sort((a, b) => b.v - a.v);
    tab3dQ('graficas').innerHTML =
      tab3dGraficaEstadoMunicipios() +
      tab3dBarras('quien', 'Quién interviene', `Sedes con intervención, según quién la hace (${tab3dEnt(g.si)} sedes).`, quien, { total: g.si, unidad: 'sedes', media: true }) +
      tab3dBarras('valor', 'Valor reportado por tipo de entidad', 'Suma de los aportes de cada entidad, en pesos. Una obra con varias entidades suma en cada una.', ent,
        { fmt: tab3dMillones, cab: 'Valor en pesos', total: ent.reduce((a, i) => a + i.v, 0), media: true }) +
      tab3dGraficaCronograma();
    graficaDibujar(tab3dQ('graficas'));
  }

  /* ─── mapa ─── */
  function tab3dMapaDeDatos(){
    if (tab3dDatosMapa || tab3dCargandoMapa) return;
    tab3dCargandoMapa = fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(d => { tab3dDatosMapa = d; tab3dErrMapa = ''; })
      .catch(() => { tab3dErrMapa = 'No se pudo cargar el mapa. Las cifras y gráficas sí están al día.'; })
      .finally(() => { tab3dCargandoMapa = null; if (tab3dRaiz && tab3dRaiz.isConnected){ tab3dActualizarNombres(); tab3dRender(false, false); } });
  }
  function tab3dEtapaDe(clave){
    const m = tab3dMunis.find(x => tab3dNorm(x.municipio) === clave); return m ? m.etapa_corte2 : '';
  }
  const tab3dMuniFiltrado = clave => { const s = tab3dSel.municipio; return !!s && s.size > 0 && ![...s].some(v => tab3dNorm(v) === clave); };
  function tab3dColorDe(m){
    const clave = tab3dNorm(m.name), d = tab3dAggMapa[clave], o = tab3dTema() === 'oscuro' ? 'o' : 'l';
    if (!d || !d.n) return tab3dHex(TAB3D_SIN_DATOS[o]);
    if (tab3dMuniFiltrado(clave)) return tab3dHex(TAB3D_APAGADO[o]);
    if (tab3dColorK === 'etapa2'){ const e = TAB3D_ETAPAS[tab3dEtapaDe(clave)]; return tab3dHex(e ? e[o] : TAB3D_SIN_DATOS[o]); }
    const p = tab3dPorcentajeColor(d); if (p == null) return tab3dHex(TAB3D_SIN_DATOS[o]);
    const [a, b] = TAB3D_RAMPAS[tab3dColorK][o]; return tab3dMezcla(tab3dHex(a), tab3dHex(b), p);
  }
  function tab3dMarcadorDe(m){
    if (tab3dForma !== 'circ') return null;
    const clave = tab3dNorm(m.name), d = tab3dAggMapa[clave], q = tab3dCantidad(d); if (!q) return null;
    return { v: q, t: tab3dCantK === 'valor' ? tab3dEnt(q / 1e6) : q, apagado: tab3dMuniFiltrado(clave) };
  }
  function tab3dColumnaDe(m){
    if (tab3dForma !== 'col') return null;
    const clave = tab3dNorm(m.name), q = tab3dCantidad(tab3dAggMapa[clave]);
    return q && !tab3dMuniFiltrado(clave) ? { v: q } : null;
  }
  function tab3dTooltipDe(m){
    const clave = tab3dNorm(m.name), d = tab3dAggMapa[clave];
    if (!d && tab3dAgregados.some(a => tab3dNorm(a.municipio) === clave)) return `<div class="r1"><b>${esc(m.name)}</b></div><em>Con filtros de nivel, plan, estado o zona solo se cuentan las sedes de su municipio: de este solo hay totales.</em>`;
    if (!d) return `<div class="r1"><b>${esc(m.name)}</b></div><em>Sin datos: este municipio no está en el plan (Manizales tiene secretaría propia).</em>`;
    const e = TAB3D_ETAPAS[tab3dEtapaDe(clave)];
    return `<div class="r1"><b>${esc(d.nombre)}</b><span>${e ? esc(e.t) : ''}</span></div><table>
      <tr><th>Sedes</th><td>${tab3dEnt(d.n)}</td></tr><tr><th>Con intervención</th><td>${tab3dEnt(d.si)} (${tab3dPct(d.si, d.n)} %)</td></tr>
      <tr><th>Por atender (nivel 1 a 4)</th><td>${tab3dEnt(d.porAtender)} de ${tab3dEnt(d.niv14)}</td></tr>
      <tr><th>Valor reportado</th><td>${tab3dMillones(d.valor)}</td></tr><tr><th>Matrícula afectada</th><td>${tab3dEnt(d.matAfect)}</td></tr></table><em>Toque para ver el resumen.</em>`;
  }
  function tab3dAplicarTemaMapa(){
    if (!tab3dMapa) return;
    const o = tab3dTema() === 'oscuro';
    tab3dMapa.estilo(o ? { fondo: [0.055, 0.082, 0.13], apagado: [0.16, 0.2, 0.27], lineas: { mun: [0.78, 0.84, 0.95, 0.30], out: [0.92, 0.95, 1, 0.85], sel: [1, 1, 1, 1] } }
      : { fondo: [0.953, 0.965, 0.957], apagado: [0.8, 0.8, 0.8], lineas: { mun: [0.15, 0.2, 0.28, 0.42], out: [0.06, 0.09, 0.15, 0.95], sel: [0.04, 0.06, 0.1, 1] } });
  }
  function tab3dRepintarMapa(){ if (tab3dMapa){ tab3dMapa.repintar(); tab3dPintarLeyenda(); } }
  function tab3dPintarMapa(){
    const estado = tab3dQ('mapa-estado');
    if (!tab3dDatosMapa){
      estado.textContent = tab3dErrMapa || 'Cargando el mapa…'; estado.classList.remove('tab3d-oculto');
      if (!tab3dErrMapa) tab3dMapaDeDatos();
      tab3dPintarLeyenda(); tab3dPintarTablaMapa();
      return;
    }
    if (!tab3dMapa){
      tab3dMapa = crearMapa3D({
        datos: tab3dDatosMapa, canvas: tab3dQ('cv'), lienzo: tab3dQ('stage'), etiquetas: tab3dQ('etq'), marcadores: tab3dQ('marc'), tooltip: tab3dQ('tip'),
        corrimiento: { tx: 0, ty: 0, txSel: 14 },
        margenes: w => w > 700 ? { l: 16, r: 16, t: 110, b: 14 } : { l: 6, r: 6, t: 86, b: 8 },
        columnaAlto: 12, columnaAncho: 2.8,
        peso: m => { const d = tab3dAggMapa[tab3dNorm(m.name)]; return d ? d.n : 0; },
        color: tab3dColorDe, marcador: tab3dMarcadorDe, columna: tab3dColumnaDe, textoTooltip: tab3dTooltipDe,
        alElegir: k => { if (k >= 0) tab3dAbrirPanel(tab3dNorm(tab3dMapa.munis[k].name), false); else tab3dCerrarPanel(false); },
        alGirar: () => { tab3dPintarControles(); tab3dSincronizarIncl(); },
      });
      tab3dAplicarTemaMapa();
      tab3dActualizarNombres(); tab3dPintarSelect();
      if (!tab3dMapa.webgl) estado.textContent = 'Este navegador no puede dibujar el mapa en 3D: se muestra plano. Use el selector «Municipio» para ver cada uno.';
      else estado.classList.add('tab3d-oculto');
      if (!tab3dMapa.webgl) estado.classList.remove('tab3d-oculto');
      tab3dSincronizarIncl();
    }
    tab3dMapa.repintar();
    tab3dPintarLeyenda(); tab3dPintarTablaMapa();
  }
  function tab3dSincronizarIncl(){ const i = tab3dQ('incl'); if (i && tab3dMapa && document.activeElement !== i) i.value = Math.round(tab3dMapa.inclinacion() * 100); }
  function tab3dPintarMapaCab(){
    const q = TAB3D_CANT.find(x => x.k === tab3dCantK) || { t: TAB3D_CANT_EXTRA[tab3dCantK] || '' };
    const color = TAB3D_COLOR_TX[tab3dColorK];
    tab3dQ('mapa-t').textContent = 'Caldas, municipio por municipio';
    tab3dQ('mapa-s').textContent = `Color: ${color}. ${tab3dForma === 'col' ? 'Altura de la columna (crece con su raíz cuadrada)' : 'Tamaño del círculo'}: ${q.t.toLowerCase()}. Toque un municipio para ver su resumen.`;
  }
  function tab3dPintarControles(){
    tab3dRaiz.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === tab3dColorK)));
    tab3dRaiz.querySelectorAll('[data-cant]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cant === tab3dCantK)));
    tab3dRaiz.querySelectorAll('[data-forma]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.forma === tab3dForma)));
    const vista = tab3dMapa && tab3dMapa.webgl ? null : 'x';
    tab3dRaiz.querySelectorAll('[data-vista]').forEach(b => { b.disabled = vista === 'x'; });
    const i = tab3dQ('incl'); if (i) i.disabled = vista === 'x';
  }
  function tab3dPintarSelect(){
    const s = tab3dQ('muni'); if (!s) return;
    const claves = Object.keys(tab3dAggMapa).sort((a, b) => tab3dAggMapa[a].nombre.localeCompare(tab3dAggMapa[b].nombre, 'es'));
    const antes = tab3dMuniAbierto;
    s.innerHTML = '<option value="">Todos los municipios</option>' + claves.map(k => `<option value="${esc(k)}">${esc(tab3dAggMapa[k].nombre)}</option>`).join('');
    s.value = antes && claves.includes(antes) ? antes : '';
  }
  function tab3dPintarLeyenda(){
    const ley = tab3dQ('ley'); if (!ley) return;
    const o = tab3dTema() === 'oscuro' ? 'o' : 'l', sd = TAB3D_SIN_DATOS[o];
    let h = '';
    if (tab3dColorK === 'etapa2'){
      const cuenta = {}; Object.keys(tab3dAggMapa).forEach(k => { const e = tab3dEtapaDe(k) || 'sin_empezar'; cuenta[e] = (cuenta[e] || 0) + 1; });
      h = `<ul class="tab3d-leyenda">${Object.keys(TAB3D_ETAPAS).map(e => `<li><i style="background:${TAB3D_ETAPAS[e][o]}"></i>${esc(TAB3D_ETAPAS[e].t)} <b>${cuenta[e] || 0}</b></li>`).join('')}</ul>`;
    } else {
      const [a, b] = TAB3D_RAMPAS[tab3dColorK][o];
      h = `<div class="tab3d-rampa"><span>0 %</span><i style="background:linear-gradient(90deg,${a},${b})"></i><span>100 % ${TAB3D_RAMPA_TX[tab3dColorK] || ''}</span></div>`;
    }
    h += `<ul class="tab3d-leyenda"><li><i style="background:${sd}"></i>Sin datos o sin sedes que contar</li></ul>`;
    const mx = Object.keys(tab3dAggMapa).reduce((m, k) => tab3dCantidad(tab3dAggMapa[k]) > tab3dCantidad(tab3dAggMapa[m] || {}) ? k : m, '');
    if (mx && tab3dCantidad(tab3dAggMapa[mx]) > 0) h += `<p class="tab3d-ley-c">${tab3dForma === 'col' ? 'Columna más alta' : 'Círculo mayor'}: ${esc(tab3dAggMapa[mx].nombre)}, ${esc(tab3dCantidadTxt(tab3dCantK, tab3dCantidad(tab3dAggMapa[mx])))}.${tab3dMapa && !tab3dMapa.webgl ? ' (Sin 3D no se dibujan columnas.)' : ''}</p>`;
    ley.innerHTML = h;
  }
  function tab3dPintarTablaMapa(){
    const el = tab3dQ('tabla-mapa'); if (!el) return;
    const claves = Object.keys(tab3dAggMapa).sort((a, b) => tab3dAggMapa[a].nombre.localeCompare(tab3dAggMapa[b].nombre, 'es'));
    el.innerHTML = `<table class="tab3d-tabla"><thead><tr><th scope="col">Municipio</th><th scope="col">Sedes</th><th scope="col">Con intervención</th><th scope="col">% con intervención</th><th scope="col">Por atender</th><th scope="col">Valor reportado</th><th scope="col">Matrícula afectada</th><th scope="col">Corte 2</th></tr></thead><tbody>` +
      claves.map(k => { const d = tab3dAggMapa[k], e = TAB3D_ETAPAS[tab3dEtapaDe(k)];
        return `<tr><th scope="row">${esc(d.nombre)}</th><td>${tab3dEnt(d.n)}</td><td>${tab3dEnt(d.si)}</td><td>${tab3dPct(d.si, d.n)} %</td><td>${tab3dEnt(d.porAtender)} de ${tab3dEnt(d.niv14)}</td><td title="${esc(tab3dMoneda(d.valor))}">${tab3dMillones(d.valor)}</td><td>${tab3dEnt(d.matAfect)}</td><td>${esc(e ? e.t : '')}</td></tr>`; }).join('') + '</tbody></table>';
  }

  /* ─── panel del municipio: lateral en escritorio, ventana en celular ─── */
  function tab3dElegirMuni(clave, desdeAfuera){
    if (!clave){ tab3dCerrarPanel(true); return; }
    if (tab3dMapa){ const m = tab3dMapa.munis.find(x => tab3dNorm(x.name) === clave); if (m) tab3dMapa.elegir(m.k); }
    tab3dAbrirPanel(clave, desdeAfuera);
  }
  function tab3dAbrirPanel(clave, moverFoco){
    tab3dPrevFoco = document.activeElement;
    tab3dMuniAbierto = clave; tab3dPintarPanel(); tab3dPintarLista();
    const p = tab3dQ('panel'), f = tab3dQ('fondo'), cel = tab3dCelular();
    p.hidden = false; f.hidden = !cel; p.setAttribute('aria-modal', cel ? 'true' : 'false');
    const s = tab3dQ('muni'); if (s) s.value = clave;
    if (cel || moverFoco){ const c = p.querySelector('[data-cerrar]'); if (c) c.focus({ preventScroll: true }); }
    f.onclick = () => tab3dCerrarPanel(true);
  }
  function tab3dCerrarPanel(deseleccionar){
    if (!tab3dRaiz) return;
    const p = tab3dQ('panel'); if (!p) return;
    const habia = !!tab3dMuniAbierto; tab3dMuniAbierto = ''; if (habia) tab3dPintarLista();
    p.hidden = true; tab3dQ('fondo').hidden = true;
    const s = tab3dQ('muni'); if (s) s.value = '';
    if (deseleccionar && tab3dMapa && tab3dMapa.elegido() >= 0) tab3dMapa.elegir(-1);
    if (habia && tab3dPrevFoco && tab3dPrevFoco.isConnected && tab3dCelular()){ try { tab3dPrevFoco.focus({ preventScroll: true }); } catch (e) {} }
  }
  function tab3dPintarPanel(){
    const p = tab3dQ('panel'), clave = tab3dMuniAbierto; if (!p || !clave) return;
    const d = tab3dAggMapa[clave], nombre = d ? d.nombre : tab3dNombreMuni(clave), info = tab3dMunis.find(x => tab3dNorm(x.municipio) === clave) || {};
    const e = TAB3D_ETAPAS[info.etapa_corte2];
    const filtrado = TAB3D_FILTROS.some(f => f.k !== 'municipio' && tab3dSel[f.k] && tab3dSel[f.k].size);
    let cuerpo;
    if (!d && filtrado && tab3dAgregados.some(a => tab3dNorm(a.municipio) === clave)) cuerpo = '<p class="tab3d-vacio">De este municipio solo hay totales, y no se pueden filtrar por nivel, plan, estado ni zona. Quite esos filtros para verlos.</p>';
    else if (!d || !d.n) cuerpo = `<p class="tab3d-vacio">No hay sedes para mostrar${filtrado ? ' con estos filtros' : ''}.</p>`;
    else {
      const segs = TAB3D_ESTADOS.filter(s => d.estados[s.k]).map(s => `<i class="tab3d-c-${s.c}" style="flex:${d.estados[s.k]} 0 0" data-tip="${esc(s.k + ': ' + d.estados[s.k])}"></i>`).join('');
      const cam = TAB3D_CAMBIOS.filter(c => d.cambios[c.k]).map(c => `<tr><th scope="row">${esc(c.t)}</th><td>${d.cambios[c.k]}</td></tr>`).join('');
      cuerpo = `<table class="tab3d-kv"><tbody>
        <tr><th scope="row">Sedes</th><td>${tab3dEnt(d.n)}</td></tr>
        <tr><th scope="row">Con intervención</th><td>${tab3dEnt(d.si)} (${tab3dPct(d.si, d.n)} %)</td></tr>
        <tr><th scope="row">Terminadas</th><td>${tab3dEnt(d.term)}</td></tr>
        <tr><th scope="row">Valor reportado</th><td title="${esc(tab3dMoneda(d.valor))}">${tab3dMillones(d.valor)}<small> en ${d.nValor} sedes</small></td></tr>
        <tr><th scope="row">Nivel 1 y 2</th><td>${tab3dEnt(d.niv12)}</td></tr>
        <tr><th scope="row">Por atender (nivel 1 a 4 sin intervención)</th><td>${tab3dEnt(d.porAtender)} de ${tab3dEnt(d.niv14)}</td></tr>
        <tr><th scope="row">Matrícula en sedes de nivel 1 a 4</th><td>${tab3dEnt(d.matAfect)}</td></tr></tbody></table>
        <h4 class="tab3d-h4">Estado de las obras</h4><div class="tab3d-pila tab3d-pila-p">${segs}</div>
        <ul class="tab3d-leyenda">${TAB3D_ESTADOS.filter(s => d.estados[s.k]).map(s => `<li><i class="tab3d-c-${s.c}"></i>${esc(s.k)} <b>${d.estados[s.k]}</b></li>`).join('')}</ul>
        ${cam ? `<h4 class="tab3d-h4">Corte 1 frente a corte 2</h4><table class="tab3d-kv"><tbody>${cam}</tbody></table>` : ''}`;
    }
    const solo = tab3dSel.municipio && tab3dSel.municipio.size === 1 && [...tab3dSel.municipio].some(v => tab3dNorm(v) === clave);
    p.innerHTML = `<button type="button" class="tab3d-x" data-cerrar aria-label="Cerrar el resumen">×</button>
      <h3 class="tab3d-h3 tab3d-pt">${esc(nombre)}</h3>
      <p class="tab3d-chips">${e ? `<span class="tab3d-chip" style="--c:${e[tab3dTema() === 'oscuro' ? 'o' : 'l']}">Corte 2: ${esc(e.t)}</span>` : ''}${info.puesto_municipio ? `<span class="tab3d-chip">Puesto ${esc(info.puesto_municipio)}</span>` : ''}</p>
      ${filtrado ? '<p class="tab3d-nota">Las cifras de este resumen respetan los demás filtros.</p>' : ''}${cuerpo}
      <button type="button" class="tab3d-btn tab3d-btn-p" data-solo="${esc(clave)}">${solo ? 'Quitar este municipio del filtro' : 'Ver solo este municipio en todo el tablero'}</button>`;
  }
  function tab3dPintarPie(){
    tab3dQ('pie').innerHTML = `<p><b>Universo:</b> ${esc(tab3dMeta.universo || 'Esperando los datos…')}</p>
      <p>Por atender = sedes de nivel 1 a 4 sin intervención reportada. Matrícula afectada = matrícula de las sedes de nivel 1 a 4. Por cada sede se usa la respuesta vigente: la del corte 2 si ya respondió; si no, la del corte 1. Datos agregados, sin datos personales.${tab3dAgregados.length ? ' El detalle por sede es solo el de su municipio; de los demás se muestran únicamente totales.' : ''}${tab3dMeta.cierre ? ' El corte 2 cierra el ' + esc(String(tab3dMeta.cierre).slice(0, 10)) + '.' : ''}</p>`;
  }
