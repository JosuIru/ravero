/**
 * AUTO-MIGRATED: pickNearestInstrumentSampleZone (Fase 3)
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
  function alternarZonaSiNotaRepetida(elegido, midi, vel, sampleMap, claveBanco) {
    if (!elegido || window.SAMPLE_ROUND_ROBIN === false) return elegido;
    // BAJO EXCLUIDO (oído 2026-07-10 "el bajo se tropieza, falla alguna nota"):
    // la línea de bajo pide CONSISTENCIA — la muestra vecina re-afinada cambia
    // ataque/nivel en mitad del walking y suena a nota fallada. La metralleta
    // de nota repetida molesta en leads/guitarras, no en el grave.
    if (/(bass|sub|808|upright)/.test(String(claveBanco).toLowerCase())) return elegido;
    // Timbres SOSTENIDOS (cuerda frotada, viento, caña libre): el swap a una zona vecina
    // RE-AFINADA por playbackRate se oye como DESAFINACIÓN en una nota mantenida (en pluck/
    // guitarra el transitorio lo disimula, por eso siguen dentro). El violín tiene muestra por
    // nota → estirarla +3st era el "celta desafinado" reportado a oído. Se excluyen del round-
    // robin como el bajo.
    // + METALES y CUERDA PULSADA DE COLA LARGA (2026-08-25, "el sitar suena raro en
    // indian"): trompeta/trombón/tuba/trompa son viento sostenido — el mismo criterio que
    // ya excluía sax y clarinete, se habían quedado fuera. Y el sitar (con oud, qanun,
    // santur, dantranh, saz, tanpura) tiene cuerdas simpáticas y ~3 s de cola: no hay
    // transitorio que disimule el swap. El caso que lo destapó fue además CRUZADO: esta
    // memoria es POR BANCO, así que en los géneros heterofónicos (indian/arabic dobla
    // `instrument` al unísono del lead) la 2ª voz repite la nota que la 1ª acaba de tocar
    // y el RR le daba la zona VECINA — la misma nota sonando a la vez desde dos zonas con
    // estirones distintos (medido: nota 65 por sitar_67d a −2 y por sitar_64 a +1).
    if (/(violin|viola|cello|contrabass|fiddle|erhu|strings|sax|clarinet|oboe|bassoon|flute|whistle|txistu|recorder|ney|nay|kawala|bansuri|bagpipe|mizmar|zurna|accordion|harmonium|organ|sitar|tanpura|qanun|santur|dantranh|oud|saz|trumpet|trombone|tuba|horn)/.test(String(claveBanco).toLowerCase())) {
      return elegido;
    }
    if (Array.isArray(elegido.layers) && elegido.layers.length > 1) return elegido;
    if (!Array.isArray(sampleMap) || sampleMap.length < 2) return elegido;
    const previa = memoriaNotaRepetida.get(claveBanco);
    const repeticiones = (previa && previa.midi === midi) ? previa.repeticiones + 1 : 0;
    memoriaNotaRepetida.set(claveBanco, { midi, repeticiones });
    if (repeticiones === 0 || repeticiones % 2 === 0) return elegido;
    const raizDe = (c) => (Number.isFinite(c?.midi) ? c.midi
      : (Number.isFinite(c?.midiMin) ? c.midiMin : midi));
    // ZONAS DERIVADAS FUERA DEL ROUND-ROBIN (2026-08-25, oído: "el sitar suena raro en
    // indian"). Este mecanismo existe para que una nota repetida no salga clónica, y su
    // premisa es que la zona vecina sea OTRA GRABACIÓN. En los bancos densificados con
    // rubberband (densify-bank.py: sitar, ney, celesta, clavinet, organ, folk-harp, harp,
    // rhodes, marimba… ya más de 25) las vecinas se llaman `<banco>_<midi>d` y NO son otra
    // toma: son la misma muestra desplazada. Alternar con ellas no aporta variedad de
    // interpretación — solo vuelve a estirar por playbackRate lo que ya venía estirado, y
    // el resultado es que la misma nota cambia de color y de afinación entre repeticiones.
    // Medido en el quienSono() del usuario en indian: la nota 68 servida por sitar_64
    // (+4 st), sitar_67d (+1) y sitar_69d (−1) en el mismo minuto, y la 56 por sitar_52
    // (+4) y sitar_55 (+1). En un instrumento de cuerdas simpáticas y cola larga eso se
    // oye como desafinación, no como expresividad.
    // Se filtran por NOMBRE DE ARCHIVO porque es lo que distingue a una derivada de una
    // toma real; un banco de grabaciones múltiples sigue rotando como siempre.
    const esZonaDerivada = (c) => /_\d+d\.[a-z0-9]+$/i.test(String((c && c.file) || ''));
    // UN SEMITONO, NO CUATRO (2026-09-07, oído en country: "suena estirado y mal"; medido
    // con registro-y-estirado: acero rate p90 1,19 = +3 st con zonas cada 3 st, banjo 0,84-1,12
    // con zonas cada semitono, y CERO bucles — no era nota alargada, era ESTO). El strum repite
    // las mismas tres notas todo el compás y cada repetición impar salía por una zona vecina
    // re-afinada; con tope 4 y rotación por TODAS las alternativas, la guitarra sonaba una de
    // cada dos veces estirada 3 st y el banjo hasta 4 — timbre y duración cambiados. Una
    // "otra toma" de verdad está a ≤1 st (o es la misma nota en RR); más lejos ya no es
    // variedad, es desafinación. Knob: window.ROUND_ROBIN_MAX_ST (def 1; antes 4).
    const topeSemitonosRR = Number.isFinite(Number(window.ROUND_ROBIN_MAX_ST)) ? Number(window.ROUND_ROBIN_MAX_ST) : 1;
    const alternativas = sampleMap.filter((c) => c && c !== elegido
      && !esZonaDerivada(c)
      && Math.abs(midi - raizDe(c)) <= topeSemitonosRR
      && vel >= (Number.isFinite(c.velLow) ? c.velLow : 0)
      && vel <= (Number.isFinite(c.velHigh) ? c.velHigh : 127));
    if (!alternativas.length) return elegido;
    alternativas.sort((a, b) => Math.abs(midi - raizDe(a)) - Math.abs(midi - raizDe(b)));
    return alternativas[((repeticiones - 1) >> 1) % alternativas.length];
  }

  // HISTÉRESIS DE CAPA — gemelo de pick-sample-from-bank.js (ver allí el porqué extendido):
  // la velocity de una frase oscila y cada cruce de umbral cambiaba el TIMBRE, de ahí el
  // "parece que no saben tocar". Se estabiliza la velocity de ELECCIÓN, no el nivel de salida.
  // ANCLA COMPARTIDA POR LAS DOS RUTAS (2026-08-16). Cada fichero tenía su propio Map, y
  // mientras el ancla se congelaba daba igual: las dos guardaban el mismo valor para
  // siempre. En cuanto el ancla pasó a DERIVAR, los dos mapas empezaron a desincronizarse
  // —basta con que una ruta se llame más veces que la otra— y check:zonepick lo cazó al
  // instante: 34 notas de bass-electric eligiendo capas distintas según quién preguntara.
  // Es el mismo concepto (última velocidad por banco), así que es UN solo estado.
  const ultimaVelocidadDelMapaGlobal = (window.__anclaDeCapaPorBanco = window.__anclaDeCapaPorBanco || new Map());
  function velocidadEstabilizadaGlobal(vel01, claveBanco) {
    if (window.LAYER_HYSTERESIS === false) return vel01;
    const margen = Math.max(0, Math.min(40, Number(window.LAYER_HYSTERESIS_MARGIN) || 18));
    const previa = ultimaVelocidadDelMapaGlobal.get(claveBanco);
    const efectiva = (Number.isFinite(previa) && Math.abs(vel01 - previa) <= margen) ? previa : vel01;
    // EL ANCLA DERIVA — copia EXACTA del criterio de pick-sample-from-bank (ver allí la nota
    // larga: guardar la efectiva dejaba el banco clavado en una sola capa para siempre).
    // Las dos rutas TIENEN que hacer lo mismo: check:zonepick compara sus resultados nota a
    // nota y cazó la divergencia en cuanto cambié una sola de las dos — bass-electric en 34
    // notas. Si se toca una, se toca la otra.
    const anclaNueva = Number.isFinite(previa) ? previa + (vel01 - previa) * 0.35 : vel01;
    ultimaVelocidadDelMapaGlobal.set(claveBanco, anclaNueva);
    return efectiva;
  }

  function pickNearestInstrumentSampleZone(midi, velocity = 0.78) {
    // Mismo umbral que en pick-sample-from-bank: layerVelocity llega en 0-1 pero puede pasar
    // de 1, y con `<= 1` esos valores caían a vel=1 = capa pp. La nota que más fuerte quería
    // sonar era la que peor sonaba.
    const velCruda = Math.max(0, Math.min(127, Math.round(velocity <= 1.5 ? velocity * 127 : velocity)));
    // NOMBRE REAL del banco, no la cadena "loaded" (07-27). El round-robin de zona tiene dos
    // exclusiones deliberadas —el BAJO (la muestra vecina re-afinada suena a nota fallada en
    // mitad del walking) y los timbres SOSTENIDOS (violín/cello/sax/flauta/gaita/órgano: en una
    // nota mantenida el re-afinado se oye como DESAFINACIÓN)— y las dos se aplican mirando la
    // clave del banco con un regex. Pasando "loaded", ese regex NO PODÍA COINCIDIR NUNCA, así
    // que en la ruta del banco global cargado —la más común— ambos guards eran letra muerta y
    // el violín seguía saltando a zonas vecinas estiradas hasta 4 semitonos.
    // Cazado midiendo con scripts/eval/instrument-timbre-probe.js: la MISMA nota repetida daba
    // hasta 30 puntos de diferencia de filo entre tomas, y la inestabilidad se concentraba
    // justo en el tramo con zonas vecinas re-afinables. El sello __instrumentSampleMapBank es
    // el que estampa sampler-bank-loading al terminar la carga (la fuente de verdad de qué
    // banco ES el mapa global; el slot del state puede ir por delante durante la carga).
    const bancoDelMapaGlobal = window.__instrumentSampleMapBank
      || (window.state && window.state.instrumentSamplerBank) || "loaded";
    const vel01 = velocidadEstabilizadaGlobal(velCruda, String(bancoDelMapaGlobal));
    return alternarZonaSiNotaRepetida(elegirZonaMasCercana(midi, vel01 / 127), midi, vel01,
      instrumentSampleMap, String(bancoDelMapaGlobal));
  }

  function elegirZonaMasCercana(midi, velocity = 0.78) {
    if (!instrumentSampleMap.length) return null;
    // Normalizar velocity a rango 0-127 (si viene como 0-1, multiplicar por 127)
    const vel = Math.max(0, Math.min(127, Math.round(velocity <= 1 ? velocity * 127 : velocity)));
  
    // CRITERIO UNIFICADO CON pick-sample-from-bank.js (07-27): esta ruta —la del banco
    // GLOBAL cargado, que es la que usa trigger-one-shot cuando activeRealBank === loadedBank—
    // se quedó con el criterio VIEJO (menor span + centro más cercano) cuando la ruta del banco
    // cacheado se corrigió a menor PITCH-SHIFT el 07-21. Lo que se oye es el estiramiento
    // respecto al ROOT de la muestra, no el span ni el centro: con zonas SOLAPADAS ganaba una
    // zona estrecha de root lejano y el sample salía estirado = "gomoso / como otra cosa".
    // Medido sobre los 67 manifests (scripts/audit/zone-pick-divergence.js): 14 bancos
    // divergían, el peor el cello (58.7% de las notas, hasta +7 semitonos de más), luego
    // fm-piano/piano/rhodes/harp/órgano/guitarra nylon. Violín y trompeta NO: tienen zona por
    // nota, ahí ambos criterios coinciden.
    const preferirRaiz = true;
    const raizDeZona = (candidate, min, max) => (Number.isFinite(candidate?.midi)
      ? candidate.midi : (min + max) * 0.5);
    // Una pasada por criterio de filtro: con velocity primero, ignorándola después.
    const buscarEnRango = (respetarVelocity) => {
      let mejorZona = null;
      let mejorEstiramiento = Infinity;
      let mejorSpan = Infinity;
      for (let i = 0; i < instrumentSampleMap.length; i += 1) {
        const candidate = instrumentSampleMap[i];
        const min = Number.isFinite(candidate?.midiMin) ? candidate.midiMin : candidate.midi;
        const max = Number.isFinite(candidate?.midiMax) ? candidate.midiMax : candidate.midi;
        if (!Number.isFinite(min) || !Number.isFinite(max) || midi < min || midi > max) continue;
        if (respetarVelocity) {
          const velLow = Number.isFinite(candidate?.velLow) ? candidate.velLow : 0;
          const velHigh = Number.isFinite(candidate?.velHigh) ? candidate.velHigh : 127;
          if (vel < velLow || vel > velHigh) continue;
        }
        const estiramiento = preferirRaiz
          ? Math.abs(midi - raizDeZona(candidate, min, max))
          : Math.abs(midi - (min + max) * 0.5);
        const span = Math.max(1, max - min);
        if (estiramiento < mejorEstiramiento || (estiramiento === mejorEstiramiento && span < mejorSpan)) {
          mejorZona = candidate;
          mejorEstiramiento = estiramiento;
          mejorSpan = span;
        }
      }
      return mejorZona;
    };
    const conVelocity = buscarEnRango(true);
    if (conVelocity) {
      // RAÍZ MUCHO MÁS CERCANA FUERA DEL RANGO (gemelo de pick-sample-from-bank.js, ver allí
      // el porqué extendido): las zonas solo se extienden hacia arriba, así que una nota no
      // podía ir a la raíz de abajo aunque la tuviera al lado — hasta 11 semitonos de
      // estiramiento en la guitarra nylon y 12 en el rhodes. Solo se corrige con ahorro ≥3
      // semitonos y sin cambiar de capa de dinámica.
      const raizDe = (c) => (Number.isFinite(c?.midi) ? c.midi
        : ((Number.isFinite(c?.midiMin) ? c.midiMin : midi) + (Number.isFinite(c?.midiMax) ? c.midiMax : midi)) * 0.5);
      const estiramientoActual = Math.abs(midi - raizDe(conVelocity));
      if (preferirRaiz && estiramientoActual >= 3) {
        let alternativa = null;
        let mejorFuera = estiramientoActual;
        for (let i = 0; i < instrumentSampleMap.length; i += 1) {
          const candidate = instrumentSampleMap[i];
          if (!Number.isFinite(candidate?.midi)) continue;
          const velLow = Number.isFinite(candidate?.velLow) ? candidate.velLow : 0;
          const velHigh = Number.isFinite(candidate?.velHigh) ? candidate.velHigh : 127;
          if (vel < velLow || vel > velHigh) continue;
          const shift = Math.abs(midi - candidate.midi);
          if (shift <= mejorFuera - 3) { alternativa = candidate; mejorFuera = shift; }
        }
        if (alternativa) return alternativa;
      }
      return conVelocity;
    }
    const sinVelocity = buscarEnRango(false);
    if (sinVelocity) return sinVelocity;

    // Último fallback (nota FUERA de toda zona): el más cercano por distancia al ROOT —el
    // estiramiento se mide desde la raíz de la muestra— y, a igualdad, el que CUBRE LA
    // VELOCIDAD pedida. Sin esa segunda condición se devolvía la primera zona del mapa a esa
    // distancia, que es la capa pp: con el banco reducido (modo lite) casi la mitad de las
    // notas caen aquí, así que una escala tocada fuerte alternaba ff en las notas con muestra
    // propia y pp en las intermedias. Ver el gemelo en pick-sample-from-bank.js.
    let best = null;
    let bestDistance = Infinity;
    let bestCubreVel = false;
    for (let i = 0; i < instrumentSampleMap.length; i += 1) {
      const candidate = instrumentSampleMap[i];
      const min = Number.isFinite(candidate?.midiMin) ? candidate.midiMin : candidate.midi;
      const max = Number.isFinite(candidate?.midiMax) ? candidate.midiMax : candidate.midi;
      const distance = preferirRaiz
        ? Math.abs(midi - raizDeZona(candidate, min, max))
        : Math.abs(midi - Math.max(min, Math.min(max, midi)));
      const velLow = Number.isFinite(candidate?.velLow) ? candidate.velLow : 0;
      const velHigh = Number.isFinite(candidate?.velHigh) ? candidate.velHigh : 127;
      const cubreVel = vel >= velLow && vel <= velHigh;
      const mejor = !best
        || distance < bestDistance
        || (distance === bestDistance && cubreVel && !bestCubreVel);
      if (mejor) { best = candidate; bestDistance = distance; bestCubreVel = cubreVel; }
    }
    return best || instrumentSampleMap[0];
  }

  window.pickNearestInstrumentSampleZone = pickNearestInstrumentSampleZone;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] pickNearestInstrumentSampleZone cargado');
  // COMPARTIDA (2026-09-03): pick-sample-from-bank.js usaba una copia idéntica de 57 líneas.
  window.alternarZonaSiNotaRepetida = alternarZonaSiNotaRepetida;
})();
