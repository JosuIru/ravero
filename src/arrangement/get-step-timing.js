/**
 * AUTO-MIGRATED: getStepTiming (Fase 3)
 */
(function() {
  'use strict';

  // JITTER DE CONJUNTO: pseudo-azar DETERMINISTA por (compás, step) — todas las pistas que
  // suenan en el mismo instante leen EL MISMO desplazamiento → la banda respira/empuja junta
  // (correlación de timing = cohesión de conjunto), en vez de dispersarse cada una por su lado.
  //
  // LA BANDA DERIVA, NO TIEMBLA (2026-11-03, plan DIEZ F5.8 «la banda toca junta»). Ese desplazamiento compartido se
  // sorteaba de nuevo en CADA semicorchea: ruido blanco, correlación 0 entre un pulso y el siguiente. Un batería no
  // tiembla así: se va un poco por delante durante un par de pulsos y vuelve. Medido en el Groove MIDI Dataset (393
  // tomas 4/4, quitada la media de cada paso, que ya la pone la plantilla del género): la desviación media de un pulso
  // se parece a la del siguiente con r = 0,52 (rock 0,50, funk 0,59, soul 0,56, jazz 0,32), a dos pulsos 0,32 y a
  // cuatro ya nada (0,07). Es una deriva con memoria de unos dos pulsos: AR(1) con φ ≈ 0,55 por pulso.
  // Ahora el 75 % de la varianza es esa deriva por pulso y el 25 % sigue siendo temblor por semicorchea. La varianza
  // TOTAL es la de antes: la banda no va más suelta, cambia la forma de su soltura.
  // Sin estado: la deriva de un pulso se calcula como suma ponderada de los sorteos de los pulsos anteriores (una AR(1)
  // truncada a 10 términos), así que el mismo compás da el mismo tiempo en directo, en el render y al volver a tocarlo.
  const DERIVA_POR_PULSO_PHI = 0.55;
  const DERIVA_TERMINOS = 10;
  const DERIVA_PARTE_DE_LA_VARIANZA = 0.75;
  const derivaPesos = [];
  (function calcularPesosDeLaDeriva() {
    let sumaDeCuadrados = 0;
    for (let termino = 0; termino < DERIVA_TERMINOS; termino += 1) {
      derivaPesos.push(Math.pow(DERIVA_POR_PULSO_PHI, termino));
      sumaDeCuadrados += derivaPesos[termino] * derivaPesos[termino];
    }
    const normalizacion = Math.sqrt(DERIVA_PARTE_DE_LA_VARIANZA / sumaDeCuadrados);
    for (let termino = 0; termino < DERIVA_TERMINOS; termino += 1) derivaPesos[termino] *= normalizacion;
  })();
  const TEMBLOR_ESCALA = Math.sqrt(1 - DERIVA_PARTE_DE_LA_VARIANZA);

  // Sorteo determinista −1..1 (uniforme) por entero: avalanche de 32 bits para que pulsos vecinos no se parezcan.
  function sorteoDeterminista(semilla) {
    let mezcla = (semilla * 2654435761) >>> 0;
    mezcla ^= mezcla >>> 16; mezcla = Math.imul(mezcla, 2246822507) >>> 0;
    mezcla ^= mezcla >>> 13; mezcla = Math.imul(mezcla, 3266489909) >>> 0;
    mezcla ^= mezcla >>> 16;
    return ((mezcla >>> 0) / 4294967295) * 2 - 1;
  }

  function getEnsembleJitterSec(step, humanizeAmount, stepDur) {
    const st = window.state || {};
    const barActual = Math.floor((Number(st.playbackStepCounter) || 0) / 16);
    const pasoEnCompas = ((step % 16) + 16) % 16;
    const pulsoAbsoluto = barActual * 4 + Math.floor(pasoEnCompas / 4);
    let deriva = 0;
    for (let termino = 0; termino < DERIVA_TERMINOS; termino += 1) {
      deriva += derivaPesos[termino] * sorteoDeterminista(2 * (pulsoAbsoluto - termino) + 1);
    }
    const temblor = TEMBLOR_ESCALA * sorteoDeterminista(2 * (barActual * 16 + pasoEnCompas));
    return (deriva + temblor) * (Number(humanizeAmount) || 0) * (Number(stepDur) || 0.125);
  }
  window.getEnsembleJitterSec = getEnsembleJitterSec;

  // LILT CELTA (2026-09-11, referencia del usuario: "lilt / swing desigual"; "que suene a violines de verdad").
  // Celtic caía en el shuffle de 16avo (steps impares × 0,3), pero la tonada va en CORCHEAS sobre steps pares: el
  // reel no recibía nada y sonaba recto, a máquina. El lilt irlandés alarga la 1ª corchea del pulso y retrasa la 2ª
  // (steps 2/6/10/14), mucho más sutil que el tresillo del jazz: ~58:42 → 0,16 de paso (≈19 ms a 127 BPM). Solo
  // en compás binario (reel, polca, marcha, strathspey): el jig 6/8 y el aire libre no se tocan. Devuelve null
  // fuera de celtic para que cada rejilla siga con su modelo. Una sola definición para batería y melódicos.
  // Knob: window.CELTA_LILT (fracción de paso, def 0.28; 0 = recto).
  // 0,16 → 0,28 (2026-10-11, «30 Different Fiddle Styles» grabado en directo): con 0,16 las corcheas del reel salían
  // un 4,5 % desiguales (mediana) y las del fiddle real un 6,2-7,7 % (old-time, Cape Breton, tramo mixto). 0,28 de
  // paso ≈ 57:43, un 7 %. Y EL BLUEGRASS TAMBIÉN (fiddle-de-bluegrass.js): country caía en el shuffle de 16avo, que no
  // toca las corcheas de la tonada — recto del todo (3,6 %). Knob: window.BLUEGRASS_LILT (def 0.24).
  function getLiltCeltaSec(step, stepDur) {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const esBluegrass = genero === 'country' && window.FiddleDeBluegrass?.activo?.();
    if (genero !== 'celtic' && !esBluegrass) return null;
    const metro = (typeof window.celtaMeter === 'function') ? String(window.celtaMeter() || '') : '';
    // null, NO 0: el llamador solo cae al modelo de siempre cuando esto es null. Devolviendo 0
    // se cumplía "el jig no se toca" al revés — les quitaba el shuffle de 16avo que ya tenían.
    if (metro === '6/8' || metro === '9/8' || metro === '5/8' || metro === 'free') return null;
    const knobDelLilt = esBluegrass ? window.BLUEGRASS_LILT : window.CELTA_LILT;
    const fraccion = Number.isFinite(Number(knobDelLilt))
      ? Math.max(0, Math.min(0.4, Number(knobDelLilt))) : (esBluegrass ? 0.24 : 0.28);
    // REPARTIDO POR EL PULSO, NO SOLO EN LA 2ª CORCHEA (2026-09-11, usuario en celta: "es como que quieren tocar muy
    // rápido", violín y arpa). Retrasar solo el paso 2 apretaba las semicorcheas 2-3 (la 3 llegaba en su sitio) y la
    // ráfaga sonaba atropellada. Como un swing de verdad: la 1ª corchea se alarga entera, así que las semicorcheas se
    // desplazan en proporción — paso 1 medio retraso, paso 2 entero, paso 3 medio — y ningún par queda comprimido.
    const posicionEnElPulso = (step % 16) % 4;
    const proporcionDelRetraso = posicionEnElPulso === 2 ? 1 : (posicionEnElPulso === 0 ? 0 : 0.5);
    return proporcionDelRetraso * fraccion * (Number(stepDur) || 0.125);
  }
  window.getLiltCeltaSec = getLiltCeltaSec;

  // EL ZORTZIKO EN 5/8 (2026-10-03): el compás de 16 pasos se reparte en las 10 semicorcheas de
  // un 5/8 (1,6 pasos cada una): cada paso suena en la suya, así que las 5 corcheas son EXACTAMENTE
  // iguales, en todas las pistas a la vez. La tabla vive en celta-idiom (celtaMeter.rejilla58).
  // null fuera del zortziko: cada rejilla sigue con su modelo. Knob: window.ZORTZIKO_58 (false lo apaga).
  function getZortzikoSec(step, stepDur) {
    const st = window.state || {};
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'celtic' || typeof window.celtaMeter !== 'function') return null;
    const rejilla = window.celtaMeter.rejilla58;
    if (!rejilla || !rejilla.activo() || window.celtaMeter() !== '5/8') return null;
    const paso = ((step % 16) + 16) % 16;
    return (rejilla.slotDePaso[paso] * 1.6 - paso) * (Number(stepDur) || 0.125);
  }

  // EL 6/8 Y EL 9/8 CON CORCHEAS IGUALES (2026-10-16, el slip-jig «suena a jazz», los fiddles «acelerados a veces»):
  // el jig se escribe en los pasos 0,3,5,8,11,13 (corcheas de 3-2-3 pasos) y el slip jig en 0,2,4,5,7,9,11,12,14
  // (2-2-1-2-2-2-1-2-2). Cada paso suena donde le toca en el compás compuesto (celtaMeter.posicionCompuesta: corcheas
  // exactas, lo de en medio repartido en proporción), en todas las pistas a la vez, y sin el shuffle de semicorchea
  // que torcía todavía más la corchea del medio. null fuera de celtic o con los knobs apagados (CELTA_SLIP_98,
  // CELTA_68_CORCHEAS_IGUALES): cada rejilla sigue con su modelo.
  function getCompasCompuestoSec(step, stepDur) {
    const st = window.state || {};
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'celtic' || typeof window.celtaMeter !== 'function') return null;
    const posicionCompuesta = window.celtaMeter.posicionCompuesta;
    if (typeof posicionCompuesta !== 'function') return null;
    const posicion = posicionCompuesta(step);
    if (posicion === null) return null;
    const paso = ((step % 16) + 16) % 16;
    return (posicion - paso) * (Number(stepDur) || 0.125);
  }

  // EL AKSAK BALCÁNICO CON CORCHEAS IGUALES (2026-10-29, docs/PLAN-CICLOS-NO-16.md): el ciclo de 7/8 o 9/8 dura
  // MEDIO compás y sus corcheas se reparten iguales sobre los 8 pasos (balkanMeter.posicionAksak, tabla en
  // balkan-idiom). Mismo contrato que el compás compuesto celta: posición real del paso − paso, en segundos, a todas
  // las pistas a la vez y sin el shuffle de semicorchea. null fuera de balkan, en 4/4 o con BALKAN_AKSAK=false.
  function getAksakSec(step, stepDur) {
    const metro = window.balkanMeter;
    if (typeof metro !== 'function' || typeof metro.posicionAksak !== 'function') return null;
    const posicion = metro.posicionAksak(step);
    if (posicion === null) return null;
    const paso = ((step % 16) + 16) % 16;
    return (posicion - paso) * (Number(stepDur) || 0.125);
  }

  // EL SAMA'I THAQIL 10/8 (2026-11-06): en la canción árabe que va en sama'i, sus 10 corcheas (pasos 0,2,3,5,6,8,10,11,13,
  // 14) suenan en k·1,6 pasos, iguales, como el zortziko; lo de en medio, a mitad. Tabla en arabic-rhythms
  // (arabicAcentosDelIqa.samai). null fuera de esa canción.
  function getSamaiSec(step, stepDur) {
    const samai = window.arabicAcentosDelIqa && window.arabicAcentosDelIqa.samai;
    if (!samai || typeof samai.activo !== 'function' || !samai.activo()) return null;
    const paso = ((step % 16) + 16) % 16;
    return (samai.posicionDelPaso(paso) - paso) * (Number(stepDur) || 0.125);
  }

  function getStepTiming(baseTime, step, humanizeAmount, swingAmount, stepDur) {
    // Aplicar groove template del género actual
    const groove = getGrooveTemplate(state.autoComposerGenre);
    const stepIdx = step % 16;
    // EL BALANCEO DEL TEMA QUE SE ESCUCHA (2026-10-28, «tocar encima»): mientras la banda toca encima de una pestaña o una
    // grabación, sus semicorcheas caen donde caen las del tema (medido: tocar-encima-groove.js), no donde las pone el
    // género —un hiphop con su swing sobre un house recto, o una banda recta sobre un shuffle, son dos relojes a la vez—.
    // Sustituye a la plantilla, al swing y a los compases propios (lilt, zortziko, aksak); el jitter de conjunto se queda.
    const balanceoDelTema = window.TocarEncima && window.TocarEncima.groove ? window.TocarEncima.groove.pasos() : null;
    const grooveTimingOffset = balanceoDelTema ? 0 : (groove.timing[stepIdx] || 0) * stepDur * swingAmount * 2;
    const grooveVelocityMul = Number.isFinite(groove.velocity[stepIdx]) ? groove.velocity[stepIdx] : 1.0; // el 0 de la plantilla es silencio, no falta de dato (caza 08-28)
  
    // Swing adicional si está activado + groove timing. DOS modelos según el género:
    //  · jazz/blues/bossa/gypsy = swing de CORCHEA (tresillo): retrasa la 2ª corchea de cada pulso
    //    (steps 2,6,10,14) hacia el tercio del tresillo = el vaivén largo-corto. Antes se aplicaba
    //    a los 16avos impares con ×0.3 → swing tímido y en la rejilla equivocada ("swing mecánico").
    //  · resto (house/garage/etc.) = swing de 16avo (el shuffle de la rejilla, idiomático ahí).
    const generoSwing = String(state.autoComposerGenre || '').toLowerCase();
    // WESTERN SWING (2026-10-13): la cara de country que swinguea en tresillo como el jazz.
    const esWesternSwing = generoSwing === 'country' && window.WESTERN_SWING_EN_TRESILLO !== false
      && String((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe() || {}).name || '') === 'western-swing';
    // …y la cara que declara su tresillo (2026-11-16, reroll-song-variation.js: `state.tresilloDeLaCara`).
    const tresilloDeLaCara = Number.isFinite(state.tresilloDeLaCara) ? state.tresilloDeLaCara : null;
    const esSwingCorchea = generoSwing === 'jazz' || generoSwing === 'blues'
      || generoSwing === 'gypsyswing'   // bossa NO: corcheas rectas (straight), sin tresillo
      || esWesternSwing || tresilloDeLaCara !== null;
    // SU PROPIO TRESILLO (2026-10-13, «sube el swing del western swing»): el swing de la mezcla está acotado a 0,45 para
    // todos los géneros (apply-mix-enhancements), que con el ×0,66 de abajo da corcheas 57:43, un swing tímido. El de
    // El western swing va casi en tresillo: 0,9 → 65:35. Solo esta cara; el jazz sigue como estaba.
    // Knob: window.WESTERN_SWING_TRESILLO (def 0.9; máx 1 = tresillo exacto 67:33).
    const swingDeCorchea = esWesternSwing
      ? (Number.isFinite(Number(window.WESTERN_SWING_TRESILLO)) ? Math.max(0, Math.min(1, Number(window.WESTERN_SWING_TRESILLO))) : 0.9)
      : (tresilloDeLaCara !== null ? tresilloDeLaCara : swingAmount);
    const liltCelta = getLiltCeltaSec(step, stepDur);
    const zortziko = getZortzikoSec(step, stepDur);
    const compasCompuesto = zortziko === null ? getCompasCompuestoSec(step, stepDur) : null;
    const aksak = getAksakSec(step, stepDur);
    const samai = aksak === null ? getSamaiSec(step, stepDur) : null;
    const swingOffset = balanceoDelTema
      ? (balanceoDelTema[step % 4] || 0) * stepDur
      : zortziko !== null
      ? zortziko
      : compasCompuesto !== null
      ? compasCompuesto
      : aksak !== null
      ? aksak
      : samai !== null
      ? samai
      : liltCelta !== null
      ? liltCelta
      : esSwingCorchea
      ? (step % 4 === 2 ? swingDeCorchea * stepDur * 0.66 : 0)
      : (step % 2 === 1 ? swingAmount * stepDur * 0.3 : 0);
    // RESPIRACIÓN DE CONJUNTO (07-23, "cada instrumento va a su cuento"): el humanize era azar
    // INDEPENDIENTE por nota y pista → cada instrumento se dispersaba por su cuenta (no suena a
    // banda). Una banda real empuja/arrastra JUNTA: la mayor parte del jitter ahora es COMPARTIDA
    // (determinista por compás+step — todas las pistas del mismo instante se desplazan LO MISMO)
    // y solo una fracción queda individual.
    const ensembleShare =0.6;
    const sharedJitter = ensembleShare > 0
      ? getEnsembleJitterSec(step, humanizeAmount, stepDur) * ensembleShare
      : 0;
    const randomOffset = (Math.random() * 2 - 1) * humanizeAmount * stepDur * (1 - ensembleShare);
    stepTimingCache.time = Math.max(0, baseTime + grooveTimingOffset + swingOffset + sharedJitter + randomOffset);
  
    // === VELOCIDAD EXPRESIVA (combina groove template con acentos) ===
    const stepIn16 = step % 16;
    let baseVelocity = grooveVelocityMul; // Usar velocity del groove template como base
  
    // Acentos adicionales en downbeats (steps 0, 4, 8, 12)
    if (stepIn16 === 0) {
      baseVelocity *= 1.08; // Downbeat principal - refuerzo adicional
    } else if (stepIn16 === 4 || stepIn16 === 8 || stepIn16 === 12) {
      baseVelocity *= 1.04; // Otros downbeats
    }
  
    // Crescendo sutil hacia el final de la frase (últimos 4 steps)
    if (stepIn16 >= 12) {
      const crescendoAmount = (stepIn16 - 12) / 4; // 0 a 1
      baseVelocity *= 1 + crescendoAmount * 0.06;
    }
  
    // Humanización aleatoria. Bidireccional (centrada en 1.0) para que los golpes
    // varíen arriba Y abajo como un baterista real, no solo atenúen. La magnitud
    // sigue gobernada por `humanizeAmount` (knob por género): los géneros tight
    // (hardtechno/gabber, humanize≈0) quedan prácticamente intactos; los que
    // respiran (jazz/funk/blues, humanize 0.10-0.14) ganan ±4-5% de dinámica viva.
    const humanizeVelocity = 1 + (Math.random() - 0.5) * humanizeAmount * 0.6;
    stepTimingCache.velocity = (baseVelocity * humanizeVelocity) === 0 ? 0 : Math.max(0.45, Math.min(1.3, baseVelocity * humanizeVelocity)); // cero es cero (caza 08-28)
  
    return stepTimingCache;
  }

  window.getStepTiming = getStepTiming;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getStepTiming cargado');
})();
