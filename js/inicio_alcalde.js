/* app/js/inicio_alcalde.js — Inicio del alcalde, con la portada del SIGE (2026-12-02): qué le falta hoy, botón para continuar,
   cuenta regresiva, los cinco pasos de la certificación y lo que puede consultar.
   Script clásico: solo declaraciones. Pública: pintarInicioAlcalde(contenedor).
   Backend: listarCorte2 (pinta la pantalla) y resumenCorte1 (solo la fecha de su certificación: llega después, sin hacer esperar).
   Usa c2MenuDe, c2AbrirPaso y c2Cap (corte2.js), ic (marco.js) y copiFigura (copi.js; puede estar apagado). */

  const INAL_PASOS = [
    ['quien', 'Quién responde', 'Su nombre, su cargo y cómo contactarlo.'],
    ['sedes', 'Sedes', 'Diga si hay obra, quién aporta, cuánto y en qué va.'],
    ['rectores', 'Rectores', 'Revise el nombre, el celular y el correo.'],
    ['valor', 'Valores del municipio', 'Opcional: cuánto invirtió la alcaldía y cuánto cuesta reconstruir.'],
    ['cert', 'Certificado', 'Descárguelo, el alcalde lo firma y usted lo carga en PDF.'],
  ];
  let inAlGen = 0;
  let inAlReloj = null;

  function inAlFecha(s){
    if (!s) return '';
    let t = String(s);
    if (/^\d{4}-\d\d-\d\d$/.test(t)) t += 'T12:00:00-05:00';
    const d = new Date(t);
    return isNaN(d) ? '' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d);
  }

  // Cuántas cosas faltan, qué pasos están hechos y qué sigue. La frase dice una sola cosa: lo próximo.
  function inAlEstado(D){
    const sedes = D.sedes.filter(s => !s.respuesta && !s.top140).length, ies = D.instituciones.filter(i => !i.confirmado).length, c = D.certificacion || {};
    const hecho = Object.fromEntries(c2PasosDe(D)), sigue = (INAL_PASOS.find(([p]) => !hecho[p] && p !== 'valor') || ['cert'])[0];
    let frase = { quien: 'Empiece por decir quién responde por la alcaldía.', sedes: sedes === 1 ? 'Le falta 1 sede por responder.' : `Le faltan ${sedes} sedes por responder.`,
      rectores: ies === 1 ? 'Le falta confirmar los datos de 1 rector.' : `Le falta confirmar los datos de ${ies} rectores.`,
      cert: c.generado ? 'Falta que el alcalde firme el certificado y cargarlo en PDF.' : 'Ya respondió todo. Falta descargar el certificado.' }[sigue];
    if (hecho.cert) frase = 'Su municipio está certificado. Hoy no tiene pendientes.';
    else if (c.etapa === 'desactualizada' && !sedes && !ies) frase = 'Cambió respuestas después de cargar su certificación: descargue una nueva, fírmela y cárguela otra vez.';
    hecho.valor = c2HayValores(D); // opcional: no cuenta como pendiente
    return { hecho, sigue, frase, fin: hecho.cert };
  }

  function inAlDetenerReloj(){ if (inAlReloj){ clearInterval(inAlReloj); inAlReloj = null; } }
  function inAlPintarCuenta(el, cierreISO){
    const ms = new Date(cierreISO).getTime() - Date.now();
    if (!(ms > 0)){ el.innerHTML = '<p>El plazo terminó.</p>'; return false; }
    const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    el.setAttribute('aria-label', `Faltan ${d} días, ${h} horas y ${mi} minutos para el cierre`);
    el.innerHTML = [[d, 'día', 'días'], [h, 'hora', 'horas'], [mi, 'minuto', 'minutos']].map(([n, u, v]) => `<div><b>${n}</b><span>${n === 1 ? u : v}</span></div>`).join('');
    return true;
  }

  async function inAlIr(v, paso){
    await irA(v);
    if (paso && vista === 'corte2') c2AbrirPaso(paso);
  }

  async function pintarInicioAlcalde(contenedor){
    const gen = ++inAlGen;
    inAlDetenerReloj();
    contenedor.innerHTML = '<div class="ia-raiz"><div class="ia-esq" role="status" aria-label="Cargando"></div></div>';
    const pedir = acc => backend(acc, { token: sesion && sesion.token }).catch(e => ({ ok: false, error: (e && e.message) || 'No se pudo contactar el servidor.' }));
    const primero = pedir('resumenCorte1');
    const D = await pedir('listarCorte2');
    if (gen !== inAlGen) return; // llegó una pintura más nueva

    const hora = new Date().getHours(), saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
    const nombre = String((sesion && sesion.nombre) || '').trim(), muni = c2Cap((sesion && sesion.alcance) || '');
    const pila = nombre && !/^alcald/i.test(nombre) ? ', ' + c2Cap(nombre.split(/\s+/)[0]) : ''; // el nombre completo ya está arriba a la derecha
    const E = D.ok ? inAlEstado(D) : null, abierto = D.ok && D.abierto !== false && new Date(D.cierre) > Date.now();
    if (D.ok) c2MenuDe(D);
    const frase = !D.ok ? `No se pudo traer su avance (${esc(D.error || 'error')}).` : !abierto && !E.fin ? 'El plazo terminó. Puede consultar sus respuestas.' : E.frase;
    const boton = !D.ok ? '<button type="button" class="ia-cta" data-reintentar="1">Intentar de nuevo</button>'
      : `<button type="button" class="ia-cta" data-ir="corte2" data-p="${E.sigue}">${!abierto ? 'Ver sus respuestas' : E.fin ? 'Ver mi certificación' : 'Continuar'}${ic('der')}</button>`;
    const fila = (attr, marca, t, sub, fin) => `<li><button type="button" class="ia-fila" ${attr}>${marca}<span class="tx"><b>${t}</b><small>${sub}</small></span>${fin || ''}${ic('der')}</button></li>`;

    contenedor.innerHTML = `<div class="ia-raiz">
      <section class="ia-portada"><div class="ia-copi" aria-hidden="true"></div>
        <div class="ia-hoy"><p class="ia-muni">Alcaldía de ${esc(muni)}</p><h1>${saludo}${esc(pila)}</h1><p class="ia-frase">${frase}</p>${boton}</div>
        ${abierto && !ocultarPlazo() ? `<div class="ia-plazo"><p>El plazo cierra el <b>${esc(c2Plazo(D).dia)}</b></p><div class="ia-cuenta" role="timer"></div></div>` : ''}</section>
      <div class="ia-cols"><section><h2>Certificación, paso a paso</h2><ol class="ia-lista" id="ia-pasos">${INAL_PASOS.map(([p, t, sub], i) => {
        const ok = E && E.hecho[p], act = E && abierto && !E.fin && E.sigue === p;
        return fila(`data-ir="corte2" data-p="${p}"${act ? ' aria-current="step"' : ''}`, `<span class="ia-n${ok ? ' ok' : ''}" aria-hidden="true">${ok ? '✓' : i + 1}</span>`, t, sub,
          ok ? '<span class="sg-etiqueta ok">Hecho</span>' : act ? '<span class="sg-etiqueta ambar">Sigue</span>' : p === 'valor' ? '<span class="sg-etiqueta no">Opcional</span>' : '');
      }).join('')}</ol></section>
      <section><h2>Para consultar</h2><ul class="ia-lista">
        ${fila('data-ir="cortes:c1"', ic('historia'), 'Primer corte', '<span id="ia-c1">Lo que respondió su alcaldía entre septiembre y octubre.</span>')}
        ${fila('data-ir="plan"', ic('tabla'), 'Sus sedes en el plan', 'Qué está previsto para cada sede.')}
        ${fila('data-ir="tablero3d"', ic('mapa'), 'Tablero de Caldas', 'El mapa del departamento.')}</ul></section></div></div>`;

    const raiz = contenedor.firstElementChild;
    raiz.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.reintentar) pintarInicioAlcalde(contenedor); else if (b.dataset.ir) inAlIr(b.dataset.ir, b.dataset.p);
    });
    const copi = typeof copiFigura === 'function' && copiFigura(raiz.querySelector('.ia-copi'), { ancho: matchMedia('(max-width:560px)').matches ? 80 : 150, cara: 'alegria', antena: E && E.fin ? 'celebra' : 'reposo', saluda: true });
    if (!copi) raiz.querySelector('.ia-portada').classList.add('sin-copi');
    const cuenta = raiz.querySelector('.ia-cuenta');
    if (cuenta && inAlPintarCuenta(cuenta, D.cierre)) inAlReloj = setInterval(() => { if (!cuenta.isConnected || !inAlPintarCuenta(cuenta, D.cierre)) inAlDetenerReloj(); }, 30 * 1000);

    const r1 = await primero, cert = r1.ok && r1.propio && r1.propio.certificacion, el = raiz.querySelector('#ia-c1');
    if (gen === inAlGen && el && cert) el.textContent = `Usted certificó el ${inAlFecha(cert.fecha)}.`;
  }
