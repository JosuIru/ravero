/**
 * EL PASO DEL SOLISTA — las notas que hacen que una melodía camine en vez de saltar.
 * ============================================================================
 * MEDIDO (2026-09-09, sobre los snapshots de 63 géneros):
 *
 *   · el 76 % de las notas del solista son NOTA DEL ACORDE (raíz, 3ª, 5ª, 7ª).
 *     Una melodía cantable ronda el 50-65 %; el resto es tejido conjuntivo.
 *   · el 48 % de los intervalos son saltos de 4ª o más, y solo el 18 % son grados
 *     conjuntos. En una melodía cantada la proporción es la contraria.
 *   · y esos saltos NO vienen del cambio de acorde: dentro del mismo compás, con el
 *     acorde quieto, siguen siendo el 41 %.
 *
 * La melodía no está desafinada: está SOBRE-afinada. Si tres de cada cuatro notas son del
 * acorde, moverse entre ellas es saltar por definición —de la raíz a la tercera hay un
 * salto, de la tercera a la quinta otro— porque no hay escalones intermedios donde pisar.
 * Es armónicamente impecable y por eso suena arpegiada. Y explica que 25 parejas de géneros
 * salgan gemelas en la huella MELÓDICA y en nada más: un arpegio de menor es idéntico en
 * synthwave, en reggae y en edm; lo que distingue una melodía de otra no es el acorde que
 * dibuja, sino cómo lo recorre.
 *
 * LA REGLA YA ESTABA ESCRITA, para otra pista. fuerte-es-acorde.js la enuncia para el
 * acompañamiento y el bajo: «en los tiempos fuertes toca NOTA DEL ACORDE, siempre; las notas
 * de paso van en los débiles y son de la escala». La primera mitad la cumple el solista de
 * sobra. La segunda no la cumple nadie, porque nadie se la aplicó nunca a él.
 *
 * QUÉ HACE. Cuando dos notas seguidas del solista están separadas por un salto y la primera
 * dura lo suficiente, le quita UN paso y mete ahí la nota de la escala que queda entre las
 * dos. El salto se convierte en camino.
 *
 * INVARIANTE, heredado de apoyo-y-paso.js y por la misma razón: la SUMA DE DURACIONES NO
 * CAMBIA. La nota de paso no se añade encima, se talla de la nota anterior (−1 paso a ella,
 * +1 a ella misma). Si la suma creciera, los compases siguientes del clip se adelantarían;
 * esa deriva ya mordió una vez al relleno de symbolic-composer.
 *
 * DÓNDE NO:
 *   · Tiempos fuertes (pasos 0 y 8): ahí el solista debe estar en el acorde, que es la mitad
 *     de la regla que sí se cumple y no se toca.
 *   · Vientos: wind-phrasing.js ya gobierna su frase —sostiene el cierre y retira lo que el
 *     soplador no llega a tocar— y meterle notas sería la tercera vez en un día que dos
 *     módulos se pelean por la misma línea.
 *   · Los modales y microtonales (arabic, indian, flamenco, maqam): su ornamentación es su
 *     idioma y la escriben sus propios idioms.
 *   · Más de dos por compás (TOPE_POR_COMPAS): rellenar todos los saltos convierte la
 *     melodía en una escala, que es el defecto contrario y suena igual de mecánico. El salto
 *     que sobrevive es el que dice algo.
 *
 * Knob: window.PASO_DEL_SOLISTA = false · PASO_DEL_SOLISTA_TOPE (def 2 por compás).
 * Diagnóstico: window.PasoDelSolista.estado().
 */
(function () {
  'use strict';

  const SALTO_MINIMO = 4;        // 3ª mayor: por debajo de esto ya casi es un paso
  // El mismo umbral de frontera de frase que usan cierre-de-frase.js y la vara
  // (scripts/eval/frases-y-forma.js): ¼ de compás de silencio ya separa dos frases.
  const HUECO_DE_FRASE = 4;
  const TOPE_POR_COMPAS = 2;
  const GENEROS_EXENTOS = /^(arabic|indian|flamenco|maqam|oriental|turkish|medieval|nativeamerican)/;

  const stats = { saltos: 0, pasos: 0, vueltas: 0, porGenero: {} };

  function generoActual() {
    return String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
  }

  function esSolista(pista, notas) {
    return (typeof window.isAutoDjSoloTrackId === 'function')
      ? Boolean(window.isAutoDjSoloTrackId(pista, notas))
      : /^(lead|melody|guitar_lead|instrument)$/.test(pista);
  }

  /** Clases de la escala VIVA de la canción (la que suena, no la del perfil). */
  function clasesDeLaEscala() {
    let grados = null;
    if (typeof window.gradosDeEscalaViva === 'function') {
      grados = window.gradosDeEscalaViva('paso-del-solista');
    }
    if (!Array.isArray(grados) || grados.length < 5) {
      grados = (typeof window.buildAutoComposerScaleSteps === 'function')
        ? window.buildAutoComposerScaleSteps(window.state && window.state.autoComposerScale)
        : null;
    }
    if (!Array.isArray(grados) || grados.length < 5) return null;
    return new Set(grados.map((x) => ((Number(x) % 12) + 12) % 12));
  }

  /**
   * La nota de la escala que queda ENTRE origen y destino, la más cercana al punto medio.
   * Null si el hueco no tiene ninguna (un salto entre notas contiguas de la escala no
   * necesita puente, y forzarlo metería una nota de fuera).
   */
  function notaDePaso(origen, destino, clases, tonicaPc) {
    const bajo = Math.min(origen, destino);
    const alto = Math.max(origen, destino);
    const medio = (origen + destino) / 2;
    let mejor = null;
    let mejorDistancia = Infinity;
    for (let nota = bajo + 1; nota < alto; nota += 1) {
      const clase = (((nota - tonicaPc) % 12) + 12) % 12;
      if (!clases.has(clase)) continue;
      const distancia = Math.abs(nota - medio);
      if (distancia < mejorDistancia) { mejorDistancia = distancia; mejor = nota; }
    }
    return mejor;
  }

  /**
   * ¿El salto ES el idioma de esta música? (2026-09-09, a la tercera)
   *
   * Un arpegio de trance o un riff de edm también saltan —trance 78 % de saltos con 11 % de
   * grados conjuntos, edm 71 % con 2 %— pero ahí rellenar el salto lo convierte en una escala
   * y le quita el género. Hacía falta distinguirlos, y lo intenté TRES VECES por la propiedad
   * elegante —"el arpegio repite su dibujo"— con tres fracasos medidos: dentro del clip (el
   * detector quedó apagado: los clips traen 2-16 notas y exigía 10), y contra el clip hermano,
   * en dos variantes. La razón de fondo es que el motor VARÍA cada compás, así que el dibujo
   * no vuelve literal y "ostinato" no es una propiedad que se pueda leer de las notas. Medido:
   * con las tres versiones, edm seguía recibiendo 30 notas de paso y empeorando de 65 % a 77 %
   * de saltos.
   *
   * Así que se usa la clasificación que el motor YA tiene y que está razonada desde hace
   * tiempo: las familias de colchon-por-excepcion. En 'club' y 'trance' la voz principal es un
   * arpegio o un riff sintético por diseño del género, no una melodía cantada. No es una lista
   * negra nueva: es la misma partición que gobierna el colchón, y si algún día cambia, esto la
   * sigue. Synthwave —41 % de grados conjuntos, la línea más cantable del catálogo— no está en
   * esas dos familias, así que sigue entrando, que era justo lo que una lista de "electrónicos"
   * habría estropeado.
   */
  // LA CARA QUE SOSTIENE (2026-11-08, orquestal adagio con `fraseo: 'sostenido'`): su carta pide notas de 8 pasos o más.
  // La nota de paso se talla de la nota larga anterior y una blanca quedaba en 7 + 1: el adagio volvía a la carrera.
  // Ahí el salto lento entre dos notas tenidas es la expresión, como en los idiomas modales de GENEROS_EXENTOS.
  function laCaraSostiene() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return !!(receta && receta.fraseo === 'sostenido');
  }

  // LA CARA CUYO SOLISTA CANTA (2026-11-12, revisión de fusión: «solista saltarín», 24-37 % de paso con la voz de
  // formantes y la trompeta). Fusión está en la familia 'trance' (su arpegio, su 303, su hoover saltan por idioma), pero
  // las caras de voz y la de metales cantan: `solistaQueCanta: true` las devuelve al camino.
  function laCaraCanta() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return !!(receta && receta.solistaQueCanta === true);
  }

  function elSaltoEsElIdioma(genero) {
    if (laCaraCanta()) return false;
    const familia = (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.familiaDe === 'function')
      ? window.ColchonPorExcepcion.familiaDe(genero)
      : null;
    return familia === 'club' || familia === 'trance';
  }

  function caminar(midiClip, golpesMaximos = 99) {
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return 0;
    const clases = clasesDeLaEscala();
    if (!clases) return 0;
    const tonicaPc = ((Math.round(window.KeyModulation.tonicaViva(0)) % 12) + 12) % 12;   // la que suena, con el lift del medley
    const tope = Number.isFinite(Number(window.PASO_DEL_SOLISTA_TOPE))
      ? Math.max(0, Number(window.PASO_DEL_SOLISTA_TOPE)) : TOPE_POR_COMPAS;
    if (tope <= 0) return 0;

    const notas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.startStep)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));

    const puestasPorCompas = {};
    const ataquesPorCompas = {};
    const compasDelPaso = (paso) => Math.floor(paso / (window.STEPS || 16));   // el mismo para los ataques y las notas de paso
    for (const paso of new Set(notas.map((n) => Math.round(Number(n.startStep) || 0)))) ataquesPorCompas[compasDelPaso(paso)] = (ataquesPorCompas[compasDelPaso(paso)] || 0) + 1;
    const nuevas = [];
    for (let i = 0; i < notas.length - 1; i += 1) {
      const origen = notas[i];
      const destino = notas[i + 1];
      const alturaOrigen = Math.round(Number(origen.pitch !== undefined ? origen.pitch : origen.midi));
      const alturaDestino = Math.round(Number(destino.pitch !== undefined ? destino.pitch : destino.midi));
      if (!Number.isFinite(alturaOrigen) || !Number.isFinite(alturaDestino)) continue;
      if (Math.abs(alturaDestino - alturaOrigen) < SALTO_MINIMO) continue;

      const inicioOrigen = Math.round(Number(origen.startStep) || 0);
      const duracionOrigen = Math.round(Number(origen.durationSteps) || 1);
      const inicioDestino = Math.round(Number(destino.startStep) || 0);
      // La nota de paso se talla del final de la anterior: hace falta que dure ≥2 y que
      // termine justo donde empieza la siguiente (si hay silencio en medio, el salto ya
      // está articulado por el aire y no hay nada que unir).
      // DOS FORMAS DE HACER SITIO (la segunda, 2026-09-09, tras medir el techo de la
      // primera): entre la mitad y el 80 % de los saltos se perdían porque las dos notas NO
      // están pegadas —bossanova: 40 saltos y solo 7 aprovechables—. Si hay silencio en
      // medio, la nota de paso cabe ahí sin tocarle la duración a nadie, y el invariante
      // sigue intacto: lo que produce deriva es DESPLAZAR notas, no ocupar un hueco.
      //
      // Pero solo huecos CORTOS. Un silencio de cuatro pasos o más es la respiración que
      // separa dos frases —la misma que cierre-de-frase.js protege—, y rellenarla sería
      // deshacer con una mano lo que se hace con la otra: dejaría de haber dos frases.
      const hueco = inicioDestino - (inicioOrigen + duracionOrigen);
      const cabeEnElSilencio = hueco >= 1 && hueco < HUECO_DE_FRASE;
      const seTallaDeLaAnterior = hueco === 0 && duracionOrigen >= 2;
      if (!cabeEnElSilencio && !seTallaDeLaAnterior) continue;

      const pasoDeLaNota = inicioDestino - 1;
      if (pasoDeLaNota % 8 === 0) continue;            // 0 y 8: tiempo fuerte, no se toca
      const compas = compasDelPaso(pasoDeLaNota);
      if ((puestasPorCompas[compas] || 0) >= tope) continue;
      if ((ataquesPorCompas[compas] || 0) + (puestasPorCompas[compas] || 0) >= golpesMaximos) continue;

      stats.saltos += 1;
      const altura = notaDePaso(alturaOrigen, alturaDestino, clases, tonicaPc);
      if (altura === null) continue;

      // Solo se recorta la anterior cuando la nota de paso se talla de ella; si va en un
      // silencio, nadie pierde tiempo (y la suma tampoco cambia para las notas que ya había).
      if (seTallaDeLaAnterior) origen.durationSteps = duracionOrigen - 1;
      const velocidadOrigen = Number(origen.velocity) || 90;
      const nota = (typeof window.createMidiNote === 'function')
        ? window.createMidiNote(altura, pasoDeLaNota, 1, Math.max(1, Math.round(velocidadOrigen * 0.72)))
        : { pitch: altura, startStep: pasoDeLaNota, durationSteps: 1, velocity: Math.max(1, Math.round(velocidadOrigen * 0.72)), selected: false };
      nota.__pasoDelSolista = true;
      nuevas.push(nota);
      puestasPorCompas[compas] = (puestasPorCompas[compas] || 0) + 1;
    }

    if (!nuevas.length) return 0;
    const genero = generoActual();
    stats.pasos += nuevas.length;
    stats.porGenero[genero] = (stats.porGenero[genero] || 0) + nuevas.length;
    midiClip.notes = midiClip.notes.concat(nuevas)
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    midiClip.__pasoDelSolista = true;
    return nuevas.length;
  }

  // LA VUELTA POR GRADO (2026-11-03, PLAN-DIEZ F3.5). Rellenar no basta: el relleno solo cabe donde la nota anterior dura
  // dos pasos o hay un silencio corto, y los saltos que quedan siguen saltando. La otra mitad de la regla que comparten los
  // corpus de melodía tonal (y que el lector `melodia` mide como «saltos compensados») es lo que pasa DESPUÉS del salto:
  // un salto de 4ª o más abre un hueco que el oído espera ver llenado, así que la línea gira y vuelve por grado. Si la nota
  // que sigue al salto sigue subiendo (o bajando), o vuelve saltando, pasa al grado de la escala vecino de la cumbre del
  // salto, en sentido contrario. Solo cambia la ALTURA: ni ritmo ni duración, el invariante de la suma no se toca. No en
  // los tiempos fuertes (ahí manda el acorde), ni si girar deja un salto nuevo hacia la nota siguiente.
  // VA AL FINAL DE LA CADENA, NO CON EL RELLENO (medido el mismo día): dentro de `caminar` giraba 341 notas por canción de
  // rock y la línea grabada no se movía (paso 50,3 → 50,9 %): VozQueCanta, EstribilloSube, LaAjenaResuelve y el contorno
  // emocional reescriben alturas después. Se engancha en el embudo justo antes de RegistroNegociado, el último escritor
  // declarado (que solo mueve octavas del acompañamiento y no deshace el giro).
  const SALTO_QUE_PIDE_VUELTA = 5;
  function gradoVecino(desde, sentido, clases, tonicaPc) {
    for (let nota = desde + sentido; Math.abs(nota - desde) <= 2; nota += sentido) {
      if (clases.has((((nota - tonicaPc) % 12) + 12) % 12)) return nota;
    }
    return null;
  }
  function volverPorGrado(notas, clases, tonicaPc, tope) {
    const linea = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const altura = (nota) => Math.round(Number(nota.pitch !== undefined ? nota.pitch : nota.midi));
    const vueltasPorCompas = {};
    let vueltas = 0;
    for (let i = 1; i < linea.length - 1; i += 1) {
      const salto = altura(linea[i]) - altura(linea[i - 1]);
      if (!Number.isFinite(salto) || Math.abs(salto) < SALTO_QUE_PIDE_VUELTA) continue;
      const siguiente = linea[i + 1];
      const movimiento = altura(siguiente) - altura(linea[i]);
      const yaVuelve = Math.sign(movimiento) === -Math.sign(salto) && Math.abs(movimiento) <= 2;
      if (yaVuelve || movimiento === 0) continue;
      const inicio = Math.round(Number(siguiente.startStep) || 0);
      // SOLO EN LAS PARTES DÉBILES (2026-11-03 noche, el usuario: «desafinan», «banjo desafinado»). Saltaba solo el 1
      // y el 3; en el 2 y el 4 giraba la nota a un grado de la ESCALA que no tiene por qué ser del acorde, y ahí
      // nadie la resuelve (lector roce: 17 % de notas fuertes ajenas sin resolver en blues; apoyo 70 → 59 %). La
      // regla de la casa es la de fuerte-es-acorde: en los tiempos, nota del acorde; el paso va en los débiles.
      if (inicio % 4 === 0) continue;
      const compas = Math.floor(inicio / 16);
      if ((vueltasPorCompas[compas] || 0) >= tope) continue;
      const vuelta = gradoVecino(altura(linea[i]), -Math.sign(salto), clases, tonicaPc);
      if (vuelta === null) continue;
      // Si girar aquí deja a la nota siguiente más lejos y a un salto, el problema solo se ha movido un sitio.
      const tercera = linea[i + 2];
      if (tercera && Math.abs(altura(tercera) - vuelta) >= SALTO_QUE_PIDE_VUELTA
          && Math.abs(altura(tercera) - vuelta) > Math.abs(altura(tercera) - altura(siguiente))) continue;
      if (siguiente.pitch !== undefined) siguiente.pitch = vuelta; else siguiente.midi = vuelta;
      siguiente.__vueltaPorGrado = true;
      vueltasPorCompas[compas] = (vueltasPorCompas[compas] || 0) + 1;
      vueltas += 1;
    }
    return vueltas;
  }

  function esPolifonico(notas) {
    if (!Array.isArray(notas) || notas.length < 4) return false;
    const porAtaque = new Map();
    for (const nota of notas) {
      const inicio = Math.round(Number(nota && nota.startStep));
      if (!Number.isFinite(inicio)) continue;
      porAtaque.set(inicio, (porAtaque.get(inicio) || 0) + 1);
    }
    if (!porAtaque.size) return false;
    let acordes = 0;
    for (const cuantas of porAtaque.values()) if (cuantas > 1) acordes += 1;
    return acordes >= porAtaque.size * 0.25;
  }
  function caminarSiEsSolista(clip) {
    if (window.PASO_DEL_SOLISTA === false || !clip) return 0;
    if (GENEROS_EXENTOS.test(generoActual())) return 0;
    if (elSaltoEsElIdioma(generoActual()) || laCaraSostiene()) return 0;
    const pista = String(clip.trackId || '').toLowerCase();
    // El solista de viento de clásica y orquestal (trompeta en épico, travesera en pastoral) es un cantante de línea, no
    // un soplador de frase corta: sin esto se quedaba con los saltos que el violín sí rellena (47-50 % de paso frente a 52-56).
    if (typeof window.esPistaDeVientoQueRespira === 'function' && !window.OrchestralMelodyGenerator?.cantaPorGrados?.(generoActual())
        && window.esPistaDeVientoQueRespira(clip.trackId, generoActual())) return 0;
    const midiClip = (window.midiClips && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !esSolista(pista, midiClip.notes)) return 0;
    // UN ACORDE NO CAMINA (2026-10-27, espiado en celtic): CeltaStrum escribe díadas en `instrument` y el predicado de
    // solista mira la pista y el registro, no la textura; aquí se tallaban notas de paso entre la voz aguda de un acorde
    // y la grave del siguiente (154 por canción). Si una cuarta parte de los ataques son acordes, es acompañamiento.
    if (esPolifonico(midiClip.notes)) return 0;
    // Una tonada real (celta) ya camina como la escribieron: sus saltos son la tonada (2026-11-16).
    if (window.CeltaDeClip?.esTonadaIntacta(midiClip)) return 0;
    // DENTRO DEL TOPE DE SU PAPEL (2026-11-06, F3): con papel `responde` el director deja 3 golpes por compás y la voz ya
    // se escribe así (responderConLaColaDeLaFrase); las notas de paso de aquí le volvían a meter golpes que el director
    // quitaba justo después (drum and bass: el stab del lead, 82 notas por canción).
    return caminar(midiClip, window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99);
  }

  // EL FINAL DE LA FRASE SE POSA (2026-12-27, juez: nocturno orquestal, 13-27 % de frases acabadas en nota larga). Todo son
  // blancas, así que ninguna suena a llegada: en el cuarto compás de cada frase la segunda, si la repite o
  // solo borda, se calla y la primera —la que se posa en el acorde— dura hasta el final.
  function posarElFinalDeLaFrase(clip, midiClip) {
    const pasos = Number(window.STEPS);
    const primerCompas = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const compasDe = (nota) => Math.floor(Number(nota.startStep) / pasos);
    const orden = midiClip.notes.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const atadas = new Set();
    for (let i = 1; i < orden.length; i += 1) {
      const anterior = orden[i - 1];
      if ((primerCompas + compasDe(orden[i])) % 4 !== 3 || compasDe(anterior) !== compasDe(orden[i])) continue;
      if (Math.abs(Number(anterior.pitch) - Number(orden[i].pitch)) > 2 || atadas.has(anterior)) continue;
      anterior.durationSteps = Number(orden[i].startStep) + Number(orden[i].durationSteps) - Number(anterior.startStep);
      atadas.add(orden[i]);
    }
    if (atadas.size) midiClip.notes = midiClip.notes.filter((nota) => !atadas.has(nota));
  }

  // LA BLANCA REPETIDA ES LA NOTA DE PASO (2026-12-25, juez: clásica «oscuro» SALTARINA, 38 % de paso en la canción 3). La cara que
  // sostiene no admite corcheas talladas, pero su línea era «Mi Mi | La La | Mi Mi»: cada compás se posa en su acorde, la
  // segunda blanca repite la primera y el camino hasta el compás siguiente es un salto. Esa segunda blanca pasa al grado que
  // queda de camino: ni ritmo ni duraciones cambian. Solo si no está a un semitono de una nota del acorde. La cara lo pide
  // con `laBlancaCamina: true` (ver OrchestralMelodyGenerator.esApoyaturaDeLaLinea, la otra mitad de la palanca).
  function laBlancaRepetidaCamina(clip) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || receta.laBlancaCamina !== true || !esSolista(String(clip.trackId || '').toLowerCase(), [])) return 0;
    const midiClip = (window.midiClips && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
    const raices = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : [];
    const escala = window.FuerteEsAcorde?.escalaViva?.();
    if (!midiClip || !Array.isArray(midiClip.notes) || !raices.length || !escala) return 0;
    posarElFinalDeLaFrase(clip, midiClip);
    // El salto más frecuente es entre dos clips: el final del anterior también se mira, con su propio acorde.
    const previo = (window.getClipsForTrack?.(clip.trackId) || []).find((otro) => otro && Number(otro.startBar) + Number(otro.durationBars) === Number(clip.startBar));
    const midiPrevio = previo && window.midiClips[previo.midiClipId];
    const enOrden = (notas) => notas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const deAntes = midiPrevio && Array.isArray(midiPrevio.notes) && Array.isArray(midiPrevio.__chordRootPerBar) ? enOrden(midiPrevio.notes).slice(-2) : [];
    const linea = deAntes.map((nota) => ({ nota, raices: midiPrevio.__chordRootPerBar })).concat(enOrden(midiClip.notes).map((nota) => ({ nota, raices })));
    const altura = (indice) => Math.round(Number(linea[indice].nota.pitch));
    const clase = (valor) => ((valor % 12) + 12) % 12;
    const pasos = Number(window.STEPS);
    let movidas = 0;
    for (let i = 1; i < linea.length - 1; i += 1) {
      const salto = altura(i + 1) - altura(i);
      if (altura(i) !== altura(i - 1) || Number(linea[i].nota.startStep) % pasos === 0) continue;
      // LA NOTA CLAVADA (2026-12-27, nocturno orquestal 12: ocho compases seguidos en La). El tema iba y venía entre dos
      // grados vecinos y el ancla del acorde los posaba todos en el mismo. Con tres iguales seguidas, la de en medio borda:
      // el grado de al lado, por debajo en un compás y por arriba en el siguiente, y vuelve.
      const clavada = Math.abs(salto) < 3 && (salto === 0 || (i > 1 && altura(i - 2) === altura(i)));
      if (Math.abs(salto) < 3 && !clavada) continue;
      const compas = Math.floor(Number(linea[i].nota.startStep) / pasos);
      const acorde = window.FuerteEsAcorde.acordeReal(Number(linea[i].raices[Math.min(compas, linea[i].raices.length - 1)]), escala);
      const vale = (candidata) => escala.pcs.has(clase(candidata)) && (acorde.has(clase(candidata)) || !(acorde.has(clase(candidata - 1)) || acorde.has(clase(candidata + 1))));
      // De camino, por grado desde la que se repetía; si esa roza, por grado hasta la que viene.
      const sentido = clavada ? (compas % 2 ? 1 : -1) : Math.sign(salto);
      const deCamino = clavada
        ? [altura(i) + 2 * sentido, altura(i) + sentido, altura(i) - 2 * sentido, altura(i) - sentido]
        : [altura(i) + 2 * sentido, altura(i) + sentido, altura(i + 1) - 2 * sentido, altura(i + 1) - sentido];
      const destino = deCamino
        .find((candidata) => candidata !== altura(i) && candidata !== altura(i + 1) && vale(candidata));
      if (destino === undefined) continue;
      linea[i].nota.pitch = destino;
      movidas += 1;
    }
    return movidas;
  }

  // EL BEBOP LLEGA AL TIEMPO POR SEMITONO (2026-12-26, juez: 15-17 % de semitonos en dos de tres canciones; su carta pide
  // ≥20 %, «corcheas continuas con aproximaciones cromáticas»). El generador de jazz sí las escribe, pero en el solista de
  // bebop manda el tema (VozQueCanta), que es diatónico y lo reescribe después. Aquí, a la salida: donde la línea sube o baja
  // un tono entero hasta un tiempo y hay una negra o más de camino, la corchea de antes pasa por el semitono de en medio.
  // Cae en parte débil y resuelve en el tiempo; se talla de la nota anterior y ninguna nota del tema se mueve. Al uno no:
  // el compás nuevo puede traer otro acorde y ya tiene su propio enlace.
  function aproximarDeBebop(clip) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    if (generoActual() !== 'jazz' || receta.subgenre !== 'bebop') return 0;
    if (String(clip.trackId || '').toLowerCase() !== String(window.RepartoDePapeles?.pistaDeVozDe?.('jazz') || '').toLowerCase()) return 0;
    const midiClip = (window.midiClips && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 3 || esPolifonico(midiClip.notes)) return 0;
    const pasos = Number(window.STEPS) || 16;
    const negra = pasos / 4;
    const corchea = negra / 2;
    const inicioDe = (nota) => Math.round(Number(nota.startStep) || 0);
    const linea = midiClip.notes.slice().sort((una, otra) => inicioDe(una) - inicioDe(otra));
    const deCamino = [];
    for (let i = 1; i < linea.length; i += 1) {
      const anterior = linea[i - 1];
      const llegada = linea[i];
      const camino = inicioDe(llegada) - inicioDe(anterior);
      const tono = Number(llegada.pitch) - Number(anterior.pitch);
      if (Math.abs(tono) !== 2 || camino < negra || camino > 2 * negra) continue;
      if (inicioDe(llegada) % negra !== 0 || inicioDe(llegada) % pasos === 0) continue;
      const entrada = inicioDe(llegada) - corchea;
      anterior.durationSteps = Math.min(Number(anterior.durationSteps) || 1, entrada - inicioDe(anterior));
      deCamino.push({ ...anterior, pitch: Number(anterior.pitch) + tono / 2, startStep: entrada, durationSteps: corchea, velocity: Math.round((Number(anterior.velocity) || 90) * 0.85) });
    }
    if (deCamino.length) midiClip.notes = linea.concat(deCamino).sort((una, otra) => inicioDe(una) - inicioDe(otra));
    return deCamino.length;
  }

  // La misma puerta que el relleno (exentos por idioma, viento que respira, acordes), para la vuelta por grado.
  function volverSiEsSolista(clip) {
    if (window.PASO_DEL_SOLISTA === false || !clip) return 0;
    aproximarDeBebop(clip);
    if (laCaraSostiene()) return laBlancaRepetidaCamina(clip);
    if (GENEROS_EXENTOS.test(generoActual()) || elSaltoEsElIdioma(generoActual())) return 0;
    const pista = String(clip.trackId || '').toLowerCase();
    if (typeof window.esPistaDeVientoQueRespira === 'function' && !window.OrchestralMelodyGenerator?.cantaPorGrados?.(generoActual())
        && window.esPistaDeVientoQueRespira(clip.trackId, generoActual())) return 0;
    const midiClip = (window.midiClips && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 3 || !esSolista(pista, midiClip.notes) || esPolifonico(midiClip.notes)) return 0;
    if (window.CeltaDeClip?.esTonadaIntacta(midiClip)) return 0;
    const clases = clasesDeLaEscala();
    if (!clases) return 0;
    const tonicaPc = ((Math.round(window.KeyModulation.tonicaViva(0)) % 12) + 12) % 12;   // la que suena, con el lift del medley
    const vueltas = volverPorGrado(midiClip.notes, clases, tonicaPc, TOPE_POR_COMPAS);
    stats.vueltas += vueltas;
    return vueltas;
  }

  window.PasoDelSolista = {
    caminarSiEsSolista,
    volverSiEsSolista,
    estado() {
      return { saltosVistos: stats.saltos, pasosPuestos: stats.pasos, vueltasPorGrado: stats.vueltas, porGenero: { ...stats.porGenero } };
    },
  };
})();
