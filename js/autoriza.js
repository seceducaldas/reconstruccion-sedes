/* app/js/autoriza.js — Autorización de sedes (plan por fases del 2026-12-04, fase 2). Reemplaza la hoja «certificados» del Excel.
   Soporte → concepto (Infraestructura) → decisión (Planeación) → certificado firmado → entrega. El paso lo calcula el servidor.
   La alcaldía usa la misma pantalla: solo ve sus sedes y solo sube soportes.
   Script clásico: comparte el ámbito global. Prefijo au / AU_. Entrada: pintarAutoriza(contenedor). Backend: Autoriza.gs. */

  const AU_PASOS = [['soporte', 'Soporte', 'Alcaldía'], ['concepto', 'Concepto', 'Infraestructura'], ['decision', 'Decisión', 'Planeación'], ['firma', 'Certificado', 'Planeación'], ['entrega', 'Entrega', 'Planeación']];
  const AU_FALTA = { soporte: 'Falta el soporte', concepto: 'Falta el concepto', decision: 'Falta la decisión', firma: 'Falta el certificado firmado', entrega: 'Falta entregarlo', lista: 'Autorizada' };
  const AU_ALC = { soporte: 'Suba el soporte', concepto: 'En revisión', decision: 'En revisión', firma: 'Aprobada, en firma', entrega: 'Autorizada', lista: 'Autorizada' };
  const AU_COLOR = { soporte: 'no', concepto: 'ambar', decision: 'ambar', firma: 'ambar', entrega: 'ok', lista: 'ok' };
  let auRaiz = null, auD = null, auPaso = '', auBusca = '', auObra = false, auV = null, auId = '';

  let auPasoPedido = ''; // paso con el que debe abrirse la próxima vez (lo pide autorizaIrPaso)
  // Entrada desde otras pantallas (Inicio): abre Autorizar con ese paso ya filtrado. Sin pedido, la elección es la automática de siempre.
  function autorizaIrPaso(paso){ auPasoPedido = AU_PASOS.some(p => p[0] === paso) ? paso : ''; irA('autoriza'); }
  const auAlc = () => rol === 'alcalde';
  const auN = p => auD.sedes.filter(s => s.paso === p).length;
  const auSede = id => auD.sedes.find(s => s.dane_sede === id);
  const auPuede = p => !!(p === 'soporte' ? auD.puede.soporte : p === 'concepto' ? auD.puede.concepto : auD.puede.decide);
  const auFecha = f => { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(f) ? f + 'T12:00:00' : f); return isNaN(d) ? '' : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const auDias = f => { const n = f ? Math.floor((Date.now() - new Date(f)) / 864e5) : -1; return n < 0 ? '' : n === 0 ? 'Hoy' : n === 1 ? 'Hace 1 día' : `Hace ${n} días`; };

  async function pintarAutoriza(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'a2'; contenedor.replaceChildren(raiz); auRaiz = raiz; auBusca = ''; auObra = false;
    raiz.innerHTML = auCab() + '<p class="a2-carga" role="status">Cargando las sedes…</p>';
    raiz.addEventListener('click', auClic);
    raiz.addEventListener('input', ev => { if (ev.target.id === 'au-busca'){ auBusca = ev.target.value; auFilas(); } });
    let r; try { r = await backend('listarAutorizaciones', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
    if (raiz !== auRaiz || !raiz.isConnected) return;
    if (!r.ok){
      raiz.querySelector('.a2-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron cargar las sedes</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-au="otra">Reintentar</button></div>`;
      return;
    }
    auD = r;
    // Se abre en lo que le toca a quien entra; si no hay nada pendiente suyo, en todas.
    auPaso = AU_PASOS.map(p => p[0]).filter(p => (p !== 'soporte' || auAlc()) && auPuede(p) && auN(p))[0] || '';
    if (auPasoPedido && !auAlc()){ auPaso = auPasoPedido; }
    auPasoPedido = '';
    auPintar();
  }
  const auCab = () => encabezado(auAlc() ? { icono: 'sello', titulo: 'Soportes y autorización', sub: 'Suba el documento que demuestra que la sede ya puede funcionar. La Secretaría lo revisa.' }
    : { icono: 'sello', titulo: 'Autorización de sedes', sub: 'Del soporte de la alcaldía a la entrega del certificado.', acciones: '<button type="button" class="sg-btn sec" data-au="csv">Descargar</button>' });

  function auPintar(){
    if (!auRaiz || !auRaiz.isConnected) return;
    menuConteo('autoriza', (auAlc() ? auN('soporte') : auD.sedes.filter(s => s.paso !== 'lista').length) || '');
    if (!auD.sedes.length){
      auRaiz.innerHTML = auCab() + `<div class="sg-vacio"><b>${auAlc() ? 'Todas sus sedes están autorizadas' : 'No hay sedes por autorizar'}</b>${auAlc() ? 'No tiene que subir nada.' : ''}</div>`;
      return;
    }
    const ruta = auAlc() ? [['soporte', 'Suba el soporte', auN('soporte'), ''], ['revision', 'En revisión', auN('concepto') + auN('decision') + auN('firma'), ''], ['lista', 'Autorizadas', auN('entrega') + auN('lista'), '']]
      : [...AU_PASOS.map(p => [p[0], p[1], auN(p[0]), p[2]]), ['lista', 'Autorizadas', auN('lista'), 'Trámite terminado']];
    const obra = auD.sedes.filter(auConObra).length;
    auRaiz.innerHTML = auCab() + `<div class="au-ruta n${ruta.length}" role="group" aria-label="Filtrar por paso">${ruta.map(([k, t, n, q], i) =>
        `<button type="button" class="au-r${k === 'lista' ? ' fin' : ''}${n ? '' : ' cero'}" data-au-p="${k}" aria-pressed="${auPaso === k}"><i aria-hidden="true">${k === 'lista' ? '✓' : i + 1}</i><b>${av2Num(n)}</b><span>${t}</span>${q ? `<small>${k !== 'lista' && k !== 'soporte' && n && auPuede(k) ? 'Le toca a usted' : q}</small>` : ''}</button>`).join('')}</div>
      <div class="a2-barra"><div class="sg-chips"><button type="button" class="sg-chip" data-au-p="" aria-pressed="${!auPaso && !auObra}">Todas <span class="c">${av2Num(auD.sedes.length)}</span></button>
          ${obra ? `<button type="button" class="sg-chip" data-au="obra" aria-pressed="${auObra}">Obra terminada, sin soporte <span class="c">${obra}</span></button>` : ''}</div>
        <input type="search" id="au-busca" value="${esc(auBusca)}" placeholder="Buscar sede${auAlc() ? '' : ' o municipio'}" aria-label="Buscar sede${auAlc() ? '' : ' o municipio'}"></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja au-hoja"><thead><tr><th>Sede</th><th>Estudiantes</th><th>Qué falta</th><th>Último paso</th></tr></thead><tbody id="au-filas"></tbody></table></div>
      <p class="a2-nota" id="au-nota" role="status"></p>`;
    auFilas();
  }
  // Ya terminó la obra y no hay soporte: son las primeras por llamar para volver a evaluarlas.
  const auConObra = s => s.paso === 'soporte' && s.obra === 'Terminada';
  const auEnPaso = s => !auPaso || s.paso === auPaso || (auAlc() && (auPaso === 'revision' ? ['concepto', 'decision', 'firma'].includes(s.paso) : auPaso === 'lista' && s.paso === 'entrega'));
  function auVer(){
    const q = normalizar(auBusca);
    return auD.sedes.filter(s => (auObra ? auConObra(s) : auEnPaso(s)) && (!q || normalizar([s.sede, s.institucion, s.municipio, s.dane_sede].join(' ')).includes(q)))
      .sort((a, b) => String(a.fecha || '9').localeCompare(String(b.fecha || '9')) || b.matricula - a.matricula);
  }
  function auFilas(){
    const ver = auVer();
    document.getElementById('au-filas').innerHTML = ver.map(s => `<tr class="click" data-k="${s.dane_sede}">
        <td><button type="button" class="a2-nom" aria-label="Abrir ${esc(s.sede)}">${esc(s.sede)}</button><small>${auAlc() ? '' : esc(av2Nombre(s.municipio)) + ' · '}${esc(s.institucion)}</small></td>
        <td class="au-est">${av2Num(s.matricula)}<em> estudiantes</em></td>
        <td><span class="sg-etiqueta ${AU_COLOR[s.paso]}">${(auAlc() ? AU_ALC : AU_FALTA)[s.paso]}</span>${auConObra(s) ? '<small>Obra terminada</small>' : ''}</td>
        <td class="a2-ult">${auDias(s.fecha) || 'Sin trámite'}</td></tr>`).join('') || `<tr class="a2-nada"><td colspan="4">${auBusca ? 'Ninguna sede coincide con la búsqueda.' : 'No hay sedes en este paso.'}</td></tr>`;
    document.getElementById('au-nota').textContent = ver.length ? `${av2Num(ver.length)} ${ver.length === 1 ? 'sede' : 'sedes'} · ${av2Num(ver.reduce((a, s) => a + s.matricula, 0))} estudiantes.` : '';
  }

  /* ─── ficha: los cinco pasos, con el formulario en el que toca ─── */

  function auAbrir(id){
    auId = id;
    const s = auSede(id);
    auV = ventana({ titulo: s.sede, sub: `${auAlc() ? '' : av2Nombre(s.municipio) + ' · '}${s.institucion} · DANE ${s.dane_sede}`, ancho: 760, html: '<div class="au-ficha"></div>', alCerrar: () => { auV = null; auPintar(); } });
    auV.el.addEventListener('click', auClic);
    auV.el.addEventListener('change', auCambio);
    auFicha();
  }
  const auQ = sel => auV.el.querySelector(sel);
  const auOps = (l, vacio) => `<option value="">${vacio}</option>` + l.map(x => `<option>${esc(x)}</option>`).join('');
  const auCampo = (k, t, html) => `<div class="au-c" data-c="${k}"><label for="au-${k}">${t}</label>${html}</div>`;
  const auRadios = (k, t, l) => `<div class="au-c" data-c="${k}"><span class="au-t" id="au-${k}-t">${t}</span><div class="au-rad" role="radiogroup" aria-labelledby="au-${k}-t">${l.map(([v, x]) => `<label><input type="radio" name="au-${k}" value="${v}"><span>${x}</span></label>`).join('')}</div></div>`;
  const auBoton = (a, t, cl) => `<button type="button" class="sg-btn ${cl || 'prim'}" data-au="${a}">${t}</button>`;
  const auSubir = (a, t, acepta) => `<label class="sg-btn prim au-sub"><input type="file" data-au-f="${a}" accept="${acepta}"><span>${t}</span></label>`;

  function auFicha(aviso){
    const s = auSede(auId), orden = AU_PASOS.map(p => p[0]), va = s.paso === 'lista' ? 5 : orden.indexOf(s.paso);
    const dec = s.decisiones[s.decisiones.length - 1], con = s.conceptos.filter(c => !c.historico).pop();
    const cont = { soporte: auSoporte(s), concepto: auConcepto(s, va > 1 ? con : null), decision: auDecision(s, va > 2 ? dec : null), firma: auFirma(s), entrega: auEntrega(s) };
    const ver = !auAlc() ? orden : va > 3 ? ['soporte', 'entrega'] : ['soporte'];
    auQ('.au-ficha').innerHTML = `${aviso ? `<p class="au-ok" role="status">${aviso}</p>` : ''}
      <p class="au-dat"><span class="sg-etiqueta ${AU_COLOR[s.paso]}">${(auAlc() ? AU_ALC : AU_FALTA)[s.paso]}</span> ${av2Num(s.matricula)} estudiantes · ${esc(s.nivel || 'Sin nivel')} · ${esc(s.modalidad || 'Sin modalidad')}${s.obra ? ` · Obra: ${esc(s.obra.toLowerCase())}` : ''}</p>
      ${va === 0 && dec && dec.decision === 'NO' ? `<p class="au-no"><b>Todavía no se autoriza (${auFecha(dec.fecha)}).</b> ${esc(dec.motivo)}</p>` : ''}
      <ol class="au-pasos">${AU_PASOS.filter(p => ver.includes(p[0])).map(([k, t, q]) => { const i = orden.indexOf(k), e = i < va ? 'hecho' : i === va ? 'ahora' : 'luego';
        return `<li class="${e}"${e === 'ahora' ? ' aria-current="step"' : ''}><i aria-hidden="true">${e === 'hecho' ? '✓' : ver.indexOf(k) + 1}</i><div><h3>${auAlc() && k === 'entrega' ? 'Certificado' : t}${auAlc() ? '' : ` <small>${q}</small>`}</h3>${cont[k] || ''}</div></li>`; }).join('')}</ol>`;
  }
  // El formulario del paso actual, si le corresponde a quien entra.
  const auToca = (s, p, html) => (s.paso !== p ? '' : auPuede(p) ? html : `<p class="au-esp">Lo hace ${AU_PASOS.find(x => x[0] === p)[2]}.</p>`);

  function auSoporte(s){
    const l = s.soportes.map(x => `<li><button type="button" class="au-arch" data-au="bajar" data-id="${esc(x.id)}">${ic('documento')}<span><b>${esc(x.tipo)}</b><small>${esc(x.por)} · ${auFecha(x.fecha)}</small></span></button></li>`).join('');
    const abre = ['soporte', 'concepto', 'decision'].includes(s.paso) && auPuede('soporte');
    return (l ? `<ul class="au-archs">${l}</ul>` : '') + (!abre ? '' : `${l ? '<details class="au-ant"><summary>Agregar otro documento</summary>' : ''}<div class="au-f">${auCampo('tipo', '¿Qué documento es?', `<select id="au-tipo">${auOps(auD.listas.soporte, 'Elija…')}</select>`)}
      ${auSubir('soporte', 'Elegir el archivo', '.pdf,.jpg,.jpeg,.png')}<p class="au-ay">PDF o foto, de hasta 10 MB.</p></div>${l ? '</details>' : ''}`);
  }
  const auCon1 = c => `<p><b>${esc(c.concepto)}</b>${[c.emite, auFecha(c.fecha_concepto)].filter(Boolean).map(x => ' · ' + esc(x)).join('')}</p>${c.agua || c.luz || c.acceso ? `<p><small>${[c.agua && 'Agua: ' + c.agua, c.luz && 'Luz: ' + c.luz, c.acceso && 'Acceso: ' + c.acceso].filter(Boolean).map(esc).join(' · ')}</small></p>` : ''}<p>${esc(c.observacion)}</p>`;
  function auConcepto(s, con){
    if (auAlc()) return '';
    if (con) return auCon1(con);
    const viejo = s.conceptos.filter(c => c.historico).pop(), L = auD.listas;
    return (viejo ? `<details class="au-ant"><summary>Concepto anterior: ${esc(viejo.concepto)}</summary>${auCon1(viejo)}</details>` : '')
      + auToca(s, 'concepto', `<div class="au-f">${auRadios('concepto', '¿La sede puede funcionar?', (L.concepto || ['Apta', 'Parcial', 'No apta']).map(x => [x, x]))}
      <div class="au-c" data-c="observacion"><label for="au-observacion">Observación</label><div class="au-frases">${auD.observaciones.map((o, i) => `<button type="button" data-au="frase" data-i="${i}">${esc(o)}</button>`).join('')}</div>
        <textarea id="au-observacion" rows="3" maxlength="1500"></textarea></div>
      <div class="au-2">${auCampo('emite', 'Quién emite el concepto', `<select id="au-emite">${auOps(L.emite, 'Elija…')}</select>`)}${auCampo('fecha_concepto', 'Fecha del concepto', '<input type="date" id="au-fecha_concepto" min="2026-08-10">')}</div>
      <div class="au-3">${auCampo('agua', 'Agua', `<select id="au-agua">${auOps(L.servicio, 'Sin dato')}</select>`)}${auCampo('luz', 'Luz', `<select id="au-luz">${auOps(L.servicio, 'Sin dato')}</select>`)}${auCampo('acceso', 'Acceso', `<select id="au-acceso">${auOps(L.acceso, 'Sin dato')}</select>`)}</div>
      ${auBoton('concepto', 'Guardar el concepto')}</div>`);
  }
  function auDecision(s, d){
    if (auAlc()) return '';
    if (d) return `<p><b>${d.tipo === 'ALTERNA' ? 'Sí, en una sede alterna' : 'Sí, vuelve a su sede'}</b> · ${auFecha(d.fecha)}${d.tipo === 'ALTERNA' ? `<br>${esc(d.sede_alterna)}` : ''}</p>`;
    const con = s.conceptos.filter(c => !c.historico).pop();
    return auToca(s, 'decision', `<div class="au-f">${auRadios('decision', '¿Se autoriza?', [...(con && con.concepto === 'No apta' ? [] : [['SEDE', 'Sí, vuelve a su sede']]), ['ALTERNA', 'Sí, en una sede alterna'], ['NO', 'Todavía no']])}
      <div data-si="ALTERNA" hidden>${auCampo('sede_alterna', 'Sede alterna y dirección', '<input type="text" id="au-sede_alterna" maxlength="300">')}</div>
      <div data-si="NO" hidden>${auCampo('motivo', '¿Qué falta? La alcaldía lo va a leer', '<textarea id="au-motivo" rows="3" maxlength="600"></textarea>')}</div>${auBoton('decidir', 'Guardar la decisión')}</div>`);
  }
  const auTipo = s => (s.decisiones[s.decisiones.length - 1] || {}).tipo;
  function auFirma(s){
    if (auAlc()) return '';
    const c = s.cert;
    if (s.paso !== 'firma') return c && c.firmado ? `<p>Firmado y cargado el ${auFecha(c.firmado)}${c.n > 1 ? `, con ${c.n} sedes` : ''}.</p>${auBoton('bajar-cert', 'Ver el certificado', 'sec')}` : '';
    if (c) return auToca(s, 'firma', `<div class="au-f"><p>Generado el ${auFecha(c.generado)}${c.n > 1 ? `, con ${c.n} sedes` : ''}. Imprímalo, pase a firmas y suba el escaneado. Al subirlo, ${c.n > 1 ? 'las sedes quedan autorizadas' : 'la sede queda autorizada'} en el plan.</p>
      <div class="au-bs">${auSubir('firmado', 'Subir el certificado firmado', '.pdf')}${auBoton('reimprimir', 'Imprimir', 'sec')}</div></div>`);
    const otras = auD.sedes.filter(x => x !== s && x.paso === 'firma' && !x.cert && x.municipio === s.municipio && auTipo(x) === auTipo(s));
    return auToca(s, 'firma', `<div class="au-f">${otras.length ? `<div><span class="au-t">Incluir también en este certificado</span>${otras.map(x => `<label class="au-otra"><input type="checkbox" value="${x.dane_sede}" checked> ${esc(x.sede)}</label>`).join('')}</div>` : ''}
      <details class="au-ant" data-c="firmantes"><summary>Firman: ${auD.firmantes.map(f => esc(f.nombre)).join(', ')}</summary>${[0, 1, 2, 3].map(i => { const f = auD.firmantes[i] || {}; return `<div class="au-3 au-fir">${[['nombre', 'Nombre'], ['cargo', 'Cargo'], ['area', 'Dependencia']].map(([k, t]) => `<label>${t}<input type="text" data-fi="${i}" data-fk="${k}" value="${esc(f[k] || '')}"></label>`).join('')}</div>`; }).join('')}</details>
      ${auBoton('generar', 'Generar e imprimir')}</div>`);
  }
  function auEntrega(s){
    const c = s.cert;
    if (auAlc()) return c && c.firmado ? `<p>La sede ya está autorizada.</p>${auBoton('bajar-cert', 'Descargar el certificado')}` : '';
    if (s.paso === 'lista') return c && c.entregado ? `<p>A ${esc(c.entregado_a)} · ${esc(c.medio)} · ${auFecha(c.entregado)}</p>` : '';
    return auToca(s, 'entrega', `<div class="au-f"><div class="au-2">${auCampo('entregado_a', '¿A quién se le entregó?', '<input type="text" id="au-entregado_a" maxlength="150">')}${auCampo('medio', '¿Cómo?', `<select id="au-medio">${auOps(auD.listas.medio || ['Correo', 'En físico'], 'Elija…')}</select>`)}</div>${auBoton('entregar', 'Registrar la entrega')}</div>`);
  }

  /* ─── acciones ─── */

  const auVal = k => { const e = auQ('#au-' + k); return e ? e.value.trim() : ''; };
  const auRad = k => { const e = auQ(`[name="au-${k}"]:checked`); return e ? e.value : ''; };
  function auError(r){
    if (auV) auV.el.querySelectorAll('.au-err').forEach(x => x.remove());
    const c = r.campo && auV && auQ(`[data-c="${r.campo}"]`);
    if (!c) return avisar(r.error || 'No se pudo guardar.', 'error');
    if (c.tagName === 'DETAILS') c.open = true;
    c.insertAdjacentHTML('beforeend', `<p class="au-err" role="alert">${esc(r.error)}</p>`);
    const i = c.querySelector('input,select,textarea'); if (i) i.focus();
  }
  // Envía, reemplaza las sedes que devuelve el servidor y vuelve a pintar la ficha.
  async function auEnviar(accion, datos, btn, aviso){
    const soltar = ocupar(btn, 'Guardando…'), id = auId;
    let r; try { r = await backend(accion, Object.assign({ token: sesion.token }, datos)); } catch (err) { r = { ok: false, error: err.message }; }
    if (typeof soltar === 'function') soltar();
    if (!r.ok){ auError(r); return null; }
    (r.sedes || []).forEach(s => { const i = auD.sedes.findIndex(x => x.dane_sede === s.dane_sede); if (i >= 0) auD.sedes[i] = s; else auD.sedes.push(s); });
    if (auV && auId === id){ auFicha(aviso); const ok = auQ('.au-ok'); if (ok) ok.scrollIntoView({ block: 'nearest' }); } else auPintar();
    return r;
  }
  function auLeer(f, soloPdf){
    if (f.size > 10485760) return Promise.reject(new Error('El archivo pasa de 10 MB. Escanéelo en blanco y negro.'));
    if (!(soloPdf ? /\.pdf$/i : /\.(pdf|jpe?g|png)$/i).test(f.name)) return Promise.reject(new Error(soloPdf ? 'Debe ser un PDF.' : 'Suba un PDF o una foto (JPG o PNG).'));
    return new Promise((si, no) => { const l = new FileReader(); l.onload = () => si(String(l.result).split(',')[1]); l.onerror = () => no(new Error('No se pudo leer el archivo.')); l.readAsDataURL(f); });
  }
  async function auCambio(ev){
    const t = ev.target;
    if (t.name === 'au-decision') auV.el.querySelectorAll('[data-si]').forEach(x => { x.hidden = x.dataset.si !== t.value; });
    if (!t.dataset.auF || !t.files[0]) return;
    const f = t.files[0], caja = t.closest('label'), firmado = t.dataset.auF === 'firmado';
    if (!firmado && !auVal('tipo')){ t.value = ''; return auError({ campo: 'tipo', error: 'Elija primero qué documento es.' }); }
    let b64; try { b64 = await auLeer(f, firmado); } catch (err) { t.value = ''; return avisar(err.message, 'error'); }
    t.value = '';
    if (firmado) await auEnviar('subirCertificadoSede', { id_certificado: auSede(auId).cert.id, contenido_b64: b64 }, caja, 'Certificado cargado. La sede quedó autorizada en el plan.');
    else await auEnviar('subirSoporteSede', { dane_sede: auId, tipo: auVal('tipo'), contenido_b64: b64 }, caja, auAlc() ? 'Documento recibido. La Secretaría lo va a revisar.' : 'Documento cargado.');
  }
  async function auBajar(datos, btn){
    const soltar = ocupar(btn, 'Abriendo…');
    try {
      const r = await backend('descargarArchivoSede', Object.assign({ token: sesion.token }, datos));
      if (!r.ok) return avisar(r.error, 'error');
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.contenido_b64), c => c.charCodeAt(0))], { type: r.mime || 'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.download = r.nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); } finally { if (typeof soltar === 'function') soltar(); }
  }
  async function auClic(ev){
    const t = ev.target, p = t.closest('[data-au-p]'), b = t.closest('[data-au]'), fila = t.closest('tr[data-k]');
    if (p){ const k = p.dataset.auP; auPaso = auPaso === k ? '' : k; auObra = false; auPintar(); auRaiz.querySelector(`[data-au-p="${auPaso}"]`).focus(); return; }
    if (fila) return auAbrir(fila.dataset.k);
    if (!b) return;
    const s = auD && auId && auSede(auId);
    switch (b.dataset.au){
      case 'otra': return pintarAutoriza(auRaiz.parentElement);
      case 'obra': auObra = !auObra; auPaso = ''; return auPintar();
      case 'csv': return auD && descargarCSV(`autorizacion_sedes_${hoyArchivo()}.csv`, ['Municipio', 'Institución', 'Sede', 'DANE de la sede', 'Estudiantes', 'Nivel', 'Modalidad', 'Estado de la obra', 'Qué falta', 'Último paso'],
        auVer().map(x => [x.municipio, x.institucion, x.sede, x.dane_sede, x.matricula, x.nivel, x.modalidad, x.obra, AU_FALTA[x.paso], String(x.fecha || '').slice(0, 10)]));
      case 'bajar': return auBajar({ id_soporte: b.dataset.id }, b);
      case 'bajar-cert': return auBajar({ id_certificado: s.cert.id }, b);
      case 'frase': { const a = auQ('#au-observacion'), x = auD.observaciones[b.dataset.i]; if (!a.value.includes(x)) a.value = (a.value.trim() + ' ' + x).trim(); return a.focus(); }
      case 'concepto': return auEnviar('guardarConceptoSede', { dane_sede: auId, concepto: { concepto: auRad('concepto'), observacion: auVal('observacion'), emite: auVal('emite'), fecha_concepto: auVal('fecha_concepto'), agua: auVal('agua'), luz: auVal('luz'), acceso: auVal('acceso') } }, b, 'Concepto guardado. Sigue la decisión de Planeación.');
      case 'decidir': { const d = auRad('decision'); if (!d) return auError({ campo: 'decision', error: 'Elija una opción.' });
        return auEnviar('decidirAutorizacion', { dane_sede: auId, decision: d === 'NO' ? 'NO' : 'SI', tipo: d === 'NO' ? '' : d, sede_alterna: auVal('sede_alterna'), motivo: auVal('motivo') }, b, d === 'NO' ? 'Guardado. La alcaldía verá qué falta.' : 'Decisión guardada. Falta el certificado.'); }
      case 'generar': { const firmantes = [0, 1, 2, 3].map(i => Object.fromEntries(['nombre', 'cargo', 'area'].map(k => [k, auQ(`[data-fi="${i}"][data-fk="${k}"]`).value.trim()]))).filter(f => f.nombre);
        const r = await auEnviar('generarCertificadoSede', { sedes: [auId, ...[...auV.el.querySelectorAll('.au-otra input:checked')].map(x => x.value)], firmantes }, b, 'Certificado listo para firmar.');
        if (r) imprimirCertSede(r.certificado); return; }
      case 'reimprimir': { const r = await auEnviar('generarCertificadoSede', { id_certificado: s.cert.id }, b); if (r) imprimirCertSede(r.certificado); return; }
      case 'entregar': return auEnviar('entregarCertificadoSede', { id_certificado: s.cert.id, entregado_a: auVal('entregado_a'), medio: auVal('medio') }, b, 'Entrega registrada. El trámite terminó.');
    }
  }
