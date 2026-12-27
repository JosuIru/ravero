/**
 * APOYO Y PASO — el ritmo se decide MIRANDO LA ALTURA
 * ============================================================================
 * Queja de oído (2026-08-30): "las melodías suenan escalonadas y simples, no
 * fluidas". Revisando las cuatro rutas de melodía (n-gram, pentatónico,
 * electrónico, orquestal) aparece el mismo hueco en todas: los GRADOS y las
 * DURACIONES se sortean por separado. El generador elige la altura con un
 * modelo (n-gram, escala, motivo) y luego elige el ritmo con otro (pool de
 * duraciones, sorteo por feel) sin que ninguno mire al otro.
 *
 * Y eso es justo lo que un músico NO hace. En cualquier idioma tonal la altura
 * y la duración van atadas por una regla vieja:
 *
 *   - la nota LARGA cae en tiempo fuerte y es NOTA DEL ACORDE (el apoyo),
 *   - la nota ajena al acorde pasa DEPRISA entre dos notas del acorde (el paso).
 *
 * Cuando esa relación no existe, la línea se percibe como una sucesión de
 * alturas de igual peso: una escalera. Con ella, las mismas alturas y el mismo
 * número de notas se agrupan en gestos y la línea "canta". No se añade ni se
 * quita ninguna nota: solo se REPARTE el tiempo entre las que ya hay.
 *
 * El proyecto ya tenía la mitad simétrica de esta idea: en
 * refresh-managed-clip-midi.js, `anclarSostenidasAlAcordeDelCompas` corrige la
 * ALTURA de las notas que ya salieron largas. Nadie decidía CUÁL debía serlo.
 *
 * Función pura (no toca `state`, no depende del AudioContext) para que se pueda
 * medir en Node sin navegador: scripts/eval/apoyo-y-paso-corpus.js.
 *
 * INVARIANTE DURO: la suma de duraciones no cambia NUNCA. Si cambiara, los
 * compases siguientes del clip se adelantarían (la deriva que ya mordió al
 * relleno uniforme de symbolic-composer, ver su comentario en :774). Ante
 * cualquier duda la función devuelve el ritmo original tal cual.
 *
 * Knob: window.APOYO_Y_PASO = false lo desactiva entero.
 */
(function() {
  'use strict';

  // Grados (relativos a la raíz del ACORDE, que es como los escriben el corpus
  // y los generadores) que SON el acorde. El resto son de paso o tensiones.
  // b7/7 entran como acorde: en jazz, blues y funk la séptima es material del
  // acorde, no un adorno de paso — alargarla es correcto en su idioma.
  // OJO CON LA CONVENCIÓN: no todos los generadores refieren el grado a lo mismo.
  // El n-gram (melody-ngram-sampler) y jazz/pentatónico lo refieren al ACORDE del
  // compás; electronic-melody lo refiere a la TÓNICA (su toMidi ignora el acorde).
  // La regla sigue valiendo en los dos casos —1/3/5 son las notas estables, del
  // acorde o del modo— pero en la ruta electrónica esto alarga notas estables del
  // MODO, no necesariamente del acorde que suena. Si algún día se unifica la
  // convención, esta capa gana precisión sin tocarla.
  const TONOS_DEL_ACORDE = new Set(['1', '3', 'b3', '5', '7', 'b7', '#5', 'b5']);

  // Jerarquía métrica de un compás de 4/4 en 16 pasos: el 1 pesa más que el 3,
  // el 3 más que el 2 y el 4, y los contratiempos no pesan. Es la vara con la
  // que se decide qué nota merece durar.
  function pesoMetrico(paso, pasosPorCompas) {
    const unidad = Math.max(1, Math.round(pasosPorCompas / 16));
    const p = Math.round(paso / unidad);
    if (p === 0) return 3;
    if (p === 8) return 2;
    if (p === 4 || p === 12) return 1.5;
    if (p % 2 === 0) return 1;
    return 0.6;
  }

  function esTonoDelAcorde(grado) {
    if (grado == null) return false;
    const limpio = String(grado).replace(/:.*$/, '').trim();
    return TONOS_DEL_ACORDE.has(limpio);
  }

  /**
   * Puntuación de "cuánto merece durar" cada nota: peso métrico × papel
   * armónico. Una nota del acorde en el 1 puntúa alto; una nota de paso en un
   * contratiempo, bajísimo.
   */
  function puntuarApoyos(degrees, durations, pasosPorCompas) {
    const puntos = [];
    let paso = 0;
    for (let i = 0; i < degrees.length; i += 1) {
      const metrico = pesoMetrico(paso, pasosPorCompas);
      const armonico = esTonoDelAcorde(degrees[i]) ? 1.6 : 0.65;
      puntos.push(metrico * armonico);
      paso += Math.max(1, Number(durations[i]) || 1);
    }
    return puntos;
  }

  /**
   * Reparte el tiempo del compás entre las notas que ya hay: las de apoyo se
   * alargan robando a la de paso CONTIGUA (nunca a distancia: el tiempo tiene
   * que salir de su vecina o la nota se movería de sitio).
   *
   * @param {Array} degrees   grados de la frase, relativos al acorde ('1','b3','5'…)
   * @param {Array} durations duraciones en pasos; deben sumar `pasosPorCompas`
   * @param {Object} opciones
   *        pasosPorCompas   {number}  16 por defecto
   *        intensidad       {number}  0..1 — cuánto se atreve a mover (0 = nada)
   *        cerrarFrase      {boolean} alargar la última nota (final de frase)
   * @returns {Array} nuevas duraciones (la MISMA suma) o el array original
   */
  function reescribirRitmoPorApoyoYPaso(degrees, durations, opciones) {
    if (window.APOYO_Y_PASO === false) return durations;
    if (!Array.isArray(degrees) || !Array.isArray(durations)) return durations;
    if (degrees.length !== durations.length || degrees.length < 3) return durations;

    const config = opciones || {};
    const pasosPorCompas = Math.max(4, Number(config.pasosPorCompas) || 16);
    const intensidad = Math.max(0, Math.min(1,
      Number.isFinite(Number(config.intensidad)) ? Number(config.intensidad) : 0.6));
    if (intensidad === 0) return durations;

    const original = durations.map((d) => Math.max(1, Math.round(Number(d) || 1)));
    const sumaOriginal = original.reduce((a, b) => a + b, 0);
    // Se opera sobre cualquier compás COHERENTE, llene o no la rejilla: la línea
    // electrónica deja huecos a propósito (minimal suma 12 de 16, dubstep menos) y
    // exigir el compás lleno dejaba fuera justo a los géneros con más silencio. Lo que
    // no se admite es un compás DESBORDADO: eso es un bug de quien lo produjo y taparlo
    // aquí lo escondería. La suma, sea cual sea, se conserva hasta el final.
    if (sumaOriginal > pasosPorCompas || sumaOriginal < 2) return durations;

    // ¿Merece la pena? Si la frase YA tiene relieve rítmico, no se toca: esta
    // capa es para la escalera, no para reescribir a quien compone bien. La
    // vara es el número de valores distintos: 1 solo = monorrítmica (el 35-71%
    // de las frases del corpus, medido) y es exactamente el caso a tratar.
    const valoresDistintos = new Set(original).size;
    const esPlana = valoresDistintos <= 2;
    if (!esPlana && !config.forzar) return durations;

    const nuevas = original.slice();
    const puntos = puntuarApoyos(degrees, original, pasosPorCompas);

    // Cuántas transferencias como mucho: con intensidad 1, una por cada tres
    // notas. Pasarse convierte la frase en dos notas largas y un montón de
    // semicorcheas atropelladas, que es el defecto contrario.
    const maxTransferencias = Math.max(1, Math.round(degrees.length / 3 * intensidad));
    let hechas = 0;

    for (let i = 0; i < nuevas.length - 1 && hechas < maxTransferencias; i += 1) {
      const donante = i + 1;
      // El apoyo roba a la nota siguiente si esa siguiente es claramente menos
      // importante y le sobra tiempo (nunca dejarla por debajo de un paso).
      if (puntos[i] <= puntos[donante] * 1.25) continue;
      if (nuevas[donante] < 2) continue;
      // Techo de duración: una nota no debe comerse medio compás por esta vía
      // (la nota tenida larga es decisión del generador, no de un reparto local).
      if (nuevas[i] >= pasosPorCompas / 2) continue;
      nuevas[i] += 1;
      nuevas[donante] -= 1;
      hechas += 1;
    }

    // CIERRE DE FRASE: la última nota del compás que cierra la frase se alarga
    // robando a su vecina anterior si esta es de paso. Es la respiración que
    // convierte "y sigue" en "y aquí acaba" — sin ella toda frase termina como
    // empieza y el oído no oye puntuación.
    if (config.cerrarFrase && nuevas.length >= 2) {
      const ultima = nuevas.length - 1;
      const previa = ultima - 1;
      if (nuevas[previa] >= 2 && !esTonoDelAcorde(degrees[previa]) && nuevas[ultima] < pasosPorCompas / 2) {
        nuevas[ultima] += 1;
        nuevas[previa] -= 1;
      }
    }

    // Red de seguridad: si algo salió descuadrado, se devuelve el original.
    const sumaNueva = nuevas.reduce((a, b) => a + b, 0);
    if (sumaNueva !== sumaOriginal || nuevas.some((d) => !Number.isFinite(d) || d < 1)) {
      return durations;
    }
    return nuevas;
  }

  window.reescribirRitmoPorApoyoYPaso = reescribirRitmoPorApoyoYPaso;
  // Expuestos para la eval en Node (medir el componente, no el sistema).
  window.__apoyoYPasoInternals = { pesoMetrico, esTonoDelAcorde, puntuarApoyos };
})();
