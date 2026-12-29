/* app/js/transporte.js — Único punto que habla con el backend de Apps Script (D-19).
   Script clásico: comparte el ámbito global con los demás; el orden de carga está en
   index.html y las reglas en app/README.md. */

  /* Sin cabeceras a propósito: un fetch con body de texto plano es una
     petición CORS "simple" y no dispara preflight OPTIONS, que Apps Script
     no responde. El backend igual lo parsea como JSON (Codigo.gs).

     Apps Script, con varios pedidos simultáneos, a veces no ejecuta la acción:
     responde lo de doGet ({ok, mensaje, hora}) o una página HTML. Medido el
     2026-09-24 en real: 2 de 9 pedidos simultáneos. Tomar ese {ok:true} como
     respuesta dejaba la Ficha "sin presupuesto" y, en una escritura, habría
     dado por guardado algo que no se guardó.
     - Respuesta de doGet: la acción no corrió, reintentar es seguro siempre.
     - HTML: no se sabe si corrió; se reintenta solo si la acción es de lectura. */
  const ACCIONES_LECTURA = new Set(['listarSedes', 'obtenerPresupuesto', 'obtenerBandejaVerificacion',
    'listarFotos', 'listarHallazgos', 'listarUsuarios', 'listarLotes', 'listarConfirmaciones', 'descargarCertificado',
    // No son lectura, pero son idempotentes: reintentar es seguro. volcarCarga no
    // duplica lo ya volcado; guardar lo mismo no crea filas; generar con las mismas
    // respuestas devuelve la misma certificación; el mismo PDF no se carga dos veces.
    'volcarCarga', 'guardarConfirmaciones', 'generarCertificado', 'subirCertificado',
    // Plan del 2026-11-30. Lectura: tabla, historial, cortes y tablero. Idempotentes: guardar lo mismo no crea filas
    // (guardarCorte2, guardarCambiosPlan), generar con lo mismo devuelve la misma certificación y el mismo PDF no se carga dos veces.
    'listarPlan', 'hojaTablero', 'historialPlan', 'cambiosPlan', 'resumenCorte1', 'tableroPlan', 'listarCorte2', 'avanceCorte2', 'descargarCertificado2',
    'guardarCorte2', 'guardarAfectacion2', 'guardarCambiosPlan', 'generarCertificado2', 'subirCertificado2',
    // Ideas 9.4 a 9.6 (2026-12-09): solo lectura. registrarLlamada y guardarCifrasOficio no: repetirlas crea otra fila.
    'listaLlamadas', 'cifrasOficio', 'resumenLunes', 'saludSistema', 'recordatorios']);
  const BACKEND_INTENTOS = 3;
  // Un pedido colgado dejaba la pantalla en "Cargando…" para siempre.
  const BACKEND_TIEMPO_MS = 60 * 1000;
  // Un PDF de 10 MB viaja como ~13 MB: en una conexión rural de 1 Mbps son casi
  // dos minutos solo de subida. Estas acciones esperan más.
  const TIEMPO_ACCION_MS = { subirCertificado: 5 * 60 * 1000, descargarCertificado: 3 * 60 * 1000,
    subirCertificado2: 5 * 60 * 1000, descargarCertificado2: 3 * 60 * 1000,
    listarPlan: 2 * 60 * 1000, tableroPlan: 2 * 60 * 1000 }; // las respuestas grandes, con internet lento
  // 2026-12-22, conexión lenta: estas lecturas se comparten si ya van en camino y se reutilizan un momento al volver a una
  // pantalla. Se guarda el texto (cada pantalla recibe su propia copia), solo en memoria. Cualquier escritura lo borra, y
  // también los botones «Actualizar» y «Reintentar».
  const REUSAR = new Set(['listarPlan', 'avanceCorte2', 'tableroPlan', 'tableroPublico', 'historiaPlan', 'listaLlamadas', 'resumenCorte1', 'listarAutorizaciones']);
  const REUSAR_MS = 60 * 1000, REUSADAS = new Map();
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button');
    if (b && /^(actualizar|reintentar|intentar de nuevo)/i.test(b.textContent.trim())) REUSADAS.clear();
  }, true);

  /* Aviso de conexión: dice qué pasa cuando no hay internet o un pedido se demora. */
  let redLentos = 0;
  function redAviso(){
    const tx = navigator.onLine === false ? 'Sin conexión a internet. No cierre la página: lo que ya escribió sigue aquí.'
      : redLentos > 0 ? 'La conexión está lenta. Seguimos esperando al servidor…' : '';
    let el = document.getElementById('red-aviso');
    if (!tx){ if (el) el.hidden = true; return; }
    if (!el){ el = document.createElement('p'); el.id = 'red-aviso'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.hidden = false; if (el.textContent !== tx) el.textContent = tx;
  }
  addEventListener('online', redAviso); addEventListener('offline', redAviso);

  async function backend(accion, datos){
    const cuerpo = JSON.stringify(Object.assign({ accion }, datos));
    if (!REUSAR.has(accion)){
      if (ACCIONES_LECTURA.has(accion) && !/^(guardar|subir|generar|volcar)/.test(accion)) return pedirBackend(accion, cuerpo);
      REUSADAS.clear(); // antes y después: una lectura hecha mientras se guardaba traería lo viejo
      try { return await pedirBackend(accion, cuerpo); } finally { REUSADAS.clear(); }
    }
    let g = REUSADAS.get(cuerpo);
    if (!g || Date.now() - g.t > REUSAR_MS){
      g = { t: Date.now(), p: pedirBackend(accion, cuerpo).then(r => { if (!r || r.ok === false) throw { respuesta: r }; g.t = Date.now(); return JSON.stringify(r); }) };
      const mia = g; g.p.catch(() => { if (REUSADAS.get(cuerpo) === mia) REUSADAS.delete(cuerpo); });
      REUSADAS.set(cuerpo, g);
      if (REUSADAS.size > 6) REUSADAS.delete(REUSADAS.keys().next().value);
    }
    try { return JSON.parse(await g.p); }
    catch (e) { if (e && 'respuesta' in e) return e.respuesta; throw e; }
  }

  async function pedirBackend(accion, cuerpo){
    let lento = false; const aviso = setTimeout(() => { lento = true; redLentos++; redAviso(); }, 10000);
    try { return await pedirConReintentos(accion, cuerpo); }
    finally { clearTimeout(aviso); if (lento){ redLentos--; redAviso(); } }
  }

  async function pedirConReintentos(accion, cuerpo){
    const espera = TIEMPO_ACCION_MS[accion] || BACKEND_TIEMPO_MS;
    for (let intento = 1; ; intento++){
      const control = new AbortController();
      const reloj = setTimeout(() => control.abort(), espera);
      let texto;
      try {
        const resp = await fetch(BACKEND_URL, { method: 'POST', body: cuerpo, signal: control.signal });
        texto = await resp.text();
      } catch (err) {
        if (err && err.name === 'AbortError') {
          const e = new Error(`El servidor tardó más de ${Math.round(espera / 60000)} minuto${espera > 60000 ? 's' : ''} en responder.`);
          e.sinConfirmar = true; // pudo haberse ejecutado: no se sabe
          throw e;
        }
        // Sin respuesta legible (TypeError): red caída, o una página de error de
        // Google sin permiso CORS — pasó el 2026-09-29 con Google lento, y Usuarios
        // quedaba en "No se pudo contactar el servidor". Una lectura se reintenta;
        // de una escritura no se sabe si corrió.
        if (ACCIONES_LECTURA.has(accion) && intento < BACKEND_INTENTOS){
          await new Promise(res => setTimeout(res, 800 * intento));
          continue;
        }
        if (err && !ACCIONES_LECTURA.has(accion)) err.sinConfirmar = true;
        throw err;
      } finally {
        clearTimeout(reloj);
      }
      let r = null;
      try { r = JSON.parse(texto); } catch (err) {}
      // Desde el 2026-09-24 Codigo.gs devuelve `accion` en cada respuesta: si
      // no es la que se pidió, esa respuesta no es la de este pedido.
      const noEjecutada = !!r && (('mensaje' in r && 'hora' in r) || ('accion' in r && r.accion !== accion));
      if (r && !noEjecutada){
        revisarSesionVencida(accion, r);
        return r;
      }
      if (intento < BACKEND_INTENTOS && (noEjecutada || ACCIONES_LECTURA.has(accion))){
        await new Promise(res => setTimeout(res, 800 * intento));
        continue;
      }
      // sinConfirmar: la acción pudo haberse ejecutado (llegó HTML, no JSON). El
      // ingreso lo usa para mostrar el campo del código aunque no haya respuesta.
      return { ok: false, sinConfirmar: !noEjecutada && !ACCIONES_LECTURA.has(accion), error: noEjecutada || ACCIONES_LECTURA.has(accion)
        ? 'El servidor no procesó la solicitud. Intente de nuevo en un momento.'
        : 'No se pudo confirmar la respuesta del servidor. Revise si el cambio quedó guardado antes de volver a intentarlo.' };
    }
  }

  // El backend rechaza un token vencido, o el de alguien a quien desactivaron
  // o le cambiaron rol/alcance (Auth.gs::verificarToken). En vez de dejar cada
  // pantalla mostrando su propio error, se cierra la sesión y se explica.
  function revisarSesionVencida(accion, r){
    if (!sesion || r.ok !== false || (r.error !== 'Sesión inválida o vencida' && r.error !== MSG_SIN_ACCESO)) return;
    if (accion === 'solicitarCodigo' || accion === 'validarCodigo') return;
    const sinAcc = r.error === MSG_SIN_ACCESO;
    setTimeout(() => {
      if (!sesion) return;
      cerrarSesion();
      avisar(sinAcc ? MSG_SIN_ACCESO : 'Su sesión venció o sus permisos cambiaron. Pida un código nuevo para volver a entrar.', 'error');
    }, 0);
  }

