/**
 * VISUAL DEL PLAN — el escenario cuenta la canción (frente 9 del plan 2026-09-08).
 * ============================================================================
 * El anillo de la portada ya respiraba con el analyser; ahora sabe ADÓNDE va la canción: crece
 * hacia el clímax, el color deriva tras la modulación y el invitado orbita con su nombre mientras
 * suena. Al pie, una cinta con las fases (altura = energía de la curva del director), el cabezal,
 * el clímax (★), la modulación (♯), los eventos (▲ redoble · ● bombo · ≈ tartamudeo) y el invitado (♪).
 * Solo LEE PlanDeCancion.actual(): es lectura, no motor. Knob: window.VISUAL_DEL_PLAN = false.
 * Namespace único: window.VisualDelPlan = { leer, dibujar }. Lo llama simple-mode.js por frame.
 */
(function () {
  'use strict';
  // Las secciones salían con su clave interna en inglés (BUILD, PEAK, BREAK, OUTRO) en la portada.
  const NOMBRE_DE_SECCION = {
    intro: 'entrada', groove: 'ritmo', build: 'subida', peak: 'pico', drop: 'drop', break: 'respiro', outro: 'final',
    verse: 'estrofa', chorus: 'estribillo', bridge: 'puente', solo: 'solo', loop: 'vuelta',
    // 'final' es el CLÍMAX QUE VUELVE tras un respiro (forma-por-secciones · fasesDeSecciones), no el cierre: sin
    // nombre propio salía «FINAL» en mitad de la canción y otro «FINAL» en el outro (auditoría de interfaz 12-15).
    final: 'remate',
  };

  // ---- El plan de la canción, leído para el escenario ----
  // Devuelve null sin director o sin canción; si no, la posición dentro de la canción, los
  // segmentos con su energía, los eventos, el clímax, la modulación y el invitado. Perezoso: el
  // director cachea el plan; aquí solo se derivan fracciones.
  function leer() {
    if (window.VISUAL_DEL_PLAN === false || !window.PlanDeCancion || typeof window.PlanDeCancion.actual !== 'function') return null;
    let plan = null;
    try { plan = window.PlanDeCancion.actual(); } catch (_e) { plan = null; }
    if (!plan || !Array.isArray(plan.segmentos) || !plan.segmentos.length) return null;
    const STEPS = Number(window.STEPS) || 16;
    const st = window.state || {};
    const inicio = Number.isFinite(plan.inicio) ? plan.inicio : plan.segmentos[0].desde;
    const fin = plan.segmentos[plan.segmentos.length - 1].hasta + 1;
    const total = Math.max(1, fin - inicio);
    // Reloj musical, el mismo del plan (no playbackStepCounter, que vuelve a 0 con el loop).
    const barAbs = typeof window.PlanDeCancion.barActual === 'function' ? window.PlanDeCancion.barActual()
      : Math.floor(Math.max(0, Number(st.autoComposerTransportAbsoluteStep ?? st.playbackStepCounter) || 0) / STEPS);
    const posicion = Math.max(0, Math.min(1, (barAbs - inicio) / total));
    const climaxEnBar = Number.isFinite(plan.climaxEnBar) ? plan.climaxEnBar : null;
    const modulacion = (plan.eventos || []).find((e) => e.tipo === 'modulacion') || null;
    const invitado = plan.vozInvitada || null;
    // Crecimiento: de 1 a 1,28 conforme se acerca el clímax; en el clímax se queda grande y
    // vuelve a 1 hacia el final. Sin clímax (ambient, formas sin pico), 1.
    let crecimiento = 1;
    if (climaxEnBar !== null) {
      const haciaClimax = (climaxEnBar - inicio) / total;
      if (posicion <= haciaClimax && haciaClimax > 0) crecimiento = 1 + 0.28 * Math.pow(posicion / haciaClimax, 1.6);
      else crecimiento = 1.28 - 0.28 * Math.max(0, Math.min(1, (posicion - haciaClimax) / Math.max(0.05, 1 - haciaClimax)));
    }
    return {
      inicio, total, barAbs, posicion, crecimiento,
      segmentos: plan.segmentos, eventos: plan.eventos || [],
      climaxFrac: climaxEnBar !== null ? (climaxEnBar - inicio) / total : null,
      modulado: !!(modulacion && barAbs >= modulacion.bar),
      modulacionFrac: modulacion ? (modulacion.bar - inicio) / total : null,
      invitado: invitado ? { banco: invitado.banco, activo: barAbs >= invitado.desde && barAbs <= invitado.hasta, frac: (invitado.desde - inicio) / total } : null,
    };
  }

  // La cinta del plan en el pie del escenario: las fases como bloques cuya altura es su energía,
  // el cabezal, el clímax (★), la modulación (♯), los eventos (▲ redoble · ● bombo · ≈ tartamudeo)
  // y el invitado como órbita propia alrededor del anillo mientras suena.
  const GLIFO_EVENTO = { redoble: '▲', bombo: '●', tartamudeo: '≈', silencio: '○', modulacion: '♯', 'voz-invitada': '♪' };
  // La cinta de fases, el relleno hasta el cabezal y el cabezal. Aparte de dibujar() para que esa
  // siga siendo el guion (cinta, marcas, invitado) y no un muro de trazos.
  function dibujarCinta(ctx, t, lectura, medidas) {
    const { vizHue, vizIdioma, margen, anchoCinta, baseY, altoMax, xDe } = medidas;
    // CINTA EN CLAVE DE INSTRUMENTO (2026-10-23): cada fase es una barra fina de esquinas redondas con
    // degradado vertical; lo ya sonado se enciende, la fase en curso se rellena HASTA el cabezal (se ve
    // avanzar dentro de ella) y lo que falta queda en contorno. Una línea base fina las une.
    const redondear = (x, y, w, h, r) => {
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
      else ctx.rect(x, y, w, h);
    };
    ctx.strokeStyle = `hsla(${vizHue}, 40%, 70%, 0.18)`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(margen, baseY + 0.5); ctx.lineTo(margen + anchoCinta, baseY + 0.5); ctx.stroke();
    for (const seg of lectura.segmentos) {
      const desde = (seg.desde - lectura.inicio) / lectura.total;
      const hasta = (seg.hasta + 1 - lectura.inicio) / lectura.total;
      const energia = Number.isFinite(seg.energia) ? Math.max(0.12, Math.min(1, seg.energia)) : 0.4;
      const pasado = lectura.posicion >= hasta;
      const enCurso = lectura.posicion >= desde && lectura.posicion < hasta;
      const h = altoMax * energia;
      const x = xDe(desde) + 2;
      const anchoBloque = Math.max(1, xDe(hasta) - xDe(desde) - 4);
      const degradado = ctx.createLinearGradient(0, baseY - h, 0, baseY);
      degradado.addColorStop(0, `hsla(${vizIdioma.tono2}, ${vizIdioma.sat}%, 70%, ${pasado ? 0.5 : 0.85})`);
      degradado.addColorStop(1, `hsla(${vizHue}, ${vizIdioma.sat}%, 45%, ${pasado ? 0.12 : 0.25})`);
      // Contorno siempre: la silueta de toda la canción se ve desde el principio.
      redondear(x, baseY - h, anchoBloque, h, 4);
      ctx.strokeStyle = `hsla(${vizHue}, ${vizIdioma.sat}%, 72%, ${enCurso ? 0.7 : pasado ? 0.3 : 0.22})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      const relleno = pasado ? anchoBloque : enCurso ? Math.max(1, xDe(lectura.posicion) - x) : 0;
      if (relleno > 0) {
        ctx.save();
        redondear(x, baseY - h, anchoBloque, h, 4);
        ctx.clip();
        ctx.fillStyle = degradado;
        ctx.fillRect(x, baseY - h, relleno, h);
        // Filo de luz arriba: la barra parece un panel encendido, no un bloque.
        ctx.fillStyle = `hsla(${vizIdioma.tono2}, 90%, 85%, ${enCurso ? 0.9 : 0.45})`;
        ctx.fillRect(x, baseY - h, relleno, 1.5);
        ctx.restore();
      }
      // El nombre de la fase bajo la línea base cuando cabe, en versalitas espaciadas.
      if (anchoBloque > 30) {
        ctx.save();
        ctx.font = `600 9px ui-monospace, "JetBrains Mono", "SF Mono", Menlo, monospace`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        const clave = String(seg.key);
        const nombreDeSeccion = NOMBRE_DE_SECCION[clave.toLowerCase()] || clave;
        // El lienzo no lo ve el traductor de la página: se le pregunta aquí.
        const etiqueta = (window.IdiomaRavero?.t(nombreDeSeccion) ?? nombreDeSeccion).toUpperCase().split('').join('\u200A');
        const anchoEtiqueta = ctx.measureText(etiqueta).width;
        if (anchoEtiqueta + 6 <= anchoBloque) {
          // Placa oscura detrás del nombre (auditoría de interfaz 12-15): el aro y sus arcos de radar cruzan
          // la cinta justo en el centro y tapaban «SUBIDA · FINAL · RESPIRO». El fondo del escenario es casi
          // negro azulado: la placa no se ve como caja, solo corta los trazos que pasan por detrás.
          ctx.fillStyle = 'rgba(5, 18, 22, 0.82)';
          redondear(x - 2, baseY + 2, anchoEtiqueta + 6, 14, 3);
          ctx.fill();
          ctx.fillStyle = `hsla(${vizHue}, 50%, ${enCurso ? 92 : 75}%, ${enCurso ? 0.95 : pasado ? 0.4 : 0.55})`;
          ctx.fillText(etiqueta, x + 1, baseY + 5);
        }
        ctx.restore();
      }
    }
    // Cabezal: línea fina con un punto que brilla arriba (el brillo, dos círculos: sin shadowBlur).
    const xCabezal = xDe(lectura.posicion);
    ctx.strokeStyle = `hsla(${vizIdioma.tono2}, ${vizIdioma.sat}%, 88%, 0.9)`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xCabezal + 0.5, baseY - altoMax - 6); ctx.lineTo(xCabezal + 0.5, baseY + 3); ctx.stroke();
    ctx.fillStyle = `hsla(${vizIdioma.tono2}, ${vizIdioma.sat}%, 70%, ${0.18 + Math.sin(t * 4) * 0.06})`;
    ctx.beginPath(); ctx.arc(xCabezal + 0.5, baseY - altoMax - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `hsla(${vizIdioma.tono2}, 90%, 92%, 1)`;
    ctx.beginPath(); ctx.arc(xCabezal + 0.5, baseY - altoMax - 6, 2.4, 0, Math.PI * 2); ctx.fill();
  }

  function dibujar(ctx, ancho, alto, t, lectura, estilo) {
    const { centroX, centroY, radioBase } = estilo;
    const vizHue = estilo.tono; const vizIdioma = { tono2: estilo.tono2, sat: estilo.sat };
    const margen = Math.max(12, ancho * 0.06);
    const anchoCinta = ancho - margen * 2;
    // El tercio inferior del escenario lo ocupan el mando y los chips: la cinta va justo encima.
    const baseY = (Number.isFinite(estilo.limiteY) && estilo.limiteY > alto * 0.3 ? estilo.limiteY : alto * 0.7) - 20;   // deja sitio a los nombres de fase, que van bajo la línea
    // LA CINTA NO PISA EL TÍTULO (auditoría de interfaz 12-15): en tableta o ventana estrecha el escenario es bajo y
    // entre el título y el play no queda sitio; la cinta se dibujaba encima de «Aleatorio». Se encoge hasta caber
    // bajo el título (dejando 22 px a sus marcas) y, si no caben ni 12 px, no se dibuja: se lee antes el nombre.
    const huecoBajoElTitulo = Number.isFinite(estilo.techoY) && estilo.techoY > 0 ? baseY - estilo.techoY - 22 : Infinity;
    if (huecoBajoElTitulo < 12) return;
    const altoMax = Math.min(Math.max(12, alto * 0.12), huecoBajoElTitulo);
    const xDe = (frac) => margen + Math.max(0, Math.min(1, frac)) * anchoCinta;
    ctx.save();
    dibujarCinta(ctx, t, lectura, { vizHue, vizIdioma, margen, anchoCinta, baseY, altoMax, xDe });
    // Marcas: clímax, modulación, eventos, invitado.
    ctx.font = `${Math.max(9, Math.min(13, Math.round(alto * 0.022)))}px system-ui, sans-serif`;   // glifos discretos: marcas de instrumento, no iconos
    ctx.textAlign = 'center';
    const marca = (frac, glifo, tono, alfa, elevacion) => {
      if (frac === null || !Number.isFinite(frac)) return;
      ctx.fillStyle = `hsla(${tono}, 90%, 78%, ${alfa})`;
      ctx.fillText(glifo, xDe(frac), baseY - altoMax - 14 - (elevacion || 0));
    };
    if (lectura.climaxFrac !== null) {
      const cerca = Math.max(0, 1 - Math.abs(lectura.posicion - lectura.climaxFrac) * 8);
      marca(lectura.climaxFrac, '★', vizIdioma.tono2, 0.55 + cerca * 0.45, 4 + Math.sin(t * 3) * cerca * 3);
    }
    if (lectura.modulacionFrac !== null) marca(lectura.modulacionFrac, '♯', (vizHue + 40) % 360, lectura.modulado ? 1 : 0.6, 2);
    for (const ev of lectura.eventos) {
      if (/^(modulacion)$/.test(ev.tipo)) continue;
      const frac = (ev.bar - lectura.inicio) / lectura.total;
      const pasado = lectura.barAbs > ev.bar;
      marca(frac, GLIFO_EVENTO[ev.tipo] || '·', vizHue, pasado ? 0.35 : 0.8, 0);
    }
    // El invitado: mientras suena, una órbita propia y su nombre; antes, solo su marca en la cinta.
    if (lectura.invitado) {
      marca(lectura.invitado.frac, '♪', (vizHue + 120) % 360, lectura.invitado.activo ? 1 : 0.5, 2);
      if (lectura.invitado.activo) {
        const angulo = t * 1.1;
        const rx = radioBase * 1.9, ry = radioBase * 1.25;
        const x = centroX + Math.cos(angulo) * rx, y = centroY + Math.sin(angulo) * ry;
        ctx.beginPath(); ctx.arc(x, y, 3.2 + Math.sin(t * 5) * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${(vizHue + 120) % 360}, 90%, 78%, 0.95)`; ctx.fill();
        ctx.fillStyle = `hsla(${(vizHue + 120) % 360}, 80%, 85%, 0.8)`;
        ctx.textAlign = 'left';
        ctx.fillText(String(lectura.invitado.banco || 'invitado'), x + 7, y + 4);
      }
    }
    ctx.restore();
  }

  window.VisualDelPlan = { leer, dibujar, GLIFO_EVENTO };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[VisualDelPlan] cargado');
})();
