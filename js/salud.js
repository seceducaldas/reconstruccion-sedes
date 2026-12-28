/* app/js/salud.js — «Salud del sistema» (2026-12-22): qué está encendido, qué falló y cuándo fue el último respaldo. Solo Administrador y solo lectura.
   Script clásico: ámbito global compartido; prefijo sal. Backend: saludSistema {token} → ver backend/Salud.gs.
   Estilos: css/seguimiento.css (.sal-). Entrada: pintarSalud(contenedor), la llama modulos.js. */

  let salRaiz = null;
  const salFecha = f => rslFecha(f), salHoras = f => (Date.now() - Date.parse(f)) / 36e5;
  const salHace = f => { const h = salHoras(f); return h < 1 ? 'hace menos de una hora' : h < 48 ? 'hace ' + rslPl(Math.floor(h), 'hora', 'horas') : 'hace ' + rslPl(Math.floor(h / 24), 'día', 'días'); };
  const SAL_TIPOS = { RESUMEN: 'Resumen del cierre', RECORDATORIO: 'Recordatorio a alcaldías', RESUMEN_LUNES: 'Resumen de los lunes', OBRA_VENCIDA: 'Obras vencidas', ALERTA_ERRORES: 'Alerta de errores' };
  const salTipo = t => SAL_TIPOS[t] || (t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' '));
  const salCab = () => encabezado({ icono: 'verificar', titulo: 'Salud del sistema', sub: 'Qué está encendido, qué falló y qué conviene revisar. Esta pantalla solo informa: no enciende ni envía nada.',
    acciones: '<button type="button" class="sg-btn sec" data-sal-otra>Actualizar</button>' });

  async function pintarSalud(contenedor){
    const raiz = document.createElement('div'); raiz.className = 'sal'; contenedor.replaceChildren(raiz); salRaiz = raiz;
    raiz.addEventListener('click', e => { if (e.target.closest('[data-sal-otra]')) pintarSalud(contenedor); });
    if (rol !== 'admin'){ raiz.innerHTML = salCab() + '<div class="sg-vacio" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
    raiz.innerHTML = salCab() + '<p class="sal-carga" role="status">Revisando el sistema…</p>';
    let r;
    try { r = await backend('saludSistema', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
    if (raiz !== salRaiz || !raiz.isConnected) return;
    if (!r || !r.ok){
      raiz.querySelector('.sal-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo revisar el sistema</b><p>${esc((r && r.error) || 'No se pudo contactar el servidor.')}</p><button type="button" class="sg-btn prim" data-sal-otra>Reintentar</button></div>`;
      return;
    }
    const lista = salRevisar(r);
    raiz.innerHTML = salCab() + salConclusion(lista) + salTarjetas(r) + salAutos(r) + salCorreos(r) + salCuentas(r)
      + `<p class="sal-pie">Revisado el ${esc(salFecha(r.generado))}. «Encendida» quiere decir que está programada; la última vez que se vio funcionar está en su propia columna.</p>`;
  }

  // Lo que conviene atender, en orden de importancia.
  function salRevisar(r){
    const l = [], auto = id => r.automatizaciones.find(a => a.id === id) || {};
    r.automatizaciones.filter(a => a.necesaria && a.encendida === false).forEach(a => l.push(`«${a.nombre}» está apagada.`));
    if (r.automatizaciones.some(a => a.encendida === null)) l.push('No se pudo leer qué automatizaciones están encendidas.');
    if (!r.respaldo) l.push('No se pudo leer la carpeta de respaldos.');
    else if (!r.respaldo.ultimo) l.push('No hay ningún respaldo de la base de datos.');
    else if (salHoras(r.respaldo.ultimo) > 30) l.push(`El último respaldo es de ${salHace(r.respaldo.ultimo)}; debería haber uno cada día.`);
    if (auto('HojaTablero_actualizar').encendida && r.hoja_tablero && salHoras(r.hoja_tablero) > 1) l.push(`La hoja del tablero no se actualiza desde ${salHace(r.hoja_tablero)}; debería hacerlo cada 10 minutos.`);
    if (r.cupo_correo !== null && r.cupo_correo < 50) l.push(`Quedan ${rslPl(r.cupo_correo, 'correo', 'correos')} por enviar hoy.`);
    if (r.correos && r.correos.errores) l.push(`${rslPl(r.correos.errores, 'correo falló', 'correos fallaron')} en los últimos ${r.correos.dias} días.`);
    r.automatizaciones.filter(a => a.repetida).forEach(a => l.push(`«${a.nombre}» está programada más de una vez.`));
    return l;
  }
  function salConclusion(l){
    return l.length ? `<section class="sal-con sal-ojo" aria-labelledby="sal-c">${ic('alerta')}<div><h2 id="sal-c">${l.length === 1 ? 'Hay 1 cosa' : 'Hay ' + l.length + ' cosas'} por revisar</h2><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></section>`
      : `<section class="sal-con" aria-labelledby="sal-c">${ic('bien')}<div><h2 id="sal-c">Todo está funcionando</h2><p>No hay nada pendiente por revisar.</p></div></section>`;
  }
  function salTarjetas(r){
    const t = (n, tit, det) => `<div class="sg-ficha sal-t"><h2>${tit}</h2><p class="sal-n">${n}</p><p>${det}</p></div>`;
    const c = r.corte, dias = Math.ceil((Date.parse(c.cierre) - Date.now()) / 864e5), rs = r.respaldo;
    return `<div class="sal-ts">
      ${t(c.abierto ? (dias <= 1 ? 'Cierra hoy' : 'Faltan ' + dias + ' días') : 'Cerrado', 'Corte 2', (c.abierto ? 'Cierra el ' : 'Cerró el ') + esc(salFecha(c.cierre)))}
      ${t(!rs ? 'Sin dato' : rs.ultimo ? salHace(rs.ultimo).replace(/^h/, 'H') : 'No hay', 'Último respaldo', rs && rs.ultimo ? `${esc(salFecha(rs.ultimo))} · ${rslPl(rs.copias, 'copia guardada', 'copias guardadas')}` : 'Copia completa de la base de datos')}
      ${t(r.cupo_correo === null ? 'Sin dato' : rslNum(r.cupo_correo), 'Correos disponibles hoy', 'Google renueva el cupo cada día')}
      ${t(r.correos ? rslNum(r.correos.errores) : 'Sin dato', 'Correos con error', r.correos ? `En ${r.correos.dias} días; ${rslPl(r.correos.enviados, 'salió bien', 'salieron bien')}` : 'No existe la pestaña Correos')}</div>`;
  }
  function salAutos(r){
    const f = a => {
      const e = a.encendida === null ? ['gris', 'Sin dato'] : a.encendida ? ['ok', 'Encendida'] : a.necesaria ? ['ambar', 'Apagada'] : ['gris', 'Apagada'];
      return `<tr><th scope="row"><b>${esc(a.nombre)}</b><small>${esc(a.cuando)}</small></th><td data-t="Estado"><span class="sg-etiqueta ${e[0]}">${e[1]}</span></td>
        <td data-t="Última vez">${a.ultimo ? esc(salFecha(a.ultimo)) : 'Sin registro'}</td><td data-t="Para encenderla">${a.encendida === false ? `<code>${esc(a.encender)}</code>` : '—'}</td></tr>`;
    };
    return `<section class="sg-ficha" aria-labelledby="sal-a"><h2 id="sal-a">Automatizaciones</h2>
      <p class="sal-ay">Para encender una, abra Apps Script, elija la función de la última columna y pulse «Ejecutar».</p>
      <table class="sal-tb"><thead><tr><th scope="col">Automatización</th><th scope="col">Estado</th><th scope="col">Última vez</th><th scope="col">Para encenderla</th></tr></thead><tbody>${r.automatizaciones.map(f).join('')}</tbody></table></section>`;
  }
  function salCorreos(r){
    if (!r.correos || !r.correos.lista.length) return '';
    return `<section class="sg-ficha" aria-labelledby="sal-e"><h2 id="sal-e">Últimos correos con error</h2><ul class="sal-l">${r.correos.lista.map(x =>
      `<li><b>${esc(salTipo(x.tipo))}${x.municipio ? ' · ' + esc(x.municipio) : ''}</b><small>${esc(salFecha(x.fecha))}</small><span>${esc(x.detalle || 'Sin detalle')}</span></li>`).join('')}</ul></section>`;
  }
  function salCuentas(r){
    const b = r.bloqueadas;
    return `<section class="sg-ficha" aria-labelledby="sal-b"><h2 id="sal-b">Cuentas bloqueadas ahora</h2>${!b ? '<p>No se pudo leer.</p>' : !b.length ? '<p>Ninguna.</p>'
      : `<ul class="sal-l">${b.map(x => `<li><b>${esc(x.usuario)}</b><span>Se desbloquea sola: ${esc(salFecha(x.hasta))}</span></li>`).join('')}</ul>`}</section>`;
  }
