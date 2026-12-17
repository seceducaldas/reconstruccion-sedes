/* app/js/llamadas.js — «Lista de llamadas» (idea 9.4, 2026-12-09): a qué alcaldía llamar, qué le falta y un mensaje listo para WhatsApp.
   Script clásico: comparte el ámbito global. Nombres propios con prefijo llm / LLM_. Estilos: css/seguimiento.css (.llm-) sobre sige.css (.sg-).
   Backend: listaLlamadas {token} y registrarLlamada {token, municipio, resultado, nota} → {ok, entrada}. Solo Administrador y Verificador anotan.
   Entrada pública: pintarLlamadas(contenedor). Usa de otros archivos: encabezado, ic, esc, hace, avisar, ocupar, backend, sesion, rol, ROLES. */

  const LLM_URL_APP = 'https://seceducaldas.github.io/reconstruccion-sedes/';
  const LLM_ETAPAS = {
    sin_empezar: ['sin', 'Sin empezar'], respondiendo: ['res', 'Respondiendo'], falta_cargar: ['pdf', 'Falta firmar'],
    desactualizada: ['des', 'Desactualizada'], cargada: ['car', 'Cargada'] };
  const LLM_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  let llmRaiz = null, llmDatos = null, llmFiltro = 'pend';
  const llmAbiertas = new Set(), llmAnotando = new Set();

  const llmNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const llmPl = (n, uno, varios) => llmNum(n) + ' ' + (Number(n) === 1 ? uno : varios);
  const llmNombre = s => String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y|La|Las|El)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
  // Día y mes en hora de Bogotá, en español: «15 de diciembre».
  function llmDia(f, conSemana){
    const d = new Date(f); if (isNaN(d)) return '—';
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', day: 'numeric', month: 'numeric', weekday: 'long' }).formatToParts(d).forEach(x => { p[x.type] = x.value; });
    const sem = { Monday: 'lunes', Tuesday: 'martes', Wednesday: 'miércoles', Thursday: 'jueves', Friday: 'viernes', Saturday: 'sábado', Sunday: 'domingo' }[p.weekday] || '';
    return (conSemana ? sem + ' ' : '') + p.day + ' de ' + LLM_MESES[Number(p.month) - 1];
  }
  const llmFechaHora = f => { const d = new Date(f); return isNaN(d) ? '—' : llmDia(f) + ', ' + new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(d); };

  // Lo que le falta a una alcaldía, en frases (la ficha) y en líneas del mensaje.
  function llmFaltas(m, abierto){
    const f = [], N = m.sedes, r = m.respondidas, I = m.instituciones, k = m.rectores_confirmados;
    const sedesF = N - r, rectF = I - k;
    if (abierto || m.etapa !== 'cargada'){
      if (m.etapa === 'sin_empezar') f.push(`No ha empezado el corte 2 (${llmNum(N)} sedes).`);
      else if (m.etapa === 'respondiendo'){
        const partes = [];
        if (sedesF > 0) partes.push(`Le ${sedesF === 1 ? 'falta' : 'faltan'} ${llmNum(sedesF)} de ${llmNum(N)} sedes`);
        if (rectF > 0) partes.push(`${sedesF > 0 ? 'y ' : 'Le falta '}el rector de ${llmNum(rectF)} ${rectF === 1 ? 'institución' : 'instituciones'}`);
        f.push(partes.length ? partes.join(' ') + '.' : 'Está respondiendo el corte 2.');
      }
      else if (m.etapa === 'falta_cargar') f.push('Respondió todo. Falta cargar el certificado firmado.');
      else if (m.etapa === 'desactualizada') f.push('Cambió datos después de cargar el certificado. Debe cargar uno nuevo.');
    }
    if (VER_AUTORIZACION && m.sin_soporte > 0) f.push(m.sin_soporte === 1 ? '1 sede sin autorización sigue sin soporte.' : `${llmNum(m.sin_soporte)} sedes sin autorización siguen sin soporte.`);
    return f;
  }

  // Mensaje con el nombre de quien lo recibe (el secretario de educación) y de quien lo envía (la sesión). 2026-12-17.
  const llmQuien = () => (typeof sesion !== 'undefined' && sesion && sesion.nombre) ? llmNombre(sesion.nombre) : '';
  function llmMensaje(m, para){
    const ab = llmDatos.abierto, N = m.sedes, r = m.respondidas, I = m.instituciones, k = m.rectores_confirmados, L = [];
    if (ab){
      if ((m.etapa === 'sin_empezar' || m.etapa === 'respondiendo') && N - r > 0) L.push(`• Responder ${llmNum(N - r)} de ${llmNum(N)} sedes.`);
      if ((m.etapa === 'sin_empezar' || m.etapa === 'respondiendo') && I - k > 0) L.push(`• Confirmar el rector de ${llmPl(I - k, 'institución', 'instituciones')}.`);
      if (m.etapa === 'falta_cargar') L.push('• Descargar el certificado, pasarlo a su formato, firmarlo y cargarlo en PDF.');
      if (m.etapa === 'desactualizada') L.push('• Cargar un certificado nuevo: los datos cambiaron después de cargar el anterior.');
    }
    if (VER_AUTORIZACION && m.sin_soporte > 0) L.push(m.sin_soporte === 1 ? '• Subir el soporte de 1 sede que sigue sin autorización.' : `• Subir el soporte de ${llmNum(m.sin_soporte)} sedes que siguen sin autorización.`);
    if (!L.length) return '';
    const yo = llmQuien();
    return `Cordial saludo${para ? ', ' + para : ''}. Le escribe ${yo ? yo + ', de ' : ''}la Secretaría de Educación de Caldas, sobre la reconstrucción de las sedes educativas de ${llmNombre(m.municipio)}.\n\n`
      + (ab ? 'Para el segundo corte falta:' : 'Falta:') + '\n' + L.join('\n') + '\n\n'
      + (ab ? `El corte cierra el ${llmDia(llmDatos.cierre, true)}. ` : '')
      + `Entre en ${LLM_URL_APP} con el usuario de su alcaldía.\nSi necesita ayuda, responda este mensaje.`;
  }

  const llmPuedeAnotar = () => typeof ROLES !== 'undefined' && ROLES[rol] && (rol === 'admin' || rol === 'verif' || rol === 'planea');
  const llmSinLlamarSemana = m => !m.llamadas.length || Date.now() - new Date(m.llamadas[0].fecha).getTime() > 7 * 864e5;
  const llmEncabezado = () => encabezado({ icono: 'telefono', titulo: 'Lista de llamadas', sub: 'A quién llamar, qué le falta y un mensaje listo para WhatsApp. Queda anotado cuándo se llamó.',
    acciones: '<button type="button" class="sg-btn sec" data-llm-otra>Actualizar</button>' });

  async function pintarLlamadas(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'llm';
    contenedor.replaceChildren(raiz);
    llmRaiz = raiz;
    raiz.addEventListener('click', llmClic);
    raiz.addEventListener('input', llmEntrada);
    raiz.innerHTML = llmEncabezado() + '<p class="llm-carga" role="status">Cargando la lista de llamadas…</p>';
    let r = null, error = '';
    try { r = await backend('listaLlamadas', { token: sesion.token }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
    catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
    if (raiz !== llmRaiz || !raiz.isConnected) return;
    if (error){
      raiz.querySelector('.llm-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo cargar la lista</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-llm-otra>Reintentar</button></div>`;
      return;
    }
    llmDatos = r;
    llmPintar();
  }

  function llmPintar(){
    const ms = llmDatos.municipios, pend = ms.filter(m => m.pendiente), sin = pend.filter(llmSinLlamarSemana);
    menuConteo('llamadas', String(pend.length), pend.length > 0);
    const linea = `${llmNum(pend.length)} ${pend.length === 1 ? 'alcaldía con algo pendiente' : 'alcaldías con algo pendiente'} · ` + (llmDatos.abierto ? `el corte 2 cierra el ${esc(llmDia(llmDatos.cierre))}` : 'El corte 2 ya cerró');
    const chip = (p, t, n) => `<button type="button" class="sg-chip" data-llm-f="${p}" aria-pressed="${llmFiltro === p}">${t} <span class="c">${n}</span></button>`;
    llmRaiz.innerHTML = llmEncabezado() + `<div class="llm-barra"><p class="llm-resumen" role="status">${linea}</p>
      <div class="sg-chips" role="group" aria-label="Filtrar la lista">${chip('pend', 'Pendientes', pend.length)}${chip('todas', 'Todas', ms.length)}${chip('sin', 'Sin llamar esta semana', sin.length)}</div></div>
      <div class="llm-lista" id="llm-lista"></div>`;
    llmLista();
  }

  function llmLista(){
    const ms = llmDatos.municipios;
    const ver = ms.filter(m => llmFiltro === 'todas' || (m.pendiente && (llmFiltro === 'pend' || llmSinLlamarSemana(m))));
    document.getElementById('llm-lista').innerHTML = ver.length ? ver.map(llmFicha).join('')
      : `<div class="sg-vacio"><b>${llmFiltro === 'sin' ? 'Todas las alcaldías pendientes tienen una llamada esta semana' : 'No hay alcaldías pendientes'}</b>Elija «Todas» para ver la lista completa.</div>`;
  }

  function llmFicha(m){
    const e = LLM_ETAPAS[m.etapa] || LLM_ETAPAS.sin_empezar, faltas = llmFaltas(m, llmDatos.abierto), id = esc(m.municipio);
    const ul = m.llamadas[0];
    const ultima = ul ? `Última llamada: ${esc(hace(ul.fecha))}, ${esc(ul.resultado)}, por ${esc(ul.por || 'sin nombre')}` : 'Sin llamadas anotadas';
    const abierta = llmAbiertas.has(m.municipio), anota = llmAnotando.has(m.municipio), se = m.secretario, msg = llmMensaje(m, se && se.nombre);
    const tel = se && (se.celular || se.telefono), asunto = `Reconstrucción de sedes educativas de ${llmNombre(m.municipio)}: lo que falta`;
    const contacto = se ? `<p class="llm-contacto">${esc(se.cargo || 'Secretario(a) de Educación')}: <b>${esc(se.nombre)}</b>${tel ? ` · <a href="tel:${esc((se.celular || se.telefono).replace(/[^\d+]/g, ''))}">${esc(se.celular || se.telefono)}</a>` : ''}${se.correo ? ` · ${esc(se.correo)}` : ''}</p>` : '';
    const wa = se && se.celular ? `https://wa.me/57${se.celular}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    const correo = se && se.correo && msg ? `<a class="sg-btn sec" href="mailto:${encodeURIComponent(se.correo)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(msg)}" aria-label="Escribir un correo a ${esc(se.nombre)}">${ic('documento')}Correo</a>` : '';
    const hist = abierta ? `<ul class="llm-hist" aria-label="Llamadas anteriores">${m.llamadas.map(x => `<li><b>${esc(llmFechaHora(x.fecha))}</b> · ${esc(x.resultado)} · ${esc(x.por || 'sin nombre')}${x.nota ? `<span>${esc(x.nota)}</span>` : ''}</li>`).join('')}</ul>` : '';
    return `<article class="sg-ficha llm-f${m.pendiente ? '' : ' llm-ok'}" data-m="${id}" aria-label="${esc(llmNombre(m.municipio))}">
      <div class="llm-cab"><div class="llm-nom"><h2>${esc(llmNombre(m.municipio))}</h2><small>${esc(m.alcalde ? llmNombre(m.alcalde) : 'Sin alcalde registrado')}</small></div>
        <span class="sg-etiqueta a2-et ${e[0]}">${e[1]}</span></div>
      ${contacto}<ul class="llm-faltas">${faltas.length ? faltas.map(x => `<li>${esc(x)}</li>`).join('') : '<li class="llm-aldia">Al día.</li>'}</ul>
      <p class="llm-ult">${ultima}${m.total_llamadas > 1 ? ` <button type="button" class="llm-link" data-llm-hist="${id}" aria-expanded="${abierta}">${abierta ? 'Ocultar las anteriores' : 'Ver las anteriores'}</button>` : ''}</p>${hist}
      <div class="llm-acc">${msg ? `<button type="button" class="sg-btn sec" data-llm-copiar="${id}">${ic('documento')}Copiar mensaje</button>
        <a class="sg-btn sec" href="${wa}" target="_blank" rel="noopener">${se && se.celular ? 'WhatsApp' : 'Abrir WhatsApp'}<span class="sg-oculto-visual">${se && se.celular ? ' a ' + esc(se.nombre) : ''} (se abre en otra pestaña)</span></a>${correo}` : ''}
        ${llmPuedeAnotar() ? `<button type="button" class="sg-btn prim" data-llm-anotar="${id}" aria-expanded="${anota}">${ic('telefono')}Anotar llamada</button>` : ''}</div>
      ${anota ? llmForm(m) : ''}</article>`;
  }

  function llmForm(m){
    const id = esc(m.municipio);
    return `<form class="llm-form" data-llm-form="${id}" autocomplete="off">
      <label class="sg-campo"><span>Resultado</span><select name="resultado" required><option value="">Elija un resultado</option>${llmDatos.resultados.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
      <label class="sg-campo"><span>Nota (opcional) <em class="llm-cuenta" data-llm-cuenta>0 de 300</em></span><textarea name="nota" rows="2" maxlength="300"></textarea></label>
      <div class="llm-acc"><button type="submit" class="sg-btn prim">Guardar llamada</button><button type="button" class="sg-btn sec" data-llm-cancelar="${id}">Cancelar</button></div>
      <p class="llm-err" role="alert" hidden></p></form>`;
  }

  function llmEntrada(ev){
    const t = ev.target;
    if (t.name === 'nota'){ const c = t.closest('form').querySelector('[data-llm-cuenta]'); if (c) c.textContent = `${t.value.length} de 300`; }
  }

  async function llmCopiar(texto){
    try { await navigator.clipboard.writeText(texto); return true; }
    catch (e) {
      const a = document.createElement('textarea'); a.value = texto; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
      a.remove(); return ok;
    }
  }

  async function llmGuardar(form){
    const m = form.dataset.llmForm, resultado = form.elements.resultado.value, nota = form.elements.nota.value, err = form.querySelector('.llm-err');
    err.hidden = true;
    if (!resultado){ err.textContent = 'Elija el resultado de la llamada.'; err.hidden = false; form.elements.resultado.focus(); return; }
    const btn = form.querySelector('[type=submit]'), soltar = ocupar(btn, 'Guardando…');
    let r;
    try { r = await backend('registrarLlamada', { token: sesion.token, municipio: m, resultado, nota }); }
    catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
    soltar();
    if (!llmRaiz || !llmRaiz.isConnected) return;
    if (!r || !r.ok){ err.textContent = (r && r.error) || 'No se pudo anotar la llamada.'; err.hidden = false; return; }
    const i = llmDatos.municipios.findIndex(x => x.municipio === m);
    if (i >= 0 && r.entrada) llmDatos.municipios[i] = r.entrada;
    llmAnotando.delete(m);
    avisar('Llamada anotada.', 'ok');
    llmPintar();
    const b = llmRaiz.querySelector(`[data-llm-anotar="${CSS.escape(m)}"]`); if (b) b.focus();
  }

  function llmClic(ev){
    const t = ev.target, q = s => { const x = t.closest(s); return x; };
    let x;
    if (q('[data-llm-otra]')) pintarLlamadas(llmRaiz.parentElement);
    else if ((x = q('[data-llm-f]'))){ llmFiltro = x.dataset.llmF; llmRaiz.querySelectorAll('[data-llm-f]').forEach(b => b.setAttribute('aria-pressed', String(b === x))); llmLista(); }
    else if ((x = q('[data-llm-hist]'))){ const m = x.dataset.llmHist; llmAbiertas.has(m) ? llmAbiertas.delete(m) : llmAbiertas.add(m); llmRefrescar(m, '[data-llm-hist]'); }
    else if ((x = q('[data-llm-anotar]'))){ const m = x.dataset.llmAnotar; llmAnotando.has(m) ? llmAnotando.delete(m) : llmAnotando.add(m); llmRefrescar(m, '[data-llm-anotar]', llmAnotando.has(m) ? 'select' : ''); }
    else if ((x = q('[data-llm-cancelar]'))){ const m = x.dataset.llmCancelar; llmAnotando.delete(m); llmRefrescar(m, '[data-llm-anotar]'); }
    else if ((x = q('[data-llm-copiar]'))){
      const m = llmDatos.municipios.find(y => y.municipio === x.dataset.llmCopiar);
      llmCopiar(llmMensaje(m, m.secretario && m.secretario.nombre)).then(ok => avisar(ok ? 'Mensaje copiado. Péguelo en WhatsApp o en un correo.' : 'No se pudo copiar. Use «Abrir WhatsApp».', ok ? 'ok' : 'error'));
    }
  }
  // Vuelve a dibujar solo la ficha tocada y devuelve el foco al control que se usó (o al campo del formulario).
  function llmRefrescar(muni, selector, foco){
    const f = llmRaiz.querySelector(`.llm-f[data-m="${CSS.escape(muni)}"]`), m = llmDatos.municipios.find(y => y.municipio === muni);
    if (!f || !m) return;
    f.outerHTML = llmFicha(m);
    const nuevo = llmRaiz.querySelector(`.llm-f[data-m="${CSS.escape(muni)}"]`);
    const c = foco === 'select' ? nuevo.querySelector('select') : nuevo.querySelector(selector);
    if (c) c.focus();
  }

  // El envío del formulario se escucha en el documento: la raíz se reconstruye al actualizar.
  document.addEventListener('submit', ev => {
    const f = ev.target.closest && ev.target.closest('[data-llm-form]');
    if (!f) return;
    ev.preventDefault(); llmGuardar(f);
  });
