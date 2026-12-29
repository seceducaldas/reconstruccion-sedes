/* app/js/inicio_sed.js — Inicio de la Secretaría con el corte 2 abierto (2026-12-02): cómo va hoy, lo pendiente y los accesos.
   Script clásico: solo declaraciones, prefijos is / IS_. Estilos: css/inicio.css (.is-).
   Entrada pública: pintarInicioSed(contenedor). La llama modulos.js al entrar, para Administrador, Infraestructura, Planeación, Verificador y Consulta. Infra, Planeación y Admin ven arriba «Lo que le toca» (cola de Autorización).
   Backend: una sola petición, avanceCorte2 (la misma de avance2.js). Los presupuestos salen de SEDES, que ya se pide al ingresar. */

  let isRaiz = null;

  const isVe = v => ROLES[rol].ve.includes(v);

  async function pintarInicioSed(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'is';
    contenedor.replaceChildren(raiz);
    isRaiz = raiz;
    raiz.addEventListener('click', isClic);
    raiz.innerHTML = isHeroe(null) + '<div id="is-toca"></div><p class="is-carga" role="status">Consultando cómo va el corte 2…</p>';
    isCopi(raiz, 'neutral');
    const pToca = ['admin', 'infra', 'planea'].includes(rol) ? isCola() : null;
    if (rol === 'infra'){ // su trabajo es la cola de Autorización: no se le muestra el avance del corte 2
      raiz.querySelector('.is-carga').remove();
      raiz.insertAdjacentHTML('beforeend', `<div class="is-cols"><aside><h2>Accesos</h2><div class="is-accesos">${isAccesos()}</div></aside></div>`);
      isToca(raiz, pToca ? await pToca : null);
      return;
    }
    let r = null, error = '';
    try { r = await backend('avanceCorte2', { token: sesion.token }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
    catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
    if (raiz !== isRaiz || !raiz.isConnected) return;
    if (error){
      raiz.querySelector('.is-carga').outerHTML = `<div class="is-falla" role="alert"><b>No se pudo consultar el avance del corte 2</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-is-reintentar>Reintentar</button></div>`;
      return;
    }
    const d = isResumen(r);
    menuConteo('avance2', `${d.car.length} de ${d.ms.length}`);
    raiz.innerHTML = isHeroe(d) + (d.ms.length ? '' : '<div id="is-toca"></div>') + isCuerpo(d); // con avance, «Lo que le toca» va dentro de la misma franja verde
    isCopi(raiz, d.ms.length && d.car.length === d.ms.length ? 'alegria' : 'neutral');
    isToca(raiz, pToca ? await pToca : null);
    if (raiz !== isRaiz || !raiz.isConnected) return;
    isPresupuestos(raiz);
  }

  function isResumen(r){
    const ms = r.municipios || [], de = e => ms.filter(m => m.etapa === e), suma = k => ms.reduce((a, m) => a + (Number(m[k]) || 0), 0);
    const cierre = new Date(r.cierre), falta = cierre - Date.now();
    return { ms, cierre, falta, sin: de('sin_empezar'), res: de('respondiendo'), pdf: de('falta_cargar'), car: de('cargada'), des: de('desactualizada'),
      sedes: av2Total(ms, av2ACargo), respondidas: av2Total(ms, av2Hechas), topNota: av2TopNota(ms), ies: suma('instituciones'), rectores: suma('rectores_confirmados') };
  }

  function isHeroe(d){
    const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const nombre = String((sesion && sesion.nombre) || '').trim().split(/\s+/)[0];
    let frase = 'Este es el inicio de la Secretaría.', reloj = '';
    if (d && d.ms.length){
      frase = d.car.length === d.ms.length ? `Los ${d.ms.length} municipios ya cargaron su certificación del corte 2.`
        : d.car.length ? `${d.car.length} de ${d.ms.length} municipios ya ${d.car.length === 1 ? 'cargó' : 'cargaron'} su certificación del corte 2.` : 'Ningún municipio ha cargado todavía su certificación del corte 2.';
    }
    if (d && !isNaN(d.cierre)){
      const dias = Math.floor(d.falta / 864e5), horas = Math.max(0, Math.floor(d.falta / 36e5));
      const fecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(d.cierre);
      reloj = d.falta <= 0 ? `<div class="is-reloj"><b>Cerrado</b><span>El plazo terminó el ${esc(fecha)}</span></div>`
        : `<div class="is-reloj"><b>${dias >= 1 ? dias : horas}</b><span>${dias >= 1 ? (dias === 1 ? 'día' : 'días') : (horas === 1 ? 'hora' : 'horas')} para el cierre<small>${esc(fecha)}</small></span></div>`;
    }
    return `<header class="is-heroe"><div class="is-copi"></div><div class="is-saludo"><h1>${saludo}${nombre ? ', ' + esc(nombre) : ''}</h1><p>${frase}</p></div>${reloj}</header>`;
  }

  function isCopi(raiz, cara){
    const caja = raiz.querySelector('.is-copi');
    if (caja && typeof copiFigura === 'function') copiFigura(caja, { ancho: 112, cara, antena: 'reposo', saluda: cara === 'alegria' || !raiz.querySelector('.is-carga') });
  }

  function isCuerpo(d){
    if (!d.ms.length) return '<div class="sg-vacio"><b>Todavía no hay municipios en el corte 2</b>Cuando se importe la tabla del plan, aquí verá el avance de cada alcaldía.</div>';
    const pct = (n, de) => !de ? 0 : n >= de ? 100 : Math.min(99, Math.round(100 * n / de)); // igual que en «Avance por municipio»
    const cifra = (icono, n, de, texto, conjunto) => `<div class="vd-k"><span class="vd-k-i">${ic(icono)}</span><span class="vd-k-n">${formatNum(n, 0)}<small> de ${formatNum(de, 0)}</small></span><span class="vd-k-l">${texto}</span>
      <span class="a2-pct"><span class="vd-barra" aria-hidden="true"><i style="width:${pct(n, de)}%"></i></span><b>${pct(n, de)}&nbsp;%</b></span><span class="vd-k-s">${conjunto}</span></div>`;
    const nombres = l => { const v = l.slice(0, 5).map(m => av2Nombre(m.municipio)), mas = l.length - v.length; return v.join(', ') + (mas > 0 ? ` y ${mas} más` : ''); };
    const pend = (tono, l, uno, varios, paso) => l.length ? isFila(tono, l.length, l.length === 1 ? uno : varios, esc(nombres(l)), `data-is-etapa="${paso}"`) : '';
    const filas = pend('des', d.des, 'municipio cambió respuestas: debe certificar otra vez', 'municipios cambiaron respuestas: deben certificar otra vez', 'des')
      + pend('sin', d.sin, 'municipio no ha empezado', 'municipios no han empezado', 'sin')
      + pend('pdf', d.pdf, 'municipio respondió todo: falta la firma', 'municipios respondieron todo: falta la firma', 'pdf')
      + pend('res', d.res, 'municipio está respondiendo', 'municipios están respondiendo', 'res');
    const ult = d.ms.filter(m => m.ultima_respuesta).sort((a, b) => (a.ultima_respuesta < b.ultima_respuesta ? 1 : -1)).slice(0, 4);
    return `<section class="vd is-vd" aria-label="Lo que le toca y avance del corte 2"><div id="is-toca"></div><h2 class="vd-tit">Avance del corte 2</h2><div class="vd-kpi">
        ${cifra('firma', d.car.length, d.ms.length, 'municipios certificaron', 'con el PDF firmado en el sistema')}
        ${cifra('escuela', d.respondidas, d.sedes, 'sedes respondidas', d.topNota)}
        ${cifra('rector', d.rectores, d.ies, 'rectores confirmados', 'uno por cada institución educativa')}</div></section>
      <div class="is-cols"><section aria-labelledby="is-pend"><h2 id="is-pend">Lo que falta</h2>
          <div class="is-lista" id="is-lista">${filas || `<div class="is-bien">${ic('bien')}<span>Todos los municipios tienen su certificación al día.</span></div>`}</div></section>
        <aside><h2>Accesos</h2><div class="is-accesos">${isAccesos()}</div>
          ${ult.length ? `<h2>Últimos en responder</h2><ul class="is-ult">${ult.map(m => `<li><button type="button" data-is-muni="${esc(m.municipio)}"><b>${esc(av2Nombre(m.municipio))}</b><span>${esc(hace(m.ultima_respuesta))}</span></button></li>`).join('')}</ul>` : ''}</aside></div>`;
  }

  const isAcceso = (v, icono, t, s) => isVe(v) ? `<button type="button" class="is-acceso" data-is-ir="${v}"><span class="is-ic">${ic(icono)}</span><span><b>${t}</b><small>${s}</small></span></button>` : '';
  const isAccesos = () => (rol === 'infra' || rol === 'planea' ? isAcceso('autoriza', 'sello', 'Autorización de sedes', 'Del soporte a la entrega') : '') + isAcceso('avance2', 'avance', 'Avance por municipio', 'Sede por sede, en solo lectura')
    + isAcceso('plan', 'tabla', 'Tabla del plan', ROLES[rol].edita || ROLES[rol].verifica ? 'Buscar, filtrar y editar' : 'Buscar y filtrar')
    + isAcceso('tablero3d', 'mapa', 'Tablero de Caldas', 'Mapa y gráficas') + isAcceso('cortes', 'corte', 'Cortes', 'Resultados, certificados y cambios');

  // «Lo que le toca»: la cola de Autorización de quien decide o conceptúa (infra, planea y admin). Una petición aparte; si falla, no se muestra.
  async function isCola(){
    if (!VER_AUTORIZACION) return null;
    try { const r = await backend('listarAutorizaciones', { token: sesion.token }); return r && r.ok ? r.sedes || [] : null; } catch (err) { return null; }
  }
  function isToca(raiz, sedes){
    const caja = raiz.querySelector('#is-toca');
    if (!caja || !sedes || raiz !== isRaiz) return;
    const n = p => sedes.filter(s => s.paso === p).length, fin = n('firma') + n('entrega');
    const conc = rol !== 'planea' ? n('concepto') : 0, dec = rol !== 'infra' ? n('decision') : 0, cert = rol !== 'infra' ? fin : 0;
    const fila = (c, paso, uno, varios, det) => c ? `<button type="button" class="vd-k" data-is-au="${paso}"><span class="vd-k-i">${ic('sello')}</span><span class="vd-k-n">${formatNum(c, 0)}</span><span class="vd-k-l">${c === 1 ? uno : varios}</span><span class="vd-k-s">${det}</span></button>` : '';
    const filas = fila(conc, 'concepto', 'sede espera su concepto', 'sedes esperan su concepto', 'Ya tienen soporte de la alcaldía')
      + fila(dec, 'decision', 'sede espera su decisión', 'sedes esperan su decisión', 'Ya tienen concepto de Infraestructura')
      + fila(cert, n('firma') ? 'firma' : 'entrega', 'certificado por firmar o entregar', 'certificados por firmar o entregar', 'Aprobadas, falta el certificado firmado o su entrega');
    const cont = `<h2 class="vd-tit" id="is-toca-t">Lo que le toca</h2>${filas ? `<div class="vd-kpi">${filas}</div>` : '<p class="vd-sub">Nada pendiente en autorización</p>'}`;
    caja.innerHTML = caja.closest('.vd') ? cont : `<section class="vd is-vd" aria-labelledby="is-toca-t">${cont}</section>`;
  }

  const isFila = (tono, n, texto, detalle, attr) => `<button type="button" class="is-pend ${tono}" ${attr}><b>${formatNum(n, 0)}</b><span>${texto}<small>${detalle}</small></span>${ic('der')}</button>`;

  // Presupuestos por verificar y hallazgos: solo con lo que ya está en memoria o viene en camino desde el ingreso, y si el rol los ve.
  async function isPresupuestos(raiz){
    if (!isVe('verif') || ROLES[rol].sinSedes) return;
    if (!SEDES) { try { await cargarSedes(); } catch (err) { return; } }
    const lista = raiz.querySelector('#is-lista');
    if (raiz !== isRaiz || !lista || !SEDES) return;
    const n = SEDES.filter(s => s.presupuesto && s.presupuesto.estado === 'RADICADO').length;
    const h = HALLAZGOS && isVe('hallazgos') ? hallazgosPendientes(HALLAZGOS).length : 0;
    const filas = (n ? isFila('pre', n, n === 1 ? 'presupuesto por verificar' : 'presupuestos por verificar', 'Esperan el concepto de la Secretaría', 'data-is-ir="verif"') : '')
      + (h ? isFila('pre', h, h === 1 ? 'hallazgo abierto' : 'hallazgos abiertos', 'En los presupuestos cargados', 'data-is-ir="hallazgos"') : '');
    if (filas) lista.insertAdjacentHTML('beforeend', filas);
  }

  function isClic(ev){
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-is-reintentar')) pintarInicioSed(isRaiz.parentElement);
    else if (b.dataset.isAu) autorizaIrPaso(b.dataset.isAu);
    else if (b.dataset.isIr) irA(b.dataset.isIr);
    else if (b.dataset.isEtapa){ av2Filtro = b.dataset.isEtapa; irA('avance2'); }
    else if (b.dataset.isMuni) av2Ventana(b.dataset.isMuni);
  }
