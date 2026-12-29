/* app/js/avance2.js — Avance del corte 2 por municipio, para la Secretaría (plan §5.2; distribución del SIGE desde 2026-12-02).
   Script clásico: comparte el ámbito global. Nombres propios con prefijo av2 / AV2_. Estilos: css/sed.css (.a2-).
   Entradas públicas: pintarAvanceCorte2(contenedor) y av2Ventana(municipio) (la usa también inicio_sed.js).
   Backend: avanceCorte2, descargarCertificado2 ({token, municipio}). El municipio se abre en una ventana, en solo lectura, con
   pintarCorte2(elemento, {municipio}) de corte2.js. Usa de otros archivos: encabezado, ventana, menuConteo, ic (marco.js), esc, hace, avisar, ocupar, backend, sesion. */

  // Etapas en el orden de la ruta. La desactualizada es un paso atrás de «Falta firmar».
  const AV2_PASOS = [
    { p: 'sin', etapa: 'sin_empezar', titulo: 'Sin empezar' },
    { p: 'res', etapa: 'respondiendo', titulo: 'Respondiendo' },
    { p: 'pdf', etapa: 'falta_cargar', titulo: 'Falta firmar' },
    { p: 'des', etapa: 'desactualizada', titulo: 'Desactualizada' },
    { p: 'car', etapa: 'cargada', titulo: 'Cargada' } ];

  let av2Raiz = null, av2Datos = null, av2Reloj = null;
  let av2Filtro = 'todos', av2Busca = ''; // inicio_sed.js pone av2Filtro antes de entrar

  const av2Num = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const av2Nombre = s => String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
  const av2Fecha = f => { const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const av2Paso = m => AV2_PASOS.find(p => p.etapa === m.etapa) || AV2_PASOS[0];
  const av2Etiqueta = m => { const p = av2Paso(m); return `<span class="sg-etiqueta a2-et ${p.p}">${p.titulo}</span>`; };

  async function pintarAvanceCorte2(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'a2';
    contenedor.replaceChildren(raiz);
    av2Raiz = raiz; av2Busca = '';
    raiz.addEventListener('click', av2Clic);
    raiz.addEventListener('input', ev => { if (ev.target.id === 'a2-busca'){ av2Busca = ev.target.value; av2Filas(); } });
    raiz.innerHTML = av2Encabezado() + '<p class="a2-carga" role="status">Cargando el avance del corte 2…</p>';
    let r = null, error = '';
    try { r = await backend('avanceCorte2', { token: sesion.token }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
    catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
    if (raiz !== av2Raiz || !raiz.isConnected) return;
    if (error){
      raiz.querySelector('.a2-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo cargar el avance</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-av2-otra>Reintentar</button></div>`;
      return;
    }
    av2Datos = r;
    av2Pintar();
    clearInterval(av2Reloj);
    av2Reloj = setInterval(() => {
      if (!av2Raiz || !av2Raiz.isConnected){ clearInterval(av2Reloj); return; }
      const c = document.getElementById('a2-plazo'); if (c) c.innerHTML = av2Plazo();
    }, 60 * 1000);
  }

  const av2Encabezado = () => encabezado({ icono: 'avance', titulo: 'Avance por municipio', sub: 'Certificación de las alcaldías. Abra un municipio para ver sus respuestas.',
    acciones: '<button type="button" class="sg-btn sec" data-av2-otra>Actualizar</button>' });

  function av2Plazo(){
    const cierre = new Date(av2Datos.cierre), ms = cierre - Date.now();
    if (isNaN(cierre)) return '<span class="vd-k-n">—</span><span class="vd-k-l">sin fecha de cierre</span>';
    const fecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(cierre);
    if (ms <= 0) return `<span class="vd-k-n">Cerrado</span><span class="vd-k-l">el ${esc(fecha)}</span>`;
    const dias = Math.floor(ms / 864e5), horas = Math.floor(ms % 864e5 / 36e5);
    return `<span class="vd-k-n">${dias >= 1 ? `${dias} ${dias === 1 ? 'día' : 'días'}` : `${horas} h`}</span><span class="vd-k-l">para el cierre</span><span class="vd-k-s">${esc(fecha)}</span>`;
  }

  // Las del Top 140 (2026-12-18) y las sin afectación (2026-12-28) no las responde la alcaldía: no cuentan como trabajo suyo ni como respondidas.
  const av2Top = m => Number(m.top140) || 0, av2Sa = m => Number(m.sin_afect) || 0, av2ACargo = m => Math.max(0, m.sedes - av2Top(m) - av2Sa(m)), av2Hechas = m => Math.max(0, Math.min(av2ACargo(m), m.respondidas - av2Top(m) - av2Sa(m)));
  const av2Total = (ms, f) => ms.reduce((a, m) => a + (Number(f(m)) || 0), 0);
  const av2TopNota = ms => { const t = av2Total(ms, av2Top), x = av2Total(ms, av2Sa), l = [t ? `${t === 1 ? 'la' : 'las ' + av2Num(t)} de Prioridad 1` : '', x ? `${x === 1 ? 'la' : 'las ' + av2Num(x)} sin afectación` : ''].filter(Boolean); return l.length ? `sin contar ${l.join(' ni ')}` : 'oficiales activas, sin Manizales'; };

  function av2Pintar(){
    const ms = av2Datos.municipios, suma = k => ms.reduce((a, m) => a + (Number(m[k]) || 0), 0);
    const cuenta = p => ms.filter(m => av2Paso(m).p === p).length, car = cuenta('car');
    menuConteo('avance2', `${car} de ${ms.length}`);
    if (!ms.length){ av2Raiz.innerHTML = av2Encabezado() + '<div class="sg-vacio"><b>Todavía no hay municipios en el corte 2</b>Cuando se importe la tabla del plan, aparecerán aquí.</div>'; return; }
    if (av2Filtro !== 'todos' && !cuenta(av2Filtro)) av2Filtro = 'todos';
    // Porcentaje sobre el total del departamento (2026-12-28). Si falta aunque sea uno, no redondea a 100 %.
    const cifra = (n, de, t, s) => { const p = !de ? 0 : n >= de ? 100 : Math.min(99, Math.round(100 * n / de));
      return `<div class="vd-k"><span class="vd-k-n">${av2Num(n)}<small> de ${av2Num(de)}</small></span><span class="vd-k-l">${t}</span>
        <span class="a2-pct"><span class="vd-barra" aria-hidden="true"><i style="width:${p}%"></i></span><b>${p}&nbsp;%</b></span><span class="vd-k-s">${s}</span></div>`; };
    const chip = (p, t, n) => `<button type="button" class="sg-chip" data-av2-f="${p}" aria-pressed="${av2Filtro === p}">${p === 'todos' ? '' : `<i class="a2-punto ${p}"></i>`}${t} <span class="c">${n}</span></button>`;
    av2Raiz.innerHTML = av2Encabezado() + `<div class="vd a2-vd"><div class="vd-kpi">
        ${cifra(car, ms.length, 'municipios certificaron', 'con el PDF firmado cargado')}
        ${cifra(av2Total(ms, av2Hechas), av2Total(ms, av2ACargo), 'sedes respondidas', av2TopNota(ms))}
        ${cifra(suma('rectores_confirmados'), suma('instituciones'), 'rectores confirmados', 'uno por institución educativa')}
        <div class="vd-k" id="a2-plazo">${av2Plazo()}</div></div></div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar por etapa">${chip('todos', 'Todos', ms.length)}${AV2_PASOS.map(p => { const n = cuenta(p.p); return n ? chip(p.p, p.titulo, n) : ''; }).join('')}</div>
        <input type="search" id="a2-busca" placeholder="Buscar municipio o alcalde" aria-label="Buscar municipio o alcalde" value="${esc(av2Busca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja"><thead><tr><th>Municipio</th><th>Etapa</th><th>Sedes respondidas</th><th>Rectores</th><th>Invirtió la alcaldía</th><th>Costo estimado total</th><th>Última respuesta</th><th>Certificado</th></tr></thead><tbody id="a2-filas"></tbody></table></div>
      <p class="a2-nota" id="a2-nota" role="status"></p>`;
    av2Filas();
  }

  function av2Filas(){
    const q = normalizar(av2Busca), ms = av2Datos.municipios;
    const ver = ms.filter(m => (av2Filtro === 'todos' || av2Paso(m).p === av2Filtro) && (!q || normalizar(m.municipio + ' ' + (m.alcalde || '')).includes(q)));
    document.getElementById('a2-filas').innerHTML = ver.map(m => {
      const N = av2ACargo(m), r = av2Hechas(m), top = av2Top(m), pct = N ? Math.round(100 * r / N) : 0;
      return `<tr class="click" data-m="${esc(m.municipio)}"><td><button type="button" class="a2-nom" aria-label="Abrir ${esc(av2Nombre(m.municipio))}">${esc(av2Nombre(m.municipio))}</button><small>${esc(m.alcalde ? av2Nombre(m.alcalde) : 'Sin alcalde registrado')}</small></td>
        <td>${av2Etiqueta(m)}</td>
        <td><span class="a2-av"><span class="a2-b" aria-hidden="true"><i class="${av2Paso(m).p}" style="width:${pct}%"></i></span>${r} de ${N}<em> sedes</em></span>${top || av2Sa(m) ? `<small class="a2-top">Aparte: ${[top ? `${top} de Prioridad 1` : '', av2Sa(m) ? `${av2Sa(m)} sin afectación` : ''].filter(Boolean).join(' y ')}</small>` : ''}</td>
        <td class="a2-rec">${m.rectores_confirmados} de ${m.instituciones}<em> rectores</em></td><td class="a2-val">${m.valor_invertido != null ? '$ ' + av2Num(m.valor_invertido) : '<span class="sg-tenue">—</span>'}</td><td class="a2-val">${m.valor_estimado ? '$ ' + av2Num(m.valor_estimado) : '<span class="sg-tenue">—</span>'}</td><td class="a2-ult">${m.ultima_respuesta ? esc(hace(m.ultima_respuesta)) : '<span class="sg-tenue">—</span>'}</td>
        <td class="a2-cert">${m.certificado ? `<button type="button" class="sg-btn sec mini" data-desc="${esc(m.municipio)}" aria-label="Descargar el PDF firmado de ${esc(av2Nombre(m.municipio))}, cargado el ${esc(av2Fecha(m.certificado.fecha))}">${ic('descargar')}PDF</button>` : '<span class="sg-tenue">—</span>'}</td></tr>`;
    }).join('') || '<tr class="a2-nada"><td colspan="8">Ningún municipio coincide con la búsqueda.</td></tr>';
    document.getElementById('a2-nota').textContent = ver.length === ms.length ? `${ms.length} municipios del departamento, sin Manizales.` : `${ver.length} de ${ms.length} municipios.`;
  }

  /* El municipio en una ventana, en solo lectura. */
  function av2Ventana(muni){
    const V = ventana({ titulo: av2Nombre(muni), sub: 'Certificación por el sismo del 10 de agosto de 2026, en solo lectura', ancho: 1080, html: '<div class="a2-det"></div>' });
    V.el.classList.add('a2-vt');
    pintarCorte2(V.cuerpo.firstElementChild, { municipio: muni });
    return V;
  }

  async function av2Descargar(muni, btn){
    const soltar = ocupar(btn, 'Descargando…');
    try {
      const r = await backend('descargarCertificado2', { token: sesion.token, municipio: muni });
      if (!r.ok){ avisar(r.error || 'No se pudo descargar la certificación.', 'error'); return; }
      const bin = atob(r.contenido_b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.download = r.nombre || 'certificacion_corte2.pdf';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); }
  }

  function av2Clic(ev){
    const t = ev.target, d = t.closest('[data-desc]'), f = t.closest('[data-av2-f]'), fila = t.closest('tr[data-m]');
    if (d) av2Descargar(d.dataset.desc, d);
    else if (t.closest('[data-av2-otra]')) pintarAvanceCorte2(av2Raiz.parentElement);
    else if (f){
      av2Filtro = f.dataset.av2F;
      av2Raiz.querySelectorAll('[data-av2-f]').forEach(b => b.setAttribute('aria-pressed', b === f));
      av2Filas();
    } else if (fila) av2Ventana(fila.dataset.m);
  }
