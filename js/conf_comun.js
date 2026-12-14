/* app/js/conf_comun.js — Lo que el corte 1 (D-48) comparte con el panel de la Secretaría (avance.js), el certificado
   (certificado.js) y la cabecera. Separado de confirmacion.js el 2026-12-10, cuando se retiró la pantalla del alcalde
   del corte 1 (revisión integral, S3; esa pantalla quedó en app/_retirado/). Script clásico. */

  /* Opciones del oficio de la jefatura, idénticas a backend/Confirmaciones.gs.
     El servidor las vuelve a validar: estas solo arman la pantalla. */
  const CONF_SI = 'Sí', CONF_NO = 'No';
  const CONF_QUIEN = ['Alcaldía', 'IE con recursos de gratuidad', 'Ministerio de Educación (MEN)', 'FFIE', 'UNGRD',
    'Póliza / aseguradora', 'Donante', 'Cofinanciación (varias entidades)', 'Cooperación / sector privado'];
  const CONF_QUIEN_CON_NOMBRE = ['Donante', 'Cofinanciación (varias entidades)', 'Cooperación / sector privado'];
  const CONF_ESTADOS_OBRA = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
  const CONF_NOMBRE_MAX = 200;
  const CERT_MAX_BYTES = 10 * 1024 * 1024;

  // Nivel de afectación como lo lista el oficio (el censo lo trae en mayúsculas).
  const NIVEL_OFICIO = { 1: '1. Colapso total o parcial (PRIORITARIO)', 2: '2. Riesgo inminente de colapso (PRIORITARIO)',
    3: '3. Afectaciones estructurales o funcionales parciales', 4: '4. Afectaciones menores', 5: '5. Sin afectación',
    7: '7. Sin revisar' };
  const nivelTexto = s => NIVEL_OFICIO[tipoNum(s)] || s.tipo_censo || 'Sin clasificar en el censo';
  const nivelHtml = s => { const t = tipoNum(s); return (t === 1 || t === 2 ? tipoChipNum(t) + ' ' : '') + esc(nivelTexto(s)); };

  // Estado de un municipio: lo calcula el servidor (_confEstadoMunicipio).
  // Clases: e-* son las de estilos.css; c-* las del rediseño claro (claro.css), que van por paso de la ruta:
  // «Falta generar» y «Falta cargar» son el mismo paso («Falta firmar y cargar») y llevan el mismo color.
  const ESTADO_CONF = {
    SIN_EMPEZAR: ['e-pend c-sin', 'Sin empezar'],
    EN_DILIGENCIAMIENTO: ['e-rad c-res', 'En diligenciamiento'],
    POR_GENERAR: ['e-rad c-pdf', 'Falta generar la certificación'],
    GENERADA: ['e-ver c-pdf', 'Falta cargar la certificación firmada'],
    CARGADA: ['e-apr c-car', 'Certificación cargada'],
    DESACTUALIZADA: ['e-err c-des', 'Certificación desactualizada'],
  };
  const estadoConfBadge = m => { const [c, t] = ESTADO_CONF[m && m.estado] || ['e-pend', '—']; return `<span class="est ${c}">${esc(t)}</span>`; };

  /* Los 4 pasos de la ruta de un alcalde (rediseño claro, 2026-10-01). Cada paso tiene su color y ese color se repite en
     todo lo que lo muestra: el panel de la Secretaría (avance.js) y la pantalla del alcalde. Solo agrupan los estados de
     arriba; no hay estados nuevos. «des» (desactualizada) es parte de «pdf», pero lleva su propio color de aviso. */
  const CONF_ETAPAS = [
    { p: 'sin', titulo: 'Sin empezar', desc: 'Ninguna sede respondida', estados: ['SIN_EMPEZAR'] },
    { p: 'res', titulo: 'Respondiendo', desc: 'Tienen sedes por responder', estados: ['EN_DILIGENCIAMIENTO'] },
    { p: 'pdf', titulo: 'Falta firmar y cargar', desc: 'Respondieron todas sus sedes', estados: ['DESACTUALIZADA', 'GENERADA', 'POR_GENERAR'] },
    { p: 'car', titulo: 'Certificación cargada', desc: 'Firmada y en el sistema', estados: ['CARGADA'] } ];
  const CONF_ETAPA_DE = {};
  CONF_ETAPAS.forEach(e => e.estados.forEach(s => { CONF_ETAPA_DE[s] = e.p; }));
  const colorConf = estado => estado === 'DESACTUALIZADA' ? 'des' : (CONF_ETAPA_DE[estado] || 'sin');


  let CONF = null;          // respuesta de listarConfirmaciones: {sedes, municipios, alcalde?}
  let confCargadoEn = 0;
  let confError = '';
  let promesaConf = null;

  function cargarConfirmaciones(){
    if (promesaConf) return promesaConf;
    promesaConf = (async () => {
      try {
        const r = await backend('listarConfirmaciones', { token: sesion.token });
        if (r && r.ok && Array.isArray(r.sedes)){ CONF = r; confError = ''; confCargadoEn = Date.now(); }
        else confError = (r && r.error) || 'No se pudo consultar el servidor.';
      } catch (err) {
        confError = err.message || 'No se pudo contactar el servidor.';
      }
    })().finally(() => { promesaConf = null; });
    return promesaConf;
  }


  function historialConfHtml(m, soloSiHayVarias){
    const cargadas = (m.certificaciones || []).filter(c => c.evento === 'CARGADO');
    if (!cargadas.length || (soloSiHayVarias && cargadas.length < 2)) return '';
    const vigente = m.cargado && m.cargado.id_certificacion;
    return `<details class="conf-hist"><summary>Certificaciones cargadas (${cargadas.length})</summary><div class="scroll"><table>
      <thead><tr><th>Cargada</th><th>Por</th><th>Código</th><th class="n">Tamaño</th><th>Vigencia</th><th><span class="sr">Descargar</span></th></tr></thead>
      <tbody>${cargadas.map(c => `<tr><td>${esc(new Date(c.fecha).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }))}</td>
        <td>${esc(c.correo)}</td><td class="mono">${esc(c.codigo_verificacion)}</td><td class="n">${tamanoTexto(c.tamano_bytes)}</td>
        <td>${c.id_certificacion === vigente ? '<span class="est e-apr">Vigente</span>' : '<span class="est e-pend">Reemplazada</span>'}</td>
        <td><button class="b sec mini" type="button" data-descargar="${esc(c.id_certificacion)}">Descargar</button></td></tr>`).join('')}</tbody>
      </table></div></details>`;
  }


  const tamanoTexto = b => { b = Number(b) || 0; return b >= 1048576 ? `${formatNum(b / 1048576, 1)} MB` : `${formatNum(Math.max(1, Math.round(b / 1024)), 0)} KB`; };

  // Descarga un PDF cargado (Secretaría: cualquiera).
  async function descargarCertificadoUI(id, btn){
    const soltar = ocupar(btn, 'Descargando…');
    try {
      const r = await backend('descargarCertificado', { token: sesion.token, id_certificacion: id });
      if (!r.ok){ avisar(r.error || 'No se pudo descargar la certificación.', 'error'); return; }
      const bin = atob(r.contenido_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = r.nombre || 'certificacion.pdf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      avisar(err.message || 'No se pudo contactar el servidor.', 'error');
    } finally {
      soltar();
    }
  }

  function olvidarConfirmaciones(){ CONF = null; confCargadoEn = 0; confError = ''; }
