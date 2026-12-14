/* Presentación de Copi para la alcaldía (2026-12-02).
   La primera vez que entra un alcalde se abre a pantalla completa y hay que verla para continuar. Si el video no carga, se deja
   seguir: los cuatro pasos quedan escritos al lado. Se vuelve a ver desde el menú del usuario (#btn-intro).
   El video lo hace trabajoVideoReconstruccion/tools. INTRO_FRASES son los tiempos de su voz_intro/linea.json: si se rehace la
   narración, se actualizan aquí.
   Vista por usuario en localStorage «reco-intro-vista» (lista separada por «|»; «1» = no abrir nunca, para las capturas). */
  const INTRO_CLAVE = 'reco-intro-vista', INTRO_VIDEO = 'video/intro_alcaldia.mp4?v=29', INTRO_POSTER = 'video/intro_alcaldia.jpg?v=29';
  const INTRO_FRASES = [                                  // [inicio, fin, paso, subtítulo]
    [0.60, 5.71, 0, '¡Hola! Soy Copi. En un minuto le muestro qué debe hacer aquí y dónde está cada cosa.'],
    [6.16, 13.13, 0, 'La Secretaría de Educación necesita saber cómo van las obras en las sedes educativas de su municipio. Son cuatro pasos.'],
    [13.88, 21.53, 1, 'Paso uno: abra cada sede y responda si tiene una obra. Si la tiene, cuente quién aporta, cuánto y en qué va.'],
    [21.98, 26.61, 2, 'Paso dos: revise los datos de cada rector y corrija los que hayan cambiado.'],
    [27.06, 32.98, 3, 'Paso tres: descargue la certificación en Word y pase el contenido al formato oficial de su alcaldía.'],
    [33.43, 38.85, 4, 'Y paso cuatro: fírmela, escanéela y cárguela aquí en PDF. ¡Con eso termina!'],
    [39.60, 44.87, 5, 'En el menú de la izquierda está todo: primero su tarea, y debajo lo que puede consultar.'],
    [45.32, 50.93, 5, 'Puede guardar por partes y volver cuando quiera. Y si tiene dudas, haga clic en mí. ¡Empecemos!'],
  ];
  const INTRO_PASOS = [
    ['Responder las sedes', 'Si tiene una obra, diga quién aporta, cuánto y en qué va.'],
    ['Confirmar los rectores', 'Corrija los datos que hayan cambiado.'],
    ['Descargar el Word', 'Pase el contenido al formato oficial de su alcaldía.'],
    ['Firmar y cargar', 'Escanee la certificación firmada y súbala en PDF. Con eso termina.'],
  ];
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
    if (sesion && rol === 'alcalde' && !introVista()) introAbrir(true);
  }
  function introCerrar(){
    if (!introVentana) return;
    const d = introVentana; introVentana = null;
    const v = d.querySelector('video'); if (v){ v.pause(); v.removeAttribute('src'); v.load(); }
    d.close(); d.remove();
  }

  function introAbrir(obligatoria){
    introCerrar();
    const d = document.createElement('dialog');
    d.className = 'intro'; d.setAttribute('aria-labelledby', 'intro-tit');
    d.innerHTML = `
      <div class="intro-caja">
        <header class="intro-cab">
          <h2 id="intro-tit">${obligatoria ? 'Antes de empezar, vea qué debe hacer' : 'Presentación de Copi'}</h2>
          ${obligatoria ? '' : `<button type="button" class="intro-x" aria-label="Cerrar">${ic('cerrar')}</button>`}
        </header>
        <div class="intro-cine">
          <video playsinline preload="auto" poster="${INTRO_POSTER}" src="${INTRO_VIDEO}" aria-label="Copi explica los cuatro pasos"></video>
          <button type="button" class="intro-play"><i aria-hidden="true"></i><span>Ver la explicación (1 minuto)</span></button>
        </div>
        <div class="intro-barra"><progress max="1" value="0" aria-label="Avance del video"></progress><span class="intro-t">0:53</span>
          <button type="button" class="intro-pausa" hidden>Pausar</button></div>
        <p class="intro-sub" aria-hidden="true"></p>
        <ol class="intro-pasos">${INTRO_PASOS.map(([t, s], i) => `<li data-paso="${i + 1}"><i aria-hidden="true">${i + 1}</i><span><b>${t}</b><small>${s}</small></span></li>`).join('')}</ol>
        <footer class="intro-pie"><p class="intro-nota" role="status"></p>
          <button type="button" class="sg-btn prim intro-sigue">${obligatoria ? 'Empezar' : 'Cerrar'}</button></footer>
      </div>`;
    const $ = s => d.querySelector(s), v = $('video'), play = $('.intro-play'), pausa = $('.intro-pausa'), sigue = $('.intro-sigue'), nota = $('.intro-nota'), sub = $('.intro-sub');
    let libre = !obligatoria, visto = 0, reloj = 0;
    const liberar = tx => { libre = true; sigue.disabled = false; nota.textContent = tx || ''; clearTimeout(reloj); };
    const falla = () => { if (introVentana !== d) return; v.pause(); d.classList.add('sin-video'); liberar('El video no cargó. Lea los cuatro pasos y continúe.'); };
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
    v.addEventListener('play', () => { play.hidden = true; pausa.hidden = false; pausa.textContent = 'Pausar'; });
    v.addEventListener('pause', () => { pausa.textContent = 'Seguir'; });
    v.addEventListener('error', falla);
    let parado = 0;
    v.addEventListener('waiting', () => { clearTimeout(parado); parado = setTimeout(() => { if (!libre) liberar('La conexión está lenta. Si prefiere, lea los pasos y continúe.'); }, 12000); });
    v.addEventListener('playing', () => clearTimeout(parado));
    v.addEventListener('seeking', () => { if (!libre && v.currentTime > visto + 1) v.currentTime = visto; });
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime, dur = v.duration || 53.3;
      if (!v.seeking) visto = Math.max(visto, t);
      $('progress').value = t / dur; $('.intro-t').textContent = introHora(Math.max(0, dur - t));
      const f = INTRO_FRASES.find(x => t >= x[0] - 0.15 && t <= x[1] + 0.4);
      const tx = f ? f[3] : ''; if (f && sub.textContent !== tx) sub.textContent = tx;
      const paso = (INTRO_FRASES.filter(x => t >= x[0] - 0.3).pop() || [0, 0, 0])[2];
      d.querySelectorAll('.intro-pasos li').forEach(li => { const n = +li.dataset.paso; li.classList.toggle('on', n === paso); li.classList.toggle('hecho', paso > n); });
    });
    v.addEventListener('ended', () => { liberar('Listo. Puede volver a verla desde el menú de su usuario.'); pausa.hidden = true; play.hidden = false; play.querySelector('span').textContent = 'Ver otra vez'; sigue.focus(); });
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
