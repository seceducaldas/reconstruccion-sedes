/* app/js/modulos.js — Navegación de los módulos del plan del 2026-11-30: ingreso nuevo (D-58), tablero (D-62), tabla del
   plan (D-60), corte 2 y su avance (D-57, D-63), cortes (D-79), cambio de contraseña y Copi (D-64).
   Cada módulo vive en su archivo y se dibuja en su contenedor de index.html; aquí solo se decide cuándo.
   Script clásico: comparte el ámbito global con los demás; va justo antes de arranque.js. */

  let moduloPintado = null;   // último módulo dibujado (se vuelve a dibujar al entrar de nuevo, no en cada repintado)
  let ingresoPintado = false; // la pantalla de ingreso se dibuja una vez por visita
  let copiListo = false;

  const COPI_PANTALLA = { inicio: 'inicio', tablero3d: 'tablero', plan: 'tabla', corte2: 'corte2', avance2: 'corte2', cortes: 'cortes', historia: 'historia',
    autoriza: 'autoriza', donantes: 'donantes', adopte: 'donantes', bitacora: 'bitacora',
    llamadas: 'llamadas', cifras: 'cifras', resumen: 'resumen', salud: 'salud' };
  const contModulo = id => document.getElementById(id);

  const MODULOS_NUEVOS = {
    tablero3d: () => pintarTablero3D(contModulo('cont-tablero3d')),
    plan: () => pintarPlan(contModulo('cont-plan')),
    corte2: () => pintarCorte2(contModulo('cont-corte2')),
    avance2: () => pintarAvanceCorte2(contModulo('cont-avance2')),
    cortes: () => pintarCortes(contModulo('cont-cortes')),
    historia: () => pintarHistoria(contModulo('cont-historia')),
    autoriza: () => pintarAutoriza(contModulo('cont-autoriza')),
    donantes: () => pintarDonantes(contModulo('cont-donantes')),
    adopte: () => pintarAdopte(contModulo('cont-adopte')),
    bitacora: () => pintarBitacoraSed(contModulo('cont-bitacora')),
    llamadas: () => pintarRecordatorios(contModulo('cont-llamadas')),
    cifras: () => pintarCifras(contModulo('cont-cifras')),
    resumen: () => pintarResumen(contModulo('cont-resumen')),
    salud: () => pintarSalud(contModulo('cont-salud')),
    inicioSed: () => pintarInicioSed(contModulo('cont-inicio-sed')),
    inicioAlcalde: () => pintarInicioAlcalde(contModulo('cont-inicio-alcalde')),
    clave: () => pintarCambioClave(contModulo('cont-clave'), tokenNuevo => {
      sesion.token = tokenNuevo;
      guardarLocal(CLAVE_SESION, { sesion, correo: correoActual });
      avisar('Su contraseña quedó cambiada.', 'ok');
      irA('inicio');
    }, { obligatorio: false, alCancelar: () => irA('inicio') }),
  };

  // Lo llama pintar() (arranque.js) en cada repintado con sesión.
  function pintarModuloNuevo(v){
    const clave = v === 'inicio' && rol === 'alcalde' ? 'inicioAlcalde' : v === 'inicio' && inicioSedNuevo() ? 'inicioSed' : v;
    document.getElementById('cab-vista').classList.toggle('oculto', VISTAS_MODULO.includes(v) || clave === 'inicioAlcalde' || clave === 'inicioSed');
    document.getElementById('btn-clave').classList.toggle('oculto', rol !== 'alcalde');
    montarCopi(COPI_PANTALLA[v] || 'inicio');
    if (clave === moduloPintado) return;
    salirDeModulo(moduloPintado);
    moduloPintado = clave;
    const f = MODULOS_NUEVOS[clave];
    if (!f) return;
    try { f(); }
    catch (err) {
      console.error(err);
      avisar('No se pudo abrir esta pantalla. Recargue la página; si sigue igual, avise a la Secretaría.', 'error');
    }
  }

  function salirDeModulo(m){
    if (m === 'tablero3d' && typeof detenerTablero3D === 'function') detenerTablero3D();
    if (m === 'plan' && typeof planSalirPantallaCompleta === 'function') planSalirPantallaCompleta();
  }

  // La tabla del plan con cambios sin guardar pregunta antes de salir (riel y «Salir»).
  async function puedeSalirDeModulo(destino){
    if (vista !== 'plan' || destino === 'plan' || typeof planHayCambios !== 'function' || !planHayCambios()) return true;
    return await confirmar({ titulo: 'Tiene cambios sin guardar en la tabla',
      html: '<p>Si sale ahora, los cambios que no ha guardado se pierden. Use «Guardar» en la barra de cambios para conservarlos.</p>',
      aceptar: 'Salir sin guardar', peligro: true });
  }

  // Gancho de los módulos (inicio_alcalde.js y otros) para ir a otra pantalla. «cortes:c2» abre «Cortes» en esa pestaña (c1, c2 o dif).
  async function irA(v){
    const [pantalla, pestana] = String(v).split(':'); v = pantalla;
    if (!sesion || !ROLES[rol].ve.includes(v)) { avisar('Esa pantalla no está disponible para su usuario.', 'info'); return; }
    if (!(await puedeSalirDeModulo(v))) return;
    if (v === 'cortes' && pestana) ctAbrir(pestana);
    if (v === 'sedes' || v === 'inicio') { muniActual = null; daneActual = null; }
    vista = v;
    window.scrollTo(0, 0);
    pintar();
  }

  function montarCopi(pantalla){
    if (typeof copiMontar !== 'function') return;
    if (!copiListo){
      copiListo = true;
      copiMontar(document.getElementById('copi-caja'), { pantalla });
      document.getElementById('btn-copi').addEventListener('click', () => copiAlternar());
      document.getElementById('btn-clave').addEventListener('click', () => irA('clave'));
    }
    copiPantalla(pantalla);
  }

  /* ─── Ingreso (D-58): ingreso.js dibuja los dos caminos y llama a ingresoListo ─── */

  // Lo llama pintar() cuando la vista es la de ingreso.
  function pintarIngresoSiHaceFalta(){
    salirDeModulo(moduloPintado);
    moduloPintado = null;
    if (ingresoPintado || typeof pintarIngreso !== 'function') return;
    ingresoPintado = true;
    pintarIngreso(document.getElementById('ingreso2'));
  }

  async function ingresoListo(datos, extra){
    // Internet lento: la contraseña ya se validó y las demás pantallas todavía vienen en camino (tools/entrada_fin.js).
    if (typeof pintar !== 'function' && window.restoListo){ avisar('Ingreso correcto. Terminando de cargar el sistema…'); await window.restoListo; }
    const x = extra || {};
    if (x.debe_cambiar){
      // El token de la clave temporal solo sirve para cambiarla (Codigo.gs): no se abre la sesión hasta terminar.
      pintarCambioClave(document.getElementById('ingreso2'), tokenNuevo => {
        datos.token = tokenNuevo;
        completarIngreso(datos, x);
      }, { usuario: x.usuario, token: datos.token, claveActual: x.clave, obligatorio: true,
        alCancelar: () => { ingresoPintado = false; pintarIngresoSiHaceFalta(); } });
      return;
    }
    completarIngreso(datos, x);
  }

  function completarIngreso(datos, x){
    const clave = aplicarSesion(datos);
    if (!clave){ const sin = sinAcceso(datos); sesion = null; avisar(sin ? MSG_SIN_ACCESO : 'Su usuario no tiene un rol reconocido. Comuníquese con la Secretaría de Educación.', 'error'); return; }
    correoActual = x.correo || x.usuario || '';
    guardarLocal(CLAVE_SESION, { sesion: datos, correo: correoActual });
    ingresoPintado = false;
    moduloPintado = null;
    vista = ROLES[clave].ve[0];
    pintar();
    introSiFalta();
    if (!ROLES[clave].sinSedes) cargarSedes().then(() => pintar());
  }
