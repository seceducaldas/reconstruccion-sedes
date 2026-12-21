/* app/js/certificado2.js — Certificación del corte 2 en Word (D-63; plan §5.2).
   Misma técnica que certificado.js (D-50): Office Open XML en un ZIP sin comprimir, sin librerías.
   Reutiliza de certificado.js, sin modificarlas: wParrafo, xmlTexto, zipSinComprimir (certificado.js debe cargarse antes).
   Entrada pública: descargarWordCorte2(datos, codigo, fecha) con lo que devuelve backend('generarCertificado2'):
     datos = {municipio, alcalde_nombre, sedes:[…], instituciones:[…], resumen:{…}}.
   Los nombres propios de este archivo llevan el prefijo cert2 / CERT2_.
   El texto parte del que se usó en el corte 1; «o planificadas» lo aprobó el usuario el 2026-12-20. Falta el visto de la jefatura. */

  const CERT2_TITULO = 'Certificación del corte 2 — Actualización de diciembre de 2026';
  const CERT2_COL_SEDES = ['N.º', 'Código DANE sede', 'Sede', 'Nivel de afectación', 'Estado actual del tipo de afectación', '¿Tiene o tendrá intervención?', 'Quién interviene',
    'Entidades y aportes', 'Valor de la obra', 'Estado', 'Fechas'];
  const CERT2_ANCHO_SEDES = [3, 8, 14, 8.5, 8.5, 7, 9, 15, 8.5, 6.5, 12];   // % de la tabla; suman 100
  const CERT2_CENTRO_SEDES = [0, 5];
  const CERT2_COL_IE = ['N.º', 'DANE de la I.E.', 'Institución educativa', 'Rector', 'Celular', 'Correo', '¿Corrigió los datos?'];
  const CERT2_ANCHO_IE = [4, 11, 27, 22, 10, 18, 8];
  const CERT2_CENTRO_IE = [0, 6];

  const cert2Fecha = f => { if (!f) return ''; const [a, m, d] = String(f).slice(0, 10).split('-'); return `${d}/${m}/${a}`; };
  const cert2Pesos = n => '$ ' + new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const cert2Guion = v => (v === null || v === undefined || v === '' ? '—' : String(v));

  function cert2Textos(datos, codigo, fecha){
    const muni = datos.municipio, r = datos.resumen || {};
    const n = (datos.sedes || []).length, con = r.con_intervencion || 0;
    return {
      titulo: CERT2_TITULO,
      municipio: `Municipio de ${muni} — Departamento de Caldas`,
      parrafos: [
        `El suscrito Alcalde Municipal de ${muni} certifica que la información relacionada en este documento, registrada en la ` +
        `aplicación de la Secretaría de Educación Departamental de Caldas en la actualización de diciembre de 2026 (corte 2), ` +
        `corresponde a la situación actual de las ${n} sedes educativas oficiales del municipio en cuanto a las intervenciones ` +
        `terminadas, en proceso o planificadas para atender los daños causados por el sismo del 10 de agosto de 2026: entidades que aportan y ` +
        `su aporte, valor de la obra, estado y fechas; y a los datos de contacto del rector de cada institución educativa.`,
        'El nivel de afectación de cada sede es el registrado por la Unidad de Planeación de la Secretaría y se incluye como ' +
        'referencia; no hace parte de lo que se certifica. El valor de la obra es la suma de los aportes de las entidades.',
      ],
      resumen: `Resumen: ${n} sedes · ${con} con intervención (Planeación ${r.planeacion || 0} · Contratación ${r.contratacion || 0} · ` +
        `Ejecución ${r.en_ejecucion || 0} · Terminada ${r.terminadas || 0}) · ${r.sin_intervencion != null ? r.sin_intervencion : n - con} sin intervención${r.no_requiere ? ` · ${r.no_requiere} no ${r.no_requiere === 1 ? 'requiere' : 'requieren'} intervención` : ''} · ` +
        `${r.valor_total ? `Valor total reportado ${cert2Pesos(r.valor_total)}` : 'Valor total: sin valor reportado'} · ${(datos.instituciones || []).length} instituciones educativas.`,
      // Datos del municipio (2026-12-16). Van aparte: no cambian el texto aprobado.
      municipales: [(datos.sedes || []).some(s => s.nivel_actual) ? 'La columna «Estado actual del tipo de afectación» es lo que reporta la alcaldía y no modifica el nivel registrado por la Secretaría.' : '',
        datos.valor_invertido != null ? `Valor estimado que la alcaldía invirtió en la reconstrucción de las sedes educativas del municipio: ${cert2Pesos(datos.valor_invertido)}. No hace parte del valor total reportado.` : '',
        datos.valor_estimado ? `Valor que el municipio estima para reconstruir por completo todas sus sedes educativas: ${cert2Pesos(datos.valor_estimado)}. No hace parte del valor total reportado.` : '',
        datos.responsable && datos.responsable.nombre ? `Información registrada por ${datos.responsable.nombre}, ${datos.responsable.cargo}.` : ''].filter(Boolean),
      encabezado: `Municipio de ${muni} · Código de verificación ${codigo}`,
      filas: (datos.sedes || []).map((s, i) => {
        const si = s.tiene_intervencion === 'Sí';
        const aportes = si ? (s.aportes || []).map(a => `${a.entidad_nombre ? a.entidad_tipo + ' — ' + a.entidad_nombre : a.entidad_tipo}: ${a.valor_aporte == null ? 'sin valor aún' : cert2Pesos(a.valor_aporte)}`) : ['—'];
        const fechas = [];
        if (si){
          if (s.fecha_planeacion) fechas.push('Planeación: ' + cert2Fecha(s.fecha_planeacion));
          if (s.fecha_contratacion) fechas.push('Contratación: ' + cert2Fecha(s.fecha_contratacion));
          if (s.fecha_ejecucion) fechas.push('Ejecución: ' + cert2Fecha(s.fecha_ejecucion));
          if (s.fecha_terminacion) fechas.push((s.terminacion_estimada ? 'Terminación (estimada): ' : 'Terminación (real): ') + cert2Fecha(s.fecha_terminacion));
        }
        return [[String(i + 1)], [s.dane_sede], [s.sede, `I.E.: ${s.institucion}`], [cert2Guion(s.nivel_afectacion)], [s.nivel_actual || 'Sin cambio'], [s.acuerdo === 'no_requiere' ? 'No requiere' : s.incluir_plan ? `No · pide inclusión en futuros planes: ${s.incluir_plan}` : cert2Guion(s.tiene_intervencion)],
          [si ? cert2Guion(s.quien_interviene) : '—'], aportes, [si ? (s.valor_obra == null ? 'sin valor aún' : cert2Pesos(s.valor_obra)) : '—'],
          [si ? cert2Guion(s.estado_obra) : '—'], fechas.length ? fechas : ['—']];
      }),
      noRequiere: (datos.sedes || []).filter(s => s.acuerdo === 'no_requiere').map(s => `${s.sede} (DANE ${s.dane_sede}), ${s.institucion}: ${s.observacion}`),
      filasIE: (datos.instituciones || []).map((x, i) => [[String(i + 1)], [x.dane_ie], [x.institucion], [cert2Guion(x.rector_nombre)],
        [cert2Guion(x.rector_celular)], [cert2Guion(x.rector_correo)], [x.cambio ? 'Sí' : 'No']]),
      firma: { linea: '______________________________________', nombre: datos.alcalde_nombre || '',
        resto: ['C.C. ______________________', `Alcalde Municipal de ${muni}`, 'Fecha de firma: ____ / ____ / ________'] },
      nota: 'Este documento lo genera la aplicación con la información registrada. Puede trasladarse al formato oficial de la alcaldía ' +
        'sin modificar su contenido, conservando las dos tablas completas y el código de verificación. Debe firmarse y cargarse en la ' +
        'aplicación como un solo PDF con todas sus páginas. Si después de generarlo se modifica cualquier dato, este documento deja de ' +
        'ser válido: el código de verificación cambia y se debe generar y cargar uno nuevo.',
      codigo,
      generado: new Date(fecha).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }),
    };
  }

  /* Tabla de Word. Las dos primeras filas (código y títulos) se repiten en cada página: el código viaja al copiar la tabla.
     Cada celda es una lista de líneas (un párrafo por línea). */
  function cert2Tabla(columnas, anchos, centradas, encabezado, filas, anchoUtil){
    const borde = l => `<w:${l} w:val="single" w:sz="4" w:space="0" w:color="8A9396"/>`;
    const celda = (lineas, o) => `<w:tc><w:tcPr><w:tcW w:w="${Math.round(o.pct * 50)}" w:type="pct"/>` +
      (o.span ? `<w:gridSpan w:val="${o.span}"/>` : '') +
      (o.sinBordes ? '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:right w:val="nil"/></w:tcBorders>' : '') +
      (o.fondo ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fondo}"/>` : '') +
      `</w:tcPr>${lineas.map(l => wParrafo(l, { tam: 7, despues: 0, negrita: o.negrita, centro: o.centro, color: o.color })).join('')}</w:tc>`;
    const fila = (celdas, enc) => `<w:tr><w:trPr><w:cantSplit/>${enc ? '<w:tblHeader/>' : ''}</w:trPr>${celdas}</w:tr>`;
    const filaCodigo = fila(celda([encabezado], { pct: 100, span: columnas.length, sinBordes: true, color: '444444' }), true);
    const filaTitulos = fila(columnas.map((c, i) => celda([c], { pct: anchos[i], negrita: true, fondo: 'E8ECEA' })).join(''), true);
    const cuerpo = filas.map(f => fila(f.map((v, i) => celda(v, { pct: anchos[i], centro: centradas.includes(i) })).join(''), false)).join('');
    return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borde).join('') + '</w:tblBorders>' +
      '<w:tblCellMar><w:left w:w="57" w:type="dxa"/><w:right w:w="57" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0"/></w:tblPr>' +
      `<w:tblGrid>${anchos.map(p => `<w:gridCol w:w="${Math.round(anchoUtil * p / 100)}"/>`).join('')}</w:tblGrid>` +
      filaCodigo + filaTitulos + cuerpo + '</w:tbl>' + wParrafo('', { despues: 0 });
  }

  function descargarWordCorte2(datos, codigo, fecha){
    const url = URL.createObjectURL(new Blob([cert2Docx(datos, codigo, fecha)],
      { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    const a = document.createElement('a');
    a.href = url; a.download = `Certificación corte 2 ${datos.municipio} ${codigo}.docx`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function cert2Docx(datos, codigo, fecha){
    const t = cert2Textos(datos, codigo, fecha);
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const R = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const ANCHO_UTIL = 15840 - 2 * 794;   // carta horizontal, en veinteavos de punto

    const body = [
      wParrafo(t.titulo, { centro: true, negrita: true, tam: 12, despues: 0 }),
      wParrafo(t.municipio, { centro: true, tam: 10, despues: 10 }),
      ...t.parrafos.map(p => wParrafo(p, { justificado: true })),
      wParrafo(t.resumen, { justificado: true, negrita: true, tam: 9 }),
      ...t.municipales.map(x => wParrafo(x, { justificado: true, tam: 9 })),
      wParrafo('1. Sedes educativas', { negrita: true, antes: 4, despues: 3, conSiguiente: true }),
      cert2Tabla(CERT2_COL_SEDES, CERT2_ANCHO_SEDES, CERT2_CENTRO_SEDES, t.encabezado, t.filas, ANCHO_UTIL),
      ...(t.noRequiere.length ? [wParrafo('Sedes que no requieren intervención, según la alcaldía', { negrita: true, antes: 4, despues: 3, conSiguiente: true }),
        ...t.noRequiere.map(x => wParrafo(x, { justificado: true, tam: 9, despues: 2 }))] : []),
      wParrafo('2. Rectores por institución educativa', { negrita: true, antes: 4, despues: 3, conSiguiente: true }),
      cert2Tabla(CERT2_COL_IE, CERT2_ANCHO_IE, CERT2_CENTRO_IE, t.encabezado, t.filasIE, ANCHO_UTIL),
      wParrafo(t.firma.linea, { antes: 40, despues: 0, conSiguiente: true }),
      wParrafo(t.firma.nombre, { negrita: true, despues: 0, conSiguiente: true }),
      ...t.firma.resto.map((l, i, a) => wParrafo(l, { despues: 0, conSiguiente: i < a.length - 1 })),
      wParrafo(t.nota, { justificado: true, cursiva: true, tam: 8, antes: 12 }),
      wParrafo([['Código de verificación: '], [t.codigo, { negrita: true }], [' · Generado por la aplicación el ' + t.generado]], { tam: 8, color: '555555' }),
    ].join('');

    const documento = `${XML}<w:document xmlns:w="${W}"><w:body>${body}<w:sectPr>` +
      '<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>' +
      '<w:pgMar w:top="624" w:right="794" w:bottom="794" w:left="794" w:header="397" w:footer="397" w:gutter="0"/></w:sectPr></w:body></w:document>';
    const estilos = `${XML}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr>` +
      '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="19"/><w:szCs w:val="19"/>' +
      '<w:lang w:val="es-CO" w:eastAsia="es-CO" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr>' +
      '<w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/>' +
      '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
    const tipos = `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>';
    const relaciones = `${XML}<Relationships xmlns="${R}"><Relationship Id="rId1" ` +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    const relacionesDoc = `${XML}<Relationships xmlns="${R}"><Relationship Id="rId1" ` +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';

    const utf8 = new TextEncoder();
    return zipSinComprimir([
      ['[Content_Types].xml', tipos], ['_rels/.rels', relaciones], ['word/document.xml', documento],
      ['word/_rels/document.xml.rels', relacionesDoc], ['word/styles.xml', estilos],
    ].map(([nombre, xml]) => ({ nombre, datos: utf8.encode(xml) })));
  }
