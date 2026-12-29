/* app/js/recordatorios.js — «Recordatorios» (2026-12-29): el correo que le llega a cada alcaldía que no ha terminado el corte 2.
   Primero se ve el correo exacto, después se envía con un botón: a una o a todas. Reemplaza «Lista de llamadas» (la vista sigue
   llamándose 'llamadas' por dentro; las llamadas anotadas siguen en su hoja).
   Script clásico: comparte el ámbito global. Nombres propios con prefijo rcd / RCD_. Estilos: css/seguimiento.css (.rcd-) sobre sige.css (.sg-).
   Servidor (Recordatorios.gs): recordatorios {token} y enviarRecordatorios {token, envios: [{municipio, huella}], prueba}.
   Entrada pública: pintarRecordatorios(contenedor). Usa de otros archivos: encabezado, esc, hace, avisar, ocupar, confirmar, backend, sesion, menuConteo. */

  const RCD_ETAPAS = { sin_empezar: ['sin', 'Sin empezar'], respondiendo: ['res', 'Respondiendo'], falta_cargar: ['pdf', 'Falta firmar'], desactualizada: ['des', 'Desactualizada'] };
  const RCD_TANDA = 5; // igual que REC_MAX en el servidor
  let rcdRaiz = null, rcdDatos = null, rcdSel = '', rcdEnviando = false, rcdResultado = '';

  const rcdNombre = s => String(s).toLowerCase().split(' ').map((p, i) => i && /^(de|del|y|la|las|los|el)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  const rcdDia = f => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(f));
  const rcdHoy = x => !!x.ultimo && rcdDia(x.ultimo) === rcdDia(Date.now());
  const rcdPuede = () => rcdDatos.puede && rcdDatos.abierto;
  const rcdPl = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
  const rcdEncabezado = () => encabezado({ icono: 'documento', titulo: 'Recordatorios', sub: 'El correo que recibe cada alcaldía que no ha terminado. Véalo primero y envíelo cuando quiera.',
    acciones: '<button type="button" class="sg-btn sec" data-rcd-otra>Actualizar</button>' });

  async function pintarRecordatorios(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'rcd';
    contenedor.replaceChildren(raiz);
    rcdRaiz = raiz; rcdResultado = '';
    raiz.addEventListener('click', rcdClic);
    raiz.innerHTML = rcdEncabezado() + '<p class="rcd-carga" role="status">Preparando los correos…</p>';
    const error = await rcdTraer();
    if (raiz !== rcdRaiz || !raiz.isConnected) return;
    if (error){
      raiz.querySelector('.rcd-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron preparar los correos</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-rcd-otra>Reintentar</button></div>`;
      return;
    }
    rcdPintar();
  }

  async function rcdTraer(){
    try {
      const r = await backend('recordatorios', { token: sesion.token });
      if (!r || !r.ok) return (r && r.error) || 'No se pudo consultar el servidor.';
      rcdDatos = r;
      if (!r.alcaldias.some(x => x.municipio === rcdSel)) rcdSel = r.alcaldias.length ? r.alcaldias[0].municipio : '';
      return '';
    } catch (e) { return e.message || 'No se pudo contactar el servidor.'; }
  }

  // A quiénes va el botón grande: a las que no han recibido correo hoy; si ya todas lo recibieron, a todas otra vez.
  function rcdGrupo(){
    const con = rcdDatos.alcaldias.filter(x => x.para.length), hoy = con.filter(rcdHoy), faltan = con.filter(x => !rcdHoy(x));
    if (!con.length) return { l: [], t: '' };
    if (!faltan.length) return { l: con, t: `Volver a enviar a ${con.length === 1 ? 'la alcaldía' : 'las ' + con.length}` };
    return { l: faltan, t: hoy.length ? `Enviar a ${faltan.length === 1 ? 'la que falta hoy' : 'las ' + faltan.length + ' que faltan hoy'}` : `Enviar a ${faltan.length === 1 ? 'la alcaldía' : 'las ' + faltan.length + ' alcaldías'}` };
  }

  function rcdPintar(){
    const l = rcdDatos.alcaldias, g = rcdGrupo();
    menuConteo('llamadas', String(l.length), l.length > 0);
    if (!l.length){
      rcdRaiz.innerHTML = rcdEncabezado() + rcdResultado + '<div class="sg-vacio"><b>Todas las alcaldías terminaron</b>No hay a quién recordarle.</div>';
      return;
    }
    const sinCorreo = l.filter(x => !x.para.length).length, conClave = l.filter(x => x.usuario && x.para.length).length, sinClave = l.filter(x => x.sin_clave).length;
    rcdRaiz.innerHTML = rcdEncabezado() + `<div class="rcd-barra"><p class="rcd-resumen"><b>${rcdPl(l.length, 'alcaldía no ha terminado', 'alcaldías no han terminado')}</b> de ${rcdDatos.total}.
        ${rcdDatos.abierto ? 'Los correos solo salen cuando usted pulse «Enviar».' : 'El corte 2 ya cerró: no se envían recordatorios.'}${sinCorreo ? ` ${rcdPl(sinCorreo, 'no tiene', 'no tienen')} correo registrado.` : ''}${conClave ? ` ${rcdPl(conClave, 'no ha empezado ni ingresado: su correo lleva', 'no han empezado ni ingresado: su correo lleva')} usuario y contraseña temporal.` : ''}${sinClave ? ` De ${sinClave} no encontré la contraseña.` : ''}</p>
        ${rcdPuede() && g.l.length > 1 ? `<button type="button" class="sg-btn prim" data-rcd-todas>${g.t}</button>` : ''}</div>
      <div data-rcd-resultado role="status">${rcdResultado}</div>
      <div class="rcd-dos"><ul class="rcd-lista" aria-label="Alcaldías que no han terminado">${l.map(rcdItem).join('')}</ul>
        <section class="rcd-correo" id="rcd-correo" tabindex="-1" aria-label="Correo de la alcaldía"></section></div>`;
    rcdCorreo();
  }

  function rcdItem(x){
    const e = RCD_ETAPAS[x.etapa] || RCD_ETAPAS.sin_empezar;
    return `<li><button type="button" class="rcd-item" data-rcd-ver="${esc(x.municipio)}" aria-pressed="${x.municipio === rcdSel}">
      <span class="rcd-mun">${esc(rcdNombre(x.municipio))}</span><span class="sg-etiqueta a2-et ${e[0]}">${e[1]}</span>
      <small class="${x.para.length ? '' : 'rcd-mal'}">${!x.para.length ? 'Sin correo registrado' : x.ultimo ? 'Último correo: ' + esc(hace(x.ultimo)) : 'Sin correos enviados'}</small></button></li>`;
  }

  // El correo tal como lo arma el servidor; solo se cambian las imágenes incrustadas por las de la página.
  function rcdCorreo(){
    const l = rcdDatos.alcaldias, i = l.findIndex(x => x.municipio === rcdSel), x = l[i], caja = document.getElementById('rcd-correo');
    if (!x || !caja) return;
    const nom = esc(rcdNombre(x.municipio)), url = f => new URL(f, document.baseURI).href;
    caja.innerHTML = `<div class="rcd-nav"><button type="button" class="sg-btn sec" data-rcd-ver="${i ? esc(l[i - 1].municipio) : ''}" ${i ? '' : 'disabled'}>Anterior</button>
        <span>${i + 1} de ${l.length}</span><button type="button" class="sg-btn sec" data-rcd-ver="${i < l.length - 1 ? esc(l[i + 1].municipio) : ''}" ${i < l.length - 1 ? '' : 'disabled'}>Siguiente</button></div>
      <h2>Correo para ${nom}</h2>
      <dl class="rcd-datos"><div><dt>Para</dt><dd>${x.para.length ? x.para.map(esc).join(', ') : '<b class="rcd-mal">La alcaldía no tiene un correo registrado</b>'}</dd></div>
        ${x.cc.length ? `<div><dt>Con copia a</dt><dd>${x.cc.map(esc).join(', ')}</dd></div>` : ''}<div><dt>Asunto</dt><dd>${esc(x.asunto)}</dd></div>
        ${x.usuario ? '<div><dt>Incluye</dt><dd>usuario y contraseña temporal, porque esta alcaldía no ha empezado ni ha ingresado. Es la misma que ya se le entregó; aquí no se muestra.</dd></div>'
          : x.sin_clave ? '<div><dt>Ojo</dt><dd>esta alcaldía no ha ingresado, pero no encontré su contraseña en la hoja de entrega: el correo va sin ella.</dd></div>' : ''}</dl>
      ${rcdPuede() ? `<div class="rcd-acc">${x.para.length ? `<button type="button" class="sg-btn prim" data-rcd-una>Enviar a ${nom}</button>` : ''}<button type="button" class="sg-btn sec" data-rcd-prueba>Enviarme una prueba</button></div>` : ''}
      <iframe class="rcd-marco" title="Vista previa del correo para ${nom}" sandbox="allow-same-origin"></iframe>`;
    // Se mide el contenido (body), no la ventana del marco: si no, crecería sin parar.
    const f = caja.querySelector('iframe'), alto = () => { const d = f.contentDocument; if (d && d.body) f.style.height = d.body.offsetHeight + 2 + 'px'; };
    f.addEventListener('load', () => { alto(); if (f.contentWindow) f.contentWindow.addEventListener('resize', alto); });
    f.srcdoc = '<!doctype html><html lang="es"><meta charset="utf-8"><style>html{overflow-y:hidden}body{margin:0;padding:12px;background:#F3F6F4}a{pointer-events:none}</style>'
      + x.html.replace('cid:membrete', url('img/correo-membrete.png')).replace('cid:sismo', url('img/correo-sismo.png')).replace('cid:pie', url('img/correo-pie.jpg')) + '</html>';
  }

  function rcdElegir(m, conFoco){
    rcdSel = m;
    rcdRaiz.querySelectorAll('.rcd-item').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rcdVer === m)));
    rcdCorreo();
    const c = document.getElementById('rcd-correo');
    if (conFoco) c.focus({ preventScroll: true });
    if (c.getBoundingClientRect().top > innerHeight * .6 || conFoco) c.scrollIntoView({ block: 'start' });
  }

  const rcdPedir = (lista, prueba) => backend('enviarRecordatorios', { token: sesion.token, prueba: !!prueba, envios: lista.map(x => ({ municipio: x.municipio, huella: x.huella })) });

  async function rcdPrueba(btn){
    const x = rcdDatos.alcaldias.find(y => y.municipio === rcdSel), soltar = ocupar(btn, 'Enviando la prueba…');
    let r; try { r = await rcdPedir([x], true); } catch (e) { r = { ok: false, error: e.message }; }
    soltar();
    const a = r && r.ok && r.resultados[0];
    if (a && a.estado === 'enviado') avisar('Prueba enviada a su correo. La alcaldía no recibió nada.', 'ok');
    else avisar((a && a.detalle) || (r && r.error) || 'No se pudo enviar la prueba.', 'error');
    if (a && a.estado === 'cambio') rcdRefrescar();
  }

  async function rcdEnviar(lista){
    if (rcdEnviando || !lista.length) return;
    const cuantos = lista.reduce((n, x) => n + x.para.length + x.cc.length, 0), una = lista.length === 1, nom = una ? rcdNombre(lista[0].municipio) : '';
    if (cuantos > rcdDatos.cupo){ avisar(`Hoy solo quedan ${rcdPl(rcdDatos.cupo, 'correo', 'correos')} de cupo y se necesitan ${cuantos}.`, 'error'); return; }
    const repite = lista.filter(rcdHoy).length, claves = lista.filter(x => x.usuario).length;
    const si = await confirmar({ titulo: una ? `¿Enviar el correo a ${nom}?` : `¿Enviar el correo a ${lista.length} alcaldías?`, aceptar: una ? 'Enviar' : `Enviar a las ${lista.length}`,
      html: `<p>${una ? 'Le llega a: ' + esc(lista[0].para.concat(lista[0].cc).join(', ')) : 'Cada una recibe su propio correo, con lo que le falta: <b>' + lista.map(x => esc(rcdNombre(x.municipio))).join(', ') + '</b>.'}</p>`
        + (repite ? `<p>${una ? 'Hoy ya se le envió un correo.' : `A ${repite} ya se les envió hoy.`}</p>` : '') + (claves ? `<p>${una ? 'El correo lleva' : `${rcdPl(claves, 'correo lleva', 'correos llevan')}`} el usuario y la contraseña temporal que ya se ${claves === 1 ? 'le entregó' : 'les entregó'}.</p>` : '') + '<p>Un correo enviado no se puede devolver.</p>' });
    if (!si || !rcdRaiz.isConnected) return;
    rcdEnviando = true;
    const raiz = rcdRaiz, marca = raiz.querySelector('[data-rcd-resultado]'), res = [];
    raiz.querySelectorAll('.sg-btn').forEach(b => { b.disabled = true; });
    let corte = '';
    for (let i = 0; i < lista.length && !corte; i += RCD_TANDA){
      marca.innerHTML = `<p class="rcd-aviso">Enviando ${una ? '' : `${i} de ${lista.length}`}… No cierre la página.</p>`;
      try { const r = await rcdPedir(lista.slice(i, i + RCD_TANDA)); if (r && r.ok) res.push(...r.resultados); else corte = (r && r.error) || 'El servidor no respondió.'; }
      catch (e) { corte = 'Se perdió la conexión. Es posible que algunos correos sí hayan salido: revise la hora del «Último correo» antes de repetir.'; }
    }
    rcdEnviando = false;
    const ok = res.filter(x => x.estado === 'enviado').length, mal = res.filter(x => x.estado !== 'enviado');
    rcdResultado = `<div class="rcd-aviso${corte || mal.length ? ' mal' : ''}"><b>${ok ? `Se ${ok === 1 ? 'envió 1 correo' : `enviaron ${ok} correos`}.` : 'No se envió ningún correo.'}</b>`
      + (mal.length ? `<ul>${mal.map(x => `<li><b>${esc(rcdNombre(x.municipio))}:</b> ${esc(x.detalle || 'no se envió')}</li>`).join('')}</ul>` : '') + (corte ? `<p>${esc(corte)}</p>` : '') + '</div>';
    if (raiz === rcdRaiz && raiz.isConnected) await rcdRefrescar();
  }

  async function rcdRefrescar(){
    const raiz = rcdRaiz, error = await rcdTraer();
    if (raiz !== rcdRaiz || !raiz.isConnected) return;
    if (error) avisar(error, 'error');
    rcdPintar();
  }

  function rcdClic(ev){
    const b = ev.target.closest('button'); if (!b || b.disabled) return;
    const d = b.dataset, x = rcdDatos && rcdDatos.alcaldias.find(y => y.municipio === rcdSel);
    if ('rcdOtra' in d){ if (!rcdEnviando) pintarRecordatorios(rcdRaiz.parentElement); }
    else if (d.rcdVer) rcdElegir(d.rcdVer, !b.classList.contains('rcd-item'));
    else if ('rcdTodas' in d) rcdEnviar(rcdGrupo().l);
    else if ('rcdUna' in d) rcdEnviar([x]);
    else if ('rcdPrueba' in d) rcdPrueba(b);
  }
