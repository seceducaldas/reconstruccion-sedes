/* app/js/publico.js — Mapa público de la reconstrucción (2026-12-17, pedido del usuario; modelo: «Entrar como visitante» del Inventario TIC).
   Pantalla completa sobre el ingreso, en #publico, SIN sesión: el tablero (tablero3d.js) en modo visitante, que pide `tableroPublico`.
   No guarda nada en el navegador ni crea una sesión: no hay «token de visitante». Lo que se publica lo decide el servidor (backend/Publico.gs). */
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
    // El tablero usa ids fijos (tab3d-…): si quedó pintado en el armazón (sesión abierta o recién cerrada), se quita para que el
    // público no escriba en esa copia. Al volver, pintar() lo arma de nuevo.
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
    if (typeof pintar === 'function') pintar(); // devuelve el título y, si había sesión, la pantalla en la que estaba
  }

  function revisarHash() { if (location.hash === '#publico') publicoAbrir(); else publicoCerrar(); }
  window.addEventListener('hashchange', revisarHash);
  setTimeout(revisarHash, 0);
})();
