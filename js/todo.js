var ROL_TXT = { ADMINISTRADOR: 'Administrador', VERIFICADOR: 'Verificador', RESPONSABLE_SEDE: 'Responsable de sede', CONSULTA: 'Consulta' };
let USUARIOS_LISTA = [];
let usuFiltroEstado = 'todos', usuFiltroTipo = 'todos', usuTexto = '';
const usuActivo = u => u.activo === true || String(u.activo).toUpperCase() === 'TRUE';
const usuGrupo = u => u.rol === 'RESPONSABLE_SEDE' ? (u.tipo === 'alcalde' ? 'alcalde' : 'rector') : 'interno';
const USU_FILTROS_ESTADO = { todos: ['Todos', () => true], activos: ['Activos', usuActivo], inactivos: ['Inactivos', u => !usuActivo(u)] };
const USU_FILTROS_TIPO = { todos: ['Todos los tipos', () => true], alcalde: ['Alcaldes', u => usuGrupo(u) === 'alcalde'],
rector: ['Rectores', u => usuGrupo(u) === 'rector'], interno: ['Secretaría', u => usuGrupo(u) === 'interno'] };
const usuNorm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function municipiosCatalogo(){
const lista = SEDES && SEDES.length ? SEDES.map(s => s.municipio) : CONF ? CONF.municipios.map(m => m.municipio)
: USUARIOS_LISTA.filter(u => u.tipo === 'alcalde').map(u => u.alcance);
return [...new Set(lista.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}
async function cargarUsuarios(){
cerrarClaveTemporal();
const tbody = document.getElementById('usuarios-tbody');
let r;
try { r = await backend('listarUsuarios', { token: sesion.token }); }
catch (err) { tbody.innerHTML = '<tr><td colspan="5" style="color:var(--err)">No se pudo contactar el servidor.</td></tr>'; return; }
if (vista !== 'usuarios') return;
if (!r.ok){
tbody.innerHTML = `<tr><td colspan="5" style="color:var(--err)">${esc(r.error || 'No se pudo cargar Usuarios.')}</td></tr>`;
return;
}
pintarUsuariosReal(r.usuarios || []);
}
function pintarUsuariosReal(usuarios){
USUARIOS_LISTA = usuarios;
pintarCifrasUsuarios();
pintarTablaUsuarios();
}
function pintarCifrasUsuarios(){
const cont = document.getElementById('usuarios-cifras');
if (!cont) return;
const lista = USUARIOS_LISTA, act = lista.filter(u => usuActivo(u) && !usuSinInfra(u));
const munis = municipiosCatalogo();
const conAlcalde = new Set(act.filter(u => usuGrupo(u) === 'alcalde').map(u => u.alcance));
const sinAlcalde = munis.filter(m => !conAlcalde.has(m));
const sed = lista.filter(u => usuGrupo(u) === 'interno');
const correosAlcalde = act.filter(u => usuGrupo(u) === 'alcalde').length;
const alcaldes = munis.length
? `<div class="uc ${sinAlcalde.length ? 'falta' : 'ok'}"><span>Municipios con alcalde activo</span><b>${munis.length - sinAlcalde.length}<small>de ${munis.length}</small></b>
          <p>${sinAlcalde.length ? `Sin alcalde activo: <strong>${sinAlcalde.map(esc).join(', ')}</strong>.` : `Todos tienen al menos un correo activo (${correosAlcalde} correo${correosAlcalde === 1 ? '' : 's'}).`}</p></div>`
: `<div class="uc"><span>Alcaldes activos</span><b>${correosAlcalde}</b><p>Correos de alcalde que pueden entrar.</p></div>`;
cont.innerHTML =
`<div class="uc"><span>Usuarios activos</span><b>${formatNum(act.length, 0)}<small>de ${formatNum(lista.length, 0)}</small></b><p>Pueden entrar hoy.</p></div>` + alcaldes +
`<div class="uc"><span>Personal de la Secretaría</span><b>${sed.filter(u => usuActivo(u) && !usuSinInfra(u)).length}<small>activos</small></b><p>Administrador, Verificador y Consulta.</p></div>`;
}
function pintarTablaUsuarios(){
const tbody = document.getElementById('usuarios-tbody');
const usuarios = USUARIOS_LISTA;
if (usuarios.length === 0){
tbody.innerHTML = '<tr><td colspan="5" style="color:var(--tx-sec)">Sin usuarios.</td></tr>';
return;
}
const coincide = u => !usuTexto || usuNorm(`${u.nombre} ${u.correo} ${u.alcance}`).includes(usuNorm(usuTexto));
const base = usuarios.filter(coincide);
const fE = USU_FILTROS_ESTADO[usuFiltroEstado][1], fT = USU_FILTROS_TIPO[usuFiltroTipo][1];
const contE = document.getElementById('usuarios-f-estado'), contT = document.getElementById('usuarios-f-tipo');
if (contE) contE.innerHTML = Object.entries(USU_FILTROS_ESTADO).map(([k, [tx, f]]) =>
`<button type="button" class="chip" data-usu-estado="${k}" aria-pressed="${k === usuFiltroEstado}">${tx} <b>${base.filter(fT).filter(f).length}</b></button>`).join('');
if (contT) contT.innerHTML = Object.entries(USU_FILTROS_TIPO).map(([k, [tx, f]]) =>
`<button type="button" class="chip" data-usu-tipo="${k}" aria-pressed="${k === usuFiltroTipo}">${tx} <b>${base.filter(fE).filter(f).length}</b></button>`).join('');
const filas = base.filter(fE).filter(fT);
const n = document.getElementById('usuarios-n');
if (n) n.textContent = filas.length === usuarios.length ? formatNum(usuarios.length, 0) : `${formatNum(filas.length, 0)} de ${formatNum(usuarios.length, 0)}`;
if (!filas.length){ tbody.innerHTML = '<tr><td colspan="5" class="vacio-tx">Ningún usuario coincide con la búsqueda y los filtros.</td></tr>'; return; }
tbody.innerHTML = filas.map(u => {
const activo = usuActivo(u), sinInfra = activo && usuSinInfra(u);
const ambito = u.rol === 'RESPONSABLE_SEDE'
? (u.tipo === 'alcalde' ? `Municipio: ${esc(u.alcance)}` : `${String(u.alcance || '').split('|').filter(Boolean).length} sede(s)`)
: 'Todo Caldas';
return `<tr class="${activo ? '' : 'inactivo'}">
        <td><strong>${esc(u.nombre)}</strong><br><span class="hace">${esc(u.correo)}</span></td>
        <td><span class="usu-rol">${esc(ROL_TXT[u.rol] || u.rol)}</span></td>
        <td>${ambito}${u.rol === 'VERIFICADOR' ? `<label class="usu-area">${VER_AUTORIZACION ? 'Autorización de sedes' : 'Área'}<select data-correo="${esc(u.correo)}" onchange="cambiarAreaUsuarioUI(this.dataset.correo, this)">${usuAreas(u).map(([k, t]) => `<option value="${k}"${String(u.area || '') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}</td>
        <td><span class="est ${activo && !sinInfra ? 'e-apr c-car' : 'e-pend'}">${sinInfra ? 'Sin acceso' : activo ? 'Activo' : 'Inactivo'}</span></td>
        <td><div class="usu-acc">${activo && usuGrupo(u) === 'alcalde' && u.usuario ? `<button class="b sec mini" type="button" data-usuario="${esc(u.usuario)}" onclick="claveTemporalUsuarioUI(this.dataset.usuario, this)">Clave temporal</button>` : ''}<button class="b ${activo ? 'sec ' : ''}mini" type="button" data-correo="${esc(u.correo)}" onclick="toggleActivoUsuarioUI(this.dataset.correo, ${!activo}, this)">${activo ? 'Desactivar' : 'Activar'}</button></div></td>
      </tr>`;
}).join('');
}
const USU_AREAS = [['', 'Solo sube soportes'], ['INFRAESTRUCTURA', 'Infraestructura: da el concepto'], ['PLANEACION', 'Planeación: decide y certifica']];
const usuSinInfra = u => !INFRA_ACTIVA && u.rol === 'VERIFICADOR' && String(u.area || '').trim().toUpperCase() === 'INFRAESTRUCTURA';
const usuAreas = u => (VER_AUTORIZACION ? USU_AREAS : [['', 'Sin área'], ['INFRAESTRUCTURA', 'Infraestructura'], ['PLANEACION', 'Planeación']])
.filter(a => INFRA_ACTIVA || a[0] !== 'INFRAESTRUCTURA' || usuSinInfra(u)).map(a => (INFRA_ACTIVA || a[0] !== 'INFRAESTRUCTURA' ? a : [a[0], 'Infraestructura (inhabilitada)']));
async function cambiarAreaUsuarioUI(correo, sel){
const u = USUARIOS_LISTA.find(x => x.correo === correo), antes = String(u.area || '');
sel.disabled = true;
let r; try { r = await backend('actualizarUsuario', { token: sesion.token, correo, area: sel.value }); } catch (err) { r = { ok: false, error: err.message }; }
sel.disabled = false;
if (!r.ok){ sel.value = antes; return avisar(r.error || 'No se pudo guardar.', 'error'); }
u.area = sel.value; avisar('Guardado.', 'ok'); pintarCifrasUsuarios(); pintarTablaUsuarios();
}
function filtrarUsuarios(cambio){
if (cambio.estado) usuFiltroEstado = cambio.estado;
if (cambio.tipo) usuFiltroTipo = cambio.tipo;
if (cambio.texto !== undefined) usuTexto = cambio.texto;
pintarTablaUsuarios();
}
function mostrarFormularioUsuario(){
document.getElementById('usuario-form').classList.remove('oculto');
document.getElementById('uf-error').classList.add('oculto');
actualizarCamposUsuarioForm();
}
function actualizarCamposUsuarioForm(){
const rol = document.getElementById('uf-rol').value;
const esResponsable = rol === 'RESPONSABLE_SEDE';
document.getElementById('uf-campo-tipo').classList.toggle('oculto', !esResponsable);
document.getElementById('uf-campo-alcance').classList.toggle('oculto', !esResponsable);
const tipo = document.getElementById('uf-tipo').value;
const esAlcalde = esResponsable && tipo === 'alcalde';
const ayudaNombre = document.getElementById('uf-nombre-ayuda');
if (ayudaNombre) ayudaNombre.classList.toggle('oculto', !esAlcalde);
const sel = document.getElementById('uf-municipio');
const munis = municipiosCatalogo();
const conLista = !!sel && esAlcalde && munis.length > 0;
if (sel && conLista && sel.options.length !== munis.length + 1){
sel.innerHTML = '<option value="">Elija el municipio…</option>' + munis.map(m => `<option>${esc(m)}</option>`).join('');
}
if (sel) sel.classList.toggle('oculto', !conLista);
document.getElementById('uf-alcance').classList.toggle('oculto', conLista);
if (esResponsable){
document.getElementById('uf-alcance-label').textContent = tipo === 'rector' ? 'DANE de sus sedes' : 'Municipio';
document.getElementById('uf-alcance-label').setAttribute('for', conLista ? 'uf-municipio' : 'uf-alcance');
document.getElementById('uf-alcance').placeholder = tipo === 'rector' ? 'Ej: 217013000602|217013000017' : 'Ej: AGUADAS';
const ayuda = document.getElementById('uf-alcance-ayuda');
if (ayuda) ayuda.textContent = conLista ? 'Se elige de la lista: así queda escrito igual que en el catálogo, con tilde.'
: (tipo === 'rector' ? 'Códigos DANE de 12 dígitos, separados por |.' : 'Escríbalo como en el catálogo, con tilde.');
}
}
async function crearUsuarioUI(){
const err = document.getElementById('uf-error');
err.classList.add('oculto');
const rol = document.getElementById('uf-rol').value;
const sel = document.getElementById('uf-municipio');
const conLista = !!sel && !sel.classList.contains('oculto');
const cuerpo = {
token: sesion.token,
correo: document.getElementById('uf-correo').value.trim(),
nombre: document.getElementById('uf-nombre').value.trim(),
rol: rol,
tipo: rol === 'RESPONSABLE_SEDE' ? document.getElementById('uf-tipo').value : 'interno',
alcance: rol === 'RESPONSABLE_SEDE' ? (conLista ? sel.value : document.getElementById('uf-alcance').value.trim()) : ''
};
const soltar = ocupar(document.getElementById('uf-btn-crear'), 'Creando…');
try {
const r = await backend('crearUsuario', cuerpo);
if (!r.ok){ err.textContent = r.error || 'No se pudo crear el usuario.'; err.classList.remove('oculto'); return; }
avisar(r.usuario
? `Alcaldía creada (usuario ${r.usuario}). Genere su clave temporal con el botón «Clave temporal» y entréguela por el canal de la Secretaría.`
: `Usuario ${cuerpo.correo} creado. Ya puede entrar con su correo.`, 'ok');
document.getElementById('usuario-form').classList.add('oculto');
document.getElementById('uf-correo').value = '';
document.getElementById('uf-nombre').value = '';
document.getElementById('uf-alcance').value = '';
if (sel) sel.value = '';
cargarUsuarios();
} catch (e) {
err.textContent = 'No se pudo confirmar la respuesta del servidor. El usuario pudo haber quedado creado: pulse «Actualizar» y revise la lista antes de volver a intentarlo.';
err.classList.remove('oculto');
} finally {
soltar();
}
}
async function toggleActivoUsuarioUI(correo, nuevoActivo, btn){
if (!nuevoActivo){
const ok = await confirmar({
titulo: 'Desactivar usuario',
html: `<p class="nota-dlg"><b>${esc(correo)}</b> no podrá volver a entrar. Si tiene una sesión abierta, se cierra en máximo 5 minutos. Se puede activar de nuevo cuando se quiera.</p>`,
aceptar: 'Desactivar', peligro: true,
});
if (!ok) return;
}
const soltar = ocupar(btn, nuevoActivo ? 'Activando…' : 'Desactivando…');
try {
const r = await backend('actualizarUsuario', { token: sesion.token, correo, activo: nuevoActivo });
if (!r.ok){ avisar(r.error || 'No se pudo actualizar.', 'error'); soltar(); return; }
avisar(nuevoActivo ? `${correo} quedó activo.` : `${correo} quedó inactivo.`, 'ok');
} catch (e) { avisar('No se pudo confirmar la respuesta del servidor. Pulse «Actualizar» y revise si el cambio quedó hecho antes de repetirlo.', 'error'); soltar(); return; }
cargarUsuarios();
}
async function claveTemporalUsuarioUI(usuario, btn){
const ok = await confirmar({
titulo: 'Clave temporal',
html: `<p class="nota-dlg">Se generará una clave temporal para <b>${esc(usuario)}</b>. La anterior deja de servir. ¿Continuar?</p>`,
aceptar: 'Generar clave', peligro: true,
});
if (!ok) return;
cerrarClaveTemporal();
const soltar = ocupar(btn, 'Generando…');
let r;
try { r = await backend('generarClaveTemporal', { token: sesion.token, usuario }); }
catch (e) { soltar(); return avisar('No se pudo confirmar la respuesta del servidor. Si la clave se generó, la anterior ya no sirve: genere una nueva.', 'error'); }
soltar();
if (!r || !r.ok || !r.clave) return avisar((r && r.error) || 'No se pudo generar la clave temporal.', 'error');
if (vista !== 'usuarios') return;
const panel = document.getElementById('usuario-clave');
if (!panel) return avisar('No se pudo mostrar la clave: recargue la página (caché antiguo) y genere otra.', 'error');
panel.innerHTML = `<h3>Clave temporal de <span class="usu-clave-u"></span></h3>
      <div class="usu-clave-fila"><code class="usu-clave-v" id="usuario-clave-v"></code>
        <button class="b mini" type="button" id="usuario-clave-copiar">Copiar</button></div>
      <p>Entréguela por el canal de la Secretaría. Al entrar, la alcaldía debe cambiarla.</p>
      <button class="b sec mini" type="button" id="usuario-clave-cerrar">Cerrar</button>`;
panel.querySelector('.usu-clave-u').textContent = r.usuario || usuario;
panel.querySelector('#usuario-clave-v').textContent = r.clave;
panel.querySelector('#usuario-clave-copiar').addEventListener('click', copiarClaveTemporal);
panel.querySelector('#usuario-clave-cerrar').addEventListener('click', cerrarClaveTemporal);
panel.onkeydown = e => { if (e.key === 'Escape') cerrarClaveTemporal(); };
panel.classList.remove('oculto');
panel.focus();
panel.scrollIntoView({ block: 'nearest' });
}
async function copiarClaveTemporal(){
const v = document.getElementById('usuario-clave-v');
if (!v) return;
try { await navigator.clipboard.writeText(v.textContent); avisar('Clave copiada.', 'ok'); }
catch (e) {
const sel = window.getSelection(), rg = document.createRange();
rg.selectNodeContents(v); sel.removeAllRanges(); sel.addRange(rg);
avisar('No se pudo copiar sola: la clave quedó seleccionada, copie con Ctrl+C.', 'info');
}
}
function cerrarClaveTemporal(){
const panel = document.getElementById('usuario-clave');
if (!panel || panel.classList.contains('oculto')) return;
panel.innerHTML = '';
panel.classList.add('oculto');
if (typeof vista !== 'undefined' && vista === 'usuarios'){
const b = document.querySelector('#usuarios-tbody button[data-usuario]'); if (b) b.focus();
}
}
;
function descargarCSV(nombre, encabezados, filas){
const celda = v => {
let t = v == null ? '' : String(v);
if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t;
return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};
const texto = '\uFEFF' + [encabezados].concat(filas).map(f => f.map(celda).join(';')).join('\r\n');
const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
const a = document.createElement('a');
a.href = url; a.download = nombre;
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const fechaCSV = f => { const d = new Date(f); return f && !isNaN(d) ? d.toLocaleString('sv-SE').slice(0, 16) : ''; };
const hoyArchivo = () => new Date().toLocaleDateString('sv-SE');
const slug = t => normalizar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lote';
const ENC_SEDES_CSV = ['DANE sede', 'Municipio', 'Institución', 'Sede', 'Tipo de afectación (censo)', 'Lote',
'Estado', 'Versión', 'Origen', 'Total presupuesto', 'Costo directo', 'Fecha de registro', 'Registrado por',
'Concepto', 'Fecha del concepto', 'Días esperando concepto'];
function filasSedesCSV(sedes){
return sedes.map(s => {
const p = s.presupuesto || {};
return [s.dane_sede, s.municipio, s.institucion, s.sede, s.tipo_censo, s.lote ? s.lote.nombre : '',
p.estado ? (ESTADOS_PRESUPUESTO[p.estado] || [0, p.estado])[1] : 'Sin presupuesto', p.version || '',
p.origen === 'CARGA' ? 'Carga de Excel' : (p.origen ? 'Manual' : ''),
p.total_presupuesto == null ? '' : p.total_presupuesto, p.costo_directo == null ? '' : p.costo_directo,
fechaCSV(p.fecha_creacion), p.creado_por || '', RESULTADO_TXT[p.concepto_resultado] || '',
fechaCSV(p.fecha_concepto), p.estado === 'RADICADO' ? diasDesde(p.fecha_creacion) : ''];
});
}
function exportarVista(){
if (vista === 'verif'){
const enc = ['Radicado', 'DANE sede', 'Municipio', 'Sede', 'Tipo de afectación (censo)', 'Estado', 'Versión',
'Origen', 'Total presupuesto', 'Costo directo', 'Registrado por', 'Fecha de registro', 'Días esperando concepto'];
const filas = (VERIF || []).map(p => { const s = p.sede_info || {}; return [p.id_presupuesto, p.dane_sede, s.municipio || '',
nombreSedeCorto(s), s.tipo_censo || '', (ESTADOS_PRESUPUESTO[p.estado] || [0, p.estado])[1], p.version,
p.origen === 'CARGA' ? 'Carga de Excel' : 'Manual', p.total_presupuesto, p.costo_directo, p.creado_por || '',
fechaCSV(p.fecha_creacion), p.estado === 'RADICADO' ? diasDesde(p.fecha_creacion) : '']; });
descargarCSV(`bandeja-verificacion_${hoyArchivo()}.csv`, enc, filas);
return;
}
let sedes = universo(), nombre;
if (vista === 'muni'){ sedes = sedes.filter(s => s.municipio === muniActual).filter(FILTROS_MUNI[muniFiltro][1]); nombre = slug(muniActual); }
else {
const l = LOTES.find(x => x.id_lote === universoSel);
nombre = (!ROLES[rol].interno ? 'mis-sedes' : 'todas') + (universoSel === 'dano' ? '_con-dano' : '');
if (l && ROLES[rol].interno) nombre = 'lote_' + slug(l.nombre);
}
descargarCSV(`sedes_${nombre}_${hoyArchivo()}.csv`, ENC_SEDES_CSV, filasSedesCSV(sedes));
}
;
function precargarLogoCertificado(){ return Promise.resolve(null); }
const CERT_COLUMNAS = ['N.º', 'Código DANE sede', 'Institución educativa', 'Sede', 'Nivel de afectación',
'¿Intervención?', 'Quién interviene', 'Nombre de quién interviene', 'Estado'];
const CERT_ANCHOS = [3.5, 9.5, 18, 17.5, 13.5, 9, 10.5, 11, 7.5];
const CERT_CENTRADAS = [0, 5];
function textosCertificado(cert, sedes, m){
const muni = cert.municipio;
const n = sedes.length;
const pe = (m && m.por_estado_obra) || {};
const con = m ? m.con_intervencion : sedes.filter(s => s.respuesta && s.respuesta.tiene_intervencion === CONF_SI).length;
const guion = v => v ? String(v) : '—';
return {
titulo: 'CERTIFICACIÓN DE INTERVENCIONES EN SEDES EDUCATIVAS OFICIALES',
municipio: `Municipio de ${muni} — Departamento de Caldas`,
parrafos: [
`El suscrito Alcalde Municipal de ${muni} certifica que la información relacionada en este documento, registrada ` +
`en la aplicación de la Secretaría de Educación Departamental de Caldas en atención a su oficio del ` +
`${CONFIRMACION_FECHA_OFICIO}, corresponde a la situación actual de las ${n} sedes educativas oficiales del ` +
`municipio en cuanto a las intervenciones terminadas o en proceso para atender los daños causados por el sismo del ` +
`10 de agosto de 2026.`,
'El nivel de afectación de cada sede es el registrado por la Unidad de Planeación de la Secretaría y se incluye ' +
'como referencia; no hace parte de lo que se certifica.',
],
resumen: `Resumen: ${n} sedes · ${con} con intervención (Planeación ${pe['Planeación'] || 0} · Contratación ` +
`${pe['Contratación'] || 0} · Ejecución ${pe['Ejecución'] || 0} · Terminada ${pe['Terminada'] || 0}) · ${n - con} sin intervención.`,
encabezadoTabla: `Municipio de ${muni} · Código de verificación ${cert.codigo_verificacion}`,
filas: sedes.map((s, i) => {
const r = s.respuesta || {};
const si = r.tiene_intervencion === CONF_SI;
return [String(i + 1), s.dane_sede, s.institucion, s.sede, nivelTexto(s), guion(r.tiene_intervencion),
si ? guion(r.quien_interviene) : '—', si ? guion(r.nombre_quien_interviene) : '—', si ? guion(r.estado_obra) : '—'];
}),
firma: { linea: '______________________________________', nombre: cert.alcalde,
resto: ['C.C. ______________________', `Alcalde Municipal de ${muni}`, 'Fecha de firma: ____ / ____ / ________'] },
nota: 'Este documento lo genera la aplicación con la información registrada. Puede trasladarse al formato oficial ' +
'de la alcaldía sin modificar su contenido, conservando la tabla completa y el código de verificación. Debe ' +
'firmarse y cargarse en la aplicación como un solo PDF con todas sus páginas. Si después de generarlo se modifica ' +
'cualquier dato, este documento deja de ser válido: el código de verificación cambia y se debe generar y cargar uno nuevo.',
codigo: cert.codigo_verificacion,
generado: new Date(cert.fecha).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }),
};
}
const nombreArchivoWord = cert => `Certificación de sedes ${cert.municipio} ${cert.codigo_verificacion}.docx`;
function descargarCertificadoWord(cert, sedes, m){
const url = URL.createObjectURL(new Blob([docxCertificado(cert, sedes, m)],
{ type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
const a = document.createElement('a');
a.href = url; a.download = nombreArchivoWord(cert);
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function docxCertificado(cert, sedes, m){
const t = textosCertificado(cert, sedes, m);
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/package/2006/relationships';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ANCHO_UTIL = 15840 - 2 * 794;
const body = [
wParrafo(t.titulo, { centro: true, negrita: true, tam: 12, despues: 0 }),
wParrafo(t.municipio, { centro: true, tam: 10, despues: 10 }),
...t.parrafos.map(p => wParrafo(p, { justificado: true })),
wParrafo(t.resumen, { justificado: true, negrita: true, tam: 9 }),
wTablaCertificado(t, ANCHO_UTIL),
wParrafo(t.firma.linea, { antes: 40, despues: 0, conSiguiente: true }),
wParrafo(t.firma.nombre, { negrita: true, despues: 0, conSiguiente: true }),
...t.firma.resto.map((l, i, a) => wParrafo(l, { despues: 0, conSiguiente: i < a.length - 1 })),
wParrafo(t.nota, { justificado: true, cursiva: true, tam: 8, antes: 12 }),
wParrafo([['Código de verificación: '], [t.codigo, { negrita: true }], [' · Generado por la aplicación el ' + t.generado]],
{ tam: 8, color: '555555' }),
].join('');
const documento = `${XML}<w:document xmlns:w="${W}"><w:body>${body}<w:sectPr>` +
'<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>' +
'<w:pgMar w:top="624" w:right="794" w:bottom="794" w:left="794" w:header="397" w:footer="397" w:gutter="0"/>' +
'</w:sectPr></w:body></w:document>';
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
'<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
'</Types>';
const relaciones = `${XML}<Relationships xmlns="${R}"><Relationship Id="rId1" ` +
'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
const relacionesDoc = `${XML}<Relationships xmlns="${R}"><Relationship Id="rId1" ` +
'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
const utf8 = new TextEncoder();
return zipSinComprimir([
['[Content_Types].xml', tipos], ['_rels/.rels', relaciones],
['word/document.xml', documento], ['word/_rels/document.xml.rels', relacionesDoc], ['word/styles.xml', estilos],
].map(([nombre, xml]) => ({ nombre, datos: utf8.encode(xml) })));
}
const xmlTexto = v => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function wParrafo(contenido, o = {}){
const tramos = Array.isArray(contenido) ? contenido : [[contenido]];
const ppr = (o.conSiguiente ? '<w:keepNext/>' : '') +
`<w:spacing w:before="${(o.antes || 0) * 20}" w:after="${(o.despues === undefined ? 6 : o.despues) * 20}"/>` +
(o.centro ? '<w:jc w:val="center"/>' : (o.justificado ? '<w:jc w:val="both"/>' : ''));
return `<w:p><w:pPr>${ppr}</w:pPr>${tramos.map(([texto, ot]) => wTramo(texto, Object.assign({}, o, ot))).join('')}</w:p>`;
}
function wTramo(texto, o){
const mp = o.tam ? Math.round(o.tam * 2) : 0;
const rpr = (o.negrita ? '<w:b/>' : '') + (o.cursiva ? '<w:i/>' : '') + (o.color ? `<w:color w:val="${o.color}"/>` : '') +
(mp ? `<w:sz w:val="${mp}"/><w:szCs w:val="${mp}"/>` : '');
return `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xmlTexto(texto)}</w:t></w:r>`;
}
function wTablaCertificado(t, anchoUtil){
const borde = l => `<w:${l} w:val="single" w:sz="4" w:space="0" w:color="8A9396"/>`;
const celda = (texto, o) => `<w:tc><w:tcPr><w:tcW w:w="${Math.round(o.pct * 50)}" w:type="pct"/>` +
(o.span ? `<w:gridSpan w:val="${o.span}"/>` : '') +
(o.sinBordes ? '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:right w:val="nil"/></w:tcBorders>' : '') +
(o.fondo ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fondo}"/>` : '') +
`</w:tcPr>${wParrafo(texto, { tam: 7.5, despues: 0, negrita: o.negrita, centro: o.centro, color: o.color })}</w:tc>`;
const fila = (celdas, encabezado) => `<w:tr><w:trPr><w:cantSplit/>${encabezado ? '<w:tblHeader/>' : ''}</w:trPr>${celdas}</w:tr>`;
const filaCodigo = fila(celda(t.encabezadoTabla, { pct: 100, span: CERT_COLUMNAS.length, sinBordes: true, color: '444444' }), true);
const filaTitulos = fila(CERT_COLUMNAS.map((c, i) => celda(c, { pct: CERT_ANCHOS[i], negrita: true, fondo: 'E8ECEA' })).join(''), true);
const filas = t.filas.map(f => fila(f.map((v, i) => celda(v, { pct: CERT_ANCHOS[i], centro: CERT_CENTRADAS.includes(i) })).join(''), false));
return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' +
['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borde).join('') + '</w:tblBorders>' +
'<w:tblCellMar><w:left w:w="57" w:type="dxa"/><w:right w:w="57" w:type="dxa"/></w:tblCellMar>' +
'<w:tblLook w:val="04A0"/></w:tblPr>' +
`<w:tblGrid>${CERT_ANCHOS.map(p => `<w:gridCol w:w="${Math.round(anchoUtil * p / 100)}"/>`).join('')}</w:tblGrid>` +
filaCodigo + filaTitulos + filas.join('') + '</w:tbl>' +
wParrafo('', { despues: 0 });
}
const CRC32_TABLA = (() => {
const t = new Uint32Array(256);
for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
return t;
})();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC32_TABLA[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipSinComprimir(archivos){
const ahora = new Date();
const hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
const fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
const utf8 = new TextEncoder();
const locales = [], central = [];
let desplazamiento = 0;
archivos.forEach(a => {
const nombre = utf8.encode(a.nombre), crc = crc32(a.datos), n = a.datos.length;
const loc = new DataView(new ArrayBuffer(30));
loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true);
loc.setUint16(10, hora, true); loc.setUint16(12, fecha, true); loc.setUint32(14, crc, true);
loc.setUint32(18, n, true); loc.setUint32(22, n, true); loc.setUint16(26, nombre.length, true);
locales.push(new Uint8Array(loc.buffer), nombre, a.datos);
const cen = new DataView(new ArrayBuffer(46));
cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
cen.setUint16(12, hora, true); cen.setUint16(14, fecha, true); cen.setUint32(16, crc, true);
cen.setUint32(20, n, true); cen.setUint32(24, n, true); cen.setUint16(28, nombre.length, true);
cen.setUint32(42, desplazamiento, true);
central.push(new Uint8Array(cen.buffer), nombre);
desplazamiento += 30 + nombre.length + n;
});
const tamCentral = central.reduce((s, p) => s + p.length, 0);
const fin = new DataView(new ArrayBuffer(22));
fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
fin.setUint32(12, tamCentral, true); fin.setUint32(16, desplazamiento, true);
const partes = locales.concat(central, [new Uint8Array(fin.buffer)]);
const salida = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
let o = 0;
partes.forEach(p => { salida.set(p, o); o += p.length; });
return salida;
}
const nombreArchivoCertificado = cert => `Confirmación de sedes — Reconstrucción de sedes ${cert.municipio}`;
async function imprimirCertificado(cert, sedes, m){
const previo = document.getElementById('marcoCertificado');
if (previo) previo.remove();
const marco = document.createElement('iframe');
marco.id = 'marcoCertificado';
marco.title = 'Certificación para imprimir';
marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
document.body.appendChild(marco);
const doc = marco.contentDocument;
doc.open();
doc.write(htmlCertificado(cert, sedes, m));
doc.close();
const nombre = nombreArchivoCertificado(cert);
const tituloAntes = document.title;
const restaurar = () => { if (document.title === nombre) document.title = tituloAntes; };
let impreso = false;
const imprimir = () => {
if (impreso) return; impreso = true;
document.title = nombre;
marco.contentWindow.addEventListener('afterprint', restaurar);
marco.contentWindow.focus(); marco.contentWindow.print();
setTimeout(restaurar, 60 * 1000);
};
Promise.all([...doc.images].map(img => img.complete ? null : new Promise(res => { img.onload = img.onerror = res; })))
.then(() => setTimeout(imprimir, 50));
setTimeout(imprimir, 4000);
}
function htmlCertificado(cert, sedes, m){
const t = textosCertificado(cert, sedes, m);
const cssTexto = x => '"' + String(x).replace(/["\\]/g, '\\$&') + '"';
const clase = i => CERT_CENTRADAS.includes(i) ? ' class="c"' : (i === 1 ? ' class="mono"' : '');
const filas = t.filas.map(f => `<tr>${f.map((v, i) => `<td${clase(i)}>${esc(v)}</td>`).join('')}</tr>`).join('\n');
return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<title>${esc(nombreArchivoCertificado(cert))}</title>
<style>
  @page { size: letter landscape; margin: 1.1cm 1.4cm 1.4cm;
    @bottom-center { content: ${cssTexto('Código de verificación: ' + cert.codigo_verificacion + ' · Municipio de ' + cert.municipio + ' · Página ')} counter(page) " de " counter(pages);
      font-family: Arial, sans-serif; font-size: 8pt; color: #555; } }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5pt; color: #111; margin: 0; line-height: 1.4; }
  h1 { font-size: 12pt; text-align: center; margin: 0; }
  .muni { text-align: center; font-size: 10pt; margin: .1cm 0 .35cm; }
  p { margin: 0 0 .22cm; text-align: justify; }
  .res { font-size: 9pt; font-weight: bold; }
  table { width: calc(100% - 1px); border-collapse: collapse; table-layout: fixed; margin: .15cm 0 .3cm; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th, td { border: 1px solid #8a9396; padding: 1.5pt 3pt; font-size: 7.5pt; line-height: 1.25; vertical-align: top; text-align: left; overflow-wrap: anywhere; }
  th { background: #E8ECEA; font-weight: bold; overflow-wrap: normal; }
  thead tr.cod th { background: #fff; border: none; border-bottom: 1px solid #8a9396; font-weight: normal; color: #444; padding: 0 0 2pt; }
  td.c { text-align: center; }
  .mono { font-variant-numeric: tabular-nums; }
  .firma { page-break-inside: avoid; margin-top: .6cm; line-height: 1.5; }
  .firma .linea { margin-top: .9cm; }
  .nota { font-size: 8pt; font-style: italic; margin-top: .4cm; }
  .cod { font-size: 8pt; color: #555; }
</style></head><body>

<h1>${esc(t.titulo)}</h1>
<div class="muni">${esc(t.municipio)}</div>

${t.parrafos.map(p => `<p>${esc(p)}</p>`).join('\n')}
<p class="res">${esc(t.resumen)}</p>

<table>
  <colgroup>${CERT_ANCHOS.map(p => `<col style="width:${p}%">`).join('')}</colgroup>
  <thead>
    <tr class="cod"><th colspan="${CERT_COLUMNAS.length}">${esc(t.encabezadoTabla)}</th></tr>
    <tr>${CERT_COLUMNAS.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
  </thead>
  <tbody>${filas}</tbody>
</table>

<div class="firma">
  <div class="linea">${esc(t.firma.linea)}</div>
  <div><b>${esc(t.firma.nombre)}</b></div>
  ${t.firma.resto.map(l => `<div>${esc(l)}</div>`).join('\n  ')}
</div>

<p class="nota">${esc(t.nota)}</p>
<p class="cod">Código de verificación: <b>${esc(t.codigo)}</b> · Generado por la aplicación el ${esc(t.generado)}</p>

</body></html>`;
}
;
function mapaBloques3D(caja, op){
const quieta = !!op.quieta, P = 6, LAD = 2, LALTO = 1.45, tirar = [];
let vivo = true, T = null, ren, esc, cam, cv, raf = 0, reserva = 0, lenta = false, ult = 0, perdido = false, visto = false, io = null, ro = null;
let terreno, arb, ladr = null, sol, B = [], M = [], porClave = {}, elegido = '', encima = '', datosP = null, entrada = 0, listo = false;
let m4, v3, W = 1, H = 1, LW = 1, LA = 0, LB = 1, sombra = true, color0, arbD = [];
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), sale = q => 1 - Math.pow(1 - q, 3);
const rebota = q => { const c = 1.2; return 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); };
const azar = (() => { let s = 7707; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; })();
const norma = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
const GEN = { az: -.16, el: .84, dist: 150, x: 0, y: 2, z: 0 }, c = Object.assign({}, GEN), meta = Object.assign({}, GEN);
function bloque(b, alto){
const s = new T.Shape(), h = .5 - b; s.moveTo(-h, -h); s.lineTo(h, -h); s.lineTo(h, h); s.lineTo(-h, h); s.closePath();
const g = new T.ExtrudeGeometry(s, { depth: alto - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1, curveSegments: 1 });
g.rotateX(-Math.PI / 2); g.translate(0, b - alto, 0); tirar.push(g); return g;
}
function hacerTerreno(D){
const ncx = D.ncx, ncy = D.ncy, vw = ncx + 1, K = P * D.h;
const cel = new Uint8Array(ncx * ncy).fill(255);
{ let p = 0; for (let i = 0; i < D.runs.length; i += 2){ cel.fill(D.runs[i], p, p + D.runs[i + 1]); p += D.runs[i + 1]; } }
const b = atob(D.z), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
const alt = new Int16Array(u8.buffer), vid = new Int32Array(vw * (ncy + 1)).fill(-1);
for (let r = 0; r < ncy; r++) for (let q = 0; q < ncx; q++) if (cel[r * ncx + q] !== 255){ const a = r * vw + q; vid[a] = vid[a + 1] = vid[a + vw] = vid[a + vw + 1] = 0; }
{ let n = 0; for (let i = 0; i < vid.length; i++) if (vid[i] === 0) vid[i] = n++; }
const nx = Math.ceil(ncx / P), ny = Math.ceil(ncy / P), G = new Map(), kk = (i, j) => i + ',' + j;
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++){
const cu = {}; let n = 0, s = 0;
for (let v = 0; v < P; v++) for (let u = 0; u < P; u++){ const r = j * P + v, q = i * P + u; if (r >= ncy || q >= ncx) continue; const id = cel[r * ncx + q]; if (id !== 255){ n++; s += alt[vid[r * vw + q]]; cu[id] = (cu[id] || 0) + 1; } }
if (n < P * P * .45) continue;
G.set(kk(i, j), { i, j, x: i - nx / 2 + .5, z: -(j - ny / 2 + .5), m: s / n, k: Number(Object.keys(cu).sort((a, d) => cu[d] - cu[a])[0]) });
}
const V4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], V8 = V4.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
const lisa = [...G.values()].map(o => { let a = o.m * 2, n = 2; V8.forEach(([u, v]) => { const w = G.get(kk(o.i + u, o.j + v)); if (w){ a += w.m; n++; } }); return a / n; });
[...G.values()].forEach((o, i) => { o.m = o.m * .35 + lisa[i] * .65; o.y = 2.2 + Math.pow(Math.max(0, Math.min(o.m, 3300) - 150) / 1000, 1.2) * 1.55; });
const cum = [...G.values()].reduce((a, o) => o.m > a.m ? o : a), falda = o => Math.max(0, 1 - Math.hypot(o.x - cum.x, o.z - cum.z) / 9);
G.forEach(o => { const f = falda(o); if (f){ o.y += 4.6 * Math.pow(f, 1.5); o.m = Math.max(Math.min(o.m, 3500), 2400 + f * 2100); } });
let capa = [...G.values()].filter(o => V4.some(([u, v]) => { const w = G.get(kk(o.i + u, o.j + v)); return !w || w.k !== o.k; })); capa.forEach(o => { o.d = 0; });
while (capa.length){ const sig = []; capa.forEach(o => V4.forEach(([u, v]) => { const w = G.get(kk(o.i + u, o.j + v)); if (w && w.k === o.k && w.d == null){ w.d = o.d + 1; sig.push(w); } })); capa = sig; }
M = D.munis.map((m, k) => ({ k, nombre: m.name, clave: norma(m.name), bl: [], alza: 0, meta: 0 }));
G.forEach(o => M[o.k].bl.push(o));
M.forEach(m => {
if (!m.bl.length) return; porClave[m.clave] = m;
const cx = m.bl.reduce((a, o) => a + o.x, 0) / m.bl.length, cz = m.bl.reduce((a, o) => a + o.z, 0) / m.bl.length;
const t = m.bl.slice().sort((a, d) => (d.d * 4 - Math.hypot(d.x - cx, d.z - cz)) - (a.d * 4 - Math.hypot(a.x - cx, a.z - cz)))[0];
m.x = t.x; m.z = t.z; m.cx = cx; m.cz = cz; m.radio = Math.max(...m.bl.map(o => Math.hypot(o.x - cx, o.z - cz)));
const pl = m.bl.filter(o => Math.abs(o.x - t.x) < 1.6 && Math.abs(o.z - t.z) < 1.6 && o.d > 0); if (!pl.length) pl.push(t);
m.y = pl.reduce((a, o) => a + o.y, 0) / pl.length; pl.forEach(o => { o.y = m.y; o.plaza = true; });
});
const fuera = new Map();
for (let j = -26; j < ny + 40; j++) for (let i = -40; i < nx + 40; i++) if (!G.has(kk(i, j))){
const h = Math.sin(i * .21 + j * .13) + Math.sin(j * .27 - i * .09 + 2) + Math.sin((i + j) * .11 + 4) * .8;
const o = { x: i - nx / 2 + .5, z: -(j - ny / 2 + .5) }, f = falda(o);
fuera.set(kk(i, j), { f, i, j, x: i - nx / 2 + .5, z: -(j - ny / 2 + .5), y: Math.round((-1.2 + h * .55 + azar() * .25 + 11.5 * Math.pow(f, 1.25)) * 4) / 4, k: -1 });
}
B = [...G.values(), ...fuera.values()];
const ramp = [[0, '#8DB453'], [900, '#63A34E'], [1700, '#3F8F4E'], [2500, '#2F7A4C'], [3200, '#6B8B62'], [3600, '#A9B39D'], [3900, '#F0F4F2'], [4400, '#FFFFFF']].map(([m, h]) => [m, new T.Color(h)]);
const q = new T.Color(), arena = new T.Color('#D9C79A'), lejos = new T.Color('#2A6B4C'), nieve = new T.Color('#FFFFFF');
const mat = new T.MeshLambertMaterial({ color: 0xffffff }); tirar.push(mat);
terreno = new T.InstancedMesh(bloque(.08, 9), mat, B.length); terreno.castShadow = terreno.receiveShadow = true; terreno.frustumCulled = false;
color0 = new Float32Array(B.length * 3);
B.forEach((o, i) => {
o.n = i;
if (o.k < 0){ q.copy(lejos); if (o.f > .72) q.lerp(nieve, (o.f - .72) * 2.4); q.multiplyScalar(.8 + azar() * .3); }
else {
let k = 1; while (k < ramp.length - 1 && o.m > ramp[k][0]) k++;
q.copy(ramp[k - 1][1]).lerp(ramp[k][1], lim((o.m - ramp[k - 1][0]) / (ramp[k][0] - ramp[k - 1][0]), 0, 1));
q.multiplyScalar((.92 + azar() * .16) * (.84 + (o.k * 5 % 4) * .11));
if (o.d === 0 && o.m < 3300) q.multiplyScalar(.55); if (o.plaza) q.lerp(arena, .75);
}
q.toArray(color0, i * 3); terreno.setColorAt(i, q); m4.makeTranslation(o.x, o.y, o.z); terreno.setMatrixAt(i, m4);
});
esc.add(terreno);
const sitios = [...G.values()].filter(o => !o.plaza && o.d > 0 && o.m < 3000 && azar() < .2);
const ga = new T.IcosahedronGeometry(.42, 1), ma = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }); tirar.push(ga, ma);
arb = new T.InstancedMesh(ga, ma, sitios.length); arb.castShadow = true; arb.frustumCulled = false;
arbD = sitios.map((o, i) => { const s = .7 + azar() * .7, d = { o, k: o.k, x: o.x + (azar() - .5) * .5, z: o.z + (azar() - .5) * .5, s }; q.setHSL(.3 + azar() * .07, .42, .2 + azar() * .1); arb.setColorAt(i, q); d.n = i; return d; });
esc.add(arb); arbD.forEach(d => ponArbol(d, 0));
}
function ponArbol(d, y){ m4.makeScale(d.s, d.s * 1.15, d.s); m4.setPosition(d.x, d.o.y + .32 * d.s + y, d.z); arb.setMatrixAt(d.n, m4); }
function hacerLadrillos(){
if (ladr){ esc.remove(ladr); ladr.dispose(); ladr = null; }
const max = Math.max(1, ...Object.values(datosP).map(d => d.ladrillos.length)), L = max > 60 ? 3 : 2, lista = [];
M.forEach(m => {
const d = datosP[m.clave]; m.lad = [];
if (!d) return;
d.ladrillos.forEach((l, i) => { const p = Math.floor(i / (L * L)), q = i % (L * L), o = { x: m.x + (q % L - (L - 1) / 2) * LAD, z: m.z + ((L - 1) / 2 - Math.floor(q / L)) * LAD, y: m.y + (p + 1) * LALTO, p, m, l, n: lista.length, t0: .25 + p * .16 + (m.x + 50) * .012 + q * .03 }; m.lad.push(o); lista.push(o); });
m.cima = m.y + Math.ceil(d.ladrillos.length / (L * L)) * LALTO;
});
if (!lista.length) return;
if (!hacerLadrillos.g){ hacerLadrillos.g = bloque(.07, 1); hacerLadrillos.m = new T.MeshLambertMaterial({ color: 0xffffff }); tirar.push(hacerLadrillos.m); }
ladr = new T.InstancedMesh(hacerLadrillos.g, hacerLadrillos.m, lista.length); ladr.castShadow = ladr.receiveShadow = true; ladr.frustumCulled = false;
ladr.userData.lista = lista; esc.add(ladr); colorear(); ponLadrillos();
}
function ponLadrillos(){
if (!ladr) return;
ladr.userData.lista.forEach(o => { const q = lim((entrada - o.t0) / .55, 0, 1), s = q <= 0 ? 0 : Math.min(1, q * 4); m4.makeScale(LAD * .95 * s, LALTO * .95 * s, LAD * .95 * s); m4.setPosition(o.x, o.y + (1 - rebota(q)) * 9 + o.m.alza, o.z); ladr.setMatrixAt(o.n, m4); });
ladr.instanceMatrix.needsUpdate = true; sombra = true;
}
function colorear(){
const q = new T.Color(), gris = new T.Color('#274B3D'), g2 = new T.Color('#4E6A5E');
B.forEach(o => { if (o.k < 0) return; const m = M[o.k]; q.fromArray(color0, o.n * 3); if (elegido && elegido !== m.clave) q.lerp(gris, .62); else if (encima === m.clave || elegido === m.clave) q.multiplyScalar(1.28); terreno.setColorAt(o.n, q); });
terreno.instanceColor.needsUpdate = true;
if (!ladr) return;
ladr.userData.lista.forEach(o => { q.set(o.l.c); if (!o.l.on) q.copy(g2); if (elegido && elegido !== o.m.clave) q.lerp(gris, .6); ladr.setColorAt(o.n, q); });
ladr.instanceColor.needsUpdate = true;
}
function ponCam(o){ cam.position.set(o.x + Math.sin(o.az) * Math.cos(o.el) * o.dist, o.y + Math.sin(o.el) * o.dist, o.z + Math.cos(o.az) * Math.cos(o.el) * o.dist); cam.lookAt(o.x, o.y, o.z); cam.updateMatrixWorld(); }
function encuadre(){
const o = Object.assign({}, GEN), pts = B.filter(b => b.k >= 0 && b.d === 0), mx = W < 600 ? .97 : .94;
const mide = () => { ponCam(o); let a = 9, b = -9, d = 9, e = -9; pts.forEach(p => { v3.set(p.x, p.y + 2, p.z).project(cam); a = Math.min(a, v3.x); b = Math.max(b, v3.x); d = Math.min(d, v3.y); e = Math.max(e, v3.y); }); return [a, b, d, e]; };
for (let i = 0; i < 7; i++){ const [a, b, d, e] = mide(); o.x += (a + b) / 2 * o.dist * .268 * cam.aspect; o.z -= (d + e) / 2 * o.dist * .268 / Math.sin(o.el); o.dist *= Math.max((b - a) / 2 / mx, (e - d) / 2 / .87); }
Object.assign(GEN, { x: o.x, z: o.z, dist: o.dist }); esc.fog.near = o.dist * 1.02; esc.fog.far = o.dist * 1.62;
}
function apuntar(){
const m = porClave[elegido];
if (m) Object.assign(meta, { x: (m.cx + m.x) / 2, z: (m.cz + m.z) / 2, y: m.y + 2, dist: lim(m.radio * 5.2 / Math.min(1.25, cam.aspect), GEN.dist * .36, GEN.dist * .7), el: .62 });
else Object.assign(meta, { x: GEN.x, y: GEN.y, z: GEN.z, dist: GEN.dist, el: GEN.el, az: GEN.az });
}
function etiquetar(){
const caja2 = op.etiquetas; if (!caja2 || !datosP) return;
const puestos = [], orden = M.filter(m => m.bl.length).sort((a, b) => peso(b) - peso(a));
orden.forEach(m => {
let s = m.el; if (!s){ s = m.el = document.createElement('span'); caja2.appendChild(s); }
const d = datosP[m.clave], tx = (d && d.rotulo ? `<b>${esc2(d.rotulo)}</b>` : '') + esc2(m.nombre); if (m.tx !== tx){ m.tx = tx; s.innerHTML = tx; m.w = 0; }
v3.set(m.x, m.y + m.alza - .4, m.z + 3).project(cam); const x = (v3.x * .5 + .5) * W, y = (-v3.y * .5 + .5) * H;
if (!m.w){ m.w = s.offsetWidth; m.h = s.offsetHeight; }
const r = [x - m.w / 2 - 2, y - 2, x + m.w / 2 + 2, y + m.h + 2], fijo = m.clave === elegido || m.clave === encima;
const ok = fijo || (!elegido && r[0] > 2 && r[2] < LW - 2 && r[1] > LA + 2 && r[3] < LB - 2 && !puestos.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]));
s.className = ok ? (fijo ? 'ver act' : 'ver') : ''; s.style.transform = `translate(${(x - m.w / 2).toFixed(1)}px,${y.toFixed(1)}px)`; if (ok) puestos.push(r);
});
}
const esc2 = t => String(t).replace(/[&<>"]/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[q]));
const peso = m => m.clave === elegido ? 1e9 : m.clave === encima ? 1e8 : datosP[m.clave] ? datosP[m.clave].peso || datosP[m.clave].ladrillos.length : -1;
function pedir(){ if (raf || !vivo || !listo || perdido) return; raf = requestAnimationFrame(cuadro); clearTimeout(reserva); reserva = setTimeout(() => { if (raf){ cancelAnimationFrame(raf); lenta = true; cuadro(performance.now()); lenta = false; } }, 300); }
function cuadro(ms){
raf = 0; if (!vivo || perdido) return;
const dt = lenta ? 1 : ult ? Math.min(.06, (ms - ult) / 1000) : .016; ult = ms; let sigue = false;
const k = quieta ? 1 : 1 - Math.exp(-dt * 5);
['az', 'el', 'dist', 'x', 'y', 'z'].forEach(q => { const d = meta[q] - c[q]; if (Math.abs(d) > (q === 'dist' ? .05 : .002)){ c[q] += d * k; sigue = true; } else c[q] = meta[q]; });
let mov = false;
M.forEach(m => {
m.meta = m.clave === elegido ? 1.5 : m.clave === encima && !elegido ? .8 : 0; const d = m.meta - m.alza; if (!d) return;
m.alza = quieta || Math.abs(d) < .01 ? m.meta : m.alza + d * (1 - Math.exp(-dt * 11)); mov = true; if (m.alza !== m.meta) sigue = true;
m.bl.forEach(o => { m4.makeTranslation(o.x, o.y + m.alza, o.z); terreno.setMatrixAt(o.n, m4); }); arbD.forEach(a => { if (a.k === m.k) ponArbol(a, m.alza); });
});
if (mov){ terreno.instanceMatrix.needsUpdate = arb.instanceMatrix.needsUpdate = true; sombra = true; }
if (entrada < 4 && visto){ entrada = quieta ? 4 : entrada + dt; mov = sigue = true; }
if (mov) ponLadrillos();
ponCam(c); if (sombra){ ren.shadowMap.needsUpdate = true; sombra = false; }
ren.render(esc, cam); etiquetar();
if (sigue) pedir(); else ult = 0;
}
function medir(){
if (!listo || !vivo) return; const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return;
W = w; H = h; ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); ren.setSize(w, h, false);
const g = (op.margen && op.margen(w, h)) || {}, arr = g.arr || 0, lw = Math.max(120, w - (g.der || 0)), lh = Math.max(120, h - arr - (g.aba || 0));
LW = lw; LA = arr; LB = arr + lh; cam.clearViewOffset(); cam.aspect = lw / lh; cam.updateProjectionMatrix();
const gen = !elegido; encuadre(); if (lw !== w || lh !== h) cam.setViewOffset(lw, lh, 0, -arr, w, h); apuntar(); if (gen) Object.assign(c, meta); if (raf){ cancelAnimationFrame(raf); raf = 0; } cuadro(performance.now());
}
const dedo = { p: null };
function cual(e){
const r = cv.getBoundingClientRect(), rc = cual.r || (cual.r = new T.Raycaster()); rc.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, cam);
const h = rc.intersectObjects(ladr ? [ladr, terreno] : [terreno], false)[0]; if (!h) return '';
const m = h.object === ladr ? ladr.userData.lista[h.instanceId].m : B[h.instanceId].k >= 0 ? M[B[h.instanceId].k] : null;
return m ? m.clave : '';
}
function pasar(k){ if (k === encima) return; encima = k; cv.style.cursor = k ? 'pointer' : 'grab'; colorear(); pedir(); if (op.alPasar) op.alPasar(k); }
function enlazar(){
let ultimo = 0;
cv.addEventListener('pointerdown', e => { dedo.p = { x: e.clientX, y: e.clientY, az: meta.az, el: meta.el, mov: false }; });
cv.addEventListener('pointermove', e => {
const p = dedo.p;
if (p){ const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.mov && Math.hypot(dx, dy) > 6){ p.mov = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} } if (p.mov){ meta.az = lim(p.az - dx * .006, -1.2, 1.2); if (e.pointerType === 'mouse') meta.el = lim(p.el + dy * .004, .4, 1.25); pedir(); if (op.alGirar) op.alGirar(); } return; }
if (e.pointerType !== 'mouse' || e.timeStamp - ultimo < 40) return; ultimo = e.timeStamp; pasar(cual(e));
});
cv.addEventListener('pointerup', e => { const p = dedo.p; dedo.p = null; if (p && !p.mov && op.alElegir){ const k = cual(e); if (k || elegido) op.alElegir(k === elegido ? '' : k); } });
cv.addEventListener('pointercancel', () => { dedo.p = null; }); cv.addEventListener('pointerleave', () => { if (!dedo.p) pasar(''); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; }); cv.addEventListener('webglcontextrestored', () => { perdido = false; sombra = true; pedir(); });
}
function montar(D){
cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cursor = 'grab';
ren = new T.WebGLRenderer({ canvas: cv, antialias: true }); caja.prepend(cv);
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; ren.toneMapping = T.NeutralToneMapping; ren.toneMappingExposure = 1.12;
m4 = new T.Matrix4(); v3 = new T.Vector3(); esc = new T.Scene(); esc.background = new T.Color('#D9B978'); esc.fog = new T.Fog('#D9B978', 1, 2);
cam = new T.PerspectiveCamera(30, 1, 5, 600);
esc.add(new T.HemisphereLight(0xe2efe4, 0x47685a, 1.75)); sol = new T.DirectionalLight(0xffd39a, 5.2); sol.position.set(-74, 52, 30); sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0008; sol.shadow.normalBias = .06; sol.shadow.radius = 3; Object.assign(sol.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 1, far: 220 }); esc.add(sol, sol.target);
hacerTerreno(D); listo = true; enlazar(); if (quieta){ visto = true; entrada = 4; }
if (datosP) hacerLadrillos();
ro = new ResizeObserver(medir); ro.observe(caja); medir();
io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)){ visto = true; pedir(); } }, { threshold: .3 }); io.observe(caja);
if (op.alListo) op.alListo();
}
Promise.all([ import(new URL('vendor/three/three.module.min.js', document.baseURI).href), fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }) ])
.then(([mod, D]) => { if (!vivo) return; T = mod; montar(D); })
.catch(err => { console.info('Tablero sin mapa 3D:', err && err.message); destruir(); if (op.alFallar) op.alFallar(); });
function destruir(){
if (!vivo) return; vivo = false; clearTimeout(reserva); cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect();
[terreno, arb, ladr].forEach(m => { if (m) m.dispose(); }); tirar.forEach(x => x.dispose()); if (sol) sol.dispose();
if (ren){ ren.dispose(); ren.forceContextLoss(); } if (cv) cv.remove(); if (op.etiquetas) op.etiquetas.innerHTML = '';
}
return {
datos(por){ const firma = JSON.stringify(Object.keys(por).map(k => [k, por[k].ladrillos.map(l => l.c)])), igual = firma === this.firma; this.firma = firma; datosP = por; if (!listo) return;
if (igual && ladr){ ladr.userData.lista.forEach(o => { o.l = por[o.m.clave].ladrillos[o.m.lad.indexOf(o)]; }); colorear(); } else { if (entrada >= 4 && !quieta) entrada = 0; hacerLadrillos(); colorear(); } pedir(); },
elegir(k){ elegido = porClave[k] || !listo ? k : ''; if (!listo) return; apuntar(); colorear(); pedir(); },
encima(k){ if (listo) pasar(porClave[k] ? k : ''); }, general(){ apuntar(); pedir(); }, destruir };
}
;
let buscaActivo = -1;
function resultadosBusqueda(q){
const palabras = normalizar(q).split(/\s+/).filter(Boolean);
if (!SEDES || !palabras.length || normalizar(q).length < 2) return [];
return SEDES.filter(s => {
const t = normalizar(`${s.dane_sede} ${s.institucion} ${s.sede} ${s.municipio}`);
return palabras.every(w => t.includes(w));
}).slice(0, 12);
}
function pintarBusqueda(){
const input = document.getElementById('busca');
const cont = document.getElementById('busca-res');
const res = resultadosBusqueda(input.value);
const abierto = normalizar(input.value).length >= 2;
cont.classList.toggle('oculto', !abierto);
input.setAttribute('aria-expanded', String(abierto));
if (!abierto) return;
buscaActivo = Math.min(buscaActivo, res.length - 1);
cont.innerHTML = res.length ? res.map((s, i) => `
      <button type="button" class="busca-item${i === buscaActivo ? ' act' : ''}" role="option" data-dane="${esc(s.dane_sede)}">
        <b>${esc(nombreSedeCorto(s))}</b><span>${esc(s.municipio)} · ${esc(s.dane_sede)}</span></button>`).join('')
: `<div class="busca-vacio">${SEDES ? 'Ninguna sede coincide.' : 'Cargando sedes…'}</div>`;
}
function elegirBusqueda(dane){
const input = document.getElementById('busca');
input.value = ''; buscaActivo = -1;
pintarBusqueda();
input.blur();
irFicha(dane);
}
function migasSede(dane, final){
const sf = SEDES && SEDES.find(x => String(x.dane_sede) === String(dane));
const muniSede = sf ? sf.municipio : (muniActual || '');
const nombreSede = sf ? nombreSedeCorto(sf) : dane;
let html = `<a href="#" data-nav="sedes">Caldas</a><span class="sep">›</span>` +
`<a href="#" data-nav="muni" data-muni="${esc(muniSede)}">${esc(muniSede)}</a><span class="sep">›</span>`;
html += final
? `<a href="#" data-nav="ficha" data-dane="${esc(dane)}">${esc(nombreSede)}</a><span class="sep">›</span><span class="hoy">${esc(final)}</span>`
: `<span class="hoy">${esc(nombreSede)}</span>`;
return html;
}
;
(function () {
'use strict';
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAM = () => (innerWidth < 900 ? 72 : 104);
const ALTO = 1.27;
let caja = null, fig = null, globo = null, x = 0, y = 0, vuelo = 0, ocupado = false, tecla = 0, reloj = 0, antes = {};
const escribiendo = () => Date.now() - tecla < 2500 && /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
const sitio = () => { const vs = document.querySelectorAll('.vt'), v = vs[vs.length - 1], s = (v || document).querySelector('[data-copi-sitio]'); if (!s || !s.offsetParent) return null;
const r = s.getBoundingClientRect(), t = TAM(), e = r.height / (t * ALTO); return v || (r.top > 56 && r.bottom < innerHeight) ? { x: r.left + r.width / 2 - t / 2, y: r.top + r.height / 2 - t * ALTO / 2, e } : null; };
const cabecera = () => { const c = document.querySelector('.mk-cab .copi-btn'), r = c && c.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2 - TAM() / 2, y: r.top } : { x: innerWidth - TAM() - 20, y: 60 }; };
let escala = 1;
const poner = (a, b, giro, esc) => { x = a; y = b; escala = esc || 1; caja.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px) rotate(${(giro || 0).toFixed(1)}deg) scale(${esc || 1})`; };
const descansa = () => { if (!caja || ocupado) return; const s = sitio(); caja.classList.toggle('fuera', !s); if (s) poner(s.x, s.y, 0, s.e); };
function crear() {
if (typeof copiFigura !== 'function' || copiApagado()) return false;
if (caja && caja.isConnected) return true;
caja = document.createElement('div'); caja.className = 'cv fuera';
globo = document.createElement('div'); globo.className = 'cv-globo'; globo.setAttribute('role', 'status'); globo.hidden = true;
document.body.append(caja, globo);
fig = copiFigura(caja, { ancho: TAM(), antena: 'pregunta', saluda: false });
if (!fig) { caja.remove(); globo.remove(); caja = null; return false; }
caja.addEventListener('click', () => copiAyuda());
const p = cabecera(); poner(p.x, p.y, 0, .5);
return true;
}
function quitar() { cancelAnimationFrame(vuelo); clearTimeout(reloj); ocupado = false; if (fig) fig.quitar(); if (caja) { caja.remove(); globo.remove(); } caja = fig = globo = null; }
function chispa() { const c = document.createElement('i'); c.className = 'cv-chispa'; c.style.left = x + TAM() / 2 + 'px'; c.style.top = y + TAM() * 1.1 + 'px'; document.body.appendChild(c); setTimeout(() => c.remove(), 700); }
function volar(a, b, esc) {
cancelAnimationFrame(vuelo);
caja.classList.remove('fuera');
const x0 = x, y0 = y, e0 = escala, d = Math.hypot(a - x0, b - y0), e1 = esc || 1;
if (reduce() || document.hidden || d < 6) { poner(a, b, 0, e1); return Promise.resolve(); }
const ms = Math.min(1300, 480 + d * .9), cx = (x0 + a) / 2, cy = Math.max(8, Math.min(y0, b) - Math.min(120, d * .28)), t0 = performance.now();
let ch = 0;
return new Promise(ok => {
const fin = setTimeout(() => { cancelAnimationFrame(vuelo); if (caja) poner(a, b, 0, e1); ok(); }, ms + 400);
const paso = t => { if (!caja) { clearTimeout(fin); return ok(); }
const p = Math.min(1, (t - t0) / ms), q = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, u = 1 - q;
poner(u * u * x0 + 2 * u * q * cx + q * q * a, u * u * y0 + 2 * u * q * cy + q * q * b, Math.sin(p * Math.PI) * Math.max(-20, Math.min(20, (a - x0) / 14)), e0 + (e1 - e0) * q);
if (t - ch > 45 && p < .9) { ch = t; chispa(); }
if (p < 1) vuelo = requestAnimationFrame(paso); else { clearTimeout(fin); ok(); } };
vuelo = requestAnimationFrame(paso);
});
}
function hablar(texto, derecha) {
globo.textContent = texto; globo.hidden = false; globo.style.maxWidth = Math.min(280, innerWidth - 24) + 'px';
const g = { width: globo.offsetWidth, height: globo.offsetHeight }, t = TAM(), izq = x - g.width - 8, der = x + t + 8;
let gx = derecha && der + g.width < innerWidth - 8 ? der : izq > 8 ? izq : der + g.width < innerWidth - 8 ? der : Math.max(12, Math.min(innerWidth - g.width - 12, x + t / 2 - g.width / 2)), gy = y + t * .18;
if (izq <= 8 && der + g.width >= innerWidth - 8) gy = !derecha && y > g.height + 70 ? y - g.height - 6 : y + t * 1.3;
globo.style.left = gx + 'px'; globo.style.top = Math.max(8, Math.min(innerHeight - g.height - 8, gy)) + 'px';
}
function volver() {
if (!caja) return; globo.hidden = true; fig.senalar(null); fig.cara('alegria'); fig.antena('pregunta');
const s = sitio(), p = s || cabecera();
volar(p.x, p.y, s ? s.e : .5).then(() => { ocupado = false; descansa(); });
}
function copiVolar(el, texto, cara) {
if (!texto || !crear()) return false;
const ir = () => {
if (!caja) return;
if (escribiendo()) { clearTimeout(reloj); reloj = setTimeout(ir, 1200); return; }
if (!globo.hidden) globo.hidden = true;
ocupado = true; clearTimeout(reloj);
const t = TAM(), r = el && el.isConnected ? el.getBoundingClientRect() : null, ve = r && r.width && r.bottom > 70 && r.top < innerHeight - 40, s = sitio();
let a, b;
if (ve && r.right + 24 + t < innerWidth) { a = r.right + 14; b = Math.max(62, Math.min(innerHeight - t * 1.3 - 12, r.top + Math.min(r.height, 240) / 2 - t * .6)); }
else if (ve && r.bottom + 6 + t * 1.3 < innerHeight - (innerWidth < 900 ? 84 : 12)) { a = Math.min(innerWidth - t - 12, r.left + r.width / 2 - t / 2); b = r.bottom + 6; }
else { const p = s || { x: innerWidth - t - 18, y: innerHeight - t * 1.3 - (innerWidth < 900 ? 84 : 24) }; a = p.x; b = p.y; }
volar(a, b, 1).then(() => {
if (!caja) return;
fig.cara(cara || 'alegria'); fig.antena('explica'); if (ve) fig.senalar(el); fig.hablar(Math.min(2000, texto.length * 45)); hablar(texto, ve);
reloj = setTimeout(volver, Math.min(8000, 2600 + texto.length * 50));
});
};
ir();
return true;
}
function confeti() {
if (reduce()) return;
const c = document.createElement('canvas'), k = c.getContext('2d'), w = c.width = innerWidth, h = c.height = innerHeight, cs = ['#F2B705', '#1E6B45', '#5AB0E8', '#8FD9B0', '#FFFFFF'];
c.className = 'cv-confeti'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
const ps = Array.from({ length: 130 }, (_, i) => ({ x: w / 2 + (Math.random() - .5) * 120, y: h * .45, vx: (Math.random() - .5) * 15, vy: -6 - Math.random() * 12, g: Math.random() * 6, r: (Math.random() - .5) * .3, c: cs[i % 5], a: 8 + Math.random() * 9 })), t0 = performance.now();
const f = t => { const q = (t - t0) / 2800; if (q >= 1) { c.remove(); return; } k.clearRect(0, 0, w, h); k.globalAlpha = q > .7 ? (1 - q) / .3 : 1;
ps.forEach(p => { p.vy += .34; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.g += p.r; k.save(); k.translate(p.x, p.y); k.rotate(p.g); k.fillStyle = p.c; k.fillRect(-p.a / 2, -p.a / 3, p.a, p.a * .66); k.restore(); }); requestAnimationFrame(f); };
requestAnimationFrame(f); setTimeout(() => c.remove(), 4000);
}
function copiCelebra(texto) {
confeti();
if (!crear()) return false;
ocupado = true; clearTimeout(reloj); globo.hidden = true;
const t = TAM();
volar(innerWidth / 2 - t / 2, innerHeight * .42 - t / 2, innerWidth < 900 ? 1.6 : 2).then(() => {
if (!caja) return;
fig.cara('alegria'); fig.antena('celebra'); fig.anim('celebra'); setTimeout(() => fig && fig.anim('celebra'), 1800);
if (texto) { hablar(texto); globo.style.left = Math.max(12, innerWidth / 2 - globo.offsetWidth / 2) + 'px'; globo.style.top = innerHeight * .42 + t * 1.35 + 'px'; }
reloj = setTimeout(volver, 5200);
});
return true;
}
function copiSitio() {
if (!caja) return;
clearTimeout(reloj); cancelAnimationFrame(vuelo); globo.hidden = true; ocupado = true;
reloj = setTimeout(() => { if (!caja) return; const s = sitio(); if (!s) { ocupado = false; return descansa(); }
volar(s.x, s.y, s.e).then(() => { ocupado = false; if (fig) { fig.senalar(null); fig.cara('alegria'); } descansa(); }); }, 260);
}
function copiCertifica() {
if (typeof c2D === 'undefined' || !c2D || c2Solo || (typeof vista !== 'undefined' && vista !== 'corte2')) return;
if (!crear()) return;
setTimeout(descansa, 60);
const fs = c2D.sedes.length - c2Respondidas(), fr = c2D.instituciones.length - c2Confirmadas(), a = antes, mismo = a.m === c2D.municipio;
antes = { m: c2D.municipio, p: c2Paso, fs, fr };
if (!(a.p !== c2Paso || a.fs !== fs || a.fr !== fr || !mismo)) return;
setTimeout(() => { if (!fig || ocupado) return; fig.cara('alegria'); fig.anim(mismo && (fs < a.fs || fr < a.fr) ? 'celebra' : 'salta'); fig.hablar(900); }, 350);
}
document.addEventListener('input', () => { tecla = Date.now(); }, true);
addEventListener('scroll', () => requestAnimationFrame(descansa), { passive: true, capture: true });
addEventListener('resize', () => { if (caja) { caja.firstElementChild.style.width = TAM() + 'px'; descansa(); } });
document.addEventListener('copi:cambio', e => { if (e.detail && e.detail.encendido) { antes = {}; copiCertifica(); } else quitar(); });
let pantalla = null;
new MutationObserver(() => {
const v = typeof vista !== 'undefined' ? vista : null;
if (caja && ocupado && v !== pantalla) { quitar(); document.querySelectorAll('.cv-confeti,.cv-chispa').forEach(c => c.remove()); }
pantalla = v; if (caja && !ocupado) descansa();
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
window.copiVolar = copiVolar; window.copiCelebra = copiCelebra; window.copiCertifica = copiCertifica; window.copiSitio = copiSitio;
})();
;
(function () {
'use strict';
const PRIMERO = 12000, ENTRE = 90000, QUIETO = 8000, POR_VISITA = 2, CLAVE = 'rs-copi-consejos';
const C = {
inicio: [
{ t: 'Aquí ve cuántas alcaldías ya certificaron y cuáles van atrasadas.', quien: 'sec' },
{ t: 'En «Lo que falta» está a quién hay que llamar primero.', quien: 'sec' },
{ t: 'Puede responder por partes: lo que guarda lo encuentra al volver.', quien: 'alcalde' }
],
avance2: [
{ t: 'Con estos filtros ve solo los municipios sin empezar o a los que les falta firmar.', el: '.sg-chip' },
{ t: 'Busque un municipio por su nombre o por el de su alcalde.', el: 'input' }
],
llamadas: [
{ t: '«WhatsApp» y «Correo» abren el mensaje listo, con el nombre del secretario de educación del municipio.', el: '.sg-btn', txt: 'Correo' },
{ t: 'Después de llamar, use «Anotar llamada» para que el equipo sepa que ya se llamó.', el: '.sg-btn', txt: 'Anotar llamada' }
],
plan: [
{ t: 'Busque cualquier sede por su nombre o su código DANE.', el: 'input' },
{ t: 'Estos botones muestran solo las columnas que necesita.', el: '.plan-btn', txt: 'Todas las columnas', quien: 'sec' },
{ t: 'Las columnas verdes las llena la alcaldía en su certificación.', quien: 'sec' },
{ t: 'Aquí ve las sedes de su municipio tal como quedaron en el plan.', quien: 'alcalde' }
],
tablero3d: [
{ t: 'Cada torre es un municipio y cada ladrillo, una sede. Toque una torre para ver sus sedes.' },
{ t: '«Proyectar» sirve para mostrar el tablero en una reunión.', el: '.tab3d-btn', txt: 'Proyectar' }
],
cifras: [
{ t: 'Elija Caldas o un municipio y sale el cuadro listo para el oficio.', el: 'select' },
{ t: 'Guarde las cifras con la referencia del oficio: así el siguiente oficio usa las mismas.', quien: 'editor' }
],
cortes: [
{ t: 'En «Qué cambió» ve las diferencias entre el primer y el segundo corte.', el: '.ct-tab', txt: 'Qué cambió' },
{ t: '«Exportar respuestas» descarga lo que respondieron las alcaldías.', el: '.sg-btn', txt: 'Exportar respuestas', quien: 'sec' }
],
historia: [
{ t: 'Aquí está la historia de la reconstrucción, paso a paso, desde el sismo.' }
],
donantes: [
{ t: 'Los donantes los registra cada alcaldía. Este filtro muestra a quién le falta el contacto.', el: '.sg-chip', txt: 'Falta el contacto' }
],
usuarios: [{ t: 'Busque a una persona por su nombre o su correo.', el: 'input' }],
bitacora: [{ t: 'Aquí queda quién hizo qué y cuándo dentro del aplicativo.' }],
resumen: [{ t: 'Aquí ve cómo queda el resumen de los lunes antes de que salga.' }]
};
let actividad = Date.now(), ultimo = 0, pantalla = null, enVisita = 0, reloj = 0;
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => addEventListener(e, () => { actividad = Date.now(); }, { passive: true, capture: true }));
const vistos = () => { try { return JSON.parse(sessionStorage.getItem(CLAVE) || '[]'); } catch (e) { return []; } };
const marcar = id => { try { sessionStorage.setItem(CLAVE, JSON.stringify(vistos().concat(id))); } catch (e) { } };
const s = () => (typeof sesion !== 'undefined' && sesion) || null;
const esAlcalde = () => { const x = s(); return !!x && (x.tipo === 'alcalde' || x.rolBackend === 'RESPONSABLE_SEDE'); };
const sirve = c => !c.quien || (c.quien === 'alcalde' ? esAlcalde() : !esAlcalde() && (c.quien === 'sec' || (s() || {}).rolBackend !== 'CONSULTA'));
const ventana = () => document.querySelector('dialog[open], .vt');
const elemento = (v, c) => {
if (!c.el) return null;
const raiz = document.getElementById('s-' + v) || document;
return [...raiz.querySelectorAll(c.el)].find(e => e.offsetParent && (!c.txt || e.textContent.includes(c.txt))) || null;
};
function intentar() {
clearTimeout(reloj);
const v = typeof vista !== 'undefined' ? vista : null;
if (!s() || !v || !C[v] || v !== pantalla || enVisita >= POR_VISITA) return;
const espera = Math.max(QUIETO - (Date.now() - actividad), ENTRE - (Date.now() - ultimo), 0);
if (espera > 0 || document.hidden || ventana() || (typeof copiApagado === 'function' && copiApagado())) { reloj = setTimeout(intentar, Math.max(espera, 3000)); return; }
const ya = vistos(), i = C[v].findIndex((c, k) => sirve(c) && !ya.includes(v + k));
if (i < 0 || typeof copiVolar !== 'function') return;
const c = C[v][i];
if (!copiVolar(elemento(v, c), c.t, 'alegria')) return;
marcar(v + i); ultimo = Date.now(); enVisita++;
reloj = setTimeout(intentar, ENTRE);
}
setInterval(() => {
const v = typeof vista !== 'undefined' ? vista : null;
if (v === pantalla) return;
pantalla = v; enVisita = 0; clearTimeout(reloj);
if (C[v]) reloj = setTimeout(intentar, PRIMERO);
}, 1000);
})();
;
let isRaiz = null;
const isVe = v => ROLES[rol].ve.includes(v);
async function pintarInicioSed(contenedor){
const raiz = document.createElement('div');
raiz.className = 'is';
contenedor.replaceChildren(raiz);
isRaiz = raiz;
raiz.addEventListener('click', isClic);
raiz.innerHTML = isHeroe(null) + '<div id="is-toca"></div><p class="is-carga" role="status">Consultando cómo va el corte 2…</p>';
isCopi(raiz, 'neutral');
const pToca = ['admin', 'infra', 'planea'].includes(rol) ? isCola() : null;
if (rol === 'infra'){
raiz.querySelector('.is-carga').remove();
raiz.insertAdjacentHTML('beforeend', `<div class="is-cols"><aside><h2>Accesos</h2><div class="is-accesos">${isAccesos()}</div></aside></div>`);
isToca(raiz, pToca ? await pToca : null);
return;
}
let r = null, error = '';
try { r = await backend('avanceCorte2', { token: sesion.token }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
if (raiz !== isRaiz || !raiz.isConnected) return;
if (error){
raiz.querySelector('.is-carga').outerHTML = `<div class="is-falla" role="alert"><b>No se pudo consultar el avance del corte 2</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-is-reintentar>Reintentar</button></div>`;
return;
}
const d = isResumen(r);
menuConteo('avance2', `${d.car.length} de ${d.ms.length}`);
raiz.innerHTML = isHeroe(d) + (d.ms.length ? '' : '<div id="is-toca"></div>') + isCuerpo(d);
isCopi(raiz, d.ms.length && d.car.length === d.ms.length ? 'alegria' : 'neutral');
isToca(raiz, pToca ? await pToca : null);
if (raiz !== isRaiz || !raiz.isConnected) return;
isPresupuestos(raiz);
}
function isResumen(r){
const ms = r.municipios || [], de = e => ms.filter(m => m.etapa === e), suma = k => ms.reduce((a, m) => a + (Number(m[k]) || 0), 0);
const cierre = new Date(r.cierre), falta = cierre - Date.now();
return { ms, cierre, falta, sin: de('sin_empezar'), res: de('respondiendo'), pdf: de('falta_cargar'), car: de('cargada'), des: de('desactualizada'),
sedes: av2Total(ms, av2ACargo), respondidas: av2Total(ms, av2Hechas), topNota: av2TopNota(ms), ies: suma('instituciones'), rectores: suma('rectores_confirmados') };
}
function isHeroe(d){
const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
const nombre = String((sesion && sesion.nombre) || '').trim().split(/\s+/)[0];
let frase = 'Este es el inicio de la Secretaría.', reloj = '';
if (d && d.ms.length){
frase = d.car.length === d.ms.length ? `Los ${d.ms.length} municipios ya cargaron su certificación del corte 2.`
: d.car.length ? `${d.car.length} de ${d.ms.length} municipios ya ${d.car.length === 1 ? 'cargó' : 'cargaron'} su certificación del corte 2.` : 'Ningún municipio ha cargado todavía su certificación del corte 2.';
}
if (d && !isNaN(d.cierre)){
const dias = Math.floor(d.falta / 864e5), horas = Math.max(0, Math.floor(d.falta / 36e5));
const fecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(d.cierre);
reloj = d.falta <= 0 ? `<div class="is-reloj"><b>Cerrado</b><span>El plazo terminó el ${esc(fecha)}</span></div>`
: `<div class="is-reloj"><b>${dias >= 1 ? dias : horas}</b><span>${dias >= 1 ? (dias === 1 ? 'día' : 'días') : (horas === 1 ? 'hora' : 'horas')} para el cierre<small>${esc(fecha)}</small></span></div>`;
}
return `<header class="is-heroe"><div class="is-copi"></div><div class="is-saludo"><h1>${saludo}${nombre ? ', ' + esc(nombre) : ''}</h1><p>${frase}</p></div>${reloj}</header>`;
}
function isCopi(raiz, cara){
const caja = raiz.querySelector('.is-copi');
if (caja && typeof copiFigura === 'function') copiFigura(caja, { ancho: 112, cara, antena: 'reposo', saluda: cara === 'alegria' || !raiz.querySelector('.is-carga') });
}
function isCuerpo(d){
if (!d.ms.length) return '<div class="sg-vacio"><b>Todavía no hay municipios en el corte 2</b>Cuando se importe la tabla del plan, aquí verá el avance de cada alcaldía.</div>';
const pct = (n, de) => !de ? 0 : n >= de ? 100 : Math.min(99, Math.round(100 * n / de));
const cifra = (icono, n, de, texto, conjunto) => `<div class="vd-k"><span class="vd-k-i">${ic(icono)}</span><span class="vd-k-n">${formatNum(n, 0)}<small> de ${formatNum(de, 0)}</small></span><span class="vd-k-l">${texto}</span>
      <span class="a2-pct"><span class="vd-barra" aria-hidden="true"><i style="width:${pct(n, de)}%"></i></span><b>${pct(n, de)}&nbsp;%</b></span><span class="vd-k-s">${conjunto}</span></div>`;
const nombres = l => { const v = l.slice(0, 5).map(m => av2Nombre(m.municipio)), mas = l.length - v.length; return v.join(', ') + (mas > 0 ? ` y ${mas} más` : ''); };
const pend = (tono, l, uno, varios, paso) => l.length ? isFila(tono, l.length, l.length === 1 ? uno : varios, esc(nombres(l)), `data-is-etapa="${paso}"`) : '';
const filas = pend('des', d.des, 'municipio cambió respuestas: debe certificar otra vez', 'municipios cambiaron respuestas: deben certificar otra vez', 'des')
+ pend('sin', d.sin, 'municipio no ha empezado', 'municipios no han empezado', 'sin')
+ pend('pdf', d.pdf, 'municipio respondió todo: falta la firma', 'municipios respondieron todo: falta la firma', 'pdf')
+ pend('res', d.res, 'municipio está respondiendo', 'municipios están respondiendo', 'res');
const ult = d.ms.filter(m => m.ultima_respuesta).sort((a, b) => (a.ultima_respuesta < b.ultima_respuesta ? 1 : -1)).slice(0, 4);
return `<section class="vd is-vd" aria-label="Lo que le toca y avance del corte 2"><div id="is-toca"></div><h2 class="vd-tit">Avance del corte 2</h2><div class="vd-kpi">
        ${cifra('firma', d.car.length, d.ms.length, 'municipios certificaron', 'con el PDF firmado en el sistema')}
        ${cifra('escuela', d.respondidas, d.sedes, 'sedes respondidas', d.topNota)}
        ${cifra('rector', d.rectores, d.ies, 'rectores confirmados', 'uno por cada institución educativa')}</div></section>
      <div class="is-cols"><section aria-labelledby="is-pend"><h2 id="is-pend">Lo que falta</h2>
          <div class="is-lista" id="is-lista">${filas || `<div class="is-bien">${ic('bien')}<span>Todos los municipios tienen su certificación al día.</span></div>`}</div></section>
        <aside><h2>Accesos</h2><div class="is-accesos">${isAccesos()}</div>
          ${ult.length ? `<h2>Últimos en responder</h2><ul class="is-ult">${ult.map(m => `<li><button type="button" data-is-muni="${esc(m.municipio)}"><b>${esc(av2Nombre(m.municipio))}</b><span>${esc(hace(m.ultima_respuesta))}</span></button></li>`).join('')}</ul>` : ''}</aside></div>`;
}
const isAcceso = (v, icono, t, s) => isVe(v) ? `<button type="button" class="is-acceso" data-is-ir="${v}"><span class="is-ic">${ic(icono)}</span><span><b>${t}</b><small>${s}</small></span></button>` : '';
const isAccesos = () => (rol === 'infra' || rol === 'planea' ? isAcceso('autoriza', 'sello', 'Autorización de sedes', 'Del soporte a la entrega') : '') + isAcceso('avance2', 'avance', 'Avance por municipio', 'Sede por sede, en solo lectura')
+ isAcceso('plan', 'tabla', 'Tabla del plan', ROLES[rol].edita || ROLES[rol].verifica ? 'Buscar, filtrar y editar' : 'Buscar y filtrar')
+ isAcceso('tablero3d', 'mapa', 'Tablero de Caldas', 'Mapa y gráficas') + isAcceso('cortes', 'corte', 'Cortes', 'Resultados, certificados y cambios');
async function isCola(){
if (!VER_AUTORIZACION) return null;
try { const r = await backend('listarAutorizaciones', { token: sesion.token }); return r && r.ok ? r.sedes || [] : null; } catch (err) { return null; }
}
function isToca(raiz, sedes){
const caja = raiz.querySelector('#is-toca');
if (!caja || !sedes || raiz !== isRaiz) return;
const n = p => sedes.filter(s => s.paso === p).length, fin = n('firma') + n('entrega');
const conc = rol !== 'planea' ? n('concepto') : 0, dec = rol !== 'infra' ? n('decision') : 0, cert = rol !== 'infra' ? fin : 0;
const fila = (c, paso, uno, varios, det) => c ? `<button type="button" class="vd-k" data-is-au="${paso}"><span class="vd-k-i">${ic('sello')}</span><span class="vd-k-n">${formatNum(c, 0)}</span><span class="vd-k-l">${c === 1 ? uno : varios}</span><span class="vd-k-s">${det}</span></button>` : '';
const filas = fila(conc, 'concepto', 'sede espera su concepto', 'sedes esperan su concepto', 'Ya tienen soporte de la alcaldía')
+ fila(dec, 'decision', 'sede espera su decisión', 'sedes esperan su decisión', 'Ya tienen concepto de Infraestructura')
+ fila(cert, n('firma') ? 'firma' : 'entrega', 'certificado por firmar o entregar', 'certificados por firmar o entregar', 'Aprobadas, falta el certificado firmado o su entrega');
const cont = `<h2 class="vd-tit" id="is-toca-t">Lo que le toca</h2>${filas ? `<div class="vd-kpi">${filas}</div>` : '<p class="vd-sub">Nada pendiente en autorización</p>'}`;
caja.innerHTML = caja.closest('.vd') ? cont : `<section class="vd is-vd" aria-labelledby="is-toca-t">${cont}</section>`;
}
const isFila = (tono, n, texto, detalle, attr) => `<button type="button" class="is-pend ${tono}" ${attr}><b>${formatNum(n, 0)}</b><span>${texto}<small>${detalle}</small></span>${ic('der')}</button>`;
async function isPresupuestos(raiz){
if (!isVe('verif') || ROLES[rol].sinSedes) return;
if (!SEDES) { try { await cargarSedes(); } catch (err) { return; } }
const lista = raiz.querySelector('#is-lista');
if (raiz !== isRaiz || !lista || !SEDES) return;
const n = SEDES.filter(s => s.presupuesto && s.presupuesto.estado === 'RADICADO').length;
const h = HALLAZGOS && isVe('hallazgos') ? hallazgosPendientes(HALLAZGOS).length : 0;
const filas = (n ? isFila('pre', n, n === 1 ? 'presupuesto por verificar' : 'presupuestos por verificar', 'Esperan el concepto de la Secretaría', 'data-is-ir="verif"') : '')
+ (h ? isFila('pre', h, h === 1 ? 'hallazgo abierto' : 'hallazgos abiertos', 'En los presupuestos cargados', 'data-is-ir="hallazgos"') : '');
if (filas) lista.insertAdjacentHTML('beforeend', filas);
}
function isClic(ev){
const b = ev.target.closest('button');
if (!b) return;
if (b.hasAttribute('data-is-reintentar')) pintarInicioSed(isRaiz.parentElement);
else if (b.dataset.isAu) autorizaIrPaso(b.dataset.isAu);
else if (b.dataset.isIr) irA(b.dataset.isIr);
else if (b.dataset.isEtapa){ av2Filtro = b.dataset.isEtapa; irA('avance2'); }
else if (b.dataset.isMuni) av2Ventana(b.dataset.isMuni);
}
;
const INTRO_CLAVE = 'reco-intro-vista';
const INTRO_GUIAS = {
alcalde: {
video: 'video/intro_alcaldia_app.mp4?v=61', ligero: 'video/intro_alcaldia_ligero.mp4?v=64', poster: 'video/intro_alcaldia_app.jpg?v=64', dur: 119.1, obligatoria: true,
completo: 'video/intro_alcaldia.mp4',
titulo: 'Antes de empezar, vea qué debe hacer', aria: 'Copi explica los cinco pasos',
frases: [
[0.60, 4.32, 0, '¡Hola! Soy Copi. En un minuto le muestro qué debe hacer aquí.'],
[4.77, 12.54, 0, 'La Secretaría de Educación necesita saber cómo van las obras en las sedes de su municipio. Son cinco pasos, en un solo certificado.'],
[12.99, 18.73, 1, 'Paso uno: diga quién responde: su nombre, su cargo, su teléfono y su correo.'],
[19.18, 28.61, 2, 'Paso dos: abra cada sede y elija una de tres opciones. Si marca «Sí, está bien», lo registrado queda igual y solo completa lo que falte.'],
[29.06, 40.33, 2, 'Si marca «No, hay que corregir», diga qué no está bien y cambie los datos. Y si marca «Ya fue reconstruida», la obra queda como terminada: diga quién aportó y las fechas.'],
[40.78, 52.50, 2, '¿Tiene o tendrá intervención? Marque «Sí» cuando la obra terminó, está en marcha o alguien ya la tiene planificada, aunque no haya empezado. En ese último caso, elija el estado: Planeación.'],
[52.95, 64.55, 2, 'Si marca «No», aparecen dos preguntas más: si la sede debe entrar en los futuros planes de intervención de la Gobernación, y por qué. Escriba qué necesita la sede, o por qué no lo necesita.'],
[65.00, 72.28, 2, 'Si ya había guardado una sede con «No», verá la etiqueta «Pregunta nueva». Ábrala y responda esas dos preguntas.'],
[72.73, 76.86, 2, 'Si hay una obra, cuente quién aporta y, si lo sabe, cuánto.'],
[77.31, 83.60, 2, 'Arriba verá el tipo de afectación. Si cambió, actualícelo al final de la sede, después de elegir una opción.'],
[84.05, 90.54, 2, 'Las sedes marcadas «Prioridad 1» (antes «Top 140») las atiende la Gobernación: puede verlas, pero no responderlas.'],
[90.99, 95.76, 3, 'Paso tres: revise los datos de cada rector y corrija los que hayan cambiado.'],
[96.21, 103.21, 4, 'Paso cuatro es opcional: si los conoce, escriba cuánto invirtió la alcaldía y cuánto cuesta reconstruir las sedes.'],
[103.66, 110.46, 5, 'Y paso cinco: descargue el certificado, el alcalde lo firma y usted lo carga aquí en PDF. ¡Con eso termina!'],
[110.91, 116.75, 6, 'Puede guardar por partes y volver cuando quiera. Si tiene dudas, haga clic en mí. ¡Empecemos!'],
],
pasos: [
['Quién responde', 'Su nombre, su cargo, su teléfono y su correo.'],
['Las sedes', 'Elija una de las tres opciones y complete lo que le pida. En «¿Tiene o tendrá intervención?», marque «Sí» también si la obra está planificada. Si marca «No», diga si la sede debe entrar en los futuros planes de la Gobernación y por qué. Si la afectación cambió, actualícela al final de la sede. Las de «Prioridad 1: Valoración», a cargo de la Gobernación, y las que están sin afectación no se responden.'],
['Los rectores', 'Corrija los datos que hayan cambiado.'],
['Los valores del municipio', 'Opcional: cuánto invirtió la alcaldía y cuánto cuesta reconstruir.'],
['El certificado', 'Descárguelo, el alcalde lo firma y usted lo carga en PDF.'],
] },
planea: {
video: 'video/intro_planeacion.mp4?v=31', ligero: 'video/intro_planeacion_ligero.mp4?v=64', poster: 'video/intro_planeacion.jpg?v=64', dur: 52.8, obligatoria: true,
titulo: 'Copi le muestra la aplicación', aria: 'Copi muestra las pantallas de Planeación',
frases: [
[0.60, 5.13, 0, '¡Hola! Soy Copi. En un minuto le muestro cómo seguir la reconstrucción desde aquí.'],
[5.78, 11.01, 1, 'En Inicio está lo del día: cuántas alcaldías ya certificaron y cuáles van atrasadas.'],
[11.46, 17.59, 2, 'En Avance por municipio ve en qué va cada alcaldía, y la Lista de llamadas le dice a quién llamar hoy.'],
[18.04, 23.94, 3, 'En la Tabla del plan puede corregir los datos del plan y de los rectores. Cada cambio queda registrado.'],
[24.39, 33.53, 3, 'Si una alcaldía pide sacar una sede de Prioridad 1 (antes Top 140), verá un aviso en la Tabla del plan: revise la carta del rector y acepte o rechace el cambio.'],
[33.98, 41.85, 4, 'El Tablero de Caldas muestra todo el departamento: una torre por municipio y un ladrillo por sede. Con un clic baja hasta la sede.'],
[42.60, 46.47, 5, 'En Cortes compara el primer corte con el segundo y ve qué cambió.'],
[46.92, 50.42, 6, 'Si tiene dudas, haga clic en mí. ¡Manos a la obra!'],
],
pasos: [
['Inicio', 'Cuántas alcaldías certificaron y cuáles van atrasadas.'],
['Avance y llamadas', 'En qué va cada alcaldía y a quién llamar hoy.'],
['Tabla del plan', 'Corrija datos del plan y de los rectores; todo queda registrado. Ahí llegan las solicitudes de Prioridad 1.'],
['Tablero de Caldas', 'Una torre por municipio y un ladrillo por sede.'],
['Cortes', 'Qué cambió entre el primer y el segundo corte.'],
] },
};
const introGuia = () => INTRO_GUIAS[rol] || null;
let introVentana = null;
const introQuien = () => String((typeof correoActual === 'string' && correoActual) || (sesion && sesion.nombre) || 'alcaldia').toLowerCase();
function introVista(){
try { const v = (localStorage.getItem(INTRO_CLAVE) || '').split('|'); return v.includes('1') || v.includes(introQuien()); }
catch (e){ return false; }
}
function introMarcar(){
if (introVista()) return;
try { localStorage.setItem(INTRO_CLAVE, [localStorage.getItem(INTRO_CLAVE), introQuien()].filter(Boolean).join('|')); } catch (e){ }
}
const introHora = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function introSiFalta(){
const g = introGuia();
if (sesion && g && !introVista()) introAbrir(g.obligatoria);
}
function introCerrar(){
if (!introVentana) return;
const d = introVentana; introVentana = null;
const v = d.querySelector('video'); if (v){ v.pause(); v.removeAttribute('src'); v.load(); }
d.close(); d.remove();
}
function introAbrir(obligatoria){
const G = introGuia(); if (!G) return;
introCerrar();
const d = document.createElement('dialog');
d.className = 'intro'; d.setAttribute('aria-labelledby', 'intro-tit');
d.innerHTML = `
      <div class="intro-caja">
        <header class="intro-cab">
          <h2 id="intro-tit">${obligatoria || !G.obligatoria ? G.titulo : 'Presentación de Copi'}</h2>
          ${obligatoria ? '' : `<button type="button" class="intro-x" aria-label="Cerrar">${ic('cerrar')}</button>`}
        </header>
        <div class="intro-cine">
          <video playsinline preload="${conexionLenta() ? 'metadata' : 'auto'}" poster="${G.poster}" src="${conexionLenta() ? G.ligero : G.video}" aria-label="${G.aria}"></video>
          <button type="button" class="intro-play"><i aria-hidden="true"></i><span>Ver la explicación (${Math.round(G.dur / 60) === 1 ? '1 minuto' : Math.round(G.dur / 60) + ' minutos'})</span></button>
        </div>
        <div class="intro-barra"><progress max="1" value="0" aria-label="Avance del video"></progress><span class="intro-t">${introHora(G.dur)}</span>
          <button type="button" class="intro-pausa intro-atras" hidden aria-label="Devolver 10 segundos">‹ 10 s</button><button type="button" class="intro-pausa" hidden>Pausar</button></div>
        <p class="intro-sub" aria-hidden="true"></p>
        <ol class="intro-pasos">${G.pasos.map(([t, s], i) => `<li data-paso="${i + 1}"><i aria-hidden="true">${i + 1}</i><span><b>${t}</b><small>${s}</small></span></li>`).join('')}</ol>
        <footer class="intro-pie"><p class="intro-nota" role="status"></p>
          <button type="button" class="sg-btn prim intro-sigue">${obligatoria ? 'Empezar' : 'Cerrar'}</button></footer>
      </div>`;
const $ = s => d.querySelector(s), v = $('video'), play = $('.intro-play'), pausa = $('.intro-pausa:not(.intro-atras)'), atras = $('.intro-atras'), sigue = $('.intro-sigue'), nota = $('.intro-nota'), sub = $('.intro-sub');
let libre = !obligatoria, visto = 0, reloj = 0;
const liberar = tx => { libre = true; sigue.disabled = false; nota.textContent = tx || ''; clearTimeout(reloj); };
const falla = () => { if (introVentana !== d) return; v.pause(); d.classList.add('sin-video'); liberar('El video no cargó. Lea los pasos y continúe.'); };
sigue.disabled = !libre;
if (!libre) nota.textContent = 'Podrá empezar cuando termine el video.';
const tocar = () => {
if (v.ended) v.currentTime = 0;
clearTimeout(reloj); reloj = setTimeout(() => { if (v.currentTime < 0.1) falla(); }, 15000);
Promise.resolve(v.play()).catch(e => { if (e && e.name !== 'AbortError') falla(); });
};
play.addEventListener('click', tocar);
v.addEventListener('click', () => v.paused ? tocar() : v.pause());
pausa.addEventListener('click', () => v.paused ? tocar() : v.pause());
atras.addEventListener('click', () => { v.currentTime = Math.max(0, v.currentTime - 10); });
v.addEventListener('play', () => { play.hidden = true; pausa.hidden = false; atras.hidden = false; pausa.textContent = 'Pausar'; });
v.addEventListener('pause', () => { pausa.textContent = 'Seguir'; });
v.addEventListener('error', falla);
let parado = 0;
v.addEventListener('waiting', () => { clearTimeout(parado); parado = setTimeout(() => { if (!libre) liberar('La conexión está lenta. Si prefiere, lea los pasos y continúe.'); }, 12000); });
v.addEventListener('playing', () => clearTimeout(parado));
v.addEventListener('seeking', () => { if (!libre && v.currentTime > visto + 1) v.currentTime = visto; });
v.addEventListener('timeupdate', () => {
const t = v.currentTime, dur = v.duration || G.dur;
if (!v.seeking) visto = Math.max(visto, t);
$('progress').value = t / dur; $('.intro-t').textContent = introHora(Math.max(0, dur - t));
const f = G.frases.find(x => t >= x[0] - 0.15 && t <= x[1] + 0.4);
const tx = f ? f[3] : ''; if (f && sub.textContent !== tx) sub.textContent = tx;
const paso = (G.frases.filter(x => t >= x[0] - 0.3).pop() || [0, 0, 0])[2];
d.querySelectorAll('.intro-pasos li').forEach(li => { const n = +li.dataset.paso; li.classList.toggle('on', n === paso); li.classList.toggle('hecho', paso > n); });
});
v.addEventListener('ended', () => { liberar('Listo. Puede volver a verla desde el menú de su usuario.'); pausa.hidden = true; atras.hidden = true; play.hidden = false; play.querySelector('span').textContent = 'Ver otra vez'; sigue.focus(); });
const salirDe = () => { if (!libre) return; introMarcar(); introCerrar(); };
sigue.addEventListener('click', salirDe);
if ($('.intro-x')) $('.intro-x').addEventListener('click', salirDe);
d.addEventListener('cancel', e => { e.preventDefault(); salirDe(); });
d.addEventListener('close', () => { if (introVentana === d && !libre){ introVentana = null; d.remove(); introAbrir(true); } });
document.body.appendChild(d);
introVentana = d;
d.showModal();
play.focus();
}
;
const INAL_PASOS = [
['quien', 'Quién responde', 'Su nombre, su cargo y cómo contactarlo.'],
['sedes', 'Sedes', 'Diga si hay obra, quién aporta, cuánto y en qué va.'],
['rectores', 'Rectores', 'Revise el nombre, el celular y el correo.'],
['valor', 'Valores del municipio', 'Opcional: cuánto invirtió la alcaldía y cuánto cuesta reconstruir.'],
['cert', 'Certificado', 'Descárguelo, hágalo firmar y cárguelo en PDF.'],
];
let inAlGen = 0;
let inAlReloj = null;
function inAlFecha(s){
if (!s) return '';
let t = String(s);
if (/^\d{4}-\d\d-\d\d$/.test(t)) t += 'T12:00:00-05:00';
const d = new Date(t);
return isNaN(d) ? '' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d);
}
function inAlEstado(D){
const sedes = D.sedes.filter(s => !s.respuesta && !s.top140 && !s.sin_afect).length, ies = D.instituciones.filter(i => !i.confirmado).length, c = D.certificacion || {};
const hecho = Object.fromEntries(c2PasosDe(D)), sigue = (INAL_PASOS.find(([p]) => !hecho[p] && p !== 'valor') || ['cert'])[0];
let frase = { quien: 'Empiece por decir quién responde por la alcaldía.', sedes: sedes === 1 ? 'Le falta 1 sede por responder.' : `Le faltan ${sedes} sedes por responder.`,
rectores: ies === 1 ? 'Le falta confirmar los datos de 1 rector.' : `Le falta confirmar los datos de ${ies} rectores.`,
cert: c.generado ? 'Falta firmar el certificado y cargarlo en PDF.' : 'Ya respondió todo. Falta descargar el certificado.' }[sigue];
if (hecho.cert) frase = 'Su municipio está certificado. Hoy no tiene pendientes.';
else if (c.etapa === 'desactualizada' && !sedes && !ies) frase = 'Cambió respuestas después de cargar su certificación: descargue una nueva, fírmela y cárguela otra vez.';
hecho.valor = c2HayValores(D);
return { hecho, sigue, frase, fin: hecho.cert };
}
function inAlDetenerReloj(){ if (inAlReloj){ clearInterval(inAlReloj); inAlReloj = null; } }
function inAlPintarCuenta(el, cierreISO){
const ms = new Date(cierreISO).getTime() - Date.now();
if (!(ms > 0)){ el.innerHTML = '<p>El plazo terminó.</p>'; return false; }
const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
el.setAttribute('aria-label', `Faltan ${d} días, ${h} horas y ${mi} minutos para el cierre`);
el.innerHTML = [[d, 'día', 'días'], [h, 'hora', 'horas'], [mi, 'minuto', 'minutos']].map(([n, u, v]) => `<div><b>${n}</b><span>${n === 1 ? u : v}</span></div>`).join('');
return true;
}
async function inAlIr(v, paso){
await irA(v);
if (paso && vista === 'corte2') c2AbrirPaso(paso);
}
async function pintarInicioAlcalde(contenedor){
const gen = ++inAlGen;
inAlDetenerReloj();
contenedor.innerHTML = '<div class="ia-raiz"><div class="ia-esq" role="status" aria-label="Cargando"></div></div>';
const pedir = acc => backend(acc, { token: sesion && sesion.token }).catch(e => ({ ok: false, error: (e && e.message) || 'No se pudo contactar el servidor.' }));
const primero = pedir('resumenCorte1');
const D = await pedir('listarCorte2');
if (gen !== inAlGen) return;
const hora = new Date().getHours(), saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
const nombre = String((sesion && sesion.nombre) || '').trim(), muni = c2Cap((sesion && sesion.alcance) || '');
const pila = nombre && !/^alcald/i.test(nombre) ? ', ' + c2Cap(nombre.split(/\s+/)[0]) : '';
const E = D.ok ? inAlEstado(D) : null, abierto = D.ok && D.abierto !== false && new Date(D.cierre) > Date.now();
if (D.ok) c2MenuDe(D);
const frase = !D.ok ? `No se pudo traer su avance (${esc(D.error || 'error')}).` : !abierto && !E.fin ? 'El plazo terminó. Puede consultar sus respuestas.' : E.frase;
const boton = !D.ok ? '<button type="button" class="ia-cta" data-reintentar="1">Intentar de nuevo</button>'
: `<button type="button" class="ia-cta" data-ir="corte2" data-p="${E.sigue}">${!abierto ? 'Ver sus respuestas' : E.fin ? 'Ver mi certificación' : 'Continuar'}${ic('der')}</button>`;
const fila = (attr, marca, t, sub, fin) => `<li><button type="button" class="ia-fila" ${attr}>${marca}<span class="tx"><b>${t}</b><small>${sub}</small></span>${fin || ''}${ic('der')}</button></li>`;
contenedor.innerHTML = `<div class="ia-raiz">
      <section class="ia-portada"><div class="ia-copi" aria-hidden="true"></div>
        <div class="ia-hoy"><p class="ia-muni">Alcaldía de ${esc(muni)}</p><h1>${saludo}${esc(pila)}</h1><p class="ia-frase">${frase}</p>${boton}</div>
        ${abierto && !ocultarPlazo() ? `<div class="ia-plazo"><p>El plazo cierra el <b>${esc(c2Plazo(D).dia)}</b></p><div class="ia-cuenta" role="timer"></div></div>` : ''}</section>
      <div class="ia-cols"><section><h2>Certificación, paso a paso</h2><ol class="ia-lista" id="ia-pasos">${INAL_PASOS.map(([p, t, sub], i) => {
const ok = E && E.hecho[p], act = E && abierto && !E.fin && E.sigue === p;
return fila(`data-ir="corte2" data-p="${p}"${act ? ' aria-current="step"' : ''}`, `<span class="ia-n${ok ? ' ok' : ''}" aria-hidden="true">${ok ? '✓' : i + 1}</span>`, t, sub,
ok ? '<span class="sg-etiqueta ok">Hecho</span>' : act ? '<span class="sg-etiqueta ambar">Sigue</span>' : p === 'valor' ? '<span class="sg-etiqueta no">Opcional</span>' : '');
}).join('')}</ol></section>
      <section><h2>Para consultar</h2><ul class="ia-lista">
        ${fila('data-ir="cortes:c1"', ic('historia'), 'Primer corte', '<span id="ia-c1">Lo que respondió su alcaldía entre septiembre y octubre.</span>')}
        ${fila('data-ir="plan"', ic('tabla'), 'Sus sedes en el plan', 'Qué está previsto para cada sede.')}
        ${fila('data-ir="tablero3d"', ic('mapa'), 'Tablero de Caldas', 'El mapa del departamento.')}</ul></section></div></div>`;
const raiz = contenedor.firstElementChild;
raiz.addEventListener('click', e => {
const b = e.target.closest('button');
if (!b) return;
if (b.dataset.reintentar) pintarInicioAlcalde(contenedor); else if (b.dataset.ir) inAlIr(b.dataset.ir, b.dataset.p);
});
const copi = typeof copiFigura === 'function' && copiFigura(raiz.querySelector('.ia-copi'), { ancho: matchMedia('(max-width:560px)').matches ? 80 : 150, cara: 'alegria', antena: E && E.fin ? 'celebra' : 'reposo', saluda: true });
if (!copi) raiz.querySelector('.ia-portada').classList.add('sin-copi');
const cuenta = raiz.querySelector('.ia-cuenta');
if (cuenta && inAlPintarCuenta(cuenta, D.cierre)) inAlReloj = setInterval(() => { if (!cuenta.isConnected || !inAlPintarCuenta(cuenta, D.cierre)) inAlDetenerReloj(); }, 30 * 1000);
const r1 = await primero, cert = r1.ok && r1.propio && r1.propio.certificacion, el = raiz.querySelector('#ia-c1');
if (gen === inAlGen && el && cert) el.textContent = `Usted certificó el ${inAlFecha(cert.fecha)}.`;
}
;
let ctGen = 0, ctRaiz = null, ctPest = 'c1', ctD = null;
let ctFiltro = 'todos', ctBusca = '', ctMov = 'todos', ctVer = 30, ctAmbito = 'muni';
const CT_PASO = 30;
const CT_ESTADOS = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
const CT_TODOS = ['Sin respuesta', 'Sin intervención', 'Sin estado', ...CT_ESTADOS];
const CT_NOMBRE = { c1: 'Primer corte', c2: 'Segundo corte', dif: 'Qué cambió' };
const CT_MOV = [
{ k: 'empezo', t: 'Ahora reportan intervención', u: 'Ahora reporta intervención' },
{ k: 'avanzo', t: 'Avanzaron de etapa', u: 'Avanzó de etapa' },
{ k: 'volvio', t: 'Volvieron a una etapa anterior', u: 'Volvió a una etapa anterior', ojo: true },
{ k: 'dejo', t: 'Ya no reportan intervención', u: 'Ya no reporta intervención', ojo: true },
{ k: 'quien', t: 'Cambió quién interviene', u: 'Cambió quién interviene' },
{ k: 'igual', t: 'Siguen igual', u: 'Sigue igual' } ];
const ctNum = n => new Intl.NumberFormat('es-CO').format(Number(n) || 0);
const ctPct = (a, b) => (b ? Math.round(a * 1000 / b) / 10 : 0).toString().replace('.', ',') + ' %';
const ctColor = e => (typeof TAB3D_LADRILLO !== 'undefined' && TAB3D_LADRILLO[e]) || '#8FA096';
function ctFecha(s, corta){
if (!s) return '';
const t = String(s), d = new Date(/^\d{4}-\d\d-\d\d$/.test(t) ? t + 'T12:00:00-05:00' : t);
return isNaN(d) ? '' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: corta ? 'short' : 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d);
}
const ctEstado = r => !r || !r.tiene_intervencion ? 'Sin respuesta' : r.tiene_intervencion !== 'Sí' ? 'Sin intervención' : CT_ESTADOS.includes(r.estado_obra) ? r.estado_obra : 'Sin estado';
const ctPunto = e => `<span class="ct-est"><i style="background:${ctColor(e)}"></i>${esc(e)}</span>`;
const ctInterno = () => !!(ROLES[rol] && ROLES[rol].interno);
function ctAbrir(p){ ctPest = CT_NOMBRE[p] ? p : 'c1'; }
async function ctPide(accion){
try { const r = await backend(accion, { token: sesion && sesion.token }); return r && r.ok ? r : { error: (r && r.error) || 'No se pudo consultar el servidor.' }; }
catch (err) { return { error: (err && err.message) || 'No se pudo contactar el servidor.' }; }
}
function pintarCortes(contenedor){
const gen = ++ctGen, D = { c1: null, tab: null, av: null, conf: !ctInterno() };
ctD = D; ctFiltro = 'todos'; ctBusca = ''; ctMov = 'todos'; ctVer = CT_PASO; ctAmbito = 'muni';
const raiz = document.createElement('div');
raiz.className = 'ct';
raiz.innerHTML = encabezado({ icono: 'corte', titulo: 'Cortes', sub: 'Lo que respondió y firmó cada alcaldía en cada corte, y qué cambió entre los dos.',
acciones: '<button type="button" class="sg-btn sec" data-ct-otra>Actualizar</button>' }) +
`<div class="ct-tabs" role="tablist" aria-label="Cortes">${Object.keys(CT_NOMBRE).map(k =>
`<button type="button" role="tab" class="ct-tab" id="ct-t-${k}" data-ct-p="${k}" aria-controls="ct-panel"><b>${CT_NOMBRE[k]}</b><span id="ct-s-${k}"></span></button>`).join('')}</div>
      <div class="ct-panel" id="ct-panel" role="tabpanel" tabindex="-1"></div>`;
contenedor.replaceChildren(raiz);
ctRaiz = raiz;
raiz.addEventListener('click', ctClic);
raiz.addEventListener('keydown', ctTecla);
raiz.addEventListener('input', ev => { if (ev.target.id === 'ct-busca'){ ctBusca = ev.target.value; ctVer = CT_PASO; ctLista(); } });
const llega = k => r => { if (gen !== ctGen || !raiz.isConnected) return; D[k] = r; ctPanel(true); };
ctPide('resumenCorte1').then(llega('c1'));
ctPide('tableroPlan').then(llega('tab'));
if (ctInterno()){
ctPide('avanceCorte2').then(llega('av'));
cargarConfirmaciones().then(() => llega('conf')(true));
}
ctPanel();
}
const ctAbiertoC2 = () => { const c = ctD.tab && ctD.tab.cierre && new Date(ctD.tab.cierre); return !c || isNaN(c) || c > new Date(); };
function ctSumar(filas){
const t = { sedes: 0, si: 0, no: 0, snr: 0, estados: {}, quien: {} };
filas.forEach(r => {
const e = ctEstado(r); t.sedes++;
if (e === 'Sin respuesta') t.snr++; else if (e === 'Sin intervención') t.no++;
else { t.si++; t.estados[e] = (t.estados[e] || 0) + 1; const q = r.quien_interviene || 'Sin dato'; t.quien[q] = (t.quien[q] || 0) + 1; }
});
return t;
}
const ctObj = lista => (lista || []).reduce((a, x) => { a[x.valor || 'Sin dato'] = x.sedes; return a; }, {});
function ctCorte1(){
const r = ctD.c1, t = r.totales || {}, propio = r.propio, confDe = {};
if (ctInterno() && CONF) CONF.municipios.forEach(m => { confDe[m.municipio] = m; });
const caldas = { sedes: (t.con_intervencion || 0) + (t.sin_intervencion || 0) + (t.sin_responder || 0), si: t.con_intervencion || 0, no: t.sin_intervencion || 0, snr: t.sin_responder || 0, estados: ctObj(r.por_estado), quien: ctObj(r.por_quien) };
return { k: 'c1', caldas, t: propio && ctAmbito === 'muni' ? ctSumar(propio.sedes || []) : caldas, cert: propio && propio.certificacion,
munis: (r.municipios || []).map(m => {
const c = confDe[m.municipio], ent = c ? entregaPlazo(c) : null,
ce = c ? c.cargado || (c.certificaciones || []).find(x => x.evento === 'CARGADO') : m.certificacion;
return { municipio: m.municipio, sedes: m.sedes, si: m.con_intervencion, fecha: c ? ce && ce.fecha : m.fecha_certificacion, cert: ce || null,
codigo: ce ? ce.codigo_verificacion : '', alcalde: c ? (c.alcaldes || []).filter(a => a.activo).map(a => a.nombre).join(', ') : '',
p: c ? (c.cargado ? 'car' : colorConf(c.estado)) : m.fecha_certificacion ? 'car' : 'pdf', entrega: ent && ent.primera ? ent : null };
}) };
}
const ctResp2 = f => f.cambio_c1_c2 === 'sin_respuesta_c2' ? null : f.alc ? { tiene_intervencion: f.alc.hay, estado_obra: f.alc.estado, quien_interviene: f.alc.quien }
: { tiene_intervencion: f.tiene_intervencion, estado_obra: f.estado, quien_interviene: f.quien };
function ctCorte2(){
const filas = ctD.tab.filas, mio = !ctInterno() && (ctD.tab.municipios || []).find(m => filas[0] && m.municipio === filas[0].municipio);
return { k: 'c2', t: ctSumar(filas.map(ctResp2)), mio,
munis: ((ctD.av && ctD.av.municipios) || []).map(m => { const c = m.certificado;
return { municipio: m.municipio, sedes: av2ACargo(m), resp: av2Hechas(m), fecha: c && c.fecha, cert: c || null, codigo: '', alcalde: m.alcalde || '', p: av2Paso(m).p, entrega: null }; }) };
}
function ctAntes(){
const m = {};
if (ctInterno()) (CONF ? CONF.sedes : []).forEach(s => { m[s.dane_sede] = Object.assign({ sede: s.sede, institucion: s.institucion }, s.respuesta); });
else ((ctD.c1 && ctD.c1.propio && ctD.c1.propio.sedes) || []).forEach(s => { m[s.dane_sede] = s; });
return m;
}
function ctCambios(){
const antes = ctAntes(), out = [];
ctD.tab.filas.forEach(f => {
const a = antes[f.dane_sede], b = ctResp2(f);
if (!b || !a) return;
const e1 = ctEstado(a), e2 = ctEstado(b), c = f.cambio_c1_c2;
const mov = c === 'a_si' ? 'empezo' : c === 'a_no' ? 'dejo' : c === 'cambio_estado' ? (CT_TODOS.indexOf(e2) < CT_TODOS.indexOf(e1) ? 'volvio' : 'avanzo') : c === 'cambio_quien' ? 'quien' : 'igual';
out.push({ f, a, e1, e2, mov });
});
return out;
}
function ctSubtitulos(){
const pon = (k, t) => { const el = ctRaiz.querySelector('#ct-s-' + k); if (el) el.textContent = t; };
const c = ctD.c1 && ctD.c1.corte, cierre = ctD.tab && ctD.tab.cierre;
pon('c1', c ? `Cerró el ${ctFecha(c.hasta, true)}` : 'Cerrado');
pon('c2', cierre ? (ctAbiertoC2() ? ocultarPlazo() ? 'En curso' : `Abierto hasta el ${ctFecha(cierre, true)}` : `Cerró el ${ctFecha(cierre, true)}`) : 'En curso');
pon('dif', 'Del primero al segundo');
ctRaiz.querySelectorAll('.ct-tab').forEach(b => { const si = b.dataset.ctP === ctPest; b.setAttribute('aria-selected', si); b.tabIndex = si ? 0 : -1; });
ctRaiz.querySelector('#ct-panel').setAttribute('aria-labelledby', 'ct-t-' + ctPest);
}
function ctPanel(porDatos){
const p = ctRaiz && ctRaiz.querySelector('#ct-panel');
if (!p) return;
ctSubtitulos();
const pide = ctPest === 'c1' ? ['c1', 'conf'] : ctPest === 'c2' ? (ctInterno() ? ['tab', 'av'] : ['tab']) : ['c1', 'tab', 'conf'];
const falla = pide.map(k => ctD[k]).find(x => x && x.error) || (ctPest === 'dif' && ctInterno() && ctD.conf && !CONF ? { error: confError || 'No se pudieron traer las respuestas del primer corte.' } : null);
if (falla){ p.innerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo cargar esta parte</b><p>${esc(falla.error)}</p><button type="button" class="sg-btn prim" data-ct-otra>Intentar de nuevo</button></div>`; return; }
if (pide.some(k => !ctD[k])){ p.innerHTML = '<p class="ct-carga" role="status">Cargando…</p>'; return; }
if (porDatos && p.dataset.listo === ctPest) return;
p.dataset.listo = ctPest;
p.innerHTML = ctPest === 'dif' ? ctDifHtml() : ctCorteHtml(ctPest === 'c1' ? ctCorte1() : ctCorte2());
ctLista();
}
const ctCifra = (n, t, s, de) => `<div class="vd-k"><span class="vd-k-n">${ctNum(n)}${de != null ? `<small> de ${ctNum(de)}</small>` : ''}</span><span class="vd-k-l">${t}</span>${s ? `<span class="vd-k-s">${s}</span>` : ''}</div>`;
function ctResultados(t, c1){
const partes = [[t.si, 'var(--accion)', 'con intervención'], [t.no, '#AEB8B2', 'sin intervención'], [t.snr, '#E39AA8', 'sin responder']].filter(x => x[0]);
const quien = Object.entries(t.quien).sort((a, b) => b[1] - a[1]), max = quien.length ? quien[0][1] : 1;
const est = CT_ESTADOS.concat(t.estados['Sin estado'] ? ['Sin estado'] : []), alto = Math.max(1, ...est.map(e => t.estados[e] || 0));
return `<div class="ct-res">
      <section class="ct-caja ct-ancha"><h3>${c1 ? '¿La sede tiene una intervención?' : '¿La sede tiene o tendrá intervención?'}</h3>
        <div class="ct-apila" aria-hidden="true">${partes.map(x => `<i style="flex:${x[0]} 0 0;background:${x[1]}"></i>`).join('')}</div>
        <ul class="ct-ley">${partes.map(x => `<li><i style="background:${x[1]}"></i><b>${ctNum(x[0])}</b> ${x[2]} <small>${ctPct(x[0], t.sedes)}</small></li>`).join('')}</ul></section>
      ${t.si ? `<section class="ct-caja"><h3>En qué etapa va la obra</h3>
        <ol class="ct-cols">${est.map(e => { const n = t.estados[e] || 0; return `<li><b>${ctNum(n)}</b><span class="ct-col" aria-hidden="true"><i style="height:${Math.round(100 * n / alto)}%;background:${ctColor(e)}"></i></span><span>${esc(e)}</span></li>`; }).join('')}</ol></section>
      <section class="ct-caja"><h3>Quién interviene</h3>
        <ul class="ct-barras">${quien.map(([q, n]) => `<li><span class="ct-et">${esc(q)}</span><b>${ctNum(n)}</b><span class="ct-pista" aria-hidden="true"><i style="width:${Math.max(3, Math.round(100 * n / max))}%"></i></span></li>`).join('')}</ul></section>` : ''}
    </div>`;
}
function ctCorteHtml(C){
const c1 = C.k === 'c1', t = C.t, suyo = !ctInterno(), nMun = C.munis.length, cert = C.munis.filter(m => m.p === 'car').length;
const abierto = !c1 && ctAbiertoC2(), hay = t.si + t.no, propias = c1 ? [] : ctD.tab.filas.filter(f => !cpqEsTop(f.clasificacion) && !cpqSinAf(f));
const cifras = (c1 ? ctCifra(t.sedes, suyo && ctAmbito === 'muni' ? 'sedes de su municipio' : `sedes de ${ctNum(nMun)} municipios`) : ctCifra(propias.filter(ctResp2).length, 'sedes respondidas', propias.length < t.sedes ? 'sin contar Prioridad 1: Valoración ni sin afectación' : abierto ? 'hasta hoy' : '', propias.length)) +
ctCifra(t.si, 'con intervención', c1 ? 'terminada o en proceso' : 'terminada, en proceso o planificada') + ctCifra(t.no, 'sin intervención') + (suyo ? '' : ctCifra(cert, 'alcaldías certificaron', 'con el PDF firmado cargado', nMun));
const aviso = abierto ? `<div class="ct-aviso"><p><b>Este corte está abierto.</b> Las cifras cambian cada vez que una alcaldía guarda una respuesta.</p>
        ${suyo ? '<button type="button" class="sg-btn prim" data-ct-ir="corte2">Ir a la certificación</button>' : '<button type="button" class="sg-btn sec" data-ct-ir="avance2">Ver a quién le falta</button>'}</div>` : '';
return `<div class="vd ct-vd"><div class="vd-kpi">${cifras}</div></div>${aviso}
      ${suyo ? ctSuyoHtml(C) : ''}
      <div class="ct-h"><h2>Resultados</h2>${suyo && c1 ? `<div class="sg-chips" role="group" aria-label="De quién son los resultados">${[['muni', 'Su municipio'], ['caldas', 'Todo Caldas']].map(([k, x]) => `<button type="button" class="sg-chip" data-ct-amb="${k}" aria-pressed="${ctAmbito === k}">${x}</button>`).join('')}</div>` : ''}</div>
      ${hay ? ctResultados(t, c1) : '<div class="sg-vacio"><b>Todavía no hay respuestas en este corte</b><p>Cuando se guarde la primera, aquí se verán los resultados.</p></div>'}
      ${suyo ? ctSedesSuyasHtml() : ctCertificadosHtml(C)}
      <details class="ct-como"><summary>Qué se preguntó y cómo se cuenta</summary><div>${c1
? `<ol>${((ctD.c1.corte && ctD.c1.corte.preguntas) || []).map(p => `<li>${esc(p)}</li>`).join('')}</ol><p>Al terminar, cada alcalde firmó una certificación con sus respuestas y la cargó aquí. Este corte ya no se puede cambiar.</p>`
: '<p>La alcaldía revisa, sede por sede, lo que respondió en el primer corte: lo confirma o lo corrige. Además escribe el valor y las fechas de cada obra, y el valor estimado de reconstruir todas sus sedes. Aquí solo se cuentan las sedes ya respondidas en este corte.</p>'}
        <p>Se cuentan las sedes oficiales, activas y con matrícula de los municipios no certificados. Manizales no entra, porque tiene su propia secretaría.</p>${c1 && !suyo ? `<p>«A tiempo» significa que la primera certificación se cargó antes del plazo original: ${esc(CONFIRMACION_PLAZO_ORIGINAL)}</p>` : ''}</div></details>`;
}
const ctListo = m => m.p === 'car';
const CT_FILTROS = {
c1: [['todos', 'Todas', () => true], ['car', 'Certificaron', ctListo], ['a-tiempo', 'A tiempo', m => m.entrega && m.entrega.clave === 'a-tiempo'], ['ampliacion', 'En la ampliación', m => m.entrega && m.entrega.clave === 'ampliacion'], ['falta', 'Sin certificar', m => !ctListo(m)]],
c2: [['todos', 'Todas', () => true], ['car', 'Certificaron', ctListo], ['falta', 'Les falta', m => !ctListo(m)]] };
const CT_ETIQ = { car: 'Certificó', des: 'Desactualizada', pdf: 'Falta firmar', res: 'Respondiendo', sin: 'Sin empezar' };
function ctCertificadosHtml(C){
const c1 = C.k === 'c1';
return `<div class="ct-h" id="ct-cert"><h2>Certificados por alcaldía</h2>${c1 && CONF ? `<button type="button" class="sg-btn sec" data-ct-excel>${ic('descargar')}Exportar respuestas</button>` : ''}</div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar alcaldías">${CT_FILTROS[C.k].map(([k, t, f]) => { const n = C.munis.filter(f).length; return n || k === 'todos' ? `<button type="button" class="sg-chip" data-ct-f="${k}" aria-pressed="${ctFiltro === k}">${t} <span class="c">${n}</span></button>` : ''; }).join('')}</div>
        <input type="search" id="ct-busca" placeholder="${c1 ? 'Municipio, alcalde o código' : 'Municipio o alcalde'}" aria-label="Buscar ${c1 ? 'municipio, alcalde o código' : 'municipio o alcalde'}" value="${esc(ctBusca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja ct-hoja ct-muni"><thead><tr><th>Municipio</th><th>Estado</th><th>${c1 ? 'Sedes con intervención' : 'Sedes respondidas'}</th><th>Certificó el</th>${c1 ? '<th>Código</th>' : ''}<th>Certificado</th></tr></thead><tbody id="ct-filas"></tbody></table></div>
      <p class="ct-nota" id="ct-nota" role="status"></p>`;
}
const CT_RAYA = '<span class="sg-tenue">—</span>';
function ctLista(){
const tb = ctRaiz.querySelector('#ct-filas');
if (!tb) return;
if (ctPest === 'dif') return ctDifFilas(tb);
if (!ctInterno()) return ctSedesFilas(tb);
const c1 = ctPest === 'c1', C = c1 ? ctCorte1() : ctCorte2(), q = normalizar(ctBusca), f = (CT_FILTROS[ctPest].find(x => x[0] === ctFiltro) || CT_FILTROS[ctPest][0])[2];
const ver = C.munis.filter(m => f(m) && (!q || normalizar([m.municipio, m.alcalde, m.codigo].join(' ')).includes(q))).sort((a, b) => a.municipio.localeCompare(b.municipio, 'es'));
tb.innerHTML = ver.map(m => { const n = c1 ? m.si : m.resp, nom = esc(c2Cap(m.municipio));
return `<tr class="click" data-ct-m="${esc(m.municipio)}"><td><button type="button" class="a2-nom" aria-label="Abrir ${nom}">${nom}</button>${m.alcalde ? `<small>${esc(av2Nombre(m.alcalde))}</small>` : ''}</td>
        <td><span class="sg-etiqueta a2-et ${m.p}">${CT_ETIQ[m.p] || CT_ETIQ.sin}</span></td>
        <td><span class="a2-av"><span class="a2-b" aria-hidden="true"><i class="car" style="width:${m.sedes ? Math.round(100 * n / m.sedes) : 0}%"></i></span>${ctNum(n)} de ${ctNum(m.sedes)}</span></td>
        <td class="ct-f">${m.fecha ? esc(ctFecha(m.fecha, true)) : CT_RAYA}${m.entrega ? `<small>${esc(m.entrega.texto)}</small>` : ''}</td>
        ${c1 ? `<td class="ct-cod">${m.codigo ? esc(m.codigo) : CT_RAYA}</td>` : ''}
        <td class="ct-pdf">${m.cert ? `<button type="button" class="sg-btn sec mini" data-ct-pdf="${esc(m.municipio)}" aria-label="Descargar el PDF firmado de ${nom}">${ic('descargar')}PDF</button>` : CT_RAYA}</td></tr>`; }).join('')
|| `<tr class="ct-nada"><td colspan="${c1 ? 6 : 5}">Ninguna alcaldía coincide con la búsqueda.</td></tr>`;
ctRaiz.querySelector('#ct-nota').textContent = `${ver.length} de ${C.munis.length} alcaldías. Abra una para ver sus respuestas.`;
}
function ctTablaSedes(filas){
return `<div class="sg-tabla"><table class="sg-hoja ct-hoja ct-det"><thead><tr><th>Sede</th><th>Afectación</th><th>Respuesta</th><th>Quién interviene</th></tr></thead><tbody>${filas.map(s => { const r = s.respuesta || {};
return `<tr><td><b>${esc(s.sede)}</b><small>${esc(s.institucion)} · ${esc(s.dane_sede)}</small></td><td>${esc(nivelTexto(s))}</td><td>${ctPunto(ctEstado(r))}</td><td>${esc(r.quien_interviene || '—')}${r.nombre_quien_interviene ? `<small>${esc(r.nombre_quien_interviene)}</small>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function ctVentanaC1(muni){
const M = ctCorte1().munis.find(x => x.municipio === muni), c = CONF && CONF.municipios.find(x => x.municipio === muni);
if (!c){ avisar(confError || 'No se pudieron traer las respuestas de este municipio.', 'error'); return; }
const cargas = (c.certificaciones || []).filter(x => x.evento === 'CARGADO'), hora = f => new Date(f).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' });
const dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`, viejas = cargas.filter(x => !c.cargado || x.id_certificacion !== c.cargado.id_certificacion);
const v = ventana({ titulo: c2Cap(muni), sub: `Primer corte · ${ctNum(c.n_sedes)} ${c.n_sedes === 1 ? 'sede' : 'sedes'}`, ancho: 1000,
html: `<div class="ct-vt"><div class="ct-vt-cab"><span class="sg-etiqueta a2-et ${M.p}">${CT_ETIQ[M.p]}</span>${M.cert ? `<button type="button" class="sg-btn prim" data-ct-id="${esc(M.cert.id_certificacion)}">${ic('descargar')}Descargar el certificado firmado</button>` : ''}</div>
        ${c.cargada_desactualizada ? '<p class="sg-aviso ambar">La certificación cargada no incluye los últimos cambios de las respuestas.</p>' : ''}
        <dl class="ct-dl">${dato('Alcalde', M.alcalde ? esc(av2Nombre(M.alcalde)) : 'Sin usuario activo')}${dato('Certificó el', M.fecha ? esc(hora(M.fecha)) : 'No ha cargado la certificación')}${dato('Entrega', M.entrega ? M.entrega.texto : '—')}${dato('Código de verificación', esc(M.codigo || c.codigo_actual || '—'))}${dato('Con intervención', `${ctNum(c.con_intervencion)} de ${ctNum(c.n_sedes)}`)}${dato('Sin intervención', ctNum(c.sin_intervencion))}</dl>
        <h3>Lo que respondió por cada sede</h3>${ctTablaSedes(CONF.sedes.filter(s => s.municipio === muni))}
        ${viejas.length ? `<h3>Certificaciones reemplazadas</h3><ul class="ct-viejas">${viejas.map(x => `<li><span>${esc(hora(x.fecha))}<small>Código ${esc(x.codigo_verificacion || '—')}</small></span><button type="button" class="sg-btn sec mini" data-ct-id="${esc(x.id_certificacion)}">${ic('descargar')}PDF</button></li>`).join('')}</ul>` : ''}</div>` });
v.cuerpo.addEventListener('click', e => { const b = e.target.closest('[data-ct-id]'); if (b) descargarCertificadoUI(b.dataset.ctId, b); });
}
function ctSuyoHtml(C){
const c = C.k === 'c1' ? C.cert : null, listo = C.k === 'c1' ? !!c : !!(C.mio && C.mio.etapa_corte2 === 'cargada');
if (C.k === 'c2' && !listo) return '';
return `<div class="ct-suyo">${ic('verificar')}<p><b>${listo ? (c ? `Su alcaldía certificó el ${esc(ctFecha(c.fecha))}` : 'Su alcaldía ya certificó este corte') : 'No hay una certificación cargada de su alcaldía en este corte'}</b>${c ? `<small>Código de verificación ${esc(c.codigo_verificacion || '—')}</small>` : ''}</p>
      ${listo ? `<button type="button" class="sg-btn sec" data-ct-mio="${C.k}">${ic('descargar')}Descargar el PDF firmado</button>` : ''}</div>`;
}
function ctSedesSuyasHtml(){
return `<div class="ct-h"><h2>Lo que respondió por cada sede</h2></div>
      <div class="a2-barra"><input type="search" id="ct-busca" placeholder="Sede, institución o DANE" aria-label="Buscar sede, institución o código DANE" value="${esc(ctBusca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja ct-hoja ct-dif"><thead><tr><th>Sede</th><th>Respuesta</th><th>Quién interviene</th></tr></thead><tbody id="ct-filas"></tbody></table></div>
      <p class="ct-nota" id="ct-nota" role="status"></p>`;
}
function ctSedesFilas(tb){
const todas = ctPest === 'c1' ? ((ctD.c1.propio && ctD.c1.propio.sedes) || []).map(s => ({ dane: s.dane_sede, sede: s.sede, ie: s.institucion, r: s }))
: ctD.tab.filas.map(f => ({ dane: f.dane_sede, sede: f.sede, ie: f.institucion || '', r: ctResp2(f) }));
const q = normalizar(ctBusca), ver = todas.filter(s => !q || normalizar([s.sede, s.ie, s.dane].join(' ')).includes(q));
tb.innerHTML = ver.map(s => `<tr class="click" data-ct-s="${esc(s.dane)}"><td><button type="button" class="a2-nom">${esc(s.sede)}</button><small>${esc(s.ie)}</small></td><td>${ctPunto(ctEstado(s.r))}</td><td>${esc((s.r && s.r.quien_interviene) || '—')}</td></tr>`).join('')
|| '<tr class="ct-nada"><td colspan="3">Ninguna sede coincide con la búsqueda.</td></tr>';
ctRaiz.querySelector('#ct-nota').textContent = `${ver.length} de ${todas.length} sedes.`;
}
function ctVentanaSede(dane){
const f = ctD.tab && ctD.tab.filas && ctD.tab.filas.find(x => String(x.dane_sede) === String(dane)), a = ctAntes()[dane];
if (!f && !a) return;
const hoy = f && ctResp2(f), dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
const lado = (t, r, x) => `<section class="ct-lado"><h3>${t}</h3>${r && r.tiene_intervencion ? `${ctPunto(ctEstado(r))}<dl class="ct-dl">${r.tiene_intervencion === 'Sí' ? dato('Quién interviene', esc(r.quien_interviene || '—') + (r.nombre_quien_interviene ? ` (${esc(r.nombre_quien_interviene)})` : '')) : ''}${x || ''}</dl>` : '<p class="ct-nota">Sin responder.</p>'}</section>`;
const extra = hoy && hoy.tiene_intervencion === 'Sí' ? (f.valor ? dato('Valor de la obra', '$ ' + ctNum(f.valor)) : '') + (f.f_terminacion ? dato(f.term_estimada ? 'Terminación estimada' : 'Terminó el', esc(ctFecha(f.f_terminacion))) : '') : '';
ventana({ titulo: (f && f.sede) || a.sede, sub: [(a && a.institucion) || (f && f.institucion), f && c2Cap(f.municipio), 'DANE ' + dane].filter(Boolean).join(' · '), ancho: 720,
html: `<div class="ct-lados">${lado('Primer corte', a)}${lado('Segundo corte', hoy, extra)}</div>` });
}
function ctDifHtml(){
const L = ctCambios(), n = k => L.filter(x => x.mov === k).length, total = ctD.tab.filas.length;
if (!L.length) return '<div class="sg-vacio"><b>Todavía no hay qué comparar</b><p>Cuando una sede se responda en el segundo corte, aquí se verá qué cambió frente al primero.</p></div>';
const cambio = L.length - n('igual');
return `<div class="vd ct-vd"><div class="vd-kpi">${ctCifra(L.length, 'sedes para comparar', 'con respuesta en los dos cortes', total)}${ctCifra(cambio, 'cambiaron', ctPct(cambio, L.length) + ' de las comparadas')}${ctCifra(n('empezo') + n('avanzo'), 'empezaron o avanzaron', 'frente al primer corte')}${ctCifra(n('volvio') + n('dejo'), 'por confirmar', 'volvieron atrás o ya no reportan obra')}</div></div>
      <div class="ct-h"><h2>De dónde venían y cómo están</h2></div>${ctCintas(L)}
      <div class="ct-h"><h2>Sede por sede</h2></div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar por tipo de cambio"><button type="button" class="sg-chip" data-ct-mv="todos" aria-pressed="${ctMov === 'todos'}">Las que cambiaron <span class="c">${cambio}</span></button>${CT_MOV.map(m => n(m.k) ? `<button type="button" class="sg-chip" data-ct-mv="${m.k}" aria-pressed="${ctMov === m.k}">${m.t} <span class="c">${n(m.k)}</span></button>` : '').join('')}</div>
        <input type="search" id="ct-busca" placeholder="Sede, municipio o DANE" aria-label="Buscar sede, municipio o código DANE" value="${esc(ctBusca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja ct-hoja ct-dif"><thead><tr><th>Sede</th><th>Primer corte</th><th>Segundo corte</th><th>Qué pasó</th></tr></thead><tbody id="ct-filas"></tbody></table></div>
      <p class="ct-nota" id="ct-nota" role="status"></p><p class="ct-mas" id="ct-mas"></p>`;
}
function ctCintas(L){
const H = 360, HUECO = 14, MIN = 30;
const lado = k => {
const es = CT_TODOS.slice().reverse().filter(e => L.some(x => x[k] === e)), libre = Math.max(0, H - HUECO * (es.length - 1) - MIN * es.length), out = {}; let y = 0;
es.forEach(e => { const n = L.filter(x => x[k] === e).length, h = MIN + libre * n / L.length; out[e] = { y, h, n, usa: 0 }; y += h + HUECO; });
return out;
};
const A = lado('e1'), B = lado('e2'), p1 = n => n.toFixed(1); let d = '';
Object.keys(A).forEach(a => Object.keys(B).forEach(b => {
const n = L.filter(x => x.e1 === a && x.e2 === b).length; if (!n) return;
const p = A[a], q = B[b], h1 = p.h * n / p.n, h2 = q.h * n / q.n, y1 = p.y + p.usa, y2 = q.y + q.usa; p.usa += h1; q.usa += h2;
d += `<path class="${a === b ? 'igual' : 'mueve'}" fill="${ctColor(b)}" d="M0 ${p1(y1)}C50 ${p1(y1)} 50 ${p1(y2)} 100 ${p1(y2)}V${p1(y2 + h2)}C50 ${p1(y2 + h2)} 50 ${p1(y1 + h1)} 0 ${p1(y1 + h1)}Z"><title>${esc(a)} → ${esc(b)}: ${n}</title></path>`;
}));
const col = (o, cl) => `<ul class="ct-nodos ${cl}">${Object.entries(o).map(([e, x]) => `<li style="top:${p1(x.y)}px;height:${p1(x.h)}px;--c:${ctColor(e)}"><b>${ctNum(x.n)}</b><span>${esc(e)}</span></li>`).join('')}</ul>`;
return `<figure class="ct-cintas"><div class="ct-cintas-t" aria-hidden="true"><span>Primer corte</span><span>Segundo corte</span></div>
      <div class="ct-lienzo" style="height:${H}px">${col(A, 'izq')}<svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${d}</svg>${col(B, 'der')}</div>
      <figcaption>Entre más ancha la cinta, más sedes. Las cintas tenues siguen en la misma etapa; las de color fuerte cambiaron.</figcaption></figure>`;
}
function ctDifFilas(tb){
const q = normalizar(ctBusca), L = ctCambios().filter(x => (ctMov === 'todos' ? x.mov !== 'igual' : x.mov === ctMov) && (!q || normalizar([x.f.sede, x.f.municipio, x.a.institucion, x.f.dane_sede].join(' ')).includes(q)));
tb.innerHTML = L.slice(0, ctVer).map(x => { const m = CT_MOV.find(k => k.k === x.mov);
return `<tr class="click" data-ct-s="${esc(x.f.dane_sede)}"><td><button type="button" class="a2-nom">${esc(x.f.sede)}</button><small>${esc(c2Cap(x.f.municipio))}</small></td><td data-t="Antes">${ctPunto(x.e1)}</td><td data-t="Ahora">${ctPunto(x.e2)}</td><td class="ct-que${m.ojo ? ' ojo' : ''}">${m.u}</td></tr>`; }).join('')
|| '<tr class="ct-nada"><td colspan="4">Ninguna sede con ese cambio.</td></tr>';
ctRaiz.querySelector('#ct-nota').textContent = `${ctNum(Math.min(ctVer, L.length))} de ${ctNum(L.length)} sedes.`;
ctRaiz.querySelector('#ct-mas').innerHTML = L.length > ctVer ? '<button type="button" class="sg-btn sec" data-ct-mas>Ver más sedes</button>' : '';
}
function ctCambiar(p, foco){
if (p === ctPest) return;
ctPest = p; ctFiltro = 'todos'; ctBusca = ''; ctMov = 'todos'; ctVer = CT_PASO;
ctPanel();
if (foco) ctRaiz.querySelector('#ct-t-' + p).focus();
}
function ctTecla(ev){
if (!ev.target.closest('.ct-tab')) return;
const ks = Object.keys(CT_NOMBRE), i = ks.indexOf(ctPest), j = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? ks.length - 1 : null;
if (j == null) return;
ev.preventDefault(); ctCambiar(ks[(j + ks.length) % ks.length], true);
}
function ctClic(ev){
const de = s => ev.target.closest(s); let b;
if ((b = de('[data-ct-p]'))) ctCambiar(b.dataset.ctP);
else if (de('[data-ct-otra]')) pintarCortes(ctRaiz.parentElement);
else if ((b = de('[data-ct-ir]'))) irA(b.dataset.ctIr);
else if (de('[data-ct-excel]')) exportarConfirmaciones();
else if ((b = de('[data-ct-amb]'))){ ctAmbito = b.dataset.ctAmb; ctPanel(); ctRaiz.querySelector(`[data-ct-amb="${ctAmbito}"]`).focus(); }
else if ((b = de('[data-ct-f],[data-ct-mv]'))){
if (b.dataset.ctF) ctFiltro = b.dataset.ctF; else ctMov = b.dataset.ctMv;
ctVer = CT_PASO;
b.parentElement.querySelectorAll('.sg-chip').forEach(x => x.setAttribute('aria-pressed', x === b));
ctLista();
}
else if (de('[data-ct-mas]')){ ctVer += CT_PASO; ctLista(); }
else if ((b = de('[data-ct-mio]'))) b.dataset.ctMio === 'c1' ? descargarCertificadoUI(ctD.c1.propio.certificacion.id_certificacion, b) : av2Descargar(ctD.tab.filas[0].municipio, b);
else if ((b = de('[data-ct-pdf]'))){
if (ctPest === 'c2') av2Descargar(b.dataset.ctPdf, b);
else descargarCertificadoUI(ctCorte1().munis.find(m => m.municipio === b.dataset.ctPdf).cert.id_certificacion, b);
}
else if ((b = de('tr[data-ct-m]'))) ctPest === 'c1' ? ctVentanaC1(b.dataset.ctM) : av2Ventana(b.dataset.ctM);
else if ((b = de('tr[data-ct-s]'))) ctVentanaSede(b.dataset.ctS);
}
function entregaPlazo(m){
const cargas = (m.certificaciones || []).filter(c => c.evento === 'CARGADO').map(c => new Date(c.fecha)).filter(d => !isNaN(d)).sort((x, y) => x - y);
if (!cargas.length) return { clave: 'sin', texto: 'Sin cargar', primera: null };
const aTiempo = cargas[0] <= new Date(CONFIRMACION_PLAZO_ORIGINAL_FIN);
return { clave: aTiempo ? 'a-tiempo' : 'ampliacion', texto: aTiempo ? 'A tiempo' : 'En la ampliación', primera: cargas[0] };
}
const ENC_CONF_CSV = ['DANE sede', 'Municipio', 'Institución', 'Sede', 'Nivel de afectación (censo)',
'¿Intervención terminada o en proceso?', 'Quién interviene', 'Nombre de quién interviene', 'Estado de la obra',
'Registrado por', 'Fecha de registro', 'Estado del municipio', 'Código de verificación vigente',
'Primera carga', 'Entrega', 'Certificación vigente (carga)', 'Plazo aplicado'];
function exportarConfirmaciones(){
if (!CONF) return;
const porMuni = {};
CONF.municipios.forEach(m => { const e = entregaPlazo(m); porMuni[m.municipio] = [(ESTADO_CONF[m.estado] || [0, ''])[1], m.codigo_actual || '', e.primera ? fechaCSV(e.primera) : '', e.texto, m.cargado ? fechaCSV(m.cargado.fecha) : '',
e.clave === 'a-tiempo' ? `Original (${CONFIRMACION_PLAZO_ORIGINAL})` : e.clave === 'ampliacion' ? 'Ampliación' : '']; });
descargarCSV(`primer-corte_respuestas_${hoyArchivo()}.csv`, ENC_CONF_CSV, CONF.sedes.map(s => { const r = s.respuesta || {};
return [s.dane_sede, s.municipio, s.institucion, s.sede, nivelTexto(s), r.tiene_intervencion || 'Sin responder', r.quien_interviene || '', r.nombre_quien_interviene || '', r.estado_obra || '', r.registrado_por || '', fechaCSV(r.fecha_registro), ...(porMuni[s.municipio] || [])]; }));
}
;
let histEscena = null;
const HIST_ESCENA = {
inicio: { t: 9, caida: 0, limpia: 0, grua: 0, luces: 0, am: .82, az: .34, el: .17, dist: 36, sismo: 0 },
sismo: { t: 9, caida: 1, limpia: 0, grua: 0, luces: 0, am: .3, az: .2, el: .13, dist: 29, sismo: 0 },
conceptos: { t: 9, caida: 1, limpia: 0, grua: 0, luces: 0, am: .36, az: -.12, el: .3, dist: 33, sismo: 0 },
plan: { t: 1.9, caida: 0, limpia: 0, grua: 1, luces: 0, am: .5, az: .12, el: .24, dist: 31, sismo: 0 },
corte1: { t: 3.1, caida: 0, limpia: 0, grua: 1, luces: 9, am: .12, az: .05, el: .36, dist: 66, sismo: 0 },
cuadrillas:{ t: 4.2, caida: 0, limpia: 0, grua: 1, luces: 9, am: .6, az: .42, el: .16, dist: 27, sismo: 0 },
corte2: { t: 5.1, caida: 0, limpia: 0, grua: 1, luces: 9, am: .7, az: .16, el: .2, dist: 34, sismo: 0 },
hoy: { t: 5.9, caida: 0, limpia: 0, grua: 1, luces: 9, am: .85, az: .3, el: .15, dist: 28, sismo: 0 },
sigue: { t: 9, caida: 0, limpia: 0, grua: 1, luces: 9, am: 1, az: .2, el: .15, dist: 33, sismo: 0 },
};
let histGen = 0;
const histNum = n => Number(n || 0).toLocaleString('es-CO');
const HIST_MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function histFecha(iso, conAnio){
const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || ''));
if (!m) return '';
const d = (/T/.test(iso) && !/T00:00:00/.test(iso)) ? new Date(iso) : null;
const [a, mes, dia] = d ? [d.getFullYear(), d.getMonth(), d.getDate()] : [+m[1], +m[2] - 1, +m[3]];
return `${dia} de ${HIST_MESES[mes]}${conAnio === false ? '' : ' de ' + a}`;
}
async function pintarHistoria(contenedor){
const gen = ++histGen, cab = sub => encabezado({ icono: 'historia', titulo: 'Historia de la reconstrucción', sub });
contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab('')}<div class="ia-esq" role="status" aria-label="Cargando"></div></div>`;
let r;
try { r = await backend('historiaPlan', { token: sesion && sesion.token }); }
catch (err) { r = { ok: false, error: (err && err.message) || 'No se pudo contactar el servidor.' }; }
if (gen !== histGen) return;
if (!r || !r.ok){
contenedor.innerHTML = `<div class="c1-raiz hi-raiz">${cab('')}<div class="sg-aviso no" role="alert"><b>No se pudo traer la historia.</b> ${esc((r && r.error) || 'Error desconocido.')}</div>
        <p><button type="button" class="sg-btn sec" data-reintentar="1">Intentar de nuevo</button></p></div>`;
contenedor.querySelector('[data-reintentar]').addEventListener('click', () => pintarHistoria(contenedor));
return;
}
const p = r.plan || {}, nv = p.niveles || {}, k = r.conceptos || {}, por = k.por || {}, au = r.autorizacion || {}, c1 = r.corte1, c2 = r.corte2;
const n12 = (nv['1'] || 0) + (nv['2'] || 0), n34 = (nv['3'] || 0) + (nv['4'] || 0);
const FUENTE_PLAN = 'Libro «PLAN RECONSTRUCCION» del 30 de noviembre de 2026, hoja «Fuentes de datos»';
const dato = (n, tx) => `<li><b>${histNum(n)}</b><span>${tx}</span></li>`;
const hito = (o, i) => `<li class="hi-hito${o.hoy ? ' hoy' : ''}" data-k="${o.k}" id="hi-${i}"><article class="hi-carta">
      <p class="hi-cuando">${o.cuando}</p>${i ? `<h2>${o.titulo}</h2>` : `<h1>${o.titulo}</h1>`}${o.texto ? `<p>${o.texto}</p>` : ''}
      ${o.datos ? `<ul class="hi-datos">${o.datos}</ul>` : ''}${o.fuente ? `<p class="hi-fuente">Fuente: ${o.fuente}</p>` : ''}${o.ir ? `<p><button type="button" class="sg-btn hi-ir" data-ir="${o.ir[0]}">${o.ir[1]}</button></p>` : ''}</article></li>`;
const hitos = [
{ k: 'inicio', cuando: 'Caldas, 2026', titulo: 'Historia de la reconstrucción', texto: `Lo que ha pasado con las ${histNum(p.sedes)} sedes educativas desde el sismo. Baje para recorrerla.` },
{ k: 'sismo', cuando: '10 de agosto de 2026', titulo: 'El sismo', texto: 'Después del sismo, el censo clasificó cada sede educativa oficial por su nivel de afectación.',
datos: dato(p.sedes, 'sedes en el plan') + dato(n12, 'en nivel 1 o 2 (prioritarias)') + dato(n34, 'en nivel 3 o 4'), fuente: 'censo del sismo, tal como está en la tabla del plan' },
{ k: 'conceptos', cuando: k.desde ? `Desde el ${histFecha(k.desde)}` : 'Después del sismo', titulo: 'Los conceptos técnicos',
texto: 'Cada concepto técnico dice si la sede puede funcionar: apta, parcial o no apta.',
datos: dato(k.total, 'conceptos registrados') + dato(por.Apta, 'apta') + dato(por.Parcial, 'parcial') + dato(por['No apta'], 'no apta'),
fuente: `conceptos del sistema${k.historicos ? ` (${histNum(k.historicos)} traídos del Excel de certificados${k.nuevos ? ` y ${histNum(k.nuevos)} dados en la aplicación` : ''})` : ''}${k.hasta ? `; el último, del ${histFecha(k.hasta)}` : ''}` },
{ k: 'plan', cuando: '24 de septiembre de 2026', titulo: 'El primer plan de acción', texto: 'Con el oficio de esa fecha se enviaron las primeras 13 sedes a reconstrucción.',
datos: dato(13, 'sedes enviadas a reconstrucción') + dato(5, 'sin intervención en ese momento') + dato(8, 'ya intervenidas'), fuente: `${FUENTE_PLAN} (primer plan de acción, lote 1)` },
c1 ? { k: 'corte1', cuando: '30 de septiembre al 29 de octubre de 2026', titulo: 'El primer corte: los alcaldes certifican',
texto: `Cada alcaldía respondió, sede por sede, si había una intervención y quién la hacía, y cargó su certificación firmada.${c1.primera_carga ? ` La primera llegó el ${histFecha(c1.primera_carga)} y la última el ${histFecha(c1.ultima_carga)}.` : ''}`,
datos: dato(c1.certificados, `de ${histNum(c1.municipios)} alcaldías certificaron`) + dato(c1.respondidas, 'sedes respondidas') + dato(c1.con_intervencion, 'con intervención'),
fuente: 'certificaciones cargadas en el sistema', ir: ['cortes:c1', 'Ver el primer corte'] } : null,
{ k: 'cuadrillas', cuando: 'Según el último reporte de entregables', titulo: 'Las cuadrillas de la Gobernación', texto: 'Las cuadrillas de la Gobernación intervinieron directamente algunas sedes.',
datos: dato(20, 'intervenciones') + dato(19, 'sedes') + dato(17, 'quedan como «Atendida · cuadrilla Gobernación»'), fuente: `${FUENTE_PLAN} (último reporte de entregables de las cuadrillas)` },
c2 ? { k: 'corte2', hoy: c2.abierto, cuando: c2.abierto ? ocultarPlazo() ? 'En curso' : `En curso · cierra el ${histFecha(c2.cierre)}` : `Cerró el ${histFecha(c2.cierre)}`, titulo: 'Las alcaldías vuelven a certificar',
texto: 'Las alcaldías actualizan cada sede: quién aporta, cuánto, en qué etapa va la obra y las fechas, y confirman los datos del rector.',
datos: dato(c2.respondidas, `de ${histNum(c2.sedes)} sedes respondidas`) + dato(c2.certificados, `de ${histNum(c2.municipios)} alcaldías ya cargaron`),
fuente: 'respuestas del corte 2 en el sistema', ir: sesion && ROLES[rol] && ROLES[rol].ve.includes('avance2') ? ['avance2', 'Ver el avance del corte 2'] : null } : null,
{ k: 'hoy', hoy: true, cuando: 'Hoy', titulo: 'Las sedes autorizadas', texto: 'Una sede autorizada puede volver a prestar el servicio. La tabla del plan lleva la cuenta.',
datos: dato(p.autorizadas, `de ${histNum(p.sedes)} sedes autorizadas en el plan`), fuente: 'tabla del plan' },
{ k: 'sigue', cuando: 'Lo que sigue', titulo: 'Que todas vuelvan a estar en pie', datos: dato(Math.max(0, p.sedes - p.autorizadas), `de ${histNum(p.sedes)} sedes faltan por autorizar`), fuente: 'tabla del plan', ir: ['tablero3d', 'Ver el tablero'] },
].filter(Boolean);
histSoltar();
contenedor.innerHTML = `<div class="c1-raiz hi-raiz hi-viaje"><div class="hi-marco"><div class="hi-fondo" aria-hidden="true"></div>
        <nav class="hi-riel" aria-label="Momentos"><i class="hi-avance"></i>${hitos.map((h, i) => `<button type="button" data-i="${i}" aria-label="${esc(h.titulo)}"></button>`).join('')}<span class="hi-copi" aria-hidden="true"></span></nav></div>
      <ol class="hi-linea">${hitos.map(hito).join('')}</ol>
      <p class="c1-nota hi-nota">Universo: sedes oficiales activas de los municipios no certificados (sin Manizales, que es secretaría certificada aparte). Actualizado el ${esc(histFecha(r.generado))}.</p></div>`;
const raiz = contenedor.firstElementChild;
raiz.querySelectorAll('[data-ir]').forEach(b => {
if (!ROLES[rol] || !ROLES[rol].ve.includes(b.dataset.ir)) { b.parentNode.remove(); return; }
b.addEventListener('click', () => irA(b.dataset.ir));
});
histViaje(raiz, hitos.map(h => h.k));
}
function histSoltar(){ if (histEscena){ histEscena.soltar(); histEscena = null; } }
function histViaje(raiz, claves){
const quieta = matchMedia('(prefers-reduced-motion: reduce)').matches, cartas = [...raiz.querySelectorAll('.hi-hito')], riel = raiz.querySelector('.hi-riel'), puntos = [...riel.querySelectorAll('button')],
iPlan = claves.indexOf('plan'), lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = q => q * q * (3 - 2 * q);
let meta = 0, pos = 0, antes = null, activo = -1, vivo = true;
const copi = typeof copiFigura === 'function' ? copiFigura(riel.querySelector('.hi-copi'), { ancho: 56, cara: 'alegria', saluda: false }) : null;
const medir = () => {
const c = innerHeight * .55, m = cartas.map(x => { const r = x.firstElementChild.getBoundingClientRect(); return r.top + r.height / 2; });
let i = 0; while (i < m.length - 1 && m[i + 1] <= c) i++;
meta = m[0] > c ? 0 : i >= m.length - 1 ? m.length - 1 : i + lim((c - m[i]) / (m[i + 1] - m[i]), 0, 1);
const n = Math.round(meta);
if (n !== activo){ activo = n; puntos.forEach((b, j) => { b.setAttribute('aria-current', j === n ? 'step' : 'false'); b.classList.toggle('ya', j <= n); });
cartas.forEach((x, j) => x.classList.toggle('on', j === n)); if (!quieta) histContar(cartas[n]); if (copi){ copi.cara(claves[n] === 'sismo' ? 'sorpresa' : 'alegria'); copi.anim(n === claves.length - 1 ? 'celebra' : 'salta'); } }
riel.style.setProperty('--p', quieta ? n / (claves.length - 1) : meta / (claves.length - 1));
};
const guia = dt => {
pos += (meta - pos) * (dt ? 1 - Math.exp(-dt * 4.5) : 0); if (Math.abs(meta - pos) < .002) pos = meta;
const i = Math.min(claves.length - 2, Math.floor(pos)), f = pos - i, A = HIST_ESCENA[claves[i]], B = HIST_ESCENA[claves[i + 1]], q = suave(f), g = {};
Object.keys(A).forEach(k => { g[k] = A[k] + (B[k] - A[k]) * q; });
if (claves[i + 1] === 'sismo'){ g.caida = suave(lim((f - .45) / .5, 0, 1)); g.sismo = Math.sin(lim((f - .2) / .75, 0, 1) * Math.PI); }
if (i + 1 === iPlan){ const nueva = f > .5; g.t = nueva ? .5 + (B.t - .5) * suave((f - .5) / .5) : A.t; g.caida = nueva ? 0 : 1; g.limpia = nueva ? 0 : suave(f / .5); g.grua = suave(lim((f - .3) / .7, 0, 1)); }
const firma = [g.t, g.caida, g.limpia].map(v => v.toFixed(3)).join();
g.cambia = firma !== antes; antes = firma;
return g;
};
const ir = i => { const r = cartas[i].firstElementChild.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight * .55, behavior: quieta ? 'auto' : 'smooth' }); };
riel.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ir(+b.dataset.i); });
addEventListener('scroll', medir, { passive: true, capture: true }); addEventListener('resize', medir);
const escena = typeof ingEscena3D === 'function' ? ingEscena3D(raiz.querySelector('.hi-fondo'), { quieta, guia: quieta ? () => Object.assign({ cambia: true }, HIST_ESCENA.sigue) : guia, centroX: w => (w < 820 ? .5 : .67) }) : null;
const reloj = setInterval(() => { if (!raiz.isConnected || !raiz.offsetParent) histSoltar(); }, 1200);
histEscena = { soltar(){ if (!vivo) return; vivo = false; clearInterval(reloj); removeEventListener('scroll', medir, { capture: true }); removeEventListener('resize', medir); if (escena) escena.destruir(); if (copi) copi.quitar(); } };
medir();
}
function histContar(carta){
if (!carta || carta.dataset.conto) return; carta.dataset.conto = '1';
carta.querySelectorAll('.hi-datos b').forEach(b => {
const fin = b.textContent, n = Number(fin.replace(/\D/g, '')); if (!n) return;
const t0 = performance.now(), f = t => { const q = Math.min(1, (t - t0) / 900); b.textContent = q >= 1 ? fin : histNum(Math.round(n * (1 - Math.pow(1 - q, 3)))); if (q < 1) requestAnimationFrame(f); };
requestAnimationFrame(f); setTimeout(() => { b.textContent = fin; }, 1300);
});
}
;
const C2_MIN = '2026-08-10';
const C2_MAX_TERM = '2028-12-31';
const C2_FECHAS = ['fecha_planeacion', 'fecha_contratacion', 'fecha_ejecucion'];
const C2_TIT_FECHA = { fecha_planeacion: 'Inicio de planeación', fecha_contratacion: 'Inicio de contratación', fecha_ejecucion: 'Inicio de ejecución' };
const C2_MAX_PDF = 10 * 1024 * 1024;
const C2_ETAPAS = {
sin_empezar: ['sin', 'Sin empezar'], respondiendo: ['res', 'Respondiendo'], falta_cargar: ['pdf', 'Falta firmar y cargar'],
cargada: ['car', 'Certificación cargada'], desactualizada: ['des', 'Certificación desactualizada'] };
const C2_CAMPOS_CONOCIDOS = ['observacion', 'tiene_intervencion', 'estado_obra', 'aportes', 'fecha_planeacion', 'fecha_contratacion', 'fecha_ejecucion', 'fechas', 'fecha_terminacion', 'incluir_plan', 'justificacion_plan'];
let c2Raiz = null;
let c2D = null;
let c2Idx = {};
let c2Opc = {};
let c2Solo = false;
let c2Ed = {};
let c2Err = {};
let c2Mostrar = {};
let c2RecEd = {};
let c2RecErr = {};
let c2RecMostrar = {};
let c2Mu = null;
let c2Val = null;
let c2MuErr = {};
let c2Paso = 'sedes';
let c2Filtro = 'todas';
let c2Busca = '';
let c2FormatoCodigo = '';
let c2Temporizador = null;
let c2AvisoSalida = false;
let c2TopForm = null;
const c2Num = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const c2Pesos = n => '$ ' + c2Num(n);
const c2Plural = (n, uno, varios) => `${c2Num(n)} ${n === 1 ? uno : varios}`;
const c2Sin = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function c2Hoy(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function c2FechaTxt(f){ if (!f) return '—'; const [a, m, d] = String(f).slice(0, 10).split('-'); return `${d}/${m}/${a}`; }
function c2FechaHora(f){ const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }); }
const c2Tam = b => { b = Number(b) || 0; return b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${c2Num(Math.max(1, Math.round(b / 1024)))} KB`; };
function c2ParseValor(t){
let s = String(t == null ? '' : t).replace(/[$\s]/g, '');
if (!s) return null;
if (s.includes(',')){ const [e, dec] = s.split(','); if (/^0*$/.test(dec || '')) s = e; else return NaN; }
s = s.replace(/\./g, '');
return /^\d+$/.test(s) ? Number(s) : NaN;
}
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
const C2_JUST_MIN = 15, C2_JUST_MAX = 1000;
const c2AporteVacio = () => ({ tipo: '', nombre: '', valor: '' });
const c2Estados = () => (c2D && c2D.estados) || ['Planeación', 'Contratación', 'Ejecución', 'Terminada'];
const c2ConNombre = tipo => ((c2D && c2D.entidades_con_nombre) || []).includes(tipo);
const c2EsDonante = tipo => ((c2D && c2D.tipos_donante) || []).includes(tipo);
const c2Donantes = tipo => ((c2D && c2D.donantes) || []).filter(d => d.tipo === tipo);
const c2DonDe = a => c2Donantes(a.tipo).find(d => c2Sin(d.nombre) === c2Sin(String(a.nombre || '').trim().replace(/\s+/g, ' ')));
const c2Cert = () => (c2D && c2D.certificacion) || { etapa: 'sin_empezar', generado: null, cargado: null };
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
function c2Payload(dane, d){
const base = { dane_sede: dane, acuerdo: d.modo, observacion: c2PideMotivo(d.modo) ? String(d.obs || '').trim() : '', tiene_intervencion: d.tiene_intervencion };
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
function c2Etapa(d){ const i = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'].indexOf(d.estado_obra); return i < 0 ? -1 : Math.min(i, 2); }
function c2Normalizar(d){
if (d.tiene_intervencion !== 'Sí'){ d.estado_obra = ''; d.aportes = []; C2_FECHAS.forEach(c => { d[c] = ''; }); d.fecha_terminacion = ''; return; }
const k = c2Etapa(d);
C2_FECHAS.forEach((c, i) => { if (i > k) d[c] = ''; });
}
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
else if (v != null && !(v > 0))
err(campo, 'El valor debe ser mayor que cero.');
});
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
const c2Sede = dane => c2Idx[dane];
const c2Actual = s => c2Ed[s.dane_sede] || (s.respuesta ? c2DeRespuesta(s.respuesta, s.corte1) : null);
function c2Sucia(s){
const d = c2Ed[s.dane_sede];
if (!d) return false;
return !s.respuesta || c2Firma(s.dane_sede, d) !== c2Firma(s.dane_sede, c2DeRespuesta(s.respuesta, s.corte1));
}
const c2NoResp = s => !!(s && (s.top140 || s.sin_afect));
const c2Lista = s => !!(s && (s.respuesta || c2NoResp(s)));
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
let c2Ficha = null;
let c2PasoPend = '';
let c2Ocupada = false;
const c2Cap = t => String(t || '').toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y)(?= )/g, m => m.toLowerCase());
const c2Panel = () => document.getElementById('c2-panel');
const c2EsAlcalde = () => typeof rol !== 'undefined' && rol === 'alcalde' && !c2Opc.municipio;
function c2Plazo(D){
const resta = Math.max(0, new Date(D.cierre) - Date.now()), dias = Math.floor(resta / 864e5), horas = Math.floor(resta % 864e5 / 36e5);
const dia = new Date(D.cierre).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
return { dias, horas, dia, abierto: D.abierto !== false && resta > 0,
falta: dias >= 1 ? (dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`) : (horas === 1 ? 'Falta 1 hora' : `Faltan ${horas} horas`) };
}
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
function c2PasoActual(){ return c2D && !c2Opc.municipio ? c2Paso : c2PasoPend; }
function c2AbrirPaso(p){
if (!['quien', 'sedes', 'rectores', 'valor', 'cert', 'word', 'pdf'].includes(p)) return;
if (!c2D || !c2Raiz || !c2Raiz.isConnected){ c2PasoPend = p; return; }
c2IrAPaso(p);
}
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
const c2PasoValido = p => (c2ListaPasos().some(x => x[0] === p) ? p : 'cert');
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
if (chip){ chip.className = 'c2-chip e-' + et; chip.textContent = etTxt; }
el.innerHTML = '<ol>' + c2ListaPasos().map(([p, t, corto], i) => {
const hecho = c2PasoHecho(p);
return `<li${hecho ? ' class="ok"' : ''}><button type="button" class="c2-paso${c2Paso === p ? ' act' : ''}${hecho ? ' ok' : ''}" data-c2="paso" data-p="${p}"${c2Paso === p ? ' aria-current="step"' : ''} aria-label="Paso ${i + 1}: ${esc(t)}, ${hecho ? 'hecho' : p === 'valor' ? 'sin llenar' : 'pendiente'}">
        <span class="c2-n" aria-hidden="true">${hecho ? '✓' : i + 1}</span><span class="c2-pt"><span class="l">${esc(t)}</span><span class="c">${esc(corto)}</span></span></button></li>`;
}).join('') + '</ol>';
c2PintarFalta();
c2Menu();
}
const C2_MU_TXT = { nombre: 'su nombre', cargo: 'su cargo', celular: 'su teléfono', correo: 'su correo' };
const C2_SEGUIR = { quien: ['Falta decir quién responde.', 'Ir a quién responde'], sedes: ['Faltan sedes por revisar.', 'Ir a las sedes'],
rectores: ['Sigue confirmar los rectores.', 'Seguir: los rectores'], valor: ['Tiene valores sin guardar.', 'Seguir: los valores'], cert: ['Ya respondió todo. Sigue el certificado.', 'Seguir: el certificado'] };
const c2Y = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);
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
function c2MostrarDonde(){
const g = c2Guia(), el = g.ver && c2Panel().querySelector(g.ver);
if (!el) return;
const ac = el.closest('details'); if (ac) ac.open = true;
el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true });
if (typeof copiVolar === 'function') copiVolar(el.closest('.c2-campo, .c2-casilla') || el, g.di, 'alegria');
}
const C2_RUTA = {
si: 'Lo registrado queda igual: complete solo lo que falte.',
no: 'Diga qué no está bien y corrija los datos.',
ya: 'La obra queda como terminada: diga quién aportó y las fechas.',
nuevo: 'Diga si la sede tiene una obra y complete los datos.',
};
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
function c2CadenaHtml(){
const top = c2D.sedes.filter(s => s.top140).length, sa = c2D.sedes.filter(s => s.sin_afect).length, n = c2D.sedes.length - top - sa, r = c2Respondidas() - top - sa, et = c2Cert().etapa, listo = c2TodoRespondido();
const cl = { guardada: 'car', nueva: 'car', lista: 'res', incompleta: 'res', sin: '', top: 'top', sa: 'sa' };
return `<div class="c2-cad${et === 'cargada' ? ' cert' : listo ? ' listo' : ''}" role="img" aria-label="${r} de ${n} sedes respondidas. Certificado ${et === 'cargada' ? 'cargado' : 'pendiente'}.">
      ${c2D.sedes.map(s => `<i class="${cl[c2EstadoSede(s)]}" title="${esc(s.sede)}"></i>`).join('')}<span>${ic('sello')}</span></div>
      <p class="c2-cad-t"><b>${r} de ${n}</b> sedes respondidas${top ? ` · ${top} de Prioridad 1: Valoración, a cargo de la Gobernación` : ''}${sa ? ` · ${sa} sin afectación, no hay que responderlas` : ''}</p>`;
}
function c2PintarFalta(){
const el = document.getElementById('c2-falta'), h = c2FaltaHtml();
if (el && el.innerHTML !== h) el.innerHTML = h;
}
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
const C2_FILTROS = {
todas: ['Todas', () => true],
sin: ['Por revisar', s => !c2Lista(s)],
resp: ['Guardadas', s => !!s.respuesta && !c2NoResp(s)],
top: ['Prioridad 1: Valoración', s => !!s.top140],
sa: ['Sin afectación', s => !!s.sin_afect],
cambios: ['Sin guardar', s => c2Sucia(s)],
nueva: ['Pregunta nueva', s => c2FaltaInc(s) && !c2Sucia(s)],
};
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
let c2AfAbre = null;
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
async function c2PuedeSalir(){
const f = c2Ficha;
if (!f) return true;
if (c2Ocupada) return false;
let sucia;
if (f.tipo === 'sede'){
const s = c2Sede(f.id), d = c2Ed[f.id];
if (!d || c2Solo) return true;
sucia = c2Sucia(s) && !!d.tiene_intervencion;
if (!sucia){ c2Olvidar(f.id); return true; }
} else {
const d = c2RecEd[f.id], b = c2RecBase(f.id);
if (!d) return true;
sucia = C2_REC_CAMPOS.some(k => d[k] !== (b[k] || ''));
if (!sucia){ c2RecOlvidar(f.id); return true; }
}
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
function c2Proxima(dn, orden){
const todas = c2D.sedes.map(s => s.dane_sede), l = orden && orden.length === todas.length ? orden : todas, i = l.indexOf(dn);
return l.slice(i + 1).concat(l.slice(0, i + 1)).find(x => x !== dn && !c2Lista(c2Sede(x))) || null;
}
const c2Seccion = campo => (campo === 'observacion' ? 'obs' : /^aportes/.test(campo) ? 'ap' : /^fecha/.test(campo) ? 'fe' : 'int');
const c2AcHtml = (sec, n, titulo, resumen, html, abierta) => `<details class="ac" data-s="${sec}"${abierta ? ' open' : ''}><summary><span class="ac-n${sec === 'sabe' ? ' ico' : ''}" data-v="n-${sec}">${n}</span><span class="ac-t"><b>${titulo}</b><small data-v="r-${sec}">${resumen}</small></span></summary><div class="ac-c">${html}</div></details>`;
function c2PintarFicha(nueva){
const f = c2Ficha, v = f.v, dn = f.id, s = c2Sede(dn), cu = v.cuerpo;
if (!c2Solo && !c2NoResp(s) && s.respuesta && !c2Ed[dn]) c2Ed[dn] = c2DeRespuesta(s.respuesta, s.corte1);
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
function c2PintarPie(dn){
const s = c2Sede(dn), caja = c2Ficha.v.pie.querySelector('.c2-pie-b'), d = c2Ed[dn];
const est = c2Solo || c2NoResp(s) || !d || !d.modo ? 'nada' : s.respuesta && !c2Sucia(s) ? 'guardada' : s.respuesta ? 'cambios' : 'nueva';
if (!caja || caja.dataset.est === est) return;
caja.dataset.est = est;
caja.innerHTML = est === 'nada' ? '' : est === 'guardada' ? `<span class="sg-etiqueta ok">Guardada</span>${c2Proxima(dn, c2Ficha.orden) ? '<button type="button" class="sg-btn prim" data-c2="continuar">Seguir con las que faltan</button>' : ''}`
: `${est === 'cambios' ? '<button type="button" class="sg-btn sec" data-c2="descartar">Descartar los cambios</button>' : ''}<button type="button" class="sg-btn prim" data-c2="guardar-sede">Guardar la sede</button>`;
}
function c2SinAfHtml(s){
const alc = !c2Opc.municipio;
return `<div class="c2-top c2-sa"><p><b>Esta sede está registrada sin afectación.</b> ${alc ? `Puede verla, pero no hay que responderla: para el certificado ya cuenta como resuelta.${c2D.niveles && !c2Solo ? ' Si hoy tiene daños, indíquelo arriba, en «Reportar un cambio».' : ''}` : 'La alcaldía no la responde.'}</p></div>`
+ (s.respuesta ? `<h3 class="c2-h3">Lo que la alcaldía respondió antes</h3>${c2ResumenHtml(s.respuesta)}` : '');
}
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
function c2RegHtml(s){
const c = s.corte1, fila = (t, v) => `<div><dt>${t}</dt><dd>${esc(v || '—')}</dd></div>`;
return `<h3 class="c2-h3">Lo que está registrado hoy</h3><dl class="c2-registro">${fila('Afectación', s.nivel_afectacion || 'Sin clasificar')}${fila('¿Tiene o tendrá intervención?', c ? c.tiene_intervencion : 'Sin dato')}${c && c.tiene_intervencion === 'Sí'
? fila('Quién interviene', [c.quien_interviene, c.nombre_quien_interviene].filter(Boolean).join(' — ')) + fila('Estado', c.estado_obra) : ''}</dl>`;
}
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
function c2InclusionHtml(d, id, E, mal){
const op = v => `<label class="c2-opt"><input type="radio" name="${id('inc')}" value="${v}" data-f="incluir"${d.incluir === v ? ' checked' : ''}><span>${v}</span></label>`;
return `<div class="c2-inc"><fieldset class="c2-fs"><legend>¿Considera necesario que la sede educativa sea incluida en los futuros planes de intervención de infraestructura física de la Gobernación de Caldas?</legend>
      <div class="c2-sino">${op('Sí')}${op('No')}</div>${E('incluir_plan')}</fieldset>
      <div class="c2-campo c2-obs"><label for="${id('just')}">Justifique su respuesta</label>
      <p class="c2-regla" id="${id('just-ay')}">Indique las necesidades de intervención que presenta la sede o las razones por las cuales considera que no requiere ser incluida en los futuros planes de intervención. Mínimo ${C2_JUST_MIN} caracteres.</p>
      <textarea id="${id('just')}" data-f="just" maxlength="${C2_JUST_MAX}" rows="4"${mal('justificacion_plan', 'e-just') || ` aria-describedby="${id('just-ay')}"`}>${esc(d.just || '')}</textarea>${E('justificacion_plan', id('e-just'))}</div></div>`;
}
function c2FormHtml(s, d, abierta){
const dn = s.dane_sede, id = c => `c2-${dn}-${c}`, errs = c2ErrsDe(dn), E = (campo, i) => c2ErrHtml(errs, campo, i);
const mal = (campo, i) => (errs.some(e => e.campo === campo) ? ` aria-invalid="true" aria-describedby="${id(i)}"` : '');
const si = d.tiene_intervencion === 'Sí', k = c2Etapa(d), hoy = c2Hoy();
const general = errs.filter(e => !C2_CAMPOS_CONOCIDOS.includes(e.campo) && !/^aportes\.\d+$/.test(e.campo));
let h = general.length ? `<p class="c2-err" role="alert">${general.map(e => esc(e.mensaje)).join(' ')}</p>` : '';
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
function c2DonantePie(a, i){
const d = c2DonDe(a), nom = String(a.nombre || '').trim();
if (d){
const datos = [d.representante && `<b>${esc(d.representante)}</b>`, ...[d.celular, d.correo, d.direccion].filter(Boolean).map(esc)].filter(Boolean);
return `<p class="c2-don">${datos.length ? 'Contacto: ' + datos.join(' · ') : 'Sin datos de contacto (opcional).'} <button type="button" class="c2-quitar" data-c2="don-editar" data-i="${i}">${datos.length ? 'Corregir' : 'Agregar contacto'}</button></p>`;
}
return nom ? `<p class="c2-don">En el corte 1 reportó «${esc(nom)}». <button type="button" class="c2-quitar" data-c2="don-nuevo" data-i="${i}">Registrar donante</button></p>` : '';
}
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
function c2IrAlError(){
const cu = c2Ficha && c2Ficha.v.cuerpo, p = cu && cu.querySelector('.c2-err');
if (!p) return;
const ac = p.closest('details'), fila = p.closest('.c2-ap'), caja = fila || p.closest('.c2-campo, .c2-fs') || p.previousElementSibling || p.parentElement;
if (ac) ac.open = true;
let campo = caja.querySelector('input, select, textarea');
if (fila){
const a = c2Ed[c2Ficha.id].aportes[Number(fila.dataset.i)];
campo = fila.querySelector(!a.tipo ? '[data-f="ap-tipo"]' : c2EsDonante(a.tipo) && !c2DonDe(a) ? '[data-c2="don-nuevo"], [data-f="ap-donante"]' : c2ConNombre(a.tipo) && !String(a.nombre || '').trim() ? '[data-f="ap-nombre"]' : '[data-f="ap-valor"]') || campo;
}
if (campo){ campo.focus({ preventScroll: true }); campo.scrollIntoView({ block: 'center' }); }
}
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
async function c2GuardarMunicipio(cual, btn){
const datos = { token: sesion.token }, nuevo = cual === 'quien' ? !c2D.responsable : !c2HayValores(c2D);
if (cual === 'quien') datos.responsable = Object.assign({}, c2MuBase(), c2Mu || {});
else {
c2MuErr = {};
C2_VALORES.forEach(([k]) => { const v = c2ParseValor(c2ValTxt(k)); if (isNaN(v)) c2MuErr[k] = 'Escriba el valor solo con números, por ejemplo 1.500.000.'; datos[k] = v == null ? '' : v; });
if (Object.keys(c2MuErr).length){ c2PintarPanel(); const mal = c2Panel().querySelector('[aria-invalid]'); if (mal) mal.focus(); return; }
if (!c2ValSucio()){ c2Val = null; c2IrAPaso(c2PrimerPaso()); return; }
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
function c2PanelCert(){
const c = c2Cert(), g = c.generado && c.etapa !== 'desactualizada' ? c.generado : null, paso2 = !!g && c2FormatoCodigo === g.codigo_verificacion;
if (c2Solo || c.etapa === 'cargada') return c2PanelPdf();
return c2PanelWord().replace(/<\/div>$/, '') + c2Instr(3, false, 'Firmar y cargar el PDF', paso2 ? 'Lo firma quien se eligió al descargarlo' : 'Se habilita cuando pase el contenido a su formato', c2PanelPdf(), paso2) + '</div>';
}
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
async function c2Releer(){
let ok = false;
try { ok = await c2Recargar(); } catch (e) { }
if (!ok) avisar('Sus respuestas se guardaron, pero no se pudo actualizar la pantalla. Recargue la página.', 'error');
}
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
async function c2GuardarFicha(btn){
const f = c2Ficha, dn = f.id, s = c2Sede(dn), eraNueva = !s.respuesta;
const acabo = (c2Ed[dn] || {}).estado_obra === 'Terminada' && !(s.respuesta && s.respuesta.estado_obra === 'Terminada');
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
function c2Festejo(){
const p = c2Ficha && c2Ficha.v.cuerpo.querySelector('.c2-hecho');
if (!p || typeof copiFigura !== 'function') return;
p.classList.add('copi'); p.insertAdjacentHTML('afterbegin', '<span class="c2-hecho-copi" aria-hidden="true"></span>');
const c = copiFigura(p.firstElementChild, { ancho: 64, cara: 'alegria', antena: 'celebra', saluda: false });
if (c) c.anim('celebra');
}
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
case 'continuar': {
if (!c2Ficha){ c2Filtro = 'todas'; c2Busca = ''; c2PintarPanel(); }
const orden = c2Visibles().map(s => s.dane_sede), sig = c2Ficha ? c2Proxima(c2Ficha.id, c2Ficha.orden) : orden.find(x => !c2Lista(c2Sede(x)));
if (sig) ir(sig, c2Ficha && c2Ficha.orden.length === orden.length ? c2Ficha.orden : orden);
break; }
case 'ant': case 'sig': { const o = c2Ficha.orden, x = o[o.indexOf(c2Ficha.id) + (acc === 'ant' ? -1 : 1)]; if (x) ir(x, o); break; }
case 'cerrar-ficha': c2Ficha.v.cerrar(true); break;
case 'acuerdo': {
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
let c2ArrastreListo = false;
function c2PrepararArrastre(){
if (c2ArrastreListo) return;
c2ArrastreListo = true;
const zona = ev => ev.target.closest && ev.target.closest('#c2-soltar');
document.addEventListener('dragover', ev => { const z = zona(ev); if (z){ ev.preventDefault(); z.classList.add('sobre'); } });
document.addEventListener('dragleave', ev => { const z = zona(ev); if (z) z.classList.remove('sobre'); });
document.addEventListener('drop', ev => { const z = zona(ev); if (z){ ev.preventDefault(); z.classList.remove('sobre'); c2CargarPdf(ev.dataTransfer.files && ev.dataTransfer.files[0]); } });
}
;
const CERT2_TITULO = 'CERTIFICACIÓN DEL ESTADO DE LAS SEDES EDUCATIVAS OFICIALES';
const CERT2_COL_SEDES = ['N.º', 'Código DANE sede', 'Sede', 'Nivel de afectación (Secretaría)', 'Estado actual del tipo de afectación', '¿Tiene o tendrá intervención?', 'Quién interviene',
'Entidades y aportes', 'Valor de la obra', 'Estado', 'Fechas'];
const CERT2_ANCHO_SEDES = [3, 8, 14, 8.5, 8.5, 7, 9, 15, 8.5, 6.5, 12];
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
const otro = datos.firmante === 'responsable' && datos.responsable && datos.responsable.nombre ? datos.responsable : null;
return {
titulo: CERT2_TITULO,
municipio: `Municipio de ${muni}, Caldas · Segundo corte, diciembre de 2026`,
parrafos: [
(otro ? `Quien suscribe, ${otro.nombre}, ${otro.cargo} del municipio de ${muni}, con autorización de la alcaldía para firmar este documento, ` : `El suscrito Alcalde Municipal de ${muni} `) +
`certifica que la información relacionada en este documento, registrada en la ` +
`aplicación de la Secretaría de Educación Departamental de Caldas en la actualización de diciembre de 2026 (corte 2), ` +
`corresponde a la situación actual de las ${n} sedes educativas oficiales del municipio en cuanto a las intervenciones ` +
`terminadas, en proceso o planificadas para atender los daños causados por el sismo del 10 de agosto de 2026: entidades que aportan y ` +
`su aporte, valor de la obra, estado y fechas; y a los datos de contacto del rector de cada institución educativa.`,
],
resumen: `Resumen: ${n} sedes · ${con} con intervención (Planeación ${r.planeacion || 0} · Contratación ${r.contratacion || 0} · ` +
`Ejecución ${r.en_ejecucion || 0} · Terminada ${r.terminadas || 0}) · ${r.sin_intervencion != null ? r.sin_intervencion : n - con} sin intervención${r.no_requiere ? ` · ${r.no_requiere} no ${r.no_requiere === 1 ? 'requiere' : 'requieren'} intervención` : ''} · ` +
`${r.valor_total ? `Valor total reportado ${cert2Pesos(r.valor_total)}` : 'Valor total: sin valor reportado'} · ${(datos.instituciones || []).length} instituciones educativas.`,
municipales: [datos.valor_estimado ? `Valor que el municipio estima para reconstruir por completo todas sus sedes educativas: ${cert2Pesos(datos.valor_estimado)}. No hace parte del valor total reportado.` : '',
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
firma: { linea: '______________________________________', nombre: otro ? otro.nombre : datos.alcalde_nombre || '',
resto: ['C.C. ______________________', otro ? `${otro.cargo} · Municipio de ${muni}` : `Alcalde Municipal de ${muni}`, 'Fecha de firma: ____ / ____ / ________'] },
codigo,
generado: new Date(fecha).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }),
};
}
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
const ANCHO_UTIL = 15840 - 2 * 794;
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
wParrafo([['Código de verificación: '], [t.codigo, { negrita: true }], [' · Generado por la aplicación el ' + t.generado]], { tam: 8, color: '555555', antes: 12 }),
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
;
const AV2_PASOS = [
{ p: 'sin', etapa: 'sin_empezar', titulo: 'Sin empezar' },
{ p: 'res', etapa: 'respondiendo', titulo: 'Respondiendo' },
{ p: 'pdf', etapa: 'falta_cargar', titulo: 'Falta firmar' },
{ p: 'des', etapa: 'desactualizada', titulo: 'Desactualizada' },
{ p: 'car', etapa: 'cargada', titulo: 'Cargada' } ];
let av2Raiz = null, av2Datos = null, av2Reloj = null;
let av2Filtro = 'todos', av2Busca = '';
const av2Num = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const av2Nombre = s => String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
const av2Fecha = f => { const d = new Date(f); return isNaN(d) ? '—' : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }); };
const av2Paso = m => AV2_PASOS.find(p => p.etapa === m.etapa) || AV2_PASOS[0];
const av2Etiqueta = m => { const p = av2Paso(m); return `<span class="sg-etiqueta a2-et ${p.p}">${p.titulo}</span>`; };
async function pintarAvanceCorte2(contenedor){
const raiz = document.createElement('div');
raiz.className = 'a2';
contenedor.replaceChildren(raiz);
av2Raiz = raiz; av2Busca = '';
raiz.addEventListener('click', av2Clic);
raiz.addEventListener('input', ev => { if (ev.target.id === 'a2-busca'){ av2Busca = ev.target.value; av2Filas(); } });
raiz.innerHTML = av2Encabezado() + '<p class="a2-carga" role="status">Cargando el avance del corte 2…</p>';
let r = null, error = '';
try { r = await backend('avanceCorte2', { token: sesion.token }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
if (raiz !== av2Raiz || !raiz.isConnected) return;
if (error){
raiz.querySelector('.a2-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo cargar el avance</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-av2-otra>Reintentar</button></div>`;
return;
}
av2Datos = r;
av2Pintar();
clearInterval(av2Reloj);
av2Reloj = setInterval(() => {
if (!av2Raiz || !av2Raiz.isConnected){ clearInterval(av2Reloj); return; }
const c = document.getElementById('a2-plazo'); if (c) c.innerHTML = av2Plazo();
}, 60 * 1000);
}
const av2Encabezado = () => encabezado({ icono: 'avance', titulo: 'Avance por municipio', sub: 'Certificación de las alcaldías. Abra un municipio para ver sus respuestas.',
acciones: '<button type="button" class="sg-btn sec" data-av2-otra>Actualizar</button>' });
function av2Plazo(){
const cierre = new Date(av2Datos.cierre), ms = cierre - Date.now();
if (isNaN(cierre)) return '<span class="vd-k-n">—</span><span class="vd-k-l">sin fecha de cierre</span>';
const fecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(cierre);
if (ms <= 0) return `<span class="vd-k-n">Cerrado</span><span class="vd-k-l">el ${esc(fecha)}</span>`;
const dias = Math.floor(ms / 864e5), horas = Math.floor(ms % 864e5 / 36e5);
return `<span class="vd-k-n">${dias >= 1 ? `${dias} ${dias === 1 ? 'día' : 'días'}` : `${horas} h`}</span><span class="vd-k-l">para el cierre</span><span class="vd-k-s">${esc(fecha)}</span>`;
}
const av2Top = m => Number(m.top140) || 0, av2Sa = m => Number(m.sin_afect) || 0, av2ACargo = m => Math.max(0, m.sedes - av2Top(m) - av2Sa(m)), av2Hechas = m => Math.max(0, Math.min(av2ACargo(m), m.respondidas - av2Top(m) - av2Sa(m)));
const av2Total = (ms, f) => ms.reduce((a, m) => a + (Number(f(m)) || 0), 0);
const av2TopNota = ms => { const t = av2Total(ms, av2Top), x = av2Total(ms, av2Sa), l = [t ? `${t === 1 ? 'la' : 'las ' + av2Num(t)} de Prioridad 1` : '', x ? `${x === 1 ? 'la' : 'las ' + av2Num(x)} sin afectación` : ''].filter(Boolean); return l.length ? `sin contar ${l.join(' ni ')}` : 'oficiales activas, sin Manizales'; };
function av2Pintar(){
const ms = av2Datos.municipios, suma = k => ms.reduce((a, m) => a + (Number(m[k]) || 0), 0);
const cuenta = p => ms.filter(m => av2Paso(m).p === p).length, car = cuenta('car');
menuConteo('avance2', `${car} de ${ms.length}`);
if (!ms.length){ av2Raiz.innerHTML = av2Encabezado() + '<div class="sg-vacio"><b>Todavía no hay municipios en el corte 2</b>Cuando se importe la tabla del plan, aparecerán aquí.</div>'; return; }
if (av2Filtro !== 'todos' && !cuenta(av2Filtro)) av2Filtro = 'todos';
const cifra = (n, de, t, s) => { const p = !de ? 0 : n >= de ? 100 : Math.min(99, Math.round(100 * n / de));
return `<div class="vd-k"><span class="vd-k-n">${av2Num(n)}<small> de ${av2Num(de)}</small></span><span class="vd-k-l">${t}</span>
        <span class="a2-pct"><span class="vd-barra" aria-hidden="true"><i style="width:${p}%"></i></span><b>${p}&nbsp;%</b></span><span class="vd-k-s">${s}</span></div>`; };
const chip = (p, t, n) => `<button type="button" class="sg-chip" data-av2-f="${p}" aria-pressed="${av2Filtro === p}">${p === 'todos' ? '' : `<i class="a2-punto ${p}"></i>`}${t} <span class="c">${n}</span></button>`;
av2Raiz.innerHTML = av2Encabezado() + `<div class="vd a2-vd"><div class="vd-kpi">
        ${cifra(car, ms.length, 'municipios certificaron', 'con el PDF firmado cargado')}
        ${cifra(av2Total(ms, av2Hechas), av2Total(ms, av2ACargo), 'sedes respondidas', av2TopNota(ms))}
        ${cifra(suma('rectores_confirmados'), suma('instituciones'), 'rectores confirmados', 'uno por institución educativa')}
        <div class="vd-k" id="a2-plazo">${av2Plazo()}</div></div></div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar por etapa">${chip('todos', 'Todos', ms.length)}${AV2_PASOS.map(p => { const n = cuenta(p.p); return n ? chip(p.p, p.titulo, n) : ''; }).join('')}</div>
        <input type="search" id="a2-busca" placeholder="Buscar municipio o alcalde" aria-label="Buscar municipio o alcalde" value="${esc(av2Busca)}"></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja"><thead><tr><th>Municipio</th><th>Etapa</th><th>Sedes respondidas</th><th>Rectores</th><th>Invirtió la alcaldía</th><th>Costo estimado total</th><th>Última respuesta</th><th>Certificado</th></tr></thead><tbody id="a2-filas"></tbody></table></div>
      <p class="a2-nota" id="a2-nota" role="status"></p>`;
av2Filas();
}
function av2Filas(){
const q = normalizar(av2Busca), ms = av2Datos.municipios;
const ver = ms.filter(m => (av2Filtro === 'todos' || av2Paso(m).p === av2Filtro) && (!q || normalizar(m.municipio + ' ' + (m.alcalde || '')).includes(q)));
document.getElementById('a2-filas').innerHTML = ver.map(m => {
const N = av2ACargo(m), r = av2Hechas(m), top = av2Top(m), pct = N ? Math.round(100 * r / N) : 0;
return `<tr class="click" data-m="${esc(m.municipio)}"><td><button type="button" class="a2-nom" aria-label="Abrir ${esc(av2Nombre(m.municipio))}">${esc(av2Nombre(m.municipio))}</button><small>${esc(m.alcalde ? av2Nombre(m.alcalde) : 'Sin alcalde registrado')}</small></td>
        <td>${av2Etiqueta(m)}</td>
        <td><span class="a2-av"><span class="a2-b" aria-hidden="true"><i class="${av2Paso(m).p}" style="width:${pct}%"></i></span>${r} de ${N}<em> sedes</em></span>${top || av2Sa(m) ? `<small class="a2-top">Aparte: ${[top ? `${top} de Prioridad 1` : '', av2Sa(m) ? `${av2Sa(m)} sin afectación` : ''].filter(Boolean).join(' y ')}</small>` : ''}</td>
        <td class="a2-rec">${m.rectores_confirmados} de ${m.instituciones}<em> rectores</em></td><td class="a2-val">${m.valor_invertido != null ? '$ ' + av2Num(m.valor_invertido) : '<span class="sg-tenue">—</span>'}</td><td class="a2-val">${m.valor_estimado ? '$ ' + av2Num(m.valor_estimado) : '<span class="sg-tenue">—</span>'}</td><td class="a2-ult">${m.ultima_respuesta ? esc(hace(m.ultima_respuesta)) : '<span class="sg-tenue">—</span>'}</td>
        <td class="a2-cert">${m.certificado ? `<button type="button" class="sg-btn sec mini" data-desc="${esc(m.municipio)}" aria-label="Descargar el PDF firmado de ${esc(av2Nombre(m.municipio))}, cargado el ${esc(av2Fecha(m.certificado.fecha))}">${ic('descargar')}PDF</button>` : '<span class="sg-tenue">—</span>'}</td></tr>`;
}).join('') || '<tr class="a2-nada"><td colspan="8">Ningún municipio coincide con la búsqueda.</td></tr>';
document.getElementById('a2-nota').textContent = ver.length === ms.length ? `${ms.length} municipios del departamento, sin Manizales.` : `${ver.length} de ${ms.length} municipios.`;
}
function av2Ventana(muni){
const V = ventana({ titulo: av2Nombre(muni), sub: 'Certificación por el sismo del 10 de agosto de 2026, en solo lectura', ancho: 1080, html: '<div class="a2-det"></div>' });
V.el.classList.add('a2-vt');
pintarCorte2(V.cuerpo.firstElementChild, { municipio: muni });
return V;
}
async function av2Descargar(muni, btn){
const soltar = ocupar(btn, 'Descargando…');
try {
const r = await backend('descargarCertificado2', { token: sesion.token, municipio: muni });
if (!r.ok){ avisar(r.error || 'No se pudo descargar la certificación.', 'error'); return; }
const bin = atob(r.contenido_b64), bytes = new Uint8Array(bin.length);
for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
const a = document.createElement('a'); a.href = url; a.download = r.nombre || 'certificacion_corte2.pdf';
document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
} catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
finally { soltar(); }
}
function av2Clic(ev){
const t = ev.target, d = t.closest('[data-desc]'), f = t.closest('[data-av2-f]'), fila = t.closest('tr[data-m]');
if (d) av2Descargar(d.dataset.desc, d);
else if (t.closest('[data-av2-otra]')) pintarAvanceCorte2(av2Raiz.parentElement);
else if (f){
av2Filtro = f.dataset.av2F;
av2Raiz.querySelectorAll('[data-av2-f]').forEach(b => b.setAttribute('aria-pressed', b === f));
av2Filas();
} else if (fila) av2Ventana(fila.dataset.m);
}
;
const planModulo = (function () {
'use strict';
const ORIGENES = { IMPORTACION: 'Importación', EDICION: 'Edición', CORTE2: 'Corte 2', CORTE2_RECTOR: 'Corte 2 (rector)', CORTE1: 'Corte 1',
CORTE2_REGLA: 'Automático por la respuesta' };
const COLORES = { gris: 'gris', azul: 'azul', verde: 'verde', ambar: 'ambar', 'ámbar': 'ambar' };
const FILLS_XLSX = ['FFE4E8E6', 'FFD6E6F5', 'FFD5ECDD', 'FFFBE7B5'];
const MAX_LISTA_VALORES = 400;
const PLAN_TIT_INTERV = '¿Tiene o tendrá intervención?';
const DIAS_RECIENTES = 7;
const SOBRA = 8;
const COLATOR = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
let S = null;
let oyentesGlobales = false;
let relojPC = 0;
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const vacio = v => v == null || v === '';
const clavePend = (dane, col) => dane + '|' + col;
const fechaHora = iso => { const d = new Date(iso); return iso && !isNaN(d) ? d.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : String(iso || ''); };
const hoyISO = () => new Date().toLocaleDateString('sv-SE');
const token = () => (typeof sesion !== 'undefined' && sesion && sesion.token) || '';
const IC = {
filtro: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M1.5 2h13l-5 6v5l-3 1.5V8z"/></svg>',
candado: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1zm-2 3.5a2 2 0 1 1 4 0V6H6V4.5z"/></svg>',
lapiz: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M11.5 1.5l3 3-8.5 8.5-3.8.8.8-3.8z"/></svg>',
};
async function confirmarLocal(opts) {
if (typeof confirmar === 'function' && document.getElementById('dlg')) return confirmar(opts);
return window.confirm(opts.titulo);
}
function aviso(txt, tipo) { if (typeof avisar === 'function' && document.getElementById('avisos')) avisar(txt, tipo); }
function ocuparBtn(btn, txt) { return typeof ocupar === 'function' ? ocupar(btn, txt) : (() => {}); }
function nuevoEstado(cont, tk) {
return {
cont, tk, cargado: false, cargando: false, grupos: [], cols: [], vcols: [], nFijas: 2, rows: [], porDane: new Map(), view: [],
anchos: {}, filtros: {}, orden: null, busca: '', pend: new Map(), marcas: new Map(), act: { r: 0, c: 0 }, ed: null,
guardando: false, universo: '', generado: '', rh: 34, hh: 0, rango: [0, -1], blobs: new WeakMap(), pc: false,
lado: null, menu: null, dom: {}, raf: 0, hayEditables: false, filaFoco: null,
tcols: [], vista: (v => (VISTAS.some(x => x.id === v) ? v : 'infra'))(leerLS('plan-vista')), sel: null, llena: -1, paso: null, deshacer: [], rehacer: [], senal: '', recientes: {}, soloRec: false, hist: new Map(), tHist: 0,
};
}
function pintar(cont) {
if (!cont) return;
const tk = token();
if (S && S.pend.size && S.tk === tk) {
S.cont = cont; dibujarMarco(); if (S.cargado) { construirTabla(); } actualizar(true);
return;
}
if (S && S.pc) salirPC();
S = nuevoEstado(cont, tk);
if (!oyentesGlobales) {
window.addEventListener('beforeunload', e => { if (hayCambios()) { e.preventDefault(); e.returnValue = ''; return ''; } });
matchMedia('(max-width:760px)').addEventListener('change', () => { if (S && S.cargado && !S.ed && S.dom.grid && S.dom.grid.isConnected) { aplicarVista(); construirTabla(); } });
oyentesGlobales = true;
}
dibujarMarco();
actualizar(false);
}
function hayCambios() { return !!(S && S.pend.size); }
function dibujarMarco() {
const c = S.cont; S.lado = null;
S.rh = (window.matchMedia && matchMedia('(pointer:coarse)').matches) ? 44 : 34;
c.innerHTML = `
<section class="plan-root${S.pc ? ' plan-root-pc' : ''}" aria-label="Tabla del plan">
  ${encabezado({ icono: 'tabla', titulo: 'Tabla del plan', acciones: `<button type="button" class="plan-btn" id="plan-b-act">Actualizar</button>
      <button type="button" class="plan-btn" id="plan-b-exp">Exportar a Excel</button>
      <button type="button" class="plan-btn" id="plan-b-tab" hidden>Exportar para el tablero</button>
      <button type="button" class="plan-btn" id="plan-b-histo" aria-pressed="false" hidden>Histórico de cambios</button>
      <button type="button" class="plan-btn" id="plan-b-pc" aria-pressed="false">Pantalla completa</button>` })}
  <div class="plan-filtros">
    <label class="plan-busca"><span class="plan-sr">Buscar en toda la tabla</span>
      <input type="search" id="plan-busca" placeholder="Buscar en toda la tabla (sede, municipio, DANE…)" autocomplete="off" value="${h(S.busca)}"></label>
    <p class="plan-cont" id="plan-cont" aria-live="polite"></p>
    <div class="plan-chips" id="plan-chips"></div>
    <button type="button" class="plan-btn plan-btn-mini" id="plan-b-quitar">Quitar filtros</button>
  </div>
  <div class="plan-vistas" id="plan-vistas"></div>
  <div class="plan-cambios" id="plan-cambios" role="status" hidden></div>
  <div class="plan-revisar" id="plan-revisar" hidden></div>
  <div class="plan-t140" id="plan-t140" role="status" hidden></div>
  <div class="plan-detalle">
    <div class="plan-det-tx" id="plan-det" aria-live="off">Cargando la tabla…</div>
    <div class="plan-det-acc">
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-edit" hidden>Editar celda</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-abajo" hidden>Copiar hacia abajo</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-ficha" disabled>Ficha de la sede</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-hist" disabled>Historial de la celda</button>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-b-filtro" disabled>Filtro de la columna</button>
    </div>
    <div class="plan-err" id="plan-err" role="alert"></div>
  </div>
  <div class="plan-zona">
    <div class="plan-grid-caja" id="plan-caja"><p class="plan-cargando" role="status">Cargando la tabla del plan…</p></div>
    <aside class="plan-lado" id="plan-lado" aria-label="Historial de cambios" hidden></aside>
  </div>
  <div class="plan-pie" id="plan-pie"></div>
  <div class="plan-histo" id="plan-histo" hidden></div>
</section>`;
const d = S.dom = { raiz: c.querySelector('.plan-root'), caja: c.querySelector('#plan-caja'), cont: c.querySelector('#plan-cont'),
chips: c.querySelector('#plan-chips'), cambios: c.querySelector('#plan-cambios'), revisar: c.querySelector('#plan-revisar'),
det: c.querySelector('#plan-det'), err: c.querySelector('#plan-err'), lado: c.querySelector('#plan-lado'), pie: c.querySelector('#plan-pie'),
bAct: c.querySelector('#plan-b-act'), bExp: c.querySelector('#plan-b-exp'), bTab: c.querySelector('#plan-b-tab'), bHisto: c.querySelector('#plan-b-histo'), histo: c.querySelector('#plan-histo'), bQuitar: c.querySelector('#plan-b-quitar'), bPC: c.querySelector('#plan-b-pc'),
vistas: c.querySelector('#plan-vistas'), bFicha: c.querySelector('#plan-b-ficha'), bAbajo: c.querySelector('#plan-b-abajo'),
bEdit: c.querySelector('#plan-b-edit'), bHist: c.querySelector('#plan-b-hist'), bFiltro: c.querySelector('#plan-b-filtro'), busca: c.querySelector('#plan-busca') };
d.bAct.onclick = () => actualizar(false);
d.bExp.onclick = () => exportarXlsx(d.bExp);
d.bTab.onclick = () => exportarTablero(d.bTab);
d.bQuitar.onclick = quitarFiltros;
d.bHisto.onclick = () => verHistorico(d.histo.hidden);
d.bPC.onclick = () => (S.pc ? salirPC() : entrarPC());
d.bEdit.onclick = () => { if (S.view.length) iniciarEdicion(S.act.r, S.act.c, null); };
d.bFicha.onclick = () => (S.lado && S.lado.tipo === 'ficha' ? cerrarHistorial() : abrirFicha());
d.bAbajo.onclick = () => copiarAbajo(true);
d.bHist.onclick = () => abrirHistorial(S.act.r, S.act.c, false);
d.bFiltro.onclick = () => abrirMenuFiltro(S.act.c, d.bFiltro);
let t = 0;
d.busca.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { S.busca = d.busca.value; recalcular(); }, 160); });
d.bPC.setAttribute('aria-pressed', S.pc ? 'true' : 'false');
d.bPC.textContent = S.pc ? 'Salir de pantalla completa' : 'Pantalla completa';
actualizarBarraCambios(); actualizarRevisar();
}
async function actualizar(silencioso) {
if (S.cargando) return;
const miS = S;
if (!token()) { aviso('Inicie sesión para ver la tabla del plan.', 'error'); if (!S.cargado) miS.dom.caja.innerHTML = '<p class="plan-cargando">Sin sesión.</p>'; return; }
S.cargando = true;
const fin = silencioso ? () => {} : ocuparBtn(S.dom.bAct, 'Actualizando…');
let r;
try { r = await backend('listarPlan', { token: token() }); }
catch (e) { r = { ok: false, error: (e && e.message) || 'No se pudo contactar el servidor.' }; }
finally { fin(); miS.cargando = false; }
if (S !== miS) return;
if (!r || r.ok === false) {
aviso((r && r.error) || 'No se pudo cargar la tabla.', 'error');
if (!S.cargado) S.dom.caja.innerHTML = `<p class="plan-cargando plan-cargando-err" role="alert">${h((r && r.error) || 'No se pudo cargar la tabla.')} <button type="button" class="plan-btn" id="plan-reint">Reintentar</button></p>`;
const rb = S.dom.caja.querySelector('#plan-reint'); if (rb) rb.onclick = () => actualizar(false);
return;
}
const primera = !S.cargado;
const cambiadas = [];
if (!primera && S.pend.size) {
const vistas = new Set();
S.pend.forEach(p => {
if (vistas.has(p.dane)) return; vistas.add(p.dane);
const vieja = S.porDane.get(p.dane), nueva = (r.filas || []).find(f => String(f.dane_sede) === p.dane);
if (vieja && nueva && nueva.version !== vieja.version) cambiadas.push(vieja.sede || p.dane);
});
}
S.grupos = r.grupos || []; S.cols = (r.columnas || []).map(c => c.clave === 'rec_tiene_intervencion' ? { ...c, titulo: PLAN_TIT_INTERV } : c); S.rows = (r.filas || []).slice();
S.universo = r.universo || ''; S.generado = r.generado || '';
S.porDane = new Map(S.rows.map(f => [String(f.dane_sede), f])); S.blobs = new WeakMap(); S.hist = new Map();
[...S.pend.keys()].forEach(k => { if (!S.porDane.has(S.pend.get(k).dane)) { S.pend.delete(k); S.marcas.delete(k); } });
prepararColumnas();
S.cargado = true;
construirTabla();
actualizarBarraCambios(); actualizarRevisar();
S.dom.bHisto.hidden = rol === 'alcalde'; cargarRecientes();
if (typeof top140Aviso === 'function') top140Aviso(S.cont, actualizar);
if (cambiadas.length) aviso(`${cambiadas.length === 1 ? 'Una fila con cambio pendiente cambió' : cambiadas.length + ' filas con cambio pendiente cambiaron'} en el servidor (${cambiadas.slice(0, 3).join(', ')}${cambiadas.length > 3 ? '…' : ''}). Revise antes de guardar: si otra persona tocó la misma celda, saldrá como conflicto.`, 'info');
else if (!silencioso && !primera) aviso('Tabla actualizada.', 'ok');
}
function prepararColumnas() {
const cols = S.cols.slice(), v = [];
['dane_sede', 'sede'].forEach(k => { const c = cols.find(x => x.clave === k); if (c) v.push(c); });
cols.forEach(c => { if (!v.includes(c)) v.push(c); });
S.tcols = v;
v.forEach(c => {
if (S.anchos[c.clave] == null) S.anchos[c.clave] = anchoIni(c);
if (c.clave === 'autorizado') c.editable = false;
c.msg = c.clave === 'autorizado' ? (VER_AUTORIZACION ? 'Se cambia en Autorizar' : 'Por ahora solo se consulta') : c.editable ? '' : (c.grupo === 'rec' ? 'Se cambia solo con la recolección del alcalde'
: c.grupo === 'ident' ? 'Sale de la base maestra' : /_final$/.test(c.clave) ? 'Se calcula sola con la cuadrilla, el nivel y lo que reporta la alcaldía; en las sedes del plan de acción es el Estado de la Secretaría' : c.grupo === 'prio' ? 'Viene de la priorización del 17 de diciembre de 2026' : 'Su perfil solo permite consultar esta columna');
});
S.hayEditables = v.some(c => c.editable);
S.dom.bTab.hidden = !colT('x_estado_final');
Object.keys(S.filtros).forEach(k => { if (!v.some(c => c.clave === k)) delete S.filtros[k]; });
if (S.orden && !v.some(c => c.clave === S.orden.clave)) S.orden = null;
aplicarVista();
}
const colorDe = clave => { const g = S.grupos.find(x => x.clave === clave); return COLORES[g && g.color] || 'gris'; };
const tituloGrupo = clave => { const g = S.grupos.find(x => x.clave === clave); return g ? g.titulo : clave; };
function construirTabla() {
const d = S.dom, n = S.vcols.length;
if (!n) { d.caja.innerHTML = '<p class="plan-cargando">El servidor no devolvió columnas.</p>'; return; }
d.caja.innerHTML = `<div class="plan-grid" id="plan-grid" role="grid" tabindex="0" aria-label="Tabla del plan de reconstrucción de sedes"
      aria-rowcount="${S.view.length + 2}" aria-colcount="${n}" aria-multiselectable="true">
      <div class="plan-enc" id="plan-enc"></div>
      <div class="plan-cuerpo" id="plan-cuerpo"><div class="plan-filas" id="plan-filas"></div></div>
      <p class="plan-vacio" id="plan-vacio" hidden>Ninguna sede coincide con los filtros. Use «Quitar filtros» para volver a ver todas.</p>
    </div>`;
d.grid = d.caja.querySelector('#plan-grid'); d.enc = d.caja.querySelector('#plan-enc');
d.cuerpo = d.caja.querySelector('#plan-cuerpo'); d.filas = d.caja.querySelector('#plan-filas'); d.vacio = d.caja.querySelector('#plan-vacio');
d.grid.style.setProperty('--plan-rh', S.rh + 'px');
aplicarAnchos();
dibujarEncabezado();
S.hh = d.enc.offsetHeight;
d.grid.addEventListener('scroll', () => { if (!S.raf) S.raf = requestAnimationFrame(() => { S.raf = 0; pintarFilas(false); posicionarEditor(); }); }, { passive: true });
d.grid.addEventListener('keydown', teclasGrid);
d.grid.addEventListener('mousedown', ratonGrid);
d.grid.addEventListener('dblclick', e => { const c = e.target.closest('.plan-c'); if (!c) return; if (+c.dataset.c < S.nFijas) abrirFicha(); else iniciarEdicion(+c.parentNode.dataset.r, +c.dataset.c, null); });
d.grid.addEventListener('contextmenu', e => { const c = e.target.closest('.plan-c'); if (!c) return; e.preventDefault(); activar(+c.parentNode.dataset.r, +c.dataset.c, false); abrirHistorial(S.act.r, S.act.c, false); });
d.grid.addEventListener('paste', e => { if (S.ed) return; e.preventDefault(); pegar((e.clipboardData || window.clipboardData).getData('text')); });
d.grid.addEventListener('copy', e => { const t = textoBloque(); if (t != null) { e.preventDefault(); e.clipboardData.setData('text/plain', t); } });
d.enc.addEventListener('click', clicEncabezado);
d.enc.addEventListener('pointerdown', inicioRedim);
d.enc.addEventListener('dblclick', e => { const r = e.target.closest('.plan-res'); if (!r) return; const col = S.vcols[+r.dataset.res]; S.anchos[col.clave] = anchoIni(col); aplicarAnchos(); posicionarEditor(); });
d.bEdit.hidden = d.bAbajo.hidden = !S.hayEditables;
recalcular();
ponerPie();
}
function aplicarAnchos() {
const g = S.dom.grid; if (!g) return;
let tot = 0;
S.vcols.forEach((c, i) => { const w = S.anchos[c.clave]; g.style.setProperty('--w' + i, w + 'px'); tot += w; });
g.style.setProperty('--wtot', tot + 'px');
let f = 0; for (let i = 0; i < S.nFijas; i++) f += S.anchos[S.vcols[i].clave];
g.style.setProperty('--wf', f + 'px');
}
const anchoCol = c => S.anchos[S.vcols[c].clave];
const izqCol = c => { let x = 0; for (let i = 0; i < c; i++) x += anchoCol(i); return x; };
function dibujarEncabezado() {
const v = S.vcols, f = S.nFijas;
const segs = [];
v.forEach((c, i) => {
const u = segs[segs.length - 1];
if (u && u.g === c.grupo && i !== f) u.b = i + 1; else segs.push({ g: c.grupo, a: i, b: i + 1 });
});
let gh = '<div class="plan-fila-g" role="row">', visto = new Set();
segs.forEach(s => {
const w = 'calc(' + Array.from({ length: s.b - s.a }, (_, k) => `var(--w${s.a + k})`).join(' + ') + ')';
const fz = s.a < f, primero = !visto.has(s.g); visto.add(s.g);
const izq = fz ? (s.a === 0 ? 'left:0;' : `left:var(--w${s.a - 1});`) : '';
gh += `<div class="plan-g plan-g-${colorDe(s.g)}${fz ? ' plan-fz' : ''}${primero ? '' : ' plan-g-cont'}" role="columnheader" aria-colspan="${s.b - s.a}" style="width:${w};${izq}"${primero ? '' : ' aria-hidden="true"'}><span class="${fz ? '' : 'plan-g-tx'}">${primero ? h(tituloGrupo(s.g)) : ''}</span></div>`;
});
gh += '</div>';
let ch = '<div class="plan-fila-c" role="row">';
v.forEach((c, i) => {
const fz = i < f, fil = filtroActivo(c.clave), ord = S.orden && S.orden.clave === c.clave ? S.orden.dir : '';
const marca = S.hayEditables ? (c.editable ? `<span class="plan-ic-ed" title="Se puede editar">${IC.lapiz}</span>` : `<span class="plan-ic-bl" title="${h(c.msg)}">${IC.candado}</span>`) : '';
ch += `<div class="plan-h plan-h-${colorDe(c.grupo)}${fz ? ' plan-fz plan-fz' + i : ''}${c.editable ? ' plan-h-ed' : ''}" role="columnheader" aria-colindex="${i + 1}"
        aria-sort="${ord === 'asc' ? 'ascending' : ord === 'desc' ? 'descending' : 'none'}" style="width:var(--w${i})">
        <button type="button" class="plan-ord" tabindex="-1" data-ord="${i}" title="Ordenar por ${h(c.titulo)}">${marca}<span class="plan-ht">${h(c.titulo)}</span><span class="plan-flecha" aria-hidden="true">${ord === 'asc' ? '▲' : ord === 'desc' ? '▼' : ''}</span></button>
        <button type="button" class="plan-fb${fil ? ' act' : ''}" tabindex="-1" data-fil="${i}" aria-haspopup="dialog" aria-label="Filtrar ${h(c.titulo)}${fil ? ' (hay un filtro activo)' : ''}" title="${fil ? 'Filtro activo en esta columna' : 'Filtrar esta columna'}">${IC.filtro}</button>
        <span class="plan-res" data-res="${i}" aria-hidden="true" title="Arrastre para cambiar el ancho (doble clic: ancho original)"></span></div>`;
});
ch += '</div>';
S.dom.enc.innerHTML = gh + ch;
}
function clicEncabezado(e) {
const o = e.target.closest('[data-ord]'), f = e.target.closest('[data-fil]');
if (o) { const c = S.vcols[+o.dataset.ord]; const u = S.orden && S.orden.clave === c.clave ? S.orden.dir : ''; S.orden = u === '' ? { clave: c.clave, dir: 'asc' } : u === 'asc' ? { clave: c.clave, dir: 'desc' } : null; recalcular(); }
else if (f) { abrirMenuFiltro(+f.dataset.fil, f); }
}
function inicioRedim(e) {
const r = e.target.closest('.plan-res'); if (!r) return;
e.preventDefault();
const i = +r.dataset.res, col = S.vcols[i], x0 = e.clientX, w0 = S.anchos[col.clave];
try { r.setPointerCapture(e.pointerId); } catch (x) {}
r.classList.add('arrastra');
const mover = ev => { S.anchos[col.clave] = clamp(w0 + ev.clientX - x0, 60, 700); aplicarAnchos(); posicionarEditor(); };
const soltar = () => { r.classList.remove('arrastra'); r.removeEventListener('pointermove', mover); r.removeEventListener('pointerup', soltar); r.removeEventListener('pointercancel', soltar); };
r.addEventListener('pointermove', mover); r.addEventListener('pointerup', soltar); r.addEventListener('pointercancel', soltar);
}
function efectivo(row, col) { const p = S.pend.get(clavePend(String(row.dane_sede), col.clave)); return p ? p.valor : row[col.clave]; }
function texto(col, v) {
if (vacio(v)) return '';
if (col.tipo === 'dinero') { const n = Number(v); return isFinite(n) ? '$' + Math.round(n).toLocaleString('es-CO') : String(v); }
if (col.tipo === 'numero') { const n = Number(v); return isFinite(n) && typeof v !== 'string' ? n.toLocaleString('es-CO') : String(v); }
return String(v);
}
const claveValor = (row, col) => (vacio(row[col.clave]) ? '' : String(row[col.clave]));
const etiquetaValor = (col, k) => (k === '' ? '(vacío)' : (col.tipo === 'dinero' || col.tipo === 'numero') && isFinite(Number(k)) ? texto(col, Number(k)) : k);
function filtroActivo(clave) { const f = S.filtros[clave]; return !!(f && ((f.vals && f.vals.size >= 0 && f.vals !== null) || f.texto)); }
function pasaFiltros(row, excluir) {
if (S.soloRec && !S.recientes[row.dane_sede]) return false;
if (S.senal && !Object.values(senales(row)).some(x => x.t === S.senal)) return false;
for (const col of S.tcols) {
if (col.clave === excluir) continue;
const f = S.filtros[col.clave]; if (!f) continue;
const k = claveValor(row, col);
if (f.vals && !f.vals.has(k)) return false;
if (f.texto && !norm(texto(col, row[col.clave])).includes(norm(f.texto))) return false;
}
return true;
}
function blob(row) {
let b = S.blobs.get(row);
if (b == null) { b = S.tcols.map(c => norm(texto(c, row[c.clave]))).join(' | '); S.blobs.set(row, b); }
return b;
}
function pasaBusca(row) {
const q = norm(S.busca); if (!q) return true;
const b = blob(row); return q.split(/\s+/).every(p => b.includes(p));
}
function recalcular() {
if (!S.cargado) return;
let v = S.rows.filter(r => pasaFiltros(r, null) && pasaBusca(r));
if (S.orden) {
const col = S.tcols.find(c => c.clave === S.orden.clave), dir = S.orden.dir === 'desc' ? -1 : 1;
const num = col.tipo === 'numero' || col.tipo === 'dinero';
v = v.map((r, i) => [r, i]).sort((a, b) => {
const x = a[0][col.clave], y = b[0][col.clave], vx = vacio(x), vy = vacio(y);
if (vx || vy) return vx && vy ? a[1] - b[1] : vx ? 1 : -1;
const c = num ? Number(x) - Number(y) : COLATOR.compare(String(x), String(y));
return c ? c * dir : a[1] - b[1];
}).map(p => p[0]);
}
const dane = S.filaFoco;
S.view = v;
if (dane) { const i = v.findIndex(r => String(r.dane_sede) === dane); S.act.r = i >= 0 ? i : clamp(S.act.r, 0, Math.max(0, v.length - 1)); }
else S.act.r = clamp(S.act.r, 0, Math.max(0, v.length - 1));
const d = S.dom;
d.cuerpo.style.height = v.length * S.rh + 'px';
d.grid.setAttribute('aria-rowcount', v.length + 2);
d.vacio.hidden = v.length > 0;
dibujarEncabezado();
S.sel = null; S.rango = [0, -1]; pintarFilas(true);
actualizarContador(); actualizarDetalle();
}
function quitarFiltros() {
S.filtros = {}; S.senal = ''; S.soloRec = false; S.busca = ''; if (S.dom.busca) S.dom.busca.value = ''; recalcular();
}
function descripcionFiltros() {
const partes = [];
if (S.soloRec) partes.push({ clave: null, tipo: 'rec', t: `Cambiaron en ${DIAS_RECIENTES} días` });
if (S.senal) partes.push({ clave: null, tipo: 'senal', t: SENALES[S.senal] });
S.tcols.forEach(c => {
const f = S.filtros[c.clave]; if (!f) return;
if (f.vals) { const a = [...f.vals]; partes.push({ clave: c.clave, tipo: 'vals', t: c.clave === 'clasificacion_atencion' && t140Puesto() ? 'Prioridad 1' : `${c.titulo}: ${a.length <= 2 ? a.map(k => etiquetaValor(c, k)).join(' o ') : a.length + ' valores'}` }); }
if (f.texto) partes.push({ clave: c.clave, tipo: 'texto', t: `${c.titulo} contiene «${f.texto}»` });
});
if (S.busca.trim()) partes.push({ clave: null, tipo: 'busca', t: `Búsqueda «${S.busca.trim()}»` });
return partes;
}
function actualizarContador() {
const d = S.dom, n = S.view.length, m = S.rows.length, p = descripcionFiltros();
d.cont.textContent = p.length ? `${n.toLocaleString('es-CO')} de ${m.toLocaleString('es-CO')} sedes · filtradas por ${p.map(x => x.t).join(' · ')}` : `${m.toLocaleString('es-CO')} de ${m.toLocaleString('es-CO')} sedes · sin filtros`;
d.chips.innerHTML = p.map((x, i) => `<button type="button" class="plan-chip" data-q="${i}" aria-label="Quitar filtro: ${h(x.t)}">${h(x.t)} <span aria-hidden="true">×</span></button>`).join('');
d.chips.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
const x = p[+b.dataset.q];
if (x.tipo === 'rec') S.soloRec = false; else if (x.tipo === 'senal') S.senal = ''; else if (x.tipo === 'busca') { S.busca = ''; d.busca.value = ''; } else if (x.tipo === 'texto') { delete S.filtros[x.clave].texto; limpiarFiltro(x.clave); } else { S.filtros[x.clave].vals = null; limpiarFiltro(x.clave); }
recalcular();
});
d.bQuitar.disabled = !p.length; pintarVistas();
}
function limpiarFiltro(clave) { const f = S.filtros[clave]; if (f && !f.vals && !f.texto) delete S.filtros[clave]; }
function ponerPie() {
const gen = S.generado ? ` · Datos del servidor: ${fechaHora(S.generado)}` : '';
const ayuda = S.hayEditables
? 'Arrastre o use Mayús+flechas: seleccionar · Cuadrito verde o Ctrl+D: copiar hacia abajo · Ctrl+Z: deshacer · Enter o F2: editar · Supr: vaciar · Ctrl+C y Ctrl+V: copiar y pegar · Ctrl+Enter: ficha de la sede · Mayús+F10: historial · Alt+↓: filtro'
: 'Arrastre o use Mayús+flechas: seleccionar · Ctrl+C: copiar · Ctrl+Enter: ficha de la sede · Mayús+F10: historial de la celda · Alt+↓: filtro de la columna · tabla de solo lectura';
S.dom.pie.innerHTML = `<span class="plan-universo">${h(S.universo)}${h(gen)}</span><span class="plan-ayuda">${ayuda}</span>`;
}
function htmlFila(i) {
const row = S.view[i], dane = String(row.dane_sede), v = S.vcols, sn = senalesVista(row), rec = S.recientes[dane] || {};
const conCambio = v.some(col => S.pend.has(clavePend(dane, col.clave)));
let s = `<div class="plan-f${i % 2 ? ' par' : ''}${conCambio ? ' plan-f-cambio' : ''}" role="row" aria-rowindex="${i + 3}" data-r="${i}" style="top:${i * S.rh}px">`;
for (let c = 0; c < v.length; c++) {
const col = v[c], k = clavePend(dane, col.clave), p = S.pend.get(k), m = S.marcas.get(k);
const val = p ? p.valor : row[col.clave];
let cls = 'plan-c plan-t-' + col.tipo;
if (c < S.nFijas) cls += ' plan-fz plan-fz' + c;
if (!col.editable) cls += ' plan-bloq';
if (p) cls += ' plan-pend';
if (m) cls += ' plan-' + m.tipo;
const rc = !p && rec[col.clave]; if (rc) cls += ' plan-rec';
const act = i === S.act.r && c === S.act.c;
if (act) cls += ' act';
const se = sn[col.clave]; if (se && se.t === 'ojo') cls += ' plan-ojo';
let tit = m ? m.texto : p ? `Cambio sin guardar. Valor guardado: ${p.anterior === '' || p.anterior == null ? '(vacío)' : texto(col, p.anterior)}` : se ? se.m : !col.editable ? col.msg : '';
if (rc) tit = `Cambió ${hcCuando(rc[0])}, por ${rc[1]}.${tit ? ' ' + tit : ''}`;
s += `<div role="gridcell" id="plan-c-${i}-${c}" class="${cls}" data-c="${c}" aria-colindex="${c + 1}"${act ? ' aria-selected="true"' : ''}${col.editable ? '' : ' aria-readonly="true"'}${tit ? ` title="${h(tit)}"` : ''} style="width:var(--w${c})">${contenidoCelda(col, val, se, row)}</div>`;
}
return s + '</div>';
}
function pintarFilas(forzar) {
const g = S.dom.grid, n = S.view.length; if (!g) return;
const top = g.scrollTop - S.hh, va = Math.max(0, Math.floor(top / S.rh)), vb = Math.min(n - 1, Math.ceil((top + g.clientHeight) / S.rh));
const [A, B] = S.rango;
if (!forzar && va >= A && vb <= B) return;
const a = Math.max(0, va - SOBRA), b = Math.min(n - 1, vb + SOBRA);
S.rango = [a, b];
let s = ''; for (let i = a; i <= b; i++) s += htmlFila(i);
S.dom.filas.innerHTML = s;
marcarActivaAria(); pintarSel();
}
function marcarActivaAria() {
const g = S.dom.grid; if (!g) return;
if (S.view.length) g.setAttribute('aria-activedescendant', `plan-c-${S.act.r}-${S.act.c}`); else g.removeAttribute('aria-activedescendant');
}
function activar(r, c, mostrar) {
if (!S.view.length) { S.act = { r: 0, c: clamp(c, 0, S.vcols.length - 1) }; actualizarDetalle(); return; }
r = clamp(r, 0, S.view.length - 1); c = clamp(c, 0, S.vcols.length - 1);
const prev = S.dom.filas.querySelector('.plan-c.act');
if (prev) { prev.classList.remove('act'); prev.removeAttribute('aria-selected'); }
S.sel = null; S.act = { r, c }; S.filaFoco = String(S.view[r].dane_sede);
if (mostrar !== false) asegurarVisible(r, c);
pintarFilas(false);
const el = document.getElementById(`plan-c-${r}-${c}`);
if (el) { el.classList.add('act'); el.setAttribute('aria-selected', 'true'); }
marcarActivaAria(); pintarSel(); actualizarDetalle(); S.dom.err.textContent = '';
}
function asegurarVisible(r, c) {
const g = S.dom.grid, rh = S.rh, hh = S.hh;
const t = r * rh + hh;
if (t - hh < g.scrollTop) g.scrollTop = t - hh;
else if (t + rh > g.scrollTop + g.clientHeight) g.scrollTop = t + rh - g.clientHeight;
if (c >= S.nFijas) {
let f = 0; for (let i = 0; i < S.nFijas; i++) f += anchoCol(i);
const L = izqCol(c), W = anchoCol(c);
if (L < g.scrollLeft + f) g.scrollLeft = L - f;
else if (L + W > g.scrollLeft + g.clientWidth) g.scrollLeft = Math.min(L - f, L + W - g.clientWidth);
}
}
function textoCelda(r, c, crudo) {
const row = S.view[r], col = S.vcols[c]; if (!row || !col) return null;
const v = efectivo(row, col); return crudo ? (vacio(v) ? '' : String(v)) : texto(col, v);
}
function actualizarDetalle() {
const d = S.dom, row = S.view[S.act.r], col = S.vcols[S.act.c];
d.bHist.disabled = d.bFicha.disabled = !row; d.bFiltro.disabled = !col; d.bAbajo.disabled = !row || !editableEn(rect());
if (S.lado && S.lado.tipo === 'ficha') pintarFicha();
if (!row || !col) { d.det.textContent = S.view.length ? '' : 'Sin sedes para mostrar.'; return; }
if (varias()) { d.det.innerHTML = resumenBloque(); d.bEdit.disabled = true; return; }
const k = clavePend(String(row.dane_sede), col.clave), m = S.marcas.get(k), p = S.pend.get(k), v = efectivo(row, col);
let t = `<b>${h(row.sede || row.dane_sede)}</b> · ${h(col.titulo)}: <span class="plan-det-v">${h(texto(col, v)) || '<i>(vacío)</i>'}</span>`;
if (!col.editable) t += ` <span class="plan-det-bl">${IC.candado} ${h(col.msg)}</span>`;
const rc = !p && (S.recientes[row.dane_sede] || {})[col.clave];
if (rc) t += ` <span class="plan-det-rec">Cambió ${h(hcCuando(rc[0]))}, por ${h(rc[1])}</span>`;
if (p) t += ' <span class="plan-det-pend">Cambio sin guardar</span>';
if (m) t += ` <span class="plan-det-mal">${h(m.texto)}</span>`;
const sn = senalesVista(row)[col.clave]; if (sn) t += ` <span class="plan-det-sn">${h(sn.m)}</span>`;
d.det.innerHTML = t;
d.bEdit.disabled = !col.editable;
}
function ratonGrid(e) {
const c = e.target.closest('.plan-c');
if (e.button === 2 || !c) return;
e.preventDefault();
const r = +c.parentNode.dataset.r, k = +c.dataset.c, asa = !!e.target.closest('.plan-asa');
if (S.ed) terminarEdicion(true);
if (asa) arrastrar('llenar');
else if (e.shiftKey) { extender(r, k, false); arrastrar('sel'); }
else { activar(r, k, false); arrastrar('sel'); }
S.dom.grid.focus({ preventScroll: true });
}
function mover(dr, dc) { activar(S.act.r + dr, S.act.c + dc, true); }
function teclasGrid(e) {
if (S.ed) return;
if (e.target !== S.dom.grid) return;
const k = e.key, ctrl = e.ctrlKey || e.metaKey, n = S.view.length, nc = S.vcols.length;
const pagina = Math.max(1, Math.floor((S.dom.grid.clientHeight - S.hh) / S.rh) - 1);
if (teclasBloque(e, k, ctrl, n, nc, pagina)) { e.preventDefault(); return; }
let usado = true;
if (k === 'ArrowDown' && e.altKey) abrirMenuFiltro(S.act.c, S.dom.bFiltro);
else if (k === 'ArrowDown') ctrl ? activar(n - 1, S.act.c) : mover(1, 0);
else if (k === 'ArrowUp') ctrl ? activar(0, S.act.c) : mover(-1, 0);
else if (k === 'ArrowRight') ctrl ? activar(S.act.r, nc - 1) : mover(0, 1);
else if (k === 'ArrowLeft') ctrl ? activar(S.act.r, 0) : mover(0, -1);
else if (k === 'Home') ctrl ? activar(0, 0) : activar(S.act.r, 0);
else if (k === 'End') ctrl ? activar(n - 1, nc - 1) : activar(S.act.r, nc - 1);
else if (k === 'PageDown') mover(pagina, 0);
else if (k === 'PageUp') mover(-pagina, 0);
else if (k === 'Tab') {
let r = S.act.r, c = S.act.c + (e.shiftKey ? -1 : 1);
if (c >= nc) { c = 0; r++; } else if (c < 0) { c = nc - 1; r--; }
if (r < 0 || r >= n) usado = false; else activar(r, c);
}
else if (k === 'Enter') { const col = S.vcols[S.act.c]; if (col && col.editable) iniciarEdicion(S.act.r, S.act.c, null); else mover(e.shiftKey ? -1 : 1, 0); }
else if (k === 'F2') iniciarEdicion(S.act.r, S.act.c, null);
else if (k === 'Delete') vaciarActiva();
else if (k === 'Backspace') { const col = S.vcols[S.act.c]; if (col && col.editable) iniciarEdicion(S.act.r, S.act.c, ''); else usado = false; }
else if ((k === 'F10' && e.shiftKey) || k === 'ContextMenu') abrirHistorial(S.act.r, S.act.c, false);
else if (k.length === 1 && !ctrl && !e.altKey) { const col = S.vcols[S.act.c]; if (col && col.editable) iniciarEdicion(S.act.r, S.act.c, k); else if (col) avisarBloqueo(col); }
else usado = false;
if (usado) e.preventDefault();
}
function avisarBloqueo(col) { S.dom.err.textContent = `${col.titulo}: ${col.msg}.`; }
function normalizarValor(col, crudo) {
let t = String(crudo == null ? '' : crudo).trim();
if (col.tipo === 'lista') {
const lista = col.lista || [];
if (t === '') return lista.includes('') ? { v: '' } : { e: 'Este campo no puede quedar vacío: elija un valor de la lista.' };
let o = lista.find(x => x === t) || lista.find(x => norm(x) === norm(t));
return o !== undefined ? { v: o } : { e: 'El valor no está en la lista de esta columna.' };
}
if (col.clave === 'puesto_municipio') {
if (t === '') return { v: '' };
const n = Number(t.replace(',', '.'));
return Number.isInteger(n) && n >= 1 && n <= 26 ? { v: n } : { e: 'Escriba un número entero de 1 a 26, o déjelo vacío.' };
}
if (col.tipo === 'numero' || col.tipo === 'dinero') {
if (t === '') return { v: '' };
if (col.clave === 'x_presupuesto') { if (norm(t) === 'presupuesto no encontrado') return { v: 'Presupuesto no encontrado' }; t = t.replace(/[$\s]/g, ''); }
const n = Number(t.replace(/\./g, '').replace(',', '.'));
return isFinite(n) ? { v: n } : { e: 'Escriba un número.' };
}
if (col.tipo === 'celular') {
t = t.replace(/[\s\-.()]/g, ''); if (t === '') return { v: '' };
return /^3\d{9}$/.test(t) ? { v: t } : { e: 'El celular debe tener 10 dígitos y empezar por 3.' };
}
if (col.tipo === 'correo') {
if (t === '') return { v: '' };
return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? { v: t } : { e: 'Correo no válido (ejemplo: nombre@dominio.org).' };
}
if (col.tipo === 'fecha') {
if (t === '') return { v: '' };
return /^\d{4}-\d{2}-\d{2}$/.test(t) && !isNaN(new Date(t)) ? { v: t } : { e: 'Escriba la fecha como AAAA-MM-DD.' };
}
if (col.tipo === 'sino') {
if (t === '') return { v: '' };
const n = norm(t); return n === 'si' ? { v: 'Sí' } : n === 'no' ? { v: 'No' } : { e: 'Escriba Sí o No.' };
}
return { v: t };
}
function fijarPend(row, col, valor) {
const dane = String(row.dane_sede), k = clavePend(dane, col.clave), orig = row[col.clave], p = S.pend.get(k);
if (S.paso && !S.paso.has(k)) S.paso.set(k, p || null);
S.marcas.delete(k);
if (String(vacio(orig) ? '' : orig) === String(vacio(valor) ? '' : valor)) { S.pend.delete(k); return; }
S.pend.set(k, { key: k, dane, columna: col.clave, valor, version: p ? p.version : row.version, anterior: p ? p.anterior : (vacio(orig) ? '' : orig) });
}
function aplicarValor(r, c, crudo) {
const row = S.view[r], col = S.vcols[c];
if (!col.editable) return col.msg;
const n = normalizarValor(col, crudo); if (n.e) return n.e;
enPaso(() => fijarPend(row, col, n.v)); refrescarTodo();
return '';
}
function vaciarActiva() {
if (varias()) { vaciarBloque(); return; }
const col = S.vcols[S.act.c]; if (!col) return;
if (!col.editable) { avisarBloqueo(col); return; }
const err = aplicarValor(S.act.r, S.act.c, '');
S.dom.err.textContent = err ? `${col.titulo}: ${err}` : '';
}
function pegar(txt) {
if (!S.view.length) return;
const filas = String(txt || '').replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map(l => l.split('\t').map(x => /^".*"$/s.test(x) ? x.slice(1, -1).replace(/""/g, '"') : x));
if (!S.hayEditables) { aviso('Esta tabla es de solo lectura para su perfil: no se puede pegar.', 'error'); return; }
if (S.guardando) { aviso('Espere a que termine de guardar.', 'info'); return; }
const q = rect(), hf = filas.length, wf = filas.reduce((a, x) => Math.max(a, x.length), 1), H = q.b - q.a + 1, W = q.c1 - q.c0 + 1;
const rep = varias() && H % hf === 0 && W % wf === 0, alto = rep ? H : hf, ancho = rep ? W : wf;
let ok = 0, fuera = 0, bloq = 0; const malos = [];
const una = (i, j) => {
const v = filas[i % hf][j % wf], r = q.a + i, c = q.c0 + j; if (v === undefined) return;
if (r >= S.view.length || c >= S.vcols.length) { fuera++; return; }
const col = S.vcols[c], row = S.view[r];
if (!col.editable) { bloq++; return; }
const n = normalizarValor(col, v);
if (n.e) { malos.push(`${row.sede || row.dane_sede} · ${col.titulo}: ${n.e}`); return; }
fijarPend(row, col, n.v); ok++;
};
enPaso(() => { for (let i = 0; i < alto; i++) for (let j = 0; j < ancho; j++) una(i, j); });
S.act = { r: q.a, c: q.c0 }; S.filaFoco = String(S.view[q.a].dane_sede);
S.sel = { r: Math.min(q.a + alto, S.view.length) - 1, c: Math.min(q.c0 + ancho, S.vcols.length) - 1 };
refrescarTodo();
const rech = malos.length + bloq + fuera;
const pego = ok === 1 ? 'Se pegó 1 valor' : `Se pegaron ${ok} valores`;
if (ok && !rech) aviso(`${pego}. Revise y pulse Guardar.`, 'ok');
else {
let m = `${ok ? pego + ' y' : 'No se pegó ningún valor:'} ${rech === 1 ? 'se rechazó 1' : `se rechazaron ${rech}`}.`;
if (bloq) m += bloq === 1 ? ' 1 caía en una columna que no se puede editar.' : ` ${bloq} caían en columnas que no se pueden editar.`;
if (fuera) m += fuera === 1 ? ' 1 quedaba fuera de la tabla.' : ` ${fuera} quedaban fuera de la tabla.`;
if (malos.length) m += ` ${malos.length === 1 ? 'Motivo' : 'Ejemplos'}: ${malos.slice(0, 3).join(' | ').replace(/[.]+$/, '')}${malos.length > 3 ? ` (y ${malos.length - 3} más)` : ''}.`;
aviso(m, ok ? 'info' : 'error');
}
}
function iniciarEdicion(r, c, inicial) {
if (!S.view.length) return;
const col = S.vcols[c];
if (!col.editable) { avisarBloqueo(col); return; }
if (S.guardando) return;
if (S.ed) terminarEdicion(true);
activar(r, c, true);
const row = S.view[r], val = efectivo(row, col);
if (col.tipo === 'lista') { abrirLista(r, c, inicial, val); return; }
const el = document.createElement('input');
el.type = 'text'; el.className = 'plan-ed'; el.autocomplete = 'off'; el.maxLength = 254;
el.setAttribute('aria-label', `Editar ${col.titulo} de ${row.sede || row.dane_sede}`);
el.setAttribute('inputmode', col.tipo === 'celular' ? 'tel' : col.tipo === 'numero' ? 'numeric' : col.tipo === 'correo' ? 'email' : 'text');
el.value = inicial != null ? inicial : (vacio(val) ? '' : String(val));
const ed = S.ed = { tipo: 'texto', r, c, el, leer: () => el.value };
S.dom.cuerpo.appendChild(el); posicionarEditor();
el.focus(); if (inicial == null) el.select(); else el.setSelectionRange(el.value.length, el.value.length);
el.addEventListener('keydown', e => {
if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelarEdicion(); }
else if (e.key === 'Enter') { e.preventDefault(); if (terminarEdicion(true)) mover(e.shiftKey ? -1 : 1, 0); }
else if (e.key === 'Tab') { e.preventDefault(); if (terminarEdicion(true)) { const nc = S.vcols.length; let rr = S.act.r, cc = S.act.c + (e.shiftKey ? -1 : 1); if (cc >= nc) { cc = 0; rr++; } else if (cc < 0) { cc = nc - 1; rr--; } activar(rr, cc); } }
else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (terminarEdicion(true)) mover(e.key === 'ArrowDown' ? 1 : -1, 0); }
});
el.addEventListener('input', () => { S.dom.err.textContent = ''; el.removeAttribute('aria-invalid'); });
el.addEventListener('paste', e => {
const t = (e.clipboardData || window.clipboardData).getData('text');
if (/[\t\n]/.test(t.replace(/\n$/, ''))) { e.preventDefault(); cancelarEdicion(); pegar(t); }
});
el.addEventListener('blur', () => {
if (S.ed !== ed) return;
const err = aplicarValor(ed.r, ed.c, ed.leer());
if (err) aviso(`${S.vcols[ed.c].titulo}: ${err} Se descartó lo escrito.`, 'error');
cerrarEditor(false);
});
}
function terminarEdicion(guardar) {
const ed = S.ed; if (!ed) return true;
if (guardar) {
const err = aplicarValor(ed.r, ed.c, ed.leer());
if (err) { S.dom.err.textContent = `${S.vcols[ed.c].titulo}: ${err}`; if (ed.el.setAttribute) ed.el.setAttribute('aria-invalid', 'true'); return false; }
}
cerrarEditor(true); return true;
}
function cancelarEdicion() { cerrarEditor(true); S.dom.err.textContent = ''; }
function cerrarEditor(enfocar) {
const ed = S.ed; if (!ed) return;
S.ed = null; ed.el.remove();
if (enfocar && S.dom.grid) S.dom.grid.focus({ preventScroll: true });
}
function posicionarEditor() {
const ed = S.ed; if (!ed || ed.tipo !== 'texto') { if (ed && ed.tipo === 'lista') posicionarLista(ed); return; }
const g = S.dom.grid; let left = izqCol(ed.c);
if (ed.c < S.nFijas) left += g.scrollLeft;
Object.assign(ed.el.style, { left: left + 'px', top: ed.r * S.rh + 'px', width: anchoCol(ed.c) + 'px', height: S.rh + 'px' });
}
function abrirLista(r, c, tecla, val) {
const col = S.vcols[c], row = S.view[r], ops = (col.lista || []).slice();
if (!ops.length) return;
let sel = Math.max(0, ops.indexOf(vacio(val) ? '' : String(val)));
if (tecla) { const i = ops.findIndex(o => norm(o).startsWith(norm(tecla))); if (i >= 0) sel = i; }
const el = document.createElement('div');
el.className = 'plan-lista'; el.setAttribute('role', 'listbox'); el.tabIndex = -1;
el.setAttribute('aria-label', `Opciones de ${col.titulo} para ${row.sede || row.dane_sede}`);
el.innerHTML = ops.map((o, i) => `<div role="option" class="plan-op" id="plan-o-${i}" data-i="${i}">${o === '' ? '<i>(vacío)</i>' : h(o)}</div>`).join('');
const ed = S.ed = { tipo: 'lista', r, c, el, ops, sel, buffer: '', leer: () => ed.ops[ed.sel] };
const marcar = () => { el.querySelectorAll('.plan-op').forEach((x, i) => { const s = i === ed.sel; x.classList.toggle('sel', s); x.setAttribute('aria-selected', s ? 'true' : 'false'); }); el.setAttribute('aria-activedescendant', 'plan-o-' + ed.sel); const x = el.children[ed.sel]; if (x && x.scrollIntoView) x.scrollIntoView({ block: 'nearest' }); };
S.dom.raiz.appendChild(el); posicionarLista(ed); marcar(); el.focus();
let tb = 0;
el.addEventListener('keydown', e => {
const k = e.key;
if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelarEdicion(); }
else if (k === 'Enter') { e.preventDefault(); if (terminarEdicion(true)) mover(e.shiftKey ? -1 : 1, 0); }
else if (k === 'Tab') { e.preventDefault(); if (terminarEdicion(true)) { const nc = S.vcols.length; let rr = S.act.r, cc = S.act.c + (e.shiftKey ? -1 : 1); if (cc >= nc) { cc = 0; rr++; } else if (cc < 0) { cc = nc - 1; rr--; } activar(rr, cc); } }
else if (k === 'ArrowDown') { e.preventDefault(); ed.sel = Math.min(ops.length - 1, ed.sel + 1); marcar(); }
else if (k === 'ArrowUp') { e.preventDefault(); ed.sel = Math.max(0, ed.sel - 1); marcar(); }
else if (k === 'Home') { e.preventDefault(); ed.sel = 0; marcar(); }
else if (k === 'End') { e.preventDefault(); ed.sel = ops.length - 1; marcar(); }
else if (k.length === 1 && !e.ctrlKey && !e.altKey) {
e.preventDefault(); clearTimeout(tb); ed.buffer += k; tb = setTimeout(() => { ed.buffer = ''; }, 700);
const i = ops.findIndex(o => norm(o).startsWith(norm(ed.buffer))); if (i >= 0) { ed.sel = i; marcar(); }
}
});
el.addEventListener('mousedown', e => { e.preventDefault(); const o = e.target.closest('.plan-op'); if (!o) return; ed.sel = +o.dataset.i; if (terminarEdicion(true)) S.dom.grid.focus({ preventScroll: true }); });
el.addEventListener('blur', () => { if (S.ed === ed) cerrarEditor(false); });
}
function posicionarLista(ed) {
const cel = document.getElementById(`plan-c-${ed.r}-${ed.c}`), g = S.dom.grid.getBoundingClientRect();
const b = cel ? cel.getBoundingClientRect() : { left: g.left + 20, top: g.top + 80, bottom: g.top + 110, width: 200 };
const ancho = Math.min(Math.max(b.width, 240), window.innerWidth - 16), alto = Math.min(ed.ops.length * 36 + 8, 280);
let top = b.bottom + 2; if (top + alto > window.innerHeight - 8) top = Math.max(8, b.top - alto - 2);
Object.assign(ed.el.style, { left: clamp(b.left, 8, window.innerWidth - ancho - 8) + 'px', top: top + 'px', minWidth: ancho + 'px', maxHeight: alto + 'px' });
}
function actualizarBarraCambios() {
const b = S.dom.cambios, n = S.pend.size;
if (!n) { b.hidden = true; b.innerHTML = ''; return; }
b.hidden = false;
b.innerHTML = `<span class="plan-cambios-tx"><b>${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar</b> · aún no están en el servidor</span>
      <span class="plan-cambios-acc"><button type="button" class="plan-btn plan-btn-pri" id="plan-b-guardar"${S.guardando ? ' disabled' : ''}>Guardar</button>
      <button type="button" class="plan-btn" id="plan-b-z"${S.deshacer.length && !S.guardando ? '' : ' disabled'}>Deshacer</button>
      <button type="button" class="plan-btn" id="plan-b-desc"${S.guardando ? ' disabled' : ''}>Descartar</button></span>`;
b.querySelector('#plan-b-guardar').onclick = () => guardar(null);
b.querySelector('#plan-b-desc').onclick = descartar;
b.querySelector('#plan-b-z').onclick = () => { deshacerPaso('deshacer', 'rehacer'); S.dom.grid.focus({ preventScroll: true }); };
}
async function descartar() {
const n = S.pend.size; if (!n) return;
if (!(await confirmarLocal({ titulo: `¿Descartar ${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar?`, html: '<p>Las celdas vuelven a mostrar lo que hay en el servidor. No se puede deshacer.</p>', aceptar: 'Descartar', peligro: true }))) return;
S.pend.clear(); S.marcas.clear(); S.deshacer = []; S.rehacer = []; refrescarTodo();
}
async function guardar(claves) {
if (S.guardando) return;
const lista = [...S.pend.values()].filter(p => !claves || claves.includes(p.key));
if (!lista.length) return;
if (S.ed) terminarEdicion(true);
const miS = S; S.guardando = true; actualizarBarraCambios();
const btn = S.dom.cambios.querySelector('#plan-b-guardar');
const fin = ocuparBtn(btn, 'Guardando…');
let r;
try { r = await backend('guardarCambiosPlan', { token: token(), cambios: lista.map(p => ({ dane_sede: p.dane, columna: p.columna, valor: p.valor, version: p.version })) }); }
catch (e) {
fin(); miS.guardando = false; actualizarBarraCambios();
aviso((e && e.sinConfirmar) ? 'No se pudo confirmar si los cambios se guardaron. Pulse «Actualizar» y revise antes de volver a guardar.' : ((e && e.message) || 'No se pudo contactar el servidor.') + ' Sus cambios siguen pendientes.', 'error');
return;
}
fin(); miS.guardando = false;
if (S !== miS) return;
if (!r || r.ok === false) { actualizarBarraCambios(); aviso((r && r.error) || 'No se pudo guardar. Sus cambios siguen pendientes.', 'error'); return; }
(r.filas || []).forEach(f => {
const dane = String(f.dane_sede), vieja = S.porDane.get(dane);
if (vieja) { Object.keys(vieja).forEach(k => delete vieja[k]); Object.assign(vieja, f); S.blobs.delete(vieja); }
});
const conf = new Map((r.conflictos || []).map(x => [clavePend(String(x.dane_sede), x.columna), x]));
const rech = new Map((r.rechazados || []).map(x => [clavePend(String(x.dane_sede), x.columna), x]));
lista.forEach(p => {
const c = conf.get(p.key), x = rech.get(p.key);
if (c) S.marcas.set(p.key, { tipo: 'conf', conf: c, texto: `${c.por || 'Otra persona'} la cambió a «${vacio(c.valor_actual) ? '(vacío)' : c.valor_actual}» el ${fechaHora(c.fecha)}; su cambio no se guardó` });
else if (x) S.marcas.set(p.key, { tipo: 'rech', texto: x.motivo || 'El servidor rechazó este cambio.' });
else { S.pend.delete(p.key); S.marcas.delete(p.key); }
});
S.dom.err.textContent = ''; S.deshacer = []; S.rehacer = []; S.hist = new Map();
recalcular(); actualizarBarraCambios(); actualizarRevisar(); cargarRecientes();
const ap = r.aplicados != null ? r.aplicados : lista.length - conf.size - rech.size;
if (ap) aviso(ap === 1 ? 'Se guardó 1 cambio.' : `Se guardaron ${ap} cambios.`, 'ok');
if (conf.size) aviso(`${conf.size} ${conf.size === 1 ? 'celda tuvo' : 'celdas tuvieron'} un conflicto: otra persona cambió ${conf.size === 1 ? 'ese dato' : 'esos datos'} mientras usted editaba. No se sobrescribió nada; revise el panel «Para revisar», debajo de la barra de cambios.`, 'error');
if (rech.size) aviso(`El servidor rechazó ${rech.size} ${rech.size === 1 ? 'cambio' : 'cambios'}. Cada uno quedó marcado con el motivo.`, 'error');
if (conf.size) await actualizar(true);
else if (r.aplicados === 0 && !rech.size) await actualizar(true);
}
function actualizarRevisar() {
const d = S.dom.revisar, items = [...S.marcas.entries()].filter(([k]) => S.pend.has(k));
if (!items.length) { d.hidden = true; d.innerHTML = ''; return; }
d.hidden = false;
d.innerHTML = `<h3>Para revisar (${items.length})</h3><ul>` + items.map(([k, m], i) => {
const p = S.pend.get(k), col = S.tcols.find(c => c.clave === p.columna) || { titulo: p.columna }, row = S.porDane.get(p.dane) || {};
return `<li class="plan-rev-${m.tipo}"><div class="plan-rev-tx"><b>${h(row.sede || p.dane)}</b> · ${h(col.titulo)}<br>Su valor: «${h(vacio(p.valor) ? '(vacío)' : p.valor)}». ${h(m.texto)}.</div>
        <div class="plan-rev-acc"><button type="button" class="plan-btn plan-btn-mini" data-ir="${i}">Ir a la celda</button>
        ${m.tipo === 'conf' ? `<button type="button" class="plan-btn plan-btn-mini plan-btn-pri" data-reint="${i}">Volver a intentar con mi valor</button>` : ''}
        <button type="button" class="plan-btn plan-btn-mini" data-quitar="${i}">${m.tipo === 'conf' ? 'Dejar el valor de la otra persona' : 'Quitar mi cambio'}</button></div></li>`;
}).join('') + '</ul>';
d.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => irA(items[+b.dataset.ir][0]));
d.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { const k = items[+b.dataset.quitar][0]; S.pend.delete(k); S.marcas.delete(k); pintarFilas(true); actualizarBarraCambios(); actualizarRevisar(); actualizarDetalle(); });
d.querySelectorAll('[data-reint]').forEach(b => b.onclick = () => {
const k = items[+b.dataset.reint][0], p = S.pend.get(k), row = S.porDane.get(p.dane);
if (row) p.version = row.version;
S.marcas.delete(k); pintarFilas(true); actualizarRevisar(); guardar([k]);
});
}
function irA(k) {
const p = S.pend.get(k); if (!p) return;
irCelda(p.dane, p.columna);
}
function cerrarMenu() {
if (!S.menu) return;
document.removeEventListener('mousedown', S.menu.fuera, true); S.menu.el.remove();
const volver = S.menu.ancla; S.menu = null;
if (volver && volver.isConnected && !volver.disabled) volver.focus(); else if (S.dom.grid) S.dom.grid.focus({ preventScroll: true });
}
function abrirMenuFiltro(ci, ancla) {
if (!S.cargado) return;
cerrarMenu();
const col = S.vcols[ci]; if (!col) return;
const conteo = new Map();
S.rows.forEach(r => { if (!pasaFiltros(r, col.clave) || !pasaBusca(r)) return; const k = claveValor(r, col); conteo.set(k, (conteo.get(k) || 0) + 1); });
const num = col.tipo === 'numero' || col.tipo === 'dinero';
const claves = [...conteo.keys()].sort((a, b) => (a === '') - (b === '') || (num ? Number(a) - Number(b) : COLATOR.compare(a, b)));
const f = S.filtros[col.clave] || {}, dir = S.orden && S.orden.clave === col.clave ? S.orden.dir : '';
const sel = new Set(f.vals ? [...f.vals].filter(k => conteo.has(k)) : claves);
const lista = claves.length <= MAX_LISTA_VALORES;
const rangoTxt = num || col.tipo === 'fecha' ? ['de menor a mayor', 'de mayor a menor'] : ['de A a Z', 'de Z a A'];
const el = document.createElement('div');
el.className = 'plan-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ordenar y filtrar: ' + col.titulo);
el.innerHTML = `<div class="plan-menu-tit">${h(col.titulo)}<button type="button" class="plan-menu-x" aria-label="Cerrar">×</button></div>
      <div class="plan-menu-ord"><button type="button" class="plan-btn plan-btn-mini" data-o="asc" aria-pressed="${dir === 'asc'}">Ordenar ${rangoTxt[0]}</button>
        <button type="button" class="plan-btn plan-btn-mini" data-o="desc" aria-pressed="${dir === 'desc'}">Ordenar ${rangoTxt[1]}</button></div>
      <label class="plan-menu-l">Texto que contiene<input type="text" id="plan-m-texto" autocomplete="off" value="${h(f.texto || '')}"></label>
      ${lista ? `<label class="plan-menu-l">Buscar en los valores<input type="search" id="plan-m-bus" autocomplete="off"></label>
        <div class="plan-menu-sel"><button type="button" class="plan-btn plan-btn-mini" data-t="todo">Marcar todos</button><button type="button" class="plan-btn plan-btn-mini" data-t="nada">Quitar marcas</button></div>
        <div class="plan-menu-lista" role="group" aria-label="Valores de ${h(col.titulo)}">${claves.map((k, i) => `<label class="plan-opc"><input type="checkbox" data-i="${i}"${sel.has(k) ? ' checked' : ''}><span class="plan-opc-t">${h(etiquetaValor(col, k))}</span><span class="plan-opc-n">${conteo.get(k)}</span></label>`).join('')}</div>`
: `<p class="plan-menu-nota">Esta columna tiene ${claves.length.toLocaleString('es-CO')} valores distintos: use «Texto que contiene».</p>`}
      <div class="plan-menu-pie"><button type="button" class="plan-btn plan-btn-pri" data-a="ok">Aplicar</button><button type="button" class="plan-btn" data-a="quitar">Quitar filtro</button></div>`;
S.dom.raiz.appendChild(el);
const fuera = e => { if (!el.contains(e.target) && !(ancla && ancla.contains && ancla.contains(e.target))) cerrarMenu(); };
S.menu = { el, fuera, ancla };
setTimeout(() => document.addEventListener('mousedown', fuera, true), 0);
const r = ancla.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
el.style.width = w + 'px'; el.style.left = clamp(r.left, 8, window.innerWidth - w - 8) + 'px';
el.style.maxHeight = (window.innerHeight - 16) + 'px';
el.style.top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - el.offsetHeight - 8)) + 'px';
el.querySelector('.plan-menu-x').onclick = cerrarMenu;
el.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMenu(); } else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); aplicar(); } };
el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { S.orden = S.orden && S.orden.clave === col.clave && S.orden.dir === b.dataset.o ? null : { clave: col.clave, dir: b.dataset.o }; cerrarMenu(); recalcular(); });
if (lista) {
el.querySelectorAll('input[data-i]').forEach(cb => cb.onchange = () => { const k = claves[+cb.dataset.i]; cb.checked ? sel.add(k) : sel.delete(k); });
const bus = el.querySelector('#plan-m-bus');
bus.oninput = () => { const q = norm(bus.value); el.querySelectorAll('.plan-opc').forEach((l, i) => { l.hidden = !!q && !norm(etiquetaValor(col, claves[i])).includes(q); }); };
el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => el.querySelectorAll('.plan-opc').forEach((l, i) => { if (l.hidden) return; const cb = l.querySelector('input'); cb.checked = b.dataset.t === 'todo'; cb.checked ? sel.add(claves[i]) : sel.delete(claves[i]); }));
}
const aplicar = () => {
const t = el.querySelector('#plan-m-texto').value.trim();
let vals = null;
if (lista) { if (!sel.size) { aviso('Marque al menos un valor, o use «Quitar filtro».', 'error'); return; } vals = sel.size === claves.length ? null : new Set(sel); }
if (!vals && !t) delete S.filtros[col.clave]; else S.filtros[col.clave] = { vals, texto: t };
cerrarMenu(); recalcular();
};
el.querySelector('[data-a="ok"]').onclick = aplicar;
el.querySelector('[data-a="quitar"]').onclick = () => { delete S.filtros[col.clave]; cerrarMenu(); recalcular(); };
(el.querySelector('#plan-m-texto')).focus();
}
function verHistorico(si) {
const d = S.dom; if (S.ed && !terminarEdicion(true)) cancelarEdicion();
d.histo.hidden = !si; d.raiz.classList.toggle('plan-ve-histo', si);
d.bHisto.setAttribute('aria-pressed', String(si)); d.bHisto.textContent = si ? 'Volver a la tabla' : 'Histórico de cambios';
if (si) pintarHistorico(d.histo, { alIrASede: (dane, col) => { verHistorico(false); if (!S.view.some(x => String(x.dane_sede) === dane)) quitarFiltros(); irCelda(dane, col); } });
else { d.histo.innerHTML = ''; if (d.grid) { S.rango = [0, -1]; pintarFilas(true); } }
window.scrollTo(0, 0);
}
async function cargarRecientes() {
if (rol === 'alcalde') return;
const miS = S; let r = null;
try { r = await backend('cambiosPlan', { token: token(), marcas: DIAS_RECIENTES }); } catch (e) { return; }
if (S !== miS || !r || !r.ok || !S.dom.grid || S.ed) return;
S.recientes = r.marcas || {}; if (S.soloRec) recalcular(); else { pintarFilas(true); pintarVistas(); actualizarDetalle(); }
}
async function abrirHistorial(r, c, fila) {
const row = S.view[r], col = S.vcols[c]; if (!row || !col) return;
const miS = S, sol = { dane: String(row.dane_sede), sede: row.sede || row.dane_sede, clave: col.clave, titulo: col.titulo, fila: !!fila, ficha: !!S.lado && (S.lado.tipo === 'ficha' || !!S.lado.ficha), n: Date.now() };
S.lado = sol; S.dom.lado.setAttribute('aria-label', 'Historial de cambios');
const d = S.dom.lado; d.hidden = false; S.dom.raiz.classList.add('con-lado');
const cab = () => `<div class="plan-lado-cab"><div><h3>Historial de cambios</h3><p>${h(sol.sede)}<br><span>${sol.fila ? 'Toda la fila' : 'Columna: ' + h(sol.titulo)}</span></p></div>
      <button type="button" class="plan-btn plan-btn-mini" id="plan-l-x">${sol.ficha ? 'Volver a la ficha' : 'Cerrar'}</button></div>
      <div class="plan-lado-acc"><button type="button" class="plan-btn plan-btn-mini" id="plan-l-fila" aria-pressed="${sol.fila}">${sol.fila ? 'Ver solo esta celda' : 'Ver toda la fila'}</button></div>`;
d.innerHTML = cab() + '<div class="plan-lado-cu" role="status">Cargando el historial…</div>';
const enlazar = () => {
d.querySelector('#plan-l-x').onclick = sol.ficha ? abrirFicha : cerrarHistorial;
d.querySelector('#plan-l-fila').onclick = () => {
const f = S.view.findIndex(x => String(x.dane_sede) === sol.dane), k = S.vcols.findIndex(x => x.clave === sol.clave);
if (f < 0 || k < 0) aviso('Esa celda no está en la vista actual.', 'info'); else abrirHistorial(f, k, !sol.fila);
};
};
enlazar(); d.querySelector('#plan-l-x').focus();
let res;
try { res = await backend('historialPlan', Object.assign({ token: token(), dane_sede: sol.dane }, sol.fila ? {} : { columna: sol.clave })); }
catch (e) { res = { ok: false, error: (e && e.message) || 'No se pudo contactar el servidor.' }; }
if (S !== miS || S.lado !== sol) return;
const cu = d.querySelector('.plan-lado-cu');
if (!res || res.ok === false) { cu.innerHTML = `<p class="plan-rev-err" role="alert">${h((res && res.error) || 'No se pudo cargar el historial.')}</p>`; return; }
const cambios = res.cambios || [], pend = S.pend.get(clavePend(sol.dane, sol.clave));
cu.removeAttribute('role');
cu.innerHTML = (pend && !sol.fila ? '<p class="plan-nota-pend">Hay un cambio sin guardar en esta celda; aparecerá aquí cuando lo guarde.</p>' : '')
+ (cambios.length ? `<ol class="plan-hist">${cambios.map(x => liHist(x, sol.fila)).join('')}</ol>` : '<p>Esta celda no tiene cambios registrados.</p>');
}
const enCel = () => matchMedia('(max-width:760px)').matches;
function cerrarHistorial() {
S.lado = null; S.dom.lado.hidden = true; S.dom.lado.innerHTML = ''; S.dom.raiz.classList.remove('con-lado'); if (S.dom.grid) fijasConLado();
if (S.dom.grid) S.dom.grid.focus({ preventScroll: true });
}
function leerLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function escribirLS(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
const VISTAS = [
{ id: 'infra', t: 'Afectación y modalidad', cols: ['municipio', 'matricula', 'nivel_afectacion', 'rec_nivel_actual', 'modalidad_actual', 'plan_accion', 'clasificacion_atencion'] },
{ id: 'autoriza', t: 'Autorizaciones', cols: ['municipio', 'institucion', 'autorizado', 'nivel_afectacion', 'modalidad_actual', 'rector_*'] },
{ id: 'obra', t: 'Avance del trabajo', cols: ['municipio', 'nivel_afectacion', 'x_cuadrilla', 'x_quien_final', 'x_estado_final', 'x_sec_*', 'x_presupuesto', 'rec_*'] },
{ id: 'gob', t: 'Gobernación y prioridad', cols: ['municipio', 'plan_accion', 'x_*'] },
{ id: 'todas', t: 'Todas las columnas' }].filter(v => VER_AUTORIZACION || v.id !== 'autoriza');
const anchoIni = c => {
const p = String(c.titulo || '').split(/\s+/), largo = p.map((_, i) => Math.max(p.slice(0, i).join(' ').length, p.slice(i).join(' ').length));
return clamp(Math.max(Number(c.ancho) || 120, 64 + 8 * Math.min(...largo)), 60, 600);
};
const planEsT140 = v => /^PRIORIDAD 1\b|TOP 140$/.test(v || '');
const PLAN_NOMBRES = { 'ESTUDIOS Y DISEÑOS - PRIORIDAD 1: TOP 140': 'PRIORIDAD 1 - VALORACIÓN', 'ESTUDIOS Y DISEÑOS - PRIORIDAD 2: RESERVA': 'PRIORIDAD 2 - VALORACIÓN',
'ESTUDIOS ESPECIALIZADOS - EVALUACIÓN TÉCNICA': 'PRIORIDAD 3 - ESTUDIOS ESPECIALIZADOS', 'REALIZAR INSPECCIÓN, ESTUDIOS Y DISEÑOS': 'PLAN DE ACCIÓN RECONSTRUCCIÓN' };
const planValorHoy = (col, v) => (PLAN_NOMBRES[v] && (col.lista || []).includes(PLAN_NOMBRES[v]) ? PLAN_NOMBRES[v] : v);
const t140Puesto = () => { const f = S.filtros.clasificacion_atencion; return !!(f && f.vals && f.vals.size === 1 && planEsT140([...f.vals][0])); };
function alternarT140() {
const k = 'clasificacion_atencion', puesto = t140Puesto(), f = S.filtros[k] || (S.filtros[k] = { vals: null, texto: '' });
f.vals = puesto ? null : new Set([(S.rows.find(r => planEsT140(r[k])) || {})[k] || 'PRIORIDAD 1 - VALORACIÓN']); limpiarFiltro(k); recalcular();
}
const SENALES = { ojo: 'Por revisar', falta: 'Con datos faltantes' };
const colT = k => S.tcols.find(c => c.clave === k);
function colsVista(v) { return v.cols ? v.cols.flatMap(k => S.tcols.filter(c => (k.endsWith('*') ? c.clave.startsWith(k.slice(0, -1)) : c.clave === k))) : S.tcols; }
function aplicarVista() {
const t = S.tcols, v = VISTAS.find(x => x.id === S.vista), sede = colT('sede'), cel = matchMedia('(max-width:760px)').matches && !!sede, uno = cel || (!!sede && !!S.lado && S.lado.tipo === 'ficha');
const fij = uno ? [sede] : t.filter(c => c.clave === 'dane_sede' || c.clave === 'sede');
if (cel && S.anchos.sede > 140) S.anchos.sede = 140; else if (!cel && sede && S.anchos.sede === 140) S.anchos.sede = Number(sede.ancho) || 260;
let r = v ? colsVista(v) : t; if (!r.length) r = t;
S.vcols = fij.concat(r.filter(c => !fij.includes(c))); S.nFijas = fij.length; S.sel = null;
S.act.c = clamp(S.act.c, 0, Math.max(0, S.vcols.length - 1));
}
function cambiarVista(id) {
if (S.ed && !terminarEdicion(true)) cancelarEdicion();
const cl = (S.vcols[S.act.c] || {}).clave; S.vista = id; escribirLS('plan-vista', id); aplicarVista();
const i = S.vcols.findIndex(c => c.clave === cl); S.act.c = i >= 0 ? i : Math.min(S.nFijas, S.vcols.length - 1);
construirTabla(); if (S.view.length) { asegurarVisible(S.act.r, S.act.c); pintarFilas(false); }
}
function fijasConLado() {
const n = S.nFijas; const sel = S.sel; cambiarVista(S.vista); if (S.nFijas === n) S.sel = sel;
}
function senales(row) {
const o = {}, val = k => { const c = colT(k); if (!c) return null; const v = efectivo(row, c); return vacio(v) ? '' : String(v); };
['nivel_afectacion', 'modalidad_actual', 'plan_accion', 'autorizado'].forEach(k => { if (val(k) === '') o[k] = { t: 'falta', m: 'Falta este dato.' }; });
const a = norm(val('autorizado') || ''), niv = val('nivel_afectacion') || '', mod = val('modalidad_actual') || '';
if (a === 'si' && /^Nivel [12]\b/.test(niv)) o.autorizado = { t: 'ojo', m: 'Por revisar: figura autorizada y su afectación es ' + niv.slice(0, 7).toLowerCase() + '.' };
else if (a === 'no' && /^Presencial 100/.test(mod)) o.autorizado = { t: 'ojo', m: 'Por revisar: no está autorizada y figura con clases presenciales al 100 %.' };
return o;
}
function senalesVista(row) {
const sn = senales(row), ver = new Set(S.vcols.map(c => c.clave)), oc = Object.keys(sn).filter(k => !ver.has(k));
if (oc.length) {
const t = S.senal || (oc.some(k => sn[k].t === 'ojo') ? 'ojo' : 'falta'), de = oc.filter(k => sn[k].t === t);
if (de.length) sn.sede = { t, m: de.map(k => t === 'falta' ? 'Falta: ' + colT(k).titulo + '.' : sn[k].m).join(' ') };
}
return sn;
}
function tono(k, v) {
v = String(v);
if (k === 'nivel_afectacion' || k === 'rec_nivel_actual') { const n = /^Nivel (\d)/.exec(v); return n ? ['rojo', 'naranja', 'ambar', 'azul', 'verde'][n[1] - 1] || 'gris' : ''; }
if (k === 'autorizado') return norm(v) === 'si' ? 'verde' : norm(v) === 'no' ? 'rojo' : '';
if (k === 'modalidad_actual') return /^Presencial 100/.test(v) ? 'verde' : /^Remota/.test(v) ? 'naranja' : /^Presencial/.test(v) ? 'azul' : 'gris';
if (k === 'rec_estado_obra' || k === 'x_sec_estado') return { 'Planeación': 'gris', 'Contratación': 'ambar', 'Ejecución': 'azul', 'Terminada': 'verde' }[v] || '';
return '';
}
function contenidoCelda(col, val, se, row) {
const t = texto(col, val);
if (!t && col.clave === 'rec_tiene_intervencion' && row && !row.x_sec_estado && !planEsT140(row.clasificacion_atencion)) return '<span class="plan-sinresp">Sin respuesta</span>';
if (!t) return se && se.t === 'falta' ? '<span class="plan-falta">Falta</span>' : '';
const to = tono(col.clave, val); if (se && se.t === 'falta') return `<span class="plan-falta">Falta</span> ${h(t)}`;
return (se && se.t === 'ojo' ? '<span class="plan-ojo-m" aria-hidden="true">!</span><span class="plan-sr">Por revisar: </span>' : '') + (to ? `<span class="plan-et plan-et-${to}">${h(t)}</span>` : h(t));
}
function pintarVistas() {
const d = S.dom.vistas; if (!d || !S.cargado) return;
const foco = d.contains(document.activeElement) ? document.activeElement.dataset.k : '', x = d.scrollLeft, n = { ojo: 0, falta: 0 };
S.rows.forEach(r => { const a = Object.values(senales(r)); Object.keys(n).forEach(t => { if (a.some(s => s.t === t)) n[t]++; }); });
const b = (k, t, p, extra) => `<button type="button" class="plan-btn plan-btn-mini${extra || ''}" data-k="${k}"${p == null ? ' aria-haspopup="dialog"' : ` aria-pressed="${p}"`}>${t}</button>`;
d.innerHTML = `<div class="plan-vs" role="group" aria-label="Columnas que se muestran">${VISTAS.filter(v => v.id === 'gob' ? colT('x_estado_final') : !v.cols || colsVista(v).length).map(v => b('v:' + v.id, v.t, S.vista === v.id)).join('')}</div>
      <div class="plan-vs" role="group" aria-label="Señales y filtros">${colT('clasificacion_atencion') ? b('t', `Prioridad 1 (${S.rows.filter(r => planEsT140(r.clasificacion_atencion)).length})`, t140Puesto(), ' plan-t140-b') : ''}${Object.keys(S.recientes).length || S.soloRec ? b('r', `Cambiaron en ${DIAS_RECIENTES} días (${S.rows.filter(r => S.recientes[r.dane_sede]).length})`, S.soloRec, ' plan-rec-b') : ''}${Object.keys(n).filter(t => n[t] || S.senal === t).map(t => b('s:' + t, `${SENALES[t]} (${n[t]})`, S.senal === t, ' plan-sn-' + t)).join('')}${b('g', 'Filtros guardados', null)}</div>`;
d.scrollLeft = x;
d.querySelectorAll('[data-k]').forEach(e => { e.onclick = () => { const [q, id] = e.dataset.k.split(':');
if (q === 'v') cambiarVista(id); else if (q === 't') alternarT140(); else if (q === 'r') { S.soloRec = !S.soloRec; recalcular(); } else if (q === 's') { S.senal = S.senal === id ? '' : id; recalcular(); } else abrirGuardados(e); }; });
if (foco) { const e = d.querySelector(`[data-k="${foco}"]`); if (e) e.focus({ preventScroll: true }); }
}
const claveGuardados = () => { const u = typeof sesion !== 'undefined' && sesion || {}; return 'plan-filtros:' + (u.usuario || u.correo || u.email || u.nombre || u.rol || ''); };
function listaGuardados() { try { return JSON.parse(leerLS(claveGuardados())) || []; } catch (e) { return []; } }
function abrirGuardados(ancla) {
cerrarMenu();
const l = listaGuardados(), el = document.createElement('div');
el.className = 'plan-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Filtros guardados');
el.innerHTML = `<div class="plan-menu-tit">Filtros guardados<button type="button" class="plan-menu-x" aria-label="Cerrar">×</button></div>
      <label class="plan-menu-l">Nombre para lo que ve ahora<input type="text" id="plan-g-n" maxlength="60" autocomplete="off"></label>
      <div class="plan-menu-pie"><button type="button" class="plan-btn plan-btn-pri" data-a="ok">Guardar</button></div>
      ${l.length ? `<ul class="plan-gs">${l.map((x, i) => `<li><button type="button" class="plan-btn plan-btn-mini" data-u="${i}">${h(x.n)}</button><button type="button" class="plan-btn plan-btn-mini" data-b="${i}" aria-label="Borrar ${h(x.n)}">Borrar</button></li>`).join('')}</ul>` : '<p class="plan-menu-nota">Todavía no ha guardado filtros. Quedan en este navegador.</p>'}`;
S.dom.raiz.appendChild(el);
const fuera = e => { if (!el.contains(e.target) && !ancla.contains(e.target)) cerrarMenu(); };
S.menu = { el, fuera, ancla }; setTimeout(() => document.addEventListener('mousedown', fuera, true), 0);
const r = ancla.getBoundingClientRect(), w = Math.min(320, innerWidth - 16), top = Math.min(r.bottom + 4, innerHeight - 220);
Object.assign(el.style, { width: w + 'px', left: clamp(r.left, 8, innerWidth - w - 8) + 'px', top: top + 'px', maxHeight: (innerHeight - top - 10) + 'px' });
const inp = el.querySelector('#plan-g-n');
const guardarF = () => {
const n = inp.value.trim(); if (!n) { aviso('Escriba un nombre para guardar el filtro.', 'error'); inp.focus(); return; }
const f = {}; Object.keys(S.filtros).forEach(k => { const x = S.filtros[k]; f[k] = { vals: x.vals ? [...x.vals] : null, texto: x.texto || '' }; });
escribirLS(claveGuardados(), JSON.stringify(l.filter(x => x.n !== n).concat({ n, f, b: S.busca, o: S.orden, v: S.vista, s: S.senal })));
cerrarMenu(); aviso(`Se guardó el filtro «${n}».`, 'ok');
};
el.querySelector('.plan-menu-x').onclick = cerrarMenu; el.querySelector('[data-a="ok"]').onclick = guardarF;
el.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMenu(); } else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); guardarF(); } };
el.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { l.splice(+b.dataset.b, 1); escribirLS(claveGuardados(), JSON.stringify(l)); abrirGuardados(ancla); }; });
el.querySelectorAll('[data-u]').forEach(b => { b.onclick = () => {
const x = l[+b.dataset.u]; S.filtros = {};
Object.keys(x.f || {}).forEach(k => { if (colT(k)) S.filtros[k] = { vals: x.f[k].vals ? new Set(x.f[k].vals.map(v => planValorHoy(colT(k), v))) : null, texto: x.f[k].texto }; });
S.busca = x.b || ''; S.dom.busca.value = S.busca; S.orden = x.o && colT(x.o.clave) ? x.o : null; S.senal = SENALES[x.s] ? x.s : '';
cerrarMenu(); cambiarVista(x.v || 'todas');
}; });
inp.focus();
}
function rect() { const s = S.sel || S.act, a = S.act; return { a: Math.min(a.r, s.r), b: Math.max(a.r, s.r), c0: Math.min(a.c, s.c), c1: Math.max(a.c, s.c) }; }
function varias() { return !!S.sel && (S.sel.r !== S.act.r || S.sel.c !== S.act.c); }
function editableEn(q) { return S.vcols.slice(q.c0, q.c1 + 1).some(c => c.editable); }
function extender(r, c, mostrar) {
if (!S.view.length) return;
S.sel = { r: clamp(r, 0, S.view.length - 1), c: clamp(c, 0, S.vcols.length - 1) };
if (mostrar) asegurarVisible(S.sel.r, S.sel.c);
pintarFilas(false); pintarSel(); actualizarDetalle();
}
function pintarSel() {
const F = S.dom.filas; if (!F) return;
F.querySelectorAll('.sel,.llena').forEach(e => { e.classList.remove('sel', 'llena'); if (!e.classList.contains('act')) e.removeAttribute('aria-selected'); });
F.querySelectorAll('.plan-asa').forEach(e => e.remove());
if (!S.view.length) return;
const q = rect(), v = varias(), fin = Math.max(q.b, S.llena), cel = (r, c) => document.getElementById(`plan-c-${r}-${c}`);
if (v || fin > q.b) for (let r = Math.max(q.a, S.rango[0]); r <= Math.min(fin, S.rango[1]); r++) for (let c = q.c0; c <= q.c1; c++) {
const e = cel(r, c); if (e) { e.classList.add(r > q.b ? 'llena' : 'sel'); if (r <= q.b) e.setAttribute('aria-selected', 'true'); } }
if (editableEn(q)) { const e = cel(q.b, q.c1); if (e) e.insertAdjacentHTML('beforeend', '<span class="plan-asa" aria-hidden="true" title="Arrastre hacia abajo para copiar"></span>'); }
}
function celdaEn(x, y) {
const g = S.dom.grid, b = g.getBoundingClientRect();
const r = clamp(Math.floor((clamp(y, b.top + S.hh, b.top + g.clientHeight - 1) - b.top - S.hh + g.scrollTop) / S.rh), 0, S.view.length - 1);
let px = clamp(x, b.left, b.left + g.clientWidth - 1) - b.left; if (px >= izqCol(S.nFijas)) px += g.scrollLeft;
let c = 0, a = 0; while (c < S.vcols.length - 1 && a + anchoCol(c) <= px) { a += anchoCol(c); c++; }
return { r, c };
}
function arrastrar(modo) {
let x = 0, y = 0, movio = false;
const g = S.dom.grid, q0 = rect();
const paso = () => { const p = celdaEn(x, y), s = S.sel || S.act;
if (modo === 'sel') { if (p.r !== s.r || p.c !== s.c) extender(p.r, p.c, false); }
else { const f = Math.max(q0.b, p.r); if (f !== S.llena) { S.llena = f; pintarSel(); } } };
const fin = () => {
document.removeEventListener('mousemove', mueve); document.removeEventListener('mouseup', fin); clearInterval(reloj);
const f = S.llena; S.llena = -1;
if (modo === 'llenar' && f > q0.b) { llenar(q0.a, q0.b - q0.a + 1, q0.b + 1, f, q0.c0, q0.c1); S.act = { r: q0.a, c: q0.c0 }; extender(f, q0.c1, false); } else pintarSel();
};
const mueve = e => { if (!(e.buttons & 1) || !g.isConnected) { fin(); return; } x = e.clientX; y = e.clientY; movio = true; paso(); };
const reloj = setInterval(() => {
if (!movio) return; const b = g.getBoundingClientRect();
const dy = y > b.top + g.clientHeight - 4 ? S.rh : y < b.top + S.hh - 2 ? -S.rh : 0, dx = modo !== 'sel' ? 0 : x > b.left + g.clientWidth - 4 ? 40 : x < b.left + 4 ? -40 : 0;
if (dx || dy) { g.scrollTop += dy; g.scrollLeft += dx; pintarFilas(false); paso(); }
}, 50);
document.addEventListener('mousemove', mueve); document.addEventListener('mouseup', fin);
}
function teclasBloque(e, k, ctrl, n, nc, pag) {
const l = k.toLowerCase();
if (ctrl && !e.altKey && (l === 'z' || l === 'y')) { if (l === 'y' || e.shiftKey) deshacerPaso('rehacer', 'deshacer'); else deshacerPaso('deshacer', 'rehacer'); return true; }
if (k === 'Escape') { if (varias()) { S.sel = null; pintarSel(); actualizarDetalle(); return true; } if (S.lado) { cerrarHistorial(); return true; } return false; }
if (!n) return false;
if (ctrl && !e.altKey) {
if (l === 'a') { activar(0, 0, false); extender(n - 1, nc - 1, false); return true; }
if (l === 'd') { copiarAbajo(false); return true; }
if (k === 'Enter') { abrirFicha(); return true; }
}
if (e.shiftKey && !e.altKey) {
const s = S.sel || S.act, p = { ArrowDown: [ctrl ? n - 1 : s.r + 1, s.c], ArrowUp: [ctrl ? 0 : s.r - 1, s.c], ArrowRight: [s.r, ctrl ? nc - 1 : s.c + 1], ArrowLeft: [s.r, ctrl ? 0 : s.c - 1],
Home: [ctrl ? 0 : s.r, 0], End: [ctrl ? n - 1 : s.r, nc - 1], PageDown: [s.r + pag, s.c], PageUp: [s.r - pag, s.c] }[k];
if (p) { extender(p[0], p[1], true); return true; }
}
return false;
}
function refrescarTodo() { pintarFilas(true); actualizarBarraCambios(); actualizarRevisar(); actualizarDetalle(); pintarVistas(); }
function enPaso(fn) {
S.paso = new Map();
try { return fn(); } finally {
const vp = x => (x ? '=' + x.valor : ''), ch = [...S.paso].filter(([k, p]) => vp(p) !== vp(S.pend.get(k))); S.paso = null;
if (ch.length) { S.deshacer.push(new Map(ch)); if (S.deshacer.length > 50) S.deshacer.shift(); S.rehacer = []; }
}
}
function deshacerPaso(de, a) {
if (S.guardando) return;
const m = S[de].pop(); if (!m) { aviso(de === 'deshacer' ? 'No hay cambios sin guardar para deshacer.' : 'No hay nada para rehacer.', 'info'); return; }
const inv = new Map();
m.forEach((p, k) => { inv.set(k, S.pend.get(k) || null); S.marcas.delete(k); if (p && S.porDane.has(p.dane)) S.pend.set(k, p); else S.pend.delete(k); });
S[a].push(inv); refrescarTodo();
}
function ponerVarios(lista, verbo) {
if (S.guardando) { aviso('Espere a que termine de guardar.', 'info'); return; }
let ok = 0; const malos = [], cuantas = n => `${verbo} ${n} ${n === 1 ? 'celda' : 'celdas'}`;
enPaso(() => lista.forEach(({ r, c, v }) => { const row = S.view[r], col = S.vcols[c], n = normalizarValor(col, v);
if (n.e) malos.push(`${row.sede || row.dane_sede} · ${col.titulo}: ${n.e}`); else { const a = efectivo(row, col); if (String(vacio(a) ? '' : a) !== String(vacio(n.v) ? '' : n.v)) ok++; fijarPend(row, col, n.v); } }));
refrescarTodo();
if (malos.length) aviso(`${cuantas(ok)}. ${malos.length === 1 ? 'Una celda no se pudo' : malos.length + ' celdas no se pudieron'} cambiar. ${malos.slice(0, 2).join(' | ')}`, ok ? 'info' : 'error');
else if (ok) aviso(`${cuantas(ok)}. Revise y pulse Guardar.`, 'ok');
else aviso('Esas celdas ya tenían ese valor: no hubo cambios.', 'info');
}
function llenar(ori, nOri, desde, hasta, c0, c1) {
const l = [];
for (let r = desde; r <= hasta; r++) for (let c = c0; c <= c1; c++) if (S.vcols[c].editable) l.push({ r, c, v: efectivo(S.view[ori + (r - desde) % nOri], S.vcols[c]) });
if (l.length) ponerVarios(l, 'Se copió el valor en'); else avisarBloqueo(S.vcols[c0]);
}
function copiarAbajo(boton) {
if (!S.view.length) return;
const q = rect();
if (q.b > q.a) llenar(q.a, 1, q.a + 1, q.b, q.c0, q.c1);
else if (boton) { if (q.a + 1 < S.view.length) { llenar(q.a, 1, q.a + 1, q.a + 1, q.c0, q.c1); activar(q.a + 1, q.c0, true); } }
else if (q.a > 0) llenar(q.a - 1, 1, q.a, q.a, q.c0, q.c1);
}
function vaciarBloque() {
const q = rect(), l = []; for (let r = q.a; r <= q.b; r++) for (let c = q.c0; c <= q.c1; c++) if (S.vcols[c].editable) l.push({ r, c, v: '' });
if (l.length) ponerVarios(l, 'Contenido borrado en'); else avisarBloqueo(S.vcols[q.c0]);
}
function textoBloque() {
if (!S.view.length) return null; const q = rect(), f = [];
for (let r = q.a; r <= q.b; r++) { const l = []; for (let c = q.c0; c <= q.c1; c++) { const t = textoCelda(r, c, true) || ''; l.push(/[\t\n"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t); } f.push(l.join('\t')); }
return f.join('\n');
}
function resumenBloque() {
const q = rect(), f = S.view.slice(q.a, q.b + 1), nf = f.length, nc = q.c1 - q.c0 + 1, num = x => x.toLocaleString('es-CO');
const suma = col => { const v = new Set();
return f.reduce((a, r) => { if (col.clave.startsWith('rec_mun_')) { if (v.has(r.municipio)) return a; v.add(r.municipio); } return a + (Number(efectivo(r, col)) || 0); }, 0); }, m = colT('matricula');
let t = `<b>${num(nf * nc)} celdas</b> · ${num(nf)} ${nf === 1 ? 'sede' : 'sedes'}`; if (m) t += ` · Matrícula: <b>${num(suma(m))}</b>`;
S.vcols.slice(q.c0, q.c1 + 1).filter(c => c.tipo === 'dinero').forEach(c => { t += ` · ${h(c.titulo)}: <b>${h(texto(c, suma(c)))}</b>`; });
return t;
}
function irCelda(dane, clave, editar) {
const r = S.view.findIndex(x => String(x.dane_sede) === dane); let c = S.vcols.findIndex(x => x.clave === clave);
if (r < 0) { aviso('Esa sede no está en la vista actual: quite los filtros para verla.', 'info'); return; }
if (c < 0) { cambiarVista('todas'); c = S.vcols.findIndex(x => x.clave === clave); if (c < 0) return; }
activar(r, c, true); S.dom.grid.focus({ preventScroll: true }); if (editar) iniciarEdicion(r, c, null);
}
function liHist(x, conCol) {
const v = k => (vacio(k) ? '<i>(vacío)</i>' : h(k));
return `<li><div class="plan-hist-f"><time datetime="${h(x.fecha)}">${h(fechaHora(x.fecha))}</time><span class="plan-orig">${h(ORIGENES[x.origen] || x.origen || '')}</span></div>
      <div class="plan-hist-q">${h(x.nombre || '')}${x.usuario ? ` <span>(${h(x.usuario)})</span>` : ''}${x.rol ? ` · <span>${h(x.rol)}</span>` : ''}</div>
      ${conCol || x.columna === '*' ? `<div class="plan-hist-c">${h(x.columna === 'rec_tiene_intervencion' ? PLAN_TIT_INTERV : x.titulo || x.columna)}</div>` : ''}
      <div class="plan-hist-v"><span class="antes">${v(x.valor_anterior)}</span> <span aria-label="cambió a">→</span> <span class="desp">${v(x.valor_nuevo)}</span></div></li>`;
}
const FICHA = [
['Daño', ['nivel_afectacion', 'rec_nivel_actual', 'modalidad_actual', 'plan_accion', 'clasificacion_atencion']],
['Autorización', ['autorizado']],
['Estado de la Secretaría', ['x_estado_final', 'x_sec_estado', 'x_sec_f_planeacion', 'x_sec_f_contratacion', 'x_sec_f_ejecucion', 'x_sec_f_terminacion']],
['Obra', ['rec_tiene_intervencion', 'rec_quien_interviene', 'rec_estado_obra', 'rec_valor_obra', 'rec_fecha_planeacion', 'rec_fecha_contratacion', 'rec_fecha_ejecucion', 'rec_fecha_terminacion', 'rec_terminacion_estimada', 'rec_fecha_respuesta', 'rec_acuerdo', 'rec_observacion'], 'La alcaldía no ha reportado obra.'],
['Donantes y aportes', ['rec_nombre_quien', 'rec_aportes'], 'No hay aportes reportados.'],
['Rector', ['rector_nombre', 'rector_celular', 'rector_correo']]];
function abrirFicha() {
if (!S.view.length) return;
S.lado = { tipo: 'ficha' }; const d = S.dom.lado; d.hidden = false; d.innerHTML = ''; d.setAttribute('aria-label', 'Ficha de la sede');
S.dom.raiz.classList.add('con-lado'); pintarFicha(); fijasConLado(); (enCel() ? d.querySelector('[data-k=x]') || d : S.dom.grid).focus({ preventScroll: true });
}
function pintarFicha() {
const d = S.dom.lado, row = S.view[S.act.r]; if (!row) { d.innerHTML = '<p class="plan-lado-cu">Sin sede para mostrar.</p>'; return; }
const dane = String(row.dane_sede), sn = senales(row), cu = d.querySelector('.plan-lado-cu'), misma = S.lado.dane === dane, y = misma && cu ? cu.scrollTop : 0;
const foco = d.contains(document.activeElement) ? document.activeElement.dataset.k : ''; S.lado.dane = dane;
const sec = FICHA.map(([t, ks, nada]) => {
let cs = ks.map(colT).filter(Boolean); if (!cs.length) return '';
if (nada) cs = cs.filter(c => !vacio(efectivo(row, c)));
return `<section class="plan-fd"><h4>${t}</h4>${cs.length ? '<dl>' + cs.map(c => `<div><dt>${h(c.titulo)}</dt><dd><span>${contenidoCelda(c, efectivo(row, c), sn[c.clave]) || '<i>(vacío)</i>'}</span>${c.editable ? ` <button type="button" class="plan-btn plan-btn-mini" data-k="e:${c.clave}" aria-label="Cambiar ${h(c.titulo)}">Cambiar</button>` : ''}${sn[c.clave] && sn[c.clave].t === 'ojo' ? `<span class="plan-fd-n">${h(sn[c.clave].m)}</span>` : ''}</dd></div>`).join('') + '</dl>' : `<p>${nada}</p>`}</section>`;
}).join('');
const hi = S.hist.get(dane);
const hh = !hi ? '<p role="status">Cargando el historial…</p>' : hi.error ? `<p class="plan-rev-err">${h(hi.error)}</p>` : hi.length ? `<ol class="plan-hist">${hi.slice(0, 8).map(x => liHist(x, true)).join('')}</ol>${hi.length > 8 ? '<button type="button" class="plan-btn plan-btn-mini" data-k="h">Ver todo el historial</button>' : ''}` : '<p>Sin cambios registrados.</p>';
d.innerHTML = `<div class="plan-lado-cab"><div><h3>${h(row.sede || dane)}</h3><p>${h([row.municipio, row.institucion].filter(Boolean).join(' · '))}<br><span>DANE ${h(dane)}${vacio(row.matricula) ? '' : ' · ' + h(row.matricula) + ' estudiantes'}</span></p></div>
      <button type="button" class="plan-btn plan-btn-mini" data-k="x" aria-label="Cerrar la ficha">Cerrar</button></div>
      <div class="plan-lado-acc"><button type="button" class="plan-btn plan-btn-mini" data-k="a"${S.act.r ? '' : ' disabled'}>Anterior</button> <button type="button" class="plan-btn plan-btn-mini" data-k="s"${S.act.r < S.view.length - 1 ? '' : ' disabled'}>Siguiente</button></div>
      <div class="plan-lado-cu">${sec}<section class="plan-fd"><h4>Historial</h4>${hh}</section></div>`;
d.querySelector('.plan-lado-cu').scrollTop = y;
d.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { const [q, cl] = b.dataset.k.split(':');
if (q === 'x') cerrarHistorial(); else if (q === 'a') mover(-1, 0); else if (q === 's') mover(1, 0); else if (q === 'h') abrirHistorial(S.act.r, S.act.c, true); else { if (enCel()) { cerrarHistorial(); S.dom.caja.scrollIntoView({ block: 'center', behavior: 'instant' }); } irCelda(dane, cl, true); } }; });
if (foco) { const b = d.querySelector(`[data-k="${foco}"]`); if (b) b.focus({ preventScroll: true }); }
if (!hi) { clearTimeout(S.tHist); const miS = S; S.tHist = setTimeout(async () => {
if (S !== miS || !S.lado || S.lado.dane !== dane) return; let r;
try { r = await backend('historialPlan', { token: token(), dane_sede: dane }); } catch (e) { r = { ok: false, error: (e && e.message) || '' }; }
if (S !== miS) return; S.hist.set(dane, r && r.ok !== false ? r.cambios || [] : { error: (r && r.error) || 'No se pudo cargar el historial.' });
if (S.lado && S.lado.tipo === 'ficha' && S.lado.dane === dane) pintarFicha();
}, 500); }
}
function entrarPC() {
S.pc = true; document.body.classList.add('plan-pc'); S.dom.raiz.classList.add('plan-root-pc');
S.dom.bPC.textContent = 'Salir de pantalla completa'; S.dom.bPC.setAttribute('aria-pressed', 'true');
document.addEventListener('keydown', escPC);
clearInterval(relojPC); relojPC = setInterval(() => { if (!S || !S.dom.raiz || !S.dom.raiz.isConnected || !S.dom.raiz.offsetParent && getComputedStyle(S.dom.raiz).position !== 'fixed') salirPC(); }, 1000);
setTimeout(() => { if (S.dom.grid) { S.hh = S.dom.enc.offsetHeight; pintarFilas(true); } }, 0);
}
function salirPC() {
document.body.classList.remove('plan-pc'); document.removeEventListener('keydown', escPC); clearInterval(relojPC);
if (S) { S.pc = false; if (S.dom.raiz) { S.dom.raiz.classList.remove('plan-root-pc'); S.dom.bPC.textContent = 'Pantalla completa'; S.dom.bPC.setAttribute('aria-pressed', 'false'); } }
}
function escPC(e) {
if (e.key !== 'Escape' || e.defaultPrevented) return;
if (S && (S.ed || S.menu)) return;
const dlg = document.getElementById('dlg'); if (dlg && !dlg.classList.contains('oculto')) return;
if (S && S.lado) { cerrarHistorial(); return; }
salirPC();
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(archivos) {
const u8 = new TextEncoder(), ahora = new Date();
const hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
const fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
const locales = [], central = []; let off = 0;
archivos.forEach(a => {
const nom = u8.encode(a.nombre), datos = u8.encode(a.texto), crc = crc32(datos), n = datos.length;
const l = new DataView(new ArrayBuffer(30));
l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(10, hora, true); l.setUint16(12, fecha, true);
l.setUint32(14, crc, true); l.setUint32(18, n, true); l.setUint32(22, n, true); l.setUint16(26, nom.length, true);
locales.push(new Uint8Array(l.buffer), nom, datos);
const c = new DataView(new ArrayBuffer(46));
c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, hora, true); c.setUint16(14, fecha, true);
c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nom.length, true); c.setUint32(42, off, true);
central.push(new Uint8Array(c.buffer), nom); off += 30 + nom.length + n;
});
const tc = central.reduce((s, p) => s + p.length, 0), fin = new DataView(new ArrayBuffer(22));
fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true); fin.setUint32(12, tc, true); fin.setUint32(16, off, true);
return new Blob(locales.concat(central, [new Uint8Array(fin.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xe = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const refCol = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const celdaTx = (ref, t, est) => (vacio(t) ? '' : `<c r="${ref}" t="inlineStr"${est ? ` s="${est}"` : ''}><is><t xml:space="preserve">${xe(t)}</t></is></c>`);
function exportarXlsx(btn) {
if (!S.cargado || !S.view.length) { aviso('No hay sedes para exportar con los filtros actuales.', 'error'); return; }
const fin = ocuparBtn(btn, 'Preparando…');
setTimeout(() => {
try {
const v = S.tcols, filas = S.view, nc = v.length, colores = ['gris', 'azul', 'verde', 'ambar'];
let sd = '<row r="1" ht="32" customHeight="1">' + v.map((c, i) => celdaTx(refCol(i) + '1', c.titulo, 1 + Math.max(0, colores.indexOf(colorDe(c.grupo))))).join('') + '</row>';
filas.forEach((row, j) => {
const rn = j + 2; sd += `<row r="${rn}">`;
v.forEach((c, i) => {
const val = efectivo(row, c), ref = refCol(i) + rn; if (vacio(val)) return;
const numerico = (c.tipo === 'numero' || c.tipo === 'dinero') && isFinite(Number(val)) && c.clave !== 'dane_sede';
sd += numerico ? `<c r="${ref}"${c.tipo === 'dinero' ? ' s="5"' : ''}><v>${Number(val)}</v></c>` : celdaTx(ref, val);
});
sd += '</row>';
});
const anchos = v.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(8, Math.round(S.anchos[c.clave] / 6.5))}" customWidth="1"/>`).join('');
const hoja1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${refCol(nc - 1)}${filas.length + 1}"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="${Math.min(2, nc)}" ySplit="1" topLeftCell="${refCol(Math.min(2, nc))}2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${anchos}</cols><sheetData>${sd}</sheetData><autoFilter ref="A1:${refCol(nc - 1)}${filas.length + 1}"/></worksheet>`;
const pend = S.pend.size, desc = descripcionFiltros().map(x => x.t).join(' · ') || 'Sin filtros';
const crit = [['Documento', 'Tabla del plan de reconstrucción de sedes'], ['Exportado el', new Date().toLocaleString('es-CO')], ['Datos del servidor', S.generado ? fechaHora(S.generado) : ''],
['Universo', S.universo], ['Sedes exportadas', `${filas.length} de ${S.rows.length}`], ['Filtros y búsqueda', desc],
['Orden', S.orden ? `${(v.find(c => c.clave === S.orden.clave) || {}).titulo} (${S.orden.dir === 'asc' ? 'ascendente' : 'descendente'})` : 'El de la tabla'],
['Cambios sin guardar incluidos', String(pend)], ['Nota', 'Los valores monetarios y numéricos van como números; fechas y códigos DANE, como texto.']];
const hoja2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="90" customWidth="1"/></cols><sheetData>${crit.map((f, i) => `<row r="${i + 1}">${celdaTx('A' + (i + 1), f[0], 6)}${celdaTx('B' + (i + 1), f[1])}</row>`).join('')}</sheetData></worksheet>`;
const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${FILLS_XLSX.map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${[2, 3, 4, 5].map(f => `<xf numFmtId="0" fontId="1" fillId="${f}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
const blob = zipStore([
{ nombre: '[Content_Types].xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
{ nombre: '_rels/.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNs}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
{ nombre: 'xl/workbook.xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${relNs}"><sheets><sheet name="Plan" sheetId="1" r:id="rId1"/><sheet name="Criterio" sheetId="2" r:id="rId2"/></sheets></workbook>` },
{ nombre: 'xl/_rels/workbook.xml.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNs}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relNs}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${relNs}/styles" Target="styles.xml"/></Relationships>` },
{ nombre: 'xl/styles.xml', texto: estilos }, { nombre: 'xl/worksheets/sheet1.xml', texto: hoja1 }, { nombre: 'xl/worksheets/sheet2.xml', texto: hoja2 },
]);
const url = URL.createObjectURL(blob), a = document.createElement('a');
a.href = url; a.download = `plan_reconstruccion_${hoyISO()}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 2000);
aviso(`Se exportaron ${filas.length} sedes${pend ? ` (incluye ${pend} cambios sin guardar)` : ''}. La hoja «Criterio» dice qué filtros se aplicaron.`, 'ok');
} catch (e) { aviso('No se pudo armar el archivo de Excel: ' + ((e && e.message) || e), 'error'); }
finally { fin(); }
}, 30);
}
async function exportarTablero(btn) {
if (S.pend.size) { aviso('Tiene cambios sin guardar. Guárdelos o deséchelos antes de exportar: este archivo sale con lo guardado.', 'error'); return; }
const fin = ocuparBtn(btn, 'Preparando…');
try {
const r = await backend('hojaTablero', { token: token() });
if (!r || !r.ok) { aviso((r && r.error) || 'No se pudo preparar el archivo.', 'error'); return; }
const nc = r.columnas.length, ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships', xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const cab = ['LAS 975 SEDES: PRIORIZACIÓN, LOTE 1, ATENDIDAS Y NO INCLUIDAS', 'Exportada de la aplicación de reconstrucción de sedes. Los cambios se hacen en la aplicación.',
'Fecha de corte: ' + fechaHora(r.generado), 'Universo: sedes oficiales, activas y con matrícula de los 26 municipios no certificados de Caldas (sin Manizales)'];
let sd = cab.map((t, i) => `<row r="${i + 1}">${celdaTx('A' + (i + 1), t, i ? 0 : 1)}</row>`).join('') + `<row r="5" ht="48" customHeight="1">${r.columnas.map((t, i) => celdaTx(refCol(i) + '5', t, 2)).join('')}</row>`;
r.filas.forEach((f, j) => {
const n = j + 6;
sd += `<row r="${n}">${f.map((v, i) => (r.numericas[i] && v !== '' && isFinite(Number(v)) ? `<c r="${refCol(i) + n}"${r.columnas[i].startsWith('Código') ? ' s="3"' : ''}><v>${Number(v)}</v></c>` : celdaTx(refCol(i) + n, v))).join('')}</row>`;
});
const anchos = r.columnas.map((t, i) => `<col min="${i + 1}" max="${i + 1}" width="${r.numericas[i] ? 16 : 26}" customWidth="1"/>`).join(''), tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const blob = zipStore([
{ nombre: '[Content_Types].xml', texto: `${xml}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}styles+xml"/></Types>` },
{ nombre: '_rels/.rels', texto: `${xml}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
{ nombre: 'xl/workbook.xml', texto: `${xml}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${xe(r.hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
{ nombre: 'xl/_rels/workbook.xml.rels', texto: `${xml}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>` },
{ nombre: 'xl/styles.xml', texto: `${xml}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF12392B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
{ nombre: 'xl/worksheets/sheet1.xml', texto: `${xml}<worksheet xmlns="${ns}spreadsheetml/2006/main"><dimension ref="A1:${refCol(nc - 1)}${r.filas.length + 5}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos}</cols><sheetData>${sd}</sheetData><autoFilter ref="A5:${refCol(nc - 1)}${r.filas.length + 5}"/></worksheet>` },
]);
const url = URL.createObjectURL(blob), a = document.createElement('a');
a.href = url; a.download = `las_975_sedes_tablero_${hoyISO()}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 2000);
aviso(`Se exportó la hoja «${r.hoja}» con ${r.filas.length} sedes. No lleva nombre, celular ni correo de los rectores.`, 'ok');
} catch (e) { aviso('No se pudo preparar el archivo: ' + ((e && e.message) || e), 'error'); }
finally { fin(); }
}
function libroSimple(nombre, hoja, enc, filas, anchos) {
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', fin = refCol(enc.length - 1);
const fila = (f, n, e) => `<row r="${n}">${f.map((v, i) => celdaTx(refCol(i) + n, v, e)).join('')}</row>`;
const blob = zipStore([
{ nombre: '[Content_Types].xml', texto: `${X}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/></Types>` },
{ nombre: '_rels/.rels', texto: `${X}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
{ nombre: 'xl/workbook.xml', texto: `${X}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${xe(hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
{ nombre: 'xl/_rels/workbook.xml.rels', texto: `${X}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>` },
{ nombre: 'xl/styles.xml', texto: `${X}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E6B45"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>` },
{ nombre: 'xl/worksheets/sheet1.xml', texto: `${X}<worksheet xmlns="${ns}spreadsheetml/2006/main"><dimension ref="A1:${fin}${filas.length + 1}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${fila(enc, 1, 1)}${filas.map((f, i) => fila(f, i + 2)).join('')}</sheetData><autoFilter ref="A1:${fin}${filas.length + 1}"/></worksheet>` }
]);
const url = URL.createObjectURL(blob), a = document.createElement('a');
a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
return blob;
}
return { pintar, hayCambios, libroSimple, salirPC: () => { if (S) salirPC(); else document.body.classList.remove('plan-pc'); }, _estado: () => S };
})();
function pintarPlan(contenedor) { planModulo.pintar(contenedor); }
function planHayCambios() { return planModulo.hayCambios(); }
function planSalirPantallaCompleta() { planModulo.salirPC(); }
function planLibroSimple(...a) { return planModulo.libroSimple(...a); }
;
(function(){
const VER = (() => { const s = document.currentScript, m = s && /[?&]v=([^&]+)/.exec(s.src); return m ? m[1] : ''; })();
const PENDIENTES = new Map(), VIVAS = new Set();
let promesa = null;
function cargarChart(){
if (window.Chart) return Promise.resolve(window.Chart);
if (!promesa) promesa = new Promise((ok, mal) => {
const s = document.createElement('script');
s.src = 'vendor/chartjs/chart.umd.js' + (VER ? '?v=' + VER : '');
s.onload = () => (window.Chart ? ok(window.Chart) : mal(new Error('Chart.js no quedó cargado')));
s.onerror = () => { promesa = null; s.remove(); mal(new Error('No se pudo cargar Chart.js')); };
document.head.appendChild(s);
});
return promesa;
}
const escG = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const numG = v => (typeof formatNum === 'function' ? formatNum(v, 0) : String(v));
const quieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function tablaHtml(cfg){
const cab = [cfg.cabecera || ''].concat(cfg.series.map(s => s.nombre));
const filas = cfg.filasTabla || cfg.etiquetas.map((e, i) => [e].concat(cfg.series.map(s => s.valores[i] || 0)));
return `<table class="graf-tabla"><caption>${escG(cfg.titulo)}</caption><thead><tr>${cab.map(c => `<th scope="col">${escG(c)}</th>`).join('')}</tr></thead><tbody>` +
filas.map(f => `<tr>${f.map((c, i) => (i ? `<td>${escG(typeof c === 'number' ? numG(c) : c)}</td>` : `<th scope="row">${escG(c)}</th>`)).join('')}</tr>`).join('') + '</tbody></table>';
}
function resumen(cfg){
const u = cfg.unidad || ['', ''];
return cfg.series.map(s => { const t = s.valores.reduce((a, v) => a + (Number(v) || 0), 0); return `${s.nombre}: ${numG(t)}${u[0] ? ' ' + (t === 1 ? u[0] : u[1]) : ''}`; }).join('; ');
}
window.graficaHtml = function(id, cfg){
PENDIENTES.set(id, cfg);
const desc = `${cfg.descripcion || cfg.titulo}. ${resumen(cfg)}. Los datos completos están en la tabla que sigue.`;
return `<div class="graf" data-graf="${escG(id)}"><div class="graf-lienzo" style="height:${cfg.alto || 230}px"><canvas role="img" aria-label="${escG(desc)}"></canvas></div>` +
`<p class="graf-aviso" hidden>No se pudo cargar la gráfica; los datos están en la tabla.</p>` +
`<details class="graf-datos"><summary>Ver los datos en tabla</summary><div class="graf-tabla-caja" tabindex="0" role="region" aria-label="${escG(cfg.titulo)}, tabla">${tablaHtml(cfg)}</div></details></div>`;
};
window.graficaDibujar = async function(raiz){
VIVAS.forEach(g => { if (!g.canvas || !g.canvas.isConnected){ g.destroy(); VIVAS.delete(g); } });
const cajas = Array.from((raiz || document).querySelectorAll('.graf[data-graf]')).filter(c => PENDIENTES.has(c.dataset.graf) && !c.dataset.listo);
if (!cajas.length) return;
let Chart;
try { Chart = await cargarChart(); } catch (err) {
cajas.forEach(c => { c.querySelector('.graf-lienzo').hidden = true; c.querySelector('.graf-aviso').hidden = false; c.querySelector('.graf-datos').open = true; });
return;
}
cajas.forEach(c => {
const cfg = PENDIENTES.get(c.dataset.graf), lienzo = c.querySelector('canvas');
if (!cfg || !lienzo || !lienzo.isConnected) return;
c.dataset.listo = '1';
const css = getComputedStyle(c), v = (n, d) => (css.getPropertyValue(n).trim() || d);
const tx = v('--graf-tx', '#56635C'), linea = v('--graf-linea', '#E3E8E5'), fuente = { family: css.fontFamily, size: 12 };
const u = cfg.unidad || ['', ''];
VIVAS.add(new Chart(lienzo, {
type: 'bar',
data: { labels: cfg.etiquetas, datasets: cfg.series.map(s => ({ label: s.nombre, data: s.valores, backgroundColor: v(s.color, '#1F78B4'), borderRadius: 3, maxBarThickness: 18 })) },
options: {
responsive: true, maintainAspectRatio: false, animation: quieto() ? false : { duration: 450 },
interaction: { mode: 'index', intersect: false },
plugins: {
legend: { display: false },
tooltip: { titleFont: Object.assign({ weight: 'bold' }, fuente), bodyFont: fuente, filter: i => i.raw > 0,
callbacks: { label: i => ` ${i.dataset.label}: ${numG(i.raw)}${u[0] ? ' ' + (i.raw === 1 ? u[0] : u[1]) : ''}` } }
},
scales: {
x: { ticks: { color: tx, font: fuente, maxRotation: 0, autoSkip: true, autoSkipPadding: 8 }, grid: { display: false }, border: { color: linea } },
y: { beginAtZero: true, ticks: { color: tx, font: fuente, precision: 0, maxTicksLimit: 6 }, grid: { color: linea }, border: { display: false } }
}
}
}));
});
};
})();
;
let tab3dEscena = null;
const TAB3D_MURO = ['Terminada', 'Ejecución', 'Contratación', 'Planeación', 'Sin estado', 'Sin intervención', 'Sin respuesta'];
const tab3dClaseEstado = k => (TAB3D_ESTADOS.find(e => e.k === k) || { c: 'azu' }).c;
function tab3dEscenaPoner(){
const caja = tab3dQ('hero-fondo'); if (!caja || typeof ingEscena3D !== 'function') return;
const quieta = tab3dQuieto(), E = { meta: null, pos: .4, p: 0, soltar: null };
const guia = dt => {
const meta = E.meta == null ? .4 : E.meta;
E.pos = quieta ? meta : E.pos + (meta - E.pos) * (1 - Math.exp(-dt * 1.1));
const cambia = quieta || Math.abs(meta - E.pos) > .004; if (!cambia) E.pos = meta;
return { t: E.pos, luces: 9, am: .62 + .38 * E.p, caida: 0, limpia: 0, grua: E.p < 1 ? 1 : 0, sismo: 0, az: .22, el: .17, dist: 33, cambia: cambia || E.ult !== E.pos && (E.ult = E.pos, true) };
};
const esc3 = ingEscena3D(caja, { quieta, guia, centroX: w => (w < 820 ? .5 : .7), subir: w => (w < 500 ? .13 : w < 860 ? .24 : .2) });
E.encuadrar = esc3.encuadrar; E.soltar = esc3.destruir; tab3dEscena = E;
}
function tab3dEscenaAvance(g){
const p = g.si ? g.term / g.si : 0, tx = tab3dQ('hero-nota');
if (tx) tx.textContent = g.si ? `La escuela se arma con el avance: ${tab3dEnt(g.term)} de ${tab3dEnt(g.si)} sedes con obra ya están terminadas (${tab3dPct(g.term, g.si)} %).` : 'Todavía no hay sedes con obra en esta vista.';
if (!tab3dEscena) return;
tab3dEscena.p = p; tab3dEscena.meta = p >= 1 ? 9 : 1.5 + p * 4.9;
if (tab3dQuieto()) tab3dEscena.encuadrar();
}
function tab3dEscenaQuitar(){ if (tab3dEscena){ tab3dEscena.soltar(); tab3dEscena = null; } }
function tab3dMuro(g, filas, aggs){
const por = {}; TAB3D_MURO.forEach(k => { por[k] = []; });
filas.forEach(f => (por[f._est] || (por[f._est] = [])).push(`${f.sede || ''} · ${tab3dNombreMuni(f.municipio)} · ${f._est}`));
aggs.forEach(a => Object.keys(a.estados || {}).forEach(k => { for (let i = 0; i < a.estados[k]; i++) (por[k] || (por[k] = [])).push(`${tab3dNombreMuni(a.municipio)} · ${k}`); }));
let n = 0; const total = Math.max(1, g.n);
const bloques = Object.keys(por).map(k => por[k].map(t => `<i class="tab3d-c-${tab3dClaseEstado(k)}" style="--d:${Math.round(900 * n++ / total)}ms" data-tip="${esc(t)}"></i>`).join('')).join('');
return `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-muro"><h3 class="tab3d-h3" id="tab3d-g-muro">Cada bloque es una sede</h3>
      <p class="tab3d-mapa-s">${tab3dEnt(g.n)} sedes. Las terminadas hacen la base del muro.</p>
      ${g.n ? `<div class="tab3d-muro${g.n < 60 ? ' xl' : g.n < 420 ? ' l' : ''}" aria-hidden="true">${bloques}</div><ul class="tab3d-leyenda">${TAB3D_MURO.filter(k => por[k].length).map(k => `<li><i class="tab3d-c-${tab3dClaseEstado(k)}"></i>${esc(k)} <b>${tab3dEnt(por[k].length)}</b></li>`).join('')}</ul>` : '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}</article>`;
}
function tab3dFlujo(g){
const e = k => g.estados[k] || 0, filas = [['Sedes', g.n], ['Con obra', g.si], ['Sin intervención', g.no], ['Sin respuesta', g.snr], ...['Planeación', 'Contratación', 'Ejecución', 'Terminada'].map(k => [k, e(k)])];
return `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-flujo"><h3 class="tab3d-h3" id="tab3d-g-flujo">En qué va cada sede</h3>
      <p class="tab3d-mapa-s">De todas las sedes a la etapa de su obra. El grosor es el número de sedes.</p>
      ${g.n ? '<div class="tab3d-flujo" id="tab3d-flujo" aria-hidden="true"></div>' : '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}${tab3dTablaSr('En qué va cada sede', ['Grupo', 'Sedes'], filas)}</article>`;
}
function tab3dFlujoDibujar(g, animar){
const caja = tab3dQ('flujo'); if (!caja || !g || !g.n) return;
const W = Math.max(250, caja.clientWidth), H = W < 420 ? 330 : 360, an = W < 420 ? 10 : 16, margen = 106, GAP = 38, e = k => g.estados[k] || 0;
const x = [0, (W - margen - an) * .46, W - margen - an];
const cols = [[{ k: 'Sedes', v: g.n, c: 'ter', col: 'var(--t3d-acc)' }],
[{ k: 'Con obra', v: g.si, col: 'var(--t3d-acc)' }, { k: 'Sin intervención', v: g.no, col: 'var(--t3d-sin)' }, { k: 'Sin respuesta', v: g.snr, col: 'var(--t3d-snr)' }],
['Planeación', 'Contratación', 'Ejecución', 'Terminada', 'Sin estado'].map(k => ({ k, v: e(k), col: `var(--t3d-${k === 'Sin estado' ? 'azu' : tab3dClaseEstado(k)})` }))].map(c => c.filter(o => o.v > 0));
const esc1 = Math.min(...cols.filter(c => c.length).map(c => (H - 8 - GAP * (c.length - 1)) / c.reduce((a, o) => a + o.v, 0)));
cols.forEach((c, i) => { const alto = c.reduce((a, o) => a + o.v * esc1, 0) + GAP * (c.length - 1); let y = i ? (H - alto) / 2 : (H - alto) / 2; c.forEach(o => { o.x = x[i]; o.y = y; o.h = Math.max(2, o.v * esc1); o.sale = y; y += o.v * esc1 + GAP; }); });
const cintas = [], une = (a, b) => { const h = b.v * esc1, y0 = a.sale + h / 2, y1 = b.y + h / 2, x0 = a.x + an, x1 = b.x, m = (x0 + x1) / 2; a.sale += h; cintas.push({ d: `M${x0} ${y0.toFixed(1)}C${m} ${y0.toFixed(1)} ${m} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}`, h: Math.max(1.5, h), b, t: `${b.k}: ${tab3dEnt(b.v)} sedes` }); };
cols[1].forEach(b => une(cols[0][0], b)); const obra = cols[1].find(o => o.k === 'Con obra'); if (obra) cols[2].forEach(b => une(obra, b));
const quieto = tab3dQuieto();
caja.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="${animar && !quieto ? 'anima' : ''}">
      ${cintas.map((c, i) => `<path class="tab3d-cinta" pathLength="1" style="--i:${i}" d="${c.d}" fill="none" stroke="${c.b.col}" stroke-width="${c.h.toFixed(1)}" data-tip="${esc(c.t)}"/>`).join('')}
      ${quieto ? '' : cintas.filter(c => c.b.k !== 'Sin intervención' && c.b.k !== 'Sin respuesta').map((c, i) => [0, 1].map(j => `<rect class="tab3d-viajero" x="-5" y="-3.5" width="10" height="7" rx="1.5"><animateMotion dur="${4.2 + i * .35}s" begin="-${(j * 2.1 + i * .3 + .1).toFixed(1)}s" repeatCount="indefinite" path="${c.d}"/></rect>`).join('')).join('')}
      ${cols.flat().map(o => `<rect x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" width="${an}" height="${o.h.toFixed(1)}" rx="3" fill="${o.col}"/><text x="${(o.x + an + 8).toFixed(1)}" y="${(Math.min(H - 20, Math.max(16, o.y + o.h / 2 - 1))).toFixed(1)}"><tspan class="n">${tab3dEnt(o.v)}</tspan><tspan x="${(o.x + an + 8).toFixed(1)}" dy="16">${esc(o.k)}</tspan></text>`).join('')}</svg>`;
}
;
const TAB3D_REFRESCO_MS = 60 * 1000;
const TAB3D_CLAVE_TEMA = 'rs_tablero_tema';
const TAB3D_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const TAB3D_ESTADOS = [
{ k: 'Planeación', c: 'pla' }, { k: 'Contratación', c: 'con' }, { k: 'Ejecución', c: 'eje' }, { k: 'Terminada', c: 'ter' },
{ k: 'Sin intervención', c: 'sin' }, { k: 'Sin respuesta', c: 'snr' } ];
const TAB3D_ETAPAS = {
sin_empezar: { t: 'Sin empezar', o: '#EC7A93', l: '#E0587A' }, respondiendo: { t: 'Respondiendo', o: '#F5B84A', l: '#EDA21B' },
falta_cargar: { t: 'Falta firmar y cargar', o: '#3FD0C0', l: '#1FA899' }, cargada: { t: 'Certificado cargado', o: '#3FBF7F', l: '#1E9B5B' },
desactualizada: { t: 'Cargado y desactualizado', o: '#F28A4B', l: '#EA580C' } };
const TAB3D_LADRILLO = { Terminada: '#35C97C', 'Ejecución': '#8C84FF', 'Contratación': '#3FA9F0', 'Planeación': '#FFB31F', 'Sin estado': '#5B9BE0', 'Sin intervención': '#CDD3C8', 'Sin respuesta': '#8FA096' };
const TAB3D_FILTROS = [
{ k: 'municipio', t: 'Municipio', v: f => f.municipio },
{ k: 'nivel', t: 'Nivel de afectación', v: f => f.nivel },
{ k: 'plan', t: 'Plan de acción', v: f => f.plan_accion },
{ k: 'estado', t: 'Estado de la obra', v: f => f._est },
{ k: 'zona', t: 'Zona', v: f => f.zona } ];
const TAB3D_FOCOS = {
interv: { t: 'con obra', lista: f => f._si },
valor: { t: 'con valor reportado', lista: f => f._val > 0 },
term: { t: 'terminadas', lista: f => f._est === 'Terminada' },
porat: { t: 'sin obra reportada (nivel 1 a 4)', lista: f => f._niv >= 1 && f._niv <= 4 && !f._si },
c2: { t: 'ya respondidas en el corte 2', lista: f => !!f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2' } };
const TAB3D_ORDEN_FOCOS = ['interv', 'term', 'porat', 'valor', 'c2'];
let tab3dPublico = false;
function tab3dModoPublico(on){ tab3dPublico = !!on; }
const tab3dFiltrosVer = () => tab3dPublico ? TAB3D_FILTROS.filter(d => ['municipio', 'nivel', 'estado'].includes(d.k)) : TAB3D_FILTROS;
const tab3dFocosVer = () => tab3dPublico ? TAB3D_ORDEN_FOCOS.filter(k => k !== 'valor') : TAB3D_ORDEN_FOCOS;
let tab3dRaiz = null, tab3dCont = null, tab3dFilas = [], tab3dMunis = [], tab3dMeta = {}, tab3dFirma = '';
let tab3dMapa = null, tab3dDatosMapa = null, tab3dCargandoMapa = null, tab3dSinMapa = false;
let tab3dSel = {}, tab3dAbiertos = new Set(), tab3dMunisTodos = false, tab3dListaVer = false;
let tab3dUlt = 0, tab3dPausa = 0, tab3dCargando = false, tab3dReloj = null, tab3dErrorTx = '', tab3dMuniAbierto = '', tab3dIE = '';
let tab3dAggMapa = {}, tab3dRowsF = [], tab3dNombres = {}, tab3dPrimera = true;
let tab3dEscuchas = [], tab3dRO = null;
let tab3dFoco = '', tab3dProy = null, tab3dListaTodas = false, tab3dCopiF = null;
let tab3dAgregados = [], tab3dGTot = null;
let tab3dPublicas = [];
const tab3dNorm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const tab3dQ = id => document.getElementById('tab3d-' + id);
const tab3dQuieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const tab3dTema = () => (tab3dRaiz && tab3dRaiz.getAttribute('data-tema')) === 'claro' ? 'claro' : 'oscuro';
const tab3dEnt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const tab3dPct = (a, b) => b ? Math.round(100 * a / b) : 0;
const tab3dMoneda = n => '$ ' + tab3dEnt(n);
const tab3dMillones = n => { n = Number(n) || 0; return n >= 1e6 ? '$' + tab3dEnt(n / 1e6) + ' M' : '$' + tab3dEnt(n); };
const tab3dTitulo = s => String(s || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los)\b(?!$)/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase());
const tab3dNombreMuni = s => tab3dNombres[tab3dNorm(s)] || tab3dTitulo(s);
const tab3dNivelNum = s => { const m = /(\d)/.exec(String(s || '')); return m ? Number(m[1]) : 0; };
const tab3dEsSi = v => v === true || /^s[ií]$/i.test(String(v || '').trim());
const tab3dEsNo = v => v === false || /^no$/i.test(String(v || '').trim());
function tab3dFechaMes(s){ const m = /^(\d{4})-(\d{2})/.exec(String(s || '')); return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null; }
function tab3dGuardarTema(){ try { localStorage.removeItem(TAB3D_CLAVE_TEMA); } catch (e) {} }
function tab3dLeerTema(){ return 'oscuro'; }
function tab3dPrepararFilas(filas){
return (filas || []).map(f => {
const si = tab3dEsSi(f.tiene_intervencion), no = tab3dEsNo(f.tiene_intervencion);
const est = si ? (TAB3D_ESTADOS.slice(0, 4).some(e => e.k === f.estado) ? f.estado : 'Sin estado') : no ? 'Sin intervención' : 'Sin respuesta';
return Object.assign({}, f, { _m: tab3dNorm(f.municipio), _si: si, _est: est, _niv: tab3dNivelNum(f.nivel),
_val: Number(f.valor) > 0 ? Number(f.valor) : 0, _mat: Number(f.matricula) || 0 });
});
}
const tab3dValorFiltro = (def, f) => { const v = def.v(f); return v == null || v === '' ? '(sin dato)' : String(v); };
function tab3dFiltrar(omitir, base){
return (base || tab3dFilas).filter(f => TAB3D_FILTROS.every(d => {
if (d.k === omitir) return true;
const s = tab3dSel[d.k]; return !s || !s.size || s.has(tab3dValorFiltro(d, f));
}));
}
const tab3dHayFiltros = () => TAB3D_FILTROS.some(d => tab3dSel[d.k] && tab3dSel[d.k].size);
function tab3dAgregar(filas){
const g = { n: 0, si: 0, no: 0, snr: 0, valor: 0, nValor: 0, term: 0, niv12: 0, niv14: 0, porAtender: 0, matAfect: 0, c2: 0, atendidas: 0, inspeccion: 0, fuera: 0, matFuera: 0, pres: 0, conPres: 0, estados: {}, quien: {}, cambios: {} };
filas.forEach(f => {
g.n++; if (f._si) g.si++; else if (f._est === 'Sin intervención') g.no++; else g.snr++;
if (f._val){ g.valor += f._val; g.nValor++; }
if (f._est === 'Terminada') g.term++;
if (f._niv >= 1 && f._niv <= 2) g.niv12++;
if (f._niv >= 1 && f._niv <= 4){ g.niv14++; g.matAfect += f._mat; if (!f._si) g.porAtender++; }
if (f.cambio_c1_c2 && f.cambio_c1_c2 !== 'sin_respuesta_c2') g.c2++;
if (/^(CON INTERVENCI|INTERVENIDAS|RECONSTRUCCI)/.test(f.plan_accion || '')) g.atendidas++; else if (/^(REALIZAR INSPECCI|PLAN DE ACCI)/.test(f.plan_accion || '')) g.inspeccion++;
if (f.modalidad && !/^Presencial 100/.test(f.modalidad)){ g.fuera++; g.matFuera += f._mat; }
if (f.presupuesto_gob != null){ g.conPres++; g.pres += Number(f.presupuesto_gob) || 0; }
g.estados[f._est] = (g.estados[f._est] || 0) + 1;
if (f._si && !f.sec){ const q = f.quien || 'Sin dato'; g.quien[q] = (g.quien[q] || 0) + 1; }
const c = f.cambio_c1_c2 || 'sin_respuesta_c2'; g.cambios[c] = (g.cambios[c] || 0) + 1;
});
return g;
}
const tab3dFiltrosNoMuni = () => TAB3D_FILTROS.some(d => d.k !== 'municipio' && tab3dSel[d.k] && tab3dSel[d.k].size);
function tab3dAggsActivos(sinFiltroMuni){
if (!tab3dAgregados.length || tab3dFiltrosNoMuni()) return [];
const s = tab3dSel.municipio;
return tab3dAgregados.filter(a => sinFiltroMuni || !s || !s.size || [...s].some(v => tab3dNorm(v) === tab3dNorm(a.municipio)));
}
const TAB3D_SUMAS = ['n', 'si', 'no', 'snr', 'valor', 'nValor', 'term', 'niv12', 'niv14', 'porAtender', 'matAfect', 'c2', 'atendidas', 'inspeccion', 'fuera', 'matFuera'];
function tab3dSumarG(g, aggs){
const out = Object.assign({}, g, { estados: Object.assign({}, g.estados), quien: Object.assign({}, g.quien), cambios: Object.assign({}, g.cambios) });
aggs.forEach(a => {
TAB3D_SUMAS.forEach(k => { out[k] += Number(a[k]) || 0; });
['estados', 'quien', 'cambios'].forEach(d => Object.keys(a[d] || {}).forEach(k => { out[d][k] = (out[d][k] || 0) + a[d][k]; }));
});
return out;
}
function tab3dAgregarPorMuni(filas, sinFiltroMuni){
const por = {}; filas.forEach(f => { (por[f._m] = por[f._m] || []).push(f); });
const out = {}; Object.keys(por).forEach(k => { out[k] = tab3dAgregar(por[k]); out[k].nombre = tab3dNombreMuni(por[k][0].municipio); });
tab3dAggsActivos(!!sinFiltroMuni).forEach(a => {
const k = tab3dNorm(a.municipio);
if (!out[k]){ out[k] = tab3dSumarG(tab3dAgregar([]), [a]); out[k].nombre = tab3dNombreMuni(a.municipio); }
});
return out;
}
async function tab3dCargar(manual){
if (tab3dCargando || (!sesion && !tab3dPublico)) return;
tab3dCargando = true; tab3dPintarEdad();
let ok = false;
try {
const r = tab3dPublico ? await backend('tableroPublico', {}) : await backend('tableroPlan', { token: sesion.token });
if (!r || !r.ok) throw new Error((r && r.error) || 'Sin respuesta del servidor.');
const firma = JSON.stringify([r.filas, r.agregados, r.publicas, r.municipios, r.universo]);
tab3dAgregados = r.agregados || [];
const cambio = firma !== tab3dFirma; tab3dFirma = firma;
tab3dMeta = { universo: r.universo || '', cierre: r.cierre || '', generado: r.generado || '' };
tab3dMunis = r.municipios || [];
if (cambio || !tab3dFilas.length){ tab3dFilas = tab3dPrepararFilas(r.filas); tab3dPublicas = tab3dPrepararFilas(r.publicas); }
tab3dErrorTx = ''; ok = true; tab3dUlt = Date.now();
if (tab3dRaiz && tab3dRaiz.isConnected) tab3dRender(tab3dPrimera || manual === true, cambio || tab3dPrimera);
tab3dPrimera = false;
} catch (err) {
tab3dPausa = Date.now() + 60 * 1000; tab3dUlt = Date.now();
const primeraVez = !tab3dFilas.length;
tab3dErrorTx = (err && err.message) || 'No se pudo contactar el servidor.';
if (typeof avisar === 'function' && (manual === true || primeraVez)) avisar('Tablero: ' + tab3dErrorTx, 'error');
if (tab3dRaiz && tab3dRaiz.isConnected && primeraVez) tab3dRender(false, true);
} finally {
tab3dCargando = false; tab3dPintarEdad();
}
return ok;
}
function tab3dALaVista(){
return !!tab3dRaiz && tab3dRaiz.isConnected && document.visibilityState === 'visible' && tab3dRaiz.getClientRects().length > 0;
}
function tab3dTick(){
if (!tab3dRaiz || !tab3dRaiz.isConnected){ tab3dParar(); return; }
tab3dPintarEdad();
if (!tab3dALaVista()) return;
const ahora = Date.now();
if (!tab3dCargando && ahora >= tab3dPausa && ahora - tab3dUlt >= TAB3D_REFRESCO_MS) tab3dCargar(false);
}
function tab3dParar(){
if (tab3dReloj){ clearInterval(tab3dReloj); tab3dReloj = null; }
tab3dEscuchas.forEach(([t, ev, fn]) => t.removeEventListener(ev, fn)); tab3dEscuchas = [];
}
function tab3dEscuchar(t, ev, fn){ t.addEventListener(ev, fn); tab3dEscuchas.push([t, ev, fn]); }
function tab3dPintarEdad(){
const el = tab3dQ('edad'); if (!el) return;
const s = Math.max(0, Math.round((Date.now() - tab3dUlt) / 1000));
let t = tab3dCargando ? 'Actualizando…' : tab3dUlt ? 'Actualizado hace ' + (s < 120 ? s + ' s' : Math.round(s / 60) + ' min') : 'Cargando…';
if (tab3dErrorTx && !tab3dCargando) t += ' · no se pudo actualizar, se reintenta en 1 min';
if (el.textContent !== t) el.textContent = t;
el.classList.toggle('tab3d-err', !!tab3dErrorTx);
}
function detenerTablero3D(){
tab3dParar(); tab3dEscenaQuitar(); if (tab3dRO){ tab3dRO.disconnect(); tab3dRO = null; }
clearInterval(tab3dProy); tab3dProy = null;
if (tab3dRaiz && document.fullscreenElement === tab3dRaiz && document.exitFullscreen) document.exitFullscreen().catch(() => {});
if (tab3dCopiF && tab3dCopiF.quitar) tab3dCopiF.quitar(); tab3dCopiF = null;
if (tab3dMapa){ try { tab3dMapa.destruir(); } catch (e) {} tab3dMapa = null; }
tab3dRaiz = null; tab3dCont = null; tab3dPrimera = true;
}
function pintarTablero3D(contenedor){
if (!contenedor) return;
if (tab3dRaiz && tab3dCont === contenedor && contenedor.contains(tab3dRaiz)){
if (!tab3dReloj) tab3dArrancarReloj();
if (tab3dALaVista() && Date.now() - tab3dUlt > TAB3D_REFRESCO_MS && Date.now() >= tab3dPausa) tab3dCargar(false);
return;
}
detenerTablero3D();
tab3dCont = contenedor; tab3dFilas = []; tab3dFirma = ''; tab3dSel = {}; tab3dAbiertos = new Set(); tab3dMuniAbierto = ''; tab3dIE = ''; tab3dErrorTx = '';
tab3dSinMapa = tab3dMunisTodos = tab3dListaVer = false; tab3dFoco = ''; tab3dListaTodas = false;
contenedor.innerHTML = tab3dArmazon();
tab3dRaiz = contenedor.querySelector('.tab3d');
if (typeof copiFigura === 'function') tab3dCopiF = copiFigura(tab3dQ('clave-copi'), { ancho: 64, cara: 'alegria' });
if (!tab3dCopiF){ const c = tab3dQ('clave-copi'); if (c) c.hidden = true; }
tab3dRaiz.setAttribute('data-tema', tab3dLeerTema());
tab3dEnlazar();
tab3dEscenaPoner();
if (window.ResizeObserver){ let w0 = 0; tab3dRO = new ResizeObserver(() => { const c = tab3dQ('flujo'), w = c ? c.clientWidth : 0; if (w && w !== w0){ w0 = w; tab3dFlujoDibujar(tab3dGTot, false); } }); tab3dRO.observe(tab3dRaiz); }
tab3dArrancarReloj();
tab3dPintarEdad();
tab3dCargar(false);
}
function tab3dArrancarReloj(){
tab3dReloj = setInterval(tab3dTick, 1000);
tab3dEscuchar(document, 'visibilitychange', tab3dTick);
tab3dEscuchar(document, 'keydown', e => { if (e.key !== 'Escape') return; if (tab3dIE) tab3dElegirIE(''); else if (tab3dMuniAbierto) tab3dCerrarPanel(); else if (tab3dEnGrande() && !document.fullscreenElement) tab3dGrande(false); });
tab3dEscuchar(document, 'fullscreenchange', () => { if (!document.fullscreenElement && tab3dEnGrande()) tab3dGrande(false); });
}
const tab3dIcono = {
sol: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
luna: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' };
function tab3dArmazon(){
return `<div class="tab3d" data-tema="oscuro">
  <section class="tab3d-hero" aria-labelledby="tab3d-hero-t"><div class="tab3d-hero-fondo" id="tab3d-hero-fondo" aria-hidden="true"></div>
    <div class="tab3d-hero-cab"><div class="tab3d-hero-tx"><h1 id="tab3d-hero-t">Caldas se <span>reconstruye</span></h1>
        <ul class="tab3d-clave-l" id="tab3d-clave-l" aria-live="polite"></ul></div>
      <div class="tab3d-hero-ac"><span class="tab3d-edad" id="tab3d-edad" role="status" aria-live="off">Cargando…</span>
        <button type="button" class="tab3d-btn" data-k="actualizar" id="tab3d-actualizar">Actualizar</button>
        <button type="button" class="tab3d-btn" data-k="proyectar" id="tab3d-proyectar" aria-pressed="false">Proyectar</button>
        <button type="button" class="tab3d-btn tab3d-btn-i" data-k="tema" id="tab3d-tema" aria-label="Cambiar entre tema oscuro y claro"><span class="tab3d-ic-sol">${tab3dIcono.sol}</span><span class="tab3d-ic-luna">${tab3dIcono.luna}</span><span class="tab3d-tema-t"></span></button></div></div>
    <p class="tab3d-hero-nota"><span class="tab3d-clave-copi" id="tab3d-clave-copi" aria-hidden="true"></span><span id="tab3d-hero-nota"></span></p>
    <div class="tab3d-kpis" id="tab3d-kpis" role="group" aria-label="Cifras principales: toque una para verla en el mapa y en la lista"></div>
  </section>
  ${tab3dPublico ? '' : '<section class="tab3d-card tab3d-plan" id="tab3d-plan" aria-labelledby="tab3d-plan-t"></section>'}
  <section class="tab3d-filtros" aria-label="Segmentadores: filtran todo el tablero a la vez">
    <div class="tab3d-fgrid" id="tab3d-filtros"></div>
    <div class="tab3d-frase-f"><p id="tab3d-frase" class="tab3d-frase" role="status"></p><button type="button" class="tab3d-btn" data-k="quitar" id="tab3d-quitar">Quitar filtros</button></div>
  </section>
  <section class="tab3d-graficas tab3d-dos" id="tab3d-dos" aria-label="Estado de las sedes"></section>
  <section class="tab3d-card tab3d-mapa" aria-labelledby="tab3d-mapa-t">
    <div class="tab3d-mcab"><div><h3 id="tab3d-mapa-t" class="tab3d-h3">Caldas, torre por torre</h3><p class="tab3d-mapa-s" id="tab3d-mapa-s"></p></div>
      <button type="button" class="tab3d-btn tab3d-bgrande" id="tab3d-bgrande" data-k="grande" aria-pressed="false">Pantalla completa</button>
      <div class="tab3d-mfocos" id="tab3d-mfocos" role="group" aria-label="Qué cuenta el mapa">${tab3dFocosVer().map(k => `<button type="button" data-foco="${k}" aria-pressed="false">${TAB3D_MCHIP[k]}</button>`).join('')}</div></div>
    <div class="tab3d-escena" id="tab3d-escena">
      <div class="tab3d-stage" id="tab3d-stage" role="img" aria-label="Relieve de Caldas con una torre por municipio. Las mismas cifras están en la lista de municipios.">
        <div id="tab3d-etq" class="tab3d-etq" aria-hidden="true"></div>
        <button type="button" class="tab3d-btn tab3d-volver" id="tab3d-volver" data-k="volver" hidden>Ver todo Caldas</button>
        <p class="tab3d-mapa-estado" id="tab3d-mapa-estado">Levantando el mapa…</p>
      </div>
      <ul class="tab3d-mley" aria-hidden="true">${TAB3D_MURO.filter(k => k !== 'Sin estado').map(k => `<li><i style="background:${TAB3D_LADRILLO[k]}"></i>${esc(k)}</li>`).join('')}</ul>
      <aside class="tab3d-panel" id="tab3d-panel" aria-label="Municipios"></aside>
    </div>
  </section>
  <section class="tab3d-graficas" id="tab3d-graficas" aria-label="Quién reconstruye y cuándo se termina"></section>
  <section class="tab3d-card tab3d-lista" id="tab3d-lista" aria-labelledby="tab3d-lista-t"></section>
  <footer class="tab3d-pie" id="tab3d-pie"></footer>
</div>`;
}
function tab3dEnlazar(){
const r = tab3dRaiz;
r.addEventListener('click', e => {
const b = e.target.closest('[data-k],[data-muni],[data-cerrar],[data-solo],[data-opt],[data-foco],[data-ie]'); if (!b || !r.contains(b)) return;
if (b.dataset.foco !== undefined){ tab3dElegirFoco(b.dataset.foco === tab3dFoco ? '' : b.dataset.foco); return; }
if (b.dataset.ie !== undefined){ tab3dElegirIE(b.dataset.ie); return; }
if (b.dataset.cerrar !== undefined){ tab3dCerrarPanel(); return; }
if (b.dataset.solo !== undefined){ tab3dSoloMuni(b.dataset.solo); return; }
if (b.dataset.opt !== undefined){ tab3dAlternarOpcion(b.dataset.f, b.dataset.opt); return; }
if (b.dataset.muni && b.tagName === 'BUTTON'){ tab3dElegirMuni(b.dataset.muni, true); return; }
const k = b.dataset.k;
if (k === 'actualizar'){ tab3dCargar(true); }
else if (k === 'proyectar'){ tab3dProyectar(); }
else if (k === 'grande'){ tab3dGrande(); }
else if (k === 'lista-todas'){ tab3dListaTodas = true; tab3dPintarLista(); }
else if (k === 'tema'){ const t = tab3dTema() === 'oscuro' ? 'claro' : 'oscuro'; r.setAttribute('data-tema', t); tab3dGuardarTema(t); tab3dPintarTemaBoton(); }
else if (k === 'quitar'){ tab3dSel = {}; tab3dRender(true, true); }
else if (k === 'volver'){ if (tab3dMuniAbierto) tab3dCerrarPanel(); else if (tab3dMapa) tab3dMapa.general(); tab3dQ('volver').hidden = true; }
else if (k === 'munis-todos'){ tab3dMunisTodos = true; tab3dPintarMunis(); }
else if (k === 'ver-lista'){ tab3dListaVer = true; tab3dPintarLista(); tab3dAnimarLista(); tab3dQ('lista').scrollIntoView({ block: 'start', behavior: tab3dQuieto() ? 'auto' : 'smooth' }); }
else if (k === 'ocultar-lista'){ tab3dListaVer = false; tab3dPintarLista(); }
});
r.addEventListener('pointerover', e => { const b = e.target.closest('.tab3d-mfila'); if (b && tab3dMapa && !tab3dMuniAbierto) tab3dMapa.encima(b.dataset.muni); });
r.addEventListener('pointerout', e => { if (tab3dMapa && e.target.closest('.tab3d-mfila') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tab3d-mfila'))) tab3dMapa.encima(''); });
r.addEventListener('toggle', e => {
const d = e.target; if (!d.dataset || !d.dataset.det) return;
if (d.open) tab3dAbiertos.add(d.dataset.det); else tab3dAbiertos.delete(d.dataset.det);
if (d.open && d.matches('.tab3d-fd')) r.querySelectorAll('.tab3d-fd[open]').forEach(x => { if (x !== d) x.open = false; });
}, true);
r.addEventListener('keydown', e => {
const d = e.key === 'Escape' && e.target.closest('.tab3d-fd[open]'); if (!d) return;
e.stopPropagation(); d.open = false; d.querySelector('summary').focus();
});
tab3dEscuchar(document, 'fullscreenchange', () => { if (!document.fullscreenElement && tab3dRaiz && tab3dRaiz.classList.contains('tab3d-proy')) tab3dProyectar(false); });
tab3dEscuchar(document, 'keydown', e => { if (e.key === 'Escape' && !document.fullscreenElement && tab3dRaiz && tab3dRaiz.classList.contains('tab3d-proy')) tab3dProyectar(false); });
tab3dEscuchar(document, 'pointerdown', e => { if (!e.target.closest('.tab3d-fd')) r.querySelectorAll('.tab3d-fd[open]').forEach(d => { d.open = false; }); });
const tip = () => tab3dQ('gtip');
const mostrar = (el, x, y) => {
let t = tip(); if (!t){ t = document.createElement('div'); t.id = 'tab3d-gtip'; t.className = 'tab3d-gtip'; t.setAttribute('role', 'tooltip'); r.appendChild(t); }
t.textContent = el.dataset.tip; t.style.opacity = 1;
const w = r.getBoundingClientRect(), tw = t.offsetWidth;
let l = x - w.left + 12; if (l + tw > w.width - 8) l = Math.max(8, x - w.left - tw - 12);
t.style.left = l + 'px'; t.style.top = (y - w.top + 14) + 'px';
};
r.addEventListener('pointermove', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) mostrar(el, e.clientX, e.clientY); else if (tip()) tip().style.opacity = 0; });
r.addEventListener('pointerleave', () => { if (tip()) tip().style.opacity = 0; });
r.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el){ const b = el.getBoundingClientRect(); mostrar(el, b.left + b.width / 2, b.top + b.height / 2); } });
r.addEventListener('focusout', () => { if (tip()) tip().style.opacity = 0; });
}
function tab3dRender(animar, datosNuevos){
if (!tab3dRaiz) return;
const foco = document.activeElement && tab3dRaiz.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') || (document.activeElement.dataset && document.activeElement.dataset.f ? 'o:' + document.activeElement.dataset.f + ':' + document.activeElement.dataset.opt : '') : '';
const quieto = tab3dQuieto();
tab3dRaiz.classList.toggle('tab3d-anima', !!animar && !quieto);
tab3dRowsF = tab3dFiltrar();
tab3dGTot = tab3dSumarG(tab3dAgregar(tab3dRowsF), tab3dAggsActivos(false));
tab3dAggMapa = tab3dAgregarPorMuni(tab3dFiltrar('municipio'), true);
if (datosNuevos || !Object.keys(tab3dNombres).length) tab3dActualizarNombres();
tab3dPintarFiltros();
tab3dPintarKpis(!!animar && !quieto); tab3dPintarPlan();
tab3dEscenaAvance(tab3dGTot);
tab3dPintarClave();
tab3dPintarLista();
tab3dQ('dos').innerHTML = tab3dMuro(tab3dGTot, tab3dRowsF, tab3dAggsActivos(false)) + tab3dFlujo(tab3dGTot);
tab3dFlujoDibujar(tab3dGTot, !!animar && !quieto);
tab3dPintarGraficas();
tab3dPintarPie();
tab3dPintarTemaBoton();
tab3dPintarMapa();
if (animar) tab3dAnimarLista();
if (foco){
const el = tab3dRaiz.querySelector('[data-k="' + foco.replace(/"/g, '') + '"]') || (foco.startsWith('o:') ? tab3dRaiz.querySelector(`[data-f="${foco.split(':')[1]}"][data-opt="${(foco.split(':').slice(2).join(':')).replace(/"/g, '\\"')}"]`) : null);
if (el && el !== document.activeElement) el.focus({ preventScroll: true });
}
}
function tab3dActualizarNombres(){
tab3dNombres = {};
if (tab3dDatosMapa) tab3dDatosMapa.forEach(m => { tab3dNombres[tab3dNorm(m)] = m; });
}
function tab3dPintarTemaBoton(){
const t = tab3dTema(), b = tab3dQ('tema'); if (!b) return;
b.querySelector('.tab3d-tema-t').textContent = t === 'oscuro' ? 'Tema claro' : 'Tema oscuro';
}
function tab3dPintarFiltros(){
const cont = tab3dQ('filtros');
cont.innerHTML = tab3dFiltrosVer().map(d => {
const base = tab3dFiltrar(d.k), cuenta = {};
base.forEach(f => { const v = tab3dValorFiltro(d, f); cuenta[v] = (cuenta[v] || 0) + 1; });
const sel = tab3dSel[d.k] || new Set();
if (d.k === 'municipio') tab3dAgregados.forEach(a => { cuenta[a.municipio] = 0; });
if (d.k === 'municipio') tab3dAggsActivos(true).forEach(a => { cuenta[a.municipio] = a.n; });
sel.forEach(v => { if (!(v in cuenta)) cuenta[v] = 0; });
let vals = Object.keys(cuenta);
if (d.k === 'estado') vals = TAB3D_ESTADOS.map(e => e.k).filter(v => v in cuenta).concat(vals.filter(v => !TAB3D_ESTADOS.some(e => e.k === v)));
else if (d.k === 'nivel') vals.sort((a, b) => tab3dNivelNum(a) - tab3dNivelNum(b) || a.localeCompare(b, 'es'));
else vals.sort((a, b) => a.localeCompare(b, 'es'));
const rot = v => d.k === 'municipio' ? tab3dNombreMuni(v) : v;
const resumen = sel.size ? (sel.size === 1 ? rot([...sel][0]) : sel.size + ' elegidos') : 'Todos';
return `<details class="tab3d-fd${sel.size ? ' tab3d-act' : ''}" data-det="${d.k}"${tab3dAbiertos.has(d.k) ? ' open' : ''}>
        <summary><span class="tab3d-fd-t">${esc(d.t)}</span><span class="tab3d-fd-r">${esc(resumen)}</span></summary>
        <div class="tab3d-opts" role="group" aria-label="${esc(d.t)}">${vals.map(v =>
`<button type="button" class="tab3d-opt" data-f="${d.k}" data-opt="${esc(v)}" aria-pressed="${sel.has(v)}"><span>${esc(rot(v))}</span><b>${tab3dEnt(cuenta[v])}</b></button>`).join('')}</div></details>`;
}).join('');
const total = tab3dFilas.length + tab3dAgregados.reduce((a, x) => a + (Number(x.n) || 0), 0), n = tab3dGTot ? tab3dGTot.n : tab3dRowsF.length, hay = tab3dHayFiltros();
const partes = TAB3D_FILTROS.filter(d => tab3dSel[d.k] && tab3dSel[d.k].size).map(d =>
d.t + ': ' + [...tab3dSel[d.k]].map(v => d.k === 'municipio' ? tab3dNombreMuni(v) : v).join(', '));
const soloSu = tab3dAgregados.length && tab3dFiltrosNoMuni() ? ' · Con estos filtros solo se cuentan las sedes de su municipio: de los demás hay únicamente totales.' : '';
tab3dQ('frase').textContent = !total ? 'Esperando los datos…' : hay ? `Viendo ${tab3dEnt(n)} de ${tab3dEnt(total)} sedes · ${partes.join(' · ')}${soloSu}` : `Viendo las ${tab3dEnt(total)} sedes, sin filtros.`;
tab3dQ('quitar').disabled = !hay;
}
function tab3dAlternarOpcion(f, v){
const s = tab3dSel[f] = tab3dSel[f] || new Set();
if (s.has(v)) s.delete(v); else s.add(v);
tab3dRender(true, false);
}
function tab3dSoloMuni(clave){
const def = TAB3D_FILTROS[0], fila = tab3dFilas.find(f => f._m === clave) || tab3dAgregados.find(a => tab3dNorm(a.municipio) === clave); if (!fila) return;
const v = tab3dValorFiltro(def, fila), s = tab3dSel.municipio;
tab3dSel.municipio = s && s.size === 1 && s.has(v) ? new Set() : new Set([v]);
tab3dRender(true, false);
}
function tab3dPintarPlan(){
const el = tab3dQ('plan'); if (!el) return;
const g = tab3dGTot, listo = g.n && tab3dAggsActivos(false).every(a => a.atendidas != null); el.hidden = !listo; if (!listo) return;
const deben = g.atendidas + g.inspeccion;
const K = [['Atendidas', tab3dEnt(g.atendidas), 'intervenidas o en reconstrucción'], ['Por atender', tab3dEnt(g.inspeccion), 'en el plan de acción'],
['Cobertura', deben ? tab3dPct(g.atendidas, deben) + ' %' : '—', `de las ${tab3dEnt(deben)} que necesitan atención`],
['En riesgo grave', tab3dEnt(g.niv12), 'sedes de nivel 1 y 2'], ['Fuera de su aula', tab3dEnt(g.fuera), `sedes · ${tab3dEnt(g.matFuera)} estudiantes`]];
if (g.conPres) K.push(['Presupuesto Gobernación', tab3dMillones(g.pres), 'costo directo de las cuadrillas']);
el.innerHTML = `<div class="tab3d-plan-c"><h3 class="tab3d-h3" id="tab3d-plan-t">Avance del plan</h3><p>Según la tabla del plan. Las cifras de arriba son lo que reportan las alcaldías.</p></div>
      <dl class="tab3d-plan-k">${K.map(k => `<div><dt>${esc(k[0])}</dt><dd><b>${esc(k[1])}</b><span>${esc(k[2])}</span></dd></div>`).join('')}</dl>`;
}
function tab3dPintarKpis(animar){
const g = tab3dGTot, n = g.n;
const { munisF, cargadas } = tab3dCorte2();
const K = [
{ fo: 'interv', t: 'Sedes con obra', n: g.si, f: tab3dEnt(g.si), s: `de ${tab3dEnt(n)} sedes (${tab3dPct(g.si, n)} %)` },
{ fo: 'term', t: 'Terminadas', n: g.term, f: tab3dEnt(g.term), s: `de ${tab3dEnt(g.si)} sedes con obra` },
{ fo: 'porat', t: 'Sin obra reportada', n: g.porAtender, f: tab3dEnt(g.porAtender), s: `de ${tab3dEnt(g.niv14)} sedes de nivel 1 a 4` },
{ fo: 'valor', t: 'Valor reportado', n: g.valor, f: tab3dMillones(g.valor), tip: tab3dMoneda(g.valor), s: `en ${tab3dEnt(g.nValor)} de ${tab3dEnt(g.si)} sedes con obra`, dinero: true },
{ fo: 'c2', t: 'Alcaldías que certificaron', n: cargadas, f: String(cargadas), s: `de ${munisF.length} · ${tab3dEnt(g.c2)} sedes ya respondidas` } ].filter(k => !(tab3dPublico && k.dinero));
tab3dQ('kpis').innerHTML = K.map((k, i) => `<button type="button" class="tab3d-kpi" style="--i:${i}" data-foco="${k.fo}" aria-pressed="${tab3dFoco === k.fo}"${k.tip ? ` data-tip="${esc(k.tip)}"` : ''}>
      <span class="tab3d-kpi-t">${esc(k.t)}</span><b class="tab3d-kpi-n${k.dinero ? ' dinero' : ''}" data-a="${k.n}" data-d="${k.dinero ? 1 : 0}">${esc(k.f)}</b><span class="tab3d-kpi-s">${esc(k.s)}</span></button>`).join('');
if (animar){
tab3dQ('kpis').querySelectorAll('.tab3d-kpi-n').forEach(el => {
const fin = Number(el.dataset.a), dinero = el.dataset.d === '1', fmt = v => dinero ? tab3dMillones(v) : tab3dEnt(v), t0 = performance.now(), dur = 700;
const paso = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(fin * e); if (p < 1) requestAnimationFrame(paso); else el.textContent = fmt(fin); };
requestAnimationFrame(paso);
});
}
}
const tab3dCorte2 = () => {
const munisF = tab3dMunis.filter(m => !tab3dSel.municipio || !tab3dSel.municipio.size || [...tab3dSel.municipio].some(v => tab3dNorm(v) === tab3dNorm(m.municipio)));
return { munisF, cargadas: munisF.filter(m => m.etapa_corte2 === 'cargada').length };
};
function tab3dElegirFoco(k){
tab3dFoco = TAB3D_FOCOS[k] ? k : '';
tab3dListaTodas = false;
tab3dRender(false, false);
tab3dAnimarLista();
}
function tab3dAnimarLista(){ const l = tab3dQ('lista'); if (!l || tab3dQuieto()) return; l.classList.remove('tab3d-arma'); void l.offsetWidth; l.classList.add('tab3d-arma'); }
const tab3dEtapaHtml = est => { const i = ['Planeación', 'Contratación', 'Ejecución', 'Terminada'].indexOf(est); return `<span class="tab3d-etapa"><span aria-hidden="true">${[0, 1, 2, 3].map(j => `<i class="${j <= i ? 'tab3d-c-' + tab3dClaseEstado(est) : ''}"></i>`).join('')}</span>${esc(est)}</span>`; };
function tab3dPintarClave(){
const el = tab3dQ('clave-l'); if (!el || !tab3dGTot) return;
const g = tab3dGTot, fr = [];
const ks = Object.keys(tab3dAggMapa).filter(k => !tab3dMuniFiltrado(k) && tab3dAggMapa[k].porAtender > 0).sort((a, b) => tab3dAggMapa[b].porAtender - tab3dAggMapa[a].porAtender);
if (ks.length) fr.push(`${tab3dAggMapa[ks[0]].nombre} es el municipio con más sedes sin obra reportada: ${tab3dEnt(tab3dAggMapa[ks[0]].porAtender)} de nivel 1 a 4.`);
else if (g.niv14) fr.push('Todas las sedes de nivel 1 a 4 tienen una intervención reportada.');
const { munisF, cargadas } = tab3dCorte2(), ci = tab3dMeta.cierre ? new Date(tab3dMeta.cierre) : null;
if (munisF.length) fr.push(`${cargadas} de ${munisF.length} alcaldías ya cargaron su certificado${ci && ci > new Date() && !ocultarPlazo() ? `, que cierra el ${ci.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}` : ''}.`);
el.innerHTML = fr.map(t => `<li>${esc(t)}</li>`).join('') || '<li>Esperando los datos…</li>';
}
function tab3dPintarLista(){
const el = tab3dQ('lista'); if (!el) return;
const k = tab3dFoco || 'interv', F = TAB3D_FOCOS[k], clave = tab3dMuniAbierto;
let filas = tab3dRowsF.concat(tab3dFiltrar('', tab3dPublicas)).filter(F.lista);
if (clave) filas = filas.filter(f => f._m === clave);
filas.sort((a, b) => String(a.municipio).localeCompare(String(b.municipio), 'es') || String(a.sede).localeCompare(String(b.sede), 'es'));
const ver = tab3dListaTodas ? filas : filas.slice(0, 25), donde = clave ? ` en ${(tab3dAggMapa[clave] && tab3dAggMapa[clave].nombre) || tab3dNombreMuni(clave)}` : '';
const nota = tab3dPublicas.length ? '<p class="tab3d-nota">De los otros municipios no se muestra el valor reportado.</p>' : '';
const tit = `${tab3dEnt(filas.length)} ${filas.length === 1 ? 'sede' : 'sedes'} ${F.t}${donde}`;
if (!tab3dListaVer){ el.innerHTML = `<div class="tab3d-lista-cab"><h3 class="tab3d-h3" id="tab3d-lista-t">${esc(tit)}</h3>${filas.length ? '<button type="button" class="tab3d-btn" data-k="ver-lista">Ver la lista</button>' : ''}</div>`; return; }
el.innerHTML = `<div class="tab3d-lista-cab"><h3 class="tab3d-h3" id="tab3d-lista-t">${esc(tit)}</h3><button type="button" class="tab3d-btn" data-k="ocultar-lista">Ocultar la lista</button></div>${nota}
      ${filas.length ? `<div class="tab3d-scroll" tabindex="0" role="region" aria-label="Lista de sedes"><table class="tab3d-tabla tab3d-tabla-s"><thead><tr><th scope="col">Sede</th><th scope="col">Municipio</th><th scope="col">Nivel</th><th scope="col">Estado de la obra</th>${tab3dPublico ? '' : '<th scope="col">Valor reportado</th>'}</tr></thead><tbody>
        ${ver.map((f, i) => `<tr style="--i:${Math.min(i, 24)}"><th scope="row">${esc(f.sede || '')}<small>${esc(f.dane_sede || '')}</small></th><td><button type="button" class="tab3d-enlace" data-muni="${esc(f._m)}">${esc(tab3dNombreMuni(f.municipio))}</button></td><td>${f._niv || '—'}</td><td>${tab3dEtapaHtml(f._est)}</td>${tab3dPublico ? '' : `<td>${f._val ? tab3dMillones(f._val) : '—'}</td>`}</tr>`).join('')}</tbody></table></div>
        ${filas.length > ver.length ? `<button type="button" class="tab3d-btn tab3d-lista-mas" data-k="lista-todas">Ver las ${tab3dEnt(filas.length)} sedes</button>` : ''}`
: '<p class="tab3d-vacio">No hay sedes que mostrar con estos filtros.</p>'}`;
}
function tab3dProyectar(on){
const r = tab3dRaiz; if (!r) return;
if (on === undefined) on = !r.classList.contains('tab3d-proy');
r.classList.toggle('tab3d-proy', on);
const b = tab3dQ('proyectar'); if (b){ b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Salir de proyectar' : 'Proyectar'; }
clearInterval(tab3dProy); tab3dProy = null;
if (on){
if (r.requestFullscreen && !document.fullscreenElement) r.requestFullscreen().catch(() => {});
if (!tab3dFoco) tab3dElegirFoco('interv');
if (!tab3dQuieto()) tab3dProy = setInterval(() => {
if (!tab3dRaiz || !tab3dRaiz.isConnected){ clearInterval(tab3dProy); tab3dProy = null; return; }
tab3dElegirFoco(TAB3D_ORDEN_FOCOS[(TAB3D_ORDEN_FOCOS.indexOf(tab3dFoco) + 1) % TAB3D_ORDEN_FOCOS.length]);
}, 15000);
if (typeof avisar === 'function') avisar('Modo para proyectar: las cifras cambian cada 15 segundos. Pulse Esc para salir.', 'info');
} else if (document.fullscreenElement === r && document.exitFullscreen) document.exitFullscreen().catch(() => {});
}
function tab3dTablaSr(titulo, cab, filas){
return `<table class="tab3d-sr"><caption>${esc(titulo)}</caption><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
filas.map(f => `<tr>${f.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('') + '</tbody></table>';
}
const tab3dBloques = (n, c, d) => Array.from({ length: n }, (x, i) => `<i class="${c}" style="--d:${d + i * 22}ms"></i>`).join('');
function tab3dQuien(){
const g = tab3dGTot, o = {}, fila = t => o[t] = o[t] || { t, n: 0, v: 0 };
Object.keys(g.quien).forEach(k => { fila(k).n += g.quien[k]; });
tab3dRowsF.forEach(f => (f.entidades || []).forEach(e => { if (Number(e.v) > 0) fila(e.t || 'Sin dato').v += Number(e.v); }));
tab3dAggsActivos(false).forEach(a => Object.keys(a.entidades || {}).forEach(k => { fila(k).v += Number(a.entidades[k]) || 0; }));
const L = Object.values(o).sort((a, b) => b.n - a.n || b.v - a.v), mx = Math.max(1, ...L.map(x => x.n)), cof = L.some(x => /^Cofinanciaci/i.test(x.t)), grande = mx > 40;
return `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-quien"><h3 class="tab3d-h3" id="tab3d-g-quien">Quién reconstruye</h3>
      <p class="tab3d-mapa-s">${grande ? 'Obras de cada entidad' : 'Cada bloque es una obra'}. A la derecha, el valor que han reportado.</p>
      ${L.length ? `<ul class="tab3d-quien" aria-hidden="true">${L.map((x, i) => `<li data-tip="${esc(`${x.t}: ${x.n} obras${x.v ? ' · ' + tab3dMoneda(x.v) : ''}`)}"><span class="tq-t">${esc(x.t)}</span><span class="tq-v">${x.v ? tab3dMillones(x.v) : ''}</span>
        <span class="tq-b">${grande ? `<i class="tq-larga" style="width:${100 * x.n / mx}%"></i>` : tab3dBloques(x.n, '', i * 60)}<b>${tab3dEnt(x.n)}</b></span></li>`).join('')}</ul>${cof ? '<p class="tab3d-nota">En las obras con varias entidades, cada aporte se suma a la entidad que lo hace.</p>' : ''}` : '<p class="tab3d-vacio">Todavía no hay obras con estos filtros.</p>'}
      ${tab3dTablaSr('Quién reconstruye', ['Entidad', 'Obras', 'Valor reportado'], L.map(x => [x.t, x.n, x.v ? tab3dMoneda(x.v) : 'Sin valor']))}</article>`;
}
function tab3dCuando(){
const real = {}, est = {}, sumar = (o, m, k) => { o[m] = (o[m] || 0) + (k || 1); };
let con = 0;
tab3dRowsF.forEach(f => { const b = f._si ? tab3dFechaMes(f.f_terminacion) : null; if (b != null){ con++; sumar(f.term_estimada ? est : real, b); } });
tab3dAggsActivos(false).forEach(a => [[real, 'fin'], [est, 'est']].forEach(([o, k]) => Object.keys((a.crono || {})[k] || {}).forEach(m => { con += a.crono[k][m]; sumar(o, Number(m), a.crono[k][m]); })));
const ms = Object.keys(real).concat(Object.keys(est)).map(Number), hoy = new Date(), mh = hoy.getFullYear() * 12 + hoy.getMonth(), sin = Math.max(0, tab3dGTot.si - con);
const cab = `<article class="tab3d-card tab3d-g tab3d-g-m" aria-labelledby="tab3d-g-cuando"><h3 class="tab3d-h3" id="tab3d-g-cuando">Cuándo se terminan las obras</h3>`;
if (!ms.length) return cab + '<p class="tab3d-vacio">Todavía no hay fechas de terminación con estos filtros.</p></article>';
let a = Math.min(...ms, mh), z = Math.max(...ms, mh); if (z - a > 11){ a = Math.max(a, Math.min(mh - 3, z - 11)); z = Math.min(z, a + 11); } while (z - a < 5) z++;
const col = []; for (let m = a; m <= z; m++) col.push({ m, r: 0, e: 0 });
ms.filter((m, i) => ms.indexOf(m) === i).forEach(m => { const c = col[Math.max(0, Math.min(col.length - 1, m - a))]; c.r += real[m] || 0; c.e += est[m] || 0; });
const mx = Math.max(1, ...col.map(c => c.r + c.e)), lisa = mx > 30, alto = Math.min(18, Math.floor(190 / mx) - 2), pila = (n, c, d) => lisa ? (n ? `<i class="${c}" style="height:${Math.max(3, Math.round(190 * n / mx))}px;--d:${d}ms"></i>` : '') : tab3dBloques(n, c, d), antes = ms.some(m => m < a), luego = ms.some(m => m > z);
const rot = (c, i) => i === 0 && antes ? 'Antes' : i === col.length - 1 && luego ? 'Después' : TAB3D_MESES[c.m % 12], anio = (c, i) => i === 0 || c.m % 12 === 0 ? Math.floor(c.m / 12) : '';
const tr = col.reduce((s, c) => s + c.r, 0), te = col.reduce((s, c) => s + c.e, 0);
return cab + `<p class="tab3d-mapa-s">${lisa ? 'Obras que terminan en cada mes.' : 'Cada bloque es una obra, en el mes en que termina.'}</p>
      <div class="tab3d-cuando" style="--ab:${alto}px" aria-hidden="true">${col.map((c, i) => `<div class="tc-m${c.m === mh ? ' tc-hoy' : ''}" data-tip="${esc(`${rot(c, i)} ${Math.floor(c.m / 12)}: ${c.r} terminadas, ${c.e} por terminar`)}"><b>${c.r + c.e || ''}</b>${pila(c.e, 'tc-e', i * 70 + (lisa ? 0 : c.r * 22))}${pila(c.r, 'tc-r', i * 70)}<span>${rot(c, i)}<small>${c.m === mh ? 'Hoy' : anio(c, i)}</small></span></div>`).join('')}</div>
      <ul class="tab3d-leyenda"><li><i class="tab3d-c-ter"></i>Terminada <b>${tab3dEnt(tr)}</b></li><li><i class="tab3d-c-pla"></i>Fecha estimada <b>${tab3dEnt(te)}</b></li>${sin ? `<li><i class="tab3d-c-snr"></i>Sin fecha <b>${tab3dEnt(sin)}</b></li>` : ''}</ul>
      ${tab3dTablaSr('Obras que terminan por mes', ['Mes', 'Terminadas', 'Con fecha estimada'], col.map((c, i) => [rot(c, i) + ' ' + Math.floor(c.m / 12), c.r, c.e]))}</article>`;
}
function tab3dPintarGraficas(){ const g = tab3dQ('graficas'); g.hidden = tab3dPublico; g.innerHTML = tab3dPublico ? '' : tab3dQuien() + tab3dCuando(); }
function tab3dMapaDeDatos(){
if (tab3dDatosMapa || tab3dCargandoMapa) return;
tab3dCargandoMapa = fetch('data/caldas3d.json?v=24').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
.then(d => { tab3dDatosMapa = d.munis.map(m => m.name); if (tab3dRaiz && tab3dRaiz.isConnected){ tab3dActualizarNombres(); tab3dRender(false, false); } })
.catch(() => { tab3dDatosMapa = []; }).finally(() => { tab3dCargandoMapa = null; });
}
function tab3dEtapaDe(clave){
const m = tab3dMunis.find(x => tab3dNorm(x.municipio) === clave); return m ? m.etapa_corte2 : '';
}
const tab3dMuniFiltrado = clave => { const s = tab3dSel.municipio; return !!s && s.size > 0 && ![...s].some(v => tab3dNorm(v) === clave); };
function tab3dCuenta(d){
const k = tab3dFoco || 'interv', n = { interv: d.si, term: d.term, porat: d.porAtender, valor: d.valor, c2: d.c2 }[k], de = { interv: d.n, term: d.si, porat: d.niv14, valor: 0, c2: d.n }[k];
return { n, de, tx: k === 'valor' ? (n ? tab3dMillones(n) : '—') : `${tab3dEnt(n)} <small>de ${tab3dEnt(de)}</small>`, corto: k === 'valor' ? (n ? tab3dMillones(n) : '') : tab3dEnt(n) };
}
const TAB3D_MCHIP = { interv: 'Con obra', term: 'Terminadas', porat: 'Sin obra', valor: 'Valor', c2: 'Segundo corte' };
const TAB3D_MAPA_TX = { interv: 'sedes con obra', term: 'obras terminadas', porat: 'sedes sin obra reportada', valor: 'valor reportado', c2: 'sedes ya respondidas en el segundo corte' };
function tab3dLadrillos(){
const por = {}, F = tab3dFoco ? TAB3D_FOCOS[tab3dFoco].lista : null, orden = e => TAB3D_MURO.indexOf(e), obra = e => orden(e) < 5;
tab3dFiltrar('municipio').concat(tab3dFiltrar('municipio', tab3dPublicas)).forEach(f => { (por[f._m] = por[f._m] || []).push({ e: f._est, on: tab3dIE && f._m === tab3dMuniAbierto ? tab3dIeDe(f) === tab3dIE : !F || F(f) }); });
tab3dAggsActivos(true).forEach(a => {
const k = tab3dNorm(a.municipio); if (por[k]) return; const l = por[k] = []; Object.keys(a.estados || {}).forEach(e => { for (let i = 0; i < a.estados[e]; i++) l.push({ e, on: !F }); });
if (F){ let q = { interv: a.si, term: a.term, porat: a.porAtender, valor: a.nValor, c2: a.c2 }[tab3dFoco] || 0; l.sort((x, y) => orden(x.e) - orden(y.e)).forEach(o => { const va = tab3dFoco === 'term' ? o.e === 'Terminada' : tab3dFoco === 'porat' ? !obra(o.e) : tab3dFoco === 'c2' || obra(o.e); if (va && q > 0){ o.on = true; q--; } }); }
});
const out = {};
Object.keys(por).forEach(k => { const d = tab3dAggMapa[k], c = tab3dCuenta(d), fuera = tab3dMuniFiltrado(k);
out[k] = { rotulo: fuera ? '' : c.corto, peso: fuera ? 0 : c.n, ladrillos: por[k].sort((x, y) => orden(x.e) - orden(y.e)).map(o => ({ c: TAB3D_LADRILLO[o.e] || TAB3D_LADRILLO['Sin estado'], on: o.on && !fuera })) }; });
return out;
}
function tab3dPintarMapa(){
tab3dMapaDeDatos();
const estado = tab3dQ('mapa-estado'), k = tab3dFoco || 'interv';
tab3dQ('mapa-s').textContent = `Cada torre es un municipio y cada ladrillo, una sede. El número dice ${k === 'valor' ? 'el valor reportado' : 'cuántas ' + TAB3D_MAPA_TX[k].replace('sedes ', 'sedes están ').replace('están con obra', 'tienen obra').replace('obras terminadas', 'obras están terminadas')}.`;
if (!tab3dMapa && typeof mapaBloques3D === 'function' && !tab3dSinMapa && tab3dFilas.length){
tab3dMapa = mapaBloques3D(tab3dQ('stage'), { quieta: tab3dQuieto(), etiquetas: tab3dQ('etq'),
margen: (w, h) => tab3dEnGrande() ? (w >= 900 ? { arr: 96, der: 440, aba: 56 } : { arr: 108, aba: Math.round(h * .5) }) : null,
alElegir: c => tab3dElegirMuni(c, false), alPasar: c => tab3dMarcarFila(c), alGirar: () => tab3dGirado(true), alListo: () => estado.classList.add('tab3d-oculto'),
alFallar: () => { tab3dSinMapa = true; tab3dMapa = null; tab3dQ('escena').classList.add('tab3d-sin3d'); } });
}
tab3dQ('mfocos').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.foco === (tab3dFoco || 'interv')));
if (tab3dMapa){ tab3dMapa.datos(tab3dLadrillos()); tab3dMapa.elegir(tab3dMuniAbierto); }
tab3dPintarMunis();
}
function tab3dGirado(si){ const b = tab3dQ('volver'); if (b) b.hidden = !si && !tab3dMuniAbierto; }
const tab3dEnGrande = () => !!(tab3dRaiz && tab3dRaiz.querySelector('.tab3d-mapa.tab3d-full'));
function tab3dGrande(on){
const s = tab3dRaiz && tab3dRaiz.querySelector('.tab3d-mapa'); if (!s) return;
if (on === undefined) on = !s.classList.contains('tab3d-full');
s.classList.toggle('tab3d-full', on); document.documentElement.classList.toggle('tab3d-cubre', on);
const b = tab3dQ('bgrande'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Salir' : 'Pantalla completa'; b.setAttribute('aria-label', on ? 'Salir de la pantalla completa' : 'Ver el mapa en pantalla completa');
if (on && s.requestFullscreen) s.requestFullscreen().catch(() => {});
if (!on && document.fullscreenElement === s) document.exitFullscreen().catch(() => {});
if (!on) s.scrollIntoView({ block: 'nearest' });
b.focus({ preventScroll: true });
}
const tab3dIeDe = f => String(f.dane_ie || f.institucion || 'sin');
const tab3dTiraDe = L => tab3dTira({ estados: L.reduce((a, f) => { a[f._est] = (a[f._est] || 0) + 1; return a; }, {}) });
function tab3dIes(clave){
const o = {};
tab3dFiltrar('municipio').concat(tab3dFiltrar('municipio', tab3dPublicas)).filter(f => f._m === clave).forEach(f => { const k = tab3dIeDe(f); (o[k] = o[k] || { k, t: f.institucion || 'Institución sin nombre', sedes: [] }).sedes.push(f); });
return Object.values(o).sort((a, b) => a.t.localeCompare(b.t, 'es'));
}
const tab3dSedes = n => `${tab3dEnt(n)} ${n === 1 ? 'sede' : 'sedes'}`;
function tab3dPanelIE(clave){
const ie = tab3dIes(clave).find(x => x.k === tab3dIE), d = tab3dAggMapa[clave], volver = `<button type="button" class="tab3d-btn tab3d-atras" data-ie="">‹ ${esc(d ? d.nombre : tab3dNombreMuni(clave))}</button>`;
if (!ie) return volver + '<p class="tab3d-vacio">No hay sedes de esta institución con estos filtros.</p>';
const si = ie.sedes.filter(f => f._si).length, orden = f => TAB3D_MURO.indexOf(f._est);
return volver + `<h4 class="tab3d-mnom tab3d-ienom">${esc(ie.t)}</h4><p class="tab3d-mgran"><b>${si}</b> de ${tab3dSedes(ie.sedes.length)} con obra</p>${tab3dTiraDe(ie.sedes)}
      <ul class="tab3d-sedes">${ie.sedes.slice().sort((a, b) => orden(a) - orden(b) || String(a.sede).localeCompare(b.sede, 'es')).map(f => { const m = tab3dFechaMes(f.f_terminacion);
const x = [f._niv ? 'Nivel ' + f._niv : '', f._si ? f.quien : '', f._val ? tab3dMillones(f._val) : '', f._si && m != null ? `${f.term_estimada ? 'Termina' : 'Terminó'} en ${TAB3D_MESES[m % 12].toLowerCase()} de ${Math.floor(m / 12)}` : ''].filter(Boolean);
return `<li><b>${esc(f.sede || '')}</b><span class="ts-e"><i class="tab3d-c-${tab3dClaseEstado(f._est)}"></i>${esc(f._est)}</span><small>${x.map(esc).join(' · ')}</small></li>`; }).join('')}</ul>`;
}
function tab3dElegirIE(k){
const antes = tab3dIE; tab3dIE = k; if (tab3dMapa) tab3dMapa.datos(tab3dLadrillos());
tab3dPintarMunis(); const p = tab3dQ('panel'), f = k ? p.querySelector('[data-ie=""]') : [...p.querySelectorAll('[data-ie]')].find(b => b.dataset.ie === antes);
if (k) p.scrollTop = 0; if (f) f.focus({ preventScroll: !!k });
}
function tab3dMarcarFila(c){ tab3dRaiz.querySelectorAll('.tab3d-mfila').forEach(b => b.classList.toggle('sobre', b.dataset.muni === c)); }
const tab3dTira = d => `<span class="tab3d-tira" aria-hidden="true">${TAB3D_MURO.filter(e => d.estados[e]).map(e => `<i class="tab3d-c-${tab3dClaseEstado(e)}" style="flex:${d.estados[e]} 0 0"></i>`).join('')}</span>`;
function tab3dPintarMunis(){
const p = tab3dQ('panel'); if (!p) return;
if (tab3dMuniAbierto){ p.innerHTML = tab3dIE ? tab3dPanelIE(tab3dMuniAbierto) : tab3dPanelMuni(tab3dMuniAbierto); tab3dGirado(false); return; }
const top = p.querySelector('.tab3d-mlista'), y = top ? top.scrollTop : 0, k = tab3dFoco || 'interv';
const ks = Object.keys(tab3dAggMapa).filter(c => !tab3dMuniFiltrado(c)).sort((a, b) => tab3dCuenta(tab3dAggMapa[b]).n - tab3dCuenta(tab3dAggMapa[a]).n || tab3dAggMapa[a].nombre.localeCompare(tab3dAggMapa[b].nombre, 'es'));
p.innerHTML = `<h4 class="tab3d-mt">Municipios <span>${esc(TAB3D_MAPA_TX[k])}</span></h4>
      <div class="tab3d-mlista${tab3dMunisTodos ? ' todos' : ''}">${ks.map(c => { const d = tab3dAggMapa[c]; return `<button type="button" class="tab3d-mfila" data-muni="${esc(c)}" data-k="m:${esc(c)}"><b>${esc(d.nombre)}</b><span class="tab3d-mn">${tab3dCuenta(d).tx}</span>${tab3dTira(d)}</button>`; }).join('') || '<p class="tab3d-vacio">Sin datos con estos filtros.</p>'}</div>
      ${ks.length > 6 && !tab3dMunisTodos ? `<button type="button" class="tab3d-btn tab3d-mmas" data-k="munis-todos">Ver los ${ks.length} municipios</button>` : ''}`;
const n = p.querySelector('.tab3d-mlista'); if (n) n.scrollTop = y; tab3dGirado(false);
}
function tab3dPanelMuni(clave){
const d = tab3dAggMapa[clave], nombre = d ? d.nombre : tab3dNombreMuni(clave), info = tab3dMunis.find(x => tab3dNorm(x.municipio) === clave) || {}, e = TAB3D_ETAPAS[info.etapa_corte2];
const filtrado = TAB3D_FILTROS.some(f => f.k !== 'municipio' && tab3dSel[f.k] && tab3dSel[f.k].size), suyo = tab3dFilas.some(f => f._m === clave) || tab3dPublicas.some(f => f._m === clave);
const cab = `<button type="button" class="tab3d-btn tab3d-atras" data-cerrar>‹ Todos los municipios</button><h4 class="tab3d-mnom">${esc(nombre)}</h4>`;
if (!d || !d.n) return cab + `<p class="tab3d-vacio">${clave === 'MANIZALES' ? 'Manizales tiene su propia secretaría de educación: no está en este plan.' : filtrado && tab3dAgregados.some(a => tab3dNorm(a.municipio) === clave) ? 'De este municipio solo hay totales, y no se pueden filtrar por nivel, plan, estado ni zona.' : 'No hay sedes para mostrar' + (filtrado ? ' con estos filtros.' : '.')}</p>`;
const solo = tab3dSel.municipio && tab3dSel.municipio.size === 1 && [...tab3dSel.municipio].some(v => tab3dNorm(v) === clave);
const ies = suyo ? tab3dIes(clave) : [];
return cab + `<p class="tab3d-mgran"><b>${tab3dEnt(d.si)}</b> de ${tab3dEnt(d.n)} sedes con obra</p>${tab3dTira(d)}
      <ul class="tab3d-mest">${TAB3D_MURO.filter(s => d.estados[s]).map(s => `<li><i class="tab3d-c-${tab3dClaseEstado(s)}"></i>${esc(s)}<b>${d.estados[s]}</b></li>`).join('')}</ul>
      ${suyo ? `<h4 class="tab3d-mt">Instituciones educativas <span>${ies.length}</span></h4><div class="tab3d-ies">${ies.map(x => `<button type="button" class="tab3d-mfila" data-ie="${esc(x.k)}"><b>${esc(x.t)}</b><span class="tab3d-mn"><small>${tab3dSedes(x.sedes.length)}</small></span>${tab3dTiraDe(x.sedes)}</button>`).join('')}</div>` : '<p class="tab3d-vacio tab3d-solo">De los otros municipios solo se muestran los totales.</p>'}
      <dl class="tab3d-mdl"><div><dt>Sin obra reportada</dt><dd>${tab3dEnt(d.porAtender)} <small>de ${tab3dEnt(d.niv14)} de nivel 1 a 4</small></dd></div>
        ${tab3dPublico || !tab3dFilas.some(f => f._m === clave) && tab3dPublicas.length ? '' : `<div><dt>Valor reportado</dt><dd title="${esc(tab3dMoneda(d.valor))}">${d.valor ? tab3dMillones(d.valor) : '—'}</dd></div>`}${e ? `<div><dt>Segundo corte</dt><dd>${esc(e.t)}</dd></div>` : ''}</dl>
      <div class="tab3d-mac"><button type="button" class="tab3d-btn" data-solo="${esc(clave)}">${solo ? 'Quitar el filtro' : 'Filtrar todo el tablero'}</button></div>`;
}
function tab3dElegirMuni(clave, moverFoco){
if (!clave){ tab3dCerrarPanel(); return; }
tab3dIE = ''; tab3dMuniAbierto = clave; if (tab3dMapa) tab3dMapa.datos(tab3dLadrillos()); tab3dPintarMunis(); tab3dQ('panel').scrollTop = 0; tab3dPintarLista(); if (tab3dMapa) tab3dMapa.elegir(clave);
if (moverFoco){ const b = tab3dQ('panel').querySelector('[data-cerrar]'); if (b) b.focus({ preventScroll: true }); if (innerWidth < 1100 && !tab3dEnGrande()) tab3dQ('escena').scrollIntoView({ block: 'start', behavior: tab3dQuieto() ? 'auto' : 'smooth' }); }
}
function tab3dCerrarPanel(){
if (!tab3dRaiz) return; const antes = tab3dMuniAbierto; tab3dMuniAbierto = ''; if (tab3dIE){ tab3dIE = ''; if (tab3dMapa) tab3dMapa.datos(tab3dLadrillos()); } if (tab3dMapa) tab3dMapa.elegir('');
if (!antes){ tab3dGirado(false); return; }
tab3dPintarMunis(); tab3dPintarLista(); const f = tab3dRaiz.querySelector(`.tab3d-mfila[data-muni="${antes}"]`); if (f) f.focus({ preventScroll: true });
}
function tab3dPintarPie(){
const pub = tab3dPublico ? `<p><b>Reportado por las alcaldías y la Secretaría.</b> Corte de los datos: ${esc(tab3dMeta.generado ? new Date(tab3dMeta.generado).toLocaleString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')}; las cifras cambian a medida que se reportan avances.</p>` : '';
tab3dQ('pie').innerHTML = pub + `<p><b>Universo:</b> ${esc(tab3dMeta.universo || 'Esperando los datos…')}</p>
      <p>Sin obra reportada = sedes de nivel 1 a 4 en las que la alcaldía no reporta intervención y la Secretaría no ha puesto un estado. En las sedes del plan de acción reconstrucción se cuenta el estado que pone la Secretaría.${tab3dPublico ? '' : ' Las cifras de «Avance del plan» salen del plan de acción de cada sede (tabla del plan): no cambian con las respuestas de las alcaldías, sino cuando la Secretaría actualiza el plan.'}${tab3dPublico ? '' : ' Matrícula afectada = matrícula de las sedes de nivel 1 a 4.'} Por cada sede se usa la respuesta vigente: la del corte 2 si ya respondió; si no, la del corte 1. Datos agregados, sin datos personales.${tab3dAgregados.length ? ' De los otros municipios se muestra lo mismo que ve el público: sin valores en pesos.' : ''}${tab3dMeta.cierre && !ocultarPlazo() ? ' El corte 2 cierra el ' + esc(String(tab3dMeta.cierre).slice(0, 10)) + '.' : ''}</p>`;
}
;
const AU_PASOS = [['soporte', 'Soporte', 'Alcaldía'], ['concepto', 'Concepto', 'Infraestructura'], ['decision', 'Decisión', 'Planeación'], ['firma', 'Certificado', 'Planeación'], ['entrega', 'Entrega', 'Planeación']];
const AU_FALTA = { soporte: 'Falta el soporte', concepto: 'Falta el concepto', decision: 'Falta la decisión', firma: 'Falta el certificado firmado', entrega: 'Falta entregarlo', lista: 'Autorizada' };
const AU_ALC = { soporte: 'Suba el soporte', concepto: 'En revisión', decision: 'En revisión', firma: 'Aprobada, en firma', entrega: 'Autorizada', lista: 'Autorizada' };
const AU_COLOR = { soporte: 'no', concepto: 'ambar', decision: 'ambar', firma: 'ambar', entrega: 'ok', lista: 'ok' };
let auRaiz = null, auD = null, auPaso = '', auBusca = '', auObra = false, auV = null, auId = '';
let auPasoPedido = '';
function autorizaIrPaso(paso){ auPasoPedido = AU_PASOS.some(p => p[0] === paso) ? paso : ''; irA('autoriza'); }
const auAlc = () => rol === 'alcalde';
const auN = p => auD.sedes.filter(s => s.paso === p).length;
const auSede = id => auD.sedes.find(s => s.dane_sede === id);
const auPuede = p => !!(p === 'soporte' ? auD.puede.soporte : p === 'concepto' ? auD.puede.concepto : auD.puede.decide);
const auFecha = f => { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(f) ? f + 'T12:00:00' : f); return isNaN(d) ? '' : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }); };
const auDias = f => { const n = f ? Math.floor((Date.now() - new Date(f)) / 864e5) : -1; return n < 0 ? '' : n === 0 ? 'Hoy' : n === 1 ? 'Hace 1 día' : `Hace ${n} días`; };
async function pintarAutoriza(contenedor){
const raiz = document.createElement('div');
raiz.className = 'a2'; contenedor.replaceChildren(raiz); auRaiz = raiz; auBusca = ''; auObra = false;
raiz.innerHTML = auCab() + '<p class="a2-carga" role="status">Cargando las sedes…</p>';
raiz.addEventListener('click', auClic);
raiz.addEventListener('input', ev => { if (ev.target.id === 'au-busca'){ auBusca = ev.target.value; auFilas(); } });
let r; try { r = await backend('listarAutorizaciones', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
if (raiz !== auRaiz || !raiz.isConnected) return;
if (!r.ok){
raiz.querySelector('.a2-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron cargar las sedes</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-au="otra">Reintentar</button></div>`;
return;
}
auD = r;
auPaso = AU_PASOS.map(p => p[0]).filter(p => (p !== 'soporte' || auAlc()) && auPuede(p) && auN(p))[0] || '';
if (auPasoPedido && !auAlc()){ auPaso = auPasoPedido; }
auPasoPedido = '';
auPintar();
}
const auCab = () => encabezado(auAlc() ? { icono: 'sello', titulo: 'Soportes y autorización', sub: 'Suba el documento que demuestra que la sede ya puede funcionar. La Secretaría lo revisa.' }
: { icono: 'sello', titulo: 'Autorización de sedes', sub: 'Del soporte de la alcaldía a la entrega del certificado.', acciones: '<button type="button" class="sg-btn sec" data-au="csv">Descargar</button>' });
function auPintar(){
if (!auRaiz || !auRaiz.isConnected) return;
menuConteo('autoriza', (auAlc() ? auN('soporte') : auD.sedes.filter(s => s.paso !== 'lista').length) || '');
if (!auD.sedes.length){
auRaiz.innerHTML = auCab() + `<div class="sg-vacio"><b>${auAlc() ? 'Todas sus sedes están autorizadas' : 'No hay sedes por autorizar'}</b>${auAlc() ? 'No tiene que subir nada.' : ''}</div>`;
return;
}
const ruta = auAlc() ? [['soporte', 'Suba el soporte', auN('soporte'), ''], ['revision', 'En revisión', auN('concepto') + auN('decision') + auN('firma'), ''], ['lista', 'Autorizadas', auN('entrega') + auN('lista'), '']]
: [...AU_PASOS.map(p => [p[0], p[1], auN(p[0]), p[2]]), ['lista', 'Autorizadas', auN('lista'), 'Trámite terminado']];
const obra = auD.sedes.filter(auConObra).length;
auRaiz.innerHTML = auCab() + `<div class="au-ruta n${ruta.length}" role="group" aria-label="Filtrar por paso">${ruta.map(([k, t, n, q], i) =>
`<button type="button" class="au-r${k === 'lista' ? ' fin' : ''}${n ? '' : ' cero'}" data-au-p="${k}" aria-pressed="${auPaso === k}"><i aria-hidden="true">${k === 'lista' ? '✓' : i + 1}</i><b>${av2Num(n)}</b><span>${t}</span>${q ? `<small>${k !== 'lista' && k !== 'soporte' && n && auPuede(k) ? 'Le toca a usted' : q}</small>` : ''}</button>`).join('')}</div>
      <div class="a2-barra"><div class="sg-chips"><button type="button" class="sg-chip" data-au-p="" aria-pressed="${!auPaso && !auObra}">Todas <span class="c">${av2Num(auD.sedes.length)}</span></button>
          ${obra ? `<button type="button" class="sg-chip" data-au="obra" aria-pressed="${auObra}">Obra terminada, sin soporte <span class="c">${obra}</span></button>` : ''}</div>
        <input type="search" id="au-busca" value="${esc(auBusca)}" placeholder="Buscar sede${auAlc() ? '' : ' o municipio'}" aria-label="Buscar sede${auAlc() ? '' : ' o municipio'}"></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja au-hoja"><thead><tr><th>Sede</th><th>Estudiantes</th><th>Qué falta</th><th>Último paso</th></tr></thead><tbody id="au-filas"></tbody></table></div>
      <p class="a2-nota" id="au-nota" role="status"></p>`;
auFilas();
}
const auConObra = s => s.paso === 'soporte' && s.obra === 'Terminada';
const auEnPaso = s => !auPaso || s.paso === auPaso || (auAlc() && (auPaso === 'revision' ? ['concepto', 'decision', 'firma'].includes(s.paso) : auPaso === 'lista' && s.paso === 'entrega'));
function auVer(){
const q = normalizar(auBusca);
return auD.sedes.filter(s => (auObra ? auConObra(s) : auEnPaso(s)) && (!q || normalizar([s.sede, s.institucion, s.municipio, s.dane_sede].join(' ')).includes(q)))
.sort((a, b) => String(a.fecha || '9').localeCompare(String(b.fecha || '9')) || b.matricula - a.matricula);
}
function auFilas(){
const ver = auVer();
document.getElementById('au-filas').innerHTML = ver.map(s => `<tr class="click" data-k="${s.dane_sede}">
        <td><button type="button" class="a2-nom" aria-label="Abrir ${esc(s.sede)}">${esc(s.sede)}</button><small>${auAlc() ? '' : esc(av2Nombre(s.municipio)) + ' · '}${esc(s.institucion)}</small></td>
        <td class="au-est">${av2Num(s.matricula)}<em> estudiantes</em></td>
        <td><span class="sg-etiqueta ${AU_COLOR[s.paso]}">${(auAlc() ? AU_ALC : AU_FALTA)[s.paso]}</span>${auConObra(s) ? '<small>Obra terminada</small>' : ''}</td>
        <td class="a2-ult">${auDias(s.fecha) || 'Sin trámite'}</td></tr>`).join('') || `<tr class="a2-nada"><td colspan="4">${auBusca ? 'Ninguna sede coincide con la búsqueda.' : 'No hay sedes en este paso.'}</td></tr>`;
document.getElementById('au-nota').textContent = ver.length ? `${av2Num(ver.length)} ${ver.length === 1 ? 'sede' : 'sedes'} · ${av2Num(ver.reduce((a, s) => a + s.matricula, 0))} estudiantes.` : '';
}
function auAbrir(id){
auId = id;
const s = auSede(id);
auV = ventana({ titulo: s.sede, sub: `${auAlc() ? '' : av2Nombre(s.municipio) + ' · '}${s.institucion} · DANE ${s.dane_sede}`, ancho: 760, html: '<div class="au-ficha"></div>', alCerrar: () => { auV = null; auPintar(); } });
auV.el.addEventListener('click', auClic);
auV.el.addEventListener('change', auCambio);
auFicha();
}
const auQ = sel => auV.el.querySelector(sel);
const auOps = (l, vacio) => `<option value="">${vacio}</option>` + l.map(x => `<option>${esc(x)}</option>`).join('');
const auCampo = (k, t, html) => `<div class="au-c" data-c="${k}"><label for="au-${k}">${t}</label>${html}</div>`;
const auRadios = (k, t, l) => `<div class="au-c" data-c="${k}"><span class="au-t" id="au-${k}-t">${t}</span><div class="au-rad" role="radiogroup" aria-labelledby="au-${k}-t">${l.map(([v, x]) => `<label><input type="radio" name="au-${k}" value="${v}"><span>${x}</span></label>`).join('')}</div></div>`;
const auBoton = (a, t, cl) => `<button type="button" class="sg-btn ${cl || 'prim'}" data-au="${a}">${t}</button>`;
const auSubir = (a, t, acepta) => `<label class="sg-btn prim au-sub"><input type="file" data-au-f="${a}" accept="${acepta}"><span>${t}</span></label>`;
function auFicha(aviso){
const s = auSede(auId), orden = AU_PASOS.map(p => p[0]), va = s.paso === 'lista' ? 5 : orden.indexOf(s.paso);
const dec = s.decisiones[s.decisiones.length - 1], con = s.conceptos.filter(c => !c.historico).pop();
const cont = { soporte: auSoporte(s), concepto: auConcepto(s, va > 1 ? con : null), decision: auDecision(s, va > 2 ? dec : null), firma: auFirma(s), entrega: auEntrega(s) };
const ver = !auAlc() ? orden : va > 3 ? ['soporte', 'entrega'] : ['soporte'];
auQ('.au-ficha').innerHTML = `${aviso ? `<p class="au-ok" role="status">${aviso}</p>` : ''}
      <p class="au-dat"><span class="sg-etiqueta ${AU_COLOR[s.paso]}">${(auAlc() ? AU_ALC : AU_FALTA)[s.paso]}</span> ${av2Num(s.matricula)} estudiantes · ${esc(s.nivel || 'Sin nivel')} · ${esc(s.modalidad || 'Sin modalidad')}${s.obra ? ` · Obra: ${esc(s.obra.toLowerCase())}` : ''}</p>
      ${va === 0 && dec && dec.decision === 'NO' ? `<p class="au-no"><b>Todavía no se autoriza (${auFecha(dec.fecha)}).</b> ${esc(dec.motivo)}</p>` : ''}
      <ol class="au-pasos">${AU_PASOS.filter(p => ver.includes(p[0])).map(([k, t, q]) => { const i = orden.indexOf(k), e = i < va ? 'hecho' : i === va ? 'ahora' : 'luego';
return `<li class="${e}"${e === 'ahora' ? ' aria-current="step"' : ''}><i aria-hidden="true">${e === 'hecho' ? '✓' : ver.indexOf(k) + 1}</i><div><h3>${auAlc() && k === 'entrega' ? 'Certificado' : t}${auAlc() ? '' : ` <small>${q}</small>`}</h3>${cont[k] || ''}</div></li>`; }).join('')}</ol>`;
}
const auToca = (s, p, html) => (s.paso !== p ? '' : auPuede(p) ? html : `<p class="au-esp">Lo hace ${AU_PASOS.find(x => x[0] === p)[2]}.</p>`);
function auSoporte(s){
const l = s.soportes.map(x => `<li><button type="button" class="au-arch" data-au="bajar" data-id="${esc(x.id)}">${ic('documento')}<span><b>${esc(x.tipo)}</b><small>${esc(x.por)} · ${auFecha(x.fecha)}</small></span></button></li>`).join('');
const abre = ['soporte', 'concepto', 'decision'].includes(s.paso) && auPuede('soporte');
return (l ? `<ul class="au-archs">${l}</ul>` : '') + (!abre ? '' : `${l ? '<details class="au-ant"><summary>Agregar otro documento</summary>' : ''}<div class="au-f">${auCampo('tipo', '¿Qué documento es?', `<select id="au-tipo">${auOps(auD.listas.soporte, 'Elija…')}</select>`)}
      ${auSubir('soporte', 'Elegir el archivo', '.pdf,.jpg,.jpeg,.png')}<p class="au-ay">PDF o foto, de hasta 10 MB.</p></div>${l ? '</details>' : ''}`);
}
const auCon1 = c => `<p><b>${esc(c.concepto)}</b>${[c.emite, auFecha(c.fecha_concepto)].filter(Boolean).map(x => ' · ' + esc(x)).join('')}</p>${c.agua || c.luz || c.acceso ? `<p><small>${[c.agua && 'Agua: ' + c.agua, c.luz && 'Luz: ' + c.luz, c.acceso && 'Acceso: ' + c.acceso].filter(Boolean).map(esc).join(' · ')}</small></p>` : ''}<p>${esc(c.observacion)}</p>`;
function auConcepto(s, con){
if (auAlc()) return '';
if (con) return auCon1(con);
const viejo = s.conceptos.filter(c => c.historico).pop(), L = auD.listas;
return (viejo ? `<details class="au-ant"><summary>Concepto anterior: ${esc(viejo.concepto)}</summary>${auCon1(viejo)}</details>` : '')
+ auToca(s, 'concepto', `<div class="au-f">${auRadios('concepto', '¿La sede puede funcionar?', (L.concepto || ['Apta', 'Parcial', 'No apta']).map(x => [x, x]))}
      <div class="au-c" data-c="observacion"><label for="au-observacion">Observación</label><div class="au-frases">${auD.observaciones.map((o, i) => `<button type="button" data-au="frase" data-i="${i}">${esc(o)}</button>`).join('')}</div>
        <textarea id="au-observacion" rows="3" maxlength="1500"></textarea></div>
      <div class="au-2">${auCampo('emite', 'Quién emite el concepto', `<select id="au-emite">${auOps(L.emite, 'Elija…')}</select>`)}${auCampo('fecha_concepto', 'Fecha del concepto', '<input type="date" id="au-fecha_concepto" min="2026-08-10">')}</div>
      <div class="au-3">${auCampo('agua', 'Agua', `<select id="au-agua">${auOps(L.servicio, 'Sin dato')}</select>`)}${auCampo('luz', 'Luz', `<select id="au-luz">${auOps(L.servicio, 'Sin dato')}</select>`)}${auCampo('acceso', 'Acceso', `<select id="au-acceso">${auOps(L.acceso, 'Sin dato')}</select>`)}</div>
      ${auBoton('concepto', 'Guardar el concepto')}</div>`);
}
function auDecision(s, d){
if (auAlc()) return '';
if (d) return `<p><b>${d.tipo === 'ALTERNA' ? 'Sí, en una sede alterna' : 'Sí, vuelve a su sede'}</b> · ${auFecha(d.fecha)}${d.tipo === 'ALTERNA' ? `<br>${esc(d.sede_alterna)}` : ''}</p>`;
const con = s.conceptos.filter(c => !c.historico).pop();
return auToca(s, 'decision', `<div class="au-f">${auRadios('decision', '¿Se autoriza?', [...(con && con.concepto === 'No apta' ? [] : [['SEDE', 'Sí, vuelve a su sede']]), ['ALTERNA', 'Sí, en una sede alterna'], ['NO', 'Todavía no']])}
      <div data-si="ALTERNA" hidden>${auCampo('sede_alterna', 'Sede alterna y dirección', '<input type="text" id="au-sede_alterna" maxlength="300">')}</div>
      <div data-si="NO" hidden>${auCampo('motivo', '¿Qué falta? La alcaldía lo va a leer', '<textarea id="au-motivo" rows="3" maxlength="600"></textarea>')}</div>${auBoton('decidir', 'Guardar la decisión')}</div>`);
}
const auTipo = s => (s.decisiones[s.decisiones.length - 1] || {}).tipo;
function auFirma(s){
if (auAlc()) return '';
const c = s.cert;
if (s.paso !== 'firma') return c && c.firmado ? `<p>Firmado y cargado el ${auFecha(c.firmado)}${c.n > 1 ? `, con ${c.n} sedes` : ''}.</p>${auBoton('bajar-cert', 'Ver el certificado', 'sec')}` : '';
if (c) return auToca(s, 'firma', `<div class="au-f"><p>Generado el ${auFecha(c.generado)}${c.n > 1 ? `, con ${c.n} sedes` : ''}. Imprímalo, pase a firmas y suba el escaneado. Al subirlo, ${c.n > 1 ? 'las sedes quedan autorizadas' : 'la sede queda autorizada'} en el plan.</p>
      <div class="au-bs">${auSubir('firmado', 'Subir el certificado firmado', '.pdf')}${auBoton('reimprimir', 'Imprimir', 'sec')}</div></div>`);
const otras = auD.sedes.filter(x => x !== s && x.paso === 'firma' && !x.cert && x.municipio === s.municipio && auTipo(x) === auTipo(s));
return auToca(s, 'firma', `<div class="au-f">${otras.length ? `<div><span class="au-t">Incluir también en este certificado</span>${otras.map(x => `<label class="au-otra"><input type="checkbox" value="${x.dane_sede}" checked> ${esc(x.sede)}</label>`).join('')}</div>` : ''}
      <details class="au-ant" data-c="firmantes"><summary>Firman: ${auD.firmantes.map(f => esc(f.nombre)).join(', ')}</summary>${[0, 1, 2, 3].map(i => { const f = auD.firmantes[i] || {}; return `<div class="au-3 au-fir">${[['nombre', 'Nombre'], ['cargo', 'Cargo'], ['area', 'Dependencia']].map(([k, t]) => `<label>${t}<input type="text" data-fi="${i}" data-fk="${k}" value="${esc(f[k] || '')}"></label>`).join('')}</div>`; }).join('')}</details>
      ${auBoton('generar', 'Generar e imprimir')}</div>`);
}
function auEntrega(s){
const c = s.cert;
if (auAlc()) return c && c.firmado ? `<p>La sede ya está autorizada.</p>${auBoton('bajar-cert', 'Descargar el certificado')}` : '';
if (s.paso === 'lista') return c && c.entregado ? `<p>A ${esc(c.entregado_a)} · ${esc(c.medio)} · ${auFecha(c.entregado)}</p>` : '';
return auToca(s, 'entrega', `<div class="au-f"><div class="au-2">${auCampo('entregado_a', '¿A quién se le entregó?', '<input type="text" id="au-entregado_a" maxlength="150">')}${auCampo('medio', '¿Cómo?', `<select id="au-medio">${auOps(auD.listas.medio || ['Correo', 'En físico'], 'Elija…')}</select>`)}</div>${auBoton('entregar', 'Registrar la entrega')}</div>`);
}
const auVal = k => { const e = auQ('#au-' + k); return e ? e.value.trim() : ''; };
const auRad = k => { const e = auQ(`[name="au-${k}"]:checked`); return e ? e.value : ''; };
function auError(r){
if (auV) auV.el.querySelectorAll('.au-err').forEach(x => x.remove());
const c = r.campo && auV && auQ(`[data-c="${r.campo}"]`);
if (!c) return avisar(r.error || 'No se pudo guardar.', 'error');
if (c.tagName === 'DETAILS') c.open = true;
c.insertAdjacentHTML('beforeend', `<p class="au-err" role="alert">${esc(r.error)}</p>`);
const i = c.querySelector('input,select,textarea'); if (i) i.focus();
}
async function auEnviar(accion, datos, btn, aviso){
const soltar = ocupar(btn, 'Guardando…'), id = auId;
let r; try { r = await backend(accion, Object.assign({ token: sesion.token }, datos)); } catch (err) { r = { ok: false, error: err.message }; }
if (typeof soltar === 'function') soltar();
if (!r.ok){ auError(r); return null; }
(r.sedes || []).forEach(s => { const i = auD.sedes.findIndex(x => x.dane_sede === s.dane_sede); if (i >= 0) auD.sedes[i] = s; else auD.sedes.push(s); });
if (auV && auId === id){ auFicha(aviso); const ok = auQ('.au-ok'); if (ok) ok.scrollIntoView({ block: 'nearest' }); } else auPintar();
return r;
}
function auLeer(f, soloPdf){
if (f.size > 10485760) return Promise.reject(new Error('El archivo pasa de 10 MB. Escanéelo en blanco y negro.'));
if (!(soloPdf ? /\.pdf$/i : /\.(pdf|jpe?g|png)$/i).test(f.name)) return Promise.reject(new Error(soloPdf ? 'Debe ser un PDF.' : 'Suba un PDF o una foto (JPG o PNG).'));
return new Promise((si, no) => { const l = new FileReader(); l.onload = () => si(String(l.result).split(',')[1]); l.onerror = () => no(new Error('No se pudo leer el archivo.')); l.readAsDataURL(f); });
}
async function auCambio(ev){
const t = ev.target;
if (t.name === 'au-decision') auV.el.querySelectorAll('[data-si]').forEach(x => { x.hidden = x.dataset.si !== t.value; });
if (!t.dataset.auF || !t.files[0]) return;
const f = t.files[0], caja = t.closest('label'), firmado = t.dataset.auF === 'firmado';
if (!firmado && !auVal('tipo')){ t.value = ''; return auError({ campo: 'tipo', error: 'Elija primero qué documento es.' }); }
let b64; try { b64 = await auLeer(f, firmado); } catch (err) { t.value = ''; return avisar(err.message, 'error'); }
t.value = '';
if (firmado) await auEnviar('subirCertificadoSede', { id_certificado: auSede(auId).cert.id, contenido_b64: b64 }, caja, 'Certificado cargado. La sede quedó autorizada en el plan.');
else await auEnviar('subirSoporteSede', { dane_sede: auId, tipo: auVal('tipo'), contenido_b64: b64 }, caja, auAlc() ? 'Documento recibido. La Secretaría lo va a revisar.' : 'Documento cargado.');
}
async function auBajar(datos, btn){
const soltar = ocupar(btn, 'Abriendo…');
try {
const r = await backend('descargarArchivoSede', Object.assign({ token: sesion.token }, datos));
if (!r.ok) return avisar(r.error, 'error');
const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.contenido_b64), c => c.charCodeAt(0))], { type: r.mime || 'application/pdf' }));
const a = document.createElement('a'); a.href = url; a.download = r.nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
} catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); } finally { if (typeof soltar === 'function') soltar(); }
}
async function auClic(ev){
const t = ev.target, p = t.closest('[data-au-p]'), b = t.closest('[data-au]'), fila = t.closest('tr[data-k]');
if (p){ const k = p.dataset.auP; auPaso = auPaso === k ? '' : k; auObra = false; auPintar(); auRaiz.querySelector(`[data-au-p="${auPaso}"]`).focus(); return; }
if (fila) return auAbrir(fila.dataset.k);
if (!b) return;
const s = auD && auId && auSede(auId);
switch (b.dataset.au){
case 'otra': return pintarAutoriza(auRaiz.parentElement);
case 'obra': auObra = !auObra; auPaso = ''; return auPintar();
case 'csv': return auD && descargarCSV(`autorizacion_sedes_${hoyArchivo()}.csv`, ['Municipio', 'Institución', 'Sede', 'DANE de la sede', 'Estudiantes', 'Nivel', 'Modalidad', 'Estado de la obra', 'Qué falta', 'Último paso'],
auVer().map(x => [x.municipio, x.institucion, x.sede, x.dane_sede, x.matricula, x.nivel, x.modalidad, x.obra, AU_FALTA[x.paso], String(x.fecha || '').slice(0, 10)]));
case 'bajar': return auBajar({ id_soporte: b.dataset.id }, b);
case 'bajar-cert': return auBajar({ id_certificado: s.cert.id }, b);
case 'frase': { const a = auQ('#au-observacion'), x = auD.observaciones[b.dataset.i]; if (!a.value.includes(x)) a.value = (a.value.trim() + ' ' + x).trim(); return a.focus(); }
case 'concepto': return auEnviar('guardarConceptoSede', { dane_sede: auId, concepto: { concepto: auRad('concepto'), observacion: auVal('observacion'), emite: auVal('emite'), fecha_concepto: auVal('fecha_concepto'), agua: auVal('agua'), luz: auVal('luz'), acceso: auVal('acceso') } }, b, 'Concepto guardado. Sigue la decisión de Planeación.');
case 'decidir': { const d = auRad('decision'); if (!d) return auError({ campo: 'decision', error: 'Elija una opción.' });
return auEnviar('decidirAutorizacion', { dane_sede: auId, decision: d === 'NO' ? 'NO' : 'SI', tipo: d === 'NO' ? '' : d, sede_alterna: auVal('sede_alterna'), motivo: auVal('motivo') }, b, d === 'NO' ? 'Guardado. La alcaldía verá qué falta.' : 'Decisión guardada. Falta el certificado.'); }
case 'generar': { const firmantes = [0, 1, 2, 3].map(i => Object.fromEntries(['nombre', 'cargo', 'area'].map(k => [k, auQ(`[data-fi="${i}"][data-fk="${k}"]`).value.trim()]))).filter(f => f.nombre);
const r = await auEnviar('generarCertificadoSede', { sedes: [auId, ...[...auV.el.querySelectorAll('.au-otra input:checked')].map(x => x.value)], firmantes }, b, 'Certificado listo para firmar.');
if (r) imprimirCertSede(r.certificado); return; }
case 'reimprimir': { const r = await auEnviar('generarCertificadoSede', { id_certificado: s.cert.id }, b); if (r) imprimirCertSede(r.certificado); return; }
case 'entregar': return auEnviar('entregarCertificadoSede', { id_certificado: s.cert.id, entregado_a: auVal('entregado_a'), medio: auVal('medio') }, b, 'Entrega registrada. El trámite terminó.');
}
}
;
const CS_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const CS_INICIO = 'La Secretaría de Educación del Departamento de Caldas, en su calidad de Entidad Territorial Certificada en Educación, en ejercicio de las competencias asignadas por la normatividad vigente,';
const CS_MODELO = {
SEDE: {
titulo: 'Certificación de condiciones para la prestación del servicio educativo presencial', hoja: '21.59cm 27.94cm',
antes: m => `Con fundamento en los informes de evaluación, visitas técnicas, reportes y certificaciones emitidos por el Consejo Municipal de Gestión del Riesgo de Desastres y demás autoridades competentes en materia de gestión del riesgo, respecto de las sedes educativas ubicadas en el municipio de ${m}, se evidencia que las sedes relacionadas a continuación no presentan afectaciones estructurales que comprometan la seguridad de la comunidad educativa ni impidan el desarrollo normal de las actividades académicas presenciales.`,
tabla: 'Relación de Instituciones Educativas y Sedes Evaluadas', cols: ['Institución Educativa', 'Sede Educativa', 'Código DANE', 'Observaciones'], anchos: [21, 22, 17, 40],
despues: ['En consecuencia, y de conformidad con los conceptos técnicos emitidos por las autoridades competentes, la respectiva Institución Educativa podrá retornar y/o continuar con el desarrollo de sus actividades académicas presenciales.',
'La presente certificación se expide teniendo como sustento la información técnica y los conceptos emitidos por las entidades competentes en materia de gestión del riesgo (Alcaldías), y se emite para los fines administrativos, académicos y legales a que haya lugar.']
},
ALTERNA: {
titulo: 'Certificación de autorización para la utilización temporal de sede alterna', hoja: '21.59cm 33.02cm',
antes: m => `Con fundamento en la solicitud presentada por la Institución Educativa ubicada en el municipio de ${m}, la documentación aportada para acreditar la disponibilidad del inmueble, los informes, conceptos técnicos y demás soportes allegados por las autoridades competentes, esta Secretaría verificó las condiciones generales del espacio propuesto para la prestación temporal del servicio educativo.`,
tabla: 'Relación de Instituciones Educativas y Sedes Alternas Autorizadas', cols: ['Institución Educativa', 'Sede Educativa Afectada', 'Código DANE', 'Sede Alterna Autorizada'], anchos: [25, 26, 17, 32],
despues: ['En consecuencia, y de conformidad con la información técnica y documental evaluada, esta Secretaría de Educación autoriza la utilización temporal de la sede alterna anteriormente relacionada para la prestación del servicio educativo, mientras subsistan las circunstancias que impiden el funcionamiento normal de la sede educativa afectada o hasta tanto esta Secretaría disponga lo contrario.',
'La presente autorización se otorga bajo el entendido de que el inmueble cumple con las condiciones básicas de seguridad, habitabilidad, accesibilidad y disponibilidad requeridas para el desarrollo de las actividades académicas, de acuerdo con la información suministrada por la Institución Educativa y las autoridades competentes.',
'Igualmente, la Institución Educativa deberá garantizar la adecuada prestación del servicio educativo y adoptar las medidas necesarias para la protección y bienestar de los estudiantes, docentes y demás integrantes de la comunidad educativa.',
'La presente certificación se expide con fundamento en la documentación allegada por la Institución Educativa, así como en los conceptos, certificaciones e informes emitidos por las autoridades competentes, y se emite para los fines administrativos, académicos y legales a que haya lugar.']
}
};
function csFecha(iso){
const d = new Date(new Date(iso).getTime() - 5 * 36e5), n = d.getUTCDate();
return `Se expide en la ciudad de Villamaría, ${n === 1 ? 'al primer día' : `a los ${n} días`} del mes de ${CS_MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}.`;
}
function csHtml(c){
const M = CS_MODELO[c.tipo] || CS_MODELO.SEDE, p = t => `<p>${esc(t)}</p>`;
return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><base href="${esc(location.href.split(/[?#]/)[0])}"><title>Certificado ${esc(av2Nombre(c.municipio))} ${esc(c.id)}</title><style>
      @page{size:${M.hoja};margin:0} *{box-sizing:border-box} body{margin:0;font:10.5pt/1.25 Arial,Helvetica,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .cab,.pie{position:fixed;left:0;width:100%} .cab{top:0} .pie{bottom:0} .cab img,.pie img{display:block;width:100%}
      .hoja{width:100%;border-collapse:collapse} .hoja>thead>tr>td{height:3.6cm} .hoja>tfoot>tr>td{height:3.1cm} .hoja>tbody>tr>td{padding:0 2.5cm;vertical-align:top}
      h1{font-size:12pt;text-align:center;text-transform:uppercase;margin:0 0 12pt} h2{font-size:11pt;text-align:center;margin:10pt 0} h3{font-size:11pt;margin:12pt 0 6pt} p{margin:0 0 8pt;text-align:justify}
      .t{width:100%;border-collapse:collapse;margin:0 0 12pt;font-size:9.5pt;line-height:1.25} .t th,.t td{border:.75pt solid #000;padding:5pt;text-align:center;vertical-align:middle;overflow-wrap:anywhere} .t td:last-child{text-align:left} .t tr{break-inside:avoid}
      .f{display:grid;grid-template-columns:1fr 1fr;gap:36pt 20pt;margin-top:40pt} .fin{break-inside:avoid} .f b{display:block} .f div{font-size:10.5pt;line-height:1.3}
    </style></head><body><div class="cab"><img src="img/cert-encabezado.webp" alt=""></div><div class="pie"><img src="img/cert-pie.webp" alt=""></div>
    <table class="hoja"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
      <h1>${esc(M.titulo)}</h1>${p(CS_INICIO)}<h2>CERTIFICA QUE:</h2>${p(M.antes(av2Nombre(c.municipio)))}<h3>${esc(M.tabla)}</h3>
      <table class="t"><thead><tr>${M.cols.map((x, i) => `<th style="width:${M.anchos[i]}%">${esc(x)}</th>`).join('')}</tr></thead>
        <tbody>${c.sedes.map(s => `<tr><td>${esc(s.institucion)}</td><td>${esc(s.sede)}</td><td>${esc(s.dane_sede)}</td><td>${esc(s.texto)}</td></tr>`).join('')}</tbody></table>
      ${M.despues.slice(0, -1).map(p).join('')}
      <div class="fin">${p(M.despues[M.despues.length - 1])}${p(csFecha(c.fecha))}<div class="f">${c.firmantes.map(f => `<div><b>${esc(f.nombre)}</b>${esc(f.cargo)}<br>${esc(f.area)}</div>`).join('')}</div></div>
    </td></tr></tbody></table></body></html>`;
}
async function imprimirCertSede(c){
const previo = document.getElementById('marcoCertSede'); if (previo) previo.remove();
const marco = document.createElement('iframe');
marco.id = 'marcoCertSede'; marco.title = 'Certificado para imprimir'; marco.setAttribute('aria-hidden', 'true');
marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
document.body.appendChild(marco);
const doc = marco.contentDocument;
doc.open(); doc.write(csHtml(c)); doc.close();
await Promise.all([...doc.images].map(i => i.decode().catch(() => {})));
marco.contentWindow.focus(); marco.contentWindow.print();
}
;
let donRaiz = null, donLista = [], donFiltro = 'todos', donBusca = '';
async function pintarDonantes(contenedor){
const raiz = document.createElement('div');
raiz.className = 'a2 don'; contenedor.replaceChildren(raiz); donRaiz = raiz; donBusca = '';
raiz.innerHTML = donEncabezado() + '<p class="a2-carga" role="status">Cargando los donantes…</p>';
raiz.addEventListener('click', donClic);
raiz.addEventListener('input', ev => { if (ev.target.id === 'don-busca'){ donBusca = ev.target.value; donFilas(); } });
let r; try { r = await backend('listarDonantes2', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
if (raiz !== donRaiz || !raiz.isConnected) return;
if (!r.ok){
raiz.querySelector('.a2-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron cargar los donantes</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-don="otra">Reintentar</button></div>`;
return;
}
donLista = donReunir(r);
donPintar();
}
const donEncabezado = () => encabezado({ icono: 'donante', titulo: 'Donantes', sub: 'Empresas, fundaciones y personas que apoyan la reconstrucción, con las sedes que ayudan.',
acciones: '<button type="button" class="sg-btn sec" data-don="csv">Descargar</button>' });
const donHay = c => !!(c.representante || c.celular || c.correo || c.direccion);
const donCon = x => x.contactos.some(donHay);
function donReunir(r){
const por = {};
const de = (nombre, tipo) => { const k = normalizar(nombre) || 'sin'; return (por[k] = por[k] || { k, nombre: nombre || 'Sin nombre', tipo, contactos: [], sedes: [], valor: 0, munis: new Set() }); };
r.donantes.forEach(d => { const x = de(d.nombre, d.tipo); x.contactos.push(d); x.munis.add(d.municipio); });
r.aportes.forEach(a => { const x = de(a.nombre, a.tipo); x.sedes.push(a); x.munis.add(a.municipio); x.valor += Number(a.valor) || 0; });
Object.values(por).forEach(x => x.contactos.sort((a, b) => donHay(b) - donHay(a)));
return Object.values(por).sort((a, b) => b.valor - a.valor || b.sedes.length - a.sedes.length || a.nombre.localeCompare(b.nombre, 'es'));
}
function donPintar(){
menuConteo('donantes', donLista.length || '');
if (!donLista.length){
donRaiz.innerHTML = donEncabezado() + '<div class="sg-vacio"><b>Todavía no hay donantes</b>Aparecerán cuando las alcaldías los registren en el corte 2.</div>';
return;
}
const con = donLista.filter(donCon).length, sin = donLista.length - con, sedes = new Set(donLista.flatMap(x => x.sedes.map(s => s.dane_sede))).size;
const cifra = (n, t, s, x) => `<div class="vd-k"><span class="vd-k-n${x || ''}">${n}</span><span class="vd-k-l">${t}</span><span class="vd-k-s">${s}</span></div>`;
const chip = (k, t, n) => `<button type="button" class="sg-chip" data-don-f="${k}" aria-pressed="${donFiltro === k}">${t} <span class="c">${n}</span></button>`;
donRaiz.innerHTML = donEncabezado() + `<div class="vd a2-vd don-vd"><div class="vd-kpi">${cifra(av2Num(donLista.length), 'donantes', `${av2Num(con)} con contacto`)}
        ${cifra(av2Num(sedes), 'sedes apoyadas', 'según las alcaldías')}
        ${cifra('$ ' + av2Num(donLista.reduce((a, x) => a + x.valor, 0)), 'en aportes', 'reportados en el corte 2', ' cif-plata')}</div></div>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar">${chip('todos', 'Todos', donLista.length)}${chip('con', 'Con contacto', con)}${sin ? chip('sin', 'Falta el contacto', sin) : ''}</div>
        <input type="search" id="don-busca" placeholder="Buscar donante o municipio" aria-label="Buscar donante o municipio"></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja don-hoja"><thead><tr><th>Donante</th><th>Contacto</th><th>Municipios</th><th>Sedes</th><th>Aporte</th></tr></thead><tbody id="don-filas"></tbody></table></div>
      <p class="a2-nota" id="don-nota" role="status"></p>`;
donFilas();
}
function donVer(){
const q = normalizar(donBusca);
return donLista.filter(x => (donFiltro === 'todos' || (donFiltro === 'con') === donCon(x)) && (!q || normalizar([x.nombre, ...x.munis].join(' ')).includes(q)));
}
const donValor = v => (v ? '$ ' + av2Num(v) : 'Sin valor aún');
function donFilas(){
const ver = donVer();
document.getElementById('don-filas').innerHTML = ver.map(x => {
const c = x.contactos[0], ms = [...x.munis].map(av2Nombre);
return `<tr class="click" data-k="${esc(x.k)}"><td><button type="button" class="a2-nom" aria-label="Abrir ${esc(x.nombre)}">${esc(x.nombre)}</button><small>${esc(x.tipo)}</small></td>
        <td>${donCon(x) ? `${esc(c.representante || 'Sin nombre')}<small>${esc(c.celular || c.correo || c.direccion)}</small>` : '<span class="sg-etiqueta a2-et res">Falta el contacto</span>'}</td>
        <td>${esc(ms.length > 2 ? `${ms.slice(0, 2).join(', ')} y ${ms.length - 2} más` : ms.join(', '))}</td>
        <td>${x.sedes.length} ${x.sedes.length === 1 ? 'sede' : 'sedes'}</td><td>${donValor(x.valor)}</td></tr>`;
}).join('') || '<tr class="a2-nada"><td colspan="5">Ningún donante coincide con la búsqueda.</td></tr>';
document.getElementById('don-nota').textContent = ver.length < donLista.length ? `${ver.length} de ${donLista.length} donantes.`
: donLista.some(x => !donCon(x)) ? 'Falta el contacto cuando la alcaldía no lo escribió: es un dato opcional.' : '';
}
function donVentana(k){
const x = donLista.find(y => y.k === k); if (!x) return;
const enl = c => [c.celular && `<a href="tel:${esc(c.celular)}">${esc(c.celular)}</a>`, c.correo && `<a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a>`, c.direccion && esc(c.direccion)].filter(Boolean).join(' · ');
const lista = (items, vacio) => (items.length ? `<ul class="don-c">${items.map(i => `<li><b>${i[0]}</b><span>${i[1]}</span><small>${i[2]}</small></li>`).join('')}</ul>` : `<p class="a2-nota">${vacio}</p>`);
ventana({ titulo: x.nombre, sub: `${x.tipo} · ${donValor(x.valor)}`, ancho: 760, html: `<div class="a2"><h3 class="don-h">Persona de contacto</h3>
      ${lista(x.contactos.map(c => [esc(c.representante || (donHay(c) ? 'Sin nombre' : 'Sin datos de contacto')), enl(c), 'Registrado por la alcaldía de ' + esc(av2Nombre(c.municipio))]), 'El corte 1 no pedía el contacto. La alcaldía lo puede escribir en el corte 2.')}
      <h3 class="don-h">Sedes que apoya</h3>${lista(x.sedes.map(s => [esc(s.sede), donValor(s.valor), `${esc(av2Nombre(s.municipio))} · ${esc(s.estado || 'Sin estado')} · corte ${s.corte}`]), 'La alcaldía lo registró, pero todavía no lo asignó a una sede.')}</div>` });
}
function donClic(ev){
const t = ev.target, f = t.closest('[data-don-f]'), fila = t.closest('tr[data-k]'), b = t.closest('[data-don]');
if (f){ donFiltro = f.dataset.donF; donRaiz.querySelectorAll('[data-don-f]').forEach(x => x.setAttribute('aria-pressed', x === f)); donFilas(); }
else if (fila) donVentana(fila.dataset.k);
else if (b && b.dataset.don === 'otra') pintarDonantes(donRaiz.parentElement);
else if (b && donLista.length) donDescargar();
}
function donDescargar(){
const filas = donVer().flatMap(x => (x.sedes.length ? x.sedes : [{ municipio: [...x.munis][0], corte: 2 }]).map(s => {
const c = x.contactos.find(y => y.municipio === s.municipio) || x.contactos[0] || {};
return [x.nombre, x.tipo, c.representante || '', c.celular || '', c.correo || '', c.direccion || '', s.municipio, s.sede || '', s.dane_sede || '', s.valor == null ? '' : s.valor, s.estado || '', s.corte];
}));
descargarCSV(`donantes_${hoyArchivo()}.csv`, ['Donante', 'Tipo', 'Persona de contacto', 'Teléfono', 'Correo', 'Dirección', 'Municipio', 'Sede', 'DANE de la sede', 'Valor del aporte', 'Estado de la obra', 'Corte'], filas);
}
;
(function () {
'use strict';
const TIPOS = ['Donante privado'];
const URL_MAPA = 'data/caldas_mapa.json?v=1';
const TEXTO_DATOS = 'Autorizo a la Secretaría de Educación de Caldas a usar estos datos solo para gestionar esta postulación.';
const TEXTO_CERRADO = 'Cerrado al público hasta el visto bueno de Jurídica';
const ESTADOS = { RECIBIDA: ['Recibida', 'ambar'], ASIGNADA: ['Asignada', 'ok'], NO_ASIGNADA: ['No asignada', 'no'] };
const ETAPAS = [['Planeación', 'fecha_planeacion'], ['Contratación', 'fecha_contratacion'], ['Ejecución', 'fecha_ejecucion'], ['Terminación', 'fecha_terminacion']];
const quieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const nom = s => String(s || '').toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|La|Las|Los|Y)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
const num = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const fecha = f => { if (!f) return ''; const d = new Date(/^\d{4}-\d\d-\d\d$/.test(f) ? f + 'T12:00:00' : f); return isNaN(d) ? '' : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }); };
const llave = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const etiqueta = e => { const x = ESTADOS[e] || [e, 'gris']; return `<span class="sg-etiqueta ${x[1]}">${esc(x[0])}</span>`; };
let cat = null, catHora = 0;
let geo = null;
let tok = '', correo = '';
let pub = null, main = null, muni = '', sedeSel = null, destino = '', gen = 0;
async function pedirCatalogo(forzar) {
if (!forzar && cat && Date.now() - catHora < 60000) return cat;
let r; try { r = await backend('adopteCatalogo', {}); } catch (err) { r = { ok: false, error: 'No se pudo contactar el servidor.' }; }
if (r && r.ok) { cat = r; catHora = Date.now(); }
return r;
}
async function adopteEnlaceIngreso(cont) {
const p = cont && cont.querySelector('.in-adopte');
if (!p) return;
const r = await pedirCatalogo(false);
if (r && r.ok && r.abierto === true && p.isConnected) p.hidden = false;
}
function adopteAbrir() {
if (!pub) {
pub = document.createElement('div');
pub.className = 'adp'; pub.id = 'adp'; pub.hidden = true;
pub.innerHTML = `<header class="adp-cab"><a class="adp-marca" href="#adopte" aria-label="Adopte una sede, Secretaría de Educación de Caldas"><img src="img/logo-ingreso.png" alt="Gobierno de Caldas, Secretaría de Educación"><span><b>Adopte una sede</b><small>Reconstrucción de sedes educativas</small></span></a>
        <button type="button" class="sg-btn sec" data-ad="salir">Ir al ingreso</button></header><main class="adp-main" id="adp-main" tabindex="-1"></main>`;
document.body.appendChild(pub);
main = pub.querySelector('#adp-main');
pub.addEventListener('click', clicPub);
pub.addEventListener('submit', enviarPub);
pub.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.cuenta) contar(e.target); });
}
if (!pub.hidden) return;
pub.hidden = false;
['v-login', 'v-shell'].forEach(id => { const e = document.getElementById(id); if (e) e.inert = true; });
document.documentElement.style.overflow = 'hidden';
muni = ''; sedeSel = null; destino = '';
pub.scrollTop = 0;
vistaCatalogo(true);
}
function adopteCerrar() {
if (!pub || pub.hidden) return;
gen++; pub.hidden = true;
['v-login', 'v-shell'].forEach(id => { const e = document.getElementById(id); if (e) e.inert = false; });
document.documentElement.style.overflow = '';
}
const ADOPTE_VISIBLE = false;
function revisarHash() { if (ADOPTE_VISIBLE && location.hash === '#adopte') adopteAbrir(); else adopteCerrar(); }
window.addEventListener('hashchange', revisarHash);
setTimeout(revisarHash, 0);
function poner(html, foco) {
main.innerHTML = html;
if (foco !== false) { const h = main.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } pub.scrollTop = 0; }
}
const volver = (t, a) => `<button type="button" class="adp-volver" data-ad="${a || 'catalogo'}"><span aria-hidden="true">←</span> ${t || 'Volver al catálogo'}</button>`;
async function vistaCatalogo(primera) {
const mi = ++gen;
poner('<p class="adp-carga" role="status">Cargando las sedes…</p>', false);
const r = await pedirCatalogo(true);
if (mi !== gen || !pub || pub.hidden) return;
if (!r || !r.ok) {
poner(`<div class="sg-vacio" role="alert"><b>No se pudo cargar el catálogo</b><p>${esc((r && r.error) || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-ad="catalogo">Reintentar</button></div>`);
return;
}
if (r.abierto !== true) {
poner(`<div class="sg-vacio adp-cerrado"><h1>Todavía no está abierto</h1><p>«Adopte una sede» abrirá cuando la Secretaría de Educación lo anuncie.</p><button type="button" class="sg-btn sec" data-ad="salir">Ir al ingreso</button></div>`);
return;
}
if (!geo) { try { geo = await (await fetch(URL_MAPA)).json(); } catch (e) { geo = { munis: [], ancho: 560, alto: 424.4 }; } if (mi !== gen) return; }
pintarCatalogo(primera);
}
function pintarCatalogo(primera) {
const n = cat.sedes.length;
poner(`<section class="adp-intro"><div><h1>Adopte una sede</h1>
        <p>Apoye la reconstrucción de una sede educativa afectada por el sismo del 10 de agosto de 2026. Usted se postula y la Secretaría de Educación decide; ninguna sede se asigna automáticamente.</p>
        <div class="adp-acc"><button type="button" class="sg-btn sec" data-ad="mias">Ya me postulé</button></div></div>
        <div class="vd adp-vd"><div class="vd-kpi"><div class="vd-k" role="status"><span class="vd-k-n">${num(n)}</span><span class="vd-k-l">${n === 1 ? 'sede disponible' : 'sedes disponibles'}</span></div></div></div></section>
      ${n ? `<section aria-labelledby="adp-h-cat"><h2 id="adp-h-cat" class="adp-h2">Elija una sede</h2>
        <div class="adp-filtro"><div class="adp-mapa" id="adp-mapa"></div><div class="adp-lado"><p class="adp-ay">Filtre por municipio. Toque un municipio del mapa o uno de los botones.</p><div class="sg-chips" id="adp-chips" role="group" aria-label="Filtrar por municipio"></div></div></div>
        <p class="adp-nota" id="adp-nota" role="status" aria-live="polite"></p><div class="adp-tarjetas" id="adp-tarjetas"></div></section>`
: '<div class="sg-vacio"><b>No hay sedes disponibles ahora</b>Vuelva más adelante: el catálogo se actualiza solo.</div>'}`, primera !== false);
if (n) { dibujarMapa(); pintarFiltro(); }
}
function dibujarMapa() {
const por = {}, max = Math.max(1, ...cat.por_municipio.map(x => x.n));
cat.por_municipio.forEach(x => { por[llave(x.municipio)] = x; });
const caja = document.getElementById('adp-mapa');
caja.innerHTML = `<svg viewBox="0 0 ${geo.ancho} ${geo.alto}" role="group" aria-label="Mapa de los municipios de Caldas con sedes disponibles">${geo.munis.map(m => {
const x = por[llave(m.name)];
return x ? `<path class="adp-m on" data-muni="${esc(x.municipio)}" d="${m.d}" tabindex="0" role="button" aria-pressed="${llave(muni) === llave(x.municipio)}" aria-label="${esc(nom(x.municipio))}: ${x.n} ${x.n === 1 ? 'sede' : 'sedes'}" style="fill-opacity:${(.35 + .65 * x.n / max).toFixed(2)}"/>`
: `<path class="adp-m" d="${m.d}" aria-hidden="true"/>`; }).join('')}<g class="adp-et" aria-hidden="true"></g></svg>`;
const g = caja.querySelector('.adp-et'), svg = caja.querySelector('svg');
caja.querySelectorAll('.adp-m.on').forEach(p => {
const b = p.getBBox(), x = por[llave(p.dataset.muni)];
g.insertAdjacentHTML('beforeend', `<text x="${(b.x + b.width / 2).toFixed(1)}" y="${(b.y + b.height / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central">${x.n}</text>`);
});
svg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.muni) { e.preventDefault(); elegirMuni(e.target.dataset.muni); } });
}
function pintarFiltro() {
const chip = (k, t, c) => `<button type="button" class="sg-chip" data-muni="${esc(k)}" aria-pressed="${llave(muni) === llave(k)}">${esc(t)} <span class="c">${c}</span></button>`;
document.getElementById('adp-chips').innerHTML = chip('', 'Todos', cat.sedes.length) + cat.por_municipio.map(x => chip(x.municipio, nom(x.municipio), x.n)).join('');
document.querySelectorAll('#adp-mapa .adp-m.on').forEach(p => p.setAttribute('aria-pressed', String(llave(p.dataset.muni) === llave(muni))));
document.querySelectorAll('#adp-mapa .adp-m.on').forEach(p => p.classList.toggle('sel', llave(p.dataset.muni) === llave(muni)));
const ver = cat.sedes.filter(s => !muni || llave(s.municipio) === llave(muni)).sort((a, b) => nom(a.municipio).localeCompare(nom(b.municipio), 'es') || a.sede.localeCompare(b.sede, 'es'));
document.getElementById('adp-nota').textContent = `${num(ver.length)} ${ver.length === 1 ? 'sede' : 'sedes'}${muni ? ' en ' + nom(muni) : ''}.`;
document.getElementById('adp-tarjetas').innerHTML = ver.map(s => `<article class="adp-t" aria-labelledby="adp-s-${s.dane_sede}">
        <h3 id="adp-s-${s.dane_sede}">${esc(s.sede)}</h3>
        <p class="adp-t-sub">${esc(s.institucion)}</p>
        <p class="adp-t-dat"><span>${esc(nom(s.municipio))}</span><span>${esc(s.zona || 'Sin zona')}</span><span>${num(s.matricula)} estudiantes</span></p>
        <p><span class="sg-etiqueta ambar">${esc(s.nivel_afectacion || 'Sin nivel')}</span></p>
        ${s.necesita && s.necesita.length ? `<div class="adp-nec"><span class="adp-nec-t">Qué necesita</span><ul>${s.necesita.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <button type="button" class="sg-btn prim" data-ad="interesa" data-dane="${esc(s.dane_sede)}" aria-label="Me interesa: ${esc(s.sede)}">Me interesa</button></article>`).join('');
}
function elegirMuni(m) { muni = llave(m) === llave(muni) ? '' : m; pintarFiltro(); }
function pedirCorreo(aviso, valor) {
poner(`${volver()}<section class="adp-paso" aria-labelledby="adp-h"><h1 id="adp-h">${destino === 'mias' ? 'Vea sus postulaciones' : 'Confirme su correo'}</h1>
      ${sedeSel && destino !== 'mias' ? `<p class="adp-sede">Sede: <b>${esc(sedeSel.sede)}</b> · ${esc(nom(sedeSel.municipio))}</p>` : ''}
      <p>Le enviamos un código de 6 dígitos para confirmar que el correo es suyo.</p>
      ${aviso ? `<p class="adp-aviso" role="alert">${esc(aviso)}</p>` : ''}
      <form class="adp-form" id="adp-f-correo" novalidate><div class="adp-c"><label for="adp-correo">Su correo</label>
        <input type="email" id="adp-correo" autocomplete="email" inputmode="email" maxlength="120" value="${esc(valor || '')}" aria-describedby="adp-e-correo"><p class="adp-err" id="adp-e-correo" role="alert" hidden></p></div>
        <button type="submit" class="sg-btn prim">Enviar el código</button></form></section>`);
const i = document.getElementById('adp-correo'); if (i && matchMedia('(hover: hover)').matches) i.focus();
}
function pedirCodigo(mail, aviso) {
poner(`${volver('Cambiar el correo', 'correo')}<section class="adp-paso" aria-labelledby="adp-h"><h1 id="adp-h">Escriba el código</h1>
      <p>Lo enviamos a <b>${esc(mail)}</b>. Vale 10 minutos. Si no llega, mire en la carpeta de spam.</p>
      ${aviso ? `<p class="adp-aviso" role="status">${esc(aviso)}</p>` : ''}
      <form class="adp-form" id="adp-f-codigo" novalidate data-correo="${esc(mail)}"><div class="adp-c"><label for="adp-codigo">Código de 6 dígitos</label>
        <input type="text" id="adp-codigo" class="adp-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-describedby="adp-e-codigo"><p class="adp-err" id="adp-e-codigo" role="alert" hidden></p></div>
        <div class="adp-bs"><button type="submit" class="sg-btn prim">Confirmar</button><button type="button" class="sg-btn sec" data-ad="reenviar" data-correo="${esc(mail)}">Enviar otro código</button></div></form></section>`);
const i = document.getElementById('adp-codigo'); if (i && matchMedia('(hover: hover)').matches) i.focus();
}
const errGeneral = (id, t) => { const e = document.getElementById(id); if (e) { e.textContent = t; e.hidden = !t; } };
function formulario(errores, valores, aviso) {
const v = valores || {}, e = {}; (errores || []).forEach(x => { if (!e[x.campo]) e[x.campo] = x.mensaje; });
const c = (k, t, ctl, ay) => `<div class="adp-c${e[k] ? ' mal' : ''}"><label for="adp-${k}">${t}</label>${ctl}${ay ? `<p class="adp-ay" id="adp-a-${k}">${ay}</p>` : ''}<p class="adp-err" id="adp-e-${k}" role="alert"${e[k] ? '' : ' hidden'}>${esc(e[k] || '')}</p></div>`;
const d = k => `aria-describedby="${(ayudas[k] ? 'adp-a-' + k + ' ' : '') + 'adp-e-' + k}"${e[k] ? ' aria-invalid="true"' : ''}`;
const ayudas = { celular: 1, mensaje: 1 };
poner(`${volver()}<section class="adp-paso" aria-labelledby="adp-h"><h1 id="adp-h">Postúlese a esta sede</h1>
      <div class="adp-resumen"><b>${esc(sedeSel.sede)}</b><span>${esc(sedeSel.institucion)} · ${esc(nom(sedeSel.municipio))} · ${num(sedeSel.matricula)} estudiantes</span></div>
      <p class="adp-ay">Su correo: <b>${esc(correo)}</b></p>
      ${aviso || e.dane_sede ? `<p class="adp-aviso" role="alert">${esc(e.dane_sede || aviso)}</p>` : ''}
      <form class="adp-form" id="adp-f-post" novalidate>
        <input type="hidden" id="adp-tipo" value="${esc(TIPOS[0])}">
        ${c('nombre', 'Nombre de la empresa, fundación o persona', `<input type="text" id="adp-nombre" maxlength="120" autocomplete="organization" value="${esc(v.nombre || '')}" ${d('nombre')}>`)}
        ${c('representante', 'Persona de contacto', `<input type="text" id="adp-representante" maxlength="120" autocomplete="name" value="${esc(v.representante || '')}" ${d('representante')}>`)}
        ${c('celular', 'Celular', `<input type="tel" id="adp-celular" inputmode="numeric" maxlength="10" autocomplete="tel-national" value="${esc(v.celular || '')}" ${d('celular')}>`, '10 dígitos, empieza por 3.')}
        ${c('mensaje', 'Mensaje (opcional)', `<textarea id="adp-mensaje" rows="4" maxlength="500" data-cuenta="adp-cuenta" ${d('mensaje')}>${esc(v.mensaje || '')}</textarea>`, '<span id="adp-cuenta">' + (500 - String(v.mensaje || '').length) + '</span> letras disponibles. Cuéntenos cómo quiere apoyar.')}
        <div class="adp-c${e.acepta_datos ? ' mal' : ''}"><label class="adp-chk"><input type="checkbox" id="adp-acepta"${v.acepta_datos ? ' checked' : ''} aria-describedby="adp-e-acepta_datos"${e.acepta_datos ? ' aria-invalid="true"' : ''}><span>${TEXTO_DATOS}</span></label>
          <p class="adp-err" id="adp-e-acepta_datos" role="alert"${e.acepta_datos ? '' : ' hidden'}>${esc(e.acepta_datos || '')}</p></div>
        <button type="submit" class="sg-btn prim" id="adp-enviar">Enviar la postulación</button></form></section>`);
const mal = main.querySelector('.adp-c.mal'); if (mal) { const i = mal.querySelector('input,select,textarea'); if (i) i.focus(); }
}
function contar(t) { const c = document.getElementById(t.dataset.cuenta); if (c) c.textContent = 500 - t.value.length; }
async function vistaMias() {
const mi = ++gen;
poner('<p class="adp-carga" role="status">Buscando sus postulaciones…</p>', false);
let r; try { r = await backend('adopteMias', { token: tok }); } catch (err) { r = { ok: false, error: err.message }; }
if (mi !== gen || !pub || pub.hidden) return;
if (!r.ok) {
if (r.sesion === false) { tok = ''; destino = 'mias'; return pedirCorreo('Su verificación venció. Confirme su correo de nuevo.', correo); }
return poner(`${volver()}<div class="sg-vacio" role="alert"><b>No se pudieron cargar sus postulaciones</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p></div>`);
}
const t = x => `<article class="adp-t adp-mia" aria-labelledby="adp-m-${esc(x.id_postulacion)}"><div class="adp-mia-cab"><h3 id="adp-m-${esc(x.id_postulacion)}">${esc(x.sede)}</h3>${etiqueta(x.estado)}</div>
      <p class="adp-t-sub">${esc(x.institucion)} · ${esc(nom(x.municipio))}</p>
      <p class="adp-ay">${esc(x.tipo)} · Enviada el ${esc(fecha(x.fecha))}</p>
      ${x.estado === 'RECIBIDA' ? '<p>La Secretaría la está revisando. Aquí verá la decisión.</p>' : ''}
      ${x.estado === 'NO_ASIGNADA' ? `<p class="adp-motivo"><b>Motivo:</b> ${esc(x.motivo || 'Sin motivo escrito.')}</p>` : ''}
      ${x.estado === 'ASIGNADA' ? `<p><b>Esta sede quedó asignada a usted.</b></p>${x.avance ? `<dl class="adp-av"><dt>Estado de la obra</dt><dd>${esc(x.avance.estado_obra || 'Sin estado')}</dd>${ETAPAS.map(([k, c]) => `<dt>${k}</dt><dd>${esc(fecha(x.avance[c]) || 'Sin fecha aún')}</dd>`).join('')}</dl>` : ''}` : ''}</article>`;
poner(`${volver()}<section aria-labelledby="adp-h"><h1 id="adp-h">Sus postulaciones</h1><p class="adp-ay">Correo: <b>${esc(r.correo || correo)}</b></p>
      ${r.postulaciones.length ? `<div class="adp-tarjetas">${r.postulaciones.map(t).join('')}</div>` : '<div class="sg-vacio"><b>Todavía no tiene postulaciones</b>Elija una sede en el catálogo y use «Me interesa».</div>'}</section>`);
}
async function clicPub(ev) {
const b = ev.target.closest('[data-ad]'), m = ev.target.closest('[data-muni]');
if (m && !b) return elegirMuni(m.dataset.muni);
if (!b) return;
switch (b.dataset.ad) {
case 'salir': history.replaceState(null, '', location.pathname + location.search); return adopteCerrar();
case 'catalogo': return vistaCatalogo();
case 'correo': return pedirCorreo('', correo);
case 'interesa': sedeSel = cat.sedes.find(s => s.dane_sede === b.dataset.dane) || null; if (!sedeSel) return; destino = 'post'; return tok ? formulario() : pedirCorreo();
case 'mias': destino = 'mias'; return tok ? vistaMias() : pedirCorreo();
case 'reenviar': return solicitar(b.dataset.correo, b, true);
}
}
async function solicitar(mail, btn, reenvio) {
const soltar = ocupar(btn, 'Enviando…');
let r; try { r = await backend('adopteSolicitarCodigo', { correo: mail }); } catch (err) { r = { ok: false, error: err.message }; }
if (typeof soltar === 'function') soltar();
if (!r.ok) {
if (r.cerrado) { cat = null; return vistaCatalogo(); }
if (reenvio) return avisar(r.error || 'No se pudo enviar el código.', 'error');
errGeneral('adp-e-correo', r.error || 'No se pudo enviar el código.'); const i = document.getElementById('adp-correo'); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); }
return;
}
pedirCodigo(mail, reenvio ? 'Enviamos otro código.' : '');
}
async function enviarPub(ev) {
ev.preventDefault();
const f = ev.target, btn = f.querySelector('button[type=submit]');
if (f.id === 'adp-f-correo') {
const mail = document.getElementById('adp-correo').value.trim().toLowerCase(); correo = mail;
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { errGeneral('adp-e-correo', 'Escriba un correo válido.'); return document.getElementById('adp-correo').focus(); }
errGeneral('adp-e-correo', ''); return solicitar(mail, btn, false);
}
if (f.id === 'adp-f-codigo') {
const mail = f.dataset.correo, cod = document.getElementById('adp-codigo').value.replace(/\D/g, '');
if (cod.length !== 6) { errGeneral('adp-e-codigo', 'Escriba los 6 dígitos del código.'); return document.getElementById('adp-codigo').focus(); }
const soltar = ocupar(btn, 'Confirmando…');
let r; try { r = await backend('adopteValidarCodigo', { correo: mail, codigo: cod }); } catch (err) { r = { ok: false, error: err.message }; }
if (typeof soltar === 'function') soltar();
if (!r.ok) { errGeneral('adp-e-codigo', r.error || 'Código inválido o vencido.'); return document.getElementById('adp-codigo').focus(); }
tok = r.token; correo = r.correo || mail;
return destino === 'mias' ? vistaMias() : sedeSel ? formulario() : vistaCatalogo();
}
if (f.id === 'adp-f-post') {
const v = { tipo: document.getElementById('adp-tipo').value, nombre: document.getElementById('adp-nombre').value.trim(), representante: document.getElementById('adp-representante').value.trim(),
celular: document.getElementById('adp-celular').value.replace(/\D/g, ''), mensaje: document.getElementById('adp-mensaje').value.trim(), acepta_datos: document.getElementById('adp-acepta').checked };
const soltar = ocupar(btn, 'Enviando…');
let r; try { r = await backend('adoptePostular', Object.assign({ token: tok, dane_sede: sedeSel.dane_sede }, v)); } catch (err) { r = { ok: false, error: err.message, sinConfirmar: !!(err && err.sinConfirmar) }; }
if (typeof soltar === 'function') soltar();
if (r.ok) {
const p = r.postulacion; cat = null;
return poner(`<section class="adp-paso adp-listo" aria-labelledby="adp-h"><h1 id="adp-h">Recibimos su postulación</h1>
          <p><b>${esc(p.sede)}</b> · ${esc(nom(p.municipio))} ${etiqueta(p.estado)}</p>
          <p>La Secretaría compara a los interesados y decide. Vuelva con su correo y un código para ver la decisión y el avance de la obra.</p>
          <div class="adp-bs"><button type="button" class="sg-btn prim" data-ad="mias">Ver mis postulaciones</button><button type="button" class="sg-btn sec" data-ad="catalogo">Volver al catálogo</button></div></section>`);
}
if (r.cerrado) { cat = null; return vistaCatalogo(); }
if (r.sesion === false) { tok = ''; return pedirCorreo('Su verificación venció. Confirme su correo de nuevo.', correo); }
if ((r.errores || []).some(x => x.campo === 'dane_sede')) cat = null;
return formulario(r.errores && r.errores.length ? r.errores : [], v, r.errores && r.errores.length ? 'Revise los datos marcados.' : (r.error || 'No se pudo enviar la postulación.'));
}
}
let raiz = null, D = null, memo = {}, filtro = 'con', ventanaSede = null, dane = '';
async function pintarAdopte(contenedor) {
const r0 = document.createElement('div');
r0.className = 'a2 adi'; contenedor.replaceChildren(r0); raiz = r0; filtro = 'con';
r0.innerHTML = cabeza() + '<p class="a2-carga" role="status">Cargando las postulaciones…</p>';
r0.addEventListener('click', clicInt);
await cargar();
}
const cabeza = () => encabezado({ icono: 'donante', titulo: 'Adopte una sede', sub: 'Empresas, fundaciones y personas que se postulan para apoyar sedes libres. La Secretaría decide.',
acciones: '<button type="button" class="sg-btn sec" data-adi="otra">Actualizar</button>' });
async function cargar() {
const mi = raiz;
let r; try { r = await backend('adopteListar', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
if (mi !== raiz || !mi.isConnected) return;
if (!r.ok) {
mi.innerHTML = cabeza() + `<div class="sg-vacio" role="alert"><b>No se pudieron cargar las postulaciones</b><p>${esc(r.error || 'No se pudo consultar el servidor.')}</p><button type="button" class="sg-btn prim" data-adi="otra">Reintentar</button></div>`;
return;
}
ponerD(r); pintarInt();
}
function ponerD(r) { D = r; r.sedes.forEach(s => { memo[s.dane_sede] = s; }); }
function filas() {
const por = {};
D.sedes.forEach(s => { por[s.dane_sede] = { dane: s.dane_sede, sede: s.sede, institucion: s.institucion, municipio: s.municipio, matricula: s.matricula, nivel: s.nivel_afectacion, libre: true, posts: [] }; });
D.postulaciones.forEach(p => { const f = por[p.dane_sede] || (por[p.dane_sede] = { dane: p.dane_sede, sede: p.sede, institucion: (memo[p.dane_sede] || {}).institucion || '', municipio: p.municipio, matricula: (memo[p.dane_sede] || {}).matricula ?? null, nivel: (memo[p.dane_sede] || {}).nivel_afectacion || '', libre: false, posts: [] }); f.posts.push(p); });
Object.values(por).forEach(f => { f.pend = f.posts.filter(p => p.estado === 'RECIBIDA').length; f.asig = f.posts.some(p => p.estado === 'ASIGNADA'); });
return Object.values(por);
}
const ver = () => filas().filter(f => filtro === 'con' ? f.pend > 0 : filtro === 'sin' ? f.libre && !f.pend : filtro === 'asig' ? f.asig : true)
.sort((a, b) => b.pend - a.pend || nom(a.municipio).localeCompare(nom(b.municipio), 'es') || a.sede.localeCompare(b.sede, 'es'));
function pintarInt() {
if (!raiz || !raiz.isConnected) return;
const F = filas(), pend = D.postulaciones.filter(p => p.estado === 'RECIBIDA').length;
menuConteo('adopte', pend || '', !!pend);
const chip = (k, t, n) => `<button type="button" class="sg-chip" data-adi-f="${k}" aria-pressed="${filtro === k}">${t} <span class="c">${n}</span></button>`;
const cifra = (n, t, s) => `<div class="vd-k"><span class="vd-k-n">${num(n)}</span><span class="vd-k-l">${t}</span><span class="vd-k-s">${s}</span></div>`;
raiz.innerHTML = cabeza() + `<div class="adi-estado"><span class="sg-etiqueta ${D.abierto ? 'ok' : 'ambar'}">${D.abierto ? 'Abierto al público' : TEXTO_CERRADO}</span></div>
      <div class="vd a2-vd"><div class="vd-kpi">${cifra(D.libres, D.libres === 1 ? 'sede libre' : 'sedes libres', 'en el catálogo')}${cifra(D.postulaciones.length, 'postulaciones', 'en total')}
        ${cifra(pend, 'por decidir', 'estado «Recibida»')}${cifra(F.filter(f => f.asig).length, F.filter(f => f.asig).length === 1 ? 'sede asignada' : 'sedes asignadas', 'salen del catálogo')}</div></div>
      <details class="adi-criterio"><summary>¿Qué sedes están libres?</summary><p>${esc(D.criterio)}</p></details>
      <div class="a2-barra"><div class="sg-chips" role="group" aria-label="Filtrar sedes">${chip('con', 'Con interesados', F.filter(f => f.pend).length)}${chip('sin', 'Sin interesados', F.filter(f => f.libre && !f.pend).length)}${chip('asig', 'Asignadas', F.filter(f => f.asig).length)}${chip('todas', 'Todas', F.length)}</div></div>
      <div class="sg-tabla"><table class="sg-hoja a2-hoja adi-hoja"><thead><tr><th>Sede</th><th>Estudiantes</th><th>Nivel</th><th>Interesados</th></tr></thead><tbody id="adi-filas"></tbody></table></div>
      <p class="a2-nota" id="adi-nota" role="status"></p>`;
pintarFilas();
}
function pintarFilas() {
const v = ver();
document.getElementById('adi-filas').innerHTML = v.map(f => `<tr class="click" data-k="${esc(f.dane)}">
        <td><button type="button" class="a2-nom" aria-label="Abrir ${esc(f.sede)}">${esc(f.sede)}</button><small>${esc(nom(f.municipio))}${f.institucion ? ' · ' + esc(f.institucion) : ''}</small></td>
        <td class="adi-est">${f.matricula == null ? '—' : num(f.matricula)}<em> estudiantes</em></td>
        <td>${f.nivel ? esc(f.nivel) : '—'}</td>
        <td>${f.asig ? '<span class="sg-etiqueta ok">Asignada</span>' : f.pend ? `<span class="sg-etiqueta ambar">${f.pend} por decidir</span>` : '<span class="sg-etiqueta gris">Ninguno</span>'}</td></tr>`).join('')
|| '<tr class="a2-nada"><td colspan="4">No hay sedes en este filtro.</td></tr>';
document.getElementById('adi-nota').textContent = v.length ? `${num(v.length)} ${v.length === 1 ? 'sede' : 'sedes'}.` : '';
}
const esAdmin = () => rol === 'admin';
function fichaSede() {
const f = filas().find(x => x.dane === dane); if (!f || !ventanaSede) return;
const orden = { RECIBIDA: 0, ASIGNADA: 1, NO_ASIGNADA: 2 };
const ps = f.posts.slice().sort((a, b) => orden[a.estado] - orden[b.estado] || String(a.fecha).localeCompare(String(b.fecha)));
const hay = ps.some(p => p.estado === 'RECIBIDA');
ventanaSede.cuerpo.innerHTML = `<div class="adi-ficha">
      <p class="adi-dat">${f.matricula == null ? '' : num(f.matricula) + ' estudiantes · '}${esc(f.nivel || 'Sin nivel')}${f.asig ? ' · <b>Ya está asignada</b>' : ''}</p>
      ${!esAdmin() && hay ? '<p class="adi-solo">Solo el Administrador asigna o no asigna una sede.</p>' : ''}
      ${ps.length ? `<div class="adi-lado">${ps.map(p => `<article class="adi-p ${p.estado.toLowerCase()}" data-id="${esc(p.id_postulacion)}" aria-label="Postulación de ${esc(p.nombre)}">
          <div class="adi-p-cab"><h3>${esc(p.nombre)}</h3>${etiqueta(p.estado)}</div>
          <dl><dt>Tipo</dt><dd>${esc(p.tipo)}</dd><dt>Contacto</dt><dd>${esc(p.representante)}</dd>
            <dt>Celular</dt><dd><a href="tel:${esc(p.celular)}">${esc(p.celular)}</a></dd><dt>Correo</dt><dd><a href="mailto:${esc(p.correo)}">${esc(p.correo)}</a></dd>
            <dt>Enviada</dt><dd>${esc(fecha(p.fecha))}</dd><dt>Mensaje</dt><dd>${p.mensaje ? esc(p.mensaje) : '<span class="adi-nd">Sin mensaje</span>'}</dd>
            ${p.estado !== 'RECIBIDA' ? `<dt>Decidió</dt><dd>${esc(p.decidio || '—')} · ${esc(fecha(p.fecha_decision))}</dd>${p.motivo ? `<dt>Motivo</dt><dd>${esc(p.motivo)}</dd>` : ''}` : ''}</dl>
          ${esAdmin() && p.estado === 'RECIBIDA' ? `<div class="adi-acc"><button type="button" class="sg-btn prim" data-adi="asignar" data-id="${esc(p.id_postulacion)}">Asignar esta sede</button>
            <button type="button" class="sg-btn sec" data-adi="no" data-id="${esc(p.id_postulacion)}">No asignar</button></div>
            <div class="adi-no" hidden><label for="adi-m-${esc(p.id_postulacion)}">Motivo (lo va a leer el interesado)</label><textarea id="adi-m-${esc(p.id_postulacion)}" rows="3" maxlength="500"></textarea>
              <p class="adi-err" role="alert" hidden></p><button type="button" class="sg-btn prim" data-adi="no-guardar" data-id="${esc(p.id_postulacion)}">Guardar: no asignada</button></div>` : ''}</article>`).join('')}</div>`
: '<p class="adi-nd">Esta sede todavía no tiene postulaciones.</p>'}</div>`;
}
function abrirSede(k) {
const f = filas().find(x => x.dane === k); if (!f) return;
dane = k;
ventanaSede = ventana({ titulo: f.sede, sub: `${nom(f.municipio)}${f.institucion ? ' · ' + f.institucion : ''} · DANE ${f.dane}`, ancho: 980, html: '', alCerrar: () => { ventanaSede = null; if (raiz && raiz.isConnected) pintarInt(); } });
ventanaSede.el.addEventListener('click', clicInt);
fichaSede();
}
async function decidir(id, decision, motivo, btn) {
const soltar = ocupar(btn, 'Guardando…');
let r; try { r = await backend('adopteDecidir', { token: sesion.token, id_postulacion: id, decision, motivo }); } catch (err) { r = { ok: false, error: err.message }; }
if (typeof soltar === 'function') soltar();
if (!r.ok) {
const art = ventanaSede && ventanaSede.el.querySelector(`[data-id="${id}"]`), e = art && art.querySelector('.adi-err');
if (e && r.campo === 'motivo') { e.textContent = r.error; e.hidden = false; art.querySelector('textarea').focus(); } else avisar(r.error || 'No se pudo guardar la decisión.', 'error');
return;
}
ponerD(r); avisar(decision === 'ASIGNADA' ? 'Sede asignada. Las demás postulaciones quedaron como «No asignada».' : 'Quedó como «No asignada».', 'ok');
fichaSede();
}
async function clicInt(ev) {
const t = ev.target, b = t.closest('[data-adi]'), c = t.closest('[data-adi-f]'), fila = t.closest('tr[data-k]');
if (c) { filtro = c.dataset.adiF; raiz.querySelectorAll('[data-adi-f]').forEach(x => x.setAttribute('aria-pressed', String(x === c))); return pintarFilas(); }
if (fila && !b) return abrirSede(fila.dataset.k);
if (!b) return;
const id = b.dataset.id;
switch (b.dataset.adi) {
case 'otra': raiz.innerHTML = cabeza() + '<p class="a2-carga" role="status">Cargando las postulaciones…</p>'; return cargar();
case 'no': { const art = b.closest('.adi-p'), caja = art.querySelector('.adi-no'); caja.hidden = false; art.querySelector('.adi-acc').hidden = true; return caja.querySelector('textarea').focus(); }
case 'no-guardar': { const m = document.getElementById('adi-m-' + id).value.trim(), e = b.closest('.adi-no').querySelector('.adi-err');
if (!m) { e.textContent = 'Escriba el motivo: el interesado lo va a leer.'; e.hidden = false; return document.getElementById('adi-m-' + id).focus(); }
return decidir(id, 'NO_ASIGNADA', m, b); }
case 'asignar': {
const p = D.postulaciones.find(x => x.id_postulacion === id), otras = D.postulaciones.filter(x => x.dane_sede === p.dane_sede && x.estado === 'RECIBIDA' && x.id_postulacion !== id).length;
const si = await confirmar({ titulo: 'Asignar esta sede', html: `<p>La sede <b>${esc(p.sede)}</b> se asigna a:</p><p><b>${esc(p.nombre)}</b></p><p>${otras ? `Las otras ${otras} postulaciones pendientes pasan a «No asignada» y la sede sale del catálogo.` : 'La sede sale del catálogo.'}</p>`, aceptar: 'Asignar' });
if (si) return decidir(id, 'ASIGNADA', '', b);
return;
}
}
}
window.pintarAdopte = pintarAdopte;
window.adopteEnlaceIngreso = adopteEnlaceIngreso;
window.adopteAbrir = adopteAbrir;
})();
;
(function () {
'use strict';
let capa = null, cuerpo = null;
function publicoAbrir() {
if (!capa) {
capa = document.createElement('div');
capa.className = 'pub'; capa.id = 'pub'; capa.hidden = true;
capa.innerHTML = `<header class="pub-cab"><a class="pub-marca" href="#publico" aria-label="Mapa público de la reconstrucción de sedes, Secretaría de Educación de Caldas"><img src="img/logo-ingreso.png" alt=""><span><b>Reconstrucción de sedes</b><small>Mapa público · Reportado por las alcaldías</small></span></a>
        <a class="pub-salir" href="#">Ir al ingreso</a></header><main class="pub-main" id="pub-main" tabindex="-1"></main>`;
document.body.appendChild(capa);
cuerpo = capa.querySelector('#pub-main');
}
if (!capa.hidden) return;
capa.hidden = false;
['v-login', 'v-shell'].forEach(id => { const e = document.getElementById(id); if (e) e.inert = true; });
document.documentElement.style.overflow = 'hidden';
document.title = 'Mapa público — Reconstrucción de sedes';
detenerTablero3D();
document.querySelectorAll('.tab3d').forEach(n => { if (!cuerpo.contains(n)) n.remove(); });
tab3dModoPublico(true);
pintarTablero3D(cuerpo);
capa.scrollTop = 0;
cuerpo.focus({ preventScroll: true });
}
function publicoCerrar() {
if (!capa || capa.hidden) return;
detenerTablero3D();
tab3dModoPublico(false);
cuerpo.innerHTML = '';
capa.hidden = true;
['v-login', 'v-shell'].forEach(id => { const e = document.getElementById(id); if (e) e.inert = false; });
document.documentElement.style.overflow = '';
if (typeof pintar === 'function') pintar();
}
function revisarHash() { if (location.hash === '#publico') publicoAbrir(); else publicoCerrar(); }
window.addEventListener('hashchange', revisarHash);
setTimeout(revisarHash, 0);
})();
;
const HC_TIPOS = { SED: 'Secretaría', ALCALDIA: 'Alcaldías', AUTO: 'Automáticos', CARGA: 'Cargas de datos' };
const HC_ORIGEN = { AUTORIZACION: 'desde Autorizar', SOLICITUD_TOP140: 'por una solicitud de Prioridad 1', CORTE2: 'en el corte 2', CORTE2_RECTOR: 'en el corte 2' };
const HC_ROL = { ADMINISTRADOR: 'Administrador', VERIFICADOR: 'Verificador', CONSULTA: 'Consulta', RESPONSABLE_SEDE: 'Alcaldía', SISTEMA: 'Sistema' };
const HC_PERIODOS = [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['todo', 'Todo'], ['rango', 'Fechas']];
const hcN = n => new Intl.NumberFormat('es-CO').format(Number(n) || 0);
const hcCuenta = (n, uno, varios) => `${hcN(n)} ${n === 1 ? uno : varios}`;
const hcHoy = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
const hcSuma = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const hcDia = d => { const t = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
return d === hcHoy() ? 'Hoy, ' + t : d === hcSuma(hcHoy(), -1) ? 'Ayer, ' + t : t[0].toUpperCase() + t.slice(1); };
const hcHora = f => { const H = +String(f).slice(11, 13); return isNaN(H) || String(f).length < 16 ? '' : `${H % 12 || 12}:${String(f).slice(14, 16)} ${H < 12 ? 'a. m.' : 'p. m.'}`; };
const hcCuando = f => { const d = f.slice(0, 10); return `${d === hcHoy() ? 'hoy' : d === hcSuma(hcHoy(), -1) ? 'ayer' : 'el ' + hcDia(d).toLowerCase()}, ${hcHora(f)}`; };
const hcRango = p => { const h = hcHoy(); return p.p === 'hoy' ? [h, h] : p.p === '7' ? [hcSuma(h, -6), h] : p.p === '30' ? [hcSuma(h, -29), h] : p.p === 'rango' ? [p.d, p.h] : ['', '']; };
const hcTitulo = (cols, k) => (k === 'rec_tiene_intervencion' ? '¿Tiene o tendrá intervención?' : (cols[k] || [k])[0]);
function hcValor(cols, k, v) {
if (v === '' || v == null) return '<i>(vacío)</i>';
if ((cols[k] || [])[1] === 'dinero' && isFinite(Number(v))) return '$' + hcN(Math.round(Number(v)));
return esc(String(v));
}
function hcSede(s, cols, irA) {
const nom = esc(s.sede || 'Sede ' + s.dane_sede);
return `<div class="hc-s"><div class="hc-s-n">${irA ? `<button type="button" class="hc-ir" data-ir="${esc(s.dane_sede)}|${esc(s.cambios[0] ? s.cambios[0][0] : '')}" title="Ver esta sede en la tabla">${nom}</button>` : `<b>${nom}</b>`}<span>${esc([s.municipio, 'DANE ' + s.dane_sede].filter(Boolean).join(' · '))}</span></div>
      <ul class="hc-cs">${s.cambios.map(([k, a, d]) => `<li><span class="hc-col">${esc(hcTitulo(cols, k))}</span><span class="hc-v"><span class="hc-a"><span class="hc-sr">Antes: </span>${hcValor(cols, k, a)}</span><span class="hc-fl" aria-hidden="true">→</span><span class="hc-d"><span class="hc-sr">Ahora: </span>${hcValor(cols, k, d)}</span></span></li>`).join('')}</ul></div>`;
}
function hcCuerpo(g, cols, irA) {
const faltan = g.n_sedes - g.sedes.length, lista = g.sedes.map(s => hcSede(s, cols, irA)).join('')
+ (faltan > 0 ? `<button type="button" class="hc-btn" data-lote="${esc(g.lote)}|${esc(g.tipo)}">Ver las ${hcN(g.n_sedes)} sedes</button>` : '');
if (g.n_sedes <= 3) return lista;
const cs = Object.keys(g.columnas).sort((a, b) => g.columnas[b] - g.columnas[a]);
return `<details class="hc-mas"><summary>Ver las sedes · ${esc(cs.slice(0, 3).map(k => hcTitulo(cols, k)).join(', '))}${cs.length > 3 ? ` y ${cs.length - 3} más` : ''}</summary>${lista}</details>`;
}
function hcGuardado(g, cols, irA) {
const quien = g.nombre || g.usuario || 'Sin identificar', de = g.tipo === 'AUTO' ? 'Automático' : g.tipo === 'CARGA' ? 'Carga de datos' : HC_ROL[g.rol] || g.rol;
const auto = g.tipo === 'AUTO' && g.rol !== 'SISTEMA';
return `<article class="hc-g hc-${esc(g.tipo)}"><time datetime="${esc(g.fecha)}" title="${esc(g.fecha.replace('T', ' '))}">${hcHora(g.fecha)}</time>
      <div class="hc-g-c"><header><b>${auto ? 'Regla automática' : esc(quien)}</b><span class="hc-t">${esc(de || '')}</span>
        <span class="hc-q">${auto ? `por la respuesta de ${esc(quien)} · ` : ''}${hcCuenta(g.n_cambios, 'cambio', 'cambios')} en ${hcCuenta(g.n_sedes, 'sede', 'sedes')}${HC_ORIGEN[g.origen] ? ' ' + HC_ORIGEN[g.origen] : ''}</span></header>
      <div class="hc-cu">${hcCuerpo(g, cols, irA)}</div></div></article>`;
}
function pintarHistorico(cont, op) {
if (!cont) return;
op = op || {};
const F = { p: '7', d: '', h: '', tipo: '', col: '', per: op.persona || '', txt: '' };
let r = null, gs = [], seq = 0, reloj = 0, cols = {};
const $ = s => cont.querySelector(s);
const cuerpo = extra => { const [d, h] = hcRango(F); return Object.assign({ token: sesion.token, desde: d, hasta: h, tipo: F.tipo, columna: F.col, persona: F.per, texto: F.txt }, extra || {}); };
cont.innerHTML = `<div class="hc">
      <form class="hc-f" role="search" aria-label="Filtros del histórico" autocomplete="off">
        <div class="hc-seg" role="group" aria-label="Periodo">${HC_PERIODOS.map(([k, t]) => `<button type="button" data-p="${k}">${t}</button>`).join('')}</div>
        <label class="hc-bus"><span class="hc-sr">Buscar en el histórico</span><input type="search" data-f="txt" placeholder="Buscar sede, municipio, persona o valor"></label>
        <label><span class="hc-sr">Columna</span><select data-f="col"></select></label>
        <label><span class="hc-sr">Persona</span><select data-f="per"></select></label>
        <button type="button" class="hc-btn" data-excel>${ic('descargar')}Descargar en Excel</button>
        <div class="hc-fechas" hidden><label>Desde <input type="date" data-f="d"></label><label>Hasta <input type="date" data-f="h"></label></div>
      </form>
      <div class="hc-b"><div class="hc-chips" role="group" aria-label="Quién hizo el cambio"></div><p class="hc-res" role="status"></p><button type="button" class="hc-btn hc-min" data-limpiar hidden>Quitar filtros</button></div>
      <div class="hc-l"></div><div class="hc-pie"><button type="button" class="hc-btn hc-pri" data-mas hidden>Ver más antiguos</button></div></div>`;
async function cargar(mas) {
const n = ++seq, L = $('.hc-l');
if (!mas) L.innerHTML = '<p class="hc-aviso" role="status">Cargando los cambios…</p>'; else $('[data-mas]').disabled = true;
let x; try { x = await backend('cambiosPlan', cuerpo({ offset: mas ? gs.length : 0 })); } catch (e) { x = { ok: false, error: 'No hay conexión con el servidor.' }; }
if (n !== seq || !cont.isConnected) return;
$('[data-mas]').disabled = false;
if (!x || !x.ok) {
const m = (x && x.error) || 'No se pudo leer el histórico.';
if (mas) avisar(m, 'error'); else L.innerHTML = `<div class="hc-aviso" role="alert"><b>No se pudo cargar el histórico.</b> ${esc(m)} <button type="button" class="hc-btn" data-otra>Intentar de nuevo</button></div>`;
return;
}
r = x; cols = x.columnas; gs = mas ? gs.concat(x.guardados) : x.guardados; pintar();
}
function pintar() {
cont.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === F.p)));
$('.hc-fechas').hidden = F.p !== 'rango';
const lista = (o, val, todos, nom) => `<option value="">${todos}</option>` + Object.keys(o).concat(val && !(val in o) ? [val] : []).map(k => [nom(k), k]).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([t, k]) => `<option value="${esc(k)}"${k === val ? ' selected' : ''}>${esc(t)} (${hcN(o[k] || 0)})</option>`).join('');
$('[data-f="col"]').innerHTML = lista(r.por_columna, F.col, 'Todas las columnas', k => hcTitulo(cols, k));
$('[data-f="per"]').innerHTML = lista(r.por_persona, F.per, 'Todas las personas', k => k || 'Sin identificar');
const T = r.por_tipo, suma = Object.values(T).reduce((a, b) => a + b, 0);
$('.hc-chips').innerHTML = [['', 'Todos', suma]].concat(Object.keys(HC_TIPOS).filter(k => T[k] || F.tipo === k).map(k => [k, HC_TIPOS[k], T[k]]))
.map(([k, t, n]) => `<button type="button" class="hc-chip${k ? ' hc-' + k : ''}" data-tipo="${k}" aria-pressed="${F.tipo === k}">${t} <b>${hcN(n)}</b></button>`).join('');
$('.hc-res').textContent = r.total ? `${hcCuenta(r.total, 'cambio', 'cambios')} en ${hcCuenta(r.n_sedes, 'sede', 'sedes')}` : '';
$('[data-limpiar]').hidden = !(F.p !== '7' || F.tipo || F.col || F.per || F.txt);
$('[data-excel]').disabled = !r.total; $('[data-mas]').hidden = r.siguiente == null;
if (!gs.length) {
$('.hc-l').innerHTML = `<div class="hc-aviso"><b>No hay cambios con estos filtros.</b>${r.primero ? ` El primer cambio guardado es del ${esc(hcDia(r.primero.slice(0, 10)).toLowerCase())}.` : ''}${F.p !== 'todo' ? ' <button type="button" class="hc-btn" data-p="todo">Ver todo el histórico</button>' : ''}</div>`;
return;
}
let dia = '', s = '';
gs.forEach(g => { const d = g.fecha.slice(0, 10); if (d !== dia) { s += `${dia ? '</section>' : ''}<section class="hc-dia"><h3>${esc(hcDia(d))}</h3>`; dia = d; } s += hcGuardado(g, cols, !!op.alIrASede); });
$('.hc-l').innerHTML = s + '</section>';
}
const pronto = ms => { clearTimeout(reloj); reloj = setTimeout(() => cargar(false), ms || 0); };
cont.onclick = e => {
const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
if (D.p) { F.p = D.p; if (F.p === 'rango' && !F.d) { F.h = hcHoy(); F.d = hcSuma(F.h, -29); $('[data-f="d"]').value = F.d; $('[data-f="h"]').value = F.h; } pronto(); }
else if (D.tipo != null) { F.tipo = D.tipo; pronto(); }
else if ('mas' in D) cargar(true);
else if ('otra' in D) cargar(false);
else if ('limpiar' in D) { Object.assign(F, { p: '7', d: '', h: '', tipo: '', col: '', per: '', txt: '' }); $('[data-f="txt"]').value = ''; pronto(); }
else if ('excel' in D) excel(b);
else if (D.lote) hcLote(b, cols, !!op.alIrASede);
else if (D.ir && op.alIrASede) { const [dane, col] = D.ir.split('|'); op.alIrASede(dane, col); }
};
cont.querySelector('form').onsubmit = e => e.preventDefault();
cont.oninput = e => { if (e.target.dataset.f === 'txt') { F.txt = e.target.value.trim(); pronto(350); } };
cont.onchange = e => { const k = e.target.dataset.f; if (k && k !== 'txt') { F[k] = e.target.value; pronto(); } };
async function excel(b) {
const t = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…';
let x; try { x = await backend('cambiosPlan', cuerpo({ exportar: true })); } catch (e) { x = { ok: false, error: 'No hay conexión con el servidor.' }; }
b.innerHTML = t; b.disabled = false;
if (!x || !x.ok) { avisar((x && x.error) || 'No se pudo descargar.', 'error'); return; }
planLibroSimple(`historico_tabla_del_plan_${hcHoy()}.xlsx`, 'Histórico', ['Fecha', 'Hora', 'Municipio', 'Institución educativa', 'Sede', 'Código DANE de la sede', 'Columna', 'Antes', 'Después', 'Quién', 'Rol', 'Tipo de cambio'],
x.filas.map(f => f.map((v, i) => (i === 10 ? HC_ROL[v] || v : i === 11 ? HC_TIPOS[v] || v : v))), [12, 10, 16, 34, 34, 18, 30, 40, 40, 30, 16, 16]);
avisar(`Se descargaron ${hcCuenta(x.filas.length, 'cambio', 'cambios')}${x.truncado ? ` de ${hcN(x.total)}: acote las fechas para tener los demás` : ''}. La descarga quedó anotada en la bitácora.`, x.truncado ? 'info' : 'ok');
}
cargar(false);
}
async function hcLote(b, cols, irA) {
const [lote, tipo] = [b.dataset.lote.slice(0, b.dataset.lote.lastIndexOf('|')), b.dataset.lote.slice(b.dataset.lote.lastIndexOf('|') + 1)], caja = b.parentElement;
b.disabled = true; b.textContent = 'Cargando…';
let x; try { x = await backend('cambiosPlan', { token: sesion.token, lote, tipo }); } catch (e) { x = null; }
if (!x || !x.ok || !x.guardados[0]) { b.disabled = false; b.textContent = 'Intentar de nuevo'; avisar((x && x.error) || 'No se pudo cargar.', 'error'); return; }
caja.querySelectorAll(':scope > .hc-s').forEach(e => e.remove()); b.remove();
caja.insertAdjacentHTML('beforeend', x.guardados[0].sedes.map(s => hcSede(s, cols, irA)).join(''));
}
;
const BIT_CAT = {
INGRESOS: { n: 'Ingresos y claves', i: 'clave' }, PLAN: { n: 'Plan y presupuestos', i: 'tabla' }, CORTES: { n: 'Cortes y certificados', i: 'corte' },
AUTORIZACIONES: { n: 'Autorizaciones de sedes', i: 'sello' }, DONANTES: { n: 'Donantes', i: 'donante' }, USUARIOS: { n: 'Usuarios y lotes', i: 'usuarios' },
DESCARGAS: { n: 'Descargas', i: 'descargar' }, CORREOS: { n: 'Correos', i: 'documento' }
};
const BIT_CLAVE = { archivo: 'Archivo', decision: 'Decisión', estado: 'Estado del correo', tipo: 'Tipo', texto: 'Detalle' };
const BIT_VISITA_MIN = 30;
const BIT_CELDAS = new Set(['guardarCambiosPlan', 'guardarConfirmaciones', 'guardarCorte2', 'decidirAutorizacion', 'decidirTop140', 'guardarAfectacion2']);
const bitCeldas = x => x.resultado !== 'ERROR' && BIT_CELDAS.has(x.accion);
const BIT = { f: { p: '7', d: '', h: '', cat: '', res: '', pers: '', txt: '' }, ver: null, vista: 'visitas', filas: [], total: 0, sig: null, r: null, cont: null, seq: 0, reloj: 0 };
const bitMeta = c => BIT_CAT[c] || BIT_CAT.CORREOS;
const bitQ = s => BIT.cont.querySelector(s);
const bitDiaCorto = d => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
const bitNombre = x => (x.usuario === 'SISTEMA' ? 'Sistema' : x.nombre || x.usuario || 'Sin identificar');
const bitRol = x => (x.usuario === 'SISTEMA' ? 'Automático' : x.rol === 'RESPONSABLE_SEDE' ? 'Alcaldía' + (x.municipio ? ' de ' + x.municipio : '') : HC_ROL[x.rol] || x.rol || '');
function bitCuerpo(extra) {
const [d, h] = hcRango(BIT.f), f = BIT.f;
return Object.assign({ token: sesion.token, desde: d, hasta: h, categoria: f.cat, resultado: f.res, usuario: f.pers, texto: f.txt,
ver_desde: BIT.ver ? BIT.ver[0] : '', ver_hasta: BIT.ver ? BIT.ver[1] : '' }, extra || {});
}
async function bitCargar(mas) {
const n = ++BIT.seq, lin = bitQ('.bit-lista'), bm = bitQ('[data-mas]');
if (mas) bm.disabled = true; else lin.innerHTML = '<p class="hc-aviso" role="status">Cargando la bitácora…</p>';
let r; try { r = await backend('bitacora', bitCuerpo({ offset: mas ? BIT.filas.length : 0 })); } catch (e) { r = { ok: false, error: 'No hay conexión con el servidor.' }; }
if (n !== BIT.seq || !BIT.cont.contains(lin)) return;
bm.disabled = false;
if (!r || !r.ok) {
const msg = (r && r.error) || 'No se pudo leer la bitácora.';
if (mas) avisar(msg, 'error'); else lin.innerHTML = `<div class="hc-aviso" role="alert"><b>No se pudo cargar la bitácora.</b> ${esc(msg)} <button type="button" class="hc-btn" data-otra>Intentar de nuevo</button></div>`;
return;
}
BIT.r = r; BIT.sig = r.siguiente; BIT.total = r.total; BIT.filas = mas ? BIT.filas.concat(r.filas) : r.filas;
bitPintar();
}
const bitRecargar = (ms, dejaDia) => { clearTimeout(BIT.reloj); BIT.reloj = setTimeout(() => { if (!dejaDia) BIT.ver = null; bitCargar(false); }, ms || 0); };
function bitMontar() {
BIT.cont.innerHTML = encabezado({ icono: 'bitacora', titulo: 'Bitácora', sub: 'Quién entró, qué hizo y a qué hora.',
acciones: `<button type="button" class="hc-btn" data-excel>${ic('descargar')}Descargar en Excel</button>` }) + `
    <div class="hc bit">
      <form class="hc-f bit-f" role="search" aria-label="Filtros de la bitácora" autocomplete="off">
        <div class="hc-seg" role="group" aria-label="Periodo">${HC_PERIODOS.map(([k, t]) => `<button type="button" data-p="${k}">${t}</button>`).join('')}</div>
        <label class="hc-bus"><span class="hc-sr">Buscar en la bitácora</span><input type="search" data-f="txt" placeholder="Buscar sede, municipio, persona o acción"></label>
        <label><span class="hc-sr">Persona</span><select data-f="pers"></select></label>
        <label><span class="hc-sr">Tipo de acción</span><select data-f="cat"></select></label>
        <div class="hc-fechas" hidden><label>Desde <input type="date" data-f="d"></label><label>Hasta <input type="date" data-f="h"></label></div>
      </form>
      <section class="bit-res" aria-label="Resumen del periodo"><div class="bit-nums"></div><div class="bit-hist"></div></section>
      <div class="bit-cols">
        <section class="bit-izq" aria-label="Movimientos">
          <div class="hc-b"><div class="hc-seg" role="group" aria-label="Forma de ver"><button type="button" data-vista="visitas">Por visita</button><button type="button" data-vista="una">Una por una</button></div>
            <p class="hc-res" role="status"></p><button type="button" class="hc-btn hc-min" data-quitar-dia hidden></button><button type="button" class="hc-btn hc-min" data-limpiar hidden>Quitar filtros</button></div>
          <div class="hc-l bit-lista"></div><div class="hc-pie"><button type="button" class="hc-btn hc-pri" data-mas hidden>Ver más antiguos</button></div>
        </section>
        <details class="bit-per"><summary>Personas</summary><div class="bit-per-l"></div></details>
      </div></div>`;
const F = BIT.f, c = BIT.cont, raiz = bitQ('.bit');
bitQ('.bit-per').open = window.matchMedia('(min-width:1101px)').matches;
bitQ('form').onsubmit = e => e.preventDefault();
raiz.oninput = e => { if (e.target.dataset.f === 'txt') { F.txt = e.target.value.trim(); bitRecargar(350); } };
raiz.onchange = e => { const k = e.target.dataset.f; if (k && k !== 'txt') { F[k] = e.target.value; bitRecargar(); } };
raiz.addEventListener('toggle', e => { if (e.target.open && e.target.dataset.cerca) bitQueCambio(e.target); }, true);
if (!c._bit) { c._bit = true; c.addEventListener('click', bitClic); }
}
function bitClic(e) {
const b = e.target.closest('button'); if (!b || !bitQ('.bit')) return; const D = b.dataset, F = BIT.f;
if (D.p) { F.p = D.p; if (F.p === 'rango' && !F.d) { F.h = hcHoy(); F.d = hcSuma(F.h, -29); bitQ('[data-f="d"]').value = F.d; bitQ('[data-f="h"]').value = F.h; } bitRecargar(); }
else if (D.vista) { BIT.vista = D.vista; bitPintar(); }
else if (D.per != null) { F.pers = F.pers === D.per ? '' : D.per; bitRecargar(0, true); }
else if (D.num) { const err = D.num === 'ERROR'; F.res = err && !F.res ? 'ERROR' : ''; F.cat = err || F.cat === D.num ? '' : D.num === 'todo' ? '' : D.num; bitRecargar(0, true); }
else if (D.b) { const [a, z] = D.b.split('|'); BIT.ver = BIT.ver && BIT.ver[0] === a ? null : [a, z]; bitCargar(false); }
else if ('quitarDia' in D) { BIT.ver = null; bitCargar(false); }
else if ('limpiar' in D) { Object.assign(F, { p: '7', d: '', h: '', cat: '', res: '', pers: '', txt: '' }); bitQ('[data-f="txt"]').value = ''; bitRecargar(); }
else if ('mas' in D) bitCargar(true);
else if ('otra' in D) bitCargar(false);
else if ('excel' in D) bitExcel(b);
else if (D.lote) hcLote(b, BIT.cols || {}, false);
}
const BIT_CAMBIOS = 'PLAN,CORTES,AUTORIZACIONES,DONANTES,USUARIOS';
function bitPintar() {
const r = BIT.r, F = BIT.f, per = r.personas || [], suma = k => per.reduce((a, p) => a + p[k], 0), todos = Object.values(r.por_dia).reduce((a, x) => a + x, 0);
BIT.cont.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === F.p)));
BIT.cont.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === BIT.vista)));
bitQ('.hc-fechas').hidden = F.p !== 'rango';
const num = (id, n, uno, varios, mal) => `<button type="button" class="bit-n${mal && n ? ' bit-mal' : ''}" data-num="${id}" aria-pressed="${id === 'ERROR' ? !!F.res : F.cat === id}"><b>${hcN(n)}</b> ${n === 1 ? uno : varios}</button>`;
bitQ('.bit-nums').innerHTML = `<p class="bit-n bit-fijo"><b>${hcN(per.length)}</b> ${per.length === 1 ? 'persona' : 'personas'}</p>` + num('INGRESOS', suma('ingresos'), 'ingreso', 'ingresos') + num(BIT_CAMBIOS, suma('cambios'), 'cambio guardado', 'cambios guardados')
+ num('DESCARGAS', suma('descargas'), 'descarga', 'descargas') + num('ERROR', suma('errores'), 'intento con error', 'intentos con error', true);
bitQ('[data-f="cat"]').innerHTML = '<option value="">Todas las acciones</option>' + r.categorias.map(c => `<option value="${esc(c.id)}"${c.id === F.cat ? ' selected' : ''}>${esc(c.nombre)} (${hcN(r.por_categoria[c.id] || 0)})</option>`).join('') + (F.cat === BIT_CAMBIOS ? `<option value="${BIT_CAMBIOS}" selected>Cambios guardados</option>` : '');
bitQ('[data-f="pers"]').innerHTML = '<option value="">Todas las personas</option>' + per.slice().sort((a, b) => bitNombre(a).localeCompare(bitNombre(b), 'es')).map(p => `<option value="${esc(p.usuario)}"${p.usuario === F.pers ? ' selected' : ''}>${esc(bitNombre(p))}</option>`).join('')
+ (F.pers && !per.some(p => p.usuario === F.pers) ? `<option value="${esc(F.pers)}" selected>${esc(F.pers)}</option>` : '');
bitQ('.bit-per summary').textContent = `Personas (${hcN(per.length)})`;
bitQ('.bit-per-l').innerHTML = per.map(p => `<button type="button" class="bit-p" data-per="${esc(p.usuario)}" aria-pressed="${p.usuario === F.pers}"><b>${esc(bitNombre(p))}</b><span>${esc(bitRol(p))}</span>
      <span class="bit-p-n">${[[p.ingresos, 'ingreso', 'ingresos'], [p.cambios, 'cambio', 'cambios'], [p.descargas, 'descarga', 'descargas']].filter(x => x[0]).map(x => hcCuenta(...x)).join(' · ') || hcCuenta(p.acciones, 'acción', 'acciones')}${p.errores ? ` · <em>${hcCuenta(p.errores, 'error', 'errores')}</em>` : ''}</span>
      <span>Último movimiento: ${esc(bitDiaCorto(p.ultimo.slice(0, 10)))}, ${hcHora(p.ultimo)}</span></button>`).join('') || '<p class="bit-vacio">Nadie en este periodo.</p>';
bitQ('.hc-res').textContent = `${hcCuenta(BIT.total, 'acción', 'acciones')}${BIT.filas.length < BIT.total ? ` · se muestran ${hcN(BIT.filas.length)}` : ''}`;
const qd = bitQ('[data-quitar-dia]'); qd.hidden = !BIT.ver; if (BIT.ver) qd.textContent = `${bitDiaCorto(BIT.ver[0])}${BIT.ver[1] !== BIT.ver[0] ? ' a ' + bitDiaCorto(BIT.ver[1]) : ''} ×`;
bitQ('[data-limpiar]').hidden = !(F.p !== '7' || F.cat || F.res || F.pers || F.txt);
bitQ('[data-mas]').hidden = BIT.sig == null; bitQ('[data-excel]').disabled = !BIT.total;
bitHist(todos); bitLista();
}
function bitHist(todos) {
const pd = BIT.r.por_dia, [d0, h0] = hcRango(BIT.f), hoy = hcHoy(), dias = Object.keys(pd).sort(), caja = bitQ('.bit-hist');
let a = d0 || dias[0] || hoy, z = h0 || dias[dias.length - 1] || hoy; if (z < a) z = a;
const largo = Math.round((new Date(z) - new Date(a)) / 864e5) + 1; caja.hidden = largo < 2; if (largo < 2) return;
const tramo = d => { if (largo <= 45) return [d, d];
if (largo <= 300) { const i = hcSuma(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7)); return [i, hcSuma(i, 6)]; }
const i = d.slice(0, 8) + '01', x = new Date(i + 'T00:00:00Z'); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return [i, x.toISOString().slice(0, 10)]; };
const n = {}, t = []; dias.forEach(d => { const k = tramo(d)[0]; n[k] = (n[k] || 0) + pd[d]; });
for (let d = a; d <= z;) { const [i, f] = tramo(d); t.push([i, f, n[i] || 0]); d = hcSuma(f, 1); }
const max = Math.max(1, ...t.map(x => x[2]));
caja.innerHTML = `<div class="bit-barras" role="group" aria-label="Acciones por ${largo <= 45 ? 'día' : largo <= 300 ? 'semana' : 'mes'}: ${hcN(todos)} en total">` + t.map(([i, f, c]) => { const et = `${i === f ? hcDia(i) : bitDiaCorto(i) + ' a ' + bitDiaCorto(f)}: ${hcCuenta(c, 'acción', 'acciones')}`, on = BIT.ver && BIT.ver[0] === i;
return `<button type="button" class="bit-b" data-b="${i}|${f}" title="${esc(et)}" aria-label="${esc(et)}" aria-pressed="${!!on}"><i style="height:${c ? Math.max(6, c / max * 100) : 0}%"></i></button>`; }).join('') + `</div><div class="bit-eje" aria-hidden="true"><span>${bitDiaCorto(t[0][0])}</span><span>Acciones por ${largo <= 45 ? 'día' : largo <= 300 ? 'semana' : 'mes'}</span><span>${bitDiaCorto(t[t.length - 1][0])}</span></div>`;
}
function bitVisitas(filas) {
const abiertas = {}, v = [], ms = x => new Date(x.fecha + 'Z').getTime();
filas.forEach(x => {
const k = x.usuario + '|' + x.fecha.slice(0, 10), a = abiertas[k];
if (a && ms(a[a.length - 1]) - ms(x) <= BIT_VISITA_MIN * 6e4) a.push(x); else v.push(abiertas[k] = [x]);
});
return v;
}
const bitMin = t => t.charAt(0).toLowerCase() + t.slice(1);
function bitFrase(v) {
const n = new Map(); v.slice().reverse().forEach(x => { if (x.resultado !== 'ERROR') n.set(x.etiqueta, (n.get(x.etiqueta) || 0) + 1); });
const p = [...n].map(([t, c]) => bitMin(t) + (c > 1 ? ` (${hcN(c)} veces)` : '')), s = p.length > 1 ? p.slice(0, -1).join(', ') + ' y ' + p[p.length - 1] : p[0] || '';
return s ? s.charAt(0).toUpperCase() + s.slice(1) + '.' : '';
}
function bitFila(x, sola) {
const err = x.resultado === 'ERROR', sobre = [x.sede, x.municipio, x.dane_sede ? 'DANE ' + x.dane_sede : ''].filter(Boolean).join(' · '), cel = bitCeldas(x), d = x.detalle || {};
const det = Object.keys(d).filter(k => k !== 'n').map(k => `<div><dt>${esc(BIT_CLAVE[k] || k)}</dt><dd>${esc(d[k])}</dd></div>`).join('');
const cab = `<time datetime="${esc(x.fecha)}" title="${esc(x.fecha.replace('T', ' '))}">${hcHora(x.fecha)}</time><span class="bit-ic" aria-hidden="true">${ic(err ? 'alerta' : bitMeta(x.categoria).i)}</span>
      <span class="bit-tx">${sola ? `<span class="bit-q"><b>${esc(bitNombre(x))}</b> <span class="hc-q">${esc(bitRol(x))}</span></span>` : ''}<span class="bit-re">${esc(x.resumen || x.etiqueta)}</span>${sobre && !(sola && !x.dane_sede && x.rol === 'RESPONSABLE_SEDE') && (x.dane_sede || x.rol !== 'RESPONSABLE_SEDE') ? `<span class="hc-q">${esc(sobre)}</span>` : ''}</span>`;
return cel || det ? `<details class="bit-a${err ? ' bit-err' : ''}"${cel ? ` data-cerca="${esc(x.fecha)}|${esc(x.usuario)}"` : ''}><summary>${cab}<span class="bit-mas">${cel ? 'Qué cambió' : 'Detalle'}</span></summary><div class="bit-d">${det ? `<dl>${det}</dl>` : ''}${cel ? '<div class="bit-ce" role="status">Buscando qué cambió…</div>' : ''}</div></details>`
: `<div class="bit-a${err ? ' bit-err' : ''}"><div class="bit-s">${cab}</div></div>`;
}
function bitLista() {
const lin = bitQ('.bit-lista');
if (!BIT.filas.length) { lin.innerHTML = `<div class="hc-aviso"><b>No hay acciones con estos filtros.</b>${BIT.f.p !== 'todo' ? ' <button type="button" class="hc-btn" data-p="todo">Ver toda la bitácora</button>' : ''}</div>`; return; }
let dia = '', s = '';
const abre = d => { if (d !== dia) { s += `${dia ? '</section>' : ''}<section class="hc-dia"><h3>${esc(hcDia(d))}</h3>`; dia = d; } };
if (BIT.vista === 'una') BIT.filas.forEach(x => { abre(x.fecha.slice(0, 10)); s += bitFila(x, true); });
else bitVisitas(BIT.filas).forEach(v => {
const x = v[0], pri = v[v.length - 1], err = v.filter(y => y.resultado === 'ERROR').length, h1 = hcHora(pri.fecha), h2 = hcHora(x.fecha); abre(x.fecha.slice(0, 10));
const sedes = [...new Set(v.map(y => y.sede).filter(Boolean))], con = v.find(y => y.nombre) || x;
if (v.length === 1) { s += bitFila(x, true); return; }
s += `<details class="bit-v"><summary><span class="bit-ho"><time datetime="${esc(pri.fecha)}">${h1}</time>${h1 !== h2 ? `<small>a ${h2}</small>` : ''}</span><span class="bit-tx"><span class="bit-q"><b>${esc(bitNombre(con))}</b> <span class="hc-q">${esc(bitRol(con))}</span></span>
        ${bitFrase(v) ? `<span class="bit-re">${esc(bitFrase(v))}</span>` : ''}${sedes.length ? `<span class="hc-q">${esc(sedes.slice(0, 2).join(', '))}${sedes.length > 2 ? ` y ${sedes.length - 2} sedes más` : ''}</span>` : ''}${err ? `<span class="bit-er">${hcCuenta(err, 'intento con error', 'intentos con error')}</span>` : ''}</span><span class="bit-mas">${hcCuenta(v.length, 'acción', 'acciones')}</span></summary>
        <div class="bit-den">${v.slice().reverse().map(y => bitFila(y, false)).join('')}</div></details>`;
});
lin.innerHTML = s + '</section>';
}
async function bitQueCambio(el) {
const [cerca, usuario] = el.dataset.cerca.split('|'), caja = el.querySelector('.bit-ce'); delete el.dataset.cerca;
let r; try { r = await backend('cambiosPlan', { token: sesion.token, cerca, usuario }); } catch (e) { r = null; }
if (!r || !r.ok) { el.dataset.cerca = cerca + '|' + usuario; caja.textContent = 'No se pudo leer qué cambió. Ciérrelo y vuelva a abrirlo.'; return; }
BIT.cols = r.columnas; caja.classList.add('hc-cu');
caja.innerHTML = r.guardados.map(g => (g.tipo === 'AUTO' ? '<p class="hc-q">La regla automática también cambió:</p>' : '') + hcCuerpo(g, r.columnas, false)).join('') || '<p class="hc-q">No cambió ninguna celda de la tabla del plan.</p>';
}
async function bitExcel(b) {
const t = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…';
let r; try { r = await backend('bitacora', bitCuerpo({ exportar: true })); } catch (e) { r = { ok: false, error: 'No hay conexión con el servidor.' }; }
b.innerHTML = t; b.disabled = !BIT.total;
if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo descargar.', 'error'); return; }
planLibroSimple(`bitacora_reconstruccion_${hcHoy()}.xlsx`, 'Bitácora', ['Fecha', 'Hora', 'Quién', 'Usuario', 'Rol', 'Acción', 'Detalle', 'Tipo', 'Municipio', 'Sede', 'Código DANE de la sede', 'Resultado'],
r.filas.map(x => [x.fecha.slice(0, 10), x.fecha.slice(11, 19), bitNombre(x), x.usuario, HC_ROL[x.rol] || x.rol, x.etiqueta, x.resumen, bitMeta(x.categoria).n, x.municipio, x.sede || '', x.dane_sede, x.resultado === 'ERROR' ? 'Con error' : 'Sin problema']),
[12, 10, 32, 28, 15, 38, 50, 24, 16, 34, 18, 14]);
avisar(`Se descargaron ${hcCuenta(r.filas.length, 'acción', 'acciones')}${r.truncado ? ` de ${hcN(r.total)}: acote las fechas para tener las demás` : ''}. La descarga quedó anotada en la bitácora.`, r.truncado ? 'info' : 'ok');
}
function pintarBitacoraSed(contenedor) {
if (!contenedor) return;
if (rol !== 'admin') { contenedor.innerHTML = '<div class="hc-aviso" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
BIT.cont = contenedor; BIT.ver = null;
if (!contenedor.querySelector('.bit')) { Object.assign(BIT.f, { txt: '' }); bitMontar(); }
bitCargar(false);
}
;
const LLM_URL_APP = 'https://seceducaldas.github.io/reconstruccion-sedes/';
const LLM_ETAPAS = {
sin_empezar: ['sin', 'Sin empezar'], respondiendo: ['res', 'Respondiendo'], falta_cargar: ['pdf', 'Falta firmar'],
desactualizada: ['des', 'Desactualizada'], cargada: ['car', 'Cargada'] };
const LLM_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
let llmRaiz = null, llmDatos = null, llmFiltro = 'pend';
const llmAbiertas = new Set(), llmAnotando = new Set();
const llmNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const llmPl = (n, uno, varios) => llmNum(n) + ' ' + (Number(n) === 1 ? uno : varios);
const llmNombre = s => String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y|La|Las|El)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
function llmDia(f, conSemana){
const d = new Date(f); if (isNaN(d)) return '—';
const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', day: 'numeric', month: 'numeric', weekday: 'long' }).formatToParts(d).forEach(x => { p[x.type] = x.value; });
const sem = { Monday: 'lunes', Tuesday: 'martes', Wednesday: 'miércoles', Thursday: 'jueves', Friday: 'viernes', Saturday: 'sábado', Sunday: 'domingo' }[p.weekday] || '';
return (conSemana ? sem + ' ' : '') + p.day + ' de ' + LLM_MESES[Number(p.month) - 1];
}
const llmFechaHora = f => { const d = new Date(f); return isNaN(d) ? '—' : llmDia(f) + ', ' + new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(d); };
function llmFaltas(m, abierto){
const f = [], N = llmACargo(m), r = llmHechas(m), I = m.instituciones, k = m.rectores_confirmados;
const sedesF = N - r, rectF = I - k;
if (abierto || m.etapa !== 'cargada'){
if (m.etapa === 'sin_empezar') f.push(`No ha empezado el corte 2 (${llmNum(N)} sedes).`);
else if (m.etapa === 'respondiendo'){
const partes = [];
if (sedesF > 0) partes.push(`Le ${sedesF === 1 ? 'falta' : 'faltan'} ${llmNum(sedesF)} de ${llmNum(N)} sedes`);
if (rectF > 0) partes.push(`${sedesF > 0 ? 'y ' : 'Le falta '}el rector de ${llmNum(rectF)} ${rectF === 1 ? 'institución' : 'instituciones'}`);
f.push(partes.length ? partes.join(' ') + '.' : 'Está respondiendo el corte 2.');
}
else if (m.etapa === 'falta_cargar') f.push('Respondió todo. Falta cargar el certificado firmado.');
else if (m.etapa === 'desactualizada') f.push('Cambió datos después de cargar el certificado. Debe cargar uno nuevo.');
}
if (VER_AUTORIZACION && m.sin_soporte > 0) f.push(m.sin_soporte === 1 ? '1 sede sin autorización sigue sin soporte.' : `${llmNum(m.sin_soporte)} sedes sin autorización siguen sin soporte.`);
return f;
}
const llmQuien = () => (typeof sesion !== 'undefined' && sesion && sesion.nombre) ? llmNombre(sesion.nombre) : '';
function llmMensaje(m, para){
const ab = llmDatos.abierto, N = llmACargo(m), r = llmHechas(m), I = m.instituciones, k = m.rectores_confirmados, L = [];
if (ab){
if ((m.etapa === 'sin_empezar' || m.etapa === 'respondiendo') && N - r > 0) L.push(`• Responder ${llmNum(N - r)} de ${llmNum(N)} sedes.`);
if ((m.etapa === 'sin_empezar' || m.etapa === 'respondiendo') && I - k > 0) L.push(`• Confirmar el rector de ${llmPl(I - k, 'institución', 'instituciones')}.`);
if (m.etapa === 'falta_cargar') L.push('• Descargar el certificado, pasarlo a su formato, firmarlo y cargarlo en PDF.');
if (m.etapa === 'desactualizada') L.push('• Cargar un certificado nuevo: los datos cambiaron después de cargar el anterior.');
}
if (VER_AUTORIZACION && m.sin_soporte > 0) L.push(m.sin_soporte === 1 ? '• Subir el soporte de 1 sede que sigue sin autorización.' : `• Subir el soporte de ${llmNum(m.sin_soporte)} sedes que siguen sin autorización.`);
if (!L.length) return '';
const yo = llmQuien();
return `Cordial saludo${para ? ', ' + para : ''}. Le escribe ${yo ? yo + ', de ' : ''}la Secretaría de Educación de Caldas, sobre la reconstrucción de las sedes educativas de ${llmNombre(m.municipio)}.\n\n`
+ (ab ? 'Para el segundo corte falta:' : 'Falta:') + '\n' + L.join('\n') + '\n\n'
+ (ab ? `El corte cierra el ${llmDia(llmDatos.cierre, true)}. ` : '')
+ `Entre en ${LLM_URL_APP} con el usuario de su alcaldía.\nSi necesita ayuda, responda este mensaje.`;
}
const llmPuedeAnotar = () => typeof ROLES !== 'undefined' && ROLES[rol] && (rol === 'admin' || rol === 'verif' || rol === 'planea');
const llmSinLlamarSemana = m => !m.llamadas.length || Date.now() - new Date(m.llamadas[0].fecha).getTime() > 7 * 864e5;
const llmEncabezado = () => encabezado({ icono: 'telefono', titulo: 'Lista de llamadas', sub: 'A quién llamar, qué le falta y un mensaje listo para WhatsApp. Queda anotado cuándo se llamó.',
acciones: '<button type="button" class="sg-btn sec" data-llm-otra>Actualizar</button>' });
async function pintarLlamadas(contenedor){
const raiz = document.createElement('div');
raiz.className = 'llm';
contenedor.replaceChildren(raiz);
llmRaiz = raiz;
raiz.addEventListener('click', llmClic);
raiz.addEventListener('input', llmEntrada);
raiz.innerHTML = llmEncabezado() + '<p class="llm-carga" role="status">Cargando la lista de llamadas…</p>';
let r = null, error = '';
try { r = await backend('listaLlamadas', { token: sesion.token }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
if (raiz !== llmRaiz || !raiz.isConnected) return;
if (error){
raiz.querySelector('.llm-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo cargar la lista</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-llm-otra>Reintentar</button></div>`;
return;
}
llmDatos = r;
llmPintar();
}
const LLM_RANGO = { sin_empezar: 0, respondiendo: 1, desactualizada: 2, falta_cargar: 3, cargada: 4 };
const llmTop = m => Number(m.top140) || 0, llmSa = m => Number(m.sin_afect) || 0;
const llmACargo = m => Math.max(0, m.sedes - llmTop(m) - llmSa(m));
const llmHechas = m => Math.max(0, Math.min(llmACargo(m), m.respondidas - llmTop(m) - llmSa(m)));
const llmAvance = m => { const t = llmACargo(m) + m.instituciones; return t ? (llmHechas(m) + m.rectores_confirmados) / t : 1; };
const llmUltima = m => (m.llamadas[0] ? new Date(m.llamadas[0].fecha).getTime() : 0);
const llmOrden = (a, b) => (LLM_RANGO[a.etapa] ?? 9) - (LLM_RANGO[b.etapa] ?? 9) || llmAvance(a) - llmAvance(b) || llmUltima(a) - llmUltima(b)
|| a.municipio.localeCompare(b.municipio, 'es');
const LLM_FILTROS = [
['pend', 'Pendientes', m => m.pendiente], ['sin_empezar', 'Sin empezar', m => m.etapa === 'sin_empezar'],
['respondiendo', 'Respondiendo', m => m.etapa === 'respondiendo'], ['firmar', 'Falta firmar', m => m.etapa === 'falta_cargar' || m.etapa === 'desactualizada'],
['cargada', 'Certificaron', m => m.etapa === 'cargada'], ['sin', 'Sin llamar esta semana', m => m.pendiente && llmSinLlamarSemana(m)], ['todas', 'Todas', () => true]];
function llmPintar(){
const ms = llmDatos.municipios, pend = ms.filter(m => m.pendiente);
menuConteo('llamadas', String(pend.length), pend.length > 0);
const linea = `${llmNum(pend.length)} ${pend.length === 1 ? 'alcaldía con algo pendiente' : 'alcaldías con algo pendiente'} · ` + (llmDatos.abierto ? `el corte 2 cierra el ${esc(llmDia(llmDatos.cierre))}` : 'el corte 2 ya cerró');
const chip = ([k, t, f]) => { const n = ms.filter(f).length; return (n || k === llmFiltro || k === 'pend' || k === 'todas')
? `<button type="button" class="sg-chip" data-llm-f="${k}" aria-pressed="${llmFiltro === k}">${t} <span class="c">${n}</span></button>` : ''; };
llmRaiz.innerHTML = llmEncabezado() + `<div class="llm-barra"><p class="llm-resumen" role="status">${linea}</p>
      <div class="sg-chips" role="group" aria-label="Filtrar la lista">${LLM_FILTROS.map(chip).join('')}</div></div>
      <p class="llm-guia">Ordenada por urgencia: arriba, las que no han empezado y las de menor avance. Toque una fila para ver el contacto, el mensaje y las llamadas.</p>
      <div class="llm-hoja" id="llm-lista"></div>`;
llmLista();
}
function llmLista(){
const f = (LLM_FILTROS.find(x => x[0] === llmFiltro) || LLM_FILTROS[0])[2];
const ver = llmDatos.municipios.filter(f).sort(llmOrden);
document.getElementById('llm-lista').innerHTML = ver.length
? `<div class="llm-cols" aria-hidden="true"><span>Municipio</span><span>Avance</span><span>Le falta</span><span>Llamar a</span><span>Última llamada</span><span></span></div>
         <ul class="llm-filas" aria-label="Alcaldías">${ver.map(llmFila).join('')}</ul>`
: `<div class="sg-vacio"><b>${llmFiltro === 'sin' ? 'Todas las alcaldías pendientes tienen una llamada esta semana' : 'No hay alcaldías en este grupo'}</b>Elija «Todas» para ver la lista completa.</div>`;
}
function llmFaltaCorto(m){
if (m.etapa === 'cargada') return 'Nada: certificó';
if (m.etapa === 'falta_cargar') return 'Firmar y cargar el certificado';
if (m.etapa === 'desactualizada') return 'Cargar un certificado nuevo';
const p = [], s = llmACargo(m) - llmHechas(m), r = m.instituciones - m.rectores_confirmados;
if (s > 0) p.push(llmPl(s, 'sede', 'sedes'));
if (r > 0) p.push(llmPl(r, 'rector', 'rectores'));
if (m.responsable === false) p.push('quién responde');
return p.length ? p.join(' · ') : 'Generar el certificado';
}
function llmFila(m){
const e = LLM_ETAPAS[m.etapa] || LLM_ETAPAS.sin_empezar, id = esc(m.municipio), nom = esc(llmNombre(m.municipio));
const abierta = llmAbiertas.has(m.municipio) || llmAnotando.has(m.municipio), se = m.secretario, msg = llmMensaje(m, se && se.nombre);
const tel = se && (se.celular || se.telefono), ac = llmACargo(m), he = llmHechas(m), pct = ac ? Math.round(he / ac * 100) : 100;
const ul = m.llamadas[0], top = llmTop(m);
const wa = se && se.celular ? `https://wa.me/57${se.celular}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
const avance = ac ? `<span class="llm-av" role="img" aria-label="${llmNum(he)} de ${llmNum(ac)} sedes respondidas"><i style="width:${pct}%"></i></span><span class="llm-av-t">${llmNum(he)} de ${llmNum(ac)} sedes</span>`
: '<span class="llm-av-t">No tiene sedes por responder</span>';
return `<li class="llm-fila e-${e[0]}${abierta ? ' abierta' : ''}" data-m="${id}">
      <div class="llm-c llm-c-mun"><button type="button" class="llm-abre" data-llm-abrir="${id}" aria-expanded="${abierta}" aria-controls="llm-d-${id}">
          <span class="llm-mun">${nom}</span>${ic('flecha')}</button><span class="sg-etiqueta a2-et ${e[0]}">${e[1]}</span></div>
      <div class="llm-c llm-c-av"><span class="llm-rot">Avance</span>${avance}${top ? `<span class="llm-top">+ ${llmPl(top, 'sede', 'sedes')} de Prioridad 1</span>` : ''}${llmSa(m) ? `<span class="llm-top">+ ${llmPl(llmSa(m), 'sede', 'sedes')} sin afectación</span>` : ''}</div>
      <div class="llm-c llm-c-falta"><span class="llm-rot">Le falta</span>${esc(llmFaltaCorto(m))}</div>
      <div class="llm-c llm-c-tel"><span class="llm-rot">Llamar a</span>${se ? `<b>${esc(se.nombre)}</b>${tel ? `<a href="tel:${esc(tel.replace(/[^\d+]/g, ''))}">${esc(tel)}</a>` : '<span class="llm-tenue">Sin teléfono</span>'}` : '<span class="llm-tenue">Sin contacto registrado</span>'}</div>
      <div class="llm-c llm-c-ult"><span class="llm-rot">Última llamada</span>${ul ? `${esc(hace(ul.fecha))}<small>${esc(ul.resultado)}</small>` : '<span class="llm-nunca">Nunca</span>'}</div>
      <div class="llm-c llm-c-acc">${msg ? `<a class="sg-btn sec" href="${wa}" target="_blank" rel="noopener">WhatsApp<span class="sg-oculto-visual"> a ${esc(se && se.celular ? se.nombre : nom)} (se abre en otra pestaña)</span></a>` : ''}
        ${llmPuedeAnotar() ? `<button type="button" class="sg-btn prim" data-llm-anotar="${id}" aria-expanded="${llmAnotando.has(m.municipio)}">${ic('telefono')}Anotar<span class="sg-oculto-visual"> llamada a ${nom}</span></button>` : ''}</div>
      ${abierta ? llmDetalle(m, msg) : ''}</li>`;
}
function llmDetalle(m, msg){
const id = esc(m.municipio), se = m.secretario, faltas = llmFaltas(m, llmDatos.abierto);
const asunto = `Reconstrucción de sedes educativas de ${llmNombre(m.municipio)}: lo que falta`;
const correo = se && se.correo && msg ? `<a class="sg-btn sec" href="mailto:${encodeURIComponent(se.correo)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(msg)}">${ic('documento')}Correo<span class="sg-oculto-visual"> a ${esc(se.nombre)}</span></a>` : '';
const contacto = se ? `${esc(se.cargo || 'Secretario(a) de Educación')}: <b>${esc(se.nombre)}</b>${se.celular ? ` · celular ${esc(se.celular)}` : ''}${se.telefono ? ` · teléfono ${esc(se.telefono)}` : ''}${se.correo ? ` · ${esc(se.correo)}` : ''}` : 'Sin secretario(a) de educación registrado.';
return `<div class="llm-det" id="llm-d-${id}">
      <div class="llm-det-a"><p class="llm-contacto">${contacto}</p><p class="llm-contacto">Alcalde: <b>${esc(m.alcalde ? llmNombre(m.alcalde) : 'sin registrar')}</b></p>
        <ul class="llm-faltas">${faltas.length ? faltas.map(x => `<li>${esc(x)}</li>`).join('') : '<li class="llm-aldia">Al día.</li>'}</ul>
        ${msg ? `<div class="llm-acc"><button type="button" class="sg-btn sec" data-llm-copiar="${id}">${ic('documento')}Copiar mensaje</button>${correo}</div>` : ''}</div>
      <div class="llm-det-b"><h3>Llamadas anotadas${m.total_llamadas > m.llamadas.length ? ` (las ${m.llamadas.length} últimas de ${m.total_llamadas})` : ''}</h3>
        ${m.llamadas.length ? `<ul class="llm-hist">${m.llamadas.map(x => `<li><b>${esc(llmFechaHora(x.fecha))}</b> · ${esc(x.resultado)} · ${esc(x.por || 'sin nombre')}${x.nota ? `<span>${esc(x.nota)}</span>` : ''}</li>`).join('')}</ul>` : '<p class="llm-tenue">Todavía no hay llamadas anotadas.</p>'}
        ${llmAnotando.has(m.municipio) ? llmForm(m) : ''}</div></div>`;
}
function llmForm(m){
const id = esc(m.municipio);
return `<form class="llm-form" data-llm-form="${id}" autocomplete="off">
      <label class="sg-campo"><span>Resultado</span><select name="resultado" required><option value="">Elija un resultado</option>${llmDatos.resultados.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
      <label class="sg-campo"><span>Nota (opcional) <em class="llm-cuenta" data-llm-cuenta>0 de 300</em></span><textarea name="nota" rows="2" maxlength="300"></textarea></label>
      <div class="llm-acc"><button type="submit" class="sg-btn prim">Guardar llamada</button><button type="button" class="sg-btn sec" data-llm-cancelar="${id}">Cancelar</button></div>
      <p class="llm-err" role="alert" hidden></p></form>`;
}
function llmEntrada(ev){
const t = ev.target;
if (t.name === 'nota'){ const c = t.closest('form').querySelector('[data-llm-cuenta]'); if (c) c.textContent = `${t.value.length} de 300`; }
}
async function llmCopiar(texto){
try { await navigator.clipboard.writeText(texto); return true; }
catch (e) {
const a = document.createElement('textarea'); a.value = texto; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;left:-9999px;top:0';
document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
a.remove(); return ok;
}
}
async function llmGuardar(form){
const m = form.dataset.llmForm, resultado = form.elements.resultado.value, nota = form.elements.nota.value, err = form.querySelector('.llm-err');
err.hidden = true;
if (!resultado){ err.textContent = 'Elija el resultado de la llamada.'; err.hidden = false; form.elements.resultado.focus(); return; }
const btn = form.querySelector('[type=submit]'), soltar = ocupar(btn, 'Guardando…');
let r;
try { r = await backend('registrarLlamada', { token: sesion.token, municipio: m, resultado, nota }); }
catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
soltar();
if (!llmRaiz || !llmRaiz.isConnected) return;
if (!r || !r.ok){ err.textContent = (r && r.error) || 'No se pudo anotar la llamada.'; err.hidden = false; return; }
const i = llmDatos.municipios.findIndex(x => x.municipio === m);
if (i >= 0 && r.entrada) llmDatos.municipios[i] = r.entrada;
llmAnotando.delete(m);
avisar('Llamada anotada.', 'ok');
llmPintar();
const b = llmRaiz.querySelector(`[data-llm-anotar="${CSS.escape(m)}"]`); if (b) b.focus();
}
function llmClic(ev){
const t = ev.target, q = s => { const x = t.closest(s); return x; };
let x;
if (q('[data-llm-otra]')) pintarLlamadas(llmRaiz.parentElement);
else if ((x = q('[data-llm-f]'))){ llmFiltro = x.dataset.llmF; llmRaiz.querySelectorAll('[data-llm-f]').forEach(b => b.setAttribute('aria-pressed', String(b === x))); llmLista(); }
else if ((x = q('[data-llm-abrir]'))){ const m = x.dataset.llmAbrir; if (llmAbiertas.has(m) || llmAnotando.has(m)){ llmAbiertas.delete(m); llmAnotando.delete(m); } else llmAbiertas.add(m); llmRefrescar(m, '[data-llm-abrir]'); }
else if ((x = q('[data-llm-anotar]'))){ const m = x.dataset.llmAnotar; llmAnotando.has(m) ? llmAnotando.delete(m) : llmAnotando.add(m); llmRefrescar(m, '[data-llm-anotar]', llmAnotando.has(m) ? 'select' : ''); }
else if ((x = q('.llm-fila')) && !t.closest('a, button, select, textarea, input, label, .llm-det')){ const b = x.querySelector('[data-llm-abrir]'); if (b) b.click(); }
else if ((x = q('[data-llm-cancelar]'))){ const m = x.dataset.llmCancelar; llmAnotando.delete(m); llmRefrescar(m, '[data-llm-anotar]'); }
else if ((x = q('[data-llm-copiar]'))){
const m = llmDatos.municipios.find(y => y.municipio === x.dataset.llmCopiar);
llmCopiar(llmMensaje(m, m.secretario && m.secretario.nombre)).then(ok => avisar(ok ? 'Mensaje copiado. Péguelo en WhatsApp o en un correo.' : 'No se pudo copiar. Use «Abrir WhatsApp».', ok ? 'ok' : 'error'));
}
}
function llmRefrescar(muni, selector, foco){
const f = llmRaiz.querySelector(`.llm-fila[data-m="${CSS.escape(muni)}"]`), m = llmDatos.municipios.find(y => y.municipio === muni);
if (!f || !m) return;
f.outerHTML = llmFila(m);
const nuevo = llmRaiz.querySelector(`.llm-fila[data-m="${CSS.escape(muni)}"]`);
const c = foco === 'select' ? nuevo.querySelector('select') : nuevo.querySelector(selector);
if (c) c.focus();
}
document.addEventListener('submit', ev => {
const f = ev.target.closest && ev.target.closest('[data-llm-form]');
if (!f) return;
ev.preventDefault(); llmGuardar(f);
});
;
const top140 = (function () {
const ESTADO = { EN_REVISION: ['ambar', 'En revisión'], ACEPTADA: ['ok', 'Aceptada'], RECHAZADA: ['no', 'Rechazada'] };
let D = null, recargar = null, V = null;
const fecha = f => { const d = new Date(f); return f && !isNaN(d) ? d.toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }) : '—'; };
async function aviso(cont, recargarPlan) {
recargar = recargarPlan;
const caja = cont && cont.querySelector('#plan-t140');
if (!caja || typeof sesion === 'undefined' || !sesion || !sesion.token || (typeof rol !== 'undefined' && rol === 'alcalde')) return;
let r;
try { r = await backend('listarTop140', { token: sesion.token }); } catch (e) { r = null; }
if (!r || !r.ok || !r.solicitudes.length) { caja.hidden = true; return; }
D = r;
caja.hidden = false;
caja.innerHTML = `<p><b>Solicitudes para sacar sedes de Prioridad 1:</b> ${r.en_revision ? `${r.en_revision} en revisión` : 'ninguna en revisión'} · ${r.solicitudes.length} en total.</p>
      <button type="button" class="plan-btn" data-t140="abrir">${r.en_revision && r.puede_decidir ? 'Revisar' : 'Ver'}</button>`;
caja.onclick = e => { if (e.target.closest('[data-t140="abrir"]')) abrir(); };
if (V && !V.cerrada) pintar();
}
function abrir() {
V = ventana({ titulo: 'Solicitudes de Prioridad 1', ancho: 820 });
V.el.addEventListener('click', clic);
pintar();
}
function pintar() {
if (!V || !D) return;
V.titulo('Solicitudes de Prioridad 1', `Hoy hay ${D.sedes_top140} sedes en Prioridad 1. Al aceptar, la sede recomendada entra y la otra sale: el número no cambia.`);
V.cuerpo.innerHTML = D.solicitudes.map(s => {
const [cl, tx] = ESTADO[s.estado] || ['no', s.estado], abierta = s.estado === 'EN_REVISION' && D.puede_decidir;
return `<article class="t140-sol" data-id="${esc(s.id_solicitud)}">
        <header><h3>${esc(s.sede)} <small>${esc(s.municipio)} · DANE ${esc(s.dane_sede)}</small></h3><span class="sg-etiqueta ${cl}">${esc(tx)}</span></header>
        <dl>
          <div><dt>Sale de Prioridad 1</dt><dd>${esc(s.sede)}</dd></div>
          <div><dt>Entra en su lugar</dt><dd>${esc(s.sede_propuesta)} <small>DANE ${esc(s.dane_propuesta)}</small></dd></div>
          <div class="ancho"><dt>Motivo de la alcaldía</dt><dd>${esc(s.motivo)}</dd></div>
          <div><dt>Enviada</dt><dd>${esc(fecha(s.fecha))}${s.nombre_solicitante ? ' · ' + esc(s.nombre_solicitante) : ''}</dd></div>
          <div><dt>Carta del rector</dt><dd><button type="button" class="plan-btn" data-t140="carta">Ver la carta</button></dd></div>
          ${s.estado !== 'EN_REVISION' ? `<div class="ancho"><dt>Decisión</dt><dd>${esc(fecha(s.fecha_decision))}${s.nombre_decisor ? ' · ' + esc(s.nombre_decisor) : ''}${s.comentario ? ': «' + esc(s.comentario) + '»' : ''}</dd></div>` : ''}
        </dl>
        ${abierta ? `<label class="t140-com"><span>Comentario para la alcaldía <small>(obligatorio para rechazar)</small></span><textarea rows="2" maxlength="1000" data-t140="com"></textarea></label>
          <div class="t140-acc"><button type="button" class="plan-btn" data-t140="rechazar">Rechazar</button><button type="button" class="plan-btn plan-btn-pri" data-t140="aceptar">Aceptar el cambio</button></div>` : ''}
      </article>`;
}).join('');
}
async function clic(e) {
const b = e.target.closest('[data-t140]');
if (!b || b.disabled) return;
const art = b.closest('.t140-sol'), s = art && D.solicitudes.find(x => x.id_solicitud === art.dataset.id);
if (!s) return;
const acc = b.dataset.t140;
if (acc === 'carta') return carta(b, s);
if (acc !== 'aceptar' && acc !== 'rechazar') return;
const com = art.querySelector('[data-t140="com"]').value.trim();
if (acc === 'rechazar' && com.length < 10) { avisar('Para rechazar, escriba el motivo (al menos 10 caracteres): la alcaldía lo verá.', 'error'); art.querySelector('[data-t140="com"]').focus(); return; }
const ok = await confirmar(acc === 'aceptar'
? { titulo: 'Aceptar el cambio', aceptar: 'Aceptar el cambio', html: `<p>En la tabla del plan, <b>${esc(s.sede)}</b> sale de Prioridad 1 y <b>${esc(s.sede_propuesta)}</b> entra. Las dos sedes intercambian la clasificación de atención y el plan de acción; el cambio queda en el historial con su nombre.</p>` }
: { titulo: 'Rechazar la solicitud', aceptar: 'Rechazar', peligro: true, html: `<p>${esc(s.sede)} sigue en Prioridad 1. La alcaldía de ${esc(s.municipio)} verá su comentario.</p>` });
if (!ok) return;
const soltar = ocupar(b, acc === 'aceptar' ? 'Aplicando…' : 'Guardando…');
let r;
try { r = await backend('decidirTop140', { token: sesion.token, id_solicitud: s.id_solicitud, decision: acc === 'aceptar' ? 'ACEPTADA' : 'RECHAZADA', comentario: com }); }
catch (err) { r = { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
finally { soltar(); }
if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo guardar la decisión.', 'error'); return; }
avisar(acc === 'aceptar' ? `Listo: ${s.sede_propuesta} entró a Prioridad 1 y ${s.sede} salió.` : 'Solicitud rechazada. La alcaldía verá su comentario.', 'ok');
if (acc === 'aceptar' && typeof recargar === 'function') recargar(true);
const cont = document.querySelector('#plan-t140');
await aviso(cont && cont.parentElement, recargar);
}
async function carta(b, s) {
const soltar = ocupar(b, 'Abriendo…');
try {
const r = await backend('descargarCartaTop140', { token: sesion.token, id_solicitud: s.id_solicitud });
if (!r || !r.ok) { avisar((r && r.error) || 'No se pudo abrir la carta.', 'error'); return; }
const bytes = Uint8Array.from(atob(r.contenido_b64), c => c.charCodeAt(0));
const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a');
a.href = url; a.download = r.nombre || 'carta.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
} catch (err) { avisar(err.message || 'No se pudo contactar el servidor.', 'error'); }
finally { soltar(); }
}
return { aviso };
})();
function top140Aviso(cont, recargarPlan) { return top140.aviso(cont, recargarPlan); }
;
const CIF_FUENTE = 'Fuente: tabla del plan del aplicativo de reconstrucción de sedes, con lo reportado por las alcaldías en el corte indicado. Universo tomado de fctMaestra.';
let cifRaiz = null, cifMunis = null, cifMuni = 'CALDAS', cifHoy = null, cifGuardadas = [], cifVer = 'hoy' , cifNuevaId = '';
const cifNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const cifNombre = s => s === 'CALDAS' ? 'Caldas' : String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y|La|Las|El)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
const cifFechaCorta = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(d); };
const cifFechaHora = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(d).replace(' a las ', ', '); };
const cifFmt = (v, t) => t === 'cop' ? cop(v) : cifNum(v);
function cifTablas(c){
const S = [{ id: 'sedes', t: 'Sedes', tipo: 'n' }], V = [{ id: 'v', t: 'Cifra', tipo: 'n' }];
const f1 = (k, n, tipo) => ({ k, v: { v: n }, tipo });
return [
{ titulo: 'Sedes, instituciones y matrícula', cols: V, filas: [f1('Sedes', c.sedes), f1('Instituciones educativas', c.instituciones), f1('Estudiantes matriculados', c.matricula)] },
{ titulo: 'Nivel de afectación', cols: [{ id: 'sedes', t: 'Sedes', tipo: 'n' }, { id: 'mat', t: 'Matrícula', tipo: 'n' }],
filas: (c.niveles || []).map(x => ({ k: x.nivel, v: { sedes: x.sedes, mat: x.matricula } })) },
{ titulo: 'Intervención y estado de la obra', cols: S, filas: [{ sub: 'Intervención' },
{ k: 'Con intervención', v: { sedes: c.intervencion.si } }, { k: 'Sin intervención', v: { sedes: c.intervencion.no } }, { k: 'Sin respuesta de la alcaldía', v: { sedes: c.intervencion.sin_respuesta } },
{ sub: 'Estado de la obra (solo sedes con intervención)' }].concat(Object.keys(c.estado_obra || {}).map(k => ({ k, v: { sedes: c.estado_obra[k] } }))) },
{ titulo: 'Quién interviene', cols: S, filas: (c.quien || []).map(x => ({ k: x.quien, v: { sedes: x.sedes } })) },
{ titulo: 'Valor reportado', cols: V, filas: [{ k: 'Valor total reportado por las alcaldías', v: { v: c.valor.total }, tipo: 'cop' }, f1('Sedes con valor reportado', c.valor.sedes_con_valor)] },
{ titulo: 'Autorización para prestar el servicio', cols: S, filas: [{ k: 'Autorizadas', v: { sedes: c.autorizado.si } }, { k: 'No autorizadas', v: { sedes: c.autorizado.no } }] },
{ titulo: 'Modalidad de clase actual', cols: S, filas: (c.modalidad || []).map(x => ({ k: x.modalidad, v: { sedes: x.sedes } })) },
{ titulo: 'Plan de acción y clasificación', cols: S, filas: [{ sub: 'Plan de acción' }].concat((c.plan_accion || []).map(x => ({ k: x.plan, v: { sedes: x.sedes } })),
[{ sub: 'Clasificación de la atención' }], (c.clasificacion || []).map(x => ({ k: x.clasificacion, v: { sedes: x.sedes } }))) },
{ titulo: 'De qué corte sale el dato', cols: S, filas: [{ k: 'Corte 1', v: { sedes: c.corte_dato.corte1 } }, { k: 'Corte 2', v: { sedes: c.corte_dato.corte2 } }, { k: 'Sin dato', v: { sedes: c.corte_dato.sin_dato } }] },
{ titulo: 'Certificados del corte 2', cols: [{ id: 'v', t: 'Municipios', tipo: 'n' }], filas: [f1('Con certificado cargado', c.corte2.municipios_cargados), f1('En el conjunto', c.corte2.municipios)] } ];
}
const cifValor = (f, col) => (f.v && f.v[col.id] != null ? cifFmt(f.v[col.id], f.tipo || col.tipo) : '—');
const cifEncabezado = () => encabezado({ icono: 'tabla', titulo: 'Cifras para oficios', sub: 'Elija el municipio: sale el cuadro con su fecha de corte. Guárdelo para que el siguiente oficio use las mismas cifras.',
acciones: '<button type="button" class="sg-btn sec" data-cif-otra>Actualizar</button>' });
async function pintarCifras(contenedor){
const raiz = document.createElement('div');
raiz.className = 'cif';
contenedor.replaceChildren(raiz);
cifRaiz = raiz;
raiz.addEventListener('click', cifClic);
raiz.addEventListener('change', ev => { if (ev.target.id === 'cif-muni'){ cifMuni = ev.target.value; cifCargar(); } });
raiz.addEventListener('submit', ev => { if (ev.target.id === 'cif-form'){ ev.preventDefault(); cifGuardar(); } });
raiz.innerHTML = cifEncabezado() + '<p class="cif-carga" role="status">Cargando las cifras…</p>';
if (!cifMunis){
try { const r = await backend('listaLlamadas', { token: sesion.token }); if (r && r.ok) cifMunis = r.municipios.map(m => m.municipio).sort((a, b) => a.localeCompare(b, 'es')); } catch (e) { }
if (!cifMunis) cifMunis = [];
}
if (raiz !== cifRaiz || !raiz.isConnected) return;
cifCargar();
}
async function cifCargar(){
const raiz = cifRaiz, muni = cifMuni;
raiz.innerHTML = cifEncabezado() + cifSelector() + '<p class="cif-carga" role="status">Calculando las cifras…</p>';
let r, error = '';
try { r = await backend('cifrasOficio', { token: sesion.token, municipio: muni === 'CALDAS' ? '' : muni }); if (!r || !r.ok) error = (r && r.error) || 'No se pudo consultar el servidor.'; }
catch (err) { error = err.message || 'No se pudo contactar el servidor.'; }
if (raiz !== cifRaiz || !raiz.isConnected || muni !== cifMuni) return;
if (error){ raiz.querySelector('.cif-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudieron calcular las cifras</b><p>${esc(error)}</p><button type="button" class="sg-btn prim" data-cif-otra>Reintentar</button></div>`; return; }
cifHoy = r; cifGuardadas = r.guardadas || [];
cifVer = cifGuardadas.length ? cifGuardadas[0].id : 'hoy';
cifNuevaId = '';
cifPintar();
}
const cifSelector = () => `<div class="cif-sel"><label class="sg-campo"><span>Municipio</span><select id="cif-muni">
    <option value="CALDAS"${cifMuni === 'CALDAS' ? ' selected' : ''}>Todo Caldas</option>${(cifMunis || []).map(m => `<option value="${esc(m)}"${m === cifMuni ? ' selected' : ''}>${esc(cifNombre(m))}</option>`).join('')}</select></label></div>`;
function cifActual(){
if (cifVer === 'hoy') return { cifras: cifHoy.cifras, fecha: cifHoy.fecha_corte, guardada: null };
const g = cifGuardadas.find(x => x.id === cifVer);
return g ? { cifras: g.cifras, fecha: g.fecha_corte, guardada: g } : { cifras: cifHoy.cifras, fecha: cifHoy.fecha_corte, guardada: null };
}
function cifPintar(){
const M = cifNombre(cifMuni), act = cifActual(), g0 = cifGuardadas[0];
const aviso = g0 ? `<div class="sg-aviso ambar cif-aviso" role="status"><p>El último oficio de <b>${esc(M)}</b> usó las cifras del <b>${esc(cifFechaCorta(g0.fecha_corte))}</b>${g0.referencia ? ` (${esc(g0.referencia)})` : ''}. Úselas otra vez para que cuadren.</p>
      <div class="cif-acc"><button type="button" class="sg-btn ${act.guardada && act.guardada.id === g0.id ? 'prim' : 'sec'}" data-cif-ver="${esc(g0.id)}" aria-pressed="${!!act.guardada && act.guardada.id === g0.id}">Usar esas cifras</button>
      <button type="button" class="sg-btn ${act.guardada ? 'sec' : 'prim'}" data-cif-ver="hoy" aria-pressed="${!act.guardada}">Calcular con los datos de hoy</button></div></div>` : '';
const nueva = cifNuevaId && act.guardada && act.guardada.id === cifNuevaId
? `<div class="sg-aviso ok cif-aviso" role="status"><p>Cifras guardadas. El servidor las calculó con fecha de corte <b>${esc(cifFechaHora(act.guardada.fecha_corte))}</b>${act.guardada.referencia ? ', referencia «' + esc(act.guardada.referencia) + '»' : ''}, por ${esc(act.guardada.por || '—')}. Es lo que está a la vista.</p></div>` : '';
const comparar = act.guardada ? cifHoy.cifras : null;
const lista = cifGuardadas.length ? `<section class="sg-ficha cif-lista" aria-labelledby="cif-lh"><h2 id="cif-lh">Cifras guardadas de ${esc(M)}</h2><ul>${cifGuardadas.map(x =>
`<li><button type="button" class="cif-it" data-cif-ver="${esc(x.id)}" aria-pressed="${!!act.guardada && act.guardada.id === x.id}"><b>${esc(cifFechaHora(x.fecha_corte))}</b><span>${x.referencia ? esc(x.referencia) : 'Sin referencia'}</span><small>${esc(x.por || '—')}</small></button></li>`).join('')}</ul></section>` : '';
const puedeGuardar = sesion && (sesion.rolBackend === 'ADMINISTRADOR' || sesion.rolBackend === 'VERIFICADOR');
const guardar = !act.guardada && puedeGuardar ? `<form id="cif-form" class="cif-guardar" autocomplete="off"><label class="sg-campo"><span>Oficio o referencia (opcional) <em class="cif-cuenta" id="cif-cuenta">0 de 120</em></span>
      <input id="cif-ref" name="referencia" type="text" maxlength="120" placeholder="Por ejemplo: Oficio 2026-EE-000000"></label><button type="submit" class="sg-btn prim">Guardar estas cifras</button></form>` : '';
cifRaiz.innerHTML = cifEncabezado() + cifSelector() + aviso + nueva + `<section class="sg-ficha cif-cuadro" aria-labelledby="cif-t">
      <div class="cif-cab"><div><h2 id="cif-t">Cifras de ${esc(M)} · fecha de corte: ${esc(cifFechaHora(act.fecha))}</h2><p class="cif-uni">${esc(act.cifras.universo)}</p>
        ${comparar ? `<p class="cif-uni">La columna «Hoy» usa los datos del ${esc(cifFechaHora(cifHoy.fecha_corte))}; lo que cambió lleva la marca «Cambió».</p>` : ''}</div>
        <div class="cif-acc"><button type="button" class="sg-btn sec" data-cif-word>${ic('documento')}Copiar para Word</button><button type="button" class="sg-btn sec" data-cif-imprimir>Imprimir</button></div></div>
      <div class="vd cif-vd" aria-label="Cifras principales"><div class="vd-kpi"><div class="vd-k"><span class="vd-k-n">${cifFmt(act.cifras.sedes, 'n')}</span><span class="vd-k-l">Sedes</span></div><div class="vd-k"><span class="vd-k-n">${cifFmt(act.cifras.instituciones, 'n')}</span><span class="vd-k-l">Instituciones educativas</span></div><div class="vd-k"><span class="vd-k-n">${cifFmt(act.cifras.matricula, 'n')}</span><span class="vd-k-l">Estudiantes matriculados</span></div><div class="vd-k"><span class="vd-k-n cif-plata">${cifFmt(act.cifras.valor.total, 'cop')}</span><span class="vd-k-l">Valor reportado por las alcaldías</span></div></div></div>
      ${cifHtmlPantalla(act.cifras, comparar)}
      <p class="cif-fuente">${esc(CIF_FUENTE)}</p></section>${guardar}${lista}`;
const ref = document.getElementById('cif-ref'); if (ref) ref.addEventListener('input', () => { document.getElementById('cif-cuenta').textContent = `${ref.value.length} de 120`; });
}
function cifHtmlPantalla(c, hoy){
const T = cifTablas(c), H = hoy ? cifTablas(hoy) : null;
return T.map((t, i) => {
const th = H ? H[i] : null, filasHoy = th ? Object.fromEntries(th.filas.filter(f => f.k != null).map(f => [f.k, f])) : {};
const rotulosActual = new Set(t.filas.filter(f => f.k != null).map(f => f.k));
const extra = th ? th.filas.filter(f => f.k != null && !rotulosActual.has(f.k)) : [];
const vacia = !t.filas.length && !extra.length;
const ncol = t.cols.length * (th ? 2 : 1) + 1;
const enc = `<tr><th scope="col">Concepto</th>${t.cols.map(x => `<th scope="col" class="num">${esc(x.t)}</th>`).join('')}${th ? t.cols.map(x => `<th scope="col" class="num cif-hoy">${t.cols.length > 1 ? 'Hoy: ' + esc(x.t) : 'Hoy'}</th>`).join('') : ''}</tr>`;
const fila = (f, soloHoy) => {
if (f.sub) return `<tr class="cif-sub"><th colspan="${ncol}" scope="colgroup">${esc(f.sub)}</th></tr>`;
const h = filasHoy[f.k];
const celdas = t.cols.map(x => `<td class="num">${soloHoy ? '—' : cifValor(f, x)}</td>`).join('');
const hoyC = th ? t.cols.map(x => { const a = soloHoy ? undefined : (f.v || {})[x.id], b = h && h.v ? h.v[x.id] : undefined, cambio = Number(a || 0) !== Number(b || 0);
return `<td class="num cif-hoy${cambio ? ' cif-cambio' : ''}">${h ? cifValor(h, x) : '—'}${cambio ? ' <span class="sg-etiqueta ambar">Cambió</span>' : ''}</td>`; }).join('') : '';
return `<tr><th scope="row">${esc(f.k)}</th>${celdas}${hoyC}</tr>`;
};
return `<div class="cif-t"><h3>${esc(t.titulo)}</h3><div class="sg-tabla"><table class="sg-hoja cif-hoja"><thead>${enc}</thead><tbody>${vacia ? `<tr><td colspan="${ncol}" class="sg-tenue">Sin datos.</td></tr>`
: t.filas.map(f => fila(f, false)).join('') + extra.map(f => fila(f, true)).join('')}</tbody></table></div></div>`;
}).join('');
}
function cifDocumento(act){
const M = cifNombre(cifMuni), titulo = `Cifras de ${M} · fecha de corte: ${cifFechaHora(act.fecha)}`, T = cifTablas(act.cifras);
let html = `<h3>${esc(titulo)}</h3><p>${esc(act.cifras.universo)}</p>`, txt = titulo + '\n' + act.cifras.universo + '\n';
T.forEach(t => {
html += `<p><b>${esc(t.titulo)}</b></p><table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse"><tr><th align="left">Concepto</th>${t.cols.map(x => `<th align="right">${esc(x.t)}</th>`).join('')}</tr>`;
txt += '\n' + t.titulo + '\n';
t.filas.forEach(f => {
if (f.sub){ html += `<tr><td colspan="${t.cols.length + 1}"><i>${esc(f.sub)}</i></td></tr>`; txt += f.sub + '\n'; return; }
html += `<tr><td>${esc(f.k)}</td>${t.cols.map(x => `<td align="right">${esc(cifValor(f, x))}</td>`).join('')}</tr>`;
txt += [f.k].concat(t.cols.map(x => cifValor(f, x))).join('\t') + '\n';
});
html += '</table>';
});
html += `<p><small>${esc(CIF_FUENTE)}</small></p>`; txt += '\n' + CIF_FUENTE + '\n';
return { html, txt };
}
async function cifCopiarWord(){
const d = cifDocumento(cifActual());
try {
if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write){
await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([d.html], { type: 'text/html' }), 'text/plain': new Blob([d.txt], { type: 'text/plain' }) })]);
} else await navigator.clipboard.writeText(d.txt);
avisar('Cuadro copiado. Péguelo en Word.', 'ok');
} catch (e) {
try { await navigator.clipboard.writeText(d.txt); avisar('Se copió como texto con tabuladores (el navegador no dejó copiar la tabla).', 'info'); }
catch (x) { avisar('No se pudo copiar. Use «Imprimir» y guarde como PDF.', 'error'); }
}
}
function cifImprimir(){
const d = cifDocumento(cifActual()), f = document.createElement('iframe');
f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
f.srcdoc = `<!doctype html><html lang="es"><meta charset="utf-8"><title>Cifras para oficio</title><style>body{font:12pt/1.4 Arial,sans-serif;color:#000;margin:16mm}table{width:100%;margin-bottom:10pt;page-break-inside:avoid}td,th{font-size:11pt}</style><body>${d.html}</body></html>`;
f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { avisar('No se pudo abrir la impresión.', 'error'); } setTimeout(() => f.remove(), 60000); };
document.body.appendChild(f);
}
async function cifGuardar(){
const form = document.getElementById('cif-form'), btn = form.querySelector('[type=submit]'), ref = form.elements.referencia.value, soltar = ocupar(btn, 'Guardando…');
let r;
try { r = await backend('guardarCifrasOficio', { token: sesion.token, municipio: cifMuni === 'CALDAS' ? '' : cifMuni, referencia: ref }); }
catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
soltar();
if (!cifRaiz || !cifRaiz.isConnected) return;
if (!r || !r.ok){ avisar((r && r.error) || 'No se pudieron guardar las cifras.', 'error'); return; }
cifGuardadas = [r.guardada].concat(cifGuardadas).slice(0, 10);
cifVer = r.guardada.id; cifNuevaId = r.guardada.id;
avisar('Cifras guardadas.', 'ok');
cifPintar();
const t = document.getElementById('cif-t'); if (t){ t.tabIndex = -1; t.focus(); }
}
function cifClic(ev){
const t = ev.target; let x;
if (t.closest('[data-cif-otra]')) pintarCifras(cifRaiz.parentElement);
else if ((x = t.closest('[data-cif-ver]'))){ cifVer = x.dataset.cifVer; cifNuevaId = ''; cifPintar(); }
else if (t.closest('[data-cif-word]')) cifCopiarWord();
else if (t.closest('[data-cif-imprimir]')) cifImprimir();
}
;
const RSL_VISTAS = [['jefatura', 'Jefatura'], ['INFRAESTRUCTURA', 'Infraestructura'], ['PLANEACION', 'Planeación'], ['CONSULTA', 'Consulta'], ['alcaldia', 'Alcaldía'], ['VERIFICADOR', 'Otro verificador']].filter(v => INFRA_ACTIVA || v[0] !== 'INFRAESTRUCTURA');
const RSL_MAX = 10;
let rslRaiz = null, rslDatos = null, rslVer = 'jefatura', rslMuni = '', rslBorrador = '', rslErrP = '', rslErrV = '', rslArmado = null, rslTimer = 0;
const rslNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const rslPl = (n, uno, varios) => rslNum(n) + ' ' + (Number(n) === 1 ? uno : varios);
const rslFecha = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(d).replace(' a las ', ', '); };
const rslDia = f => { const d = new Date(f); return isNaN(d) ? '—' : new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' }).format(d); };
const rslEstado = e => ({ ENVIADO: 'enviado', ERROR: 'con error' }[String(e).toUpperCase()] || String(e || '').toLowerCase());
const rslEncabezado = () => encabezado({ icono: 'calendario', titulo: 'Resumen de los lunes', sub: 'Cada lunes a las 7 a. m. le llega un correo a cada persona del sistema según su rol, y el completo a la jefatura.',
acciones: '<button type="button" class="sg-btn sec" data-rsl-otra>Actualizar</button>' });
async function rslPedir(ver, muni){
const d = { token: sesion.token, ver };
if (ver === 'alcaldia' && muni) d.municipio = muni;
try { const r = await backend('resumenLunes', d); return (r && r.ok) ? r : { ok: false, error: (r && r.error) || 'No se pudo consultar el servidor.' }; }
catch (err) { return { ok: false, error: err.message || 'No se pudo contactar el servidor.' }; }
}
async function pintarResumen(contenedor){
const raiz = document.createElement('div');
raiz.className = 'rsl';
contenedor.replaceChildren(raiz);
rslRaiz = raiz;
rslArmado = null; clearTimeout(rslTimer);
raiz.addEventListener('click', rslClic);
raiz.addEventListener('change', rslCambio);
raiz.addEventListener('input', rslEntrada);
raiz.addEventListener('submit', rslEnviar);
if (rol !== 'admin'){ raiz.innerHTML = rslEncabezado() + '<div class="sg-vacio" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
raiz.innerHTML = rslEncabezado() + '<p class="rsl-carga" role="status">Armando el resumen…</p>';
const r = await rslPedir(rslVer, rslMuni);
if (raiz !== rslRaiz || !raiz.isConnected) return;
if (!r.ok){
raiz.querySelector('.rsl-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo armar el resumen</b><p>${esc(r.error)}</p><button type="button" class="sg-btn prim" data-rsl-otra>Reintentar</button></div>`;
return;
}
rslDatos = r; rslVer = r.ver || rslVer; rslMuni = r.municipio || rslMuni;
rslPintar();
}
function rslEstadoFicha(r){
const n = Number(r.destinos) || 0, u = r.ultimo_envio, d = r.destinatarios || {};
const est = (ok, texto) => `<li class="rsl-est"><span class="sg-etiqueta ${ok ? 'ok' : 'ambar'}">${ok ? 'Listo' : 'Falta'}</span><span>${texto}</span></li>`;
const partes = [`jefatura ${rslNum(d.jefatura)}`, `Infraestructura ${rslNum(d.infraestructura)}`, `Planeación ${rslNum(d.planeacion)}`].filter(x => INFRA_ACTIVA || !x.startsWith('Infra'));
if (Number(d.verificador) > 0) partes.push(`otros verificadores ${rslNum(d.verificador)}`);
partes.push(`Consulta ${rslNum(d.consulta)}`, `alcaldías ${rslNum(d.alcaldias)}`);
const om = Number(d.omitidos) || 0;
return `<section class="sg-ficha rsl-estado" aria-labelledby="rsl-e"><h2 id="rsl-e">Estado del envío</h2><ul>
        ${est(r.programado, r.programado ? 'Programado' : 'No programado: falta correr <code>configurarResumenLunes()</code> en Apps Script')}
        ${est(n > 0, n > 0 ? `${rslPl(n, 'correo', 'correos')}: ${partes.join(' · ')}` : 'Todavía no hay a quién enviarlo: falta un usuario activo con correo o la propiedad <code>CORREOS_RESUMEN_LUNES</code>')}
        ${Number(r.propiedad) > 0 ? '' : '<li class="rsl-est"><span class="sg-etiqueta ambar">Aviso</span><span>Para que le llegue al jefe, ponga su correo en la propiedad <code>CORREOS_RESUMEN_LUNES</code> del Apps Script.</span></li>'}
        ${om > 0 ? `<li class="rsl-est"><span class="sg-etiqueta ambar">Aviso</span><span>${rslNum(om)} ${om === 1 ? 'usuario activo no lo recibe' : 'usuarios activos no lo reciben'} (sin correo válido o sin municipio del plan).</span></li>` : ''}
        <li class="rsl-est"><span class="sg-etiqueta gris">Último</span><span>${u ? `Último envío: ${esc(rslFecha(u.fecha))}, ${esc(rslEstado(u.estado))}` : 'Todavía no se ha enviado'}</span></li></ul></section>`;
}
function rslPendientes(r){
const p = r.pendientes || [], lleno = p.length >= RSL_MAX;
const lista = p.length ? `<ul class="rsl-pend">${p.map(x => `<li><div class="rsl-pt"><span>${esc(x.texto)}</span><small>${esc(x.por || 'Sin nombre')}, ${esc(rslDia(x.fecha))}</small></div>
        <button type="button" class="sg-btn sec" data-rsl-res="${esc(x.id)}">Resuelto<span class="sg-oculto-visual">: ${esc(x.texto)}</span></button></li>`).join('')}</ul>`
: '<p class="rsl-nada">No hay pendientes anotados.</p>';
return `<section class="sg-ficha" aria-labelledby="rsl-p"><h2 id="rsl-p">Pendientes de la jefatura</h2>
      <p class="rsl-ayuda">Salen de primeros en «Necesita su decisión» del correo de la jefatura hasta que los marque resueltos.</p>${lista}
      <form class="rsl-form" data-rsl-form autocomplete="off"><label class="sg-campo"><span>Nuevo pendiente <em class="rsl-cuenta" data-rsl-cuenta>${rslBorrador.length} de 200</em></span>
        <input type="text" name="texto" maxlength="200" value="${esc(rslBorrador)}"${lleno ? ' disabled' : ''}></label>
        <button type="submit" class="sg-btn prim"${lleno ? ' disabled' : ''}>Agregar</button></form>
      ${lleno ? `<p class="rsl-aviso">Ya hay ${RSL_MAX} pendientes: marque alguno como resuelto antes de agregar otro.</p>` : ''}
      <p class="rsl-err" role="alert"${rslErrP ? '' : ' hidden'}>${esc(rslErrP)}</p></section>`;
}
function rslVista(r){
const d = r.destinatarios || {};
const vistas = RSL_VISTAS.filter(v => v[0] !== 'VERIFICADOR' || Number(d.verificador) > 0);
const chips = vistas.map(v => `<button type="button" class="sg-chip" data-rsl-ver="${v[0]}" aria-pressed="${rslVer === v[0]}">${v[1]}</button>`).join('');
const sel = rslVer === 'alcaldia' ? `<label class="sg-campo rsl-muni"><span>Municipio</span><select data-rsl-muni>${(r.municipios || []).map(m => `<option value="${esc(m)}"${m === rslMuni ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>` : '';
return `<section class="sg-ficha" aria-labelledby="rsl-v"><h2 id="rsl-v">Vista previa</h2>
      <div class="rsl-ver"><span class="rsl-vl" id="rsl-vl">Ver como</span><div class="sg-chips" role="group" aria-labelledby="rsl-vl">${chips}</div>${sel}</div>
      <p class="rsl-err" role="alert"${rslErrV ? '' : ' hidden'}>${esc(rslErrV)}</p>
      ${r.vacio ? '<p class="rsl-vacio" role="status">Esta semana no le llega correo a este perfil: no hay nada que contarle.</p>' : ''}
      <p class="rsl-asunto"><span>Asunto</span><b>${esc(r.asunto)}</b></p><p class="rsl-nota">Cada correo empieza con el nombre de la persona.</p>
      <div class="rsl-sec">${(r.secciones || []).map(s => `<article class="rsl-s"><h3>${esc(s.titulo)}</h3><ul>${(s.lineas || []).map(l => `<li>${esc(l)}</li>`).join('')}</ul></article>`).join('')}</div>
      <details class="rsl-texto"><summary>Ver el texto completo del correo</summary><pre>${esc(r.cuerpo)}</pre></details></section>`;
}
function rslPintar(foco){
if (!rslRaiz) return;
rslArmado = null; clearTimeout(rslTimer);
rslRaiz.innerHTML = rslEncabezado() + rslEstadoFicha(rslDatos) + rslPendientes(rslDatos) + rslVista(rslDatos);
if (foco){ const c = rslRaiz.querySelector(foco); if (c) c.focus(); }
}
async function rslVer_(ver, muni){
const antes = [rslVer, rslMuni];
rslErrV = '';
const sec = rslRaiz.querySelector('[aria-labelledby=rsl-v]'); if (sec) sec.setAttribute('aria-busy', 'true');
const r = await rslPedir(ver, muni);
if (!rslRaiz || !rslRaiz.isConnected) return;
if (!r.ok){ rslVer = antes[0]; rslMuni = antes[1]; rslErrV = r.error; rslPintar(); return; }
rslDatos = r; rslVer = r.ver || ver; rslMuni = r.municipio || muni || '';
rslPintar(`[data-rsl-ver="${rslVer}"]`);
}
function rslClic(ev){
const t = ev.target; let x;
if (t.closest('[data-rsl-otra]')) pintarResumen(rslRaiz.parentElement);
else if ((x = t.closest('[data-rsl-ver]'))){ if (x.dataset.rslVer !== rslVer) rslVer_(x.dataset.rslVer, rslMuni); }
else if ((x = t.closest('[data-rsl-res]'))) rslResolver(x);
}
function rslCambio(ev){ if (ev.target.matches('[data-rsl-muni]')) rslVer_('alcaldia', ev.target.value); }
function rslEntrada(ev){
if (ev.target.name === 'texto'){ rslBorrador = ev.target.value; const c = rslRaiz.querySelector('[data-rsl-cuenta]'); if (c) c.textContent = `${rslBorrador.length} de 200`; }
}
function rslError(msg){ rslErrP = msg || ''; const e = rslRaiz.querySelector('[aria-labelledby=rsl-p] .rsl-err'); if (e){ e.textContent = rslErrP; e.hidden = !rslErrP; } }
async function rslRefrescar(foco){
const r = await rslPedir(rslVer, rslMuni);
if (!rslRaiz || !rslRaiz.isConnected) return;
if (r.ok){ rslDatos = r; rslVer = r.ver || rslVer; rslMuni = r.municipio || rslMuni; } else rslErrV = 'La lista se actualizó, pero no se pudo refrescar la vista previa: ' + r.error;
rslPintar(foco);
}
async function rslEnviar(ev){
const f = ev.target.closest('[data-rsl-form]'); if (!f) return;
ev.preventDefault();
const texto = f.elements.texto.value.trim();
rslError(''); rslErrV = '';
if (texto.length < 3){ rslError('Escriba al menos 3 caracteres.'); f.elements.texto.focus(); return; }
const btn = f.querySelector('[type=submit]'), soltar = ocupar(btn, 'Agregando…');
let r;
try { r = await backend('guardarPendienteJefatura', { token: sesion.token, texto }); }
catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
soltar();
if (!rslRaiz || !rslRaiz.isConnected) return;
if (!r || !r.ok){ rslError((r && r.error) || 'No se pudo agregar el pendiente.'); return; }
rslBorrador = '';
avisar('Pendiente agregado.', 'ok');
await rslRefrescar('[data-rsl-form] input');
}
async function rslResolver(btn){
const id = btn.dataset.rslRes;
if (rslArmado !== id){
rslArmado = id; clearTimeout(rslTimer);
rslRaiz.querySelectorAll('[data-rsl-res]').forEach(b => { b.textContent = 'Resuelto'; b.classList.remove('rsl-armado'); });
btn.textContent = '¿Seguro? Toque otra vez'; btn.classList.add('rsl-armado');
rslTimer = setTimeout(() => { rslArmado = null; if (btn.isConnected){ btn.textContent = 'Resuelto'; btn.classList.remove('rsl-armado'); } }, 4000);
return;
}
clearTimeout(rslTimer); rslArmado = null; rslError(''); rslErrV = '';
const soltar = ocupar(btn, 'Resolviendo…');
let r;
try { r = await backend('resolverPendienteJefatura', { token: sesion.token, id }); }
catch (e) { r = { ok: false, error: e.message || 'No se pudo contactar el servidor.' }; }
soltar();
if (!rslRaiz || !rslRaiz.isConnected) return;
if (!r || !r.ok){ rslError((r && r.error) || 'No se pudo marcar el pendiente.'); btn.textContent = 'Resuelto'; return; }
avisar('Pendiente resuelto.', 'ok');
await rslRefrescar('[data-rsl-form] input');
}
;
let salRaiz = null;
const salFecha = f => rslFecha(f), salHoras = f => (Date.now() - Date.parse(f)) / 36e5;
const salHace = f => { const h = salHoras(f); return h < 1 ? 'hace menos de una hora' : h < 48 ? 'hace ' + rslPl(Math.floor(h), 'hora', 'horas') : 'hace ' + rslPl(Math.floor(h / 24), 'día', 'días'); };
const SAL_TIPOS = { RESUMEN: 'Resumen del cierre', RECORDATORIO: 'Recordatorio a alcaldías', RESUMEN_LUNES: 'Resumen de los lunes', OBRA_VENCIDA: 'Obras vencidas', ALERTA_ERRORES: 'Alerta de errores' };
const salTipo = t => SAL_TIPOS[t] || (t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' '));
const salCab = () => encabezado({ icono: 'verificar', titulo: 'Salud del sistema', sub: 'Qué está encendido, qué falló y qué conviene revisar. Esta pantalla solo informa: no enciende ni envía nada.',
acciones: '<button type="button" class="sg-btn sec" data-sal-otra>Actualizar</button>' });
async function pintarSalud(contenedor){
const raiz = document.createElement('div'); raiz.className = 'sal'; contenedor.replaceChildren(raiz); salRaiz = raiz;
raiz.addEventListener('click', e => { if (e.target.closest('[data-sal-otra]')) pintarSalud(contenedor); });
if (rol !== 'admin'){ raiz.innerHTML = salCab() + '<div class="sg-vacio" role="alert"><b>Esta pantalla es solo para el Administrador.</b></div>'; return; }
raiz.innerHTML = salCab() + '<p class="sal-carga" role="status">Revisando el sistema…</p>';
let r;
try { r = await backend('saludSistema', { token: sesion.token }); } catch (err) { r = { ok: false, error: err.message }; }
if (raiz !== salRaiz || !raiz.isConnected) return;
if (!r || !r.ok){
raiz.querySelector('.sal-carga').outerHTML = `<div class="sg-vacio" role="alert"><b>No se pudo revisar el sistema</b><p>${esc((r && r.error) || 'No se pudo contactar el servidor.')}</p><button type="button" class="sg-btn prim" data-sal-otra>Reintentar</button></div>`;
return;
}
const lista = salRevisar(r);
raiz.innerHTML = salCab() + salConclusion(lista) + salTarjetas(r) + salAutos(r) + salCorreos(r) + salCuentas(r)
+ `<p class="sal-pie">Revisado el ${esc(salFecha(r.generado))}. «Encendida» quiere decir que está programada; la última vez que se vio funcionar está en su propia columna.</p>`;
}
function salRevisar(r){
const l = [], auto = id => r.automatizaciones.find(a => a.id === id) || {};
r.automatizaciones.filter(a => a.necesaria && a.encendida === false).forEach(a => l.push(`«${a.nombre}» está apagada.`));
if (r.automatizaciones.some(a => a.encendida === null)) l.push('No se pudo leer qué automatizaciones están encendidas.');
if (!r.respaldo) l.push('No se pudo leer la carpeta de respaldos.');
else if (!r.respaldo.ultimo) l.push('No hay ningún respaldo de la base de datos.');
else if (salHoras(r.respaldo.ultimo) > 30) l.push(`El último respaldo es de ${salHace(r.respaldo.ultimo)}; debería haber uno cada día.`);
if (auto('HojaTablero_actualizar').encendida && r.hoja_tablero && salHoras(r.hoja_tablero) > 1) l.push(`La hoja del tablero no se actualiza desde ${salHace(r.hoja_tablero)}; debería hacerlo cada 10 minutos.`);
if (r.cupo_correo !== null && r.cupo_correo < 50) l.push(`Quedan ${rslPl(r.cupo_correo, 'correo', 'correos')} por enviar hoy.`);
if (r.correos && r.correos.errores) l.push(`${rslPl(r.correos.errores, 'correo falló', 'correos fallaron')} en los últimos ${r.correos.dias} días.`);
r.automatizaciones.filter(a => a.repetida).forEach(a => l.push(`«${a.nombre}» está programada más de una vez.`));
return l;
}
function salConclusion(l){
return l.length ? `<section class="sal-con sal-ojo" aria-labelledby="sal-c">${ic('alerta')}<div><h2 id="sal-c">${l.length === 1 ? 'Hay 1 cosa' : 'Hay ' + l.length + ' cosas'} por revisar</h2><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></section>`
: `<section class="sal-con" aria-labelledby="sal-c">${ic('bien')}<div><h2 id="sal-c">Todo está funcionando</h2><p>No hay nada pendiente por revisar.</p></div></section>`;
}
function salTarjetas(r){
const t = (n, tit, det) => `<div class="sg-ficha sal-t"><h2>${tit}</h2><p class="sal-n">${n}</p><p>${det}</p></div>`;
const c = r.corte, dias = Math.ceil((Date.parse(c.cierre) - Date.now()) / 864e5), rs = r.respaldo;
return `<div class="sal-ts">
      ${t(c.abierto ? (dias <= 1 ? 'Cierra hoy' : 'Faltan ' + dias + ' días') : 'Cerrado', 'Corte 2', (c.abierto ? 'Cierra el ' : 'Cerró el ') + esc(salFecha(c.cierre)))}
      ${t(!rs ? 'Sin dato' : rs.ultimo ? salHace(rs.ultimo).replace(/^h/, 'H') : 'No hay', 'Último respaldo', rs && rs.ultimo ? `${esc(salFecha(rs.ultimo))} · ${rslPl(rs.copias, 'copia guardada', 'copias guardadas')}` : 'Copia completa de la base de datos')}
      ${t(r.cupo_correo === null ? 'Sin dato' : rslNum(r.cupo_correo), 'Correos disponibles hoy', 'Google renueva el cupo cada día')}
      ${t(r.correos ? rslNum(r.correos.errores) : 'Sin dato', 'Correos con error', r.correos ? `En ${r.correos.dias} días; ${rslPl(r.correos.enviados, 'salió bien', 'salieron bien')}` : 'No existe la pestaña Correos')}</div>`;
}
function salAutos(r){
const f = a => {
const e = a.encendida === null ? ['gris', 'Sin dato'] : a.encendida ? ['ok', 'Encendida'] : a.necesaria ? ['ambar', 'Apagada'] : ['gris', 'Apagada'];
return `<tr><th scope="row"><b>${esc(a.nombre)}</b><small>${esc(a.cuando)}</small></th><td data-t="Estado"><span class="sg-etiqueta ${e[0]}">${e[1]}</span></td>
        <td data-t="Última vez">${a.ultimo ? esc(salFecha(a.ultimo)) : 'Sin registro'}</td><td data-t="Para encenderla">${a.encendida === false ? `<code>${esc(a.encender)}</code>` : '—'}</td></tr>`;
};
return `<section class="sg-ficha" aria-labelledby="sal-a"><h2 id="sal-a">Automatizaciones</h2>
      <p class="sal-ay">Para encender una, abra Apps Script, elija la función de la última columna y pulse «Ejecutar».</p>
      <table class="sal-tb"><thead><tr><th scope="col">Automatización</th><th scope="col">Estado</th><th scope="col">Última vez</th><th scope="col">Para encenderla</th></tr></thead><tbody>${r.automatizaciones.map(f).join('')}</tbody></table></section>`;
}
function salCorreos(r){
if (!r.correos || !r.correos.lista.length) return '';
return `<section class="sg-ficha" aria-labelledby="sal-e"><h2 id="sal-e">Últimos correos con error</h2><ul class="sal-l">${r.correos.lista.map(x =>
`<li><b>${esc(salTipo(x.tipo))}${x.municipio ? ' · ' + esc(x.municipio) : ''}</b><small>${esc(salFecha(x.fecha))}</small><span>${esc(x.detalle || 'Sin detalle')}</span></li>`).join('')}</ul></section>`;
}
function salCuentas(r){
const b = r.bloqueadas;
return `<section class="sg-ficha" aria-labelledby="sal-b"><h2 id="sal-b">Cuentas bloqueadas ahora</h2>${!b ? '<p>No se pudo leer.</p>' : !b.length ? '<p>Ninguna.</p>'
: `<ul class="sal-l">${b.map(x => `<li><b>${esc(x.usuario)}</b><span>Se desbloquea sola: ${esc(salFecha(x.hasta))}</span></li>`).join('')}</ul>`}</section>`;
}
;
const COPI_EJEMPLOS = ['¿Cuántas sedes faltan en Samaná?', '¿Cuántos estudiantes hay en sedes afectadas en Caldas?', '¿Cuántas obras terminadas hay?'];
const CPQ_VIGENCIA_MS = 60 * 1000;
let cpqCache = null, cpqCacheT = 0, cpqPendiente = null;
const cpqNorm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const cpqNum = n => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);
const cpqPl = (n, uno, varios) => cpqNum(n) + ' ' + (Number(n) === 1 ? uno : varios);
const cpqNombre = s => s === 'Caldas' ? s : String(s).toLowerCase().replace(/(^|\s)(\S)/g, (x, a, b) => a + b.toUpperCase()).replace(/(\S\s)(De|Del|Y|La|Las|El)(?=\s)/g, (x, a, b) => a + b.toLowerCase());
const cpqSuma = (o, k, n) => { o[k] = (o[k] || 0) + (n == null ? 1 : n); };
const cpqUnir = (a, b) => { Object.keys(b || {}).forEach(k => cpqSuma(a, k, b[k])); return a; };
const cpqEsTop = v => /^PRIORIDAD 1\b|TOP 140$/.test(v || '');
const cpqSinAf = f => !cpqEsTop(f.clasificacion) && /^Nivel\s*5/i.test(f.nivel || '');
const cpqTop = g => (g.top != null ? g.top : Object.keys(g.clas || {}).reduce((s, k) => s + (cpqEsTop(k) ? Number(g.clas[k]) || 0 : 0), 0));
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
const hit = nombres.filter(m => (' ' + t + ' ').includes(' ' + cpqNorm(m) + ' ')).sort((a, b) => b.length - a.length)[0];
const quiereCaldas = /\b(caldas|departamento)\b/.test(t);
const tema = (CPQ_TEMAS.find(x => x[1].test(t)) || [])[0];
if (!hit && !quiereCaldas){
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
;
function pintar(){
if (!sesion) vista = 'login';
const R = ROLES[rol];
if (vista !== 'login' && !R.ve.includes(vista)) vista = R.ve[0];
const [mod, innerRuta, migas] = RUTA[vista];
const inner = (vista === 'inicio' && rol === 'alcalde' ? 's-inicio-alcalde' : vista === 'inicio' && inicioSedNuevo() ? 's-inicio-sed' : innerRuta);
if (vista !== 'usuarios' && typeof cerrarClaveTemporal === 'function') cerrarClaveTemporal();
const esLogin = vista === 'login';
document.getElementById('v-login').classList.toggle('on', esLogin);
document.getElementById('v-shell').classList.toggle('on', !esLogin);
if (esLogin) {
document.title = 'Ingresar — Reconstrucción de sedes';
if (typeof pintarIngresoSiHaceFalta === 'function') pintarIngresoSiHaceFalta();
return;
}
guardarLocal(CLAVE_VISTA, { vista, muniActual, daneActual, universoSel });
aplicarVisibilidadRol(R);
pintarRiel(R, mod);
document.querySelectorAll('.lienzo > .view').forEach(s => s.classList.toggle('on', s.id === inner));
document.getElementById('nomTx').textContent = R.nom || '';
document.getElementById('av').textContent = R.ini || '';
document.getElementById('av').classList.toggle('ext', R.ext);
document.getElementById('rolTx').textContent = R.rot;
document.getElementById('mk-nom').textContent = R.nom || '';
document.getElementById('btn-intro').classList.toggle('oculto', !introGuia());
document.getElementById('mk-rol').textContent = R.rot;
document.getElementById('tituloSedes').textContent = R.interno ? 'Municipios' : 'Municipios de su alcance';
const base = document.getElementById('riel-base');
const conP = SEDES ? SEDES.filter(s => !!s.presupuesto).length : 0;
base.textContent = !SEDES ? '' : (R.interno
? `${SEDES.length} sedes · ${conP} con presupuesto · ${lotesActivos().length} lote${lotesActivos().length === 1 ? '' : 's'} activo${lotesActivos().length === 1 ? '' : 's'}`
: `${SEDES.length} sedes en su alcance · ${conP} con presupuesto`);
if (rol === 'alcalde') base.textContent = typeof c2PieAlcalde === 'function' ? c2PieAlcalde() : (sesion && sesion.alcance) || '';
else if (R.sinSedes) base.textContent = CONF ? `${CONF.municipios.length} municipio${CONF.municipios.length === 1 ? '' : 's'} · confirmación de sedes` : '';
document.getElementById('buscador').classList.toggle('oculto', !!R.sinSedes);
const pieUso = document.querySelector('.pie-inst > .hace');
if (pieUso) pieUso.classList.toggle('oculto', rol === 'alcalde');
let migasHtml = migas;
if (vista === 'muni' && muniActual)
migasHtml = `<a href="#" data-nav="sedes">Caldas</a><span class="sep">›</span><span class="hoy">${esc(muniActual)}</span>`;
if (vista === 'ficha' && daneActual) migasHtml = migasSede(daneActual);
if (vista === 'registrar' && daneActual) migasHtml = migasSede(daneActual, 'Presupuesto');
document.getElementById('migas').innerHTML = migasHtml;
pintarCabecera();
actualizarBadgeVerifRiel();
if (vista === 'tablero') { pintarTableroReal(); refrescarSedesSiHaceFalta(); }
if (vista === 'lotes') { pintarLotesReal(); refrescarSedesSiHaceFalta(); }
if (vista === 'inicio' && rol !== 'alcalde' && !inicioSedNuevo()) { pintarInicioReal(); refrescarSedesSiHaceFalta(); }
if (vista === 'sedes') { pintarSedesReal(); refrescarSedesSiHaceFalta(); }
if (vista === 'muni') { pintarMuniReal(); refrescarSedesSiHaceFalta(); }
if (vista === 'ficha') pintarFichaReal();
if (vista === 'registrar') pintarRegistrarReal();
if (vista === 'verif') { pintarVerificacionReal(); cargarBandejaVerificacion(); }
if (vista === 'hallazgos') cargarHallazgos();
if (vista === 'usuarios') cargarUsuarios();
if (typeof pintarModuloNuevo === 'function') pintarModuloNuevo(vista);
aplicarVisibilidadRol(R);
}
async function salir(){
if (typeof puedeSalirDeModulo === 'function' && !(await puedeSalirDeModulo('login'))) return;
cerrarSesion();
}
function pintarRiel(R, mod){ marcoMenu(R, mod); }
function cerrarSesion(){
introCerrar();
borrarLocal();
sesion = null; SEDES = null; ACTIVIDAD = []; VERIF = null;
sedesCargadasEn = 0; sedesSucias = false; sedesFalloEn = 0; sedesErrorTx = ''; olvidarFicha();
muniActual = null; daneActual = null;
CARGA = null; cargaFilas = [];
LOTES = []; universoSel = 'todas'; HALLAZGOS = null; hallazgosLeidosEn = 0; muniFiltro = 'todas'; loteSel = null; loteEd = null; cifrasAnimadas = false;
olvidarConfirmaciones(); marcoOlvidar();
vista = 'login';
pintar();
}
marcoArmar();
document.getElementById('btn-intro').addEventListener('click', () => introAbrir(false));
document.getElementById('migas').addEventListener('click', e => {
const a = e.target.closest('a[data-nav]');
if (!a) return;
e.preventDefault();
if (a.dataset.nav === 'sedes') irSedes();
else if (a.dataset.nav === 'muni') irMuni(a.dataset.muni);
else if (a.dataset.nav === 'ficha') irFicha(a.dataset.dane);
else if (a.dataset.nav === 'avance2') irA('avance2');
});
const usuBusca = document.getElementById('usuarios-busca');
const usuFiltrar = cambio => { if (typeof filtrarUsuarios === 'function') filtrarUsuarios(cambio); };
if (usuBusca) usuBusca.addEventListener('input', e => usuFiltrar({ texto: e.target.value }));
const usuHerr = document.getElementById('usuarios-herr');
if (usuHerr) usuHerr.addEventListener('click', e => {
const b = e.target.closest('[data-usu-estado],[data-usu-tipo]');
if (b) usuFiltrar({ estado: b.dataset.usuEstado, tipo: b.dataset.usuTipo });
});
document.getElementById('btn-agregar-item').addEventListener('click', () => {
registro.items.push({ capitulo: '1', descripcion: '', unidad: 'm²', cantidad: 0, valor_unitario: 0 });
renderItemsTabla();
actualizarTotales();
sincronizarHechoRegistro();
});
document.getElementById('btn-guardar-borrador').addEventListener('click', () => guardarRegistroPresupuesto('BORRADOR'));
document.getElementById('btn-radicar').addEventListener('click', () => guardarRegistroPresupuesto('RADICADO'));
document.getElementById('reg-admin').addEventListener('input', actualizarTotales);
document.getElementById('reg-utilidad').addEventListener('input', actualizarTotales);
document.getElementById('reg-plazo').addEventListener('input', e => { registro.plazoDias = parseCOP(e.target.value); pintarListaRegistro(); });
document.getElementById('reg-lista').addEventListener('click', e => {
const b = e.target.closest('[data-ir]');
const destino = b && document.getElementById(b.dataset.ir);
if (destino) destino.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
document.getElementById('reg-descripcion').addEventListener('input', e => {
registro.descripcionAfectacion = e.target.value;
sincronizarHechoRegistro();
});
document.getElementById('reg-af-si').addEventListener('change', () => {
registro.declaraSinAfectacion = false;
document.getElementById('reg-label-desc').textContent = 'Descripción de los daños';
sincronizarHechoRegistro();
});
document.getElementById('reg-af-no').addEventListener('change', () => {
registro.declaraSinAfectacion = true;
document.getElementById('reg-label-desc').textContent = 'Justificación (mínimo 40 caracteres)';
sincronizarHechoRegistro();
});
document.getElementById('reg-foto-input').addEventListener('change', e => {
if (e.target.files.length) subirFotosSeleccionadas(e.target.files);
e.target.value = '';
});
const regFotosLista = document.getElementById('reg-fotos-lista');
regFotosLista.addEventListener('dragover', e => e.preventDefault());
regFotosLista.addEventListener('drop', e => {
e.preventDefault();
if (e.dataTransfer.files.length) subirFotosSeleccionadas(e.dataTransfer.files);
});
document.getElementById('cargas-elegir').addEventListener('click', e => {
e.preventDefault();
document.getElementById('cargas-input').click();
});
document.getElementById('cargas-input').addEventListener('change', e => {
if (e.target.files[0]) cargasLeerArchivo(e.target.files[0]);
});
const cargasDropzone = document.getElementById('cargas-dropzone');
cargasDropzone.addEventListener('dragover', e => e.preventDefault());
cargasDropzone.addEventListener('drop', e => {
e.preventDefault();
if (e.dataTransfer.files[0]) cargasLeerArchivo(e.dataTransfer.files[0]);
});
document.getElementById('cab-lote').addEventListener('change', e => { universoSel = e.target.value; pintar(); });
document.getElementById('ini-tablero').addEventListener('click', () => { vista = 'tablero'; window.scrollTo(0, 0); pintar(); });
document.getElementById('muni-filtros').addEventListener('click', e => {
const b = e.target.closest('[data-filtro]');
if (!b) return;
muniFiltro = b.dataset.filtro;
pintarMuniReal();
aplicarVisibilidadRol(ROLES[rol]);
});
document.getElementById('cab-exportar').addEventListener('click', exportarVista);
document.getElementById('cab-actualizar').addEventListener('click', actualizarVista);
document.querySelector('.saltar').addEventListener('click', e => {
e.preventDefault();
document.getElementById('contenido').focus();
});
let precargaDane = null, precargaReloj = null;
document.addEventListener('pointerover', e => {
const el = e.target.closest('[data-dane],[data-ficha]');
const dane = el ? (el.dataset.dane || el.dataset.ficha) : null;
if (dane === precargaDane) return;
precargaDane = dane;
clearTimeout(precargaReloj);
if (dane) precargaReloj = setTimeout(() => precargarFicha(dane), PRECARGA_ESPERA_MS);
});
document.addEventListener('focusin', e => {
const el = e.target.closest('[data-dane],[data-ficha]');
if (el) precargarFicha(el.dataset.dane || el.dataset.ficha);
});
document.getElementById('lotes-btn-crear').addEventListener('click', () => nuevoEditorLote('crear'));
document.getElementById('lote-btn-agregar').addEventListener('click', () => nuevoEditorLote('agregar'));
document.getElementById('lote-btn-cerrar').addEventListener('click', cerrarLoteUI);
document.getElementById('lote-btn-exportar').addEventListener('click', () => {
const l = LOTES.find(x => x.id_lote === loteSel);
if (l) descargarCSV(`lote_${slug(l.nombre)}_${hoyArchivo()}.csv`, ENC_SEDES_CSV, filasSedesCSV(sedesDeLote(l.id_lote)));
});
document.getElementById('lote-det-tbody').addEventListener('click', e => {
const q = e.target.closest('[data-quitar]');
if (q){ e.stopPropagation(); quitarSedeDeLote(q.dataset.quitar, q); return; }
const tr = e.target.closest('[data-ficha]');
if (tr) irFicha(tr.dataset.ficha);
});
const filtrosLote = { 'lote-f-muni': 'muni', 'lote-f-tipo': 'tipo', 'lote-f-pres': 'pres', 'lote-f-lote': 'lote' };
Object.keys(filtrosLote).forEach(id => document.getElementById(id).addEventListener('change', e => {
if (loteEd){ loteEd.f[filtrosLote[id]] = e.target.value; pintarEditorLote(); }
}));
let relojFiltroLote = null;
document.getElementById('lote-f-texto').addEventListener('input', e => {
clearTimeout(relojFiltroLote);
relojFiltroLote = setTimeout(() => { if (loteEd){ loteEd.f.texto = e.target.value; pintarEditorLote(); } }, 150);
});
document.getElementById('lote-f-atajo').addEventListener('click', () => {
if (!loteEd) return;
loteEd.f.tipo = '12'; document.getElementById('lote-f-tipo').value = '12';
sedesFiltradasLote().forEach(s => loteEd.sel.add(String(s.dane_sede)));
pintarEditorLote();
});
document.getElementById('lote-f-todas').addEventListener('click', () => {
if (!loteEd) return;
sedesFiltradasLote().forEach(s => loteEd.sel.add(String(s.dane_sede)));
pintarEditorLote();
});
document.getElementById('lote-f-limpiar').addEventListener('click', () => { if (loteEd){ loteEd.sel.clear(); pintarEditorLote(); } });
document.getElementById('lote-ed-tbody').addEventListener('change', e => {
const c = e.target.closest('[data-sel]');
if (!c || !loteEd) return;
if (c.checked) loteEd.sel.add(c.dataset.sel); else loteEd.sel.delete(c.dataset.sel);
pintarEditorLote();
});
document.getElementById('lote-ed-cancelar').addEventListener('click', () => { loteEd = null; pintarLotesReal(); });
document.getElementById('lote-ed-guardar').addEventListener('click', guardarEditorLote);
const busca = document.getElementById('busca');
busca.addEventListener('input', () => { buscaActivo = -1; pintarBusqueda(); });
busca.addEventListener('keydown', e => {
const items = [...document.querySelectorAll('#busca-res .busca-item')];
if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){
e.preventDefault();
if (!items.length) return;
buscaActivo = (buscaActivo + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
pintarBusqueda();
} else if (e.key === 'Enter'){
const it = items[Math.max(0, buscaActivo)];
if (it) elegirBusqueda(it.dataset.dane);
} else if (e.key === 'Escape'){
busca.value = ''; pintarBusqueda();
}
});
document.getElementById('busca-res').addEventListener('mousedown', e => {
const it = e.target.closest('.busca-item');
if (it){ e.preventDefault(); elegirBusqueda(it.dataset.dane); }
});
busca.addEventListener('blur', () => setTimeout(() => {
document.getElementById('busca-res').classList.add('oculto');
busca.setAttribute('aria-expanded', 'false');
}, 120));
if (restaurarSesion()){
pintar();
if (vista === 'registrar' && daneActual) cargarRegistro(daneActual);
introSiFalta();
cargarSedes().then(() => pintar());
} else {
pintar();
}
