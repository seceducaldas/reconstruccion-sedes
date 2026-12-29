/* app/js/llamadas.js — «Lista de llamadas» (idea 9.4, 2026-12-09): a qué alcaldía llamar, qué le falta y un mensaje listo para WhatsApp.
   Script clásico: comparte el ámbito global. Nombres propios con prefijo llm / LLM_. Desde 2026-12-18 es una hoja con una fila por alcaldía, ordenada por urgencia, que se abre para ver el detalle. Estilos: css/seguimiento.css (.llm-) sobre sige.css (.sg-).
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
    const f = [], N = llmACargo(m), r = llmHechas(m), I = m.instituciones, k = m.rectores_confirmados; // sin las del Top 140 (2026-12-18)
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
    const ab = llmDatos.abierto, N = llmACargo(m), r = llmHechas(m), I = m.instituciones, k = m.rectores_confirmados, L = [];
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

  // Orden de urgencia: primero las que no han empezado, luego las de menor avance y, entre iguales, la que lleva más tiempo sin llamada.
  const LLM_RANGO = { sin_empezar: 0, respondiendo: 1, desactualizada: 2, falta_cargar: 3, cargada: 4 };
  const llmTop = m => Number(m.top140) || 0, llmSa = m => Number(m.sin_afect) || 0; // Top 140 y sin afectación: no las responde la alcaldía
  const llmACargo = m => Math.max(0, m.sedes - llmTop(m) - llmSa(m));                       // sedes que responde la alcaldía
  const llmHechas = m => Math.max(0, Math.min(llmACargo(m), m.respondidas - llmTop(m) - llmSa(m)));
  const llmAvance = m => { const t = llmACargo(m) + m.instituciones; return t ? (llmHechas(m) + m.rectores_confirmados) / t : 1; };
  const llmUltima = m => (m.llamadas[0] ? new Date(m.llamadas[0].fecha).getTime() : 0);
  const llmOrden = (a, b) => (LLM_RANGO[a.etapa] ?? 9) - (LLM_RANGO[b.etapa] ?? 9) || llmAvance(a) - llmAvance(b) || llmUltima(a) - llmUltima(b)
    || a.municipio.localeCompare(b.municipio, 'es');
  const LLM_FILTROS = [
    ['pend', 'Pendientes', m => m.pendiente], ['sin_empezar', 'Sin empezar', m => m.etapa === 'sin_empezar'],
    ['respondiendo', 'Respondiendo', m => m.etapa === 'respondiendo'], ['firmar', 'Falta firmar', m => m.etapa === 'falta_cargar' || m.etapa === 'desactualizada'],
    ['cargada', 'Certificaron', m => m.etapa === 'cargada'], ['sin', 'Sin llamar esta semana', m => m.pendiente && llmSinLlamarSemana(m)], ['todas', 'Todas', () => true]];

  function llmPintar(){
    const ms = llmDatos.municipios, pend = ms.filter(m => m.pendiente);
    menuConteo('llamadas', String(pend.length), pend.length > 0);
    const linea = `${llmNum(pend.length)} ${pend.length === 1 ? 'alcaldía con algo pendiente' : 'alcaldías con algo pendiente'} · ` + (llmDatos.abierto ? `el corte 2 cierra el ${esc(llmDia(llmDatos.cierre))}` : 'el corte 2 ya cerró');
    const chip = ([k, t, f]) => { const n = ms.filter(f).length; return (n || k === llmFiltro || k === 'pend' || k === 'todas')
      ? `<button type="button" class="sg-chip" data-llm-f="${k}" aria-pressed="${llmFiltro === k}">${t} <span class="c">${n}</span></button>` : ''; };
    llmRaiz.innerHTML = llmEncabezado() + `<div class="llm-barra"><p class="llm-resumen" role="status">${linea}</p>
      <div class="sg-chips" role="group" aria-label="Filtrar la lista">${LLM_FILTROS.map(chip).join('')}</div></div>
      <p class="llm-guia">Ordenada por urgencia: arriba, las que no han empezado y las de menor avance. Toque una fila para ver el contacto, el mensaje y las llamadas.</p>
      <div class="llm-hoja" id="llm-lista"></div>`;
    llmLista();
  }

  function llmLista(){
    const f = (LLM_FILTROS.find(x => x[0] === llmFiltro) || LLM_FILTROS[0])[2];
    const ver = llmDatos.municipios.filter(f).sort(llmOrden);
    document.getElementById('llm-lista').innerHTML = ver.length
      ? `<div class="llm-cols" aria-hidden="true"><span>Municipio</span><span>Avance</span><span>Le falta</span><span>Llamar a</span><span>Última llamada</span><span></span></div>
         <ul class="llm-filas" aria-label="Alcaldías">${ver.map(llmFila).join('')}</ul>`
      : `<div class="sg-vacio"><b>${llmFiltro === 'sin' ? 'Todas las alcaldías pendientes tienen una llamada esta semana' : 'No hay alcaldías en este grupo'}</b>Elija «Todas» para ver la lista completa.</div>`;
  }

  // «Le falta», corto, para la fila.
  function llmFaltaCorto(m){
    if (m.etapa === 'cargada') return 'Nada: certificó';
    if (m.etapa === 'falta_cargar') return 'Firmar y cargar el certificado';
    if (m.etapa === 'desactualizada') return 'Cargar un certificado nuevo';
    const p = [], s = llmACargo(m) - llmHechas(m), r = m.instituciones - m.rectores_confirmados;
    if (s > 0) p.push(llmPl(s, 'sede', 'sedes'));
    if (r > 0) p.push(llmPl(r, 'rector', 'rectores'));
    if (m.responsable === false) p.push('quién responde');
    return p.length ? p.join(' · ') : 'Generar el certificado';
  }

  function llmFila(m){
    const e = LLM_ETAPAS[m.etapa] || LLM_ETAPAS.sin_empezar, id = esc(m.municipio), nom = esc(llmNombre(m.municipio));
    const abierta = llmAbiertas.has(m.municipio) || llmAnotando.has(m.municipio), se = m.secretario, msg = llmMensaje(m, se && se.nombre);
    const tel = se && (se.celular || se.telefono), ac = llmACargo(m), he = llmHechas(m), pct = ac ? Math.round(he / ac * 100) : 100;
    const ul = m.llamadas[0], top = llmTop(m);
    const wa = se && se.celular ? `https://wa.me/57${se.celular}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    const avance = ac ? `<span class="llm-av" role="img" aria-label="${llmNum(he)} de ${llmNum(ac)} sedes respondidas"><i style="width:${pct}%"></i></span><span class="llm-av-t">${llmNum(he)} de ${llmNum(ac)} sedes</span>`
      : '<span class="llm-av-t">No tiene sedes por responder</span>';
    return `<li class="llm-fila e-${e[0]}${abierta ? ' abierta' : ''}" data-m="${id}">
      <div class="llm-c llm-c-mun"><button type="button" class="llm-abre" data-llm-abrir="${id}" aria-expanded="${abierta}" aria-controls="llm-d-${id}">
          <span class="llm-mun">${nom}</span>${ic('flecha')}</button><span class="sg-etiqueta a2-et ${e[0]}">${e[1]}</span></div>
      <div class="llm-c llm-c-av"><span class="llm-rot">Avance</span>${avance}${top ? `<span class="llm-top">+ ${llmPl(top, 'sede', 'sedes')} de Prioridad 1</span>` : ''}${llmSa(m) ? `<span class="llm-top">+ ${llmPl(llmSa(m), 'sede', 'sedes')} sin afectación</span>` : ''}</div>
      <div class="llm-c llm-c-falta"><span class="llm-rot">Le falta</span>${esc(llmFaltaCorto(m))}</div>
      <div class="llm-c llm-c-tel"><span class="llm-rot">Llamar a</span>${se ? `<b>${esc(se.nombre)}</b>${tel ? `<a href="tel:${esc(tel.replace(/[^\d+]/g, ''))}">${esc(tel)}</a>` : '<span class="llm-tenue">Sin teléfono</span>'}` : '<span class="llm-tenue">Sin contacto registrado</span>'}</div>
      <div class="llm-c llm-c-ult"><span class="llm-rot">Última llamada</span>${ul ? `${esc(hace(ul.fecha))}<small>${esc(ul.resultado)}</small>` : '<span class="llm-nunca">Nunca</span>'}</div>
      <div class="llm-c llm-c-acc">${msg ? `<a class="sg-btn sec" href="${wa}" target="_blank" rel="noopener">WhatsApp<span class="sg-oculto-visual"> a ${esc(se && se.celular ? se.nombre : nom)} (se abre en otra pestaña)</span></a>` : ''}
        ${llmPuedeAnotar() ? `<button type="button" class="sg-btn prim" data-llm-anotar="${id}" aria-expanded="${llmAnotando.has(m.municipio)}">${ic('telefono')}Anotar<span class="sg-oculto-visual"> llamada a ${nom}</span></button>` : ''}</div>
      ${abierta ? llmDetalle(m, msg) : ''}</li>`;
  }

  // Lo que se ve al abrir la fila: contacto completo, qué le falta en frases, el mensaje y las llamadas anotadas.
  function llmDetalle(m, msg){
    const id = esc(m.municipio), se = m.secretario, faltas = llmFaltas(m, llmDatos.abierto);
    const asunto = `Reconstrucción de sedes educativas de ${llmNombre(m.municipio)}: lo que falta`;
    const correo = se && se.correo && msg ? `<a class="sg-btn sec" href="mailto:${encodeURIComponent(se.correo)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(msg)}">${ic('documento')}Correo<span class="sg-oculto-visual"> a ${esc(se.nombre)}</span></a>` : '';
    const contacto = se ? `${esc(se.cargo || 'Secretario(a) de Educación')}: <b>${esc(se.nombre)}</b>${se.celular ? ` · celular ${esc(se.celular)}` : ''}${se.telefono ? ` · teléfono ${esc(se.telefono)}` : ''}${se.correo ? ` · ${esc(se.correo)}` : ''}` : 'Sin secretario(a) de educación registrado.';
    return `<div class="llm-det" id="llm-d-${id}">
      <div class="llm-det-a"><p class="llm-contacto">${contacto}</p><p class="llm-contacto">Alcalde: <b>${esc(m.alcalde ? llmNombre(m.alcalde) : 'sin registrar')}</b></p>
        <ul class="llm-faltas">${faltas.length ? faltas.map(x => `<li>${esc(x)}</li>`).join('') : '<li class="llm-aldia">Al día.</li>'}</ul>
        ${msg ? `<div class="llm-acc"><button type="button" class="sg-btn sec" data-llm-copiar="${id}">${ic('documento')}Copiar mensaje</button>${correo}</div>` : ''}</div>
      <div class="llm-det-b"><h3>Llamadas anotadas${m.total_llamadas > m.llamadas.length ? ` (las ${m.llamadas.length} últimas de ${m.total_llamadas})` : ''}</h3>
        ${m.llamadas.length ? `<ul class="llm-hist">${m.llamadas.map(x => `<li><b>${esc(llmFechaHora(x.fecha))}</b> · ${esc(x.resultado)} · ${esc(x.por || 'sin nombre')}${x.nota ? `<span>${esc(x.nota)}</span>` : ''}</li>`).join('')}</ul>` : '<p class="llm-tenue">Todavía no hay llamadas anotadas.</p>'}
        ${llmAnotando.has(m.municipio) ? llmForm(m) : ''}</div></div>`;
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
    else if ((x = q('[data-llm-abrir]'))){ const m = x.dataset.llmAbrir; if (llmAbiertas.has(m) || llmAnotando.has(m)){ llmAbiertas.delete(m); llmAnotando.delete(m); } else llmAbiertas.add(m); llmRefrescar(m, '[data-llm-abrir]'); }
    else if ((x = q('[data-llm-anotar]'))){ const m = x.dataset.llmAnotar; llmAnotando.has(m) ? llmAnotando.delete(m) : llmAnotando.add(m); llmRefrescar(m, '[data-llm-anotar]', llmAnotando.has(m) ? 'select' : ''); }
    // Clic en cualquier parte vacía de la fila (no en enlaces, botones ni el detalle): la abre o la cierra, como el botón del municipio.
    else if ((x = q('.llm-fila')) && !t.closest('a, button, select, textarea, input, label, .llm-det')){ const b = x.querySelector('[data-llm-abrir]'); if (b) b.click(); }
    else if ((x = q('[data-llm-cancelar]'))){ const m = x.dataset.llmCancelar; llmAnotando.delete(m); llmRefrescar(m, '[data-llm-anotar]'); }
    else if ((x = q('[data-llm-copiar]'))){
      const m = llmDatos.municipios.find(y => y.municipio === x.dataset.llmCopiar);
      llmCopiar(llmMensaje(m, m.secretario && m.secretario.nombre)).then(ok => avisar(ok ? 'Mensaje copiado. Péguelo en WhatsApp o en un correo.' : 'No se pudo copiar. Use «Abrir WhatsApp».', ok ? 'ok' : 'error'));
    }
  }
  // Vuelve a dibujar solo la ficha tocada y devuelve el foco al control que se usó (o al campo del formulario).
  function llmRefrescar(muni, selector, foco){
    const f = llmRaiz.querySelector(`.llm-fila[data-m="${CSS.escape(muni)}"]`), m = llmDatos.municipios.find(y => y.municipio === muni);
    if (!f || !m) return;
    f.outerHTML = llmFila(m);
    const nuevo = llmRaiz.querySelector(`.llm-fila[data-m="${CSS.escape(muni)}"]`);
    const c = foco === 'select' ? nuevo.querySelector('select') : nuevo.querySelector(selector);
    if (c) c.focus();
  }

  // El envío del formulario se escucha en el documento: la raíz se reconstruye al actualizar.
  document.addEventListener('submit', ev => {
    const f = ev.target.closest && ev.target.closest('[data-llm-form]');
    if (!f) return;
    ev.preventDefault(); llmGuardar(f);
  });
