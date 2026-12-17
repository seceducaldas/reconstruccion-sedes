/* app/js/resumen.js — «Resumen de los lunes» (ideas 9.6 y §7 de IDEAS_9_10_ESPEC, 2026-12-09): estado del envío, pendientes de la jefatura y vista previa «Ver como». Solo Administrador.
   Script clásico: ámbito global compartido; prefijo rsl. Backend: resumenLunes {token, ver, municipio} → {ok, ver, municipio, asunto, cuerpo, secciones, vacio, programado, ultimo_envio,
   pendientes, destinatarios, destinos, municipios}; guardarPendienteJefatura {token, texto} → {ok, pendiente}; resolverPendienteJefatura {token, id} → {ok}.
   No envía nada. Estilos: css/seguimiento.css (.rsl-). Entrada: pintarResumen(contenedor). */

  const RSL_VISTAS = [['jefatura', 'Jefatura'], ['INFRAESTRUCTURA', 'Infraestructura'], ['PLANEACION', 'Planeación'], ['CONSULTA', 'Consulta'], ['alcaldia', 'Alcaldía'], ['VERIFICADOR', 'Otro verificador']].filter(v => INFRA_ACTIVA || v[0] !== 'INFRAESTRUCTURA'); // D-81
  const RSL_MAX = 10;
  let rslRaiz = null, rslDatos = null, rslVer = 'jefatura', rslMuni = '', rslBorrador = '', rslErrP = '', rslErrV = '', rslArmado = null, rslTimer = 0;
  const rslNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const rslPl = (n, uno, varios) => rslNum(n) + ' ' + (Number(n) === 1 ? uno : varios);
  const rslFecha = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(d).replace(' a las ', ', '); };
  const rslDia = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' }).format(d); };
  const rslEstado = e => ({ ENVIADO: 'enviado', ERROR: 'con error' }[String(e).toUpperCase()] || String(e || '').toLowerCase());
  const rslEncabezado = () => encabezado({ icono: 'calendario', titulo: 'Resumen de los lunes', sub: 'Cada lunes a las 7 a. m. le llega un correo a cada persona del sistema según su rol, y el completo a la jefatura.',
    acciones: '<button type="button" class="sg-btn sec" data-rsl-otra>Actualizar</button>' });

  async function rslPedir(ver, muni){
    const d = { token: sesion.token, ver };
    if (ver === 'alcaldia' && muni) d.municipio = muni;
    try { const r = await backend('resumenLunes', d); return (r && r.ok) ? r : { ok: false, error: (r && r.error) || 'No se pudo consultar el servidor.' }; }
    catch (err) { return { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
  }

  async function pintarResumen(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'rsl';
    contenedor.replaceChildren(raiz);
    rslRaiz = raiz;
    rslArmado = null; clearTimeout(rslTimer);
    raiz.addEventListener('click', rslClic);
    raiz.addEventListener('change', rslCambio);
    raiz.addEventListener('input', rslEntrada);
    raiz.addEventListener('submit', rslEnviar);
    if (rol !== 'admin'){ raiz.innerHTML = rslEncabezado() + '<div class="sg-vacio" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
    raiz.innerHTML = rslEncabezado() + '<p class="rsl-carga" role="status">Armando el resumen…</p>';
    const r = await rslPedir(rslVer, rslMuni);
    if (raiz !== rslRaiz || !raiz.isConnected) return;
    if (!r.ok){
      raiz.querySelector('.rsl-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo armar el resumen</b><p>${esc(r.error)}</p><button type="button" class="sg-btn prim" data-rsl-otra>Reintentar</button></div>`;
      return;
    }
    rslDatos = r; rslVer = r.ver || rslVer; rslMuni = r.municipio || rslMuni;
    rslPintar();
  }

  function rslEstadoFicha(r){
    const n = Number(r.destinos) || 0, u = r.ultimo_envio, d = r.destinatarios || {};
    const est = (ok, texto) => `<li class="rsl-est"><span class="sg-etiqueta ${ok ? 'ok' : 'ambar'}">${ok ? 'Listo' : 'Falta'}</span><span>${texto}</span></li>`;
    const partes = [`jefatura ${rslNum(d.jefatura)}`, `Infraestructura ${rslNum(d.infraestructura)}`, `Planeación ${rslNum(d.planeacion)}`].filter(x => INFRA_ACTIVA || !x.startsWith('Infra'));
    if (Number(d.verificador) > 0) partes.push(`otros verificadores ${rslNum(d.verificador)}`);
    partes.push(`Consulta ${rslNum(d.consulta)}`, `alcaldías ${rslNum(d.alcaldias)}`);
    const om = Number(d.omitidos) || 0;
    return `<section class="sg-ficha rsl-estado" aria-labelledby="rsl-e"><h2 id="rsl-e">Estado del envío</h2><ul>
        ${est(r.programado, r.programado ? 'Programado' : 'No programado: falta correr <code>configurarResumenLunes()</code> en Apps Script')}
        ${est(n > 0, n > 0 ? `${rslPl(n, 'correo', 'correos')}: ${partes.join(' · ')}` : 'Todavía no hay a quién enviarlo: falta un usuario activo con correo o la propiedad <code>CORREOS_RESUMEN_LUNES</code>')}
        ${Number(r.propiedad) > 0 ? '' : '<li class="rsl-est"><span class="sg-etiqueta ambar">Aviso</span><span>Para que le llegue al jefe, ponga su correo en la propiedad <code>CORREOS_RESUMEN_LUNES</code> del Apps Script.</span></li>'}
        ${om > 0 ? `<li class="rsl-est"><span class="sg-etiqueta ambar">Aviso</span><span>${rslNum(om)} ${om === 1 ? 'usuario activo no lo recibe' : 'usuarios activos no lo reciben'} (sin correo válido o sin municipio del plan).</span></li>` : ''}
        <li class="rsl-est"><span class="sg-etiqueta gris">Último</span><span>${u ? `Último envío: ${esc(rslFecha(u.fecha))}, ${esc(rslEstado(u.estado))}` : 'Todavía no se ha enviado'}</span></li></ul></section>`;
  }

  function rslPendientes(r){
    const p = r.pendientes || [], lleno = p.length >= RSL_MAX;
    const lista = p.length ? `<ul class="rsl-pend">${p.map(x => `<li><div class="rsl-pt"><span>${esc(x.texto)}</span><small>${esc(x.por || 'Sin nombre')}, ${esc(rslDia(x.fecha))}</small></div>
        <button type="button" class="sg-btn sec" data-rsl-res="${esc(x.id)}">Resuelto<span class="sg-oculto-visual">: ${esc(x.texto)}</span></button></li>`).join('')}</ul>`
      : '<p class="rsl-nada">No hay pendientes anotados.</p>';
    return `<section class="sg-ficha" aria-labelledby="rsl-p"><h2 id="rsl-p">Pendientes de la jefatura</h2>
      <p class="rsl-ayuda">Salen de primeros en «Necesita su decisión» del correo de la jefatura hasta que los marque resueltos.</p>${lista}
      <form class="rsl-form" data-rsl-form autocomplete="off"><label class="sg-campo"><span>Nuevo pendiente <em class="rsl-cuenta" data-rsl-cuenta>${rslBorrador.length} de 200</em></span>
        <input type="text" name="texto" maxlength="200" value="${esc(rslBorrador)}"${lleno ? ' disabled' : ''}></label>
        <button type="submit" class="sg-btn prim"${lleno ? ' disabled' : ''}>Agregar</button></form>
      ${lleno ? `<p class="rsl-aviso">Ya hay ${RSL_MAX} pendientes: marque alguno como resuelto antes de agregar otro.</p>` : ''}
      <p class="rsl-err" role="alert"${rslErrP ? '' : ' hidden'}>${esc(rslErrP)}</p></section>`;
  }

  function rslVista(r){
    const d = r.destinatarios || {};
    const vistas = RSL_VISTAS.filter(v => v[0] !== 'VERIFICADOR' || Number(d.verificador) > 0);
    const chips = vistas.map(v => `<button type="button" class="sg-chip" data-rsl-ver="${v[0]}" aria-pressed="${rslVer === v[0]}">${v[1]}</button>`).join('');
    const sel = rslVer === 'alcaldia' ? `<label class="sg-campo rsl-muni"><span>Municipio</span><select data-rsl-muni>${(r.municipios || []).map(m => `<option value="${esc(m)}"${m === rslMuni ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>` : '';
    return `<section class="sg-ficha" aria-labelledby="rsl-v"><h2 id="rsl-v">Vista previa</h2>
      <div class="rsl-ver"><span class="rsl-vl" id="rsl-vl">Ver como</span><div class="sg-chips" role="group" aria-labelledby="rsl-vl">${chips}</div>${sel}</div>
      <p class="rsl-err" role="alert"${rslErrV ? '' : ' hidden'}>${esc(rslErrV)}</p>
      ${r.vacio ? '<p class="rsl-vacio" role="status">Esta semana no le llega correo a este perfil: no hay nada que contarle.</p>' : ''}
      <p class="rsl-asunto"><span>Asunto</span><b>${esc(r.asunto)}</b></p><p class="rsl-nota">Cada correo empieza con el nombre de la persona.</p>
      <div class="rsl-sec">${(r.secciones || []).map(s => `<article class="rsl-s"><h3>${esc(s.titulo)}</h3><ul>${(s.lineas || []).map(l => `<li>${esc(l)}</li>`).join('')}</ul></article>`).join('')}</div>
      <details class="rsl-texto"><summary>Ver el texto completo del correo</summary><pre>${esc(r.cuerpo)}</pre></details></section>`;
  }

  function rslPintar(foco){
    if (!rslRaiz) return;
    rslArmado = null; clearTimeout(rslTimer);
    rslRaiz.innerHTML = rslEncabezado() + rslEstadoFicha(rslDatos) + rslPendientes(rslDatos) + rslVista(rslDatos);
    if (foco){ const c = rslRaiz.querySelector(foco); if (c) c.focus(); }
  }

  // Cambia el «Ver como» o el municipio; si falla, deja lo que había y avisa en línea.
  async function rslVer_(ver, muni){
    const antes = [rslVer, rslMuni];
    rslErrV = '';
    const sec = rslRaiz.querySelector('[aria-labelledby=rsl-v]'); if (sec) sec.setAttribute('aria-busy', 'true');
    const r = await rslPedir(ver, muni);
    if (!rslRaiz || !rslRaiz.isConnected) return;
    if (!r.ok){ rslVer = antes[0]; rslMuni = antes[1]; rslErrV = r.error; rslPintar(); return; }
    rslDatos = r; rslVer = r.ver || ver; rslMuni = r.municipio || muni || '';
    rslPintar(`[data-rsl-ver="${rslVer}"]`);
  }

  function rslClic(ev){
    const t = ev.target; let x;
    if (t.closest('[data-rsl-otra]')) pintarResumen(rslRaiz.parentElement);
    else if ((x = t.closest('[data-rsl-ver]'))){ if (x.dataset.rslVer !== rslVer) rslVer_(x.dataset.rslVer, rslMuni); }
    else if ((x = t.closest('[data-rsl-res]'))) rslResolver(x);
  }
  function rslCambio(ev){ if (ev.target.matches('[data-rsl-muni]')) rslVer_('alcaldia', ev.target.value); }
  function rslEntrada(ev){
    if (ev.target.name === 'texto'){ rslBorrador = ev.target.value; const c = rslRaiz.querySelector('[data-rsl-cuenta]'); if (c) c.textContent = `${rslBorrador.length} de 200`; }
  }

  function rslError(msg){ rslErrP = msg || ''; const e = rslRaiz.querySelector('[aria-labelledby=rsl-p] .rsl-err'); if (e){ e.textContent = rslErrP; e.hidden = !rslErrP; } }

  // Recarga la vista previa tras agregar o resolver, conservando el «Ver como».
  async function rslRefrescar(foco){
    const r = await rslPedir(rslVer, rslMuni);
    if (!rslRaiz || !rslRaiz.isConnected) return;
    if (r.ok){ rslDatos = r; rslVer = r.ver || rslVer; rslMuni = r.municipio || rslMuni; } else rslErrV = 'La lista se actualizó, pero no se pudo refrescar la vista previa: ' + r.error;
    rslPintar(foco);
  }

  async function rslEnviar(ev){
    const f = ev.target.closest('[data-rsl-form]'); if (!f) return;
    ev.preventDefault();
    const texto = f.elements.texto.value.trim();
    rslError(''); rslErrV = '';
    if (texto.length < 3){ rslError('Escriba al menos 3 caracteres.'); f.elements.texto.focus(); return; }
    const btn = f.querySelector('[type=submit]'), soltar = ocupar(btn, 'Agregando…');
    let r;
    try { r = await backend('guardarPendienteJefatura', { token: sesion.token, texto }); }
    catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
    soltar();
    if (!rslRaiz || !rslRaiz.isConnected) return;
    if (!r || !r.ok){ rslError((r && r.error) || 'No se pudo agregar el pendiente.'); return; }
    rslBorrador = '';
    avisar('Pendiente agregado.', 'ok');
    await rslRefrescar('[data-rsl-form] input');
  }

  // Resuelto: el primer toque arma el botón («¿Seguro? Toque otra vez»); el segundo, en 4 s, confirma.
  async function rslResolver(btn){
    const id = btn.dataset.rslRes;
    if (rslArmado !== id){
      rslArmado = id; clearTimeout(rslTimer);
      rslRaiz.querySelectorAll('[data-rsl-res]').forEach(b => { b.textContent = 'Resuelto'; b.classList.remove('rsl-armado'); });
      btn.textContent = '¿Seguro? Toque otra vez'; btn.classList.add('rsl-armado');
      rslTimer = setTimeout(() => { rslArmado = null; if (btn.isConnected){ btn.textContent = 'Resuelto'; btn.classList.remove('rsl-armado'); } }, 4000);
      return;
    }
    clearTimeout(rslTimer); rslArmado = null; rslError(''); rslErrV = '';
    const soltar = ocupar(btn, 'Resolviendo…');
    let r;
    try { r = await backend('resolverPendienteJefatura', { token: sesion.token, id }); }
    catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
    soltar();
    if (!rslRaiz || !rslRaiz.isConnected) return;
    if (!r || !r.ok){ rslError((r && r.error) || 'No se pudo marcar el pendiente.'); btn.textContent = 'Resuelto'; return; }
    avisar('Pendiente resuelto.', 'ok');
    await rslRefrescar('[data-rsl-form] input');
  }
