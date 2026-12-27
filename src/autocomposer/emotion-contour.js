/**
 * CONTORNO EMOCIONAL — que el DIBUJO de la frase oiga lo que siente la canción.
 * ============================================================================
 * EmotionEngine declara por canción un `contour` en [-0,6 … +0,55]: la tristeza cae
 * (-0,6), el asombro se eleva (+0,55), la furia es plana (0). Ese número existía desde
 * el principio y NADIE lo usaba donde importa: medido el 2026-08-03 sobre 48 canciones
 * de 48 géneros, la correlación entre el contorno declarado y el realmente compuesto
 * era r = -0,10, o sea ninguna. La causa no era que el canal estuviera mal escrito,
 * sino que su ÚNICO lector vive en symbolic-composer y ese generador escribió 0 de 602
 * clips melódicos: las melodías las firman PentatonicMelodyGenerator, OrchestralMelody,
 * ClipNotes, ElectronicMelody, Jazz, PhraseBank, Maqam… y ninguno preguntaba.
 *
 * Esta capa lo arregla SIN tocar los diez generadores: se aplica después, como el
 * fraseo de viento o las apoyaturas de tensión, sobre las notas ya compuestas.
 *
 * CÓMO — con la MISMA semántica que su consumidor original (symbolic-composer.js:1014),
 * que es lo que este número significa en este motor: el contorno DESPLAZA LA VENTANA
 * de voice-leading (`upLimit = span + contour*4`, `downLimit = -span + contour*4`) y la
 * línea cae o se eleva PLEGANDO OCTAVAS cuando un intervalo se sale de esa ventana.
 *
 *  - PLEGAR OCTAVAS, no transponer: la nota conserva su clase de altura, así que esta
 *    capa NO PUEDE meter una nota fuera de la escala ni del acorde. Es la operación más
 *    segura que existe aquí (la lección del doblado y del round-robin detune).
 *  - Es AUTOLIMITADA: si la frase ya va en la dirección pedida, casi ningún intervalo se
 *    sale de la ventana y no se toca casi nada. La intención es un sesgo, no un molde.
 *  - RESPETA EL REGISTRO: el pliegue se cancela si sacaría la nota del ámbito que el
 *    generador eligió (que es donde el banco de samples suena bien).
 *  - Las emociones PLANAS (furia 0, serenidad 0) no tocan nada: contorno 0 es una
 *    decisión, no un hueco.
 *
 * DÓNDE ATERRIZA EL EFECTO (medido con npm run eval:contorno, A/B controlado con el
 * knob como única variable): en el REGISTRO, no en el zigzag. La altura media de las
 * voces que cantan se mueve en la dirección pedida en 10 de 12 casos y con tamaño
 * musical — classical −4,9 semitonos con tristeza y +4,1 con asombro, rock −2,7, pop
 * ±1,5 — mientras el balance de signos de los intervalos se mueve al azar (3/12). Es
 * coherente con lo que hace el consumidor original (desplazar la ventana mueve el
 * registro) y con lo que un oyente llama "la melodía cae". PENDIENTE DE OÍDO.
 *
 * INTENTO FALLIDO, no repetir (medido 2026-08-03): la v1 INCLINABA la frase con un
 * desplazamiento progresivo de grados de escala. Falla porque una escalera monótona
 * apenas mueve el balance de direcciones — y encima lo movía HACIA ARRIBA aunque la
 * emoción pidiera caer (A/B: 4 de 12, todos los deltas positivos). Y la lección de
 * método que costó dos rondas: antes de rehacer la transformación, comprobar si el
 * efecto está llegando por OTRO descriptor. Estuve a punto de tirar una capa que
 * funcionaba porque la miraba con la lente equivocada.
 *
 * Knob: window.EMOTION_CONTOUR_SHAPING = false lo desactiva entero.
 * Auditoría: npm run eval:artistica (eje "contorno declarado vs realizado").
 */
(function () {
  'use strict';

  // Por debajo de esto la emoción no pide dirección (furia y serenidad valen 0).
  const UMBRAL_DE_INTENCION = 0.15;
  // Amplitud base de la ventana de salto, en semitonos. Es el `span` del consumidor
  // original cuando no hay disonancia declarada.
  const VENTANA_BASE = 7;
  // Cuánto desplaza el contorno la ventana (mismo factor que symbolic-composer).
  const DESPLAZAMIENTO_POR_CONTORNO = 4;
  // Margen de registro: un pliegue que saque la línea más allá de esto de su ámbito
  // original se cancela (el generador eligió ese registro por algo).
  const MARGEN_DE_REGISTRO = 5;

  /**
   * notas: array de notas MIDI del clip (se devuelve un array NUEVO si hay cambios).
   * NO recibe tónica ni escala A PROPÓSITO: plegar octavas conserva la clase de altura,
   * así que esta capa no necesita saber en qué tono está la canción para no desafinar.
   * (La v1 sí la pedía, porque transponía y tenía que cuantizar.)
   */
  function applyEmotionContourToClipNotes(notas) {
    // DARK, EXCLUIDO (2026-08-12): su ostinato y su rango SON la narrativa — la regla
    // aprendida tras tres regresiones de carácter es no tocarle ataques ni RANGO, y el
    // pliegue de octavas de esta capa es exactamente eso. La emoción le llega por
    // tempo, dinámica y colas, que es su idioma.
    // (2026-08-13: aquí decía `return notes` — variable inexistente, el parámetro es
    // `notas`. En dark LANZABA ReferenceError que los try/catch de los callers
    // silenciaban; el efecto neto era el mismo (dark sin contorno) de pura carambola.)
    if (String(window.state?.autoComposerGenre || "").toLowerCase() === "dark") return notas;
    if (window.EMOTION_CONTOUR_SHAPING === false) return notas;
    if (!Array.isArray(notas) || notas.length < 4) return notas;

    const motor = window.EmotionEngine;
    if (!motor || typeof motor.getEmotionContourBias !== 'function') return notas;
    let intencion = 0;
    try { intencion = Number(motor.getEmotionContourBias()) || 0; } catch (_e) { return notas; }
    if (!Number.isFinite(intencion) || Math.abs(intencion) < UMBRAL_DE_INTENCION) return notas;

    // La disonancia declarada abre o cierra la amplitud de salto, igual que en el
    // consumidor original: furia salta ancho, amor va conjunto.
    let ventana = VENTANA_BASE;
    try {
      const disonancia = motor.getEmotionDissonance ? motor.getEmotionDissonance() : null;
      if (Number.isFinite(disonancia)) ventana = 5 + disonancia * 6;
    } catch (_e) { window.RedDeFallos?.avisar(_e, "ventana base"); }

    const limiteArriba = ventana + intencion * DESPLAZAMIENTO_POR_CONTORNO;
    const limiteAbajo = -ventana + intencion * DESPLAZAMIENTO_POR_CONTORNO;
    // Ventana degenerada (contorno extremo con disonancia mínima): sin margen entre
    // los dos límites el pliegue oscilaría sin converger.
    if (limiteArriba - limiteAbajo < 4) return notas;

    const alturas = notas.map((n) => Math.round(Number(n.pitch) || 0));
    let suelo = Math.min(...alturas) - MARGEN_DE_REGISTRO;
    let techo = Math.max(...alturas) + MARGEN_DE_REGISTRO;
    // EL REGISTRO LO MANDA SU DUEÑO (2026-08-18). Este margen relativo al CLIP
    // (±5 sobre sus propias notas) era el agujero por el que el lead se salía del
    // registro del género: daba igual lo que fijara symbolic-composer antes, porque
    // esta capa corre después y siempre podía treparlo cinco semitonos. Medido en
    // flamenco: la falseta acababa a MIDI 79-82 con la guitarra topando en el Do5.
    //   Ahora se consulta el registro publicado por su dueño (symbolic-composer, que
    // es quien conoce género, sección y banco) y se usa como tope duro. Si no hay
    // registro publicado —otras rutas, otros consumidores— se conserva el margen de
    // siempre, así que nada cambia donde no había dueño.
    // Solo si es de este género (o del alma de la mezcla, que también puede escribir el lead): los que no pasan por
    // symbolic-composer heredaban el registro del último género que sí pasó.
    const reg = window.__registroDelLead;
    const generoDelRegistro = String((reg && reg.genero) || '').toLowerCase();
    const registroVigente = generoDelRegistro === String(window.state?.autoComposerGenre || '').toLowerCase()
      || generoDelRegistro === String(window.state?.autoComposerSecondaryGenre || '').toLowerCase();
    if (reg && registroVigente && Number.isFinite(Number(reg.techo)) && Number.isFinite(Number(reg.suelo))) {
      techo = Math.min(techo, Number(reg.techo));
      suelo = Math.max(suelo, Number(reg.suelo));
      if (techo - suelo < 12) { techo = Number(reg.techo); suelo = Number(reg.suelo); }
    }

    // Orden temporal para encadenar el voice-leading; se devuelve respetando el orden
    // original del array (los consumidores de abajo no esperan una reordenación).
    const indices = notas.map((n, i) => i)
      .sort((a, b) => (Number(notas[a].startStep) || 0) - (Number(notas[b].startStep) || 0));

    const nuevas = notas.slice();
    let cambiada = false;
    let anterior = null;
    // EL PLIEGUE SE LLEVA EL RESTO DE LA FRASE (2026-12-26, juez: reggaeton-old SALTARINA, espiado nota a nota). Se plegaba
    // cada nota por su cuenta: en «La · Mi♭ Fa Sol» el Mi♭ quedaba a −6 de la anterior, subía a +6 —el mismo tritono— y
    // la siguiente, que ya no cabía arriba, caía diez semitonos: una nota descolgada en el uno de cada compás. Ahora la
    // octava cambia UNA vez y lo que sigue va detrás; si el resto no cabe en el registro, o el salto no se acorta, no se
    // pliega. (Probado plegar solo el trozo descolgado cuando entrar y salir quedaba más corto: volvía a partir el gancho.)
    let traslado = 0;
    const intentarPliegue = (orden, octava) => {
      const salto = alturas[indices[orden]] + traslado - anterior;
      if (Math.abs(salto + octava) >= Math.abs(salto)) return false;
      if (!indices.slice(orden).every((k) => alturas[k] + traslado + octava >= suelo && alturas[k] + traslado + octava <= techo)) return false;
      traslado += octava;
      return true;
    };
    for (let orden = 0; orden < indices.length; orden += 1) {
      const i = indices[orden];
      // La doble cuerda no se abre: la octava solo cambia entre golpes.
      if (anterior !== null && Number(notas[i].startStep) !== Number(notas[indices[orden - 1]].startStep)) {
        const salto = () => alturas[i] + traslado - anterior;
        for (let vuelta = 0; vuelta < 4 && salto() > limiteArriba; vuelta += 1) if (!intentarPliegue(orden, -12)) break;
        for (let vuelta = 0; vuelta < 4 && salto() < limiteAbajo; vuelta += 1) if (!intentarPliegue(orden, 12)) break;
      }
      const altura = alturas[i] + traslado;
      if (altura !== alturas[i]) {
        nuevas[i] = Object.assign({}, notas[i], { pitch: altura });
        cambiada = true;
      }
      anterior = altura;
    }
    return cambiada ? nuevas : notas;
  }

  window.applyEmotionContourToClipNotes = applyEmotionContourToClipNotes;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[EmotionContour] cargado');
})();
