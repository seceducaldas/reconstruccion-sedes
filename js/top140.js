/* app/js/top140.js — Solicitudes para sacar sedes del Top 140 (decisión del usuario, 2026-12-17).
   La alcaldía pide el cambio desde la ficha de la sede en el corte 2 (corte2.js). Aquí, dentro de la tabla del plan, la
   Secretaría ve un aviso con las solicitudes; Planeación y el Administrador las aceptan o rechazan en una ventana.
   Al aceptar, el servidor intercambia «Clasificación de atención» y «Plan acción» entre la sede que sale y la que la
   alcaldía recomienda (Top140.gs), y la tabla se vuelve a leer.
   Entrada pública: top140Aviso(contenedorDelPlan, recargarPlan). Acciones: listarTop140, decidirTop140, descargarCartaTop140. */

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
