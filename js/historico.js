/* app/js/historico.js — Histórico de la tabla del plan (2026-12-27): todos los cambios de todas las sedes, con fecha, hora,
   persona y valor de antes y de después. Habla con la acción «cambiosPlan» (backend/Historico.gs), solo para la Secretaría.
   Lo usan dos pantallas: «Tabla del plan» (plan.js) y la Bitácora (bitacora.js). Script clásico: todo empieza por hc / HC_.
   Entrada: pintarHistorico(contenedor, { alIrASede(dane, columna), persona }). */

  const HC_TIPOS = { SED: 'Secretaría', ALCALDIA: 'Alcaldías', AUTO: 'Automáticos', CARGA: 'Cargas de datos' };
  const HC_ORIGEN = { AUTORIZACION: 'desde Autorizar', SOLICITUD_TOP140: 'por una solicitud de Prioridad 1', CORTE2: 'en el corte 2', CORTE2_RECTOR: 'en el corte 2' };
  const HC_ROL = { ADMINISTRADOR: 'Administrador', VERIFICADOR: 'Verificador', CONSULTA: 'Consulta', RESPONSABLE_SEDE: 'Alcaldía', SISTEMA: 'Sistema' };
  const HC_PERIODOS = [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['todo', 'Todo'], ['rango', 'Fechas']];

  const hcN = n => new Intl.NumberFormat('es-CO').format(Number(n) || 0);
  const hcCuenta = (n, uno, varios) => `${hcN(n)} ${n === 1 ? uno : varios}`;
  const hcHoy = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);   // Bogotá = UTC-5
  const hcSuma = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const hcDia = d => { const t = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
    return d === hcHoy() ? 'Hoy, ' + t : d === hcSuma(hcHoy(), -1) ? 'Ayer, ' + t : t[0].toUpperCase() + t.slice(1); };
  const hcHora = f => { const H = +String(f).slice(11, 13); return isNaN(H) || String(f).length < 16 ? '' : `${H % 12 || 12}:${String(f).slice(14, 16)} ${H < 12 ? 'a. m.' : 'p. m.'}`; };
  const hcCuando = f => { const d = f.slice(0, 10); return `${d === hcHoy() ? 'hoy' : d === hcSuma(hcHoy(), -1) ? 'ayer' : 'el ' + hcDia(d).toLowerCase()}, ${hcHora(f)}`; };
  const hcRango = p => { const h = hcHoy(); return p.p === 'hoy' ? [h, h] : p.p === '7' ? [hcSuma(h, -6), h] : p.p === '30' ? [hcSuma(h, -29), h] : p.p === 'rango' ? [p.d, p.h] : ['', '']; };
  const hcTitulo = (cols, k) => (k === 'rec_tiene_intervencion' ? '¿Tiene o tendrá intervención?' : (cols[k] || [k])[0]);
  function hcValor(cols, k, v) {
    if (v === '' || v == null) return '<i>(vacío)</i>';
    if ((cols[k] || [])[1] === 'dinero' && isFinite(Number(v))) return '$' + hcN(Math.round(Number(v)));
    return esc(String(v));
  }

  /* Un guardado: quién, a qué hora y qué cambió en cada sede. Lo reutiliza la Bitácora (compacto: sin la cabecera). */
  function hcSede(s, cols, irA) {
    const nom = esc(s.sede || 'Sede ' + s.dane_sede);
    return `<div class="hc-s"><div class="hc-s-n">${irA ? `<button type="button" class="hc-ir" data-ir="${esc(s.dane_sede)}|${esc(s.cambios[0] ? s.cambios[0][0] : '')}" title="Ver esta sede en la tabla">${nom}</button>` : `<b>${nom}</b>`}<span>${esc([s.municipio, 'DANE ' + s.dane_sede].filter(Boolean).join(' · '))}</span></div>
      <ul class="hc-cs">${s.cambios.map(([k, a, d]) => `<li><span class="hc-col">${esc(hcTitulo(cols, k))}</span><span class="hc-v"><span class="hc-a"><span class="hc-sr">Antes: </span>${hcValor(cols, k, a)}</span><span class="hc-fl" aria-hidden="true">→</span><span class="hc-d"><span class="hc-sr">Ahora: </span>${hcValor(cols, k, d)}</span></span></li>`).join('')}</ul></div>`;
  }
  function hcCuerpo(g, cols, irA) {
    const faltan = g.n_sedes - g.sedes.length, lista = g.sedes.map(s => hcSede(s, cols, irA)).join('')
      + (faltan > 0 ? `<button type="button" class="hc-btn" data-lote="${esc(g.lote)}|${esc(g.tipo)}">Ver las ${hcN(g.n_sedes)} sedes</button>` : '');
    if (g.n_sedes <= 3) return lista;
    const cs = Object.keys(g.columnas).sort((a, b) => g.columnas[b] - g.columnas[a]);
    return `<details class="hc-mas"><summary>Ver las sedes · ${esc(cs.slice(0, 3).map(k => hcTitulo(cols, k)).join(', '))}${cs.length > 3 ? ` y ${cs.length - 3} más` : ''}</summary>${lista}</details>`;
  }
  function hcGuardado(g, cols, irA) {
    const quien = g.nombre || g.usuario || 'Sin identificar', de = g.tipo === 'AUTO' ? 'Automático' : g.tipo === 'CARGA' ? 'Carga de datos' : HC_ROL[g.rol] || g.rol;
    const auto = g.tipo === 'AUTO' && g.rol !== 'SISTEMA';
    return `<article class="hc-g hc-${esc(g.tipo)}"><time datetime="${esc(g.fecha)}" title="${esc(g.fecha.replace('T', ' '))}">${hcHora(g.fecha)}</time>
      <div class="hc-g-c"><header><b>${auto ? 'Regla automática' : esc(quien)}</b><span class="hc-t">${esc(de || '')}</span>
        <span class="hc-q">${auto ? `por la respuesta de ${esc(quien)} · ` : ''}${hcCuenta(g.n_cambios, 'cambio', 'cambios')} en ${hcCuenta(g.n_sedes, 'sede', 'sedes')}${HC_ORIGEN[g.origen] ? ' ' + HC_ORIGEN[g.origen] : ''}</span></header>
      <div class="hc-cu">${hcCuerpo(g, cols, irA)}</div></div></article>`;
  }

  function pintarHistorico(cont, op) {
    if (!cont) return;
    op = op || {};
    const F = { p: '7', d: '', h: '', tipo: '', col: '', per: op.persona || '', txt: '' };
    let r = null, gs = [], seq = 0, reloj = 0, cols = {};
    const $ = s => cont.querySelector(s);
    const cuerpo = extra => { const [d, h] = hcRango(F); return Object.assign({ token: sesion.token, desde: d, hasta: h, tipo: F.tipo, columna: F.col, persona: F.per, texto: F.txt }, extra || {}); };
    cont.innerHTML = `<div class="hc">
      <form class="hc-f" role="search" aria-label="Filtros del histórico" autocomplete="off">
        <div class="hc-seg" role="group" aria-label="Periodo">${HC_PERIODOS.map(([k, t]) => `<button type="button" data-p="${k}">${t}</button>`).join('')}</div>
        <label class="hc-bus"><span class="hc-sr">Buscar en el histórico</span><input type="search" data-f="txt" placeholder="Buscar sede, municipio, persona o valor"></label>
        <label><span class="hc-sr">Columna</span><select data-f="col"></select></label>
        <label><span class="hc-sr">Persona</span><select data-f="per"></select></label>
        <button type="button" class="hc-btn" data-excel>${ic('descargar')}Descargar en Excel</button>
        <div class="hc-fechas" hidden><label>Desde <input type="date" data-f="d"></label><label>Hasta <input type="date" data-f="h"></label></div>
      </form>
      <div class="hc-b"><div class="hc-chips" role="group" aria-label="Quién hizo el cambio"></div><p class="hc-res" role="status"></p><button type="button" class="hc-btn hc-min" data-limpiar hidden>Quitar filtros</button></div>
      <div class="hc-l"></div><div class="hc-pie"><button type="button" class="hc-btn hc-pri" data-mas hidden>Ver más antiguos</button></div></div>`;

    async function cargar(mas) {
      const n = ++seq, L = $('.hc-l');
      if (!mas) L.innerHTML = '<p class="hc-aviso" role="status">Cargando los cambios…</p>'; else $('[data-mas]').disabled = true;
      let x; try { x = await backend('cambiosPlan', cuerpo({ offset: mas ? gs.length : 0 })); } catch (e) { x = { ok: false, error: 'No hay conexión con el servidor.' }; }
      if (n !== seq || !cont.isConnected) return;
      $('[data-mas]').disabled = false;
      if (!x || !x.ok) {
        const m = (x && x.error) || 'No se pudo leer el histórico.';
        if (mas) avisar(m, 'error'); else L.innerHTML = `<div class="hc-aviso" role="alert"><b>No se pudo cargar el histórico.</b> ${esc(m)} <button type="button" class="hc-btn" data-otra>Intentar de nuevo</button></div>`;
        return;
      }
      r = x; cols = x.columnas; gs = mas ? gs.concat(x.guardados) : x.guardados; pintar();
    }
    function pintar() {
      cont.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === F.p)));
      $('.hc-fechas').hidden = F.p !== 'rango';
      const lista = (o, val, todos, nom) => `<option value="">${todos}</option>` + Object.keys(o).concat(val && !(val in o) ? [val] : []).map(k => [nom(k), k]).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([t, k]) => `<option value="${esc(k)}"${k === val ? ' selected' : ''}>${esc(t)} (${hcN(o[k] || 0)})</option>`).join('');
      $('[data-f="col"]').innerHTML = lista(r.por_columna, F.col, 'Todas las columnas', k => hcTitulo(cols, k));
      $('[data-f="per"]').innerHTML = lista(r.por_persona, F.per, 'Todas las personas', k => k || 'Sin identificar');
      const T = r.por_tipo, suma = Object.values(T).reduce((a, b) => a + b, 0);
      $('.hc-chips').innerHTML = [['', 'Todos', suma]].concat(Object.keys(HC_TIPOS).filter(k => T[k] || F.tipo === k).map(k => [k, HC_TIPOS[k], T[k]]))
        .map(([k, t, n]) => `<button type="button" class="hc-chip${k ? ' hc-' + k : ''}" data-tipo="${k}" aria-pressed="${F.tipo === k}">${t} <b>${hcN(n)}</b></button>`).join('');
      $('.hc-res').textContent = r.total ? `${hcCuenta(r.total, 'cambio', 'cambios')} en ${hcCuenta(r.n_sedes, 'sede', 'sedes')}` : '';
      $('[data-limpiar]').hidden = !(F.p !== '7' || F.tipo || F.col || F.per || F.txt);
      $('[data-excel]').disabled = !r.total; $('[data-mas]').hidden = r.siguiente == null;
      if (!gs.length) {
        $('.hc-l').innerHTML = `<div class="hc-aviso"><b>No hay cambios con estos filtros.</b>${r.primero ? ` El primer cambio guardado es del ${esc(hcDia(r.primero.slice(0, 10)).toLowerCase())}.` : ''}${F.p !== 'todo' ? ' <button type="button" class="hc-btn" data-p="todo">Ver todo el histórico</button>' : ''}</div>`;
        return;
      }
      let dia = '', s = '';
      gs.forEach(g => { const d = g.fecha.slice(0, 10); if (d !== dia) { s += `${dia ? '</section>' : ''}<section class="hc-dia"><h3>${esc(hcDia(d))}</h3>`; dia = d; } s += hcGuardado(g, cols, !!op.alIrASede); });
      $('.hc-l').innerHTML = s + '</section>';
    }
    const pronto = ms => { clearTimeout(reloj); reloj = setTimeout(() => cargar(false), ms || 0); };
    cont.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
      if (D.p) { F.p = D.p; if (F.p === 'rango' && !F.d) { F.h = hcHoy(); F.d = hcSuma(F.h, -29); $('[data-f="d"]').value = F.d; $('[data-f="h"]').value = F.h; } pronto(); }
      else if (D.tipo != null) { F.tipo = D.tipo; pronto(); }
      else if ('mas' in D) cargar(true);
      else if ('otra' in D) cargar(false);
      else if ('limpiar' in D) { Object.assign(F, { p: '7', d: '', h: '', tipo: '', col: '', per: '', txt: '' }); $('[data-f="txt"]').value = ''; pronto(); }
      else if ('excel' in D) excel(b);
      else if (D.lote) hcLote(b, cols, !!op.alIrASede);
      else if (D.ir && op.alIrASede) { const [dane, col] = D.ir.split('|'); op.alIrASede(dane, col); }
    };
    cont.querySelector('form').onsubmit = e => e.preventDefault();
    cont.oninput = e => { if (e.target.dataset.f === 'txt') { F.txt = e.target.value.trim(); pronto(350); } };
    cont.onchange = e => { const k = e.target.dataset.f; if (k && k !== 'txt') { F[k] = e.target.value; pronto(); } };

    async function excel(b) {
      const t = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…';
      let x; try { x = await backend('cambiosPlan', cuerpo({ exportar: true })); } catch (e) { x = { ok: false, error: 'No hay conexión con el servidor.' }; }
      b.innerHTML = t; b.disabled = false;
      if (!x || !x.ok) { avisar((x && x.error) || 'No se pudo descargar.', 'error'); return; }
      planLibroSimple(`historico_tabla_del_plan_${hcHoy()}.xlsx`, 'Histórico', ['Fecha', 'Hora', 'Municipio', 'Institución educativa', 'Sede', 'Código DANE de la sede', 'Columna', 'Antes', 'Después', 'Quién', 'Rol', 'Tipo de cambio'],
        x.filas.map(f => f.map((v, i) => (i === 10 ? HC_ROL[v] || v : i === 11 ? HC_TIPOS[v] || v : v))), [12, 10, 16, 34, 34, 18, 30, 40, 40, 30, 16, 16]);
      avisar(`Se descargaron ${hcCuenta(x.filas.length, 'cambio', 'cambios')}${x.truncado ? ` de ${hcN(x.total)}: acote las fechas para tener los demás` : ''}. La descarga quedó anotada en la bitácora.`, x.truncado ? 'info' : 'ok');
    }
    cargar(false);
  }

  /* «Ver las 57 sedes»: trae el guardado completo y lo pone en su sitio. */
  async function hcLote(b, cols, irA) {
    const [lote, tipo] = [b.dataset.lote.slice(0, b.dataset.lote.lastIndexOf('|')), b.dataset.lote.slice(b.dataset.lote.lastIndexOf('|') + 1)], caja = b.parentElement;
    b.disabled = true; b.textContent = 'Cargando…';
    let x; try { x = await backend('cambiosPlan', { token: sesion.token, lote, tipo }); } catch (e) { x = null; }
    if (!x || !x.ok || !x.guardados[0]) { b.disabled = false; b.textContent = 'Intentar de nuevo'; avisar((x && x.error) || 'No se pudo cargar.', 'error'); return; }
    caja.querySelectorAll(':scope > .hc-s').forEach(e => e.remove()); b.remove();
    caja.insertAdjacentHTML('beforeend', x.guardados[0].sedes.map(s => hcSede(s, cols, irA)).join(''));
  }
