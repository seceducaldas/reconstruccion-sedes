/* app/js/bitacora.js — Bitácora: quién hizo qué y cuándo. Solo el Administrador (el servidor también lo exige).
   Adaptada de programaInventarios (B15). Habla con la acción «bitacora» (backend/Bitacora.gs). Consultarla no queda
   registrado; descargarla, sí. Script clásico: ámbito global compartido, por eso todo nombre empieza con bit / BIT_.
   Entrada: pintarBitacoraSed(contenedor), la llama modulos.js. */

  const BIT_CAT = {
    INGRESOS: { n: 'Ingresos y claves', i: 'clave', c: '#1F5F8B' },
    PLAN: { n: 'Plan y presupuestos', i: 'tabla', c: '#1E6B45' },
    CORTES: { n: 'Cortes y certificados', i: 'corte', c: '#8A5A00' },
    AUTORIZACIONES: { n: 'Autorizaciones de sedes', i: 'sello', c: '#6B3F8F' },
    DONANTES: { n: 'Donantes', i: 'donante', c: '#B4531A' },
    USUARIOS: { n: 'Usuarios y lotes', i: 'usuarios', c: '#3B4842' },
    DESCARGAS: { n: 'Descargas', i: 'descargar', c: '#165537' },
    CORREOS: { n: 'Correos', i: 'documento', c: '#9B2C6B' }
  };
  const BIT_CLAVE = { n: 'Elementos', archivo: 'Archivo', decision: 'Decisión', estado: 'Estado del correo', tipo: 'Tipo', texto: 'Texto' };
  const BIT_PERIODOS = [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['todo', 'Todo'], ['rango', 'Otro periodo']];
  const BIT = { f: { p: '30', d: '', h: '', cat: '', res: '', pers: '', txt: '' }, ver: null, filas: [], total: 0, sig: null, r: null,
    cont: null, montado: false, cargando: false, seq: 0, reloj: 0 };

  const bitFmt = n => new Intl.NumberFormat('es-CO').format(Number(n) || 0);
  const bitHoy = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);   // Bogotá = UTC-5
  const bitSuma = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const bitDiaLargo = d => new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
  const bitDiaCorto = d => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
  const bitHora = f => String(f).slice(11, 16);
  const bitMeta = c => BIT_CAT[c] || BIT_CAT.CORREOS;
  const bitQ = (s, c) => (c || bitRaiz()).querySelector(s);
  const bitQQ = (s, c) => [...(c || bitRaiz()).querySelectorAll(s)];
  const bitRaiz = () => BIT.cont;

  function bitRango() {
    const f = BIT.f, h = bitHoy();
    if (f.p === 'hoy') return [h, h];
    if (f.p === '7') return [bitSuma(h, -6), h];
    if (f.p === '30') return [bitSuma(h, -29), h];
    if (f.p === 'rango') return [f.d, f.h];
    return ['', ''];
  }
  function bitCuerpo(extra) {
    const [d, h] = bitRango(), f = BIT.f;
    return Object.assign({ token: sesion.token, desde: d, hasta: h, categoria: f.cat, resultado: f.res, usuario: f.pers, texto: f.txt,
      ver_desde: BIT.ver ? BIT.ver[0] : '', ver_hasta: BIT.ver ? BIT.ver[1] : '' }, extra || {});
  }

  async function bitCargar(mas) {
    if (BIT.cargando && mas) return;
    const n = ++BIT.seq; BIT.cargando = true;
    const lin = bitQ('#bit-linea'); lin.setAttribute('aria-busy', 'true');
    if (!mas) { lin.innerHTML = '<div class="bit-estado" role="status"><span class="bit-giro" aria-hidden="true"></span>Cargando la bitácora…</div>'; }
    let r;
    try { r = await backend('bitacora', bitCuerpo({ offset: mas ? BIT.filas.length : 0 })); } catch (e) { r = { ok: false, error: 'No hay conexión con el servidor.' }; }
    if (n !== BIT.seq) return;
    BIT.cargando = false; lin.removeAttribute('aria-busy');
    if (!r || !r.ok) {
      const msg = (r && r.error) || 'No se pudo leer la bitácora.';
      if (!mas) lin.innerHTML = `<div class="bit-estado bit-err" role="alert"><b>No se pudo cargar la bitácora.</b><p>${esc(msg)}</p><button type="button" class="bit-btn" data-reintentar>Intentar de nuevo</button></div>`;
      else avisar(msg, 'error');
      return;
    }
    BIT.r = r; BIT.sig = r.siguiente; BIT.total = r.total;
    BIT.filas = mas ? BIT.filas.concat(r.filas) : r.filas;
    bitPintar();
  }
  const bitRecargar = pronto => { clearTimeout(BIT.reloj); BIT.reloj = setTimeout(() => { BIT.ver = null; bitCargar(false); }, pronto ? 0 : 350); };

  function bitMontar() {
    const per = BIT_PERIODOS.map(([k, t]) => `<button type="button" data-p="${k}" aria-pressed="false">${t}</button>`).join('');
    BIT.cont.innerHTML = encabezado({ icono: 'bitacora', titulo: 'Bitácora', sub: 'Quién hizo qué y cuándo en el sistema.',
      acciones: `<button type="button" class="bit-btn" id="bit-csv">${ic('descargar')}Descargar</button>` }) + `
    <div class="bit">
     <div class="bit-vidrio">
      <div class="bit-kpi" id="bit-kpi" role="group" aria-label="Indicadores de la bitácora"></div>
      <form class="bit-filtros" id="bit-filtros" role="search" aria-label="Filtros de la bitácora" autocomplete="off">
       <div class="bit-per" role="group" aria-label="Periodo">${per}</div>
       <div class="bit-rango" id="bit-rango" hidden><label>Desde<input type="date" id="bit-d"></label><label>Hasta<input type="date" id="bit-h"></label></div>
       <label class="bit-c">Tipo de acción<select id="bit-cat"></select></label>
       <label class="bit-c">Resultado<select id="bit-res"><option value="">Todos</option><option value="OK">Sin problema</option><option value="ERROR">Con error</option></select></label>
       <label class="bit-c">Persona<input id="bit-pers" type="search" placeholder="Nombre, usuario o correo"></label>
       <label class="bit-c bit-l">Buscar<input id="bit-txt" type="search" placeholder="Municipio, sede o texto"></label>
      </form>
     </div>
     <section class="bit-panel" aria-labelledby="bit-h2">
      <div class="bit-cab"><h2 id="bit-h2">Acciones por día</h2><span class="bit-sub" id="bit-sub"></span><span class="bit-esp"></span><button type="button" class="bit-btn" id="bit-limpiar" hidden>Quitar filtros</button></div>
      <div class="bit-hist-c"><div class="bit-hist" id="bit-hist"></div></div>
      <div class="bit-chips" id="bit-chips" role="group" aria-label="Tipos de acción"></div>
     </section>
     <section class="bit-panel" aria-labelledby="bit-h3">
      <div class="bit-cab"><h2 id="bit-h3">Línea de tiempo</h2><span class="bit-sub" id="bit-tot" role="status"></span></div>
      <div id="bit-linea"></div>
      <div class="bit-mas"><button type="button" class="bit-btn bit-pri" id="bit-mas" hidden>Cargar más</button></div>
     </section>
     <div class="bit-tip" id="bit-tip" hidden></div>
    </div>`;
    const F = BIT.f, c = BIT.cont;
    bitQ('#bit-filtros').addEventListener('submit', e => e.preventDefault());
    bitQQ('[data-p]').forEach(b => b.onclick = () => {
      F.p = b.dataset.p;
      if (F.p === 'rango' && !F.d) { F.h = bitHoy(); F.d = bitSuma(F.h, -29); bitQ('#bit-d').value = F.d; bitQ('#bit-h').value = F.h; }
      bitRecargar(true);
    });
    bitQ('#bit-d').onchange = e => { F.d = e.target.value; bitRecargar(true); };
    bitQ('#bit-h').onchange = e => { F.h = e.target.value; bitRecargar(true); };
    bitQ('#bit-cat').onchange = e => { F.cat = e.target.value; bitRecargar(true); };
    bitQ('#bit-res').onchange = e => { F.res = e.target.value; bitRecargar(true); };
    bitQ('#bit-pers').oninput = e => { F.pers = e.target.value.trim(); bitRecargar(); };
    bitQ('#bit-txt').oninput = e => { F.txt = e.target.value.trim(); bitRecargar(); };
    bitQ('#bit-limpiar').onclick = () => { Object.assign(F, { p: '30', d: '', h: '', cat: '', res: '', pers: '', txt: '' }); BIT.ver = null;
      ['#bit-pers', '#bit-txt'].forEach(s => bitQ(s).value = ''); bitQ('#bit-res').value = ''; bitCargar(false); };
    bitQ('#bit-mas').onclick = () => bitCargar(true);
    bitQ('#bit-csv').onclick = bitCSV;
    if (!c._bit) { c._bit = true; c.addEventListener('click', bitClic); }
    const h = bitQ('#bit-hist');
    h.addEventListener('mouseover', bitTip); h.addEventListener('focusin', bitTip);
    h.addEventListener('mouseout', () => { bitQ('#bit-tip').hidden = true; }); h.addEventListener('focusout', () => { bitQ('#bit-tip').hidden = true; });
    BIT.montado = true;
  }

  function bitClic(e) {
    if (e.target.closest('[data-reintentar]')) { bitCargar(false); return; }
    const k = e.target.closest('[data-kpi]'); if (k) { bitKpi(k.dataset.kpi); return; }
    const c = e.target.closest('[data-cat]');
    if (c) { BIT.f.cat = BIT.f.cat === c.dataset.cat ? '' : c.dataset.cat; bitRecargar(true); return; }
    const b = e.target.closest('[data-b]');
    if (b) { const [a, z] = b.dataset.b.split('|'); BIT.ver = BIT.ver && BIT.ver[0] === a && BIT.ver[1] === z ? null : [a, z]; bitCargar(false); return; }
    if (e.target.closest('[data-quitar]')) { BIT.ver = null; bitCargar(false); }
  }
  function bitKpi(k) {
    const F = BIT.f; Object.assign(F, { cat: '', res: '', pers: '', txt: '', p: '7' }); BIT.ver = null;
    if (k === 'hoy') F.p = 'hoy';
    if (k === 'ingresos') F.cat = 'INGRESOS';
    if (k === 'cambios') F.cat = 'PLAN,CORTES,AUTORIZACIONES,DONANTES,USUARIOS';
    if (k === 'descargas') F.cat = 'DESCARGAS';
    if (k === 'errores') F.res = 'ERROR';
    bitQ('#bit-pers').value = ''; bitQ('#bit-txt').value = ''; bitQ('#bit-res').value = F.res;
    bitCargar(false);
  }

  function bitPintar() {
    const r = BIT.r, F = BIT.f, k = r.kpi;
    const kp = [['hoy', 'Acciones hoy', k.hoy, 'calendario', 'Sobre toda la bitácora'], ['7', 'Últimos 7 días', k.siete, 'historia', 'Todas las acciones'],
      ['ingresos', 'Ingresos', k.ingresos, 'clave', 'Últimos 7 días'], ['cambios', 'Cambios hechos', k.cambios, 'lapiz', 'Plan, cortes, autorizaciones, donantes y usuarios · 7 días'],
      ['descargas', 'Descargas', k.descargas, 'descargar', 'Archivos y bitácora · 7 días'], ['errores', 'Acciones con error', k.errores, 'alerta', 'Lo que no se pudo hacer · 7 días']];
    bitQ('#bit-kpi').innerHTML = kp.map(([id, l, n, i, s]) => `<button type="button" class="bit-k${id === 'errores' && n ? ' bit-alerta' : ''}" data-kpi="${id}"><span class="bit-k-i" aria-hidden="true">${ic(i)}</span><span class="bit-k-n">${bitFmt(n)}</span><span class="bit-k-l">${l}</span><span class="bit-k-s">${s}</span></button>`).join('');
    bitQQ('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === F.p)));
    bitQ('#bit-rango').hidden = F.p !== 'rango';
    const ct = r.por_categoria, tot = Object.values(ct).reduce((a, x) => a + x, 0), sel = bitQ('#bit-cat');
    sel.innerHTML = '<option value="">Todos</option>' + r.categorias.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)} (${bitFmt(ct[c.id] || 0)})</option>`).join('') + (F.cat.includes(',') ? `<option value="${esc(F.cat)}">Cambios hechos</option>` : '');
    sel.value = F.cat;
    bitQ('#bit-limpiar').hidden = !(F.p !== '30' || F.cat || F.res || F.pers || F.txt || BIT.ver);
    bitQ('#bit-chips').innerHTML = r.categorias.map(c => { const m = bitMeta(c.id), on = F.cat === c.id;
      return `<button type="button" class="bit-chip" data-cat="${esc(c.id)}" aria-pressed="${on}" style="--c:${m.c}">${ic(m.i)}<span>${esc(c.nombre)}</span><b>${bitFmt(ct[c.id] || 0)}</b></button>`; }).join('')
      + (BIT.ver ? `<button type="button" class="bit-chip bit-on" data-quitar="ver">${esc(BIT.ver[0] === BIT.ver[1] ? bitDiaCorto(BIT.ver[0]) : bitDiaCorto(BIT.ver[0]) + ' a ' + bitDiaCorto(BIT.ver[1]))}<span aria-hidden="true">✕</span><span class="bit-oculto">Quitar este día</span></button>` : '');
    bitHist(); bitLinea();
    bitQ('#bit-sub').textContent = `${bitFmt(tot)} en el periodo · ${bitFmt(r.filas_hoja)} registros en total`;
    bitQ('#bit-tot').textContent = `${bitFmt(BIT.total)} ${BIT.total === 1 ? 'acción' : 'acciones'}${BIT.filas.length < BIT.total ? ` · se muestran ${bitFmt(BIT.filas.length)}` : ''}`;
    bitQ('#bit-mas').hidden = BIT.sig == null; bitQ('#bit-csv').disabled = !BIT.total;
  }

  function bitHist() {
    const r = BIT.r, pd = r.por_dia, [d0, h0] = bitRango(), hoy = bitHoy(), dias = Object.keys(pd).sort();
    let a = d0 || dias[0] || hoy, z = h0 || (dias.length ? dias[dias.length - 1] : hoy); if (z < a) z = a; if (a > hoy) a = hoy;
    const span = Math.round((new Date(z) - new Date(a)) / 864e5) + 1, modo = span <= 62 ? 'd' : span <= 400 ? 's' : 'm';
    const tramo = d => { if (modo === 'd') return [d, d];
      if (modo === 's') { const w = (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7, i = bitSuma(d, -w); return [i, bitSuma(i, 6)]; }
      const i = d.slice(0, 8) + '01', x = new Date(i + 'T00:00:00Z'); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return [i, x.toISOString().slice(0, 10)]; };
    const mapa = {}, cub = [];
    Object.keys(pd).forEach(d => { const [i, f] = tramo(d), kk = i + '|' + f; mapa[kk] = (mapa[kk] || 0) + pd[d]; });
    for (let d = a; d <= z;) { const [i, f] = tramo(d); cub.push([i, f, mapa[i + '|' + f] || 0]); d = bitSuma(f, 1); }
    const max = Math.max(1, ...cub.map(x => x[2])), paso = Math.max(1, Math.ceil(cub.length / 6)), suma = cub.reduce((s, x) => s + x[2], 0);
    const bello = m => { const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }, top = bello(max), ver = BIT.ver;
    const h = bitQ('#bit-hist'), unidad = { d: 'día', s: 'semana', m: 'mes' }[modo];
    h.setAttribute('role', 'group'); h.setAttribute('aria-label', `Acciones por ${unidad}: ${bitFmt(suma)} en total. Elija una barra para ver solo ese tramo.`);
    h.style.setProperty('--n', cub.length);
    h.innerHTML = `<div class="bit-y" aria-hidden="true"><span>${bitFmt(top)}</span><span>${bitFmt(top / 2)}</span><span>0</span></div><div class="bit-barras">` +
      cub.map(([i, f, n], q) => { const on = ver && ver[0] === i && ver[1] === f, etq = i === f ? bitDiaLargo(i) : `${bitDiaCorto(i)} a ${bitDiaCorto(f)}`;
        return `<button type="button" class="bit-b${on ? ' bit-on' : ''}${ver && !on ? ' bit-tenue' : ''}" data-b="${i}|${f}" data-n="${n}" data-t="${esc(etq)}" aria-pressed="${!!on}" aria-label="${esc(etq)}: ${n} acciones"><i style="height:${n ? Math.max(2, n / top * 100) : 0}%"></i><em aria-hidden="true">${q % paso === 0 ? bitDiaCorto(i) : ''}</em></button>`; }).join('') + '</div>';
    const c = bitQ('.bit-hist-c'); c.scrollLeft = c.scrollWidth;
  }
  function bitTip(e) {
    const b = e.target.closest('.bit-b'); if (!b) return;
    const t = bitQ('#bit-tip'), rb = b.getBoundingClientRect(), rp = bitQ('.bit').getBoundingClientRect(), n = +b.dataset.n;
    t.innerHTML = `<b>${esc(b.dataset.t)}</b><br>${bitFmt(n)} ${n === 1 ? 'acción' : 'acciones'}`; t.hidden = false;
    t.style.left = Math.min(Math.max(8, rb.left - rp.left + rb.width / 2 - t.offsetWidth / 2), rp.width - t.offsetWidth - 8) + 'px';
    t.style.top = (rb.top - rp.top - t.offsetHeight - 8) + 'px';
  }

  function bitQuien(x) {
    if (x.usuario === 'SISTEMA') return { t: 'Sistema (automático)', s: '' };
    return { t: x.nombre || x.usuario || 'Sin identificar', s: [x.nombre ? x.usuario : '', x.rol ? bitRol(x.rol) : ''].filter(Boolean).join(' · ') };
  }
  const bitRol = r => ({ ADMINISTRADOR: 'Administrador', VERIFICADOR: 'Verificador', CONSULTA: 'Consulta', RESPONSABLE_SEDE: 'Alcaldía' }[r] || r);
  const bitSobre = x => [x.municipio, x.dane_sede ? 'Sede ' + x.dane_sede : ''].filter(Boolean).join(' · ') || '—';
  function bitPares(x) {
    const d = x.detalle || {}, p = Object.keys(d).map(k => [BIT_CLAVE[k] || k, String(d[k])]);
    p.unshift(['Resultado', x.resultado === 'ERROR' ? 'Con error' : 'Sin problema']);
    p.push(['Fecha y hora', String(x.fecha).replace('T', ' ')]);
    return p;
  }
  function bitFila(x) {
    const m = bitMeta(x.categoria), q = bitQuien(x), err = x.resultado === 'ERROR';
    return `<details class="bit-f${err ? ' bit-falla' : ''}" style="--c:${m.c}"><summary>
      <time datetime="${esc(x.fecha)}">${bitHora(x.fecha)}</time>
      <span class="bit-acc"><span class="bit-ic" aria-hidden="true">${ic(m.i)}</span><span class="bit-at"><b>${esc(x.etiqueta)}</b><span class="bit-cat">${esc(m.n)}</span></span></span>
      <span class="bit-quien"><b>${esc(q.t)}</b>${q.s ? `<small>${esc(q.s)}</small>` : ''}</span>
      <span class="bit-sobre">${esc(bitSobre(x))}</span></summary>
      <div class="bit-res">${esc(x.resumen)}</div>
      <dl class="bit-det">${bitPares(x).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></details>`;
  }
  function bitLinea() {
    const lin = bitQ('#bit-linea');
    if (!BIT.filas.length) { lin.innerHTML = '<div class="bit-estado"><b>No hay acciones con estos filtros.</b><p>Pruebe otro periodo o quite algún filtro.</p></div>'; return; }
    let dia = '', html = '', n = 0; const cierra = () => { if (dia) html = html.replace('<!--N-->', bitFmt(n) + (n === 1 ? ' acción' : ' acciones')); };
    BIT.filas.forEach(x => { const d = x.fecha.slice(0, 10); if (d !== dia) { cierra(); dia = d; n = 0; html += `</div><div class="bit-dia"><h3><span>${bitDiaLargo(d)}</span><small><!--N--></small></h3>`; } n++; html += bitFila(x); });
    cierra(); lin.innerHTML = html.replace(/^<\/div>/, '') + '</div>';
  }

  /* CSV de lo filtrado: pide hasta el tope del servidor, y el servidor deja la constancia de la descarga. */
  async function bitCSV() {
    const b = bitQ('#bit-csv'); b.disabled = true; const txt = b.innerHTML; b.textContent = 'Preparando…';
    let r; try { r = await backend('bitacora', bitCuerpo({ exportar: true })); } catch (e) { r = { ok: false, error: 'No hay conexión con el servidor.' }; }
    b.innerHTML = txt; b.disabled = !BIT.total;
    if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo descargar.', 'error'); return; }
    const seguro = v => { v = String(v == null ? '' : v); return /^[\t\r]*[=+\-@]/.test(v) ? "'" + v : v; };
    const filas = r.filas.map(x => [x.fecha.slice(0, 10), x.fecha.slice(11, 19), bitMeta(x.categoria).n, x.etiqueta, x.nombre, x.usuario, bitRol(x.rol), x.municipio, x.dane_sede, x.resumen,
      x.resultado === 'ERROR' ? 'Con error' : 'Sin problema'].map(seguro));
    descargarCSV(`bitacora_reconstruccion_${bitHoy()}.csv`, ['Fecha', 'Hora', 'Tipo', 'Acción', 'Nombre', 'Usuario', 'Rol', 'Municipio', 'DANE sede', 'Resumen', 'Resultado'], filas);
    avisar(`Se descargaron ${bitFmt(r.filas.length)} acciones${r.truncado ? ` de ${bitFmt(r.total)} (tope del servidor: acote el periodo)` : ''}. La descarga quedó anotada en la bitácora.`, r.truncado ? 'info' : 'ok');
  }

  function pintarBitacoraSed(contenedor) {
    if (!contenedor) return;
    if (rol !== 'admin') { contenedor.innerHTML = '<div class="bit-estado bit-err" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
    BIT.cont = contenedor; BIT.ver = null;
    if (!BIT.montado || !contenedor.querySelector('.bit')) { BIT.montado = false; bitMontar(); }
    bitCargar(false);
  }
