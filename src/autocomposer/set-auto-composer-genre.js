/**
 * SETTER CANÓNICO DEL GÉNERO DEL AUTODJ (auditoría 2026-07-08)
 * ============================================================================
 * El género vive en un TRÍO con arbitraje (autoComposerGenre + LockedGenre +
 * GenreManualLock, más PendingGenre para cambios encolados a frontera) y el
 * commit real pending→actual lo hace run-bar. Había ~15 archivos escribiendo
 * el trío a mano, cada uno con su variante del idioma → desincronizaciones de
 * la clase genre-rotation-race ("no suena X"=lock en otro género).
 *
 * Este setter captura los TRES intentos legítimos:
 *   setAutoComposerGenre(g)                        → elección MANUAL del usuario:
 *       fija género+lock (con "mixed"/"auto" = sin lock, rotación libre),
 *       limpia pending. `apply:'smooth'|'immediate'` aplica timbres/config ya.
 *   setAutoComposerGenre(g, {mode:'queued'})       → encolar para la FRONTERA
 *       (transición DJ suave): no toca el actual; sella el encolado como manual
 *       (autoComposerPendingGenreManual) para el tope de espera de run-bar.
 *   setAutoComposerGenre(g, {mode:'system', lock, pending}) → restauración de
 *       estado (snapshots/presets): escribe lo que venga, sin magia.
 *
 * El guardián check:writers vigila que nadie más escriba el trío a pelo.
 */
(function () {
  "use strict";

  // VIRTUALES DE BANDERA: el tronco que ven los ~500 lookups y la bandera de modo que les da su cara.
  //   · TALLER 🏭 (2026-11-05, el usuario: «como sueño de ingravidez»): sobre industrial. El pool de caras
  //     (poolDeCarasDelGeneroVivo) le da su cara propia y el taller de máquinas (taller-de-industrial.js) suena siempre.
  //   · ASIA 🏯 (2026-11-09): sobre world. · DUB 🎚 (2026-12-14): sobre reggae; la mesa la toca tecnico-de-dub.js.
  // Como sueño y órbita, aquí la bandera solo se ENCIENDE: el select ya reescribe 'taller' → 'industrial' antes de
  // llamar, y apagarla al ver 'industrial' la borraba en el acto («sale el género pero no se selecciona», 11-05). La
  // apaga la UI al elegir otra cosa.
  const VIRTUALES_DE_BANDERA = Object.freeze({
    taller: { tronco: "industrial", bandera: "autoComposerTallerMode" },
    asia: { tronco: "world", bandera: "autoComposerAsiaMode" },
    dub: { tronco: "reggae", bandera: "autoComposerDubMode" },
  });
  function encenderVirtualDeBandera(genero) {
    const virtual = Object.prototype.hasOwnProperty.call(VIRTUALES_DE_BANDERA, genero) ? VIRTUALES_DE_BANDERA[genero] : null;
    if (!virtual) return genero;
    state[virtual.bandera] = true;
    return virtual.tronco;
  }

  function setAutoComposerGenre(genreKey, opciones = {}) {
    const state = window.state;
    if (!state) return null;
    let genero = String(genreKey || "mixed");
    // NORMALIZACIÓN celta→celtic (2026-08-11). El id interno del género es "celtic" (es lo
    // que ponen los <option> de la UI y lo que llevan las ~30 tablas del motor). Pero
    // "celta" circula como sinónimo en sondas headless, memoria y conversación — y al
    // fijarlo directo aquí, el motor lo trataba como un género DESCONOCIDO: sin recetas,
    // sin arco, sin paleta de leads… un fantasma que rendía como BASE-REPETIDA. Costó una
    // tarde entera de "arreglos" a un género que en producción estaba sano. El setter es
    // la autoridad (mismo patrón que sueño/órbita): cualquier ruta que entre con "celta"
    // sale como "celtic" y las dos grafías son EL MISMO género en todas partes.
    if (genero === "celta") genero = "celtic";
    // + dnb→drumandbass (2026-09-17, censo de fallos silenciosos): "dnb" tenía patrón de batería
    // propio en pattern-configs ("alias directo… si llega desde una receta, prompt o control
    // externo") pero NADA más — sin mapa de instrumentos ni caras: bajo `sub`, lead `lead`, pad
    // `pad`, todas las pistas con el genérico que sale del nombre de pista. Mismo fantasma que celta.
    if (genero === "dnb") genero = "drumandbass";
    const modo = String(opciones.mode || "manual");
    // FUSIÓN, GÉNERO VIRTUAL DE TRONCO VARIABLE (2026-10-19): `fusion` se reescribe a la base real del
    // cruce (director-de-fusion.js); cualquier otra elección manual retira al director.
    if (window.DirectorDeFusion) genero = window.DirectorDeFusion.resolverGenero(genero, modo);
    // JAM SESSION (2026-11-09): una elección a mano que no sea su propio relevo la para. Y `jam` (el selector, 11-19)
    // se reescribe, como fusión, al músico que abre (jam-session.js).
    if (window.JamSession) genero = window.JamSession.resolverGenero(genero, modo);

    // GÉNEROS VIRTUALES (sueño 😴 / órbita 🛰): heredan TODA la maquinaria de
    // ingravidez vía reescritura + flag de modo. La reescritura vivía SOLO en el
    // handler del select Pro (autodj-setups) → cualquier ruta que entrara por el
    // setter directamente (presets, automatizaciones, sondas headless) dejaba
    // state.autoComposerGenre='sueno' = género DESCONOCIDO para los ~500 lookups
    // (medido: la respiración lo trataba como electrónico genérico y hundía el
    // lead a 0.03 en la intro — "desaparecen las melodías"). El setter canónico
    // es la autoridad del trío: la reescritura vive aquí también. Los flags solo
    // se ENCIENDEN (apagarlos al elegir otro género sigue siendo cosa de la UI,
    // que distingue la intención del usuario de una escritura de sistema).
    // Al pedir cualquier género que no sea órbita, el kit de órbita se vuelve a decidir la
    // próxima vez que entre al modo (applyOrbitaDrums lo reaplica una vez por entrada).
    if (genero !== "orbita") state.__orbitaKitAplicado = null;
    if (genero === "sueno") {
      genero = "ingravidez";
      state.autoComposerSuenoMode = true;
      state.autoComposerOrbitaMode = false;
    } else if (genero === "orbita") {
      genero = "ingravidez";
      state.autoComposerOrbitaMode = true;
      state.autoComposerSuenoMode = false;
    } else if (genero === "palimpsesto-hard") {
      // PALIMPSESTO HARD 🪓 (2026-08-07, "¿no está para seleccionarlo?"): el lado
      // visceral vivía solo como sorteo de recetas (raspado/sobrescritura) — ahora es
      // seleccionable con el MISMO patrón que sueño/órbita: reescritura + flag. El
      // sorteo de recetas (pickSongRecipe) rota solo las dos duras con el flag puesto.
      genero = "palimpsesto";
      state.autoComposerPalimpsestoDuro = true;
    } else if (genero === "palimpsesto") {
      // Elegir el palimpsesto normal APAGA el modo duro (intención clara del usuario).
      state.autoComposerPalimpsestoDuro = false;
    }
    genero = encenderVirtualDeBandera(genero);

    if (modo === "queued") {
      state.autoComposerPendingGenre = genero;
      if (opciones.manualSeal !== false) {
        state.autoComposerPendingGenreManual = true;
        // Sello de ciclo del encolado manual: run-bar lo usa para el TOPE de espera.
        state.autoComposerPendingGenreQueuedCycle = Number(state.autoComposerCycleCounter) || 0;
      }
      // lockTarget: la mezcla DJ deja el LOCK apuntando al género DESTINO mientras
      // el actual sigue sonando hasta la frontera (mixed/auto no ponen lock).
      if (opciones.lockTarget) {
        const destinoSinLock = genero === "mixed" || genero === "auto";
        state.autoComposerGenreManualLock = !destinoSinLock;
        state.autoComposerLockedGenre = destinoSinLock ? null : genero;
      }
      return genero;
    }

    if (modo === "system") {
      state.autoComposerGenre = genero;
      if ("lock" in opciones) {
        state.autoComposerGenreManualLock = Boolean(opciones.lock);
        state.autoComposerLockedGenre = opciones.lock ? genero : null;
      }
      if ("pending" in opciones) state.autoComposerPendingGenre = opciones.pending;
      if (opciones.apply && typeof window.applyAutoComposerGenreImmediate === "function") {
        try {
          window.applyAutoComposerGenreImmediate(genero, { smoothTransition: opciones.apply === "smooth" });
        } catch (_e) { window.RedDeFallos?.avisar(_e, "no romper la restauración"); }
      }
      return genero;
    }

    // modo 'manual' (el idioma que repetían los callers, unificado):
    const sinLock = genero === "mixed" || genero === "auto";
    // CANCIÓN NUEVA AL CAMBIAR DE GÉNERO A MANO (2026-09-08, informe del panel del usuario:
    // "trozos de canciones pegadas unas encima de otras"). La frontera de canción de run-bar
    // —la que replanta el reloj macro, el plan y el arco intro→outro— se dispara cuando
    // autoComposerBarsSinceGenreChange vuelve a cero, y ese cero solo lo escribía la rotación
    // AUTOMÁTICA (variation-system.maybeQueueGenreTransition). Con el botón de género el
    // contador seguía, el reloj macro también, y la canción nueva heredaba la fase de la vieja:
    // medido en el registro, acid arrancó en BREAK (compás 21 del ciclo anterior) y la
    // siguiente en el compás 40. Aquí, si el género cambia de verdad, se planta el cero y la
    // canción nueva nace en intro con su propio reloj.
    const generoAnterior = String(state.autoComposerGenre || "");
    if (generoAnterior && generoAnterior !== genero) {
      state.autoComposerBarsSinceGenreChange = 0;
    }
    state.autoComposerGenre = genero;
    state.autoComposerGenreManualLock = !sinLock;
    state.autoComposerLockedGenre = sinLock ? null : genero;
    state.autoComposerPendingGenre = null;

    if (opciones.apply && typeof window.applyAutoComposerGenreImmediate === "function") {
      try {
        window.applyAutoComposerGenreImmediate(genero, {
          smoothTransition: opciones.apply === "smooth",
        });
      } catch (_e) { window.RedDeFallos?.avisar(_e, "la aplicación de timbres no debe romper el set"); }
    }
    return genero;
  }

  window.setAutoComposerGenre = setAutoComposerGenre;

  // EL SEGUNDO GÉNERO DE UNA MEZCLA, TAMBIÉN VIRTUAL (2026-11-05, el usuario: «mira lo de las mezclas a fondo»).
  // Los selectores de mezcla se pueblan de la lista canónica, que trae taller, sueño, órbita y palimpsesto duro,
  // y cada ruta escribía `autoComposerSecondaryGenre` con el nombre crudo. MEDIDO en vivo, techno + taller al 35 %:
  // el alma «taller» sin bancos, sin kit, sin tempo y sin una sola máquina — un género que no existe para las ~20
  // tablas que leen el secundario. Y al revés, el relevo (pasar del centro y volver) devolvía industrial a secas:
  // el viejo primario pasaba a alma con su nombre de tronco y el modo Taller se perdía por el camino.
  // Un solo dueño: el estado guarda el TRONCO (lo que miran las tablas) y aparte `autoComposerSecondaryVirtual`
  // (lo que eligió el oyente), para que el relevo, los selectores y el taller sepan que el alma es la nave.
  const TRONCO_DEL_VIRTUAL = Object.freeze({ taller: "industrial", dub: "reggae", sueno: "ingravidez", orbita: "ingravidez", "palimpsesto-hard": "palimpsesto" });

  function fijarSegundoGenero(estado, generoPedido) {
    const destino = estado || window.state;
    if (!destino) return "none";
    const pedido = String(generoPedido || "none");
    const clave = pedido.toLowerCase();
    const virtual = Object.prototype.hasOwnProperty.call(TRONCO_DEL_VIRTUAL, clave) ? clave : null;
    destino.autoComposerSecondaryGenre = virtual ? TRONCO_DEL_VIRTUAL[virtual] : pedido;
    destino.autoComposerSecondaryVirtual = virtual;
    return destino.autoComposerSecondaryGenre;
  }

  /** El alma con el nombre que eligió el oyente. Si otra ruta reescribió el secundario sin pasar por aquí, la marca
   *  virtual ya no casa con su tronco y se ignora: mejor el nombre crudo que un taller que no suena. */
  function segundoGeneroALaVista(estado) {
    const origen = estado || window.state || {};
    const secundario = String(origen.autoComposerSecondaryGenre || "none");
    const virtual = origen.autoComposerSecondaryVirtual;
    return (virtual && TRONCO_DEL_VIRTUAL[virtual] === secundario) ? virtual : secundario;
  }

  /** El PRIMARIO con su nombre virtual (su tronco + la bandera de modo), para cuando pasa a ser el alma (relevo,
   *  crossfade): sin esto el viejo primario Taller se iba al alma como industrial y volvía sin la nave. Solo los
   *  virtuales de bandera; la fusión tiene su propio dueño (director-de-fusion.js) y su base es un género real. */
  function primarioConSuNombre(estado) {
    const origen = estado || window.state || {};
    const primario = String(origen.autoComposerGenre || "");
    if (primario === "industrial" && origen.autoComposerTallerMode === true) return "taller";
    if (primario === "world" && origen.autoComposerAsiaMode === true) return "asia";
    if (primario === "reggae" && origen.autoComposerDubMode === true) return "dub";
    if (primario === "ingravidez" && origen.autoComposerSuenoMode === true) return "sueno";
    if (primario === "ingravidez" && origen.autoComposerOrbitaMode === true) return "orbita";
    if (primario === "palimpsesto" && origen.autoComposerPalimpsestoDuro === true) return "palimpsesto-hard";
    return primario;
  }

  window.SegundoGenero = Object.freeze({ fijar: fijarSegundoGenero, aLaVista: segundoGeneroALaVista, primarioConSuNombre });
})();
