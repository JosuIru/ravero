/**
 * PREVIA DE ARRANQUE — que la radio suene desde el primer toque.
 * ============================================================================
 * Entre pulsar play y el primer trozo de la radio pasan 8-13 s en un móvil medio (medido con CPU
 * ×4 tras el arranque por partes; en la red real de un móvil, más: son decenas de MB de
 * instrumentos). Ese silencio es lo que hace pensar que no funciona.
 *
 * Mientras tanto suena la PREVIA del estilo: 20 s ya grabados con el motor en Node
 * (assets/previas/, scripts/build/render-previas-apps.js), la misma que se oye en el directorio.
 * Se repite si la radio tarda más, y cuando entra el primer trozo se funde en 2 s. Es otra
 * canción del mismo estilo: el relevo puede notarse (tempo o tonalidad distintos), y es el
 * precio aceptado de no esperar en silencio. Sin previa para el estilo, no hace nada.
 *
 * Namespace único: window.PreviaDeArranque = { preparar, empezar, fundirYParar, parar }.
 */
(function () {
  'use strict';

  const SEGUNDOS_DE_FUNDIDO = 2;
  let archivoPorGenero = null;
  let reproductor = null;
  let fundido = null;

  /** Carga el índice de previas (una vez). Se llama al montar la radio, antes del play. */
  function preparar() {
    if (archivoPorGenero || typeof fetch !== 'function') return Promise.resolve(archivoPorGenero);
    return fetch('assets/previas/index.json', { cache: 'no-cache' })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
      .then((indice) => {
        archivoPorGenero = new Map();
        ((indice && indice.previas) || []).forEach((previa) => {
          if (!archivoPorGenero.has(previa.genero)) archivoPorGenero.set(previa.genero, previa.archivo);
        });
        return archivoPorGenero;
      })
      .catch(() => { archivoPorGenero = new Map(); return archivoPorGenero; });
  }

  function parar() {
    if (fundido) { clearInterval(fundido); fundido = null; }
    if (reproductor) { reproductor.pause(); reproductor.removeAttribute('src'); reproductor.load(); }
    reproductor = null;
  }

  /**
   * Arranca la previa del género si la hay. Debe llamarse DENTRO del gesto del usuario (el
   * clic del play): los navegadores móviles solo dejan sonar audio así.
   */
  function empezar(genero, volumen) {
    parar();
    const archivo = archivoPorGenero && archivoPorGenero.get(String(genero || ''));
    if (!archivo || typeof Audio !== 'function') return false;
    reproductor = new Audio('assets/previas/' + archivo);
    reproductor.loop = true;   // si la radio tarda más de 20 s, mejor repetir que callar
    reproductor.volume = Math.max(0, Math.min(1, Number.isFinite(volumen) ? volumen : 0.9));
    reproductor.play().catch(() => parar());
    return true;
  }

  /** La radio ya suena: la previa se funde y se para. */
  function fundirYParar() {
    if (!reproductor || fundido) return;
    const volumenInicial = reproductor.volume;
    const inicio = Date.now();
    fundido = setInterval(() => {
      const avance = (Date.now() - inicio) / (SEGUNDOS_DE_FUNDIDO * 1000);
      if (avance >= 1 || !reproductor) { parar(); return; }
      reproductor.volume = volumenInicial * (1 - avance);
    }, 50);
  }

  window.PreviaDeArranque = { preparar, empezar, fundirYParar, parar };
})();
