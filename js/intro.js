/* Presentaciones de Copi (2026-12-02; dos guías desde el 2026-12-17).
   - Alcaldía: la primera vez que entra se abre a pantalla completa y hay que verla para continuar (cinco pasos del certificado).
   - Planeación (verificador con área PLANEACION, D-82): se abre sola la primera vez y es obligatoria, como la de la alcaldía (2026-12-17); después se repite desde el menú y se puede cerrar.
   Si el video no carga, se deja seguir: los pasos quedan escritos al lado. Se vuelve a ver desde el menú del usuario (#btn-intro).
   intro_alcaldia.mp4 es la versión completa que se envía por correo (empieza con el ingreso y la contraseña, alcaldia8);
   aquí dentro se usa intro_alcaldia_app.mp4, sin ese tramo, porque quien la ve ya ingresó.
   Los videos los hace trabajoVideoReconstruccion/tools (voz_intro_alcaldia7, voz_planeacion2). INTRO_GUIAS[...].frases son los
   tiempos de su linea.json: si se rehace la narración, se actualizan aquí.
   Vista por usuario en localStorage «reco-intro-vista» (lista separada por «|»; «1» = no abrir nunca, para las capturas). */
  const INTRO_CLAVE = 'reco-intro-vista';
  const INTRO_GUIAS = {
    alcalde: {
      video: 'video/intro_alcaldia_app.mp4?v=56', poster: 'video/intro_alcaldia_app.jpg?v=56', dur: 78.2, obligatoria: true,
      completo: 'video/intro_alcaldia.mp4',              // no se abre desde aquí; nombrarlo hace que publicar.py lo suba (es el enlace del correo)
      titulo: 'Antes de empezar, vea qué debe hacer', aria: 'Copi explica los cinco pasos',
      frases: [                                           // [inicio, fin, paso, subtítulo] — voz_alcaldia11 (2026-12-19, cuatro opciones)
        [0.60, 4.32, 0, '¡Hola! Soy Copi. En un minuto le muestro qué debe hacer aquí.'],
        [4.77, 12.54, 0, 'La Secretaría de Educación necesita saber cómo van las obras en las sedes de su municipio. Son cinco pasos, en un solo certificado.'],
        [12.99, 18.73, 1, 'Paso uno: diga quién responde: su nombre, su cargo, su teléfono y su correo.'],
        [19.18, 33.81, 2, 'Paso dos: abra cada sede y elija una de cuatro opciones: «Sí, está bien», «No, hay que corregir», «Ya fue reconstruida» o «No requiere intervención». Si no la requiere, explique por qué, y con eso queda lista.'],
        [34.27, 42.65, 2, 'Si tiene una obra, cuente quién aporta, en qué va y, si lo sabe, cuánto. Y si la afectación cambió, repórtelo ahí mismo.'],
        [43.10, 49.58, 2, 'Las sedes marcadas «Top 140» las atiende la Gobernación: puede verlas, pero no responderlas.'],
        [50.03, 54.81, 3, 'Paso tres: revise los datos de cada rector y corrija los que hayan cambiado.'],
        [55.26, 62.26, 4, 'Paso cuatro es opcional: si los conoce, escriba cuánto invirtió la alcaldía y cuánto cuesta reconstruir las sedes.'],
        [62.71, 69.50, 5, 'Y paso cinco: descargue el certificado, el alcalde lo firma y usted lo carga aquí en PDF. ¡Con eso termina!'],
        [69.95, 75.80, 6, 'Puede guardar por partes y volver cuando quiera. Si tiene dudas, haga clic en mí. ¡Empecemos!'],
      ],
      pasos: [
        ['Quién responde', 'Su nombre, su cargo, su teléfono y su correo.'],
        ['Las sedes', 'Elija una de cuatro opciones. Si hay obra, diga quién aporta, en qué va y, si lo sabe, cuánto. Las del Top 140 no se responden.'],
        ['Los rectores', 'Corrija los datos que hayan cambiado.'],
        ['Los valores del municipio', 'Opcional: cuánto invirtió la alcaldía y cuánto cuesta reconstruir.'],
        ['El certificado', 'Descárguelo, el alcalde lo firma y usted lo carga en PDF.'],
      ] },
    planea: {
      video: 'video/intro_planeacion.mp4?v=31', poster: 'video/intro_planeacion.jpg?v=31', dur: 52.8, obligatoria: true,
      titulo: 'Copi le muestra la aplicación', aria: 'Copi muestra las pantallas de Planeación',
      frases: [                                           // voz_planeacion2 (2026-12-17, con las solicitudes del Top 140)
        [0.60, 5.13, 0, '¡Hola! Soy Copi. En un minuto le muestro cómo seguir la reconstrucción desde aquí.'],
        [5.78, 11.01, 1, 'En Inicio está lo del día: cuántas alcaldías ya certificaron y cuáles van atrasadas.'],
        [11.46, 17.59, 2, 'En Avance por municipio ve en qué va cada alcaldía, y la Lista de llamadas le dice a quién llamar hoy.'],
        [18.04, 23.94, 3, 'En la Tabla del plan puede corregir los datos del plan y de los rectores. Cada cambio queda registrado.'],
        [24.39, 33.53, 3, 'Si una alcaldía pide sacar una sede del Top 140, verá un aviso en la Tabla del plan: revise la carta del rector y acepte o rechace el cambio.'],
        [33.98, 41.85, 4, 'El Tablero de Caldas muestra todo el departamento: una torre por municipio y un ladrillo por sede. Con un clic baja hasta la sede.'],
        [42.60, 46.47, 5, 'En Cortes compara el primer corte con el segundo y ve qué cambió.'],
        [46.92, 50.42, 6, 'Si tiene dudas, haga clic en mí. ¡Manos a la obra!'],
      ],
      pasos: [
        ['Inicio', 'Cuántas alcaldías certificaron y cuáles van atrasadas.'],
        ['Avance y llamadas', 'En qué va cada alcaldía y a quién llamar hoy.'],
        ['Tabla del plan', 'Corrija datos del plan y de los rectores; todo queda registrado. Ahí llegan las solicitudes del Top 140.'],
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
    try { localStorage.setItem(INTRO_CLAVE, [localStorage.getItem(INTRO_CLAVE), introQuien()].filter(Boolean).join('|')); } catch (e){ /* sin almacenamiento: se verá otra vez */ }
  }
  const introHora = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  /* Se llama al entrar y al retomar la sesión. */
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
          <video playsinline preload="auto" poster="${G.poster}" src="${G.video}" aria-label="${G.aria}"></video>
          <button type="button" class="intro-play"><i aria-hidden="true"></i><span>Ver la explicación (1 minuto)</span></button>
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
      clearTimeout(reloj); reloj = setTimeout(() => { if (v.currentTime < 0.1) falla(); }, 15000);      // conexión lenta: no se deja a nadie esperando
      Promise.resolve(v.play()).catch(e => { if (e && e.name !== 'AbortError') falla(); });
    };
    play.addEventListener('click', tocar);
    v.addEventListener('click', () => v.paused ? tocar() : v.pause());
    pausa.addEventListener('click', () => v.paused ? tocar() : v.pause());
    atras.addEventListener('click', () => { v.currentTime = Math.max(0, v.currentTime - 10); });   // devolver siempre se puede; adelantar, solo hasta lo ya visto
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
    d.addEventListener('close', () => { if (introVentana === d && !libre){ introVentana = null; d.remove(); introAbrir(true); } });   // Esc dos veces cierra un dialog a la fuerza
    document.body.appendChild(d);
    introVentana = d;
    d.showModal();
    play.focus();
  }
