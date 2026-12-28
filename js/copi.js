/* Copi · la mascota de la Secretaría, para «Reconstrucción de sedes» (2026-11-30, D-64).
   Adaptado de sige/backend/static/js/copi.js: mismo dibujo y mismos gestos (parpadea, mira el cursor, saluda, salta, habla).
   Es un adorno y una ayuda con respuestas fijas: NO usa inteligencia artificial y NO manda nada a ningún servicio.
   Se apaga con copiAlternar() (la preferencia queda en este equipo, clave «rs-copi»); apagado, su lugar muestra un «?»
   que abre la misma ayuda. Respeta «reducir movimiento»: no se anima.

   API global (todo lo demás vive dentro de la función y lleva prefijo copi):
     copiMontar(contenedor, {pantalla})  pone a Copi en el contenedor; volver a llamar solo cambia la pantalla. Devuelve la caja.
     copiFigura(contenedor, {ancho,cara,antena})  Copi grande y suelto; devuelve sus gestos (cara, antena, anim, hablar, senalar, quitar).
     copiPantalla(pantalla)              cambia la pantalla de todos los Copi montados (llamarla al navegar).
     copiDecir(texto, cara)              globo corto junto a Copi (cara: alegria, neutral, guino, sorpresa, pensando). No hace nada si está apagado.
     copiAyuda(pantalla)                 abre la ayuda fija de esa pantalla (sin argumento, la del Copi montado).
     copiApagado()                       true si el usuario lo apagó.
     copiAlternar()                      apaga o enciende; devuelve true si queda encendido. Los elementos con el atributo
                                         data-copi-tog cambian su texto a «Ocultar a Copi» / «Mostrar a Copi» solos.
   Pantallas con ayuda: inicio, cortes, corte2 (y corte2-1 … corte2-5, que abren por ese paso), tabla, tablero, ingreso.
   Clases CSS propias: copi-* (los estilos se inyectan desde aquí; no depende de sige.css, aunque usa sus variables si existen). */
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

  /* ---------- Navidad (2026-12-01, pedido del usuario; igual que en sige/backend/static/js/copi.js) ----------
     Del 1 de diciembre al 6 de enero Copi lleva gorro navideño, estrella en la antena cuando reposa y una guirnalda de
     luces que titilan; saluda con «¡Felices fiestas!» una vez por sesión y le cae nieve al tocarlo o al celebrar.
     Fuera de esas fechas no cambia nada. Para probar en otra fecha: ?copi-navidad=1 (o =0 para quitarlo). */
  const COPI_NAVIDAD = (() => {
    try { const q = new URLSearchParams(location.search).get("copi-navidad"); if (q === "1" || q === "0") return q === "1"; } catch (e) { /* sin URL */ }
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
  /* unos copos que caen sobre Copi (al tocarlo, al saludar o al celebrar) */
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
  const copiGuardar = v => { try { localStorage.setItem(CLAVE, v); } catch (e) { /* sin almacenamiento: no se recuerda */ } };
  const copiOff = () => copiLeer() === "no";
  const copiEsc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const COPIS = new Set();      // gestos de cada Copi dibujado
  const CAJAS = new Set();      // contenedores donde se montó
  let copiPantallaActual = "inicio";
  let copiGloboT = 0;

  /* ---------- estilos propios (con las variables del SIGE si existen) ---------- */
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

  /* ---------- un Copi: cara, antena, gestos y habla ---------- */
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
    if (typeof window.copi3dAdjuntar === "function") window.copi3dAdjuntar(c); // Copi 3D (copi3d.js); si no puede, queda el dibujo
    return c;
  }
  function copiQuitar(btn) {
    if (btn._c) { COPIS.delete(btn._c); clearInterval(btn._c.hab); if (btn._c.t3) btn._c.t3.baja(); btn._c = null; }
    btn.innerHTML = `<span class="copi-q" aria-hidden="true">?</span>`;
  }

  /* la mirada sigue el cursor; el parpadeo llega solo, cada 2,5 a 6,5 s (se arma en el primer copiMontar) */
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

  /* ---------- lo que Copi sabe responder, por pantalla (texto fijo, en lenguaje claro) ---------- */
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
      ["¿De dónde salen los donantes?", `<p>Los registra cada alcaldía en el segundo corte. El contacto es opcional: si la alcaldía no lo conoce, el donante aparece sin contacto.</p>`],
      ["¿Cómo veo qué sedes apoya?", `<p>Haga clic en el donante.</p>`]],
    mapa: [
      ["¿Cómo uso el mapa?", `<p>Elija qué quiere ver y haga clic en un municipio. Se abren sus cifras y la lista de sus sedes.</p>`],
      ["¿Con qué sedes se cuenta?", `<p>Con las 975 sedes oficiales, activas y con matrícula de los municipios que no son certificados (sin Manizales).</p>`]],
    bitacora: [
      ["¿Qué guarda la bitácora?", `<p>Quién entró y qué cambió en el sistema, con la fecha y la hora.</p>`],
      ["¿Cómo busco algo?", `<p>Escriba el nombre de la persona o del municipio, o elija una persona en la lista de al lado.</p>`],
      ["¿Cómo veo qué cambió en un guardado?", `<p>Abra el guardado y toque <b>Qué cambió</b>: sale cada celda con el valor de antes y el de ahora.</p>`]],
    ingreso: [
      ["Soy de una alcaldía: ¿cómo entro?", `<p>Escriba el usuario <b>alcaldia</b> seguido del nombre de su municipio, todo en minúsculas y sin tildes ni espacios (por ejemplo, <b>alcaldialadorada</b>), y la contraseña que le entregó la Secretaría. La primera vez le pedirá cambiarla.</p>`],
      ["Soy funcionario de la Secretaría: ¿cómo entro?", `<p>Escriba su correo institucional y pida el código. Le llega un código de 6 dígitos al correo; escríbalo para entrar. Vale 10 minutos y se usa una sola vez.</p>`],
      ["No puedo entrar", `<p>Alcaldías: tras 5 intentos fallidos seguidos el ingreso se bloquea 1 minuto; si vuelve a fallar 5 veces, 5 minutos y después 15. Funcionarios: revise la carpeta de correo no deseado; si pide 3 códigos y no entra con ninguno, el sistema deja de enviar por unas horas, así que use el último que le llegó. En cualquier caso puede comunicarse con la Secretaría de Educación.</p>`]]};

  function copiPreguntas(pantalla) {
    const m = /^corte2-([1-5])$/.exec(pantalla || "");
    if (m) {                                   // abre por el paso pedido
      const l = COPI_AYUDAS.corte2.slice(), i = l.indexOf(PASO[m[1]]);
      l.splice(i, 1); l.unshift(PASO[m[1]]); return l;
    }
    const l = COPI_AYUDAS[pantalla] || COPI_AYUDAS.inicio;
    return typeof ocultarPlazo === 'function' && ocultarPlazo() ? l.filter(x => !x[1].includes(COPI_PLAZO)) : l;   // la alcaldía no ve el plazo (D-90)
  }

  /* ---------- el panel de ayuda: menú de preguntas, respuesta y «Ocultar a Copi» ---------- */
  let copiPanel = null, copiAbre = null;
  function copiPanelCrear() {
    if (copiPanel) return copiPanel;
    copiPanel = document.createElement("div");
    copiPanel.className = "copi-panel"; copiPanel.hidden = true; copiPanel.tabIndex = -1;
    copiPanel.setAttribute("role", "dialog"); copiPanel.setAttribute("aria-label", "Ayuda de Copi");
    document.body.appendChild(copiPanel);
    document.addEventListener("click", e => {
      if (copiPanel.hidden) return;
      const ruta = e.composedPath ? e.composedPath() : [];   // el panel se vuelve a escribir al hacer clic: el destino ya no está dentro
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
  // Campo, botón y tres ejemplos; solo con sesión y con copi_pregunta.js cargado (la pantalla de ingreso no lo muestra).
  function copiFormPregunta() {
    let sesionAbierta = false;
    try { sesionAbierta = typeof sesion !== "undefined" && !!sesion; } catch (e) { /* aún no se evalúa nucleo.js */ }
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
    // «Pregúntele a Copi» (copi_pregunta.js): solo con sesión. La pregunta se resuelve en el navegador.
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

  /* ---------- montaje, apagado y encendido ---------- */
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
  /* Copi suelto, grande, para una pantalla (ingreso, portada, introducción). Devuelve sus gestos:
     cara(n), antena(n), anim('saluda'|'salta'|'celebra'|'niega'), hablar(ms), senalar(elemento|null), quitar(). Apagado: devuelve null. */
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
    // Se abre hacia donde haya espacio: anclado a la derecha se sale de la pantalla si Copi queda a la izquierda de la barra.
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

  /* en Navidad saluda una sola vez por sesión del navegador, para no interrumpir en cada pantalla */
  function copiSaludoNavidad() {
    try { if (sessionStorage.getItem("rs-copi-navidad")) return; } catch (e) { return; }
    if (!copiDecir("¡Felices fiestas! Le deseo una feliz Navidad.", "alegria")) return;
    try { sessionStorage.setItem("rs-copi-navidad", "1"); } catch (e) { /* sin almacenamiento */ }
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
    try { document.dispatchEvent(new CustomEvent("copi:cambio", {detail: {encendido: encender}})); } catch (e) { /* navegador sin CustomEvent */ }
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

  // Nada se ejecuta al cargar (regla de app/README.md): los eventos y el parpadeo se arman en el primer copiMontar.
})();
