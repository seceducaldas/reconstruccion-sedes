/* app/js/corte2.js — Corte 2 · Actualización de diciembre: pantalla del alcalde (D-56, D-57, D-63; plan §2.4 y §5.2).
   Script clásico: comparte el ámbito global con los demás. Todos sus nombres llevan el prefijo c2 / C2_.
   Entrada pública: pintarCorte2(contenedor, opciones?)
     · Alcalde: pintarCorte2(el)                       → cuatro pasos (responder sedes, rectores, Word, PDF firmado).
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
  const C2_CAMPOS_CONOCIDOS = ['tiene_intervencion', 'estado_obra', 'aportes', 'fecha_planeacion', 'fecha_contratacion', 'fecha_ejecucion', 'fechas', 'fecha_terminacion'];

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
  let c2Paso = 'sedes';
  let c2Filtro = 'todas';
  let c2Busca = '';
  let c2FormatoCodigo = ''; // código para el que marcó «ya pasé el contenido a mi formato» (solo en pantalla, como D-53)
  let c2Temporizador = null;
  let c2AvisoSalida = false;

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

  const c2Vacio = () => ({ modo: '', tiene_intervencion: '', estado_obra: '', aportes: [], fecha_planeacion: '', fecha_contratacion: '',
    fecha_ejecucion: '', fecha_terminacion: '' });
  const c2AporteVacio = () => ({ tipo: '', nombre: '', valor: '' });
  const c2Estados = () => (c2D && c2D.estados) || ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
  const c2ConNombre = tipo => ((c2D && c2D.entidades_con_nombre) || []).includes(tipo);
  // Donantes (2026-12-04): se registran una vez con su contacto y en las demás sedes solo se eligen.
  const c2EsDonante = tipo => ((c2D && c2D.tipos_donante) || []).includes(tipo);
  const c2Donantes = tipo => ((c2D && c2D.donantes) || []).filter(d => d.tipo === tipo);
  const c2DonDe = a => c2Donantes(a.tipo).find(d => c2Sin(d.nombre) === c2Sin(String(a.nombre || '').trim().replace(/\s+/g, ' ')));
  const c2Cert = () => (c2D && c2D.certificacion) || { etapa: 'sin_empezar', generado: null, cargado: null };

  function c2DeRespuesta(r){
    return { modo: 'actualizar', tiene_intervencion: r.tiene_intervencion, estado_obra: r.estado_obra || '',
      aportes: (r.aportes || []).map(a => ({ tipo: a.entidad_tipo, nombre: a.entidad_nombre || '', valor: a.valor_aporte == null ? '' : c2Num(a.valor_aporte) })),
      fecha_planeacion: r.fecha_planeacion || '', fecha_contratacion: r.fecha_contratacion || '', fecha_ejecucion: r.fecha_ejecucion || '',
      fecha_terminacion: r.fecha_terminacion || '' };
  }
  // El borrador, ya limpio, en la forma que espera guardarCorte2.
  function c2Payload(dane, d){
    const base = { dane_sede: dane, tiene_intervencion: d.tiene_intervencion };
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
    if (d.tiene_intervencion !== 'Sí' && d.tiene_intervencion !== 'No'){ err('tiene_intervencion', 'Responda Sí o No.'); return e; }
    if (d.tiene_intervencion === 'No') return e;
    if (!c2Estados().includes(d.estado_obra)) err('estado_obra', 'Elija el estado de la obra.');
    if (!d.aportes.length) err('aportes', 'Agregue al menos una entidad.');
    d.aportes.forEach((a, i) => {
      const campo = 'aportes.' + i;
      if (!a.tipo) err(campo, 'Elija el tipo de entidad.');
      else if (c2EsDonante(a.tipo)){ if (!c2DonDe(a)) err(campo, String(a.nombre || '').trim() ? 'Registre este donante con su contacto.' : 'Elija el donante o registre uno nuevo.'); }
      else if (c2ConNombre(a.tipo) && !String(a.nombre || '').trim()) err(campo, 'Escriba el nombre de la entidad.');
      if (c2ConNombre(a.tipo) && /^[=+\-@]/.test(String(a.nombre || '').trim())) err(campo, 'El nombre de la entidad no puede empezar por = + - @.');
      const v = c2ParseValor(a.valor);
      if (isNaN(v)) err(campo, 'Escriba el valor solo con números, por ejemplo 1.500.000.');
      else if (v == null){ if (d.estado_obra && d.estado_obra !== 'Planeación') err(campo, 'Escriba el valor del aporte: es obligatorio desde Contratación.'); }
      else if (!(v > 0)) err(campo, 'El valor debe ser mayor que cero.');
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
  const c2Actual = s => c2Ed[s.dane_sede] || (s.respuesta ? c2DeRespuesta(s.respuesta) : null);
  function c2Sucia(s){
    const d = c2Ed[s.dane_sede];
    if (!d) return false;
    return !s.respuesta || c2Firma(s.dane_sede, d) !== c2Firma(s.dane_sede, c2DeRespuesta(s.respuesta));
  }
  // 'guardada' | 'lista' | 'incompleta' | 'sin'
  function c2EstadoSede(s){
    if (c2Sucia(s)) return c2Validar(c2Ed[s.dane_sede]).length ? 'incompleta' : 'lista';
    return s.respuesta ? 'guardada' : (c2Ed[s.dane_sede] ? 'incompleta' : 'sin');
  }
  const C2_EST_TXT = { guardada: 'Respondida', lista: 'Sin guardar', incompleta: 'Incompleta', sin: 'Por responder' };
  const c2Sedes = () => (c2D ? c2D.sedes : []);
  const c2Pendientes = () => c2Sedes().filter(c2Sucia);
  const c2Listas = () => c2Pendientes().filter(s => !c2Validar(c2Ed[s.dane_sede]).length);
  const c2Respondidas = () => c2Sedes().filter(s => s.respuesta).length;
  const c2RecPendientes = () => (c2D ? c2D.instituciones : []).filter(i => c2RecEd[i.dane_ie]);
  const c2RecListas = () => c2RecPendientes().filter(i => !c2RecValidar(c2RecEd[i.dane_ie]).length);
  const c2Confirmadas = () => (c2D ? c2D.instituciones : []).filter(i => i.confirmado).length;
  const c2TodoRespondido = () => !!c2D && c2Respondidas() === c2D.sedes.length && c2Confirmadas() === c2D.instituciones.length;
  const c2HayCambios = () => !c2Solo && (c2Pendientes().length > 0 || c2RecPendientes().length > 0);

  // Errores a mostrar de una sede: los del servidor y, tras intentar guardar, los de las reglas.
  function c2ErrsDe(dane){
    const s = c2Sede(dane), d = c2Ed[dane] || (s && s.respuesta ? c2DeRespuesta(s.respuesta) : null);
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
      try { sessionStorage.setItem(c2ClaveBorr(), JSON.stringify({ ed: c2Ed, rec: c2RecEd })); } catch (e) {}
    }, 350);
  }
  function c2LeerBorr(){
    if (c2Solo) return;
    try {
      const g = JSON.parse(sessionStorage.getItem(c2ClaveBorr()) || 'null');
      if (!g) return;
      Object.keys(g.ed || {}).forEach(dn => { const s = c2Sede(dn); if (s && (!s.respuesta || c2Firma(dn, g.ed[dn]) !== c2Firma(dn, c2DeRespuesta(s.respuesta)))) c2Ed[dn] = g.ed[dn]; });
      Object.keys(g.rec || {}).forEach(ie => { if ((c2D.instituciones || []).some(i => i.dane_ie === ie)) c2RecEd[ie] = g.rec[ie]; });
    } catch (e) {}
  }
  function c2AvisarSalida(){
    if (c2AvisoSalida) return;
    c2AvisoSalida = true;
    window.addEventListener('beforeunload', ev => { if (c2Raiz && c2Raiz.isConnected && c2HayCambios()){ ev.preventDefault(); ev.returnValue = ''; } });
  }

  /* ─── ficha abierta (ventana superpuesta) y menú del alcalde ─── */

  let c2Ficha = null;       // {v: ventana(), tipo:'sede'|'rector', id, orden:[dane…], msg}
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
    const resp = D.sedes.filter(s => s.respuesta).length, conf = D.instituciones.filter(i => i.confirmado).length, p = c2Plazo(D);
    menuPaso('sedes', resp === ns); menuPaso('rectores', conf === ni);
    menuPaso('word', !!c.generado && c.etapa !== 'desactualizada'); menuPaso('pdf', c.etapa === 'cargada');
    menuConteo('sedes', ns - resp || '', true); menuConteo('rectores', ni - conf || '', true);
    menuTarjeta(`<b>${p.abierto ? 'Cierra' : 'El plazo cerró'} el ${esc(p.dia)}</b>${p.abierto ? p.falta + ' · ' : ''}${resp} de ${ns} sedes<div class="barra"><i style="width:${ns ? Math.round(100 * resp / ns) : 0}%"></i></div>`);
  }
  function c2Menu(){
    if (!c2EsAlcalde()) return;
    c2MenuDe(c2D);
    if (vista === 'corte2') marcoMenu(ROLES[rol], 'corte2');
  }
  // Los usa el menú: qué paso se resalta y a cuál se salta.
  function c2PasoActual(){ return c2D && !c2Opc.municipio ? c2Paso : c2PasoPend; }
  function c2AbrirPaso(p){
    if (!['sedes', 'rectores', 'word', 'pdf'].includes(p)) return;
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
    c2Ed = {}; c2Err = {}; c2Mostrar = {}; c2RecEd = {}; c2RecErr = {}; c2RecMostrar = {};
    c2Filtro = 'todas'; c2Busca = ''; c2FormatoCodigo = ''; c2D = null; c2PasoPend = ''; c2Ocupada = false;
    c2Raiz.innerHTML = encabezado({ icono: 'corte', titulo: 'Corte 2 · Actualización de diciembre' })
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
    if (c2Respondidas() < c2D.sedes.length) return 'sedes';
    if (c2Confirmadas() < c2D.instituciones.length) return 'rectores';
    const c = c2Cert();
    if (!c.generado || c.etapa === 'desactualizada') return 'word';
    return c.etapa === 'cargada' ? 'pdf' : (c2FormatoCodigo === c.generado.codigo_verificacion ? 'pdf' : 'word');
  }
  const c2PasoValido = p => (c2ListaPasos().some(x => x[0] === p) ? p : 'pdf'); // fuera de plazo no hay paso del Word

  function c2Pintar(){
    const D = c2D, c = c2Cert(), p = c2Plazo(D);
    const [et, etTxt] = C2_ETAPAS[c.etapa] || ['sin', '—'];
    const plazo = !D.abierto ? '<b>El plazo cerró.</b> Puede consultar sus respuestas, pero ya no cambiarlas.'
      : `Cierra el <b>${esc(c2FechaHora(D.cierre))}</b> · ${p.dias >= 1 ? `${p.dias === 1 ? 'falta 1 día' : `faltan ${p.dias} días`} y ${p.horas} h` : `faltan ${p.horas} h`}`;
    const lectura = c2Opc.municipio ? '<p class="c2-aviso">Está viendo este municipio en <b>solo lectura</b>: nadie de la Secretaría responde por una alcaldía.</p>'
      : (!D.abierto ? '<p class="c2-aviso">Fuera de plazo todo queda en <b>solo lectura</b>. Si necesita cambiar algo, comuníquese con la Secretaría de Educación.</p>' : '');
    c2Raiz.innerHTML = encabezado({ icono: 'corte', titulo: 'Corte 2 · Actualización de diciembre',
      sub: `${esc(c2Cap(D.municipio))}${c2Opc.municipio && D.alcalde_nombre ? ' · ' + esc(c2Cap(D.alcalde_nombre)) : ''} · ${plazo}`, acciones: `<span class="c2-chip e-${et}">${esc(etTxt)}</span>` })
      + `${lectura}<div id="c2-falta"></div><nav class="c2-pasos" aria-label="Pasos del corte 2" id="c2-pasos"></nav>
      <section id="c2-panel" class="c2-panel" tabindex="-1"></section>`;
    c2PintarPasos();
    c2PintarPanel();
  }

  // [clave, texto, texto corto para el celular]
  function c2ListaPasos(){
    return c2Solo ? [['sedes', 'Sedes', 'Sedes'], ['rectores', 'Rectores', 'Rectores'], ['pdf', 'Certificación', 'Certificación']]
      : [['sedes', 'Responder las sedes', 'Sedes'], ['rectores', 'Confirmar los rectores', 'Rectores'], ['word', 'Descargar el Word', 'Word'], ['pdf', 'Firmar y cargar', 'Firmar']];
  }
  function c2PasoHecho(p){
    const c = c2Cert();
    if (p === 'sedes') return c2Respondidas() === c2D.sedes.length && !c2Pendientes().length;
    if (p === 'rectores') return c2Confirmadas() === c2D.instituciones.length && !c2RecPendientes().length;
    if (p === 'word') return !!c.generado && c.etapa !== 'desactualizada';
    return c.etapa === 'cargada';
  }
  function c2PintarPasos(){
    const el = document.getElementById('c2-pasos');
    if (!el) return;
    const chip = c2Raiz.querySelector('.pt .c2-chip'), [et, etTxt] = C2_ETAPAS[c2Cert().etapa] || ['sin', '—'];
    if (chip){ chip.className = 'c2-chip e-' + et; chip.textContent = etTxt; } // la etapa cambia al guardar, sin repintar el encabezado
    el.innerHTML = '<ol>' + c2ListaPasos().map(([p, t, corto], i) => {
      const hecho = c2PasoHecho(p);
      return `<li${hecho ? ' class="ok"' : ''}><button type="button" class="c2-paso${c2Paso === p ? ' act' : ''}${hecho ? ' ok' : ''}" data-c2="paso" data-p="${p}"${c2Paso === p ? ' aria-current="step"' : ''} aria-label="Paso ${i + 1}: ${esc(t)}, ${hecho ? 'hecho' : 'pendiente'}">
        <span class="c2-n" aria-hidden="true">${hecho ? '✓' : i + 1}</span><span class="c2-pt"><span class="l">${esc(t)}</span><span class="c">${esc(corto)}</span></span></button></li>`;
    }).join('') + '</ol>';
    c2PintarFalta();
    c2Menu();
  }

  /* «Le falta» (Fase 3, 2026-12-14): lo que le queda a la alcaldía, con los criterios del servidor (Corte2.gs::_c2DatosCon):
     sede completa = respuesta guardada; institución completa = rector confirmado; Word = certificación generada con las
     respuestas actuales; firmada = etapa «cargada». Los cambios sin guardar se nombran aparte, con la sede.
     Los mismos conteos van en el recordatorio A5 (Seguimiento.gs::_recFalta). Se repinta con los pasos. */
  function c2FaltaHtml(){
    if (c2Solo || !c2D) return '';
    const c = c2Cert(), sinR = c2D.sedes.length - c2Respondidas(), sinRec = c2D.instituciones.length - c2Confirmadas();
    const pend = c2Pendientes(), recPend = c2RecPendientes(), it = [];
    const b = (txt, attrs) => `<li><button type="button" class="c2-falta-b" ${attrs}>${txt}</button></li>`;
    if (pend.length) it.push(pend.length === 1 ? b(`Guardar los cambios de «${esc(pend[0].sede)}»`, `data-c2="abrir" data-dane="${esc(pend[0].dane_sede)}"`)
      : b(`Guardar los cambios de ${c2Num(pend.length)} sedes`, 'data-c2="falta" data-p="cambios"'));
    if (sinR) it.push(b(c2Plural(sinR, 'sede sin responder', 'sedes sin responder'), 'data-c2="falta" data-p="sedes"'));
    if (recPend.length) it.push(b(recPend.length === 1 ? `Guardar el rector de «${esc(c2Cap(recPend[0].institucion))}»`
      : `Guardar los rectores de ${c2Num(recPend.length)} instituciones`, 'data-c2="falta" data-p="rectores"'));
    if (sinRec) it.push(b(c2Plural(sinRec, 'institución sin rector confirmado', 'instituciones sin rector confirmado'), 'data-c2="falta" data-p="rectores"'));
    if (!c.generado) it.push(b('Descargar la certificación en Word', 'data-c2="falta" data-p="word"'));
    if (c.etapa !== 'cargada') it.push(b('Cargar la certificación firmada', 'data-c2="falta" data-p="pdf"'));
    if (!it.length) return '<div class="c2-ini ok c2-falta"><p><b>No le falta nada.</b> El corte 2 de su municipio está completo.</p></div>';
    return `<div class="c2-ini c2-falta"><p id="c2-falta-t"><b>Le falta:</b></p><ul aria-labelledby="c2-falta-t">${it.join('')}</ul></div>`;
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
    if (c2Paso === 'sedes') panel.innerHTML = c2PanelSedes();
    else if (c2Paso === 'rectores') panel.innerHTML = c2PanelRectores();
    else if (c2Paso === 'word') panel.innerHTML = c2PanelWord();
    else panel.innerHTML = c2PanelPdf();
    if (c2Paso === 'sedes'){ c2PintarLista(); c2PintarBarra(); }
  }
  function c2IrAPaso(p){
    c2Paso = c2PasoValido(p);
    c2PintarPasos(); c2PintarPanel();
    const panel = c2Panel();
    if (panel){ panel.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }
  }

  /* ─── paso 1: sedes (bandeja) ─── */

  const C2_FILTROS = {
    todas: ['Todas', () => true],
    sin: ['Por responder', s => !s.respuesta],
    resp: ['Respondidas', s => !!s.respuesta],
    cambios: ['Sin guardar', s => c2Sucia(s)],
  };
  // Primero lo que falta (sin respuesta o con cambios sin guardar); dentro de cada grupo, el orden del servidor.
  const c2Falta = s => !s.respuesta || c2Sucia(s);
  function c2Visibles(){
    const f = C2_FILTROS[c2Filtro][1], q = c2Sin(c2Busca).trim();
    const l = c2D.sedes.filter(s => f(s) && (!q || c2Sin(s.sede + ' ' + s.institucion + ' ' + s.dane_sede).includes(q)));
    return c2Solo ? l : l.filter(c2Falta).concat(l.filter(s => !c2Falta(s)));
  }

  function c2PanelSedes(){
    return `<div id="c2-ini"></div>
      <div class="c2-herr"><div class="sg-chips c2-chips" id="c2-chips" role="group" aria-label="Filtrar sedes"></div>
        <div class="c2-busca"><label class="sr" for="c2-buscar">Buscar una sede</label>
        <input type="search" id="c2-buscar" value="${esc(c2Busca)}" placeholder="Buscar sede o código DANE" autocomplete="off"></div></div>
      <p class="sr" id="c2-cuenta" role="status"></p>
      <ul class="c2-lista" id="c2-lista"></ul>
      <div class="c2-barra oculto" id="c2-barra"></div>`;
  }

  function c2PintarBarra(){
    const n = c2D.sedes.length, faltan = n - c2Respondidas(), ini = document.getElementById('c2-ini');
    if (ini) ini.innerHTML = !n || c2Solo ? '' : faltan
      ? `<div class="c2-ini"><div><p><b>${faltan === 1 ? 'Falta 1 sede' : `Faltan ${c2Num(faltan)} sedes`} por responder.</b></p>
          <details class="c2-mas"><summary>¿Cómo se responde?</summary><p>Abra cada sede. Si nada cambió desde el corte 1, elija <b>«Sigue igual»</b>: parte de lo que respondió entonces, pero si hay una intervención debe completar los aportes, el valor y las fechas. Puede guardar por partes; lo que no guarde se conserva en esta pestaña.</p></details></div>
          <button type="button" class="sg-btn prim" data-c2="continuar">${faltan === n ? 'Empezar' : 'Responder la siguiente'}</button></div>`
      : `<div class="c2-ini ok"><p><b>${n === 1 ? 'La sede está respondida.' : `Las ${c2Num(n)} sedes están respondidas.`}</b> Si algo cambió, abra la sede y corríjala.</p>
          ${c2PrimerPaso() === 'rectores' ? '<button type="button" class="sg-btn prim" data-c2="paso" data-p="rectores">Seguir: los rectores</button>' : ''}</div>`;
    const chips = document.getElementById('c2-chips');
    if (chips) chips.innerHTML = Object.entries(C2_FILTROS).map(([k, [t, f]]) => [k, t, c2D.sedes.filter(f).length])
      .filter(([k, , c]) => k === c2Filtro || k !== 'cambios' || (c && !c2Solo)).map(([k, t, c]) =>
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
      : nf && nf < vis.length ? grupo('Por responder', nf) + filas(vis.slice(0, nf)) + grupo('Respondidas', vis.length - nf) + filas(vis.slice(nf)) : filas(vis);
    const cuenta = document.getElementById('c2-cuenta');
    if (cuenta) cuenta.textContent = vis.length === c2D.sedes.length ? c2Plural(vis.length, 'sede', 'sedes') : `${vis.length} de ${c2D.sedes.length} sedes`;
  }

  const c2C1Txt = c => !c ? 'Sin respuesta en el corte 1' : (c.tiene_intervencion === 'Sí'
    ? ['Sí', c.quien_interviene, c.nombre_quien_interviene, c.estado_obra].filter(Boolean).join(' · ') : 'No');
  const c2ResTxt = d => !d || !d.tiene_intervencion ? '' : d.tiene_intervencion === 'No' ? 'Sin intervención' : [d.estado_obra || 'Con intervención', c2Quien(d)].filter(Boolean).join(' · ');
  const C2_EST_COLOR = { guardada: 'ok', lista: 'ambar', incompleta: 'ambar', sin: 'no' };

  function c2FilaHtml(s){
    const dn = esc(s.dane_sede), est = c2EstadoSede(s), res = c2ResTxt(c2Actual(s));
    return `<li><button type="button" class="c2-fila e-${est}" data-c2="abrir" data-dane="${dn}">
      <span class="c2-marca" aria-hidden="true">${est === 'guardada' ? '✓' : ''}</span>
      <b title="${esc(s.sede)}">${esc(s.sede)}</b><span class="ins" title="${esc(s.institucion)}">${esc(s.institucion)}</span>
      <span class="res">${esc(res || 'Afectación: ' + (s.nivel_afectacion || 'sin clasificar'))}</span>
      <span class="sg-etiqueta ${C2_EST_COLOR[est]}">${C2_EST_TXT[est]}</span></button></li>`;
  }

  /* ─── ficha de una sede ─── */

  function c2AbrirFicha(dn, orden, msg){
    const s = c2Sede(dn);
    if (!s) return;
    orden = orden || c2Visibles().map(x => x.dane_sede);
    if (!orden.includes(dn)) orden = c2Sedes().map(x => x.dane_sede);
    if (!c2Ficha){
      const v = ventana({ titulo: s.sede, ancho: 820, antesDeCerrar: c2PuedeSalir, alCerrar: c2AlCerrar });
      v.el.classList.add('c2-vt');
      c2Escuchar(v.el);
      c2Ficha = { v };
    }
    Object.assign(c2Ficha, { tipo: 'sede', id: dn, orden, msg: msg || '' });
    c2PintarFicha(true);
  }
  function c2AlCerrar(){
    const f = c2Ficha;
    c2Ficha = null; c2Ocupada = false;
    if (!f || !c2D || !c2Raiz || !c2Raiz.isConnected) return;
    c2PintarPasos();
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
    return l.slice(i + 1).concat(l.slice(0, i + 1)).find(x => x !== dn && !c2Sede(x).respuesta) || null;
  }

  const c2Seccion = campo => (/^aportes/.test(campo) ? 'ap' : /^fecha/.test(campo) ? 'fe' : 'int');
  const c2AcHtml = (sec, n, titulo, resumen, html, abierta) => `<details class="ac" data-s="${sec}"${abierta ? ' open' : ''}><summary><span class="ac-n${sec === 'sabe' ? ' ico' : ''}" data-v="n-${sec}">${n}</span><span class="ac-t"><b>${titulo}</b><small data-v="r-${sec}">${resumen}</small></span></summary><div class="ac-c">${html}</div></details>`;

  function c2PintarFicha(nueva){
    const f = c2Ficha, v = f.v, dn = f.id, s = c2Sede(dn), d = c2Solo ? null : c2Ed[dn], cu = v.cuerpo;
    const act = document.activeElement, foco = !nueva && act && cu.contains(act) && act.dataset.f ? { f: act.dataset.f, i: act.dataset.i, v: act.type === 'radio' ? act.value : null } : null;
    const ab = {}, alto = cu.scrollTop;
    if (!nueva) cu.querySelectorAll('details[data-s]').forEach(x => { ab[x.dataset.s] = x.open; });
    const abierta = (k, def) => (k in ab ? ab[k] : def);
    v.titulo(s.sede, `${s.institucion} · DANE ${dn}`);
    const c1 = s.corte1, sabe = c2AcHtml('sabe', ic('escuela'), 'Lo que se sabe de la sede',
      `Afectación: ${esc(s.nivel_afectacion || 'sin clasificar')} · Corte 1: ${c1 ? (c1.tiene_intervencion === 'Sí' ? 'con intervención' : 'sin intervención') : 'sin respuesta'}`, c2SabeHtml(s), abierta('sabe', false));
    let h = f.msg ? `<p class="c2-hecho" role="status">${f.msg}</p>` : '', pie = '';
    f.msg = '';
    const otra = !c2Solo && c2Proxima(dn, f.orden);
    if (c2Solo || (!d && s.respuesta)){
      h += (s.respuesta ? c2ResumenHtml(s.respuesta) : '<p class="c2-sinresp">Esta sede todavía no tiene respuesta del corte 2.</p>') + sabe;
      if (!c2Solo) pie = `<button type="button" class="sg-btn sec" data-c2="corregir">Corregir esta sede</button>${otra ? '<button type="button" class="sg-btn prim" data-c2="continuar">Seguir con las que faltan</button>' : ''}`;
    } else if (!d || !d.modo){
      const t = c2C1Txt(c1);
      h += `<p class="c2-pregunta" id="c2-q">¿Cambió algo desde el corte 1?</p>
        <div class="c2-eleccion" role="group" aria-labelledby="c2-q">
          <button type="button" class="c2-opcion" data-c2="igual"${c1 ? '' : ' disabled'}><b>Sigue igual</b><span>${c1 ? `Parto de lo que respondí en el corte 1: <em>${esc(t === 'No' ? 'sin intervención' : t.replace(/^Sí( · )?/, '') || 'con intervención')}</em>.` : 'No hay respuesta del corte 1.'}</span></button>
          <button type="button" class="c2-opcion" data-c2="actualizar"><b>Actualizar</b><span>Respondo de nuevo: aportes, valor y fechas.</span></button></div>` + sabe;
    } else {
      h += sabe + c2FormHtml(s, d, abierta);
      pie = `<button type="button" class="sg-btn sec" data-c2="descartar">${s.respuesta ? 'Descartar los cambios' : 'Volver a elegir'}</button>
        <button type="button" class="sg-btn prim" data-c2="guardar-sede">${otra ? 'Guardar y seguir' : s.respuesta ? 'Guardar' : 'Guardar y terminar'}</button>`;
    }
    cu.innerHTML = `<div class="c2 c2-ficha" data-dane="${esc(dn)}">${h}</div>`;
    const i = f.orden.indexOf(dn), n = f.orden.length;
    v.pie.innerHTML = `<div class="c2-nav"><button type="button" class="sg-btn sec" data-c2="ant" aria-label="Sede anterior"${i > 0 ? '' : ' disabled'}>${ic('izq')}<span class="t">Anterior</span></button>
      <span class="c2-pos">${i + 1} de ${n}</span>
      <button type="button" class="sg-btn sec" data-c2="sig" aria-label="Sede siguiente"${i < n - 1 ? '' : ' disabled'}><span class="t">Siguiente</span>${ic('der')}</button></div><span class="flex"></span>${pie ? `<div class="c2-pie-b">${pie}</div>` : ''}`;
    if (d && d.modo) c2Vivo(dn);
    cu.scrollTop = nueva ? 0 : alto;
    if (foco){ const el = cu.querySelector(`[data-f="${foco.f}"]` + (foco.i != null ? `[data-i="${foco.i}"]` : '') + (foco.v ? `[value="${foco.v}"]` : '')); if (el) el.focus({ preventScroll: true }); }
    else if (!v.el.contains(document.activeElement)) v.el.querySelector('.vt-caja').focus({ preventScroll: true });
  }

  function c2SabeHtml(s){
    const c = s.corte1, fila = (t, v) => `<div><dt>${t}</dt><dd>${esc(v || '—')}</dd></div>`;
    return `<dl class="c2-res">${fila('Nivel de afectación', s.nivel_afectacion || 'Sin clasificar')}${!c ? fila('Corte 1', 'Sin respuesta') : fila('¿Tenía intervención en el corte 1?', c.tiene_intervencion)
      + (c.tiene_intervencion === 'Sí' ? fila('Quién intervenía', [c.quien_interviene, c.nombre_quien_interviene].filter(Boolean).join(' — ')) + fila('Estado de la obra', c.estado_obra) : '')}</dl>`;
  }

  // Lo que ya está guardado de una sede, en lectura.
  function c2ResumenHtml(r){
    const fila = (t, v, a) => `<div${a ? ' class="ancho"' : ''}><dt>${esc(t)}</dt><dd>${v}</dd></div>`;
    let h = fila('¿Hay intervención?', `<b>${esc(r.tiene_intervencion)}</b>`);
    if (r.tiene_intervencion === 'Sí'){
      h += fila('Estado de la obra', esc(r.estado_obra));
      h += fila('Quién interviene', esc(r.quien_interviene + (r.nombre_quien_interviene && r.aportes.length < 2 ? ' — ' + r.nombre_quien_interviene : '')));
      h += fila('Valor de la obra', r.valor_obra == null ? 'sin valor aún' : `<b>${c2Pesos(r.valor_obra)}</b>`);
      if (r.fecha_terminacion) h += fila(r.terminacion_estimada ? 'Terminación (estimada)' : 'Terminación (real)', c2FechaTxt(r.fecha_terminacion));
      h += fila('Fechas de inicio', [['Planeación', r.fecha_planeacion], ['Contratación', r.fecha_contratacion], ['Ejecución', r.fecha_ejecucion]].filter(x => x[1]).map(x => `${x[0]}: ${c2FechaTxt(x[1])}`).join(' · ') || '—', true);
      h += fila('Entidades y aportes', '<ul class="c2-ul">' + (r.aportes || []).map(a => `<li>${esc(a.entidad_nombre ? a.entidad_tipo + ' — ' + a.entidad_nombre : a.entidad_tipo)}: <b>${a.valor_aporte == null ? 'sin valor aún' : c2Pesos(a.valor_aporte)}</b></li>`).join('') + '</ul>', true);
    }
    return `<dl class="c2-res">${h}</dl><p class="c2-reg">Guardada ${esc(c2FechaHora(r.fecha_registro))} por ${esc(r.registrado_por || '')}.</p>`;
  }

  // Formulario de una sede: un acordeón por tema y solo lo que aplica.
  function c2FormHtml(s, d, abierta){
    const dn = s.dane_sede, id = c => `c2-${dn}-${c}`, errs = c2ErrsDe(dn), E = (campo, i) => c2ErrHtml(errs, campo, i);
    const mal = (campo, i) => (errs.some(e => e.campo === campo) ? ` aria-invalid="true" aria-describedby="${id(i)}"` : '');
    const si = d.tiene_intervencion === 'Sí', k = c2Etapa(d), hoy = c2Hoy();
    const general = errs.filter(e => !C2_CAMPOS_CONOCIDOS.includes(e.campo) && !/^aportes\.\d+$/.test(e.campo));
    let h = general.length ? `<p class="c2-err" role="alert">${general.map(e => esc(e.mensaje)).join(' ')}</p>` : '';
    let a = `<fieldset class="c2-fs"><legend>¿La sede tiene una intervención terminada o en proceso?</legend>
      <div class="c2-sino"><label class="c2-opt"><input type="radio" name="${id('ti')}" value="Sí" data-f="tiene"${si ? ' checked' : ''}><span>Sí</span></label>
      <label class="c2-opt"><input type="radio" name="${id('ti')}" value="No" data-f="tiene"${d.tiene_intervencion === 'No' ? ' checked' : ''}><span>No</span></label></div>${E('tiene_intervencion')}</fieldset>`;
    if (si){
      a += `<div class="c2-campo corto"><label for="${id('estado')}">Estado de la obra</label><select id="${id('estado')}" data-f="estado"${mal('estado_obra', 'e-estado')}>
        <option value="">Elija…</option>${c2Estados().map(e => `<option${e === d.estado_obra ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select>${E('estado_obra', id('e-estado'))}</div>`;
      if (d.modo === 'igual') a += `<p class="c2-nota">Partió del corte 1. Complete lo nuevo del corte 2: los aportes con su valor y las fechas.${s.corte1 && s.corte1.quien_interviene && !(c2D.entidades || []).includes(s.corte1.quien_interviene) ? ` En el corte 1 reportó «${esc(s.corte1.quien_interviene)}»: agregue cada entidad con su aporte.` : ''}</p>`;
    }
    h += c2AcHtml('int', 1, 'Intervención', '', a, abierta('int', true));
    if (si && k >= 0){
      a = `<p class="c2-regla">Valor en pesos, sin decimales (por ejemplo 1.500.000). ${d.estado_obra === 'Planeación' ? 'En planeación el valor puede quedar vacío.' : 'Es obligatorio desde Contratación.'}</p>`
        + d.aportes.map((x, i) => c2AporteHtml(dn, x, i, errs, d.aportes.length)).join('') + E('aportes')
        + `<button type="button" class="sg-btn sec" data-c2="agregar">+ Agregar otra entidad</button>
        <div class="c2-total"><div><span>Valor de la obra (suma de los aportes)</span><b data-v="total"></b></div>
        <div><span>Quién interviene (resultado)</span><b data-v="quien"></b></div></div>`;
      h += c2AcHtml('ap', 2, 'Quién aporta y cuánto', '', a, abierta('ap', true));
      a = `<p class="c2-regla">Es obligatoria la fecha de inicio de la etapa en que está la obra (${['planeación', 'contratación', 'ejecución'][k]}); las anteriores son opcionales. Deben ir en orden y no pueden ser futuras ni anteriores al 10 de agosto de 2026.</p><div class="c2-fechas">`;
      C2_FECHAS.forEach((c, i) => { if (i <= k) a += `<div class="c2-campo"><label for="${id(c)}">${C2_TIT_FECHA[c]} <small>${i === k ? '(obligatoria)' : '(opcional)'}</small></label>
        <input type="date" id="${id(c)}" data-f="${c}" value="${esc(d[c])}" min="${C2_MIN}" max="${hoy}"${mal(c, 'e-' + c)}>${E(c, id('e-' + c))}</div>`; });
      const term = d.estado_obra === 'Terminada' ? ['Fecha real de terminación', '(obligatoria)', 'Es la fecha en que la obra se terminó.']
        : d.estado_obra === 'Ejecución' ? ['Fecha estimada de terminación', '(obligatoria)', 'Es la fecha en que espera terminarla.'] : ['Fecha estimada de terminación', '(opcional)', 'Si ya la conoce, escríbala como estimada.'];
      a += `</div>${E('fechas')}<div class="c2-campo corto"><label for="${id('term')}">${term[0]} <small>${term[1]}</small></label>
        <input type="date" id="${id('term')}" data-f="fecha_terminacion" value="${esc(d.fecha_terminacion)}" min="${C2_MIN}" max="${C2_MAX_TERM}"${mal('fecha_terminacion', 'e-term')}>
        <span class="c2-regla">${term[2]} Hasta el 31 de diciembre de 2028.</span>${E('fecha_terminacion', id('e-term'))}</div>`;
      h += c2AcHtml('fe', 3, 'Fechas de la obra', '', a, abierta('fe', true));
    }
    return h + '<p class="c2-faltan" data-v="faltan" aria-live="polite"></p>';
  }

  function c2AporteHtml(dn, a, i, errs, total){
    const id = c => `c2-${dn}-${c}-${i}`, e = c2ErrHtml(errs, 'aportes.' + i, id('e')), mal = e ? ` aria-invalid="true" aria-describedby="${id('e')}"` : '';
    return `<div class="c2-ap" data-i="${i}"><div class="c2-ap-campos">
      <div class="c2-campo"><label for="${id('t')}">Tipo de entidad</label><select id="${id('t')}" data-f="ap-tipo" data-i="${i}"${mal}>
        <option value="">Elija…</option>${(c2D.entidades || []).map(t => `<option${t === a.tipo ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      ${c2EsDonante(a.tipo) ? c2DonanteHtml(id, a, i, mal) : c2ConNombre(a.tipo) ? `<div class="c2-campo"><label for="${id('n')}">Nombre de la entidad</label><input type="text" id="${id('n')}" data-f="ap-nombre" data-i="${i}" maxlength="200" value="${esc(a.nombre)}" autocomplete="off"${mal}></div>` : ''}
      <div class="c2-campo"><label for="${id('v')}">Valor del aporte</label><div class="c2-peso"><span aria-hidden="true">$</span>
        <input type="text" inputmode="numeric" id="${id('v')}" data-f="ap-valor" data-i="${i}" value="${esc(a.valor)}" placeholder="1.500.000" autocomplete="off"${mal}></div></div></div>${c2EsDonante(a.tipo) ? c2DonantePie(a, i) : ''}${e}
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
    if (d) return `<p class="c2-don">Contacto: <b>${esc(d.representante)}</b>${[d.celular, d.correo].filter(Boolean).map(x => ' · ' + esc(x)).join('')} <button type="button" class="c2-quitar" data-c2="don-editar" data-i="${i}">Corregir</button></p>`;
    return nom ? `<p class="c2-don">En el corte 1 reportó «${esc(nom)}». <button type="button" class="c2-quitar" data-c2="don-nuevo" data-i="${i}">Registrar su contacto</button></p>` : '';
  }
  // Ventana para registrar o corregir un donante. Al guardar queda elegido en el aporte.
  function c2AbrirDonante(dn, i, editar){
    const a = c2Ed[dn] && c2Ed[dn].aportes[i]; if (!a) return;
    const d = editar ? c2DonDe(a) : null, b = d || { nombre: c2DonDe(a) ? '' : String(a.nombre || '').trim(), representante: '', celular: '', correo: '' };
    const campo = (k, t, tipo) => `<div class="c2-campo"><label for="don-${k}">${t}</label><input id="don-${k}" type="${tipo}" maxlength="200" value="${esc(b[k])}" autocomplete="off"></div>`;
    const v = ventana({ titulo: d ? 'Corregir el contacto' : 'Registrar un donante', sub: 'Se registra una sola vez. En las demás sedes solo lo elige.', ancho: 560,
      html: `<form class="c2 c2-donf" id="don-f" novalidate>${campo('nombre', 'Empresa, fundación o persona', 'text')}${campo('representante', 'Persona de contacto', 'text')}
        <div class="c2-fechas">${campo('celular', 'Celular', 'tel')}${campo('correo', 'Correo', 'email')}</div><p class="c2-regla">Basta con el celular o el correo. La Secretaría los usa para coordinar el apoyo a la sede.</p></form>`,
      pie: '<button type="button" class="sg-btn sec" data-vt-cerrar>Cancelar</button><button type="submit" form="don-f" class="sg-btn prim">Guardar</button>' });
    v.el.classList.add('c2-vt');
    const f = v.cuerpo.querySelector('form'), limpiar = x => { const p = x.parentElement.querySelector('.c2-err'); if (p) p.remove(); x.removeAttribute('aria-invalid'); };
    f.querySelector(b.nombre ? '#don-representante' : '#don-nombre').focus();
    f.addEventListener('input', ev => limpiar(ev.target));
    f.addEventListener('submit', async ev => {
      ev.preventDefault();
      const btn = v.pie.querySelector('[type=submit]'); if (btn.disabled) return;
      const datos = { id_donante: d ? d.id_donante : '', tipo: a.tipo };
      ['nombre', 'representante', 'celular', 'correo'].forEach(k => { const x = f.querySelector('#don-' + k); limpiar(x); datos[k] = x.value; });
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
      avisar(d ? 'El contacto quedó corregido.' : 'Quedó registrado. En otras sedes solo tiene que elegirlo.', 'ok');
    });
  }

  // Resultados que cambian al teclear: total, quién interviene, resumen de cada acordeón y lo que falta. No repinta el formulario.
  function c2Vivo(dn){
    const s = c2Sede(dn), d = c2Ed[dn], cu = c2Ficha && c2Ficha.id === dn && c2Ficha.v.cuerpo;
    if (!cu || !s || !d) return;
    const pon = (k, t) => { const x = cu.querySelector(`[data-v="${k}"]`); if (x) x.textContent = t; return x; };
    const t = c2Total(d), si = d.tiene_intervencion === 'Sí', e = c2Validar(d).filter(x => !si || d.estado_obra || c2Seccion(x.campo) === 'int'), marcados = c2ErrsDe(dn);
    const total = t.suma || !t.sin ? c2Pesos(t.suma) + (t.sin ? ` · ${c2Plural(t.sin, 'aporte sin valor aún', 'aportes sin valor aún')}` : '') : 'Sin valor aún';
    pon('total', total); pon('quien', c2Quien(d) || '—');
    pon('r-int', !d.tiene_intervencion ? 'Responda Sí o No' : si ? (d.estado_obra ? 'Sí · ' + d.estado_obra : 'Elija el estado de la obra') : 'No hay intervención');
    pon('r-ap', c2Quien(d) ? `${c2Quien(d)} · ${total}` : 'Elija al menos una entidad');
    const nFe = C2_FECHAS.concat('fecha_terminacion').filter(c => d[c]).length;
    pon('r-fe', nFe ? c2Plural(nFe, 'fecha escrita', 'fechas escritas') : 'Todavía sin fechas');
    ['int', 'ap', 'fe'].forEach((sec, i) => {
      const falta = e.some(x => c2Seccion(x.campo) === sec), mal = marcados.some(x => c2Seccion(x.campo) === sec), n = pon('n-' + sec, mal ? '!' : falta ? i + 1 : '✓');
      if (n) n.className = 'ac-n' + (mal ? ' mal' : falta ? '' : ' ok');
    });
    const f = pon('faltan', e.length ? 'Falta: ' + e.slice(0, 3).map(x => x.mensaje.replace(/\.$/, '').toLowerCase()).join('; ') + (e.length > 3 ? ` y ${e.length - 3} más.` : '.') : 'Todo completo: puede guardar esta sede.');
    if (f) f.className = 'c2-faltan' + (e.length ? '' : ' ok');
  }

  // Cambia un borrador y deja guardada una copia en la pestaña.
  function c2Mod(dn, fn){
    const s = c2Sede(dn); if (!s) return;
    if (!c2Ed[dn]){ c2Ed[dn] = s.respuesta ? c2DeRespuesta(s.respuesta) : c2Vacio(); }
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
    let campo = caja.querySelector('input, select');
    if (fila){ // en la fila de un aporte, el primer campo sin llenar
      const a = c2Ed[c2Ficha.id].aportes[Number(fila.dataset.i)];
      campo = fila.querySelector(!a.tipo ? '[data-f="ap-tipo"]' : c2EsDonante(a.tipo) && !c2DonDe(a) ? '[data-c2="don-nuevo"], [data-f="ap-donante"]' : c2ConNombre(a.tipo) && !String(a.nombre || '').trim() ? '[data-f="ap-nombre"]' : '[data-f="ap-valor"]') || campo;
    }
    if (campo){ campo.focus({ preventScroll: true }); campo.scrollIntoView({ block: 'center' }); }
  }

  // Al responder la última sede: felicita y ofrece el paso que sigue.
  function c2Terminado(){
    const v = c2Ficha.v, sig = c2PrimerPaso(), n = c2D.sedes.length;
    const T = { rectores: ['confirme los datos de los rectores.', 'Ir al paso 2: los rectores'], word: ['descargue la certificación en Word.', 'Ir al paso 3: el Word'] }[sig] || ['revise la certificación.', 'Ir al paso 4'];
    v.titulo('Sedes respondidas', c2Cap(c2D.municipio));
    v.cuerpo.innerHTML = `<div class="c2 c2-fin"><div class="c2-fin-copi" aria-hidden="true"></div><h3>¡Listo! Respondió ${n === 1 ? 'su sede' : `las ${c2Num(n)} sedes`}.</h3><p>Lo que sigue: ${T[0]}</p></div>`;
    v.pie.innerHTML = `<span class="flex"></span><div class="c2-pie-b"><button type="button" class="sg-btn sec" data-c2="cerrar-ficha">Volver a la lista</button><button type="button" class="sg-btn prim" data-c2="paso" data-p="${sig}">${T[1]}</button></div>`;
    const copi = typeof copiFigura === 'function' && copiFigura(v.cuerpo.querySelector('.c2-fin-copi'), { ancho: 130, cara: 'alegria', antena: 'celebra', saluda: false });
    if (copi) copi.anim('celebra');
    v.pie.querySelector('.prim').focus();
  }

  /* ─── paso 2: rectores ─── */

  const C2_REC_CAMPOS = ['rector_nombre', 'rector_celular', 'rector_correo'];
  const c2Inst = ie => c2D.instituciones.find(x => x.dane_ie === ie);
  const c2RecBase = ie => { const i = c2Inst(ie) || {}; return i.confirmado || i.actual || {}; };

  function c2PanelRectores(){
    const ies = c2D.instituciones, faltan = ies.length - c2Confirmadas();
    const ini = c2Solo || !ies.length ? '' : faltan
      ? `<div class="c2-ini"><p><b>${faltan === 1 ? 'Falta 1 institución' : `Faltan ${c2Num(faltan)} instituciones`} por confirmar.</b> Para cada institución educativa, confirme que los datos del rector están bien o corríjalos.</p></div>`
      : `<div class="c2-ini ok"><p><b>Todos los rectores están confirmados.</b></p>${c2PrimerPaso() === 'word' ? '<button type="button" class="sg-btn prim" data-c2="paso" data-p="word">Seguir: descargar el Word</button>' : ''}</div>`;
    return `${ini}<ul class="c2-lista c2-ies">${ies.map(c2RecHtml).join('') || '<li class="c2-vacio">Este municipio no tiene instituciones.</li>'}</ul>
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

  /* ─── paso 3: Word ─── */

  // Una instrucción a la vez: se abre la que sigue y la hecha queda en una línea.
  const c2Instr = (n, ok, tit, sub, html, ab) => `<details class="ac"${ab ? ' open' : ''}><summary><span class="ac-n${ok ? ' ok' : ''}">${ok ? '✓' : n}</span><span class="ac-t"><b>${tit}</b><small>${sub}</small></span></summary><div class="ac-c">${html}</div></details>`;

  function c2PanelWord(){
    const c = c2Cert(), listo = c2TodoRespondido() && !c2HayCambios(), g = c.generado && c.etapa !== 'desactualizada' ? c.generado : null;
    const formatoOk = !!g && c2FormatoCodigo === g.codigo_verificacion;
    const bloqueo = c2HayCambios() ? `Guarde los cambios de ${c2CambiosTxt()} antes de descargar la certificación.` : (!c2TodoRespondido() ? 'Se habilita cuando todas las sedes tengan respuesta y todas las instituciones tengan rector confirmado.' : '');
    const falta = c2Pendientes().length || c2Respondidas() < c2D.sedes.length ? ['sedes', 'Ir a las sedes'] : ['rectores', 'Ir a los rectores'];
    return `<div class="c2-angosto">${c.etapa === 'desactualizada' ? '<p class="c2-alerta"><b>La certificación que cargó ya no corresponde a sus respuestas.</b> Descargue el Word de nuevo, pase el contenido a su formato, fírmelo y cargue la nueva.</p>' : ''}
      ${c2Instr(1, !!g, 'Descargar la certificación en Word', g ? `Descargada ${esc(c2FechaHora(g.fecha))} · código ${esc(g.codigo_verificacion)}` : 'La aplicación la arma con sus respuestas', `
        <p>La aplicación arma la certificación del corte 2 en Word con sus respuestas. Es el contenido que debe pasar a su formato: <b>no se firma tal como se descarga.</b></p>
        ${bloqueo ? `<p class="c2-aviso">${bloqueo}</p>` : ''}
        <div class="c2-acc"><button type="button" class="sg-btn ${g || bloqueo ? 'sec' : 'prim'}" data-c2="generar" ${listo ? '' : 'disabled'}>${ic('descargar')}${g ? 'Descargar el Word de nuevo' : 'Descargar la certificación en Word'}</button>
        ${bloqueo ? `<button type="button" class="sg-btn prim" data-c2="paso" data-p="${falta[0]}">${falta[1]}</button>` : ''}</div>`, !g || !!bloqueo)}
      ${c2Instr(2, formatoOk, 'Pasar el contenido al formato de su alcaldía', g ? (formatoOk ? 'Hecho' : 'Con su membrete, sin cambiar nada') : 'Se habilita cuando descargue la certificación', g ? `
        <ol class="c2-pasos-l"><li>Abra el formato oficial de su alcaldía (con su membrete).</li><li>Copie el texto y las <b>dos tablas completas</b>, sin cambiar nada.</li>
        <li>Conserve el código de verificación <b class="mono">${esc(g.codigo_verificacion)}</b>: está en la fila de encabezado de las tablas.</li></ol>
        <label class="c2-casilla"><input type="checkbox" id="c2-formato" ${formatoOk ? 'checked' : ''}${c2Solo ? ' disabled' : ''}> <span>Ya pasé el contenido al formato de mi alcaldía</span></label>
        ${formatoOk ? '<div class="c2-acc"><button type="button" class="sg-btn prim" data-c2="paso" data-p="pdf">Seguir: firmar y cargar</button></div>' : ''}`
        : '<p class="c2-regla">Se habilita cuando descargue la certificación.</p>', !!g && !bloqueo)}</div>`;
  }
  async function c2GenerarWord(btn){
    const soltar = ocupar(btn, 'Generando…');
    try {
      const r = await backend('generarCertificado2', { token: sesion.token });
      if (!r.ok){ avisar(r.error || 'No se pudo generar la certificación.', 'error'); return; }
      if (typeof descargarWordCorte2 !== 'function'){ avisar('Falta cargar certificado2.js.', 'error'); return; }
      descargarWordCorte2(r.datos, r.codigo_verificacion, r.fecha);
      await c2Recargar();
      avisar('Certificación descargada en Word. Pase su contenido al formato de su alcaldía sin modificarlo.', 'ok');
    } catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
    finally { soltar(); c2Pintar(); }
  }

  /* ─── paso 4: PDF firmado ─── */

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
        : `<div class="c2-aviso" id="c2-soltar-aun"><p>${!g || c.etapa === 'desactualizada' ? 'Se habilita cuando descargue la certificación y la pase a su formato.' : 'Se habilita cuando marque que ya pasó el contenido a su formato.'}</p>
          <button type="button" class="sg-btn prim" data-c2="paso" data-p="word">Ir al paso 3</button></div>`;
      const pasos = `<ol class="c2-num"><li>Firme <b>el documento en el formato de su alcaldía</b> (no el Word que descargó) por parte del Alcalde Municipal.</li>
        <li>Escanéelo como <b>un solo PDF</b> con todas sus páginas (máximo 10 MB).</li><li>Cárguelo aquí.</li></ol>${zona}`;
      h += cargada ? `<details class="c2-mas"><summary>¿Necesita cargar otro escaneo?</summary>${pasos}</details>` : pasos;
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
      html: `<p>Va a cargar <b>${esc(archivo.name)}</b> (${c2Tam(archivo.size)}) como la certificación del corte 2 de ${esc(c2D.municipio)}.</p>
        <label class="conf-casilla"><input type="checkbox" id="c2-dlg-ok"> <span>Confirmo que es el <b>formato oficial de mi alcaldía</b>, está firmado y muestra el código <b class="mono">${esc(g.codigo_verificacion)}</b>.</span></label>
        <p class="nota-dlg">Con este cargue se da por finalizado el corte 2.</p>`,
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
      avisar(r.ya_estaba ? 'Ese mismo archivo ya estaba cargado: no se duplicó.' : 'Certificación cargada. El corte 2 de su municipio quedó finalizado.', 'ok');
      if (!r.ya_estaba && typeof copiDecir === 'function') copiDecir('¡Lo logramos! Su municipio terminó el corte 2. Gracias.', 'alegria');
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

  // La sede abierta: guarda y pasa a la siguiente por responder.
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
    if (otra) c2AbrirFicha(otra, f.orden, `${acabo ? '¡Una sede más terminada! ' : ''}<b>${esc(s.sede)}</b> quedó guardada.`);
    else if (eraNueva && c2Respondidas() === c2D.sedes.length) c2Terminado();
    else c2AbrirFicha(dn, f.orden, `${acabo ? '¡Una sede más terminada! ' : ''}Los cambios quedaron guardados.`);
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
      case 'falta': { // «Le falta»: lleva al paso y, si son sedes, abre la primera por responder
        const p = b.dataset.p;
        if (p === 'cambios' || p === 'sedes'){ c2Filtro = p === 'cambios' ? 'cambios' : 'todas'; c2Busca = ''; }
        c2IrAPaso(p === 'cambios' ? 'sedes' : p);
        if (p === 'sedes'){ const x = c2Visibles().find(y => !y.respuesta); if (x) c2AbrirFicha(x.dane_sede); }
        break; }
      case 'continuar': { // la siguiente por responder, en el orden de la lista completa
        if (!c2Ficha){ c2Filtro = 'todas'; c2Busca = ''; c2PintarPanel(); }
        const orden = c2Visibles().map(s => s.dane_sede), sig = c2Ficha ? c2Proxima(c2Ficha.id, c2Ficha.orden) : orden.find(x => !c2Sede(x).respuesta);
        if (sig) ir(sig, c2Ficha && c2Ficha.orden.length === orden.length ? c2Ficha.orden : orden);
        break; }
      case 'ant': case 'sig': { const o = c2Ficha.orden, x = o[o.indexOf(c2Ficha.id) + (acc === 'ant' ? -1 : 1)]; if (x) ir(x, o); break; }
      case 'cerrar-ficha': c2Ficha.v.cerrar(true); break;
      case 'igual': {
        const s = c2Sede(dn);
        c2Mod(dn, d => { const c = s.corte1 || {}; d.modo = 'igual'; d.tiene_intervencion = c.tiene_intervencion || '';
          if (d.tiene_intervencion === 'Sí'){ d.estado_obra = (c2Estados().includes(c.estado_obra) ? c.estado_obra : '');
            d.aportes = [(c2D.entidades || []).includes(c.quien_interviene) ? { tipo: c.quien_interviene, nombre: c2ConNombre(c.quien_interviene) ? c.nombre_quien_interviene || '' : '', valor: '' } : c2AporteVacio()]; } });
        c2PintarFicha(); c2EnfocarForm(); break; }
      case 'actualizar': c2Mod(dn, d => { d.modo = 'actualizar'; }); c2PintarFicha(); c2EnfocarForm(); break;
      case 'corregir': c2Ed[dn] = c2DeRespuesta(c2Sede(dn).respuesta); c2GuardarBorr(); c2PintarFicha(); c2EnfocarForm(); break;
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
    }
  }
  function c2EnfocarForm(){ const p = c2Ficha.v.cuerpo.querySelector('input[type=radio]:checked, .c2-ficha input'); if (p) p.focus({ preventScroll: true }); }
  function c2EnfocarRec(ie){ const x = c2Raiz.querySelector(`.c2-ie-b [data-ie="${CSS.escape(ie)}"]`); if (x) x.focus({ preventScroll: true }); }

  function c2Entrada(ev){
    const el = ev.target;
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
    } else if (f === 'estado'){ c2Mod(dn, d => { d.estado_obra = el.value; }); c2Err[dn] = (c2Err[dn] || []).filter(e => e.campo !== 'estado_obra'); c2PintarFicha(); }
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
