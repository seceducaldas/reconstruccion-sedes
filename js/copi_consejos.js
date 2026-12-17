/* app/js/copi_consejos.js — Copi da consejos según la pantalla (2026-12-17, pedido del usuario: «que esté volando y que cada cierto
   tanto diga mensajes o ayudas de acuerdo a la pantalla, sin saturar»). Textos fijos, sin IA. Usa copiVolar (copi_vuela.js).
   Para no saturar:
     - el primer consejo sale 12 s después de llegar a una pantalla, y entre uno y otro pasan al menos 90 s;
     - máximo 2 consejos por visita a una pantalla, y cada consejo sale una sola vez por sesión del navegador;
     - nunca mientras la persona escribe, hace clic o se desplaza (espera 8 s quieta), ni con una ventana abierta,
       ni con la pestaña oculta, ni con Copi apagado;
     - en la certificación (corte2) no habla: ahí ya guía la propia pantalla.
   Cada consejo: { t: texto, el: selector, txt: texto que debe contener el elemento, quien: 'alcalde' | 'sec' | 'editor' }. */
(function () {
  'use strict';
  const PRIMERO = 12000, ENTRE = 90000, QUIETO = 8000, POR_VISITA = 2, CLAVE = 'rs-copi-consejos';
  const C = {
    inicio: [
      { t: 'Aquí ve cuántas alcaldías ya certificaron y cuáles van atrasadas.', quien: 'sec' },
      { t: 'En «Lo que falta» está a quién hay que llamar primero.', quien: 'sec' },
      { t: 'El corte 2 cierra el 30 de diciembre a las 11:59 p. m. No lo deje para el final.', quien: 'alcalde' }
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
  const marcar = id => { try { sessionStorage.setItem(CLAVE, JSON.stringify(vistos().concat(id))); } catch (e) { /* sin almacenamiento */ } };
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

  // Al cambiar de pantalla se reinicia la cuenta de la visita y se espera antes del primer consejo.
  setInterval(() => {
    const v = typeof vista !== 'undefined' ? vista : null;
    if (v === pantalla) return;
    pantalla = v; enVisita = 0; clearTimeout(reloj);
    if (C[v]) reloj = setTimeout(intentar, PRIMERO);
  }, 1000);
})();
