function conexionLenta(){
const c = navigator.connection || {}, n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
return !!c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType || '') || (c.downlink > 0 && c.downlink < 1.5)
|| !!(n && n.domContentLoadedEventEnd - n.startTime > 6000 && n.transferSize > 0);
}
let adornoListo = null;
function cargarAdorno(){
return adornoListo = adornoListo || new Promise((si, no) => {
const ya = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => (conexionLenta() ? no(new Error('conexión lenta')) : si()), { timeout: 3000 });
if (document.readyState === 'complete') ya(); else addEventListener('load', ya, { once: true });
});
}
const RUTA = {
login: [null, null, ''],
inicio: ['inicio', 's-inicio', '<span class="hoy">Inicio</span>'],
tablero: ['tablero', 's-tablero', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Tablero</span>'],
sedes: ['sedes', 's-sedes', '<span class="hoy">Caldas</span>'],
muni: ['sedes', 's-muni', ''],
ficha: ['sedes', 's-ficha', ''],
registrar:['sedes', 's-registrar', ''],
verif: ['verif', 's-verif', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Verificación</span>'],
cargas: ['cargas', 's-cargas', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Cargas</span>'],
hallazgos:['hallazgos', 's-hallazgos', '<span>Administración</span><span class="sep">›</span><span class="hoy">Hallazgos</span>'],
usuarios: ['usuarios', 's-usuarios', '<span>Administración</span><span class="sep">›</span><span class="hoy">Usuarios</span>'],
lotes: ['lotes', 's-lotes', '<span>Administración</span><span class="sep">›</span><span class="hoy">Lotes</span>'],
tablero3d:['tablero3d', 's-tablero3d', '<span class="hoy">Tablero</span>'],
plan: ['plan', 's-plan', '<span class="hoy">Tabla del plan</span>'],
corte2: ['corte2', 's-corte2', '<span class="hoy">Su tarea</span>'],
avance2: ['avance2', 's-avance2', '<span>Seguimiento</span><span class="sep">›</span><span class="hoy">Avance por municipio</span>'],
cortes: ['cortes', 's-cortes', '<span class="hoy">Cortes</span>'],
historia: ['historia', 's-historia', '<span class="hoy">Historia de la reconstrucción</span>'],
clave: ['clave', 's-clave', '<span class="hoy">Cambiar contraseña</span>'],
autoriza: ['autoriza', 's-autoriza', '<span class="hoy">Autorización de sedes</span>'],
donantes: ['donantes', 's-donantes', '<span class="hoy">Donantes</span>'],
adopte: ['adopte', 's-adopte', '<span class="hoy">Adopte una sede</span>'],
bitacora: ['bitacora', 's-bitacora', '<span class="hoy">Bitácora</span>'],
llamadas: ['llamadas', 's-llamadas', '<span class="hoy">Lista de llamadas</span>'],
cifras: ['cifras', 's-cifras', '<span class="hoy">Cifras para oficios</span>'],
resumen: ['resumen', 's-resumen', '<span class="hoy">Resumen de los lunes</span>'],
};
const VISTAS_MODULO = ['tablero3d', 'plan', 'corte2', 'avance2', 'cortes', 'historia', 'clave', 'autoriza', 'donantes', 'adopte', 'bitacora', 'llamadas', 'cifras', 'resumen'];
const CAMPANA_CONFIRMACION = true;
const CONFIRMACION_PLAZO_ORIGINAL = 'martes 6 de octubre de 2026, 11:59 p. m.';
const CONFIRMACION_PLAZO_ORIGINAL_FIN = '2026-10-06T23:59:59-05:00';
const CONFIRMACION_PLAZO = '';
const CONFIRMACION_PLAZO_FECHA = '';
const CONFIRMACION_FECHA_OFICIO = '29 de septiembre de 2026';
const VER_AUTORIZACION = false;
const INFRA_ACTIVA = false;
const VER_PLAZO_ALCALDE = false;
const ocultarPlazo = () => !VER_PLAZO_ALCALDE && typeof rol !== 'undefined' && rol === 'alcalde';
const VER_DONANTES = false;
const VER_CAMBIO140 = false;
const VE_CORTE2_SED = ['inicio', 'tablero3d', 'plan', 'avance2', 'cortes', 'historia', 'autoriza', 'donantes', 'llamadas', 'cifras'];
const VER_PRESUPUESTOS = false;
const VE_INFRA = ['inicio', 'autoriza', 'plan', 'tablero3d', 'historia'];
const VE_PLANEA = ['inicio', 'autoriza', 'avance2', 'llamadas', 'donantes', 'plan', 'tablero3d', 'cifras', 'historia', 'cortes'];
const VE_VERIF = ['inicio', 'avance2', 'llamadas', 'autoriza', 'plan', 'tablero3d', 'cifras', 'historia', 'cortes'];
const VE_CONSULTA = ['inicio', 'avance2', 'plan', 'tablero3d', 'cifras', 'historia', 'cortes'];
const VE_PRESUPUESTOS = VER_PRESUPUESTOS ? ['sedes','tablero','muni','ficha','registrar','verif','cargas','lotes','hallazgos'] : [];
const ROLES = {
admin: { ext:false, rot:'Administrador',
ve:[...VE_CORTE2_SED, ...VE_PRESUPUESTOS, 'usuarios', 'bitacora', 'resumen'],
interno:true, edita:true, verifica:true, sinSedes: !VER_PRESUPUESTOS },
verif: { ext:false, rot:'Verificador',
ve: [...VE_VERIF, ...VE_PRESUPUESTOS],
interno:true, edita:false, verifica:true, sinSedes: CAMPANA_CONFIRMACION },
infra: { ext:false, rot:'Infraestructura',
ve: [...VE_INFRA, ...VE_PRESUPUESTOS],
interno:true, edita:false, verifica:true, sinSedes: CAMPANA_CONFIRMACION },
planea: { ext:false, rot:'Planeación',
ve: [...VE_PLANEA, ...VE_PRESUPUESTOS],
interno:true, edita:false, verifica:true, sinSedes: CAMPANA_CONFIRMACION },
consulta: { ext:false, rot:'Consulta · solo lectura',
ve: [...VE_CONSULTA, ...(VER_PRESUPUESTOS ? ['sedes','tablero','muni','ficha'] : [])],
interno:true, edita:false, verifica:false, sinSedes: CAMPANA_CONFIRMACION },
alcalde: { ext:true, rot:'Alcalde',
ve:['inicio', 'corte2', 'autoriza', 'cortes', 'historia', 'plan', 'tablero3d', 'clave'],
interno:false, edita:false, verifica:false, sinSedes:true },
};
if (!VER_AUTORIZACION) Object.values(ROLES).forEach(R => { R.ve = R.ve.filter(v => v !== 'autoriza'); });
if (!VER_DONANTES) Object.values(ROLES).forEach(R => { R.ve = R.ve.filter(v => v !== 'donantes'); });
let vista = 'login', rol = 'admin';
const inicioSedNuevo = () => !!ROLES[rol].interno && typeof pintarInicioSed === 'function';
const BACKEND_PRUEBAS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('backend') || '';
const BACKEND_URL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(BACKEND_PRUEBAS) ? BACKEND_PRUEBAS
: 'https://script.google.com/macros/s/AKfycbx9OAZL4bpxxFjTtS54F6S2dL4wLJTlFaIFsqlHJKX3FXcF0oxeNFmXGJL1SNVzgr1R0A/exec';
const claveDeVerificador = area => ({ INFRAESTRUCTURA: 'infra', PLANEACION: 'planea' })[String(area || '').trim().toUpperCase()] || 'verif';
const ROL_BACKEND_A_CLAVE = {
ADMINISTRADOR: 'admin', VERIFICADOR: 'verif',
RESPONSABLE_SEDE: 'alcalde', CONSULTA: 'consulta',
};
const MSG_SIN_ACCESO = 'Este usuario ya no tiene acceso al aplicativo. Si cree que es un error, escriba a la Secretaría de Educación.';
let sesion = null;
let correoActual = '';
let SEDES = null;
let muniActual = null;
let daneActual = null;
let ACTIVIDAD = [];
let LOTES = [];
let universoSel = 'todas';
let HALLAZGOS = null;
let hallazgosLeidosEn = 0;
let sedesCargadasEn = 0;
let sedesSucias = false;
let cargandoSedes = false;
const REFRESCO_SEDES_MS = 60 * 1000;
const REINTENTO_SEDES_MS = 60 * 1000;
let sedesFalloEn = 0;
let sedesErrorTx = '';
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
const ESPERA_OK_DIAS = 5, ESPERA_ALERTA_DIAS = 10;
function diasDesde(fecha){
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
const esqueletoLineas = n => Array.from({ length: n }, () => '<div class="esq esq-linea"></div>').join('');
const esqueletoFranja = n => Array.from({ length: n }, () => '<div class="c"><b class="esq esq-num"></b><span class="esq esq-tx"></span></div>').join('');
const filasEsqueleto = (cols, n) => Array.from({ length: n }, () =>
`<tr>${Array.from({ length: cols }, () => '<td><div class="esq esq-celda"></div></td>').join('')}</tr>`).join('');
function capitulosDeSede(s){
const raw = s.capitulos_dano;
if (raw === '' || raw == null) return { lista: [], corrupto: false };
if (typeof raw === 'number') return { lista: [], corrupto: true, crudo: raw };
return { lista: String(raw).split(',').map(x => x.trim()).filter(Boolean), corrupto: false };
}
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
} catch (err) { error = err.message || ''; }
if (intento === 1) await new Promise(res => setTimeout(res, 1500));
}
if (!SEDES) SEDES = [];
sedesFalloEn = Date.now();
sedesErrorTx = error || 'No se pudo consultar el servidor.';
})().finally(() => { promesaSedes = null; cargandoSedes = false; });
return promesaSedes;
}
function refrescarSedesSiHaceFalta(){
if (!sesion || cargandoSedes) return;
if (ROLES[rol].sinSedes) return;
if (!sedesSucias && Date.now() - sedesCargadasEn < REFRESCO_SEDES_MS) return;
if (sedesFalloEn && Date.now() - sedesFalloEn < REINTENTO_SEDES_MS) return;
const antes = vista;
cargarSedes().then(() => {
if (sedesFalloEn) setTimeout(() => { if (sesion && vista === antes) refrescarSedesSiHaceFalta(); }, REINTENTO_SEDES_MS + 500);
pintar();
});
}
const GRUPO_ESTADO = { SIN:'pend', BORRADOR:'pend', RADICADO:'curso', EN_VERIFICACION:'curso', REQUIERE_AJUSTE:'curso', APROBADO:'apr' };
const RADICADOS = ['RADICADO', 'EN_VERIFICACION', 'REQUIERE_AJUSTE', 'APROBADO'];
const estadoDe = s => (s && s.presupuesto && s.presupuesto.estado) || 'SIN';
const grupoDe = s => GRUPO_ESTADO[estadoDe(s)] || 'pend';
const radicada = s => RADICADOS.indexOf(estadoDe(s)) !== -1;
const valorRadicado = s => radicada(s) ? (Number(s.presupuesto.total_presupuesto) || 0) : 0;
const lotesActivos = () => LOTES.filter(l => l.activo);
const conDano = s => { const t = tipoNum(s); return t >= 1 && t <= 4; };
const enLoteActivo = s => !!(s && s.lote && s.lote.activo);
function universo(){
if (!SEDES) return [];
if (universoSel === 'dano') return SEDES.filter(conDano);
if (universoSel !== 'todas' && ROLES[rol].interno) return SEDES.filter(s => s.lote && s.lote.id_lote === universoSel);
return SEDES;
}
function etiquetaUniverso(){
if (universoSel === 'dano') return 'Con daño reportado';
if (universoSel === 'todas' || !ROLES[rol].interno) return ROLES[rol].interno ? 'Sedes' : 'Sedes de su alcance';
const l = LOTES.find(x => x.id_lote === universoSel);
return l ? `Lote ${l.nombre}` : 'Sedes';
}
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
function tipoCensoHtml(s){
const t = tipoNum(s);
const badge = t === 1 || t === 2 ? tipoChipNum(t) + ' ' : '';
return badge + esc(s.tipo_censo || 'Sin clasificar en el censo');
}
function irSedes(){ vista = 'sedes'; muniActual = null; daneActual = null; pintar(); }
function irMuni(m){ if (m !== muniActual) muniFiltro = 'todas'; vista = 'muni'; muniActual = m; pintar(); }
function irFicha(dane){
vista = 'ficha'; daneActual = dane;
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
function aplicarVisibilidadRol(R){
document.querySelectorAll('[data-sed]').forEach(e => { if (!e.closest('#riel')) e.classList.toggle('oculto', !R.interno); });
document.querySelectorAll('.ext-solo').forEach(e => e.classList.toggle('oculto', R.interno));
document.querySelectorAll('[data-edita]').forEach(e => e.classList.toggle('oculto', !R.edita));
}
const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
;
const ACCIONES_LECTURA = new Set(['listarSedes', 'obtenerPresupuesto', 'obtenerBandejaVerificacion',
'listarFotos', 'listarHallazgos', 'listarUsuarios', 'listarLotes', 'listarConfirmaciones', 'descargarCertificado',
'volcarCarga', 'guardarConfirmaciones', 'generarCertificado', 'subirCertificado',
'listarPlan', 'hojaTablero', 'historialPlan', 'resumenCorte1', 'tableroPlan', 'listarCorte2', 'avanceCorte2', 'descargarCertificado2',
'guardarCorte2', 'guardarAfectacion2', 'guardarCambiosPlan', 'generarCertificado2', 'subirCertificado2',
'listaLlamadas', 'cifrasOficio', 'resumenLunes']);
const BACKEND_INTENTOS = 3;
const BACKEND_TIEMPO_MS = 60 * 1000;
const TIEMPO_ACCION_MS = { subirCertificado: 5 * 60 * 1000, descargarCertificado: 3 * 60 * 1000,
subirCertificado2: 5 * 60 * 1000, descargarCertificado2: 3 * 60 * 1000,
listarPlan: 2 * 60 * 1000, tableroPlan: 2 * 60 * 1000 };
const REUSAR = new Set(['listarPlan', 'avanceCorte2', 'tableroPlan', 'tableroPublico', 'historiaPlan', 'listaLlamadas', 'resumenCorte1', 'listarAutorizaciones']);
const REUSAR_MS = 60 * 1000, REUSADAS = new Map();
document.addEventListener('click', ev => {
const b = ev.target.closest && ev.target.closest('button');
if (b && /^(actualizar|reintentar|intentar de nuevo)/i.test(b.textContent.trim())) REUSADAS.clear();
}, true);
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
REUSADAS.clear();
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
e.sinConfirmar = true;
throw e;
}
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
const noEjecutada = !!r && (('mensaje' in r && 'hora' in r) || ('accion' in r && r.accion !== accion));
if (r && !noEjecutada){
revisarSesionVencida(accion, r);
return r;
}
if (intento < BACKEND_INTENTOS && (noEjecutada || ACCIONES_LECTURA.has(accion))){
await new Promise(res => setTimeout(res, 800 * intento));
continue;
}
return { ok: false, sinConfirmar: !noEjecutada && !ACCIONES_LECTURA.has(accion), error: noEjecutada || ACCIONES_LECTURA.has(accion)
? 'El servidor no procesó la solicitud. Intente de nuevo en un momento.'
: 'No se pudo confirmar la respuesta del servidor. Revise si el cambio quedó guardado antes de volver a intentarlo.' };
}
}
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
;
const CLAVE_SESION = 'rs_sesion_v1';
const CLAVE_VISTA = 'rs_vista_v1';
function leerLocal(clave){
try { return JSON.parse(sessionStorage.getItem(clave) || 'null'); } catch (err) { return null; }
}
function guardarLocal(clave, valor){
try { sessionStorage.setItem(clave, JSON.stringify(valor)); } catch (err) { }
}
function borrarLocal(){
try { sessionStorage.removeItem(CLAVE_SESION); sessionStorage.removeItem(CLAVE_VISTA); } catch (err) {}
try { clearTimeout(c2Temporizador); } catch (err) {}
try {
Object.keys(sessionStorage).filter(k => k.indexOf('c2_borrador_') === 0).forEach(k => sessionStorage.removeItem(k));
} catch (err) {}
}
function venceToken(token){
try {
let b = String(token).split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
b += '='.repeat((4 - b.length % 4) % 4);
const payload = JSON.parse(decodeURIComponent(escape(atob(b))));
return Number(payload.exp) || 0;
} catch (err) { return 0; }
}
function esAlcalde(datos){
if (datos.rolBackend !== 'RESPONSABLE_SEDE') return false;
if (datos.tipo) return datos.tipo === 'alcalde';
const lista = String(datos.alcance || '').split('|').map(x => x.trim()).filter(Boolean);
return !!lista.length && !lista.every(x => /^\d{12}$/.test(x));
}
const sinAcceso = datos => !!datos && ((datos.rolBackend === 'RESPONSABLE_SEDE' && !esAlcalde(datos)) ||
(!INFRA_ACTIVA && datos.rolBackend === 'VERIFICADOR' && claveDeVerificador(datos.area) === 'infra'));
function aplicarSesion(datos){
if (sinAcceso(datos)) return null;
const clave = datos.rolBackend === 'VERIFICADOR' ? claveDeVerificador(datos.area) : ROL_BACKEND_A_CLAVE[datos.rolBackend];
if (!clave) return null;
sesion = datos;
rol = clave;
ROLES[clave].nom = datos.nombre;
ROLES[clave].ini = iniciales(datos.nombre);
if (clave === 'alcalde') ROLES.alcalde.rot = `Alcalde · ${datos.alcance}`;
return clave;
}
function restaurarSesion(){
const g = leerLocal(CLAVE_SESION);
if (!g || !g.sesion || !g.sesion.token) return false;
if (Date.now() > venceToken(g.sesion.token)) { borrarLocal(); return false; }
correoActual = g.correo || '';
if (!aplicarSesion(g.sesion)) { const sin = sinAcceso(g.sesion); borrarLocal(); if (sin) avisar(MSG_SIN_ACCESO, 'error'); return false; }
const v = leerLocal(CLAVE_VISTA) || {};
vista = RUTA[v.vista] && v.vista !== 'login' ? v.vista : ROLES[rol].ve[0];
muniActual = v.muniActual || null;
daneActual = v.daneActual || null;
universoSel = v.universoSel || 'todas';
if ((vista === 'ficha' || vista === 'registrar') && !daneActual) vista = ROLES[rol].ve[0];
if (vista === 'muni' && !muniActual) vista = ROLES[rol].ve[0];
return true;
}
;
function avisar(texto, tipo){
const cont = document.getElementById('avisos');
const el = document.createElement('div');
el.className = 'aviso ' + (tipo || 'info');
el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
el.innerHTML = `<span class="aviso-tx"></span><button type="button" class="aviso-x" aria-label="Cerrar aviso">×</button>`;
el.querySelector('.aviso-tx').textContent = texto;
const cerrar = () => { el.classList.add('sale'); setTimeout(() => el.remove(), 220); };
el.querySelector('.aviso-x').addEventListener('click', cerrar);
cont.appendChild(el);
if (tipo !== 'error') setTimeout(cerrar, 4500);
}
function mostrarDialogo({ titulo, html, botones }){
return new Promise(resolver => {
const fondo = document.getElementById('dlg');
const previo = document.activeElement;
document.getElementById('dlg-tit').textContent = titulo;
document.getElementById('dlg-cuerpo').innerHTML = html || '';
const acc = document.getElementById('dlg-acc');
acc.innerHTML = '';
const terminar = valor => {
fondo.classList.add('oculto');
document.removeEventListener('keydown', teclas);
fondo.onclick = null;
if (previo && previo.focus) previo.focus();
resolver(valor);
};
const teclas = e => {
if (e.key === 'Escape') { terminar(null); return; }
if (e.key !== 'Tab') return;
const enfocables = [...fondo.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')]
.filter(x => !x.disabled && x.offsetParent !== null);
if (!enfocables.length) return;
const primero = enfocables[0], ultimo = enfocables[enfocables.length - 1];
if (e.shiftKey && (document.activeElement === primero || !fondo.contains(document.activeElement))) { e.preventDefault(); ultimo.focus(); }
else if (!e.shiftKey && (document.activeElement === ultimo || !fondo.contains(document.activeElement))) { e.preventDefault(); primero.focus(); }
};
(botones || [{ texto: 'Entendido', valor: true }]).forEach(b => {
const el = document.createElement('button');
el.type = 'button';
el.className = 'b ' + (b.clase || '');
el.textContent = b.texto;
el.addEventListener('click', () => terminar(b.valor));
acc.appendChild(el);
});
fondo.onclick = e => { if (e.target === fondo) terminar(null); };
document.addEventListener('keydown', teclas);
fondo.classList.remove('oculto');
const principal = acc.lastElementChild;
if (principal) principal.focus();
});
}
async function confirmar({ titulo, html, aceptar, peligro }){
const v = await mostrarDialogo({ titulo, html, botones: [
{ texto: 'Cancelar', valor: false, clase: 'sec' },
{ texto: aceptar || 'Aceptar', valor: true, clase: peligro ? 'peligro' : '' },
] });
return v === true;
}
const OCUPAR_AVISO_MS = 12 * 1000;
function ocupar(btn, texto){
if (!btn) return () => {};
const antes = btn.innerHTML;
btn.disabled = true;
btn.classList.add('cargando');
btn.textContent = texto;
const lento = setTimeout(() => avisar('El servidor está tardando más de lo normal. No cierre ni recargue la página: la solicitud sigue en curso.', 'info'), OCUPAR_AVISO_MS);
return () => { clearTimeout(lento); btn.disabled = false; btn.classList.remove('cargando'); btn.innerHTML = antes; };
}
;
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
;
const CONF_SI = 'Sí', CONF_NO = 'No';
const CONF_QUIEN = ['Alcaldía', 'IE con recursos de gratuidad', 'Ministerio de Educación (MEN)', 'FFIE', 'UNGRD',
'Póliza / aseguradora', 'Donante', 'Cofinanciación (varias entidades)', 'Cooperación / sector privado'];
const CONF_QUIEN_CON_NOMBRE = ['Donante', 'Cofinanciación (varias entidades)', 'Cooperación / sector privado'];
const CONF_ESTADOS_OBRA = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
const CONF_NOMBRE_MAX = 200;
const CERT_MAX_BYTES = 10 * 1024 * 1024;
const NIVEL_OFICIO = { 1: '1. Colapso total o parcial (PRIORITARIO)', 2: '2. Riesgo inminente de colapso (PRIORITARIO)',
3: '3. Afectaciones estructurales o funcionales parciales', 4: '4. Afectaciones menores', 5: '5. Sin afectación',
7: '7. Sin revisar' };
const nivelTexto = s => NIVEL_OFICIO[tipoNum(s)] || s.tipo_censo || 'Sin clasificar en el censo';
const nivelHtml = s => { const t = tipoNum(s); return (t === 1 || t === 2 ? tipoChipNum(t) + ' ' : '') + esc(nivelTexto(s)); };
const ESTADO_CONF = {
SIN_EMPEZAR: ['e-pend c-sin', 'Sin empezar'],
EN_DILIGENCIAMIENTO: ['e-rad c-res', 'En diligenciamiento'],
POR_GENERAR: ['e-rad c-pdf', 'Falta generar la certificación'],
GENERADA: ['e-ver c-pdf', 'Falta cargar la certificación firmada'],
CARGADA: ['e-apr c-car', 'Certificación cargada'],
DESACTUALIZADA: ['e-err c-des', 'Certificación desactualizada'],
};
const CONF_ETAPAS = [
{ p: 'sin', titulo: 'Sin empezar', desc: 'Ninguna sede respondida', estados: ['SIN_EMPEZAR'] },
{ p: 'res', titulo: 'Respondiendo', desc: 'Tienen sedes por responder', estados: ['EN_DILIGENCIAMIENTO'] },
{ p: 'pdf', titulo: 'Falta firmar y cargar', desc: 'Respondieron todas sus sedes', estados: ['DESACTUALIZADA', 'GENERADA', 'POR_GENERAR'] },
{ p: 'car', titulo: 'Certificación cargada', desc: 'Firmada y en el sistema', estados: ['CARGADA'] } ];
const CONF_ETAPA_DE = {};
CONF_ETAPAS.forEach(e => e.estados.forEach(s => { CONF_ETAPA_DE[s] = e.p; }));
const colorConf = estado => estado === 'DESACTUALIZADA' ? 'des' : (CONF_ETAPA_DE[estado] || 'sin');
let CONF = null;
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
const tamanoTexto = b => { b = Number(b) || 0; return b >= 1048576 ? `${formatNum(b / 1048576, 1)} MB` : `${formatNum(Math.max(1, Math.round(b / 1024)), 0)} KB`; };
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
;
const TITULO_VISTA = { inicio: 'Inicio', tablero: 'Tablero', verif: 'Verificación técnica', cargas: 'Cargas', lotes: 'Lotes',
hallazgos: 'Hallazgos', usuarios: 'Usuarios y roles', registrar: 'Registrar presupuesto', ficha: 'Ficha de sede',
tablero3d: 'Tablero', plan: 'Tabla del plan', corte2: 'Certificación', avance2: 'Avance por municipio', cortes: 'Cortes', historia: 'Historia de la reconstrucción', clave: 'Cambiar contraseña',
autoriza: 'Autorización de sedes', donantes: 'Donantes', adopte: 'Adopte una sede', llamadas: 'Lista de llamadas', cifras: 'Cifras para oficios',
bitacora: 'Bitácora', resumen: 'Resumen de los lunes' };
const CONTEXTO_VISTA = {
verif: 'Presupuestos radicados de todo el departamento, esperando o con concepto.',
cargas: 'Suba el resultado del lector de Excel de una alcaldía y confirme qué se vuelca.',
lotes: 'Grupos de sedes para organizar el seguimiento por fases.',
hallazgos: 'Inconsistencias detectadas al radicar o cargar; se resuelven confirmando el dato real.',
usuarios: 'Quién entra al sistema y con qué alcance.',
};
function pintarSelectorUniverso(){
const sel = document.getElementById('cab-lote');
const todas = SEDES ? SEDES.length : 0, dano = SEDES ? SEDES.filter(conDano).length : 0;
let html = `<option value="todas">Todas las sedes (${todas})</option>` +
`<option value="dano">Con daño reportado, tipos 1 a 4 (${dano})</option>`;
if (ROLES[rol].interno && LOTES.length){
const n = id => sedesDeLote(id).length;
const act = LOTES.filter(l => l.activo), cer = LOTES.filter(l => !l.activo);
if (act.length) html += `<optgroup label="Lotes activos">${act.map(l => `<option value="${esc(l.id_lote)}">${esc(l.nombre)} (${n(l.id_lote)})</option>`).join('')}</optgroup>`;
if (cer.length) html += `<optgroup label="Lotes cerrados">${cer.map(l => `<option value="${esc(l.id_lote)}">${esc(l.nombre)} (${n(l.id_lote)})</option>`).join('')}</optgroup>`;
}
sel.innerHTML = html;
if (![...sel.options].some(o => o.value === universoSel)) universoSel = 'todas';
sel.value = universoSel;
}
function pintarCabecera(){
const R = ROLES[rol];
const conSedes = ['tablero', 'sedes', 'muni'].includes(vista);
let titulo = TITULO_VISTA[vista] || '';
let contexto = CONTEXTO_VISTA[vista] || '';
if (vista === 'sedes') titulo = R.interno ? 'Sedes' : 'Mis sedes';
if (vista === 'autoriza' && rol === 'alcalde') titulo = 'Soportes y autorización';
if (vista === 'muni') titulo = muniActual || 'Municipio';
if (vista === 'inicio'){
const nombre = (R.nom || '').trim().split(/\s+/)[0] || '';
titulo = nombre ? `Hola, ${nombre.charAt(0)}${nombre.slice(1).toLowerCase()}` : 'Inicio';
contexto = !SEDES ? 'Consultando el servidor…' : `${R.rot} · datos de ${hace(sedesCargadasEn ? new Date(sedesCargadasEn) : null)}`;
}
if (vista === 'inicio' && rol === 'alcalde') contexto = `Alcaldía de ${(sesion && sesion.alcance) || ''} · ${ocultarPlazo() ? 'segundo corte de la certificación' : 'certificación abierta hasta el 30 de diciembre de 2026, 11:59 p. m.'}`;
const s = (vista === 'ficha' || vista === 'registrar') && SEDES && SEDES.find(x => String(x.dane_sede) === String(daneActual));
if (s) contexto = `${s.municipio} · DANE ${s.dane_sede}`;
if (conSedes){
contexto = !SEDES ? 'Consultando el servidor…'
: `${universo().length} sede${universo().length === 1 ? '' : 's'} · datos de ${hace(sedesCargadasEn ? new Date(sedesCargadasEn) : null)}`;
}
const errSedes = typeof sedesErrorTx !== 'undefined' ? sedesErrorTx : '';
if (errSedes && (conSedes || vista === 'inicio'))
contexto = !sedesCargadasEn
? `No se pudo consultar el servidor (${errSedes}). Se vuelve a intentar en un minuto, o use «Actualizar».`
: `${contexto} · no se pudo actualizar; se vuelve a intentar en un minuto`;
document.getElementById('cab-titulo').textContent = titulo;
document.title = (vista === 'inicio' ? 'Inicio' : titulo || '') + (titulo ? ' — ' : '') + 'Reconstrucción de sedes';
document.getElementById('cab-contexto').textContent = contexto;
document.getElementById('cab-lote-caja').classList.toggle('oculto', !conSedes);
if (conSedes) pintarSelectorUniverso();
document.getElementById('cab-exportar').classList.toggle('oculto', !((conSedes && SEDES) || (vista === 'verif' && VERIF && VERIF.length)));
document.getElementById('cab-actualizar').classList.toggle('oculto',
!(conSedes || ['inicio', 'verif', 'hallazgos', 'usuarios', 'lotes', 'ficha'].includes(vista)));
}
async function actualizarVista(){
const soltar = ocupar(document.getElementById('cab-actualizar'), 'Actualizando…');
try {
if (vista === 'verif') await cargarBandejaVerificacion();
else if (vista === 'hallazgos') await cargarHallazgos();
else if (vista === 'usuarios') await cargarUsuarios();
else {
if (vista === 'inicio') hallazgosLeidosEn = 0;
olvidarFicha();
sedesSucias = true; await cargarSedes(); pintar();
}
} finally { soltar(); }
}
;
(function () {
"use strict";
let OJOS, BOCAS, CARAS, COPI_NAV, COPI_REDUCE;
function c3Dibujo() { const d = window.COPI_DIBUJO; OJOS = d.OJOS; BOCAS = d.BOCAS; CARAS = d.CARAS; COPI_NAV = d.NAVIDAD; COPI_REDUCE = d.reduce(); }
const C3_ON=(()=>{try{return new URLSearchParams(location.search).get("copi-3d")!=="0"}catch(e){return true}})();
const C3={T:null,modelo:null,ren:null,cargando:null,fallo:!C3_ON,insts:new Set(),raf:0,ult:0,AW:320,AH:405};
const C3_REST_YAW=-.22,C3_ELEVA=.072;
let C3_OPS=null;
function c3Ops(){if(C3_OPS)return C3_OPS;const p=s=>[...new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`,"image/svg+xml").documentElement.children];
C3_OPS={o:{},b:{}};for(const k in OJOS)C3_OPS.o[k]=p(OJOS[k]);for(const k in BOCAS)C3_OPS.b[k]=p(BOCAS[k]);return C3_OPS}
function c3Pieza(ctx,e,cerrar){const g=n=>parseFloat(e.getAttribute(n)),f=e.getAttribute("fill"),st=e.getAttribute("stroke");ctx.beginPath();
if(e.tagName==="circle"){if(cerrar&&!st){ctx.strokeStyle=f;ctx.lineWidth=3.2;ctx.lineCap="round";ctx.moveTo(g("cx")-g("r"),g("cy"));ctx.lineTo(g("cx")+g("r"),g("cy"));ctx.stroke()}
else{ctx.arc(g("cx"),g("cy"),g("r"),0,7);ctx.fillStyle=f;ctx.fill()}}
else if(e.tagName==="ellipse"){ctx.ellipse(g("cx"),g("cy"),g("rx"),g("ry"),0,0,7);ctx.fillStyle=f;ctx.fill()}
else if(e.tagName==="path"){const p=new Path2D(e.getAttribute("d"));if(f&&f!=="none"){ctx.fillStyle=f;ctx.fill(p)}
if(st){ctx.strokeStyle=st;ctx.lineWidth=g("stroke-width")||3;ctx.lineCap="round";ctx.stroke(p)}}}
function c3Falla(){C3.fallo=true;cancelAnimationFrame(C3.raf);C3.raf=0;for(const I of [...C3.insts])I.baja()}
function c3Cargar(){
if(C3.cargando)return C3.cargando;
return C3.cargando=(async()=>{
await cargarAdorno();
const T=await import(new URL("vendor/three/three.module.min.js",document.baseURI).href);
const {GLTFLoader}=await import(new URL("vendor/three/GLTFLoader.js",document.baseURI).href);
const gltf=await new GLTFLoader().loadAsync("./copi3d/copi.glb");
const ren=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
ren.setPixelRatio(1);ren.setSize(C3.AW,C3.AH,false);ren.setClearColor(0x000000,0);
ren.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();c3Falla()});
C3.T=T;C3.modelo=gltf.scene;C3.ren=ren;
})().catch(e=>{C3.fallo=true;throw e})}
function c3Adjuntar(c){
c3Dibujo();
if(C3.fallo||!window.IntersectionObserver)return;
const io=new IntersectionObserver(es=>{const v=es.some(x=>x.isIntersecting);
if(c.t3){c.t3.vis=v;if(v)c3Despierta();return}
if(v&&!c.cargando3){c.cargando3=true;c3Cargar().then(()=>{if(!C3.fallo&&c.btn.isConnected&&!c.t3){c3Montar(c);io.disconnect();c3Despierta();
const o=new IntersectionObserver(es2=>{if(c.t3){c.t3.vis=es2.some(x=>x.isIntersecting);if(c.t3.vis)c3Despierta()}});o.observe(c.btn);c.t3.io=o}}).catch(()=>{})}});
io.observe(c.btn)}
function c3Despierta(){if(!C3.raf&&!document.hidden&&!C3.fallo)C3.raf=requestAnimationFrame(c3Loop)}
function c3Loop(ms){C3.raf=0;if(document.hidden||C3.fallo)return;const t=ms/1000;let alguna=false;
if(t-C3.ult<.028){C3.raf=requestAnimationFrame(c3Loop);return}
for(const I of [...C3.insts]){if(!I.cv.isConnected){I.baja();continue}if(!I.vis)continue;alguna=true;const dt=Math.min(.05,t-(I.t||t));I.t=t;I.tick(t,dt);if(!COPI_REDUCE||I.sucia){I.pintar();I.sucia=false}}
C3.ult=t;if(alguna&&(!COPI_REDUCE||[...C3.insts].some(I=>I.sucia)))C3.raf=requestAnimationFrame(c3Loop)}
document.addEventListener("visibilitychange",()=>{if(!document.hidden){C3.insts.forEach(I=>I.t=0);c3Despierta()}});
function c3Montar(c){
const T=C3.T,btn=c.btn,AW=C3.AW,AH=C3.AH;
const cv=document.createElement("canvas");cv.className="copi3d";cv.setAttribute("aria-hidden","true");btn.appendChild(cv);btn.classList.add("c3");
const ctx=cv.getContext("2d");
const tam=()=>{const pr=Math.min(window.devicePixelRatio||1,2),w=Math.max(48,Math.min(AW,Math.round((btn.clientWidth||60)*pr)));
if(cv.width!==w){cv.width=w;cv.height=Math.round(w*AH/AW);I.sucia=true}};
const raiz=C3.modelo.clone(true),esc=new T.Scene(),cam=new T.PerspectiveCamera(24,AW/AH,.1,20);
cam.position.set(0,.48,2.84);cam.lookAt(0,.48,0);
esc.add(new T.HemisphereLight(0xffffff,0x9fb4a8,1.7));
const sol=new T.DirectionalLight(0xffffff,2.1);sol.position.set(-1.2,1.8,2.4);esc.add(sol);
const rel=new T.DirectionalLight(0xeaf4ee,.7);rel.position.set(1.8,.6,1.2);esc.add(rel);
esc.add(raiz);
const N=n=>raiz.getObjectByName(n);
const nodo={raiz:N("raiz"),cuerpo:N("cuerpo"),antena:N("antena"),L:N("brazoL"),R:N("brazoR"),gorro:N("nav_gorro"),estrella:N("nav_estrella"),luces:N("nav_luces"),tallo:N("nav_tallo"),pant:N("Pantalla")};
const ants={};["reposo","pregunta","aviso","piensa","explica","celebra"].forEach(k=>ants[k]=N("ant_"+k));
const focos=[];for(let i=0;i<7;i++){const n=N("luz"+i);n&&n.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.emissive.copy(o.material.color);focos.push(o.material)}})}
raiz.traverse(o=>{if(o.isMesh&&o!==nodo.pant&&!focos.includes(o.material))o.material=o.material.clone()});
const FW=376,FH=248,fc=document.createElement("canvas");fc.width=FW;fc.height=FH;const fx=fc.getContext("2d");
const tex=new T.CanvasTexture(fc);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
nodo.pant.material=new T.MeshBasicMaterial({map:tex,toneMapped:false});
const nav=COPI_NAV;
[nodo.gorro,nodo.luces,nodo.tallo].forEach(n=>n&&(n.visible=nav));
if(nav)nodo.antena.position.y+=C3_ELEVA;
const I={c,cv,vis:false,t:0,sucia:true,io:null,
cara_:c.est.cara,mx:0,my:0,gx:0,gy:0,parp:0,boca:null,hab:null,anim_:null,sen:null,conf:null,
v:{L:.1,R:-.1,yaw:C3_REST_YAW,pit:0},base:{antY:nodo.antena.position.y}};
const base=nodo.raiz.position.clone();
const pintaCara=()=>{const [o,b]=CARAS[I.cara_]||CARAS.alegria,O=c3Ops();
fx.setTransform(1,0,0,1,0,0);fx.fillStyle="#1F2A25";fx.fillRect(0,0,FW,FH);
fx.setTransform(FW/62,0,0,FH/40,-29*FW/62,-56*FH/40);
fx.globalAlpha=.8;fx.fillStyle="#D9ECE1";fx.beginPath();fx.roundRect(35,81,7,3,1.5);fx.roundRect(78,81,7,3,1.5);fx.fill();fx.globalAlpha=1;
fx.translate(I.gx*3.2,I.gy*2.4);
O.o[o].forEach(e=>c3Pieza(fx,e,I.parp>0));O.b[I.boca||b].forEach(e=>c3Pieza(fx,e,false));
tex.needsUpdate=true;I.sucia=true;c3Despierta()};
I.cara=n=>{I.cara_=n;pintaCara()};
I.antena=n=>{const e=nav&&n==="reposo";for(const k in ants)ants[k]&&(ants[k].visible=k===n&&!e);if(nodo.estrella)nodo.estrella.visible=e;I.sucia=true};
I.anim=n=>{if(COPI_REDUCE)return;I.anim_={n,t0:I.t||performance.now()/1000,d:{saluda:1.5,salta:.7,celebra:1.7,niega:.6}[n]||1};if(n==="celebra")I.confeti();c3Despierta()};
I.hablar=ms=>{if(COPI_REDUCE)return;I.hab={fin:(I.t||performance.now()/1000)+ms/1000,sig:0,k:0};c3Despierta()};
I.mirar=(dx,dy)=>{if(I.sen)return;I.mx=dx;I.my=dy;c3Despierta()};
I.parpadear=()=>{if(COPI_REDUCE)return;I.parp=.17;pintaCara();c3Despierta()};
I.senalar=el=>{if(!el){I.sen=null;I.mx=I.my=0;c3Despierta();return}
const a=btn.getBoundingClientRect(),r=el.getBoundingClientRect();if(!a.width)return;
let dx=r.left+r.width/2-(a.left+a.width/2),dy=-(r.top+r.height/2-(a.top+a.height*.45));const d=Math.hypot(dx,dy)||1;
I.sen={dx:dx/d,dy:dy/d,f:Math.min(1,d/260)};c3Despierta();if(COPI_REDUCE){I.pose(0,.016,true);I.sucia=true}};
I.confeti=()=>{if(COPI_REDUCE||I.conf)return;const n=38,pos=new Float32Array(n*3),vel=[],col=new Float32Array(n*3),cs=["#F2B705","#1E6B45","#5AB0E8","#E5383B","#FFFFFF"].map(h=>new T.Color(h));
for(let i=0;i<n;i++){pos.set([(Math.random()-.5)*.2,.78,.15],i*3);vel.push([(Math.random()-.5)*1.5,.9+Math.random()*1.4,(Math.random()-.2)*.8]);const k=cs[i%5];col.set([k.r,k.g,k.b],i*3)}
const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setAttribute("color",new T.BufferAttribute(col,3));
const m=new T.PointsMaterial({size:Math.max(5,5*AW/cv.width*(Math.min(window.devicePixelRatio||1,2))*.8),sizeAttenuation:false,vertexColors:true,transparent:true}),p=new T.Points(g,m);p.frustumCulled=false;esc.add(p);
I.conf={p,pos,vel,t0:I.t||performance.now()/1000}};
I.pose=(t=0,dt=.016,fijo=false)=>{
const R=COPI_REDUCE,V=I.v,k=fijo?1:1-Math.exp(-dt*13),ks=fijo?1:1-Math.exp(-dt*7);
let tL=.12+(R?0:Math.sin(t*1.9)*.035),tR=-.12-(R?0:Math.sin(t*1.9+1)*.035),yaw=C3_REST_YAW,pit=0,sal=0,gx=I.mx,gy=I.my;
const s=I.sen;
if(s){const f=Math.atan2(s.dx,-s.dy);if(s.dx>=0)tL=Math.max(.2,Math.min(3.05,f));else tR=Math.min(-.2,Math.max(-3.05,f));
yaw=C3_REST_YAW*.3+Math.max(-.75,Math.min(.75,s.dx*.9*Math.max(.55,s.f)));pit=Math.max(-.3,Math.min(.3,-s.dy*.32));gx=s.dx;gy=-s.dy}
else{yaw+=I.mx*.38;pit+=I.my*.2}
const a=I.anim_;
if(a&&!R){const q=(t-a.t0)/a.d;if(q>=1)I.anim_=null;else{const env=q<.12?q/.12:q>.88?(1-q)/.12:1,w=(t-a.t0)*13;
if(a.n==="saluda"){tL=Math.max(tL,env*(2.45+.32*Math.sin(w)));yaw+=.1*env}
else if(a.n==="salta")sal=.085*Math.sin(q*Math.PI);
else if(a.n==="celebra"){tL=Math.max(tL,env*(2.7+.3*Math.sin(w)));tR=Math.min(tR,-env*(2.7+.3*Math.sin(w+1.5)));sal=.075*Math.abs(Math.sin(q*Math.PI*3))}
else if(a.n==="niega")yaw+=.34*Math.sin(q*Math.PI*4)*(1-q)}}
V.L+=(tL-V.L)*k;V.R+=(tR-V.R)*k;V.yaw+=(yaw-V.yaw)*ks;V.pit+=(pit-V.pit)*ks;
nodo.L.rotation.z=V.L;nodo.R.rotation.z=V.R;nodo.cuerpo.rotation.y=V.yaw;nodo.cuerpo.rotation.x=V.pit;
nodo.raiz.position.y=base.y+sal+(R?0:Math.sin(t*1.7)*.011);
nodo.cuerpo.scale.y=1+(R?0:Math.sin(t*2.2)*.008);
nodo.antena.rotation.z=R?0:Math.sin(t*2.1)*.07;nodo.antena.rotation.x=R?0:Math.sin(t*1.6+.7)*.04;
const qx=Math.round(gx*4)/4,qy=Math.round(gy*4)/4;let cambia=false;
if(qx!==I.gx||qy!==I.gy){I.gx=qx;I.gy=qy;cambia=true}
if(I.parp>0){I.parp-=dt;if(I.parp<=0){I.parp=0;cambia=true}}
const h=I.hab;if(h){if(t>h.fin){I.hab=null;I.boca=null;cambia=true}else if(t>=h.sig){h.sig=t+.115;I.boca=["abierta","cerrada","o","abierta","cerrada"][h.k++%5];cambia=true}}
if(cambia)pintaCara();
if(nav&&!R){const f=nodo.estrella;if(f){f.scale.setScalar(1+.13*Math.sin(t*3));f.rotation.z=.12*Math.sin(t*1.8)}
nodo.gorro.rotation.z=.035*Math.sin(t*2);focos.forEach((m,i)=>{m.emissiveIntensity=.12+.95*(.5+.5*Math.sin(t*4-i*1.25))})}
else if(nav)focos.forEach(m=>m.emissiveIntensity=.8);
const cf=I.conf;if(cf){const q=(t-cf.t0)/1.7;if(q>=1){esc.remove(cf.p);cf.p.geometry.dispose();cf.p.material.dispose();I.conf=null}
else{for(let i=0;i<cf.vel.length;i++){const v=cf.vel[i];v[1]-=2.4*dt;cf.pos[i*3]+=v[0]*dt;cf.pos[i*3+1]+=v[1]*dt;cf.pos[i*3+2]+=v[2]*dt}
cf.p.geometry.attributes.position.needsUpdate=true;cf.p.material.opacity=1-Math.pow(q,3)}}};
I.tick=(t,dt)=>{tam();I.pose(t,dt)};
I.pintar=()=>{const R=C3.ren;R.render(esc,cam);ctx.clearRect(0,0,cv.width,cv.height);ctx.imageSmoothingQuality="high";ctx.drawImage(R.domElement,0,0,AW,AH,0,0,cv.width,cv.height)};
I.baja=()=>{C3.insts.delete(I);I.io&&I.io.disconnect();cv.remove();btn.classList.remove("c3");if(c.t3===I)c.t3=null;tex.dispose();
raiz.traverse(o=>{if(o.isMesh&&o.material)o.material.dispose()})};
C3.insts.add(I);c.t3=I;tam();I.antena(c.est.antena);pintaCara();I.pose(0,.016,true);
if(c._sen)I.senalar(c._sen);
return I}
window.copi3dAdjuntar = c3Adjuntar;
})();
;
(function () {
"use strict";
const AM = "#F2B705";
const OJOS = {
alegres: `<path d="M45 73q5-6 10 0M65 73q5-6 10 0" stroke="${AM}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
abiertos: `<circle cx="50" cy="72" r="3.6" fill="${AM}"/><circle cx="70" cy="72" r="3.6" fill="${AM}"/>`,
duda: `<circle cx="50" cy="73" r="3.4" fill="${AM}"/><circle cx="70" cy="73" r="3.4" fill="${AM}"/><path d="M45 65l9-2" stroke="${AM}" stroke-width="2.6" stroke-linecap="round"/>`,
preocupado: `<circle cx="50" cy="74" r="3.2" fill="${AM}"/><circle cx="70" cy="74" r="3.2" fill="${AM}"/><path d="M44 69l8-3M76 69l-8-3" stroke="${AM}" stroke-width="2.4" stroke-linecap="round"/>`,
cerrados: `<path d="M45 71q5 5 10 0M65 71q5 5 10 0" stroke="${AM}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
guino: `<path d="M45 73q5-6 10 0" stroke="${AM}" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M65 72h10" stroke="${AM}" stroke-width="3.2" stroke-linecap="round"/>`,
grandes: `<circle cx="50" cy="71" r="4.4" fill="${AM}"/><circle cx="70" cy="71" r="4.4" fill="${AM}"/>`,
arriba: `<circle cx="53" cy="69" r="3.4" fill="${AM}"/><circle cx="73" cy="69" r="3.4" fill="${AM}"/>`};
const BOCAS = {
sonrisa: `<path d="M52 80q8 8 16 0z" fill="${AM}"/>`,
linea: `<path d="M55 83h10" stroke="${AM}" stroke-width="3" stroke-linecap="round"/>`,
o: `<ellipse cx="60" cy="84" rx="3.2" ry="3.8" fill="${AM}"/>`,
abierta: `<ellipse cx="60" cy="83" rx="5.2" ry="4.2" fill="${AM}"/>`,
cerrada: `<path d="M54 83q6 3 12 0" stroke="${AM}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
triste: `<path d="M54 86q6-5 12 0" stroke="${AM}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
piensa: `<path d="M55 84q5-3 10 0" stroke="${AM}" stroke-width="3" fill="none" stroke-linecap="round"/>`};
const CARAS = {alegria: ["alegres", "sonrisa"], neutral: ["abiertos", "linea"], guino: ["guino", "sonrisa"], sorpresa: ["grandes", "o"], pensando: ["arriba", "piensa"], duda: ["duda", "o"], preocupado: ["preocupado", "triste"], nomira: ["cerrados", "cerrada"]};
const ANTENA = {
reposo: `<circle cx="60" cy="14" r="8" fill="${AM}"/>`,
pregunta: `<text x="60" y="24" text-anchor="middle" font-size="26" font-weight="800" font-family="Public Sans,system-ui,sans-serif" fill="${AM}">?</text>`,
aviso: `<text x="60" y="24" text-anchor="middle" font-size="26" font-weight="800" font-family="Public Sans,system-ui,sans-serif" fill="${AM}">!</text>`,
explica: `<circle cx="60" cy="12" r="7.5" fill="${AM}"/><rect x="56.5" y="18" width="7" height="5" rx="1.5" fill="#D9ECE1"/>`,
piensa: `<path d="M60 14a2 2 0 1 1 2.5 2 4.5 4.5 0 1 1-6.5-4.8 7 7 0 1 1 10.5 7.5" fill="none" stroke="${AM}" stroke-width="2.6" stroke-linecap="round"/>`,
celebra: `<path d="M60 23l-8.5-8.5a5.2 5.2 0 0 1 8.5-6 5.2 5.2 0 0 1 8.5 6z" fill="${AM}"/>`};
const COPI_NAVIDAD = (() => {
try { const q = new URLSearchParams(location.search).get("copi-navidad"); if (q === "1" || q === "0") return q === "1"; } catch (e) { }
const d = new Date(), m = d.getMonth();
return m === 11 || (m === 0 && d.getDate() <= 6);
})();
if (COPI_NAVIDAD) ANTENA.reposo = `<path class="estrella" d="M60 5l2.2 5.9 6.4.3-5 4 1.7 6.1L60 17.8l-5.3 3.5 1.7-6.1-5-4 6.4-.3z" fill="${AM}" stroke="${AM}" stroke-width="1.4" stroke-linejoin="round"/>`;
const COPI_GORRO = `<g class="gorro"><path d="M30 40C31 24 44 12 62 10c16-2 29 4 35 17l-6 4c-3-5-7-8-12-8 4 5 8 11 10 17z" fill="#C62828"/>
    <path d="M40 38c2-12 10-20 22-23" stroke="#E35252" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    <rect x="23" y="35" width="74" height="12" rx="6" fill="#FFFFFF" stroke="#D5DDD8" stroke-width=".8"/>
    <circle class="pompon" cx="95" cy="31" r="7" fill="#FFFFFF" stroke="#D5DDD8" stroke-width=".8"/></g>`;
const COPI_LUCES = `<g class="luces"><path d="M24 108q36 16 72 0" stroke="#0F3D27" stroke-width="1.6" fill="none"/>`
+ [[31, 111, "#E5383B"], [46, 115, AM], [60, 116, "#5AB0E8"], [74, 115, "#FFFFFF"], [89, 111, "#E5383B"]]
.map(([x, y, col], i) => `<rect x="${x - 1.6}" y="${y - .5}" width="3.2" height="2.4" rx=".6" fill="#C9D2CD"/><ellipse class="foco" style="animation-delay:${(i * -.32).toFixed(2)}s" cx="${x}" cy="${y + 4.4}" rx="2.9" ry="3.6" fill="${col}"/>`).join("")
+ `</g>`;
const COPI_ESTILOS_NAV = `
@media (prefers-reduced-motion:no-preference){
  svg.copi-nav .gorro{animation:copi-gorro 3s ease-in-out infinite;transform-origin:60px 44px}
  svg.copi-nav .pompon{animation:copi-pompon 1.5s ease-in-out infinite;transform-origin:95px 31px}
  svg.copi-nav .foco{animation:copi-foco 1.6s ease-in-out infinite}
  svg.copi-nav .estrella{animation:copi-brilla 2.2s ease-in-out infinite;transform-origin:60px 14px}
}
@keyframes copi-gorro{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(3deg)}}
@keyframes copi-pompon{0%,100%{transform:translateY(0)}50%{transform:translateY(2.5px)}}
@keyframes copi-foco{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes copi-brilla{0%,100%{transform:scale(1)}50%{transform:scale(1.18) rotate(8deg)}}
.copi-copos{position:fixed;pointer-events:none;z-index:130}
.copi-copos i{position:absolute;top:0;font-style:normal;line-height:1;color:#5E9FCC;text-shadow:0 0 2px #fff;animation:copi-copo linear forwards}
@keyframes copi-copo{0%{transform:translate(0,-6px);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) rotate(200deg);opacity:0}}
@media print{.copi-copos{display:none!important}}`;
function copiNevar(el) {
if (!COPI_NAVIDAD || copiReduce() || !el || !el.isConnected) return;
const r = el.getBoundingClientRect(); if (!r.width) return;
const caja = document.createElement("div");
caja.className = "copi-copos"; caja.setAttribute("aria-hidden", "true");
const w = Math.max(r.width * 1.8, 70);
Object.assign(caja.style, {left: (r.left + r.width / 2 - w / 2) + "px", top: (r.top - 14) + "px", width: w + "px", height: "1px"});
let html = "";
for (let i = 0; i < 10; i++) {
html += `<i style="left:${(Math.random() * 92).toFixed(1)}%;font-size:${(8 + Math.random() * 6).toFixed(0)}px;`
+ `animation-delay:${(Math.random() * .8).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.2).toFixed(2)}s;`
+ `--dx:${Math.round(Math.random() * 24 - 12)}px;--dy:${Math.round(r.height + 10 + Math.random() * 30)}px">❄</i>`;
}
caja.innerHTML = html;
document.body.appendChild(caja);
setTimeout(() => caja.remove(), 3600);
}
function copiDibujo(cara, antena) {
const [o, b] = CARAS[cara] || CARAS.alegria;
return `<svg viewBox="0 0 120 152" aria-hidden="true" focusable="false"${COPI_NAVIDAD ? ' class="copi-nav"' : ""}>
  <rect x="94" y="58" width="12" height="52" rx="5" fill="#1F5F8B"/>
  <g class="pie-i"><rect x="38" y="128" width="12" height="12" fill="#D9ECE1"/><rect x="31" y="137" width="25" height="11" rx="5.5" fill="#C9D2CD"/></g>
  <g class="pie-d"><rect x="70" y="128" width="12" height="12" fill="#D9ECE1"/><rect x="64" y="137" width="25" height="11" rx="5.5" fill="#C9D2CD"/></g>
  <g class="brazo-i"><rect x="5" y="78" width="12" height="32" rx="6" fill="#D9ECE1"/><circle cx="11" cy="112" r="7" fill="#C9D2CD"/></g>
  <g class="brazo-d"><rect x="103" y="78" width="12" height="32" rx="6" fill="#D9ECE1"/><circle cx="109" cy="112" r="7" fill="#C9D2CD"/></g>
  <rect x="16" y="42" width="88" height="90" rx="22" fill="#1E6B45"/>
  <path d="M20 126V64q0-18 18-20M100 126V64q0-18-18-20" stroke="${AM}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <rect x="29" y="56" width="62" height="40" rx="11" fill="#1F2A25"/>
  <rect x="35" y="81" width="7" height="3" rx="1.5" fill="#D9ECE1" opacity=".8"/><rect x="78" y="81" width="7" height="3" rx="1.5" fill="#D9ECE1" opacity=".8"/>
  <g class="mira"><g class="ojos">${OJOS[o]}</g><g class="boca">${BOCAS[b]}</g></g>${COPI_NAVIDAD ? COPI_LUCES + COPI_GORRO : ""}
  <g class="ant"><rect x="58" y="22" width="4" height="20" fill="${AM}"/><rect x="54.5" y="36" width="11" height="6" rx="2" fill="#D9ECE1"/><g class="simbolo">${ANTENA[antena] || ANTENA.reposo}</g></g></svg>`;
}
const copiReduce = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const CLAVE = "rs-copi";
const copiLeer = () => { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } };
const copiGuardar = v => { try { localStorage.setItem(CLAVE, v); } catch (e) { } };
const copiOff = () => copiLeer() === "no";
const copiEsc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const COPIS = new Set();
const CAJAS = new Set();
let copiPantallaActual = "inicio";
let copiGloboT = 0;
function copiEstilos() {
if (document.getElementById("copi-estilos")) return;
const st = document.createElement("style");
st.id = "copi-estilos";
st.textContent = `
.copi-caja{position:relative;display:inline-flex;flex:none}
.copi-btn{background:none;border:0;padding:2px;cursor:pointer;border-radius:14px;flex:none;display:grid;place-items:center;min-width:44px;min-height:44px;color:inherit;font:inherit}
.copi-btn:hover{background:var(--suave,#D9ECE1)}
.copi-btn:focus-visible{outline:3px solid var(--foco,#1F5F8B);outline-offset:2px}
.copi-btn svg{width:34px;height:auto;display:block;overflow:visible}
.copi-btn .ojos{transform-box:fill-box;transform-origin:center}
.copi-btn .brazo-d{transform-origin:109px 80px}
.copi-btn .brazo-i{transform-origin:11px 80px}
.copi-btn.c3 svg{display:none}
.copi-btn canvas.copi3d{display:block;width:40px;height:auto;aspect-ratio:320/405;pointer-events:none}
.copi-figura{display:block;padding:0;cursor:default;min-width:0;min-height:0}
.copi-figura:hover{background:none}
.copi-figura svg,.copi-figura canvas.copi3d{width:100%}
.copi-q{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:18px;background:var(--suave,#D9ECE1);color:var(--accion-osc,#165537)}
@media (prefers-reduced-motion:no-preference){
  .copi-btn svg{animation:copi-flota 3.4s ease-in-out infinite}
  .copi-btn .ant{animation:copi-ant 2.4s ease-in-out infinite;transform-origin:60px 40px}
  .copi-btn.parpadea .ojos{animation:copi-parpadeo .17s ease-in-out}
  .copi-btn.a-saluda .brazo-d{animation:copi-saluda 1s ease-in-out}
  .copi-btn.a-salta svg{animation:copi-salta .7s cubic-bezier(.3,1.5,.5,1)}
  .copi-btn.a-celebra svg{animation:copi-salta .6s cubic-bezier(.3,1.5,.5,1) 2}
  .copi-btn.a-gira svg{animation:copi-gira .9s ease-in-out}
  .copi-btn .mira{transition:transform .12s ease-out}
}
@keyframes copi-flota{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes copi-ant{0%,100%{transform:rotate(0)}50%{transform:rotate(4deg)}}
@keyframes copi-parpadeo{50%{transform:scaleY(.08)}}
@keyframes copi-saluda{0%,100%{transform:rotate(0)}20%{transform:rotate(-150deg)}40%{transform:rotate(-120deg)}60%{transform:rotate(-150deg)}80%{transform:rotate(-120deg)}}
@keyframes copi-salta{0%,100%{transform:translateY(0)}40%{transform:translateY(-10px)}}
@keyframes copi-gira{0%{transform:rotate(0)}50%{transform:rotate(-12deg) scale(1.06)}100%{transform:rotate(0)}}
.copi-globo{position:absolute;top:calc(100% + 6px);right:0;z-index:76;width:max-content;max-width:min(270px,calc(100vw - 24px));background:#fff;color:var(--tinta,#1F2A25);
  border:1px solid var(--linea2,#C9D2CD);border-radius:14px 4px 14px 14px;padding:8px 12px;font:600 13.5px/1.4 var(--f-ui,system-ui,sans-serif);box-shadow:0 4px 14px rgba(15,61,39,.16)}
.copi-globo[hidden]{display:none}
.copi-panel{position:fixed;z-index:77;top:calc(var(--alto-cab,68px) + 4px);right:16px;width:min(350px,calc(100vw - 24px));max-height:calc(100vh - var(--alto-cab,68px) - 20px);overflow:auto;
  background:#fff;color:var(--tinta,#1F2A25);border:1px solid var(--linea2,#C9D2CD);border-radius:14px 4px 14px 14px;padding:12px 14px 10px;
  font:14px/1.5 var(--f-ui,system-ui,sans-serif);box-shadow:0 10px 30px rgba(15,61,39,.24);text-align:left}
.copi-panel[hidden]{display:none}
.copi-panel:focus{outline:none}
.copi-panel b.copi-tit{display:block;color:var(--accion-osc,#165537);font-size:15px;margin-bottom:2px}
.copi-panel .copi-op{display:block;width:100%;text-align:left;background:var(--suave2,#EAF4EE);border:0;border-radius:8px;padding:10px 12px;margin-top:6px;font:inherit;font-size:14px;
  font-weight:600;cursor:pointer;color:var(--accion-osc,#165537);min-height:44px}
.copi-panel .copi-op:hover{background:var(--suave,#D9ECE1)}
.copi-panel .copi-op:focus-visible,.copi-panel .copi-volver:focus-visible{outline:3px solid var(--foco,#1F5F8B);outline-offset:2px}
.copi-panel .copi-preg{display:flex;gap:6px;margin:6px 0 2px}
.copi-panel .copi-preg input{flex:1 1 auto;min-width:0;min-height:44px;padding:0 10px;border:1px solid var(--borde-campo,#6B7872);border-radius:8px;font:inherit;font-size:14px;color:var(--tinta,#1F2A25);background:#fff}
.copi-panel .copi-preg input:focus-visible{outline:3px solid var(--foco,#1F5F8B);outline-offset:2px}
.copi-panel .copi-preg button{flex:none;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:var(--accion,#1E6B45);color:var(--sobre-accion,#fff);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.copi-panel .copi-preg button:focus-visible{outline:3px solid var(--foco,#1F5F8B);outline-offset:2px}
.copi-panel .copi-sub{display:block;margin-top:8px;font-size:12.5px;font-weight:700;color:var(--tenue,#56635C)}
.copi-panel .copi-nota{font-size:12.5px;color:var(--tenue,#56635C)}
.copi-panel .copi-resp{margin:8px 0 0}
.copi-panel .copi-resp p{margin:0 0 8px}
.copi-panel .copi-resp ol,.copi-panel .copi-resp ul{margin:0 0 8px;padding-left:20px}
.copi-panel .copi-resp li{margin-bottom:4px}
.copi-panel .copi-pie{display:flex;justify-content:space-between;gap:10px;margin-top:10px;flex-wrap:wrap}
.copi-panel .copi-volver{background:none;border:0;padding:0 2px;min-height:44px;font:inherit;font-size:13.5px;color:var(--tenue,#56635C);cursor:pointer;text-decoration:underline}
@media (max-width:480px){.copi-panel{left:12px;right:12px;width:auto}}
body.sin-copi .copi-globo{display:none!important}
@media print{.copi-caja,.copi-panel{display:none!important}}${COPI_NAVIDAD ? COPI_ESTILOS_NAV : ""}`;
document.head.appendChild(st);
}
function copiActivar(btn, cara, antena) {
if (btn._c) return btn._c;
btn.innerHTML = copiDibujo(cara, antena);
const c = {
btn, prox: Date.now() + 1500 + Math.random() * 3000, hab: null, est: {cara, antena},
cara(n) { const [o, b] = CARAS[n] || CARAS.alegria; this.est.cara = n; btn.querySelector(".ojos").innerHTML = OJOS[o]; btn.querySelector(".boca").innerHTML = BOCAS[b]; if (this.t3) this.t3.cara(n); },
antena(n) { this.est.antena = n; btn.querySelector(".simbolo").innerHTML = ANTENA[n] || ANTENA.reposo; if (this.t3) this.t3.antena(n); },
senalar(el) { this._sen = el || null; if (this.t3) this.t3.senalar(el); },
anim(n) {
if (copiReduce() || !n) return;
if (this.t3) this.t3.anim(n);
btn.classList.remove("a-saluda", "a-salta", "a-celebra", "a-gira"); void btn.offsetWidth; btn.classList.add("a-" + n);
clearTimeout(this.tAnim); this.tAnim = setTimeout(() => btn.classList.remove("a-" + n), 1300);
if (n === "celebra") copiNevar(btn);
},
hablar(ms) {
if (copiReduce()) return;
if (this.t3) { this.t3.hablar(ms); return; }
clearInterval(this.hab);
const seq = ["abierta", "cerrada", "o", "abierta", "cerrada"], boca = btn.querySelector(".boca"); let k = 0; const fin = Date.now() + ms;
this.hab = setInterval(() => {
if (!btn.isConnected || Date.now() > fin) { clearInterval(this.hab); const b = btn.querySelector(".boca"); if (b) b.innerHTML = BOCAS[(CARAS[this.est.cara] || CARAS.alegria)[1]]; return; }
boca.innerHTML = BOCAS[seq[k++ % seq.length]];
}, 115);
}};
btn._c = c; COPIS.add(c);
if (typeof window.copi3dAdjuntar === "function") window.copi3dAdjuntar(c);
return c;
}
function copiQuitar(btn) {
if (btn._c) { COPIS.delete(btn._c); clearInterval(btn._c.hab); if (btn._c.t3) btn._c.t3.baja(); btn._c = null; }
btn.innerHTML = `<span class="copi-q" aria-hidden="true">?</span>`;
}
let copiMov = 0, copiListo = false;
function copiIniciar() {
if (copiListo) return; copiListo = true;
addEventListener("pointermove", e => {
if (copiReduce() || copiMov || !COPIS.size) return;
copiMov = requestAnimationFrame(() => {
copiMov = 0;
for (const c of COPIS) {
if (!c.btn.isConnected) { COPIS.delete(c); continue; }
const r = c.btn.getBoundingClientRect(); if (!r.width) continue;
const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .5), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
if (c.t3) { c.t3.mirar(dx / d * k, dy / d * k); continue; }
const m = c.btn.querySelector(".mira"); if (m) m.setAttribute("transform", `translate(${(dx / d * 3.2 * k).toFixed(2)} ${(dy / d * 2.4 * k).toFixed(2)})`);
}
});
}, {passive: true});
setInterval(() => {
if (copiReduce() || !COPIS.size) return;
const n = Date.now();
for (const c of COPIS) {
if (!c.btn.isConnected || !c.btn.offsetParent || n < c.prox) continue;
c.prox = n + 2500 + Math.random() * 4000; if (c.t3) { c.t3.parpadear(); continue; } c.btn.classList.add("parpadea"); setTimeout(() => c.btn.classList.remove("parpadea"), 190);
}
}, 400);
}
const COPI_PLAZO = "30 de diciembre de 2026, 11:59 p. m.";
const PASO = {
1: ["Paso 1: quién responde", `<p>Escriba su nombre, su cargo en el municipio, su teléfono y su correo. Quedan en la certificación. Al descargar el certificado se elige quién lo firma: el alcalde o la alcaldesa, o usted.</p>`],
2: ["Paso 2: las sedes",
`<p>Abra cada sede, compare lo registrado con la obra y elija una opción:</p><ul><li><b>«Sí, está bien»</b>: lo registrado queda igual y solo completa lo que falte.</li><li><b>«No, hay que corregir»</b>: diga qué no está bien y cambie los datos.</li><li><b>«Ya fue reconstruida»</b>: la obra queda como terminada; escriba quién aportó y las fechas.</li></ul><p><b>¿Tiene o tendrá intervención?</b> Marque «Sí» si la obra terminó, está en marcha o una entidad ya la tiene planificada, aunque no haya empezado: en ese caso, el estado es «Planeación».</p><p>Si marca «Sí», escriba qué entidades aportan, cuánto aporta cada una (si lo sabe) y las fechas.</p><p><b>¿Cambió el tipo de afectación?</b> Arriba solo se ve. Se actualiza al final de la sede, después de elegir una opción.</p><p>Puede guardar a medias y seguir después.</p>`],
3: ["Paso 3: los rectores", `<p>Revise el nombre, el celular y el correo de cada rector o rectora. Si algo cambió, corríjalo.</p>`],
4: ["Paso 4: los valores del municipio (opcional)", `<p>Si los conoce, escriba cuánto invirtió la alcaldía en la reconstrucción de las sedes y cuánto cuesta reconstruirlas en total. Puede dejarlos vacíos y seguir. Se guardan aparte y no se suman al valor de las obras.</p>`],
5: ["Paso 5: el certificado",
`<ol><li>Descargue el certificado en Word.</li><li>Copie su contenido al formato oficial de su alcaldía, con las tablas completas y el código de verificación.</li><li>Lo firma la persona que eligió al descargarlo.</li><li>Escanéelo y cárguelo en un solo PDF de hasta 10 MB.</li></ol><p>El Word tal como se descarga <b>no se firma</b>.</p>`]};
const COPI_AYUDAS = {
inicio: [
["¿Qué veo en el Inicio?", `<p>Lo más importante de un vistazo. Si es alcalde o alcaldesa, verá los dos cortes: el primero ya terminó y el segundo está en curso. Si es de la Secretaría, verá el mapa de Caldas con el avance de los municipios.</p>`],
["¿Hasta cuándo puedo certificar?", `<p>Cierra el <b>${COPI_PLAZO}</b>.</p>`],
["¿Cómo busco una sede?", `<p>Escriba el nombre o el código DANE (12 números) en el buscador de arriba. Al elegirla, se abre su ficha.</p>`]],
cortes: [
["¿Qué hay en Cortes?", `<p>Lo que respondió y firmó cada alcaldía. Arriba se elige entre tres partes: <b>Primer corte</b>, <b>Segundo corte</b> y <b>Qué cambió</b>, que compara los dos.</p>`],
["¿Cómo leo «Qué cambió»?", `<p>A la izquierda está cada etapa en el primer corte y a la derecha, en el segundo. Entre más ancha la cinta, más sedes. Las de color fuerte cambiaron de etapa. Solo se comparan las sedes que respondieron en los dos cortes.</p>`],
["¿Qué fue el primer corte?", `<p>Fue la certificación de los alcaldes, entre el 30 de septiembre y el 29 de octubre de 2026: cada alcaldía respondió por las sedes educativas de su municipio después del sismo del 10 de agosto. Participaron 26 alcaldías y 975 sedes. Ya terminó: sus respuestas son solo para consultar.</p>`],
["¿Cuáles eran las 4 preguntas?", `<ol><li>¿La sede tiene una intervención terminada o en proceso? Sí o No.</li><li>Si es Sí: ¿quién interviene?</li><li>Su nombre, cuando es un donante, una cofinanciación o una cooperación.</li><li>¿En qué estado está: planeación, contratación, ejecución o terminada?</li></ol>`],
["¿Puedo cambiar lo que respondí?", `<p>No aquí. Los cambios se hacen en el segundo corte, donde cada sede aparece ya llenada con estas respuestas.</p>`]],
historia: [
["¿Qué muestra la historia?", `<p>Los momentos de la reconstrucción, del sismo a hoy: el censo, los conceptos técnicos, el primer plan, los dos cortes de las alcaldías y las cuadrillas de la Gobernación.</p>`],
["¿De dónde salen las cifras?", `<p>Las que guarda el sistema se calculan cada vez que abre la pantalla. Las que vienen de otro documento (el primer plan de 13 sedes y las cuadrillas) dicen debajo de qué fuente salen.</p>`]],
corte2: [
["¿Cómo certifico mi municipio?", `<p>Son 5 pasos, todos en la misma pantalla:</p><ol><li>Decir quién responde.</li><li>Responder las sedes.</li><li>Confirmar los rectores.</li><li>Escribir los valores del municipio, si los conoce.</li><li>Descargar, firmar y cargar el certificado.</li></ol>`],
PASO[1], PASO[2], PASO[3], PASO[4], PASO[5],
["¿Qué es un donante privado?", `<p>Una empresa, fundación, gremio o persona que aporta a la obra y no es una entidad pública. Por ejemplo, el Comité de Cafeteros. Se registra una sola vez y en las demás sedes solo se elige.</p>`],
["¿Se pierde lo que ya escribí?", `<p>No. Lo que guarda queda registrado y lo encuentra al volver. Puede responder unas sedes hoy y las demás después.</p>`]],
tabla: [
["¿Cómo edito una celda?", `<ol><li>Haga doble clic en la celda, o muévase con las flechas y pulse <b>Enter</b> o <b>F2</b>.</li><li>Escriba o elija el valor de la lista y pulse Enter. Con <b>Esc</b> cancela.</li><li>Los cambios quedan marcados. Abajo aparece «N cambios sin guardar»: pulse <b>Guardar</b> o <b>Descartar</b>.</li></ol><p>También puede pegar desde Excel una columna de valores.</p>`],
["¿Qué significan los colores?", `<p>Cada grupo de columnas tiene su color en el encabezado: <b>Plan</b> en azul, <b>Recolección</b> en verde y <b>Rector</b> en ámbar. Las columnas de identificación (DANE, sede, municipio) no se editan aquí.</p>`],
["¿Por qué no puedo editar una celda?", `<p>Las celdas bloqueadas muestran un candado al pasar el mouse. La <b>recolección</b> (verde) no se edita: sale de lo que respondieron las alcaldías y solo cambia cuando ellas responden. Si su perfil es de consulta, o es una alcaldía, la tabla es de solo lectura.</p>`],
["¿Cómo veo quién cambió algo?", `<p>Haga clic derecho en la celda, o use su ícono, para ver el historial: quién, con qué usuario, cuándo y el valor de antes y de después. Nada se borra.</p>`],
["¿Cómo filtro y exporto?", `<p>El menú de cada columna ordena y filtra. El contador «N de 975 sedes» dice cuántas ve con el filtro puesto. El botón de exportar baja a Excel solo lo que está filtrado.</p>`]],
tablero: [
["¿Cómo leo el mapa?", `<p>Cada <b>torre</b> es un municipio y cada <b>ladrillo</b>, una sede; el color dice en qué va la obra. Arriba puede elegir una cifra, como «Obras terminadas», y se encienden solo esas sedes. Haga clic en un municipio para ver su resumen.</p>`],
["¿Cómo uso los filtros?", `<p>Los filtros (municipio, nivel, plan de acción y estado) cambian todo a la vez: cifras, mapa y gráficas. Para volver a ver todo, quite el filtro.</p>`],
["¿Con qué sedes se cuenta?", `<p>Con las 975 sedes oficiales, activas y con matrícula de los municipios que no son certificados (sin Manizales). Cada cifra dice sobre qué conjunto se calcula.</p>`],
["¿Cada cuánto se actualiza?", `<p>Solo cada minuto. Debajo del título dice hace cuánto se actualizó. Con el botón de tema puede verlo en estilo claro u oscuro.</p>`]],
autoriza: [
["¿Cómo se autoriza una sede?", `<ol><li>La alcaldía sube el soporte.</li><li>Infraestructura da el concepto.</li><li>Planeación decide.</li><li>Se imprime el certificado, se firma y se sube.</li><li>Se registra la entrega.</li></ol><p>Al subir el certificado firmado, la sede queda autorizada en el plan.</p>`],
["¿Qué documento sube la alcaldía?", `<p>El que demuestre que la sede puede funcionar: el concepto del Consejo Municipal de Gestión del Riesgo, el de Bomberos o el informe de la obra. Sirve un PDF o una foto, de hasta 10 MB.</p>`],
["¿Y si llega por correo?", `<p>La Secretaría también puede subirlo: abra la sede y elija el archivo.</p>`]],
donantes: [
["¿De dónde salen los donantes?", `<p>Los registra cada alcaldía en el segundo corte, con su contacto. Los del primer corte aparecen sin contacto, porque en ese corte no se pedía.</p>`],
["¿Cómo veo qué sedes apoya?", `<p>Haga clic en el donante.</p>`]],
mapa: [
["¿Cómo uso el mapa?", `<p>Elija qué quiere ver y haga clic en un municipio. Se abren sus cifras y la lista de sus sedes.</p>`],
["¿Con qué sedes se cuenta?", `<p>Con las 975 sedes oficiales, activas y con matrícula de los municipios que no son certificados (sin Manizales).</p>`]],
bitacora: [
["¿Qué guarda la bitácora?", `<p>Quién entró y qué cambió en el sistema, con la fecha y la hora.</p>`],
["¿Cómo busco algo?", `<p>Escriba el nombre de la persona o del municipio, o use los filtros.</p>`]],
ingreso: [
["Soy de una alcaldía: ¿cómo entro?", `<p>Escriba el usuario <b>alcaldia</b> seguido del nombre de su municipio, todo en minúsculas y sin tildes ni espacios (por ejemplo, <b>alcaldialadorada</b>), y la contraseña que le entregó la Secretaría. La primera vez le pedirá cambiarla.</p>`],
["Soy funcionario de la Secretaría: ¿cómo entro?", `<p>Escriba su correo institucional y pida el código. Le llega un código de 6 dígitos al correo; escríbalo para entrar. Vale 10 minutos y se usa una sola vez.</p>`],
["No puedo entrar", `<p>Alcaldías: tras 5 intentos fallidos seguidos el ingreso se bloquea 1 minuto; si vuelve a fallar 5 veces, 5 minutos y después 15. Funcionarios: revise la carpeta de correo no deseado; si pide 3 códigos y no entra con ninguno, el sistema deja de enviar por unas horas, así que use el último que le llegó. En cualquier caso puede comunicarse con la Secretaría de Educación.</p>`]]};
function copiPreguntas(pantalla) {
const m = /^corte2-([1-5])$/.exec(pantalla || "");
if (m) {
const l = COPI_AYUDAS.corte2.slice(), i = l.indexOf(PASO[m[1]]);
l.splice(i, 1); l.unshift(PASO[m[1]]); return l;
}
const l = COPI_AYUDAS[pantalla] || COPI_AYUDAS.inicio;
return typeof ocultarPlazo === 'function' && ocultarPlazo() ? l.filter(x => !x[1].includes(COPI_PLAZO)) : l;
}
let copiPanel = null, copiAbre = null;
function copiPanelCrear() {
if (copiPanel) return copiPanel;
copiPanel = document.createElement("div");
copiPanel.className = "copi-panel"; copiPanel.hidden = true; copiPanel.tabIndex = -1;
copiPanel.setAttribute("role", "dialog"); copiPanel.setAttribute("aria-label", "Ayuda de Copi");
document.body.appendChild(copiPanel);
document.addEventListener("click", e => {
if (copiPanel.hidden) return;
const ruta = e.composedPath ? e.composedPath() : [];
if (ruta.includes(copiPanel) || copiPanel.contains(e.target) || (copiAbre && ruta.includes(copiAbre))) return;
copiCerrar(false);
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && !copiPanel.hidden) { e.stopPropagation(); copiCerrar(true); } });
return copiPanel;
}
function copiCerrar(devolverFoco) {
if (!copiPanel || copiPanel.hidden) return;
copiPanel.hidden = true;
CAJAS.forEach(c => { const b = c.querySelector(".copi-btn"); if (b) b.setAttribute("aria-expanded", "false"); });
if (devolverFoco && copiAbre && copiAbre.isConnected) copiAbre.focus();
}
function copiFormPregunta() {
let sesionAbierta = false;
try { sesionAbierta = typeof sesion !== "undefined" && !!sesion; } catch (e) { }
if (!sesionAbierta || typeof copiResponder !== "function") return "";
const ej = typeof COPI_EJEMPLOS !== "undefined" ? COPI_EJEMPLOS : [];
return `<label class="copi-sub" for="copi-preg-in">Pregúntele a Copi</label><div class="copi-preg"><input id="copi-preg-in" type="text" maxlength="120" autocomplete="off" placeholder="Por ejemplo: ¿cuántas sedes faltan en Samaná?"><button type="button" data-preg-ir>Preguntar</button></div>`
+ ej.map(x => `<button type="button" class="copi-op" data-preg-ej="${copiEsc(x)}">${copiEsc(x)}</button>`).join("")
+ `<span class="copi-sub">Preguntas fijas de esta pantalla</span>`;
}
function copiAbrirPanel(pantalla, btn) {
const pan = copiPanelCrear(), lista = copiPreguntas(pantalla), c = btn && btn._c;
copiAbre = btn || null;
const menu = () => {
pan.innerHTML = `<b class="copi-tit">${c ? "¿En qué le ayudo?" : "Ayuda de esta pantalla"}</b>`
+ copiFormPregunta()
+ lista.map((q, i) => `<button type="button" class="copi-op" data-q="${i}">${copiEsc(q[0])}</button>`).join("")
+ `<div class="copi-pie"><button type="button" class="copi-volver" data-cerrar>Cerrar</button>`
+ `<button type="button" class="copi-volver" data-apagar>${copiOff() ? "Mostrar a Copi" : "Ocultar a Copi"}</button></div>`;
if (c) { c.cara("alegria"); c.antena("pregunta"); c.anim("salta"); c.hablar(900); copiNevar(btn); }
const o = pan.querySelector(".copi-op"); if (o) o.focus();
};
const preguntar = texto => {
texto = String(texto || "").trim().slice(0, 120);
if (!texto) { const i = pan.querySelector("#copi-preg-in"); if (i) i.focus(); return; }
const id = String(Date.now());
pan.dataset.preg = id;
const pie = `<div class="copi-pie"><button type="button" class="copi-volver" data-otras>Otra pregunta</button><button type="button" class="copi-volver" data-cerrar>Cerrar</button></div>`;
pan.innerHTML = `<b class="copi-tit">${copiEsc(texto)}</b><div class="copi-resp" role="status" aria-live="polite"><p>Buscando en los datos…</p></div>` + pie;
if (c) { c.cara("pensando"); c.hablar(900); }
copiResponder(texto).then(html => {
if (pan.hidden || pan.dataset.preg !== id) return;
pan.querySelector(".copi-resp").innerHTML = html;
if (c) { c.cara("alegria"); c.antena("explica"); c.hablar(1800); }
const o = pan.querySelector("[data-otras]"); if (o) o.focus();
});
};
pan.onkeydown = e => { if (e.key === "Enter" && e.target.id === "copi-preg-in") { e.preventDefault(); preguntar(e.target.value); } };
pan.onclick = e => {
const ej = e.target.closest("[data-preg-ej]");
if (ej) { preguntar(ej.dataset.pregEj); return; }
if (e.target.closest("[data-preg-ir]")) { const i = pan.querySelector("#copi-preg-in"); preguntar(i ? i.value : ""); return; }
const q = e.target.closest("[data-q]");
if (q) {
const par = lista[+q.dataset.q];
pan.innerHTML = `<b class="copi-tit">${copiEsc(par[0])}</b><div class="copi-resp">${par[1]}</div>`
+ `<div class="copi-pie"><button type="button" class="copi-volver" data-otras>Otras preguntas</button><button type="button" class="copi-volver" data-cerrar>Cerrar</button></div>`;
if (c) { c.antena("explica"); c.hablar(1800); }
const o = pan.querySelector("[data-otras]"); if (o) o.focus();
} else if (e.target.closest("[data-otras]")) menu();
else if (e.target.closest("[data-cerrar]")) copiCerrar(true);
else if (e.target.closest("[data-apagar]")) { copiAlternar(); copiCerrar(true); }
};
pan.hidden = false;
if (btn) btn.setAttribute("aria-expanded", "true");
menu();
}
function copiPintarBoton(caja) {
const btn = caja.querySelector(".copi-btn");
if (copiOff()) {
copiQuitar(btn);
btn.setAttribute("aria-label", "Ayuda de esta pantalla");
} else if (!btn._c) {
copiActivar(btn, "alegria", "pregunta");
btn.setAttribute("aria-label", "Copi: ayuda de esta pantalla");
}
}
function copiAplicar() {
const off = copiOff();
document.body.classList.toggle("sin-copi", off);
CAJAS.forEach(c => { if (!c.isConnected) CAJAS.delete(c); else copiPintarBoton(c); });
document.querySelectorAll("[data-copi-tog]").forEach(t => { t.textContent = off ? "Mostrar a Copi" : "Ocultar a Copi"; t.setAttribute("aria-pressed", off ? "false" : "true"); });
}
function copiMontar(contenedor, opciones) {
if (!contenedor) return null;
copiEstilos(); copiIniciar();
const pantalla = (opciones && opciones.pantalla) || copiPantallaActual;
copiPantallaActual = pantalla;
let caja = contenedor._copiCaja;
if (!caja || !caja.isConnected) {
caja = document.createElement("div");
caja.className = "copi-caja";
caja.innerHTML = `<button type="button" class="copi-btn" aria-expanded="false" aria-haspopup="dialog"></button><div class="copi-globo" role="status" aria-live="polite" hidden></div>`;
contenedor.appendChild(caja);
contenedor._copiCaja = caja;
CAJAS.add(caja);
const btn = caja.querySelector(".copi-btn");
btn.addEventListener("click", () => {
if (copiPanel && !copiPanel.hidden && copiAbre === btn) { copiCerrar(true); return; }
copiAbrirPanel(caja.dataset.pantalla || copiPantallaActual, btn);
});
copiPintarBoton(caja);
if (btn._c) setTimeout(() => { if (btn._c) btn._c.anim("saluda"); }, 700);
if (COPI_NAVIDAD) setTimeout(copiSaludoNavidad, 1400);
copiAplicar();
}
caja.dataset.pantalla = pantalla;
return caja;
}
function copiFigura(contenedor, o) {
if (!contenedor || copiOff()) return null;
copiEstilos(); copiIniciar();
const op = o || {}, f = document.createElement("span");
f.className = "copi-btn copi-figura"; f.setAttribute("aria-hidden", "true");
f.style.width = (op.ancho || 120) + "px";
contenedor.appendChild(f);
const c = copiActivar(f, op.cara || "alegria", op.antena || "reposo");
c.quitar = () => { copiQuitar(f); f.remove(); };
if (op.saluda !== false) setTimeout(() => { if (f.isConnected && f._c) c.anim("saluda"); }, 900);
return c;
}
function copiPantalla(pantalla) {
if (!pantalla) return;
copiPantallaActual = pantalla;
CAJAS.forEach(c => { c.dataset.pantalla = pantalla; });
}
function copiDecir(texto, cara) {
if (copiOff() || !texto) return false;
let caja = null;
CAJAS.forEach(c => { if (!caja && c.isConnected && c.offsetParent) caja = c; });
if (!caja) return false;
const g = caja.querySelector(".copi-globo"), btn = caja.querySelector(".copi-btn"), c = btn && btn._c;
g.textContent = texto; g.hidden = false;
const izq = caja.getBoundingClientRect().right < g.offsetWidth + 12;
g.style.left = izq ? "0" : ""; g.style.right = izq ? "auto" : "";
if (c) { c.cara(CARAS[cara] ? cara : "alegria"); c.antena("explica"); c.anim("salta"); c.hablar(Math.min(2000, String(texto).length * 40)); }
clearTimeout(copiGloboT);
copiGloboT = setTimeout(() => {
g.hidden = true;
if (c) { c.cara("alegria"); c.antena("pregunta"); }
}, Math.min(9000, 3000 + String(texto).length * 45));
return true;
}
function copiSaludoNavidad() {
try { if (sessionStorage.getItem("rs-copi-navidad")) return; } catch (e) { return; }
if (!copiDecir("¡Felices fiestas! Le deseo una feliz Navidad.", "alegria")) return;
try { sessionStorage.setItem("rs-copi-navidad", "1"); } catch (e) { }
CAJAS.forEach(c => { if (c.isConnected && c.offsetParent) copiNevar(c.querySelector(".copi-btn")); });
}
function copiAyuda(pantalla) {
copiEstilos();
let btn = null;
CAJAS.forEach(c => { if (!btn && c.isConnected && c.offsetParent) btn = c.querySelector(".copi-btn"); });
copiAbrirPanel(pantalla || (btn && btn.closest(".copi-caja").dataset.pantalla) || copiPantallaActual, btn);
return true;
}
function copiApagado() { return copiOff(); }
function copiAlternar() {
const encender = copiOff();
copiGuardar(encender ? "si" : "no");
copiAplicar();
if (!encender && copiPanel) copiCerrar(false);
try { document.dispatchEvent(new CustomEvent("copi:cambio", {detail: {encendido: encender}})); } catch (e) { }
return encender;
}
window.COPI_DIBUJO = { OJOS, BOCAS, CARAS, NAVIDAD: COPI_NAVIDAD, reduce: copiReduce };
window.copiFigura = copiFigura;
window.copiMontar = copiMontar;
window.copiPantalla = copiPantalla;
window.copiDecir = copiDecir;
window.copiAyuda = copiAyuda;
window.copiApagado = copiApagado;
window.copiAlternar = copiAlternar;
})();
;
function ingEscena3D(caja, opciones){
const op = opciones || {}, quieta = !!op.quieta;
const DUR = 7.6;
const tirar = [];
let vivo = true, T = null, ren = null, esc = null, cam = null, raf = 0, reloj = 0, ultimo = 0, perdido = false, respaldo = 0;
let mx = 0, my = 0, sx = 0, sy = 0, fiesta = -9, tv = 20, pr = 1, lentos = 0, medidos = 0, cuadro = null;
const ESC = { x: 0, y: 0, z: 0 };
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (a, b, v) => { const q = lim((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
const sale = q => 1 - Math.pow(1 - q, 3);
const rebota = q => { const c = 1.35; return 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); };
const azar = (() => { let s = 20260810; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; })();
function geoBloque(b, alto){
const pos = [], h = .5, i = h - b;
const V = (eje, s) => { const p = s.map(q => q * i); p[eje] = s[eje] * h; return p; };
const cara = ps => {
const n = ps.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]);
for (let k = 1; k < ps.length - 1; k++){
const [A, B, C] = [ps[0], ps[k], ps[k + 1]];
const u = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], v = [C[0]-A[0], C[1]-A[1], C[2]-A[2]];
const c = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
pos.push(...(c[0]*n[0] + c[1]*n[1] + c[2]*n[2] > 0 ? [A, B, C] : [A, C, B]).flat());
}
};
const S = [-1, 1];
for (let a = 0; a < 3; a++){
const p = (a + 1) % 3, q = (a + 2) % 3;
S.forEach(s => {
if (alto && a === 1 && s < 0) return;
cara([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v]) => { const g = []; g[a] = s; g[p] = u; g[q] = v; return V(a, g); }));
});
S.forEach(s => S.forEach(t => {
if (alto && ((p === 1 && s < 0) || (q === 1 && t < 0))) return;
const g = r => { const o = []; o[a] = r; o[p] = s; o[q] = t; return o; };
cara([V(p, g(-1)), V(p, g(1)), V(q, g(1)), V(q, g(-1))]);
}));
}
S.forEach(x => S.forEach(y => S.forEach(z => { if (!(alto && y < 0)) cara([V(0, [x,y,z]), V(1, [x,y,z]), V(2, [x,y,z])]); })));
if (alto) for (let k = 1; k < pos.length; k += 3) pos[k] = pos[k] > 0 ? pos[k] - .5 : -alto;
const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function brillo(){
const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
}
function ruido(){
const n = 256, d = new Float32Array(n * n);
[[8, 1], [16, .5], [32, .26], [64, .13]].forEach(([c, a]) => {
const g = Array.from({ length: c * c }, azar);
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, f = u - i, k = v - j, F = f * f * (3 - 2 * f), K = k * k * (3 - 2 * k);
const q = (a2, b2) => g[(b2 % c) * c + a2 % c];
d[y * n + x] += a * ((q(i, j) * (1 - F) + q(i + 1, j) * F) * (1 - K) + (q(i, j + 1) * (1 - F) + q(i + 1, j + 1) * F) * K);
}
});
const o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++){ o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = lim(d[i] / 1.89, 0, 1) * 255; o[i * 4 + 3] = 255; }
const t = new T.DataTexture(o, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const C = h => new T.Color(h);
const U = {};
const piezas = [];
let mallaP = null, terreno = null, terY = null, terD = null, nuevas = 0, bandera = null, banPos = null, grua = null, carga = null, vidrios = null,
luz = null, sol = null, hemi = null, halos = null, polvo = null, casitas = null, casD = [], aves = [], arboles = null, arbD = [];
let m4, q4, eu, v1, v2;
function hacerTerreno(D){
const P = 5, ncx = D.ncx, ncy = D.ncy, vw = ncx + 1;
const cel = new Uint8Array(ncx * ncy).fill(255);
{ let p = 0; for (let i = 0; i < D.runs.length; i += 2){ cel.fill(D.runs[i], p, p + D.runs[i + 1]); p += D.runs[i + 1]; } }
const b = atob(D.z), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
const alt = new Int16Array(u8.buffer), vid = new Int32Array(vw * (ncy + 1)).fill(-1);
for (let r = 0; r < ncy; r++) for (let c = 0; c < ncx; c++) if (cel[r * ncx + c] !== 255){ const a = r * vw + c; vid[a] = vid[a + 1] = vid[a + vw] = vid[a + vw + 1] = 0; }
{ let n = 0; for (let i = 0; i < vid.length; i++) if (vid[i] === 0) vid[i] = n++; }
const K = P * D.h, lonE = -75.462, latE = 5.6;
const X = lon => -(lon - lonE) / K, Z = lat => (lat - latE) / K;
const Y = m => Math.pow(Math.max(0, m - 150) / 1000, 1.12) * 2.05 + Math.pow(Math.max(0, m - 2700) / 1000, 1.25) * 2.3;
const bl = [];
for (let r = 0; r + P <= ncy; r += P) for (let c = 0; c + P <= ncx; c += P){
let n = 0, s = 0;
for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) if (cel[(r + j) * ncx + c + i] !== 255){ n++; s += alt[vid[(r + j) * vw + c + i]]; }
if (n < P * P * .45) continue;
bl.push({ x: X(D.lon0 + (c + P / 2) * D.h), z: Z(D.lat0 + (r + P / 2) * D.h), m: s / n, y: 0 });
}
const mapa = new Map(bl.map(o => [Math.round(o.x * 2) + ',' + Math.round(o.z * 2), o])), de = bl.map(o => {
let a = o.m * 2, n = 2; [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]].forEach(([i, j]) => { const v = mapa.get((Math.round(o.x * 2) + i) + ',' + (Math.round(o.z * 2) + j)); if (v){ a += v.m; n++; } }); return a / n; });
bl.forEach((o, i) => { o.m += (de[i] - o.m) * .75; });
const yE = 4.6; ESC.y = yE;
bl.forEach(o => {
const d = Math.hypot(o.x * .86, o.z), k = suave(6.6, 12, d);
o.y = Math.round((Y(o.m) * k + yE * (1 - k)) * 5) / 5;
if (d < 6.6) o.y = yE;
o.d = d; o.llano = 1 - k;
});
const alto = bl.reduce((a, o) => o.m > a.m ? o : a), nx = alto.x * .8, nz = alto.z + 4.5;
bl.forEach(o => { const d = Math.hypot(o.x - nx, o.z - nz); if (d < 12){ const c = 5.5 + 13.5 * Math.pow(1 - d / 12, 1.15) + azar() * .5; o.y = Math.round((o.y * .12 + c * .88) * 5) / 5; o.m = Math.max(Math.min(o.m, 3300), 2500 + c * 120); } });
bl.sort((a, b) => (b.z + b.x * .2) - (a.z + a.x * .2));
const g = geoBloque(.07, 16), mat = new T.MeshLambertMaterial({ color: 0xffffff });
mat.onBeforeCompile = sh => {
sh.uniforms.bruma = U.bruma; sh.uniforms.luzNv = U.am;
sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAl;').replace('#include <project_vertex>', '#include <project_vertex>\nvAl=(instanceMatrix*vec4(transformed,1.)).y;');
sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAl; uniform vec3 bruma; uniform float luzNv;').replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,bruma,smoothstep(3.1,.2,vAl)*.94); float nv=smoothstep(12.2,15.,vAl); gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*.56+vec3(.50,.50,.50),nv*luzNv);');
};
terreno = new T.InstancedMesh(g, mat, bl.length); terreno.receiveShadow = true; terreno.castShadow = true; terreno.frustumCulled = false;
const ramp = [[0, '#6E9A4A'], [900, '#4E8F4C'], [1600, '#2E7D4F'], [2300, '#256F4A'], [2900, '#3F7A50'], [3500, '#7B9266'], [3800, '#A3AD98'], [4000, '#EEF2F0'], [4300, '#FFFFFF']].map(([m, h]) => [m, C(h)]);
const col = new T.Color(), prado = C('#5FA04E');
terY = new Float32Array(bl.length); terD = new Float32Array(bl.length);
bl.forEach((o, i) => {
let k = 1; while (k < ramp.length - 1 && o.m > ramp[k][0]) k++;
col.copy(ramp[k - 1][1]).lerp(ramp[k][1], lim((o.m - ramp[k - 1][0]) / (ramp[k][0] - ramp[k - 1][0]), 0, 1));
col.lerp(prado, o.llano * .55).multiplyScalar(.9 + azar() * .2);
terreno.setColorAt(i, col); m4.makeTranslation(o.x, o.y, o.z); terreno.setMatrixAt(i, m4);
terY[i] = o.y; terD[i] = o.d * .034 + azar() * .18;
});
esc.add(terreno);
const suelo = (x, z) => { let m = null, dm = 1.1; bl.forEach(o => { const d = Math.abs(o.x - x) + Math.abs(o.z - z); if (d < dm){ dm = d; m = o; } }); return m ? m.y : -9; };
const ms = D.munis.filter(m => m.code !== '17001').map(m => ({ x: X(m.lon), z: Z(m.lat) }))
.map(m => { const d = Math.hypot(m.x - nx, m.z - nz); return d < 12.5 ? { x: nx + (m.x - nx) / d * 12.5, z: nz + (m.z - nz) / d * 12.5 } : m; })
const pos = [], fase = [];
casitas = new T.InstancedMesh(geoBloque(.06), new T.MeshLambertMaterial({ color: 0xffffff }), ms.length * 10); casitas.frustumCulled = false; casitas.castShadow = true;
let n = 0;
ms.map(m => ({ ...m, d: Math.hypot(m.x, m.z) })).sort((a, c) => a.d - c.d).forEach((m, i) => {
const y = suelo(m.x, m.z), t0 = 2.2 + i / ms.length * 4.6;
for (let k = 0; k < 5; k++){
const a = k * 1.26 + i, r = k ? .85 : 0, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, h = k ? .5 + azar() * .2 : .95;
[[h, '#FFF6E0', 0, .62], [.16, '#B4512E', h, .76]].forEach(([al, c, yy, w]) => { casD.push({ x, z, y: y + yy + al / 2, al, w, t0 }); casitas.setColorAt(n++, col.set(c)); });
}
pos.push(m.x, y + 1.5, m.z); fase.push(t0);
});
casitas.count = n; esc.add(casitas);
const gh = new T.BufferGeometry(); gh.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gh.setAttribute('fase', new T.Float32BufferAttribute(fase, 1));
halos = new T.Points(gh, new T.ShaderMaterial({ transparent: true, depthWrite: false,
uniforms: { t: U.t, tam: U.tam, tex: { value: U.brillo }, fiesta: U.fiesta },
vertexShader: `attribute float fase; uniform float t,tam,fiesta; varying float a; void main(){ float q=clamp((t-fase)/.7,0.,1.); float f=1.+1.6*exp(-max(t-fase,0.)*2.2)*q;
          a=q*(.82+.18*sin(t*1.7+fase*9.))*(1.+fiesta*.9); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=tam*f*(1.+fiesta*.8)*3600./(-p.z+16.); }`,
fragmentShader: `uniform sampler2D tex; varying float a; void main(){ float g=texture2D(tex,gl_PointCoord).a; gl_FragColor=vec4(mix(vec3(1.,.70,.18),vec3(1.,.96,.78),g*g),min(g*a,1.)); }` }));
halos.frustumCulled = false; halos.renderOrder = 6; esc.add(halos);
return suelo;
}
const AM = '#F2B705', VE = '#1E6B45', BL = '#FBF5E6', TE = ['#B9532D', '#C4603A', '#A94A28', '#CC6B42'];
const bloque = (x, y, z, w, h, d, color, t0, extra) => piezas.push(Object.assign({ x, y, z, w, h, d, color, t0, dur: .62, caida: 4.2, rx: 0, ry: 0 }, extra));
function pared(eje, fijo, a, b, filas, huecos, t0, dt){
const AL = .25, LA = .5;
for (let f = 0; f < filas; f++){
const y0 = f * AL, ym = y0 + AL / 2;
let tramos = [[a, b]];
huecos.filter(h => ym > h[2] && ym < h[3]).forEach(h => { tramos = tramos.flatMap(([p, q]) => h[0] >= q || h[1] <= p ? [[p, q]] : [[p, h[0]], [h[1], q]].filter(s => s[1] - s[0] > .02)); });
tramos.forEach(([p, q]) => {
let c = p, prim = f % 2 ? LA / 2 : LA;
while (c < q - .01){
const w = Math.min(prim, q - c), m = c + w / 2; prim = LA; c += w;
const col = f < 3 ? VE : f === 3 ? AM : BL;
const t = t0 + f * dt + (m - a) / (b - a) * .55 + azar() * .1;
eje === 'x' ? bloque(m, ym, fijo, w - .015, AL - .012, .26, col, t) : bloque(fijo, ym, m, .26, AL - .012, w - .015, col, t);
}
});
}
}
function hacerEscuela(){
const L = 4.75, AT = -1.9, FR = 1.1, N = 10, H = N * .25;
for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) bloque(-5.5 + i, -.14, -2.45 + j * 1.0, .97, .34, .97, (i + j) % 2 ? '#CFC8B8' : '#C4BCAA', .55 + (i + j) * .055 + azar() * .1, { caida: 2 });
for (let i = 0; i < 3; i++) bloque(0, -.22 - i * .0, 3.32 + i * .34, 2.4, .26 - i * .08, .34, '#D9D2C2', 1.5 + i * .1, { caida: 1.6 });
const v = [], vent = (c, w) => [c - w / 2, c + w / 2, 1, 1.95];
[-3.7, -2.15, 2.15, 3.7].forEach(c => v.push(vent(c, .95)));
pared('x', FR, -L, L, N, [...v, [-.6, .6, 0, 2]], 1.5, .21);
pared('x', AT, -L, L, N, [], 1.3, .21);
pared('z', -L, AT + .13, FR - .13, N, [vent(-.4, .95)], 1.4, .21);
pared('z', L, AT + .13, FR - .13, N, [vent(-.4, .95)], 1.7, .21);
const CU = { z: -.4, y: H + 1.62 }, bor = [[2.55, H - .22, 1], [AT - .5, H - .05, -1]];
bor.forEach(([zb, yb, s]) => {
const dz = zb - CU.z, dy = yb - CU.y, lar = Math.hypot(dz, dy), filas = Math.round(lar / .36), ang = Math.atan2(-dy, Math.abs(dz)) * s;
for (let f = 0; f < filas; f++) for (let i = 0; i < 21; i++){
const q = (f + .5) / filas;
bloque((i - 10) * .5, CU.y + dy * q + .06, CU.z + dz * q, .485, .13, lar / filas + .03, TE[(i * 7 + f * 3 + (azar() * 3 | 0)) % 4], 5.75 - q * 1.5 + Math.abs(i - 10) * .028 + azar() * .1 + (s > 0 ? .12 : 0), { rx: ang, caida: 5 });
}
});
for (let i = 0; i < 21; i++) bloque((i - 10) * .5, CU.y + .13, CU.z, .49, .15, .3, '#94401F', 6.05 + Math.abs(i - 10) * .02, { caida: 4 });
[-L, L].forEach(x => { for (let f = 0; f < 6; f++){ const y = H + f * .25 + .12, k = 1 - (y - H + .2) / 1.62, a = CU.z + (AT - CU.z) * k, b = CU.z + (FR + .3 - CU.z) * k; if (b - a > .2) bloque(x, y, (a + b) / 2, .25, .24, b - a, BL, 4 + f * .08); } });
const cx = [-4.75, -3.1, -1.4, 1.4, 3.1, 4.75];
cx.forEach((x, i) => { bloque(x, H / 2 - .12, 2.3, .17, H - .2, .17, VE, 3.4 + i * .07); bloque(x, .16, 2.3, .28, .3, .28, AM, 3.3 + i * .07); bloque(x, H - .2, 2.3, .34, .12, .22, AM, 4 + i * .05); });
[[-4.75, -3.1], [-3.1, -1.4], [1.4, 3.1], [3.1, 4.75]].forEach(([a, b], i) => {
[.42, .86].forEach(y => bloque((a + b) / 2, y, 2.3, b - a - .18, .07, .07, VE, 4.2 + i * .08));
for (let k = 1; k < 6; k++) bloque(a + (b - a) * k / 6, .64, 2.3, .05, .4, .05, AM, 4.3 + i * .08 + k * .02);
});
[-3.7, -2.15, 2.15, 3.7].forEach(x => {
[[0, .97, 1.08, .08], [0, 1.98, 1.08, .08]].forEach(([dx, y, w, h]) => bloque(x + dx, y, FR + .13, w, h, .1, VE, 4.1));
[-.5, 0, .5].forEach(dx => bloque(x + dx, 1.47, FR + .13, dx ? .08 : .05, .96, .08, VE, 4.15));
});
[-.62, .62].forEach(dx => bloque(dx, 1, FR + .13, .1, 2, .12, VE, 3.9)); bloque(0, 2.04, FR + .13, 1.34, .1, .12, VE, 4);
bloque(.3, .98, FR + .04, .56, 1.94, .08, '#2C8A5A', 3.95); bloque(.12, 1, FR + .1, .07, .07, .06, AM, 4.3);
bloque(6.9, -.05, 3.2, 1, .2, 1, '#D9D2C2', 4.6, { caida: 2 }); bloque(6.9, 2.9, 3.2, .1, 5.8, .1, '#F4F1E8', 4.9, { caida: 6, dur: .9 }); bloque(6.9, 5.85, 3.2, .2, .2, .2, AM, 5.5);
for (let k = 0; k < 9; k++) bloque(-7.2 + (k % 3) * .52, .13 + (k / 3 | 0) * .26, 2.4, .5, .25, .5, k % 2 ? BL : '#C4603A', .3 + k * .05, { caida: 2 });
const g = geoBloque(.045);
mallaP = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color: 0xffffff }), piezas.length);
mallaP.castShadow = mallaP.receiveShadow = true; mallaP.frustumCulled = false;
const c = new T.Color(); piezas.forEach((p, i) => { c.set(p.color); if (p.color === BL) c.multiplyScalar(.95 + azar() * .05); mallaP.setColorAt(i, c); });
const G = U.grupo; G.add(mallaP);
vidrios = new T.MeshBasicMaterial({ color: 0x2a3a33, toneMapped: false });
const pl = new T.PlaneGeometry(1, 1);
[[-3.7, 1.48, FR - .02, .95, .95], [-2.15, 1.48, FR - .02, .95, .95], [2.15, 1.48, FR - .02, .95, .95], [3.7, 1.48, FR - .02, .95, .95], [-.28, 1, FR - .02, .62, 2]].forEach(([x, y, z, w, h]) => { const m = new T.Mesh(pl, vidrios); m.position.set(x, y, z); m.scale.set(w, h, 1); m.userData.vid = 1; m.visible = false; G.add(m); });
[[-L, 1], [L, 1]].forEach(([x]) => { const m = new T.Mesh(pl, vidrios); m.position.set(x * .995, 1.48, -.4); m.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; m.scale.set(.95, .95, 1); m.userData.vid = 1; m.visible = false; G.add(m); });
luz = new T.PointLight(0xffb545, 0, 13, 1.7); luz.position.set(0, 1.7, 2.6); G.add(luz);
const tb = new T.DataTexture(new Uint8Array([200, 16, 46, 255, 0, 48, 135, 255, 255, 205, 0, 255, 255, 205, 0, 255]), 1, 4); tb.magFilter = T.NearestFilter; tb.colorSpace = T.SRGBColorSpace; tb.needsUpdate = true; U.tirar.push(tb);
const gb = new T.PlaneGeometry(2.4, 1.6, 22, 6); gb.translate(1.2, 0, 0); banPos = gb.attributes.position.array.slice();
bandera = new T.Mesh(gb, new T.MeshLambertMaterial({ map: tb, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: tb, emissiveIntensity: .42, toneMapped: false })); bandera.position.set(6.95, 4.9, 3.2); bandera.castShadow = true; bandera.visible = false; G.add(bandera);
hacerGrua(G, g);
}
function hacerGrua(G, g){
grua = new T.Group(); grua.position.set(-7.4, 0, -1.8); G.add(grua);
const caj = [], barra = (a, b, e, lista) => lista.push([a, b, e]);
const arma = (lista, color) => {
const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .12 }), lista.length), A = new T.Vector3(), B = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), d = new T.Vector3();
lista.forEach(([a, b, e], i) => { A.set(...a); B.set(...b); d.copy(B).sub(A); const l = d.length(); q.setFromUnitVectors(up, d.normalize()); A.lerp(B, .5); m4.compose(A, q, s.set(e, l, e)); m.setMatrixAt(i, m4); });
m.castShadow = true; m.frustumCulled = false; return m;
};
const alto = 8.6, r = .32;
[[-r, -r], [r, -r], [r, r], [-r, r]].forEach(([x, z], i, t) => {
barra([x, 0, z], [x, alto, z], .09, caj); const [x2, z2] = t[(i + 1) % 4];
for (let k = 0; k < 11; k++){ const u = alto / 11; barra([x, k * u, z], [x2, k * u + u, z2], .045, caj); barra([x, k * u, z], [x2, k * u, z2], .045, caj); }
});
grua.add(arma(caj, 0xffbe0a));
const br = new T.Group(); br.position.y = alto; grua.add(br); U.brazo = br; const b2 = [], p = .24;
const R0 = -3, R1 = 8.4;
barra([R0, 0, -p], [R1, 0, -p], .08, b2); barra([R0, 0, p], [R1, 0, p], .08, b2); barra([0, .62, 0], [R1 - .4, .5, 0], .07, b2);
for (let x = 0; x < R1 - .6; x += .7){ barra([x, 0, -p], [x + .35, .55, 0], .04, b2); barra([x + .35, .55, 0], [x + .7, 0, -p], .04, b2); barra([x, 0, p], [x + .35, .55, 0], .04, b2); barra([x + .35, .55, 0], [x + .7, 0, p], .04, b2); barra([x, 0, -p], [x, 0, p], .04, b2); }
barra([0, 0, 0], [0, 1.9, 0], .12, b2); barra([0, 1.9, 0], [R1 * .62, .55, 0], .035, b2); barra([0, 1.9, 0], [R0 + .3, .1, 0], .035, b2);
br.add(arma(b2, 0xffbe0a));
const con = arma([[[R0 + .1, -.55, 0], [R0 + .1, .25, 0], 1]], 0x8b8f8c); con.scale.set(1, 1, .7); br.add(con);
const cab = arma([[[.45, -.75, .45], [.45, -.05, .45], .62]], 0xfbf5e6); br.add(cab);
carga = new T.Group(); carga.position.set(5.9, 0, 0); br.add(carga);
const cable = arma([[[0, 0, 0], [0, -1, 0], .03]], 0x2d3a34); U.cable = cable; carga.add(cable);
const bq = arma([[[0, -.25, 0], [0, .25, 0], .62]], 0xc4603a); U.bq = bq; carga.add(bq);
}
function hacerArboles(suelo){
const sitios = [];
for (let i = 0; i < 420 && sitios.length < 120; i++){
const a = azar() * 6.283, r = 7.2 + azar() * 13, x = Math.cos(a) * r, z = Math.sin(a) * r * .9;
if (z > 3 && Math.abs(x) < 6 && r < 9.5) continue;
const y = suelo(x, z); if (y < 1.6) continue;
sitios.push([x, y, z, .55 + azar() * .6]);
}
const gc = new T.IcosahedronGeometry(.62, 1), gt = new T.CylinderGeometry(.08, .11, .7, 5), c = new T.Color();
arboles = [new T.InstancedMesh(gc, new T.MeshLambertMaterial({ flatShading: true }), sitios.length), new T.InstancedMesh(gt, new T.MeshLambertMaterial({ color: 0x6d4b32 }), sitios.length)];
sitios.forEach(([x, y, z, s], i) => { arbD.push({ x, y, z, s, t0: 1 + Math.hypot(x, z) * .1 + azar() * .4 }); arboles[0].setColorAt(i, c.set(['#2F7F45', '#3F8F46', '#1E6B45', '#6A9C3A', '#D9A520'][azar() * 4.15 | 0])); });
arboles.forEach(m => { m.castShadow = true; m.frustumCulled = false; esc.add(m); });
}
function hacerCielo(){
const S = { am: U.am, t: U.ta, dsol: { value: new T.Vector3(-.13, .02, -1).normalize() } };
const cielo = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: S,
vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
fragmentShader: `varying vec3 d; uniform float am,t; uniform vec3 dsol;
          float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
          void main(){ vec3 n=normalize(d); float y=max(n.y,0.);
            vec3 dia=mix(vec3(.98,.76,.45),vec3(.90,.74,.45),smoothstep(0.,.05,y)); dia=mix(dia,vec3(.52,.66,.47),smoothstep(.03,.12,y)); dia=mix(dia,vec3(.17,.46,.36),smoothstep(.09,.22,y)); dia=mix(dia,vec3(.05,.27,.20),smoothstep(.18,.42,y));
            vec3 noc=mix(vec3(.17,.34,.28),vec3(.03,.13,.11),smoothstep(0.,.3,y));
            vec3 c=mix(noc,dia,am); float s=max(dot(n,dsol),0.);
            c=mix(c,vec3(1.,.74,.32),am*pow(s,18.)*.6); c=mix(c,vec3(1.,.90,.58),am*pow(s,170.)*.9); c=mix(c,vec3(1.,.985,.88),am*smoothstep(.9994,.99965,s));
            vec2 g=n.xz/(n.y+.4)*70.; float e=step(.985,h(floor(g)))*smoothstep(.35,.0,length(fract(g)-.5)); c+=e*(1.-am*.85)*smoothstep(.1,.4,y)*.55*(.7+.3*sin(t*2.+h(floor(g)+3.)*40.));
            c+=(h(gl_FragCoord.xy)-.5)/200.; gl_FragColor=vec4(c,1.); }` }));
cielo.frustumCulled = false; cielo.renderOrder = -5; esc.add(cielo);
const tx = ruido(); U.tirar.push(tx); U.nubes = [];
const gn = new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2);
for (let k = 0; k < 4; k++){
const m = new T.Mesh(gn, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tx: { value: tx }, t: U.ta, am: U.am, k: { value: k / 3 }, dsol: S.dsol },
vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
fragmentShader: `varying vec3 w; uniform sampler2D tx; uniform float t,am,k; uniform vec3 dsol;
            void main(){ vec2 p=w.xz*.0085; float a=texture2D(tx,p+vec2(t*.0016,t*.0007)).r, b=texture2D(tx,p*2.7-vec2(t*.0021,0.)).r; float n=a*.68+b*.32;
              float dist=length(w-cameraPosition), lej=smoothstep(70.,230.,dist);
              float q=smoothstep(.36+k*.2,.56+k*.2,n)*(k<.01?.95:.62); q=mix(q,k<.01?1.:.5,lej);
              float s=max(dot(normalize(w-cameraPosition),dsol),0.);
              vec3 d=mix(vec3(.72,.70,.56),vec3(1.,.93,.78),clamp((n-.3)*1.9+k*.25,0.,1.)); d+=vec3(.5,.25,.02)*pow(s,10.)*.35; d=mix(d,vec3(.97,.77,.46),lej);
              vec3 o=mix(vec3(.10,.24,.20),vec3(.26,.44,.37),clamp((n-.3)*1.9,0.,1.)); o=mix(o,vec3(.17,.34,.28),lej);
              gl_FragColor=vec4(mix(o,d,am),q*(1.-smoothstep(150.,320.,dist))); }` }));
m.position.y = .2 + k * .4; m.renderOrder = 1 + k * .1; m.frustumCulled = false; esc.add(m); U.nubes.push(m);
}
const n = 70, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(azar() - .5) * 34, 4 + azar() * 12, -6 + azar() * 22], i * 3);
const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(p, 3));
polvo = new T.Points(gp, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: U.ta, tam: U.tam, am: U.am, tex: { value: U.brillo } },
vertexShader: 'uniform float t,tam; varying float a; void main(){ vec3 q=position; q.x+=sin(t*.23+position.z)*1.4; q.y+=sin(t*.31+position.x*2.)*.8; a=.35+.65*abs(sin(t*.6+position.x*3.)); vec4 p=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*p; gl_PointSize=tam*150./-p.z; }',
fragmentShader: 'uniform sampler2D tex; uniform float am; varying float a; void main(){ float g=texture2D(tex,gl_PointCoord).a; gl_FragColor=vec4(vec3(1.,.8,.4)*g*a*am*.55,1.); }' }));
polvo.frustumCulled = false; polvo.renderOrder = 8; esc.add(polvo);
const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute([0,0,0, -.7,.0,.12, 0,0,.26, 0,0,0, 0,0,.26, .7,0,.12], 3));
for (let i = 0; i < 6; i++){ const a = new T.Mesh(ga.clone(), new T.MeshBasicMaterial({ color: 0x1d3a2e, side: T.DoubleSide, fog: false })); a.userData = { f: azar() * 6, dx: i * 1.5 - (i % 2) * .8, dy: (i % 3) * .5, dz: (i % 2) * 1.6 }; esc.add(a); aves.push(a); }
}
function montar(D){
const cv = document.createElement('canvas'); cv.className = 'in-lienzo'; cv.setAttribute('aria-hidden', 'true');
ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
cuadro = cv; caja.appendChild(cv);
pr = Math.min(window.devicePixelRatio || 1, 1.75);
ren.setPixelRatio(pr); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.AgXToneMapping; ren.toneMappingExposure = 1.12;
m4 = new T.Matrix4(); q4 = new T.Quaternion(); eu = new T.Euler(); v1 = new T.Vector3(); v2 = new T.Vector3();
Object.assign(U, { t: { value: 0 }, ta: { value: 0 }, am: { value: 0 }, tam: { value: 1 }, fiesta: { value: 0 }, bruma: { value: new T.Vector3() }, brillo: brillo(), tirar: [], grupo: new T.Group() }); U.tirar.push(U.brillo);
esc = new T.Scene(); esc.fog = new T.Fog(0x2c5747, 34, 150);
cam = new T.PerspectiveCamera(30, 1, .5, 900);
hemi = new T.HemisphereLight(0xcfe6d6, 0x3d5a41, 1); esc.add(hemi);
sol = new T.DirectionalLight(0xffc070, 1); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; sol.shadow.radius = 5;
Object.assign(sol.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 1, far: 90 }); esc.add(sol, sol.target);
const suelo = hacerTerreno(D);
U.grupo.position.set(ESC.x, ESC.y, ESC.z); U.grupo.rotation.y = .6; esc.add(U.grupo);
sol.target.position.set(0, ESC.y, 0); sol.position.set(-26, ESC.y + 15, 3);
hacerEscuela(); hacerArboles(suelo); hacerCielo();
cv.addEventListener('webglcontextlost', alPerder); cv.addEventListener('webglcontextrestored', alVolver);
addEventListener('resize', encuadrar); document.addEventListener('visibilitychange', alVer);
if (!quieta) addEventListener('pointermove', alMover, { passive: true });
if (window.IntersectionObserver){ U.io = new IntersectionObserver(e => { U.fuera = !e[e.length - 1].isIntersecting; if (!U.fuera){ ultimo = 0; pedir(); } }); U.io.observe(caja); }
if (window.ResizeObserver){ U.ro = new ResizeObserver(encuadrar); U.ro.observe(caja); }
encuadrar();
if (quieta){ reloj = 40; pose(0); ren.render(esc, cam); caja.classList.add('con3d'); }
else { pose(0); ren.render(esc, cam); caja.classList.add('con3d'); pedir(); }
}
function encuadrar(){
if (!ren || !vivo) return;
const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return;
ren.setPixelRatio(pr); ren.setSize(w, h, false); cam.aspect = w / h; U.tam.value = h * pr / 760 * (w < 700 ? 1.5 : 1);
const cx = op.centroX ? op.centroX(w) : .5;
cam.setViewOffset(w, h, Math.round((.5 - cx) * w), Math.round((op.subir ? op.subir(w) : 0) * h), w, h);
U.cerca = w / h * cx * 2;
if (caja.classList.contains('con3d')){ pose(0); ren.render(esc, cam); }
}
const alMover = e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; };
const alVer = () => { ultimo = 0; if (!document.hidden) pedir(); };
const alPerder = e => { e.preventDefault(); perdido = true; caja.classList.replace('con3d', 'sin3d'); cancelAnimationFrame(raf); raf = 0; };
const alVolver = () => { perdido = false; caja.classList.remove('sin3d'); caja.classList.add('con3d'); if (quieta) encuadrar(); else pedir(); };
function pedir(){
if (raf || !vivo || perdido || document.hidden || quieta || U.fuera) return;
raf = requestAnimationFrame(bucle); clearTimeout(respaldo);
respaldo = setTimeout(() => { if (raf){ cancelAnimationFrame(raf); bucle(performance.now()); } }, 350);
}
function bucle(ms){
raf = 0; if (!vivo || perdido || document.hidden) return;
const dt = ultimo ? (ms - ultimo) / 1000 : .034;
if ((op.guia ? U.quieto : reloj > DUR + 2) && dt < .03 && fiesta < -5){ pedir(); return; }
ultimo = ms; reloj += Math.min(dt, medidos > 6 ? 1.5 : .12);
pose(Math.min(dt, .12)); ren.render(esc, cam);
if (++medidos > 12 && medidos < 400 && dt < .3){ lentos += dt > .05 ? 1 : -.5; if (lentos < 0) lentos = 0; if (lentos > 18){ lentos = 0; if (pr > 1) pr = 1; else if (pr > .75) pr = .75; else { ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; } encuadrar(); } }
pedir();
}
function pose(dt){
const g = op.guia ? op.guia(dt) : null; if (g){ tv += dt; reloj = g.t; U.quieto = !g.cambia && !g.sismo; }
const t = reloj, ta = g ? tv : t, tt = g ? 40 : t, fin = !g && t > DUR + 1.6;
U.t.value = g ? g.luces : t; U.ta.value = ta; const am = U.am.value = g ? g.am : suave(.6, 8, t); const f = U.fiesta.value = lim(1 - Math.abs(t - fiesta - .7) / .9, 0, 1);
esc.fog.color.set(0x3a6250).lerp(U.niebla || (U.niebla = C('#F0C078')), am); esc.fog.near = 36; esc.fog.far = 205 - 10 * am;
sol.intensity = .35 + am * 4.9; sol.color.set(0x9fc7b8).lerp(U.cSol || (U.cSol = C('#FFC27A')), suave(0, .7, am));
hemi.intensity = .9 + am * .6; ren.toneMappingExposure = 1.02 + f * .12;
U.bruma.value.set(.17 + .74 * am, .33 + .50 * am, .27 + .39 * am);
if (!U.terListo){
const a = terreno.instanceMatrix.array; let falta = false;
for (let i = 0; i < terY.length; i++){ const q = lim((tt - terD[i] + .25) / 1.1, 0, 1); if (q < 1) falta = true; a[i * 16 + 13] = terY[i] - 7 * Math.pow(1 - q, 3); }
terreno.instanceMatrix.needsUpdate = true; U.terListo = !falta;
}
if (g && g.cambia) escombros(g);
if (g ? !U.armada : (!fin || !U.armada)){
if (!g) piezas.forEach((p, i) => {
if (p.ok) return; const q = lim((t - p.t0) / p.dur, 0, 1), e = rebota(q); if (q >= 1) p.ok = 1;
eu.set(p.rx + (1 - q) * .5, p.ry + (1 - q) * .7, 0); q4.setFromEuler(eu); const s = q <= 0 ? 0 : Math.min(1, q * 3.2);
m4.compose(v1.set(p.x, p.y + (1 - e) * p.caida, p.z), q4, v2.set(p.w * s, p.h * s, p.d * s)); mallaP.setMatrixAt(i, m4);
}); mallaP.instanceMatrix.needsUpdate = true;
casD.forEach((p, i) => { const s = rebota(lim((tt - p.t0 + .5) / .6, 0, 1)); m4.makeScale(p.w * s, p.al * s, p.w * s); m4.setPosition(p.x, p.y - p.al / 2 * (1 - s), p.z); casitas.setMatrixAt(i, m4); }); casitas.instanceMatrix.needsUpdate = true;
arbD.forEach((p, i) => { const s = p.s * rebota(lim((tt - p.t0) / .7, 0, 1)); m4.makeScale(s, s * 1.1, s); m4.setPosition(p.x, p.y + .95 * s, p.z); arboles[0].setMatrixAt(i, m4); m4.makeScale(s, s, s); m4.setPosition(p.x, p.y + .3 * s, p.z); arboles[1].setMatrixAt(i, m4); }); arboles.forEach(m => m.instanceMatrix.needsUpdate = true);
U.armada = fin || !!g;
}
const lz = g && g.caida ? 0 : suave(5.2, 7.4, t); const vd = t > 3.2 && !(g && g.caida > .3); if (vd !== !!U.vid){ U.vid = vd; U.grupo.children.forEach(m => { if (m.userData.vid) m.visible = vd; }); }
vidrios.color.setRGB(.05 + 1.05 * lz, .09 + .62 * lz, .07 + .16 * lz); luz.intensity = lz * (13 + 10 * f);
const sb = suave(5.9, 7.5, t); bandera.visible = t > 5.8 && !(g && g.caida > .02); bandera.position.y = 1.6 + 3.35 * sb;
if (bandera.visible){ const a = bandera.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3){ const x = banPos[i], k = x / 2.4; a[i + 2] = Math.sin(x * 2.5 - ta * 4.2) * .26 * k + Math.sin(x * 5 - ta * 6 + banPos[i + 1]) * .05 * k; a[i + 1] = banPos[i + 1] - k * k * .18 + Math.sin(x * 2 - t * 4.2) * .05 * k; } bandera.geometry.attributes.position.needsUpdate = true; bandera.geometry.computeVertexNormals(); }
const sg = g ? g.grua : sale(lim((t - .2) / 1.5, 0, 1)); grua.visible = sg > .01; grua.position.y = -11 * (1 - sg);
U.brazo.rotation.y = fin || g ? -.35 + Math.sin(ta * .22) * .5 : -.2 + Math.sin(t * 1.05) * .42;
const lc = 2.6 + Math.sin(ta * (fin || g ? .4 : 1.5)) * 1.1; carga.position.x = 5.6 + Math.sin(ta * .5) * 1.5; U.cable.scale.y = lc; U.bq.position.y = -lc - .2; carga.rotation.z = Math.sin(ta * 1.3) * .03;
aves.forEach(a => { const u = a.userData, k = ((ta * 1.1 + 9) % 70) - 22; a.position.set(26 - k * 1.1 + u.dx, 14.5 + u.dy + Math.sin(ta * .5 + u.f) * .4, -22 + u.dz); a.rotation.y = 1.4; const p = a.geometry.attributes.position; const y = Math.sin(t * 7 + u.f) * .34; p.setY(1, y); p.setY(5, y); p.needsUpdate = true; });
const e = sale(lim(t / (DUR + 1), 0, 1)), k = 1 - Math.exp(-dt * 2.4); sx += (mx - sx) * k; sy += (my - sy) * k;
const abre = lim(1.5 / (U.cerca || 1.5), .86, 1.75), dist = (g ? g.dist : 31 + 12 * (1 - e)) * abre - f * 2.2;
const az = (g ? g.az : .2 + (1 - e) * .34) + Math.sin(ta * .09) * .022 + sx * .05, el = (g ? g.el : .15 + (1 - e) * .12) - sy * .02;
v1.set(0, ESC.y + 5.6, -1);
cam.position.set(v1.x + Math.sin(az) * Math.cos(el) * dist, v1.y + Math.sin(el) * dist - 1.2, v1.z + Math.cos(az) * Math.cos(el) * dist); cam.lookAt(v1);
if (g && g.sismo){ const s = g.sismo; cam.position.x += Math.sin(ta * 47) * .22 * s; cam.position.y += Math.sin(ta * 61 + 1) * .16 * s; cam.rotation.z += Math.sin(ta * 39) * .008 * s; U.grupo.position.x = ESC.x + Math.sin(ta * 53) * .1 * s; }
}
function escombros(g){
piezas.forEach((p, i) => {
if (!p.r) p.r = [azar(), azar(), azar(), azar()];
const q = lim((g.t - p.t0) / p.dur, 0, 1), e = rebota(q), s = (q <= 0 ? 0 : Math.min(1, q * 3.2)) * (1 - g.limpia);
const alto = lim((p.y - .9 + p.r[0] * 1.1) / 1.6, 0, 1), k = suave(p.r[1] * .45, .55 + p.r[1] * .45, g.caida) * alto, piso = .12 + p.r[2] * .55;
eu.set(p.rx + (1 - q) * .5 + k * (p.r[0] - .5) * 3, p.ry + (1 - q) * .7 + k * (p.r[3] - .5) * 2.4, k * (p.r[2] - .5) * 2.6); q4.setFromEuler(eu);
m4.compose(v1.set(p.x + k * (p.r[3] - .5) * 2.2, p.y + (1 - e) * p.caida + (piso - p.y) * k * k, p.z + k * (p.r[0] - .35) * 2.6), q4, v2.set(p.w * s, p.h * s, p.d * s)); mallaP.setMatrixAt(i, m4);
}); mallaP.instanceMatrix.needsUpdate = true;
}
function destruir(){
if (!vivo) return; vivo = false; clearTimeout(respaldo); cancelAnimationFrame(raf); raf = 0;
removeEventListener('resize', encuadrar); removeEventListener('pointermove', alMover); document.removeEventListener('visibilitychange', alVer);
if (U.ro) U.ro.disconnect(); if (U.io) U.io.disconnect();
if (esc) esc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isLight && o.dispose) o.dispose(); });
(U.tirar || []).forEach(x => x.dispose());
if (ren){ cuadro.removeEventListener('webglcontextlost', alPerder); cuadro.removeEventListener('webglcontextrestored', alVolver); ren.dispose(); ren.forceContextLoss(); }
if (cuadro) cuadro.remove(); caja.classList.remove('con3d', 'sin3d');
}
cargarAdorno().then(() => Promise.all([
import(new URL('vendor/three/three.module.min.js', document.baseURI).href),
fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
])).then(([mod, D]) => { if (!vivo) return; T = mod; montar(D); })
.catch(err => { console.info('Ingreso sin escena 3D:', err && err.message); destruir(); caja.classList.add('sin3d'); });
return { destruir, encuadrar, celebrar(){ fiesta = reloj; pedir(); }, ir(t){ reloj = t; } };
}
;
const ING_SIN_CONFIRMAR = 'El servidor tardó y no confirmó la respuesta. Intente de nuevo en un momento.';
const ING_SIN_CONFIRMAR_CODIGO = 'El servidor tardó y no confirmó el envío. Si le llegó el código, escríbalo aquí (vence en 10 minutos). ' +
'Si no le llega en unos minutos, use «Cambiar correo» y pídalo de nuevo.';
const ING_SIN_RED = 'No se pudo contactar el servidor. Revise su conexión e intente de nuevo.';
function ingNormUsuario(t){
return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
}
function ingMostrarError(cont, msg){
const el = cont.querySelector('#in-error');
if (!el) return;
el.textContent = msg || '';
el.hidden = !msg;
if (msg) ingCopi(/incorrect/i.test(msg) ? 'Algo no coincide. Revise las mayúsculas y los espacios, y escriba la contraseña otra vez.'
: /c[oó]digo inv/i.test(msg) ? 'Ese código no funcionó. Use el del último correo que le llegó.'
: 'Todavía no se puede continuar. Lea el mensaje en rojo y vuelva a intentarlo.', 'preocupado', { antena: 'aviso', anim: 'niega' });
}
function ingAvisoListo(datos, extra){
if (typeof ingresoListo === 'function') ingresoListo(datos, extra);
else avisar('Ingreso correcto, pero la pantalla aún no sabe a dónde llevarlo (falta ingresoListo).', 'error');
}
function ingBotonMostrar(cont, ids){
const b = cont.querySelector('#in-ver');
if (!b) return;
const poner = ver => ids.forEach(id => { const i = cont.querySelector('#' + id); if (i) i.type = ver ? 'text' : 'password'; });
if (b.type === 'checkbox'){ b.addEventListener('change', () => poner(b.checked)); return; }
b.addEventListener('click', () => {
const ver = b.getAttribute('aria-pressed') !== 'true';
b.setAttribute('aria-pressed', String(ver));
b.querySelector('span').textContent = ver ? 'Ocultar' : 'Mostrar';
poner(ver);
});
}
const ING_IC = {
alcaldia: '<path d="M4 20h16M5.5 20v-8.5M18.5 20v-8.5M3.5 11.5L12 5l8.5 6.5zM10 20v-4.5h4V20M12 5V2.5h3.2"/>',
sed: '<path d="M4 20V8.5L12 4l8 4.5V20zM9.5 20v-5h5v5M8 11.5h.01M12 11.5h.01M16 11.5h.01"/>',
usuario: '<circle cx="12" cy="8" r="3.7"/><path d="M4.8 20c.8-3.7 3.6-5.6 7.2-5.6s6.400 1.900 7.2 5.6"/>',
clave: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7M12 14.2v2.2"/>',
correo: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4.5 7.5l7.5 5.5 7.5-5.5"/>',
ojo: '<path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>',
flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
mapa: '<path d="M9 4.5L3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5zM9 4.5v13M15 6.5v13"/>',
};
const ingIcono = n => `<svg class="in-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ING_IC[n]}</svg>`;
const ingQuieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const ING_SILUETA = `<svg class="in-silueta" viewBox="0 0 1200 700" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
    <circle cx="640" cy="330" r="46" fill="#FFE9B0"/>
    <path fill="#9DB68A" d="M0 450L150 380 260 410 420 250 470 285 520 240 660 400 820 360 1000 420 1200 380V700H0z"/><path fill="#fff" d="M420 250l50 35 50-45 46 54-40 10-36-16-34 18-46-10z"/>
    <path fill="#4F8A63" d="M0 500L180 440 360 480 560 430 780 490 980 450 1200 500V700H0z"/><path fill="#1E6B45" d="M0 590Q300 500 620 560T1200 570V700H0z"/>
    <path fill="#FBF5E6" d="M230 470h260v90H230z"/><path fill="#165537" d="M230 528h260v32H230z"/><path fill="#B9532D" d="M205 474l48-66h214l48 66z"/>
    <path fill="#FFD56B" d="M256 490h36v32h-36zM312 490h36v32h-36zM432 490h36v32h-36zM372 488h36v72h-36z"/>
    <path stroke="#F4F1E8" stroke-width="5" d="M556 566V400"/><path fill="#FFCD00" d="M558 402h62v21h-62z"/><path fill="#003087" d="M558 423h62v11h-62z"/><path fill="#C8102E" d="M558 434h62v11h-62z"/></svg>`;
let ingEscenario = null;
const VER_PUBLICO = false;
const TABLERO_JEFE = 'https://claude.ai/artifact/L8aJzQfznVhB4sd26KLatQ';
const ING_CALDAS = `<svg class="it-mapa" viewBox="-6 -6 212 163" aria-hidden="true"><path class="lim" d="M52 123 52 129 54 130M9 130 10 128 10 119M52 123 49 118M52 123 60 119 60 115 63 112 71 117 77 117 83 116 88 118 91 118 91 114M33 108 33 116 38 121 40 120 45 122 49 118M10 119 14 117 18 110 23 111M12 108 10 119M38 99 40 104 38 107 44 111 46 110 50 113 49 118M90 113 85 110 86 106 89 103M27 114 28 112M28 112 23 111M28 112 33 108M12 108 14 108 16 104 20 104 19 101 21 102 25 105 23 111M33 108 35 106 34 103M12 108 13 104 17 102M89 103 91 104 93 102 93 92 87 90 85 86M89 103 87 98 79 98 75 101 70 101 66 98 61 102 58 100 57 98 55 96 43 97 42 95 40 95M13 103 17 102M34 103 30 101 26 96 27 95 26 93 20 95 20 98 17 102M38 99 34 101 34 103M38 99 40 95M110 76 105 81 105 84 109 88 111 93 115 93 117 94M35 81 34 86 35 92 40 93 40 95M39 78 44 86 49 86 54 89 57 88M57 88 61 87 66 85 73 87 77 83 85 86M57 88 58 81 62 79 62 76 61 71 59 70M85 86 87 82 89 70 92 68 95 69 98 66M64 69 66 67 67 71 71 72 73 76 80 76 85 86M110 76 114 79 117 76 119 76 121 73 124 72M134 79 127 75 123 77 124 72M98 66 100 66 106 62 110 66 110 76M148 74 147 72 148 67M42 73 44 73 44 68 49 62M124 72 129 69 136 69 137 67M171 26 171 29 175 30 176 31 185 30 188 32 185 34 186 36 188 41 180 47 182 50 178 56 174 59 176 61 175 64 178 65 172 71 174 72 175 74M148 67 144 67 141 70 139 67 137 67M59 70 58 65 51 66 49 62M59 70 64 69M64 69 60 52M148 67 150 67 151 63 156 58 155 48 158 43 158 40 160 34M122 36 127 39 126 43 130 43 129 47 130 58 136 61 137 67M98 66 94 62 99 57 99 53M99 52 94 49M49 62 43 61 39 56 37 52 38 43 34 40 34 38M34 38 33 37M49 62 52 51M84 55 80 53 72 50 66 52 62 49 60 52M84 55 90 54 93 51 94 49M54 36 63 31 67 31 70 35 76 35 78 37 79 42 85 44 84 55M60 52 57 52 53 50M52 51 48 50 47 43 45 42 44 39M53 50 52 51M95 48 94 49M53 50 53 40M160 34 158 33 155 37 153 38 147 35 152 31 153 24 156 22 158 24 161 23 164 17 160 8 161 5M160 34 171 26M171 26 174 25 176 21 181 17 183 12"/><path class="bor" d="M54 130 60 133 64 132 68 133 74 141 77 149 84 151 93 140 93 137 90 134 88 127 93 119 93 115 91 114M27 114 24 116 20 124 20 130 16 133 9 131 9 130M54 130 47 131 46 126 45 125 41 129 34 129 27 114M9 130 4 126 2 116 0 113 1 107 5 100 8 101 11 103 13 103M90 113 91 114M117 94 112 96 107 100 100 99 97 100 89 108 90 113M35 81 29 80 27 77 24 78 21 77 15 79 16 82 18 85 18 89 14 97 13 103M117 94 122 96 125 95 126 90 134 79M35 81 39 78M134 79 139 76 144 76 148 74M42 73 39 78M175 74 177 74 180 77 184 76 189 65 192 62 192 59 194 57 193 54 196 52 195 50 193 41 198 36 196 31 198 25 200 22 199 19 200 12 196 9 194 2 192 0 187 1 183 12M148 74 153 72 162 75 165 72 169 71 175 74M33 37 29 33 21 37 14 44 9 43 9 51 11 56 10 62 18 64 31 59 39 66 42 73M34 38 34 38M99 53 102 53 108 43 115 40 120 39 122 36M95 48 99 47 99 52M99 52 99 53M54 36 51 21 53 18 50 14 51 7 58 9 60 13 68 17 76 13 78 13 84 16 85 26 90 28 92 39 94 42 95 48M53 40 50 40 47 38 44 39M44 39 39 38 36 40 34 38M33 37 34 38M53 40 54 36M161 5 144 10 140 15 135 18 129 19 127 21 129 29 122 36M183 12 176 13 169 10 167 6 161 5"/><circle cx="6" cy="112" r="2.6" style="--i:0"/><circle cx="15" cy="123" r="2.6" style="--i:1"/><circle cx="21" cy="107" r="2.6" style="--i:2"/><circle cx="26" cy="48" r="2.6" style="--i:3"/><circle cx="26" cy="86" r="2.6" style="--i:4"/><circle cx="29" cy="106" r="2.6" style="--i:5"/><circle cx="36" cy="125" r="2.6" style="--i:6"/><circle cx="39" cy="114" r="2.6" style="--i:7"/><circle cx="43" cy="53" r="2.6" style="--i:8"/><circle cx="50" cy="45" r="2.6" style="--i:9"/><circle cx="52" cy="75" r="2.6" style="--i:10"/><circle cx="56" cy="59" r="2.6" style="--i:11"/><circle cx="64" cy="41" r="2.6" style="--i:12"/><circle cx="68" cy="79" r="2.6" style="--i:13"/><circle cx="73" cy="94" r="2.6" style="--i:14"/><circle cx="74" cy="25" r="2.6" style="--i:15"/><circle cx="77" cy="128" r="2.6" style="--i:16"/><circle cx="79" cy="65" r="2.6" style="--i:17"/><circle cx="96" cy="78" r="2.6" style="--i:18"/><circle cx="116" cy="54" r="2.6" style="--i:19"/><circle cx="119" cy="86" r="2.6" style="--i:20"/><circle cx="133" cy="73" r="2.6" style="--i:21"/><circle cx="142" cy="49" r="2.6" style="--i:22"/><circle cx="168" cy="49" r="2.6" style="--i:23"/><circle cx="170" cy="18" r="2.6" style="--i:24"/><circle cx="189" cy="21" r="2.6" style="--i:25"/></svg>`;
const ingTablero = () => `<a class="in-tablero" href="${TABLERO_JEFE}" target="_blank" rel="noopener noreferrer">
    ${ING_CALDAS}
    <span class="it-tx"><span class="it-sobre">Abierto a todos, sin contraseña</span>
      <b>Vea cómo avanza la reconstrucción</b>
      <span class="it-de">Recorra el mapa, siga las obras y busque la sede que le interesa.</span></span>
    <span class="it-btn">Explorar el tablero ${ingIcono('flecha')}<span class="it-oc"> (se abre en otra pestaña)</span></span></a>`;
function ingMontar(cont, redibujar){
let E = ingEscenario;
if (!E || E.cont !== cont || !cont.contains(E.raiz)){
if (E) ingDesmontar(E);
cont.innerHTML = `
        <div class="in-esc">
          <div class="in-fondo" aria-hidden="true">${ING_SILUETA}</div>
          <p class="in-lema">Caldas se reconstruye, <span>sede por sede.</span></p>
          <div class="in-lado">
            <div class="in-copi" id="in-copi" hidden><p class="in-globo" id="in-globo"></p><div class="in-figura" aria-hidden="true"></div></div>
            <main class="in-raiz in-tarjeta">
              <img class="in-membrete" src="img/logo-riel.png" width="459" height="109" alt="Gobierno de Caldas, Secretaría de Educación">
              <div class="in-cuerpo"></div>
            </main>
          </div>
          ${ingTablero()}
        </div>`;
const inv = cont.querySelector('.in-tablero'), di = () => ingCopi('En el tablero están el mapa, las obras y la ficha de cada sede. Cualquiera puede verlo.', 'alegria', { antena: 'explica', senala: inv });
inv.addEventListener('mouseenter', di); inv.addEventListener('focus', di);
E = ingEscenario = { cont, raiz: cont.firstElementChild, escena: null, copi: null, vista: cont.closest('.view'), obs: null };
if (E.vista){
E.obs = new MutationObserver(() => {
if (E.vista.classList.contains('on')){ ingEncender(E); if (!E.raiz.querySelector('.in-cuerpo').firstChild && E.redibujar) E.redibujar(); }
else ingApagar(E);
});
E.obs.observe(E.vista, { attributes: true, attributeFilter: ['class'] });
}
}
E.redibujar = redibujar;
ingEncender(E);
return E.raiz.querySelector('.in-cuerpo');
}
function ingEncender(E){
if (E.vista && !E.vista.classList.contains('on')) return;
if (!E.escena && typeof ingEscena3D === 'function'){
const tarjeta = E.raiz.querySelector('.in-tarjeta');
E.escena = ingEscena3D(E.raiz.querySelector('.in-fondo'), { quieta: ingQuieto(),
centroX: w => w < 900 ? .5 : Math.max(.24, (tarjeta.getBoundingClientRect().left - 168) / 2 / w) });
}
if (!E.copi && typeof copiFigura === 'function'){
E.copi = copiFigura(E.raiz.querySelector('.in-figura'), { ancho: 170, cara: 'alegria', antena: 'reposo' });
E.raiz.querySelector('.in-copi').hidden = !E.copi;
}
}
function ingApagar(E){
if (E.escena){ E.escena.destruir(); E.escena = null; }
if (E.copi){ E.copi.quitar(); E.copi = null; }
E.raiz.querySelector('.in-cuerpo').innerHTML = '';
}
function ingDesmontar(E){
if (E.obs) E.obs.disconnect();
ingApagar(E);
if (ingEscenario === E) ingEscenario = null;
}
function ingCopi(texto, cara, op){
const E = ingEscenario, o = op || {};
if (!E || !E.copi) return;
const g = E.raiz.querySelector('.in-globo');
if (g.textContent !== texto){
g.textContent = texto;
g.classList.remove('entra'); void g.offsetWidth; g.classList.add('entra');
if (cara !== 'nomira') E.copi.hablar(Math.min(2200, texto.length * 34));
}
E.copi.cara(cara || 'alegria');
E.copi.antena(o.antena || 'reposo');
E.copi.senalar(o.senala || null);
if (o.anim) E.copi.anim(o.anim);
}
function ingCelebrar(texto, seguir){
const E = ingEscenario;
ingCopi(texto, 'alegria', { antena: 'celebra', anim: 'celebra' });
if (!E || ingQuieto()){ seguir(); return; }
if (E.escena) E.escena.celebrar();
E.raiz.classList.add('listo');
E.raiz.querySelectorAll('.in-cuerpo button, .in-cuerpo input').forEach(b => { b.disabled = true; });
const b = E.raiz.querySelector('.in-cuerpo .in-btn[type="submit"]');
if (b) b.textContent = 'Abriendo…';
setTimeout(() => { E.raiz.classList.remove('listo'); seguir(); }, 1300);
}
const ingEnfocar = el => { if (el && matchMedia('(hover: hover)').matches) el.focus({ preventScroll: true }); };
function pintarIngreso(contenedor){
const cont = contenedor;
const est = { modo: 'alcaldia', correo: '' };
function marco(interior){
const hueco = ingMontar(cont, () => dibujarModo(est.modo));
const pestana = (id, modo, ic, texto) => `<button type="button" role="tab" id="${id}" aria-controls="in-panel" aria-selected="${est.modo === modo}" tabindex="${est.modo === modo ? 0 : -1}">${ingIcono(ic)}${texto}</button>`;
hueco.innerHTML = `
        <h1>Reconstrucción de sedes educativas</h1>
        <div class="in-pestanas${VER_PUBLICO ? '' : ' dos'}" role="tablist" aria-label="¿Desde dónde ingresa?" data-modo="${est.modo}">
          ${pestana('in-sel-alcaldia', 'alcaldia', 'alcaldia', 'Alcaldía')}
          ${pestana('in-sel-interno', 'interno', 'sed', 'Secretaría')}
          ${VER_PUBLICO ? pestana('in-sel-publico', 'publico', 'mapa', 'Público') : ''}
        </div>
        <div class="in-hoja" id="in-panel" role="tabpanel" aria-labelledby="${ING_PESTANA[est.modo]}">${interior}</div>`;
const ir = (modo, conTeclado) => {
if (est.modo !== modo || conTeclado) dibujarModo(modo);
if (conTeclado) cont.querySelector('#' + ING_PESTANA[modo]).focus();
};
ING_MODOS.forEach(modo => {
const b = cont.querySelector('#' + ING_PESTANA[modo]);
b.addEventListener('click', () => ir(modo));
b.addEventListener('keydown', e => {
if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
e.preventDefault();
const i = ING_MODOS.indexOf(est.modo) + (e.key === 'ArrowRight' ? 1 : -1);
ir(ING_MODOS[(i + ING_MODOS.length) % ING_MODOS.length], true);
});
});
}
const ING_MODOS = VER_PUBLICO ? ['alcaldia', 'interno', 'publico'] : ['alcaldia', 'interno'];
const ING_PESTANA = { alcaldia: 'in-sel-alcaldia', interno: 'in-sel-interno', publico: 'in-sel-publico' };
function dibujarModo(modo){ modo === 'interno' ? dibujarCorreo() : modo === 'publico' ? dibujarPublico() : dibujarAlcaldia(); }
function dibujarPublico(){
est.modo = 'publico';
marco(`
          <p class="in-paso">Cualquier persona puede ver en el mapa cómo avanza la reconstrucción de las sedes. No necesita usuario ni contraseña.</p>
          <a class="in-btn bloque in-pub" id="in-visita" href="#publico">Entrar como visitante ${ingIcono('flecha')}</a>`);
ingCopi('Sin contraseña puede ver el mapa de la reconstrucción de las sedes.', 'alegria');
}
function dibujarAlcaldia(){
est.modo = 'alcaldia';
marco(`
          <form id="in-form-al" novalidate>
            <p class="in-error" id="in-error" role="alert" hidden></p>
            <div class="in-campo">
              <label class="in-etiqueta" for="in-usuario">Usuario</label>
              <div class="in-caja">${ingIcono('usuario')}
                <input class="in-entrada" id="in-usuario" name="usuario" type="text" autocomplete="username" aria-describedby="in-ej"
                     autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="text" maxlength="60"></div>
              <span class="in-ayuda-campo" id="in-ej">Ejemplo: alcaldiaanserma</span>
            </div>
            <div class="in-campo">
              <label class="in-etiqueta" for="in-clave">Contraseña</label>
              <div class="in-caja">${ingIcono('clave')}
                <input class="in-entrada" id="in-clave" name="clave" type="password" autocomplete="current-password"
                     autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="100">
                <button type="button" class="in-ver" id="in-ver" aria-pressed="false" aria-label="Mostrar la contraseña">${ingIcono('ojo')}<span aria-hidden="true">Mostrar</span></button></div>
            </div>
            <button type="submit" class="in-btn bloque" id="in-entrar">Entrar ${ingIcono('flecha')}</button>
          </form>
          <details class="in-ayuda">
            <summary>¿Cuál es mi usuario y mi contraseña?</summary>
            <p>El usuario es la palabra <code>alcaldia</code> seguida del nombre de su municipio, en minúsculas, sin tildes y sin espacios.
               Por ejemplo: <code>alcaldiaanserma</code>, <code>alcaldiasanjose</code>, <code>alcaldialadorada</code>.</p>
            <p>La contraseña la entrega la Secretaría de Educación. La primera vez deberá cambiarla por una propia.
               Si no la tiene o no le funciona, comuníquese con la Secretaría.</p>
          </details>`);
const usuario = cont.querySelector('#in-usuario'), clave = cont.querySelector('#in-clave');
ingBotonMostrar(cont, ['in-clave']);
cont.querySelector('#in-form-al').addEventListener('submit', e => { e.preventDefault(); entrarAlcaldia(); });
ingEnfocar(usuario);
ingCopi('¡Hola! Soy Copi. Escriba el usuario y la contraseña que le entregó la Secretaría.', 'alegria');
usuario.addEventListener('input', () => ingCopi('Es la palabra «alcaldia» y su municipio, todo junto, en minúsculas y sin tildes.', 'neutral', { antena: 'explica', senala: usuario }));
const noMiro = e => {
const mayus = !!(e.getModifierState && e.getModifierState('CapsLock'));
ingCopi(mayus ? 'Tiene activadas las mayúsculas en el teclado. Revíselo antes de seguir.' : 'Escriba con confianza: cierro los ojos para no ver su contraseña.', 'nomira', { antena: mayus ? 'aviso' : 'reposo' });
};
clave.addEventListener('focus', noMiro);
clave.addEventListener('keyup', e => { if (e.key !== 'Enter' && e.key !== 'Tab') noMiro(e); });
}
async function entrarAlcaldia(){
ingMostrarError(cont, '');
const usuario = ingNormUsuario(cont.querySelector('#in-usuario').value);
const clave = cont.querySelector('#in-clave').value;
if (!usuario || !clave){ ingMostrarError(cont, 'Escriba su usuario y su contraseña.'); return; }
const soltar = ocupar(cont.querySelector('#in-entrar'), 'Entrando…');
let r = null, falla = '';
try {
r = await backend('ingresarAlcaldia', { usuario, clave });
} catch (err) {
falla = err && err.sinConfirmar ? ING_SIN_CONFIRMAR : ING_SIN_RED;
} finally {
soltar();
}
if (falla){ ingMostrarError(cont, falla); return; }
if (!r || !r.ok){
ingMostrarError(cont, r && r.sinConfirmar ? ING_SIN_CONFIRMAR : ((r && r.error) || 'Usuario o contraseña incorrectos.'));
return;
}
const claveCampo = cont.querySelector('#in-clave');
if (claveCampo) claveCampo.value = '';
const seguir = () => ingAvisoListo(
{ token: r.token, rolBackend: r.rol, tipo: r.tipo || 'alcalde', nombre: r.nombre, alcance: r.alcance },
{ usuario: r.usuario || usuario, debe_cambiar: !!r.debe_cambiar, clave: r.debe_cambiar ? clave : '' });
if (r.debe_cambiar) seguir();
else ingCelebrar('¡Listo! Ya le abro las sedes de su municipio.', seguir);
}
function dibujarCorreo(){
est.modo = 'interno';
marco(`
          <form id="in-form-co" novalidate>
            <p class="in-error" id="in-error" role="alert" hidden></p>
            <p class="in-paso"><b>Paso 1 de 2.</b> Le enviaremos un código de 6 dígitos a su correo.</p>
            <div class="in-campo">
              <label class="in-etiqueta" for="in-correo">Correo institucional</label>
              <div class="in-caja">${ingIcono('correo')}
                <input class="in-entrada" id="in-correo" name="correo" type="email" autocomplete="username email"
                     autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="email" maxlength="120"></div>
            </div>
            <button type="submit" class="in-btn bloque" id="in-enviar">Enviar código ${ingIcono('flecha')}</button>
          </form>`);
const campo = cont.querySelector('#in-correo');
campo.value = est.correo;
cont.querySelector('#in-form-co').addEventListener('submit', e => { e.preventDefault(); enviarCodigo(); });
ingEnfocar(campo);
ingCopi('Si trabaja en la Secretaría, no necesita contraseña: escriba su correo y le llega un código.', 'alegria', { antena: 'explica' });
}
async function enviarCodigo(){
ingMostrarError(cont, '');
est.correo = cont.querySelector('#in-correo').value.trim();
if (!est.correo){ ingMostrarError(cont, 'Escriba su correo institucional.'); return; }
const soltar = ocupar(cont.querySelector('#in-enviar'), 'Enviando…');
let r = null, falla = '';
try {
r = await backend('solicitarCodigo', { correo: est.correo });
} catch (err) {
if (err && err.sinConfirmar) r = { ok: false, sinConfirmar: true };
else falla = ING_SIN_RED;
} finally {
soltar();
}
if (falla){ ingMostrarError(cont, falla); return; }
if (r && r.ok) dibujarCodigo('Si el correo está autorizado, le llegará un código. Vence en 10 minutos y es de un solo uso; si pidió varios, use el último.');
else if (r && r.sinConfirmar) dibujarCodigo(ING_SIN_CONFIRMAR_CODIGO);
else ingMostrarError(cont, (r && r.error) || 'No se pudo enviar el código. Intente de nuevo.');
}
function dibujarCodigo(texto){
marco(`
          <form id="in-form-cod" novalidate>
            <p class="in-error" id="in-error" role="alert" hidden></p>
            <p class="in-paso"><b>Paso 2 de 2.</b> Código enviado a <b>${esc(est.correo)}</b></p>
            <div class="in-campo">
              <label class="in-etiqueta" for="in-codigo">Código de 6 dígitos</label>
              <input class="in-entrada codigo" id="in-codigo" name="codigo" type="text" inputmode="numeric" aria-describedby="in-nota"
                     autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" spellcheck="false">
            </div>
            <p class="in-info" id="in-nota">${esc(texto)}</p>
            <button type="submit" class="in-btn bloque" id="in-validar">Entrar ${ingIcono('flecha')}</button>
            <button type="button" class="in-btn txt bloque" id="in-cambiar">Cambiar correo</button>
          </form>`);
cont.querySelector('#in-cambiar').addEventListener('click', () => dibujarCorreo());
cont.querySelector('#in-form-cod').addEventListener('submit', e => { e.preventDefault(); validarCodigoIng(); });
cont.querySelector('#in-codigo').focus();
ingCopi('Revise su correo y copie aquí los 6 números. Si no lo ve, mire en correo no deseado.', 'guino', { antena: 'aviso', anim: 'salta' });
}
async function validarCodigoIng(){
ingMostrarError(cont, '');
const codigo = cont.querySelector('#in-codigo').value.replace(/\s+/g, '');
if (!codigo){ ingMostrarError(cont, 'Escriba el código de 6 dígitos.'); return; }
const soltar = ocupar(cont.querySelector('#in-validar'), 'Validando…');
let r = null, falla = '';
try {
r = await backend('validarCodigo', { correo: est.correo, codigo });
} catch (err) {
falla = err && err.sinConfirmar
? 'El servidor no respondió a tiempo. Intente «Entrar» otra vez con el mismo código; si le dice que no es válido, use «Cambiar correo» y pida uno nuevo.'
: ING_SIN_RED;
} finally {
soltar();
}
if (falla){ ingMostrarError(cont, falla); return; }
if (!r || !r.ok){
ingMostrarError(cont, r && r.sinConfirmar
? 'El servidor no respondió a tiempo. Intente «Entrar» otra vez con el mismo código; si le dice que no es válido, use «Cambiar correo» y pida uno nuevo.'
: ((r && r.error) || 'Código inválido o vencido.'));
return;
}
ingCelebrar('¡Listo! Ya le abro el sistema.', () => ingAvisoListo(
{ token: r.token, rolBackend: r.rol, tipo: r.tipo || '', nombre: r.nombre, alcance: r.alcance, area: String(r.area || '') },
{ correo: est.correo, debe_cambiar: false }));
}
dibujarAlcaldia();
}
function ingReglas(actual, nueva, repetir, previa){
return [
{ ok: nueva.length >= 6, texto: 'Al menos 6 caracteres' },
{ ok: !!nueva && nueva !== actual, texto: previa ? 'Distinta de la temporal' : 'Distinta de la contraseña actual' },
{ ok: !!nueva && nueva === repetir, texto: 'Las dos contraseñas nuevas coinciden' },
];
}
function pintarCambioClave(contenedor, alListo, opc){
const o = opc || {};
const obligatorio = o.obligatorio !== false;
const token = o.token || (typeof sesion !== 'undefined' && sesion && sesion.token) || '';
const previa = obligatorio ? String(o.claveActual || '') : '';
const interior = `
        <h${obligatorio ? 1 : 2}>${obligatorio ? 'Cree su propia contraseña' : 'Cambiar mi contraseña'}</h${obligatorio ? 1 : 2}>
        <p class="in-sub">${obligatorio
? 'Se la pedimos porque es su primer ingreso o porque la Secretaría le dio una contraseña temporal. Escriba una nueva que solo usted conozca: con ella entrará de ahora en adelante.'
: 'Escriba la contraseña actual y la nueva.'}</p>
        <form id="in-form-cl" novalidate>
          <p class="in-error" id="in-error" role="alert" hidden></p>
          <div class="in-campo"${previa ? ' hidden' : ''}>
            <label class="in-etiqueta" for="in-actual">${obligatorio ? 'Contraseña temporal (la que le entregaron)' : 'Contraseña actual'}</label>
            <input class="in-entrada" id="in-actual" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" maxlength="100">
          </div>
          <div class="in-campo">
            <label class="in-etiqueta" for="in-nueva">Contraseña nueva</label>
            <input class="in-entrada" id="in-nueva" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" maxlength="100" aria-describedby="in-reglas">
          </div>
          <div class="in-campo">
            <label class="in-etiqueta" for="in-repetir">Repita la contraseña nueva</label>
            <input class="in-entrada" id="in-repetir" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" maxlength="100">
          </div>
          <ul class="in-reglas" id="in-reglas" aria-label="Requisitos de la contraseña nueva"></ul>
          <label class="in-mostrar"><input type="checkbox" id="in-ver"> Mostrar las contraseñas</label>
          <div class="in-acciones">
            <button type="submit" class="in-btn" id="in-guardar">Guardar contraseña nueva</button>
            ${obligatorio ? (o.alCancelar ? '<button type="button" class="in-btn txt" id="in-cancelar">Volver al ingreso</button>' : '')
: '<button type="button" class="in-btn sec" id="in-cancelar">Cancelar</button>'}
          </div>
        </form>`;
if (obligatorio) ingMontar(contenedor, o.alCancelar).innerHTML = `<div class="in-clave">${interior}</div>`;
else contenedor.innerHTML = `<div class="in-raiz in-clave in-suelta">${interior}</div>`;
const cont = contenedor;
const $ = id => cont.querySelector('#' + id);
if (previa) $('in-actual').value = previa;
ingBotonMostrar(cont, ['in-actual', 'in-nueva', 'in-repetir']);
function repintar(){
const reglas = ingReglas($('in-actual').value, $('in-nueva').value, $('in-repetir').value, previa);
$('in-reglas').innerHTML = reglas.map(r => `<li class="${r.ok ? 'ok' : ''}"><span class="sr-in">${r.ok ? 'Cumple: ' : 'Falta: '}</span>${esc(r.texto)}</li>`).join('');
return reglas;
}
['in-actual', 'in-nueva', 'in-repetir'].forEach(id => $(id).addEventListener('input', repintar));
if (obligatorio){
ingCopi(previa ? 'Ahora cree su propia contraseña. Escríbala dos veces.' : 'Primero, la contraseña que le entregaron. Después, una nueva que solo usted conozca.', 'alegria', { antena: 'explica' });
$('in-nueva').addEventListener('focus', () => $('in-error').hidden && ingCopi('Elija una que pueda recordar. No miro mientras la escribe.', 'nomira'));
['in-actual', 'in-nueva', 'in-repetir'].forEach(id => $(id).addEventListener('input', () => ingCopi('Escriba con confianza: cierro los ojos para no ver su contraseña.', 'nomira')));
}
repintar();
const cancelar = $('in-cancelar');
if (cancelar) cancelar.addEventListener('click', () => { if (typeof o.alCancelar === 'function') o.alCancelar(); });
$('in-form-cl').addEventListener('submit', async e => {
e.preventDefault();
ingMostrarError(cont, '');
const actual = $('in-actual').value, nueva = $('in-nueva').value;
if (!actual){ ingMostrarError(cont, 'Escriba la contraseña actual.'); $('in-actual').focus(); return; }
const faltan = repintar().filter(r => !r.ok);
if (faltan.length){ ingMostrarError(cont, 'Aún no cumple: ' + faltan.map(r => r.texto.toLowerCase()).join('; ') + '.'); $('in-nueva').focus(); return; }
if (!token){ ingMostrarError(cont, 'Su sesión no está activa. Vuelva a ingresar.'); return; }
const soltar = ocupar($('in-guardar'), 'Guardando…');
let r = null, falla = '';
try {
r = await backend('cambiarClave', { token, clave_actual: actual, clave_nueva: nueva });
} catch (err) {
falla = err && err.sinConfirmar
? 'El servidor tardó y no se pudo confirmar el cambio. Intente ingresar con la contraseña nueva; si no funciona, con la anterior.'
: ING_SIN_RED;
} finally {
soltar();
}
if (falla){ ingMostrarError(cont, falla); return; }
if (!r || !r.ok){
ingMostrarError(cont, r && r.sinConfirmar
? 'No se pudo confirmar el cambio. Intente ingresar con la contraseña nueva; si no funciona, con la anterior.'
: ((r && r.error) || 'No se pudo cambiar la contraseña.'));
return;
}
$('in-actual').value = ''; $('in-nueva').value = ''; $('in-repetir').value = '';
avisar('Su contraseña se cambió correctamente.', 'ok');
const seguir = () => { if (typeof alListo === 'function') alListo(r.token || token); };
if (obligatorio) ingCelebrar('¡Muy bien! Su contraseña quedó guardada.', seguir); else seguir();
});
obligatorio ? ingEnfocar($(previa ? 'in-nueva' : 'in-actual')) : $('in-actual').focus();
}
;
const MK_ICONOS = {
menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>', cerrar: '<path d="m6 6 12 12M18 6 6 18"/>', flecha: '<path d="m7 10 5 5 5-5"/>',
inicio: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>',
escuela: '<path d="M3.5 20V11l8.5-5 8.5 5v9zM12 6V2.5h4v2.2h-4M9.8 20v-4.5h4.4V20M7 13.2h.1M17 13.2h.1"/><circle cx="12" cy="11.4" r="1.3"/>',
corte: '<path d="M8 4.5H5.5V21h13V4.5H16M8.5 3h7v3.2h-7zM8.8 13.5l2.2 2.2 4.4-4.6"/>',
avance: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 5.5"/>',
tabla: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.8"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
tablero: '<path d="M4 20V11M10 20V5M16 20v-7M21.5 20.5h-19"/>',
mapa: '<path d="m3.5 6.5 5.5-2 6 2.5 5.5-2v13L15 20l-6-2.5-5.5 2zM9 4.5v13M15 7v13"/>',
historia: '<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5M12 7.5V12l3 2"/>',
documento: '<path d="M6 3.5h8l4.5 4.5v12.5H6zM13.5 3.5v5h5M9 13h6M9 16.5h6"/>',
municipios: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
dinero: '<rect x="3" y="6.5" width="18" height="11" rx="1.8"/><circle cx="12" cy="12" r="2.6"/><path d="M6.3 12h.1M17.7 12h.1"/>',
verificar: '<path d="M12 3.2 19.5 6v5.5c0 4.6-3.1 7.7-7.5 9.3-4.4-1.6-7.5-4.7-7.5-9.3V6zM8.8 12l2.3 2.3 4.3-4.5"/>',
cargar: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 15v4.5h15V15"/>', descargar: '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M4.5 16.5v3h15v-3"/>',
lotes: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.3 12 20.8l8.5-4.5"/>',
alerta: '<path d="M12 4 21 19.5H3zM12 10v4.5M12 17v.1"/>', bien: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.6 2.6 4.8-5.2"/>',
usuarios: '<circle cx="9.5" cy="8.5" r="3.3"/><path d="M3.5 19.5c0-3.4 2.6-5.3 6-5.3s6 1.9 6 5.3M15.5 5.6a3.1 3.1 0 0 1 0 5.8M17.5 14.6c2 .7 3 2.4 3 4.9"/>',
clave: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.8"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5M12 14.2v2.2"/>',
video: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.6v6.8l5.4-3.4z"/>', copi: '<rect x="5" y="7.5" width="14" height="12" rx="3.5"/><path d="M12 7.5V4M9 12.5h.1M15 12.5h.1M9.8 16h4.4"/>',
salir: '<path d="M10 4.5H5v15h5M14.5 8l4 4-4 4M18.5 12H9.5"/>', lapiz: '<path d="m5 19 1-4.2L16 4.8l3.2 3.2-10 10zM14 6.8 17.2 10"/>',
sello: '<circle cx="12" cy="9.5" r="6"/><path d="m9.5 9.6 1.8 1.8 3.3-3.5M8.5 14.5 7 21l5-2.6L17 21l-1.5-6.5"/>',
donante: '<path d="M12 19.5s-7.5-4.4-7.5-9.9A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.2c0 5.5-7.5 9.9-7.5 9.9z"/>',
bitacora: '<path d="M5 4.5h10.5L19 8v11.5H5zM8.5 9h4M8.5 12.5h7M8.5 16h7"/>', telefono: '<path d="M6 4h3.2l1.6 4.2-2 1.4a11 11 0 0 0 5.6 5.6l1.4-2 4.2 1.6V18c0 1.1-.9 2-2 2A14 14 0 0 1 4 6c0-1.1.9-2 2-2z"/>',
calendario: '<rect x="4" y="5.5" width="16" height="14.5" rx="1.8"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>', rector: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.8 3-6 7-6s7 2.2 7 6"/>',
firma: '<path d="M4 19.5h16M5 15.5c3-1 4-10 6.5-10 2 0 .5 7-1 8.5 2-1 3-3 4-3s.5 2.5 1.5 2.5S18 12 19 12"/>', izq: '<path d="m14.5 6-6 6 6 6"/>', der: '<path d="m9.5 6 6 6-6 6"/>',
};
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MK_ICONOS[n] || ''}</svg>`;
const MK_MENU_SED = [
{ v: ['inicio', 'Inicio', 'inicio'] },
{ t: 'El trabajo de hoy', v: [['avance2', 'Avance por municipio', 'avance', '', 'Avance'], ['autoriza', 'Autorización de sedes', 'sello', '', 'Autorizar'], ['donantes', 'Donantes', 'donante'], ['llamadas', 'Lista de llamadas', 'telefono', '', 'Llamadas']] },
{ t: 'Las sedes', v: [['plan', 'Tabla del plan', 'tabla', '', 'Tabla'], ['tablero3d', 'Tablero de Caldas', 'tablero', '', 'Tablero']] },
{ t: 'Consulta y control', v: [['cifras', 'Cifras para oficios', 'tabla', '', 'Cifras'], ['historia', 'Historia de la reconstrucción', 'historia', '', 'Historia'], ['cortes', 'Cortes', 'corte'],
['usuarios', 'Usuarios', 'usuarios'], ['bitacora', 'Bitácora', 'bitacora'], ['resumen', 'Resumen de los lunes', 'calendario', '', 'Lunes']] },
{ t: 'Presupuestos', v: [['sedes', 'Sedes', 'escuela'], ['tablero', 'Tablero de presupuestos', 'tablero', '', 'Tablero'],
['verif', 'Verificación', 'verificar'], ['cargas', 'Cargas', 'cargar'], ['lotes', 'Lotes', 'lotes'], ['hallazgos', 'Hallazgos', 'alerta']] },
];
const MK_PASOS = {};
const MK_MENU_ALCALDE = [
{ v: ['inicio', 'Inicio', 'inicio'] },
{ t: 'Su tarea', v: [['corte2', 'Certificación', 'firma', '', 'Certificar']] },
{ t: 'Sus sedes', v: [['autoriza', 'Soportes y autorización', 'sello', '', 'Soportes'], ['plan', 'Sus sedes en el plan', 'tabla', '', 'Plan'],
['tablero3d', 'Tablero de Caldas', 'tablero', '', 'Tablero'], ['cortes', 'Cortes', 'corte'], ['historia', 'Historia de la reconstrucción', 'historia', '', 'Historia']] },
];
const MK_MENU_OTROS = [{ v: ['inicio', 'Inicio', 'inicio'] }, { v: ['sedes', 'Mis sedes', 'escuela'] }];
const MK_CLAVE = 'rs-menu';
let mkRolDibujado = null, mkVentanas = [];
const mkConteos = {}, mkHechos = {};
function mkLeer(){ try { return JSON.parse(localStorage.getItem(MK_CLAVE)) || {}; } catch (e) { return {}; } }
function mkGuardar(o){ try { localStorage.setItem(MK_CLAVE, JSON.stringify(Object.assign(mkLeer(), o))); } catch (e) { } }
function mkVistaHtml([v, t, i, paso, corto]){
const id = v === 'verif' ? ' id="riel-cand-verif"' : v === 'hallazgos' ? ' id="riel-cand-hallazgos"' : '';
const cl = paso || v, c = mkConteos[cl];
return `<a href="#" class="mk-vista" data-mod="${v}"${paso ? ` data-paso="${paso}"` : ''}>${paso ? `<span class="mk-paso">${MK_PASOS[paso]}</span>` : ic(i)}
      <span class="tx" data-largo="${t}" data-corto="${corto || t}">${t}</span><span class="mk-c${id ? ' p oculto' : c && c.p ? ' p' : ''}"${id} data-c="${cl}">${c ? esc(c.t) : ''}</span></a>`;
}
function marcoMenu(R, mod){
const nav = document.getElementById('riel');
if (mkRolDibujado !== rol){
mkRolDibujado = rol;
const menu = rol === 'alcalde' ? MK_MENU_ALCALDE : R.interno ? MK_MENU_SED : MK_MENU_OTROS;
nav.querySelector('#mk-opciones').innerHTML = menu.map(g => {
if (!g.t) return R.ve.includes(g.v[0]) ? mkVistaHtml(g.v) : '';
const vs = g.v.filter(x => R.ve.includes(x[0]));
return vs.length ? `<div class="mk-grupo"><h2 class="mk-tit">${g.t}</h2>${vs.map(mkVistaHtml).join('')}</div>` : '';
}).join('');
const infVe = { infra: [['inicio', 'Inicio', 'inicio'], ['autoriza', 'Autorizar', 'sello'], ['plan', 'Plan', 'tabla'], ['tablero3d', 'Tablero', 'tablero']],
consulta: [['inicio', 'Inicio', 'inicio'], ['avance2', 'Avance', 'avance'], ['plan', 'Plan', 'tabla'], ['tablero3d', 'Tablero', 'tablero']] }[rol];
const inf = infVe ? infVe : rol === 'alcalde' ? [['inicio', 'Inicio', 'inicio'], ['corte2', 'Certificar', 'firma'], ['plan', 'Mis sedes', 'tabla'], VER_AUTORIZACION ? ['autoriza', 'Soportes', 'sello'] : ['tablero3d', 'Tablero', 'tablero']]
: R.interno ? [['inicio', 'Inicio', 'inicio'], ['avance2', 'Avance', 'avance'], ['plan', 'Plan', 'tabla'], VER_AUTORIZACION ? ['autoriza', 'Autorizar', 'sello'] : ['tablero3d', 'Tablero', 'tablero']] : MK_MENU_OTROS.map(x => x.v);
document.getElementById('mk-inf').innerHTML = inf.filter(x => R.ve.includes(x[0])).map(([v, t, i]) => `<a href="#" data-mod="${v}">${ic(i)}${t}</a>`).join('');
Object.keys(mkHechos).forEach(p => menuPaso(p, mkHechos[p]));
mkRotulos();
}
const pasoAct = typeof c2PasoActual === 'function' ? c2PasoActual() : '';
document.querySelectorAll('#riel a[data-mod],#mk-inf a[data-mod]').forEach(a => {
const s = a.dataset.mod === mod && (!a.dataset.paso || a.dataset.paso === pasoAct);
a.classList.toggle('sel', s);
if (s) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
});
}
const mkAngosta = () => matchMedia('(max-width:900px)').matches;
function mkRotulos(){
const pl = document.getElementById('mk-shell').classList.contains('mk-plegado') && !mkAngosta();
document.querySelectorAll('#riel .tx[data-largo]').forEach(x => { x.textContent = pl ? x.dataset.corto : x.dataset.largo; });
}
function menuConteo(clave, texto, pendiente){
mkConteos[clave] = { t: String(texto ?? ''), p: !!pendiente };
const e = document.querySelector(`#riel [data-c="${clave}"]`);
if (e){ e.textContent = mkConteos[clave].t; e.classList.toggle('p', !!pendiente); }
}
function menuPaso(paso, hecho){
mkHechos[paso] = !!hecho;
const e = document.querySelector(`#riel [data-paso="${paso}"] .mk-paso`);
if (e){ e.classList.toggle('ok', !!hecho); e.textContent = hecho ? '✓' : MK_PASOS[paso]; }
}
function menuTarjeta(html){ const e = document.getElementById('mk-tarjeta'); if (e) e.innerHTML = html || ''; }
function marcoOlvidar(){
mkRolDibujado = null;
[mkConteos, mkHechos].forEach(o => Object.keys(o).forEach(k => delete o[k]));
menuTarjeta(''); mkVentanas.slice().forEach(v => v.cerrar(true));
}
function marcoArmar(){
const shell = document.getElementById('mk-shell'), menu = document.getElementById('btn-menu'), av = document.getElementById('av'), caja = document.getElementById('mk-caja');
document.querySelectorAll('#mk-shell [data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)));
if (mkLeer().plegado) shell.classList.add('mk-plegado');
const estado = () => menu.setAttribute('aria-expanded', String(mkAngosta() ? shell.classList.contains('menu-abierto') : !shell.classList.contains('mk-plegado')));
const cerrarCajon = () => { shell.classList.remove('menu-abierto'); estado(); };
const cerrarCaja = foco => { if (caja.hidden) return; caja.hidden = true; av.setAttribute('aria-expanded', 'false'); if (foco) av.focus(); };
estado();
menu.addEventListener('click', () => {
if (mkAngosta()) shell.classList.toggle('menu-abierto');
else mkGuardar({ plegado: shell.classList.toggle('mk-plegado') });
mkRotulos(); estado();
});
matchMedia('(max-width:900px)').addEventListener('change', () => { cerrarCajon(); mkRotulos(); });
document.getElementById('mk-velo').addEventListener('click', cerrarCajon);
document.getElementById('mk-inicio').addEventListener('click', e => { e.preventDefault(); irA(ROLES[rol].ve.includes('inicio') ? 'inicio' : ROLES[rol].ve[0]); });
const navegar = async e => {
const a = e.target.closest('a[data-mod]');
if (!a) return;
e.preventDefault(); cerrarCajon();
await irA(a.dataset.mod);
if (a.dataset.paso && vista === 'corte2' && typeof c2AbrirPaso === 'function') c2AbrirPaso(a.dataset.paso);
};
document.getElementById('riel').addEventListener('click', navegar);
document.getElementById('mk-inf').addEventListener('click', navegar);
av.addEventListener('click', () => { caja.hidden = !caja.hidden; av.setAttribute('aria-expanded', String(!caja.hidden)); if (!caja.hidden) caja.querySelector('button:not(.oculto)').focus(); });
caja.addEventListener('click', e => { if (e.target.closest('button')) cerrarCaja(false); });
document.addEventListener('click', e => { if (!e.target.closest('.mk-usuario')) cerrarCaja(false); });
document.addEventListener('keydown', e => {
if (e.key !== 'Escape' || e.defaultPrevented) return;
const dlg = document.getElementById('dlg');
if (dlg && !dlg.classList.contains('oculto')) return;
if (mkVentanas.length){ e.preventDefault(); mkVentanas[mkVentanas.length - 1].cerrar(); return; }
cerrarCaja(true);
if (shell.classList.contains('menu-abierto')){ cerrarCajon(); menu.focus(); }
});
}
function encabezado(o){
return `<header class="pt"><div class="pt-tx"><h1>${o.icono ? ic(o.icono) : ''}<span>${o.titulo}</span></h1>${o.sub ? `<p>${o.sub}</p>` : ''}</div>${o.acciones ? `<div class="pt-acc">${o.acciones}</div>` : ''}</header>`;
}
function ventana(o){
const el = document.createElement('div'), antes = document.activeElement, fondo = document.getElementById('v-shell');
el.className = 'vt';
if (o.ancho) el.style.setProperty('--vt-ancho', o.ancho + 'px');
el.innerHTML = `<div class="vt-caja" role="dialog" aria-modal="true" tabindex="-1" aria-label="${esc(o.titulo || 'Detalle')}"><div class="vt-cab"><div><h2>${esc(o.titulo || '')}</h2><p>${esc(o.sub || '')}</p></div>
      <button type="button" class="mk-r" data-vt-cerrar aria-label="Cerrar la ventana">${ic('cerrar')}</button></div><div class="vt-cuerpo">${o.html || ''}</div><div class="vt-pie">${o.pie || ''}</div></div>`;
fondo.parentElement.appendChild(el);
const V = { el, cuerpo: el.querySelector('.vt-cuerpo'), pie: el.querySelector('.vt-pie'),
titulo(t, s){ el.querySelector('h2').textContent = t; el.querySelector('.vt-cab p').textContent = s || ''; el.querySelector('.vt-caja').setAttribute('aria-label', t); },
async cerrar(forzar){
if (V.cerrada || V.cerrando) return;
if (!forzar && o.antesDeCerrar){ V.cerrando = true; let ok; try { ok = await o.antesDeCerrar(); } finally { V.cerrando = false; } if (ok === false) return; }
V.cerrada = true; mkVentanas = mkVentanas.filter(x => x !== V); el.remove();
const arriba = mkVentanas[mkVentanas.length - 1];
if (arriba) arriba.el.inert = false; else { fondo.inert = false; document.documentElement.style.overflow = ''; }
if (antes && antes.isConnected) antes.focus({ preventScroll: true });
if (o.alCerrar) o.alCerrar();
} };
mkVentanas.forEach(x => { x.el.inert = true; });
mkVentanas.push(V); fondo.inert = true; document.documentElement.style.overflow = 'hidden';
let abajo = null;
el.addEventListener('pointerdown', e => { abajo = e.target; });
el.addEventListener('click', e => { if ((e.target === el && abajo === el) || e.target.closest('[data-vt-cerrar]')) V.cerrar(); });
el.querySelector('.vt-caja').focus({ preventScroll: true });
return V;
}
;
let moduloPintado = null;
let ingresoPintado = false;
let copiListo = false;
const COPI_PANTALLA = { inicio: 'inicio', tablero3d: 'tablero', plan: 'tabla', corte2: 'corte2', avance2: 'corte2', cortes: 'cortes', historia: 'historia',
autoriza: 'autoriza', donantes: 'donantes', adopte: 'donantes', bitacora: 'bitacora',
llamadas: 'llamadas', cifras: 'cifras', resumen: 'resumen' };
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
llamadas: () => pintarLlamadas(contModulo('cont-llamadas')),
cifras: () => pintarCifras(contModulo('cont-cifras')),
resumen: () => pintarResumen(contModulo('cont-resumen')),
inicioSed: () => pintarInicioSed(contModulo('cont-inicio-sed')),
inicioAlcalde: () => pintarInicioAlcalde(contModulo('cont-inicio-alcalde')),
clave: () => pintarCambioClave(contModulo('cont-clave'), tokenNuevo => {
sesion.token = tokenNuevo;
guardarLocal(CLAVE_SESION, { sesion, correo: correoActual });
avisar('Su contraseña quedó cambiada.', 'ok');
irA('inicio');
}, { obligatorio: false, alCancelar: () => irA('inicio') }),
};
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
async function puedeSalirDeModulo(destino){
if (vista !== 'plan' || destino === 'plan' || typeof planHayCambios !== 'function' || !planHayCambios()) return true;
return await confirmar({ titulo: 'Tiene cambios sin guardar en la tabla',
html: '<p>Si sale ahora, los cambios que no ha guardado se pierden. Use «Guardar» en la barra de cambios para conservarlos.</p>',
aceptar: 'Salir sin guardar', peligro: true });
}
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
function pintarIngresoSiHaceFalta(){
salirDeModulo(moduloPintado);
moduloPintado = null;
if (ingresoPintado || typeof pintarIngreso !== 'function') return;
ingresoPintado = true;
pintarIngreso(document.getElementById('ingreso2'));
}
async function ingresoListo(datos, extra){
if (typeof pintar !== 'function' && window.restoListo){ avisar('Ingreso correcto. Terminando de cargar el sistema…'); await window.restoListo; }
const x = extra || {};
if (x.debe_cambiar){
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
;
if (!location.hash && !restaurarSesion()) pintarIngresoSiHaceFalta();
window.restoListo = new Promise(si => {
let intento = 0;
const pedir = () => {
const s = document.createElement('script');
s.src = 'js/todo.js?v=65' + (intento ? '&r=' + intento : '');
s.onload = () => { redLentos = Math.max(0, redLentos - (intento ? 1 : 0)); redAviso(); si(); };
s.onerror = () => {
s.remove(); if (!intento){ redLentos++; redAviso(); }
intento++; const seguir = () => setTimeout(pedir, Math.min(15000, 2000 * intento));
if (navigator.onLine === false) addEventListener('online', seguir, { once: true }); else seguir();
};
document.body.appendChild(s);
};
pedir();
});
