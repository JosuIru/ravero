/**
 * AUTO-MIGRATED: pickNearestSampleZoneFromBank (Fase 3)
 */
(function() {
  'use strict';


  // ROUND-ROBIN DE ZONA anti-metralleta (V2 expresividad 2026-07-09): la MISMA nota
  // repetida elegía SIEMPRE la misma muestra → ráfaga clónica ("sample disparado",
  // no intérprete tocando). En repeticiones consecutivas alternamos con zonas
  // VECINAS re-afinables (≤4 st de estiramiento; el llamador compensa el pitch con
  // playbackRate desde zone.midi, ver trigger-one-shot rootMidi). Solo actúa si la
  // zona elegida NO tiene variantes propias (zone.layers ≥2 ya rota con su cursor).
  // Patrón A-B-A-B (impar=vecina, par=original) para no derivar de timbre.
  // Knob: window.SAMPLE_ROUND_ROBIN = false lo apaga.
  const memoriaNotaRepetida = new Map();

  // HISTÉRESIS DE CAPA (2026-07-28). Oído: "las melodías entran como locas, parece que no
  // saben tocar". La traza de quienSono() mostraba el sax alternando capas nota a nota
  // (mf·pp·ff·pp·mf·ff…): el 45% de las notas cambiaba de dinámica respecto a la anterior.
  // La velocity de una frase oscila de forma natural, y cada vez que cruza el umbral de capa
  // el TIMBRE cambia de golpe — un intérprete real varía el volumen sin cambiar de registro
  // en cada nota. Volumen y capa tímbrica son cosas distintas: aquí se estabiliza la segunda
  // sin tocar la primera (el nivel de salida sigue usando la velocity real, así que la
  // expresión no se aplana).
  // Se "pega" la velocity de elección a la de la nota anterior del MISMO banco mientras la
  // diferencia sea pequeña; un cambio dinámico de verdad (>18) sí cruza y cambia de capa.
  // Actúa en todos los bancos multicapa y en todos los géneros, que es donde vive el problema
  // (sax, trompeta, clarinete, piano, cuerdas…). Knob: window.LAYER_HYSTERESIS = false.
  // ANCLA COMPARTIDA POR LAS DOS RUTAS (2026-08-16). Cada fichero tenía su propio Map, y
  // mientras el ancla se congelaba daba igual: las dos guardaban el mismo valor para
  // siempre. En cuanto el ancla pasó a DERIVAR, los dos mapas empezaron a desincronizarse
  // —basta con que una ruta se llame más veces que la otra— y check:zonepick lo cazó al
  // instante: 34 notas de bass-electric eligiendo capas distintas según quién preguntara.
  // Es el mismo concepto (última velocidad por banco), así que es UN solo estado.
  const ultimaVelocidadPorBanco = (window.__anclaDeCapaPorBanco = window.__anclaDeCapaPorBanco || new Map());
  function velocidadEstabilizada(vel01, claveBanco) {
    if (window.LAYER_HYSTERESIS === false) return vel01;
    const margen = Math.max(0, Math.min(40, Number(window.LAYER_HYSTERESIS_MARGIN) || 18));
    const previa = ultimaVelocidadPorBanco.get(claveBanco);
    const efectiva = (Number.isFinite(previa) && Math.abs(vel01 - previa) <= margen) ? previa : vel01;
    // EL ANCLA TIENE QUE DERIVAR (2026-08-16, oído: "revisar a fondo el sonido de las
    // guitarras eléctricas"). Aquí se guardaba la velocidad EFECTIVA —la ya pegada— y eso
    // convertía el ancla en permanente: fijada una vez en 75, toda nota entre 57 y 93
    // devolvía 75 otra vez, y el ancla no se movía JAMÁS. Con capas de 42 puntos de ancho
    // y margen 18, el banco se quedaba clavado en una sola capa para el resto de la sesión.
    // Medido en rock, 40 s de guitarras: velocidades escritas de 41 a 100 —que cruzan las
    // tres capas— y los 102 disparos salieron TODOS con el sample `_mf_`. Ni un `_p_`, ni
    // un `_f_`. El banco tiene la dinámica grabada (p/mf/f por altura) y no se usaba: cada
    // nota sonaba igual de tocada, fuese un acento o un relleno. Eso es el sonido mecánico.
    // Ahora el ancla DERIVA un tercio hacia la velocity real en cada nota: sigue matando el
    // zigzag nota a nota que curó esta histéresis (el sax alternando mf·pp·ff·pp), pero un
    // crescendo o un pasaje que baja de intensidad acaban cruzando de capa, que es lo que
    // hace un intérprete. Knob: LAYER_HYSTERESIS = false lo apaga entero.
    const anclaNueva = Number.isFinite(previa) ? previa + (vel01 - previa) * 0.35 : vel01;
    ultimaVelocidadPorBanco.set(claveBanco, anclaNueva);
    return efectiva;
  }

  // `claveDeHisteresis` (23-10): quien toca a mano (el teclado del mando) lleva su propia memoria de capa;
  // compartida con el motor, las notas de uno arrastraban la capa del otro.
  function pickNearestSampleZoneFromBank(midi, bankKey, velocity = 0.78, claveDeHisteresis = null) {
    const sampleMapRR = bankKey ? getCachedBankSampleMap(bankKey) : instrumentSampleMap;
    // Umbral 1.5, no 1: layerVelocity (la que elige la capa) va en escala 0-1 pero pasa de 1
    // a propósito para compensar el arco de loudness. Con `<= 1`, un 1.1 no se escalaba y se
    // redondeaba a 1 → la capa [1-35], la pp. Ver la nota larga en elegirZonaDelBanco.
    const velCruda = Math.max(0, Math.min(127, Math.round(velocity <= 1.5 ? velocity * 127 : velocity)));
    const vel01 = velocidadEstabilizada(velCruda, claveDeHisteresis || String(bankKey || 'instrument'));
    return window.alternarZonaSiNotaRepetida(elegirZonaDelBanco(midi, bankKey, vel01 / 127), midi, vel01, sampleMapRR, String(bankKey || "instrument"));
  }

  function elegirZonaDelBanco(midi, bankKey, velocity = 0.78) {
    const sampleMap = bankKey ? getCachedBankSampleMap(bankKey) : instrumentSampleMap;
    if (!sampleMap || !sampleMap.length) return null;
    // Normalizar velocity a rango 0-127.
    //
    // EL UMBRAL ERA 1 Y HAY UN HUECO ENTRE 1 Y 1.3 (2026-08-03, cazado con un quienSono()
    // del usuario en ska). `layerVelocity` —la velocity de ARTICULACIÓN, la que elige la
    // capa pp/mf/ff— está clampeada a 0.05-1.3 EN ESCALA 0-1, y pasa de 1 a propósito:
    // así compensa el arco de loudness macro y conserva el timbre cuando el arreglo baja
    // el volumen. Con el umbral en `<= 1`, esos valores no se escalaban y entraban como si
    // ya fueran 0-127 → vel = 1 → la capa [1-35], la pp.
    //
    // O sea: cuanto MÁS fuerte quería sonar la nota, más probable era que sonara en la
    // capa más floja. Y solo le pasaba a las notas que el banco tiene EXACTAS —las que
    // caen a la primera pasada, la que cruza nota y velocity—; las que no existen van al
    // fallback por MIDI, que ignora la velocity y por eso salían con cuerpo. Las notas
    // bien muestreadas sonaban peor que las estiradas.
    //
    // Medido en el bajo de ska (bass-electric-cc0, 4 capas por nota): la nota 45 salía
    // `a3_pp_rr4` las cuatro veces, mientras 47 y 38 —que el banco NO tiene— salían
    // `c4_f`, `c4_ff`, `eb3_f`. Con el suelo BASS_LAYER_FLOOR (0.7) puesto justo para que
    // el bajo nunca cogiera la pp.
    //
    // 1.5 es el mismo umbral que ya usa el repo para autodetectar escala de velocity
    // (PATTERN_VELOCITY_AUTOSCALE en track-step-trigger). Afecta a TODO banco con capas:
    // cello, viola, trompa, sax, piano, trompeta, bajos…
    const vel = Math.max(0, Math.min(127, Math.round(velocity <= 1.5 ? velocity * 127 : velocity)));
  
    // Elegir la zona de MENOR PITCH-SHIFT (07-21, cazado con quienSono del usuario: el
    // cello tocaba la nota 58 desde la muestra root 50 = +8 st ESTIRADO teniendo root 57
    // a +1 st). El criterio antiguo era menor SPAN + centro más cercano — pero lo que se
    // OYE es el pitch-shift respecto al ROOT de la muestra (candidate.midi), no el span ni
    // el centro. Con zonas SOLAPADAS (VSCO cello: root 50 cubre 48-61, root 55 cubre 55-67)
    // una zona de span pequeño con root lejano ganaba y estiraba el sample = gomoso/desafinado.
    // Ahora: menor |midi - root| primero; desempate por span menor.
    const preferRoot = true;
    let bestZona = null, bestShift = Infinity, bestSpan = Infinity;
    for (let i = 0; i < sampleMap.length; i++) {
      const candidate = sampleMap[i];
      const min = Number.isFinite(candidate.midiMin) ? candidate.midiMin : candidate.midi;
      const max = Number.isFinite(candidate.midiMax) ? candidate.midiMax : candidate.midi;
      const velLow = Number.isFinite(candidate.velLow) ? candidate.velLow : 0;
      const velHigh = Number.isFinite(candidate.velHigh) ? candidate.velHigh : 127;
      if (midi >= min && midi <= max && vel >= velLow && vel <= velHigh) {
        const shift = preferRoot ? Math.abs(midi - (Number.isFinite(candidate.midi) ? candidate.midi : (min + max) * 0.5)) : Math.abs(midi - (min + max) * 0.5);
        const span = Math.max(1, max - min);
        if (shift < bestShift || (shift === bestShift && span < bestSpan)) {
          bestZona = candidate; bestShift = shift; bestSpan = span;
        }
      }
    }
    if (bestZona) {
      // RAÍZ MUCHO MÁS CERCANA FUERA DEL RANGO DECLARADO (2026-07-28). Las zonas del manifest
      // solo se extienden hacia ARRIBA (el loader fija midiMin = midi), así que una nota nunca
      // puede ir a la raíz de abajo aunque la tenga al lado. Medido con este mismo selector: en
      // guitar-spanish/classical el estiramiento medio era 2,95 semitonos y el máximo ONCE —la
      // nota 59 tocada desde la muestra de C3 teniendo una muestra exacta de 59—, y en rhodes
      // 2,50 de media con picos de doce. Un sample estirado una octava no suena a ese
      // instrumento: es el "gomoso" que se oye en la nylon y en el rhodes.
      // Solo se corrige cuando el ahorro es GRANDE (≥3 semitonos): entre 1 y 2 el rango
      // declarado puede estar eligiendo cuerda a propósito (los bancos Philharmonia de guitarra
      // separan sulE/sulA/sulD y ahí el timbre pesa más que el semitono). Se exige además que
      // la candidata cubra la misma velocity, para no cambiar de dinámica por el camino.
      if (preferRoot && bestShift >= 3) {
        let alternativa = null;
        let mejorShiftFuera = bestShift;
        for (let i = 0; i < sampleMap.length; i++) {
          const candidate = sampleMap[i];
          if (!Number.isFinite(candidate.midi)) continue;
          const velLow = Number.isFinite(candidate.velLow) ? candidate.velLow : 0;
          const velHigh = Number.isFinite(candidate.velHigh) ? candidate.velHigh : 127;
          if (vel < velLow || vel > velHigh) continue;   // sin cambiar de dinámica por el camino
          const shift = Math.abs(midi - candidate.midi);
          if (shift <= mejorShiftFuera - 3) { alternativa = candidate; mejorShiftFuera = shift; }
        }
        if (alternativa) return alternativa;
      }
      return bestZona;
    }

    // Fallback: por MIDI solo (ignorar velocity), misma preferencia de menor pitch-shift.
    bestZona = null; bestShift = Infinity; bestSpan = Infinity;
    for (let i = 0; i < sampleMap.length; i++) {
      const candidate = sampleMap[i];
      const min = Number.isFinite(candidate.midiMin) ? candidate.midiMin : candidate.midi;
      const max = Number.isFinite(candidate.midiMax) ? candidate.midiMax : candidate.midi;
      if (midi >= min && midi <= max) {
        const shift = preferRoot ? Math.abs(midi - (Number.isFinite(candidate.midi) ? candidate.midi : (min + max) * 0.5)) : Math.abs(midi - (min + max) * 0.5);
        const span = Math.max(1, max - min);
        if (shift < bestShift || (shift === bestShift && span < bestSpan)) {
          bestZona = candidate; bestShift = shift; bestSpan = span;
        }
      }
    }
    if (bestZona) return bestZona;
  
    // ÚLTIMO RECURSO: ninguna zona cubre esta nota. Se coge la más cercana, pero RESPETANDO
    // LA CAPA DE VELOCIDAD, que es lo que faltaba. Con el banco reducido (modo lite: se
    // conservan menos notas, todas sus capas) casi la mitad de las notas caen aquí, y como
    // este bucle solo miraba la distancia MIDI devolvía la primera zona del mapa a esa
    // distancia — la capa pp. Medido en el sax de jazz: tocando a velocity 121 (fortísimo),
    // la nota 60 sonaba con sax_59_PP. Resultado audible: en una escala, las notas con
    // muestra propia salen ff y las intermedias pp, alternando de carácter nota sí nota no.
    // Eso es lo que la sonda de timbre venía detectando como "filo" irregular del banco.
    let best = null;
    let bestDist = Infinity;
    let bestCubreVel = false;
    for (let i = 0; i < sampleMap.length; i++) {
      const candidate = sampleMap[i];
      const dist = Math.abs(midi - candidate.midi);
      const velLow = Number.isFinite(candidate.velLow) ? candidate.velLow : 0;
      const velHigh = Number.isFinite(candidate.velHigh) ? candidate.velHigh : 127;
      const cubreVel = vel >= velLow && vel <= velHigh;
      // Primero la nota más cercana; a igual distancia, la que corresponde a la dinámica.
      const mejor = !best
        || dist < bestDist
        || (dist === bestDist && cubreVel && !bestCubreVel);
      if (mejor) { best = candidate; bestDist = dist; bestCubreVel = cubreVel; }
    }
    return best || sampleMap[0];
  }

  window.pickNearestSampleZoneFromBank = pickNearestSampleZoneFromBank;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] pickNearestSampleZoneFromBank cargado');
})();
