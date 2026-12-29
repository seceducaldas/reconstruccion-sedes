/* app/js/copi_pregunta.js — «Pregúntele a Copi» (idea 10.3, 2026-12-09). Responde preguntas como «¿cuántas sedes faltan en Samaná?» con los datos
   del tablero (backend tableroPlan). No usa inteligencia artificial ni manda la pregunta a ningún servidor: todo se resuelve en el navegador.
   Script clásico: ámbito global compartido; prefijo cpq / CPQ_. Entrada pública: copiResponder(texto) → Promise<html> y COPI_EJEMPLOS.
   Lo llama copi.js (panel de Copi, solo con sesión). Usa: backend, sesion, rol, esc, cop. */

  const COPI_EJEMPLOS = ['¿Cuántas sedes faltan en Samaná?', '¿Cuántos estudiantes hay en sedes afectadas en Caldas?', '¿Cuántas obras terminadas hay?'];
  const CPQ_VIGENCIA_MS = 60 * 1000;
  let cpqCache = null, cpqCacheT = 0, cpqPendiente = null;

  const cpqNorm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const cpqNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const cpqPl = (n, uno, varios) => cpqNum(n) + ' ' + (Number(n) === 1 ? uno : varios);
  const cpqNombre = s => s === 'Caldas' ? s : String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y|La|Las|El)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
  const cpqSuma = (o, k, n) => { o[k] = (o[k] || 0) + (n == null ? 1 : n); };
  const cpqUnir = (a, b) => { Object.keys(b || {}).forEach(k => cpqSuma(a, k, b[k])); return a; };

  // Las del Top 140 no las responde la alcaldía (2026-12-18). Los totales del servidor las traen en `clas`.
  // Sin afectación: no la responde la alcaldía (Corte2.gs::_c2SinAfect, 2026-12-28).
  const cpqEsTop = v => /^PRIORIDAD 1\b|TOP 140$/.test(v || ''); // el nombre de hoy y el de antes del 2026-12-28
  const cpqSinAf = f => !cpqEsTop(f.clasificacion) && /^Nivel\s*5/i.test(f.nivel || '');
  const cpqTop = g => (g.top != null ? g.top : Object.keys(g.clas || {}).reduce((s, k) => s + (cpqEsTop(k) ? Number(g.clas[k]) || 0 : 0), 0));

  // Mismas cuentas que _planTableroAgregado (Plan.gs), sobre las filas de un municipio.
  function cpqAgregar(municipio, filas){
    const g = { municipio, n: 0, si: 0, no: 0, snr: 0, valor: 0, nValor: 0, term: 0, niv14: 0, porAtender: 0, matAfect: 0, mat: 0, aut: 0, top: 0, sa: 0, sa_c2: 0,
      niveles: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, estados: {}, quien: {}, cambios: {} };
    filas.forEach(f => {
      const si = f.tiene_intervencion === 'Sí', no = f.tiene_intervencion === 'No', est = si ? (['Planeación', 'Contratación', 'Ejecución', 'Terminada'].includes(f.estado) ? f.estado : 'Sin estado') : no ? 'Sin intervención' : 'Sin respuesta';
      const m = /(\d)/.exec(String(f.nivel || '')), niv = m ? Number(m[1]) : 0, val = Number(f.valor) > 0 ? Number(f.valor) : 0, mat = Number(f.matricula) || 0;
      g.n++; g.mat += mat;
      if (f.autorizado === 'SI') g.aut++;
      if (cpqEsTop(f.clasificacion)) g.top++;
      if (cpqSinAf(f)){ g.sa++; if (f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2') g.sa_c2++; }
      if (niv >= 1 && niv <= 5) g.niveles[niv]++;
      if (si) g.si++; else if (no) g.no++; else g.snr++;
      if (val){ g.valor += val; g.nValor++; }
      if (est === 'Terminada') g.term++;
      if (niv >= 1 && niv <= 4){ g.niv14++; g.matAfect += mat; if (!si) g.porAtender++; }
      cpqSuma(g.estados, est);
      if (si && !f.sec) cpqSuma(g.quien, f.quien || 'Sin dato');
      cpqSuma(g.cambios, f.cambio_c1_c2 || 'sin_respuesta_c2');
    });
    return g;
  }

  function cpqCaldas(lista){
    const g = { municipio: 'Caldas', n: 0, si: 0, no: 0, snr: 0, valor: 0, nValor: 0, term: 0, niv14: 0, porAtender: 0, matAfect: 0, mat: 0, aut: 0, top: 0, sa: 0, sa_c2: 0, niveles: {}, estados: {}, quien: {}, cambios: {} };
    lista.forEach(x => {
      ['n', 'si', 'no', 'snr', 'valor', 'nValor', 'term', 'niv14', 'porAtender', 'matAfect', 'mat', 'aut', 'sa', 'sa_c2'].forEach(k => { g[k] += Number(x[k]) || 0; });
      g.top += cpqTop(x);
      cpqUnir(g.niveles, x.niveles); cpqUnir(g.estados, x.estados); cpqUnir(g.quien, x.quien); cpqUnir(g.cambios, x.cambios);
    });
    return g;
  }

  // Trae el tablero (con memoria de 60 s) y lo deja como { por: {NOMBRE: agregado}, etapas, generado, propio }.
  async function cpqDatos(){
    if (cpqCache && Date.now() - cpqCacheT < CPQ_VIGENCIA_MS) return cpqCache;
    if (cpqPendiente) return cpqPendiente;
    cpqPendiente = (async () => {
      try {
        const r = await backend('tableroPlan', { token: sesion.token });
        if (!r || !r.ok) throw new Error((r && r.error) || 'sin datos');
        const por = {}, filasPor = {};
        (r.filas || []).forEach(f => { (filasPor[f.municipio] = filasPor[f.municipio] || []).push(f); });
        Object.keys(filasPor).forEach(m => { por[m] = cpqAgregar(m, filasPor[m]); });
        (r.agregados || []).forEach(a => { if (!por[a.municipio]) por[a.municipio] = Object.assign({ mat: 0, aut: 0, niveles: {}, quien: {}, estados: {}, cambios: {} }, a); });
        const etapas = {}; (r.municipios || []).forEach(m => { etapas[m.municipio] = m.etapa_corte2; });
        cpqCache = { por, etapas, generado: r.generado ? new Date(r.generado).getTime() : Date.now(), cargado: Date.now() };
        cpqCacheT = Date.now();
        return cpqCache;
      } finally { cpqPendiente = null; }
    })();
    return cpqPendiente;
  }

  const CPQ_TEMAS = [
    ['corte', /corte 2|segundo corte|certific|respond/],
    ['valor', /valor|plata|dinero|cuesta|cost|invert|recurso|pesos/],
    ['matricula', /matricula|estudiant|alumn|nino/],
    ['autoriza', /autoriza/],
    ['termin', /termin|acab/],
    ['obra', /ejecucion|obra|constru/],
    ['falta', /falta|sin interven|nadie|pendiente|atender/],
    ['nivel', /nivel|colapso|riesgo|dano|afectad/],
    ['interven', /interven|quien(es)? (esta|estan|hace|hacen|constru|arregl|repar|financ|pone|ponen|paga|pagan|apoya|apoyan|ayuda|ayudan)/],
    ['resumen', /cuant|sede|como va|resumen/] ];

  function cpqNoSe(){
    return `<p>Todavía no sé responder eso. Pregúnteme por sedes, estudiantes, obras, valor, autorizaciones o el segundo corte, y si quiere, por un municipio.</p>`
      + `<ul>${COPI_EJEMPLOS.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`;
  }

  function cpqRespuesta(tema, g, M, caldas, d){
    const e = g.estados || {}, n = g.n, r = n - ((g.cambios || {}).sin_respuesta_c2 || 0);
    switch (tema){
      case 'corte': {
        if (caldas){ const c = Object.values(d.etapas).filter(x => x === 'cargada').length, t = Object.keys(d.etapas).length || 26;
          return `${cpqNum(c)} de ${t} municipios ${c === 1 ? 'cargó' : 'cargaron'} el certificado del corte 2; hay respuesta para ${cpqNum(r - (g.sa_c2 || 0))} de ${cpqNum(n - cpqTop(g) - (g.sa || 0))} sedes.`; }
        return `${esc(M)} respondió ${cpqNum(r - (g.sa_c2 || 0))} de ${cpqNum(n - cpqTop(g) - (g.sa || 0))} sedes del segundo corte ` + (d.etapas[g.municipio] === 'cargada' ? 'y ya cargó su certificado.' : 'y le falta cargar el certificado.');
      }
      case 'valor': return `Las alcaldías reportan obras por ${esc(cop(g.valor))} en ${cpqPl(g.nValor, 'sede', 'sedes')} de ${esc(M)}.`;
      case 'matricula': return `${esc(M)} tiene ${cpqNum(g.mat)} estudiantes en sus ${cpqNum(n)} sedes; ${cpqNum(g.matAfect)} estudian en sedes con afectación de nivel 1 a 4.`;
      case 'autoriza': return `En ${esc(M)}, ${cpqPl(g.aut, 'sede está autorizada', 'sedes están autorizadas')} para prestar el servicio y ${cpqNum(n - g.aut)} no.`;
      case 'termin': return `En ${esc(M)} hay ${cpqPl(g.term, 'sede', 'sedes')} con la obra terminada.`;
      case 'obra': return `En ${esc(M)}: ${cpqNum(e['Planeación'])} en planeación, ${cpqNum(e['Contratación'])} en contratación, ${cpqNum(e['Ejecución'])} en ejecución y ${cpqNum(e['Terminada'])} terminadas.`;
      case 'falta': return `En ${esc(M)} hay ${cpqPl(g.niv14, 'sede', 'sedes')} con afectación de nivel 1 a 4. ${g.niv14 === 1 ? 'De ella' : 'De ellas'}, ${cpqNum(g.porAtender)} ${g.porAtender === 1 ? 'no tiene' : 'no tienen'} una intervención reportada.`
        + (g.snr > 0 ? ` Además, ${cpqPl(g.snr, 'sede no tiene', 'sedes no tienen')} respuesta de la alcaldía.` : '');
      case 'nivel': { const v = g.niveles || {}; return `En ${esc(M)}: nivel 1, ${cpqNum(v[1])}; nivel 2, ${cpqNum(v[2])}; nivel 3, ${cpqNum(v[3])}; nivel 4, ${cpqNum(v[4])}; nivel 5 (sin afectación), ${cpqNum(v[5])} sedes.`; }
      case 'interven': {
        const top = Object.keys(g.quien || {}).sort((a, b) => g.quien[b] - g.quien[a] || a.localeCompare(b, 'es')).slice(0, 3);
        return `En ${esc(M)}, ${cpqPl(g.si, 'sede tiene', 'sedes tienen')} intervención, ${cpqNum(g.no)} no ${g.no === 1 ? 'tiene' : 'tienen'} y ${cpqNum(g.snr)} no ${g.snr === 1 ? 'tiene' : 'tienen'} respuesta.`
          + (top.length ? ` Quienes intervienen en más sedes: ${top.map(k => `${esc(k)} (${cpqNum(g.quien[k])})`).join(', ')}.` : '');
      }
      default: return `${esc(M)} tiene ${cpqNum(n)} sedes en el plan: ${cpqNum(g.si)} con intervención (${cpqNum(g.term)} terminadas) y ${cpqNum(g.porAtender)} con afectación de nivel 1 a 4 sin intervención reportada.`;
    }
  }

  async function copiResponder(texto){
    const t = cpqNorm(texto);
    let d;
    try { d = await cpqDatos(); }
    catch (err) { return '<p>No pude traer los datos ahora. Intente de nuevo en un momento.</p>'; }
    const nombres = Object.keys(d.por);
    // Municipio: el nombre más largo que aparezca en la pregunta.
    const hit = nombres.filter(m => (' ' + t + ' ').includes(' ' + cpqNorm(m) + ' ')).sort((a, b) => b.length - a.length)[0];
    const quiereCaldas = /\b(caldas|departamento)\b/.test(t);
    const tema = (CPQ_TEMAS.find(x => x[1].test(t)) || [])[0];
    if (!hit && !quiereCaldas){
      // «en X» al final de la pregunta con un nombre que no es un municipio del plan.
      const m = /\ben (?:el |la |los |las )?(?:municipio de )?([a-z0-9 ]{2,40})$/.exec(t);
      const cand = m ? m[1].trim() : '';
      const palabras = cand.split(' ');
      const comun = /\b(plan|sede|sedes|total|general|corte|zona|obra|obras|nivel|riesgo|afectacion|afectad\w*|ejecucion|construccion|planeacion|contratacion|proceso|curso|datos|sistema|aplicativo|momento|hoy|cada|todo|todos|estos|marcha|sismo|interven\w*|municipios)\b/;
      if (cand && palabras.length <= 3 && !comun.test(cand) && !CPQ_TEMAS.some(x => x[1].test(cand)))
        return `<p>No encontré ${esc(cand)} entre los 26 municipios del plan.</p>`;
    }
    if (!tema) return cpqNoSe();
    let M, g, caldas = false;
    if (hit){ g = d.por[hit]; M = cpqNombre(hit); }
    else if (quiereCaldas || (typeof rol !== 'undefined' && rol !== 'alcalde') || !sesion || !d.por[String(sesion.alcance || '').toUpperCase()]){ g = cpqCaldas(nombres.map(k => d.por[k])); M = 'Caldas'; caldas = true; }
    else { const k = String(sesion.alcance).toUpperCase(); g = d.por[k]; M = cpqNombre(k); }
    const min = Math.max(0, Math.round((Date.now() - d.generado) / 60000));
    const hace = min < 1 ? 'Datos de hace menos de un minuto.' : `Datos de hace ${cpqNum(min)} ${min === 1 ? 'minuto' : 'minutos'}.`;
    return `<p>${cpqRespuesta(tema, g, M, caldas, d)}</p><p class="copi-nota">Sobre las ${cpqNum(g.n)} sedes oficiales activas de ${esc(M)} en el plan (sin Manizales). ${hace}</p>`;
  }
