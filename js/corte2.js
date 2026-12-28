/* app/js/corte2.js — Corte 2 · Actualización de diciembre: pantalla del alcalde (D-56, D-57, D-63; plan §2.4 y §5.2).
   Script clásico: comparte el ámbito global con los demás. Todos sus nombres llevan el prefijo c2 / C2_.
   Entrada pública: pintarCorte2(contenedor, opciones?)
     · Alcalde: pintarCorte2(el)                       → cinco pasos en un solo módulo (quién responde, sedes, rectores, valores opcionales, certificado).
     · Interno: pintarCorte2(el, {municipio:'ANSERMA'}) → solo lectura del municipio.
   Desde 2026-12-02 (distribución del SIGE): las sedes son una bandeja y cada una se responde en una ventana (marco.js: ventana, encabezado, ic).
   El menú usa c2PasoActual() y c2AbrirPaso(paso).
   Acciones del backend: listarCorte2, guardarCorte2, generarCertificado2, subirCertificado2, descargarCertificado2.
   Usa de otros archivos: esc, avisar, ocupar, mostrarDialogo, confirmar, backend, sesion (nucleo/avisos/transporte)
   y descargarWordCorte2 (certificado2.js). Todas las reglas se vuelven a validar en el servidor. */

  const C2_MIN = '2026-08-10';          // el sismo
  const C2_MAX_TERM = '2028-12-31';
  const C2_FECHAS = ['fecha_planeacion', 'fecha_contratacion', 'fecha_ejecucion'];
  const C2_TIT_FECHA = { fecha_planeacion: 'Inicio de planeación', fecha_contratacion: 'Inicio de contratación', fecha_ejecucion: 'Inicio de ejecución' };
  const C2_MAX_PDF = 10 * 1024 * 1024;
  const C2_ETAPAS = {
    sin_empezar: ['sin', 'Sin empezar'], respondiendo: ['res', 'Respondiendo'], falta_cargar: ['pdf', 'Falta firmar y cargar'],
    cargada: ['car', 'Certificación cargada'], desactualizada: ['des', 'Certificación desactualizada'] };
  const C2_CAMPOS_CONOCIDOS = ['observacion', 'tiene_intervencion', 'estado_obra', 'aportes', 'fecha_planeacion', 'fecha_contratacion', 'fecha_ejecucion', 'fechas', 'fecha_terminacion', 'incluir_plan', 'justificacion_plan'];

  let c2Raiz = null;        // contenedor de esta pantalla
  let c2D = null;           // respuesta de listarCorte2
  let c2Idx = {};           // dane_sede -> sede
  let c2Opc = {};
  let c2Solo = false;       // true: nada se puede cambiar (fuera de plazo, o un interno mirando)
  let c2Ed = {};            // dane_sede -> borrador sin guardar
  let c2Err = {};           // dane_sede -> [{campo,mensaje}] devueltos por el servidor
  let c2Mostrar = {};       // dane_sede -> true cuando ya intentó guardar (se muestran los faltantes)
  let c2RecEd = {};         // dane_ie -> {modo:'ok'|'corregir', rector_*}
  let c2RecErr = {};        // dane_ie -> errores del servidor
  let c2RecMostrar = {};
  let c2Mu = null;          // borrador de «quién responde» {nombre, cargo, celular, correo}; null = sin cambios
  let c2Val = null;         // borrador de los dos valores del municipio {valor_estimado, valor_invertido} (texto con puntos); null = sin cambios
  let c2MuErr = {};         // campo -> mensaje
  let c2Paso = 'sedes';
  let c2Filtro = 'todas';
  let c2Busca = '';
  let c2FormatoCodigo = ''; // código para el que marcó «ya pasé el contenido a mi formato» (solo en pantalla, como D-53)
  let c2Temporizador = null;
  let c2AvisoSalida = false;
  let c2TopForm = null;     // dane_sede del Top 140 con el formulario «Solicitar cambio» abierto

  /* ─── utilidades ─── */

  const c2Num = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const c2Pesos = n => '$ ' + c2Num(n);
  const c2Plural = (n, uno, varios) => `${c2Num(n)} ${n === 1 ? uno : varios}`;
  const c2Sin = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function c2Hoy(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function c2FechaTxt(f){ if (!f) return '—'; const [a, m, d] = String(f).slice(0, 10).split('-'); return `${d}/${m}/${a}`; }
  function c2FechaHora(f){ const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }); }
  const c2Tam = b => { b = Number(b) || 0; return b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${c2Num(Math.max(1, Math.round(b / 1024)))} KB`; };

  // «1.500.000» → 1500000. null = vacío, NaN = no se entiende.
  function c2ParseValor(t){
    let s = String(t == null ? '' : t).replace(/[$\s]/g, '');
    if (!s) return null;
    if (s.includes(',')){ const [e, dec] = s.split(','); if (/^0*$/.test(dec || '')) s = e; else return NaN; }
    s = s.replace(/\./g, '');
    return /^\d+$/.test(s) ? Number(s) : NaN;
  }
  // Escribe el valor con puntos de mil mientras la persona teclea y conserva la posición del cursor.
  function c2FormatearCampo(el){
    const antes = el.value.slice(0, el.selectionStart || 0).replace(/\D/g, '').length;
    const dig = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const txt = dig ? c2Num(Number(dig)) : '';
    el.value = txt;
    let n = 0, pos = 0;
    while (pos < txt.length && n < antes){ if (/\d/.test(txt[pos])) n++; pos++; }
    try { el.setSelectionRange(pos, pos); } catch (e) {}
  }

  const c2Vacio = () => ({ modo: '', obs: '', incluir: '', just: '', tiene_intervencion: '', estado_obra: '', aportes: [], fecha_planeacion: '', fecha_contratacion: '',
    fecha_ejecucion: '', fecha_terminacion: '' });
  const C2_JUST_MIN = 15, C2_JUST_MAX = 1000; // los mismos del servidor
  const c2AporteVacio = () => ({ tipo: '', nombre: '', valor: '' });
  const c2Estados = () => (c2D && c2D.estados) || ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
  const c2ConNombre = tipo => ((c2D && c2D.entidades_con_nombre) || []).includes(tipo);
  // Donantes (2026-12-04): se registran una vez con su contacto y en las demás sedes solo se eligen.
  const c2EsDonante = tipo => ((c2D && c2D.tipos_donante) || []).includes(tipo);
  const c2Donantes = tipo => ((c2D && c2D.donantes) || []).filter(d => d.tipo === tipo);
  const c2DonDe = a => c2Donantes(a.tipo).find(d => c2Sin(d.nombre) === c2Sin(String(a.nombre || '').trim().replace(/\s+/g, ' ')));
  const c2Cert = () => (c2D && c2D.certificacion) || { etapa: 'sin_empezar', generado: null, cargado: null };

  // «¿Está de acuerdo con lo registrado?» (muestra aprobada): si | no | ya (ya fue reconstruida) | nuevo (sin registro anterior).
  // no_requiere se ofreció el 2026-12-19 y se retiró el 2026-12-20: ya no se puede elegir, pero lo guardado se sigue viendo y su certificado sigue valiendo.
  // Las respuestas de antes de esta pregunta no la traen: se deduce comparando con lo registrado.
  const C2_MODOS = ['si', 'no', 'ya', 'nuevo', 'no_requiere'];
  const c2NoReq = s => !!(s.respuesta && s.respuesta.acuerdo === 'no_requiere');
  const c2PideMotivo = m => m === 'no' || m === 'no_requiere';
  const c2ModoDe = (r, c1) => (C2_MODOS.includes(r.acuerdo) ? r.acuerdo : !c1 ? 'nuevo'
    : r.tiene_intervencion === c1.tiene_intervencion && (r.estado_obra || '') === (c1.estado_obra || '') ? 'si' : r.estado_obra === 'Terminada' ? 'ya' : 'no');
  function c2DeRespuesta(r, c1){
    return { modo: c2ModoDe(r, c1), obs: r.observacion || '', incluir: r.incluir_plan || '', just: r.justificacion_plan || '', tiene_intervencion: r.tiene_intervencion, estado_obra: r.estado_obra || '',
      aportes: (r.aportes || []).map(a => ({ tipo: a.entidad_tipo, nombre: a.entidad_nombre || '', valor: a.valor_aporte == null ? '' : c2Num(a.valor_aporte) })),
      fecha_planeacion: r.fecha_planeacion || '', fecha_contratacion: r.fecha_contratacion || '', fecha_ejecucion: r.fecha_ejecucion || '',
      fecha_terminacion: r.fecha_terminacion || '' };
  }
  // El borrador, ya limpio, en la forma que espera guardarCorte2.
  function c2Payload(dane, d){
    const base = { dane_sede: dane, acuerdo: d.modo, observacion: c2PideMotivo(d.modo) ? String(d.obs || '').trim() : '', tiene_intervencion: d.tiene_intervencion };
    // Sin intervención: ¿pide entrar en los futuros planes? y por qué (2026-12-20, propuesta del jefe).
    if (d.tiene_intervencion === 'No' && d.modo !== 'no_requiere') Object.assign(base, { incluir_plan: d.incluir || '', justificacion_plan: String(d.just || '').trim() });
    if (d.tiene_intervencion !== 'Sí')
      return Object.assign(base, { estado_obra: '', aportes: [], fecha_planeacion: '', fecha_contratacion: '', fecha_ejecucion: '', fecha_terminacion: '', terminacion_estimada: false });
    const k = c2Etapa(d);
    const f = c => (k >= 0 && C2_FECHAS.indexOf(c) <= k ? d[c] || '' : '');
    return Object.assign(base, { estado_obra: d.estado_obra,
      aportes: d.aportes.map(a => { const v = c2ParseValor(a.valor);
        return { entidad_tipo: a.tipo, entidad_nombre: c2ConNombre(a.tipo) ? String(a.nombre || '').trim() : '', valor_aporte: v == null || isNaN(v) ? null : v }; }),
      fecha_planeacion: f('fecha_planeacion'), fecha_contratacion: f('fecha_contratacion'), fecha_ejecucion: f('fecha_ejecucion'),
      fecha_terminacion: d.fecha_terminacion || '', terminacion_estimada: d.estado_obra !== 'Terminada' && !!d.fecha_terminacion });
  }
  const c2Firma = (dane, d) => JSON.stringify(c2Payload(dane, d));
  // Índice de la etapa actual entre planeación (0), contratación (1) y ejecución (2); Terminada cuenta como ejecución.
  function c2Etapa(d){ const i = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'].indexOf(d.estado_obra); return i < 0 ? -1 : Math.min(i, 2); }

  function c2Normalizar(d){
    if (d.tiene_intervencion !== 'Sí'){ d.estado_obra = ''; d.aportes = []; C2_FECHAS.forEach(c => { d[c] = ''; }); d.fecha_terminacion = ''; return; }
    const k = c2Etapa(d);
    C2_FECHAS.forEach((c, i) => { if (i > k) d[c] = ''; });
  }

  // Quién interviene, como lo calcula el servidor: una entidad → esa; dos o más → cofinanciación.
  function c2Quien(d){
    const con = d.aportes.filter(a => a.tipo);
    if (!con.length) return '';
    if (con.length > 1) return 'Cofinanciación (varias entidades)';
    return con[0].tipo + (c2ConNombre(con[0].tipo) && String(con[0].nombre || '').trim() ? ' — ' + String(con[0].nombre).trim() : '');
  }
  function c2Total(d){
    let suma = 0, sin = 0;
    d.aportes.forEach(a => { const v = c2ParseValor(a.valor); if (v == null || isNaN(v)) sin++; else suma += v; });
    return { suma, sin };
  }

  /* ─── reglas del corte 2 (§2.4), las mismas del servidor ─── */

  function c2Validar(d){
    const e = [], err = (campo, mensaje) => e.push({ campo, mensaje });
    if (d.modo === 'no' && !String(d.obs || '').trim()) err('observacion', 'Escriba qué no está bien.');
    if (d.modo === 'no_requiere' && !String(d.obs || '').trim()) err('observacion', 'Explique por qué la sede no requiere intervención.');
    if (d.tiene_intervencion !== 'Sí' && d.tiene_intervencion !== 'No'){ err('tiene_intervencion', 'Responda Sí o No.'); return e; }
    if (d.tiene_intervencion === 'No'){
      if (d.modo === 'no_requiere') return e;
      if (d.incluir !== 'Sí' && d.incluir !== 'No') err('incluir_plan', 'Diga si la sede debe entrar en los futuros planes de intervención.');
      const j = String(d.just || '').trim().replace(/\s+/g, ' ').length;
      if (j < C2_JUST_MIN) err('justificacion_plan', `Justifique su respuesta (mínimo ${C2_JUST_MIN} caracteres).`);
      else if (j > C2_JUST_MAX) err('justificacion_plan', `Máximo ${C2_JUST_MAX} caracteres.`);
      return e;
    }
    if (!c2Estados().includes(d.estado_obra)) err('estado_obra', 'Elija el estado de la obra.');
    if (!d.aportes.length) err('aportes', 'Agregue al menos una entidad.');
    d.aportes.forEach((a, i) => {
      const campo = 'aportes.' + i;
      if (!a.tipo) err(campo, 'Elija el tipo de entidad.');
      else if (c2EsDonante(a.tipo)){ if (!c2DonDe(a)) err(campo, String(a.nombre || '').trim() ? 'Registre este donante.' : 'Elija el donante o registre uno nuevo.'); }
      else if (c2ConNombre(a.tipo) && !String(a.nombre || '').trim()) err(campo, 'Escriba el nombre de la entidad.');
      if (c2ConNombre(a.tipo) && /^[=+\-@]/.test(String(a.nombre || '').trim())) err(campo, 'El nombre de la entidad no puede empezar por = + - @.');
      const v = c2ParseValor(a.valor);
      if (isNaN(v)) err(campo, 'Escriba el valor solo con números, por ejemplo 1.500.000.');
      else if (v != null && !(v > 0)) // vacío es válido en todos los estados (2026-12-18)
        err(campo, 'El valor debe ser mayor que cero.');
    });
    // Misma regla que el servidor: una entidad (tipo + nombre, sin tildes ni mayúsculas) va en una sola fila.
    const vistas = new Set();
    d.aportes.forEach((a, i) => {
      if (!a.tipo) return;
      const nom = c2ConNombre(a.tipo) ? String(a.nombre || '').trim() : '';
      const clave = a.tipo + '|' + nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
      if (vistas.has(clave)) err('aportes.' + i, 'Esta entidad ya está en otra fila: sume los dos aportes en una sola.');
      vistas.add(clave);
    });
    const k = c2Etapa(d), hoy = c2Hoy();
    if (k >= 0 && !d[C2_FECHAS[k]]) err(C2_FECHAS[k], 'Escriba la fecha de inicio de la etapa actual.');
    const llenas = [];
    C2_FECHAS.forEach((c, i) => { if (i <= k && d[c]){
      if (d[c] < C2_MIN || d[c] > hoy) err(c, 'La fecha debe estar entre el 10 de agosto de 2026 y hoy.');
      llenas.push(d[c]); } });
    for (let i = 1; i < llenas.length; i++) if (llenas[i] < llenas[i - 1]){ err('fechas', 'Las fechas deben ir en orden: planeación, contratación y ejecución.'); break; }
    if (d.estado_obra === 'Terminada' && !d.fecha_terminacion) err('fecha_terminacion', 'Escriba la fecha real de terminación.');
    if (d.estado_obra === 'Ejecución' && !d.fecha_terminacion) err('fecha_terminacion', 'Escriba la fecha estimada de terminación.');
    if (d.fecha_terminacion && (d.fecha_terminacion < C2_MIN || d.fecha_terminacion > C2_MAX_TERM)) err('fecha_terminacion', 'La fecha debe estar entre el 10 de agosto de 2026 y el 31 de diciembre de 2028.');
    return e;
  }
  // Las reglas del rector (nombre, celular, correo): las mismas para lo que se corrige y para lo que ya está en la tabla.
  const c2RecReglas = d => {
    const e = [], err = (campo, mensaje) => e.push({ campo, mensaje });
    const nombre = String(d.rector_nombre || '').trim(), correo = String(d.rector_correo || '').trim();
    if (!nombre) err('rector_nombre', 'Escriba el nombre del rector.');
    else if (/^[=+\-@]/.test(nombre) || nombre.length > 200) err('rector_nombre', 'Nombre no válido.');
    if (!/^3\d{9}$/.test(String(d.rector_celular || '').replace(/\D/g, ''))) err('rector_celular', 'Celular de 10 dígitos que empiece por 3.');
    if (/^[=+\-@]/.test(correo)) err('rector_correo', 'El correo no puede empezar por = + - @.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) err('rector_correo', 'Escriba un correo válido.');
    return e;
  };
  const c2RecValidar = d => (d.modo !== 'corregir' ? [] : c2RecReglas(d));
  const C2_MSG_REC_ACTUAL = 'Los datos actuales del rector están incompletos o no son válidos: use Corregir.';

  /* ─── estado de cada sede ─── */

  const c2Sede = dane => c2Idx[dane];
  const c2Actual = s => c2Ed[s.dane_sede] || (s.respuesta ? c2DeRespuesta(s.respuesta, s.corte1) : null);
  function c2Sucia(s){
    const d = c2Ed[s.dane_sede];
    if (!d) return false;
    return !s.respuesta || c2Firma(s.dane_sede, d) !== c2Firma(s.dane_sede, c2DeRespuesta(s.respuesta, s.corte1));
  }
  // 'guardada' | 'lista' | 'incompleta' | 'sin'
  // Top 140 (2026-12-17): la alcaldía la ve pero no la responde; cuenta como resuelta.
  // Sin afectación (2026-12-28): igual, se ve y no se responde.
  const c2NoResp = s => !!(s && (s.top140 || s.sin_afect));
  const c2Lista = s => !!(s && (s.respuesta || c2NoResp(s)));
  // Respondió «No» antes de la pregunta de inclusión (2026-12-20): sigue contando como respondida; solo se le avisa.
  const c2FaltaInc = s => !!(s && !c2NoResp(s) && s.respuesta && s.respuesta.tiene_intervencion === 'No' && s.respuesta.acuerdo !== 'no_requiere' && !s.respuesta.incluir_plan);
  function c2EstadoSede(s){
    if (s.top140) return 'top';
    if (s.sin_afect) return 'sa';
    if (c2Sucia(s)) return c2Validar(c2Ed[s.dane_sede]).length ? 'incompleta' : 'lista';
    return s.respuesta ? (c2FaltaInc(s) ? 'nueva' : 'guardada') : (c2Ed[s.dane_sede] ? 'incompleta' : 'sin');
  }
  const C2_EST_TXT = { guardada: 'Guardada', nueva: 'Pregunta nueva', lista: 'Sin guardar', incompleta: 'Incompleta', sin: 'Por revisar', top: 'Prioridad 1: Valoración', sa: 'Sin afectación' };
  const c2Sedes = () => (c2D ? c2D.sedes : []);
  const c2Pendientes = () => c2Sedes().filter(c2Sucia);
  const c2Listas = () => c2Pendientes().filter(s => !c2Validar(c2Ed[s.dane_sede]).length);
  const c2Respondidas = () => c2Sedes().filter(c2Lista).length;
  const c2RecPendientes = () => (c2D ? c2D.instituciones : []).filter(i => c2RecEd[i.dane_ie]);
  const c2RecListas = () => c2RecPendientes().filter(i => !c2RecValidar(c2RecEd[i.dane_ie]).length);
  const c2Confirmadas = () => (c2D ? c2D.instituciones : []).filter(i => i.confirmado).length;
  const C2_MU = ['nombre', 'cargo', 'celular', 'correo'];
  const c2MuBase = () => (c2D && c2D.responsable) || { nombre: '', cargo: '', celular: '', correo: '' };
  const c2MuSucio = () => !!c2Mu && C2_MU.some(k => String(c2Mu[k] || '').trim() !== String(c2MuBase()[k] || ''));
  const c2ValGuardado = k => (c2D && c2D[k] != null ? c2D[k] : null);
  const c2ValTxt = k => (c2Val && c2Val[k] !== undefined ? c2Val[k] : c2ValGuardado(k) === null ? '' : c2Num(c2ValGuardado(k)));
  const c2ValSucio = () => !!c2Val && Object.keys(c2Val).some(k => c2ParseValor(c2Val[k]) !== c2ValGuardado(k));
  const c2HayValores = D => D.valor_estimado != null || D.valor_invertido != null;
  const c2TodoRespondido = () => !!c2D && !!c2D.responsable && c2Respondidas() === c2D.sedes.length && c2Confirmadas() === c2D.instituciones.length;
  const c2HayCambios = () => !c2Solo && (c2Pendientes().length > 0 || c2RecPendientes().length > 0 || c2MuSucio() || c2ValSucio());

  // Errores a mostrar de una sede: los del servidor y, tras intentar guardar, los de las reglas.
  function c2ErrsDe(dane){
    const s = c2Sede(dane), d = c2Ed[dane] || (s && s.respuesta ? c2DeRespuesta(s.respuesta, s.corte1) : null);
    const lista = (c2Err[dane] || []).slice();
    if (c2Mostrar[dane] && d) c2Validar(d).forEach(x => { if (!lista.some(y => y.campo === x.campo && y.mensaje === x.mensaje)) lista.push(x); });
    return lista;
  }
  const c2ErrCampo = (errs, campo) => errs.filter(e => e.campo === campo);
  const c2ErrHtml = (errs, campo, id) => {
    const l = c2ErrCampo(errs, campo);
    return l.length ? `<p class="c2-err" role="alert" data-err="${esc(campo)}"${id ? ` id="${esc(id)}"` : ''}>${l.map(e => esc(e.mensaje)).join(' ')}</p>` : '';
  };

  /* ─── borrador en la pestaña (sessionStorage): SÍ lleva datos personales (nombre, celular y correo del rector que se
     está corrigiendo), por eso sesion.js::borrarLocal lo borra al cerrar la sesión. Si no hay almacenamiento, todo sigue igual ─── */

  const c2ClaveBorr = () => 'c2_borrador_' + (c2D ? c2D.municipio : '');
  function c2GuardarBorr(){
    if (c2Solo || !c2D) return;
    clearTimeout(c2Temporizador);
    c2Temporizador = setTimeout(() => {
      try { sessionStorage.setItem(c2ClaveBorr(), JSON.stringify({ ed: c2Ed, rec: c2RecEd, mu: c2Mu, val: c2Val })); } catch (e) {}
    }, 350);
  }
  function c2LeerBorr(){
    if (c2Solo) return;
    try {
      const g = JSON.parse(sessionStorage.getItem(c2ClaveBorr()) || 'null');
      if (!g) return;
      Object.keys(g.ed || {}).forEach(dn => { const s = c2Sede(dn); if (s && !c2NoResp(s) && (g.ed[dn].modo !== 'no_requiere' || c2NoReq(s)) && (!s.respuesta || c2Firma(dn, g.ed[dn]) !== c2Firma(dn, c2DeRespuesta(s.respuesta, s.corte1)))) { const b = g.ed[dn]; if (b.modo === 'igual') b.modo = 'si'; if (C2_MODOS.includes(b.modo)) c2Ed[dn] = b; } });
      Object.keys(g.rec || {}).forEach(ie => { if ((c2D.instituciones || []).some(i => i.dane_ie === ie)) c2RecEd[ie] = g.rec[ie]; });
      c2Mu = g.mu || null; c2Val = g.val == null ? null : typeof g.val === 'string' ? { valor_estimado: g.val } : g.val;
    } catch (e) {}
  }
  function c2AvisarSalida(){
    if (c2AvisoSalida) return;
    c2AvisoSalida = true;
    window.addEventListener('beforeunload', ev => { if (c2Raiz && c2Raiz.isConnected && c2HayCambios()){ ev.preventDefault(); ev.returnValue = ''; } });
  }

  /* ─── ficha abierta (ventana superpuesta) y menú del alcalde ─── */

  let c2Ficha = null;       // {v: ventana(), tipo:'sede'|'rector', id, orden:[dane…]}
  let c2PasoPend = '';      // paso pedido desde el menú antes de que llegaran los datos
  let c2Ocupada = false;    // se está guardando la ficha: no se cierra ni se cambia de sede

  // «PEDRO DE LA CRUZ» → «Pedro de la Cruz»
  const c2Cap = t => String(t || '').toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y)(?= )/g, m => m.toLowerCase());
  const c2Panel = () => document.getElementById('c2-panel');
  const c2EsAlcalde = () => typeof rol !== 'undefined' && rol === 'alcalde' && !c2Opc.municipio;
  function c2Plazo(D){
    const resta = Math.max(0, new Date(D.cierre) - Date.now()), dias = Math.floor(resta / 864e5), horas = Math.floor(resta % 864e5 / 36e5);
    const dia = new Date(D.cierre).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
    return { dias, horas, dia, abierto: D.abierto !== false && resta > 0,
      falta: dias >= 1 ? (dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`) : (horas === 1 ? 'Falta 1 hora' : `Faltan ${horas} horas`) };
  }

  // Pasos hechos, conteos y tarjeta del plazo en el menú (marco.js). También lo usa el Inicio del alcalde.
  /* Pie del riel del alcalde (Fase 3, 2026-12-14). Antes salía de CONF (corte 1, listarConfirmaciones): en producción el
     servidor ya no le responde esa acción a la alcaldía (pie vacío) y, en el simulador, al cambiar de rol sin cerrar
     sesión quedaba el CONF del rol anterior («AGUADAS · 6 sedes» con la cabecera de Anserma). Ahora sale de la sesión y
     del corte 2 del mismo municipio. */
  let c2PieDatos = null;
  function c2PieAlcalde(){
    const m = typeof sesion !== 'undefined' && sesion ? String(sesion.alcance || '') : '';
    if (!m) return '';
    return c2PieDatos && c2PieDatos.municipio === m ? `${m} · ${c2Plural(c2PieDatos.n, 'sede', 'sedes')}` : m;
  }
  function c2MenuDe(D){
    if (D && D.municipio){
      c2PieDatos = { municipio: D.municipio, n: D.sedes.length };
      const base = document.getElementById('riel-base');
      if (base && typeof rol !== 'undefined' && rol === 'alcalde') base.textContent = c2PieAlcalde();
    }
    if (typeof menuPaso !== 'function' || !D) return;
    const c = D.certificacion || {}, ns = D.sedes.length, ni = D.instituciones.length;
    const resp = D.sedes.filter(s => s.respuesta && !c2NoResp(s)).length, nc = D.sedes.filter(s => !c2NoResp(s)).length, conf = D.instituciones.filter(i => i.confirmado).length, p = c2Plazo(D);
    menuConteo('corte2', c.etapa === 'cargada' ? '' : c2PasosDe(D).filter(x => !x[1]).length || '', true);
    menuTarjeta(`<b>${p.abierto && ocultarPlazo() ? 'Su avance' : `${p.abierto ? 'Cierra' : 'El plazo cerró'} el ${esc(p.dia)}`}</b>${p.abierto && !ocultarPlazo() ? p.falta + ' · ' : ''}${resp} de ${nc} sedes<div class="barra"><i style="width:${nc ? Math.round(100 * resp / nc) : 100}%"></i></div>`);
  }
  // «valor» es opcional: nunca queda pendiente. Pasos de la certificación y si cada uno está hecho, solo con lo que devolvió el servidor. Lo usan el menú y el Inicio.
  function c2PasosDe(D){
    const c = D.certificacion || {};
    return [['quien', !!D.responsable], ['sedes', D.sedes.every(c2Lista)], ['rectores', D.instituciones.every(i => i.confirmado)],
      ['valor', true], ['cert', c.etapa === 'cargada']];
  }
  function c2Menu(){
    if (!c2EsAlcalde()) return;
    c2MenuDe(c2D);
    if (vista === 'corte2') marcoMenu(ROLES[rol], 'corte2');
  }
  // Los usa el menú: qué paso se resalta y a cuál se salta.
  function c2PasoActual(){ return c2D && !c2Opc.municipio ? c2Paso : c2PasoPend; }
  function c2AbrirPaso(p){
    if (!['quien', 'sedes', 'rectores', 'valor', 'cert', 'word', 'pdf'].includes(p)) return;
    if (!c2D || !c2Raiz || !c2Raiz.isConnected){ c2PasoPend = p; return; }
    c2IrAPaso(p);
  }

  /* ─── carga y pantalla ─── */

  async function pintarCorte2(contenedor, opciones){
    if (c2Ficha) c2Ficha.v.cerrar(true);
    c2Opc = opciones || {};
    c2Raiz = document.createElement('div');
    c2Raiz.className = 'c2';
    contenedor.innerHTML = '';
    contenedor.appendChild(c2Raiz);
    c2Ed = {}; c2Err = {}; c2Mostrar = {}; c2RecEd = {}; c2RecErr = {}; c2RecMostrar = {}; c2Mu = null; c2Val = null; c2MuErr = {};
    c2Filtro = 'todas'; c2Busca = ''; c2FormatoCodigo = ''; c2D = null; c2PasoPend = ''; c2Ocupada = false;
    c2Raiz.innerHTML = encabezado({ icono: 'sello', titulo: 'Certificación por el sismo del 10 de agosto de 2026' })
      + '<div id="c2-carga"><p class="c2-cargando" role="status">Cargando las sedes del municipio. Si el servidor está lento puede tardar hasta un minuto; no cierre la página.</p></div>';
    c2Escuchar(c2Raiz);
    const raiz = c2Raiz;
    const fallo = t => { const x = raiz.querySelector('#c2-carga'); if (x) x.innerHTML = `<div class="c2-vacio" role="alert"><p>${esc(t)}</p><button type="button" class="sg-btn sec" data-c2="reintentar">Intentar de nuevo</button></div>`; };
    let r;
    try {
      const datos = { token: sesion.token };
      if (c2Opc.municipio) datos.municipio = c2Opc.municipio;
      r = await backend('listarCorte2', datos);
    } catch (err) { r = { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
    if (raiz !== c2Raiz) return;
    if (!r || !r.ok){ fallo((r && r.error) || 'No se pudo consultar el servidor.'); return; }
    c2Cargar(r);
    c2Solo = !!c2Opc.municipio || !r.abierto;
    c2LeerBorr();
    c2Paso = c2PasoValido(c2PasoPend || (c2Solo ? 'sedes' : c2PrimerPaso()));
    c2PasoPend = '';
    c2AvisarSalida();
    c2PrepararArrastre();
    c2Pintar();
  }
  function c2Escuchar(el){
    el.addEventListener('click', c2Clic);
    el.addEventListener('input', c2Entrada);
    el.addEventListener('change', c2Cambio);
    el.addEventListener('submit', ev => { const f = ev.target.closest('[data-mf]'); if (!f) return; ev.preventDefault(); const b = f.querySelector('[type=submit]'); if (b && !b.disabled) c2GuardarMunicipio(f.dataset.mf, b); });
  }

  function c2Cargar(r){
    c2D = r;
    c2Idx = {};
    r.sedes.forEach(s => { c2Idx[s.dane_sede] = s; });
  }
  async function c2Recargar(){
    const datos = { token: sesion.token };
    if (c2Opc.municipio) datos.municipio = c2Opc.municipio;
    const r = await backend('listarCorte2', datos);
    if (r && r.ok) c2Cargar(r);
    return !!(r && r.ok);
  }

  function c2PrimerPaso(){
    return (c2PasosDe(c2D).find(x => !x[1]) || ['cert'])[0];
  }
  const c2PasoValido = p => (c2ListaPasos().some(x => x[0] === p) ? p : 'cert'); // «word» y «pdf» (enlaces de antes) son el mismo paso

  function c2Pintar(){
    const D = c2D, c = c2Cert(), p = c2Plazo(D);
    const [et, etTxt] = C2_ETAPAS[c.etapa] || ['sin', '—'];
    const plazo = !D.abierto ? '<b>El plazo cerró.</b> Puede consultar sus respuestas, pero ya no cambiarlas.'
      : ocultarPlazo() ? ''
      : `Cierra el <b>${esc(c2FechaHora(D.cierre))}</b> · ${p.dias >= 1 ? `${p.dias === 1 ? 'falta 1 día' : `faltan ${p.dias} días`} y ${p.horas} h` : `faltan ${p.horas} h`}`;
    const lectura = c2Opc.municipio ? '<p class="c2-aviso">Está viendo este municipio en <b>solo lectura</b>: nadie de la Secretaría responde por una alcaldía.</p>'
      : (!D.abierto ? '<p class="c2-aviso">Fuera de plazo todo queda en <b>solo lectura</b>. Si necesita cambiar algo, comuníquese con la Secretaría de Educación.</p>' : '');
    c2Raiz.innerHTML = encabezado({ icono: 'sello', titulo: 'Certificación por el sismo del 10 de agosto de 2026',
      sub: `${esc(c2Cap(D.municipio))}${c2Opc.municipio && D.alcalde_nombre ? ' · ' + esc(c2Cap(D.alcalde_nombre)) : ''}${plazo ? ' · ' + plazo : ''}`, acciones: `<span class="c2-chip e-${et}">${esc(etTxt)}</span>` })
      + `${lectura}<nav class="c2-pasos" aria-label="Pasos de la certificación" id="c2-pasos"></nav><div id="c2-falta"></div>
      <section id="c2-panel" class="c2-panel" tabindex="-1"></section>`;
    c2PintarPasos();
    c2PintarPanel();
  }

  // [clave, texto, texto corto para el celular]
  function c2ListaPasos(){
    return [['quien', 'Quién responde', 'Quién'], ['sedes', 'Sedes', 'Sedes'], ['rectores', 'Rectores', 'Rectores'],
      ['valor', 'Valores (opcional)', 'Valores'], ['cert', 'Certificado', 'Firma']];
  }
  function c2PasoHecho(p){
    const c = c2Cert();
    if (p === 'sedes') return c2Respondidas() === c2D.sedes.length && !c2Pendientes().length;
    if (p === 'rectores') return c2Confirmadas() === c2D.instituciones.length && !c2RecPendientes().length;
    if (p === 'quien') return !!c2D.responsable && !c2MuSucio();
    if (p === 'valor') return c2HayValores(c2D) && !c2ValSucio();
    return c.etapa === 'cargada';
  }
  function c2PintarPasos(){
    const el = document.getElementById('c2-pasos');
    if (!el) return;
    const chip = c2Raiz.querySelector('.pt .c2-chip'), [et, etTxt] = C2_ETAPAS[c2Cert().etapa] || ['sin', '—'];
    if (chip){ chip.className = 'c2-chip e-' + et; chip.textContent = etTxt; } // la etapa cambia al guardar, sin repintar el encabezado
    el.innerHTML = '<ol>' + c2ListaPasos().map(([p, t, corto], i) => {
      const hecho = c2PasoHecho(p);
      return `<li${hecho ? ' class="ok"' : ''}><button type="button" class="c2-paso${c2Paso === p ? ' act' : ''}${hecho ? ' ok' : ''}" data-c2="paso" data-p="${p}"${c2Paso === p ? ' aria-current="step"' : ''} aria-label="Paso ${i + 1}: ${esc(t)}, ${hecho ? 'hecho' : p === 'valor' ? 'sin llenar' : 'pendiente'}">
        <span class="c2-n" aria-hidden="true">${hecho ? '✓' : i + 1}</span><span class="c2-pt"><span class="l">${esc(t)}</span><span class="c">${esc(corto)}</span></span></button></li>`;
    }).join('') + '</ol>';
    c2PintarFalta();
    c2Menu();
  }

  /* La guía de Copi (2026-12-16, pedido del usuario: reemplaza la lista de botones «Le falta»). Dice UNA cosa: lo que sigue en el
     paso abierto y, si ese paso ya está, el paso que falta. Los demás pendientes se ven en los cinco pasos de arriba.
     Criterios del servidor (Corte2.gs::_c2DatosCon); los mismos conteos van en el recordatorio A5 (Seguimiento.gs::_recFalta).
     Devuelve { t: título, d: detalle, b: texto del botón, a: atributos del botón, ver: selector que señala Copi, di: lo que dice al señalarlo }. */
  const C2_MU_TXT = { nombre: 'su nombre', cargo: 'su cargo', celular: 'su teléfono', correo: 'su correo' };
  const C2_SEGUIR = { quien: ['Falta decir quién responde.', 'Ir a quién responde'], sedes: ['Faltan sedes por revisar.', 'Ir a las sedes'],
    rectores: ['Sigue confirmar los rectores.', 'Seguir: los rectores'], valor: ['Tiene valores sin guardar.', 'Seguir: los valores'], cert: ['Ya respondió todo. Sigue el certificado.', 'Seguir: el certificado'] };
  const c2Y = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);
  // Aviso de la pregunta nueva (2026-12-20, pedido del usuario): dentro de la app y sin bloquear el flujo.
  function c2GuiaNueva(cargada){
    const l = c2Sedes().filter(s => c2FaltaInc(s) && !c2Sucia(s));
    if (!l.length) return null;
    return { t: `${l.length === 1 ? 'Una sede tiene' : c2Num(l.length) + ' sedes tienen'} una pregunta nueva.`,
      d: `Respondió que no ${l.length === 1 ? 'tiene' : 'tienen'} intervención: diga si debe${l.length === 1 ? '' : 'n'} entrar en los futuros planes de la Gobernación y por qué.${cargada ? ' Si la responde, descargue de nuevo el certificado, fírmelo y cárguelo.' : ''}`,
      b: 'Abrir la primera', a: `data-c2="abrir" data-dane="${esc(l[0].dane_sede)}"` };
  }
  function c2Guia(){
    const c = c2Cert(), p = c2Paso, sig = c2PrimerPaso(), mostrar = 'data-c2="mostrar"', corto = t => (t.length > 48 ? t.slice(0, 46).trim() + '…' : t);
    if (c.etapa === 'cargada') return (p === 'sedes' && c2GuiaNueva(true)) || { t: 'No le falta nada.', d: `La certificación de su municipio está completa.${c2GuiaNueva(true) ? ' En «Sedes» hay una pregunta nueva, si quiere responderla.' : ''}` };
    if (p === 'quien' && !c2PasoHecho('quien')){
      const v = c2Mu || c2MuBase(), f = C2_MU.filter(k => !String(v[k] || '').trim());
      return f.length ? { t: f.length === 4 ? 'Empiece por sus datos.' : 'Le falta poco en este paso.', d: `Escriba ${c2Y(f.map(k => C2_MU_TXT[k]))}.`, b: 'Mostrarme dónde', a: mostrar, ver: '#c2m-' + f[0], di: `Escriba aquí ${C2_MU_TXT[f[0]]}.` }
        : { t: 'Sus datos están completos.', d: 'Guárdelos para seguir.', b: 'Mostrarme dónde', a: mostrar, ver: '[data-mf="quien"] [type=submit]', di: 'Guarde aquí.' };
    }
    if (p === 'sedes'){
      const pend = c2Pendientes(), n = c2D.sedes.length - c2Respondidas();
      if (pend.length) return { t: pend.length === 1 ? 'Dejó una sede sin guardar.' : `Dejó ${c2Num(pend.length)} sedes sin guardar.`, d: `Termine y guarde «${esc(corto(pend[0].sede))}».`, b: 'Abrir esa sede', a: `data-c2="abrir" data-dane="${esc(pend[0].dane_sede)}"` };
      if (n){ const x = c2Sedes().find(s => !c2Lista(s));
        return { t: `${n === 1 ? 'Le falta' : 'Le faltan'} ${c2Plural(n, 'sede por revisar', 'sedes por revisar')}.`, d: n === c2D.sedes.length ? 'En cada una, diga si lo registrado está bien, si hay que corregirlo o si ya fue reconstruida.' : `Sigue «${esc(corto(x.sede))}».`, b: n === c2D.sedes.length ? 'Empezar' : 'Abrir la siguiente', a: 'data-c2="continuar"' }; }
      const nueva = c2GuiaNueva(false); if (nueva) return nueva;
    }
    if (p === 'rectores' && !c2PasoHecho('rectores')){
      const n = c2D.instituciones.filter(i => !i.confirmado && !c2RecEd[i.dane_ie]).length, g = c2RecPendientes().length;
      if (n) return { t: `${n === 1 ? 'Le falta' : 'Le faltan'} ${c2Plural(n, 'rector por confirmar', 'rectores por confirmar')}.`, d: 'Revise el nombre, el celular y el correo. Si algo cambió, corríjalo.', b: 'Mostrarme cuál', a: mostrar, ver: '.c2-ie.e-sin [data-c2="rec-ok"]', di: 'Si los datos están bien, pulse este botón.' };
      if (g) return { t: 'Ya revisó todos los rectores.', d: 'Guarde para terminar este paso.', b: 'Guardar los rectores', a: 'data-c2="guardar-rec"' };
    }
    if (p === 'valor' && c2ValSucio()) return { t: 'Revise los valores en letras.', d: 'Si están bien, guárdelos para seguir.', b: 'Mostrarme dónde', a: mostrar, ver: '[data-mf="valor"] [type=submit]', di: 'Guarde aquí.' };
    if (p === 'valor' && !c2HayValores(c2D)) return { t: 'Este paso es opcional.', d: 'Si conoce los valores, escríbalos. Si no, puede seguir.', b: C2_SEGUIR[sig][1], a: `data-c2="paso" data-p="${sig}"` };
    if (p === 'rectores' && sig === 'cert' && !c2HayValores(c2D)) return { t: 'Este paso está listo.', d: 'Sigue un paso opcional: los valores del municipio.', b: C2_SEGUIR.valor[1], a: 'data-c2="paso" data-p="valor"' };
    if (sig !== 'cert' || p !== 'cert'){
      const fp = sig !== 'cert' ? sig : c2MuSucio() ? 'quien' : c2Pendientes().length ? 'sedes' : c2RecPendientes().length ? 'rectores' : c2ValSucio() ? 'valor' : 'cert';
      const hecho = p !== 'cert', x = C2_SEGUIR[fp];
      return { t: hecho ? 'Este paso está listo.' : 'Antes del certificado falta un paso.', d: x[0], b: x[1], a: `data-c2="paso" data-p="${fp}"` };
    }
    if (c2HayCambios()) return { t: 'Tiene cambios sin guardar.', d: 'Guárdelos antes de descargar el certificado.', b: 'Mostrarme dónde', a: `data-c2="paso" data-p="${c2MuSucio() ? 'quien' : c2Pendientes().length ? 'sedes' : c2RecPendientes().length ? 'rectores' : 'valor'}"` };
    if (!c.generado || c.etapa === 'desactualizada') return { t: c.generado ? 'Cambió respuestas después de cargar el certificado.' : 'Ya respondió todo.', d: c.generado ? 'Descárguelo de nuevo, fírmelo y vuelva a cargarlo.' : 'Descargue el certificado en Word.', b: 'Mostrarme dónde', a: mostrar, ver: '[data-c2="generar"]', di: 'Descárguelo aquí.' };
    if (c2FormatoCodigo !== c.generado.codigo_verificacion) return { t: 'Pase el contenido al formato de su alcaldía.', d: 'Copie el texto y las dos tablas, sin cambiar nada. Después marque la casilla.', b: 'Mostrarme dónde', a: mostrar, ver: '#c2-formato', di: 'Cuando termine, marque esta casilla.' };
    return { t: 'Falta el certificado firmado.', d: 'Escanee el documento firmado en un solo PDF y cárguelo.', b: 'Mostrarme dónde', a: mostrar, ver: '[data-c2="elegir-pdf"]', di: 'Cargue aquí el PDF firmado.' };
  }
  function c2FaltaHtml(){
    if (!c2D) return '';
    if (c2Solo) return `<div class="c2-tramo">${c2CadenaHtml()}</div>`;
    const g = c2Guia();
    return `<div class="c2-tramo conc"><span class="c2-sitio" data-copi-sitio aria-hidden="true"></span><div class="c2-tramo-x">${c2CadenaHtml()}
      <div class="c2-guia"><p role="status"><b>${g.t}</b> ${g.d}</p>${g.b ? `<button type="button" class="sg-btn prim" ${g.a}>${g.b}</button>` : ''}</div></div></div>`;
  }
  // «Mostrarme dónde»: lleva a la persona al campo o botón que sigue y Copi vuela a señalarlo.
  function c2MostrarDonde(){
    const g = c2Guia(), el = g.ver && c2Panel().querySelector(g.ver);
    if (!el) return;
    const ac = el.closest('details'); if (ac) ac.open = true;
    el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true });
    if (typeof copiVolar === 'function') copiVolar(el.closest('.c2-campo, .c2-casilla') || el, g.di, 'alegria');
  }
  // Qué pasa con cada opción. Copi lo dice en la guía de la sede mientras falten datos (2026-12-20).
  const C2_RUTA = {
    si: 'Lo registrado queda igual: complete solo lo que falte.',
    no: 'Diga qué no está bien y corrija los datos.',
    ya: 'La obra queda como terminada: diga quién aportó y las fechas.',
    nuevo: 'Diga si la sede tiene una obra y complete los datos.',
  };
  // En la ventana de una sede, la guía va encima de los botones: solo lo primero que falta.
  function c2GuiaSede(dn, e){
    const caja = c2Ficha && c2Ficha.v.el.querySelector('.c2-vguia p'), s = c2Sede(dn), d = c2Ed[dn];
    if (!caja) return;
    caja.parentElement.hidden = c2Solo;
    const h = s.top140 ? 'Esta sede la maneja la <b>Gobernación</b> (Prioridad 1: Valoración): no hay que responderla.' : s.sin_afect ? 'Esta sede está registrada <b>sin afectación</b>: no hay que responderla.' : !d || !d.modo ? (s.corte1 ? 'Compare con la obra y elija <b>una de las tres opciones</b>.' : 'Elija <b>una opción</b> para empezar.')
      : e.length ? `${C2_RUTA[d.modo] ? `<span class="c2-ruta">${C2_RUTA[d.modo]}</span>` : ''}<b>Sigue:</b> ${esc(e[0].mensaje.charAt(0).toLowerCase() + e[0].mensaje.slice(1))}${e.length > 1 ? ` Después, ${c2Plural(e.length - 1, 'dato más', 'datos más')}.` : ''}`
      : s.respuesta && !c2Sucia(s) ? 'Esta sede ya está guardada.' : `<b>Todo completo.</b> ${c2D.niveles && !s.nivel_actual ? 'Si la afectación cambió, actualícela al final. Después, guarde la sede.' : 'Guarde la sede.'}`;
    if (caja.innerHTML !== h) caja.innerHTML = h;
    caja.nextElementSibling.hidden = !d || !d.modo || !e.length;
  }
  /* La cadena (muestra aprobada por los directivos, 2026-12-15): una casilla por sede y, al final, el sello del municipio.
     El sello solo se cierra cuando el certificado firmado está cargado. */
  function c2CadenaHtml(){
    const top = c2D.sedes.filter(s => s.top140).length, sa = c2D.sedes.filter(s => s.sin_afect).length, n = c2D.sedes.length - top - sa, r = c2Respondidas() - top - sa, et = c2Cert().etapa, listo = c2TodoRespondido(); // sin las del Top 140 ni las sin afectación
    const cl = { guardada: 'car', nueva: 'car', lista: 'res', incompleta: 'res', sin: '', top: 'top', sa: 'sa' };
    return `<div class="c2-cad${et === 'cargada' ? ' cert' : listo ? ' listo' : ''}" role="img" aria-label="${r} de ${n} sedes respondidas. Certificado ${et === 'cargada' ? 'cargado' : 'pendiente'}.">
      ${c2D.sedes.map(s => `<i class="${cl[c2EstadoSede(s)]}" title="${esc(s.sede)}"></i>`).join('')}<span>${ic('sello')}</span></div>
      <p class="c2-cad-t"><b>${r} de ${n}</b> sedes respondidas${top ? ` · ${top} de Prioridad 1: Valoración, a cargo de la Gobernación` : ''}${sa ? ` · ${sa} sin afectación, no hay que responderlas` : ''}</p>`;
  }
  function c2PintarFalta(){
    const el = document.getElementById('c2-falta'), h = c2FaltaHtml();
    if (el && el.innerHTML !== h) el.innerHTML = h;
  }
  // Nombres de lo que tiene cambios sin guardar: «Escuela X», «3 sedes y 1 institución».
  function c2CambiosTxt(){
    const p = c2Pendientes(), r = c2RecPendientes();
    if (p.length + r.length === 1) return p.length ? `«${esc(p[0].sede)}»` : `el rector de «${esc(c2Cap(r[0].institucion))}»`;
    return [p.length ? c2Plural(p.length, 'sede', 'sedes') : '', r.length ? c2Plural(r.length, 'institución', 'instituciones') : ''].filter(Boolean).join(' y ');
  }

  function c2PintarPanel(){
    const panel = c2Panel();
    if (!panel) return;
    if (c2Paso === 'quien') panel.innerHTML = c2PanelQuien();
    else if (c2Paso === 'valor') panel.innerHTML = c2PanelValor();
    else if (c2Paso === 'sedes') panel.innerHTML = c2PanelSedes();
    else if (c2Paso === 'rectores') panel.innerHTML = c2PanelRectores();
    else panel.innerHTML = c2PanelCert();
    if (typeof copiCertifica === 'function') copiCertifica();
    if (c2Paso === 'sedes'){ c2PintarLista(); c2PintarBarra(); }
  }
  function c2IrAPaso(p){
    c2Paso = c2PasoValido(p);
    c2PintarPasos(); c2PintarPanel();
    const panel = c2Panel();
    if (panel){ panel.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }
  }

  /* ─── paso 2: sedes (bandeja) ─── */

  const C2_FILTROS = {
    todas: ['Todas', () => true],
    sin: ['Por revisar', s => !c2Lista(s)],
    resp: ['Guardadas', s => !!s.respuesta && !c2NoResp(s)],
    top: ['Prioridad 1: Valoración', s => !!s.top140],
    sa: ['Sin afectación', s => !!s.sin_afect],
    cambios: ['Sin guardar', s => c2Sucia(s)],
    nueva: ['Pregunta nueva', s => c2FaltaInc(s) && !c2Sucia(s)],
  };
  // Primero lo que falta (sin respuesta o con cambios sin guardar); dentro de cada grupo, el orden del servidor.
  const c2Falta = s => !c2Lista(s) || c2Sucia(s);
  function c2Visibles(){
    const f = C2_FILTROS[c2Filtro][1], q = c2Sin(c2Busca).trim();
    const l = c2D.sedes.filter(s => f(s) && (!q || c2Sin(s.sede + ' ' + s.institucion + ' ' + s.dane_sede).includes(q)));
    return c2Solo ? l : l.filter(c2Falta).concat(l.filter(s => !c2Falta(s)));
  }

  function c2PanelSedes(){
    return `<div class="c2-herr"><div class="sg-chips c2-chips" id="c2-chips" role="group" aria-label="Filtrar sedes"></div>
        <div class="c2-busca"><label class="sr" for="c2-buscar">Buscar una sede</label>
        <input type="search" id="c2-buscar" value="${esc(c2Busca)}" placeholder="Buscar sede o código DANE" autocomplete="off"></div></div>
      <p class="sr" id="c2-cuenta" role="status"></p>
      <ul class="c2-lista" id="c2-lista"></ul>
      <div class="c2-barra oculto" id="c2-barra"></div>`;
  }

  function c2PintarBarra(){
    const chips = document.getElementById('c2-chips');
    if (chips) chips.innerHTML = Object.entries(C2_FILTROS).map(([k, [t, f]]) => [k, t, c2D.sedes.filter(f).length])
      .filter(([k, , c]) => k === c2Filtro || !['cambios', 'top', 'sa', 'nueva'].includes(k) || (c && (k === 'top' || k === 'sa' || !c2Solo))).map(([k, t, c]) =>
        `<button type="button" class="sg-chip" data-c2="filtro" data-k="${k}" aria-pressed="${k === c2Filtro}">${t}<span class="c">${c2Num(c)}</span></button>`).join('');
    const barra = document.getElementById('c2-barra');
    if (!barra) return;
    const pend = c2Solo ? [] : c2Pendientes(), listas = c2Solo ? [] : c2Listas(), inc = pend.length - listas.length;
    barra.classList.toggle('oculto', !pend.length);
    barra.innerHTML = pend.length ? `<p><b>${pend.length === 1 ? `«${esc(pend[0].sede)}» tiene cambios sin guardar` : c2Plural(pend.length, 'sede con cambios sin guardar', 'sedes con cambios sin guardar')}</b>${inc ? ` · ${c2Plural(inc, 'incompleta', 'incompletas')}: complétela${inc === 1 ? '' : 's'} para guardarla${inc === 1 ? '' : 's'}` : ''}</p>
      <div class="c2-barra-b"><button type="button" class="sg-btn sec" data-c2="descartar-todo">Descartar</button>
      ${listas.length ? `<button type="button" class="sg-btn prim" data-c2="guardar-lote">Guardar ${c2Plural(listas.length, 'sede', 'sedes')}</button>` : ''}</div>` : '';
  }

  function c2PintarLista(){
    const lista = document.getElementById('c2-lista');
    if (!lista) return;
    const vis = c2Visibles(), nf = c2Solo ? 0 : vis.filter(c2Falta).length;
    const grupo = (t, n) => `<li class="c2-grupo">${t} <span>${c2Num(n)}</span></li>`, filas = l => l.map(c2FilaHtml).join('');
    lista.innerHTML = !vis.length
      ? `<li class="c2-vacio">${c2D.sedes.length ? `Ninguna sede coincide${c2Busca ? ` con «${esc(c2Busca)}»` : ''} en «${esc(C2_FILTROS[c2Filtro][0])}».` : 'Este municipio no tiene sedes.'}</li>`
      : nf && nf < vis.length ? grupo('Por revisar', nf) + filas(vis.slice(0, nf)) + grupo(vis.slice(nf).some(c2NoResp) ? 'Guardadas o que no hay que responder' : 'Guardadas', vis.length - nf) + filas(vis.slice(nf)) : filas(vis);
    const cuenta = document.getElementById('c2-cuenta');
    if (cuenta) cuenta.textContent = vis.length === c2D.sedes.length ? c2Plural(vis.length, 'sede', 'sedes') : `${vis.length} de ${c2D.sedes.length} sedes`;
  }

  const c2ResTxt = d => !d || !d.tiene_intervencion ? '' : d.modo === 'no_requiere' || d.acuerdo === 'no_requiere' ? 'No requiere intervención' : d.tiene_intervencion === 'No' ? 'Sin intervención' : [d.estado_obra || 'Con intervención', c2Quien(d)].filter(Boolean).join(' · ');
  const C2_EST_COLOR = { guardada: 'ok', nueva: 'ambar', lista: 'ambar', incompleta: 'ambar', sin: 'no', top: 'top', sa: 'sa' };

  function c2FilaHtml(s){
    const dn = esc(s.dane_sede), est = c2EstadoSede(s), res = c2ResTxt(c2Actual(s));
    return `<li><button type="button" class="c2-fila e-${est}" data-c2="abrir" data-dane="${dn}">
      <span class="c2-marca" aria-hidden="true">${est === 'guardada' ? '✓' : ''}</span>
      <b title="${esc(s.sede)}">${esc(s.sede)}</b><span class="ins" title="${esc(s.institucion)}">${esc(s.institucion)}</span>
      <span class="res">${esc(res || 'Afectación: ' + (s.nivel_afectacion || 'sin clasificar'))}</span>
      <span class="sg-etiqueta ${C2_EST_COLOR[est]}">${C2_EST_TXT[est]}</span></button></li>`;
  }

  /* ─── ficha de una sede ─── */
  let c2AfAbre = null; // sede con la lista de niveles abierta

  function c2AbrirFicha(dn, orden){
    const s = c2Sede(dn);
    if (!s) return;
    orden = orden || c2Visibles().map(x => x.dane_sede);
    if (!orden.includes(dn)) orden = c2Sedes().map(x => x.dane_sede);
    if (!c2Ficha){
      const v = ventana({ titulo: s.sede, ancho: 820, antesDeCerrar: c2PuedeSalir, alCerrar: c2AlCerrar });
      v.el.classList.add('c2-vt');
      v.pie.insertAdjacentHTML('beforebegin', '<div class="c2-vguia"><span data-copi-sitio aria-hidden="true"></span><p role="status"></p><button type="button" class="sg-btn sec" data-c2="mostrar-sede" hidden>Mostrarme dónde</button></div>');
      c2Escuchar(v.el);
      c2Ficha = { v };
    }
    Object.assign(c2Ficha, { tipo: 'sede', id: dn, orden });
    c2PintarFicha(true);
  }
  function c2AlCerrar(){
    const f = c2Ficha;
    c2TopForm = null; c2AfAbre = null;
    c2Ficha = null; c2Ocupada = false;
    if (!f || !c2D || !c2Raiz || !c2Raiz.isConnected) return;
    c2PintarPasos();
    if (typeof copiSitio === 'function') copiSitio();
    if (f.tipo === 'sede' && c2Paso === 'sedes'){ c2PintarLista(); c2PintarBarra(); } else if (f.tipo === 'rector' && c2Paso === 'rectores') c2PintarPanel();
    const fila = c2Raiz.querySelector(`.c2-fila[data-dane="${CSS.escape(f.id)}"], [data-c2="rec-corregir"][data-ie="${CSS.escape(f.id)}"]`);
    if (fila){ fila.focus({ preventScroll: true }); fila.scrollIntoView({ block: 'nearest' }); }
  }
  // Pregunta antes de dejar una ficha con cambios. Lo escrito no se pierde: queda en esta pestaña, sin enviar.
  async function c2PuedeSalir(){
    const f = c2Ficha;
    if (!f) return true;
    if (c2Ocupada) return false;
    let sucia;
    if (f.tipo === 'sede'){
      const s = c2Sede(f.id), d = c2Ed[f.id];
      if (!d || c2Solo) return true;
      sucia = c2Sucia(s) && !!d.tiene_intervencion;
      if (!sucia){ c2Olvidar(f.id); return true; } // abrió el formulario pero no respondió nada
    } else {
      const d = c2RecEd[f.id], b = c2RecBase(f.id);
      if (!d) return true;
      sucia = C2_REC_CAMPOS.some(k => d[k] !== (b[k] || ''));
      if (!sucia){ c2RecOlvidar(f.id); return true; }
    }
    // Fase 3 (2026-12-14): el aviso dice de qué sede es y, si los datos están completos, ofrece «Guardar» como opción principal.
    const esSede = f.tipo === 'sede', nombre = esSede ? c2Sede(f.id).sede : 'el rector de ' + c2Cap((c2Inst(f.id) || {}).institucion || '');
    const valida = esSede ? !c2Validar(c2Ed[f.id]).length : !c2RecValidar(c2RecEd[f.id]).length;
    const queda = '<p>Si sale sin guardar, queda en esta pestaña como «Sin guardar» para que lo termine después.</p>';
    const v = await mostrarDialogo({ titulo: 'Tiene cambios sin guardar',
      html: `<p>Lo que escribió en <b>${esc(nombre)}</b> ${valida ? 'todavía no se ha enviado' : 'está incompleto y todavía no se ha enviado'} a la Secretaría.</p>${queda}`,
      botones: valida && esSede ? [{ texto: 'Volver', valor: false, clase: 'sec' }, { texto: 'Salir sin guardar', valor: 'salir', clase: 'sec' }, { texto: 'Guardar', valor: 'guardar' }]
        : [{ texto: 'Salir sin guardar', valor: 'salir', clase: 'sec' }, { texto: valida ? 'Volver' : 'Volver a completarla', valor: false }] });
    if (v === 'guardar') return c2GuardarAntes(f);
    return v === 'salir';
  }
  // «Guardar» desde el aviso de salida: guarda solo esta sede y deja seguir. Si algo falla, se queda en la ficha con el error.
  async function c2GuardarAntes(f){
    const dn = f.id, s = c2Sede(dn);
    c2Mostrar[dn] = true; c2Err[dn] = [];
    if (!(await c2ConfirmarInvalidar())) return false;
    c2Ocupada = true; f.v.cuerpo.inert = true;
    const r = await c2EnviarSedes([dn]);
    c2Ocupada = false; f.v.cuerpo.inert = false;
    if (r.ok){ c2PintarPasos(); avisar(`«${s.sede}» quedó guardada.`, 'ok'); return true; }
    if (c2Ficha !== f) return false;
    c2PintarFicha();
    if ((r.errores || []).length) c2IrAlError(); else f.v.cuerpo.firstElementChild.insertAdjacentHTML('afterbegin', `<p class="c2-alerta" role="alert">${esc(C2_SIN_GUARDAR(r))}</p>`);
    return false;
  }
  function c2Olvidar(dn){ delete c2Ed[dn]; delete c2Mostrar[dn]; delete c2Err[dn]; c2GuardarBorr(); }
  function c2RecOlvidar(ie){ delete c2RecEd[ie]; delete c2RecErr[ie]; delete c2RecMostrar[ie]; c2GuardarBorr(); }

  // La siguiente sede por responder después de esta (da la vuelta); null si no queda otra.
  function c2Proxima(dn, orden){
    const todas = c2D.sedes.map(s => s.dane_sede), l = orden && orden.length === todas.length ? orden : todas, i = l.indexOf(dn);
    return l.slice(i + 1).concat(l.slice(0, i + 1)).find(x => x !== dn && !c2Lista(c2Sede(x))) || null;
  }

  const c2Seccion = campo => (campo === 'observacion' ? 'obs' : /^aportes/.test(campo) ? 'ap' : /^fecha/.test(campo) ? 'fe' : 'int');
  const c2AcHtml = (sec, n, titulo, resumen, html, abierta) => `<details class="ac" data-s="${sec}"${abierta ? ' open' : ''}><summary><span class="ac-n${sec === 'sabe' ? ' ico' : ''}" data-v="n-${sec}">${n}</span><span class="ac-t"><b>${titulo}</b><small data-v="r-${sec}">${resumen}</small></span></summary><div class="ac-c">${html}</div></details>`;

  function c2PintarFicha(nueva){
    const f = c2Ficha, v = f.v, dn = f.id, s = c2Sede(dn), cu = v.cuerpo;
    if (!c2Solo && !c2NoResp(s) && s.respuesta && !c2Ed[dn]) c2Ed[dn] = c2DeRespuesta(s.respuesta, s.corte1); // una guardada abre con lo que respondió, lista para cambiar
    const d = c2Solo || c2NoResp(s) ? null : c2Ed[dn];
    const act = document.activeElement, foco = !nueva && act && cu.contains(act) && act.dataset.f ? { f: act.dataset.f, i: act.dataset.i, v: act.type === 'radio' ? act.value : null } : null;
    const ab = {}, alto = cu.scrollTop;
    if (!nueva) cu.querySelectorAll('details[data-s]').forEach(x => { ab[x.dataset.s] = x.open; });
    const abierta = (k, def) => (k in ab ? ab[k] : def);
    v.titulo(s.sede, `${s.institucion} · DANE ${dn}`);
    let h = c2RegHtml(s) + (c2NoResp(s) || c2Solo ? c2AfHtml(s) : c2AfVerHtml(s, d));
    if (s.top140) h += c2TopHtml(s);
    else if (s.sin_afect) h += c2SinAfHtml(s);
    else if (c2Solo) h += s.respuesta ? `<h3 class="c2-h3">Lo que respondió la alcaldía</h3>${c2ResumenHtml(s.respuesta)}` : '<p class="c2-sinresp">Esta sede todavía no tiene respuesta.</p>';
    else {
      const op = (m, t, x, off) => `<button type="button" class="c2-opcion" data-c2="acuerdo" data-d="${m}" aria-pressed="${!!d && d.modo === m}"${off ? ' disabled' : ''}><b>${t}</b><span>${x}</span></button>`;
      h += `<p class="c2-pregunta" id="c2-q">${s.corte1 ? '¿Está de acuerdo con lo registrado?' : '¿Cómo está la sede?'}</p>
        <div class="c2-eleccion ${s.corte1 ? (c2NoReq(s) ? 'c2-cuatro' : 'c2-tres') : ''}" role="group" aria-labelledby="c2-q">${s.corte1
        ? op('si', 'Sí, está bien', 'Complete solo lo que falte.') + op('no', 'No, hay que corregir', 'Cambie los datos y diga por qué.')
        : op('nuevo', 'Registrar la información', 'Esta sede no tiene un registro anterior.')}${op('ya', 'Ya fue reconstruida', 'La obra está terminada.')}${c2NoReq(s) ? op('no_requiere', 'No requiere intervención', 'Es lo que respondió antes.') : ''}</div>`
        + (d && d.modo ? c2FormHtml(s, d, abierta) + c2AfHtml(s) : '');
    }
    cu.innerHTML = `<div class="c2 c2-ficha" data-dane="${esc(dn)}">${h}</div>`;
    const i = f.orden.indexOf(dn), n = f.orden.length;
    v.pie.innerHTML = `<div class="c2-nav"><button type="button" class="sg-btn sec" data-c2="ant" aria-label="Sede anterior"${i > 0 ? '' : ' disabled'}>${ic('izq')}<span class="t">Anterior</span></button>
      <span class="c2-pos">${i + 1} de ${n}</span>
      <button type="button" class="sg-btn sec" data-c2="sig" aria-label="Sede siguiente"${i < n - 1 ? '' : ' disabled'}><span class="t">Siguiente</span>${ic('der')}</button></div><span class="flex"></span><div class="c2-pie-b"></div>`;
    c2PintarPie(dn);
    if (d && d.modo) c2Vivo(dn); else c2GuiaSede(dn, []);
    if (nueva && typeof copiSitio === 'function') copiSitio();
    cu.scrollTop = nueva ? 0 : alto;
    if (foco){ const el = cu.querySelector(`[data-f="${foco.f}"]` + (foco.i != null ? `[data-i="${foco.i}"]` : '') + (foco.v ? `[value="${foco.v}"]` : '')); if (el) el.focus({ preventScroll: true }); }
    else if (!v.el.contains(document.activeElement)) v.el.querySelector('.vt-caja').focus({ preventScroll: true });
  }

  // Botones de abajo: solo cambian cuando la sede pasa de guardada a tener cambios (o al revés).
  function c2PintarPie(dn){
    const s = c2Sede(dn), caja = c2Ficha.v.pie.querySelector('.c2-pie-b'), d = c2Ed[dn];
    const est = c2Solo || c2NoResp(s) || !d || !d.modo ? 'nada' : s.respuesta && !c2Sucia(s) ? 'guardada' : s.respuesta ? 'cambios' : 'nueva';
    if (!caja || caja.dataset.est === est) return;
    caja.dataset.est = est;
    caja.innerHTML = est === 'nada' ? '' : est === 'guardada' ? `<span class="sg-etiqueta ok">Guardada</span>${c2Proxima(dn, c2Ficha.orden) ? '<button type="button" class="sg-btn prim" data-c2="continuar">Seguir con las que faltan</button>' : ''}`
      : `${est === 'cambios' ? '<button type="button" class="sg-btn sec" data-c2="descartar">Descartar los cambios</button>' : ''}<button type="button" class="sg-btn prim" data-c2="guardar-sede">Guardar la sede</button>`;
  }

  /* Sin afectación (2026-12-28): se ve, no se responde. Si hoy tiene daño, queda «Reportar un cambio», igual que en el Top 140. */
  function c2SinAfHtml(s){
    const alc = !c2Opc.municipio;
    return `<div class="c2-top c2-sa"><p><b>Esta sede está registrada sin afectación.</b> ${alc ? `Puede verla, pero no hay que responderla: para el certificado ya cuenta como resuelta.${c2D.niveles && !c2Solo ? ' Si hoy tiene daños, indíquelo arriba, en «Reportar un cambio».' : ''}` : 'La alcaldía no la responde.'}</p></div>`
      + (s.respuesta ? `<h3 class="c2-h3">Lo que la alcaldía respondió antes</h3>${c2ResumenHtml(s.respuesta)}` : '');
  }

  /* ─── Top 140 (2026-12-17): la sede la maneja la Gobernación; la alcaldía puede pedir sacarla ─── */
  const C2_SOL_TXT = { EN_REVISION: ['ambar', 'En revisión'], ACEPTADA: ['ok', 'Aceptada'], RECHAZADA: ['no', 'Rechazada'] };
  function c2TopHtml(s){
    const so = s.solicitud, alc = !c2Opc.municipio, puede = VER_CAMBIO140 && alc && (!so || so.estado === 'RECHAZADA');
    let h = `<div class="c2-top"><p><b>Esta sede está en «Prioridad 1: Valoración».</b> La Gobernación de Caldas se encarga de su reconstrucción: ${alc ? 'puede verla, pero no responderla. Para el certificado ya cuenta como resuelta' : 'la alcaldía no la responde'}.</p>
      ${!VER_CAMBIO140 ? '' : `<p>Si ${alc ? 'considera que' : 'la alcaldía considera que'} debe salir de «Prioridad 1: Valoración», ${alc ? 'pida' : 'pide'} el cambio con la carta del rector y ${alc ? 'recomiende' : 'recomienda'} otra sede del municipio. Planeación lo revisa.</p>`}</div>`;
    if (s.respuesta) h += `<h3 class="c2-h3">Lo que la alcaldía respondió antes</h3>${c2ResumenHtml(s.respuesta)}`;
    if (so){
      const [cl, tx] = C2_SOL_TXT[so.estado] || ['no', so.estado];
      h += `<h3 class="c2-h3">Solicitud de cambio <span class="sg-etiqueta ${cl}">${esc(tx)}</span></h3><dl class="c2-res">
        <div><dt>Enviada</dt><dd>${esc(c2FechaHora(so.fecha))}${so.nombre_solicitante ? ' por ' + esc(so.nombre_solicitante) : ''}</dd></div>
        <div><dt>Sede recomendada en su lugar</dt><dd>${esc(so.sede_propuesta)}</dd></div>
        <div class="ancho"><dt>Motivo</dt><dd>${esc(so.motivo)}</dd></div>
        <div class="ancho"><dt>Carta del rector</dt><dd><button type="button" class="sg-btn sec" data-c2="top-carta" data-id="${esc(so.id_solicitud)}">Ver la carta</button></dd></div>
        ${so.estado !== 'EN_REVISION' ? `<div class="ancho"><dt>Respuesta de Planeación</dt><dd>${esc(c2FechaHora(so.fecha_decision))}${so.comentario ? ': «' + esc(so.comentario) + '»' : ''}</dd></div>` : ''}</dl>`;
    }
    if (puede && c2TopForm === s.dane_sede) h += c2TopFormHtml(s);
    else if (puede) h += `<p class="c2-top-acc"><button type="button" class="sg-btn prim" data-c2="top-pedir">${so ? 'Pedir el cambio de nuevo' : 'Solicitar cambio'}</button></p>`;
    return h;
  }
  function c2TopFormHtml(s){
    const ops = c2Sedes().filter(x => !x.top140 && x.dane_sede !== s.dane_sede);
    return `<div class="c2-top-form"><h3 class="c2-h3">Solicitar cambio</h3>
      <div class="c2-campo"><label for="c2-top-motivo">Motivo<span class="c2-ayuda">Explique por qué la sede debe salir de «Prioridad 1: Valoración» (por ejemplo, el municipio la reconstruye con sus recursos).</span></label>
        <textarea id="c2-top-motivo" rows="4" maxlength="1500"></textarea></div>
      <div class="c2-campo"><label for="c2-top-prop">Sede que recomienda en su lugar<span class="c2-ayuda">Una sede de su municipio que no esté en «Prioridad 1: Valoración».</span></label>
        <select id="c2-top-prop"><option value="">Elija una sede</option>${ops.map(x => `<option value="${esc(x.dane_sede)}">${esc(x.sede)} — ${esc(x.institucion)}</option>`).join('')}</select></div>
      <div class="c2-campo"><label for="c2-top-carta">Carta firmada por el rector<span class="c2-ayuda">Un archivo PDF de hasta 10 MB.</span></label>
        <input type="file" id="c2-top-carta" accept="application/pdf,.pdf"></div>
      <div class="c2-top-acc"><button type="button" class="sg-btn sec" data-c2="top-cancelar">Cancelar</button><button type="button" class="sg-btn prim" data-c2="top-enviar">Enviar la solicitud</button></div></div>`;
  }
  async function c2TopEnviar(btn, dn){
    const motivo = (document.getElementById('c2-top-motivo') || {}).value || '', prop = (document.getElementById('c2-top-prop') || {}).value || '';
    const archivo = ((document.getElementById('c2-top-carta') || {}).files || [])[0];
    if (motivo.trim().length < 20){ avisar('Explique el motivo con al menos 20 caracteres.', 'error'); document.getElementById('c2-top-motivo').focus(); return; }
    if (!prop){ avisar('Elija la sede que recomienda en su lugar.', 'error'); document.getElementById('c2-top-prop').focus(); return; }
    if (!archivo){ avisar('Adjunte la carta firmada por el rector en PDF.', 'error'); document.getElementById('c2-top-carta').focus(); return; }
    if (archivo.size > C2_MAX_PDF){ avisar(`La carta supera el máximo de 10 MB (pesa ${c2Tam(archivo.size)}).`, 'error'); return; }
    if (new TextDecoder('latin1').decode(await archivo.slice(0, 5).arrayBuffer()) !== '%PDF-'){ avisar('La carta debe ser un archivo PDF.', 'error'); return; }
    const soltar = ocupar(btn, 'Enviando…');
    try {
      const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).replace(/^data:[^,]*,/, '')); fr.onerror = () => rej(new Error('No se pudo leer el archivo.')); fr.readAsDataURL(archivo); });
      const r = await backend('solicitarTop140', { token: sesion.token, dane_sede: dn, dane_propuesta: prop, motivo, nombre_archivo: archivo.name, contenido_b64: b64 });
      if (!r || !r.ok){ avisar((r && r.error) || 'No se pudo enviar la solicitud.', 'error'); return; }
      c2TopForm = null;
      await c2Recargar();
      avisar('Solicitud enviada. Planeación la revisará y aquí verá la respuesta.', 'ok');
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); if (c2Ficha && c2Ficha.id === dn) c2PintarFicha(); c2PintarLista(); }
  }
  async function c2TopCarta(btn, id){
    const soltar = ocupar(btn, 'Abriendo…');
    try {
      const r = await backend('descargarCartaTop140', { token: sesion.token, id_solicitud: id });
      if (!r || !r.ok){ avisar((r && r.error) || 'No se pudo abrir la carta.', 'error'); return; }
      const bytes = Uint8Array.from(atob(r.contenido_b64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a');
      a.href = url; a.download = r.nombre || 'carta.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); }
  }

  // Lo que está registrado hoy de la sede, siempre a la vista (muestra aprobada).
  function c2RegHtml(s){
    const c = s.corte1, fila = (t, v) => `<div><dt>${t}</dt><dd>${esc(v || '—')}</dd></div>`;
    return `<h3 class="c2-h3">Lo que está registrado hoy</h3><dl class="c2-registro">${fila('Afectación', s.nivel_afectacion || 'Sin clasificar')}${fila('¿Tiene o tendrá intervención?', c ? c.tiene_intervencion : 'Sin dato')}${c && c.tiene_intervencion === 'Sí'
      ? fila('Quién interviene', [c.quien_interviene, c.nombre_quien_interviene].filter(Boolean).join(' — ')) + fila('Estado', c.estado_obra) : ''}</dl>`;
  }

  /* Estado actual del tipo de afectación (2026-12-18): lo reporta la alcaldía, en todas sus sedes, sin cambiar lo registrado.
     Se guarda al elegir, aparte de las demás respuestas. Con el servidor anterior (sin `niveles`) no aparece.
     2026-12-20 (pedido del usuario): arriba solo se ve; se cambia en la segunda parte, después de elegir una opción.
     Las del Top 140 no tienen opciones iniciales: conservan el control arriba. */
  function c2AfVerHtml(s, d){
    if (!c2D.niveles) return '';
    const ya = !!(d && d.modo);
    return `<section class="c2-af ver${s.nivel_actual ? ' con' : ''}" aria-labelledby="c2-af-v"><div class="c2-af-cab"><div><h3 id="c2-af-v">Estado actual del tipo de afectación</h3>
      <p><b>${esc(s.nivel_actual || 'Sin cambio')}</b></p><p class="c2-af-nota">${ya ? 'Puede actualizar este dato al final de la sede.' : 'Podrá actualizar este dato después de elegir una de las opciones de abajo.'}</p></div>
      ${ya ? '<button type="button" class="sg-btn sec" data-c2="af-ir">Ir a actualizarlo</button>' : ''}</div></section>`;
  }
  function c2AfHtml(s){
    if (!c2D.niveles) return '';
    const hoy = s.nivel_actual, abre = !c2Solo && c2AfAbre === s.dane_sede, alc = !c2Opc.municipio;
    const op = (n, t) => { const el = (hoy || '') === n; return `<button type="button" class="c2-af-op" data-c2="af-elegir" data-n="${esc(n)}" aria-pressed="${el}">${esc(t)}</button>`; };
    return `<section class="c2-af${hoy ? ' con' : ''}" aria-labelledby="c2-af-t"><div class="c2-af-cab"><div><h3 id="c2-af-t">${c2Solo || c2NoResp(s) ? 'Estado actual del tipo de afectación' : '¿Cambió el tipo de afectación?'}</h3>
      <p>${hoy ? `<b>${esc(hoy)}</b>` : alc ? 'Sin cambio. Si la afectación de hoy es distinta a la registrada, indíquelo aquí.' : 'La alcaldía no ha reportado un cambio.'}</p></div>
      ${c2Solo ? '' : `<button type="button" class="sg-btn sec" data-c2="af-abrir" aria-expanded="${abre}">${abre ? 'Cerrar' : hoy ? 'Cambiar' : 'Reportar un cambio'}</button>`}</div>
      ${abre ? `<div class="c2-af-ops" role="group" aria-label="¿Cómo está hoy la sede?">${op('', 'Sin cambio: sigue como está registrada')}${c2D.niveles.filter(n => n !== s.nivel_afectacion).map(n => op(n, n)).join('')}</div>
      <p class="c2-regla">Se guarda al elegir. Aparece en el certificado y no cambia el nivel registrado por la Secretaría.</p>` : ''}</section>`;
  }
  async function c2AfElegir(btn, dn, nivel){
    const s = c2Sede(dn);
    if (c2Ocupada) return;
    if ((s.nivel_actual || '') === nivel){ c2AfAbre = null; c2PintarFicha(); return c2AfFoco(); }
    if (!(await c2ConfirmarInvalidar())) return;
    c2Ocupada = true;
    const soltar = ocupar(btn, 'Guardando…');
    let r; try { r = await backend('guardarAfectacion2', { token: sesion.token, dane_sede: dn, nivel }); } catch (err) { r = { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
    if (r && r.ok){ c2AfAbre = null; await c2Releer(); }
    c2Ocupada = false; soltar();
    if (c2Ficha && c2Ficha.id === dn){ c2PintarFicha(); c2AfFoco(); }
    c2PintarPasos();
    avisar(r && r.ok ? (nivel ? 'El estado actual quedó guardado.' : 'Quedó sin cambio.') : (r && r.error) || 'No se pudo guardar.', r && r.ok ? 'ok' : 'error');
  }
  const c2AfFoco = () => { const x = c2Ficha && c2Ficha.v.cuerpo.querySelector('[data-c2="af-abrir"]'); if (x) x.focus({ preventScroll: true }); };

  // Lo que ya está guardado de una sede, en lectura.
  function c2ResumenHtml(r){
    const fila = (t, v, a) => `<div${a ? ' class="ancho"' : ''}><dt>${esc(t)}</dt><dd>${v}</dd></div>`;
    let h = fila('¿Tiene o tendrá intervención?', `<b>${r.acuerdo === 'no_requiere' ? 'No requiere intervención' : esc(r.tiene_intervencion)}</b>`);
    if (r.tiene_intervencion === 'Sí'){
      h += fila('Estado de la obra', esc(r.estado_obra));
      h += fila('Quién interviene', esc(r.quien_interviene + (r.nombre_quien_interviene && r.aportes.length < 2 ? ' — ' + r.nombre_quien_interviene : '')));
      h += fila('Valor de la obra', r.valor_obra == null ? 'sin valor aún' : `<b>${c2Pesos(r.valor_obra)}</b>`);
      if (r.fecha_terminacion) h += fila(r.terminacion_estimada ? 'Terminación (estimada)' : 'Terminación (real)', c2FechaTxt(r.fecha_terminacion));
      h += fila('Fechas de inicio', [['Planeación', r.fecha_planeacion], ['Contratación', r.fecha_contratacion], ['Ejecución', r.fecha_ejecucion]].filter(x => x[1]).map(x => `${x[0]}: ${c2FechaTxt(x[1])}`).join(' · ') || '—', true);
      h += fila('Entidades y aportes', '<ul class="c2-ul">' + (r.aportes || []).map(a => `<li>${esc(a.entidad_nombre ? a.entidad_tipo + ' — ' + a.entidad_nombre : a.entidad_tipo)}: <b>${a.valor_aporte == null ? 'sin valor aún' : c2Pesos(a.valor_aporte)}</b></li>`).join('') + '</ul>', true);
    }
    if (r.incluir_plan) h += fila('¿Pide entrar en futuros planes de intervención?', `<b>${esc(r.incluir_plan)}</b>`) + fila('Justificación', esc(r.justificacion_plan || ''), true);
    if (r.observacion) h += fila(r.acuerdo === 'no_requiere' ? 'Por qué no la requiere' : 'Qué no estaba bien en lo registrado', esc(r.observacion), true);
    return `<dl class="c2-res">${h}</dl><p class="c2-reg">Guardada ${esc(c2FechaHora(r.fecha_registro))} por ${esc(r.registrado_por || '')}.</p>`;
  }

  // Preguntas 2 y 3 de la propuesta del jefe (2026-12-20): solo cuando la sede no tiene intervención. Un «No» no saca la sede.
  function c2InclusionHtml(d, id, E, mal){
    const op = v => `<label class="c2-opt"><input type="radio" name="${id('inc')}" value="${v}" data-f="incluir"${d.incluir === v ? ' checked' : ''}><span>${v}</span></label>`;
    return `<div class="c2-inc"><fieldset class="c2-fs"><legend>¿Considera necesario que la sede educativa sea incluida en los futuros planes de intervención de infraestructura física de la Gobernación de Caldas?</legend>
      <div class="c2-sino">${op('Sí')}${op('No')}</div>${E('incluir_plan')}</fieldset>
      <div class="c2-campo c2-obs"><label for="${id('just')}">Justifique su respuesta</label>
      <p class="c2-regla" id="${id('just-ay')}">Indique las necesidades de intervención que presenta la sede o las razones por las cuales considera que no requiere ser incluida en los futuros planes de intervención. Mínimo ${C2_JUST_MIN} caracteres.</p>
      <textarea id="${id('just')}" data-f="just" maxlength="${C2_JUST_MAX}" rows="4"${mal('justificacion_plan', 'e-just') || ` aria-describedby="${id('just-ay')}"`}>${esc(d.just || '')}</textarea>${E('justificacion_plan', id('e-just'))}</div></div>`;
  }

  // Formulario de una sede: un acordeón por tema y solo lo que aplica.
  function c2FormHtml(s, d, abierta){
    const dn = s.dane_sede, id = c => `c2-${dn}-${c}`, errs = c2ErrsDe(dn), E = (campo, i) => c2ErrHtml(errs, campo, i);
    const mal = (campo, i) => (errs.some(e => e.campo === campo) ? ` aria-invalid="true" aria-describedby="${id(i)}"` : '');
    const si = d.tiene_intervencion === 'Sí', k = c2Etapa(d), hoy = c2Hoy();
    const general = errs.filter(e => !C2_CAMPOS_CONOCIDOS.includes(e.campo) && !/^aportes\.\d+$/.test(e.campo));
    let h = general.length ? `<p class="c2-err" role="alert">${general.map(e => esc(e.mensaje)).join(' ')}</p>` : '';
    // «Sí» y «Ya fue reconstruida» no cambian lo registrado; solo se abre lo que venga vacío.
    const c1 = s.corte1 || {}, abre = d.modo === 'no' || d.modo === 'nuevo', fijo = abre ? '' : ' disabled';
    const fijoEst = abre || (d.modo === 'si' && !c2Estados().includes(c1.estado_obra)) ? '' : ' disabled';
    if (d.modo === 'no') h += `<div class="c2-campo c2-obs"><label for="${id('obs')}">¿Qué no está bien?</label><textarea id="${id('obs')}" data-f="obs" maxlength="500" rows="3"${mal('observacion', 'e-obs')}>${esc(d.obs || '')}</textarea>${E('observacion', id('e-obs'))}</div>`;
    if (d.modo === 'no_requiere') return h + `<div class="c2-campo c2-obs"><label for="${id('obs')}">Explique por qué la sede no requiere intervención</label><textarea id="${id('obs')}" data-f="obs" maxlength="500" rows="4"${mal('observacion', 'e-obs')}>${esc(d.obs || '')}</textarea>${E('observacion', id('e-obs'))}</div>`;
    let a = `<fieldset class="c2-fs"><legend>¿La institución educativa tiene intervenciones en ejecución o proyectadas para esta sede?</legend>
      <p class="c2-regla ayuda"><b>Sí</b>: la obra terminó, está en marcha o una entidad ya la tiene planificada, aunque no haya empezado. <b>No</b>: no hay obra ni está planificada.</p>
      <div class="c2-sino"><label class="c2-opt"><input type="radio" name="${id('ti')}" value="Sí" data-f="tiene"${si ? ' checked' : ''}${fijo}><span>Sí</span></label>
      <label class="c2-opt"><input type="radio" name="${id('ti')}" value="No" data-f="tiene"${d.tiene_intervencion === 'No' ? ' checked' : ''}${fijo}><span>No</span></label></div>${E('tiene_intervencion')}</fieldset>`;
    if (d.tiene_intervencion === 'No') a += c2InclusionHtml(d, id, E, mal);
    if (si){
      a += `<div class="c2-campo corto"><label for="${id('estado')}">Estado de la obra</label><select id="${id('estado')}" data-f="estado"${fijoEst}${mal('estado_obra', 'e-estado')}>
        <option value="">Elija…</option>${c2Estados().map(e => `<option${e === d.estado_obra ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select>${E('estado_obra', id('e-estado'))}</div>${fijoEst ? '' : '<p class="c2-regla">Si está planificada y aún no empieza, elija «Planeación».</p>'}`;
    }
    h += c2AcHtml('int', 1, 'Intervención', '', a, abierta('int', true));
    if (si && k >= 0){
      a = `<p class="c2-regla">Valor en pesos, sin decimales (por ejemplo 1.500.000). Es opcional: si no lo conoce, déjelo vacío.</p>`
        + (c1.quien_interviene && !s.respuesta && !(c2D.entidades || []).includes(c1.quien_interviene) ? `<p class="c2-nota">Hoy está registrado «${esc(c1.quien_interviene)}»: agregue cada entidad con su aporte.</p>` : '')
        + d.aportes.map((x, i) => c2AporteHtml(dn, x, i, errs, d.aportes.length)).join('') + E('aportes')
        + `<button type="button" class="sg-btn sec" data-c2="agregar">Agregar otra entidad</button>
        <div class="c2-total"><div><span>Valor de la obra (suma de los aportes)</span><b data-v="total"></b></div>
        <div><span>Quién interviene (resultado)</span><b data-v="quien"></b></div></div>`;
      h += c2AcHtml('ap', 2, 'Quién aporta y cuánto', '', a, abierta('ap', true));
      const fe = (c, oblig) => `<div class="c2-campo"><label for="${id(c)}">${C2_TIT_FECHA[c]}${oblig ? '' : ' <small>(opcional)</small>'}</label>
        <input type="date" id="${id(c)}" data-f="${c}" value="${esc(d[c])}" min="${C2_MIN}" max="${hoy}"${mal(c, 'e-' + c)}>${E(c, id('e-' + c))}</div>`;
      const term = d.estado_obra === 'Terminada' ? 'Fecha real de terminación' : 'Terminación estimada' + (d.estado_obra === 'Ejecución' ? '' : ' <small>(si la conoce)</small>');
      a = `<div class="c2-fechas">${C2_FECHAS.slice(0, k + 1).map((c, i) => fe(c, i === k)).join('')}<div class="c2-campo"><label for="${id('term')}">${term}</label>
        <input type="date" id="${id('term')}" data-f="fecha_terminacion" value="${esc(d.fecha_terminacion)}" min="${C2_MIN}" max="${C2_MAX_TERM}"${mal('fecha_terminacion', 'e-term')}>${E('fecha_terminacion', id('e-term'))}</div></div>`
        + `${E('fechas')}<p class="c2-regla">Las fechas van en orden, desde el 10 de agosto de 2026.</p>`;
      h += c2AcHtml('fe', 3, 'Fechas de la obra', '', a, abierta('fe', true));
    }
    return h;
  }

  function c2AporteHtml(dn, a, i, errs, total){
    const id = c => `c2-${dn}-${c}-${i}`, e = c2ErrHtml(errs, 'aportes.' + i, id('e')), mal = e ? ` aria-invalid="true" aria-describedby="${id('e')}"` : '';
    return `<div class="c2-ap" data-i="${i}"><div class="c2-ap-campos">
      <div class="c2-campo"><label for="${id('t')}">Tipo de entidad</label><select id="${id('t')}" data-f="ap-tipo" data-i="${i}"${mal}>
        <option value="">Elija…</option>${(c2D.entidades || []).map(t => `<option${t === a.tipo ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      ${c2EsDonante(a.tipo) ? c2DonanteHtml(id, a, i, mal) : c2ConNombre(a.tipo) ? `<div class="c2-campo"><label for="${id('n')}">Nombre de la entidad</label><input type="text" id="${id('n')}" data-f="ap-nombre" data-i="${i}" maxlength="200" value="${esc(a.nombre)}" autocomplete="off"${mal}></div>` : ''}
      <div class="c2-campo"><label for="${id('v')}">Valor del aporte (opcional)</label><div class="c2-peso"><span aria-hidden="true">$</span>
        <input type="text" inputmode="numeric" id="${id('v')}" data-f="ap-valor" data-i="${i}" value="${esc(a.valor)}" placeholder="Ej.: 1.500.000" autocomplete="off"${mal}></div></div></div>${c2EsDonante(a.tipo) ? c2DonantePie(a, i) : ''}${e}
      ${total > 1 ? `<button type="button" class="c2-quitar" data-c2="quitar" data-i="${i}" aria-label="Quitar la entidad ${i + 1}">Quitar esta entidad</button>` : ''}</div>`;
  }

  function c2DonanteHtml(id, a, i, mal){
    const lista = c2Donantes(a.tipo), el = c2DonDe(a);
    if (!lista.length) return `<div class="c2-campo"><span class="c2-rot">¿Quién es?</span><button type="button" class="sg-btn sec" data-c2="don-nuevo" data-i="${i}">+ Registrar el donante</button></div>`;
    return `<div class="c2-campo"><label for="${id('n')}">¿Quién es?</label><select id="${id('n')}" data-f="ap-donante" data-i="${i}"${mal}>
      <option value="">Elija…</option>${lista.map(d => `<option value="${esc(d.id_donante)}"${el && el.id_donante === d.id_donante ? ' selected' : ''}>${esc(d.nombre)}</option>`).join('')}
      <option value="+">+ Registrar otro…</option></select></div>`;
  }
  // Debajo del aporte: el contacto ya registrado, o el nombre que se reportó en el corte 1 y todavía no tiene contacto.
  function c2DonantePie(a, i){
    const d = c2DonDe(a), nom = String(a.nombre || '').trim();
    if (d){ // el contacto es opcional (2026-12-23)
      const datos = [d.representante && `<b>${esc(d.representante)}</b>`, ...[d.celular, d.correo, d.direccion].filter(Boolean).map(esc)].filter(Boolean);
      return `<p class="c2-don">${datos.length ? 'Contacto: ' + datos.join(' · ') : 'Sin datos de contacto (opcional).'} <button type="button" class="c2-quitar" data-c2="don-editar" data-i="${i}">${datos.length ? 'Corregir' : 'Agregar contacto'}</button></p>`;
    }
    return nom ? `<p class="c2-don">En el corte 1 reportó «${esc(nom)}». <button type="button" class="c2-quitar" data-c2="don-nuevo" data-i="${i}">Registrar donante</button></p>` : '';
  }
  // Ventana para registrar o corregir un donante. Al guardar queda elegido en el aporte.
  function c2AbrirDonante(dn, i, editar){
    const a = c2Ed[dn] && c2Ed[dn].aportes[i]; if (!a) return;
    const d = editar ? c2DonDe(a) : null, b = d || { nombre: c2DonDe(a) ? '' : String(a.nombre || '').trim(), representante: '', celular: '', correo: '', direccion: '' };
    const campo = (k, t, tipo) => `<div class="c2-campo"><label for="don-${k}">${t}${k === 'nombre' ? '' : ' <small>(opcional)</small>'}</label><input id="don-${k}" type="${tipo}" maxlength="200" value="${esc(b[k] || '')}" autocomplete="off"></div>`;
    const v = ventana({ titulo: d ? 'Corregir el donante' : 'Registrar un donante privado', sub: 'Se registra una sola vez. En las demás sedes solo lo elige.', ancho: 560,
      html: `<form class="c2 c2-donf" id="don-f" novalidate>${campo('nombre', 'Nombre de la entidad o persona que dona', 'text')}${campo('representante', 'Persona de contacto', 'text')}
        <div class="c2-fechas">${campo('celular', 'Teléfono', 'tel')}${campo('correo', 'Correo', 'email')}</div>${campo('direccion', 'Dirección', 'text')}<p class="c2-regla">Solo el nombre es obligatorio. Si no conoce los demás datos, déjelos vacíos y guarde: los puede agregar después.</p></form>`,
      pie: '<button type="button" class="sg-btn sec" data-vt-cerrar>Cancelar</button><button type="submit" form="don-f" class="sg-btn prim">Guardar</button>' });
    v.el.classList.add('c2-vt');
    const f = v.cuerpo.querySelector('form'), limpiar = x => { const p = x.parentElement.querySelector('.c2-err'); if (p) p.remove(); x.removeAttribute('aria-invalid'); };
    f.querySelector(b.nombre ? '#don-representante' : '#don-nombre').focus();
    f.addEventListener('input', ev => limpiar(ev.target));
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const btn = v.pie.querySelector('[type=submit]'); if (btn.disabled) return;
      const datos = { id_donante: d ? d.id_donante : '', tipo: a.tipo };
      ['nombre', 'representante', 'celular', 'correo', 'direccion'].forEach(k => { const x = f.querySelector('#don-' + k); limpiar(x); datos[k] = x.value; });
      const soltar = ocupar(btn, 'Guardando…');
      let r; try { r = await backend('guardarDonante2', { token: sesion.token, donante: datos }); } catch (err) { r = { ok: false, error: err.message }; }
      soltar();
      if (!r.ok){
        (r.errores || []).forEach(e => { const x = f.querySelector('#don-' + e.campo); if (x){ x.setAttribute('aria-invalid', 'true'); x.insertAdjacentHTML('afterend', `<span class="c2-err" role="alert">${esc(e.mensaje)}</span>`); } });
        const p = f.querySelector('[aria-invalid]'); if (p) p.focus(); else avisar(r.error || 'No se pudo guardar.', 'error');
        return;
      }
      c2D.donantes = r.donantes;
      c2Mod(dn, x => { if (x.aportes[i]) x.aportes[i].nombre = r.donante.nombre; });
      c2QuitarErr(dn, 'aportes.' + i);
      v.cerrar(true); c2PintarFicha();
      avisar(d ? 'Los datos quedaron guardados.' : 'Quedó registrado. En otras sedes solo tiene que elegirlo.', 'ok');
    });
  }

  // Resultados que cambian al teclear: total, quién interviene, resumen de cada acordeón y lo que falta. No repinta el formulario.
  function c2Vivo(dn){
    const s = c2Sede(dn), d = c2Ed[dn], cu = c2Ficha && c2Ficha.id === dn && c2Ficha.v.cuerpo;
    if (!cu || !s || !d) return;
    const pon = (k, t) => { const x = cu.querySelector(`[data-v="${k}"]`); if (x) x.textContent = t; return x; };
    const t = c2Total(d), si = d.tiene_intervencion === 'Sí', e = c2Validar(d).filter(x => !si || d.estado_obra || ['int', 'obs'].includes(c2Seccion(x.campo))), marcados = c2ErrsDe(dn);
    const total = t.suma || !t.sin ? c2Pesos(t.suma) + (t.sin ? ` · ${c2Plural(t.sin, 'aporte sin valor aún', 'aportes sin valor aún')}` : '') : 'Sin valor aún';
    pon('total', total); pon('quien', c2Quien(d) || '—');
    pon('r-int', !d.tiene_intervencion ? 'Responda Sí o No' : si ? (d.estado_obra ? 'Sí · ' + d.estado_obra : 'Elija el estado de la obra') : 'No hay obra ni está planificada');
    pon('r-ap', c2Quien(d) ? `${c2Quien(d)} · ${total}` : 'Elija al menos una entidad');
    const nFe = C2_FECHAS.concat('fecha_terminacion').filter(c => d[c]).length;
    pon('r-fe', nFe ? c2Plural(nFe, 'fecha escrita', 'fechas escritas') : 'Todavía sin fechas');
    ['int', 'ap', 'fe'].forEach((sec, i) => {
      const falta = e.some(x => c2Seccion(x.campo) === sec), mal = marcados.some(x => c2Seccion(x.campo) === sec), n = pon('n-' + sec, mal ? '!' : falta ? i + 1 : '✓');
      if (n) n.className = 'ac-n' + (mal ? ' mal' : falta ? '' : ' ok');
    });
    c2GuiaSede(dn, e);
    c2PintarPie(dn);
  }

  // Cambia un borrador y deja guardada una copia en la pestaña.
  function c2Mod(dn, fn){
    const s = c2Sede(dn); if (!s) return;
    if (!c2Ed[dn]){ c2Ed[dn] = s.respuesta ? c2DeRespuesta(s.respuesta, s.corte1) : c2Vacio(); }
    fn(c2Ed[dn]);
    c2Normalizar(c2Ed[dn]);
    c2GuardarBorr();
  }
  const c2QuitarErr = (dn, campo) => {
    if (c2Err[dn]) c2Err[dn] = c2Err[dn].filter(e => e.campo !== campo);
    if (c2Ficha && c2Ficha.id === dn) c2Ficha.v.cuerpo.querySelectorAll(`.c2-err[data-err="${campo}"]`).forEach(p => {
    (p.closest('.c2-ap, .c2-campo') || p.parentElement).querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); p.remove(); });
  };
  // Abre el acordeón del primer error y deja el cursor en su campo.
  function c2IrAlError(){
    const cu = c2Ficha && c2Ficha.v.cuerpo, p = cu && cu.querySelector('.c2-err');
    if (!p) return;
    const ac = p.closest('details'), fila = p.closest('.c2-ap'), caja = fila || p.closest('.c2-campo, .c2-fs') || p.previousElementSibling || p.parentElement;
    if (ac) ac.open = true;
    let campo = caja.querySelector('input, select, textarea');
    if (fila){ // en la fila de un aporte, el primer campo sin llenar
      const a = c2Ed[c2Ficha.id].aportes[Number(fila.dataset.i)];
      campo = fila.querySelector(!a.tipo ? '[data-f="ap-tipo"]' : c2EsDonante(a.tipo) && !c2DonDe(a) ? '[data-c2="don-nuevo"], [data-f="ap-donante"]' : c2ConNombre(a.tipo) && !String(a.nombre || '').trim() ? '[data-f="ap-nombre"]' : '[data-f="ap-valor"]') || campo;
    }
    if (campo){ campo.focus({ preventScroll: true }); campo.scrollIntoView({ block: 'center' }); }
  }

  // Al responder la última sede: felicita y ofrece el paso que sigue.
  function c2Terminado(){
    const v = c2Ficha.v, sig = c2PrimerPaso(), n = c2D.sedes.length;
    const T = { quien: ['diga quién responde por la alcaldía.', 'Ir a quién responde'], rectores: ['confirme los datos de los rectores.', 'Seguir: los rectores'] }[sig] || ['descargue el certificado.', 'Seguir: el certificado'];
    v.titulo('Sedes respondidas', c2Cap(c2D.municipio)); v.el.querySelector('.c2-vguia').hidden = true;
    v.cuerpo.innerHTML = `<div class="c2 c2-fin"><div class="c2-fin-copi" aria-hidden="true"></div><h3>¡Listo! Respondió ${n === 1 ? 'su sede' : `las ${c2Num(n)} sedes`}.</h3><p>Lo que sigue: ${T[0]}</p></div>`;
    v.pie.innerHTML = `<span class="flex"></span><div class="c2-pie-b"><button type="button" class="sg-btn sec" data-c2="cerrar-ficha">Volver a la lista</button><button type="button" class="sg-btn prim" data-c2="paso" data-p="${sig}">${T[1]}</button></div>`;
    const copi = typeof copiFigura === 'function' && copiFigura(v.cuerpo.querySelector('.c2-fin-copi'), { ancho: 130, cara: 'alegria', antena: 'celebra', saluda: false });
    if (copi) copi.anim('celebra');
    v.pie.querySelector('.prim').focus();
  }

  /* ─── paso 3: rectores ─── */

  const C2_REC_CAMPOS = ['rector_nombre', 'rector_celular', 'rector_correo'];
  const c2Inst = ie => c2D.instituciones.find(x => x.dane_ie === ie);
  const c2RecBase = ie => { const i = c2Inst(ie) || {}; return i.confirmado || i.actual || {}; };

  function c2PanelRectores(){
    const ies = c2D.instituciones;
    return `<ul class="c2-lista c2-ies">${ies.map(c2RecHtml).join('') || '<li class="c2-vacio">Este municipio no tiene instituciones.</li>'}</ul>
      ${c2Solo ? '' : `<div class="c2-barra${c2RecPendientes().length ? '' : ' oculto'}" id="c2-barra-rec">${c2BarraRecHtml()}</div>`}`;
  }
  function c2BarraRecHtml(){
    const pend = c2RecPendientes(), listas = c2RecListas(), inc = pend.length - listas.length;
    return pend.length ? `<p><b>${pend.length === 1 ? `El rector de «${esc(c2Cap(pend[0].institucion))}» tiene cambios sin guardar` : c2Plural(pend.length, 'institución con cambios sin guardar', 'instituciones con cambios sin guardar')}</b>${inc ? ` · ${c2Plural(inc, 'incompleta', 'incompletas')}` : ''}</p>
      <div class="c2-barra-b"><button type="button" class="sg-btn sec" data-c2="rec-descartar-todo">Descartar</button>
      ${listas.length ? `<button type="button" class="sg-btn prim" data-c2="guardar-rec">Guardar ${c2Plural(listas.length, 'institución', 'instituciones')}</button>` : ''}</div>` : '';
  }
  function c2RecHtml(i){
    const ed = c2RecEd[i.dane_ie], conf = i.confirmado, ie = esc(i.dane_ie), errs = c2RecErr[i.dane_ie] || [];
    const d = ed && ed.modo === 'corregir' ? ed : conf || i.actual || {};
    const est = ed ? (c2RecValidar(ed).length ? ['ambar', 'Incompleta', 'incompleta'] : ['ambar', 'Sin guardar', 'lista']) : conf ? ['ok', conf.cambio ? 'Confirmado con correcciones' : 'Confirmado', 'guardada'] : ['no', 'Por confirmar', 'sin'];
    return `<li class="c2-ie e-${est[2]}"><span class="c2-marca" aria-hidden="true">${conf && !ed ? '✓' : ''}</span>
      <div class="c2-ie-tx"><b>${esc(i.institucion)}</b><span><strong>${esc(d.rector_nombre || 'Sin nombre')}</strong> · ${esc(d.rector_celular || 'sin celular')} · ${esc(d.rector_correo || 'sin correo')}</span>
      ${errs.length ? `<p class="c2-err" role="alert">${errs.map(e => esc(e.mensaje)).join(' ')}</p>` : ''}</div>
      <span class="sg-etiqueta ${est[0]}">${est[1]}</span>
      ${c2Solo ? '' : `<div class="c2-ie-b"><button type="button" class="sg-btn sec" data-c2="rec-corregir" data-ie="${ie}" aria-label="Corregir los datos de ${esc(i.institucion)}">Corregir</button>
        ${ed ? `<button type="button" class="sg-btn sec" data-c2="rec-deshacer" data-ie="${ie}" aria-label="Deshacer el cambio de ${esc(i.institucion)}">Deshacer</button>` : conf ? '' : `<button type="button" class="sg-btn prim" data-c2="rec-ok" data-ie="${ie}" aria-label="Los datos de ${esc(i.institucion)} están bien">Los datos están bien</button>`}</div>`}</li>`;
  }

  function c2AbrirRector(ie){
    const i = c2Inst(ie), b = c2RecBase(ie);
    if (!i) return;
    if (!c2RecEd[ie] || c2RecEd[ie].modo !== 'corregir') c2RecEd[ie] = { modo: 'corregir', rector_nombre: b.rector_nombre || '', rector_celular: b.rector_celular || '', rector_correo: b.rector_correo || '' };
    const v = ventana({ titulo: i.institucion, sub: `Datos del rector · DANE ${ie} · ${c2Plural(i.n_sedes, 'sede', 'sedes')}`, ancho: 560, antesDeCerrar: c2PuedeSalir, alCerrar: c2AlCerrar,
      pie: `<span class="flex"></span><div class="c2-pie-b"><button type="button" class="sg-btn sec" data-c2="rec-cancelar">Cancelar</button><button type="button" class="sg-btn prim" data-c2="guardar-rector">Guardar</button></div>` });
    v.el.classList.add('c2-vt');
    c2Escuchar(v.el);
    c2Ficha = { v, tipo: 'rector', id: ie, orden: [] };
    c2PintarRector();
    v.cuerpo.querySelector('[data-fr="rector_nombre"]').focus();
  }
  function c2PintarRector(){
    const ie = c2Ficha.id, ed = c2RecEd[ie], errs = (c2RecErr[ie] || []).slice();
    if (c2RecMostrar[ie]) c2RecValidar(ed).forEach(x => { if (!errs.some(y => y.campo === x.campo)) errs.push(x); });
    const general = errs.filter(e => !C2_REC_CAMPOS.includes(e.campo));
    const campo = (c, t, tipo, extra) => { const e = c2ErrHtml(errs, c, 'c2r-e-' + c);
      return `<div class="c2-campo"><label for="c2r-${c}">${t}</label><input type="${tipo}" id="c2r-${c}" data-fr="${c}" data-ie="${esc(ie)}" value="${esc(ed[c])}" autocomplete="off" ${extra}${e ? ` aria-invalid="true" aria-describedby="c2r-e-${c}"` : ''}>${e}</div>`; };
    c2Ficha.v.cuerpo.innerHTML = `<div class="c2 c2-ficha">${general.length ? `<p class="c2-err" role="alert">${general.map(e => esc(e.mensaje)).join(' ')}</p>` : ''}
      ${campo('rector_nombre', 'Nombre del rector', 'text', 'maxlength="200"')}${campo('rector_celular', 'Celular', 'tel', 'inputmode="numeric" maxlength="14" placeholder="3001234567"')}${campo('rector_correo', 'Correo', 'email', 'maxlength="200"')}</div>`;
  }

  /* ─── paso 1: quién responde ─── */

  // «12500000000» → «12.500 millones de pesos»: ayuda a ver si sobra o falta un cero.
  function c2EnPalabras(n){
    if (!(n >= 1e6)) return '';
    const m = Math.floor(n / 1e6), resto = Math.round(n % 1e6);
    return `${c2Num(m)} ${m === 1 ? 'millón' : 'millones'}${resto ? ' ' + c2Num(resto) : ' de'} pesos`;
  }
  const c2CampoMu = (k, t, tipo, extra) => { const v = (c2Mu || c2MuBase())[k], e = c2MuErr[k];
    return `<div class="c2-campo"><label for="c2m-${k}">${t}</label><input type="${tipo}" id="c2m-${k}" data-mu="${k}" value="${esc(v || '')}" maxlength="200" ${extra || ''}${c2Solo ? ' disabled' : ''}${e ? ` aria-invalid="true" aria-describedby="c2m-e-${k}"` : ''}>${e ? `<p class="c2-err" role="alert" id="c2m-e-${k}">${esc(e)}</p>` : ''}</div>`; };

  function c2PanelQuien(){
    if (c2Solo && !c2D.responsable) return '<p class="c2-aviso">La alcaldía todavía no ha dicho quién responde.</p>';
    return `<form class="c2-angosto c2-hoja" data-mf="quien" novalidate><h2>Funcionario responsable de la respuesta de la entidad</h2>
      <p>Escriba sus datos. Quedan en la certificación y la Secretaría los usa si tiene una pregunta. Al descargar el certificado se elige quién lo firma: el alcalde o usted.</p>
      <div class="c2-dos">${c2CampoMu('nombre', 'Nombre y apellido', 'text', 'autocomplete="name"')}${c2CampoMu('cargo', 'Cargo en el municipio', 'text', 'autocomplete="organization-title" placeholder="Secretario de Planeación"')}
      ${c2CampoMu('celular', 'Teléfono', 'tel', 'inputmode="numeric" autocomplete="tel"')}${c2CampoMu('correo', 'Correo', 'email', 'autocomplete="email"')}</div>
      ${c2Solo ? '' : `<div class="c2-acc"><button type="submit" class="sg-btn prim">${c2D.responsable ? 'Guardar' : 'Guardar y seguir'}</button></div>`}</form>`;
  }

  /* ─── paso 4: valores del municipio (los dos opcionales, 2026-12-18) ─── */

  const C2_VALORES = [
    ['valor_invertido', '¿Cuánto es el valor estimado que invirtió la alcaldía en la reconstrucción de las sedes educativas del municipio?'],
    ['valor_estimado', '¿Cuál es el valor total estimado de lo que cuesta la reconstrucción de las sedes educativas en el municipio?'],
  ];
  function c2PanelValor(){
    const rep = c2D.sedes.reduce((s, x) => s + ((x.respuesta && x.respuesta.valor_obra) || 0), 0);
    if (c2Solo && !c2HayValores(c2D)) return '<p class="c2-aviso">La alcaldía no ha escrito estos valores. Son opcionales.</p>';
    const campo = ([k, t]) => { const v = c2ValTxt(k), e = c2MuErr[k];
      return `<div class="c2-campo c2-valor"><label for="c2m-${k}">${t}</label><div class="c2-peso"><span aria-hidden="true">$</span><input type="text" inputmode="numeric" id="c2m-${k}" data-mu="${k}" value="${esc(v)}" placeholder="Escriba el valor" autocomplete="off"${c2Solo ? ' disabled' : ''}${e ? ` aria-invalid="true" aria-describedby="c2m-e-${k}"` : ''}></div>
        <p class="c2-palabras" id="c2m-p-${k}" aria-live="polite">${esc(c2EnPalabras(c2ParseValor(v)))}</p>${e ? `<p class="c2-err" role="alert" id="c2m-e-${k}">${esc(e)}</p>` : ''}</div>`; };
    return `<form class="c2-angosto c2-hoja" data-mf="valor" novalidate><h2>Valores del municipio</h2>
      <p>Son opcionales: si no los conoce, déjelos vacíos y siga. Se guardan aparte y no se suman al valor de las obras.</p>
      ${C2_VALORES.map(campo).join('')}
      ${rep ? `<p class="c2-regla">En obras con aportes reportó ${c2Pesos(rep)}.</p>` : ''}
      ${c2Solo ? '' : `<div class="c2-acc"><button type="submit" class="sg-btn prim">${c2HayValores(c2D) ? 'Guardar' : 'Guardar y seguir'}</button></div>`}</form>`;
  }

  // Guarda uno de los dos formularios. Si era lo que seguía, pasa al paso siguiente.
  async function c2GuardarMunicipio(cual, btn){
    const datos = { token: sesion.token }, nuevo = cual === 'quien' ? !c2D.responsable : !c2HayValores(c2D);
    if (cual === 'quien') datos.responsable = Object.assign({}, c2MuBase(), c2Mu || {});
    else {
      c2MuErr = {};
      C2_VALORES.forEach(([k]) => { const v = c2ParseValor(c2ValTxt(k)); if (isNaN(v)) c2MuErr[k] = 'Escriba el valor solo con números, por ejemplo 1.500.000.'; datos[k] = v == null ? '' : v; });
      if (Object.keys(c2MuErr).length){ c2PintarPanel(); const mal = c2Panel().querySelector('[aria-invalid]'); if (mal) mal.focus(); return; }
      if (!c2ValSucio()){ c2Val = null; c2IrAPaso(c2PrimerPaso()); return; } // nada que guardar: sigue
    }
    if ((cual === 'quien' ? c2MuSucio() : c2ValSucio()) && !(await c2ConfirmarInvalidar())) return;
    const soltar = ocupar(btn, 'Guardando…');
    let r;
    try { r = await backend('guardarMunicipio2', datos); } catch (err) { r = { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
    c2MuErr = {};
    if (!r || !r.ok){
      ((r && r.errores) || []).forEach(e => { c2MuErr[e.campo] = e.mensaje; });
      soltar(); c2PintarPanel();
      const mal = c2Panel().querySelector('[aria-invalid]'); if (mal) mal.focus(); else avisar((r && r.error) || 'No se pudo guardar.', 'error');
      return;
    }
    if (cual === 'quien') c2Mu = null; else c2Val = null;
    c2GuardarBorr();
    await c2Releer();
    soltar(); c2Pintar();
    avisar(cual === 'quien' ? 'Sus datos quedaron guardados.' : 'Los valores quedaron guardados.', 'ok');
    if (nuevo) c2IrAPaso(c2PrimerPaso());
  }

  /* ─── paso 5: certificado (Word y PDF firmado) ─── */

  function c2PanelCert(){
    const c = c2Cert(), g = c.generado && c.etapa !== 'desactualizada' ? c.generado : null, paso2 = !!g && c2FormatoCodigo === g.codigo_verificacion;
    if (c2Solo || c.etapa === 'cargada') return c2PanelPdf();
    return c2PanelWord().replace(/<\/div>$/, '') + c2Instr(3, false, 'Firmar y cargar el PDF', paso2 ? 'Lo firma quien se eligió al descargarlo' : 'Se habilita cuando pase el contenido a su formato', c2PanelPdf(), paso2) + '</div>';
  }

  // Una instrucción a la vez: se abre la que sigue y la hecha queda en una línea.
  const c2Instr = (n, ok, tit, sub, html, ab) => `<details class="ac"${ab ? ' open' : ''}><summary><span class="ac-n${ok ? ' ok' : ''}">${ok ? '✓' : n}</span><span class="ac-t"><b>${tit}</b><small>${sub}</small></span></summary><div class="ac-c">${html}</div></details>`;

  function c2PanelWord(){
    const c = c2Cert(), listo = c2TodoRespondido() && !c2HayCambios(), g = c.generado && c.etapa !== 'desactualizada' ? c.generado : null;
    const formatoOk = !!g && c2FormatoCodigo === g.codigo_verificacion;
    const bloqueo = c2HayCambios() ? `Guarde los cambios de ${c2CambiosTxt()} antes de descargar la certificación.` : (!c2TodoRespondido() ? 'Se habilita cuando complete los pasos anteriores.' : '');
    const fp = c2MuSucio() ? 'quien' : c2Pendientes().length ? 'sedes' : c2RecPendientes().length ? 'rectores' : c2ValSucio() ? 'valor' : c2PrimerPaso();
    const falta = [fp, { quien: 'Ir a quién responde', sedes: 'Ir a las sedes', rectores: 'Ir a los rectores', valor: 'Ir a los valores' }[fp] || 'Continuar'];
    return `<div class="c2-angosto">${c.etapa === 'desactualizada' ? '<p class="c2-alerta"><b>La certificación que cargó ya no corresponde a sus respuestas.</b> Descargue el Word de nuevo, pase el contenido a su formato, fírmelo y cargue la nueva.</p>' : ''}
      ${c2Instr(1, !!g, 'Descargar la certificación en Word', g ? `Descargada ${esc(c2FechaHora(g.fecha))} · código ${esc(g.codigo_verificacion)}` : 'La aplicación la arma con sus respuestas', `
        <p>La aplicación arma la certificación en Word con sus respuestas. Es el contenido que debe pasar a su formato: <b>no se firma tal como se descarga.</b></p>
        ${bloqueo ? `<p class="c2-aviso">${bloqueo}</p>` : ''}
        <div class="c2-acc"><button type="button" class="sg-btn ${g || bloqueo ? 'sec' : 'prim'}" data-c2="generar" ${listo ? '' : 'disabled'}>${ic('descargar')}${g ? 'Descargar el Word de nuevo' : 'Descargar la certificación en Word'}</button>
        ${bloqueo ? `<button type="button" class="sg-btn prim" data-c2="paso" data-p="${falta[0]}">${falta[1]}</button>` : ''}</div>`, !g || !!bloqueo)}
      ${c2Instr(2, formatoOk, 'Pasar el contenido al formato de su alcaldía', g ? (formatoOk ? 'Hecho' : 'Con su membrete, sin cambiar nada') : 'Se habilita cuando descargue la certificación', g ? `
        <ol class="c2-pasos-l"><li>Abra el formato oficial de su alcaldía (con su membrete).</li><li>Copie el texto y las <b>dos tablas completas</b>, sin cambiar nada.</li>
        <li>Conserve el código de verificación <b class="mono">${esc(g.codigo_verificacion)}</b>: está en la fila de encabezado de las tablas.</li><li>Si después cambia algún dato, descargue la certificación de nuevo: el código cambia y la anterior deja de valer.</li></ol>
        <label class="c2-casilla"><input type="checkbox" id="c2-formato" ${formatoOk ? 'checked' : ''}${c2Solo ? ' disabled' : ''}> <span>Ya pasé el contenido al formato de mi alcaldía</span></label>
`
        : '<p class="c2-regla">Se habilita cuando descargue la certificación.</p>', !!g && !bloqueo && !formatoOk)}</div>`;
  }
  /* Quién firma (2026-12-22): se pregunta antes de cada descarga. Devuelve 'alcalde', 'responsable' o null si cancela.
     Si el alcalde fue quien diligenció (mismo nombre o cargo «Alcalde»), no se pregunta. «Alcalde encargado» sí se pregunta. */
  async function c2PreguntarFirma(){
    const R = c2D.responsable, llano = t => normalizar(t).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!R || !R.nombre || llano(R.nombre) === llano(c2D.alcalde_nombre) || /^alcalde(sa)?( municipal)?$/.test(llano(R.cargo))) return 'alcalde';
    const op = (v, t, d) => `<label class="conf-casilla"><input type="radio" name="c2-firma" value="${v}"> <span><b>${t}</b><br>${d}</span></label>`;
    const dialogo = mostrarDialogo({ titulo: '¿Quién va a firmar el certificado?',
      html: `<div role="radiogroup" aria-labelledby="dlg-tit">${op('alcalde', 'El alcalde', `${c2D.alcalde_nombre ? esc(c2Cap(c2D.alcalde_nombre)) + ', ' : ''}Alcalde Municipal`)}
        ${op('responsable', 'Quien diligenció la información', `${esc(R.nombre)}, ${esc(R.cargo)}`)}</div>
        <div id="c2-firma-aut" class="oculto"><label class="conf-casilla"><input type="checkbox" id="c2-firma-ok"> <span>Confirmo que la alcaldía me autorizó para firmar este certificado.</span></label></div>`,
      botones: [{ texto: 'Cancelar', valor: false, clase: 'sec' }, { texto: 'Descargar', valor: true }] });
    const cuerpo = document.getElementById('dlg-cuerpo'), boton = document.querySelector('#dlg-acc .b:last-child'), ok = document.getElementById('c2-firma-ok');
    const radios = [...cuerpo.querySelectorAll('[name="c2-firma"]')];
    let elegido = '';
    const revisar = () => {
      elegido = (radios.find(x => x.checked) || {}).value || '';
      document.getElementById('c2-firma-aut').classList.toggle('oculto', elegido !== 'responsable');
      if (elegido !== 'responsable') ok.checked = false;
      boton.disabled = !elegido || (elegido === 'responsable' && !ok.checked);
    };
    radios.concat(ok).forEach(x => x.addEventListener('change', revisar));
    revisar(); radios[0].focus();
    return (await dialogo) === true ? elegido : null;
  }
  async function c2GenerarWord(btn){
    const firmante = await c2PreguntarFirma();
    if (!firmante) return;
    const soltar = ocupar(btn, 'Generando…');
    try {
      const r = await backend('generarCertificado2', { token: sesion.token });
      if (!r.ok){ avisar(r.error || 'No se pudo generar la certificación.', 'error'); return; }
      if (typeof descargarWordCorte2 !== 'function'){ avisar('Falta cargar certificado2.js.', 'error'); return; }
      descargarWordCorte2(Object.assign({}, r.datos, { firmante }), r.codigo_verificacion, r.fecha);
      await c2Recargar();
      avisar('Certificación descargada en Word. Pase su contenido al formato de su alcaldía sin modificarlo.', 'ok');
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); c2Pintar(); }
  }

  // PDF firmado

  function c2PanelPdf(){
    const c = c2Cert(), cg = c.cargado, g = c.generado;
    const cargada = c.etapa === 'cargada';
    const puede = !c2Solo && !!g && (cargada || !cg || g.codigo_verificacion !== cg.codigo_verificacion) && (cargada || c2FormatoCodigo === g.codigo_verificacion);
    const ver = cg ? `<div class="c2-acc"><button type="button" class="sg-btn sec" data-c2="descargar-pdf">${ic('documento')}Ver el PDF cargado${c.etapa === 'desactualizada' ? ' (anterior)' : ''}</button></div>` : '';
    let h = '';
    if (cargada) h += `<div class="c2-hecho grande"><h3>${ic('bien')}Reporte finalizado</h3><p>Certificación cargada ${esc(c2FechaHora(cg.fecha))}: ${esc(cg.archivo_nombre)}.</p>${ver}</div>`;
    else if (c.etapa === 'desactualizada') h += '<p class="c2-alerta"><b>La certificación cargada ya no corresponde a las respuestas.</b> Se cambió algo después de cargarla: debe descargar el Word de nuevo y cargar una nueva.</p>' + ver;
    else if (!cg && c2Solo) h += '<p class="c2-aviso">Todavía no se ha cargado la certificación firmada.</p>';
    if (!c2Solo){
      const zona = puede ? `<div class="c2-soltar" id="c2-soltar">${ic('cargar')}<button type="button" class="sg-btn ${cargada ? 'sec' : 'prim'}" data-c2="elegir-pdf">${cargada ? 'Cargar otro escaneo' : 'Elegir el PDF firmado'}</button>
        <span>o arrástrelo aquí. Si pesa más de 10 MB, escanéelo en blanco y negro o en escala de grises, a 150 o 200 ppp.</span></div>
        <input type="file" id="c2-archivo" accept="application/pdf,.pdf" class="oculto">`
        : `<div class="c2-aviso" id="c2-soltar-aun"><p>${!g || c.etapa === 'desactualizada' ? 'Se habilita cuando descargue la certificación y la pase a su formato.' : 'Se habilita cuando marque que ya pasó el contenido a su formato.'}</p></div>`;
      const pasos = `<ol class="c2-num"><li>Firme <b>el documento en el formato de su alcaldía</b> (no el Word que descargó). Lo firma la persona cuyo nombre sale en él.</li>
        <li>Escanéelo como <b>un solo PDF</b> con todas sus páginas (máximo 10 MB).</li><li>Cárguelo aquí.</li></ol>${zona}`;
      h += cargada ? `<details class="c2-mas"><summary>Cargar otro escaneo</summary>${pasos}</details>` : pasos;
    }
    return `<div class="c2-angosto">${h}</div>`;
  }

  async function c2CargarPdf(archivo){
    if (!archivo) return;
    const g = c2Cert().generado;
    if (!g){ avisar('Descargue primero la certificación.', 'error'); return; }
    if (!/\.pdf$/i.test(archivo.name) && archivo.type !== 'application/pdf'){ avisar('El archivo debe ser un PDF. Escanee la certificación firmada como PDF.', 'error'); return; }
    if (archivo.size > C2_MAX_PDF){ avisar(`El archivo supera el máximo de 10 MB (pesa ${c2Tam(archivo.size)}). Escanéelo en blanco y negro o en escala de grises, a 150 o 200 ppp.`, 'error'); return; }
    const cab = new TextDecoder('latin1').decode(await archivo.slice(0, 5).arrayBuffer());
    if (cab !== '%PDF-'){ avisar('El archivo no es un PDF válido. Escanee la certificación firmada como PDF.', 'error'); return; }
    const dialogo = mostrarDialogo({ titulo: 'Cargar la certificación firmada',
      html: `<p>Va a cargar <b>${esc(archivo.name)}</b> (${c2Tam(archivo.size)}) como el certificado de ${esc(c2D.municipio)}.</p>
        <label class="conf-casilla"><input type="checkbox" id="c2-dlg-ok"> <span>Confirmo que es el <b>formato oficial de mi alcaldía</b>, está firmado y muestra el código <b class="mono">${esc(g.codigo_verificacion)}</b>.</span></label>
        <p class="nota-dlg">Con este cargue termina la certificación.</p>`,
      botones: [{ texto: 'Cancelar', valor: false, clase: 'sec' }, { texto: 'Cargar', valor: true }] });
    const casilla = document.getElementById('c2-dlg-ok'), boton = document.querySelector('#dlg-acc .b:last-child');
    if (casilla && boton){ boton.disabled = true; casilla.addEventListener('change', () => { boton.disabled = !casilla.checked; }); casilla.focus(); }
    if ((await dialogo) !== true) return;
    const btn = c2Raiz.querySelector('[data-c2="elegir-pdf"]');
    const soltar = ocupar(btn, 'Cargando… puede tardar unos minutos');
    try {
      const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).replace(/^data:[^,]*,/, '')); fr.onerror = () => rej(new Error('No se pudo leer el archivo.')); fr.readAsDataURL(archivo); });
      const r = await backend('subirCertificado2', { token: sesion.token, nombre_archivo: archivo.name, contenido_b64: b64, codigo_verificacion: g.codigo_verificacion });
      if (!r.ok){ avisar(r.error || 'No se pudo cargar la certificación.', 'error'); return; }
      await c2Recargar();
      avisar(r.ya_estaba ? 'Ese mismo archivo ya estaba cargado: no se duplicó.' : 'Certificación cargada. Su municipio ya terminó.', 'ok');
      if (!r.ya_estaba && typeof copiCelebra === 'function') copiCelebra('¡Lo logramos! Su municipio quedó certificado. Gracias.');
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); c2Pintar(); }
  }
  async function c2DescargarPdf(btn){
    const soltar = ocupar(btn, 'Descargando…');
    try {
      const datos = { token: sesion.token };
      if (c2Opc.municipio) datos.municipio = c2Opc.municipio;
      const r = await backend('descargarCertificado2', datos);
      if (!r.ok){ avisar(r.error || 'No se pudo descargar la certificación.', 'error'); return; }
      const bin = atob(r.contenido_b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.download = r.nombre || 'certificacion_corte2.pdf';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); }
  }

  /* ─── guardado ─── */

  // ¿Ya había una certificación generada o cargada? Cambiar respuestas la invalida.
  async function c2ConfirmarInvalidar(){
    const c = c2Cert();
    if (!c.generado && !c.cargado) return true;
    return confirmar({ titulo: 'Cambiar respuestas ya certificadas',
      html: `<p>Ya ${c.cargado ? 'cargó' : 'descargó'} la certificación con las respuestas actuales. Si guarda estos cambios, esa certificación deja de valer y deberá <b>descargar, pasar a su formato, firmar y cargar una nueva</b>.</p>`,
      aceptar: 'Guardar de todos modos' });
  }

  function c2PonerErrores(errores){
    (errores || []).forEach(e => {
      if (e.dane_sede){ (c2Err[e.dane_sede] = c2Err[e.dane_sede] || []).push({ campo: e.campo, mensaje: e.mensaje }); c2Mostrar[e.dane_sede] = true; }
      if (e.dane_ie){ (c2RecErr[e.dane_ie] = c2RecErr[e.dane_ie] || []).push({ campo: e.campo, mensaje: e.mensaje }); c2RecMostrar[e.dane_ie] = true; }
    });
  }

  const C2_SIN_GUARDAR = r => (r.error || 'No se pudo guardar.') + (r.errores && r.errores.length ? ' No se guardó nada: revise lo marcado en rojo.' : '');
  async function c2EnviarSedes(danes){
    let r;
    try { r = await backend('guardarCorte2', { token: sesion.token, respuestas: danes.map(dn => c2Payload(dn, c2Ed[dn])), rectores: [] }); }
    catch (err) { return { ok: false, error: err.message || 'No se pudo contactar el servidor. Sus cambios siguen en pantalla: intente de nuevo.' }; }
    if (!r || !r.ok){ c2PonerErrores(r && r.errores); return r || { ok: false }; }
    danes.forEach(c2Olvidar);
    await c2Releer();
    return r;
  }
  // Ya se guardó: si la lista no se pudo actualizar, se dice, para que nadie responda dos veces.
  async function c2Releer(){
    let ok = false;
    try { ok = await c2Recargar(); } catch (e) { /* se avisa abajo */ }
    if (!ok) avisar('Sus respuestas se guardaron, pero no se pudo actualizar la pantalla. Recargue la página.', 'error');
  }

  // Varias sedes a la vez, desde la barra de la lista.
  async function c2GuardarLote(danes, btn){
    let incompletas = 0; const listas = [];
    danes.forEach(dn => { c2Mostrar[dn] = true; c2Err[dn] = []; if (c2Validar(c2Ed[dn]).length) incompletas++; else listas.push(dn); });
    if (!listas.length){ avisar('Complete los datos marcados antes de guardar.', 'error'); c2AbrirFicha(danes[0]); c2IrAlError(); return; }
    if (!(await c2ConfirmarInvalidar())) return;
    const soltar = ocupar(btn, 'Guardando…'), r = await c2EnviarSedes(listas);
    soltar(); c2Pintar();
    if (r.ok){ avisar(`Se guardó ${c2Plural(listas.length, 'sede', 'sedes')}.` + (incompletas ? ` Quedan ${incompletas} incompleta${incompletas === 1 ? '' : 's'}.` : ''), 'ok'); return; }
    avisar(C2_SIN_GUARDAR(r), 'error');
    const primera = (r.errores || []).find(e => e.dane_sede); if (primera){ c2AbrirFicha(primera.dane_sede); c2IrAlError(); }
  }

  // La sede abierta: guarda y vuelve a la lista (muestra aprobada).
  async function c2GuardarFicha(btn){
    const f = c2Ficha, dn = f.id, s = c2Sede(dn), eraNueva = !s.respuesta;
    const acabo = (c2Ed[dn] || {}).estado_obra === 'Terminada' && !(s.respuesta && s.respuesta.estado_obra === 'Terminada'); // obra que pasa a terminada
    c2Mostrar[dn] = true; c2Err[dn] = [];
    if (c2Validar(c2Ed[dn]).length){ c2PintarFicha(); c2IrAlError(); return; }
    if (!(await c2ConfirmarInvalidar())) return;
    const soltar = ocupar(btn, 'Guardando…');
    c2Ocupada = true; f.v.cuerpo.inert = true;
    const r = await c2EnviarSedes([dn]);
    soltar(); c2Ocupada = false; f.v.cuerpo.inert = false;
    if (c2Ficha !== f) return;
    if (!r.ok){
      c2PintarFicha();
      if ((r.errores || []).length) c2IrAlError(); else f.v.cuerpo.firstElementChild.insertAdjacentHTML('afterbegin', `<p class="c2-alerta" role="alert">${esc(C2_SIN_GUARDAR(r))}</p>`);
      f.v.cuerpo.querySelector('[role=alert]').scrollIntoView({ block: 'center' });
      return;
    }
    c2PintarPasos();
    const otra = c2Proxima(dn, f.orden);
    if (!otra && eraNueva && c2Respondidas() === c2D.sedes.length) c2Terminado();
    else { f.v.cerrar(true); avisar(`${acabo ? '¡Una sede más terminada! ' : ''}«${s.sede}» quedó guardada. La tabla del plan ya se actualizó.`, 'ok'); }
    if (acabo) c2Festejo();
  }
  // Copi celebra en el mismo aviso: el globo normal quedaría detrás de la ventana.
  function c2Festejo(){
    const p = c2Ficha && c2Ficha.v.cuerpo.querySelector('.c2-hecho');
    if (!p || typeof copiFigura !== 'function') return;
    p.classList.add('copi'); p.insertAdjacentHTML('afterbegin', '<span class="c2-hecho-copi" aria-hidden="true"></span>');
    const c = copiFigura(p.firstElementChild, { ancho: 64, cara: 'alegria', antena: 'celebra', saluda: false });
    if (c) c.anim('celebra');
  }

  // Sin «ie»: todas las instituciones marcadas. Con «ie»: solo la que está abierta en la ventana.
  async function c2GuardarRectores(btn, ie){
    const f = ie ? c2Ficha : null, pend = c2RecPendientes().filter(i => !ie || i.dane_ie === ie), listas = pend.filter(i => !c2RecValidar(c2RecEd[i.dane_ie]).length);
    pend.forEach(i => { c2RecMostrar[i.dane_ie] = true; c2RecErr[i.dane_ie] = []; });
    if (!listas.length){ if (f){ c2PintarRector(); c2IrAlError(); } else { avisar('Complete los datos marcados antes de guardar.', 'error'); c2PintarPanel(); } return; }
    if (!(await c2ConfirmarInvalidar())) return;
    const soltar = ocupar(btn, 'Guardando…');
    if (f){ c2Ocupada = true; f.v.cuerpo.inert = true; }
    let r;
    try {
      const rectores = listas.map(i => { const d = c2RecEd[i.dane_ie];
        return d.modo === 'ok' ? { dane_ie: i.dane_ie, sin_cambios: true }
          : { dane_ie: i.dane_ie, rector_nombre: d.rector_nombre.trim(), rector_celular: String(d.rector_celular).replace(/\s/g, ''), rector_correo: d.rector_correo.trim() }; });
      r = await backend('guardarCorte2', { token: sesion.token, respuestas: [], rectores });
    } catch (err) { r = { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
    if (r && r.ok){ listas.forEach(i => c2RecOlvidar(i.dane_ie)); await c2Releer(); } else c2PonerErrores(r && r.errores);
    soltar();
    if (f){ c2Ocupada = false; f.v.cuerpo.inert = false; }
    if (r && r.ok){ if (f) f.v.cerrar(true); c2Pintar(); avisar(`Se confirmó ${c2Plural(listas.length, 'institución', 'instituciones')}.`, 'ok'); return; }
    if (f){ c2PintarRector(); c2IrAlError(); if ((r.errores || []).length) return; } else c2PintarPanel();
    avisar(C2_SIN_GUARDAR(r || {}), 'error');
  }

  /* ─── eventos (la pantalla y la ventana de la ficha) ─── */

  function c2Clic(ev){
    const b = ev.target.closest('[data-c2]');
    if (!b || b.disabled) return;
    const acc = b.dataset.c2, dn = b.dataset.dane || (c2Ficha && c2Ficha.id), ie = b.dataset.ie;
    const ir = async (d, orden) => { if (await c2PuedeSalir()) c2AbrirFicha(d, orden); };
    switch (acc){
      case 'reintentar': pintarCorte2(c2Raiz.parentElement, c2Opc); break;
      case 'paso': if (c2Ficha) c2Ficha.v.cerrar(true); c2IrAPaso(b.dataset.p); break;
      case 'filtro': c2Filtro = b.dataset.k; c2PintarBarra(); c2PintarLista(); { const x = c2Raiz.querySelector(`[data-c2="filtro"][data-k="${c2Filtro}"]`); if (x) x.focus(); } break;
      case 'abrir': c2AbrirFicha(dn); break;
      case 'mostrar': c2MostrarDonde(); break;
      case 'mostrar-sede': { const e = c2Ed[dn] && c2Validar(c2Ed[dn]); if (e && e.length){ c2Err[dn] = [e[0]]; c2PintarFicha(); c2IrAlError(); } break; }
      case 'continuar': { // la siguiente por responder, en el orden de la lista completa
        if (!c2Ficha){ c2Filtro = 'todas'; c2Busca = ''; c2PintarPanel(); }
        const orden = c2Visibles().map(s => s.dane_sede), sig = c2Ficha ? c2Proxima(c2Ficha.id, c2Ficha.orden) : orden.find(x => !c2Lista(c2Sede(x)));
        if (sig) ir(sig, c2Ficha && c2Ficha.orden.length === orden.length ? c2Ficha.orden : orden);
        break; }
      case 'ant': case 'sig': { const o = c2Ficha.orden, x = o[o.indexOf(c2Ficha.id) + (acc === 'ant' ? -1 : 1)]; if (x) ir(x, o); break; }
      case 'cerrar-ficha': c2Ficha.v.cerrar(true); break;
      case 'acuerdo': { // los aportes y las fechas ya escritos se conservan al cambiar de opción
        const m = b.dataset.d, c = c2Sede(dn).corte1 || {}; if (c2Ed[dn] && c2Ed[dn].modo === m) break;
        c2Mod(dn, d => {
          d.modo = m;
          d.tiene_intervencion = m === 'ya' ? 'Sí' : m === 'no_requiere' ? 'No' : c.tiene_intervencion || '';
          d.estado_obra = m === 'ya' ? 'Terminada' : d.tiene_intervencion === 'Sí' && c2Estados().includes(c.estado_obra) ? c.estado_obra : '';
          if (d.tiene_intervencion === 'Sí' && !d.aportes.length)
            d.aportes = [(c2D.entidades || []).includes(c.quien_interviene) ? { tipo: c.quien_interviene, nombre: c2ConNombre(c.quien_interviene) ? c.nombre_quien_interviene || '' : '', valor: '' } : c2AporteVacio()];
        });
        c2Err[dn] = []; delete c2Mostrar[dn]; c2PintarFicha();
        const x = c2Ficha.v.cuerpo.querySelector(`[data-c2="acuerdo"][data-d="${m}"]`); if (x) x.focus({ preventScroll: true });
        break; }
      case 'descartar': c2Olvidar(dn); c2PintarFicha(true); break;
      case 'descartar-todo':
        confirmar({ titulo: 'Descartar los cambios', html: `<p>Se descartan los cambios sin guardar de ${c2Plural(c2Pendientes().length, 'sede', 'sedes')}.</p>`, aceptar: 'Descartar', peligro: true }).then(ok => {
          if (!ok) return; c2Ed = {}; c2Mostrar = {}; c2Err = {}; c2GuardarBorr(); c2PintarLista(); c2PintarBarra(); c2PintarPasos(); });
        break;
      case 'agregar': c2Mod(dn, d => { d.aportes.push(c2AporteVacio()); }); c2PintarFicha(); { const f = c2Ficha.v.cuerpo.querySelectorAll('[data-f="ap-tipo"]'); if (f.length) f[f.length - 1].focus(); } break;
      case 'quitar': c2Mod(dn, d => { d.aportes.splice(Number(b.dataset.i), 1); }); c2Err[dn] = []; c2PintarFicha(); break;
      case 'don-nuevo': case 'don-editar': c2AbrirDonante(dn, Number(b.dataset.i), acc === 'don-editar'); break;
      case 'guardar-sede': c2GuardarFicha(b); break;
      case 'guardar-lote': c2GuardarLote(c2Pendientes().map(s => s.dane_sede), b); break;
      case 'rec-ok': {
        // El servidor copia lo que hay en la tabla sin que se escriba nada: si eso no cumple las reglas, no se puede dar por bueno.
        const inst = c2Inst(ie);
        if (inst && c2RecReglas(inst.actual || {}).length){ avisar(C2_MSG_REC_ACTUAL, 'error'); break; }
        c2RecEd[ie] = { modo: 'ok' }; c2RecErr[ie] = []; c2GuardarBorr(); c2PintarPanel(); c2PintarPasos(); c2EnfocarRec(ie); break; }
      case 'rec-corregir': c2AbrirRector(ie); break;
      case 'rec-cancelar': c2RecOlvidar(c2Ficha.id); c2Ficha.v.cerrar(true); break;
      case 'guardar-rector': c2GuardarRectores(b, c2Ficha.id); break;
      case 'rec-deshacer': c2RecOlvidar(ie); c2PintarPanel(); c2PintarPasos(); c2EnfocarRec(ie); break;
      case 'rec-descartar-todo': c2RecEd = {}; c2RecErr = {}; c2RecMostrar = {}; c2GuardarBorr(); c2PintarPanel(); c2PintarPasos(); break;
      case 'guardar-rec': c2GuardarRectores(b); break;
      case 'generar': c2GenerarWord(b); break;
      case 'elegir-pdf': { const f = document.getElementById('c2-archivo'); if (f) f.click(); break; }
      case 'descargar-pdf': c2DescargarPdf(b); break;
      case 'af-ir': { const x = c2Ficha.v.cuerpo.querySelector('[data-c2="af-abrir"]'); if (x){ x.closest('.c2-af').scrollIntoView({ block: 'center' }); x.focus({ preventScroll: true }); } break; }
      case 'af-abrir': c2AfAbre = c2AfAbre === dn ? null : dn; c2PintarFicha(); c2AfFoco(); break;
      case 'af-elegir': c2AfElegir(b, dn, b.dataset.n); break;
      case 'top-pedir': c2TopForm = dn; c2PintarFicha(); { const x = document.getElementById('c2-top-motivo'); if (x) x.focus(); } break;
      case 'top-cancelar': c2TopForm = null; c2PintarFicha(); break;
      case 'top-enviar': c2TopEnviar(b, dn); break;
      case 'top-carta': c2TopCarta(b, b.dataset.id); break;
    }
  }
  function c2EnfocarRec(ie){ const x = c2Raiz.querySelector(`.c2-ie-b [data-ie="${CSS.escape(ie)}"]`); if (x) x.focus({ preventScroll: true }); }

  function c2Entrada(ev){
    const el = ev.target;
    if (el.dataset.mu){
      const k = el.dataset.mu, err = el.closest('.c2-campo').querySelector('.c2-err');
      if (k === 'valor_estimado' || k === 'valor_invertido'){ c2FormatearCampo(el); c2Val = Object.assign({}, c2Val, { [k]: el.value }); document.getElementById('c2m-p-' + k).textContent = c2EnPalabras(c2ParseValor(el.value)); }
      else { c2Mu = c2Mu || Object.assign({}, c2MuBase()); c2Mu[k] = el.value; }
      delete c2MuErr[k]; if (err) err.remove(); el.removeAttribute('aria-invalid');
      c2GuardarBorr(); c2PintarFalta(); return;
    }
    if (el.id === 'c2-buscar'){ c2Busca = el.value; c2PintarLista(); return; }
    if (el.dataset.fr){
      const ie = el.dataset.ie, d = c2RecEd[ie]; if (!d) return;
      d[el.dataset.fr] = el.value;
      if (c2RecErr[ie]) c2RecErr[ie] = c2RecErr[ie].filter(e => e.campo !== el.dataset.fr);
      const p = el.parentElement.querySelector('.c2-err'); if (p){ p.remove(); el.removeAttribute('aria-invalid'); }
      c2GuardarBorr();
      return;
    }
    const f = el.dataset.f, dn = c2Ficha && c2Ficha.id, i = Number(el.dataset.i); if (!f || !dn) return;
    if (f === 'ap-valor'){ c2FormatearCampo(el); c2Mod(dn, d => { d.aportes[i].valor = el.value; }); c2QuitarErr(dn, 'aportes.' + i); }
    else if (f === 'obs'){ c2Mod(dn, d => { d.obs = el.value; }); c2QuitarErr(dn, 'observacion'); }
    else if (f === 'just'){ c2Mod(dn, d => { d.just = el.value; }); c2QuitarErr(dn, 'justificacion_plan'); }
    else if (f === 'ap-nombre'){ c2Mod(dn, d => { d.aportes[i].nombre = el.value; }); c2QuitarErr(dn, 'aportes.' + i); }
    else return;
    c2Vivo(dn);
  }

  function c2Cambio(ev){
    const el = ev.target;
    if (el.id === 'c2-formato'){ const g = c2Cert().generado; c2FormatoCodigo = el.checked && g ? g.codigo_verificacion : ''; c2PintarPanel(); c2PintarPasos(); const x = document.getElementById('c2-formato'); if (x) x.focus(); return; }
    if (el.id === 'c2-archivo'){ const a = el.files && el.files[0]; el.value = ''; c2CargarPdf(a); return; }
    const f = el.dataset.f, dn = c2Ficha && c2Ficha.id, i = Number(el.dataset.i); if (!f || !dn) return;
    if (f === 'tiene'){
      c2Mod(dn, d => { d.tiene_intervencion = el.value; if (el.value === 'Sí' && !d.aportes.length) d.aportes = [c2AporteVacio()]; });
      c2Err[dn] = []; c2PintarFicha();
    } else if (f === 'incluir'){ c2Mod(dn, d => { d.incluir = el.value; }); c2QuitarErr(dn, 'incluir_plan'); c2Vivo(dn); }
    else if (f === 'estado'){ c2Mod(dn, d => { d.estado_obra = el.value; }); c2Err[dn] = (c2Err[dn] || []).filter(e => e.campo !== 'estado_obra'); c2PintarFicha(); }
    else if (f === 'ap-tipo'){ c2Mod(dn, d => { d.aportes[i].tipo = el.value; d.aportes[i].nombre = ''; }); c2QuitarErr(dn, 'aportes.' + i); c2PintarFicha(); }
    else if (f === 'ap-donante'){
      const actual = c2DonDe(c2Ed[dn].aportes[i]);
      if (el.value === '+'){ el.value = actual ? actual.id_donante : ''; c2AbrirDonante(dn, i, false); return; }
      const x = c2D.donantes.find(y => y.id_donante === el.value);
      c2Mod(dn, d => { d.aportes[i].nombre = x ? x.nombre : ''; }); c2QuitarErr(dn, 'aportes.' + i); c2PintarFicha(); }
    else if (f === 'ap-valor'){ const v = c2ParseValor(el.value); if (v != null && !isNaN(v)) el.value = c2Num(v); }
    else if (f === 'fecha_terminacion' || C2_FECHAS.includes(f)){
      c2Mod(dn, d => { d[f] = el.value; });
      c2QuitarErr(dn, f); c2QuitarErr(dn, 'fechas'); c2Vivo(dn);
    }
  }

  // Arrastrar el PDF a la zona de carga (sin librerías). Se registra una sola vez al abrir la pantalla.
  let c2ArrastreListo = false;
  function c2PrepararArrastre(){
    if (c2ArrastreListo) return;
    c2ArrastreListo = true;
    const zona = ev => ev.target.closest && ev.target.closest('#c2-soltar');
    document.addEventListener('dragover', ev => { const z = zona(ev); if (z){ ev.preventDefault(); z.classList.add('sobre'); } });
    document.addEventListener('dragleave', ev => { const z = zona(ev); if (z) z.classList.remove('sobre'); });
    document.addEventListener('drop', ev => { const z = zona(ev); if (z){ ev.preventDefault(); z.classList.remove('sobre'); c2CargarPdf(ev.dataTransfer.files && ev.dataTransfer.files[0]); } });
  }
