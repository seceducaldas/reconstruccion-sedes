/* app/js/graficas.js — Gráficas con Chart.js 4.6.2, alojado en vendor/chartjs/ (D-71: sin CDN, licencia MIT).
   Chart.js se descarga solo la primera vez que una pantalla pide una gráfica (no pesa en el ingreso ni en el celular de la alcaldía).

   Uso, en dos pasos (las pantallas arman su HTML con cadenas):
     1. graficaHtml(id, cfg) → cadena con el lienzo y, debajo, «Ver los datos en tabla» con los mismos datos.
     2. Después de ponerla en la página: graficaDibujar(raiz) dibuja las que estén pendientes dentro de `raiz`.
   cfg = { titulo, descripcion, cabecera: 'Mes', etiquetas: [...], filasTabla: [[...]] (opcional),
           series: [{ nombre, valores: [...], color: '--variable-css' }], alto: 230, unidad: ['obra', 'obras'] }

   Accesibilidad: el lienzo lleva role="img" y una descripción con los totales; la tabla equivalente queda debajo, para
   todos. Colores leídos de las variables CSS al dibujar (respeta el tema), textos de 12 px, sin animación con
   «reducir movimiento». Si Chart.js no carga, la tabla queda abierta y se avisa. */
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

  // Totales por serie, para la descripción que leen los lectores de pantalla.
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
    VIVAS.forEach(g => { if (!g.canvas || !g.canvas.isConnected){ g.destroy(); VIVAS.delete(g); } }); // las que se fueron con un repintado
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
            legend: { display: false }, // la leyenda va en HTML, encima, con el estilo de la pantalla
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
