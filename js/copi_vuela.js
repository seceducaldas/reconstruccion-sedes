/* app/js/copi_vuela.js — Copi vuela por la pantalla y dice lo que falta (2026-12-16, pedido del usuario; muestra aprobada).
   Es el mismo Copi 3D de copi.js: aquí solo está el vuelo, el globo y cuándo habla. Textos fijos, sin IA.
   API global:
     copiVolar(elemento, texto, cara)   vuela hasta el elemento, lo señala, habla y vuelve a su sitio.
     copiCelebra(texto)                 vuela al centro y celebra con confeti.
     copiCertifica()                    la llama corte2.js cada vez que pinta: un gesto cuando cambia el paso o el conteo.
     copiSitio()                        vuela a su sitio cuando se abre o se cierra una ventana.
   Reglas: con Copi apagado no aparece; mientras la persona escribe no se mueve (espera a que termine); con «reducir movimiento»
   no vuela, solo habla. Su sitio es [data-copi-sitio]; si no se ve, descansa en la cabecera. Usa: copiFigura, copiApagado, copiAyuda (copi.js),
   c2D, c2Paso, c2Respondidas, c2Confirmadas, c2PrimerPaso, c2Solo, c2Cert (corte2.js), vista (nucleo.js). */
(function () {
  'use strict';
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAM = () => (innerWidth < 900 ? 72 : 104);
  const ALTO = 1.27; // alto de la figura ÷ su ancho
  let caja = null, fig = null, globo = null, x = 0, y = 0, vuelo = 0, ocupado = false, tecla = 0, reloj = 0, antes = {};

  const escribiendo = () => Date.now() - tecla < 2500 && /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
  // Con una ventana abierta, el sitio es el de la ventana de encima (o ninguno). El alto del sitio decide el tamaño de Copi.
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
  // Vuelo en curva: sube, se inclina hacia donde va y frena al llegar.
  function volar(a, b, esc) {
    cancelAnimationFrame(vuelo);
    caja.classList.remove('fuera');
    const x0 = x, y0 = y, e0 = escala, d = Math.hypot(a - x0, b - y0), e1 = esc || 1;
    if (reduce() || document.hidden || d < 6) { poner(a, b, 0, e1); return Promise.resolve(); }
    const ms = Math.min(1300, 480 + d * .9), cx = (x0 + a) / 2, cy = Math.max(8, Math.min(y0, b) - Math.min(120, d * .28)), t0 = performance.now();
    let ch = 0;
    return new Promise(ok => {
      const fin = setTimeout(() => { cancelAnimationFrame(vuelo); if (caja) poner(a, b, 0, e1); ok(); }, ms + 400); // pestaña en segundo plano
      const paso = t => { if (!caja) { clearTimeout(fin); return ok(); }
        const p = Math.min(1, (t - t0) / ms), q = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, u = 1 - q;
        poner(u * u * x0 + 2 * u * q * cx + q * q * a, u * u * y0 + 2 * u * q * cy + q * q * b, Math.sin(p * Math.PI) * Math.max(-20, Math.min(20, (a - x0) / 14)), e0 + (e1 - e0) * q);
        if (t - ch > 45 && p < .9) { ch = t; chispa(); }
        if (p < 1) vuelo = requestAnimationFrame(paso); else { clearTimeout(fin); ok(); } };
      vuelo = requestAnimationFrame(paso);
    });
  }
  function hablar(texto, derecha) { // derecha: el globo no tapa lo que Copi señala, que está a su izquierda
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
      // Se pone al lado derecho del elemento, sin taparlo; si no cabe, debajo; y si tampoco, en su sitio o en la esquina.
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
    // Bloques, como los de la cadena: caen y giran.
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

  // Vuela a su sitio cuando este cambia: al abrir o cerrar la ventana de una sede.
  function copiSitio() {
    if (!caja) return;
    clearTimeout(reloj); cancelAnimationFrame(vuelo); globo.hidden = true; ocupado = true;
    reloj = setTimeout(() => { if (!caja) return; const s = sitio(); if (!s) { ocupado = false; return descansa(); }
      volar(s.x, s.y, s.e).then(() => { ocupado = false; if (fig) { fig.senalar(null); fig.cara('alegria'); } descansa(); }); }, 260);
  }

  // En la certificación el texto va en la guía, junto a Copi (corte2.js::c2Guia). Aquí solo su gesto: cuando algo avanza, salta o celebra.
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
  // Al cambiar de pantalla se guarda en la cabecera.
  // Si estaba volando, hablando o celebrando, se retira: el mensaje era de la pantalla anterior.
  let pantalla = null;
  new MutationObserver(() => {
    const v = typeof vista !== 'undefined' ? vista : null;
    if (caja && ocupado && v !== pantalla) { quitar(); document.querySelectorAll('.cv-confeti,.cv-chispa').forEach(c => c.remove()); }
    pantalla = v; if (caja && !ocupado) descansa();
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });

  window.copiVolar = copiVolar; window.copiCelebra = copiCelebra; window.copiCertifica = copiCertifica; window.copiSitio = copiSitio;
})();
