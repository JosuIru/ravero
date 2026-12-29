/**
 * REGISTRO DE ACORDES — una sola raíz por compás y canción, la misma para todas las pistas (2026-10-24)
 * ============================================================================
 * F1 del plan de la partitura vertical (docs/PLAN-PARTITURA-VERTICAL-2026-10-23.md), en su versión reducida. El lector
 * `una-armonia` midió que en bossa (17 %), cinematic (16 %) y orchestral (13 %) las pistas escriben su clip creyendo
 * acordes distintos en el mismo compás: no por un error de una autoridad, sino porque cada clip se escribe en un MOMENTO
 * distinto (la guitarra cada 2 compases, el bajo cada 16, la cola de fondo cuando le toca) y la progresión publicada
 * cambia entre medias. Aquí, la primera raíz que se decide para un compás de la canción queda registrada y los clips
 * que se escriben después para ese compás la leen: bajo, guitarra y piano, el mismo acorde.
 *
 * Lo que NO entra en el registro, para no congelar lo que debe moverse:
 *   · un clip con la armonía PENDIENTE (se escribió antes de que la banda tuviera progresión y cayó a la tónica): lee
 *     lo ya decidido, pero su tónica de relleno no se registra;
 *   · lo que dicta una fuente EXTERNA (tocar encima, el modo conjunto): con AlineacionExterna activa no se toca nada;
 *   · la tonalidad: se guarda el GRADO relativo a la tónica viva (phraseRoot + keyShift), así que la subida del último
 *     estribillo o el viaje tonal se aplican al leer.
 * El registro se vacía al cambiar de canción, género, cara o emoción de la canción (el timón recompone: lo nuevo se
 * decide de nuevo). Knob: window.REGISTRO_DE_ACORDES = false. En consola: RegistroDeAcordes.informe().
 */
(function () {
  'use strict';

  const registro = { clave: null, gradoPorCompas: new Map(), pedidos: 0, corregidos: 0, registrados: 0 };
  const claseDe = (altura) => ((Math.round(Number(altura)) % 12) + 12) % 12;

  function claveDeLaCancion() {
    const receta = state.autoComposerSongRecipe || {};
    return [String(state.autoComposerGenre || '').toLowerCase(), Number(state.autoComposerSongCounter) || 0,
      receta.id || receta.subgenre || receta.name || '', String(state.autoComposerSongEmotion || '')].join('|');
  }

  // La misma clase de altura que pide el registro, en la octava más cercana a la que se había calculado.
  function raizCercana(calculada, claseQuePide) {
    const salto = ((claseQuePide - claseDe(calculada)) % 12 + 12) % 12;
    return salto > 6 ? calculada + salto - 12 : calculada + salto;
  }

  function unificar({ raices, raiz, clip, referencia }) {
    if (window.REGISTRO_DE_ACORDES === false || !Array.isArray(raices) || !raices.length || !Number.isFinite(referencia)
        || !clip || (window.AlineacionExterna && window.AlineacionExterna.activa())) {
      return { chordRootPerBarForClip: raices, chordRootForClip: raiz };
    }
    const clave = claveDeLaCancion();
    if (clave !== registro.clave) { registro.clave = clave; registro.gradoPorCompas.clear(); }
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const pendiente = clip.__genArmoniaPendiente === true;
    const unificadas = raices.slice();
    if (raices.segundaMitad) unificadas.segundaMitad = raices.segundaMitad;
    for (let indice = 0; indice < unificadas.length; indice += 1) {
      if (!Number.isFinite(Number(unificadas[indice]))) continue;
      registro.pedidos += 1;
      const compas = compasDeInicio + indice;
      const grado = claseDe(Number(unificadas[indice]) - referencia);
      if (registro.gradoPorCompas.has(compas)) {
        const gradoRegistrado = registro.gradoPorCompas.get(compas);
        if (gradoRegistrado !== grado) {
          unificadas[indice] = raizCercana(Number(unificadas[indice]), claseDe(referencia + gradoRegistrado));
          registro.corregidos += 1;
        }
      } else if (!pendiente) {
        registro.gradoPorCompas.set(compas, grado);
        registro.registrados += 1;
      }
    }
    // La raíz base del clip solo se mueve si el registro corrigió su primer compás (si no, es la de siempre).
    const primeroCorregido = Number(unificadas[0]) !== Number(raices[0]);
    const raizUnificada = primeroCorregido && Number.isFinite(Number(raiz))
      ? raizCercana(Number(raiz), claseDe(unificadas[0])) : raiz;
    return { chordRootPerBarForClip: unificadas, chordRootForClip: raizUnificada };
  }

  window.RegistroDeAcordes = {
    unificar,
    /** El grado (0-11 sobre la tónica viva) de la raíz de ese compás; undefined si nadie lo ha decidido. Lo lee el coro de la tribu. */
    gradoEn: (compas) => (registro.clave === claveDeLaCancion() ? registro.gradoPorCompas.get(compas) : undefined),
    informe: () => ({ clave: registro.clave, compases: registro.gradoPorCompas.size, pedidos: registro.pedidos,
      corregidos: registro.corregidos, registrados: registro.registrados }),
  };
})();
