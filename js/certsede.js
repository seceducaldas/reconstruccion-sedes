/* app/js/certsede.js — Certificado de autorización de una sede, listo para imprimir y firmar (plan por fases, 2026-12-04).
   Dos modelos oficiales: SEDE (vuelve a su sede) y ALTERNA (funciona en otro inmueble). El texto es el de los certificados
   que ya firma la Secretaría: no se cambia sin su aprobación. Entrada: imprimirCertSede(certificado), tal como lo devuelve
   generarCertificadoSede. Los nombres de quienes firman llegan del servidor. */

  const CS_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const CS_INICIO = 'La Secretaría de Educación del Departamento de Caldas, en su calidad de Entidad Territorial Certificada en Educación, en ejercicio de las competencias asignadas por la normatividad vigente,';
  const CS_MODELO = {
    SEDE: {
      titulo: 'Certificación de condiciones para la prestación del servicio educativo presencial', hoja: '21.59cm 27.94cm',
      antes: m => `Con fundamento en los informes de evaluación, visitas técnicas, reportes y certificaciones emitidos por el Consejo Municipal de Gestión del Riesgo de Desastres y demás autoridades competentes en materia de gestión del riesgo, respecto de las sedes educativas ubicadas en el municipio de ${m}, se evidencia que las sedes relacionadas a continuación no presentan afectaciones estructurales que comprometan la seguridad de la comunidad educativa ni impidan el desarrollo normal de las actividades académicas presenciales.`,
      tabla: 'Relación de Instituciones Educativas y Sedes Evaluadas', cols: ['Institución Educativa', 'Sede Educativa', 'Código DANE', 'Observaciones'], anchos: [21, 22, 17, 40],
      despues: ['En consecuencia, y de conformidad con los conceptos técnicos emitidos por las autoridades competentes, la respectiva Institución Educativa podrá retornar y/o continuar con el desarrollo de sus actividades académicas presenciales.',
        'La presente certificación se expide teniendo como sustento la información técnica y los conceptos emitidos por las entidades competentes en materia de gestión del riesgo (Alcaldías), y se emite para los fines administrativos, académicos y legales a que haya lugar.']
    },
    ALTERNA: {
      titulo: 'Certificación de autorización para la utilización temporal de sede alterna', hoja: '21.59cm 33.02cm',
      antes: m => `Con fundamento en la solicitud presentada por la Institución Educativa ubicada en el municipio de ${m}, la documentación aportada para acreditar la disponibilidad del inmueble, los informes, conceptos técnicos y demás soportes allegados por las autoridades competentes, esta Secretaría verificó las condiciones generales del espacio propuesto para la prestación temporal del servicio educativo.`,
      tabla: 'Relación de Instituciones Educativas y Sedes Alternas Autorizadas', cols: ['Institución Educativa', 'Sede Educativa Afectada', 'Código DANE', 'Sede Alterna Autorizada'], anchos: [25, 26, 17, 32],
      despues: ['En consecuencia, y de conformidad con la información técnica y documental evaluada, esta Secretaría de Educación autoriza la utilización temporal de la sede alterna anteriormente relacionada para la prestación del servicio educativo, mientras subsistan las circunstancias que impiden el funcionamiento normal de la sede educativa afectada o hasta tanto esta Secretaría disponga lo contrario.',
        'La presente autorización se otorga bajo el entendido de que el inmueble cumple con las condiciones básicas de seguridad, habitabilidad, accesibilidad y disponibilidad requeridas para el desarrollo de las actividades académicas, de acuerdo con la información suministrada por la Institución Educativa y las autoridades competentes.',
        'Igualmente, la Institución Educativa deberá garantizar la adecuada prestación del servicio educativo y adoptar las medidas necesarias para la protección y bienestar de los estudiantes, docentes y demás integrantes de la comunidad educativa.',
        'La presente certificación se expide con fundamento en la documentación allegada por la Institución Educativa, así como en los conceptos, certificaciones e informes emitidos por las autoridades competentes, y se emite para los fines administrativos, académicos y legales a que haya lugar.']
    }
  };
  function csFecha(iso){
    const d = new Date(new Date(iso).getTime() - 5 * 36e5), n = d.getUTCDate(); // hora de Colombia
    return `Se expide en la ciudad de Villamaría, ${n === 1 ? 'al primer día' : `a los ${n} días`} del mes de ${CS_MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}.`;
  }

  // El encabezado y el pie van fijos; las filas vacías de la tabla exterior les guardan el espacio en cada página.
  function csHtml(c){
    const M = CS_MODELO[c.tipo] || CS_MODELO.SEDE, p = t => `<p>${esc(t)}</p>`;
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><base href="${esc(location.href.split(/[?#]/)[0])}"><title>Certificado ${esc(av2Nombre(c.municipio))} ${esc(c.id)}</title><style>
      @page{size:${M.hoja};margin:0} *{box-sizing:border-box} body{margin:0;font:10.5pt/1.25 Arial,Helvetica,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .cab,.pie{position:fixed;left:0;width:100%} .cab{top:0} .pie{bottom:0} .cab img,.pie img{display:block;width:100%}
      .hoja{width:100%;border-collapse:collapse} .hoja>thead>tr>td{height:3.6cm} .hoja>tfoot>tr>td{height:3.1cm} .hoja>tbody>tr>td{padding:0 2.5cm;vertical-align:top}
      h1{font-size:12pt;text-align:center;text-transform:uppercase;margin:0 0 12pt} h2{font-size:11pt;text-align:center;margin:10pt 0} h3{font-size:11pt;margin:12pt 0 6pt} p{margin:0 0 8pt;text-align:justify}
      .t{width:100%;border-collapse:collapse;margin:0 0 12pt;font-size:9.5pt;line-height:1.25} .t th,.t td{border:.75pt solid #000;padding:5pt;text-align:center;vertical-align:middle;overflow-wrap:anywhere} .t td:last-child{text-align:left} .t tr{break-inside:avoid}
      .f{display:grid;grid-template-columns:1fr 1fr;gap:36pt 20pt;margin-top:40pt} .fin{break-inside:avoid} .f b{display:block} .f div{font-size:10.5pt;line-height:1.3}
    </style></head><body><div class="cab"><img src="img/cert-encabezado.webp" alt=""></div><div class="pie"><img src="img/cert-pie.webp" alt=""></div>
    <table class="hoja"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
      <h1>${esc(M.titulo)}</h1>${p(CS_INICIO)}<h2>CERTIFICA QUE:</h2>${p(M.antes(av2Nombre(c.municipio)))}<h3>${esc(M.tabla)}</h3>
      <table class="t"><thead><tr>${M.cols.map((x, i) => `<th style="width:${M.anchos[i]}%">${esc(x)}</th>`).join('')}</tr></thead>
        <tbody>${c.sedes.map(s => `<tr><td>${esc(s.institucion)}</td><td>${esc(s.sede)}</td><td>${esc(s.dane_sede)}</td><td>${esc(s.texto)}</td></tr>`).join('')}</tbody></table>
      ${M.despues.slice(0, -1).map(p).join('')}
      <div class="fin">${p(M.despues[M.despues.length - 1])}${p(csFecha(c.fecha))}<div class="f">${c.firmantes.map(f => `<div><b>${esc(f.nombre)}</b>${esc(f.cargo)}<br>${esc(f.area)}</div>`).join('')}</div></div>
    </td></tr></tbody></table></body></html>`;
  }
  async function imprimirCertSede(c){
    const previo = document.getElementById('marcoCertSede'); if (previo) previo.remove();
    const marco = document.createElement('iframe');
    marco.id = 'marcoCertSede'; marco.title = 'Certificado para imprimir'; marco.setAttribute('aria-hidden', 'true');
    marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(marco);
    const doc = marco.contentDocument;
    doc.open(); doc.write(csHtml(c)); doc.close();
    await Promise.all([...doc.images].map(i => i.decode().catch(() => {})));
    marco.contentWindow.focus(); marco.contentWindow.print();
  }
