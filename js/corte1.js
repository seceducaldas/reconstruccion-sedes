/* app/js/corte1.js — «Primer corte»: lo que se recogió en la certificación de alcaldes (plan 2026-11-30, §5.2).
   Script clásico: solo declaraciones. Pública: pintarCorte1(contenedor). Para todos los roles; solo lectura.
   Backend: resumenCorte1 y, para el alcalde, descargarCertificado {token, id_certificacion} → {nombre, contenido_base64}. */

  let cor1Gen = 0;
  const COR1_ORDEN_ESTADO = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];

  function cor1Fecha(s){
    if (!s) return '';
    let t = String(s);
    if (/^\d{4}-\d\d-\d\d$/.test(t)) t += 'T12:00:00-05:00';
    const d = new Date(t);
    if (isNaN(d)) return '';
    return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d);
  }
  const cor1Num = n => new Intl.NumberFormat('es-CO').format(Number(n) || 0);
  const cor1Pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : 0;
  const cor1Pct1 = (a, b) => String(cor1Pct(a, b)).replace('.', ',') + ' %';

  function cor1Barras(lista, base){
    if (!lista.length) return '<p class="c1-nota">Sin datos.</p>';
    const max = Math.max(...lista.map(x => x.sedes), 1);
    return `<ul class="c1-barras">` + lista.map(x =>
      `<li><span class="et">${esc(x.valor)}</span>` +
      `<span class="pista" aria-hidden="true"><i style="width:${Math.round(x.sedes * 100 / max)}%"></i></span>` +
      `<span class="num">${cor1Num(x.sedes)} · ${cor1Pct1(x.sedes, base)}</span></li>`).join('') + '</ul>';
  }

  function cor1SiNo(v){
    return v === 'Sí' ? '<span class="sg-etiqueta ok">Con intervención</span>' : v === 'No' ? '<span class="sg-etiqueta gris">Sin intervención</span>' : '<span class="sg-etiqueta no">Sin responder</span>';
  }

  async function cor1Descargar(propio, btn){
    const cert = propio && propio.certificacion;
    const soltar = ocupar(btn, 'Descargando…');
    try {
      const r = await backend('descargarCertificado', { token: sesion && sesion.token, id_certificacion: cert && cert.id_certificacion, municipio: propio && propio.municipio });
      if (!r || !r.ok){ avisar((r && r.error) || 'No se pudo descargar el PDF.', 'error'); return; }
      const b64 = r.contenido_base64 || r.contenido_b64;
      if (!b64){ avisar('El servidor no devolvió el archivo.', 'error'); return; }
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = r.nombre || (cert && cert.archivo_nombre) || 'certificacion.pdf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      avisar((err && err.message) || 'No se pudo contactar el servidor.', 'error');
    } finally {
      soltar();
    }
  }

  const cor1Sin = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const cor1Dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
  // Detalle de una sede (alcalde) o de un municipio (Secretaría), en ventana.
  function cor1VerSede(s, propio){
    const si = s.tiene_intervencion === 'Sí';
    ventana({ titulo: s.sede, sub: `${s.institucion} · DANE ${s.dane_sede}`, ancho: 620, html: `<dl class="c1-dl">${cor1Dato('¿Intervención terminada o en proceso?', cor1SiNo(s.tiene_intervencion))}
      ${si ? cor1Dato('Quién interviene', esc(s.quien_interviene || '—') + (s.nombre_quien_interviene ? ' (' + esc(s.nombre_quien_interviene) + ')' : '')) + cor1Dato('Estado de la obra', esc(s.estado_obra || '—')) : ''}</dl>
      <p class="c1-nota">Respuesta de la alcaldía de ${esc(c2Cap(propio.municipio))} en el primer corte. Ya no se puede cambiar.</p>` });
  }
  function cor1VerMunicipio(m){
    const sin = Math.max(0, (m.sedes || 0) - (m.con_intervencion || 0) - (m.sin_intervencion || 0)), puede = ROLES[rol] && ROLES[rol].ve.includes('confirmaciones');
    const v = ventana({ titulo: c2Cap(m.municipio), sub: m.fecha_certificacion ? `Certificó el ${cor1Fecha(m.fecha_certificacion)}` : 'Sin certificar', ancho: 620,
      html: `<dl class="c1-dl">${cor1Dato('Sedes', cor1Num(m.sedes))}${cor1Dato('Con intervención', `${cor1Num(m.con_intervencion)} (${cor1Pct1(m.con_intervencion, m.sedes)})`)}${cor1Dato('Sin intervención', cor1Num(m.sin_intervencion))}${sin ? cor1Dato('Sin responder', cor1Num(sin)) : ''}</dl>`,
      pie: puede ? '<span class="flex"></span><button type="button" class="sg-btn prim" data-conf>Ver municipios y certificados</button>' : '' });
    if (puede) v.pie.querySelector('[data-conf]').addEventListener('click', () => { v.cerrar(true); irA('confirmaciones'); });
  }

  async function pintarCorte1(contenedor){
    const gen = ++cor1Gen, cab = (sub, acc) => encabezado({ icono: 'historia', titulo: 'Primer corte · Certificación de alcaldes', sub, acciones: acc });
    contenedor.innerHTML = `<div class="c1-raiz">${cab('')}<div class="ia-esq" role="status" aria-label="Cargando"></div></div>`;
    let r;
    try { r = await backend('resumenCorte1', { token: sesion && sesion.token }); }
    catch (err) { r = { ok: false, error: (err && err.message) || 'No se pudo contactar el servidor.' }; }
    if (gen !== cor1Gen) return;
    if (!r || !r.ok){
      contenedor.innerHTML = `<div class="c1-raiz">${cab('')}<div class="sg-aviso no" role="alert"><b>No se pudo traer el primer corte.</b> ${esc((r && r.error) || 'Error desconocido.')}</div>
        <p><button type="button" class="sg-btn sec" data-reintentar="1">Intentar de nuevo</button></p></div>`;
      contenedor.querySelector('[data-reintentar]').addEventListener('click', () => pintarCorte1(contenedor));
      return;
    }

    const c = r.corte || {}, t = r.totales || {}, propio = r.propio || null, cert = propio && propio.certificacion;
    const desde = cor1Fecha(c.desde), hasta = cor1Fecha(c.hasta);
    const nMuni = c.municipios || (r.municipios || []).length, nSedes = c.sedes || t.sedes || 0, base = t.con_intervencion || 0;
    const totalSedes = (t.con_intervencion || 0) + (t.sin_intervencion || 0) + (t.sin_responder || 0);
    const seg = (n, color) => n ? `<i style="width:${cor1Pct(n, totalSedes)}%;background:${color}"></i>` : '';
    const estados = (r.por_estado || []).slice().sort((a, b) => {
      const ia = COR1_ORDEN_ESTADO.indexOf(a.valor), ib = COR1_ORDEN_ESTADO.indexOf(b.valor);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b.sedes - a.sedes;
    });
    const quien = (r.por_quien || []).slice().sort((a, b) => b.sedes - a.sedes);
    const muns = (r.municipios || []).slice().sort((a, b) => String(a.municipio).localeCompare(String(b.municipio), 'es'));
    const sedes = propio ? propio.sedes || [] : [];

    // Fase 4.2: qué se preguntó, los resultados y los certificados en una sola pantalla, sin plegables.
    const filas = propio
      ? sedes.map((s, i) => [cor1Sin(s.sede + ' ' + s.institucion + ' ' + s.dane_sede), `<button type="button" class="c1-fila" data-i="${i}"><b>${esc(s.sede)}</b><span>${s.tiene_intervencion === 'Sí' ? esc([s.estado_obra, s.quien_interviene].filter(Boolean).join(' · ')) : esc(s.institucion)}</span>${cor1SiNo(s.tiene_intervencion)}</button>`])
      : muns.map((m, i) => [cor1Sin(m.municipio + ' ' + ((m.certificacion && m.certificacion.codigo_verificacion) || '')), `<div class="c1-cert"><button type="button" class="c1-fila" data-i="${i}"><b>${esc(c2Cap(m.municipio))}</b><span>${cor1Num(m.con_intervencion)} de ${cor1Num(m.sedes)} sedes con intervención${m.certificacion ? ' · código ' + esc(m.certificacion.codigo_verificacion || '—') : ''}</span><span class="sg-etiqueta ${m.fecha_certificacion ? 'ok' : 'no'}">${m.fecha_certificacion ? 'Certificó el ' + esc(cor1Fecha(m.fecha_certificacion).replace(/ de \d{4}$/, '')) : 'Sin certificar'}</span></button>${m.certificacion ? `<button type="button" class="sg-btn sec c1-pdf" data-pdf="${i}" aria-label="Descargar el PDF que cargó ${esc(c2Cap(m.municipio))}">${ic('descargar')}PDF</button>` : '<span class="c1-pdf-no" aria-hidden="true"></span>'}</div>`]);

    const depto = `<div class="c1-graf"><h3>¿Hay una intervención en la sede?</h3>
        <div class="c1-apilada" role="img" aria-label="Con intervención ${cor1Num(t.con_intervencion)}, sin intervención ${cor1Num(t.sin_intervencion)}, sin responder ${cor1Num(t.sin_responder)}">
          ${seg(t.con_intervencion, '#1E6B45')}${seg(t.sin_intervencion, '#AEB8C2')}${seg(t.sin_responder, '#F4B6C2')}</div>
        <ul class="c1-leyenda"><li style="--sw:#1E6B45">Sí: ${cor1Num(t.con_intervencion)} (${cor1Pct1(t.con_intervencion, totalSedes)})</li>
          <li style="--sw:#AEB8C2">No: ${cor1Num(t.sin_intervencion)} (${cor1Pct1(t.sin_intervencion, totalSedes)})</li>
          ${t.sin_responder ? `<li style="--sw:#F4B6C2">Sin responder: ${cor1Num(t.sin_responder)} (${cor1Pct1(t.sin_responder, totalSedes)})</li>` : ''}</ul></div>
      <div class="c1-grafs"><div class="c1-graf"><h3>Quién interviene</h3>${cor1Barras(quien, base)}</div>
      <div class="c1-graf"><h3>Estado de la obra</h3>${cor1Barras(estados, base)}</div></div>
      <p class="c1-nota">La primera gráfica usa las ${cor1Num(totalSedes)} sedes del universo; las otras dos, las ${cor1Num(base)} sedes con intervención.</p>`;
    const hizo = `<p>${desde && hasta ? `Entre el <b>${esc(desde)}</b> y el <b>${esc(hasta)}</b>, ` : ''}las alcaldías revisaron las sedes educativas oficiales de su municipio y respondieron
        cuatro preguntas por cada una. Al terminar, cada alcalde firmó una certificación con sus respuestas y la cargó en este sistema.</p>
      <ol class="c1-preg">${(c.preguntas || []).map(p => `<li>${esc(p)}</li>`).join('')}</ol>`;
    const cifra = (n, tx) => `<div class="vd-k"><span class="vd-k-n">${cor1Num(n)}</span><span class="vd-k-l">${tx}</span></div>`;
    const con = sedes.filter(s => s.tiene_intervencion === 'Sí').length;
    const nCert = muns.filter(m => m.fecha_certificacion).length;
    const suCert = propio ? `<div class="c1-sucert">${cert ? `<p><b>Certificó el ${esc(cor1Fecha(cert.fecha))}</b><br>Código de verificación ${esc(cert.codigo_verificacion || '—')}</p>
        <button type="button" class="sg-btn sec" id="c1-bajar">${ic('descargar')}Descargar el PDF que cargó</button>` : '<p>No hay una certificación cargada de su alcaldía en este corte.</p>'}</div>` : '';
    const fechas = propio ? `<details class="c1-fechas"><summary>Fecha en que certificó cada alcaldía</summary><div class="sg-tabla"><table class="sg-hoja c1-tabla"><caption class="sr-in">Resultados y fecha de certificación por municipio</caption>
      <thead><tr><th scope="col">Municipio</th><th scope="col">Sedes</th><th scope="col">Con intervención</th><th scope="col">Certificó el</th></tr></thead>
      <tbody>${muns.map(m => `<tr${m.municipio === propio.municipio ? ' class="suyo"' : ''}><td>${esc(c2Cap(m.municipio))}${m.municipio === propio.municipio ? ' (su alcaldía)' : ''}</td><td>${cor1Num(m.sedes)}</td><td>${cor1Num(m.con_intervencion)}</td><td>${m.fecha_certificacion ? esc(cor1Fecha(m.fecha_certificacion)) : 'Sin certificar'}</td></tr>`).join('')}</tbody></table></div></details>` : '';

    contenedor.innerHTML = `<div class="c1-raiz">
      ${cab(propio ? (cert ? `Su alcaldía certificó el <b>${esc(cor1Fecha(cert.fecha))}</b> · código ${esc(cert.codigo_verificacion || '—')}` : 'No hay una certificación cargada de su alcaldía en este corte.')
        : `${esc(c.nombre || 'Corte 1')} · cerrado`, '')}
      <div class="vd c1-vd"><div class="vd-kpi">${propio ? cifra(sedes.length, 'sedes de su municipio') + cifra(con, 'con intervención') + cifra(sedes.filter(s => s.tiene_intervencion === 'No').length, 'sin intervención')
        : cifra(nSedes, `sedes de ${cor1Num(nMuni)} municipios`) + cifra(t.con_intervencion, 'con intervención') + cifra(t.sin_intervencion, 'sin intervención') + cifra(nCert, `de ${cor1Num(nMuni)} alcaldías certificaron`)}</div></div>
      <div class="c1-tres">
        <section class="c1-p c1-p-preg" aria-labelledby="c1-t-preg"><h2 id="c1-t-preg">Qué se preguntó</h2>${hizo}</section>
        <section class="c1-p c1-p-res" aria-labelledby="c1-t-res"><h2 id="c1-t-res">Resultados${propio ? ' del departamento' : ''}</h2>${depto}</section>
        <section class="c1-p c1-p-cert" aria-labelledby="c1-t-cert"><h2 id="c1-t-cert">${propio ? 'Su certificado y lo que respondió' : 'Los certificados de cada alcaldía'}</h2>${suCert}
          <div class="c1-herr"><label class="sr-in" for="c1-fil">${propio ? 'Buscar una sede' : 'Buscar un municipio o un código'}</label><input class="c1-fil" id="c1-fil" type="search" placeholder="${propio ? 'Buscar una sede' : 'Buscar un municipio o un código'}" autocomplete="off"><span class="c1-cuenta" id="c1-cuenta" role="status"></span></div>
          <ul class="c1-lista" id="c1-lista"></ul>${fechas}</section>
      </div>
      <p class="c1-nota">Universo: sedes oficiales activas de los municipios no certificados (sin Manizales, que es secretaría certificada aparte). Esta pantalla es solo de consulta: el primer corte está cerrado.</p></div>`;

    const raiz = contenedor.firstElementChild, lista = raiz.querySelector('#c1-lista');
    const dibujar = q => {
      const n = cor1Sin(q).trim(), vis = filas.filter(f => !n || f[0].includes(n));
      lista.innerHTML = vis.map(f => `<li>${f[1]}</li>`).join('') || '<li class="c1-nota">No hay resultados con esa búsqueda.</li>';
      raiz.querySelector('#c1-cuenta').textContent = `${vis.length} de ${filas.length}`;
    };
    dibujar('');
    raiz.querySelector('#c1-fil').addEventListener('input', e => dibujar(e.target.value));
    lista.addEventListener('click', e => {
      const p = e.target.closest('[data-pdf]');
      if (p){ const m = muns[p.dataset.pdf]; cor1Descargar({ municipio: m.municipio, certificacion: m.certificacion }, p); return; }
      const b = e.target.closest('[data-i]'); if (b) propio ? cor1VerSede(sedes[b.dataset.i], propio) : cor1VerMunicipio(muns[b.dataset.i]); });
    const bajar = raiz.querySelector('#c1-bajar');
    if (bajar) bajar.addEventListener('click', () => cor1Descargar(propio, bajar));
  }
