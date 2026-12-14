/* app/js/marco.js — Armazón con la distribución del SIGE (2026-12-02): menú por secciones, barra inferior en celular, menú del usuario,
   ventanas superpuestas e íconos. Script clásico, ámbito global; solo declaraciones (lo arma arranque.js con marcoArmar()).
   Para las demás pantallas:
     ic(nombre)                         → SVG del ícono (nombres en MK_ICONOS).
     encabezado({icono,titulo,sub,acciones}) → HTML del encabezado de pantalla (.pt). titulo y sub llegan ya escapados o con HTML propio.
     ventana({titulo,sub,html,pie,ancho,antesDeCerrar,alCerrar}) → abre una ventana superpuesta; devuelve {el,cuerpo,pie,cerrar(forzar),titulo(t,s)}.
         antesDeCerrar(): false (o promesa de false) impide cerrar. Se cierra con Esc, con la ✕ y con un clic fuera.
     menuConteo(clave, texto, pendiente) → número al lado de una opción del menú ('' lo quita; pendiente=true lo resalta).
     menuPaso(paso, hecho)              → marca con ✓ un paso del corte 2 en el menú del alcalde (sedes, rectores, word, pdf).
     menuTarjeta(html)                  → tarjeta al pie del menú (plazo y avance). */

  const MK_ICONOS = {
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>', cerrar: '<path d="m6 6 12 12M18 6 6 18"/>', flecha: '<path d="m7 10 5 5 5-5"/>',
    inicio: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>',
    escuela: '<path d="M3.5 20V11l8.5-5 8.5 5v9zM12 6V2.5h4v2.2h-4M9.8 20v-4.5h4.4V20M7 13.2h.1M17 13.2h.1"/><circle cx="12" cy="11.4" r="1.3"/>',
    corte: '<path d="M8 4.5H5.5V21h13V4.5H16M8.5 3h7v3.2h-7zM8.8 13.5l2.2 2.2 4.4-4.6"/>',
    avance: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 5.5"/>',
    tabla: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.8"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
    tablero: '<path d="M4 20V11M10 20V5M16 20v-7M21.5 20.5h-19"/>',
    mapa: '<path d="m3.5 6.5 5.5-2 6 2.5 5.5-2v13L15 20l-6-2.5-5.5 2zM9 4.5v13M15 7v13"/>',
    historia: '<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5M12 7.5V12l3 2"/>',
    documento: '<path d="M6 3.5h8l4.5 4.5v12.5H6zM13.5 3.5v5h5M9 13h6M9 16.5h6"/>',
    municipios: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    dinero: '<rect x="3" y="6.5" width="18" height="11" rx="1.8"/><circle cx="12" cy="12" r="2.6"/><path d="M6.3 12h.1M17.7 12h.1"/>',
    verificar: '<path d="M12 3.2 19.5 6v5.5c0 4.6-3.1 7.7-7.5 9.3-4.4-1.6-7.5-4.7-7.5-9.3V6zM8.8 12l2.3 2.3 4.3-4.5"/>',
    cargar: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 15v4.5h15V15"/>', descargar: '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M4.5 16.5v3h15v-3"/>',
    lotes: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.3 12 20.8l8.5-4.5"/>',
    alerta: '<path d="M12 4 21 19.5H3zM12 10v4.5M12 17v.1"/>', bien: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.6 2.6 4.8-5.2"/>',
    usuarios: '<circle cx="9.5" cy="8.5" r="3.3"/><path d="M3.5 19.5c0-3.4 2.6-5.3 6-5.3s6 1.9 6 5.3M15.5 5.6a3.1 3.1 0 0 1 0 5.8M17.5 14.6c2 .7 3 2.4 3 4.9"/>',
    clave: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.8"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5M12 14.2v2.2"/>',
    video: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.6v6.8l5.4-3.4z"/>', copi: '<rect x="5" y="7.5" width="14" height="12" rx="3.5"/><path d="M12 7.5V4M9 12.5h.1M15 12.5h.1M9.8 16h4.4"/>',
    salir: '<path d="M10 4.5H5v15h5M14.5 8l4 4-4 4M18.5 12H9.5"/>', lapiz: '<path d="m5 19 1-4.2L16 4.8l3.2 3.2-10 10zM14 6.8 17.2 10"/>',
    sello: '<circle cx="12" cy="9.5" r="6"/><path d="m9.5 9.6 1.8 1.8 3.3-3.5M8.5 14.5 7 21l5-2.6L17 21l-1.5-6.5"/>',
    donante: '<path d="M12 19.5s-7.5-4.4-7.5-9.9A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.2c0 5.5-7.5 9.9-7.5 9.9z"/>',
    bitacora: '<path d="M5 4.5h10.5L19 8v11.5H5zM8.5 9h4M8.5 12.5h7M8.5 16h7"/>', telefono: '<path d="M6 4h3.2l1.6 4.2-2 1.4a11 11 0 0 0 5.6 5.6l1.4-2 4.2 1.6V18c0 1.1-.9 2-2 2A14 14 0 0 1 4 6c0-1.1.9-2 2-2z"/>',
    calendario: '<rect x="4" y="5.5" width="16" height="14.5" rx="1.8"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>', rector: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.8 3-6 7-6s7 2.2 7 6"/>',
    firma: '<path d="M4 19.5h16M5 15.5c3-1 4-10 6.5-10 2 0 .5 7-1 8.5 2-1 3-3 4-3s.5 2.5 1.5 2.5S18 12 19 12"/>', izq: '<path d="m14.5 6-6 6 6 6"/>', der: '<path d="m9.5 6 6 6-6 6"/>',
  };
  const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MK_ICONOS[n] || ''}</svg>`;

  /* Menú. Cada opción: [vista, texto, ícono, paso, texto corto del riel plegado]. Desde 2026-12-04 las secciones están siempre a la vista
     (antes se plegaban y había que abrirlas). Una sección sin opciones visibles para el rol no se dibuja. */
  const MK_MENU_SED = [
    { v: ['inicio', 'Inicio', 'inicio'] },
    { t: 'El trabajo de hoy', v: [['avance2', 'Avance por municipio', 'avance', '', 'Avance'], ['autoriza', 'Autorización de sedes', 'sello', '', 'Autorizar'], ['donantes', 'Donantes', 'donante'], ['adopte', 'Adopte una sede', 'donante', '', 'Adopte'], ['llamadas', 'Lista de llamadas', 'telefono', '', 'Llamadas']] },
    { t: 'Las sedes', v: [['plan', 'Tabla del plan', 'tabla', '', 'Tabla'], ['tablero3d', 'Tablero de Caldas', 'tablero', '', 'Tablero']] },
    { t: 'Consulta y control', v: [['cifras', 'Cifras para oficios', 'tabla', '', 'Cifras'], ['historia', 'Historia de la reconstrucción', 'historia', '', 'Historia'], ['corte1', 'Primer corte', 'corte', '', 'Corte 1'], ['confirmaciones', 'Certificados del corte 1', 'municipios', '', 'Certificados'],
      ['usuarios', 'Usuarios', 'usuarios'], ['bitacora', 'Bitácora', 'bitacora'], ['resumen', 'Resumen de los lunes', 'calendario', '', 'Lunes']] },
    { t: 'Presupuestos', v: [['sedes', 'Sedes', 'escuela'], ['tablero', 'Tablero de presupuestos', 'tablero', '', 'Tablero'],
      ['verif', 'Verificación', 'verificar'], ['cargas', 'Cargas', 'cargar'], ['lotes', 'Lotes', 'lotes'], ['hallazgos', 'Hallazgos', 'alerta']] },
  ];
  const MK_PASOS = { sedes: 1, rectores: 2, word: 3, pdf: 4 };
  const MK_MENU_ALCALDE = [
    { v: ['inicio', 'Inicio', 'inicio'] },
    { t: 'Su tarea: corte 2', v: [['corte2', 'Responder las sedes', '', 'sedes', 'Sedes'], ['corte2', 'Confirmar los rectores', '', 'rectores', 'Rectores'],
      ['corte2', 'Descargar el Word', '', 'word', 'Word'], ['corte2', 'Firmar y cargar', '', 'pdf', 'Cargar']] },
    { t: 'Sus sedes', v: [['autoriza', 'Soportes y autorización', 'sello', '', 'Soportes'], ['plan', 'Sus sedes en el plan', 'tabla', '', 'Plan'],
      ['tablero3d', 'Tablero de Caldas', 'tablero', '', 'Tablero'], ['corte1', 'Primer corte', 'corte', '', 'Corte 1'], ['historia', 'Historia de la reconstrucción', 'historia', '', 'Historia']] },
  ];
  const MK_MENU_OTROS = [{ v: ['inicio', 'Inicio', 'inicio'] }, { v: ['sedes', 'Mis sedes', 'escuela'] }];
  const MK_CLAVE = 'rs-menu';
  let mkRolDibujado = null, mkVentanas = [];
  const mkConteos = {}, mkHechos = {};

  function mkLeer(){ try { return JSON.parse(localStorage.getItem(MK_CLAVE)) || {}; } catch (e) { return {}; } }
  function mkGuardar(o){ try { localStorage.setItem(MK_CLAVE, JSON.stringify(Object.assign(mkLeer(), o))); } catch (e) { /* no se recuerda */ } }

  function mkVistaHtml([v, t, i, paso, corto]){
    const id = v === 'verif' ? ' id="riel-cand-verif"' : v === 'hallazgos' ? ' id="riel-cand-hallazgos"' : '';
    const cl = paso || v, c = mkConteos[cl];
    return `<a href="#" class="mk-vista" data-mod="${v}"${paso ? ` data-paso="${paso}"` : ''}>${paso ? `<span class="mk-paso">${MK_PASOS[paso]}</span>` : ic(i)}
      <span class="tx" data-largo="${t}" data-corto="${corto || t}">${t}</span><span class="mk-c${id ? ' p oculto' : c && c.p ? ' p' : ''}"${id} data-c="${cl}">${c ? esc(c.t) : ''}</span></a>`;
  }

  // Lo llama pintarRiel (arranque.js) en cada repintado; el menú solo se vuelve a dibujar si cambió el rol.
  function marcoMenu(R, mod){
    const nav = document.getElementById('riel');
    if (mkRolDibujado !== rol){
      mkRolDibujado = rol;
      const menu = rol === 'alcalde' ? MK_MENU_ALCALDE : R.interno ? MK_MENU_SED : MK_MENU_OTROS;
      nav.querySelector('#mk-opciones').innerHTML = menu.map(g => {
        if (!g.t) return R.ve.includes(g.v[0]) ? mkVistaHtml(g.v) : '';
        const vs = g.v.filter(x => R.ve.includes(x[0]));
        return vs.length ? `<div class="mk-grupo"><h2 class="mk-tit">${g.t}</h2>${vs.map(mkVistaHtml).join('')}</div>` : '';
      }).join('');
      const infVe = { infra: [['inicio', 'Inicio', 'inicio'], ['autoriza', 'Autorizar', 'sello'], ['plan', 'Plan', 'tabla'], ['tablero3d', 'Tablero', 'tablero']],
        consulta: [['inicio', 'Inicio', 'inicio'], ['avance2', 'Avance', 'avance'], ['plan', 'Plan', 'tabla'], ['tablero3d', 'Tablero', 'tablero']] }[rol];
      const inf = infVe ? infVe : rol === 'alcalde' ? [['inicio', 'Inicio', 'inicio'], ['corte2', 'Corte 2', 'corte'], ['plan', 'Mis sedes', 'tabla'], ['autoriza', 'Soportes', 'sello']]
        : R.interno ? [['inicio', 'Inicio', 'inicio'], ['avance2', 'Avance', 'avance'], ['plan', 'Plan', 'tabla'], ['autoriza', 'Autorizar', 'sello']] : MK_MENU_OTROS.map(x => x.v);
      document.getElementById('mk-inf').innerHTML = inf.filter(x => R.ve.includes(x[0])).map(([v, t, i]) => `<a href="#" data-mod="${v}">${ic(i)}${t}</a>`).join('');
      Object.keys(mkHechos).forEach(p => menuPaso(p, mkHechos[p]));
      mkRotulos();
    }
    const pasoAct = typeof c2PasoActual === 'function' ? c2PasoActual() : '';
    document.querySelectorAll('#riel a[data-mod],#mk-inf a[data-mod]').forEach(a => {
      const s = a.dataset.mod === mod && (!a.dataset.paso || a.dataset.paso === pasoAct);
      a.classList.toggle('sel', s);
      if (s) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  const mkAngosta = () => matchMedia('(max-width:900px)').matches;
  function mkRotulos(){
    const pl = document.getElementById('mk-shell').classList.contains('mk-plegado') && !mkAngosta();
    document.querySelectorAll('#riel .tx[data-largo]').forEach(x => { x.textContent = pl ? x.dataset.corto : x.dataset.largo; });
  }
  function menuConteo(clave, texto, pendiente){
    mkConteos[clave] = { t: String(texto ?? ''), p: !!pendiente };
    const e = document.querySelector(`#riel [data-c="${clave}"]`);
    if (e){ e.textContent = mkConteos[clave].t; e.classList.toggle('p', !!pendiente); }
  }
  function menuPaso(paso, hecho){
    mkHechos[paso] = !!hecho;
    const e = document.querySelector(`#riel [data-paso="${paso}"] .mk-paso`);
    if (e){ e.classList.toggle('ok', !!hecho); e.textContent = hecho ? '✓' : MK_PASOS[paso]; }
  }
  function menuTarjeta(html){ const e = document.getElementById('mk-tarjeta'); if (e) e.innerHTML = html || ''; }
  // Al salir, el menú del siguiente usuario empieza limpio.
  function marcoOlvidar(){
    mkRolDibujado = null;
    [mkConteos, mkHechos].forEach(o => Object.keys(o).forEach(k => delete o[k]));
    menuTarjeta(''); mkVentanas.slice().forEach(v => v.cerrar(true));
  }

  function marcoArmar(){
    const shell = document.getElementById('mk-shell'), menu = document.getElementById('btn-menu'), av = document.getElementById('av'), caja = document.getElementById('mk-caja');
    document.querySelectorAll('#mk-shell [data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)));
    if (mkLeer().plegado) shell.classList.add('mk-plegado');
    const estado = () => menu.setAttribute('aria-expanded', String(mkAngosta() ? shell.classList.contains('menu-abierto') : !shell.classList.contains('mk-plegado')));
    const cerrarCajon = () => { shell.classList.remove('menu-abierto'); estado(); };
    const cerrarCaja = foco => { if (caja.hidden) return; caja.hidden = true; av.setAttribute('aria-expanded', 'false'); if (foco) av.focus(); };
    estado();
    menu.addEventListener('click', () => {
      if (mkAngosta()) shell.classList.toggle('menu-abierto');
      else mkGuardar({ plegado: shell.classList.toggle('mk-plegado') });
      mkRotulos(); estado();
    });
    matchMedia('(max-width:900px)').addEventListener('change', () => { cerrarCajon(); mkRotulos(); });
    document.getElementById('mk-velo').addEventListener('click', cerrarCajon);
    document.getElementById('mk-inicio').addEventListener('click', e => { e.preventDefault(); irA(ROLES[rol].ve.includes('inicio') ? 'inicio' : ROLES[rol].ve[0]); });
    const navegar = async e => {
      const a = e.target.closest('a[data-mod]');
      if (!a) return;
      e.preventDefault(); cerrarCajon();
      await irA(a.dataset.mod);
      if (a.dataset.paso && vista === 'corte2' && typeof c2AbrirPaso === 'function') c2AbrirPaso(a.dataset.paso);
    };
    document.getElementById('riel').addEventListener('click', navegar);
    document.getElementById('mk-inf').addEventListener('click', navegar);
    av.addEventListener('click', () => { caja.hidden = !caja.hidden; av.setAttribute('aria-expanded', String(!caja.hidden)); if (!caja.hidden) caja.querySelector('button:not(.oculto)').focus(); });
    caja.addEventListener('click', e => { if (e.target.closest('button')) cerrarCaja(false); });
    document.addEventListener('click', e => { if (!e.target.closest('.mk-usuario')) cerrarCaja(false); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const dlg = document.getElementById('dlg');
      if (dlg && !dlg.classList.contains('oculto')) return; // la pregunta de confirmación está encima
      if (mkVentanas.length){ e.preventDefault(); mkVentanas[mkVentanas.length - 1].cerrar(); return; }
      cerrarCaja(true);
      if (shell.classList.contains('menu-abierto')){ cerrarCajon(); menu.focus(); }
    });
  }

  function encabezado(o){
    return `<header class="pt"><div class="pt-tx"><h1>${o.icono ? ic(o.icono) : ''}<span>${o.titulo}</span></h1>${o.sub ? `<p>${o.sub}</p>` : ''}</div>${o.acciones ? `<div class="pt-acc">${o.acciones}</div>` : ''}</header>`;
  }

  function ventana(o){
    const el = document.createElement('div'), antes = document.activeElement, fondo = document.getElementById('v-shell');
    el.className = 'vt';
    if (o.ancho) el.style.setProperty('--vt-ancho', o.ancho + 'px');
    el.innerHTML = `<div class="vt-caja" role="dialog" aria-modal="true" tabindex="-1" aria-label="${esc(o.titulo || 'Detalle')}"><div class="vt-cab"><div><h2>${esc(o.titulo || '')}</h2><p>${esc(o.sub || '')}</p></div>
      <button type="button" class="mk-r" data-vt-cerrar aria-label="Cerrar la ventana">${ic('cerrar')}</button></div><div class="vt-cuerpo">${o.html || ''}</div><div class="vt-pie">${o.pie || ''}</div></div>`;
    fondo.parentElement.appendChild(el);
    const V = { el, cuerpo: el.querySelector('.vt-cuerpo'), pie: el.querySelector('.vt-pie'),
      titulo(t, s){ el.querySelector('h2').textContent = t; el.querySelector('.vt-cab p').textContent = s || ''; el.querySelector('.vt-caja').setAttribute('aria-label', t); },
      async cerrar(forzar){
        if (V.cerrada || V.cerrando) return;
        if (!forzar && o.antesDeCerrar){ V.cerrando = true; let ok; try { ok = await o.antesDeCerrar(); } finally { V.cerrando = false; } if (ok === false) return; }
        V.cerrada = true; mkVentanas = mkVentanas.filter(x => x !== V); el.remove();
        const arriba = mkVentanas[mkVentanas.length - 1];
        if (arriba) arriba.el.inert = false; else { fondo.inert = false; document.documentElement.style.overflow = ''; }
        if (antes && antes.isConnected) antes.focus({ preventScroll: true });
        if (o.alCerrar) o.alCerrar();
      } };
    mkVentanas.forEach(x => { x.el.inert = true; });
    mkVentanas.push(V); fondo.inert = true; document.documentElement.style.overflow = 'hidden';
    let abajo = null;
    el.addEventListener('pointerdown', e => { abajo = e.target; });
    el.addEventListener('click', e => { if ((e.target === el && abajo === el) || e.target.closest('[data-vt-cerrar]')) V.cerrar(); });
    el.querySelector('.vt-caja').focus({ preventScroll: true });
    return V;
  }
