/* app/js/bitacora.js — Bitácora: quién hizo qué y cuándo. Solo el Administrador (el servidor también lo exige).
   Rehecha el 2026-12-27: lo que hizo una persona seguido se junta en una sola visita, con frases cortas; cada guardado dice
   qué celdas cambiaron (acción «cambiosPlan») y al lado está el resumen por persona. Habla con «bitacora» (backend/Bitacora.gs).
   Consultarla no queda registrado; descargarla, sí. Script clásico: todo empieza por bit / BIT_. Usa las piezas de historico.js. */

  const BIT_CAT = {
    INGRESOS: { n: 'Ingresos y claves', i: 'clave' }, PLAN: { n: 'Plan y presupuestos', i: 'tabla' }, CORTES: { n: 'Cortes y certificados', i: 'corte' },
    AUTORIZACIONES: { n: 'Autorizaciones de sedes', i: 'sello' }, DONANTES: { n: 'Donantes', i: 'donante' }, USUARIOS: { n: 'Usuarios y lotes', i: 'usuarios' },
    DESCARGAS: { n: 'Descargas', i: 'descargar' }, CORREOS: { n: 'Correos', i: 'documento' }
  };
  const BIT_CLAVE = { archivo: 'Archivo', decision: 'Decisión', estado: 'Estado del correo', tipo: 'Tipo', texto: 'Detalle' };
  const BIT_VISITA_MIN = 30;   // minutos sin actividad que separan una visita de la siguiente
  const BIT_CELDAS = new Set(['guardarCambiosPlan', 'guardarConfirmaciones', 'guardarCorte2', 'decidirAutorizacion', 'decidirTop140', 'guardarAfectacion2']); // acciones que cambian celdas de la tabla del plan
  const bitCeldas = x => x.resultado !== 'ERROR' && BIT_CELDAS.has(x.accion);
  const BIT = { f: { p: '7', d: '', h: '', cat: '', res: '', pers: '', txt: '' }, ver: null, vista: 'visitas', filas: [], total: 0, sig: null, r: null, cont: null, seq: 0, reloj: 0 };

  const bitMeta = c => BIT_CAT[c] || BIT_CAT.CORREOS;
  const bitQ = s => BIT.cont.querySelector(s);
  const bitDiaCorto = d => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
  const bitNombre = x => (x.usuario === 'SISTEMA' ? 'Sistema' : x.nombre || x.usuario || 'Sin identificar');
  const bitRol = x => (x.usuario === 'SISTEMA' ? 'Automático' : x.rol === 'RESPONSABLE_SEDE' ? 'Alcaldía' + (x.municipio ? ' de ' + x.municipio : '') : HC_ROL[x.rol] || x.rol || '');

  function bitCuerpo(extra) {
    const [d, h] = hcRango(BIT.f), f = BIT.f;
    return Object.assign({ token: sesion.token, desde: d, hasta: h, categoria: f.cat, resultado: f.res, usuario: f.pers, texto: f.txt,
      ver_desde: BIT.ver ? BIT.ver[0] : '', ver_hasta: BIT.ver ? BIT.ver[1] : '' }, extra || {});
  }
  async function bitCargar(mas) {
    const n = ++BIT.seq, lin = bitQ('.bit-lista'), bm = bitQ('[data-mas]');
    if (mas) bm.disabled = true; else lin.innerHTML = '<p class="hc-aviso" role="status">Cargando la bitácora…</p>';
    let r; try { r = await backend('bitacora', bitCuerpo({ offset: mas ? BIT.filas.length : 0 })); } catch (e) { r = { ok: false, error: 'No hay conexión con el servidor.' }; }
    if (n !== BIT.seq || !BIT.cont.contains(lin)) return;
    bm.disabled = false;
    if (!r || !r.ok) {
      const msg = (r && r.error) || 'No se pudo leer la bitácora.';
      if (mas) avisar(msg, 'error'); else lin.innerHTML = `<div class="hc-aviso" role="alert"><b>No se pudo cargar la bitácora.</b> ${esc(msg)} <button type="button" class="hc-btn" data-otra>Intentar de nuevo</button></div>`;
      return;
    }
    BIT.r = r; BIT.sig = r.siguiente; BIT.total = r.total; BIT.filas = mas ? BIT.filas.concat(r.filas) : r.filas;
    bitPintar();
  }
  const bitRecargar = (ms, dejaDia) => { clearTimeout(BIT.reloj); BIT.reloj = setTimeout(() => { if (!dejaDia) BIT.ver = null; bitCargar(false); }, ms || 0); };

  function bitMontar() {
    BIT.cont.innerHTML = encabezado({ icono: 'bitacora', titulo: 'Bitácora', sub: 'Quién entró, qué hizo y a qué hora.',
      acciones: `<button type="button" class="hc-btn" data-excel>${ic('descargar')}Descargar en Excel</button>` }) + `
    <div class="hc bit">
      <form class="hc-f bit-f" role="search" aria-label="Filtros de la bitácora" autocomplete="off">
        <div class="hc-seg" role="group" aria-label="Periodo">${HC_PERIODOS.map(([k, t]) => `<button type="button" data-p="${k}">${t}</button>`).join('')}</div>
        <label class="hc-bus"><span class="hc-sr">Buscar en la bitácora</span><input type="search" data-f="txt" placeholder="Buscar sede, municipio, persona o acción"></label>
        <label><span class="hc-sr">Persona</span><select data-f="pers"></select></label>
        <label><span class="hc-sr">Tipo de acción</span><select data-f="cat"></select></label>
        <div class="hc-fechas" hidden><label>Desde <input type="date" data-f="d"></label><label>Hasta <input type="date" data-f="h"></label></div>
      </form>
      <section class="bit-res" aria-label="Resumen del periodo"><div class="bit-nums"></div><div class="bit-hist"></div></section>
      <div class="bit-cols">
        <section class="bit-izq" aria-label="Movimientos">
          <div class="hc-b"><div class="hc-seg" role="group" aria-label="Forma de ver"><button type="button" data-vista="visitas">Por visita</button><button type="button" data-vista="una">Una por una</button></div>
            <p class="hc-res" role="status"></p><button type="button" class="hc-btn hc-min" data-quitar-dia hidden></button><button type="button" class="hc-btn hc-min" data-limpiar hidden>Quitar filtros</button></div>
          <div class="hc-l bit-lista"></div><div class="hc-pie"><button type="button" class="hc-btn hc-pri" data-mas hidden>Ver más antiguos</button></div>
        </section>
        <details class="bit-per"><summary>Personas</summary><div class="bit-per-l"></div></details>
      </div></div>`;
    const F = BIT.f, c = BIT.cont, raiz = bitQ('.bit');
    bitQ('.bit-per').open = window.matchMedia('(min-width:1101px)').matches;
    bitQ('form').onsubmit = e => e.preventDefault();
    raiz.oninput = e => { if (e.target.dataset.f === 'txt') { F.txt = e.target.value.trim(); bitRecargar(350); } };
    raiz.onchange = e => { const k = e.target.dataset.f; if (k && k !== 'txt') { F[k] = e.target.value; bitRecargar(); } };
    raiz.addEventListener('toggle', e => { if (e.target.open && e.target.dataset.cerca) bitQueCambio(e.target); }, true);
    if (!c._bit) { c._bit = true; c.addEventListener('click', bitClic); }
  }
  function bitClic(e) {
    const b = e.target.closest('button'); if (!b || !bitQ('.bit')) return; const D = b.dataset, F = BIT.f;
    if (D.p) { F.p = D.p; if (F.p === 'rango' && !F.d) { F.h = hcHoy(); F.d = hcSuma(F.h, -29); bitQ('[data-f="d"]').value = F.d; bitQ('[data-f="h"]').value = F.h; } bitRecargar(); }
    else if (D.vista) { BIT.vista = D.vista; bitPintar(); }
    else if (D.per != null) { F.pers = F.pers === D.per ? '' : D.per; bitRecargar(0, true); }
    else if (D.num) { const err = D.num === 'ERROR'; F.res = err && !F.res ? 'ERROR' : ''; F.cat = err || F.cat === D.num ? '' : D.num === 'todo' ? '' : D.num; bitRecargar(0, true); }
    else if (D.b) { const [a, z] = D.b.split('|'); BIT.ver = BIT.ver && BIT.ver[0] === a ? null : [a, z]; bitCargar(false); }
    else if ('quitarDia' in D) { BIT.ver = null; bitCargar(false); }
    else if ('limpiar' in D) { Object.assign(F, { p: '7', d: '', h: '', cat: '', res: '', pers: '', txt: '' }); bitQ('[data-f="txt"]').value = ''; bitRecargar(); }
    else if ('mas' in D) bitCargar(true);
    else if ('otra' in D) bitCargar(false);
    else if ('excel' in D) bitExcel(b);
    else if (D.lote) hcLote(b, BIT.cols || {}, false);
  }

  const BIT_CAMBIOS = 'PLAN,CORTES,AUTORIZACIONES,DONANTES,USUARIOS';
  function bitPintar() {
    const r = BIT.r, F = BIT.f, per = r.personas || [], suma = k => per.reduce((a, p) => a + p[k], 0), todos = Object.values(r.por_dia).reduce((a, x) => a + x, 0);
    BIT.cont.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === F.p)));
    BIT.cont.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === BIT.vista)));
    bitQ('.hc-fechas').hidden = F.p !== 'rango';
    const num = (id, n, uno, varios, mal) => `<button type="button" class="bit-n${mal && n ? ' bit-mal' : ''}" data-num="${id}" aria-pressed="${id === 'ERROR' ? !!F.res : F.cat === id}"><b>${hcN(n)}</b> ${n === 1 ? uno : varios}</button>`;
    bitQ('.bit-nums').innerHTML = `<p class="bit-n bit-fijo"><b>${hcN(per.length)}</b> ${per.length === 1 ? 'persona' : 'personas'}</p>` + num('INGRESOS', suma('ingresos'), 'ingreso', 'ingresos') + num(BIT_CAMBIOS, suma('cambios'), 'cambio guardado', 'cambios guardados')
      + num('DESCARGAS', suma('descargas'), 'descarga', 'descargas') + num('ERROR', suma('errores'), 'intento con error', 'intentos con error', true);
    bitQ('[data-f="cat"]').innerHTML = '<option value="">Todas las acciones</option>' + r.categorias.map(c => `<option value="${esc(c.id)}"${c.id === F.cat ? ' selected' : ''}>${esc(c.nombre)} (${hcN(r.por_categoria[c.id] || 0)})</option>`).join('') + (F.cat === BIT_CAMBIOS ? `<option value="${BIT_CAMBIOS}" selected>Cambios guardados</option>` : '');
    bitQ('[data-f="pers"]').innerHTML = '<option value="">Todas las personas</option>' + per.slice().sort((a, b) => bitNombre(a).localeCompare(bitNombre(b), 'es')).map(p => `<option value="${esc(p.usuario)}"${p.usuario === F.pers ? ' selected' : ''}>${esc(bitNombre(p))}</option>`).join('')
      + (F.pers && !per.some(p => p.usuario === F.pers) ? `<option value="${esc(F.pers)}" selected>${esc(F.pers)}</option>` : '');
    bitQ('.bit-per summary').textContent = `Personas (${hcN(per.length)})`;
    bitQ('.bit-per-l').innerHTML = per.map(p => `<button type="button" class="bit-p" data-per="${esc(p.usuario)}" aria-pressed="${p.usuario === F.pers}"><b>${esc(bitNombre(p))}</b><span>${esc(bitRol(p))}</span>
      <span class="bit-p-n">${[[p.ingresos, 'ingreso', 'ingresos'], [p.cambios, 'cambio', 'cambios'], [p.descargas, 'descarga', 'descargas']].filter(x => x[0]).map(x => hcCuenta(...x)).join(' · ') || hcCuenta(p.acciones, 'acción', 'acciones')}${p.errores ? ` · <em>${hcCuenta(p.errores, 'error', 'errores')}</em>` : ''}</span>
      <span>Último movimiento: ${esc(bitDiaCorto(p.ultimo.slice(0, 10)))}, ${hcHora(p.ultimo)}</span></button>`).join('') || '<p class="bit-vacio">Nadie en este periodo.</p>';
    bitQ('.hc-res').textContent = `${hcCuenta(BIT.total, 'acción', 'acciones')}${BIT.filas.length < BIT.total ? ` · se muestran ${hcN(BIT.filas.length)}` : ''}`;
    const qd = bitQ('[data-quitar-dia]'); qd.hidden = !BIT.ver; if (BIT.ver) qd.textContent = `${bitDiaCorto(BIT.ver[0])}${BIT.ver[1] !== BIT.ver[0] ? ' a ' + bitDiaCorto(BIT.ver[1]) : ''} ×`;
    bitQ('[data-limpiar]').hidden = !(F.p !== '7' || F.cat || F.res || F.pers || F.txt);
    bitQ('[data-mas]').hidden = BIT.sig == null; bitQ('[data-excel]').disabled = !BIT.total;
    bitHist(todos); bitLista();
  }

  /* barras pequeñas por día (por semana o por mes si el periodo es largo); cada una filtra ese tramo */
  function bitHist(todos) {
    const pd = BIT.r.por_dia, [d0, h0] = hcRango(BIT.f), hoy = hcHoy(), dias = Object.keys(pd).sort(), caja = bitQ('.bit-hist');
    let a = d0 || dias[0] || hoy, z = h0 || dias[dias.length - 1] || hoy; if (z < a) z = a;
    const largo = Math.round((new Date(z) - new Date(a)) / 864e5) + 1; caja.hidden = largo < 2; if (largo < 2) return;
    const tramo = d => { if (largo <= 45) return [d, d];
      if (largo <= 300) { const i = hcSuma(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7)); return [i, hcSuma(i, 6)]; }
      const i = d.slice(0, 8) + '01', x = new Date(i + 'T00:00:00Z'); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return [i, x.toISOString().slice(0, 10)]; };
    const n = {}, t = []; dias.forEach(d => { const k = tramo(d)[0]; n[k] = (n[k] || 0) + pd[d]; });
    for (let d = a; d <= z;) { const [i, f] = tramo(d); t.push([i, f, n[i] || 0]); d = hcSuma(f, 1); }
    const max = Math.max(1, ...t.map(x => x[2]));
    caja.innerHTML = `<div class="bit-barras" role="group" aria-label="Acciones por ${largo <= 45 ? 'día' : largo <= 300 ? 'semana' : 'mes'}: ${hcN(todos)} en total">` + t.map(([i, f, c]) => { const et = `${i === f ? hcDia(i) : bitDiaCorto(i) + ' a ' + bitDiaCorto(f)}: ${hcCuenta(c, 'acción', 'acciones')}`, on = BIT.ver && BIT.ver[0] === i;
      return `<button type="button" class="bit-b" data-b="${i}|${f}" title="${esc(et)}" aria-label="${esc(et)}" aria-pressed="${!!on}"><i style="height:${c ? Math.max(6, c / max * 100) : 0}%"></i></button>`; }).join('') + `</div><div class="bit-eje" aria-hidden="true"><span>${bitDiaCorto(t[0][0])}</span><span>Acciones por ${largo <= 45 ? 'día' : largo <= 300 ? 'semana' : 'mes'}</span><span>${bitDiaCorto(t[t.length - 1][0])}</span></div>`;
  }

  /* una visita = lo que hizo una persona el mismo día sin parar más de BIT_VISITA_MIN minutos */
  function bitVisitas(filas) {
    const abiertas = {}, v = [], ms = x => new Date(x.fecha + 'Z').getTime();
    filas.forEach(x => {
      const k = x.usuario + '|' + x.fecha.slice(0, 10), a = abiertas[k];
      if (a && ms(a[a.length - 1]) - ms(x) <= BIT_VISITA_MIN * 6e4) a.push(x); else v.push(abiertas[k] = [x]);
    });
    return v;
  }
  const bitMin = t => t.charAt(0).toLowerCase() + t.slice(1);
  function bitFrase(v) {   // «Ingresó con usuario y contraseña, guardó respuestas del corte 2 (3 veces) y …», en el orden en que pasó
    const n = new Map(); v.slice().reverse().forEach(x => { if (x.resultado !== 'ERROR') n.set(x.etiqueta, (n.get(x.etiqueta) || 0) + 1); });
    const p = [...n].map(([t, c]) => bitMin(t) + (c > 1 ? ` (${hcN(c)} veces)` : '')), s = p.length > 1 ? p.slice(0, -1).join(', ') + ' y ' + p[p.length - 1] : p[0] || '';
    return s ? s.charAt(0).toUpperCase() + s.slice(1) + '.' : '';
  }
  function bitFila(x, sola) {
    const err = x.resultado === 'ERROR', sobre = [x.sede, x.municipio, x.dane_sede ? 'DANE ' + x.dane_sede : ''].filter(Boolean).join(' · '), cel = bitCeldas(x), d = x.detalle || {};
    const det = Object.keys(d).filter(k => k !== 'n').map(k => `<div><dt>${esc(BIT_CLAVE[k] || k)}</dt><dd>${esc(d[k])}</dd></div>`).join('');
    const cab = `<time datetime="${esc(x.fecha)}" title="${esc(x.fecha.replace('T', ' '))}">${hcHora(x.fecha)}</time><span class="bit-ic" aria-hidden="true">${ic(err ? 'alerta' : bitMeta(x.categoria).i)}</span>
      <span class="bit-tx">${sola ? `<span class="bit-q"><b>${esc(bitNombre(x))}</b> <span class="hc-q">${esc(bitRol(x))}</span></span>` : ''}<span class="bit-re">${esc(x.resumen || x.etiqueta)}</span>${sobre && !(sola && !x.dane_sede && x.rol === 'RESPONSABLE_SEDE') && (x.dane_sede || x.rol !== 'RESPONSABLE_SEDE') ? `<span class="hc-q">${esc(sobre)}</span>` : ''}</span>`;
    return cel || det ? `<details class="bit-a${err ? ' bit-err' : ''}"${cel ? ` data-cerca="${esc(x.fecha)}|${esc(x.usuario)}"` : ''}><summary>${cab}<span class="bit-mas">${cel ? 'Qué cambió' : 'Detalle'}</span></summary><div class="bit-d">${det ? `<dl>${det}</dl>` : ''}${cel ? '<div class="bit-ce" role="status">Buscando qué cambió…</div>' : ''}</div></details>`
      : `<div class="bit-a${err ? ' bit-err' : ''}"><div class="bit-s">${cab}</div></div>`;
  }
  function bitLista() {
    const lin = bitQ('.bit-lista');
    if (!BIT.filas.length) { lin.innerHTML = `<div class="hc-aviso"><b>No hay acciones con estos filtros.</b>${BIT.f.p !== 'todo' ? ' <button type="button" class="hc-btn" data-p="todo">Ver toda la bitácora</button>' : ''}</div>`; return; }
    let dia = '', s = '';
    const abre = d => { if (d !== dia) { s += `${dia ? '</section>' : ''}<section class="hc-dia"><h3>${esc(hcDia(d))}</h3>`; dia = d; } };
    if (BIT.vista === 'una') BIT.filas.forEach(x => { abre(x.fecha.slice(0, 10)); s += bitFila(x, true); });
    else bitVisitas(BIT.filas).forEach(v => {
      const x = v[0], pri = v[v.length - 1], err = v.filter(y => y.resultado === 'ERROR').length, h1 = hcHora(pri.fecha), h2 = hcHora(x.fecha); abre(x.fecha.slice(0, 10));
      const sedes = [...new Set(v.map(y => y.sede).filter(Boolean))], con = v.find(y => y.nombre) || x;
      if (v.length === 1) { s += bitFila(x, true); return; }
      s += `<details class="bit-v"><summary><span class="bit-ho"><time datetime="${esc(pri.fecha)}">${h1}</time>${h1 !== h2 ? `<small>a ${h2}</small>` : ''}</span><span class="bit-tx"><span class="bit-q"><b>${esc(bitNombre(con))}</b> <span class="hc-q">${esc(bitRol(con))}</span></span>
        ${bitFrase(v) ? `<span class="bit-re">${esc(bitFrase(v))}</span>` : ''}${sedes.length ? `<span class="hc-q">${esc(sedes.slice(0, 2).join(', '))}${sedes.length > 2 ? ` y ${sedes.length - 2} sedes más` : ''}</span>` : ''}${err ? `<span class="bit-er">${hcCuenta(err, 'intento con error', 'intentos con error')}</span>` : ''}</span><span class="bit-mas">${hcCuenta(v.length, 'acción', 'acciones')}</span></summary>
        <div class="bit-den">${v.slice().reverse().map(y => bitFila(y, false)).join('')}</div></details>`;
    });
    lin.innerHTML = s + '</section>';
  }

  /* «Qué cambió»: las celdas que quedaron guardadas en ese momento, del histórico de la tabla del plan */
  async function bitQueCambio(el) {
    const [cerca, usuario] = el.dataset.cerca.split('|'), caja = el.querySelector('.bit-ce'); delete el.dataset.cerca;
    let r; try { r = await backend('cambiosPlan', { token: sesion.token, cerca, usuario }); } catch (e) { r = null; }
    if (!r || !r.ok) { el.dataset.cerca = cerca + '|' + usuario; caja.textContent = 'No se pudo leer qué cambió. Ciérrelo y vuelva a abrirlo.'; return; }
    BIT.cols = r.columnas; caja.classList.add('hc-cu');
    caja.innerHTML = r.guardados.map(g => (g.tipo === 'AUTO' ? '<p class="hc-q">La regla automática también cambió:</p>' : '') + hcCuerpo(g, r.columnas, false)).join('') || '<p class="hc-q">No cambió ninguna celda de la tabla del plan.</p>';
  }

  async function bitExcel(b) {
    const t = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…';
    let r; try { r = await backend('bitacora', bitCuerpo({ exportar: true })); } catch (e) { r = { ok: false, error: 'No hay conexión con el servidor.' }; }
    b.innerHTML = t; b.disabled = !BIT.total;
    if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo descargar.', 'error'); return; }
    planLibroSimple(`bitacora_reconstruccion_${hcHoy()}.xlsx`, 'Bitácora', ['Fecha', 'Hora', 'Quién', 'Usuario', 'Rol', 'Acción', 'Detalle', 'Tipo', 'Municipio', 'Sede', 'Código DANE de la sede', 'Resultado'],
      r.filas.map(x => [x.fecha.slice(0, 10), x.fecha.slice(11, 19), bitNombre(x), x.usuario, HC_ROL[x.rol] || x.rol, x.etiqueta, x.resumen, bitMeta(x.categoria).n, x.municipio, x.sede || '', x.dane_sede, x.resultado === 'ERROR' ? 'Con error' : 'Sin problema']),
      [12, 10, 32, 28, 15, 38, 50, 24, 16, 34, 18, 14]);
    avisar(`Se descargaron ${hcCuenta(r.filas.length, 'acción', 'acciones')}${r.truncado ? ` de ${hcN(r.total)}: acote las fechas para tener las demás` : ''}. La descarga quedó anotada en la bitácora.`, r.truncado ? 'info' : 'ok');
  }

  function pintarBitacoraSed(contenedor) {
    if (!contenedor) return;
    if (rol !== 'admin') { contenedor.innerHTML = '<div class="hc-aviso" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
    BIT.cont = contenedor; BIT.ver = null;
    if (!contenedor.querySelector('.bit')) { Object.assign(BIT.f, { txt: '' }); bitMontar(); }
    bitCargar(false);
  }
