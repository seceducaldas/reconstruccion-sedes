/* app/js/ingreso.js — Ingreso y cambio de contraseña (D-58; rediseñado el 2026-12-02: «Caldas se reconstruye»).
   Script clásico: comparte el ámbito global. Solo declaraciones; nada se ejecuta al cargar.
   Públicas:
     pintarIngreso(contenedor)                      → tarjeta con pestañas «Alcaldía» y «Secretaría» sobre la escena 3D.
     pintarCambioClave(contenedor, alListo, opc?)   → cambio de contraseña; alListo(tokenNuevo).
                                                      opc = {usuario, token, obligatorio (true), alCancelar}.
                                                      Obligatorio: en la misma escena. Si no: tarjeta limpia, sin escena.
   Gancho global que define la integración: ingresoListo(datos, extra)
     datos = {token, rolBackend, tipo, nombre, alcance}; extra = {usuario|correo, debe_cambiar}.
   Backend: ingresarAlcaldia, solicitarCodigo, validarCodigo, cambiarClave.
   La escena está en ingreso3d.js (ingEscena3D) y el aspecto en css/ingreso.css. Copi sale de copi.js; si está apagado, no aparece. */

  const ING_SIN_CONFIRMAR = 'El servidor tardó y no confirmó la respuesta. Intente de nuevo en un momento.';
  const ING_SIN_CONFIRMAR_CODIGO = 'El servidor tardó y no confirmó el envío. Si le llegó el código, escríbalo aquí (vence en 10 minutos). ' +
    'Si no le llega en unos minutos, use «Cambiar correo» y pídalo de nuevo.';
  const ING_SIN_RED = 'No se pudo contactar el servidor. Revise su conexión e intente de nuevo.';

  // Usuario de alcaldía: minúsculas, sin tildes ni espacios (lo que la persona escriba de más se limpia).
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

  // «Mostrar la contraseña»: botón con el ojo (un campo) o casilla (varios campos).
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

  /* ───────── Escenario: escena 3D, tarjeta y Copi ───────── */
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

  // Silueta de respaldo: se ve solo si la escena 3D no puede dibujarse.
  const ING_SILUETA = `<svg class="in-silueta" viewBox="0 0 1200 700" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
    <circle cx="640" cy="330" r="46" fill="#FFE9B0"/>
    <path fill="#9DB68A" d="M0 450L150 380 260 410 420 250 470 285 520 240 660 400 820 360 1000 420 1200 380V700H0z"/><path fill="#fff" d="M420 250l50 35 50-45 46 54-40 10-36-16-34 18-46-10z"/>
    <path fill="#4F8A63" d="M0 500L180 440 360 480 560 430 780 490 980 450 1200 500V700H0z"/><path fill="#1E6B45" d="M0 590Q300 500 620 560T1200 570V700H0z"/>
    <path fill="#FBF5E6" d="M230 470h260v90H230z"/><path fill="#165537" d="M230 528h260v32H230z"/><path fill="#B9532D" d="M205 474l48-66h214l48 66z"/>
    <path fill="#FFD56B" d="M256 490h36v32h-36zM312 490h36v32h-36zM432 490h36v32h-36zM372 488h36v72h-36z"/>
    <path stroke="#F4F1E8" stroke-width="5" d="M556 566V400"/><path fill="#FFCD00" d="M558 402h62v21h-62z"/><path fill="#003087" d="M558 423h62v11h-62z"/><path fill="#C8102E" d="M558 434h62v11h-62z"/></svg>`;

  let ingEscenario = null; // lo que está montado: {cont, raiz, escena, copi, vista, obs, redibujar}

  // Monta (o reutiliza) el escenario en el contenedor y devuelve el hueco de la tarjeta.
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
        </div>`;
      E = ingEscenario = { cont, raiz: cont.firstElementChild, escena: null, copi: null, vista: cont.closest('.view'), obs: null };
      // Al salir del ingreso se suelta todo (WebGL, Copi y el formulario); al volver, se monta de nuevo.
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

  // Copi dice algo. op = {antena, anim, senala}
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

  // Al entrar: Copi celebra, la escena se ilumina y, un segundo después, se abre el sistema.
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

  /* ───────── Pantalla de ingreso ───────── */
  function pintarIngreso(contenedor){
    const cont = contenedor;
    const est = { modo: 'alcaldia', correo: '' };

    function marco(interior){
      const hueco = ingMontar(cont, () => dibujarModo(est.modo));
      const pestana = (id, modo, ic, texto) => `<button type="button" role="tab" id="${id}" aria-controls="in-panel" aria-selected="${est.modo === modo}" tabindex="${est.modo === modo ? 0 : -1}">${ingIcono(ic)}${texto}</button>`;
      hueco.innerHTML = `
        <h1>Reconstrucción de sedes educativas</h1>
        <div class="in-pestanas" role="tablist" aria-label="¿Desde dónde ingresa?" data-modo="${est.modo}">
          ${pestana('in-sel-alcaldia', 'alcaldia', 'alcaldia', 'Alcaldía')}
          ${pestana('in-sel-interno', 'interno', 'sed', 'Secretaría')}
          ${pestana('in-sel-publico', 'publico', 'mapa', 'Público')}
        </div>
        <div class="in-hoja" id="in-panel" role="tabpanel" aria-labelledby="${ING_PESTANA[est.modo]}">${interior}</div>`;
      // «¿Quiere adoptar una sede?» no se muestra por ahora (2026-12-17: Jurídica lo revisa primero). adopte.js sigue cargado.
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

    const ING_MODOS = ['alcaldia', 'interno', 'publico'];
    const ING_PESTANA = { alcaldia: 'in-sel-alcaldia', interno: 'in-sel-interno', publico: 'in-sel-publico' };
    function dibujarModo(modo){ modo === 'interno' ? dibujarCorreo() : modo === 'publico' ? dibujarPublico() : dibujarAlcaldia(); }

    /* — Público: mapa de la reconstrucción sin contraseña (lo pinta publico.js en #publico) — */
    function dibujarPublico(){
      est.modo = 'publico';
      marco(`
          <p class="in-paso">Cualquier persona puede ver en el mapa cómo avanza la reconstrucción de las sedes. No necesita usuario ni contraseña.</p>
          <a class="in-btn bloque in-pub" id="in-visita" href="#publico">Entrar como visitante ${ingIcono('flecha')}</a>`);
      ingCopi('Sin contraseña puede ver el mapa de la reconstrucción de las sedes.', 'alegria');
    }

    /* — Alcaldía: usuario y contraseña — */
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
        // Mensaje único: el servidor no dice si el usuario existe.
        ingMostrarError(cont, r && r.sinConfirmar ? ING_SIN_CONFIRMAR : ((r && r.error) || 'Usuario o contraseña incorrectos.'));
        return;
      }
      const claveCampo = cont.querySelector('#in-clave');
      if (claveCampo) claveCampo.value = '';
      const seguir = () => ingAvisoListo(
        { token: r.token, rolBackend: r.rol, tipo: r.tipo || 'alcalde', nombre: r.nombre, alcance: r.alcance },
        { usuario: r.usuario || usuario, debe_cambiar: !!r.debe_cambiar });
      if (r.debe_cambiar) seguir();
      else ingCelebrar('¡Listo! Ya le abro las sedes de su municipio.', seguir);
    }

    /* — Funcionario: correo y código — */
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
      // Misma pantalla se haya o no enviado: nada revela si el correo está registrado.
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

  /* ───────── Cambio de contraseña ───────── */
  // Mismas reglas que Claves.gs::_reglaClave (las tres de «sin…» son las claves prohibidas del 2026-12-13).
  const ingSimple = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function ingReglas(actual, nueva, repetir, usuario){
    const u = String(usuario || '').toLowerCase(), sim = ingSimple(nueva), muni = ingSimple(u).replace(/^alcaldia/, '');
    return [
      { ok: nueva.length >= 10, texto: 'Al menos 10 caracteres' },
      { ok: /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(nueva) && /\d/.test(nueva), texto: 'Con letras y números' },
      { ok: !!nueva && nueva !== actual, texto: 'Distinta de la contraseña actual' },
      { ok: !!nueva && (!u || !nueva.toLowerCase().includes(u)), texto: 'Sin su usuario dentro' },
      { ok: !!nueva && !(muni.length >= 3 && sim.includes(muni)), texto: 'Sin el nombre de su municipio' },
      { ok: !!nueva && !sim.includes('alcaldia'), texto: 'Sin la palabra «alcaldía»' },
      { ok: !!nueva && !/20(2\d|30)/.test(nueva), texto: 'Sin un año entre 2020 y 2030' },
      { ok: !!nueva && nueva === repetir, texto: 'Las dos contraseñas nuevas coinciden' },
    ];
  }

  // 0 = todavía no cumple; 1 = aceptable; 2 = buena; 3 = fuerte.
  function ingFuerza(nueva, reglas){
    if (!reglas[0].ok || !reglas[1].ok || !reglas[3].ok || !reglas[4].ok || !reglas[5].ok || !reglas[6].ok) return 0;
    let extra = 0;
    if (nueva.length >= 14) extra++;
    if (/[a-z]/.test(nueva) && /[A-Z]/.test(nueva)) extra++;
    if (/[^A-Za-z0-9]/.test(nueva)) extra++;
    return extra === 0 ? 1 : (extra === 1 ? 2 : 3);
  }
  const ING_NIVEL_TX = ['Todavía no cumple los requisitos', 'Aceptable', 'Buena', 'Fuerte'];

  function pintarCambioClave(contenedor, alListo, opc){
    const o = opc || {};
    const obligatorio = o.obligatorio !== false;
    const token = o.token || (typeof sesion !== 'undefined' && sesion && sesion.token) || '';
    let usuario = o.usuario || '';
    if (!usuario && typeof sesion !== 'undefined' && sesion && sesion.alcance && sesion.tipo === 'alcalde'){
      usuario = 'alcaldia' + ingNormUsuario(sesion.alcance);
    }
    const interior = `
        <h${obligatorio ? 1 : 2}>${obligatorio ? 'Cree su propia contraseña' : 'Cambiar mi contraseña'}</h${obligatorio ? 1 : 2}>
        <p class="in-sub">${obligatorio
          ? 'Se la pedimos porque es su primer ingreso o porque la Secretaría le dio una contraseña temporal. Esa clave solo sirve para este paso: escriba una nueva que solo usted conozca.'
          : 'Escriba la contraseña actual y la nueva.'}</p>
        <form id="in-form-cl" novalidate>
          <p class="in-error" id="in-error" role="alert" hidden></p>
          <div class="in-campo">
            <label class="in-etiqueta" for="in-actual">${obligatorio ? 'Contraseña temporal (la que le entregaron)' : 'Contraseña actual'}</label>
            <input class="in-entrada" id="in-actual" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" maxlength="100">
          </div>
          <div class="in-campo">
            <label class="in-etiqueta" for="in-nueva">Contraseña nueva</label>
            <input class="in-entrada" id="in-nueva" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" maxlength="100" aria-describedby="in-reglas in-medidor-tx">
            <div class="in-medidor" id="in-medidor" data-n="0" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <p class="in-medidor-tx" id="in-medidor-tx" aria-live="polite">Todavía no cumple los requisitos</p>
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
    ingBotonMostrar(cont, ['in-actual', 'in-nueva', 'in-repetir']);

    function repintar(){
      const reglas = ingReglas($('in-actual').value, $('in-nueva').value, $('in-repetir').value, usuario);
      $('in-reglas').innerHTML = reglas.map(r => `<li class="${r.ok ? 'ok' : ''}"><span class="sr-in">${r.ok ? 'Cumple: ' : 'Falta: '}</span>${esc(r.texto)}</li>`).join('');
      const n = ingFuerza($('in-nueva').value, reglas);
      $('in-medidor').dataset.n = n;
      $('in-medidor-tx').textContent = $('in-nueva').value ? 'Seguridad: ' + ING_NIVEL_TX[n] : ING_NIVEL_TX[0];
      return reglas;
    }
    ['in-actual', 'in-nueva', 'in-repetir'].forEach(id => $(id).addEventListener('input', repintar));
    if (obligatorio){
      ingCopi('Primero, la contraseña que le entregaron. Después, una nueva que solo usted conozca.', 'alegria', { antena: 'explica' });
      $('in-nueva').addEventListener('focus', () => $('in-error').hidden && ingCopi('Una frase corta con un número es fácil de recordar. No miro mientras la escribe.', 'nomira'));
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
    obligatorio ? ingEnfocar($('in-actual')) : $('in-actual').focus();
  }
