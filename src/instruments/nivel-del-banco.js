/**
 * NIVEL DEL BANCO — UN dueño de «cuánto suena este banco» por nota (2026-10-18, PLAN-DIEZ F2.6).
 * ================================================================================================
 * El plan pedía «un solo dueño del nivel por pista». Medido el 10-18 con la traza de escritores
 * (ska, country, trance): el FADER ya tenía uno por familia (capasPorSeccionDeBanda en las bandas,
 * respiracionDeCapasMelodicas en los electrónicos) y dos recortes dentro de setChannelVolume. Los
 * varios dueños estaban un piso más abajo, en la ganancia de cada nota de sample: el makeup por
 * familia de instrumento, el empujón de fusión, la compensación del arpa, el trim medido por banco y
 * el trim del comping vivían repartidos en 175 líneas de reproducirVozSample y se multiplicaban sin
 * que nadie los viera juntos («0,43 × 0,3 = −17,8 dB antes de tocar el fader. Nadie miró las dos
 * cosas juntas», más abajo). Aquí están juntos, con su porqué, sin cambiar un número.
 *
 * DOS SALIDAS, NO UNA (por eso no es un solo número): `realBankMakeup` y `fusionSampleMakeup` solo
 * escalan el PICO de la nota (al sostén llegan atados al pico en los sostenidos y el bajo);
 * `harpNoteCompensation`, `bankLoudnessTrim` y `rhythmCompTrim` escalan pico Y sostén, y el trim del
 * comping va además post-ampli en las guitarras. reproducirVozSample los aplica donde siempre.
 * La cadena por nota queda: nota (ataque × velocity) · NIVEL DEL BANCO · objetivo del género
 * (mix-target-table, el que decide) · fader de la pista. `npm run nivel:bancos` imprime el
 * compuesto por banco (gainMul × makeup × trim) en dB.
 */
(function () {
  'use strict';

  // La GANANCIA DEL PERFIL del banco (gainMul de sampler-banks), con la excepción de la gaita solista
  // celta. Va aparte de factores() porque entra por la VELOCITY (con su techo y su suelo) y después la
  // doman, por nota, los agudos de gaita y de cuerda y el trim de la muestra (eso sigue en
  // reproducirVozSample: es registro, no nivel del banco).
  function gananciaDelPerfil({ bankProfile, activeRealBank, generoActual, generoDelInterprete, isSupportPadVoice }) {
    let bankGain = clamp(Number(bankProfile?.gainMul) || 1.02, 0.25, 3.0);
    // GAITA como LEAD celta: su gainMul vivo es 0.3 (curado para INGRAVIDEZ, donde debe sonar
    // lejana/apagada). Pero la gaita es el LEAD de varias recetas celtas (pipe-march/muiñeira/
    // highland-fling) → ahí queda MUDA (más baja que el bass). La subimos a nivel de lead SOLO en
    // celta (ingravidez intacta). 1.6 la dejaba demasiado incisiva en registros altos; 1.25
    // mantiene presencia sin empujar tanto el limiter. Flag window.CELTA_BAGPIPE_LEAD_GAIN.
    if ((generoDelInterprete || generoActual) === "celtic" && !isSupportPadVoice && /bagpipe/.test(String(activeRealBank || ""))) {
      const bpGain = Number(window.CELTA_BAGPIPE_LEAD_GAIN);
      bankGain = Number.isFinite(bpGain) ? clamp(bpGain, 0.3, 3) : 1.25;
    }
    return bankGain;
  }

  // Lo que escala el PICO de la nota: makeup por familia y empujón de fusión. De paso decide si el banco
  // admite el trim medido (los que ya llevan un makeup calibrado a oído no lo acumulan).
  function makeupDelPico({ activeRealBank, generoActual, generoDelInterprete, isSupportPadVoice, isBassSample, requestedTrackId }) {
    // El solista se reconoce por quien canta (RepartoDePapeles.generoDelInterpreteEn): la gaita o el arpa celtas
    // del alma sobre otra base son tan solistas como en celta.
    const generoDelSolista = generoDelInterprete || generoActual;
    // Makeup adicional para bancos REALES melódicos (sample intrínsecamente
    // silencioso). Sube el oud/ney a un nivel audible sobre el beat.
    // Los bancos de VIENTO/METAL modernos CC0 (U Iowa trumpet, VCSL sax/clarinet...)
    // vienen NORMALIZADOS (fuertes); el makeup 2.2 era para samples SF2 intrínsecamente
    // flojos (oud/ney). En los normalizados, 2.2 los empujaba contra el limiter →
    // SATURABA y el limiter los aplastaba (sonido "aplastado" + paradójicamente bajo).
    // El sax (VCSL Tenor) caía aquí → "se satura, suena bajo, mal igual que la trompeta".
    // Makeup menor (1.25) para todo viento/metal normalizado.
    const isLoudWindBrass = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass|sax|saxophone)/
      .test(String(activeRealBank || ""));
    const isTrumpetMakeup = /(trumpet|cornet|flugelhorn|fluegelhorn)/
      .test(String(activeRealBank || ""));
    const isBowedStringMakeup = /(violin|viola|cello|string)/.test(String(activeRealBank || ""));
    // FIDDLE SOLISTA: el violín como LEAD (celta/clásico) salía ~35% por debajo de los demás
    // leads — medido: su makeup TOTAL = gainMul(1.5)×realBankMakeup(1.35)=2.0 vs gaita 3.41 /
    // ney 3.12 / flauta 3.08. El 1.35 de "cuerda frotada" era para domar el COLCHÓN de cuerdas
    // (ensemble), pero hundía al fiddle protagonista ("el violín se oye bajo"). Al violín/fiddle
    // SOLO le damos makeup de lead (2.0, a la par de los demás); cello/viola/ensemble (backing)
    // se quedan en 1.35. Knob: window.FIDDLE_LEAD_MAKEUP (def 3.5).
    const isFiddleLeadMakeup = /(violin|fiddle)/.test(String(activeRealBank || ""));
    // El sample de violín VSCO es intrínsecamente FLOJO (como el bajo, que ya lleva makeup 3.6):
    // con 2.0 seguía "apenas audible" — medido a oído, necesita ~5 para mandar como lead. Knob
    // window.FIDDLE_LEAD_MAKEUP (rango amplio 1–7 para afinar a oído). Solo el violín/
    // fiddle SOLISTA (cello/ensemble se quedan en 1.35; ver isBowedStringMakeup).
    // NITIDEZ: 5.0→3.5 — con ×5 el fiddle empujaba el compresor del máster (comp 0.42) y el
    // limiter le planchaba el transitorio del arco ("no nítido"). Con el techo de brillo abierto
    // (STRING_LEAD_CEILING 7000) el violín se percibe más presente con menos nivel; si vuelve
    // el "se oye bajo", subir este knob antes que tocar el bus.
    const fiddleLeadMakeup = Number.isFinite(Number(window.FIDDLE_LEAD_MAKEUP))
      ? clamp(Number(window.FIDDLE_LEAD_MAKEUP), 1, 7) : 3.5;
    // CELLO COMO VOZ DE FUSIÓN (2026-08-27, "el cello casi ni se escucha"): el violín
    // escapa del castigo bowed (1.35) por su ruta fiddle, pero el cello cruzado de
    // fusión caía al 1.35 — el makeup más bajo de toda la cadena (1.35×1.25 ≈ 1.7
    // frente a 3.5 del fiddle). Mismo remedio que el fiddle celta: makeup de LEAD
    // cuando el cello es la voz de la canción. Knob: window.FUSION_CELLO_MAKEUP (1-7).
    // …Y CUANDO ES LA VOZ DE OTRO (2026-10-29): el chelo es la voz de cinematic en la mezcla (X + cinematic) y el
    // invitado del alma cuerda-épica en fusión; ahí no era la `lead` de la receta y caía al 1,35 del colchón.
    const generoVivoDelNivel = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
    const esCelloVozDeFusion = /cello/.test(String(activeRealBank || ""))
      && ((generoVivoDelNivel === "fusion"
        && /cello/.test(String((typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe()?.lead) || "")))
        || (!isSupportPadVoice && String(requestedTrackId || '') !== 'segunda_voz'   // la segunda voz acompaña: sin makeup de solista
          && !!generoDelInterprete && generoDelInterprete !== generoVivoDelNivel));
    const celloBowedMakeup = esCelloVozDeFusion
      ? (Number.isFinite(Number(window.FUSION_CELLO_MAKEUP)) ? clamp(Number(window.FUSION_CELLO_MAKEUP), 1, 7) : 3.2)
      : 1.35;
    // BAJO real (bass-electric/upright-bass): "apenas se escucha ni en solo" —
    // medido en vivo: pico de master 0.34 con el bajo soleado (la mezcla pega 0.9).
    // Es contenido casi todo <250 Hz: necesita MÁS makeup que un melódico para
    // percibirse igual de fuerte. Knob en vivo: window.BASS_SAMPLE_MAKEUP.
    const bassSampleMakeupRaw = Number(window.BASS_SAMPLE_MAKEUP);
    // 3.6→2.4 (A OÍDO 2026-07-11, "el bajo eléctrico LO TAPA TODO"): el ×3.6
    // (+11 dB) era de la era "apenas se escucha", ANTERIOR a normalizar todos
    // los melódicos a −17.5 — quedó obsoleto y el bajo atronaba incluso tras
    // los trims de gainMul (medido +3.4-4.9 dB sobre drums; el compresor del
    // máster devuelve parte de los recortes de gainMul, el makeup es la
    // palanca honesta). Knob en vivo: window.BASS_SAMPLE_MAKEUP (1-7).
    // EL MAKEUP ERA IGUAL PARA TODOS LOS BAJOS, Y SUS BANCOS NO SUENAN IGUAL (2026-08-10).
    // El bajo de jazz medía +11,9 dB sobre su objetivo (ATRONA) TENIENDO YA el recorte máximo
    // de la tabla objetivo (−6): el gobierno no llegaba porque el exceso venía del material.
    // Medida de loudness de los propios ficheros (ffmpeg volumedetect, 14 muestras por banco):
    //     upright-bass         media −16,0 dB   ← 10,4 dB por encima de sus hermanos
    //     bass-electric        media −26,4 dB
    //     bass-electric-muted  media −23,4 dB
    // Los picos son casi iguales (−1,4 / −2,4 / −2,0): están normalizados a PICO, no a energía,
    // y el contrabajo pizzicato tiene mucho más cuerpo sostenido. Con un makeup único, el
    // upright entra 10 dB por delante de los demás.
    // Se compensa por banco, no tocando el makeup general (que está calibrado a oído: el
    // usuario dejó 2.2 en un A/B). Se corrige ~7 de los 10,4 dB medidos, deliberadamente corto:
    // un contrabajo en jazz debe tener cuerpo. Knob UPRIGHT_BASS_TRIM.
    const trimPorBancoDeBajo = (() => {
      const banco = String(activeRealBank || "");
      if (!/^upright-bass/.test(banco)) return 1;
      // En country el contrabajo es el suelo del boom-chick, no un pizzicato de combo: sin recorte (2026-10-28,
      // medido con demucs contra la referencia de outlaw: bajo 12 dB por debajo de la referencia; ver mix-target-table `country`).
      if (generoActual === "country") return 1;
      const knob = Number(window.UPRIGHT_BASS_TRIM);
      return Number.isFinite(knob) ? clamp(knob, 0.1, 1) : 0.45;   // −7 dB
    })();
    const bassSampleMakeup = (Number.isFinite(bassSampleMakeupRaw)
      ? clamp(bassSampleMakeupRaw, 1, 7)
      : 2.2) * trimPorBancoDeBajo; // 2.4→2.2: A/B EN VIVO del usuario 2026-07-11 ("mejor así, deja 2.2")
    // GAITA como LEAD celta: igual que el fiddle, el sample FreePats es flojo y caía al makeup
    // genérico 2.2 → con su bankGain 1.6 daba makeup total ~3.5, la MITAD que el fiddle (5.0).
    // "La gaita se oye baja". Makeup de lead a la par del fiddle. Knob window.CELTA_BAGPIPE_MAKEUP.
    const isBagpipeLead = generoDelSolista === "celtic" && !isSupportPadVoice
      && /bagpipe/.test(String(activeRealBank || ""));
    const bagpipeLeadMakeup = Number.isFinite(Number(window.CELTA_BAGPIPE_MAKEUP))
      ? clamp(Number(window.CELTA_BAGPIPE_MAKEUP), 1, 7) : 1.75;   // 2.2 con bankGain 1.25 seguía chillón en gaitas rápidas; mejor menos nivel y más hueco.
    // ARPA (folk-harp) como LEAD celta: plucked y floja (gainMul por defecto × makeup genérico
    // 2.2 ≈ la mitad que el fiddle 5.0) → "apenas se oye". Makeup de lead a la par. Solo el arpa
    // SOLISTA (no pad). Knob window.CELTA_HARP_MAKEUP (def 4.0).
    const isHarpLead = generoDelSolista === "celtic" && !isSupportPadVoice
      && /harp/.test(String(activeRealBank || ""));
    const harpLeadMakeup = Number.isFinite(Number(window.CELTA_HARP_MAKEUP))
      ? clamp(Number(window.CELTA_HARP_MAKEUP), 1, 7) : 4.0;
    const realBankMakeup = (activeRealBank && activeRealBank !== "none")
      ? (isBassSample ? bassSampleMakeup : (isBagpipeLead ? bagpipeLeadMakeup : (isHarpLead ? harpLeadMakeup : (isTrumpetMakeup
        ? (Number.isFinite(Number(window.TRUMPET_SAMPLE_MAKEUP)) ? clamp(Number(window.TRUMPET_SAMPLE_MAKEUP), 1, 3) : 1.55)
        : (isLoudWindBrass ? 1.25 : (isFiddleLeadMakeup ? fiddleLeadMakeup : (isBowedStringMakeup ? celloBowedMakeup : 2.2)))))))
      : 1;
    // FUSIÓN (oído 08-26 "todos los instrumentos de samples suenan por debajo"): en el
    // género híbrido los presets synth (pluck/dark-chord/arp/sub) salen CALIENTES y los
    // bancos reales, con sus makeups curados para géneros de banda, quedan debajo al
    // mismo fader. Empujón de GÉNERO encima del makeup por banco — una palanca, un knob,
    // sin tocar las curas por banco. Knob: window.FUSION_SAMPLE_MAKEUP (def 1.3, 1-2).
    // SOLO MELÓDICOS (08-26 "el bajo tapa y sigue sucio"): la primera versión empujaba
    // TAMBIÉN los bancos de bajo (+1.2 dB al que ya tapaba = graves sucios) mientras la
    // trompeta seguía relativamente igual. El bajo tiene su makeup propio curado
    // (BASS_SAMPLE_MAKEUP): queda fuera; los melódicos suben a 1.25.
    const fusionSampleMakeup = (activeRealBank && activeRealBank !== "none" && !isBassSample
      && String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase() === "fusion")
      ? clamp(Number.isFinite(Number(window.FUSION_SAMPLE_MAKEUP)) ? Number(window.FUSION_SAMPLE_MAKEUP) : 1.7, 1, 3)
      : 1;
    // 1.25 -> 1.7 y techo 2 -> 3 (2026-08-27, "tampoco se escucha la guitarra / estan muy
    // bajos, bug recurrente"): esta sesion calento los sintes TRES veces (suciedad 1.40,
    // drive 8, unisono 1.20, cola/sosten arriba) y el empujon de samples se quedo atras —
    // el desnivel volvia con cada instrumento (cello, guitarra…). Una palanca general,
    // no un makeup por instrumento (el juego del topo).
    const bankTrimEligible = !isBassSample && !isBagpipeLead && !isHarpLead && !isFiddleLeadMakeup;
    return { realBankMakeup, fusionSampleMakeup, bankTrimEligible };
  }

  // LA FALSETA, DELANTE DEL RASGUEO (2026-12-26, el usuario oyendo flamenco: «parece que no suena la guitarra solista
  // mucho… los solos se escuchan muy bajos»). Medido con eval:balance, cada pista sola, tres canciones: el solista a
  // −38/−40 dB y el rasgueo a −25/−29, o sea 11-13 dB por debajo de quien le acompaña, con el fader ya arriba (0,9-1,0
  // de protagonista). La causa está en el banco: la falseta y el rasgueo tocan LAS MISMAS muestras, pero guitar-spanish
  // lleva gainMul 0,55 y guitar-flamenca 1,72 (10 dB), y el rasgueo son además cuatro a seis cuerdas a la vez contra una.
  // +6 dB a quien canta en flamenco, sea la española o el invitado (el oud medía lo mismo); el rasgueo no se toca.
  // …Y EN EL SOLO DE FALSETA, QUE LLENE ELLA EL SITIO (2026-12-26, misma queja: «los solos se escuchan muy bajos»).
  // Medido en el máster, por secciones (bulería): el cuerpo de la canción a −16,9 dB y el solo de falseta —palmas y
  // cajón callan, el rasgueo queda en un golpe fantasma— a −29,2: el momento en que la guitarra se luce era el más
  // flojo de la canción, doce decibelios por debajo. La guitarra sola no tiene que igualar a la banda entera, pero
  // sí sostener la canción: +3 dB a la falseta siempre (×2 → ×2,8) y otros +5 mientras dura su solo.
  function nivelDeLaFalseta(genero, pista) {
    if (genero !== 'flamenco') return 1;
    // …Y EL RASGUEO DE LA ENTRADA, +6 dB (2026-12-27, el usuario: «dales a las dos, a la entrada y a la vuelta»). Con
    // la falseta ya al nivel de su solo, la entrada seguía ocho decibelios bajo el cuerpo en su portátil (−28,7 contra
    // −20,4 en una bulería): quien faltaba era el acompañamiento, que entra a media voz y sin cajón ni palmas que lo
    // arropen. Solo en la entrada; en el cuerpo de la canción el rasgueo ya va sobrado y no se toca.
    if (String(pista || '') === 'guitar_rhythm') {
      return (typeof state !== 'undefined' && state && String(state.autoComposerMacroPhase || '').toLowerCase() === 'intro') ? 2 : 1;
    }
    if (String(pista || '') !== 'lead') return 1;
    // La fase se lee aquí y ahora, no de la bandera del solo (2026-12-26, medido en el portátil del usuario: la bandera
    // se pone en el repaso de cada compás y llegaba uno tarde — el primer compás del solo sonaba sin la subida y el
    // primero de la sección siguiente todavía la llevaba).
    const fase = (typeof state !== 'undefined' && state) ? String(state.autoComposerMacroPhase || '').toLowerCase() : '';
    // LA ENTRADA ES TAMBIÉN DE LA GUITARRA (misma fecha): abre ella casi sola —medido: en los primeros 45 segundos de
    // una soleá solo suenan la falseta y el rasgueo— y en la web esos compases salían a −33/−38 dB, nueve por debajo del
    // cuerpo de la canción. Lleva el mismo nivel que en su solo, que es la misma situación: la guitarra sin la banda.
    // …y un punto más en la entrada (2026-12-27, ×6,5): allí no hay ni el bajo susurrando del solo, y con ×5 seguía
    // corta en el portátil del usuario. Los picos de la canción van a −5 dBFS: hay sitio.
    if (fase === 'intro') return 6.5;
    return (fase === 'break' || fase === 'breakdown') ? 5 : 2.8;
  }

  // Lo que escala PICO Y SOSTÉN: la compensación del arpa por registro, el trim medido por banco y el del comping.
  function factoresDelCuerpo({ activeRealBank, requestedTrackId, noteNorm }, bankTrimEligible) {
    // ARPA: el banco viene SIN normalizar entre zonas — medido en vivo: C3 pega
    // 1.67 ("notas graves como de guitarra altas") y E5 0.17 ("las agudas no se
    // escuchan") = ×10 de desequilibrio. Curva de compensación por nota calibrada
    // con esas medidas: aplana el registro a ~0.3-0.5 de pico.
    const harpNoteCompensation = (String(activeRealBank) === "harp")
      ? Math.max(0.14, Math.min(3.6, Math.pow(Math.max(0.05, noteNorm) / 0.45, 1.8)))
      : 1;
    // TRIM POR BANCO MEDIDO (sonda preset-loudness 2026-07-08, C4/vel 0.9/
    // página aislada por timbre): estos bancos quedaban ENTERRADOS bajo el
    // núcleo de la paleta (−22.5 dB): marimba −27.9, trumpet −29.1, harp −34.5,
    // strings-ensemble −42.5 (su ataque lento infla el déficit medido — trim
    // parcial). Compensamos ~la mitad del déficit, y SOLO cuando no manda un
    // makeup especial ya calibrado a oído (gaita/fiddle/arpa celta lead/bajos).
    // MAKEUP MEDIDO 2026-07-30 (los cinco de abajo). Método: eval:balance sobre 12 géneros en
    // tres pasadas, midiendo cada pista en solo y comparándola con la BATERÍA de su propio
    // género (referencia estable entre pasadas). Solo entran los que cumplen las tres cosas a
    // la vez: aparecen en ≥2 géneros, en ≥2 pasadas, y su mediana está ≥8 dB por debajo — el
    // propio código avisa de que entre pasadas del mismo género hay 6-8 dB de varianza, así
    // que por debajo de eso se estaría corrigiendo ruido.
    //
    //   piano-acoustic   −8,8 dB   blues, salsa, orchestral   (8 medidas, rango −16..−7)
    //   trombone         −9,5 dB   salsa, reggae              (5 medidas, rango −13..−4)
    //   strings-ensemble −8,5 dB   salsa, orchestral, classical
    //   clarinet        −10,0 dB   orchestral                 (2 pasadas; entra por ser justo
    //                                                          la queja de "clásica y orquesta")
    //   french-horn      −6,4 dB   orchestral, classical
    //
    // La corrección es de +3 a +4 dB, NO los 8-10 que dice la medida: parte del déficit es
    // legítimo (son roles de acompañamiento, deben ir por debajo del solista) y la varianza
    // aconseja quedarse corto antes que pasarse. Se ajusta a oído desde aquí.
    const BANK_LOUDNESS_TRIM_BY_BANK = {
      marimba: 1.4, trumpet: 1.5, harp: 1.45,
      "strings-ensemble": 1.8,   // ya lo tenía; su gainMul de 0.22 es aparte (ver sampler-banks)
      "piano-acoustic": 1.58,    // +4 dB
      trombone: 1.58,            // +4 dB
      clarinet: 1.41,            // +3 dB
      erhu: 2.0,                 // +6 dB, encima del gainMul 3,2 de sampler-banks (2026-10-26, «el erhu se oye muy bajo y queda tapado»: medido en el nodo del lead, −35,9 dB contra −22,4 de la flauta que le contesta)
      "french-horn": 1.41,       // +3 dB
    };
    const bankLoudnessTrimDeTabla = (bankTrimEligible)
      ? (Number(BANK_LOUDNESS_TRIM_BY_BANK[String(activeRealBank)]) || 1)
      : 1;
    // LA TRAVESERA EN EL DUB (2026-10-22, el usuario: «sube un poco el nivel de la flauta»). Al sustituir la
    // panflauta GM por la travesera real en asiandub (ASIANDUB_FLAUTA_REAL), el A/B a solas midió −3,9 dB de
    // nivel: el banco está calibrado como solista celta, con otro acompañamiento. +4 dB solo en asiandub, para
    // que el resto de géneros que la usan no se muevan. Knob: window.ASIANDUB_FLAUTA_TRIM (def 1.58; 1 lo apaga).
    const generoDeLaFlauta = String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase();
    // …SOLO CUANDO LA FLAUTA ES EL SOLISTA (2026-10-26): desde que la travesera también es la segunda voz (`instrument`, en
    // lugar de la panflauta), con +4 dB le pasaba 9 dB por encima al erhu solista de tabla-step.
    const flautaDeDubTrim = (bankTrimEligible && generoDeLaFlauta === 'asiandub' && String(requestedTrackId || '') !== 'instrument'
      && (String(activeRealBank) === 'transverse-flute' || String(activeRealBank) === 'transverse-flute-recta'))
      ? (Number.isFinite(Number(window.ASIANDUB_FLAUTA_TRIM)) ? Number(window.ASIANDUB_FLAUTA_TRIM) : 1.58)
      : 1;
    // EL ARPA QUE ACOMPAÑA NO ES EL ARPA SOLISTA (2026-11-10, el usuario en celta pipe-march: «el arpa suena muy alta,
    // tapa otros instrumentos»). El banco de concierto está calibrado de SOLISTA (gainMul 2,95 «subir el arpa» + el
    // trim 1,45 de arriba): es el banco con más ganancia de los noventa, 10 dB por encima del acordeón con el que se
    // turna el colchón de celta — y ahí no canta una línea, pulsa tríadas de tres cuerdas dos veces por compás. En las
    // pistas de colchón de celta va 9 dB más abajo; de solista (harp-air, planxty, ingravidez) no cambia.
    // MEDIDO en audio (pipe-march, cada pista sola, 53 s): con −6 dB el arpa daba −23,0 LUFS y pico −8,1 dBFS, o sea
    // unos −17 LUFS y pico −2 antes de tocarla: el nivel de la gaita solista (−16,2) con picos 6 dB más altos que
    // nadie. A −9 queda junto a la flauta que contesta (−25,8) y por encima de la guitarra de acompañamiento (−29,1).
    const generoDelArpa = String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase();
    const arpaDeColchonTrim = (String(activeRealBank) === 'harp' && /^(celtic|celta)$/.test(generoDelArpa)
      && /^(pad|chords)$/.test(String(requestedTrackId || ''))) ? 0.35 : 1;
    // …Y EL ACORDEÓN CON EL QUE SE TURNA (2026-11-10, misma medida): de colchón tiende dos notas de compás y medio sin
    // parar y, cada pista sola, medía −16,1 LUFS — lo mismo que la gaita solista (−16,2), con la flauta en −25,8 y la
    // guitarra en −29,1. Un colchón al nivel de quien canta lo tapa. Solo el colchón de celta; de solista no cambia.
    const acordeonDeColchonTrim = (String(activeRealBank) === 'accordion-real' && /^(celtic|celta)$/.test(generoDelArpa)
      && /^(pad|chords)$/.test(String(requestedTrackId || ''))) ? 0.5 : 1;
    const bankLoudnessTrim = bankLoudnessTrimDeTabla * flautaDeDubTrim * arpaDeColchonTrim * acordeonDeColchonTrim
      * nivelDeLaFalseta(generoDelArpa, requestedTrackId);
    // COMPING vs LEAD del MISMO banco (2026-07-10): guitar-electric-jazz lleva
    // gainMul 1.7 calibrado de SOLISTA (lead de blues) — como comping de jazz
    // ATRONABA (−25.7 medido) y la velocity no es palanca (capas normalizadas,
    // mapeo suave). Trim por ROL: el acompañante susurra, el solista no cambia.
    // Knob: window.RHYTHM_COMP_TRIM (def 0.42 ≈ −7.5 dB; =1 lo apaga).
    const rhythmCompTrim = (/rhythm|chord/.test(String(requestedTrackId || ""))
      // + guitar-electric-clean (2026-11-03, eval:balance): la limpia en el comping atronaba en todos los géneros que la usan para
      // acompañar — soul +11, ska +8,8, reggae +14 dB sobre su objetivo — y no estaba en esta lista. El mismo 0,6 que las otras.
      && /guitar-electric-jazz|guitar-classical|guitar-electric-clean/.test(String(activeRealBank || "")))
      // 1.0 → 0.42 → 0.3 → 0.6 (2026-07-31). La intención declarada de este trim es "el
      // acompañante susurra, el solista no cambia", y para eso 0,42 ya era mucho. Con 0,3 se
      // pasó de largo: medido en la sesión REAL del usuario, `guitar_rhythm` con el fader al
      // MÁXIMO (1,0) sale a −47,2 dB, o sea 32 dB por debajo de la percusión. Eso no es un
      // acompañante que susurra, es una pista muda — y es exactamente su queja, "se oyen muy
      // bajos aunque suba el volumen al máximo".
      // El trim se acumula MULTIPLICANDO con el gainMul del banco, que en estas dos guitarras es
      // el más bajo de toda la tabla (guitar-classical 0,43, guitar-spanish 0,55, frente a
      // 1,1-2,1 del resto): 0,43 × 0,3 = −17,8 dB antes de tocar el fader. Nadie miró las dos
      // cosas juntas. A 0,6 el comping queda 4,4 dB bajo el solista, que es un balance de
      // acompañamiento de verdad, en vez de 10,5.
      ? (Number.isFinite(Number(window.RHYTHM_COMP_TRIM)) ? Number(window.RHYTHM_COMP_TRIM) : 0.6)
      : 1;
    return { harpNoteCompensation, bankLoudnessTrim, rhythmCompTrim };
  }

  function factores(contexto) {
    const { realBankMakeup, fusionSampleMakeup, bankTrimEligible } = makeupDelPico(contexto);
    // La acústica que toca de solista por el guitarrista «dedos» no pasa por el ampli: lo que le falta lo dice el
    // modelo, por género y medido (guitarrista-de-la-cancion.js, nivelDelBancoPara). Fuera de ese caso, 1.
    const nivelDelGuitarrista = window.GuitarristaDeLaCancion && typeof window.GuitarristaDeLaCancion.nivelDelBancoPara === 'function'
      ? window.GuitarristaDeLaCancion.nivelDelBancoPara(contexto.requestedTrackId, contexto.activeRealBank) : 1;
    // LA ACÚSTICA DE ACERO, DIRECTA Y A SU NIVEL (2026-12-12). Iba por la cadena de la guitarra eléctrica y su nivel lo
    // ponía el drive del género: medida sola, −25 dB en country (limpia) y −15 en rock indie (apretada, cresta 12,6 en
    // vez de 20,6), y según el estado de esa cadena la misma canción de rock sonaba a −12 o a −20 LUFS. Ahora sale
    // directa, como el nylon y el banjo (trigger-one-shot), y pierde lo que la cadena le daba: 7,3 dB en country. Esto
    // se lo devuelve; en rock indie queda a −21,6 con el mismo pico de antes (la cadena ya no le aplasta la dinámica).
    const nivelDeLaAcusticaDeAcero = String(contexto.activeRealBank) === 'guitar-acoustic-steel' ? 2.3 : 1;
    return { realBankMakeup: realBankMakeup * nivelDelGuitarrista * nivelDeLaAcusticaDeAcero, fusionSampleMakeup, ...factoresDelCuerpo(contexto, bankTrimEligible) };
  }

  // EL SUELO ES DE LA NOTA, EL BANCO DESPUÉS (2026-12-19, aprobado por el usuario empezando por bossanova).
  // Los suelos de la nota —0,28 del pico, 0,25 y 0,18 del sostén— protegen a la nota fantasma, pero se aplicaban a
  // velocity × articulación × BANCO: en los bancos con gainMul < 1 (los normalizados por pico el 07-23) casi toda nota
  // topaba con el suelo y sonaba igual toques como toques. Medido con el banco de timbre (frase entera a fuerza 0,3 y 0,8):
  // nailon 0,5 dB y vibráfono 0,3 dB de diferencia; con el suelo antes del banco, 4,4 y 5,3. En bossanova el bajo, el
  // violão y el vibráfono tocaban a «velocidad» 0,28 exacta (traza). Es lo que el 09-29 declaró («suelo a la nota,
  // ganancias después») y quedó a medias: el banco seguía dentro.
  // REGLA (una línea): EL SUELO PROTEGE LA NOTA Y EL BANCO SOLO PUEDE BAJARLO, NUNCA SUBIRLO.
  //   · Banco FRÍO (gainMul < 1): el suelo se aplica a la nota y el banco multiplica DESPUÉS, así que baja el suelo con
  //     él y la nota suave vuelve a sonar más suave que la fuerte: vuelve la dinámica.
  //   · Banco CALIENTE (gainMul ≥ 1): el banco sigue DENTRO del suelo, como siempre: no levanta la nota fantasma por
  //     encima de 0,28. Con la regla «pura» (banco siempre después) las fantasmas de 62 bancos habrían subido hasta
  //     20·log(gainMul): rhodes +2,9 dB, erhu +9,5. Para todos ellos es byte a byte la fórmula anterior
  //     (nivel-del-banco.test.js lo comprueba con ===).
  // Un banco nuevo con gainMul < 1 la recibe solo, sin lista. Se desplegó en cinco lotes medidos (12-19, 1745190a1 …
  // 4d0ed6e3a): dónde un banco frío acompaña suave y debía seguir oyéndose, se compensó en la fila de mezcla del género
  // (mix-target-table) o, si TODOS sus usos tocan suave, subiendo su gainMul (cuerdas, xilófono: ver sampler-banks).
  // La darbuka no pasa por aquí (arabic-percussion y PercusionDeMuestras.tocarBuffer tocan su buffer sin suelo).
  //
  // Los suelos de la nota de reproducirVozSample (trigger-one-shot): la velocity final, la del pico, el banco que multiplica
  // tras los suelos del pico (1 en los calientes) y el sostén base.
  // El banco frío multiplica DESPUÉS de los dos suelos del pico: el 0,28 de la velocity y el 0,15 de la nota (samplePeak),
  // que también lo llevaba dentro. Con solo el primero fuera, la nota suave del violão (0,58 × 0,21 ≈ 0,12) topaba con
  // el 0,15 y volvía a sonar plana (traza de bossa, 12-19). Va en las ganancias de la voz, con su nombre en la traza.
  // CAMINO CALIENTE: es la llamada por nota más repetida del motor. Argumentos sueltos y UN objeto de resultado
  // reutilizado (el llamador lo desestructura al momento, en el mismo tick): cero objetos nuevos por disparo.
  const suelosDeLaNotaResultado = { finalVelocity: 0, velocidadDelPico: 0, bancoTrasElSuelo: 1, sostenDeLaNota: 0 };
  // `bancoEsFrio` lo decide la ganancia DEL PERFIL (gainMul del banco, la gaita celta a 1,25), no la de la nota: el trim
  // por muestra y la doma de agudos bajan el bankGain de algunas notas de bancos calientes (rhodes, piano) por debajo de 1,
  // y con el criterio en la nota sus fantasmas bajaban 0,1-0,4 dB (control del banco de timbre, 12-19).
  function suelosDeLaNota(velocity, velocityMul, bankGain, bancoEsFrio, sustain, realGuitarMode) {
    const resultado = suelosDeLaNotaResultado;
    const bancoDentroDelSuelo = bancoEsFrio ? 1 : bankGain;                    // lo caliente, dentro: no levanta la fantasma
    const bancoTrasElSuelo = bancoEsFrio ? Math.min(2.0, bankGain) : 1;        // lo frío, después: baja el suelo con él
    const fuerzaDeLaNota = clamp(velocity * velocityMul * bancoDentroDelSuelo, 0.12, 2.0);
    resultado.finalVelocity = clamp(velocity * velocityMul * bankGain, 0.12, 2.0);
    resultado.velocidadDelPico = Math.max(0.28, fuerzaDeLaNota);
    resultado.bancoTrasElSuelo = bancoTrasElSuelo;
    resultado.sostenDeLaNota = Math.max(realGuitarMode ? 0.14 : 0.18, sustain * Math.max(0.25, fuerzaDeLaNota)) * bancoTrasElSuelo;
    return resultado;
  }

  window.NivelDelBanco = { factores, gananciaDelPerfil, suelosDeLaNota };
})();
