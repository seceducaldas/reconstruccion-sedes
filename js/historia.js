/* Historia de la reconstrucción (plan por fases del 2026-12-04, fase 4.1).
   Línea de tiempo con lo que registra el sistema (historiaPlan, cifras en vivo) y los hitos que no viven en él,
   con su fuente escrita: el primer plan de 13 sedes y las cuadrillas de la Gobernación salen del libro
   «PLAN RECONSTRUCCION» del 2026-11-30, hoja «Fuentes de datos». Esas cifras no se recalculan aquí. */
  let histGen = 0;
  const histNum = n => Number(n || 0).toLocaleString('es-CO');
  const HIST_MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function histFecha(iso, conAnio){
    const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || ''));
    if (!m) return '';
    const d = (/T/.test(iso) && !/T00:00:00/.test(iso)) ? new Date(iso) : null;
    const [a, mes, dia] = d ? [d.getFullYear(), d.getMonth(), d.getDate()] : [+m[1], +m[2] - 1, +m[3]];
    return `${dia} de ${HIST_MESES[mes]}${conAnio === false ? '' : ' de ' + a}`;
  }

  async function pintarHistoria(contenedor){
    const gen = ++histGen, cab = sub => encabezado({ icono: 'historia', titulo: 'Historia de la reconstrucción', sub });
    contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab('')}<div class="ia-esq" role="status" aria-label="Cargando"></div></div>`;
    let r;
    try { r = await backend('historiaPlan', { token: sesion && sesion.token }); }
    catch (err) { r = { ok: false, error: (err && err.message) || 'No se pudo contactar el servidor.' }; }
    if (gen !== histGen) return;
    if (!r || !r.ok){
      contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab('')}<div class="sg-aviso no" role="alert"><b>No se pudo traer la historia.</b> ${esc((r && r.error) || 'Error desconocido.')}</div>
        <p><button type="button" class="sg-btn sec" data-reintentar="1">Intentar de nuevo</button></p></div>`;
      contenedor.querySelector('[data-reintentar]').addEventListener('click', () => pintarHistoria(contenedor));
      return;
    }

    const p = r.plan || {}, nv = p.niveles || {}, k = r.conceptos || {}, por = k.por || {}, au = r.autorizacion || {}, c1 = r.corte1, c2 = r.corte2;
    const n12 = (nv['1'] || 0) + (nv['2'] || 0), n34 = (nv['3'] || 0) + (nv['4'] || 0);
    const FUENTE_PLAN = 'Libro «PLAN RECONSTRUCCION» del 30 de noviembre de 2026, hoja «Fuentes de datos»';
    const dato = (n, tx) => `<li><b>${histNum(n)}</b><span>${tx}</span></li>`;
    const hito = o => `<li class="hi-hito${o.hoy ? ' hoy' : ''}"><span class="hi-punto" aria-hidden="true"></span>
      <p class="hi-cuando">${o.cuando}</p><h2>${o.titulo}</h2>${o.texto ? `<p>${o.texto}</p>` : ''}
      ${o.datos ? `<ul class="hi-datos">${o.datos}</ul>` : ''}<p class="hi-fuente">Fuente: ${o.fuente}</p>${o.ir ? `<p><button type="button" class="sg-btn sec hi-ir" data-ir="${o.ir[0]}">${o.ir[1]}</button></p>` : ''}</li>`;

    const hitos = [
      { cuando: '10 de agosto de 2026', titulo: 'El sismo', texto: 'Después del sismo, el censo clasificó cada sede educativa oficial por su nivel de afectación.',
        datos: dato(p.sedes, 'sedes en el plan') + dato(n12, 'en nivel 1 o 2 (prioritarias)') + dato(n34, 'en nivel 3 o 4'), fuente: 'censo del sismo, tal como está en la tabla del plan' },
      { cuando: k.desde ? `Desde el ${histFecha(k.desde)}` : 'Después del sismo', titulo: 'Los conceptos técnicos',
        texto: 'Cada concepto técnico dice si la sede puede funcionar: apta, parcial o no apta.',
        datos: dato(k.total, 'conceptos registrados') + dato(por.Apta, 'apta') + dato(por.Parcial, 'parcial') + dato(por['No apta'], 'no apta'),
        fuente: `conceptos del sistema${k.historicos ? ` (${histNum(k.historicos)} traídos del Excel de certificados${k.nuevos ? ` y ${histNum(k.nuevos)} dados en la aplicación` : ''})` : ''}${k.hasta ? `; el último, del ${histFecha(k.hasta)}` : ''}` },
      { cuando: '24 de septiembre de 2026', titulo: 'El primer plan de acción', texto: 'Con el oficio de esa fecha se enviaron las primeras 13 sedes a reconstrucción.',
        datos: dato(13, 'sedes enviadas a reconstrucción') + dato(5, 'sin intervención en ese momento') + dato(8, 'ya intervenidas'), fuente: `${FUENTE_PLAN} (primer plan de acción, lote 1)` },
      c1 ? { cuando: '30 de septiembre al 29 de octubre de 2026', titulo: 'El primer corte: los alcaldes certifican',
        texto: `Cada alcaldía respondió, sede por sede, si había una intervención y quién la hacía, y cargó su certificación firmada.${c1.primera_carga ? ` La primera llegó el ${histFecha(c1.primera_carga)} y la última el ${histFecha(c1.ultima_carga)}.` : ''}`,
        datos: dato(c1.certificados, `de ${histNum(c1.municipios)} alcaldías certificaron`) + dato(c1.respondidas, 'sedes respondidas') + dato(c1.con_intervencion, 'con intervención'),
        fuente: 'certificaciones cargadas en el sistema', ir: ['corte1', 'Ver el primer corte'] } : null,
      { cuando: 'Según el último reporte de entregables', titulo: 'Las cuadrillas de la Gobernación', texto: 'Las cuadrillas de la Gobernación intervinieron directamente algunas sedes.',
        datos: dato(20, 'intervenciones') + dato(19, 'sedes') + dato(17, 'quedan como «Atendida · cuadrilla Gobernación»'), fuente: `${FUENTE_PLAN} (último reporte de entregables de las cuadrillas)` },
      c2 ? { hoy: c2.abierto, cuando: c2.abierto ? `En curso · cierra el ${histFecha(c2.cierre)}` : `Cerró el ${histFecha(c2.cierre)}`, titulo: 'El segundo corte: la actualización de diciembre',
        texto: 'Las alcaldías actualizan cada sede: quién aporta, cuánto, en qué etapa va la obra y las fechas, y confirman los datos del rector.',
        datos: dato(c2.respondidas, `de ${histNum(c2.sedes)} sedes respondidas`) + dato(c2.certificados, `de ${histNum(c2.municipios)} alcaldías ya cargaron`),
        fuente: 'respuestas del corte 2 en el sistema', ir: sesion && ROLES[rol] && ROLES[rol].ve.includes('avance2') ? ['avance2', 'Ver el avance del corte 2'] : null } : null,
      { hoy: true, cuando: 'Hoy', titulo: 'La autorización de las sedes', texto: 'Cada sede que vuelve a funcionar se autoriza: soporte de la alcaldía, concepto de Infraestructura, decisión de Planeación y certificado firmado.',
        datos: dato(p.autorizadas, `de ${histNum(p.sedes)} sedes autorizadas en el plan`) + dato(au.en_tramite, 'en trámite en la aplicación') + dato(au.certificados_firmados, 'certificados firmados'),
        fuente: 'tabla del plan y autorizaciones del sistema', ir: ['autoriza', 'Ver la autorización de sedes'] },
    ].filter(Boolean);

    contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab(`Del sismo a hoy, en ${hitos.length} momentos`)}
      <div class="hi-intro"><p>Lo que ha pasado con las sedes educativas desde el sismo. Las cifras del sistema se calculan en el momento; las que vienen de otra fuente lo dicen debajo.</p><span class="hi-copi"></span></div>
      <ol class="hi-linea">${hitos.map(hito).join('')}</ol>
      <p class="c1-nota">Universo: sedes oficiales activas de los municipios no certificados (sin Manizales, que es secretaría certificada aparte). Actualizado el ${esc(histFecha(r.generado))}.</p></div>`;
    const raiz = contenedor.firstElementChild;
    raiz.querySelectorAll('[data-ir]').forEach(b => {
      if (!ROLES[rol] || !ROLES[rol].ve.includes(b.dataset.ir)) { b.parentNode.remove(); return; }
      b.addEventListener('click', () => irA(b.dataset.ir));
    });
    if (typeof copiFigura === 'function') copiFigura(raiz.querySelector('.hi-copi'), { ancho: 96, cara: 'alegria' });
  }
