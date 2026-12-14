/* app/js/cifras.js — «Cifras para oficios» (idea 9.5, 2026-12-09): se elige el municipio y sale el cuadro con su fecha de corte; las cifras
   se pueden guardar para que el siguiente oficio use las mismas. Script clásico: ámbito global compartido; prefijo cif / CIF_.
   Backend: cifrasOficio {token, municipio} → {ok, municipio, fecha_corte, cifras, guardadas[]}; guardarCifrasOficio {token, municipio, referencia}
   → {ok, guardada}; listaLlamadas (solo para llenar el selector). Estilos: css/seguimiento.css (.cif-). Entrada: pintarCifras(contenedor). */

  const CIF_FUENTE = 'Fuente: tabla del plan del aplicativo de reconstrucción de sedes, con lo reportado por las alcaldías en el corte indicado. Universo tomado de fctMaestra.';
  let cifRaiz = null, cifMunis = null, cifMuni = 'CALDAS', cifHoy = null, cifGuardadas = [], cifVer = 'hoy' /* 'hoy' o id de guardada */, cifNuevaId = '';

  const cifNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const cifNombre = s => s === 'CALDAS' ? 'Caldas' : String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y|La|Las|El)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
  const cifFechaCorta = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d); };
  const cifFechaHora = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(d).replace(' a las ', ', '); };
  const cifFmt = (v, t) => t === 'cop' ? cop(v) : cifNum(v);

  /* Las cifras como tablas: [{titulo, cols:[{id,t,tipo}], filas:[{sub} | {k, v:{id:n}}]}]. La misma estructura sirve para la pantalla, el Word y la impresión. */
  function cifTablas(c){
    const S = [{ id: 'sedes', t: 'Sedes', tipo: 'n' }], V = [{ id: 'v', t: 'Cifra', tipo: 'n' }];
    const f1 = (k, n, tipo) => ({ k, v: { v: n }, tipo });
    return [
      { titulo: 'Sedes, instituciones y matrícula', cols: V, filas: [f1('Sedes', c.sedes), f1('Instituciones educativas', c.instituciones), f1('Estudiantes matriculados', c.matricula)] },
      { titulo: 'Nivel de afectación', cols: [{ id: 'sedes', t: 'Sedes', tipo: 'n' }, { id: 'mat', t: 'Matrícula', tipo: 'n' }],
        filas: (c.niveles || []).map(x => ({ k: x.nivel, v: { sedes: x.sedes, mat: x.matricula } })) },
      { titulo: 'Intervención y estado de la obra', cols: S, filas: [{ sub: 'Intervención' },
        { k: 'Con intervención', v: { sedes: c.intervencion.si } }, { k: 'Sin intervención', v: { sedes: c.intervencion.no } }, { k: 'Sin respuesta de la alcaldía', v: { sedes: c.intervencion.sin_respuesta } },
        { sub: 'Estado de la obra (solo sedes con intervención)' }].concat(Object.keys(c.estado_obra || {}).map(k => ({ k, v: { sedes: c.estado_obra[k] } }))) },
      { titulo: 'Quién interviene', cols: S, filas: (c.quien || []).map(x => ({ k: x.quien, v: { sedes: x.sedes } })) },
      { titulo: 'Valor reportado', cols: V, filas: [{ k: 'Valor total reportado por las alcaldías', v: { v: c.valor.total }, tipo: 'cop' }, f1('Sedes con valor reportado', c.valor.sedes_con_valor)] },
      { titulo: 'Autorización para prestar el servicio', cols: S, filas: [{ k: 'Autorizadas', v: { sedes: c.autorizado.si } }, { k: 'No autorizadas', v: { sedes: c.autorizado.no } }] },
      { titulo: 'Modalidad de clase actual', cols: S, filas: (c.modalidad || []).map(x => ({ k: x.modalidad, v: { sedes: x.sedes } })) },
      { titulo: 'Plan de acción y clasificación', cols: S, filas: [{ sub: 'Plan de acción' }].concat((c.plan_accion || []).map(x => ({ k: x.plan, v: { sedes: x.sedes } })),
        [{ sub: 'Clasificación de la atención' }], (c.clasificacion || []).map(x => ({ k: x.clasificacion, v: { sedes: x.sedes } }))) },
      { titulo: 'De qué corte sale el dato', cols: S, filas: [{ k: 'Corte 1', v: { sedes: c.corte_dato.corte1 } }, { k: 'Corte 2', v: { sedes: c.corte_dato.corte2 } }, { k: 'Sin dato', v: { sedes: c.corte_dato.sin_dato } }] },
      { titulo: 'Certificados del corte 2', cols: [{ id: 'v', t: 'Municipios', tipo: 'n' }], filas: [f1('Con certificado cargado', c.corte2.municipios_cargados), f1('En el conjunto', c.corte2.municipios)] } ];
  }

  // Valor de una fila para una columna (con el tipo de la fila si lo trae).
  const cifValor = (f, col) => (f.v && f.v[col.id] != null ? cifFmt(f.v[col.id], f.tipo || col.tipo) : '—');

  /* ─── Selector, carga y dibujo ─── */
  const cifEncabezado = () => encabezado({ icono: 'tabla', titulo: 'Cifras para oficios', sub: 'Elija el municipio: sale el cuadro con su fecha de corte. Guárdelo para que el siguiente oficio use las mismas cifras.',
    acciones: '<button type="button" class="sg-btn sec" data-cif-otra>Actualizar</button>' });

  async function pintarCifras(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'cif';
    contenedor.replaceChildren(raiz);
    cifRaiz = raiz;
    raiz.addEventListener('click', cifClic);
    raiz.addEventListener('change', ev => { if (ev.target.id === 'cif-muni'){ cifMuni = ev.target.value; cifCargar(); } });
    raiz.addEventListener('submit', ev => { if (ev.target.id === 'cif-form'){ ev.preventDefault(); cifGuardar(); } });
    raiz.innerHTML = cifEncabezado() + '<p class="cif-carga" role="status">Cargando las cifras…</p>';
    if (!cifMunis){
      try { const r = await backend('listaLlamadas', { token: sesion.token }); if (r && r.ok) cifMunis = r.municipios.map(m => m.municipio).sort((a, b) => a.localeCompare(b, 'es')); } catch (e) { /* el selector queda sin municipios */ }
      if (!cifMunis) cifMunis = [];
    }
    if (raiz !== cifRaiz || !raiz.isConnected) return;
    cifCargar();
  }

  async function cifCargar(){
    const raiz = cifRaiz, muni = cifMuni;
    raiz.innerHTML = cifEncabezado() + cifSelector() + '<p class="cif-carga" role="status">Calculando las cifras…</p>';
    let r, error = '';
    try { r = await backend('cifrasOficio', { token: sesion.token, municipio: muni === 'CALDAS' ? '' : muni }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
    catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
    if (raiz !== cifRaiz || !raiz.isConnected || muni !== cifMuni) return;
    if (error){ raiz.querySelector('.cif-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron calcular las cifras</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-cif-otra>Reintentar</button></div>`; return; }
    cifHoy = r; cifGuardadas = r.guardadas || [];
    cifVer = cifGuardadas.length ? cifGuardadas[0].id : 'hoy';
    cifNuevaId = '';
    cifPintar();
  }

  const cifSelector = () => `<div class="cif-sel"><label class="sg-campo"><span>Municipio</span><select id="cif-muni">
    <option value="CALDAS"${cifMuni === 'CALDAS' ? ' selected' : ''}>Todo Caldas</option>${(cifMunis || []).map(m => `<option value="${esc(m)}"${m === cifMuni ? ' selected' : ''}>${esc(cifNombre(m))}</option>`).join('')}</select></label></div>`;

  // Las cifras a la vista: las de hoy o una guardada.
  function cifActual(){
    if (cifVer === 'hoy') return { cifras: cifHoy.cifras, fecha: cifHoy.fecha_corte, guardada: null };
    const g = cifGuardadas.find(x => x.id === cifVer);
    return g ? { cifras: g.cifras, fecha: g.fecha_corte, guardada: g } : { cifras: cifHoy.cifras, fecha: cifHoy.fecha_corte, guardada: null };
  }

  function cifPintar(){
    const M = cifNombre(cifMuni), act = cifActual(), g0 = cifGuardadas[0];
    const aviso = g0 ? `<div class="sg-aviso ambar cif-aviso" role="status"><p>El último oficio de <b>${esc(M)}</b> usó las cifras del <b>${esc(cifFechaCorta(g0.fecha_corte))}</b>${g0.referencia ? ` (${esc(g0.referencia)})` : ''}. Úselas otra vez para que cuadren.</p>
      <div class="cif-acc"><button type="button" class="sg-btn ${act.guardada && act.guardada.id === g0.id ? 'prim' : 'sec'}" data-cif-ver="${esc(g0.id)}" aria-pressed="${!!act.guardada && act.guardada.id === g0.id}">Usar esas cifras</button>
      <button type="button" class="sg-btn ${act.guardada ? 'sec' : 'prim'}" data-cif-ver="hoy" aria-pressed="${!act.guardada}">Calcular con los datos de hoy</button></div></div>` : '';
    const nueva = cifNuevaId && act.guardada && act.guardada.id === cifNuevaId
      ? `<div class="sg-aviso ok cif-aviso" role="status"><p>Cifras guardadas. El servidor las calculó con fecha de corte <b>${esc(cifFechaHora(act.guardada.fecha_corte))}</b>${act.guardada.referencia ? ', referencia «' + esc(act.guardada.referencia) + '»' : ''}, por ${esc(act.guardada.por || '—')}. Es lo que está a la vista.</p></div>` : '';
    const comparar = act.guardada ? cifHoy.cifras : null;
    const lista = cifGuardadas.length ? `<section class="sg-ficha cif-lista" aria-labelledby="cif-lh"><h2 id="cif-lh">Cifras guardadas de ${esc(M)}</h2><ul>${cifGuardadas.map(x =>
      `<li><button type="button" class="cif-it" data-cif-ver="${esc(x.id)}" aria-pressed="${!!act.guardada && act.guardada.id === x.id}"><b>${esc(cifFechaHora(x.fecha_corte))}</b><span>${x.referencia ? esc(x.referencia) : 'Sin referencia'}</span><small>${esc(x.por || '—')}</small></button></li>`).join('')}</ul></section>` : '';
    // 2026-12-13: solo Administrador y Verificador guardan (el servidor lo exige); Consulta solo ve.
    const puedeGuardar = sesion && (sesion.rolBackend === 'ADMINISTRADOR' || sesion.rolBackend === 'VERIFICADOR');
    const guardar = !act.guardada && puedeGuardar ? `<form id="cif-form" class="cif-guardar" autocomplete="off"><label class="sg-campo"><span>Oficio o referencia (opcional) <em class="cif-cuenta" id="cif-cuenta">0 de 120</em></span>
      <input id="cif-ref" name="referencia" type="text" maxlength="120" placeholder="Por ejemplo: Oficio 2026-EE-000000"></label><button type="submit" class="sg-btn prim">Guardar estas cifras</button></form>` : '';
    cifRaiz.innerHTML = cifEncabezado() + cifSelector() + aviso + nueva + `<section class="sg-ficha cif-cuadro" aria-labelledby="cif-t">
      <div class="cif-cab"><div><h2 id="cif-t">Cifras de ${esc(M)} · fecha de corte: ${esc(cifFechaHora(act.fecha))}</h2><p class="cif-uni">${esc(act.cifras.universo)}</p>
        ${comparar ? `<p class="cif-uni">La columna «Hoy» usa los datos del ${esc(cifFechaHora(cifHoy.fecha_corte))}; lo que cambió lleva la marca «Cambió».</p>` : ''}</div>
        <div class="cif-acc"><button type="button" class="sg-btn sec" data-cif-word>${ic('documento')}Copiar para Word</button><button type="button" class="sg-btn sec" data-cif-imprimir>Imprimir</button></div></div>
      <div class="vd cif-vd" aria-label="Cifras principales"><div class="vd-kpi"><div class="vd-k"><span class="vd-k-n">${cifFmt(act.cifras.sedes, 'n')}</span><span class="vd-k-l">Sedes</span></div><div class="vd-k"><span class="vd-k-n">${cifFmt(act.cifras.instituciones, 'n')}</span><span class="vd-k-l">Instituciones educativas</span></div><div class="vd-k"><span class="vd-k-n">${cifFmt(act.cifras.matricula, 'n')}</span><span class="vd-k-l">Estudiantes matriculados</span></div><div class="vd-k"><span class="vd-k-n cif-plata">${cifFmt(act.cifras.valor.total, 'cop')}</span><span class="vd-k-l">Valor reportado por las alcaldías</span></div></div></div>
      ${cifHtmlPantalla(act.cifras, comparar)}
      <p class="cif-fuente">${esc(CIF_FUENTE)}</p></section>${guardar}${lista}`;
    const ref = document.getElementById('cif-ref'); if (ref) ref.addEventListener('input', () => { document.getElementById('cif-cuenta').textContent = `${ref.value.length} de 120`; });
  }

  // Compara una fila con la de «Hoy» (por rótulo y por columna).
  function cifHtmlPantalla(c, hoy){
    const T = cifTablas(c), H = hoy ? cifTablas(hoy) : null;
    return T.map((t, i) => {
      const th = H ? H[i] : null, filasHoy = th ? Object.fromEntries(th.filas.filter(f => f.k != null).map(f => [f.k, f])) : {};
      const rotulosActual = new Set(t.filas.filter(f => f.k != null).map(f => f.k));
      const extra = th ? th.filas.filter(f => f.k != null && !rotulosActual.has(f.k)) : [];
      const vacia = !t.filas.length && !extra.length;
      const ncol = t.cols.length * (th ? 2 : 1) + 1;
      const enc = `<tr><th scope="col">Concepto</th>${t.cols.map(x => `<th scope="col" class="num">${esc(x.t)}</th>`).join('')}${th ? t.cols.map(x => `<th scope="col" class="num cif-hoy">${t.cols.length > 1 ? 'Hoy: ' + esc(x.t) : 'Hoy'}</th>`).join('') : ''}</tr>`;
      const fila = (f, soloHoy) => {
        if (f.sub) return `<tr class="cif-sub"><th colspan="${ncol}" scope="colgroup">${esc(f.sub)}</th></tr>`;
        const h = filasHoy[f.k];
        const celdas = t.cols.map(x => `<td class="num">${soloHoy ? '—' : cifValor(f, x)}</td>`).join('');
        const hoyC = th ? t.cols.map(x => { const a = soloHoy ? undefined : (f.v || {})[x.id], b = h && h.v ? h.v[x.id] : undefined, cambio = Number(a || 0) !== Number(b || 0);
          return `<td class="num cif-hoy${cambio ? ' cif-cambio' : ''}">${h ? cifValor(h, x) : '—'}${cambio ? ' <span class="sg-etiqueta ambar">Cambió</span>' : ''}</td>`; }).join('') : '';
        return `<tr><th scope="row">${esc(f.k)}</th>${celdas}${hoyC}</tr>`;
      };
      return `<div class="cif-t"><h3>${esc(t.titulo)}</h3><div class="sg-tabla"><table class="sg-hoja cif-hoja"><thead>${enc}</thead><tbody>${vacia ? `<tr><td colspan="${ncol}" class="sg-tenue">Sin datos.</td></tr>`
        : t.filas.map(f => fila(f, false)).join('') + extra.map(f => fila(f, true)).join('')}</tbody></table></div></div>`;
    }).join('');
  }

  /* Texto y tabla HTML del cuadro tal como está a la vista (solo la columna de la fecha de corte elegida). */
  function cifDocumento(act){
    const M = cifNombre(cifMuni), titulo = `Cifras de ${M} · fecha de corte: ${cifFechaHora(act.fecha)}`, T = cifTablas(act.cifras);
    let html = `<h3>${esc(titulo)}</h3><p>${esc(act.cifras.universo)}</p>`, txt = titulo + '\n' + act.cifras.universo + '\n';
    T.forEach(t => {
      html += `<p><b>${esc(t.titulo)}</b></p><table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse"><tr><th align="left">Concepto</th>${t.cols.map(x => `<th align="right">${esc(x.t)}</th>`).join('')}</tr>`;
      txt += '\n' + t.titulo + '\n';
      t.filas.forEach(f => {
        if (f.sub){ html += `<tr><td colspan="${t.cols.length + 1}"><i>${esc(f.sub)}</i></td></tr>`; txt += f.sub + '\n'; return; }
        html += `<tr><td>${esc(f.k)}</td>${t.cols.map(x => `<td align="right">${esc(cifValor(f, x))}</td>`).join('')}</tr>`;
        txt += [f.k].concat(t.cols.map(x => cifValor(f, x))).join('\t') + '\n';
      });
      html += '</table>';
    });
    html += `<p><small>${esc(CIF_FUENTE)}</small></p>`; txt += '\n' + CIF_FUENTE + '\n';
    return { html, txt };
  }

  async function cifCopiarWord(){
    const d = cifDocumento(cifActual());
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write){
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([d.html], { type: 'text/html' }), 'text/plain': new Blob([d.txt], { type: 'text/plain' }) })]);
      } else await navigator.clipboard.writeText(d.txt);
      avisar('Cuadro copiado. Péguelo en Word.', 'ok');
    } catch (e) {
      try { await navigator.clipboard.writeText(d.txt); avisar('Se copió como texto con tabuladores (el navegador no dejó copiar la tabla).', 'info'); }
      catch (x) { avisar('No se pudo copiar. Use «Imprimir» y guarde como PDF.', 'error'); }
    }
  }

  // Imprime solo el cuadro, en un marco oculto: así no se imprime el menú ni la cabecera.
  function cifImprimir(){
    const d = cifDocumento(cifActual()), f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    f.srcdoc = `<!doctype html><html lang="es"><meta charset="utf-8"><title>Cifras para oficio</title><style>body{font:12pt/1.4 Arial,sans-serif;color:#000;margin:16mm}table{width:100%;margin-bottom:10pt;page-break-inside:avoid}td,th{font-size:11pt}</style><body>${d.html}</body></html>`;
    f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { avisar('No se pudo abrir la impresión.', 'error'); } setTimeout(() => f.remove(), 60000); };
    document.body.appendChild(f);
  }

  async function cifGuardar(){
    const form = document.getElementById('cif-form'), btn = form.querySelector('[type=submit]'), ref = form.elements.referencia.value, soltar = ocupar(btn, 'Guardando…');
    let r;
    try { r = await backend('guardarCifrasOficio', { token: sesion.token, municipio: cifMuni === 'CALDAS' ? '' : cifMuni, referencia: ref }); }
    catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
    soltar();
    if (!cifRaiz || !cifRaiz.isConnected) return;
    if (!r || !r.ok){ avisar((r && r.error) || 'No se pudieron guardar las cifras.', 'error'); return; }
    cifGuardadas = [r.guardada].concat(cifGuardadas).slice(0, 10);
    cifVer = r.guardada.id; cifNuevaId = r.guardada.id;
    avisar('Cifras guardadas.', 'ok');
    cifPintar();
    const t = document.getElementById('cif-t'); if (t){ t.tabIndex = -1; t.focus(); }
  }

  function cifClic(ev){
    const t = ev.target; let x;
    if (t.closest('[data-cif-otra]')) pintarCifras(cifRaiz.parentElement);
    else if ((x = t.closest('[data-cif-ver]'))){ cifVer = x.dataset.cifVer; cifNuevaId = ''; cifPintar(); }
    else if (t.closest('[data-cif-word]')) cifCopiarWord();
    else if (t.closest('[data-cif-imprimir]')) cifImprimir();
  }
