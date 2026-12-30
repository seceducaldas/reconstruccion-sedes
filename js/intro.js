/* Presentaciones de Copi (2026-12-02; dos guías desde el 2026-12-17).
   - Alcaldía: la primera vez que entra se abre a pantalla completa y hay que verla para continuar (cinco pasos del certificado).
   - Planeación (verificador con área PLANEACION, D-82): se abre sola la primera vez y es obligatoria, como la de la alcaldía (2026-12-17); después se repite desde el menú y se puede cerrar.
   Si el video no carga, se deja seguir: los pasos quedan escritos al lado. Se vuelve a ver desde el menú del usuario (#btn-intro).
   intro_alcaldia.mp4 es la versión completa que se envía por correo (empieza con el ingreso y la contraseña, alcaldia18);
   aquí dentro se usa intro_alcaldia_app.mp4, sin ese tramo, porque quien la ve ya ingresó.
   Los videos los hace trabajoVideoReconstruccion/tools (hacer_v80.py: alcaldia17 y alcaldia18; voz_planeacion2). INTRO_GUIAS[...].frases son los
   tiempos de su linea.json: si se rehace la narración, se actualizan aquí.
   Desde la v80 el video de la alcaldía tiene capítulos (caps) y tres retos (retos): se detiene, la persona responde con un clic y sigue.
   Vista por usuario en localStorage «reco-intro-vista» (lista separada por «|»; «1» = no abrir nunca, para las capturas). */
  const INTRO_CLAVE = 'reco-intro-vista';
  const INTRO_GUIAS = {
    alcalde: {
      video: 'video/intro_alcaldia_app.mp4?v=80', ligero: 'video/intro_alcaldia_ligero.mp4?v=80', poster: 'video/intro_alcaldia_app.jpg?v=80', dur: 281.9, obligatoria: true,
      completo: 'video/intro_alcaldia.mp4',              // no se abre desde aquí; nombrarlo hace que publicar.py lo suba (es el enlace del correo)
      titulo: 'Antes de empezar, vea qué debe hacer', aria: 'Copi explica paso a paso cómo llenar cada sede',
      frases: [                                           // [inicio, fin, paso, subtítulo] — voz_alcaldia17 (2026-12-30, app v80)
        [0.60, 5.82, 0, '¡Hola! Soy Copi, y hoy vamos a llenar una sede juntos. Le prometo que es fácil.'],
        [6.27, 12.84, 0, 'Son cinco pasos: quién responde, las sedes, los rectores, los valores y el certificado.'],
        [13.29, 20.95, 1, 'Primero, cuénteme quién es usted: nombre, cargo, teléfono y correo. Pulse «Guardar y seguir». ¡Uno listo!'],
        [22.30, 32.42, 2, 'Ahora sí, las sedes. Abra la primera y mire arriba: esto es lo que tenemos registrado hoy: la afectación, si tiene obra, quién la hace y en qué estado va.'],
        [32.87, 37.20, 2, '¿Está de acuerdo? Tiene tres respuestas posibles. Vamos una por una.'],
        [37.66, 45.25, 2, 'Uno: «Sí, está bien». Es para cuando todo es correcto. Lo registrado no cambia; usted solo completa lo que falte.'],
        [45.70, 52.76, 2, '¿Y qué suele faltar? Si hay obra, quién aporta y las fechas. Si no hay, dos preguntas sobre los futuros planes.'],
        [53.21, 61.54, 2, 'Dos: «No, hay que corregir». Es para cuando algo está mal o ya cambió. Escriba qué no está bien y corrija los datos.'],
        [61.99, 70.47, 2, 'Y tres, mi favorita: «Ya fue reconstruida». Solo si la obra terminó. Diga quién aportó, cuándo empezó y cuándo terminó.'],
        [70.92, 79.41, 2, '¿No ve esas opciones, sino «Registrar la información»? Tranquilo: esa sede no tenía registro. Púlselo y llene los datos desde cero.'],
        [79.86, 86.84, 2, 'Le pongo un reto. Lo registrado dice que la obra la hace la alcaldía, pero ahora la hace otra entidad. ¿Qué opción elige?'],
        [90.29, 92.95, 2, '¡Eso es! «No, hay que corregir».'],
        [94.30, 103.53, 2, 'Sigue la pregunta más importante: ¿la sede tiene obra, o la tendrá? Marque «Sí» si ya terminó, si está en marcha o si está planificada.'],
        [103.98, 109.38, 2, 'A ver: la obra está planificada, pero no ha empezado. ¿Marca «Sí» o «No»?'],
        [112.83, 117.01, 2, '¡Se marca «Sí»! Y en el estado de la obra, elija «Planeación».'],
        [117.46, 127.87, 2, '¿No hay obra ni está planificada? Marque «No». Diga si la sede debe entrar en los futuros planes de la Gobernación, y cuéntenos qué necesita, o por qué no lo necesita.'],
        [128.32, 135.34, 2, 'Volvamos al «Sí». El estado dice en qué va la obra: planeación, contratación, ejecución o terminada.'],
        [135.79, 145.38, 2, '¿Quién pone los recursos? Elija el tipo de entidad: la alcaldía, el Ministerio, una aseguradora, un donante u otra. Algunas le piden el nombre.'],
        [145.84, 153.12, 2, 'Si es un donante privado, elíjalo de la lista o regístrelo. Solo el nombre es obligatorio; el contacto es opcional.'],
        [153.57, 159.88, 2, '¿No sabe el valor? No se preocupe: es opcional. Si lo sabe, escríbalo en pesos, solo con números.'],
        [160.34, 166.32, 2, '¿Aportan varias? Pulse «Agregar otra entidad» y ponga cada una aparte. Yo hago la suma.'],
        [166.77, 176.53, 2, 'Ahora, las fechas. Escriba cuándo empezó la etapa en que va la obra. En ejecución, también cuándo espera terminar. Y si ya terminó, la fecha real.'],
        [176.98, 181.14, 2, 'Ojo: van en orden y desde el diez de agosto de 2026.'],
        [181.59, 190.22, 2, '¿La sede está peor o mejor que antes? Al final, pulse «Reportar un cambio» y elija cómo está hoy. Si sigue igual, déjelo así.'],
        [190.67, 199.15, 2, 'Pulse «Guardar la sede». Si algo falta, se lo muestro en rojo. ¿Quedó guardada? ¡Muy bien! Pulse «Abrir la siguiente» y seguimos.'],
        [199.60, 204.36, 2, 'Último reto: una sede dice «Prioridad 1». ¿Hay que responderla?'],
        [207.81, 218.10, 2, '¡No! Ni esas ni las que dicen «Sin afectación»: ya cuentan como resueltas. Pero si una sin afectación hoy tiene daños, repórtelo con «Reportar un cambio».'],
        [218.55, 223.23, 2, 'Y si ve «Pregunta nueva», ábrala: le falta responder lo de los futuros planes.'],
        [224.58, 234.25, 3, '¡Ya pasó lo más largo! Ahora revise el nombre, el celular y el correo de cada rector. Pulse «Los datos están bien» o «Corregir», y guarde.'],
        [234.70, 240.76, 4, 'Los valores del municipio son opcionales: cuánto invirtió la alcaldía y cuánto cuesta reconstruir las sedes.'],
        [241.21, 248.34, 5, 'Y llegamos al certificado. Descárguelo en Word y elija quién lo firma: el alcalde, o usted si la alcaldía lo autorizó.'],
        [248.79, 258.86, 5, 'Ese Word no se firma así. Pase el texto y las dos tablas al formato de su alcaldía, sin cambiar nada y con su código. Luego marque la casilla «Ya pasé el contenido».'],
        [259.31, 265.19, 5, 'Fírmelo, escanéelo en un solo PDF de máximo diez megas y cárguelo. ¡Listo, terminó!'],
        [265.64, 272.58, 5, 'Un último consejo: si después cambia una respuesta, debe descargar, firmar y cargar un certificado nuevo.'],
        [273.03, 279.48, 6, 'Puede guardar por partes y volver cuando quiera. ¿Tiene dudas? Haga clic en mí, que aquí estoy. ¡Empecemos!'],
      ],
      caps: [[0, 'Para empezar'], [21.00, 'Las tres opciones'], [93.00, '¿Hay obra o no?'], [223.28, 'Terminar']],
      retos: [                                            // el video se detiene en «t», la persona responde y sigue en «sigue» (o en «siMal», para no oír «¡Eso es!» tras un error)
        { t: 86.99, sigue: 90.19, q: 'Cambió la entidad que hace la obra. ¿Qué opción elige?', o: ['Sí, está bien', 'No, hay que corregir', 'Ya fue reconstruida'], r: 1, siMal: 91.40 },
        { t: 109.53, sigue: 112.73, q: 'La obra está planificada, pero no ha empezado. ¿Sí o No?', o: ['Sí', 'No'], r: 0 },
        { t: 204.51, sigue: 207.71, q: 'Una sede dice «Prioridad 1». ¿Hay que responderla?', o: ['Sí', 'No'], r: 1 },
      ],
      pasos: [
        ['Quién responde', 'Su nombre, su cargo, su teléfono y su correo.'],
        ['Las sedes', 'Elija una de las tres opciones y complete lo que le pida. Las de «Prioridad 1: Valoración», a cargo de la Gobernación, y las que están sin afectación no se responden.'],
        ['Los rectores', 'Corrija los datos que hayan cambiado.'],
        ['Los valores del municipio', 'Opcional: cuánto invirtió la alcaldía y cuánto cuesta reconstruir.'],
        ['El certificado', 'Descárguelo, elija quién lo firma, páselo al formato de su alcaldía y cárguelo firmado en PDF.'],
      ] },
    planea: {
      video: 'video/intro_planeacion.mp4?v=31', ligero: 'video/intro_planeacion_ligero.mp4?v=64', poster: 'video/intro_planeacion.jpg?v=64', dur: 52.8, obligatoria: true,
      titulo: 'Copi le muestra la aplicación', aria: 'Copi muestra las pantallas de Planeación',
      frases: [                                           // voz_planeacion2 (2026-12-17, con las solicitudes del Top 140)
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
        ['Avance y recordatorios', 'En qué va cada alcaldía y el correo para recordarle.'],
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
          <video playsinline preload="${conexionLenta() ? 'metadata' : 'auto'}" poster="${G.poster}" src="${conexionLenta() ? G.ligero : G.video}" aria-label="${G.aria}"></video>
          <button type="button" class="intro-play"><i aria-hidden="true"></i><span>Ver la explicación (${Math.round(G.dur / 60) === 1 ? '1 minuto' : Math.round(G.dur / 60) + ' minutos'})</span></button>
        </div>
        <div class="intro-barra"><progress max="1" value="0" aria-label="Avance del video"></progress><span class="intro-t">${introHora(G.dur)}</span>
          <button type="button" class="intro-pausa intro-atras" hidden aria-label="Devolver 10 segundos">‹ 10 s</button><button type="button" class="intro-pausa" hidden>Pausar</button></div>
        ${G.caps ? `<nav class="intro-caps" aria-label="Capítulos del video">${G.caps.map(([, n], i) => `<button type="button" data-cap="${i}"><b>${i + 1}</b>${n}</button>`).join('')}</nav>` : ''}
        <p class="intro-sub" aria-hidden="true"></p>
        <ol class="intro-pasos">${G.pasos.map(([t, s], i) => `<li data-paso="${i + 1}"><i aria-hidden="true">${i + 1}</i><span><b>${t}</b><small>${s}</small></span></li>`).join('')}</ol>
        <footer class="intro-pie"><p class="intro-nota" role="status"></p>
          <button type="button" class="sg-btn prim intro-sigue">${obligatoria ? 'Empezar' : 'Cerrar'}</button></footer>
      </div>`;
    const $ = s => d.querySelector(s), v = $('video'), play = $('.intro-play'), pausa = $('.intro-pausa:not(.intro-atras)'), atras = $('.intro-atras'), sigue = $('.intro-sigue'), nota = $('.intro-nota'), sub = $('.intro-sub');
    const cine = $('.intro-cine'), caps = [...d.querySelectorAll('.intro-caps button')], hechos = new Set();
    let libre = !obligatoria, visto = 0, reloj = 0, reto = null;
    const liberar = tx => { libre = true; sigue.disabled = false; nota.textContent = tx || ''; clearTimeout(reloj); };
    const falla = () => { if (introVentana !== d) return; if (reto){ reto.remove(); reto = null; } v.pause(); d.classList.add('sin-video'); liberar('El video no cargó. Lea los pasos y continúe.'); };
    sigue.disabled = !libre;
    if (!libre) nota.textContent = 'Podrá empezar cuando termine el video.';

    const pintarCaps = () => { const t = v.currentTime, k = (G.caps || []).filter(c => t >= c[0] - 0.1).length - 1;
      caps.forEach((b, i) => { b.disabled = !!reto || (!libre && G.caps[i][0] > visto + 0.5); if (i === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); };
    const quitarReto = () => { if (!reto) return; reto.remove(); reto = null; cine.classList.remove('con-reto'); pausa.disabled = atras.disabled = false; pintarCaps(); };
    /* Reto: el video espera la respuesta. Si no es la correcta, se muestra cuál era y Copi la explica al seguir. */
    const abrirReto = i => {
      const R = G.retos[i]; hechos.add(i); v.pause();
      reto = document.createElement('div'); reto.className = 'intro-reto'; reto.setAttribute('role', 'group'); reto.setAttribute('aria-labelledby', 'intro-reto-q');
      reto.innerHTML = `<div><small>Reto ${i + 1} de ${G.retos.length}</small><h3 id="intro-reto-q" tabindex="-1">${R.q}</h3><div class="intro-ops">${R.o.map(o => `<button type="button">${o}</button>`).join('')}</div><p role="status">Elija una respuesta para seguir.</p></div>`;
      const ops = [...reto.querySelectorAll('button')];
      ops.forEach((b, k) => b.addEventListener('click', () => {
        const bien = k === R.r; ops.forEach((x, j) => { x.disabled = true; x.className = j === R.r ? 'bien' : j === k ? 'mal' : ''; });
        ops[R.r].textContent = '✓ ' + R.o[R.r];
        reto.querySelector('p').textContent = bien ? '¡Eso es!' : `Casi. La respuesta es «${R.o[R.r]}».`;
        const ir = bien ? R.sigue : R.siMal || R.sigue;
        setTimeout(() => { if (introVentana !== d) return; quitarReto(); visto = Math.max(visto, ir); if (v.seekable.length && v.seekable.end(0) > ir) v.currentTime = ir; tocar(); pausa.focus(); }, bien ? 1100 : 2600);
      }));
      cine.appendChild(reto); cine.classList.add('con-reto'); pausa.disabled = atras.disabled = true; pintarCaps();
      reto.querySelector('h3').focus();
    };
    caps.forEach((b, i) => b.addEventListener('click', () => { v.currentTime = G.caps[i][0]; tocar(); }));
    pintarCaps();

    const tocar = () => {
      if (reto) return;
      if (v.ended){ v.currentTime = 0; hechos.clear(); }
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
      const pide = v.paused ? -1 : (G.retos || []).findIndex((x, i) => !hechos.has(i) && t >= x.t && t < x.sigue);
      if (pide >= 0) abrirReto(pide);
      pintarCaps();
      const f = G.frases.find(x => t >= x[0] - 0.15 && t <= x[1] + 0.4);
      const tx = f ? f[3] : ''; if (f && sub.textContent !== tx) sub.textContent = tx;
      const paso = (G.frases.filter(x => t >= x[0] - 0.3).pop() || [0, 0, 0])[2];
      d.querySelectorAll('.intro-pasos li').forEach(li => { const n = +li.dataset.paso; li.classList.toggle('on', n === paso); li.classList.toggle('hecho', paso > n); });
    });
    v.addEventListener('ended', () => { visto = v.duration || G.dur; liberar('Listo. Puede volver a verla desde el menú de su usuario.'); pausa.hidden = true; atras.hidden = true; play.hidden = false; play.querySelector('span').textContent = 'Ver otra vez'; sigue.focus(); });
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
