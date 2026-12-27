/**
 * IMÁGENES VIVAS — jugar con imágenes fijas cuando no hay vídeo (2026-10-06).
 * ============================================================================
 * El visualizador pintaba una imagen de fondo tal cual, quieta. Aquí una o VARIAS imágenes se
 * convierten en material que se mueve con la música:
 *
 *   caleidoscopio · la imagen troceada en N gajos espejados que giran. La rotación acumula con la
 *                   energía (en el drop gira más), el zoom respira con ella, y el punto de la imagen
 *                   que se muestra deriva despacio, así que nunca se repite el mismo dibujo.
 *   deriva        · la imagen entera, sin trocear: paneo lento + zoom que respira (Ken Burns).
 *   quieta        · como antes.
 *
 * Varias imágenes: el selector admite `multiple`; se encadenan con fundido cada OCHO COMPASES del
 * motor (si suena; si no, cada 16 s), para que el cambio caiga con la frase y no en cualquier sitio.
 *
 * Solo imágenes: con vídeo cargado el visualizador sigue pintando el vídeo como siempre. Coste: N
 * drawImage por frame (N = 6, 8 o 12; en móvil con calidad baja, 4). Knob: window.IMAGENES_VIVAS = false.
 * Namespace único: window.ImagenesVivas.
 */
(function () {
  'use strict';

  const PASOS_POR_COMPAS = 16;
  const COMPASES_POR_IMAGEN = 8;
  const SEGUNDOS_POR_IMAGEN_SIN_MOTOR = 16;
  const DURACION_FUNDIDO_MS = 1400;

  const estado = {
    modo: 'caleidoscopio',   // 'caleidoscopio' | 'deriva' | 'quieta'
    gajos: 8,
    imagenes: [],            // [{ img, url }]
    indice: 0,
    anterior: null,          // imagen saliente durante el fundido
    fundidoDesde: 0,
    ultimoCambioMs: 0,
    ultimoCompasDeCambio: -1,
    angulo: 0,
    deriva: 0,
    ultimoFrameMs: 0,
  };

  function activo() {
    return window.IMAGENES_VIVAS !== false && estado.imagenes.length > 0 && estado.modo !== 'quieta';
  }

  function liberar() {
    for (const entrada of estado.imagenes) {
      try { URL.revokeObjectURL(entrada.url); } catch (e) { window.RedDeFallos?.avisar(e, 'liberar la URL de una imagen viva'); }
    }
    estado.imagenes = [];
    estado.indice = 0;
    estado.anterior = null;
  }

  /** Carga una o varias imágenes; la primera pasa a ser el fondo del visualizador (bgImage). */
  function cargarArchivos(archivos) {
    const lista = Array.from(archivos || []).filter((f) => f && /^image\//.test(f.type));
    if (!lista.length) return;
    if (typeof window.clearVisualizerMedia === 'function') window.clearVisualizerMedia();
    liberar();
    const generacion = (estado.generacion = (estado.generacion || 0) + 1);
    lista.forEach((archivo, posicion) => {
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = () => {
        if (generacion !== estado.generacion) { URL.revokeObjectURL(url); return; }
        estado.imagenes.push({ img, url, posicion });
        estado.imagenes.sort((a, b) => a.posicion - b.posicion);
        if (window.visualizerState && !window.visualizerState.bgImage) {
          window.visualizerState.bgImage = img;
          window.visualizerState.mediaImageUrl = url;
        }
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    });
  }

  function compasDelMotor() {
    const st = window.state;
    if (!st || !st.playing) return null;
    // El que se oye: la imagen cambia en el 1 que suena, no en el último programado (colchon-adaptativo.js).
    const paso = window.ColchonAdaptativo ? window.ColchonAdaptativo.pasoQueSuena() : Number(st.playbackStepCounter);
    return Number.isFinite(paso) ? Math.floor(paso / PASOS_POR_COMPAS) : null;
  }

  /** ¿Toca cambiar de imagen? Con el motor sonando, cada ocho compases; si no, por reloj. */
  function avanzarSiToca(ahoraMs) {
    if (estado.imagenes.length < 2) return;
    const compas = compasDelMotor();
    let toca = false;
    if (compas !== null) {
      if (compas % COMPASES_POR_IMAGEN === 0 && compas !== estado.ultimoCompasDeCambio) {
        toca = true;
        estado.ultimoCompasDeCambio = compas;
      }
    } else if (ahoraMs - estado.ultimoCambioMs > SEGUNDOS_POR_IMAGEN_SIN_MOTOR * 1000) {
      toca = true;
    }
    if (!toca) return;
    estado.anterior = estado.imagenes[estado.indice];
    estado.indice = (estado.indice + 1) % estado.imagenes.length;
    estado.fundidoDesde = ahoraMs;
    estado.ultimoCambioMs = ahoraMs;
    if (window.visualizerState) window.visualizerState.bgImage = estado.imagenes[estado.indice].img;
  }

  function numeroDeGajos() {
    const movilFlojo = window.IS_MOBILE_DEVICE && window.visualizerState && window.visualizerState.quality === 'low';
    return movilFlojo ? 4 : Math.max(4, Math.min(16, Number(estado.gajos) || 8));
  }

  /**
   * Un gajo: triángulo desde el centro con un TROZO de la imagen dentro. La imagen se escala a algo más
   * de medio radio (si fuera entera, cada gajo vería solo un puntito del centro y el dibujo se perdía —
   * primera captura: un rombo negro), y el punto que mira cada gajo deriva por la imagen.
   */
  function pintarGajo(ctx, img, radio, anguloGajo, zoom, centroX, centroY) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(radio * 1.05, 0);
    ctx.lineTo(radio * 1.05 * Math.cos(anguloGajo), radio * 1.05 * Math.sin(anguloGajo));
    ctx.closePath();
    ctx.clip();
    const ladoMayor = Math.max(1, Math.max(img.naturalWidth, img.naturalHeight));
    // 1,8 radios: con el vértice como mucho al 42 % de la imagen, el gajo queda cubierto hasta la
    // esquina del lienzo (0,58 × 1,8 ≥ 1,05 radios). Menos y se ven los bordes (captura 2: una cruz).
    const escala = (radio * 1.8 * zoom) / ladoMayor;
    const anchoDibujado = img.naturalWidth * escala;
    const altoDibujado = img.naturalHeight * escala;
    // El punto (centroX, centroY) de la imagen cae en el vértice del gajo: cada gajo y su espejo lo
    // comparten y de ahí sale la simetría.
    ctx.drawImage(img, -centroX * anchoDibujado, -centroY * altoDibujado, anchoDibujado, altoDibujado);
  }

  function pintarCaleidoscopio(ctx, img, width, height, energia, alpha, ahoraMs) {
    const gajos = numeroDeGajos();
    const anguloGajo = (Math.PI * 2) / gajos;
    const radio = Math.hypot(width, height) / 2;
    const dt = Math.min(0.1, Math.max(0, (ahoraMs - (estado.ultimoFrameMs || ahoraMs)) / 1000));
    // La rotación ACUMULA con la energía: en el drop gira, en el break casi se para.
    estado.angulo += dt * (0.08 + energia * 0.9);
    estado.deriva += dt * (0.15 + energia * 0.4);
    const zoom = 0.95 + energia * 0.35;
    // El punto de la imagen que cae en el vértice deriva por su cuarto superior izquierdo (14-42 %): el
    // gajo mira hacia +x,+y, así que ese es el lado que tiene que quedar cubierto de imagen.
    const centroX = 0.28 + Math.sin(estado.deriva * 0.7) * 0.14;
    const centroY = 0.28 + Math.cos(estado.deriva * 0.53) * 0.14;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(width / 2, height / 2);
    ctx.rotate(estado.angulo);
    for (let i = 0; i < gajos; i += 1) {
      ctx.save();
      ctx.rotate(anguloGajo * i);
      // Gajos alternos espejados: así las costuras casan y aparece la simetría del caleidoscopio.
      if (i % 2 === 1) {
        ctx.rotate(anguloGajo);
        ctx.scale(1, -1);
      }
      pintarGajo(ctx, img, radio, anguloGajo, zoom, centroX, centroY);
      ctx.restore();
    }
    ctx.restore();
  }

  function pintarDeriva(ctx, img, width, height, energia, alpha, ahoraMs) {
    const dt = Math.min(0.1, Math.max(0, (ahoraMs - (estado.ultimoFrameMs || ahoraMs)) / 1000));
    estado.deriva += dt * (0.12 + energia * 0.25);
    const rect = (typeof window.getMediaDrawRect === 'function')
      ? window.getMediaDrawRect(img.naturalWidth, img.naturalHeight, width, height, 'cover')
      : { x: 0, y: 0, width, height };
    const zoom = 1.12 + energia * 0.2 + Math.sin(estado.deriva * 0.5) * 0.05;
    const anchoZoom = rect.width * zoom;
    const altoZoom = rect.height * zoom;
    const margenX = Math.max(0, anchoZoom - width) / 2;
    const margenY = Math.max(0, altoZoom - height) / 2;
    const x = rect.x - (anchoZoom - rect.width) / 2 + Math.sin(estado.deriva * 0.37) * margenX;
    const y = rect.y - (altoZoom - rect.height) / 2 + Math.cos(estado.deriva * 0.29) * margenY;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x, y, anchoZoom, altoZoom);
    ctx.restore();
  }

  /**
   * Pinta el fondo con la imagen viva. Devuelve true si ha pintado (el visualizador no pinta entonces
   * su media estática). energia 0..1 viene del analizador; alpha es la mezcla de fondo ya calculada.
   */
  function dibujar(ctx, width, height, energia, alpha) {
    if (!activo()) return false;
    const ahoraMs = performance.now();
    avanzarSiToca(ahoraMs);
    const actual = estado.imagenes[estado.indice];
    if (!actual) return false;
    const pintar = estado.modo === 'deriva' ? pintarDeriva : pintarCaleidoscopio;
    const progresoFundido = estado.anterior ? Math.min(1, (ahoraMs - estado.fundidoDesde) / DURACION_FUNDIDO_MS) : 1;
    if (estado.anterior && progresoFundido < 1) {
      pintar(ctx, estado.anterior.img, width, height, energia, alpha * (1 - progresoFundido), ahoraMs);
      pintar(ctx, actual.img, width, height, energia, alpha * progresoFundido, ahoraMs);
    } else {
      estado.anterior = null;
      pintar(ctx, actual.img, width, height, energia, alpha, ahoraMs);
    }
    estado.ultimoFrameMs = ahoraMs;
    return true;
  }

  function fijarModo(modo) {
    estado.modo = /^(caleidoscopio|deriva|quieta)$/.test(String(modo)) ? String(modo) : 'caleidoscopio';
  }

  function fijarGajos(n) {
    estado.gajos = Math.max(4, Math.min(16, Number(n) || 8));
  }

  window.ImagenesVivas = { cargarArchivos, dibujar, activo, fijarModo, fijarGajos, liberar, estado };
})();
