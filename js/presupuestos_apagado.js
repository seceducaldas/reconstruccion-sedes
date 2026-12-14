/* app/js/presupuestos_apagado.js — S5 (D-72, 2026-12-10).
   El sistema viejo de presupuestos está oculto (VER_PRESUPUESTOS = false) y ya no se carga: este archivo ocupa el lugar de
   registrar, ficha, pdf, verificacion, hallazgos, cargas, tablero, inicio, sedes y lotes. Declara lo que el código activo
   (arranque, cabecera, nucleo, exportar, inicio_sed, simulador e index.html) nombra, para que nada falle; no hace nada.
   Para volver a encender Presupuestos: VER_PRESUPUESTOS = true en nucleo.js y, en index.html, cambiar este archivo por
   los diez scripts (están en el respaldo _RESPALDOS/s5_20261210_141154/index.html). */

  let registro = { dane: null, cargado: false, items: [] };
  let VERIF = null, CARGA = null, cargaFilas = [];
  let muniFiltro = 'todas', loteSel = null, loteEd = null, cifrasAnimadas = false;
  const PRECARGA_ESPERA_MS = 250;
  const RESULTADO_TXT = {};
  const FILTROS_MUNI = [];

  const _apagado = () => {};
  const cargarRegistro = _apagado, renderFotosRegistro = _apagado, subirFotosSeleccionadas = _apagado,
    sincronizarHechoRegistro = _apagado, pintarListaRegistro = _apagado, pintarRegistrarReal = _apagado,
    renderItemsTabla = _apagado, actualizarTotales = _apagado, guardarRegistroPresupuesto = _apagado;
  const olvidarFicha = _apagado, precargarFicha = _apagado, pintarFichaReal = _apagado, generarPdfFicha = _apagado;
  const irVerificacionSede = _apagado, cargarBandejaVerificacion = _apagado, actualizarBadgeVerifRiel = _apagado,
    pintarVerificacionReal = _apagado;
  const hallazgosPendientes = () => [], cargarHallazgos = _apagado;
  const cargasLeerArchivo = _apagado, pintarTableroReal = _apagado, pintarInicioReal = _apagado;
  const pintarSedesReal = _apagado, pintarMuniReal = _apagado;
  const sedesDeLote = () => [], sedesFiltradasLote = () => [], pintarLotesReal = _apagado, nuevoEditorLote = _apagado,
    pintarEditorLote = _apagado, guardarEditorLote = _apagado, quitarSedeDeLote = _apagado, cerrarLoteUI = _apagado;
