/**
 * PERFILES DE RASGUEO POR FAMILIA — el gesto de la mano derecha.
 * ============================================================================
 * Salen de `clip-strum-profile.js` (2026-09-15): ese archivo tenía 102 líneas y el censo de
 * idiomatismo le añadió siete familias, dejándolo en 253 con el guardián de tamaño en rojo.
 * Aquí viven los perfiles y allí se queda el ENRUTADOR, que es su trabajo.
 *
 * Cada función devuelve null si el género no es suyo, así el enrutado es una cadena de `||`.
 * El contrato de vuelta lo consume `play-clip-step.js`:
 *   · directionDown  true = de grave a agudo (la mano baja); false = al revés (sube)
 *   · spreadSec      segundos entre cuerda y cuerda — lo que separa un acorde de un rasgueo
 *   · gateMul        cuánto dura la nota (× la del clip): lo corto/largo del gesto
 *   · articulation   nombre que entiende trigger-one-shot (palm-mute, skank, chank, accent…)
 *
 * TODOS LOS PERFILES SE DISEÑARON CONTRA UNA MEDICIÓN, no de oído ni de memoria: un espía
 * sobre la función en marcha censando EN QUÉ PASO DEL COMPÁS cae cada llamada. Hace falta
 * porque la función NO se llama en todos los steps, solo donde hay acorde, y cada género
 * golpea en unos pasos distintos — tres de los siete perfiles estaban mal en su primera
 * versión por darlo por supuesto (la bossa no toca NUNCA en 0 ni en 8, así que "el pulgar
 * baja en el 1" no ocurría jamás y los 82 golpes salían iguales). Si tocas uno, mídelo.
 * OJO al medir: con ventanas cortas todo cae en la INTRO, y varias familias cambian de
 * articulación por sección — hacen falta ~50 s por género para salir de ella.
 *
 * Namespace único (window.PerfilesDeRasgueo) en vez de N funciones sueltas: regla del plan
 * antifrágil para no seguir sembrando globals.
 */
(function () {
  'use strict';

  // PERFILES POR FAMILIA (2026-09-15, censo de idiomatismo). Van fuera de
  // getAutoComposerClipStrumProfile y no dentro de su cadena de ifs: esa función ya estaba en
  // 91 líneas y el guardián de tamaño corta en 131 — apilar tres familias más la reventaba.
  // Cada una devuelve null si el género no es suyo, así el enrutado de abajo es una línea.

  // CHANK DE FUNK/SOUL. Estos tres caían al default —siempre hacia abajo y articulación
  // 'normal'—, y el chank es justo lo contrario: la mano va y viene en semicorcheas sin parar
  // (por eso la dirección alterna con el step, que a 16avos es el vaivén de la muñeca) y la
  // izquierda apaga casi todo. El acento cae en la CONTRA, no en el pulso: empuja la síncopa.
  // Spread corto (4,5 ms) porque a esa velocidad la púa cruza las cuerdas casi de golpe; un
  // spread de rock (7-8 ms) a 16avos emborrona el acorde.
  function chankDeFunk(genero, step, sectionKey, riff, spreadMulTune, gateMulTune) {
    if (genero !== "funk" && genero !== "funkrock" && genero !== "soul") return null;
    // MEDIDO en marcha (espía sobre esta misma función, 14 s por género): la rítmica de
    // funk/soul golpea en los pasos 0, 2, 3, 6, 8, 10, 11 y 14 — el chank clásico. La primera
    // versión acentuaba toda la contra (mod % 4 === 2 || 3) y eso dejaba DOS DE CADA TRES
    // golpes en 'accent', al revés de lo que es el gesto: el chank apagado es la norma y el
    // acento es la excepción que marca el "one".
    const mod = ((Number(step) || 0) % 16 + 16) % 16;
    const esElUno = mod === 0;
    const isBreak = sectionKey === "break";
    const esSoul = genero === "soul";
    return {
      directionDown: step % 2 === 0,
      spreadSec: (esSoul ? 0.0052 : 0.0045) * riff.spreadMul * spreadMulTune,
      // soul respira algo más que el funk puro: su rítmica sostiene detrás de la voz.
      gateMul: ((esSoul ? 0.62 : 0.54) * (isBreak ? 1.15 : 1)) * riff.gateMul * gateMulTune,
      articulation: esElUno ? "accent" : "chank",
    };
  }

  // BATIDA DE BOSSA. La bossa no se rasguea con púa: el pulgar lleva el bajo y los dedos
  // SUELTAN el acorde hacia arriba, así que la dirección es la contraria a la de una guitarra
  // de banda y el acorde se despliega más despacio (11 ms, casi un arpegio) y se deja sonar
  // (gate largo): lo que define al género es la cuerda que sigue vibrando mientras cae la
  // síncopa siguiente. Sin acentos duros — la batida es plana a propósito, el swing lo pone
  // la síncopa y no la fuerza.
  function batidaDeBossa(genero, step, riff, spreadMulTune, gateMulTune) {
    if (genero !== "bossanova") return null;
    // MEDIDO: la guitarra de bossa NO toca nunca en 0 ni en 8 — cae en 2, 3, 5, 6, 10, 11, 13
    // y 14, todo síncopa. La primera versión hacía bajar la mano en 0 y 8, o sea NUNCA: salían
    // 82 de 82 golpes hacia arriba y con la misma articulación, sin gesto ninguno. La batida
    // real alterna entre los golpes que sí existen: los que caen en el "&" de negra (pares) la
    // mano baja, y los de después (impares) los sueltan los dedos hacia arriba.
    const mod = ((Number(step) || 0) % 16 + 16) % 16;
    const esGolpeDePulgar = mod % 2 === 0;
    return {
      directionDown: esGolpeDePulgar,
      spreadSec: (esGolpeDePulgar ? 0.007 : 0.011) * riff.spreadMul * spreadMulTune,
      gateMul: 0.96 * riff.gateMul * gateMulTune,
      articulation: esGolpeDePulgar ? "normal" : "expressive",
    };
  }

  // HARDROCK y GRUNGE: vecinos directos de rock y metal, y los únicos de la familia sin
  // palm-mute — la mano derecha apagando contra el puente ES el sonido de esta música.
  // hardrock va entre rock y metal (spread más corto, acento en el pulso); grunge es
  // deliberadamente más suelto y sucio: spread ancho, gate largo y apagado solo en la mitad
  // de los pasos, que es lo que le da ese aire desmadejado.
  function apagadoDeRock(genero, step, sectionKey, riff, spreadMulTune, gateMulTune) {
    if (genero !== "hardrock" && genero !== "grunge") return null;
    const isDrop = sectionKey === "drop";
    const esGrunge = genero === "grunge";
    const mod = ((Number(step) || 0) % 16 + 16) % 16;
    return {
      directionDown: step % 2 === 0,
      spreadSec: (esGrunge ? 0.0086 : 0.0066) * riff.spreadMul * spreadMulTune,
      gateMul: ((esGrunge ? 0.82 : 0.72) * (isDrop ? 0.94 : 1)) * riff.gateMul * gateMulTune,
      // MEDIDO: estos dos golpean casi todo en 0 y en 8 (en hardrock, 148 de 197 golpes), así
      // que acentuar cada negra (step % 4 === 0) dejaba el 70-80 % en 'accent' y el palm-mute
      // —que es LO que suena a esta música— casi no llegaba a sonar. El acento va donde pega
      // de verdad: la cabeza del compás, y el 8 solo en el drop. (Probé acentuar también el 8
      // en grunge "porque su pulso es más plano" y volvía a dejar el 61 % en acento: grunge
      // golpea 98 veces en 0 y 68 en 8, así que acentuar los dos es acentuarlo casi todo.)
      articulation: mod === 0 || (isDrop && mod === 8)
        ? "accent"
        : (esGrunge && mod % 2 !== 0 ? "normal" : "palm-mute"),
    };
  }

  // SHUFFLE DE BLUES. MEDIDO: golpea en corcheas regulares (0,2,4,6,8,10,12,14), que es el
  // vaivén de toda la vida — la mano baja en una y sube en la siguiente. Como los golpes caen
  // en pasos PARES, la alternancia no puede salir de step % 2 (daría siempre lo mismo): se
  // cuenta la corchea, no el paso. Acento en 1 y 3, que es donde pisa el shuffle.
  function shuffleDeBlues(genero, step, riff, spreadMulTune, gateMulTune) {
    if (genero !== "blues") return null;
    const mod = ((Number(step) || 0) % 16 + 16) % 16;
    const corchea = Math.floor(mod / 2);
    return {
      directionDown: corchea % 2 === 0,
      spreadSec: 0.0078 * riff.spreadMul * spreadMulTune,
      gateMul: 0.7 * riff.gateMul * gateMulTune,
      articulation: mod === 0 || mod === 8 ? "accent" : "normal",
    };
  }

  // COMPING DE JAZZ. MEDIDO: disperso, con el peso en 0 y 8 y golpes sueltos por todo el
  // compás. El comping no rasguea: son acordes CORTOS y secos (la mano de la guitarra de big band),
  // sin acento marcado —el que empuja es el contrabajo— y con la mano subiendo en las
  // síncopas. Gate corto (0,58) es lo que lo separa de una guitarra que acompaña tocando
  // acordes largos, que es como sonaba al caer al default.
  function compingDeJazz(genero, step, riff, spreadMulTune, gateMulTune) {
    if (genero !== "jazz") return null;
    const mod = ((Number(step) || 0) % 16 + 16) % 16;
    const enPulso = mod % 4 === 0;
    return {
      directionDown: enPulso,
      spreadSec: 0.0062 * riff.spreadMul * spreadMulTune,
      gateMul: 0.58 * riff.gateMul * gateMulTune,
      articulation: "normal",
    };
  }

  // GUAJEO DE SALSA / LATIN. MEDIDO: golpean en 0, 6 y 10 — o sea la síncopa cubana, no el
  // pulso. Lo que manda ahí es la CONTRA: el acento va en 6 y 10 y el 0 se toca plano, justo
  // al revés que una guitarra de banda. Rasgueo seco y corto, que el guajeo es percusivo.
  function guajeoDeSalsa(genero, step, riff, spreadMulTune, gateMulTune) {
    if (genero !== "salsa" && genero !== "latin") return null;
    const mod = ((Number(step) || 0) % 16 + 16) % 16;
    const enSincopa = mod === 6 || mod === 10 || mod === 14;
    return {
      directionDown: !enSincopa,
      spreadSec: 0.0058 * riff.spreadMul * spreadMulTune,
      gateMul: 0.6 * riff.gateMul * gateMulTune,
      articulation: enSincopa ? "accent" : "normal",
    };
  }

  // SKANK DE RAGGAMUFFIN. MEDIDO: no toca NUNCA en 0 (cae en 1,2,4,6,10,14) — es contratiempo
  // puro, exactamente el mismo gesto que reggae y ska, que ya tienen perfil desde el principio.
  // Caía al default y se rasgueaba como una guitarra de banda: hacia abajo y con acordes
  // largos, que es lo contrario del skank.
  function skankDeRagga(genero, step, sectionKey, riff, spreadMulTune, gateMulTune) {
    if (genero !== "raggamuffin") return null;
    const isBreak = sectionKey === "break";
    return {
      directionDown: step % 2 !== 0,
      spreadSec: 0.0086 * riff.spreadMul * spreadMulTune,
      gateMul: (isBreak ? 0.82 : 0.72) * riff.gateMul * gateMulTune,
      articulation: isBreak ? "normal" : "skank",
    };
  }

  window.PerfilesDeRasgueo = {
    chankDeFunk, batidaDeBossa, apagadoDeRock,
    shuffleDeBlues, compingDeJazz, guajeoDeSalsa, skankDeRagga,
  };
})();
