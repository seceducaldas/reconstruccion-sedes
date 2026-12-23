/* app/js/donantes.js — Donantes reunidos para la Secretaría (plan por fases del 2026-12-04, fase 1).
   La alcaldía los registra en el corte 2 (corte2.js); aquí se ven juntos, con su contacto y las sedes que apoyan.
   Script clásico: comparte el ámbito global. Prefijo don / DON_. Entrada: pintarDonantes(contenedor).
   Backend: listarDonantes2. Usa la hoja de la Secretaría (css/sed.css, .a2-) y av2Nombre, av2Num (avance2.js). */

  let donRaiz = null, donLista = [], donFiltro = 'todos', donBusca = '';

  async function pintarDonantes(contenedor){
    const raiz = document.createElement('div');
    raiz.className = 'a2 don'; contenedor.replaceChildren(raiz); donRaiz = raiz; donBusca = '';
    raiz.innerHTML = donEncabezado() + '<p class="a2-carga" role="status">Cargando los donantes…</p>';
    raiz.addEventListener('click', donClic);
    raiz.addEventListener('input', ev => { if (ev.target.id === 'don-busca'){ donBusca = ev.target.value; donFilas(); } });
    let r; try { r = await backend('listarDonantes2', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
    if (raiz !== donRaiz || !raiz.isConnected) return;
    if (!r.ok){
      raiz.querySelector('.a2-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron cargar los donantes</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-don="otra">Reintentar</button></div>`;
      return;
    }
    donLista = donReunir(r);
    donPintar();
  }
  const donEncabezado = () => encabezado({ icono: 'donante', titulo: 'Donantes', sub: 'Empresas, fundaciones y personas que apoyan la reconstrucción, con las sedes que ayudan.',
    acciones: '<button type="button" class="sg-btn sec" data-don="csv">Descargar</button>' });

  // Un donante puede apoyar a varios municipios, y cada alcaldía lo registra con su propio contacto: se reúne por nombre.
  const donHay = c => !!(c.representante || c.celular || c.correo || c.direccion); // el contacto es opcional desde 2026-12-23
  const donCon = x => x.contactos.some(donHay);
  function donReunir(r){
    const por = {};
    const de = (nombre, tipo) => { const k = normalizar(nombre) || 'sin'; return (por[k] = por[k] || { k, nombre: nombre || 'Sin nombre', tipo, contactos: [], sedes: [], valor: 0, munis: new Set() }); };
    r.donantes.forEach(d => { const x = de(d.nombre, d.tipo); x.contactos.push(d); x.munis.add(d.municipio); });
    r.aportes.forEach(a => { const x = de(a.nombre, a.tipo); x.sedes.push(a); x.munis.add(a.municipio); x.valor += Number(a.valor) || 0; });
    Object.values(por).forEach(x => x.contactos.sort((a, b) => donHay(b) - donHay(a))); // primero el que sí tiene datos
    return Object.values(por).sort((a, b) => b.valor - a.valor || b.sedes.length - a.sedes.length || a.nombre.localeCompare(b.nombre, 'es'));
  }

  function donPintar(){
    menuConteo('donantes', donLista.length || '');
    if (!donLista.length){
      donRaiz.innerHTML = donEncabezado() + '<div class="sg-vacio"><b>Todavía no hay donantes</b>Aparecerán cuando las alcaldías los registren en el corte 2.</div>';
      return;
    }
    const con = donLista.filter(donCon).length, sin = donLista.length - con, sedes = new Set(donLista.flatMap(x => x.sedes.map(s => s.dane_sede))).size;
    const cifra = (n, t, s, x) => `<div class="vd-k"><span class="vd-k-n${x || ''}">${n}</span><span class="vd-k-l">${t}</span><span class="vd-k-s">${s}</span></div>`;
    const chip = (k, t, n) => `<button type="button" class="sg-chip" data-don-f="${k}" aria-pressed="${donFiltro === k}">${t} <span class="c">${n}</span></button>`;
    donRaiz.innerHTML = donEncabezado() + `<div class="vd a2-vd don-vd"><div class="vd-kpi">${cifra(av2Num(donLista.length), 'donantes', `${av2Num(con)} con contacto`)}
        ${cifra(av2Num(sedes), 'sedes apoyadas', 'según las alcaldías')}
        ${cifra('$ ' + av2Num(donLista.reduce((a, x) => a + x.valor, 0)), 'en aportes', 'reportados en el corte 2', ' cif-plata')}</div></div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar">${chip('todos', 'Todos', donLista.length)}${chip('con', 'Con contacto', con)}${sin ? chip('sin', 'Falta el contacto', sin) : ''}</div>
        <input type="search" id="don-busca" placeholder="Buscar donante o municipio" aria-label="Buscar donante o municipio"></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja don-hoja"><thead><tr><th>Donante</th><th>Contacto</th><th>Municipios</th><th>Sedes</th><th>Aporte</th></tr></thead><tbody id="don-filas"></tbody></table></div>
      <p class="a2-nota" id="don-nota" role="status"></p>`;
    donFilas();
  }
  function donVer(){
    const q = normalizar(donBusca);
    return donLista.filter(x => (donFiltro === 'todos' || (donFiltro === 'con') === donCon(x)) && (!q || normalizar([x.nombre, ...x.munis].join(' ')).includes(q)));
  }
  const donValor = v => (v ? '$ ' + av2Num(v) : 'Sin valor aún');
  function donFilas(){
    const ver = donVer();
    document.getElementById('don-filas').innerHTML = ver.map(x => {
      const c = x.contactos[0], ms = [...x.munis].map(av2Nombre);
      return `<tr class="click" data-k="${esc(x.k)}"><td><button type="button" class="a2-nom" aria-label="Abrir ${esc(x.nombre)}">${esc(x.nombre)}</button><small>${esc(x.tipo)}</small></td>
        <td>${donCon(x) ? `${esc(c.representante || 'Sin nombre')}<small>${esc(c.celular || c.correo || c.direccion)}</small>` : '<span class="sg-etiqueta a2-et res">Falta el contacto</span>'}</td>
        <td>${esc(ms.length > 2 ? `${ms.slice(0, 2).join(', ')} y ${ms.length - 2} más` : ms.join(', '))}</td>
        <td>${x.sedes.length} ${x.sedes.length === 1 ? 'sede' : 'sedes'}</td><td>${donValor(x.valor)}</td></tr>`;
    }).join('') || '<tr class="a2-nada"><td colspan="5">Ningún donante coincide con la búsqueda.</td></tr>';
    document.getElementById('don-nota').textContent = ver.length < donLista.length ? `${ver.length} de ${donLista.length} donantes.`
      : donLista.some(x => !donCon(x)) ? 'Falta el contacto cuando la alcaldía no lo escribió: es un dato opcional.' : '';
  }
  function donVentana(k){
    const x = donLista.find(y => y.k === k); if (!x) return;
    const enl = c => [c.celular && `<a href="tel:${esc(c.celular)}">${esc(c.celular)}</a>`, c.correo && `<a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a>`, c.direccion && esc(c.direccion)].filter(Boolean).join(' · ');
    const lista = (items, vacio) => (items.length ? `<ul class="don-c">${items.map(i => `<li><b>${i[0]}</b><span>${i[1]}</span><small>${i[2]}</small></li>`).join('')}</ul>` : `<p class="a2-nota">${vacio}</p>`);
    ventana({ titulo: x.nombre, sub: `${x.tipo} · ${donValor(x.valor)}`, ancho: 760, html: `<div class="a2"><h3 class="don-h">Persona de contacto</h3>
      ${lista(x.contactos.map(c => [esc(c.representante || (donHay(c) ? 'Sin nombre' : 'Sin datos de contacto')), enl(c), 'Registrado por la alcaldía de ' + esc(av2Nombre(c.municipio))]), 'El corte 1 no pedía el contacto. La alcaldía lo puede escribir en el corte 2.')}
      <h3 class="don-h">Sedes que apoya</h3>${lista(x.sedes.map(s => [esc(s.sede), donValor(s.valor), `${esc(av2Nombre(s.municipio))} · ${esc(s.estado || 'Sin estado')} · corte ${s.corte}`]), 'La alcaldía lo registró, pero todavía no lo asignó a una sede.')}</div>` });
  }
  function donClic(ev){
    const t = ev.target, f = t.closest('[data-don-f]'), fila = t.closest('tr[data-k]'), b = t.closest('[data-don]');
    if (f){ donFiltro = f.dataset.donF; donRaiz.querySelectorAll('[data-don-f]').forEach(x => x.setAttribute('aria-pressed', x === f)); donFilas(); }
    else if (fila) donVentana(fila.dataset.k);
    else if (b && b.dataset.don === 'otra') pintarDonantes(donRaiz.parentElement);
    else if (b && donLista.length) donDescargar();
  }
  function donDescargar(){
    const filas = donVer().flatMap(x => (x.sedes.length ? x.sedes : [{ municipio: [...x.munis][0], corte: 2 }]).map(s => {
      const c = x.contactos.find(y => y.municipio === s.municipio) || x.contactos[0] || {};
      return [x.nombre, x.tipo, c.representante || '', c.celular || '', c.correo || '', c.direccion || '', s.municipio, s.sede || '', s.dane_sede || '', s.valor == null ? '' : s.valor, s.estado || '', s.corte];
    }));
    descargarCSV(`donantes_${hoyArchivo()}.csv`, ['Donante', 'Tipo', 'Persona de contacto', 'Teléfono', 'Correo', 'Dirección', 'Municipio', 'Sede', 'DANE de la sede', 'Valor del aporte', 'Estado de la obra', 'Corte'], filas);
  }
