/* app/js/nucleo.js — Configuración, estado global, formatos y navegación que usan todas las pantallas.
   Script clásico: comparte el ámbito global con los demás; el orden de carga está en
   index.html y las reglas en app/README.md. */

  /* Lo pesado que es adorno (paisaje 3D, Copi en 3D) espera a que la página termine de cargar. Se carga siempre, también con
     internet lento (pedido del usuario, 2026-12-26). conexionLenta() solo escoge el video liviano de intro.js. */
  function conexionLenta(){
    const c = navigator.connection || {}, n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    return !!c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType || '') || (c.downlink > 0 && c.downlink < 1.5)
      || !!(n && n.domContentLoadedEventEnd - n.startTime > 6000 && n.transferSize > 0);
  }
  let adornoListo = null;
  function cargarAdorno(){
    return adornoListo = adornoListo || new Promise(si => {
      const ya = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => si(), { timeout: 3000 });
      if (document.readyState === 'complete') ya(); else addEventListener('load', ya, { once: true });
    });
  }

  /* vista -> [módulo del riel, sección, migas]. Las migas de Municipio, Ficha
     y Registrar se arman en pintar() con la sede real en la que se está. */
  const RUTA = {
    login:    [null, null, ''],
    inicio:   ['inicio', 's-inicio', '<span class="hoy">Inicio</span>'],
    tablero:  ['tablero', 's-tablero', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Tablero</span>'],
    sedes:    ['sedes', 's-sedes', '<span class="hoy">Caldas</span>'],
    muni:     ['sedes', 's-muni', ''],
    ficha:    ['sedes', 's-ficha', ''],
    registrar:['sedes', 's-registrar', ''],
    verif:    ['verif', 's-verif', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Verificación</span>'],
    cargas:   ['cargas', 's-cargas', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Cargas</span>'],
    hallazgos:['hallazgos', 's-hallazgos', '<span>Administración</span><span class="sep">›</span><span class="hoy">Hallazgos</span>'],
    usuarios: ['usuarios', 's-usuarios', '<span>Administración</span><span class="sep">›</span><span class="hoy">Usuarios</span>'],
    lotes:    ['lotes', 's-lotes', '<span>Administración</span><span class="sep">›</span><span class="hoy">Lotes</span>'],
    // Plan del 2026-11-30: corte 2, tabla del plan, tablero y primer corte (modulos.js los dibuja).
    tablero3d:['tablero3d', 's-tablero3d', '<span class="hoy">Tablero</span>'],
    plan:     ['plan', 's-plan', '<span class="hoy">Tabla del plan</span>'],
    corte2:   ['corte2', 's-corte2', '<span class="hoy">Su tarea</span>'],
    avance2:  ['avance2', 's-avance2', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Avance por municipio</span>'],
    cortes:   ['cortes', 's-cortes', '<span class="hoy">Cortes</span>'],
    historia: ['historia', 's-historia', '<span class="hoy">Historia de la reconstrucción</span>'],
    clave:    ['clave', 's-clave', '<span class="hoy">Cambiar contraseña</span>'],
    // Plan por fases del 2026-12-04: autorización de sedes, donantes, mapa y bitácora.
    autoriza: ['autoriza', 's-autoriza', '<span class="hoy">Autorización de sedes</span>'],
    donantes: ['donantes', 's-donantes', '<span class="hoy">Donantes</span>'],
    adopte:   ['adopte', 's-adopte', '<span class="hoy">Adopte una sede</span>'],
    bitacora: ['bitacora', 's-bitacora', '<span class="hoy">Bitácora</span>'],
    // Ideas 9.4, 9.5 y 9.6 (2026-12-09): lista de llamadas, cifras para oficios y resumen de los lunes.
    llamadas: ['llamadas', 's-llamadas', '<span class="hoy">Recordatorios</span>'],
    cifras:   ['cifras', 's-cifras', '<span class="hoy">Cifras para oficios</span>'],
    resumen:  ['resumen', 's-resumen', '<span class="hoy">Resumen de los lunes</span>'],
    salud:    ['salud', 's-salud', '<span class="hoy">Salud del sistema</span>'],
  };
  // Vistas nuevas: traen su propio título, así que se oculta el encabezado general.
  const VISTAS_MODULO = ['tablero3d', 'plan', 'corte2', 'avance2', 'cortes', 'historia', 'clave', 'autoriza', 'donantes', 'adopte', 'bitacora', 'llamadas', 'cifras', 'resumen', 'salud'];

  /* D-48: campaña de confirmación de sedes por los alcaldes. Encendida, el
     alcalde entra directo a su pantalla y no ve nada más, y la Secretaría ve
     «Confirmación de alcaldes» en el riel. Apagada, el alcalde vuelve a ser un
     Responsable de sede como los demás. */
  const CAMPANA_CONFIRMACION = true;
  // Plazo: vacío = «en ampliación» (sin fecha ni cuenta regresiva). El original, martes 6 de octubre de 2026
  // (antes viernes 2; lo cambió la jefatura el 2026-09-29), venció; la jefatura lo amplía y aún no hay fecha (D-53).
  // Cuando la haya: CONFIRMACION_PLAZO = 'viernes 9 de octubre de 2026, 5:00 p. m.' y CONFIRMACION_PLAZO_FECHA = '2026-10-09'.
  // Plazo ORIGINAL: no se borra ni se sobrescribe, es la constancia de quién entregó a tiempo (D-53). «A tiempo» = la
  // primera certificación cargada antes de este corte (hora de Bogotá). Criterio propuesto; la jefatura lo confirma.
  const CONFIRMACION_PLAZO_ORIGINAL = 'martes 6 de octubre de 2026, 11:59 p. m.';
  const CONFIRMACION_PLAZO_ORIGINAL_FIN = '2026-10-06T23:59:59-05:00';
  const CONFIRMACION_PLAZO = '';
  // La misma fecha, para la cuenta regresiva del panel de la Secretaría (avance.js). Si cambia el plazo, se cambian las dos.
  const CONFIRMACION_PLAZO_FECHA = '';
  // Fecha del oficio de la jefatura que cita el certificado (texto aprobado).
  // Si el oficio sale con otra fecha, se cambia aquí.
  const CONFIRMACION_FECHA_OFICIO = '29 de septiembre de 2026'; // fecha de envío del oficio (H-27, resuelto 2026-09-29)
  /* Corte 2 (D-56, D-65): la Secretaría entra a su Inicio y ve el tablero, la tabla del plan, el avance del corte 2 y el primer corte;
     la alcaldía entra a su Inicio con los dos cortes. El servidor aplica lo mismo (Codigo.gs, CORTE_ACTIVO = 2). */
  // «Autorización de sedes» (en la alcaldía, «Soportes y autorización») está apartada para todos desde 2026-12-16 (D-77): la prioridad es la
  // certificación del corte. El módulo, sus datos y el servidor siguen intactos; con true vuelve a los menús, al Inicio y a la lista de llamadas.
  const VER_AUTORIZACION = false;
  // El perfil de Infraestructura está inhabilitado desde 2026-12-16 (D-81): de las áreas solo sigue Planeación. Con true vuelve (y en el
  // servidor, INFRA_ACTIVA de Auth.gs).
  const INFRA_ACTIVA = false;
  // La alcaldía no ve la fecha límite ni la cuenta regresiva del corte 2 (pedido del 2026-12-21, D-90). El servidor sigue cerrando en CORTE2_CIERRE
  // y, cuando cierra, sí se le avisa. La Secretaría la sigue viendo. Con true vuelve.
  const VER_PLAZO_ALCALDE = false;
  const ocultarPlazo = () => !VER_PLAZO_ALCALDE && typeof rol !== 'undefined' && rol === 'alcalde';
  // «Donantes» queda oculta para todos desde 2026-12-18 (pedido del usuario) mientras se normaliza con las reglas del corte 2 (D-75).
  // El módulo, sus datos y el servidor siguen intactos; con true vuelve al menú.
  const VER_DONANTES = false;
  // «Solicitar cambio» (sacar una sede del Top 140, D-84) queda oculta para las alcaldías desde 2026-12-18 (pedido del usuario). El
  // formulario y el servidor siguen intactos; con true vuelve. Una solicitud ya enviada se sigue viendo.
  const VER_CAMBIO140 = false;
  const VE_CORTE2_SED = ['inicio', 'tablero3d', 'plan', 'avance2', 'cortes', 'historia', 'autoriza', 'donantes', 'llamadas', 'cifras']; // 'adopte' oculto hasta producción (2026-12-17)
  /* Presupuestos (2026-12-04): oculto por decisión del usuario, sin borrar nada. Con true vuelven sus pantallas al menú del
     Administrador, el buscador de sedes y la consulta de sedes con presupuesto. */
  const VER_PRESUPUESTOS = false;
  /* Menú por tarea (2026-12-10): cada actor ve lo que le toca, en este orden. Solo decide qué se MUESTRA; el servidor valida cada acción. */
  const VE_INFRA = ['inicio', 'autoriza', 'plan', 'tablero3d', 'historia'];
  const VE_PLANEA = ['inicio', 'autoriza', 'avance2', 'llamadas', 'donantes', 'plan', 'tablero3d', 'cifras', 'historia', 'cortes'];
  const VE_VERIF = ['inicio', 'avance2', 'llamadas', 'autoriza', 'plan', 'tablero3d', 'cifras', 'historia', 'cortes'];
  const VE_CONSULTA = ['inicio', 'avance2', 'plan', 'tablero3d', 'cifras', 'historia', 'cortes'];
  const VE_PRESUPUESTOS = VER_PRESUPUESTOS ? ['sedes','tablero','muni','ficha','registrar','verif','cargas','lotes','hallazgos'] : [];

  /* Los 4 roles del sistema (D-20). `ve` es la lista blanca de pantallas y la
     primera es la de entrada (Inicio para todos); `interno` si es personal de
     la Secretaría (ve Tablero, Verificación, Cargas…); `edita` si puede
     diligenciar; `verifica` si puede emitir concepto. Esto solo decide qué se
     MUESTRA: los permisos reales los valida el backend en cada acción
     (verificarToken + rol + _enAlcance). El nombre y el texto del rol se llenan
     con los datos reales de la sesión al entrar. */
  const ROLES = {
    admin:    { ext:false, rot:'Administrador',
                ve:[...VE_CORTE2_SED, ...VE_PRESUPUESTOS, 'usuarios', 'bitacora', 'resumen', 'salud'],
                interno:true,  edita:true,  verifica:true, sinSedes: !VER_PRESUPUESTOS },
    // D-51: durante la campaña Verificador y Consulta solo ven «Confirmación de
    // alcaldes» (las demás pantallas no están en uso) y no piden las sedes de
    // presupuesto. Al apagar la campaña vuelve su lista completa.
    // D-54: y el Inicio de la campaña (mapa y cifras), que es su pantalla de entrada.
    verif:    { ext:false, rot:'Verificador',
                ve: [...VE_VERIF, ...VE_PRESUPUESTOS],
                interno:true,  edita:false, verifica:true, sinSedes: CAMPANA_CONFIRMACION },
    // Verificador con área (Usuarios.area): Infraestructura da el concepto; Planeación decide y firma.
    infra:    { ext:false, rot:'Infraestructura',
                ve: [...VE_INFRA, ...VE_PRESUPUESTOS], // sin los certificados del corte 1: no son su trabajo
                interno:true,  edita:false, verifica:true, sinSedes: CAMPANA_CONFIRMACION },
    planea:   { ext:false, rot:'Planeación',
                ve: [...VE_PLANEA, ...VE_PRESUPUESTOS],
                interno:true,  edita:false, verifica:true, sinSedes: CAMPANA_CONFIRMACION },
    // D-51: igual que el Verificador durante la campaña.
    consulta: { ext:false, rot:'Consulta · solo lectura',
                ve: [...VE_CONSULTA, ...(VER_PRESUPUESTOS ? ['sedes','tablero','muni','ficha'] : [])],
                interno:true,  edita:false, verifica:false, sinSedes: CAMPANA_CONFIRMACION },
    // D-48: el alcalde durante la campaña. En el servidor sigue siendo
    // RESPONSABLE_SEDE; aquí solo cambia lo que se le muestra. No pide las
    // sedes de presupuesto (sinSedes): su pantalla trae las suyas.
    alcalde:  { ext:true,  rot:'Alcalde',
                ve:['inicio', 'corte2', 'autoriza', 'cortes', 'historia', 'plan', 'tablero3d', 'clave'],
                interno:false, edita:false, verifica:false, sinSedes:true },
  };
  if (!VER_AUTORIZACION) Object.values(ROLES).forEach(R => { R.ve = R.ve.filter(v => v !== 'autoriza'); });
  // «Historia de la reconstrucción» oculta para todos (pedido del usuario, 2026-12-30). Con true vuelve.
  const VER_HISTORIA = false;
  if (!VER_HISTORIA) Object.values(ROLES).forEach(R => { R.ve = R.ve.filter(v => v !== 'historia'); });
  if (!VER_DONANTES) Object.values(ROLES).forEach(R => { R.ve = R.ve.filter(v => v !== 'donantes'); });

  let vista = 'login', rol = 'admin';
  // 2026-12-02: con el corte 2 abierto, el Inicio de la Secretaría es inicio_sed.js.
  const inicioSedNuevo = () => !!ROLES[rol].interno && typeof pintarInicioSed === 'function';

  /* Backend real (D-19). Único punto que cambia si el despliegue cambia de
     URL — ver backend/README.md. */
  // Solo en el equipo local: ?backend=<dirección /exec> prueba la app contra la copia de pruebas (2026-12-03).
  const BACKEND_PRUEBAS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('backend') || '';
  const BACKEND_URL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(BACKEND_PRUEBAS) ? BACKEND_PRUEBAS
    : 'https://script.google.com/macros/s/AKfycbx9OAZL4bpxxFjTtS54F6S2dL4wLJTlFaIFsqlHJKX3FXcF0oxeNFmXGJL1SNVzgr1R0A/exec';

  // El Verificador se reparte por su área (Usuarios.area): INFRAESTRUCTURA → infra, PLANEACION → planea, sin área → verif.
  const claveDeVerificador = area => ({ INFRAESTRUCTURA: 'infra', PLANEACION: 'planea' })[String(area || '').trim().toUpperCase()] || 'verif';
  const ROL_BACKEND_A_CLAVE = {
    ADMINISTRADOR: 'admin', VERIFICADOR: 'verif',
    RESPONSABLE_SEDE: 'alcalde', CONSULTA: 'consulta', // el responsable que no es alcalde (rector) ya no entra: sesion.js::aplicarSesion
  };
  // 2026-12-10 (S4): mismo texto que backend/Codigo.gs::MSG_SIN_ACCESO.
  const MSG_SIN_ACCESO = 'Este usuario ya no tiene acceso al aplicativo. Si cree que es un error, escriba a la Secretaría de Educación.';

  let sesion = null; // {token, rol, nombre, alcance} una vez logueado de verdad
  let correoActual = '';

  /* Paso 2: catálogo real de sedes (null hasta que llegue del backend), y
     dónde está parado el usuario al navegar Sedes -> Municipio -> Ficha. */
  let SEDES = null;
  let muniActual = null;
  let daneActual = null;

  /* D-43: el sistema solo muestra lo que se registra en él. Cada sede trae
     `presupuesto` (resumen de su versión vigente, o null) y ACTIVIDAD son los
     últimos movimientos reales (backend/Sedes.gs::Sedes_listar). Se vuelven a
     pedir al entrar a Tablero/Sedes/Municipio si pasó más de un minuto, o de
     inmediato si esta misma sesión acaba de escribir algo (sedesSucias). */
  let ACTIVIDAD = [];
  /* D-44: lotes creados por el Administrador (backend/Lotes.gs). Cada sede
     trae `lote` ({id_lote, nombre, activo} o null) y listarSedes devuelve la
     lista completa.
     D-46: universoSel decide sobre qué sedes cuentan Tablero, Sedes y
     Municipio, y siempre se dice cuál es: 'todas' (todo el alcance), 'dano'
     (tipos 1 a 4 del censo) o el id de un lote. */
  let LOTES = [];
  let universoSel = 'todas';
  // Últimos hallazgos leídos (Inicio los cuenta); null hasta pedirlos.
  let HALLAZGOS = null;
  let hallazgosLeidosEn = 0;
  let sedesCargadasEn = 0;
  let sedesSucias = false;
  let cargandoSedes = false;
  const REFRESCO_SEDES_MS = 60 * 1000;
  /* Tras un fallo de listarSedes no se reintenta solo durante un minuto (2026-10-07). Antes el fallo marcaba
     sedesSucias, pintar() volvía a llamar a refrescarSedesSiHaceFalta y el pedido se repetía cada pocos segundos
     mientras el servidor fallara. sedesErrorTx es lo que dice el encabezado en vez de un «0 sedes» sin explicación. */
  const REINTENTO_SEDES_MS = 60 * 1000;
  let sedesFalloEn = 0;
  let sedesErrorTx = '';

  // Caché de lo último que la Ficha trajo del backend para esta sede — el PDF
  // (generarPdfFicha) lo reusa tal cual en vez de pedirlo otra vez, para que
  // lo que se descarga sea exactamente lo que la pantalla está mostrando.
  let fichaPresupuestoActual = null;
  let fichaItemsActual = [];
  let fichaVerificacionActual = null;
  let fichaFotosActual = [];
  let fichaHistorialActual = [];

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function cop(n){
    return new Intl.NumberFormat('es-CO', { style:'currency', currency:'COP', maximumFractionDigits:0 }).format(Number(n) || 0);
  }
  /* Tipo de afectación del censo (1-7, o 0 si no está clasificada). Desde
     D-44 el tipo ya no define ningún lote: solo se muestra como dato del
     censo (P1 = colapso, P2 = riesgo inminente, el resto con su número). */
  const tipoNum = s => { const m = /^(\d)\./.exec(String((s && s.tipo_censo) || '')); return m ? Number(m[1]) : 0; };
  const TIPO_TXT = { 1: 'Colapso', 2: 'Riesgo inminente', 3: 'Estructurales parciales', 4: 'Menores',
    5: 'Sin afectación', 6: 'No determinable', 7: 'Sin revisar', 0: 'Sin clasificar' };
  const TIPO_COLOR = { 1: 'var(--err)', 2: 'var(--alerta)', 3: 'var(--oro)', 4: 'var(--gris)',
    5: 'var(--ok)', 6: 'var(--borde-f)', 7: 'var(--borde-f)', 0: 'var(--borde-f)' };
  function tipoChipNum(t){
    if (t === 1) return '<span class="pri p1">P1</span>';
    if (t === 2) return '<span class="pri p2">P2</span>';
    return t ? `<span class="pri pt">${t}</span>` : '—';
  }
  const tipoChip = s => tipoChipNum(tipoNum(s));

  /* Días que lleva un presupuesto radicado sin concepto. Umbrales iniciales
     para el semáforo, a ajustar con el jefe: hasta 5 verde, hasta 10 oro. */
  const ESPERA_OK_DIAS = 5, ESPERA_ALERTA_DIAS = 10;
  function diasDesde(fecha){
    // Días de calendario, no bloques de 24 h: lo radicado ayer a las 7 p. m. es «1 día», no «hoy».
    const d = new Date(fecha);
    if (isNaN(d)) return null;
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const dia = new Date(d); dia.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((hoy - dia) / 86400000));
  }
  function chipEspera(fecha, sufijo){
    const d = diasDesde(fecha);
    if (d == null) return '—';
    const cls = d <= ESPERA_OK_DIAS ? 'ok' : (d <= ESPERA_ALERTA_DIAS ? 'al' : 'er');
    const txt = d === 0 ? 'hoy' : (d === 1 ? '1 día' : `${d} días`);
    return `<span class="espera ${cls}" title="Días desde la radicación sin concepto">${txt}${sufijo ? ' ' + sufijo : ''}</span>`;
  }

  // Placeholders de carga (bloques con brillo), en vez de texto "Cargando…".
  const esqueletoLineas = n => Array.from({ length: n }, () => '<div class="esq esq-linea"></div>').join('');
  const esqueletoFranja = n => Array.from({ length: n }, () => '<div class="c"><b class="esq esq-num"></b><span class="esq esq-tx"></span></div>').join('');
  const filasEsqueleto = (cols, n) => Array.from({ length: n }, () =>
    `<tr>${Array.from({ length: cols }, () => '<td><div class="esq esq-celda"></div></td>').join('')}</tr>`).join('');

  /* capitulos_dano viaja como texto "2,6". Si la hoja interpretó la coma como
     separador decimal (locale es-CO) al importar el CSV, llega como número
     (2.6) en vez de lista — se detecta y se reporta, no se adivina a qué
     capítulos correspondía. */
  function capitulosDeSede(s){
    const raw = s.capitulos_dano;
    if (raw === '' || raw == null) return { lista: [], corrupto: false };
    if (typeof raw === 'number') return { lista: [], corrupto: true, crudo: raw };
    return { lista: String(raw).split(',').map(x => x.trim()).filter(Boolean), corrupto: false };
  }

  /* Trae las sedes ya filtradas y recortadas por el backend según el rol y
     alcance de la sesión (backend/Sedes.gs::_enAlcance, D-6/D-24/D-25). El
     navegador no vuelve a filtrar nada, solo pinta lo que llega. */
  /* Una sola carga a la vez: si ya hay una en curso, quien llame recibe esa
     misma promesa. Visto en producción el 2026-09-24: al entrar se pedían dos
     listarSedes simultáneos y uno volvió con ok:true pero sin `sedes`, lo que
     dejó la pantalla en "Cargando…" para siempre. Por eso además se exige que
     `sedes` sea una lista y, si no lo es, se reintenta una vez. */
  let promesaSedes = null;
  function cargarSedes(){
    if (ROLES[rol].sinSedes){ SEDES = []; return Promise.resolve(); }
    if (promesaSedes) return promesaSedes;
    cargandoSedes = true;
    promesaSedes = (async () => {
      let error = '';
      for (let intento = 1; intento <= 2; intento++){
        try {
          const r = await backend('listarSedes', { token: sesion.token });
          if (r && r.ok && Array.isArray(r.sedes)){
            SEDES = r.sedes;
            ACTIVIDAD = Array.isArray(r.actividad) ? r.actividad : [];
            LOTES = Array.isArray(r.lotes) ? r.lotes : [];
            sedesCargadasEn = Date.now();
            sedesSucias = false; sedesFalloEn = 0; sedesErrorTx = '';
            return;
          }
          error = (r && r.error) || '';
        } catch (err) { error = err.message || ''; /* se reintenta abajo */ }
        if (intento === 1) await new Promise(res => setTimeout(res, 1500));
      }
      // Dos intentos fallidos: si nunca hubo datos, se muestra vacío en vez de "Cargando…" eterno, y el encabezado
      // dice que no se pudo consultar (sedesErrorTx). Se vuelve a intentar al cabo de un minuto (refrescarSedesSiHaceFalta).
      if (!SEDES) SEDES = [];
      sedesFalloEn = Date.now();
      sedesErrorTx = error || 'No se pudo consultar el servidor.';
    })().finally(() => { promesaSedes = null; cargandoSedes = false; });
    return promesaSedes;
  }

  // Muestra lo que ya hay en memoria y, si está viejo, lo pide de nuevo en
  // segundo plano y repinta al llegar — nunca deja la pantalla en blanco
  // esperando al backend.
  function refrescarSedesSiHaceFalta(){
    if (!sesion || cargandoSedes) return;
    // Sin sedes (alcalde, y Verificador y Consulta en campaña) cargarSedes resuelve al instante y repintar aquí no acabaría nunca.
    if (ROLES[rol].sinSedes) return;
    if (!sedesSucias && Date.now() - sedesCargadasEn < REFRESCO_SEDES_MS) return;
    if (sedesFalloEn && Date.now() - sedesFalloEn < REINTENTO_SEDES_MS) return;
    const antes = vista;
    cargarSedes().then(() => {
      // Pasado el minuto se vuelve a intentar solo, una vez, si sigue en la misma pantalla (si falla, se programa otro).
      if (sedesFalloEn) setTimeout(() => { if (sesion && vista === antes) refrescarSedesSiHaceFalta(); }, REINTENTO_SEDES_MS + 500);
      pintar();
    });
  }

  /* Estado de seguimiento de una sede, derivado de su presupuesto vigente.
     Tres grupos para barras y colores: pend (sin presupuesto o en borrador),
     curso (radicado, en verificación o devuelto para ajuste), apr (aprobado). */
  const GRUPO_ESTADO = { SIN:'pend', BORRADOR:'pend', RADICADO:'curso', EN_VERIFICACION:'curso', REQUIERE_AJUSTE:'curso', APROBADO:'apr' };
  const RADICADOS = ['RADICADO', 'EN_VERIFICACION', 'REQUIERE_AJUSTE', 'APROBADO'];
  const estadoDe = s => (s && s.presupuesto && s.presupuesto.estado) || 'SIN';
  const grupoDe = s => GRUPO_ESTADO[estadoDe(s)] || 'pend';
  const radicada = s => RADICADOS.indexOf(estadoDe(s)) !== -1;
  const valorRadicado = s => radicada(s) ? (Number(s.presupuesto.total_presupuesto) || 0) : 0;
  const lotesActivos = () => LOTES.filter(l => l.activo);
  // Daño reportado en el censo: tipos 1 a 4. El tipo 5 es «sin afectación» y
  // el 6-7 «no determinable / sin revisar»: no se cuentan como sedes que
  // necesiten presupuesto, pero siguen a la vista (D-46).
  const conDano = s => { const t = tipoNum(s); return t >= 1 && t <= 4; };
  // La sede está en un lote que sigue abierto (Lotes: filtro «sin lote» y aviso de «se moverá»).
  const enLoteActivo = s => !!(s && s.lote && s.lote.activo);

  /* D-46: se ven todas las sedes del alcance (el backend ya lo recortó por rol);
     el selector solo cambia sobre qué conjunto se cuenta. Los lotes solo
     existen para los roles internos. */
  function universo(){
    if (!SEDES) return [];
    if (universoSel === 'dano') return SEDES.filter(conDano);
    if (universoSel !== 'todas' && ROLES[rol].interno) return SEDES.filter(s => s.lote && s.lote.id_lote === universoSel);
    return SEDES;
  }

  // Nombre corto del conjunto elegido, para títulos de cifras.
  function etiquetaUniverso(){
    if (universoSel === 'dano') return 'Con daño reportado';
    if (universoSel === 'todas' || !ROLES[rol].interno) return ROLES[rol].interno ? 'Sedes' : 'Sedes de su alcance';
    const l = LOTES.find(x => x.id_lote === universoSel);
    return l ? `Lote ${l.nombre}` : 'Sedes';
  }

  // Frase que dice con qué criterio se construyó lo que se está viendo — va
  // en los pies de página. Sin criterio escrito ninguna cifra es defendible.
  function descripcionUniverso(sedes){
    const n = sedes.length, pl = n === 1 ? '' : 's';
    if (universoSel === 'dano') return `${n} sede${pl} con daño reportado en el censo (tipos 1 a 4)${ROLES[rol].interno ? '' : ', dentro de su alcance'}.`;
    if (universoSel !== 'todas' && ROLES[rol].interno){
      const l = LOTES.find(x => x.id_lote === universoSel);
      if (l) return `Lote «${l.nombre}»${l.activo ? '' : ' (cerrado)'}: ${n} sede${pl}.`;
    }
    return ROLES[rol].interno
      ? `Todas las sedes: ${n} (oficiales, activas y con matrícula; sin Manizales).`
      : `Las ${n} sede${pl} de su alcance.`;
  }

  /* Traídas de registrar.js por S5 (D-72): las usan pantallas activas aunque Presupuestos no se cargue. */
  function parseCOP(str){
    if (typeof str === 'number') return str;
    let s = String(str == null ? '' : str).trim().replace(/\$/g, '').replace(/\s/g, '');
    if (!s) return 0;
    s = s.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }
  function formatNum(n, decimales){
    return Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: decimales || 0, maximumFractionDigits: decimales || 0 });
  }

  const ESTADOS_PRESUPUESTO = {
    BORRADOR: ['e-pend', 'En diligenciamiento (borrador)'],
    RADICADO: ['e-rad', 'Radicado'],
    EN_VERIFICACION: ['e-ver', 'En verificación'],
    REQUIERE_AJUSTE: ['e-rad', 'Requiere ajuste'],
    APROBADO: ['e-apr', 'Aprobado'],
  };

  function estadoBadge(s){
    const p = s && s.presupuesto;
    if (!p) return '<span class="est e-pend">Sin presupuesto</span>';
    const [cls, txt] = ESTADOS_PRESUPUESTO[p.estado] || ['e-pend', p.estado];
    return `<span class="est ${cls}">${esc(txt)}</span>`;
  }

  function copCorto(n){
    n = Number(n) || 0;
    return n >= 1000000 ? `$${formatNum(n / 1000000, 1)}<span class="u"> M</span>` : esc(cop(n));
  }

  // Fecha relativa para bitácora y "última actividad".
  function hace(fecha){
    if (!fecha) return '—';
    const d = new Date(fecha);
    if (isNaN(d)) return '—';
    const min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'hace un momento';
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const dias = Math.round(h / 24);
    if (dias === 1) return 'ayer';
    if (dias < 7) return `hace ${dias} días`;
    return d.toLocaleDateString('es-CO', { day:'numeric', month:'short', year:'numeric' });
  }

  function ultimaActividadDe(s){
    const p = s && s.presupuesto;
    if (!p) return null;
    const a = p.fecha_creacion ? new Date(p.fecha_creacion).getTime() : 0;
    const b = p.fecha_concepto ? new Date(p.fecha_concepto).getTime() : 0;
    const m = Math.max(a, b);
    return m ? new Date(m) : null;
  }

  // Tipo del censo sin inventar: el texto tal cual viene del censo de daños,
  // con la etiqueta P1/P2 cuando es colapso o riesgo inminente.
  function tipoCensoHtml(s){
    const t = tipoNum(s);
    const badge = t === 1 || t === 2 ? tipoChipNum(t) + ' ' : '';
    return badge + esc(s.tipo_censo || 'Sin clasificar en el censo');
  }

  function irSedes(){ vista = 'sedes'; muniActual = null; daneActual = null; pintar(); }
  function irMuni(m){ if (m !== muniActual) muniFiltro = 'todas'; vista = 'muni'; muniActual = m; pintar(); }
  function irFicha(dane){
    vista = 'ficha'; daneActual = dane;
    // Se puede llegar desde la bitácora o la bandeja, no solo desde Municipio:
    // el municipio "actual" pasa a ser el de la sede, no el último visitado.
    const s = SEDES && SEDES.find(x => String(x.dane_sede) === String(dane));
    if (s) muniActual = s.municipio;
    pintar();
  }
  function irRegistrar(){ vista = 'registrar'; cargarRegistro(daneActual); pintar(); }

  function nombreSedeCorto(s){
    if (!s || !s.sede) return '';
    return (s.institucion && s.sede.toUpperCase().indexOf(s.institucion.toUpperCase()) !== -1)
      ? s.sede : `${s.institucion} — ${s.sede}`;
  }

  function iniciales(nombre){
    return (nombre || '').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  // Qué se muestra según el rol. Se llama dos veces por pintada: antes y
  // después de pintar datos reales, porque las tablas reales se regeneran con
  // elementos [data-sed] nuevos que la primera pasada todavía no vio.
  // El riel no pasa por aquí: sus entradas las decide ROLES[rol].ve en
  // pintarRiel(). Antes esta función volvía a mostrar todo lo [data-sed] del
  // riel y Consulta veía Verificación, Cargas, Lotes, Hallazgos y Usuarios.
  function aplicarVisibilidadRol(R){
    document.querySelectorAll('[data-sed]').forEach(e => { if (!e.closest('#riel')) e.classList.toggle('oculto', !R.interno); });
    document.querySelectorAll('.ext-solo').forEach(e => e.classList.toggle('oculto', R.interno));
    document.querySelectorAll('[data-edita]').forEach(e => e.classList.toggle('oculto', !R.edita));
  }

  // Quita tildes y pasa a minúsculas, solo para comparar al buscar.
  const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

