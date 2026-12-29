/* app/js/cortes.js — «Cortes» (D-79, 2026-12-16): una sola pantalla para el primer corte, el segundo y lo que cambió entre los dos.
   Reemplaza a corte1.js («Primer corte») y a avance.js («Certificados del corte 1»), que quedaron en app/_retirado/.
   Los dos cortes se ven con las mismas piezas: cifras, resultados y certificados por alcaldía. Solo lectura.
   Script clásico: solo declaraciones, prefijos ct / CT_. Estilos: css/cortes_vista.css (.ct-).
   Públicas: pintarCortes(contenedor), ctAbrir(pestaña) (la usa irA de modulos.js) y exportarConfirmaciones().
   Backend (sin acciones nuevas): resumenCorte1, tableroPlan, listarConfirmaciones (Secretaría), avanceCorte2 (Secretaría),
   descargarCertificado y descargarCertificado2. La alcaldía recibe el detalle solo de su municipio: lo limita el servidor. */

  let ctGen = 0, ctRaiz = null, ctPest = 'c1', ctD = null;
  let ctFiltro = 'todos', ctBusca = '', ctMov = 'todos', ctVer = 30, ctAmbito = 'muni';
  const CT_PASO = 30;
  const CT_ESTADOS = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
  const CT_TODOS = ['Sin respuesta', 'Sin intervención', 'Sin estado', ...CT_ESTADOS]; // de menos a más avance
  const CT_NOMBRE = { c1: 'Primer corte', c2: 'Segundo corte', dif: 'Qué cambió' };
  const CT_MOV = [
    { k: 'empezo', t: 'Ahora reportan intervención', u: 'Ahora reporta intervención' },
    { k: 'avanzo', t: 'Avanzaron de etapa', u: 'Avanzó de etapa' },
    { k: 'volvio', t: 'Volvieron a una etapa anterior', u: 'Volvió a una etapa anterior', ojo: true },
    { k: 'dejo', t: 'Ya no reportan intervención', u: 'Ya no reporta intervención', ojo: true },
    { k: 'quien', t: 'Cambió quién interviene', u: 'Cambió quién interviene' },
    { k: 'igual', t: 'Siguen igual', u: 'Sigue igual' } ];

  const ctNum = n => new Intl.NumberFormat('es-CO').format(Number(n) || 0);
  const ctPct = (a, b) => (b ? Math.round(a * 1000 / b) / 10 : 0).toString().replace('.', ',') + ' %';
  const ctColor = e => (typeof TAB3D_LADRILLO !== 'undefined' && TAB3D_LADRILLO[e]) || '#8FA096';
  function ctFecha(s, corta){
    if (!s) return '';
    const t = String(s), d = new Date(/^\d{4}-\d\d-\d\d$/.test(t) ? t + 'T12:00:00-05:00' : t);
    return isNaN(d) ? '' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: corta ? 'short' : 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d);
  }
  const ctEstado = r => !r || !r.tiene_intervencion ? 'Sin respuesta' : r.tiene_intervencion !== 'Sí' ? 'Sin intervención' : CT_ESTADOS.includes(r.estado_obra) ? r.estado_obra : 'Sin estado';
  const ctPunto = e => `<span class="ct-est"><i style="background:${ctColor(e)}"></i>${esc(e)}</span>`;
  const ctInterno = () => !!(ROLES[rol] && ROLES[rol].interno);

  function ctAbrir(p){ ctPest = CT_NOMBRE[p] ? p : 'c1'; }

  async function ctPide(accion){
    try { const r = await backend(accion, { token: sesion && sesion.token }); return r && r.ok ? r : { error: (r && r.error) || 'No se pudo consultar el servidor.' }; }
    catch (err) { return { error: (err && err.message) || 'No se pudo contactar el servidor.' }; }
  }

  function pintarCortes(contenedor){
    const gen = ++ctGen, D = { c1: null, tab: null, av: null, conf: !ctInterno() };
    ctD = D; ctFiltro = 'todos'; ctBusca = ''; ctMov = 'todos'; ctVer = CT_PASO; ctAmbito = 'muni';
    const raiz = document.createElement('div');
    raiz.className = 'ct';
    raiz.innerHTML = encabezado({ icono: 'corte', titulo: 'Cortes', sub: 'Lo que respondió y firmó cada alcaldía en cada corte, y qué cambió entre los dos.',
      acciones: '<button type="button" class="sg-btn sec" data-ct-otra>Actualizar</button>' }) +
      `<div class="ct-tabs" role="tablist" aria-label="Cortes">${Object.keys(CT_NOMBRE).map(k =>
        `<button type="button" role="tab" class="ct-tab" id="ct-t-${k}" data-ct-p="${k}" aria-controls="ct-panel"><b>${CT_NOMBRE[k]}</b><span id="ct-s-${k}"></span></button>`).join('')}</div>
      <div class="ct-panel" id="ct-panel" role="tabpanel" tabindex="-1"></div>`;
    contenedor.replaceChildren(raiz);
    ctRaiz = raiz;
    raiz.addEventListener('click', ctClic);
    raiz.addEventListener('keydown', ctTecla);
    raiz.addEventListener('input', ev => { if (ev.target.id === 'ct-busca'){ ctBusca = ev.target.value; ctVer = CT_PASO; ctLista(); } });
    const llega = k => r => { if (gen !== ctGen || !raiz.isConnected) return; D[k] = r; ctPanel(true); };
    ctPide('resumenCorte1').then(llega('c1'));
    ctPide('tableroPlan').then(llega('tab'));
    if (ctInterno()){
      ctPide('avanceCorte2').then(llega('av'));
      cargarConfirmaciones().then(() => llega('conf')(true));
    }
    ctPanel();
  }

  /* ─── Los datos de cada corte, con la misma forma ─── */
  const ctAbiertoC2 = () => { const c = ctD.tab && ctD.tab.cierre && new Date(ctD.tab.cierre); return !c || isNaN(c) || c > new Date(); };

  function ctSumar(filas){
    const t = { sedes: 0, si: 0, no: 0, snr: 0, estados: {}, quien: {} };
    filas.forEach(r => {
      const e = ctEstado(r); t.sedes++;
      if (e === 'Sin respuesta') t.snr++; else if (e === 'Sin intervención') t.no++;
      else { t.si++; t.estados[e] = (t.estados[e] || 0) + 1; const q = r.quien_interviene || 'Sin dato'; t.quien[q] = (t.quien[q] || 0) + 1; }
    });
    return t;
  }
  const ctObj = lista => (lista || []).reduce((a, x) => { a[x.valor || 'Sin dato'] = x.sedes; return a; }, {});

  function ctCorte1(){
    const r = ctD.c1, t = r.totales || {}, propio = r.propio, confDe = {};
    if (ctInterno() && CONF) CONF.municipios.forEach(m => { confDe[m.municipio] = m; });
    const caldas = { sedes: (t.con_intervencion || 0) + (t.sin_intervencion || 0) + (t.sin_responder || 0), si: t.con_intervencion || 0, no: t.sin_intervencion || 0, snr: t.sin_responder || 0, estados: ctObj(r.por_estado), quien: ctObj(r.por_quien) };
    return { k: 'c1', caldas, t: propio && ctAmbito === 'muni' ? ctSumar(propio.sedes || []) : caldas, cert: propio && propio.certificacion,
      munis: (r.municipios || []).map(m => {
        const c = confDe[m.municipio], ent = c ? entregaPlazo(c) : null,
          ce = c ? c.cargado || (c.certificaciones || []).find(x => x.evento === 'CARGADO') : m.certificacion; // una sola fuente para estado, fecha, código y PDF
        return { municipio: m.municipio, sedes: m.sedes, si: m.con_intervencion, fecha: c ? ce && ce.fecha : m.fecha_certificacion, cert: ce || null,
          codigo: ce ? ce.codigo_verificacion : '', alcalde: c ? (c.alcaldes || []).filter(a => a.activo).map(a => a.nombre).join(', ') : '',
          p: c ? (c.cargado ? 'car' : colorConf(c.estado)) : m.fecha_certificacion ? 'car' : 'pdf', entrega: ent && ent.primera ? ent : null };
      }) };
  }

  const ctResp2 = f => f.cambio_c1_c2 === 'sin_respuesta_c2' ? null : f.alc ? { tiene_intervencion: f.alc.hay, estado_obra: f.alc.estado, quien_interviene: f.alc.quien } // la respuesta de la alcaldía, no el estado de la Secretaría
    : { tiene_intervencion: f.tiene_intervencion, estado_obra: f.estado, quien_interviene: f.quien };
  function ctCorte2(){
    const filas = ctD.tab.filas, mio = !ctInterno() && (ctD.tab.municipios || []).find(m => filas[0] && m.municipio === filas[0].municipio);
    return { k: 'c2', t: ctSumar(filas.map(ctResp2)), mio,
      munis: ((ctD.av && ctD.av.municipios) || []).map(m => { const c = m.certificado;
        return { municipio: m.municipio, sedes: av2ACargo(m), resp: av2Hechas(m), fecha: c && c.fecha, cert: c || null, codigo: '', alcalde: m.alcalde || '', p: av2Paso(m).p, entrega: null }; }) };
  }

  /* Lo respondido en el primer corte, por DANE: la Secretaría lo tiene en CONF y la alcaldía en «propio». */
  function ctAntes(){
    const m = {};
    if (ctInterno()) (CONF ? CONF.sedes : []).forEach(s => { m[s.dane_sede] = Object.assign({ sede: s.sede, institucion: s.institucion }, s.respuesta); });
    else ((ctD.c1 && ctD.c1.propio && ctD.c1.propio.sedes) || []).forEach(s => { m[s.dane_sede] = s; });
    return m;
  }
  function ctCambios(){
    const antes = ctAntes(), out = [];
    ctD.tab.filas.forEach(f => {
      const a = antes[f.dane_sede], b = ctResp2(f);
      if (!b || !a) return;
      const e1 = ctEstado(a), e2 = ctEstado(b), c = f.cambio_c1_c2;
      const mov = c === 'a_si' ? 'empezo' : c === 'a_no' ? 'dejo' : c === 'cambio_estado' ? (CT_TODOS.indexOf(e2) < CT_TODOS.indexOf(e1) ? 'volvio' : 'avanzo') : c === 'cambio_quien' ? 'quien' : 'igual';
      out.push({ f, a, e1, e2, mov });
    });
    return out;
  }

  /* ─── Panel ─── */
  function ctSubtitulos(){
    const pon = (k, t) => { const el = ctRaiz.querySelector('#ct-s-' + k); if (el) el.textContent = t; };
    const c = ctD.c1 && ctD.c1.corte, cierre = ctD.tab && ctD.tab.cierre;
    pon('c1', c ? `Cerró el ${ctFecha(c.hasta, true)}` : 'Cerrado');
    pon('c2', cierre ? (ctAbiertoC2() ? ocultarPlazo() ? 'En curso' : `Abierto hasta el ${ctFecha(cierre, true)}` : `Cerró el ${ctFecha(cierre, true)}`) : 'En curso');
    pon('dif', 'Del primero al segundo');
    ctRaiz.querySelectorAll('.ct-tab').forEach(b => { const si = b.dataset.ctP === ctPest; b.setAttribute('aria-selected', si); b.tabIndex = si ? 0 : -1; });
    ctRaiz.querySelector('#ct-panel').setAttribute('aria-labelledby', 'ct-t-' + ctPest);
  }

  function ctPanel(porDatos){
    const p = ctRaiz && ctRaiz.querySelector('#ct-panel');
    if (!p) return;
    ctSubtitulos();
    const pide = ctPest === 'c1' ? ['c1', 'conf'] : ctPest === 'c2' ? (ctInterno() ? ['tab', 'av'] : ['tab']) : ['c1', 'tab', 'conf'];
    const falla = pide.map(k => ctD[k]).find(x => x && x.error) || (ctPest === 'dif' && ctInterno() && ctD.conf && !CONF ? { error: confError || 'No se pudieron traer las respuestas del primer corte.' } : null);
    if (falla){ p.innerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo cargar esta parte</b><p>${esc(falla.error)}</p><button type="button" class="sg-btn prim" data-ct-otra>Intentar de nuevo</button></div>`; return; }
    if (pide.some(k => !ctD[k])){ p.innerHTML = '<p class="ct-carga" role="status">Cargando…</p>'; return; }
    if (porDatos && p.dataset.listo === ctPest) return; // llegó algo que esta pestaña no usa: no se repinta lo que la persona está leyendo
    p.dataset.listo = ctPest;
    p.innerHTML = ctPest === 'dif' ? ctDifHtml() : ctCorteHtml(ctPest === 'c1' ? ctCorte1() : ctCorte2());
    ctLista();
  }

  const ctCifra = (n, t, s, de) => `<div class="vd-k"><span class="vd-k-n">${ctNum(n)}${de != null ? `<small> de ${ctNum(de)}</small>` : ''}</span><span class="vd-k-l">${t}</span>${s ? `<span class="vd-k-s">${s}</span>` : ''}</div>`;

  function ctResultados(t, c1){
    const partes = [[t.si, 'var(--accion)', 'con intervención'], [t.no, '#AEB8B2', 'sin intervención'], [t.snr, '#E39AA8', 'sin responder']].filter(x => x[0]);
    const quien = Object.entries(t.quien).sort((a, b) => b[1] - a[1]), max = quien.length ? quien[0][1] : 1;
    const est = CT_ESTADOS.concat(t.estados['Sin estado'] ? ['Sin estado'] : []), alto = Math.max(1, ...est.map(e => t.estados[e] || 0));
    return `<div class="ct-res">
      <section class="ct-caja ct-ancha"><h3>${c1 ? '¿La sede tiene una intervención?' : '¿La sede tiene o tendrá intervención?'}</h3>
        <div class="ct-apila" aria-hidden="true">${partes.map(x => `<i style="flex:${x[0]} 0 0;background:${x[1]}"></i>`).join('')}</div>
        <ul class="ct-ley">${partes.map(x => `<li><i style="background:${x[1]}"></i><b>${ctNum(x[0])}</b> ${x[2]} <small>${ctPct(x[0], t.sedes)}</small></li>`).join('')}</ul></section>
      ${t.si ? `<section class="ct-caja"><h3>En qué etapa va la obra</h3>
        <ol class="ct-cols">${est.map(e => { const n = t.estados[e] || 0; return `<li><b>${ctNum(n)}</b><span class="ct-col" aria-hidden="true"><i style="height:${Math.round(100 * n / alto)}%;background:${ctColor(e)}"></i></span><span>${esc(e)}</span></li>`; }).join('')}</ol></section>
      <section class="ct-caja"><h3>Quién interviene</h3>
        <ul class="ct-barras">${quien.map(([q, n]) => `<li><span class="ct-et">${esc(q)}</span><b>${ctNum(n)}</b><span class="ct-pista" aria-hidden="true"><i style="width:${Math.max(3, Math.round(100 * n / max))}%"></i></span></li>`).join('')}</ul></section>` : ''}
    </div>`;
  }

  function ctCorteHtml(C){
    const c1 = C.k === 'c1', t = C.t, suyo = !ctInterno(), nMun = C.munis.length, cert = C.munis.filter(m => m.p === 'car').length;
    const abierto = !c1 && ctAbiertoC2(), hay = t.si + t.no, propias = c1 ? [] : ctD.tab.filas.filter(f => !cpqEsTop(f.clasificacion) && !cpqSinAf(f)); // las del Top 140 y las sin afectación no las responde la alcaldía
    const cifras = (c1 ? ctCifra(t.sedes, suyo && ctAmbito === 'muni' ? 'sedes de su municipio' : `sedes de ${ctNum(nMun)} municipios`) : ctCifra(propias.filter(ctResp2).length, 'sedes respondidas', propias.length < t.sedes ? 'sin contar Prioridad 1: Valoración ni sin afectación' : abierto ? 'hasta hoy' : '', propias.length)) +
      ctCifra(t.si, 'con intervención', c1 ? 'terminada o en proceso' : 'terminada, en proceso o planificada') + ctCifra(t.no, 'sin intervención') + (suyo ? '' : ctCifra(cert, 'alcaldías certificaron', 'con el PDF firmado cargado', nMun));
    const aviso = abierto ? `<div class="ct-aviso"><p><b>Este corte está abierto.</b> Las cifras cambian cada vez que una alcaldía guarda una respuesta.</p>
        ${suyo ? '<button type="button" class="sg-btn prim" data-ct-ir="corte2">Ir a la certificación</button>' : '<button type="button" class="sg-btn sec" data-ct-ir="avance2">Ver a quién le falta</button>'}</div>` : '';
    return `<div class="vd ct-vd"><div class="vd-kpi">${cifras}</div></div>${aviso}
      ${suyo ? ctSuyoHtml(C) : ''}
      <div class="ct-h"><h2>Resultados</h2>${suyo && c1 ? `<div class="sg-chips" role="group" aria-label="De quién son los resultados">${[['muni', 'Su municipio'], ['caldas', 'Todo Caldas']].map(([k, x]) => `<button type="button" class="sg-chip" data-ct-amb="${k}" aria-pressed="${ctAmbito === k}">${x}</button>`).join('')}</div>` : ''}</div>
      ${hay ? ctResultados(t, c1) : '<div class="sg-vacio"><b>Todavía no hay respuestas en este corte</b><p>Cuando se guarde la primera, aquí se verán los resultados.</p></div>'}
      ${suyo ? ctSedesSuyasHtml() : ctCertificadosHtml(C)}
      <details class="ct-como"><summary>Qué se preguntó y cómo se cuenta</summary><div>${c1
        ? `<ol>${((ctD.c1.corte && ctD.c1.corte.preguntas) || []).map(p => `<li>${esc(p)}</li>`).join('')}</ol><p>Al terminar, cada alcalde firmó una certificación con sus respuestas y la cargó aquí. Este corte ya no se puede cambiar.</p>`
        : '<p>La alcaldía revisa, sede por sede, lo que respondió en el primer corte: lo confirma o lo corrige. Además escribe el valor y las fechas de cada obra, y el valor estimado de reconstruir todas sus sedes. Aquí solo se cuentan las sedes ya respondidas en este corte.</p>'}
        <p>Se cuentan las sedes oficiales, activas y con matrícula de los municipios no certificados. Manizales no entra, porque tiene su propia secretaría.</p>${c1 && !suyo ? `<p>«A tiempo» significa que la primera certificación se cargó antes del plazo original: ${esc(CONFIRMACION_PLAZO_ORIGINAL)}</p>` : ''}</div></details>`;
  }

  /* ─── Certificados por alcaldía (Secretaría): la misma tabla en los dos cortes ─── */
  const ctListo = m => m.p === 'car';
  const CT_FILTROS = {
    c1: [['todos', 'Todas', () => true], ['car', 'Certificaron', ctListo], ['a-tiempo', 'A tiempo', m => m.entrega && m.entrega.clave === 'a-tiempo'], ['ampliacion', 'En la ampliación', m => m.entrega && m.entrega.clave === 'ampliacion'], ['falta', 'Sin certificar', m => !ctListo(m)]],
    c2: [['todos', 'Todas', () => true], ['car', 'Certificaron', ctListo], ['falta', 'Les falta', m => !ctListo(m)]] };
  const CT_ETIQ = { car: 'Certificó', des: 'Desactualizada', pdf: 'Falta firmar', res: 'Respondiendo', sin: 'Sin empezar' };

  function ctCertificadosHtml(C){
    const c1 = C.k === 'c1';
    return `<div class="ct-h" id="ct-cert"><h2>Certificados por alcaldía</h2>${c1 && CONF ? `<button type="button" class="sg-btn sec" data-ct-excel>${ic('descargar')}Exportar respuestas</button>` : ''}</div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar alcaldías">${CT_FILTROS[C.k].map(([k, t, f]) => { const n = C.munis.filter(f).length; return n || k === 'todos' ? `<button type="button" class="sg-chip" data-ct-f="${k}" aria-pressed="${ctFiltro === k}">${t} <span class="c">${n}</span></button>` : ''; }).join('')}</div>
        <input type="search" id="ct-busca" placeholder="${c1 ? 'Municipio, alcalde o código' : 'Municipio o alcalde'}" aria-label="Buscar ${c1 ? 'municipio, alcalde o código' : 'municipio o alcalde'}" value="${esc(ctBusca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja ct-hoja ct-muni"><thead><tr><th>Municipio</th><th>Estado</th><th>${c1 ? 'Sedes con intervención' : 'Sedes respondidas'}</th><th>Certificó el</th>${c1 ? '<th>Código</th>' : ''}<th>Certificado</th></tr></thead><tbody id="ct-filas"></tbody></table></div>
      <p class="ct-nota" id="ct-nota" role="status"></p>`;
  }

  const CT_RAYA = '<span class="sg-tenue">—</span>';
  function ctLista(){
    const tb = ctRaiz.querySelector('#ct-filas');
    if (!tb) return;
    if (ctPest === 'dif') return ctDifFilas(tb);
    if (!ctInterno()) return ctSedesFilas(tb);
    const c1 = ctPest === 'c1', C = c1 ? ctCorte1() : ctCorte2(), q = normalizar(ctBusca), f = (CT_FILTROS[ctPest].find(x => x[0] === ctFiltro) || CT_FILTROS[ctPest][0])[2];
    const ver = C.munis.filter(m => f(m) && (!q || normalizar([m.municipio, m.alcalde, m.codigo].join(' ')).includes(q))).sort((a, b) => a.municipio.localeCompare(b.municipio, 'es'));
    tb.innerHTML = ver.map(m => { const n = c1 ? m.si : m.resp, nom = esc(c2Cap(m.municipio));
      return `<tr class="click" data-ct-m="${esc(m.municipio)}"><td><button type="button" class="a2-nom" aria-label="Abrir ${nom}">${nom}</button>${m.alcalde ? `<small>${esc(av2Nombre(m.alcalde))}</small>` : ''}</td>
        <td><span class="sg-etiqueta a2-et ${m.p}">${CT_ETIQ[m.p] || CT_ETIQ.sin}</span></td>
        <td><span class="a2-av"><span class="a2-b" aria-hidden="true"><i class="car" style="width:${m.sedes ? Math.round(100 * n / m.sedes) : 0}%"></i></span>${ctNum(n)} de ${ctNum(m.sedes)}</span></td>
        <td class="ct-f">${m.fecha ? esc(ctFecha(m.fecha, true)) : CT_RAYA}${m.entrega ? `<small>${esc(m.entrega.texto)}</small>` : ''}</td>
        ${c1 ? `<td class="ct-cod">${m.codigo ? esc(m.codigo) : CT_RAYA}</td>` : ''}
        <td class="ct-pdf">${m.cert ? `<button type="button" class="sg-btn sec mini" data-ct-pdf="${esc(m.municipio)}" aria-label="Descargar el PDF firmado de ${nom}">${ic('descargar')}PDF</button>` : CT_RAYA}</td></tr>`; }).join('')
      || `<tr class="ct-nada"><td colspan="${c1 ? 6 : 5}">Ninguna alcaldía coincide con la búsqueda.</td></tr>`;
    ctRaiz.querySelector('#ct-nota').textContent = `${ver.length} de ${C.munis.length} alcaldías. Abra una para ver sus respuestas.`;
  }

  function ctTablaSedes(filas){
    return `<div class="sg-tabla"><table class="sg-hoja ct-hoja ct-det"><thead><tr><th>Sede</th><th>Afectación</th><th>Respuesta</th><th>Quién interviene</th></tr></thead><tbody>${filas.map(s => { const r = s.respuesta || {};
      return `<tr><td><b>${esc(s.sede)}</b><small>${esc(s.institucion)} · ${esc(s.dane_sede)}</small></td><td>${esc(nivelTexto(s))}</td><td>${ctPunto(ctEstado(r))}</td><td>${esc(r.quien_interviene || '—')}${r.nombre_quien_interviene ? `<small>${esc(r.nombre_quien_interviene)}</small>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
  }

  // Un municipio del primer corte: su certificado, quién firmó, cuándo, lo que respondió por cada sede y las certificaciones reemplazadas.
  function ctVentanaC1(muni){
    const M = ctCorte1().munis.find(x => x.municipio === muni), c = CONF && CONF.municipios.find(x => x.municipio === muni);
    if (!c){ avisar(confError || 'No se pudieron traer las respuestas de este municipio.', 'error'); return; }
    const cargas = (c.certificaciones || []).filter(x => x.evento === 'CARGADO'), hora = f => new Date(f).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' });
    const dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`, viejas = cargas.filter(x => !c.cargado || x.id_certificacion !== c.cargado.id_certificacion);
    const v = ventana({ titulo: c2Cap(muni), sub: `Primer corte · ${ctNum(c.n_sedes)} ${c.n_sedes === 1 ? 'sede' : 'sedes'}`, ancho: 1000,
      html: `<div class="ct-vt"><div class="ct-vt-cab"><span class="sg-etiqueta a2-et ${M.p}">${CT_ETIQ[M.p]}</span>${M.cert ? `<button type="button" class="sg-btn prim" data-ct-id="${esc(M.cert.id_certificacion)}">${ic('descargar')}Descargar el certificado firmado</button>` : ''}</div>
        ${c.cargada_desactualizada ? '<p class="sg-aviso ambar">La certificación cargada no incluye los últimos cambios de las respuestas.</p>' : ''}
        <dl class="ct-dl">${dato('Alcalde', M.alcalde ? esc(av2Nombre(M.alcalde)) : 'Sin usuario activo')}${dato('Certificó el', M.fecha ? esc(hora(M.fecha)) : 'No ha cargado la certificación')}${dato('Entrega', M.entrega ? M.entrega.texto : '—')}${dato('Código de verificación', esc(M.codigo || c.codigo_actual || '—'))}${dato('Con intervención', `${ctNum(c.con_intervencion)} de ${ctNum(c.n_sedes)}`)}${dato('Sin intervención', ctNum(c.sin_intervencion))}</dl>
        <h3>Lo que respondió por cada sede</h3>${ctTablaSedes(CONF.sedes.filter(s => s.municipio === muni))}
        ${viejas.length ? `<h3>Certificaciones reemplazadas</h3><ul class="ct-viejas">${viejas.map(x => `<li><span>${esc(hora(x.fecha))}<small>Código ${esc(x.codigo_verificacion || '—')}</small></span><button type="button" class="sg-btn sec mini" data-ct-id="${esc(x.id_certificacion)}">${ic('descargar')}PDF</button></li>`).join('')}</ul>` : ''}</div>` });
    v.cuerpo.addEventListener('click', e => { const b = e.target.closest('[data-ct-id]'); if (b) descargarCertificadoUI(b.dataset.ctId, b); });
  }

  /* ─── La alcaldía: su certificado y sus sedes ─── */
  function ctSuyoHtml(C){
    const c = C.k === 'c1' ? C.cert : null, listo = C.k === 'c1' ? !!c : !!(C.mio && C.mio.etapa_corte2 === 'cargada');
    if (C.k === 'c2' && !listo) return '';
    return `<div class="ct-suyo">${ic('verificar')}<p><b>${listo ? (c ? `Su alcaldía certificó el ${esc(ctFecha(c.fecha))}` : 'Su alcaldía ya certificó este corte') : 'No hay una certificación cargada de su alcaldía en este corte'}</b>${c ? `<small>Código de verificación ${esc(c.codigo_verificacion || '—')}</small>` : ''}</p>
      ${listo ? `<button type="button" class="sg-btn sec" data-ct-mio="${C.k}">${ic('descargar')}Descargar el PDF firmado</button>` : ''}</div>`;
  }
  function ctSedesSuyasHtml(){
    return `<div class="ct-h"><h2>Lo que respondió por cada sede</h2></div>
      <div class="a2-barra"><input type="search" id="ct-busca" placeholder="Sede, institución o DANE" aria-label="Buscar sede, institución o código DANE" value="${esc(ctBusca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja ct-hoja ct-dif"><thead><tr><th>Sede</th><th>Respuesta</th><th>Quién interviene</th></tr></thead><tbody id="ct-filas"></tbody></table></div>
      <p class="ct-nota" id="ct-nota" role="status"></p>`;
  }
  function ctSedesFilas(tb){
    const todas = ctPest === 'c1' ? ((ctD.c1.propio && ctD.c1.propio.sedes) || []).map(s => ({ dane: s.dane_sede, sede: s.sede, ie: s.institucion, r: s }))
      : ctD.tab.filas.map(f => ({ dane: f.dane_sede, sede: f.sede, ie: f.institucion || '', r: ctResp2(f) }));
    const q = normalizar(ctBusca), ver = todas.filter(s => !q || normalizar([s.sede, s.ie, s.dane].join(' ')).includes(q));
    tb.innerHTML = ver.map(s => `<tr class="click" data-ct-s="${esc(s.dane)}"><td><button type="button" class="a2-nom">${esc(s.sede)}</button><small>${esc(s.ie)}</small></td><td>${ctPunto(ctEstado(s.r))}</td><td>${esc((s.r && s.r.quien_interviene) || '—')}</td></tr>`).join('')
      || '<tr class="ct-nada"><td colspan="3">Ninguna sede coincide con la búsqueda.</td></tr>';
    ctRaiz.querySelector('#ct-nota').textContent = `${ver.length} de ${todas.length} sedes.`;
  }

  // Una sede en los dos cortes, lado a lado.
  function ctVentanaSede(dane){
    const f = ctD.tab && ctD.tab.filas && ctD.tab.filas.find(x => String(x.dane_sede) === String(dane)), a = ctAntes()[dane];
    if (!f && !a) return;
    const hoy = f && ctResp2(f), dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    const lado = (t, r, x) => `<section class="ct-lado"><h3>${t}</h3>${r && r.tiene_intervencion ? `${ctPunto(ctEstado(r))}<dl class="ct-dl">${r.tiene_intervencion === 'Sí' ? dato('Quién interviene', esc(r.quien_interviene || '—') + (r.nombre_quien_interviene ? ` (${esc(r.nombre_quien_interviene)})` : '')) : ''}${x || ''}</dl>` : '<p class="ct-nota">Sin responder.</p>'}</section>`;
    const extra = hoy && hoy.tiene_intervencion === 'Sí' ? (f.valor ? dato('Valor de la obra', '$ ' + ctNum(f.valor)) : '') + (f.f_terminacion ? dato(f.term_estimada ? 'Terminación estimada' : 'Terminó el', esc(ctFecha(f.f_terminacion))) : '') : '';
    ventana({ titulo: (f && f.sede) || a.sede, sub: [(a && a.institucion) || (f && f.institucion), f && c2Cap(f.municipio), 'DANE ' + dane].filter(Boolean).join(' · '), ancho: 720,
      html: `<div class="ct-lados">${lado('Primer corte', a)}${lado('Segundo corte', hoy, extra)}</div>` });
  }

  /* ─── Qué cambió ─── */
  function ctDifHtml(){
    const L = ctCambios(), n = k => L.filter(x => x.mov === k).length, total = ctD.tab.filas.length;
    if (!L.length) return '<div class="sg-vacio"><b>Todavía no hay qué comparar</b><p>Cuando una sede se responda en el segundo corte, aquí se verá qué cambió frente al primero.</p></div>';
    const cambio = L.length - n('igual');
    return `<div class="vd ct-vd"><div class="vd-kpi">${ctCifra(L.length, 'sedes para comparar', 'con respuesta en los dos cortes', total)}${ctCifra(cambio, 'cambiaron', ctPct(cambio, L.length) + ' de las comparadas')}${ctCifra(n('empezo') + n('avanzo'), 'empezaron o avanzaron', 'frente al primer corte')}${ctCifra(n('volvio') + n('dejo'), 'por confirmar', 'volvieron atrás o ya no reportan obra')}</div></div>
      <div class="ct-h"><h2>De dónde venían y cómo están</h2></div>${ctCintas(L)}
      <div class="ct-h"><h2>Sede por sede</h2></div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar por tipo de cambio"><button type="button" class="sg-chip" data-ct-mv="todos" aria-pressed="${ctMov === 'todos'}">Las que cambiaron <span class="c">${cambio}</span></button>${CT_MOV.map(m => n(m.k) ? `<button type="button" class="sg-chip" data-ct-mv="${m.k}" aria-pressed="${ctMov === m.k}">${m.t} <span class="c">${n(m.k)}</span></button>` : '').join('')}</div>
        <input type="search" id="ct-busca" placeholder="Sede, municipio o DANE" aria-label="Buscar sede, municipio o código DANE" value="${esc(ctBusca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja ct-hoja ct-dif"><thead><tr><th>Sede</th><th>Primer corte</th><th>Segundo corte</th><th>Qué pasó</th></tr></thead><tbody id="ct-filas"></tbody></table></div>
      <p class="ct-nota" id="ct-nota" role="status"></p><p class="ct-mas" id="ct-mas"></p>`;
  }

  // Cintas del primer corte al segundo: el ancho de cada una es cuántas sedes hicieron ese paso.
  function ctCintas(L){
    const H = 360, HUECO = 14, MIN = 30;
    const lado = k => {
      const es = CT_TODOS.slice().reverse().filter(e => L.some(x => x[k] === e)), libre = Math.max(0, H - HUECO * (es.length - 1) - MIN * es.length), out = {}; let y = 0;
      es.forEach(e => { const n = L.filter(x => x[k] === e).length, h = MIN + libre * n / L.length; out[e] = { y, h, n, usa: 0 }; y += h + HUECO; });
      return out;
    };
    const A = lado('e1'), B = lado('e2'), p1 = n => n.toFixed(1); let d = '';
    Object.keys(A).forEach(a => Object.keys(B).forEach(b => {
      const n = L.filter(x => x.e1 === a && x.e2 === b).length; if (!n) return;
      const p = A[a], q = B[b], h1 = p.h * n / p.n, h2 = q.h * n / q.n, y1 = p.y + p.usa, y2 = q.y + q.usa; p.usa += h1; q.usa += h2;
      d += `<path class="${a === b ? 'igual' : 'mueve'}" fill="${ctColor(b)}" d="M0 ${p1(y1)}C50 ${p1(y1)} 50 ${p1(y2)} 100 ${p1(y2)}V${p1(y2 + h2)}C50 ${p1(y2 + h2)} 50 ${p1(y1 + h1)} 0 ${p1(y1 + h1)}Z"><title>${esc(a)} → ${esc(b)}: ${n}</title></path>`;
    }));
    const col = (o, cl) => `<ul class="ct-nodos ${cl}">${Object.entries(o).map(([e, x]) => `<li style="top:${p1(x.y)}px;height:${p1(x.h)}px;--c:${ctColor(e)}"><b>${ctNum(x.n)}</b><span>${esc(e)}</span></li>`).join('')}</ul>`;
    return `<figure class="ct-cintas"><div class="ct-cintas-t" aria-hidden="true"><span>Primer corte</span><span>Segundo corte</span></div>
      <div class="ct-lienzo" style="height:${H}px">${col(A, 'izq')}<svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${d}</svg>${col(B, 'der')}</div>
      <figcaption>Entre más ancha la cinta, más sedes. Las cintas tenues siguen en la misma etapa; las de color fuerte cambiaron.</figcaption></figure>`;
  }

  function ctDifFilas(tb){
    const q = normalizar(ctBusca), L = ctCambios().filter(x => (ctMov === 'todos' ? x.mov !== 'igual' : x.mov === ctMov) && (!q || normalizar([x.f.sede, x.f.municipio, x.a.institucion, x.f.dane_sede].join(' ')).includes(q)));
    tb.innerHTML = L.slice(0, ctVer).map(x => { const m = CT_MOV.find(k => k.k === x.mov);
      return `<tr class="click" data-ct-s="${esc(x.f.dane_sede)}"><td><button type="button" class="a2-nom">${esc(x.f.sede)}</button><small>${esc(c2Cap(x.f.municipio))}</small></td><td data-t="Antes">${ctPunto(x.e1)}</td><td data-t="Ahora">${ctPunto(x.e2)}</td><td class="ct-que${m.ojo ? ' ojo' : ''}">${m.u}</td></tr>`; }).join('')
      || '<tr class="ct-nada"><td colspan="4">Ninguna sede con ese cambio.</td></tr>';
    ctRaiz.querySelector('#ct-nota').textContent = `${ctNum(Math.min(ctVer, L.length))} de ${ctNum(L.length)} sedes.`;
    ctRaiz.querySelector('#ct-mas').innerHTML = L.length > ctVer ? '<button type="button" class="sg-btn sec" data-ct-mas>Ver más sedes</button>' : '';
  }

  /* ─── Eventos ─── */
  function ctCambiar(p, foco){
    if (p === ctPest) return;
    ctPest = p; ctFiltro = 'todos'; ctBusca = ''; ctMov = 'todos'; ctVer = CT_PASO;
    ctPanel();
    if (foco) ctRaiz.querySelector('#ct-t-' + p).focus();
  }
  function ctTecla(ev){
    if (!ev.target.closest('.ct-tab')) return;
    const ks = Object.keys(CT_NOMBRE), i = ks.indexOf(ctPest), j = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? ks.length - 1 : null;
    if (j == null) return;
    ev.preventDefault(); ctCambiar(ks[(j + ks.length) % ks.length], true);
  }
  function ctClic(ev){
    const de = s => ev.target.closest(s); let b;
    if ((b = de('[data-ct-p]'))) ctCambiar(b.dataset.ctP);
    else if (de('[data-ct-otra]')) pintarCortes(ctRaiz.parentElement);
    else if ((b = de('[data-ct-ir]'))) irA(b.dataset.ctIr);
    else if (de('[data-ct-excel]')) exportarConfirmaciones();
    else if ((b = de('[data-ct-amb]'))){ ctAmbito = b.dataset.ctAmb; ctPanel(); ctRaiz.querySelector(`[data-ct-amb="${ctAmbito}"]`).focus(); }
    else if ((b = de('[data-ct-f],[data-ct-mv]'))){
      if (b.dataset.ctF) ctFiltro = b.dataset.ctF; else ctMov = b.dataset.ctMv;
      ctVer = CT_PASO;
      b.parentElement.querySelectorAll('.sg-chip').forEach(x => x.setAttribute('aria-pressed', x === b));
      ctLista();
    }
    else if (de('[data-ct-mas]')){ ctVer += CT_PASO; ctLista(); }
    else if ((b = de('[data-ct-mio]'))) b.dataset.ctMio === 'c1' ? descargarCertificadoUI(ctD.c1.propio.certificacion.id_certificacion, b) : av2Descargar(ctD.tab.filas[0].municipio, b);
    else if ((b = de('[data-ct-pdf]'))){
      if (ctPest === 'c2') av2Descargar(b.dataset.ctPdf, b);
      else descargarCertificadoUI(ctCorte1().munis.find(m => m.municipio === b.dataset.ctPdf).cert.id_certificacion, b);
    }
    else if ((b = de('tr[data-ct-m]'))) ctPest === 'c1' ? ctVentanaC1(b.dataset.ctM) : av2Ventana(b.dataset.ctM);
    else if ((b = de('tr[data-ct-s]'))) ctVentanaSede(b.dataset.ctS);
  }

  /* ─── Plazo del primer corte y exportación (vienen de avance.js, sin cambios de criterio) ───
     «A tiempo» = la PRIMERA certificación cargada antes del plazo original (D-53). Si después rehízo el PDF, no pierde la marca. */
  function entregaPlazo(m){
    const cargas = (m.certificaciones || []).filter(c => c.evento === 'CARGADO').map(c => new Date(c.fecha)).filter(d => !isNaN(d)).sort((x, y) => x - y);
    if (!cargas.length) return { clave: 'sin', texto: 'Sin cargar', primera: null };
    const aTiempo = cargas[0] <= new Date(CONFIRMACION_PLAZO_ORIGINAL_FIN);
    return { clave: aTiempo ? 'a-tiempo' : 'ampliacion', texto: aTiempo ? 'A tiempo' : 'En la ampliación', primera: cargas[0] };
  }
  const ENC_CONF_CSV = ['DANE sede', 'Municipio', 'Institución', 'Sede', 'Nivel de afectación (censo)',
    '¿Intervención terminada o en proceso?', 'Quién interviene', 'Nombre de quién interviene', 'Estado de la obra',
    'Registrado por', 'Fecha de registro', 'Estado del municipio', 'Código de verificación vigente',
    'Primera carga', 'Entrega', 'Certificación vigente (carga)', 'Plazo aplicado'];
  function exportarConfirmaciones(){
    if (!CONF) return;
    const porMuni = {};
    CONF.municipios.forEach(m => { const e = entregaPlazo(m); porMuni[m.municipio] = [(ESTADO_CONF[m.estado] || [0, ''])[1], m.codigo_actual || '', e.primera ? fechaCSV(e.primera) : '', e.texto, m.cargado ? fechaCSV(m.cargado.fecha) : '',
      e.clave === 'a-tiempo' ? `Original (${CONFIRMACION_PLAZO_ORIGINAL})` : e.clave === 'ampliacion' ? 'Ampliación' : '']; });
    descargarCSV(`primer-corte_respuestas_${hoyArchivo()}.csv`, ENC_CONF_CSV, CONF.sedes.map(s => { const r = s.respuesta || {};
      return [s.dane_sede, s.municipio, s.institucion, s.sede, nivelTexto(s), r.tiene_intervencion || 'Sin responder', r.quien_interviene || '', r.nombre_quien_interviene || '', r.estado_obra || '', r.registrado_por || '', fechaCSV(r.fecha_registro), ...(porMuni[s.municipio] || [])]; }));
  }
