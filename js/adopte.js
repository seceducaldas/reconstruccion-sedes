/* app/js/adopte.js — «Adopte una sede» (fase 5, especificación docs/FASE5_ADOPTE_ESPEC.md §2, §3 y §5). Servidor: backend/Adopte.gs.
   Dos partes en un solo archivo, dentro de una función para no chocar con otros nombres:
     1. Vista PÚBLICA, sin sesión, en #adopte: qué es, catálogo con mapa y filtro, postulación (correo → código → formulario) y «Ya me postulé».
        El token del donante vive solo en una variable (nunca en localStorage) y se pierde al recargar.
     2. Vista INTERNA (Administrador, Verificador, Consulta): pintarAdopte(contenedor), con el estado del interruptor, las sedes con
        interesados, la comparación lado a lado y, solo para el Administrador, asignar o no asignar.
   Al ámbito global salen: pintarAdopte, adopteEnlaceIngreso, adopteAbrir.
   Estilo del SIGE (css/sige.css, sed.css, css/adopte.css). Datos públicos: nunca rector, valores ni observaciones (§3). */
(function () {
  'use strict';

  // Misma lista que usa el servidor (Donantes.gs) y el corte 2 (tipos_donante).
  const TIPOS = ['Donante privado'];
  const URL_MAPA = 'data/caldas_mapa.json?v=1';
  const TEXTO_DATOS = 'Autorizo a la Secretaría de Educación de Caldas a usar estos datos solo para gestionar esta postulación.';
  const TEXTO_CERRADO = 'Cerrado al público hasta el visto bueno de Jurídica';
  const ESTADOS = { RECIBIDA: ['Recibida', 'ambar'], ASIGNADA: ['Asignada', 'ok'], NO_ASIGNADA: ['No asignada', 'no'] };
  const ETAPAS = [['Planeación', 'fecha_planeacion'], ['Contratación', 'fecha_contratacion'], ['Ejecución', 'fecha_ejecucion'], ['Terminación', 'fecha_terminacion']];

  const quieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const nom = s => String(s || '').toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|La|Las|Los|Y)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
  const num = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const fecha = f => { if (!f) return ''; const d = new Date(/^\d{4}-\d\d-\d\d$/.test(f) ? f + 'T12:00:00' : f); return isNaN(d) ? '' : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const llave = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  const etiqueta = e => { const x = ESTADOS[e] || [e, 'gris']; return `<span class="sg-etiqueta ${x[1]}">${esc(x[0])}</span>`; };

  /* ═══════════════ 1. VISTA PÚBLICA ═══════════════ */

  let cat = null, catHora = 0;          // catálogo en memoria (se reutiliza 60 s para el enlace del ingreso)
  let geo = null;                       // dibujo de los municipios (el mismo archivo de mapa.js)
  let tok = '', correo = '';            // sesión del donante: solo en memoria
  let pub = null, main = null, muni = '', sedeSel = null, destino = '', gen = 0;

  async function pedirCatalogo(forzar) {
    if (!forzar && cat && Date.now() - catHora < 60000) return cat;
    let r; try { r = await backend('adopteCatalogo', {}); } catch (err) { r = { ok: false, error: 'No se pudo contactar el servidor.' }; }
    if (r && r.ok) { cat = r; catHora = Date.now(); }
    return r;
  }

  // El enlace «¿Quiere adoptar una sede?» de la pantalla de ingreso: solo se muestra si el catálogo dice abierto:true.
  async function adopteEnlaceIngreso(cont) {
    const p = cont && cont.querySelector('.in-adopte');
    if (!p) return;
    const r = await pedirCatalogo(false);
    if (r && r.ok && r.abierto === true && p.isConnected) p.hidden = false;
  }

  function adopteAbrir() {
    if (!pub) {
      pub = document.createElement('div');
      pub.className = 'adp'; pub.id = 'adp'; pub.hidden = true;
      pub.innerHTML = `<header class="adp-cab"><a class="adp-marca" href="#adopte" aria-label="Adopte una sede, Secretaría de Educación de Caldas"><img src="img/logo-ingreso.png" alt="Gobierno de Caldas, Secretaría de Educación"><span><b>Adopte una sede</b><small>Reconstrucción de sedes educativas</small></span></a>
        <button type="button" class="sg-btn sec" data-ad="salir">Ir al ingreso</button></header><main class="adp-main" id="adp-main" tabindex="-1"></main>`;
      document.body.appendChild(pub);
      main = pub.querySelector('#adp-main');
      pub.addEventListener('click', clicPub);
      pub.addEventListener('submit', enviarPub);
      pub.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.cuenta) contar(e.target); });
    }
    if (!pub.hidden) return;
    pub.hidden = false;
    ['v-login', 'v-shell'].forEach(id => { const e = document.getElementById(id); if (e) e.inert = true; });
    document.documentElement.style.overflow = 'hidden';
    muni = ''; sedeSel = null; destino = '';
    pub.scrollTop = 0;
    vistaCatalogo(true);
  }
  function adopteCerrar() {
    if (!pub || pub.hidden) return;
    gen++; pub.hidden = true;
    ['v-login', 'v-shell'].forEach(id => { const e = document.getElementById(id); if (e) e.inert = false; });
    document.documentElement.style.overflow = '';
  }
  // 2026-12-17: «Adopte una sede» no sale a producción todavía (Jurídica lo revisa). Para volver a mostrarlo: ADOPTE_VISIBLE = true
  // y devolver 'adopte' al menú (marco.js, MK_MENU_SED) y a VE_CORTE2_SED (nucleo.js).
  const ADOPTE_VISIBLE = false;
  function revisarHash() { if (ADOPTE_VISIBLE && location.hash === '#adopte') adopteAbrir(); else adopteCerrar(); }
  window.addEventListener('hashchange', revisarHash);
  setTimeout(revisarHash, 0);

  // Cambia el contenido y lleva el foco al título para quien usa lector de pantalla o teclado.
  function poner(html, foco) {
    main.innerHTML = html;
    if (foco !== false) { const h = main.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } pub.scrollTop = 0; }
  }
  const volver = (t, a) => `<button type="button" class="adp-volver" data-ad="${a || 'catalogo'}"><span aria-hidden="true">←</span> ${t || 'Volver al catálogo'}</button>`;

  async function vistaCatalogo(primera) {
    const mi = ++gen;
    poner('<p class="adp-carga" role="status">Cargando las sedes…</p>', false);
    const r = await pedirCatalogo(true);
    if (mi !== gen || !pub || pub.hidden) return;
    if (!r || !r.ok) {
      poner(`<div class="sg-vacio" role="alert"><b>No se pudo cargar el catálogo</b><p>${esc((r && r.error) || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-ad="catalogo">Reintentar</button></div>`);
      return;
    }
    if (r.abierto !== true) {
      poner(`<div class="sg-vacio adp-cerrado"><h1>Todavía no está abierto</h1><p>«Adopte una sede» abrirá cuando la Secretaría de Educación lo anuncie.</p><button type="button" class="sg-btn sec" data-ad="salir">Ir al ingreso</button></div>`);
      return;
    }
    if (!geo) { try { geo = await (await fetch(URL_MAPA)).json(); } catch (e) { geo = { munis: [], ancho: 560, alto: 424.4 }; } if (mi !== gen) return; }
    pintarCatalogo(primera);
  }

  function pintarCatalogo(primera) {
    const n = cat.sedes.length;
    poner(`<section class="adp-intro"><div><h1>Adopte una sede</h1>
        <p>Apoye la reconstrucción de una sede educativa afectada por el sismo del 10 de agosto de 2026. Usted se postula y la Secretaría de Educación decide; ninguna sede se asigna automáticamente.</p>
        <div class="adp-acc"><button type="button" class="sg-btn sec" data-ad="mias">Ya me postulé</button></div></div>
        <div class="vd adp-vd"><div class="vd-kpi"><div class="vd-k" role="status"><span class="vd-k-n">${num(n)}</span><span class="vd-k-l">${n === 1 ? 'sede disponible' : 'sedes disponibles'}</span></div></div></div></section>
      ${n ? `<section aria-labelledby="adp-h-cat"><h2 id="adp-h-cat" class="adp-h2">Elija una sede</h2>
        <div class="adp-filtro"><div class="adp-mapa" id="adp-mapa"></div><div class="adp-lado"><p class="adp-ay">Filtre por municipio. Toque un municipio del mapa o uno de los botones.</p><div class="sg-chips" id="adp-chips" role="group" aria-label="Filtrar por municipio"></div></div></div>
        <p class="adp-nota" id="adp-nota" role="status" aria-live="polite"></p><div class="adp-tarjetas" id="adp-tarjetas"></div></section>`
        : '<div class="sg-vacio"><b>No hay sedes disponibles ahora</b>Vuelva más adelante: el catálogo se actualiza solo.</div>'}`, primera !== false);
    if (n) { dibujarMapa(); pintarFiltro(); }
  }

  function dibujarMapa() {
    const por = {}, max = Math.max(1, ...cat.por_municipio.map(x => x.n));
    cat.por_municipio.forEach(x => { por[llave(x.municipio)] = x; });
    const caja = document.getElementById('adp-mapa');
    caja.innerHTML = `<svg viewBox="0 0 ${geo.ancho} ${geo.alto}" role="group" aria-label="Mapa de los municipios de Caldas con sedes disponibles">${geo.munis.map(m => {
      const x = por[llave(m.name)];
      return x ? `<path class="adp-m on" data-muni="${esc(x.municipio)}" d="${m.d}" tabindex="0" role="button" aria-pressed="${llave(muni) === llave(x.municipio)}" aria-label="${esc(nom(x.municipio))}: ${x.n} ${x.n === 1 ? 'sede' : 'sedes'}" style="fill-opacity:${(.35 + .65 * x.n / max).toFixed(2)}"/>`
        : `<path class="adp-m" d="${m.d}" aria-hidden="true"/>`; }).join('')}<g class="adp-et" aria-hidden="true"></g></svg>`;
    // Etiquetas con la cantidad, al centro de cada municipio con sedes.
    const g = caja.querySelector('.adp-et'), svg = caja.querySelector('svg');
    caja.querySelectorAll('.adp-m.on').forEach(p => {
      const b = p.getBBox(), x = por[llave(p.dataset.muni)];
      g.insertAdjacentHTML('beforeend', `<text x="${(b.x + b.width / 2).toFixed(1)}" y="${(b.y + b.height / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central">${x.n}</text>`);
    });
    svg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.muni) { e.preventDefault(); elegirMuni(e.target.dataset.muni); } });
  }
  function pintarFiltro() {
    const chip = (k, t, c) => `<button type="button" class="sg-chip" data-muni="${esc(k)}" aria-pressed="${llave(muni) === llave(k)}">${esc(t)} <span class="c">${c}</span></button>`;
    document.getElementById('adp-chips').innerHTML = chip('', 'Todos', cat.sedes.length) + cat.por_municipio.map(x => chip(x.municipio, nom(x.municipio), x.n)).join('');
    document.querySelectorAll('#adp-mapa .adp-m.on').forEach(p => p.setAttribute('aria-pressed', String(llave(p.dataset.muni) === llave(muni))));
    document.querySelectorAll('#adp-mapa .adp-m.on').forEach(p => p.classList.toggle('sel', llave(p.dataset.muni) === llave(muni)));
    const ver = cat.sedes.filter(s => !muni || llave(s.municipio) === llave(muni)).sort((a, b) => nom(a.municipio).localeCompare(nom(b.municipio), 'es') || a.sede.localeCompare(b.sede, 'es'));
    document.getElementById('adp-nota').textContent = `${num(ver.length)} ${ver.length === 1 ? 'sede' : 'sedes'}${muni ? ' en ' + nom(muni) : ''}.`;
    document.getElementById('adp-tarjetas').innerHTML = ver.map(s => `<article class="adp-t" aria-labelledby="adp-s-${s.dane_sede}">
        <h3 id="adp-s-${s.dane_sede}">${esc(s.sede)}</h3>
        <p class="adp-t-sub">${esc(s.institucion)}</p>
        <p class="adp-t-dat"><span>${esc(nom(s.municipio))}</span><span>${esc(s.zona || 'Sin zona')}</span><span>${num(s.matricula)} estudiantes</span></p>
        <p><span class="sg-etiqueta ambar">${esc(s.nivel_afectacion || 'Sin nivel')}</span></p>
        ${s.necesita && s.necesita.length ? `<div class="adp-nec"><span class="adp-nec-t">Qué necesita</span><ul>${s.necesita.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <button type="button" class="sg-btn prim" data-ad="interesa" data-dane="${esc(s.dane_sede)}" aria-label="Me interesa: ${esc(s.sede)}">Me interesa</button></article>`).join('');
  }
  function elegirMuni(m) { muni = llave(m) === llave(muni) ? '' : m; pintarFiltro(); }

  /* — pasos de la postulación: correo → código → destino — */
  function pedirCorreo(aviso, valor) {
    poner(`${volver()}<section class="adp-paso" aria-labelledby="adp-h"><h1 id="adp-h">${destino === 'mias' ? 'Vea sus postulaciones' : 'Confirme su correo'}</h1>
      ${sedeSel && destino !== 'mias' ? `<p class="adp-sede">Sede: <b>${esc(sedeSel.sede)}</b> · ${esc(nom(sedeSel.municipio))}</p>` : ''}
      <p>Le enviamos un código de 6 dígitos para confirmar que el correo es suyo.</p>
      ${aviso ? `<p class="adp-aviso" role="alert">${esc(aviso)}</p>` : ''}
      <form class="adp-form" id="adp-f-correo" novalidate><div class="adp-c"><label for="adp-correo">Su correo</label>
        <input type="email" id="adp-correo" autocomplete="email" inputmode="email" maxlength="120" value="${esc(valor || '')}" aria-describedby="adp-e-correo"><p class="adp-err" id="adp-e-correo" role="alert" hidden></p></div>
        <button type="submit" class="sg-btn prim">Enviar el código</button></form></section>`);
    const i = document.getElementById('adp-correo'); if (i && matchMedia('(hover: hover)').matches) i.focus();
  }
  function pedirCodigo(mail, aviso) {
    poner(`${volver('Cambiar el correo', 'correo')}<section class="adp-paso" aria-labelledby="adp-h"><h1 id="adp-h">Escriba el código</h1>
      <p>Lo enviamos a <b>${esc(mail)}</b>. Vale 10 minutos. Si no llega, mire en la carpeta de spam.</p>
      ${aviso ? `<p class="adp-aviso" role="status">${esc(aviso)}</p>` : ''}
      <form class="adp-form" id="adp-f-codigo" novalidate data-correo="${esc(mail)}"><div class="adp-c"><label for="adp-codigo">Código de 6 dígitos</label>
        <input type="text" id="adp-codigo" class="adp-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-describedby="adp-e-codigo"><p class="adp-err" id="adp-e-codigo" role="alert" hidden></p></div>
        <div class="adp-bs"><button type="submit" class="sg-btn prim">Confirmar</button><button type="button" class="sg-btn sec" data-ad="reenviar" data-correo="${esc(mail)}">Enviar otro código</button></div></form></section>`);
    const i = document.getElementById('adp-codigo'); if (i && matchMedia('(hover: hover)').matches) i.focus();
  }
  const errGeneral = (id, t) => { const e = document.getElementById(id); if (e) { e.textContent = t; e.hidden = !t; } };

  function formulario(errores, valores, aviso) {
    const v = valores || {}, e = {}; (errores || []).forEach(x => { if (!e[x.campo]) e[x.campo] = x.mensaje; });
    const c = (k, t, ctl, ay) => `<div class="adp-c${e[k] ? ' mal' : ''}"><label for="adp-${k}">${t}</label>${ctl}${ay ? `<p class="adp-ay" id="adp-a-${k}">${ay}</p>` : ''}<p class="adp-err" id="adp-e-${k}" role="alert"${e[k] ? '' : ' hidden'}>${esc(e[k] || '')}</p></div>`;
    const d = k => `aria-describedby="${(ayudas[k] ? 'adp-a-' + k + ' ' : '') + 'adp-e-' + k}"${e[k] ? ' aria-invalid="true"' : ''}`;
    const ayudas = { celular: 1, mensaje: 1 };
    poner(`${volver()}<section class="adp-paso" aria-labelledby="adp-h"><h1 id="adp-h">Postúlese a esta sede</h1>
      <div class="adp-resumen"><b>${esc(sedeSel.sede)}</b><span>${esc(sedeSel.institucion)} · ${esc(nom(sedeSel.municipio))} · ${num(sedeSel.matricula)} estudiantes</span></div>
      <p class="adp-ay">Su correo: <b>${esc(correo)}</b></p>
      ${aviso || e.dane_sede ? `<p class="adp-aviso" role="alert">${esc(e.dane_sede || aviso)}</p>` : ''}
      <form class="adp-form" id="adp-f-post" novalidate>
        <input type="hidden" id="adp-tipo" value="${esc(TIPOS[0])}">
        ${c('nombre', 'Nombre de la empresa, fundación o persona', `<input type="text" id="adp-nombre" maxlength="120" autocomplete="organization" value="${esc(v.nombre || '')}" ${d('nombre')}>`)}
        ${c('representante', 'Persona de contacto', `<input type="text" id="adp-representante" maxlength="120" autocomplete="name" value="${esc(v.representante || '')}" ${d('representante')}>`)}
        ${c('celular', 'Celular', `<input type="tel" id="adp-celular" inputmode="numeric" maxlength="10" autocomplete="tel-national" value="${esc(v.celular || '')}" ${d('celular')}>`, '10 dígitos, empieza por 3.')}
        ${c('mensaje', 'Mensaje (opcional)', `<textarea id="adp-mensaje" rows="4" maxlength="500" data-cuenta="adp-cuenta" ${d('mensaje')}>${esc(v.mensaje || '')}</textarea>`, '<span id="adp-cuenta">' + (500 - String(v.mensaje || '').length) + '</span> letras disponibles. Cuéntenos cómo quiere apoyar.')}
        <div class="adp-c${e.acepta_datos ? ' mal' : ''}"><label class="adp-chk"><input type="checkbox" id="adp-acepta"${v.acepta_datos ? ' checked' : ''} aria-describedby="adp-e-acepta_datos"${e.acepta_datos ? ' aria-invalid="true"' : ''}><span>${TEXTO_DATOS}</span></label>
          <p class="adp-err" id="adp-e-acepta_datos" role="alert"${e.acepta_datos ? '' : ' hidden'}>${esc(e.acepta_datos || '')}</p></div>
        <button type="submit" class="sg-btn prim" id="adp-enviar">Enviar la postulación</button></form></section>`);
    const mal = main.querySelector('.adp-c.mal'); if (mal) { const i = mal.querySelector('input,select,textarea'); if (i) i.focus(); }
  }
  function contar(t) { const c = document.getElementById(t.dataset.cuenta); if (c) c.textContent = 500 - t.value.length; }

  async function vistaMias() {
    const mi = ++gen;
    poner('<p class="adp-carga" role="status">Buscando sus postulaciones…</p>', false);
    let r; try { r = await backend('adopteMias', { token: tok }); } catch (err) { r = { ok: false, error: err.message }; }
    if (mi !== gen || !pub || pub.hidden) return;
    if (!r.ok) {
      if (r.sesion === false) { tok = ''; destino = 'mias'; return pedirCorreo('Su verificación venció. Confirme su correo de nuevo.', correo); }
      return poner(`${volver()}<div class="sg-vacio" role="alert"><b>No se pudieron cargar sus postulaciones</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p></div>`);
    }
    const t = x => `<article class="adp-t adp-mia" aria-labelledby="adp-m-${esc(x.id_postulacion)}"><div class="adp-mia-cab"><h3 id="adp-m-${esc(x.id_postulacion)}">${esc(x.sede)}</h3>${etiqueta(x.estado)}</div>
      <p class="adp-t-sub">${esc(x.institucion)} · ${esc(nom(x.municipio))}</p>
      <p class="adp-ay">${esc(x.tipo)} · Enviada el ${esc(fecha(x.fecha))}</p>
      ${x.estado === 'RECIBIDA' ? '<p>La Secretaría la está revisando. Aquí verá la decisión.</p>' : ''}
      ${x.estado === 'NO_ASIGNADA' ? `<p class="adp-motivo"><b>Motivo:</b> ${esc(x.motivo || 'Sin motivo escrito.')}</p>` : ''}
      ${x.estado === 'ASIGNADA' ? `<p><b>Esta sede quedó asignada a usted.</b></p>${x.avance ? `<dl class="adp-av"><dt>Estado de la obra</dt><dd>${esc(x.avance.estado_obra || 'Sin estado')}</dd>${ETAPAS.map(([k, c]) => `<dt>${k}</dt><dd>${esc(fecha(x.avance[c]) || 'Sin fecha aún')}</dd>`).join('')}</dl>` : ''}` : ''}</article>`;
    poner(`${volver()}<section aria-labelledby="adp-h"><h1 id="adp-h">Sus postulaciones</h1><p class="adp-ay">Correo: <b>${esc(r.correo || correo)}</b></p>
      ${r.postulaciones.length ? `<div class="adp-tarjetas">${r.postulaciones.map(t).join('')}</div>` : '<div class="sg-vacio"><b>Todavía no tiene postulaciones</b>Elija una sede en el catálogo y use «Me interesa».</div>'}</section>`);
  }

  async function clicPub(ev) {
    const b = ev.target.closest('[data-ad]'), m = ev.target.closest('[data-muni]');
    if (m && !b) return elegirMuni(m.dataset.muni);
    if (!b) return;
    switch (b.dataset.ad) {
      case 'salir': history.replaceState(null, '', location.pathname + location.search); return adopteCerrar();
      case 'catalogo': return vistaCatalogo();
      case 'correo': return pedirCorreo('', correo);
      case 'interesa': sedeSel = cat.sedes.find(s => s.dane_sede === b.dataset.dane) || null; if (!sedeSel) return; destino = 'post'; return tok ? formulario() : pedirCorreo();
      case 'mias': destino = 'mias'; return tok ? vistaMias() : pedirCorreo();
      case 'reenviar': return solicitar(b.dataset.correo, b, true);
    }
  }
  async function solicitar(mail, btn, reenvio) {
    const soltar = ocupar(btn, 'Enviando…');
    let r; try { r = await backend('adopteSolicitarCodigo', { correo: mail }); } catch (err) { r = { ok: false, error: err.message }; }
    if (typeof soltar === 'function') soltar();
    if (!r.ok) {
      if (r.cerrado) { cat = null; return vistaCatalogo(); }
      if (reenvio) return avisar(r.error || 'No se pudo enviar el código.', 'error');
      errGeneral('adp-e-correo', r.error || 'No se pudo enviar el código.'); const i = document.getElementById('adp-correo'); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); }
      return;
    }
    pedirCodigo(mail, reenvio ? 'Enviamos otro código.' : '');
  }
  async function enviarPub(ev) {
    ev.preventDefault();
    const f = ev.target, btn = f.querySelector('button[type=submit]');
    if (f.id === 'adp-f-correo') {
      const mail = document.getElementById('adp-correo').value.trim().toLowerCase(); correo = mail;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { errGeneral('adp-e-correo', 'Escriba un correo válido.'); return document.getElementById('adp-correo').focus(); }
      errGeneral('adp-e-correo', ''); return solicitar(mail, btn, false);
    }
    if (f.id === 'adp-f-codigo') {
      const mail = f.dataset.correo, cod = document.getElementById('adp-codigo').value.replace(/\D/g, '');
      if (cod.length !== 6) { errGeneral('adp-e-codigo', 'Escriba los 6 dígitos del código.'); return document.getElementById('adp-codigo').focus(); }
      const soltar = ocupar(btn, 'Confirmando…');
      let r; try { r = await backend('adopteValidarCodigo', { correo: mail, codigo: cod }); } catch (err) { r = { ok: false, error: err.message }; }
      if (typeof soltar === 'function') soltar();
      if (!r.ok) { errGeneral('adp-e-codigo', r.error || 'Código inválido o vencido.'); return document.getElementById('adp-codigo').focus(); }
      tok = r.token; correo = r.correo || mail;
      return destino === 'mias' ? vistaMias() : sedeSel ? formulario() : vistaCatalogo();
    }
    if (f.id === 'adp-f-post') {
      const v = { tipo: document.getElementById('adp-tipo').value, nombre: document.getElementById('adp-nombre').value.trim(), representante: document.getElementById('adp-representante').value.trim(),
        celular: document.getElementById('adp-celular').value.replace(/\D/g, ''), mensaje: document.getElementById('adp-mensaje').value.trim(), acepta_datos: document.getElementById('adp-acepta').checked };
      const soltar = ocupar(btn, 'Enviando…');
      let r; try { r = await backend('adoptePostular', Object.assign({ token: tok, dane_sede: sedeSel.dane_sede }, v)); } catch (err) { r = { ok: false, error: err.message, sinConfirmar: !!(err && err.sinConfirmar) }; }
      if (typeof soltar === 'function') soltar();
      if (r.ok) {
        const p = r.postulacion; cat = null;
        return poner(`<section class="adp-paso adp-listo" aria-labelledby="adp-h"><h1 id="adp-h">Recibimos su postulación</h1>
          <p><b>${esc(p.sede)}</b> · ${esc(nom(p.municipio))} ${etiqueta(p.estado)}</p>
          <p>La Secretaría compara a los interesados y decide. Vuelva con su correo y un código para ver la decisión y el avance de la obra.</p>
          <div class="adp-bs"><button type="button" class="sg-btn prim" data-ad="mias">Ver mis postulaciones</button><button type="button" class="sg-btn sec" data-ad="catalogo">Volver al catálogo</button></div></section>`);
      }
      if (r.cerrado) { cat = null; return vistaCatalogo(); }
      if (r.sesion === false) { tok = ''; return pedirCorreo('Su verificación venció. Confirme su correo de nuevo.', correo); }
      if ((r.errores || []).some(x => x.campo === 'dane_sede')) cat = null;
      return formulario(r.errores && r.errores.length ? r.errores : [], v, r.errores && r.errores.length ? 'Revise los datos marcados.' : (r.error || 'No se pudo enviar la postulación.'));
    }
  }

  /* ═══════════════ 2. VISTA INTERNA ═══════════════ */

  let raiz = null, D = null, memo = {},  filtro = 'con', ventanaSede = null, dane = '';

  async function pintarAdopte(contenedor) {
    const r0 = document.createElement('div');
    r0.className = 'a2 adi'; contenedor.replaceChildren(r0); raiz = r0; filtro = 'con';
    r0.innerHTML = cabeza() + '<p class="a2-carga" role="status">Cargando las postulaciones…</p>';
    r0.addEventListener('click', clicInt);
    await cargar();
  }
  const cabeza = () => encabezado({ icono: 'donante', titulo: 'Adopte una sede', sub: 'Empresas, fundaciones y personas que se postulan para apoyar sedes libres. La Secretaría decide.',
    acciones: '<button type="button" class="sg-btn sec" data-adi="otra">Actualizar</button>' });

  async function cargar() {
    const mi = raiz;
    let r; try { r = await backend('adopteListar', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
    if (mi !== raiz || !mi.isConnected) return;
    if (!r.ok) {
      mi.innerHTML = cabeza() + `<div class="sg-vacio" role="alert"><b>No se pudieron cargar las postulaciones</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-adi="otra">Reintentar</button></div>`;
      return;
    }
    ponerD(r); pintarInt();
  }
  // Se recuerdan los datos de cada sede: al asignarse sale del catálogo y, sin esto, la ficha perdería estudiantes y nivel.
  function ponerD(r) { D = r; r.sedes.forEach(s => { memo[s.dane_sede] = s; }); }

  // Una fila por sede: las libres del catálogo y las que ya tienen una postulación (también las asignadas, que salen del catálogo).
  function filas() {
    const por = {};
    D.sedes.forEach(s => { por[s.dane_sede] = { dane: s.dane_sede, sede: s.sede, institucion: s.institucion, municipio: s.municipio, matricula: s.matricula, nivel: s.nivel_afectacion, libre: true, posts: [] }; });
    D.postulaciones.forEach(p => { const f = por[p.dane_sede] || (por[p.dane_sede] = { dane: p.dane_sede, sede: p.sede, institucion: (memo[p.dane_sede] || {}).institucion || '', municipio: p.municipio, matricula: (memo[p.dane_sede] || {}).matricula ?? null, nivel: (memo[p.dane_sede] || {}).nivel_afectacion || '', libre: false, posts: [] }); f.posts.push(p); });
    Object.values(por).forEach(f => { f.pend = f.posts.filter(p => p.estado === 'RECIBIDA').length; f.asig = f.posts.some(p => p.estado === 'ASIGNADA'); });
    return Object.values(por);
  }
  const ver = () => filas().filter(f => filtro === 'con' ? f.pend > 0 : filtro === 'sin' ? f.libre && !f.pend : filtro === 'asig' ? f.asig : true)
    .sort((a, b) => b.pend - a.pend || nom(a.municipio).localeCompare(nom(b.municipio), 'es') || a.sede.localeCompare(b.sede, 'es'));

  function pintarInt() {
    if (!raiz || !raiz.isConnected) return;
    const F = filas(), pend = D.postulaciones.filter(p => p.estado === 'RECIBIDA').length;
    menuConteo('adopte', pend || '', !!pend);
    const chip = (k, t, n) => `<button type="button" class="sg-chip" data-adi-f="${k}" aria-pressed="${filtro === k}">${t} <span class="c">${n}</span></button>`;
    const cifra = (n, t, s) => `<div class="vd-k"><span class="vd-k-n">${num(n)}</span><span class="vd-k-l">${t}</span><span class="vd-k-s">${s}</span></div>`;
    raiz.innerHTML = cabeza() + `<div class="adi-estado"><span class="sg-etiqueta ${D.abierto ? 'ok' : 'ambar'}">${D.abierto ? 'Abierto al público' : TEXTO_CERRADO}</span></div>
      <div class="vd a2-vd"><div class="vd-kpi">${cifra(D.libres, D.libres === 1 ? 'sede libre' : 'sedes libres', 'en el catálogo')}${cifra(D.postulaciones.length, 'postulaciones', 'en total')}
        ${cifra(pend, 'por decidir', 'estado «Recibida»')}${cifra(F.filter(f => f.asig).length, F.filter(f => f.asig).length === 1 ? 'sede asignada' : 'sedes asignadas', 'salen del catálogo')}</div></div>
      <details class="adi-criterio"><summary>¿Qué sedes están libres?</summary><p>${esc(D.criterio)}</p></details>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar sedes">${chip('con', 'Con interesados', F.filter(f => f.pend).length)}${chip('sin', 'Sin interesados', F.filter(f => f.libre && !f.pend).length)}${chip('asig', 'Asignadas', F.filter(f => f.asig).length)}${chip('todas', 'Todas', F.length)}</div></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja adi-hoja"><thead><tr><th>Sede</th><th>Estudiantes</th><th>Nivel</th><th>Interesados</th></tr></thead><tbody id="adi-filas"></tbody></table></div>
      <p class="a2-nota" id="adi-nota" role="status"></p>`;
    pintarFilas();
  }
  function pintarFilas() {
    const v = ver();
    document.getElementById('adi-filas').innerHTML = v.map(f => `<tr class="click" data-k="${esc(f.dane)}">
        <td><button type="button" class="a2-nom" aria-label="Abrir ${esc(f.sede)}">${esc(f.sede)}</button><small>${esc(nom(f.municipio))}${f.institucion ? ' · ' + esc(f.institucion) : ''}</small></td>
        <td class="adi-est">${f.matricula == null ? '—' : num(f.matricula)}<em> estudiantes</em></td>
        <td>${f.nivel ? esc(f.nivel) : '—'}</td>
        <td>${f.asig ? '<span class="sg-etiqueta ok">Asignada</span>' : f.pend ? `<span class="sg-etiqueta ambar">${f.pend} por decidir</span>` : '<span class="sg-etiqueta gris">Ninguno</span>'}</td></tr>`).join('')
      || '<tr class="a2-nada"><td colspan="4">No hay sedes en este filtro.</td></tr>';
    document.getElementById('adi-nota').textContent = v.length ? `${num(v.length)} ${v.length === 1 ? 'sede' : 'sedes'}.` : '';
  }

  const esAdmin = () => rol === 'admin';
  function fichaSede() {
    const f = filas().find(x => x.dane === dane); if (!f || !ventanaSede) return;
    const orden = { RECIBIDA: 0, ASIGNADA: 1, NO_ASIGNADA: 2 };
    const ps = f.posts.slice().sort((a, b) => orden[a.estado] - orden[b.estado] || String(a.fecha).localeCompare(String(b.fecha)));
    const hay = ps.some(p => p.estado === 'RECIBIDA');
    ventanaSede.cuerpo.innerHTML = `<div class="adi-ficha">
      <p class="adi-dat">${f.matricula == null ? '' : num(f.matricula) + ' estudiantes · '}${esc(f.nivel || 'Sin nivel')}${f.asig ? ' · <b>Ya está asignada</b>' : ''}</p>
      ${!esAdmin() && hay ? '<p class="adi-solo">Solo el Administrador asigna o no asigna una sede.</p>' : ''}
      ${ps.length ? `<div class="adi-lado">${ps.map(p => `<article class="adi-p ${p.estado.toLowerCase()}" data-id="${esc(p.id_postulacion)}" aria-label="Postulación de ${esc(p.nombre)}">
          <div class="adi-p-cab"><h3>${esc(p.nombre)}</h3>${etiqueta(p.estado)}</div>
          <dl><dt>Tipo</dt><dd>${esc(p.tipo)}</dd><dt>Contacto</dt><dd>${esc(p.representante)}</dd>
            <dt>Celular</dt><dd><a href="tel:${esc(p.celular)}">${esc(p.celular)}</a></dd><dt>Correo</dt><dd><a href="mailto:${esc(p.correo)}">${esc(p.correo)}</a></dd>
            <dt>Enviada</dt><dd>${esc(fecha(p.fecha))}</dd><dt>Mensaje</dt><dd>${p.mensaje ? esc(p.mensaje) : '<span class="adi-nd">Sin mensaje</span>'}</dd>
            ${p.estado !== 'RECIBIDA' ? `<dt>Decidió</dt><dd>${esc(p.decidio || '—')} · ${esc(fecha(p.fecha_decision))}</dd>${p.motivo ? `<dt>Motivo</dt><dd>${esc(p.motivo)}</dd>` : ''}` : ''}</dl>
          ${esAdmin() && p.estado === 'RECIBIDA' ? `<div class="adi-acc"><button type="button" class="sg-btn prim" data-adi="asignar" data-id="${esc(p.id_postulacion)}">Asignar esta sede</button>
            <button type="button" class="sg-btn sec" data-adi="no" data-id="${esc(p.id_postulacion)}">No asignar</button></div>
            <div class="adi-no" hidden><label for="adi-m-${esc(p.id_postulacion)}">Motivo (lo va a leer el interesado)</label><textarea id="adi-m-${esc(p.id_postulacion)}" rows="3" maxlength="500"></textarea>
              <p class="adi-err" role="alert" hidden></p><button type="button" class="sg-btn prim" data-adi="no-guardar" data-id="${esc(p.id_postulacion)}">Guardar: no asignada</button></div>` : ''}</article>`).join('')}</div>`
        : '<p class="adi-nd">Esta sede todavía no tiene postulaciones.</p>'}</div>`;
  }
  function abrirSede(k) {
    const f = filas().find(x => x.dane === k); if (!f) return;
    dane = k;
    ventanaSede = ventana({ titulo: f.sede, sub: `${nom(f.municipio)}${f.institucion ? ' · ' + f.institucion : ''} · DANE ${f.dane}`, ancho: 980, html: '', alCerrar: () => { ventanaSede = null; if (raiz && raiz.isConnected) pintarInt(); } });
    ventanaSede.el.addEventListener('click', clicInt);
    fichaSede();
  }
  async function decidir(id, decision, motivo, btn) {
    const soltar = ocupar(btn, 'Guardando…');
    let r; try { r = await backend('adopteDecidir', { token: sesion.token, id_postulacion: id, decision, motivo }); } catch (err) { r = { ok: false, error: err.message }; }
    if (typeof soltar === 'function') soltar();
    if (!r.ok) {
      const art = ventanaSede && ventanaSede.el.querySelector(`[data-id="${id}"]`), e = art && art.querySelector('.adi-err');
      if (e && r.campo === 'motivo') { e.textContent = r.error; e.hidden = false; art.querySelector('textarea').focus(); } else avisar(r.error || 'No se pudo guardar la decisión.', 'error');
      return;
    }
    ponerD(r); avisar(decision === 'ASIGNADA' ? 'Sede asignada. Las demás postulaciones quedaron como «No asignada».' : 'Quedó como «No asignada».', 'ok');
    fichaSede();
  }
  async function clicInt(ev) {
    const t = ev.target, b = t.closest('[data-adi]'), c = t.closest('[data-adi-f]'), fila = t.closest('tr[data-k]');
    if (c) { filtro = c.dataset.adiF; raiz.querySelectorAll('[data-adi-f]').forEach(x => x.setAttribute('aria-pressed', String(x === c))); return pintarFilas(); }
    if (fila && !b) return abrirSede(fila.dataset.k);
    if (!b) return;
    const id = b.dataset.id;
    switch (b.dataset.adi) {
      case 'otra': raiz.innerHTML = cabeza() + '<p class="a2-carga" role="status">Cargando las postulaciones…</p>'; return cargar();
      case 'no': { const art = b.closest('.adi-p'), caja = art.querySelector('.adi-no'); caja.hidden = false; art.querySelector('.adi-acc').hidden = true; return caja.querySelector('textarea').focus(); }
      case 'no-guardar': { const m = document.getElementById('adi-m-' + id).value.trim(), e = b.closest('.adi-no').querySelector('.adi-err');
        if (!m) { e.textContent = 'Escriba el motivo: el interesado lo va a leer.'; e.hidden = false; return document.getElementById('adi-m-' + id).focus(); }
        return decidir(id, 'NO_ASIGNADA', m, b); }
      case 'asignar': {
        const p = D.postulaciones.find(x => x.id_postulacion === id), otras = D.postulaciones.filter(x => x.dane_sede === p.dane_sede && x.estado === 'RECIBIDA' && x.id_postulacion !== id).length;
        const si = await confirmar({ titulo: 'Asignar esta sede', html: `<p>La sede <b>${esc(p.sede)}</b> se asigna a:</p><p><b>${esc(p.nombre)}</b></p><p>${otras ? `Las otras ${otras} postulaciones pendientes pasan a «No asignada» y la sede sale del catálogo.` : 'La sede sale del catálogo.'}</p>`, aceptar: 'Asignar' });
        if (si) return decidir(id, 'ASIGNADA', '', b);
        return;
      }
    }
  }

  window.pintarAdopte = pintarAdopte;
  window.adopteEnlaceIngreso = adopteEnlaceIngreso;
  window.adopteAbrir = adopteAbrir;
})();
