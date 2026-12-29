/**
 * AUTO-MIGRATED: refreshAutoDjManagedClipMidi (Fase 3)
 */
(function() {
  'use strict';

  // LAS FAMILIAS TROCEADAS, por su nombre corto de siempre (2026-09-21).
  // Hasta hoy esto eran 98 wrappers de tres líneas —294 líneas— que el troceo de septiembre
  // dejó para no tocar ningún punto de llamada. Ninguno se usaba fuera de este archivo, así que
  // una desestructuración por familia hace el mismo trabajo: los puntos de llamada siguen
  // escritos igual y el enrutador pierde 274 líneas de andamiaje.
  const {
    capMelodicClipDensity,
    computeLeadStrongOnsets,
    computeLeadStrongOnsetsPorCompas,
    anclarSostenidasAlAcordeDelCompas,
    generarLeadConModelo,
  } = window.LeadConModelo;
  const {
    aplicarEcoDeToasting,
    generarHeterofoniaNey,
  } = window.IdiomasDeMundo;
  const {
    aplicarTecnicaDeGuitarraBanda,
    generarSkank,
    generarPompeGypsy,
    generarFingerpickingAcustico,
    generarChankFunk,
  } = window.GuitarrasDeClip;
  const {
    generarStabHipnotico,
    generarLinea303, opcionesDeLaSecuenciaDelLead,
    velocidadDeArpConForma,
    generarArpTrance,
    generarAcordeDeTechnoConCola,
    generarStabHouse,
    generarArpDeHouse,
  } = window.ElectronicaQuePulsa;
  const {
    generarTimbalesOrquestales,
    generarPercIndustrial,
    generarCampanaFunebre,
    generarLoopBoomBap,
  } = window.PercusionDeGenero;
  const {
    generarMontuno,
    generarCompingJazz,
    generarBatidaBossa,
    generarCompingJazzGuitarra,
    generarAcompClasico,
    generarColchonTenido,
  } = window.CompingDeClip;
  const {
    generarPadTrance,
    generarPadLiquido,
  } = window.ElectronicaQueSostiene;
  const {
    generarRasgueo: generarRasgueoFlamenco,
    ajustarPitchAlModo: ajustarPitchFlamencoAlModo,
    sanearClipFinal: sanearClipFlamencoFinal,
  } = window.FlamencoDeClip;
  const {
    generarRitmicaCountry,
    generarRitmicaPop,
    generarAcompanamientoFusion,
  } = window.RitmicasDeGenero;
  const {
    generarAcordes: generarAcordesBalkan,
    generarRespuestaBrass: generarRespuestaBrassBalkan,
    sanearAcordeonFinal: sanearAcordeonBalkanFinal,
    sanearVozMonofonica: sanearVozBalkanMonofonica,
  } = window.BalkanDeClip;
  const {
    generar: generarFraseFantasmalIngravidez,
  } = window.FraseFantasmalIngravidez;
  const {
    generar: generarSostenidosIngravidez,
    aplicarFantasmaAlLead: aplicarFantasmaIngravidezAlLead,
    sanearRoce: sanearRoceIngravidez,
  } = window.SostenidosIngravidez;
  const {
    generarConjunto: generarConjuntoCelta,
    aplicarDoblesCuerdasFiddle,
    generarTonadaReal: generarTonadaCeltaReal,
  } = window.CeltaDeClip;
  const {
    generarBajoBachNgram,
    aplicarJerarquiaBajoSecundario,
    elGraveLoLlevaElSintetico,
    existeLaPistaQueRecibeElGrave,
    aplicarFirmaOrbitaAlBajo,
    generarLineaDeBajo,
    generarRiffDeBajoBanda,
  } = window.BajoDeClip;
  const {
    generarMelodicoSecundario,
  } = window.MelodicoSecundario;
  const {
    aplicarSueloDeCuerdas: aplicarSueloDeCuerdasOrquestales,
    figuraDeCuerdaPara,
    figuraDeMetalesPara,
    figuraDeFuellePara,
    figuraDeSeccionPara,
    topeDeGolpePara,
    duracionDeGolpeDeFigura,
  } = window.SeccionOrquestalDeClip;
  const {
    generarDesdeClipNotes,
  } = window.ClipNotesGenerico;
  const {
    aplicarTemaDeCancionAlLead,
    generarFraseRealDeBanco,
    desplegarTemaReprise,
  } = window.FraseRealYTema;
  const {
    generarRitmicaDesdePatron,
  } = window.RitmicaDesdePatron;
  const {
    recortarSolapesDeVozUnica,
    suavizarDinamicaDeFrase,
    apartarseDelProtagonista,
    sostenerElColchon,
    aplicarDirectorDeFrasePorPapel,
    rellenarClipHastaSuDuracion,
    plegarRegistroDeCapasAgudas,
    doblarCuerdasSiEsSolistaDeGuitarra,
    digitarSiEsGuitarra,
    barrerCuerdasSiEsGuitarra,
    quitarUnisonosExactos,
  } = window.AcabadoSaneoYRegistro;
  const {
    aplicarStutterPreDrop,
    aplicarFinalDeBanda,
    pistaPortadoraDelTema,
    vozSuperiorSiEsPolifonico,
    aplicarTemaEnPortadora,
  } = window.AcabadoTemaYGancho;
  const {
    aplicarAireDeFinDeFrase,
    alternarRitmicaConElArp,
    resolverLaSuspensionDelClip,
    sostenerElPadEnVezDeReatacar,
    aplicarRespiracionOrquestal,
    aplicarDinamicaDeSeccion,
    aplicarCadenciaDePeriodo,
    aplicarAnticiposDeFrase,
    sostenerFinalesDeFrase,
    aplicarAcentoMetrico,
    aplicarLlamadaRespuestaInvitado,
    aplicarFraseoAlSalir,
  } = window.AcabadoFraseoYDinamica;

  // Las tablas viven en src/autodj/registro-y-atril-data.js (2026-09-21). Mismos nombres:
  // ningún uso de aquí abajo cambia.
  const {
    VOZ_DE_MOTIVO_POR_GENERO,
    REGISTRO_POR_GENERO_Y_ATRIL,
    NON_BAND_MODAL_PROG,
    NON_BAND_MODAL_PROG_PARTE_B,
    FLAMENCO_ALEGRIAS_PARTE_A,
    FLAMENCO_TANGUILLO,
  } = window.RegistroYAtrilData;
  window.VOZ_DE_MOTIVO_POR_GENERO = VOZ_DE_MOTIVO_POR_GENERO;

  // LOS AYUDANTES QUE VIAJAN FUERA (2026-09-14). Al sacar la familia ingravidez a su propio
  // archivo, tres funciones de este scope se quedaron aquí porque las usa media casa: la
  // semilla estable de variante, el acorde diatónico y la pregunta por la tercera menor.
  // UN namespace, no tres globals sueltas (plan antifrágil). Las declaraciones `function`
  // son hoisted, así que se pueden exponer aquí arriba aunque el cuerpo esté más abajo.
  window.UtilesDeClipMidi = {
    vDominanteEnMenor,
    semillaEstableDeVariante: stableClipVariantSeed,
    acordeDiatonicoDesde,
    escalaTieneTerceraMenor,
    // Los pide flamenco-de-clip.js (2026-09-14): si el solista ataca en ese paso —para no
    // rasguear encima de la falseta—, en qué compás musical va el clip y qué palo pide la
    // receta viva. El namespace crece, pero sigue siendo UN punto de contacto, no cuatro.
    leadAtacaEnPaso,
    compasMusicalDelClip,
    recetaVivaDeCancion,
    // Los pide comping-de-clip.js (2026-09-14): la conducción de voces entre acordes y la
    // guarda que separa las voces que se rozan a un semitono. Los usan además media docena
    // de sitios del monolito, por eso se quedan aquí y viajan por el namespace.
    voicingConducido,
    sinRocesDeSemitono,
    // Los piden electronica-que-pulsa.js y electronica-que-sostiene.js (2026-09-14): la raíz
    // por compás cuando hay progresión, el pliegue de registro del lead, si la raíz cae
    // dentro de la escala, el detector de roce con quien canta y la lista de voces que
    // cantan (que es tabla, no función, y por eso viaja igual por el namespace).
    raizPorCompasSiHayProgresion,
    aplicarPliegueRegistroLead,
    raizDentroDeLaEscala,
    construirDetectorDeRoceConMelodia,
    // Lo pide celta-de-clip.js (2026-09-14): qué banco toca de verdad esa pista, que es de
    // donde sale la ventana de registro del instrumento real.
    bancoEfectivoDePista,
    // Los piden ritmicas-de-genero.js (2026-09-14): la variación determinista del clip y la
    // conducción de voces del acorde.
    applyDeterministicClipVariation,
    // Lo piden las pasadas finales (cuerpo del colchón, pasada del virtuoso, sección que vuelve —
    // 2026-09-23, check:motorpuro): marcar el clip como reescrito sin que cada módulo del compositor
    // lea el reloj de pared. La dependencia del reloj vive en UN sitio, el que ya la tenía.
    marcarClipModificado(midiClip) { if (midiClip) midiClip.modifiedAt = Date.now(); },
    conducirVocesDelAcorde,
    // Lo pide la pasada de acabado (2026-09-14): la semilla musical del clip.
    semillaMusicalDelClip,
    // Los piden las rutas genéricas (clip-notes-generico.js, melodico-secundario.js,
    // lead-con-modelo.js, 2026-09-14): la segunda voz del power chord y la ventana de
    // registro del banco.
    segundaVozDelPowerChord,
    ventanaRegistroDeBanco,
    // VOCES_CANTANTES NO puede ir aquí: es `const` y se declara más abajo — leerla en este
    // punto es el TDZ que mató production-fx el 09-01. Se cuelga del namespace justo tras
    // su declaración.
  };


  // Parte A o B de la progresión modal del folk, decidida una vez por canción y compás.
  const parteBDecididaPorCompas = new Map();
  function compasMusicalDelClip(clip) {
    const local = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    // Dónde empezó la ventana vigente lo apunta run-bar-maintenance; si el transporte está antes, es de otra sesión.
    const inicioDeLaVentana = Math.max(0, Math.round(Number(state && state.autoComposerWindowStartBar) || 0));
    const transporte = Math.floor((Number(state && state.autoComposerTransportAbsoluteStep) || 0) / Number(window.STEPS));
    return transporte >= inicioDeLaVentana ? local + inicioDeLaVentana : local;
  }

  function semillaMusicalDelClip(clip) {
    return compasMusicalDelClip(clip) * 7 + (Number(clip && clip.durationBars) || 1) * 3;
  }

  // REPOSO = SILENCIO DE VERDAD, firmado en el CLIP (2026-07-30).
  // Escribía una nota real —Do4, velocity 1, con bandera `__intentionalRest`— para que el
  // silencio quedara "firmado" y no pareciera un clip roto. Dos problemas: la bandera no la
  // leía NADIE (una sola aparición en todo el repo, la que la escribía), y la nota SONABA:
  // el trigger sube la velocity al suelo de 0.05 (track-step-trigger:347 y :385), así que un
  // lead "callado" soltaba un Do4 al 5% en cada pasada del clip, con la altura clavada en 60
  // sea cual sea la tonalidad. Además envenenaba al gobernador de densidad, que cuenta como
  // candidata a toda voz con notas: una voz en reposo robaba plaza del presupuesto (y en el
  // valle, donde ahora mandan las voces ESCASAS, se ponía la primera de la cola).
  // La firma ya existía y es la buena: los dos llamadores hacen `traceComposition(...)` justo
  // después, que es el mecanismo de "silencio firmado por su generador" del proyecto.
  function escribirReposoIntencional(midiClip) {
    if (!midiClip) return;
    midiClip.notes = [];
    midiClip.__intentionalRest = true;   // informativo, en el CLIP: nunca suena
    midiClip.__silencioFirmado = true;   // la siembra y la salud no lo recomponen (autodj-arrangement-health.js)
    midiClip.modifiedAt = Date.now();
  }



  // DIÁLOGO LEAD↔ACOMPAÑAMIENTO, resuelto por compás: ¿el lead ataca en este paso del
  // clip? Usa el detalle por compás musical si está publicado (módulo la longitud del
  // clip del lead, que loopea); si no, el set plano legacy (el compás promedio). Es el
  // punto ÚNICO de lectura para rasgueo/respuestas/rítmicas — quien calla decide, esto
  // solo informa. false si no hay onsets publicados o el diálogo está apagado.
  function leadAtacaEnPaso(clip, stepEnClip, stepsPerBar) {
    const spb = Math.max(8, Number(stepsPerBar) || window.STEPS || 16);
    const pasoLocal = ((Math.round(stepEnClip) % spb) + spb) % spb;
    const detalle = state.autoComposerLeadOnsetsPorCompas;
    if (detalle && Number.isFinite(Number(detalle.base))
        && Array.isArray(detalle.compases) && detalle.compases.length) {
      const barMusical = compasMusicalDelClip(clip) + Math.floor(Math.round(stepEnClip) / spb);
      const numCompases = detalle.compases.length;
      const idx = (((barMusical - Number(detalle.base)) % numCompases) + numCompases) % numCompases;
      const compas = detalle.compases[idx];
      return Array.isArray(compas) && compas.includes(pasoLocal);
    }
    if (Array.isArray(state.autoComposerLeadOnsets) && state.autoComposerLeadOnsets.length) {
      return state.autoComposerLeadOnsets.includes(pasoLocal);
    }
    return false;
  }

  /**
   * CALIDAD DEL ACORDE POR GRADO — la 3ª y la 7ª que le tocan a ESTA raíz en la escala viva.
   * ==========================================================================
   * Un acompañamiento que usa siempre la misma 3ª (menor porque el género es menor) toca
   * mayor sobre el III y el VI, que en una escala menor son ACORDES MAYORES. Eso es el
   * "choque vertical" que se oía como guitarra en mayor y piano en menor a la vez. Aquí la
   * 3ª y la 7ª se calculan apilando TERCERAS DE LA ESCALA desde el grado de la raíz
   * (posiciones idx, +2, +4, +6), que es como se construye un acorde diatónico de verdad.
   *
   * Devuelve intervalos en semitonos desde la raíz: { tercera, septima }.
   * Si la raíz no pertenece a la escala (cromatismo, acorde prestado), se devuelven los
   * valores de CAÍDA que pasa el llamante — su intención por defecto.
   *
   * (Se perdió al migrar r258/r259: quedaron los 19 usos y desapareció la definición, así
   * que el motor lanzaba ReferenceError en skank, stab de house, pad y arp de trance. El
   * scheduler lo capturaba —"paso falló, se omite y continúa"— y esas pistas se quedaban
   * SIN CLIP, calladas, sin que se viera ningún error salvo en consola.)
   */
  // CONDUCCIÓN DE VOCES (voice-leading.js, 2026-08-22): el voicing de este acorde, lo más
  // cerca posible del anterior de la misma pista. `tonos` = notas del acorde en la octava
  // que el escritor quería (la fundamental); si no hay módulo, vuelve tal cual.
  function voicingConducido(trackId, tonos, opciones) {
    if (typeof window.conducirVoicing !== 'function') return tonos;
    const barAbs = (opciones && Number.isFinite(Number(opciones.barAbs))) ? Number(opciones.barAbs) : NaN;
    const anterior = (typeof window.ultimoVoicingDePista === 'function') ? window.ultimoVoicingDePista(trackId, barAbs) : null;
    const v = window.conducirVoicing(tonos, anterior, opciones);
    if (typeof window.recordarVoicingDePista === 'function') window.recordarVoicingDePista(trackId, v, barAbs);
    return v;
  }

  // CONDUCCIÓN DE VOCES (2026-09-03, "¿las composiciones son lo más hermosas posibles?"):
  // cada acorde se escribía desde su fundamental plegada a un registro, y al cambiar de
  // acorde TODAS las voces saltaban a la vez. Un pianista o guitarrista de pop mueve cada
  // voz lo mínimo: la nota común se queda, las otras van al vecino más cercano. Dadas las
  // clases de altura del acorde nuevo, elige la inversión dentro del registro que menos
  // se aleja de la voz anterior (suma de desplazamientos); sin voz anterior, posición
  // fundamental. Devuelve las voces ORDENADAS de grave a agudo.
  function conducirVocesDelAcorde(vocesPrevias, clasesDeAltura, registro) {
    const clases = [...new Set((clasesDeAltura || []).map((c) => ((Number(c) % 12) + 12) % 12))];
    if (!clases.length) return [];
    const minR = Number.isFinite(Number(registro && registro.min)) ? Number(registro.min) : 48;
    const maxR = Number.isFinite(Number(registro && registro.max)) ? Number(registro.max) : minR + 19;
    const previas = Array.isArray(vocesPrevias) ? vocesPrevias.filter(Number.isFinite).slice().sort((a, b) => a - b) : [];
    const candidatos = [];
    for (let bajoIdx = 0; bajoIdx < clases.length; bajoIdx += 1) {
      for (let bajo = minR; bajo < minR + 12; bajo += 1) {
        if (((bajo % 12) + 12) % 12 !== clases[bajoIdx]) continue;
        const voces = [bajo];
        let ultima = bajo;
        for (let k = 1; k < clases.length; k += 1) {
          const clase = clases[(bajoIdx + k) % clases.length];
          let nota = ultima + 1;
          while (((nota % 12) + 12) % 12 !== clase) nota += 1;
          voces.push(nota);
          ultima = nota;
        }
        if (ultima > maxR) continue;
        candidatos.push(voces);
      }
    }
    if (!candidatos.length) return [];
    if (!previas.length) return window.ArranqueDeLaMano.elegir(candidatos, clases, (minR + maxR) / 2);   // sin previa: cerca del centro (voice-leading.js)
    let mejor = null;
    let mejorCoste = Infinity;
    for (const v of candidatos) {
      let coste = 0;
      for (let i = 0; i < v.length; i += 1) {
        const ref = previas[Math.min(i, previas.length - 1)];
        coste += Math.abs(v[i] - ref);
      }
      // Desempate: la voz grave cerca del suelo del registro (no trepar sin motivo).
      coste += (v[0] - minR) * 0.05;
      if (coste < mejorCoste) { mejorCoste = coste; mejor = v; }
    }
    return mejor || candidatos[0];
  }

  // NINGUNA VOZ DEL ACORDE A SEMITONO DE OTRA (2026-09-04). Un semitono ENTRE PISTAS es
  // roce, a veces buscado; dentro de un mismo acorde picado es un voicing roto y suena a
  // error en cualquier género. Se conserva la voz grave (fundamento) y cae la aguda que
  // muerde. Cazado con los RACIMOS de `npm run audita house`: el stab tocaba 69 y 70 en el
  // mismo golpe, dentro del MISMO clip.
  function sinRocesDeSemitono(voces) {
    const limpias = [];
    for (const voz of voces.slice().sort((a, b) => a - b)) {
      if (!Number.isFinite(voz)) continue;
      if (limpias.some((puesta) => Math.abs(puesta - voz) === 1)) continue;
      limpias.push(voz);
    }
    return limpias;
  }

  // LA TERCERA NULA (2026-09-29, pompe de gypsyswing: 0 % de golpes con tercera en el censo).
  // terceraPrestada devuelve null cuando no hay préstamo, y Number(null) es 0 — un número
  // finito. Desde el 08-30 esta función devolvía tercera = 0, LA RAÍZ, en todos los acordes
  // sin préstamo de las escalas tercianas: la pompe, los stabs, el skank y cada tríada
  // apilada aquí sonaban a raíz + quinta. Solo un número de verdad es préstamo.
  const GENEROS_DE_V_DOMINANTE = /^(jazz|bossanova|gypsyswing|soul|gospel|rnb|salsa|latin|pop|country|ska|funk|blues|tango)$/;
  /**
   * ¿Este acorde es el V de una tonalidad menor en un género de armonía funcional? Entonces lleva 3ª mayor y
   * 7ª menor (F4.2). UNA sola fuente: la leen los acordes (acordeDiatonicoDesde) y el cuadre de la melodía
   * (FuerteEsAcorde) — el 10-17 cada uno apilaba por su cuenta y la voz caía en el 7.º grado natural
   * contra la sensible del acorde: «alguna nota suelta chirría» (soul). Knob: V_DOMINANTE_EN_MENOR.
   */
  function vDominanteEnMenor(raizPc, gradosPcs) {
    if (window.V_DOMINANTE_EN_MENOR === false || !Array.isArray(gradosPcs)) return false;
    if (!GENEROS_DE_V_DOMINANTE.test(String(window.state?.autoComposerGenre || '').toLowerCase())) return false;
    const tonica = (((Number(window.state?.autoComposerPhraseRoot) || 48) + (Number(window.state?.autoComposerKeyShift) || 0)) % 12 + 12) % 12;
    const esQuinto = ((raizPc - tonica) + 12) % 12 === 7;
    const terceraMenor = gradosPcs.includes((tonica + 3) % 12) && !gradosPcs.includes((tonica + 4) % 12);
    return esQuinto && terceraMenor;
  }
  function acordeDiatonicoDesde(rootMidi, caidaTercera, caidaSeptima) {
    const porDefecto = {
      tercera: Number.isFinite(Number(caidaTercera)) ? Number(caidaTercera) : 3,
      septima: Number.isFinite(Number(caidaSeptima)) ? Number(caidaSeptima) : 10,
      // La QUINTA también es diatónica: en frigio el grado V la tiene DISMINUIDA, y darla
      // siempre justa es lo que metía notas fuera del modo (ver el pad, más abajo).
      quinta: 7,
    };
    // DOMINANTE SECUNDARIA (band-composer.calidadForzadaDeAcorde, 2026-08-22): si la
    // progresión marca este acorde como dom7, la calidad NO se apila de la escala — es
    // cromático a propósito (3ª mayor + 7ª menor). Es la única excepción al "grado manda".
    if (typeof window.calidadForzadaDeAcorde === "function" && window.calidadForzadaDeAcorde(rootMidi) === "dom7") {
      return { tercera: 4, quinta: 7, septima: 10 };
    }
    if (window.BandComposer?.calidadDeFuera?.(rootMidi) === 'maj7') return { tercera: 4, quinta: 7, septima: 11 };
    try {
      // ESCALA MADRE PARA APILAR TERCERAS (2026-09-04, ficha de deephouse: el stab escribía
      // una 3ª menor sobre un acorde que en esa tonalidad es mayor). Los acordes se apilan
      // saltando grados de dos en dos: sobre una escala de CINCO notas (pentatónica, blues)
      // eso no da tríadas — la "quinta" sale una 6ª y la "séptima" una 9ª, y según qué grado
      // toque, la tercera cae fuera del acorde real. La melodía puede vivir en pentatónica;
      // la ARMONÍA se apila en su escala madre de siete. Knob: ACORDE_ESCALA_MADRE=false.
      let escala = (typeof window.gradosArmonicosVivos === "function")
        ? window.gradosArmonicosVivos("acordeDiatonicoDesde") : null;
      if (!Array.isArray(escala) || !escala.length) {
        escala = (typeof window.getAutoComposerScaleIntervals === "function")
          ? window.getAutoComposerScaleIntervals(null) : null;
      }
      if (!Array.isArray(escala) || escala.length < 5) return porDefecto;
      let grados = [...new Set(escala.map((x) => (((Number(x) % 12) + 12) % 12)))].sort((a, b) => a - b);
      // EL V ES DOMINANTE EN LOS MENORES FUNCIONALES (2026-10-16, PLAN-DIEZ F4.2). Apilar la calidad sobre la
      // escala da un v MENOR en eólico, justo donde la tabla promete la cadencia (ska 2-tone [0,10,8,7], jazz,
      // soul): sin la sensible no hay llegada. En los géneros de armonía funcional, el acorde a una 5ª de la
      // tónica, con 3ª menor en la escala, lleva 3ª mayor y 7ª menor (menor armónica, lo que haría cualquier
      // músico). Los modales (celta, rock, reggae, flamenco…) conservan su v: ahí el v menor ES el idioma.
      // Knob: V_DOMINANTE_EN_MENOR = false.
      if (vDominanteEnMenor(((Number(rootMidi) % 12) + 12) % 12, grados)) return { tercera: 4, quinta: 7, septima: 10 };
      // TERCERA "DE DOS PASOS" SOBRE PENTATÓNICA (2026-09-07, ficha de salsa en Re menor
      // pentatónica: la moña 53 % fuera). Dos pasos de escala sobre cinco notas pueden ser
      // una CUARTA (La→Do→Re), y de ahí salían terceras de 5 semitonos y segundas voces a
      // un semitono de la escala. La calidad del acorde se lee en la escala MADRE de siete,
      // como ya hacen el arreglo y la raíz por compás (ARREGLO_ESCALAS_CORTAS).
      if ((grados.length < 7)
          && typeof window.gradosParaJuzgarAfinacion === "function") {
        const madre = window.gradosParaJuzgarAfinacion("acordeDiatonicoDesde");
        if (Array.isArray(madre) && madre.length >= 7) {
          grados = [...new Set(madre.map((x) => (((Number(x) % 12) + 12) % 12)))].sort((a, b) => a - b);
        }
      }
      // LA BLUE NOTE NO ES NOTA DE ACORDE (2026-08-11). En la escala blues [0,3,5,6,7,10]
      // el 6 (la b5) vive ENTRE el 5 y el 7 — es un cromatismo de paso, el gemido de la
      // escala. Tratarla como grado de acorde hacía que chords/pad la SOSTUVIERAN contra
      // sus dos vecinos a semitono (medido en hiphop: do# tenida contra re del pad y
      // sol# contra sol de la melodía — el choque vertical en ALTA). Regla general, no
      // parche por nombre: cualquier grado con vecino a semitono POR AMBOS LADOS es
      // cromatismo de paso y se excluye de la construcción de acordes. En las escalas de
      // 7 notas no existe ese caso (nada cambia); en blues elimina exactamente la b5.
      // FE DE ERRATAS GORDA (2026-08-12, "balkánica/celta/gypsyswing/asiandub suenan
      // fatal"): la primera versión usaba módulo 12 y en las escalas del MUNDO con
      // racimos de semitonos arrasaba: en la doble armónica árabe (…,11,0,1,…) el grado
      // 0 tiene vecinos por ambos lados → ELIMINABA LA TÓNICA de todos los acordes; en
      // la húngara/gitana (6,7,8) eliminaba LA QUINTA. Días de acompañamientos sin
      // tónica o sin quinta en los géneros étnicos. Ahora: sin wraparound (el caso blues
      // es interior, 5-6-7) y la tónica y la quinta son INTOCABLES por definición.
      grados = grados.filter((g) => g === 0 || g === 7
        || !(grados.includes(g + 1) && grados.includes(g - 1)));
      if (grados.length < 5) return porDefecto;
      const estado = (typeof state !== "undefined" && state) ? state : {};
      const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
      const relativo = (((Math.round(Number(rootMidi)) - tonica) % 12) + 12) % 12;
      // LA SENSIBLE ES DEL V, NO DE TODOS LOS ACORDES (2026-11-05, visto en el arpegio de trance anthem: en Sol menor
      // armónica el III salía Si♭-Re-Fa♯, AUMENTADO, en el arp, el pad y los acordes). La menor armónica sube la 7.ª
      // para la dominante y el vii°; el resto de la armonía es la menor natural: III mayor, VI mayor, iv menor… y el
      // VII mayor (Sol en La menor, el acorde de trance), que con la sensible ni siquiera estaba en la escala y caía al
      // acorde por defecto. El V y el vii° siguen con su sensible. Solo en la armonía funcional de la electrónica (y
      // mixed): en indian (Kirwani), balkan o el swing manouche la escala ES el modo y la 7.ª natural sería nota ajena.
      const esMenorArmonica = grados.length === 7 && [0, 2, 3, 5, 7, 8, 11].every((grado, posicion) => grados[posicion] === grado);
      const armoniaFuncionalEnMenor = /^(trance|edm|goa|psytrance|dark|industrial|hardtechno|mixed)$/.test(String(estado.autoComposerGenre || '').toLowerCase());
      if (esMenorArmonica && armoniaFuncionalEnMenor && relativo !== 7 && relativo !== 11) grados = [0, 2, 3, 5, 7, 8, 10];
      const indice = grados.indexOf(relativo);
      if (indice < 0) return porDefecto;   // raíz fuera de la escala: respetar la intención
      // Grado a N pasos de tercera por encima, en semitonos absolutos (con su octava).
      const gradoEn = (salto) => {
        const posicion = indice + salto;
        const vuelta = Math.floor(posicion / grados.length);
        return grados[((posicion % grados.length) + grados.length) % grados.length] + vuelta * 12;
      };
      const base = gradoEn(0);
      const tercera = gradoEn(2) - base;
      const quinta = gradoEn(4) - base;
      const septima = gradoEn(6) - base;
      // Cinturón POR PARTES (2026-08-13, fleco ambient del maratón CERRADO). Antes, una
      // 7ª rara tumbaba el acorde ENTERO a porDefecto: en JAPANESE [0,1,5,7,8] la 7ª
      // apilada sale 13 → porDefecto con tercera POR REGEX DE NOMBRE (4, mayor) → el
      // ancla de sostenidas escribía E y B FUERA de la escala (C+4, G+4) — exactamente
      // las tenidas intrusas medidas en ambient. Ahora cada intervalo degrada SOLO:
      // el que apila válido se usa; el que no, cae a un default QUE PERTENEZCA a la
      // escala (en japanese la "tercera" honesta es la 4ª: sus acordes son cuartales).
      // Pentatónica menor intacta: su tercera default (3) SÍ pertenece y se queda.
      if (tercera >= 2 && tercera <= 5 && septima >= 9 && septima <= 12) {
        // INTERCAMBIO MODAL (prestamo-modal.js, 2026-08-30): antes de devolver el acorde
        // que la escala dicta, se pregunta si este compás toma prestada su TERCERA del modo
        // paralelo — el iv menor en mayor, o la tercera de Picardía al cerrar en menor.
        // Solo la tercera: la raíz no se mueve, así que la progresión, el bajo y el voice
        // leading no se enteran y el préstamo no puede descuadrar nada. Es el único punto
        // donde tiene sentido preguntarlo, porque aquí ya se sabe el grado, el modo y la
        // tercera que tocaría.
        const terceraFinal = (() => {
          if (typeof window.terceraPrestada !== 'function') return tercera;
          try {
            const prestada = window.terceraPrestada({
              gradoRelativo: relativo,
              terceraActual: tercera,
              modoEsMayor: grados.includes(4),
              genero: String(estado.autoComposerGenre || '').toLowerCase(),
              // Por CANCIÓN, no por compás: este punto no sabe qué compás escribe (los
              // clips se escriben por adelantado) y fingir que sí lo sabe fue el primer
              // error de este cambio. Ver la nota de los dos relojes en prestamo-modal.js.
              cancion: Number(estado.autoComposerSongCounter) || 0,
            });
            // Sin préstamo es null, y Number(null) es 0: ver LA TERCERA NULA, encima de la función.
            if (prestada === null || prestada === undefined) return tercera;
            return Number.isFinite(Number(prestada)) ? Number(prestada) : tercera;
          } catch (_e) { return tercera; }
        })();
        // Escala terciana: apilado válido, idéntico a siempre.
        return { tercera: terceraFinal, septima, quinta: (quinta >= 6 && quinta <= 8) ? quinta : 7 };
      }
      // Escala NO terciana: el default del llamante solo vale si PERTENECE a la escala.
      // Pentatónica menor: su tercera default (3) pertenece → se queda (sin cambio).
      // Japanese [0,1,5,7,8]: ni 3 ni 4 pertenecen → cae al apilado (5, la 4ª: sus
      // acordes son cuartales) — antes salía la tercera POR REGEX (4, mayor) y el ancla
      // escribía E y B fuera de escala (las tenidas intrusas medidas en ambient).
      const clasesDeLaEscala = new Set(grados);
      const primeroEnEscala = (candidatos, fallback) => {
        for (const c of candidatos) if (Number.isFinite(c) && clasesDeLaEscala.has(((c % 12) + 12) % 12)) return c;
        return fallback;
      };
      return {
        tercera: primeroEnEscala([porDefecto.tercera, porDefecto.tercera === 3 ? 4 : 3,
          (tercera >= 2 && tercera <= 5) ? tercera : NaN], porDefecto.tercera),
        quinta: primeroEnEscala([7, (quinta >= 6 && quinta <= 8) ? quinta : NaN], 7),
        septima: primeroEnEscala([porDefecto.septima, porDefecto.septima === 10 ? 11 : 10], porDefecto.septima),
      };
    } catch (e) {
      return porDefecto;
    }
  }

  /**
   * ¿La escala activa tiene TERCERA MENOR? De ahí sale la calidad de los acordes que
   * construyen pad, chords, arpegios y loops.
   *
   * ARABIC NO ES MENOR, aunque suene "oriental" (corregido 2026-07-28). Su definición en
   * AUTO_COMPOSER_SCALE_MAP es [0, 1, 4, 5, 7, 8, 11]: el tercer grado está a 4 semitonos,
   * o sea tercera MAYOR (es el double harmonic — b2, 3 mayor, b6, 7 mayor). Estaba en la
   * lista de "menores" junto a minor/phrygian/dorian, así que todo el acompañamiento le
   * ponía tercera menor.
   *
   * Lo que se oía, y lo describió el usuario como "las acordeones no suenan en el mismo
   * idioma que el resto": con raíz LA, el lead cantaba la escala correcta [1,2,4,5,8,9,10]
   * mientras el pad tocaba DO natural donde toca DO SOSTENIDO. Un semitono de diferencia
   * entre la melodía y su acompañamiento, sostenido toda la canción. Medido en el snapshot:
   * lead exacto en las 7 clases, pad con el 0 y sin el 1 ni el 8.
   *
   * Afecta a arabic y a todo género que sortee esa escala (balkan, balkanbeats, indian…).
   */
  function escalaTieneTerceraMenor(nombreEscala) {
    const escala = String(nombreEscala || 'minor');
    // Se pregunta a la TABLA cuando se puede: es la única fuente que no se puede
    // desincronizar del resto del motor.
    const mapa = (typeof window !== 'undefined' && window.AUTO_COMPOSER_SCALE_MAP) || null;
    const grados = mapa && Array.isArray(mapa[escala]) ? mapa[escala] : null;
    if (grados && grados.length >= 3) {
      // POR CONTENIDO, NO POR POSICIÓN (2026-08-11). La heurística anterior miraba
      // grados[2] asumiendo que el tercer elemento ES la tercera — verdad en las escalas
      // de 7 notas, MENTIRA en las pentatónicas: minorPentatonic=[0,3,5,7,10] tiene su
      // tercera menor en grados[1], y grados[2]=5 la clasificaba como MAYOR. Consecuencia
      // medida: el loop boom-bap de hiphop escribía acordes maj7 (fa#/do#: Re MAYOR
      // entero, 58 de 81 notas fuera de escala) sobre una sesión en sol menor
      // pentatónica, y el pad de edm metía la tercera mayor por la misma puerta — era el
      // roce sostenido que el detector de choque vertical daba en ALTA en ambos.
      // Ahora se pregunta QUÉ contiene: ¿tiene 3? ¿tiene 4? Si tiene una y no la otra, la
      // respuesta es directa; con ambas (escalas blues/cromáticas) la menor es la apuesta
      // segura para un acorde; sin ninguna (sus/quartales) decide el nombre, abajo.
      const clases = grados.map((g) => (((Number(g) % 12) + 12) % 12));
      const tieneMenor = clases.includes(3);
      const tieneMayor = clases.includes(4);
      if (tieneMenor !== tieneMayor) return tieneMenor;
      if (tieneMenor && tieneMayor) return true;
    }
    // Sin tabla (o escala desconocida): el nombre, ya SIN arabic.
    return /minor|phryg|dor|harmonic|aeol/i.test(escala);
  }

  /**
   * Devuelve la raíz de acorde DENTRO de la escala activa; si ya lo está, la deja igual.
   *
   * Las progresiones se declaran en offsets de semitonos (i-bVII-bVI = 0, -2, -4) y esos
   * grados existen en menor y frigio pero no en todos los modos: con escala `arabic` —b2,
   * 3ª mayor, b6, 7ª mayor— el bVII y el bVI caen FUERA. Entonces el acorde entero se monta
   * sobre una raíz ajena y arrastra con ella tercera y quinta. Medido en balkanbeats: lead
   * y chords limpios, pad con tres clases fuera de la escala.
   *
   * Se aplica a las DOS fuentes de raíz (la del clip y la de cada compás) porque el pad usa
   * una u otra según haya acorde por compás: dejar una sin cuantizar hacía que el pad y el
   * bajo tocaran raíces distintas, que es peor que el problema original.
   */
  function raizDentroDeLaEscala(raiz, tonica) {
    const valor = Math.round(Number(raiz));
    if (!Number.isFinite(valor) || !Number.isFinite(Number(tonica))) return raiz;
    if (window.BandComposer?.calidadDeFuera?.(valor)) return raiz;   // el acorde de fuera que la cara declara
    if (typeof window.getAutoComposerScaleIntervals !== 'function'
      || typeof window.quantizeToGenreScale !== 'function') return raiz;
    const intervalos = window.getAutoComposerScaleIntervals(null);
    if (!Array.isArray(intervalos) || intervalos.length < 5) return raiz;
    // ESCALAS MELÓDICAS CON HUECOS (2026-08-22): blues y pentatónicas no son un marco
    // ARMÓNICO, son la escala con la que se CANTA; los acordes viven en su heptatónica madre
    // (un blues de jazz va por ii-V-I con una melodía de blues encima). Ajustar la raíz a una
    // escala sin 2º ni 6º grado hacía DESAPARECER el ii y el vi: medido en jazz (escala
    // blues), bajo E-B / B-F# con la progresión I-VI-ii-V vigente — toda la canción en I y V.
    // El ajuste sigue valiendo para los modos de 7 notas donde un grado NO existe (arabic
    // sin bVII/bVI, el caso que lo motivó).
    const nombreEscala = String(state.autoComposerScale || '').toLowerCase();
    if (/(blues|penta)/.test(nombreEscala)) return raiz;
    const grados = new Set(intervalos.map((x) => (((Number(x) % 12) + 12) % 12)));
    const relativo = (((valor - Math.round(Number(tonica))) % 12) + 12) % 12;
    if (grados.has(relativo)) return raiz;                    // ya diatónica: no se toca
    try {
      const corregida = window.quantizeToGenreScale(valor, Math.round(Number(tonica)), intervalos);
      return Number.isFinite(corregida) ? corregida : raiz;
    } catch (e) { return raiz; }
  }

  // RECETA VIVA — punto único (2026-08-17). Había DOS criterios en el mismo fichero:
  // unos sitios usaban window.getActiveSongRecipe() y otros leían
  // state.autoComposerSongRecipe A PELO. No es lo mismo: el accesor devuelve null si
  // SONG_RECIPES_ENABLED === false y, sobre todo, si `recipe.genre` NO coincide con el
  // género actual. Leyendo el estado crudo, jazz/celta/flamenco veían la receta RANCIA
  // del género anterior durante el arrastre de un cambio de género.
  function recetaVivaDeCancion() {
    // REVERTIDO A LA LECTURA CRUDA (2026-08-17, el mismo día, tras oírlo).
    // Por la mañana se unificó esto a window.getActiveSongRecipe(), que además de
    // resolver devuelve NULL cuando `recipe.genre` no coincide con el género actual.
    // Sonaba bien sobre el papel —evitaba el arrastre de receta al cambiar de género—
    // pero cambió el comportamiento de NUEVE sitios a la vez sin validación de oído, y
    // entre ellos está la PROGRESIÓN armónica y el subgénero: cuando el accesor devuelve
    // null, esos sitios pierden la receta y el género toca otra cosa. El usuario lo oyó
    // como "tocan mal" en varios géneros. La comparación es frágil de por sí: `genre` se
    // guarda crudo y se compara contra el estado en minúsculas, y hay normalizaciones
    // que no cuadran (sueno→ingravidez, y el histórico celta≠celtic).
    // Si se quiere volver a atacar el arrastre, hágase en UN sitio y validando de oído.
    return (window.state || {}).autoComposerSongRecipe || {};
  }

  // ESQUIVE DE LA MELODÍA, REUTILIZABLE (2026-08-17). La lógica nació dentro de
  // generarPadTrance (PAD_ESQUIVA_MELODIA) y funciona: el colchón que roza a semitono con
  // la melodía de SU compás entra muy flojo, y el roce deja de oírse sin perder el acorde.
  // Se saca aquí porque el detector `choque-vertical` señala las mismas parejas en pistas
  // que NO son el pad: medido en ambient, `instrument × keys` con 25,3% de 2ª menor, y en
  // cinematic `chords × strings` con 13,2%. La causa es distinta a la del pad —esas voces
  // son una COPIA TRANSPUESTA de la melodía, así que se mueven en paralelo con ella y
  // quedan a semitono en muchos pasos— pero el remedio sirve igual.
  //   Devuelve una función `(pitch, compasAbsoluto) => bool`. Si no hay melodía a la vista
  // devuelve siempre false: sin datos no se toca nada.
  // QUIÉN CANTA, según la familia (2026-08-18). La primera versión miraba solo
  // lead/instrument/melody y en los géneros de BANDA la voz cantante es `guitar_lead`:
  // el acompañamiento no la esquivaba y el detector seguía marcando `guitar_lead × keys`
  // (hardrock 12,2% de 2ª menor, grunge 15,9%). `winds`/`brass` entran por lo mismo en
  // orquestal y en las bandas de metales.
  const VOCES_CANTANTES = ['lead', 'instrument', 'melody', 'guitar_lead', 'winds', 'brass'];
  window.UtilesDeClipMidi.VOCES_CANTANTES = VOCES_CANTANTES;

  function construirDetectorDeRoceConMelodia(pistasCantantes) {
    const clasesPorCompas = new Map();
    let versionMelodias = 0;
    if (typeof window.getClipsForTrack !== 'function') { const f = () => false; f.versionMelodias = 0; return f; }
    try {
      for (const pista of pistasCantantes) {
        for (const clipMel of (window.getClipsForTrack(pista) || [])) {
          const mcMel = (clipMel && clipMel.midiClipId && typeof getMidiClip === 'function')
            ? getMidiClip(clipMel.midiClipId) : null;
          if (!mcMel || !Array.isArray(mcMel.notes)) continue;
          const vMel = Number(mcMel.modifiedAt) || 0;
          if (vMel > versionMelodias) versionMelodias = vMel;
          const inicioMel = Math.round(Number(clipMel.startBar) || 0);
          const pasosPorCompas = window.STEPS || 16;
          for (const nMel of mcMel.notes) {
            if (!nMel || !Number.isFinite(Number(nMel.pitch))) continue;
            const compas = inicioMel + Math.floor((Number(nMel.startStep) || 0) / pasosPorCompas);
            if (!clasesPorCompas.has(compas)) clasesPorCompas.set(compas, new Set());
            clasesPorCompas.get(compas).add((((Math.round(nMel.pitch) % 12) + 12) % 12));
          }
        }
      }
    } catch (_e) { const f = () => false; f.versionMelodias = 0; return f; }
    if (!clasesPorCompas.size) { const f = () => false; f.versionMelodias = 0; return f; }
    const detector = (pitch, compasAbsoluto) => {
      const clases = clasesPorCompas.get(compasAbsoluto);
      if (!clases || !clases.size) return false;
      const clase = (((Math.round(pitch) % 12) + 12) % 12);
      return clases.has((clase + 1) % 12) || clases.has((clase + 11) % 12);
    };
    // Versión de las melodías VISTAS, para el segundo pase de re-esquive: estos clips
    // suelen escribirse ANTES de que exista el del lead, así que el esquive mira un mapa
    // vacío y no esquiva nada. run-bar-maintenance compara este sello con la versión
    // actual y, si la melodía es más nueva, regenera el clip. Es el mismo mecanismo que
    // el pad ya usaba (__esquivaMelodia + __esquiveDeLeadVersion); sin él, el esquive
    // funciona solo cuando el orden de escritura acompaña — que es justo lo que dejaba a
    // metal con `guitar_rhythm × instrument` pese a tener el esquive puesto.
    detector.versionMelodias = versionMelodias;
    return detector;
  }

  function stableClipVariantSeed(clip, trackId) {
    const src = `${trackId || ''}:${Number(clip?.startBar) || 0}:${Number(clip?.durationBars) || 0}`;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < src.length; i += 1) {
      h ^= src.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }



  function applyDeterministicClipVariation(midiClip, clip, trackId, roleHint) {
    const notes = Array.isArray(midiClip?.notes) ? midiClip.notes : null;
    if (!notes || notes.length < 1) return false;
    const track = String(trackId || '').toLowerCase();
    const role = String(roleHint || '').toLowerCase();
    const genre = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
    const seed = stableClipVariantSeed(clip, trackId);
    const phase = seed % 7;
    const isElectronicLead = (/lead|melodic/.test(role) || /lead|melody/.test(track))
      && (
        (typeof window.isElectronicGenre === "function" && window.isElectronicGenre(genre))
        || /^(trance|goa|psytrance|acid|edm|deephouse|techhouse|dark|breakbeat|techno|hardtechno|minimal|industrial|dubstep|drumandbass|dnb)$/.test(genre)
      );
    const isAcidLead = /^(goa|psytrance|acid)$/.test(genre);
    // EL RIFF HIPNÓTICO NO SE VARÍA — SE RECONOCE (2026-08-06). El generador ya mantiene
    // el motivo y congela su ritmo en los géneros hipnóticos… y esta función lo volvía a
    // romper después: la poda quita UNA NOTA DISTINTA en cada clip (la semilla varía por
    // posición) y la mutación electrónica desplaza pitches — medido: 0 de 7 clips
    // consecutivos de techno compartían arranque de contorno, con el loop "activado".
    // El clonado que este código combate es real EN LOS COLCHONES (pads calcados entre
    // pistas); en el riff de techno/minimal el clon ES el idioma. Para el lead hipnótico:
    // ni poda ni mutación de pitch — la velocity sí respira (no cambia la identidad).
    // Mismo set y knob que electronic-melody (TECHNO_MOTIF_LOOP).
    const esRiffHipnotico = (/lead|melodic/.test(role) || /lead|melody|instrument/.test(track))
      && !!(window.ElectronicMelodyGenerator
        && typeof window.ElectronicMelodyGenerator.esGeneroRiffHipnotico === 'function'
        && window.ElectronicMelodyGenerator.esGeneroRiffHipnotico(genre));
    // RESPIRO DINÁMICO del lead (generalización segura de la "vidilla" celta): que la melodía
    // se APOYE en el pulso fuerte y afloje en lo débil → frasea como un músico, no plana. Solo
    // en leads de géneros de banda que acentúan el DOWNBEAT; reggae/ska van a contratiempo (su
    // acento NO está en el 1) y funk vive de la síncopa → excluidos para no romper su groove.
    // Multiplicativo y acotado (no puede disparar el volumen).
    const isBandLeadAccent = /lead/.test(role)
      && /^(rock|blues|pop|jazz|metal|hardrock|grunge|funkrock|classical|soul|bossanova|latin|salsa)$/.test(genre);
    // LA VARIACIÓN RESPETA EL BANCO (oído 2026-08-07 "la travesera estira notas"): las
    // mutaciones de pitch de abajo clampaban a 36-84/24-96 genéricos, deshaciendo el
    // pliegue de registro que la ruta ya había aplicado — la flauta (muestras desde 59)
    // recibía −12/−5 y quedaba en 55-58 = sample estirado hacia abajo. La octava que
    // saque una nota de la ventana del banco se pliega de vuelta, no se recorta.
    const bancoVariacion = bancoEfectivoDePista(trackId);
    const ventanaBancoVariacion = (bancoVariacion)
      ? ventanaRegistroDeBanco(bancoVariacion) : null;
    const plegarAlBanco = (p) => {
      if (!ventanaBancoVariacion) return p;
      let q = p;
      while (q > ventanaBancoVariacion[1]) q -= 12;
      while (q < ventanaBancoVariacion[0]) q += 12;
      return q;
    };
    if (notes.length === 1) {
      const note = notes[0];
      if (!note) return false;
      const vel = Number(note.velocity) || 80;
      note.velocity = Math.max(18, Math.min(127, Math.round(vel + (((seed >>> 4) & 15) - 7))));
      const dur = Math.max(1, Number(note.durationSteps) || 1);
      note.durationSteps = Math.max(1, Math.min(16, dur + (seed % 3)));
      if (/lead|melodic|arp|stab/.test(role) || /lead|melody|arp|stab/.test(track)) {
        const semitoneShift = [0, 2, -1, 5, -3, 7, 12][phase] || 0;
        if (Number.isFinite(note.pitch)) note.pitch = Math.max(24, Math.min(96, plegarAlBanco(Number(note.pitch) + semitoneShift)));
      }
      return true;
    }
    const sparsity = /ambient|pad|drone|string/.test(track) ? 5 : (/stab|arp/.test(track) ? 7 : 11);
    // La poda de abajo hace splice y NO se puede deshacer: en pasadas sucesivas los índices
    // se recolocan y cada vez cae otra nota distinta, así que el clip se erosiona hasta el
    // suelo de 4. Se permite UNA vez por clip; el resto de la variación (que ahora parte de
    // valores base) ya es idempotente y puede repetirse sin daño.
    const podaYaHecha = midiClip.podaVariacionHecha === true;
    if (!podaYaHecha) midiClip.podaVariacionHecha = true;
    let changed = false;
    for (let i = notes.length - 1; i >= 0; i -= 1) {
      const note = notes[i];
      if (!note) continue;
      const step = Number(note.startStep) || 0;
      const isWeakShort = step > 0 && (step % 4) !== 0;
      if (!podaYaHecha && !esRiffHipnotico && notes.length > 4 && isWeakShort && ((i + phase) % sparsity) === 0) {
        notes.splice(i, 1);
        changed = true;
        continue;
      }
      // MISMA REGLA QUE EL PITCH: partir del valor ORIGINAL. Con la semilla estable, el
      // jitter y el acento se sumaban una y otra vez sobre el resultado anterior, así que
      // la velocity derivaba hacia los topes (18/127) y las duraciones de los pads crecían
      // hasta 16 pasos. La variación tiene que ser una FOTO del original, no un paseo.
      if (!Number.isFinite(note.velocityBaseVariacion)) note.velocityBaseVariacion = Number(note.velocity) || 80;
      const vel = note.velocityBaseVariacion;
      const velJitter = (((seed >>> ((i % 4) * 4)) & 7) - 3);
      // Acento en el pulso (pulsos fuertes del compás = pasos 0 y 8): apoya ×1.08; las notas
      // claramente a contratiempo (no caen en negra) aflojan ×0.94. Sutil y acotado.
      let accentMul = 1;
      if (isBandLeadAccent) {
        if (step % 8 === 0) accentMul = 1.08;
        else if (step % 4 !== 0) accentMul = 0.94;
      }
      note.velocity = Math.max(18, Math.min(127, Math.round(vel * accentMul + velJitter)));
      if (note.velocity !== vel) changed = true;
      if (!Number.isFinite(note.duracionBaseVariacion)) note.duracionBaseVariacion = Math.max(1, Number(note.durationSteps) || 1);
      const dur = note.duracionBaseVariacion;
      if (/pad|chord|pattern|rhythm/.test(role) || /pad|key|chord/.test(track)) {
        const stretch = ((i + phase) % 3) - 1;
        const nextDuration = Math.max(1, Math.min(16, dur + stretch));
        if (nextDuration !== dur) changed = true;
        note.durationSteps = nextDuration;
      }
      if (/arp|stab/.test(track) && Number.isFinite(note.pitch) && ((i + phase) % 6) === 0) {
        if (!Number.isFinite(note.pitchBaseVariacion)) note.pitchBaseVariacion = Number(note.pitch);
        const nextPitch = Math.max(24, Math.min(96, plegarAlBanco(note.pitchBaseVariacion + (((seed >>> 3) & 1) ? 12 : -12))));
        if (nextPitch !== note.pitch) changed = true;
        note.pitch = nextPitch;
      }
      if (isElectronicLead && !esRiffHipnotico && Number.isFinite(note.pitch)) {
        const isDownbeat = (step % 16) === 0;
        const isStrongBeat = (step % 4) === 0;
        const mutate = isAcidLead
          ? (!isDownbeat && ((i + phase) % 11) === 0)
          : (!isDownbeat && (!isStrongBeat || notes.length > 12) && ((i + phase) % 8) === 0);
        if (mutate) {
          const shiftPool = isAcidLead ? [12, -12, 7, -5] : [12, -12, 7, -5, 5, -7];
          const shift = shiftPool[(seed + i) % shiftPool.length] || 0;
          // DESDE EL PITCH ORIGINAL, no desde el actual (bug medido 07-29, oído: "el lead
          // hace pi pi pii pi, pocas notas y no lleva bien el ritmo").
          // Esta función se llama VARIAS veces sobre el MISMO clip — el propio código de
          // más abajo lo hace a partir de la segunda repetición del tema
          // (`state[claveCuenta] >= 2`) — y la semilla es estable, así que una nota que
          // cumple la condición recibía EL MISMO shift en cada pasada. Con shift −12, en
          // dos vueltas caía al clamp inferior: simulado, un lead de trance pasaba de
          // 60-64 a 36 (C2, dos octavas abajo) y ahí se quedaba clavado. La melodía se
          // descoyunta y las notas hundidas desaparecen bajo el bajo — de ahí lo de
          // "pocas notas" sin que se borre ninguna.
          // Guardando el pitch de partida, aplicar N veces da lo mismo que aplicar una:
          // la variación sigue existiendo, deja de acumularse.
          if (!Number.isFinite(note.pitchBaseVariacion)) note.pitchBaseVariacion = Number(note.pitch);
          const nextPitch = Math.max(36, Math.min(84, plegarAlBanco(note.pitchBaseVariacion + shift)));
          if (nextPitch !== note.pitch) changed = true;
          note.pitch = nextPitch;
        }
      }
    }
    return changed;
  }

  // EL VAMP QUE SE QUEDÓ ATRÁS (2026-08-09). En techno y acid, machacar un solo acorde es
  // idiomático — pero varios generadores lo hacían leyendo `chordRootForClip`, que es la raíz
  // del PRIMER compás del clip, y por tanto seguían clavados también cuando el resto de la
  // canción sí recorría una progresión. Es la misma clase que el strings congelado de edm.
  // Criterio, para no inventar movimiento donde no lo hay: se sigue el acorde por compás SOLO
  // si el sistema decidió más de una raíz distinta para este clip. Si el array es constante,
  // el vamp queda exactamente como estaba.
  function raizPorCompasSiHayProgresion(chordRootPerBarForClip, raizFija) {
    const raices = Array.isArray(chordRootPerBarForClip)
      ? chordRootPerBarForClip.filter((r) => Number.isFinite(Number(r))).map(Number) : [];
    if (new Set(raices).size <= 1) return () => raizFija;
    return (bar) => {
      const indice = Math.max(0, Math.min(chordRootPerBarForClip.length - 1, Math.round(bar) || 0));
      const raiz = Number(chordRootPerBarForClip[indice]);
      return Number.isFinite(raiz) ? raiz : raizFija;
    };
  }












  // VOICE-LEADING del colchón: voica la tríada [1, 3ª, 5ª] del acorde eligiendo, para cada voz,
  // la octava que la deja más cerca del voicing ANTERIOR → el pad se DESLIZA entre acordes
  // (mínimo movimiento) en vez de saltar a la fundamental cada compás. Mantiene las voces en
  // [regLow, regHigh]. Devuelve las notas ordenadas graves→agudas.
  // voiceLeadTriadCerca se fue con los pads (electronica-que-sostiene.js): solo la usan ellos.





  window.__generarHeterofoniaNey = generarHeterofoniaNey; // sonda headless (eval/debug)
































  // EL BANCO QUE SUENA, NO EL QUE DECLARA EL MAPA (2026-08-07). El pliegue de registro
  // preguntaba SIEMPRE a `getGenreTrackInstrument`, o sea a la tabla del género — pero en
  // muchos géneros el solista lo pone la ROTACIÓN DE CANCIÓN (reroll-song-variation) y el
  // canal acaba con otro banco. Medido en world: la kalimba entra por rotación, el mapa no
  // la declara para `lead` → sin pliegue, y el lead escribía hasta 84 con el banco acabado
  // en 73 (p95 de 4 st de estirón). El canal es la fuente de verdad; el mapa, el respaldo.
  // Si el canal lleva un preset synth, no matchea ningún regex de la tabla → no-op seguro.
  function bancoEfectivoDePista(trackId) {
    const delCanal = String((state.channels && state.channels[trackId]
      && state.channels[trackId].instrument) || "").toLowerCase();
    if (delCanal) return delCanal;
    return (typeof getGenreTrackInstrument === "function")
      ? String(getGenreTrackInstrument(state.autoComposerGenre, trackId) || "") : "";
  }

  // Ventana [suelo, techo] del registro muestreado/cantábile de un banco acústico, o null
  // si el banco no está en la tabla (synths y bancos sin problema de registro). Compartida
  // entre el pliegue post-generación y la VARIACIÓN (que mutaba pitches fuera del banco).
  function ventanaRegistroDeBanco(trackInstrumentBankForFold) {
    // EL ALIAS, A SU BANCO (2026-11-09, lector registro-del-banco): el bordón de nativeamerican pide «choir», que suena
    // con el banco de violín (normalizers.js), y aquí «choir» no casaba con ninguna fila — 132 de 179 notas bajo el Sol3.
    if (typeof window.normalizeRealSamplerBankKey === 'function') trackInstrumentBankForFold = window.normalizeRealSamplerBankKey(trackInstrumentBankForFold);
    const acousticFold = [
      // TROMPETA (07-20, generalizado desde el bloque inline del lead a TODA trompeta —
      // también la de SECCIÓN, que va por la ruta secundaria/clipNotes y salía en su
      // registro grave apagado). Registro brillante del montuno; banco fiable hasta 83.
      [/trumpet|cornet|flugelhorn|fluegelhorn/, Number(window.TRUMPET_LEAD_FLOOR) || 58, Number(window.TRUMPET_LEAD_CEIL) || 78],
      // LAS ARTICULACIONES CORTAS TIENEN OTRO RANGO QUE SU FAMILIA (2026-08-29, barrido de
      // todos los bancos): el spiccato no se graba en todo el registro del instrumento, y
      // las ventanas genéricas de abajo les pedían notas que su banco NO TIENE — el
      // sampler estira la muestra más cercana y suena desafinado con el material perfecto.
      // Medido: violin-spic (banco 62-88) recibía desde 55 → 7 st de estirón por debajo;
      // cello-spic (banco 41-71) recibía hasta 76 → 5 st por encima. Van ANTES que
      // /(violin|fiddle)/ y /cello/ porque la tabla devuelve el PRIMER match y esas
      // genéricas los atrapaban.
      [/violin-spic/, 62, 84],       // el spiccato del violín empieza donde empieza su banco
      [/cello-spic/, 44, 69],        // ídem, y sin pedirle el agudo que no grabaron
      // EL VIOLÍN CANTA ARRIBA (2026-08-31, oído: "violines y acordeones"). La ventana lo
      // cortaba en 79 (Sol5) y su banco llega a 103 con muestras CROMÁTICAS: 24 zonas por
      // encima del techo, hueco máximo de 1 semitono — media biblioteca de la mejor calidad
      // sin usar jamás. Un violín que nunca pasa del Sol5 vive en registro medio y pierde
      // justo el canto agudo que identifica al instrumento; se oye "gordo" y sin brillo.
      // Techo a 88 (Mi6): la zona expresiva alta, dejando fuera el extremo que chilla en
      // una mezcla densa. Mismo caso que [sitar 74→88] y [sax alto 74→81], y con el mismo
      // aval: el material está ahí y bien muestreado. Knob: window.VIOLIN_TECHO.
      [/(violin|fiddle)/, 55, Number(window.VIOLIN_TECHO) || 88],   // G3–E6
      // EL CHELO EN SU SITIO, EN TODOS LOS GÉNEROS (2026-09-11, check:instrumentos): la ventana 48-76 era la
      // del TENOR (centro Re4) y es la zona que sonaba a viola en celta; allí se arregló en el bordón y aquí
      // seguía para el chelo solista de classical/orchestral/fusion y los strings de ingravidez/sueño/órbita.
      // D2–La4: el cuerpo cantable del instrumento, con su agudo expresivo pero sin vivir en él.
      [/cello/, 38, 69], [/viola/, 48, 76],   // viola (11-03): Do3-Mi5, de su cuerda Do al agudo cantable; sin fila tomaba 47-89 y de solista cantaba en la cuerda Mi del violín
      // SAX: la ventana era del banco VIEJO y el propio comentario lo delataba —decía
      // "(tenor)" mientras el banco `sax` es hoy el ALTO de Philharmonia (41 zonas, 50-91,
      // 3 capas). Con techo 74 el alto vivía encajonado por DEBAJO de su registro cantable:
      // el agudo expresivo del alto (74-81) es justo donde un saxofonista pone el clímax de
      // la frase, y no se alcanzaba nunca. Techo 81 y no 91: por encima empieza el altísimo,
      // que es chillón y difícil hasta en manos reales. El tenor va PRIMERO porque la tabla
      // devuelve el primer match y /sax/ lo atraparía: suena una quinta por debajo del alto.
      // Mismo caso que el sitar (ventana rancia tras cambiar el banco), y de nuevo el
      // comentario describía la intención mientras el número seguía en el mundo anterior.
      [/sax-tenor/, 44, 76],         // A2–E5, el tenor de verdad
      // 2026-09-16: el banco pasó a Weresax (CC0) al retirar Philharmonia por licencia, y
      // sus muestras llegan justo hasta 80. Techo 81 pedía un semitono estirado para nada.
      [/sax/, 49, 80],               // C#3–G#5: alto Weresax, sin altísimo
      [/clarinet/, 50, 80],          // D3–G#5 (sin altísimo chillón)
      // Auditoría 2026-07-02 (idiomatismo): bancos solistas que NO tenían red —
      // recibían líneas fuera de su rango muestreado (pitch-shift chillón arriba /
      // turbio abajo). Ventanas = rango de muestras real del manifest, recortado
      // al registro cantábile. transverse-flute ANTES que el genérico flute
      // (el bucle rompe en el primer match).
      [/transverse-flute/, 60, 89],  // muestras 60-96
      [/panflute/, 60, 88], [/flute|recorder/, 72, 91],    // 11-03: la zampoña (muestras desde 54) canta en su octava media; /flute/ le daba la ventana de la dulce, una octava sobre el solista de world. soprano recorder VCSL, muestras 72-96 — el suelo 67 pedía 5 st POR DEBAJO de la primera muestra (auditoría 2026-08-07)
      [/^oud$/, 43, 70], [/oud/, 40, 74], [/ukulele/, 60, 75],   // oud: muestras 43-68 (estiraba hasta 6 st); /oud/ = cuerda-oud; ukulele: primera muestra 60
      // ney: densificado a 9 zonas (71..93 cada 3). El suelo son 71 y no 68 — puse 68
      // creyendo que el clamp plegaría, pero 68-70 caen DENTRO de la ventana y se
      // servían desde la muestra 71 estirados −3 st: el oído lo cazó ("en asiandub los
      // instrumentos suenan estirados"). Por debajo de 71 se pliega la octava.
      [/ney/, 71, 88],
      // kalimba (lead de world): midis REMAPEADOS 2026-08-07 — el manifest declaraba
      // 48 lo que suena a 53 (el nombre F3_01 ya lo decía) y el banco entero iba
      // hasta 5 st alto = desafinado respecto a la banda. Zonas reales 53,60,63,65,
      // 67,68,72,73: la ventana melódica evita el hueco 53→60.
      [/kalimba/, 60, 73],
      // banjo (lead celta banjo-reel/jig y country): hueco interno 66→74 — por
      // encima de 68 cada nota se estira ≥3 st, así que el reel vive en 50-68.
      [/banjo/, 50, 68],
      // GAITA Y ACORDEÓN DE SOLISTA (2026-09-11, usuario en celta: "por caras los instrumentos suenan como
      // extraños"). No tenían ventana y el lead de celta pide [62,84]: la gaita (bagpipe, puntero real 67-79,
      // banco 65-81) se estiraba por los dos lados en pipe-march, highland-fling, muiñeira, an-dro y plinn, y el
      // acordeón (accordion-real, muestras 47-76) por arriba en zortziko, arin-arin, fandango, eresia y gavotte.
      [/bagpipe/, 67, 79],
      [/accordion/, 55, 76],
      // vibraphone (pad/keys de bossanova/lofi/jazz): la zona "48" resultó ser un 53
      // mal declarado (remapeada 2026-08-07); muestras reales 53-88.
      [/vibraphone/, 57, 88],
      // celesta / musicbox / glass (texturas cristalinas de newage/ambient/ingravidez):
      // sin ventana, newage escribía `instrument` en 36-65 con la celesta muestreada
      // desde 54 — hasta 18 st de estirón (p95 medido de 11 st). Las tres son campanas
      // pequeñas: su registro es agudo por definición, plegar hacia arriba es idiomático.
      [/celesta/, 57, 93],
      [/musicbox/, 55, 88],
      [/^glass$/, 69, 89],   // solo el cristal muestreado (11-03): /glass/ subía los presets de síntesis orbita-glass y glasspluck a 69-89
      [/french-horn/, 36, 67],       // trompa F2-F4 (no matchea flugelhorn)
      [/qanun/, 70, 88],             // muestras 70-90 — el suelo 57 pedía hasta 13 st por debajo de la primera (auditoría 2026-08-07)
      [/dantranh/, 47, 83],          // muestras 47-83
      [/dizi/, 67, 91], [/gayageum/, 50, 74], [/saron-pelog/, 62, 84], [/gangsa/, 63, 98],   // Asia 🏯 (11-09): lo grabado; el gamelan no se estira
      [/saz|baglama/, 43, 64],       // laúd turco G2-E4 (43-64): fue el sustituto del sitar
      // SITAR: el banco de FluidR3 solo trae 8 alturas (huecos de 8 st en 64-72 y
      // 76-84) y por encima de ~69 cada nota se estiraba ±4 — de ahí el "al sitar
      // también le pasa" del oído. Ya no: densificado a 17 zonas con rubberband
      // (peor hueco 3 st), así que el raga recupera casi dos octavas de aire en vez
      // de quedar encajonado en la región densa original.
      // La ventana se quedó en el 74 del banco VIEJO de 8 alturas: el propio comentario
      // de arriba dice que se densificó para recuperar dos octavas y el número nunca se
      // movió (medido 2026-08-28: manifest 52-91, 17 zonas, hueco máximo 3 st = ±1,5 de
      // estiramiento). Techo en 88 y no en 91 para no vivir en la última zona.
      [/sitar/, 52, 88],
      [/trombone/, 40, 67],          // muestras 41-67 (tenía ceil en symbolic, no red aquí)
      // Guitarras de NYLON (07-15 "las notas más agudas siguen sonando a piano"): el fold
      // de guitarra de arriba filtra por nombre de PISTA (/guitar/ no matchea 'lead') y el
      // techo del SymbolicComposer no cubre la ruta fallback → el lead flamenco llegaba a
      // E5 (76), la zona cristalina/campana del banco. Falseta cantábile = E2-C5.
      [/guitar-flamenca|guitar-spanish|guitar-classical/, 40, 72],
      // TECLADOS, IDIÓFONOS GRAVES Y GUITARRA ELÉCTRICA (2026-08-15) — los que faltaban del
      // barrido de quince solistas sin tope. Los techos son los MISMOS que en
      // LEAD_REGISTER_CEIL (symbolic-composer) a propósito: son las dos caras del mismo
      // gobierno y si divergen, una escribe lo que la otra tiene que corregir.
      // No es cuestión de estiramiento —un piano trae sus 88 teclas grabadas— sino de
      // tesitura: el suelo evita que el solista se hunda bajo el bajo y el techo, que
      // cante donde ya no suena a instrumento tocado.
      // `guitar-electric` va DESPUÉS de las guitarras acústicas de arriba: el bucle rompe
      // en el primer match y `guitar-electric-clean`/`-jazz` entran por esta misma entrada.
      [/organ/, 48, 76],
      [/rhodes/, 48, 79],
      [/piano-acoustic|piano-grand/, 48, 81],
      [/harmonium/, 48, 79],
      [/strings-ensemble/, 55, 81],
      [/marimba/, 45, 84],
      [/xylophone/, 67, 93],
      [/guitar-electric/, 45, 76],
    ];
    for (let fi = 0; fi < acousticFold.length; fi += 1) {
      const [re, lo, hi] = acousticFold[fi];
      if (re.test(String(trackInstrumentBankForFold || ""))) return [lo, hi];
    }
    // RED FÍSICA (2026-08-25, "¿por qué siguen sonando notas estiradas?"): la tabla de
    // arriba es CURADA (rango muestreado recortado al canto cantábile) y solo cubre los
    // bancos que alguien auditó. Los que faltan quedaban SIN ninguna red: censo en vivo
    // → medieval.chords con psaltery 100% de notas fuera (peor 20 st), arabic.pad con
    // qanun 100% (20 st), celtic.flute 44% (23 st). El rango FÍSICO del banco
    // (REAL_BANK_PLAYBACK_PROFILE, lo que de verdad está muestreado) es la red mínima:
    // fuera de él cada nota es pitch-shift audible. Se deja 1 st de holgura por arriba y
    // por abajo (los bordes suelen tener muestra vecina cercana).
    const perfilFisico = (window.REAL_BANK_PLAYBACK_PROFILE || {})[String(trackInstrumentBankForFold || "")];
    if (perfilFisico && Number.isFinite(Number(perfilFisico.midiMin)) && Number.isFinite(Number(perfilFisico.midiMax))
        && Number(perfilFisico.midiMax) - Number(perfilFisico.midiMin) >= 11) {
      return [Number(perfilFisico.midiMin) - 1, Number(perfilFisico.midiMax) + 1];
    }
    // RED GENÉRICA (2026-09-03, oído: "el ney o alguno suena estirado", "trompetas como
    // patos"): un banco que no esté en la tabla de arriba se pliega a su rango REAL del
    // manifest (INSTRUMENT_REAL_SAMPLER_BANKS), con un semitono de margen. Antes, sin fila,
    // el solista de una cara (acordeón en celta y gypsy, gaita, banjo…) cantaba fuera del
    // banco y el sampler estiraba la muestra más cercana.
    const specBanco = (window.REAL_BANK_PLAYBACK_PROFILE || window.INSTRUMENT_REAL_SAMPLER_BANKS || {})[String(trackInstrumentBankForFold || '')];
      if (specBanco && Number.isFinite(specBanco.midiMin) && Number.isFinite(specBanco.midiMax) && specBanco.midiMax - specBanco.midiMin >= 12) {
        return [specBanco.midiMin + 1, specBanco.midiMax - 1];
      }
    return null;
  }

  // SEPARACIÓN DE REGISTROS POR ATRIL (2026-08-07). Detector `medios-amontonados` en
  // bossanova, que es la queja vieja de "denso/turbio/como altavoces viejos": no se
  // arregla con EQ porque nace en el ARREGLO — cuando varias voces ocupan la misma
  // octava sus armónicos se solapan y no se distingue ninguna.
  //
  // Medido contra los géneros que NO amontonan, que es lo que dio la pista:
  //     bossanova  2,80 voces melódicas a la vez · 1,91 de ellas en la MISMA octava
  //     soul       2,13                          · 1,62
  //     jazz       1,77                          · 1,53
  // y sobre todo las MEDIANAS por pista: en soul van repartidas de 44 a 63, mientras
  // en bossa cuatro voces caían en 64-69 — el violão, el piano, la flauta y el saxo
  // amontonados en la misma octava. Un arreglista reparte: el violão lleva el patrón
  // abajo, el piano rellena el medio, el saxo canta y la flauta le contesta encima.
  //
  // Se aplica INTERSECTADO con la ventana del banco (nunca pide notas que el banco no
  // tiene) y solo en el género señalado: en el resto de los medidos no hay
  // amontonamiento, y en el celta el unísono de tres voces ES el idioma.
  //
  // A/B SEMBRADO, pasos apiñados (3+ voces en la misma octava con notas distintas):
  //     semilla 12345: 17,9% -> 13,9%  (peor caso: 7 alturas a la vez -> 5)
  //     semilla   777: 17,1% -> 13,5%
  // AVISO PARA QUIEN SIGA: un primer intento de esta misma tabla NO funcionó (20,7%->
  // 22,1%) y estuve a punto de descartar la idea. El fallo no era la idea sino que la
  // tabla no llegaba a aplicarse: sus ventanas se calcularon suponiendo instrumentos
  // que esas pistas no llevaban, y la intersección con el banco las descartaba por
  // estrechas. Antes de creer un A/B negativo hay que comprobar que la rama se ejecuta
  // — aquí, medir las medianas por pista y ver si se movieron.
  //
  // LO QUE FALTA: `keys` y `guitar_rhythm` NO obedecen (medido: siguen llegando a 76 y
  // 72). Sus acordes los escriben los generadores de patrón, que no pasan por este
  // pliegue, y plegar un acorde nota a nota rompería el voicing: hay que transponer el
  // voicing entero, y eso es harina de otro costal.
  // LA VENTANA SE DESPLAZA POR SECCIÓN, y quien mida tiene que saberlo. En el clímax las
  // voces suben a propósito (build +2, drop +4) y en el break bajan; el panel, que sólo
  // conocía el techo base de la tabla, acusaba a cinco pistas de "salirse de su registro"
  // por exactamente 2 y 4 semitonos — que es el gesto, no un defecto. Se expone para que el
  // diagnóstico use la MISMA tabla que el motor y no una copia que se separa con el tiempo.
  window.OFFSET_REGISTRO_SECCION = { verse: -2, loop: 0, build: 2, drop: 4, break: -3 };

  // Al namespace aquí abajo y no arriba con los demás: es `const`, y leerla antes de su
  // declaración es el TDZ que mató production-fx el 09-01. La pide acabado-saneo-y-registro.js.
  window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL = REGISTRO_POR_GENERO_Y_ATRIL;
  // PUBLICADA para que NADIE MÁS decida el registro por su cuenta (2026-08-31). El plan de
  // frase tenía su propia tabla (PHRASE_REGISTER_HINTS) diciendo dónde ESCRIBE el generador,
  // mientras esta dice dónde debe ACABAR la voz — y en trece géneros se contradecían: en
  // classical el hint manda escribir en 43-76 y el atril pliega a 69-88, que solapan siete
  // semitonos. Según se aplicara o no el pliegue, el lead salía en un sitio o en otro (medido
  // en vivo: 58-72 en una pasada, 67-77 en otra). Dos fuentes de verdad para la misma
  // decisión es justo el patrón que este repo lleva todo el día pagando.
  //   Se publica en window para que el plan de frase pueda PREFERIRLA y escribir ya donde la
  // voz tiene que acabar, en vez de escribir en un sitio y que otro la mueva.
  window.REGISTRO_POR_GENERO_Y_ATRIL = REGISTRO_POR_GENERO_Y_ATRIL;

  // LA QUINTA DEL POWER CHORD TIENE QUE EXISTIR EN EL MODO (helper, 2026-08-09).
  // Un power chord es raíz + quinta justa, y sumar +7 a ciegas es aplicar una tabla que
  // no sabe en qué modo está: en los modos con 2ª menor —el frigio, que es EL modo del
  // metal— el grado v tiene la quinta DISMINUIDA. Con tónica en fa frigio, el acorde de
  // do metía un sol natural contra el fa# del resto de las voces: 9% de 2ª menor entre
  // guitarras distorsionadas, que el detector marcaba en ALTA.
  // Lo que hace un guitarrista ahí no es forzar la quinta: toca la raíz con su octava.
  // Devuelve la nota que debe sonar como segunda voz del acorde.
  function segundaVozDelPowerChord(fundamental) {
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(escala) || !escala.length) return fundamental + 7;
    // SOLO EN MODOS CON 2ª MENOR, y esto es lo que dijo la medición (2026-08-09).
    // Ahí el problema es estructural: el modo lleva b2, el grado v tiene la quinta
    // DISMINUIDA, y forzar la justa mete la nota que choca contra esa b2 — es el caso
    // del frigio, el modo del metal (A/B: 30,2%→18,1% de roce).
    // En los demás modos NO se toca: hardrock y grunge van en blues, cuya escala ya
    // contiene la quinta justa, y ahí el A/B sale mixto (9,2→6,1 pero 1,8→2,4; 3,8→6,6
    // pero 8,2→4,3). Quitarle la quinta a un power chord de rock le quita lo que lo hace
    // un power chord, y no compra nada. La regla se aplica donde está medida.
    // GENERALIZADA (2026-08-13): la regla de verdad es "quinta justa FUERA del modo →
    // octava", no "solo en modos con b2". El atajo del b2 dejaba pasar el mismo choque
    // en DORIAN: cinematic en la# dorian ponía re natural (quinta justa de sol) contra
    // el do# diatónico de las cuerdas — 16 notas, TODO el roce chords×strings del
    // detector. En blues/mayor/menor la quinta diatónica ya pertenece al modo y esta
    // comprobación no cambia nada (el A/B de 08-09 queda respetado); solo actúa en los
    // grados cuyo acorde es disminuido (vii° del mayor, vi° del dorian…), donde forzar
    // la justa es forzar una nota ajena.
    const tonica = ((Math.round(Number(state.autoComposerPhraseRoot) || 48) % 12) + 12) % 12;
    const clasesDelModo = new Set(escala.map((i) => (((tonica + i) % 12) + 12) % 12));
    const quinta = fundamental + 7;
    return clasesDelModo.has((((Math.round(quinta) % 12) + 12) % 12)) ? quinta : fundamental + 12;
  }

  // Golpes del pliegue: por paso, salvo las notas dentro de una ventana sellada por song-theme,
  // que forman UN solo golpe. EL TEMA SE PLIEGA ENTERO (2026-09-07, sonda del tema): las citas
  // del tema son una FRASE, no golpes sueltos; plegarlas nota a nota subía una octava las que
  // caían bajo la ventana y dejaba las demás quietas — contorno roto (rock: 57,57,57,59,62 →
  // 69,69,69,59,62). Extraída de aplicarPliegueRegistroLead por el guardián de tamaño.
  function agruparGolpesParaPliegue(midiClip) {
    const golpes = new Map();
    const ventanasTema = (midiClip.__songThemeProtegido
      && Array.isArray(midiClip.__songThemeProtegido.ventanas)) ? midiClip.__songThemeProtegido.ventanas : [];
    const claveDeGrupo = (paso) => {
      for (let i = 0; i < ventanasTema.length; i += 1) {
        const v = ventanasTema[i];
        if (paso >= Number(v[0]) && paso < Number(v[1])) return 'tema:' + i;
      }
      return paso;
    };
    for (const note of midiClip.notes) {
      if (!note || !Number.isFinite(note.pitch)) continue;
      const clave = claveDeGrupo(Math.round(Number(note.startStep) || 0));
      if (!golpes.has(clave)) golpes.set(clave, []);
      golpes.get(clave).push(note);
    }
    return golpes;
  }

  // Ver el comentario "LA FRASE SE MUEVE ENTERA" en aplicarPliegueRegistroLead. Devuelve true si
  // la línea era monofónica y ya quedó colocada (un desplazamiento único + protección por banco).
  function plegarLineaEnteraSiEsMonofonica(midiClip, golpesDelPliegue, lo, hi, ventanaBanco, trackIdParaRegistro, lineaPorGrados) {
    // EL COLCHÓN CONDUCIDO TAMBIÉN SE MUEVE ENTERO (2026-11-07, lector `paralelas`, cuerdas de lofi): plegado golpe a golpe,
    // la postura que TrancePad eligió para no ir en quintas paralelas volvía a serlo. Una sola octava para todo el clip.
    const esLineaMonofonica = Boolean(midiClip.__colchonConducido) || ((/(lead|solo|melody|^instrument$|arp)/.test(String(trackIdParaRegistro || '').toLowerCase()))
      && golpesDelPliegue.size >= 3
      && (Boolean(lineaPorGrados) || [...golpesDelPliegue.values()].every((v) => v.length === 1)));
    if (!esLineaMonofonica) return false;
    const alturas = midiClip.notes.map((n) => Number(n.pitch)).filter(Number.isFinite);
    let mejorShift = 0; let mejorDentro = -1; let mejorDist = Infinity;
    const centro = (lo + hi) / 2;
    // Con un atril ancho caben varias octavas y el desempate por el centro cambiaba de octava clip a clip: si llega la nota de antes, gana la que la continúa.
    const primera = midiClip.notes.reduce((temprana, n) => (Number(n.startStep) < Number(temprana.startStep) ? n : temprana), midiClip.notes[0]);
    const alturaDeLlegada = lineaPorGrados ? lineaPorGrados.alturaDeLlegada : null;
    const distanciaDeDesempate = (k, mediana) => (Number.isFinite(alturaDeLlegada) ? Math.abs(Number(primera.pitch) + k - alturaDeLlegada) : Math.abs(mediana - centro));
    // EL TEMA ESCRITO QUE YA CABE NO SE MUEVE (2026-12-04, espiado en medieval cantiga: el tema del clímax sonaba en 73-77 y su
    // segunda vuelta, en 61-67). Con un atril de 22 semitonos el tema cabía entero en dos octavas y desempataba la nota de
    // llegada, leída del clip anterior TAL COMO ESTABA al escribir este; ese clip se reescribe después y la continuidad que
    // se buscaba ya no existe. El tema eligió su octava para toda la canción (PeriodoDelSolista.centroDelTema): si cabe, es esa.
    const temaQueYaCabe = Boolean(midiClip.__escritoContraElAcorde) && alturas.length > 0 && alturas.every((a) => a >= lo && a <= hi);
    for (const k of temaQueYaCabe ? [0] : [0, -12, 12, -24, 24, -36, 36]) {
      const dentro = alturas.filter((a) => a + k >= lo && a + k <= hi).length;
      const mediana = alturas.slice().sort((x, y) => x - y)[Math.floor(alturas.length / 2)] + k;
      const dist = distanciaDeDesempate(k, mediana);
      if (dentro > mejorDentro || (dentro === mejorDentro && dist < mejorDist)) { mejorDentro = dentro; mejorDist = dist; mejorShift = k; }
    }
    if (mejorShift) for (const note of midiClip.notes) if (Number.isFinite(note.pitch)) window.moverNotaConSuDeslizamiento(note, mejorShift);   // el slide viaja con la nota
    const duroLo = ventanaBanco ? ventanaBanco[0] : lo - 5;
    // La línea por grados toma el techo de su ventana (atril firme: el repliegue por cambio de banco dejaba cimas en 86); sin banco, el del sinte.
    const duroHi = ventanaBanco ? (lineaPorGrados ? Math.min(ventanaBanco[1], hi) : ventanaBanco[1]) : Math.min(hi + 5, window.DireccionSeria?.techoDelSinte?.() ?? Infinity);
    const giradas = new Set();
    // Si la frase no cabe entera en el banco, sus octavas se eligen juntas, no nota a nota.
    if (!lineaPorGrados && !midiClip.__colchonConducido) window.FraseBajoElTecho?.recogerLaFraseEnElBanco?.(midiClip.notes, duroLo, duroHi);
    // El colchón conducido se protege contra el banco por compás entero: subiendo solo su voz de abajo, la 4.ª volvía a ser 5.ª paralela.
    if (midiClip.__colchonConducido) for (const voces of golpesDelPliegue.values()) {
      const alturas = voces.map((note) => Number(note.pitch)).filter(Number.isFinite);
      const traslado = !alturas.length ? 0 : (Math.min(...alturas) < duroLo && Math.max(...alturas) + 12 <= duroHi) ? 12 : ((Math.max(...alturas) > duroHi && Math.min(...alturas) - 12 >= duroLo) ? -12 : 0);
      if (traslado) for (const note of voces) if (Number.isFinite(note.pitch)) window.moverNotaConSuDeslizamiento(note, traslado);
    }
    for (const note of midiClip.notes) {
      if (!Number.isFinite(note.pitch)) continue;
      // La línea por grados que llega al borde del banco GIRA ahí, como una frase de verdad, en vez de caer una octava
      // nota a nota: en el chelo (hasta 69) y la trompeta, un Mi-Fa-Sol-La se convertía en Mi-Fa-Sol-La-grave.
      if (lineaPorGrados && (note.pitch > duroHi || note.pitch < duroLo)) {
        const reflejada = lineaPorGrados.cuadrar(note.pitch > duroHi ? 2 * duroHi - note.pitch : 2 * duroLo - note.pitch);
        if (reflejada >= duroLo && reflejada <= duroHi) { note.pitch = reflejada; giradas.add(note); continue; }
      }
      while (note.pitch > duroHi) window.moverNotaConSuDeslizamiento(note, -12);
      while (note.pitch < duroLo && note.pitch + 12 <= duroHi) window.moverNotaConSuDeslizamiento(note, 12);
    }
    // EL GIRO CAE EN EL ACORDE (2026-11-06, F6): la nota reflejada se cuadraba a la escala, no al acorde, y
    // FuerteEsAcorde la movía después (lead de orchestral: 38 de 49 notas por canción). Se consulta la misma regla,
    // con la línea entera de contexto, y solo se aplica a las que giraron.
    if (giradas.size) window.FuerteEsAcorde?.posarAlEscribir?.(midiClip, trackIdParaRegistro, midiClip.__chordRootPerBar, { soloEstas: giradas });
    return true;
  }

  // La franja mínima del banco pegada al lado del cruce. Función aparte para que check:instrumentos ejecute ESTA
  // regla y no una copia: la suya se quedó en la del 09-11 y daba al chelo de orchestral 49-69 con el motor en 58-69.
  function franjaDelBancoJuntoAlAtril(ventanaBanco, porAtril, cruce) {
    const anchoBanco = ventanaBanco[1] - ventanaBanco[0];
    const anchoFranja = Math.min(anchoBanco, 11);
    const atrilPorEncima = (porAtril[0] + porAtril[1]) / 2 >= (ventanaBanco[0] + ventanaBanco[1]) / 2;
    const inicioFranja = atrilPorEncima
      ? Math.max(ventanaBanco[0], Math.min(cruce[1], ventanaBanco[1]) - anchoFranja)
      : Math.min(ventanaBanco[1] - anchoFranja, Math.max(cruce[0], ventanaBanco[0]));
    return [inicioFranja, inicioFranja + anchoFranja];
  }
  function aplicarPliegueRegistroLead(midiClip, contexto) {
    // La tonada real celta ya eligió UN registro para toda ella (celta-de-clip + pliegue del fiddle con la
    // mediana de la tonada entera). Este pliegue, por clip y desde varios sitios (el del lead, el final y la
    // red universal de atriles), la volvía a partir en octavas: medido en la gavotte, la parte A en Mi5 dos
    // compases y en Mi4 los dos siguientes (11-16).
    if (window.CeltaDeClip?.esTonadaIntacta(midiClip)) return false;
    const { trackInstrumentBankForFold, trackIdParaRegistro } = contexto;
    const ventanaBanco = ventanaRegistroDeBanco(trackInstrumentBankForFold);
    // La octava sale del REPARTO VERTICAL (partitura-vertical.js, 2026-11-03) donde lo hay: el atril ya separado del solista.
    let porAtrilDelGenero = (window.SEPARAR_REGISTROS_POR_ATRIL !== false && trackIdParaRegistro)
      ? (window.PartituraVertical?.repartoDe(state.autoComposerGenre, trackIdParaRegistro, window.AcabadoSaneoYRegistro?.faseDeRegistro?.(contexto.compasDelClip, midiClip) || state.autoComposerMacroPhase)?.octava
        || (REGISTRO_POR_GENERO_Y_ATRIL[String(state.autoComposerGenre || '').toLowerCase()] || {})[String(trackIdParaRegistro).toLowerCase()] || null) : null;
    // La voz del alma subida por encima del bajo de medios (LeadConModelo, 2026-10-08) lleva el atril de la
    // base UNA OCTAVA ARRIBA: el de techno para `instrument` es [57,69] y la devolvía al sitio del que salía.
    const vozSubidaSobreElBajo = !!(midiClip && midiClip.__compositionTrace && midiClip.__compositionTrace.sobreElBajo);
    // A/B del techo del violín celta (FIDDLE_A_SU_ALTURA, 2026-10-16): el atril pasó de [55,81] a [55,86].
    if (porAtrilDelGenero && window.FIDDLE_A_SU_ALTURA === false && /^celtic$/i.test(String(state.autoComposerGenre || '')) && /^lead$/i.test(String(trackIdParaRegistro))) porAtrilDelGenero = [55, 81];
    const porAtrilSinPersonalidad = (porAtrilDelGenero && vozSubidaSobreElBajo) ? [porAtrilDelGenero[0] + 12, porAtrilDelGenero[1] + 12] : porAtrilDelGenero;
    // El sitio del lead en ESTA canción (PartituraVertical.registroDelLeadDeLaCancion: trance, 2026-11-05).
    const registroDeLaCancion = window.PartituraVertical?.registroDelLeadDeLaCancion?.(state.autoComposerGenre, trackIdParaRegistro) || 0;
    const porAtril = porAtrilSinPersonalidad && registroDeLaCancion ? [porAtrilSinPersonalidad[0] + registroDeLaCancion, porAtrilSinPersonalidad[1] + registroDeLaCancion] : porAtrilSinPersonalidad;
    let ventana = ventanaBanco;
    if (porAtril) {
      // El atril pide un registro; el banco manda sobre lo que EXISTE. Si la
      // intersección deja menos de una octava, el atril pedía algo que ese banco no
      // puede dar: se respeta el banco antes que encajonar la melodía.
      const cruce = ventanaBanco
        ? [Math.max(ventanaBanco[0], porAtril[0]), Math.min(ventanaBanco[1], porAtril[1])]
        : porAtril;
      // …PERO NO TODO EL BANCO (2026-09-11, check:instrumentos ATRIL-DESCARTADO, 81 voces): cuando el cruce
      // no llegaba a una octava se soltaba la voz por el banco ENTERO, y un pad de rhodes de house pensado para
      // 45-58 acababa tocando hasta 79, o el ney de arabic en 71-88 por encima de todo el mundo. Se toma la
      // franja del banco (≥11 st, o el banco si es más estrecho) más cercana al atril: la voz queda lo más
      // cerca de su sitio que el instrumento permite.
      if (cruce[1] - cruce[0] >= 11 || !ventanaBanco) {
        ventana = (cruce[1] - cruce[0] >= 11) ? cruce : (ventanaBanco || porAtril);
      } else {
        // LA FRANJA SE PEGA AL CRUCE, NO SE ENSANCHA AL BANCO ENTERO (2026-10-26, censo BARRO-GRAVE en asiandub
        // bhangra-dub: el saz de la 2.ª voz a 43-53 con el pad de dub y el sub). El atril de cuerda 55-79 cruzado con
        // el saz (43-64) deja 9 semitonos, menos del mínimo, y la franja se abría al ancho del ATRIL recortado al
        // banco: 21 semitonos = el saz entero, o sea ningún atril. Ahora la franja mide lo mínimo (11) y se apoya en
        // el lado del cruce: si el atril queda por encima del banco, la franja es la cima del banco (53-64); si queda
        // por debajo, su suelo. El instrumento sigue dentro de lo muestreado y lo más cerca posible de donde el
        // arreglista lo quería.
        ventana = franjaDelBancoJuntoAlAtril(ventanaBanco, porAtril, cruce);
      }
    }
    if (!ventana) return false;
    // CONTRASTE DE REGISTRO POR SECCIÓN (2026-08-26, plan "temazos" pieza 3 — la seña
    // nº1 con la que un oyente ciego etiqueta la forma): verso grave y recogido ↔
    // estribillo/drop agudo y brillante. La ventana del atril se DESPLAZA por sección
    // (reloj de escritura, la misma fase macro que gobierna el clip que se está
    // escribiendo) y el pliegue de siempre hace el resto. El BANCO sigue mandando: el
    // desplazamiento se recruza con su ventana y, si estrecha demasiado, se revierte.
    // El BAJO queda fuera: es el ancla, no el color — su registro no cuenta la forma.
    if (!/bass|sub|808|reese/.test(String(trackIdParaRegistro || '').toLowerCase())) {
      const OFFSET_REGISTRO_SECCION = window.OFFSET_REGISTRO_SECCION;
      let claveSeccionRegistro = 'loop';
      try {
        claveSeccionRegistro = String((typeof window.getAutoComposerSectionKey === 'function'
          ? window.getAutoComposerSectionKey(window.AcabadoSaneoYRegistro?.faseDeRegistro?.(contexto.compasDelClip, midiClip) || state.autoComposerMacroPhase) : '') || 'loop').toLowerCase();
      } catch (e) { claveSeccionRegistro = 'loop'; }
      const offsetSeccion = Number(OFFSET_REGISTRO_SECCION[claveSeccionRegistro]) || 0;
      if (offsetSeccion !== 0) {
        // El techo firme (lead de clásica y orquestal, FraseBajoElTecho) no sube con la sección: en el clímax solo sube el suelo.
        const techoFirme = window.FraseBajoElTecho?.techoFirmeDelAtril?.(state.autoComposerGenre, trackIdParaRegistro) ?? Infinity;
        const desplazada = [ventana[0] + offsetSeccion, Math.min(ventana[1] + offsetSeccion, techoFirme, ventanaBanco ? Infinity : (window.DireccionSeria?.techoDelSinte?.() ?? Infinity))];
        const recruzada = ventanaBanco
          ? [Math.max(ventanaBanco[0], desplazada[0]), Math.min(ventanaBanco[1], desplazada[1])]
          : desplazada;
        if (recruzada[1] - recruzada[0] >= 11) ventana = recruzada;
      }
    }
    // EL TECHO DE SUEÑO TAMBIÉN AQUÍ (2026-12-17, crítica de sueño). El compositor simbólico ya cerraba la voz en Mi5
    // (SUENO_PITCH_CEIL), pero este pliegue la volvía a subir al registro del banco: con flauta, ney o violín de solista
    // medido 60-88, 71-93 y 55-84 —la queja de «tonos agudos que no dejan dormir» (07-08)—. En sueño la ventana de
    // todas las voces (salvo el bajo) no pasa de Mi5; si el banco no deja una octava debajo, se queda en lo que deje. El
    // colchón también: el acorde de en medio lo escribe IngravidezSustain bajo Mi5 y aquí salía una octava arriba (Do6).
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()
        && !/bass|sub|808|reese/.test(String(trackIdParaRegistro || '').toLowerCase())) {
      const techoDeSueno = Number.isFinite(Number(window.SUENO_PITCH_CEIL)) ? Number(window.SUENO_PITCH_CEIL) : 76;
      if (ventana[1] > techoDeSueno) ventana = [Math.max(ventanaBanco ? ventanaBanco[0] : 0, Math.min(ventana[0], techoDeSueno - 11)), techoDeSueno];
    }
    // LA VENTANA EFECTIVA SE PUBLICA (2026-09-06). La que se aplica no es siempre la de la
    // tabla: si lo que pide el atril no cabe en lo que el banco puede dar, manda el banco
    // (unas líneas arriba), y además se desplaza por sección. El panel comparaba contra la
    // tabla y acusaba al pad de funk de estar 11 semitonos fuera de su ventana cuando en
    // realidad estaba DENTRO de la suya. Publicarla evita que el diagnóstico replique esta
    // lógica en una copia que se separaría con el tiempo — el motor ya sabe la respuesta.
    try {
      if (trackIdParaRegistro) {
        window.__VENTANA_EFECTIVA_POR_PISTA = window.__VENTANA_EFECTIVA_POR_PISTA || {};
        window.__VENTANA_EFECTIVA_POR_PISTA[String(trackIdParaRegistro).toLowerCase()] = ventana.slice();
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'publicar la ventana efectiva de registro'); }
    // EL PIANO A DOS MANOS NO SE PLIEGA POR GOLPE (2026-10-27, espiado en rock y funkrock): cada golpe lleva las dos manos
    // (41-72, 31 semitonos) y ninguna octava lo mete en una ventana de 12-15; el «menor desborde» lo subía entero en rock
    // (40-68 → 52-80, la derecha tintineando sobre la voz) y en funkrock la memoria de sección lo bajaba a 29, bajo el
    // bajo. El generador ya coloca cada mano en su registro (izquierda 38-50, derecha 55-79): la ventana se publica para
    // los demás dueños y el pliegue no toca sus golpes.
    if (/^PianoDosManos/.test(String((midiClip && midiClip.__compositionTrace && midiClip.__compositionTrace.generator) || ''))) return false;
    const [lo, hi] = ventana;
    // SE PLIEGA EL GOLPE ENTERO, NO CADA VOZ (2026-09-05). Tercer sitio con el mismo fallo,
    // y el que quedaba vivo: cazado con la pila de llamadas justo en el instante en que el
    // pitch pasaba a 65 teniendo un 64 en el mismo golpe. Se llama "…Lead" pero por aquí
    // pasan pistas de ACORDE (synth_stab entre ellas), y bajar una sola voz por no caber en
    // la ventana rompe el voicing: la que baja aterriza a semitono de otra. Eran los racimos
    // que el usuario veía en el panel. Con una sola nota en el golpe se comporta igual que
    // antes; con varias, baja el acorde completo y conserva las distancias.
    const golpesDelPliegue = agruparGolpesParaPliegue(midiClip);
    // LA FRASE SE MUEVE ENTERA, CADA NOTA NO (2026-09-08, synthwave de referencia). Una línea
    // monofónica escrita en 76-84 con ventana 55-68 se plegaba golpe a golpe: unas notas bajaban
    // una octava y otras dos (83 → 59 junto a 79 → 67), y la subida de la frase se convertía en
    // una caída — el "contorno roto" que suena a arcaico aunque cada nota esté en escala. Para
    // las líneas de UNA voz se elige UN desplazamiento de octava para toda la frase (el que deja
    // más notas dentro del atril) y solo después se protege nota a nota contra el BANCO, que es
    // el límite físico; el atril coloca, no encajona. Los acordes siguen plegándose por golpe.
    const generoDelClip = String(state.autoComposerGenre || '');
    const cuadrarLinea = (altura) => window.quantizeToGenreScale(altura, (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0), window.getAutoComposerScaleIntervals(null));
    const lineaPorGrados = window.OrchestralMelodyGenerator?.esPistaQueCamina?.(generoDelClip, trackIdParaRegistro)
      ? { alturaDeLlegada: window.PeriodoDelSolista?.alturaConQueLlegaLaPista?.(trackIdParaRegistro, contexto.compasDelClip), cuadrar: cuadrarLinea } : null;
    if (plegarLineaEnteraSiEsMonofonica(midiClip, golpesDelPliegue, lo, hi, ventanaBanco, trackIdParaRegistro, lineaPorGrados)) return false;
    for (const voces of golpesDelPliegue.values()) {
      const masAguda = Math.max(...voces.map((note) => Number(note.pitch)));
      const masGrave = Math.min(...voces.map((note) => Number(note.pitch)));
      let desplazamiento = 0;
      // El techo manda sobre el suelo: un acorde demasiado ancho para la ventana se prefiere
      // grave antes que chillón.
      while (masAguda + desplazamiento > hi) desplazamiento -= 12;
      while (masGrave + desplazamiento < lo && masAguda + desplazamiento + 12 <= hi) desplazamiento += 12;
      // …PERO UN SEMITONO DE TECHO NO VALE UNA OCTAVA DE SUELO (2026-10-01, oído: "algo produce
      // mucha densidad, no sé si es el bajo; pasa a veces y en distintos géneros"). Espiado en
      // lofi: el pad se escribe en 60-63-67, su atril es 45-57 y en `break` la ventana baja a
      // 42-54. Una octava abajo el acorde queda en 48-51-55 — UN semitono sobre el techo — y
      // la regla de arriba lo bajaba otra octava: 36-39-43, una tríada cerrada en el registro
      // del bajo (que toca 36-46). Nadie desafina; es barro, y se le atribuye al bajo. "A
      // veces" porque depende de la sección (el desplazamiento) y del acorde (su anchura).
      // Si el golpe no cabe, se queda en la octava que MENOS se sale; a igualdad, grave.
      // Vara: lector `barro-grave`. Knob: window.PLIEGUE_MENOR_DESBORDE = false.
      if (window.PLIEGUE_MENOR_DESBORDE !== false && masGrave + desplazamiento < lo) {
        const faltaPorAbajo = lo - (masGrave + desplazamiento);
        const sobraPorArriba = masAguda + desplazamiento + 12 - hi;
        if (sobraPorArriba < faltaPorAbajo) desplazamiento += 12;
      }
      if (!desplazamiento) continue;
      for (const note of voces) window.moverNotaConSuDeslizamiento(note, desplazamiento);
    }
    return false;
  }





  // TONADA → PASOS (2026-09-11, extraída de generarTonadaCeltaReal). Las tonadas de SESIÓN traen la vuelta entera
  // en corcheas (fracciones incluidas: puntillos de hornpipe y strathspey, tresillos); las de antes, A/B en grados.
  // Las dos acaban en la misma secuencia de pasos {semis, start, dur, roll} y en su largo en pasos del motor.
  // LILT 6/8 (07-22): las 6 corcheas del jig van al esqueleto [0,3,5,8,11,13] de 16 pasos para que cojee con el
  // El esqueleto de 6/8 y el paso de corcheas a rejilla viven en celta-de-clip.js.



  // ── APEX DE FRASE (oído 07-23 "les falta intención — se quedan a medias, no terminan de
  // reventar"): los generadores hacen arcos educados (sube-baja) pero la nota CUMBRE de cada
  // frase era una nota más — sin llegada. Un intérprete con intención hace 3 cosas en el apex:
  // lo PEGA más fuerte (+10/+14 en sección fuerte), lo SOSTIENE (la nota canta hasta la
  // siguiente — es la llegada, no una de paso) y luego suelta. Post-pase sobre el lead de todas
  // las rutas. Excluidos: hipnóticos (la célula idéntica ES el motivo — no distorsionar) y
  // drones/sueño.
  function aplicarApexDeFrase(midiClip, contexto) {
    const generoApex = String(contexto.genreForLead || state.autoComposerGenre || '').toLowerCase();
    if (/^(techno|minimal|techhouse|hardtechno|psytrance|goa|acid|ingravidez|sueno|orbita|ambient|newage|chillout)$/.test(generoApex)) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 6) return;
    const SPB_APEX = window.STEPS || 16;
    const FRASE_APEX = SPB_APEX * 4;
    const ordenApex = midiClip.notes
      .filter((n) => n && Number.isFinite(n.pitch))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (ordenApex.length < 6) return;
    const apexPorFrase = new Map();
    for (const notaA of ordenApex) {
      const fraseIdx = Math.floor((Number(notaA.startStep) || 0) / FRASE_APEX);
      const actual = apexPorFrase.get(fraseIdx);
      if (!actual || Number(notaA.pitch) > Number(actual.pitch)) apexPorFrase.set(fraseIdx, notaA);
    }
    const esFuerteApex = /(chorus|solo|drop|peak|final|lift|estribillo|climax)/.test(String(contexto.sectionForClip || '').toLowerCase());
    for (const apex of apexPorFrase.values()) {
      apex.velocity = Math.min(124, Math.round((Number(apex.velocity) || 90) + (esFuerteApex ? 14 : 10)));
      const idxApex = ordenApex.indexOf(apex);
      const siguienteApex = ordenApex[idxApex + 1];
      if (siguienteApex) {
        const huecoApex = (Number(siguienteApex.startStep) || 0) - (Number(apex.startStep) || 0);
        if (huecoApex > (Number(apex.durationSteps) || 1)) apex.durationSteps = Math.max(1, huecoApex);
      } else {
        apex.durationSteps = Math.max(Number(apex.durationSteps) || 1, 4);
      }
    }
  }

  // REPRISE — el TEMA que vuelve (palanca #1 de emoción): guarda el motivo del lead en la primera
  // sección FUERTE (chorus/solo/drop) de la canción y lo REDESPLIEGA transpuesto/elevado cuando el
  // sistema de reprise/theme-recall se arma (run-bar detecta cuándo, cada 3-4 secciones y al final).
  // Antes el recall solo cambiaba la FAMILIA melódica → el tema no volvía de verdad. Ahora el gancho
  // del principio REGRESA reconocible pero transformado (subido por repriseTranspose). Knob: THEME_REPRISE.
  function guardarTemaLeadSiFuerte(midiClip, contexto) {
    const { sectionForClip, keyShiftForClip, isLeadForModel, trackLower } = contexto;
    if (!isLeadForModel && !/(lead|solo|melody)/.test(String(trackLower || ''))) return;
    if (!/(chorus|solo|drop|peak|final|lift|estribillo|climax)/.test(String(sectionForClip || '').toLowerCase())) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 4) return;
    // El tema se fija UNA vez por canción (el 1er estribillo manda) para que sea reconocible al volver.
    if (state.__savedThemeSongCounter === state.autoComposerSongCounter && Array.isArray(state.__savedThemeSeq)) return;
    const tonica = (Number(state.autoComposerPhraseRoot) || 60) + (Number(keyShiftForClip) || 0);
    // IDENTIDAD ÚNICA (F1-bis, auditoría 07-23): la reprise guardaba el clip ENTERO del estribillo
    // mientras el slot literal guardaba la CABEZA (2 compases) y el motor F1-F4 capturaba groove —
    // tres "temas" distintos diluían la memorabilidad. Ahora la reprise guarda LA CABEZA (la misma
    // base que el slot: lo que el oyente registra como gancho) y se la OFRECE al motor F1-F4
    // (que la adopta si groove/build no dieron motivo digno) → fragmentación, apoteosis, cita del
    // bajo y reprise trabajan EL MISMO material. Knob: THEME_SINGLE_IDENTITY=false → clip entero.
    const cabezaSteps = (window.STEPS || 16) * 2;
    const notasTema = midiClip.notes
      .filter((n) => n && Number.isFinite(n.pitch)
        && (Number(n.startStep) < cabezaSteps))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const seq = notasTema
      .map((n) => ({ semis: Math.round(Number(n.pitch)) - tonica, start: Math.round(Number(n.startStep) || 0), dur: Math.max(1, Math.round(Number(n.durationSteps) || 1)), vel: Math.round(Number(n.velocity) || 96) }));
    // 4→3: al capturar solo la CABEZA, los hooks urbanos ralos (trap/drill, 3 notas — el
    // mismo umbral que el slot literal) se quedaban sin reprise.
    if (seq.length >= 3) {
      state.__savedThemeSeq = seq;
      state.__savedThemeSongCounter = state.autoComposerSongCounter;
      // Ofrecer la MISMA cabeza al motor F1-F4 (adopta solo si aún no tiene tema digno).
      if (typeof window.adoptSongThemeFromChorus === 'function') {
        try {
          window.adoptSongThemeFromChorus(notasTema, { startBar: Math.max(0, Math.round(Number(contexto.clip?.startBar) || 0)) });
        } catch (e) { window.RedDeFallos?.avisar(e, "la adopción nunca debe romper la reprise"); }
      }
    }
  }








  /**
   * RUTAS DE FAMILIA POR TABLA (2026-10-07, fase E4 del plan de compositores). Este enrutador decide quién
   * escribe cada clip con ~300 ramas `if` en orden, y el orden de las ramas ES la política. Una familia
   * puede declarar sus ramas como filas (ver FlamencoDeClip.rutasDelEnrutador): aquí se recorren en orden
   * con la MISMA semántica que las ramas que sustituyen —la primera que escribe gana; un generador que
   * devuelve false deja pasar a la siguiente fila—. Fila: { pista, conRaiz, cuando(receta), escribir |
   * silencio }. Devuelve true si alguna fila resolvió el clip.
   */
  function recorrerRutasDeFamilia(rutas, midiClip, trackLower, contexto) {
    if (!Array.isArray(rutas)) return false;
    const receta = state.autoComposerSongRecipe || {};
    for (const ruta of rutas) {
      if (!ruta.pista.test(trackLower)) continue;
      if (ruta.conRaiz && !Number.isFinite(contexto.chordRootForClip)) continue;
      if (typeof ruta.cuando === 'function' && !ruta.cuando(receta)) continue;
      if (ruta.silencio) {
        midiClip.notes = [];
        midiClip.modifiedAt = Date.now();
        contexto.traceComposition(ruta.silencio);
        return true;
      }
      if (ruta.escribir(midiClip, contexto)) return true;
    }
    return false;
  }

  /**
   * LA VOZ DEL ALMA EN LA PISTA DE VOZ DE LA BASE (2026-10-06, techno + flamenco: el techno no crea pista
   * `lead`, su voz es `instrument`, y el alma no tenía dónde cantar — medido: ni una nota de flamenco).
   * Si el reparto de papeles da la voz a otro género y la base canta en `instrument`, ese clip lo escribe
   * el lead con modelo de ESE género (la falseta, el oud…) con su instrumento (mapa). El proceso de la
   * base calla aquí: ya pone pulso, sub y acordes. Knob: window.VOZ_DEL_ALMA_EN_LA_BASE = false.
   */
  function escribirVozDelAlmaEnLaPistaDeVoz(midiClip, generoDeLaBase, contexto) {
    if (window.VOZ_DEL_ALMA_EN_LA_BASE === false || !window.RepartoDePapeles) return false;
    const generoDeLaVoz = window.RepartoDePapeles.generoDe('lead');
    if (!generoDeLaVoz || generoDeLaVoz === generoDeLaBase) return false;
    if (window.RepartoDePapeles.pistaDeVozDe(generoDeLaBase) !== 'instrument') return false;
    if (!window.SymbolicComposer || typeof window.SymbolicComposer.generateMelodyForClip !== 'function') return false;
    return !!generarLeadConModelo(midiClip, Object.assign({}, contexto,
      { genreForLead: generoDeLaVoz, isLeadForModel: true, bandLeadSectionMode: null }));
  }

  function raizDelAcordeDelClip({ keyShiftForClip, clip, trackId }) {
    const phraseRoot = Number(state.autoComposerPhraseRoot);
    const shiftedPhraseRoot = Number.isFinite(phraseRoot) ? phraseRoot + keyShiftForClip : phraseRoot;
    const raizDelMaster = window.AlineacionExterna?.raizEn(Number(clip.startBar) || 0, shiftedPhraseRoot); if (Number.isFinite(raizDelMaster)) return raizDelMaster; // ENSAMBLE (05-10, mando-companero.js)
    // FALLBACK ALINEADO CON LAS MELÓDICAS (2026-07-28). Las pistas melódicas reciben
    // keyRootMidi = phraseRoot + keyShiftForClip; este fallback daba prioridad a
    // autoComposerBandChordRoot, que es el acorde vivo del sistema de BANDA y (a) en un
    // género no-banda puede venir rancio de la canción anterior y (b) NO llevaba el
    // keyShiftForClip, así que ignoraba la transposición del clip. Resultado medido en un
    // snapshot de techno: bajo clavado en C el 94% del tiempo mientras pad, instrument y
    // stab gravitaban en D/G/A — el bajo tocando en otra tonalidad que el resto.
    // En géneros de BANDA el acorde de la progresión sigue mandando (ahí bandChordRoot ES
    // la referencia correcta y va sincronizado); fuera de ellos manda la tónica de la frase,
    // que es la misma que ven las melódicas.
    const globalRootCrudo = Number(state.autoComposerBandChordRoot);
    const globalRoot = Number.isFinite(globalRootCrudo) ? globalRootCrudo + keyShiftForClip : NaN;
    const generoDelClip = String(state.autoComposerGenre || "").toLowerCase();
    const esBanda = (typeof window.isBandGenre === "function")
      ? window.isBandGenre(generoDelClip)
      : !!(window.AUTO_COMPOSER_REAL_BAND_GENRES
        && typeof window.AUTO_COMPOSER_REAL_BAND_GENRES.has === "function"
        && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(generoDelClip));
    const preferido = esBanda
      ? (Number.isFinite(globalRoot) ? globalRoot : shiftedPhraseRoot)
      : (Number.isFinite(shiftedPhraseRoot) ? shiftedPhraseRoot : globalRoot);
    const fallback = Number.isFinite(preferido) ? preferido : getTrackBaseNote(trackId);
    // TRAZA (2026-08-30): cuántos clips se escriben sobre la TÓNICA PELADA en vez de sobre
    // el grado del compás. Es la diferencia entre una voz que sigue la progresión y una
    // que se queda plantada en la tónica mientras la armonía se mueve. Se cuenta por
    // género y pista para no volver a deducirlo leyendo variables sueltas.
    // En consola: window.raizDeClipStats()  ·  (true) reinicia.
    const anotarRaiz = (via) => {
      if (window.__RADIO_RENDER_OFFLINE === true) return;
      try {
        const alm = (window.__raizClip = window.__raizClip || Object.create(null));
        const k = `${String(state.autoComposerGenre || '?').toLowerCase()}·${String(trackId || '?').toLowerCase()}`;
        const f = (alm[k] = alm[k] || { tonica: 0, progresion: 0 });
        f[via] += 1;
      } catch (e) { window.RedDeFallos?.avisar(e, "la traza nunca decide nada"); }
    };
    if (!Number.isFinite(phraseRoot)) { anotarRaiz('tonica'); return fallback; }
    // EL MISMO GATE DE BANDA QUE SU GEMELA. chordRootPerBarForClip lo tiene desde el 04-08
    // (ver la nota allí) y aquí faltaba, siendo esta raíz la BASE sobre la que aquella suma
    // todos sus offsets: getBandChordOffsetForBar responde con bandState.currentProgression
    // sin mirar el género, así que en un NO-banda podía recoger la progresión rancia del
    // último género de banda que sonara.
    // LOS NO-BANDA TAMBIÉN TIENEN PROGRESIÓN (2026-08-30). Este gate mandaba a los géneros
    // no-banda a `fallback`, que es la TÓNICA de la canción: sus clips se escribían todos
    // sobre el mismo centro mientras la progresión recorría 4-6 raíces. Medido:
    //   · raizDeClipStats → 100 % de los clips sobre la tónica pelada en techno, asiandub
    //     y fusion (las 10 pistas de fusion, 266 clips de lead incluidos).
    //   · y LLEGA AL ALTAVOZ: separando el acierto armónico por grado, las voces aciertan
    //     con el acorde de TÓNICA y se hunden en los demás — techno instrument 100 %→61 %,
    //     trance pad 92 %→44 %, trance instrument 75 %→23 %. El control de BANDA da lo
    //     contrario (rock guitar_rhythm 18 %→84 %), que es como debe ser.
    // Era el motivo de "todo suena en la misma línea" en la mitad del catálogo.
    //
    // El gate se puso porque `getBandChordOffsetForBar` respondía con la progresión RANCIA
    // de la última banda sonada; la cura era no preguntarle a la banda, no renunciar a la
    // armonía. Aquí se usa la autoridad canónica (`getArrangementDiatonicChord`), la misma
    // que leen las demás voces y el bajo.
    // MODALES DE BORDÓN EXCLUIDOS: en arabic/indian/raga la tónica fija ES el idioma.
    // Knob: window.NOBANDA_SIGUE_PROGRESION = false.
    if (!esBanda) {
      if (window.getArrangementDiatonicChord?.centroFijoDeClub?.(generoDelClip)) { anotarRaiz('tonica'); return fallback; }   // goa: ver helpers.js
      const modalDeBordon = /(arabic|maqam|oriental|indian|raga|nativeamerican)/.test(generoDelClip);
      if (window.NOBANDA_SIGUE_PROGRESION !== false && !modalDeBordon
          && typeof window.getArrangementDiatonicChord === 'function') {
        const barDelClip = Math.max(0, Number(clip.startBar) || 0);
        const acordeCanon = window.getArrangementDiatonicChord(barDelClip);
        if (Array.isArray(acordeCanon) && Number.isFinite(Number(acordeCanon[0]))) {
          const claseCanon = ((Math.round(Number(acordeCanon[0])) % 12) + 12) % 12;
          const claseFallback = ((Math.round(Number(fallback)) % 12) + 12) % 12;
          const desplazada = fallback + (((claseCanon - claseFallback) % 12 + 12) % 12);
          anotarRaiz('progresion');
          return raizDentroDeLaEscala(desplazada, shiftedPhraseRoot);
        }
      }
      anotarRaiz('tonica');
      return fallback;
    }
    const bc = window.BandComposer || window._autoDjBandComposer;
    if (!bc || typeof bc.getBandChordOffsetForBar !== "function") return fallback;
    const genreKey = String(state.autoComposerGenre || "").toLowerCase();
    const offset = bc.getBandChordOffsetForBar(genreKey, Number(clip.startBar) || 0);
    anotarRaiz(Number.isFinite(offset) ? 'progresion' : 'tonica');
    const elegida = Number.isFinite(offset) ? shiftedPhraseRoot + offset : fallback;
    // La OTRA fuente de raíz. El pad usa esta cuando no hay acorde por compás, así que
    // sin cuantizarla aquí también seguían colándose notas fuera del modo.
    return raizDentroDeLaEscala(elegida, shiftedPhraseRoot);
  }

  function raicesPorCompasDelClip({ clip, imponerCadenciaAlPeriodo, periodoFundamentalDeGrados, keyShiftForClip, chordRootForClip }) {
    const totalBars = Math.max(1, Math.min(16, Math.round(Number(clip.durationBars) || 1)));
    const phraseRoot = Number(state.autoComposerPhraseRoot);
    const bc = window.BandComposer || window._autoDjBandComposer;
    const genreKey = String(state.autoComposerGenre || "").toLowerCase();
    const startBar = Number(clip.startBar) || 0;
    // SOLO PARA GÉNEROS DE BANDA (2026-08-04): getBandChordOffsetForBar responde con
    // bandState.currentProgression SIN gate de género — si el AutoDJ pasó por una banda,
    // la progresión RANCIA seguía pisando a los electrónicos… y según el MOMENTO en que
    // se escribía cada clip, unos caían aquí y otros a los grados congelados: el pad de
    // trance aguantaba 4 compases por acorde (avance de banda) mientras su bajo rotaba
    // por compás — dos progresiones a la vez, medido compás a compás. flamenco ya se
    // excluía a mano (esFlamencoModal): era el síntoma de esta clase, no el caso único.
    const esGeneroDeBandaProg = (typeof window.isBandGenre === "function" && window.isBandGenre(genreKey))
      || (window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genreKey));
    const perBarAvailable = Number.isFinite(phraseRoot)
      && esGeneroDeBandaProg
      && bc && typeof bc.getBandChordOffsetForBar === "function";
    // LA BANDA MANDA LA ARMONÍA SOLO SI DE VERDAD LA LLEVA (2026-09-15, synthwave: "suenan dos
    // leads, parecen dos canciones distintas"). Medido con la ficha: 47 % de las notas de
    // synthwave en desacuerdo con la raíz del arreglo; house/techno/trance/psytrance, 0 %. La
    // causa: app.js mete synthwave (y pop, reggaeton, afrobeats, drill, hardcore, jazz, metal)
    // en AUTO_COMPOSER_REAL_BAND_GENRES para el REALISMO de banda, pero band-composer no lleva
    // su armonía —getBandChordOffsetForBar devuelve null en todos los compases—. Este builder
    // leía ese Set, se declaraba "banda", se SALTABA el congelado de la progresión por canción y
    // caía a la receta por nombre; getArrangementDiatonicChord leía el mismo Set pero, sin
    // offset, caía a los grados vivos del plan de frase. Dos verdades. Aquí "banda" para la
    // armonía significa lo mismo que allí: band-composer responde con un acorde para el compás.
    // Los géneros de banda estrictos (rock, punk, reggae…) siguen exactamente igual.
    const bandaMandaLaArmonia = perBarAvailable
      && Number.isFinite(bc.getBandChordOffsetForBar(genreKey, Number(clip.startBar) || 0));
    // REPARTO DE PAPELES (2026-10-05, mezcla de géneros): la progresión modal es del ALMA cuando
    // llega al nivel 'escala' (techno + flamenco al 35 %: la andaluza del flamenco sobre el pulso del
    // techno). Solo la tabla y el repertorio; el palo flamenco de abajo sigue atado al género vivo.
    const generoModal = (window.RepartoDePapeles && window.RepartoDePapeles.generoDe('progresion')) || genreKey;
    // Donde los acordes se componen por canción (gypsy swing, 12-27: las seis canciones medidas tocaban LA MISMA i-iv-V-i de esta tabla), no.
    const seComponen = generoModal === genreKey && window.PlanArmonico?.mandaEn(genreKey);
    let modalProg = (window.MODAL_PROGRESSION !== false && !seComponen) ? NON_BAND_MODAL_PROG[generoModal] : null;
    // EL REPERTORIO MODAL DE LA CANCIÓN (2026-10-04, huella armónica: celta con la MISMA progresión en
    // las 20 canciones). Si el género tiene repertorio en la gramática, la parte A y la B salen de él
    // por nº de canción, traducidas a los intervalos del modo vivo. Ver gramatica-armonica.js.
    const cancionDelRepertorio = Number(state.autoComposerSongCounter) || 0;
    const intervalosDelRepertorio = (modalProg && window.GramaticaArmonica && typeof window.gradosArmonicosVivos === 'function')
      ? window.gradosArmonicosVivos('chordRootPerBar') : null;
    const modalDelRepertorio = intervalosDelRepertorio ? window.GramaticaArmonica.progresionModal(generoModal, 'A', cancionDelRepertorio, intervalosDelRepertorio) : null;
    if (modalDelRepertorio) modalProg = modalDelRepertorio;
    // FLAMENCO por PALO: alegrías/rumba son MAYORES (I-V-vi-IV) — el resto, andaluza frigia.
    const esFlamencoModal = genreKey === "flamenco" && window.MODAL_PROGRESSION !== false;
    let paloFlamencoMayor = false;
    if (esFlamencoModal) {
      const paloProg = String(recetaVivaDeCancion().subgenre || "").toLowerCase();
      paloFlamencoMayor = /^(alegrias|rumba|cantina|cantinas|tanguillo)$/.test(paloProg);
      // Los palos frigios toman su período del repertorio de la gramática (la andaluza siempre dentro,
      // lo que la rodea cambia por canción); sin repertorio, la andaluza de cuatro de siempre.
      modalProg = paloFlamencoMayor
        ? [0, -5, -3, -7]    // I-V-vi-IV mayor (alegrías/rumba) — su referencia SÍ es la tónica mayor
        : (modalDelRepertorio || [5, 3, 1, 0]);      // iv-bIII-bII-I andaluza desde la tónica FRIGIA (ver nota arriba)
      // Alegrías y cantiñas: tónica y dominante, no la progresión del pop (ver la tabla).
      if (/^(alegrias|cantina|cantinas)$/.test(paloProg) && window.MODAL_PARTE_B !== false) modalProg = FLAMENCO_ALEGRIAS_PARTE_A;
      if (paloProg === 'tanguillo' && window.TANGUILLO_TONICA_DOMINANTE !== false) modalProg = FLAMENCO_TANGUILLO;
    }
    // LA PARTE B DEL FOLK: en el pico y en el break suena la segunda progresión del género (ver
    // NON_BAND_MODAL_PROG_PARTE_B). Se decide por la fase macro del compás ABSOLUTO —el mismo
    // reloj que el viaje armónico de abajo—, así bajo, rítmica y melodía cambian a la vez.
    const paloDeLaParteB = (esFlamencoModal && modalProg === FLAMENCO_ALEGRIAS_PARTE_A) ? 'flamenco:alegrias' : generoModal;
    // Rumba y tanguillo: por el palo, no por "empieza en la tónica" — varios períodos frigios del
    // repertorio empiezan en ella (el vaivén I-bII) y se quedaban sin parte B.
    const esFlamencoMayorSinParteB = esFlamencoModal && paloDeLaParteB === 'flamenco' && paloFlamencoMayor;   // rumba, tanguillo
    // SUBDOMINANTE QUE EL MODO NO TIENE: en el menor húngaro (kopanica) el cuarto grado es
    // aumentado, así que la raíz +5 no existe y la plegadura la devolvía a la tónica — la parte B
    // se quedaba en un pedal (medido: [0 0 0 0 0 0 7 0]). Su sitio lo toma la submediante (+8),
    // que sí está en ese modo y cumple la misma función de alejarse de la tónica.
    const modalProgParteB = (() => {
      const declarada = (modalProg && window.MODAL_PARTE_B !== false && !esFlamencoMayorSinParteB)
        ? ((modalDelRepertorio && modalProg === modalDelRepertorio && window.GramaticaArmonica.progresionModal(generoModal, 'B', cancionDelRepertorio, intervalosDelRepertorio))
          || NON_BAND_MODAL_PROG_PARTE_B[paloDeLaParteB] || null) : null;
      const intervalosDelModo = (declarada && typeof window.gradosArmonicosVivos === 'function')
        ? window.gradosArmonicosVivos('chordRootPerBar') : null;
      if (!declarada || !Array.isArray(intervalosDelModo) || intervalosDelModo.length < 5) return declarada;
      const clasesDelModo = new Set(intervalosDelModo.map((intervalo) => ((Number(intervalo) % 12) + 12) % 12));
      if (clasesDelModo.has(5) || !clasesDelModo.has(8)) return declarada;
      return declarada.map((desplazamiento) => (desplazamiento === 5 ? 8 : desplazamiento));
    })();
    // UNA SOLA DECISIÓN POR COMPÁS (2026-10-01, medido el mismo día): los clips de una canción se
    // escriben en momentos distintos y la fase de un compás futuro no siempre contesta igual (el
    // reloj de la canción aún se está asentando cuando se siembran los primeros). En el primer
    // pico unas pistas tocaban la A y otras la B: raíces en desacuerdo en el 3-14 % de los
    // compases de balkan, balkanbeats, celtic y gypsyswing, que antes estaban a 0. La primera
    // pista que pregunta por un compás fija la respuesta para todas (ver parteBDecididaPorCompas).
    const progresionModalDelCompas = (compasAbsoluto) => {
      if (!modalProgParteB || typeof window.getAutoComposerPhaseAtBar !== "function") return modalProg;
      const claveDelCompas = `${Number(state.autoComposerSongCounter) || 0}|${genreKey}|${compasAbsoluto}`;
      if (!parteBDecididaPorCompas.has(claveDelCompas)) {
        const faseDelCompas = window.getAutoComposerPhaseAtBar(compasAbsoluto);
        if (parteBDecididaPorCompas.size > 4000) parteBDecididaPorCompas.clear();
        parteBDecididaPorCompas.set(claveDelCompas, /^(peak|break)$/.test(String((faseDelCompas && faseDelCompas.key) || "")));
      }
      return parteBDecididaPorCompas.get(claveDelCompas) ? modalProgParteB : modalProg;
    };
    // Progresión COMPARTIDA (phrase-plan): los grados que la melodía ya expuso — con la
    // progresión de la RECETA antepuesta. Excluidos los modales de bordón.
    const generoModalSinProgresion = /(arabic|maqam|oriental|indian|raga|nativeamerican)/.test(genreKey);
    // CONGELADA POR CANCIÓN (2026-08-04, segunda pasada): los grados publicados CAMBIAN
    // cuando phrase-plan avanza su plan, y los clips managed se escriben en momentos
    // distintos — clips vecinos acababan con progresiones DISTINTAS y el choque vertical
    // subió de 6 a 8 altas al conectar la armonía. Es el mismo mecanismo que en julio
    // obligó a fijar el vamp de reggae/ska por canción ("banda de locos"): el ARMAZÓN
    // armónico de bajo/acordes usa una foto estable por canción; la melodía puede seguir
    // evolucionando con su plan vivo por encima.
    const cancionActualProg = Number(state.autoComposerSongCounter) || 0;
    // GRADOS DEGENERADOS NO SON PROGRESIÓN (2026-08-12, maratón: afrobeats "amapiano"
    // con UNA raíz en 22 compases pese a declarar 4). phrase-plan publicó [0,0,0,0,0]
    // —todo tónica— y como el array EXISTE, tapaba el fallback de la receta por nombre
    // (el gate de abajo mira !gradosCompartidos). Regla: menos de 2 grados DISTINTOS
    // = no hay progresión que compartir; se ignora y la receta declarada entra.
    const gradosSonProgresion = (grados) => Array.isArray(grados) && new Set(grados.map(Number)).size >= 2;
    // En banda no se congela: los acordes por compás vienen de band-composer (abajo), y
    // congelar aquí los grados del plan —ajenos a esa banda— daba una segunda verdad a
    // getArrangementDiatonicChord (2026-09-03, revisión de autoridades armónicas).
    // SIN PROGRESIÓN FRESCA AL ESCRIBIR EL PRIMER CLIP, SE PIDE (2026-10-02, ver
    // publicarProgresionDeArranque en phrase-plan.js). "Fresca" es de ESTA canción y género: sin
    // mirar el sello, la canción siguiente congelaba los grados que dejó la anterior. Fuera los
    // que tienen tabla modal propia, y ambient y newage, que no publican nunca (censo de 63
    // géneros) y siguen con su receta. Knob PROGRESION_DESDE_EL_ARRANQUE (en window).
    const yaCongeladaEstaCancion = state.__progresionCongeladaCancion && state.__progresionCongeladaCancion.cancion === cancionActualProg;
    // …Y LOS TRES CUYA TABLA ES SOLO DE RESPALDO (2026-12-22): clásica, orquestal y cinematic la sueltan en cuanto hay grados
    // (abajo), pero tenerla les impedía pedirlos: sus ~28 primeros compases eran I-IV-V-I en todas las canciones.
    // Cinematic no la pide: con más acordes en el arranque su solista salía saltarín en tres de seis caras (juez, 12-22).
    const soloDeRespaldo = /^(classical|orchestral|cinematic)$/.test(genreKey);
    const pideDesdeElArranque = soloDeRespaldo && genreKey !== 'cinematic';
    if (window.PROGRESION_DESDE_EL_ARRANQUE !== false && !yaCongeladaEstaCancion && !generoModalSinProgresion
        && !bandaMandaLaArmonia && (!modalProg || pideDesdeElArranque) && !/^(ambient|newage)$/.test(genreKey)
        && typeof window.autoComposerPhrasePlan?.publicarProgresionDeArranque === "function") {
      const selloDeGrados = state.activeProgressionStamp;
      const gradosFrescos = gradosSonProgresion(state.activeProgressionDegrees) && selloDeGrados
        && Number(selloDeGrados.cancion) === cancionActualProg && String(selloDeGrados.genero || "").toLowerCase() === genreKey;
      if (!gradosFrescos) {
        try { window.autoComposerPhrasePlan.publicarProgresionDeArranque(genreKey); } catch (e) { window.RedDeFallos?.avisar(e, 'progresión de arranque'); }
      }
    }
    if (!generoModalSinProgresion && !bandaMandaLaArmonia
        && gradosSonProgresion(state.activeProgressionDegrees)
        && (!state.__progresionCongeladaCancion || state.__progresionCongeladaCancion.cancion !== cancionActualProg)) {
      // CADENCIA EN LA FOTO (2026-09-08, tanda 1a del plan del compositor): la progresión
      // congelada era un bucle de 4 grados que rotaba sin llegar a ningún sitio — la ficha de
      // excelencia daba "sin cierre" en 22 de 48 géneros. Aquí se convierte en un PERÍODO de 8
      // con función: los compases 6 y 7 son dominante (índice 4 = V) y tónica (0), el resto
      // conserva los grados del plan. Excluidos los hipnóticos y modales, cuyo pedal ES el
      // idioma (techno, minimal, hardtechno, industrial, dark, acid, gabber, hardcore, goa,
      // psytrance, dub).
      state.__progresionCongeladaCancion = { cancion: cancionActualProg, grados: imponerCadenciaAlPeriodo([...state.activeProgressionDegrees], genreKey) };
    }
    const gradosCompartidosRefresh = (!generoModalSinProgresion
        && state.__progresionCongeladaCancion
        && state.__progresionCongeladaCancion.cancion === cancionActualProg
        && gradosSonProgresion(state.__progresionCongeladaCancion.grados))
      ? periodoFundamentalDeGrados(state.__progresionCongeladaCancion.grados) : null;
    // LA TABLA A MANO NO PISA AL PHRASE-PLAN EN EL REPERTORIO TONAL (2026-08-13).
    // Las entradas de classical/orchestral/cinematic se añadieron en r269 como cura del
    // "acorde congelado" — ANTES de que existieran los grados compartidos. Hoy son
    // redundantes Y contradictorias: la melodía sigue los grados publicados ([0,6,5,4])
    // y el bajo/chords seguían la tabla ([0,8,10,0], que la plegadura de escala dejaba
    // en 0,0,10,0) → dos armonías a la vez, medido en el corpus vivo (cinematic ALTA:
    // suenan 2 raíces de las 4 que promete). La tabla queda de FALLBACK cuando el plan
    // no publicó nada. flamenco/celta/balkan conservan la suya: su idioma es modal y su
    // lead no compone vía phrase-composer.
    // LA PROGRESIÓN ES DE LA SECCIÓN (2026-10-05): build, pico y break con la suya; ver progresion-por-seccion.js.
    const gradosDeLaSeccionDelCompas = (compasAbsoluto) => ((!bandaMandaLaArmonia && window.ProgresionPorSeccion)
      ? window.ProgresionPorSeccion.gradosDelCompas({ genero: genreKey, cancion: cancionActualProg, compas: compasAbsoluto,
        gradosDeLaCancion: gradosCompartidosRefresh, preparar: (grados) => periodoFundamentalDeGrados(imponerCadenciaAlPeriodo(grados, genreKey)) })
      : gradosCompartidosRefresh);
    if (gradosCompartidosRefresh && soloDeRespaldo) {
      modalProg = null;
    }
    const cambiosDeFuera = window.BandComposer?.cambiosDeFuera?.();   // batalla: sus bVI y bVII, toda la canción
    if (cambiosDeFuera) modalProg = cambiosDeFuera;
    // Los GRADOS de la progresión se resuelven en la escala ARMÓNICA (madre de las
    // pentatónicas): con cinco grados, un "vi" indexaba la tónica de la octava siguiente
    // y la raíz del compás salía fuera de la escala (2026-09-04, ficha de deephouse).
    const escalaVivaRefresh = gradosCompartidosRefresh
      ? ((typeof window.gradosArmonicosVivos === 'function')
        ? window.gradosArmonicosVivos('chordRootPerBar')
        : ((typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null))
      : null;
    // GRADOS DE SIETE SOBRE ESCALA DE CINCO (2026-09-07, sonda en minimal/house con
    // minorPentatonic: la progresión [0,5,2,6] indexaba [0,3,5,7,10] módulo 5 → el grado
    // 5 caía a la tónica y el 6 a la tercera; el stab salía 54 % fuera y el bajo 30 %).
    // Los grados de una progresión son índices de la escala MADRE de siete: se resuelven
    // ahí, igual que ya hace getArrangementDiatonicChord (ARREGLO_ESCALAS_CORTAS, oído OK).
    const escalaCompartidaRefresh = ((Array.isArray(escalaVivaRefresh) && escalaVivaRefresh.length < 7) && typeof window.gradosParaJuzgarAfinacion === 'function')
      ? (window.gradosParaJuzgarAfinacion('chordRootPerBar') || escalaVivaRefresh)
      : escalaVivaRefresh;
    // LA BASE DE LOS GRADOS ES LA TÓNICA, NO LA RAÍZ DEL PRIMER COMPÁS (misma sonda): en
    // no-banda chordRootForClip ya es el acorde del arreglo en el compás de inicio (tónica +
    // grado), y sumarle otra vez el grado de cada compás transponía la progresión entera un
    // grado arriba en los clips que no empezaban en la tónica (raíces Re♭ y Si en Fa menor).
    const baseDeGrados = ((!bandaMandaLaArmonia && window.NOBANDA_SIGUE_PROGRESION !== false) && Number.isFinite(phraseRoot))
      ? phraseRoot + keyShiftForClip : chordRootForClip;
    // FALLBACK: LA RECETA POR NOMBRE, DIRECTA DE LA BIBLIOTECA (2026-08-04). phrase-plan
    // solo publica sus grados cuando el lead compone vía phrase-composer — el lead urbano
    // (reggaeton "dembow-crudo" → minor) no pasa por ahí, así que activeProgressionDegrees
    // quedaba null y el género entero caía al else estático pese a declarar 4 raíces
    // (medido: bass Y chords con UNA raíz en 18 compases). Aquí se resuelve el nombre en
    // window.HarmonyEngine.progressions (la misma biblioteca que ya usa la vara del
    // detector) y se convierte a offsets semitonales con la convención clásica: en
    // tónica menor ('i'), III=3, VI=8, VII=10; en mayor, III=4, VI=9, VII=11.
    let progresionDeRecetaRefresh = null;
    if (!gradosCompartidosRefresh && !generoModalSinProgresion) {
      const nombreProg = String(recetaVivaDeCancion().progression || '');
      const romanos = nombreProg && window.HarmonyEngine?.progressions?.[nombreProg];
      if (Array.isArray(romanos) && romanos.length >= 2) {
        const esMenor = /^b?i(?![iIvV])/.test(String(romanos[0] || '').replace(/[^bivIV#]/g, ''));
        const MAPA = esMenor
          ? { i: 0, ii: 2, iii: 3, iv: 5, v: 7, vi: 8, vii: 10 }
          : { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
        // EN MENOR, iii/vi/vii YA SON BEMOLES (2026-08-17). El mapa menor es la escala
        // menor NATURAL (iii=3, vi=8, vii=10), así que restar otro semitono cuando el
        // numeral se escribe "bIII"/"bVI"/"bVII" —notación redundante pero habitual—
        // los bajaba un semitono de más: psyProgressive ["i","bVII","VI","bVII"] daba
        // [0,9,8,9] en vez de [0,10,8,10]. Y el 9 NO está en la escala menor, así que la
        // cuantización lo pegaba al 8 o al 10 y la progresión de TRES raíces colapsaba a
        // dos o a una — que es justo el síntoma de `armonia-inerte`: "suenan 1 huellas de
        // acorde de las 3 que promete". Solo se aplica el bemol donde de verdad altera.
        const GRADOS_YA_BEMOLES_EN_MENOR = new Set(['iii', 'vi', 'vii']);
        progresionDeRecetaRefresh = romanos.map((grado) => {
          const limpio = String(grado || '').replace(/(maj7|m7b5|m7|dim|aug|sus\d?|7|9)$/i, '');
          const nombreGrado = limpio.replace(/^[b#]/, '').toLowerCase();
          const bemolRedundante = esMenor && /^b/.test(limpio) && GRADOS_YA_BEMOLES_EN_MENOR.has(nombreGrado);
          const bemol = bemolRedundante ? 0 : (/^b/.test(limpio) ? -1 : (/^#/.test(limpio) ? 1 : 0));
          const base = MAPA[nombreGrado];
          return Number.isFinite(base) ? base + bemol : 0;
        });
      }
    }
    // EL PERÍODO MODAL CIERRA (2026-10-01, lector `cadencia`: medieval/trovador, 1 de 12 frases
    // en la tónica). La receta medievalDorian es i-IV-i-bVII y rotaba sin llegar nunca: cada
    // frase de ocho acababa en el bVII. La cadencia de `imponerCadenciaAlPeriodo` (V-I) es
    // idioma ajeno a la música modal; la suya es bVII → i. El bucle de cuatro se convierte en un
    // período de ocho cuya segunda vuelta adelanta el último acorde y cae en la tónica:
    // i-IV-i-bVII · i-IV-bVII-i. Solo medieval, y solo si el bucle no cierra ya en la tónica.
    // Knob PERIODO_MODAL_CIERRA (en window; a false vuelve al bucle).
    if (window.PERIODO_MODAL_CIERRA !== false && genreKey === "medieval"
        && Array.isArray(progresionDeRecetaRefresh) && progresionDeRecetaRefresh.length === 4
        && progresionDeRecetaRefresh[3] !== 0) {
      const bucleModal = progresionDeRecetaRefresh;
      progresionDeRecetaRefresh = [...bucleModal, bucleModal[0], bucleModal[1], bucleModal[3], 0];
    }
    const rootsPerBar = [];
    // EL VIAJE ARMÓNICO (2026-09-23, el usuario sobre fusión: "no juega con los tiempos ni con las
    // armonías"). Medido con el arnés: el mismo bucle de 4 acordes a un acorde por compás en TODAS las
    // secciones — intro, groove, build, break y peak armónicamente idénticos. Aquí, en el reloj que
    // leen todas las voces (así siguen de acuerdo entre ellas), la progresión se recorre a distinto
    // paso según la fase: pedal de tónica en intro/break/outro (la calma), un acorde cada DOS compases
    // en el groove (el bucle se asienta) y uno por compás en build y peak (la aceleración hacia el
    // clímax). Solo fusion por ahora. Knob: window.VIAJE_ARMONICO = false.
    // + ÓRBITA (2026-10-01, "más épico… sin perder su esencia espacial"): el pedal de tónica en
    // intro, break y outro ES su idioma (el dron), y el acorde por compás en la subida y el pico
    // es lo que hace que el clímax se mueva.
    // MEDIDO (2026-12-19, sonda de raíces en orbita-profunda y orbita-warehouse, con ORBITA_EPICA encendido y apagado):
    // el viaje solo cambia intro y outro (pedal de tónica en vez del vamp). En subida, pico y final las raíces son las
    // mismas con y sin él: las pone la bolsa de ingravidez (AUTO_COMPOSER_HARMONY_PROFILES.ingravidez, p. ej. I-V-IV),
    // porque buildProgression no lee la `progression` de la cara en órbita: ahí es decorativa. Aquí antes ponía «las
    // caras de progresión 'drone' no cambian», y no hay tal exención: profunda (drone) suena igual que warehouse.
    const orbitaEpica = window.ORBITA_EPICA !== false && genreKey === "ingravidez"
      && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode();
    const viajeArmonico = window.VIAJE_ARMONICO !== false && (genreKey === "fusion" || orbitaEpica) && !bandaMandaLaArmonia;
    const pasoArmonico = (compasAbsoluto) => {
      if (!bandaMandaLaArmonia && window.getArrangementDiatonicChord?.centroFijoDeClub?.(genreKey)) return { pedal: true, indice: 0, fijo: true };   // goa, ver helpers.js
      if (!viajeArmonico || typeof window.getAutoComposerPhaseAtBar !== "function") return { pedal: false, indice: compasAbsoluto };
      const fase = window.getAutoComposerPhaseAtBar(compasAbsoluto);
      const clave = fase && fase.key ? String(fase.key) : "";
      if (/^(intro|break|outro)$/.test(clave)) return { pedal: true, indice: 0 };
      if (clave === "groove") return { pedal: false, indice: Math.floor(compasAbsoluto / 2) };
      return { pedal: false, indice: compasAbsoluto };
    };
    for (let bar = 0; bar < totalBars; bar += 1) {
      const paso = pasoArmonico(startBar + bar);
      const indiceDeProgresion = paso.indice;
      // flamenco NO es banda: saltar la rama de banda (evita que una progresión de banda RANCIA,
      // al venir de otro género, mueva el acorde con offsets ajenos y salte el modalProg de flamenco).
      const offset = (perBarAvailable && !esFlamencoModal) ? bc.getBandChordOffsetForBar(genreKey, startBar + bar) : null;
      if (Number.isFinite(offset)) {
        rootsPerBar.push(phraseRoot + keyShiftForClip + offset);   // progresión de banda (momento incluido)
        continue;
      }
      // ACORDE-MOMENTO (chord-moment.js) para las ramas SIN banda: la rama de
      // banda ya lo trae dentro de getBandChordOffsetForBar; aquí se aplica a
      // modal/estática para que los electrónicos también pisen la submediante
      // en el clímax (y con ellos la resolución de cadencia del lead).
      const momentoOffset = (typeof window.chordMomentOffsetAtBar === "function")
        ? window.chordMomentOffsetAtBar(startBar + bar) : null;
      // EL MOMENTO SE MIDE DESDE LA TÓNICA (2026-09-07, volcado de house: la "I" de la
      // cadencia final caía en Si porque el clip sumaba el offset a SU raíz estática —un
      // clip cuyo acorde base era el ii— en vez de a la tónica de la canción). El offset
      // de chordMomentOffsetAtBar (V=+7, I=0, submediante=+8/9) es relativo a la tónica.
      const baseDelMomento = Number.isFinite(baseDeGrados) ? baseDeGrados : chordRootForClip;
      if (!paso.fijo && Number.isFinite(momentoOffset) && Number.isFinite(baseDelMomento)) {
        rootsPerBar.push(baseDelMomento + momentoOffset);
      } else if (paso.pedal && Number.isFinite(baseDeGrados)) {
        rootsPerBar.push(baseDeGrados);                              // pedal de tónica (viaje armónico)
      } else if (modalProg && Number.isFinite(baseDeGrados)) {
        const modalDelCompas = progresionModalDelCompas(startBar + bar);
        const desplazamientoModal = modalDelCompas[(indiceDeProgresion % modalDelCompas.length + modalDelCompas.length) % modalDelCompas.length];
        const deLaTonadaCelta = window.CeltaDeClip?.acordeDeLaTonada?.(genreKey, startBar + bar, desplazamientoModal);   // celta: la banda sigue la tonada
        rootsPerBar.push(baseDeGrados + (Number.isFinite(deLaTonadaCelta) ? deLaTonadaCelta : desplazamientoModal));
      } else if (progresionDeRecetaRefresh && Number.isFinite(baseDeGrados)) {
        rootsPerBar.push(baseDeGrados + progresionDeRecetaRefresh[(indiceDeProgresion % progresionDeRecetaRefresh.length + progresionDeRecetaRefresh.length) % progresionDeRecetaRefresh.length]);
      } else if (gradosCompartidosRefresh && Number.isFinite(baseDeGrados)) {
        // LA PROGRESIÓN DE LA RECETA POR FIN LLEGA AL ACORDE POR COMPÁS (2026-08-04,
        // informe integral). Las recetas declaran progresión por nombre (deepHouse,
        // disco, soulfulHouse, heroic…) y esa promesa fluye receta → macro-harmony-plan
        // → phrase-plan… y moría ahí: este builder solo conocía banda, acorde-momento y
        // la tabla a mano NON_BAND_MODAL_PROG, así que TODA la electrónica, latin y
        // urban caían al else estático — medido con la vara nueva del detector: 40
        // hallazgos ALTA de "la progresión declarada no llega" (suenan 1-2 raíces de
        // las 3-5 prometidas). phrase-plan ya publica sus grados en
        // state.activeProgressionDegrees y el helper del arrangement ya los consume con
        // ESTA misma indexación (bar % len) — bajo, acordes y skank comparten reloj.
        // Los modales (maqam/raga/pow-wow) quedan fuera: su bordón no es una progresión.
        const gradosDelCompas = gradosDeLaSeccionDelCompas(startBar + bar);
        const gradoBar = gradosDelCompas[(indiceDeProgresion % gradosDelCompas.length + gradosDelCompas.length) % gradosDelCompas.length];
        const intervaloGrado = (escalaCompartidaRefresh && escalaCompartidaRefresh.length)
          ? Number(escalaCompartidaRefresh[((gradoBar % escalaCompartidaRefresh.length) + escalaCompartidaRefresh.length) % escalaCompartidaRefresh.length]) || 0
          : 0;
        rootsPerBar.push(baseDeGrados + intervaloGrado);
      } else {
        rootsPerBar.push(chordRootForClip);                        // estático (legacy)
      }
    }
    const raicesAntesDeLaCadenciaFinal = rootsPerBar.slice();   // ver SEGUNDA MITAD DEL COMPÁS, en el return

    // CADENCIA FINAL sobre la ruta VIVA (2026-08-26, Salto 3: "que las canciones
    // TERMINEN"). El último compás de la canción caía donde cayera la progresión — el
    // aire entre canciones (c4d61ab) respiraba sobre un acorde sin resolver. Aquí, en
    // la fuente única de la raíz por compás: el compás FINAL cierra en CASA
    // (chordRootForClip) y el penúltimo pisa la DOMINANTE (+7, plegada al modo abajo)
    // solo en géneros de armonía FUNCIONAL — en los modales (maqam/raga/frigio) el
    // V→I es idioma ajeno y ahí basta la casa. Reloj: el de canción es de ESCRITURA
    // (dos relojes) → la cadencia puede correrse ±1 compás con clips largos; v1.
    if (Number.isFinite(chordRootForClip)) {
      const songBarsCad = Number(state.autoComposerSongBars);
      const barEnCancionCad = Number(state.autoComposerBarEnCancion);
      if (Number.isFinite(songBarsCad) && songBarsCad > 8 && Number.isFinite(barEnCancionCad)) {
        const barAbsActualCad = Math.floor((Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
        // EL FINAL SE CUENTA DESDE EL ARRANQUE DE LA CANCIÓN (2026-09-29, blues acababa en el V en
        // las 3 canciones). Con "compás de ahora + lo que queda" el resultado depende de CUÁNDO se
        // escribe el clip: el mantenimiento corre dos veces por compás y en la primera
        // autoComposerBarEnCancion aún es el del compás anterior. Espiado: el clip 94-95 se escribió
        // en el compás 90 con barEnCancion 89, así que el final caía en el 96, la dominante en el 95
        // (el último) y la casa fuera de la canción. El arranque (autoComposerSongStartStep, el mismo
        // origen que getArrangementContextForStep) no se mueve. Knob: window.FINAL_DESDE_EL_ARRANQUE = false.
        const arranqueCad = Number(state.autoComposerSongStartStep);
        const desplazamientoCad = Math.max(0, Math.round(Number(state.autoComposerDesplazamientoDeCancion) || 0));
        const barFinalAbsCad = (window.FINAL_DESDE_EL_ARRANQUE !== false && Number.isFinite(arranqueCad))
          ? Math.floor(Math.max(0, arranqueCad) / (window.STEPS || 16)) + songBarsCad - 1 - desplazamientoCad
          : barAbsActualCad + (songBarsCad - 1 - barEnCancionCad);
        const esFuncionalCad = /^(jazz|blues|bossanova|salsa|latin|soul|funk|rock|pop|country|hardrock|grunge|funkrock|ska|reggae|gospel|rnb|disco|acustico|gypsyswing|celtic)$/.test(genreKey);
        for (let barCad = 0; barCad < rootsPerBar.length; barCad += 1) {
          // UN SOLO RELOJ PARA EL FINAL (2026-09-23, lector `cadencia`: FINAL-ABIERTO en las 10
          // canciones medidas — rock, funk, jazz, reggae —, con la banda en I y el bajo en V en el
          // último compás). Este reloj de escritura va un compás corrido: ponía la dominante en el
          // ÚLTIMO compás y la casa en el primero de la canción siguiente. chord-moment ya escribe
          // la cadencia final (V −4/−3, I −2/−1) con el reloj del ciclo, que es el que sigue la
          // banda: donde él habla, manda él. Esta rama queda para lo que chord-moment excluye (blues).
          if ((typeof window.chordMomentOffsetAtBar === 'function')
              && Number.isFinite(window.chordMomentOffsetAtBar(startBar + barCad))) continue;
          // El final contado desde el arranque vive en el reloj MUSICAL (autoComposerSongStartStep)
          // y el clip en el de REPRODUCCIÓN: pasada la primera vuelta del arreglo se separan y la
          // cadencia no caía nunca. Con los relojes juntos (arnés, Node) no cambia nada (2026-10-01).
          const compasDelClipCad = (window.FINAL_DESDE_EL_ARRANQUE !== false && Number.isFinite(arranqueCad)
              && typeof window.normalizarCompasAlRelojMusical === 'function')
            ? window.normalizarCompasAlRelojMusical(startBar + barCad) : startBar + barCad;
          const restantesCad = barFinalAbsCad - compasDelClipCad;
          // CASA ES LA TÓNICA, NO EL ACORDE CON QUE EMPIEZA EL CLIP (2026-09-29, dark y mixed acababan
          // en el v y en el IV). chordRootForClip es el acorde del arreglo en el compás de inicio del
          // clip. En banda suele coincidir con la tónica, y por eso blues salía bien; en los no-banda es
          // el grado que tocase. La tónica es baseDeGrados, la misma base que usan los grados de arriba.
          // Knob: window.CASA_ES_LA_TONICA = false.
          const casaCad = (window.CASA_ES_LA_TONICA !== false && Number.isFinite(baseDeGrados)) ? baseDeGrados : chordRootForClip;
          // DARK NO DESCANSA (2026-09-29, "que provoque miedo… angustia"): el último acorde no es la
          // casa. Se elige, entre los grados que la escala de la cara SÍ tiene, el más tenso: la segunda
          // frigia, el tritono (la húngara lo tiene), la séptima colgada o la segunda. Con un +1 fijo, la
          // escala menor y la húngara lo devolvían a la tónica al cuadrarlo (medido: tenso e industrial
          // acababan en casa). Knob: window.MIEDO_DARK_FINAL_ABIERTO = false.
          let casaDelFinal = casaCad;
          if (genreKey === 'dark' && window.MIEDO_DARK_FINAL_ABIERTO !== false) {
            const intervalosDark = (typeof window.getAutoComposerScaleIntervals === 'function') ? (window.getAutoComposerScaleIntervals(null) || []) : [];
            const tension = [1, 6, 10, 2].find((grado) => intervalosDark.map((g) => ((Number(g) % 12) + 12) % 12).includes(grado));
            if (Number.isFinite(tension)) casaDelFinal = casaCad + tension;
          }
          if (restantesCad === 0) rootsPerBar[barCad] = casaDelFinal;   // casa (o, en dark, la tensión que no resuelve)
          else if (restantesCad === 1 && esFuncionalCad) rootsPerBar[barCad] = casaCad + 7;  // dominante
        }
      }
    }

    // Raíces dentro del modo (ver raizDentroDeLaEscala): si la progresión pide un grado
    // que la escala no tiene, se ajusta. Aquí, en la fuente única, para que pad, chords y
    // bajo compartan exactamente la misma raíz.
    const tonicaDeLaEscala = (Number(state.autoComposerPhraseRoot) || 60) + (Number(keyShiftForClip) || 0);
    for (let i = 0; i < rootsPerBar.length; i += 1) {
      // LA RUPTURA SALVAJE ESTÁ FUERA DE LA ESCALA A PROPÓSITO (2026-10-08): su tritono y su bII son las raíces
      // que el modo NO tiene; cuadrarlas las devolvía a la tónica (medido en hardtechno, menor armónica).
      const eventoDelCompas = window.PlanDeCancion?.eventoEn?.(startBar + i);
      if (eventoDelCompas && /^ruptura/.test(String(eventoDelCompas.tipo || ''))) continue;
      rootsPerBar[i] = raizDentroDeLaEscala(rootsPerBar[i], tonicaDeLaEscala);
    }
    window.AlineacionExterna?.ajustarRaices(startBar, rootsPerBar, tonicaDeLaEscala); // ENSAMBLE (05-10, mando-companero.js): raíces del máster
    // LA SEGUNDA MITAD DEL COMPÁS (2026-10-07, "dos acordes por compás"): la raíz de la dominante de paso en la
    // segunda mitad de los compases de banda que la tienen (BandComposer.getBandSecondHalfOffsetForBar). Va
    // COLGADA del array, como las calidades de una progresión: quien lee la raíz por compás no nota nada, y el
    // comping y el walking de jazz la miran. Si la cadencia final reescribió un compás, ese no la lleva.
    if (perBarAvailable && !esFlamencoModal && typeof bc.getBandSecondHalfOffsetForBar === "function") {
      const segundaMitad = rootsPerBar.map((raiz, bar) => {
        if (raiz !== raicesAntesDeLaCadenciaFinal[bar]) return null;
        const desplazamiento = bc.getBandSecondHalfOffsetForBar(genreKey, startBar + bar);
        return Number.isFinite(desplazamiento) ? phraseRoot + keyShiftForClip + desplazamiento : null;
      });
      if (segundaMitad.some(Number.isFinite)) rootsPerBar.segundaMitad = segundaMitad;
    }
    return rootsPerBar;
  }

  // LOS ESCRITORES DE PISTA (2026-11-18): órgano de rock, sub de techno, segunda guitarra, bordones, camas, burbujas de
  // reggae, piano a dos manos y voz de techno viven en escritores-de-pista.js. Sus cuerpos no se tocaron: en vez de
  // reescribir cada llamada, el módulo recibe aquí los ayudantes de este archivo que necesitan.
  const {
    bubbleDeKeysSinPistaDeOrgano, pianoADosManosDeBanda, bubbleDelOrganoDeReggae, camaTenidaDelGenero,
    subDeTechnoEnLosContratiempos, hammondDeRockSostieneElAcorde, segundaGuitarraDoblaElRiff, vozDeTechnoPorCara,
    bordonNativoAmericano, bordonModalDelMaqam
  } = window.EscritoresDePista.conectar({
    acordeDiatonicoDesde, bancoEfectivoDePista, escalaTieneTerceraMenor, escribirReposoIntencional,
    generarAcordeDeTechnoConCola, generarArpTrance, semillaMusicalDelClip, sinRocesDeSemitono, stableClipVariantSeed,
    voicingConducido
  });

  // METAL PERC INDUSTRIAL: la capa "Metal Perc" del blueprint estaba MUDA (el track
  // "perc" es drum-like → ningún escritor lo rellenaba). Golpes de yunque/brake drum
  // (banco metal-perc) sincopados sobre la firma [0,5,10,13], con variación por compás
  // y ghosts — el clang que le faltaba a industrial.
  // +fusion (2026-08-27, "percusión acompañada de más electro"): el mismo clang
  // sincopado como capa de lift/clímax en TODAS las caras — el arco de sección lo
  // dosifica (PERCUSION entra solo al subir), así que en las caras suaves es escaso.
  function clangDeIndustrial(midiClip, { _arpGenre, trackLower, clip, trackId, traceComposition }) {
    if (/(industrial|hardtechno|gabber|hardcore|fusion)/.test(_arpGenre) && trackLower === 'perc') {
      // EL CLANG SOLO EN LAS CARAS DURAS (2026-08-28, oído en electro-flamenca: "pin
      // ton" — el ihit de fábrica cada medio segundo sobre una guitarra flamenca). El
      // metal-perc es idioma industrial: en fusión entra únicamente en el bando duro;
      // en las caras étnicas/melódicas el clip queda VACÍO a propósito (silencio
      // firmado — el clip existe, así que la rama drum no lo rellena por detrás).
      if (_arpGenre === 'fusion') {
        const caraClang = String((typeof window.getActiveSongRecipe === 'function'
          ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
        // v2 (feedback: "no los silencies — tienen que sonar bien integrados"): en las
        // caras blandas el clang no calla, se DOSIFICA — dos acentos por compás (el
        // contratiempo y el cierre), ghost agudo, velocity baja: papel de percusión de
        // mano que acompaña, no la fábrica en negras. En las duras, el patrón pleno.
        // riffsaturado (2026-10-19): la cara de riff pesado es marcha industrial y su base es industrial, pero la lista es de cuando
        // fusión tenía dieciocho caras y la dejaba con el clang dosificado de las blandas. FUSION_DURAS_AL_DIA = false → como antes.
        const riffSaturadoAlDia = window.FUSION_DURAS_AL_DIA !== false && caraClang === 'riffsaturado';
        if (!riffSaturadoAlDia && !/^(bigbeat|psicobeat|indusjungle|hardtek|digitalduro|ebm|fundamental|ragga|electrofrances)$/.test(caraClang)) {
          const SPBl = window.STEPS || 16;
          const barsL = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
          const seedL = stableClipVariantSeed(clip, trackId);
          const mkL = (pp, st, d, vv) => (typeof createMidiNote === 'function'
            ? createMidiNote(pp, st, d, vv)
            : { pitch: pp, startStep: st, durationSteps: d, velocity: vv, selected: false });
          // v3 (2026-08-28, oído: "se ha perdido el clin clan de la percusión industrial,
          // a veces estaba guay... no se nota"). La v2 dosificaba a velocity 46/40 sobre
          // 127 —0,36 y 0,31— con uno o dos golpes por compás: quedó por debajo del umbral
          // en el que se OYE como gancho, que es lo que le gustaba. Es el vicio conocido de
          // afinar "prudente" y quedarse dos escalones corto. Ahora el acento va con cuerpo
          // y hay un tercer golpe (ghost del 16avo previo) que da el "clin-clan" de pareja.
          // Sigue sin ser la fábrica en negras que molestó en electro-flamenca.
          // Knob para que el número lo fije el oído: window.FUSION_CLANG_FUERZA (1 = esto,
          // 0.6 = casi la v2 vieja, 1.3 = al borde del bando duro).
          const fuerzaClang = Number.isFinite(Number(window.FUSION_CLANG_FUERZA))
            ? Math.max(0.2, Math.min(1.6, Number(window.FUSION_CLANG_FUERZA))) : 1;
          const velClang = (base, giro) => Math.max(12, Math.min(120, Math.round((base + giro) * fuerzaClang)));
          const chapasL = window.PercusionDeGenero.juegoDeChapa();
          const notasL = [];
          for (let b = 0; b < barsL; b += 1) {
            const off = b * SPBl;
            // El contratiempo (2 o el 4º pulso según semilla) y el cierre de frase.
            notasL.push(mkL(chapasL.fuertes[(seedL + b) % 2], off + (((seedL + b) % 2) ? 6 : 10), 1, velClang(74, (seedL + b * 3) % 10)));
            if ((b + seedL) % 2 === 1) notasL.push(mkL(chapasL.fuertes[0], off + 14, 1, velClang(62, (seedL + b) % 8)));
            // El "clan" del clin-clan: ghost agudo pegado al acento, un 16avo antes. Es lo
            // que convierte un golpe suelto en un gesto reconocible de chapa.
            if ((b + seedL) % 2 === 0) notasL.push(mkL(chapasL.fuertes[1], off + (((seedL + b) % 2) ? 5 : 9), 1, velClang(40, (seedL + b * 5) % 8)));
          }
          midiClip.notes = notasL;
          midiClip.length = barsL * SPBl;
          if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
          midiClip.modifiedAt = Date.now();
          traceComposition({ generator: "PercClangDosificado", role: "perc" });
          return true;
        }
      }
      if (generarPercIndustrial(midiClip, { clip, trackId, traceComposition })) return true;
    }
    return false;
  }

  function solistaDesdeElModelo(midiClip, { isLeadForModel, trackLower, genreForLead, clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, bandLeadSectionMode, traceComposition, soloPrestadoPorElOyente }) {
    if (isLeadForModel && window.SymbolicComposer && typeof window.SymbolicComposer.generateMelodyForClip === "function") {
      const generoDelLeadDelClip = window.RepartoDePapeles ? window.RepartoDePapeles.generoDeLaVozEnPista(trackLower, genreForLead) : genreForLead;   // la voz es de quien canta
      const ctxLead = { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, genreForLead: generoDelLeadDelClip, isLeadForModel: isLeadForModel || generoDelLeadDelClip !== genreForLead, bandLeadSectionMode, traceComposition, soloPrestadoPorElOyente };
      if (generarLeadConModelo(midiClip, ctxLead)) {
        // APEX: la nota cumbre de cada frase EXPLOTA (velocity + sostén) — la intención que
        // faltaba, aplicada a TODAS las rutas del lead (banco/celta/learned/rico).
        aplicarApexDeFrase(midiClip, ctxLead);
        // MAMBO STACCATO (oído "las trompetas suenan LÁNGUIDAS/sin ganas"; medido: dur 2.4-3, staccato
        // 51% porque salsa usa el generador de JAZZ = líneas suaves de bebop, no stabs de mambo). Aquí
        // la brass de salsa/latin se convierte en STABS cortos y ACENTUADOS (el puñetazo del mambo):
        // acorta duraciones a staccato + acentúa tiempos fuertes, aligera débiles.
        // Verificable: eval:bandmelody durMedia↓, staccato↑, velRange↑.
        // DE QUIEN CANTA, NO DE LA BASE (2026-11-20, jam ska + balcánica: el violín gitano del invitado salía picado como
        // una trompeta de mambo, 9-15 notas escritas y 2-4 por compás oídas). En una mezcla la voz es del alma.
        if (/^(salsa|latin|ska)$/.test(String(generoDelLeadDelClip || ''))
            && Array.isArray(midiClip.notes) && midiClip.notes.length) {
          for (const n of midiClip.notes) {
            const d = Math.max(1, Number(n.durationSteps) || 1);
            n.durationSteps = Math.max(1, Math.min(2, Math.round(d * 0.6)));   // stab corto (staccato de mambo)
            const step = (((Number(n.startStep) || 0) % 16) + 16) % 16;
            const enTiempoFuerte = step % 4 === 0;                             // acento de mambo en el pulso
            const v = Number(n.velocity) || 80;
            n.velocity = Math.max(28, Math.min(120, Math.round(v * (enTiempoFuerte ? 1.18 : 0.88))));
          }
          midiClip.modifiedAt = Date.now();
          traceComposition({ generator: 'MamboStaccato', role: 'lead' });
        }
        // REPRISE: guardar el tema del lead tras generarlo en una sección fuerte, para que pueda
        // VOLVER más adelante (no re-guarda una reprise sobre sí misma: el tema se fija 1×/canción).
        if (!soloPrestadoPorElOyente) guardarTemaLeadSiFuerte(midiClip, ctxLead);   // el solo que pide el oyente no es el tema de la canción
        // MOTOR DE TEMA F1-F4 (song-theme.js) para TODAS las rutas del lead (banco/celta/learned):
        // antes solo la rama learned observaba/inyectaba → electrónica entera y ~40% banda sin
        // fragmentación (build) / apoteosis (peak) / cita del bajo = "SIN-MOTIVO". La captura es
        // solo-lectura con filtro de dignidad; la inyección la gobierna el propio motor (gates y
        // presupuesto anti-machaque internos). La REPRISE se salta: sus notas YA SON el tema
        // volviendo (observarla re-capturaría el tema sobre sí mismo; inyectar encima lo pisaría).
        if (!soloPrestadoPorElOyente && typeof window.observeSongThemeLeadClip === "function"
            && !/ThemeReprise/.test(String(midiClip.__compositionTrace?.generator || ""))) {
          const songThemeMeta = {
            startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
            durationBars: Math.max(1, Math.round(Number(clip.durationBars) || 1)),
            chordRootPerBar: chordRootPerBarForClip,
            trackId,   // para el foco de reprise del gobernador (2026-08-26)
            // Tesitura REAL del banco (2026-09-07): la identidad del tema elige octava con ella.
            registroVentana: (() => { try { return ventanaRegistroDeBanco(bancoEfectivoDePista(trackId)) || null; } catch (_e) { return null; } })(),
          };
          window.observeSongThemeLeadClip(midiClip.notes, songThemeMeta);
          // NO desarrollar el tema SOBRE la frase del banco (2026-09-02): en géneros 100 %
          // PhraseBank el tema capturado ES la frase teselada — inyectar sus derivaciones
          // encima es variar lo mismo que ya suena en bucle y refuerza el "mismo rollo".
          // La captura sí queda (alimenta la cita cruzada del bajo); solo se salta la
          // inyección audible.
          const fraseDeBanco = /PhraseBank/.test(String(midiClip.__compositionTrace?.generator || ""));
          // …SALVO EL CLÍMAX PLANIFICADO (2026-09-08, director): sobre la frase de banco no se
          // desarrolla nada, pero en el compás del drop el gancho VUELVE grande (una octava arriba,
          // más fuerte, desde su altura de captura). Es el evento del pico, no una variación más.
          // `soloClimax` limita la inyección a esa única apoteosis.
          if (fraseDeBanco) songThemeMeta.soloClimax = true;
          if ((!fraseDeBanco || (songThemeMeta.soloClimax))
              && typeof window.applySongThemeAudible === "function"
              && window.applySongThemeAudible(midiClip, songThemeMeta)) {
            if (typeof normalizeMidiClipNotePositionsInClip === "function") {
              normalizeMidiClipNotePositionsInClip(midiClip);
            }
            midiClip.modifiedAt = Date.now();
          }
        }
        // PLIEGUE FINAL DEL LEAD (2026-08-24, oído: "qanun/oud salen estiradas algunas
        // notas en arabic"): generarLeadConModelo pliega al registro del banco… pero
        // DESPUÉS escriben el idioma maqam (apoyatura desde abajo), la inyección del
        // tema de canción y el resto de decoradores — medido en vivo: lead ney con
        // ventana [71,88] sonando 65-80 (6 st bajo la primera muestra = estirón). El
        // mismo pliegue, idempotente, como última palabra sobre los pitches FINALES:
        // cualquier escritor tardío queda dentro del banco.
        const bancoFinalLead = bancoEfectivoDePista(trackId);
          if (bancoFinalLead) {
            aplicarPliegueRegistroLead(midiClip, { trackInstrumentBankForFold: bancoFinalLead, trackIdParaRegistro: trackId });
          }
        return true;
      }
    }
    return false;
  }

  // RED DE SEGURIDAD ANTI-SILENCIO del LEAD: si llegamos aquí sin notas (el modelo
  // devolvió vacío Y clipNotes estaba vacío — pasa de forma INTERMITENTE en arabic
  // cuando el generador maqam no produce frase), el clip del lead quedaría MUDO
  // ("se queda sin clips y no suena"). Generamos una frase mínima coherente desde la
  // escala/tónica actuales para que SIEMPRE suene algo. Barato y solo en el caso
  // degenerado (no pisa la generación normal). El grado de arranque varía con la
  // posición del clip → distintos clips no salen idénticos.
  // isLeadForModel cubre a los solistas designados que NO se llaman lead/solo/melody
  // (keys = línea de metales en ska/reggae): la red por nombre los dejaba fuera y
  // podían quedar mudos de forma intermitente (dado del 10% + clipNotes vacío).
  // EL OYENTE LE HA DADO LA PALABRA (2026-11-18): el músico de acompañamiento SOLEA con la melodía del modelo. Va antes que
  // los escritores de cada idioma. El porqué de cada detalle (solo prestado, sección propia, reintentos, devolución) está
  // en dirigir-la-banda.js, «EL SOLO PRESTADO». Devuelve true si escribió el solo.
  // LA VOZ DESCANSA EN EL PASAJE INSTRUMENTAL (2026-11-21, pasaje-instrumental.js): antes que cualquier escritor, para que
  // ninguna ruta de la voz (la del modelo, la voz que canta, el banco) la vuelva a meter. Las pasadas del final que la
  // reescriben entera las cubre la guarda de salida de refreshAutoDjManagedClipMidi («LA VOZ SIGUE CALLADA»).
  function laVozDescansaEnElPasaje(midiClip, { trackLower, clip, traceComposition }) {
    if (!window.PasajeInstrumental?.callaLaVoz?.(trackLower, clip.startBar, clip.durationBars)) return false;
    escribirReposoIntencional(midiClip);
    traceComposition({ generator: "PasajeInstrumental", role: "la-voz-descansa" });
    return true;
  }

  function soloQuePideElOyente(midiClip, { trackLower, clip, trackId, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition }) {
    // …Y EL PASAJE INSTRUMENTAL DE LA CANCIÓN (2026-11-21, pasaje-instrumental.js): el mismo solo prestado, planeado por
    // compás en vez de pedido por el oyente.
    const soleaEnElPasaje = !!window.PasajeInstrumental?.soleaElClip?.(trackLower, clip.startBar, clip.durationBars);
    // En un `solo` el que toma la palabra se luce (melodía plena); en un puente toca la frase ADELGAZADA: el puente suele ser
    // el valle de la canción, y con el solo pleno en el de rock el lector `dramaturgia` dejó de encontrarlo (SIN-RESPIRO,
    // valle al 68 % del bloque más lleno). La palabra del oyente siempre es plena: la ha pedido él.
    const modoDelSoloPrestado = soleaEnElPasaje && !window.DirigirLaBanda?.soleaLaPista?.(trackLower)
      && window.PasajeInstrumental.plan()?.seccion !== 'solo' ? "riff" : "melody";
    if ((window.DirigirLaBanda?.soleaLaPista?.(trackLower) || soleaEnElPasaje) && !/(lead|solo|melody)/.test(trackLower)) {
      midiClip.__soloPrestado = true;
      for (let intento = 0; intento < 4; intento += 1) {   // el modelo se salta clips por sorteo: se le vuelve a pedir
        if (solistaDesdeElModelo(midiClip, { isLeadForModel: true, trackLower, genreForLead: String(state.autoComposerGenre || "").toLowerCase(), clip, trackId, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, bandLeadSectionMode: modoDelSoloPrestado, traceComposition, soloPrestadoPorElOyente: true, sectionForClip: "solo-del-oyente" })) return true;
      }
      return false;
    }
    if (midiClip.__soloPrestado) { delete midiClip.__soloPrestado; delete midiClip.__compositionTrace; midiClip.notes = []; }   // se devuelve
    return false;
  }

  function redDelSolistaSinNotas(midiClip, { isMelodicTrack, isLeadForModel, trackLower, clip, traceComposition }) {
    if (isMelodicTrack && (isLeadForModel || /(lead|solo|melody)/.test(trackLower))
        && (!Array.isArray(midiClip.notes) || midiClip.notes.length === 0)) {
      const tonic = Number(state.autoComposerPhraseRoot) || 48;
      // Doble degeneración cazada el 2026-08-26: (a) el `toLowerCase()` fallaba
      // contra las claves camelCase del mapa y mandaba la red a menor natural, y
      // (b) esta red dispara de forma intermitente en árabe cuando el generador
      // maqam no produce frase — o sea que sustituía la melodía maqam por una
      // escalita occidental. Con la clave canónica, al menos la red respeta el modo.
      const safetyScale = typeof gradosDeEscalaViva === 'function'
        ? gradosDeEscalaViva('red-anti-silencio-lead')
        : [0, 2, 3, 5, 7, 8, 10];
      const stepsPerSafetyClip = Math.max(8, Math.round((Number(clip.durationBars) || 1) * 16));
      const safetyNotes = [];
      let scaleDegree = ((Number(clip.startBar) || 0) * 2) % safetyScale.length;
      for (let safetyStep = 0; safetyStep < stepsPerSafetyClip; safetyStep += 2) {
        const octaveLift = scaleDegree >= safetyScale.length ? 12 : 0;
        const safetyPitch = clamp(tonic + safetyScale[scaleDegree % safetyScale.length] + octaveLift, 40, 79);
        safetyNotes.push(typeof createMidiNote === "function"
          ? createMidiNote(safetyPitch, safetyStep, 2, 84)
          : { pitch: safetyPitch, startStep: safetyStep, durationSteps: 2, velocity: 84 });
        scaleDegree += (safetyStep % 4 === 0) ? 2 : 1;
        if (scaleDegree >= safetyScale.length * 2) scaleDegree %= safetyScale.length;
      }
      if (safetyNotes.length) {
        midiClip.notes = safetyNotes;
        if (state.autoComposerSessionLeadBank === "bagpipe") {
          for (const safetyNote of midiClip.notes) {
            if (safetyNote && Number.isFinite(safetyNote.pitch)) {
              let p = safetyNote.pitch;
              while (p < 67) p += 12;
              while (p > 84) p -= 12;
              safetyNote.pitch = p;
            }
          }
        }
        normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "SafetyScale", role: "lead-safety" });
        return true;
      }
    }
    return false;
  }

  // (Estos dos ayudantes vivían DENTRO de refreshAutoDjManagedClipMidi sin leer nada suyo: fuera pesan lo mismo y el
  // enrutador vuelve bajo su tope de tamaño.)
  // EL PERÍODO, NO EL LOG (2026-08-25, caza del choque-vertical de hiphop — forense en
  // la memoria hiphop-sin-makeup). phrase-plan publica activeProgressionDegrees EXPANDIDA
  // a los compases del plan: un ciclo de 4 grados en un plan de 13 compases llega como
  // array de 13 ([0,4,1,2,0,4,1,2,0,4,1,2,0]). Indexar `compásAbs % 13` coincide con el
  // ciclo solo hasta el compás 12; después queda DESALINEADO (13 no es múltiplo de 4) —
  // medido en el compás 44: 44%13=5 → grado 4 → B♭ para chords, mientras la melodía (que
  // sigue el plan con su reloj) tocaba el grado 0 → Do. 16,7% de 2ª menor sostenida.
  // Se reduce al período fundamental (el menor p que reproduce el array) y se indexa con
  // él: 44%4=0 → Do, alineado con la melodía. Un array que ya es un ciclo puro queda igual.
  const GENEROS_SIN_CADENCIA_EN_PROGRESION = /^(techno|minimal|hardtechno|industrial|dark|acid|gabber|hardcore|goa|psytrance|dubstep|ambient|newage|ingravidez|orbita|palimpsesto|nativeamerican|indian|arabic|medieval)$/;
  function imponerCadenciaAlPeriodo(grados, genero) {
    if (!Array.isArray(grados) || grados.length < 2) return grados;
    if (GENEROS_SIN_CADENCIA_EN_PROGRESION.test(String(genero || '').toLowerCase())) return grados;
    // LA CARA QUE ES UN VAMP (2026-12-19, juez de caras: house:dark pedía ≤2 raíces por 8 y sonaban 4). El V-I de los compases
    // 7-8 le añadía la dominante a todo vamp: un tercer acorde que el idioma no tiene. Es la misma bandera que respetan el
    // acorde-momento y la cadencia formal de banda (`esVamp`): una cara que es un vamp no recibe acordes añadidos de nadie.
    // …Y LA PROGRESIÓN PROPIA TAMPOCO (12-22, house:progressive): se toca tal cual; el V-I le metía un quinto acorde.
    const recetaDeLaCadencia = state.autoComposerSongRecipe || {};
    if (recetaDeLaCadencia.esVamp === true || recetaDeLaCadencia.progresionPropia === true) return grados;
    // TRANCE E HIPHOP TAMPOCO CADENCIAN (2026-10-08, gramatica-por-idioma.js): su idioma es el himno o el bucle que
    // vuelve, y el V-I fijo en los compases 7-8 hacía acabar IGUAL cada ventana de ocho de todas las canciones
    // (medido: las ventanas más compartidas eran «…-V-I»). Knob GRAMATICA_POR_IDIOMA = false: cadencia de antes.
    if (window.GRAMATICA_POR_IDIOMA !== false && /^(trance|hiphop|afrobeats|drill)$/.test(String(genero || '').toLowerCase())) return grados;   // afrobeats y drill, 12-22
    const base = periodoFundamentalDeGrados(grados.map(Number));
    const periodo = [];
    for (let i = 0; i < 8; i += 1) periodo.push(base[i % base.length]);
    periodo[6] = 4;   // V: la dominante pide
    periodo[7] = 0;   // I: la tónica responde
    // En frigio el V es disminuido y no pide nada: ahí la cadencia es bII-i (12-24, escala-canonica.js).
    return window.EscalaCanonica?.gradosSinDisminuidos(periodo, genero) ?? periodo;
  }

  function periodoFundamentalDeGrados(grados) {
    if (!Array.isArray(grados) || grados.length < 2) return grados;
    for (let p = 1; p < grados.length; p += 1) {
      // UN PERÍODO DE OCHO NO SE RECORTA A SIETE (2026-12-22): la cadencia acaba en tónica, el compás 8 «repetía» el 1 y la armonía
      // giraba cada 7 compases contra frases de 8 en once géneros (retardo 7 frente a 8: raggamuffin 0,84/0,12; trap 0,65/0,16).
      if (grados.length === 8 && p > 4) break;
      let repite = true;
      for (let i = p; i < grados.length; i += 1) {
        if (Number(grados[i]) !== Number(grados[i % p])) { repite = false; break; }
      }
      if (repite) return grados.slice(0, p);
    }
    return grados;
  }

  function refreshAutoDjManagedClipMidi(clip) {
    if (!clip || isAudioArrangementClip(clip)) return false;
    if (!window.esClipReescribiblePorElMotor(clip)) return false;
    const trackId = String(clip.trackId || "");
    if (!trackId) return false;
    // EL HILO QUE CRUZA LA FRONTERA (ancla-de-continuidad.js, 2026-08-28): en el arranque
    // de sección TODO se replanifica a la vez —armonía, arreglo, hook, capas, filtro— y el
    // resultado se oye como dos trozos pegados. Una capa de acompañamiento, rotando, se
    // queda como estaba durante los primeros compases: es la elisión de toda la vida, lo
    // que hace que el oyente entienda que sigue en la misma canción. Devolver `true` es
    // "este clip ya está bien": el motor lo da por atendido y no lo pisa.
    if (typeof window.esAnclaDeContinuidadAhora === "function"
        && window.esAnclaDeContinuidadAhora(trackId)) return true;
    const midiClipId = ensureMidiClipFromArrangementClip(clip);
    const midiClip = getMidiClip(midiClipId);
    if (!midiClip) return false;
    // EL SILENCIO FIRMADO SE DECIDE EN CADA ESCRITURA (2026-12-10): quien vuelva a callar lo vuelve a firmar.
    delete midiClip.__silencioFirmado;

    // GUARDIÁN DE EDICIÓN MANUAL: si el usuario tocó las notas de este clip en el piano
    // roll, no las reescribimos. Antes se perdían siempre (esta función pisa
    // midiClip.notes en ~20 ramas), así que el piano roll era un visor, no un editor.
    // El sello CADUCA al cambiar de canción o de género porque los clips gestionados se
    // reciclan: pasado ese punto el clip sirve a música distinta y congelarlo dejaría la
    // pista muda o fuera de tono. Lo escribe notifyMidiClipMutation (piano-roll-subsystem).
    if (midiClip.__respuestaAlOyente === true) return true;   // un compás prestado al oyente (la-banda-contesta.js): no se pisa
    const selloEdicionManual = midiClip.__edicionManual;
    if (selloEdicionManual) {
      const cancionActual = Number(state.autoComposerSongCounter) || 0;
      const generoActual = String(state.autoComposerGenre || "");
      const sigueVigente = Number(selloEdicionManual.cancion) === cancionActual
        && String(selloEdicionManual.genero) === generoActual;
      if (sigueVigente) return true;
      delete midiClip.__edicionManual;
    }
    // GUARDIÁN DEL TEMA (2026-09-07, sonda del tema): el clip que lleva una cita del tema
    // (exposición, retorno literal, apoteosis…) no se regenera mientras dure su canción. La
    // frescura lo reescribía por dentro y la re-siembra lo sustituía: de 11 inyecciones de una
    // canción de pop, 8 morían sin sonar. Mismo trato que ThemeReprise/GanchoDeSeccion. El
    // sello caduca con la canción o el género, como el de edición manual.
    const selloTema = midiClip.__songThemeProtegido;
    if (selloTema) {
      // …SALVO QUE SE ESCRIBIERA SIN ARMONÍA (2026-10-17, jazz modal: 11 compases con el saxo en otro acorde). El
      // compás 0 escribe la canción entera antes de que la banda tenga progresión: el tema se sella sobre la raíz de
      // respaldo (E-A) y, cuando llega la progresión (F#-C#), bajo y teclas se rehacen y el solista no — el sello
      // gana a __genArmoniaPendiente. Si la armonía ya llegó, el sello cede y el motor del tema vuelve a citar sobre
      // los acordes buenos. Knob: window.TEMA_CEDE_A_LA_ARMONIA = false.
      const compositorDelSello = window.BandComposer || window._autoDjBandComposer;
      const armoniaYaLlego = window.TEMA_CEDE_A_LA_ARMONIA !== false && clip.__genArmoniaPendiente === true
        && compositorDelSello && typeof compositorDelSello.getBandChordOffsetForBar === "function"
        && Number.isFinite(compositorDelSello.getBandChordOffsetForBar(String(state.autoComposerGenre || "").toLowerCase(), Number(clip.startBar) || 0));
      const vigente = Number(selloTema.cancion) === (Number(state.autoComposerSongCounter) || 0)
        && String(selloTema.genero) === String(state.autoComposerGenre || "");
      if (vigente && !armoniaYaLlego) return true;
      delete midiClip.__songThemeProtegido;
    }

    // SELLO DE TÓNICA (disonancia intermitente 07-20): la tónica de la canción salta de
    // golpe en las fronteras de frase, pero los clips se regeneran de 3 en 3 por tick
    // (cap anti-parones) → durante unos compases unas capas ya están en la tónica nueva
    // y otras siguen en la vieja = "a veces disonante" (2 raíces a la vez). Marcamos con
    // qué tónica se genera ESTE clip; el mantenimiento prioriza los rezagados para que
    // el cambio se reconcilie en 1-2 compases, no en una vuelta entera del loop.
    clip.__genRoot = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    // …Y SELLO DE GÉNERO (2026-08-05, la raíz de la ventana sucia post-rotación): sin
    // saber PARA QUÉ género se escribió un clip, un bajo heredado con la MISMA tónica
    // era invisible para todos los barridos (dubstep en Do es "válido" contra rock en
    // Do). El reconciliador de mantenimiento ahora también reescribe por desajuste de
    // género — la red de seguridad para cualquier ruta futura que deje notas heredadas.
    clip.__genGenre = String(state.autoComposerGenre || '');
    // …Y SELLO DE CANCIÓN (2026-08-05, lofi: bajo de la canción 0 en tritono contra la
    // progresión re-sorteada de la 1). En radio la pasada completa de frontera ya lo
    // cubre; en DIRECTO el reconciliador usa este sello para priorizar los clips de la
    // canción anterior por el carril con cuota (segundos, no la vuelta entera del loop).
    clip.__genSong = Number(state.autoComposerSongCounter) || 0;

    // ACORDE POR POSICIÓN del clip (no del playhead global). RAÍZ de "siempre la misma
    // melodía en todos los géneros": al rellenar la ventana, TODAS las capas usaban el
    // acorde GLOBAL del playhead → los clips de distintas posiciones salían clonados
    // (medido: keys 18 clips→2 únicas, bass 21→4). Ahora cada clip pide el acorde de SU
    // posición (clip.startBar) a la progresión del band-composer (función PURA, no muta
    // estado). TODAS las capas del mismo clip usan ESTE valor → coherentes entre sí (no
    // desafinan) y la ventana EVOLUCIONA acorde a acorde. Fallback al global si no hay
    // progresión memorizada (comportamiento previo).
    // keyShift (modulación de puente/último estribillo): las rutas que parten de
    // phraseRoot deben sumarlo — autoComposerBandChordRoot YA lo incluye (band-composer
    // publica la raíz con shift) y hook/bass-de-patrón también lo suman. Sin esto, los
    // clips gestionados sonaban en la tonalidad VIEJA durante toda la sección modulada.
    const keyShiftForClip = Number(state.autoComposerKeyShift) || 0;
    let chordRootForClip = raizDelAcordeDelClip({ keyShiftForClip, clip, trackId });
    let chordRootPerBarForClip = raicesPorCompasDelClip({ clip, imponerCadenciaAlPeriodo, periodoFundamentalDeGrados, keyShiftForClip, chordRootForClip });
    // SELLO DE ARMONÍA PENDIENTE (2026-09-29, pad de country: Sol-Si-Re sobre Do). La siembra
    // escribe la canción entera en el compás 0, cuando la banda todavía no tiene progresión:
    // getBandChordOffsetForBar da null y el clip cae a la raíz estática (la tónica) en TODOS sus
    // compases. Medido en country: el 39 % de los clips de pad e instrument y el 30 % de chords
    // llegaban a sonar con esa escritura, ~22 compases antes. Los sellos de tónica, género y
    // canción no lo ven (los tres coinciden). Este sí: el reconciliador de run-bar-maintenance
    // reescribe el clip en cuanto la banda ya tenga acorde para su compás.
    // Knob: window.AUTODJ_ARMONIA_PENDIENTE = false.
    {
      const generoDelSello = String(state.autoComposerGenre || "").toLowerCase();
      const compositorDeBanda = window.BandComposer || window._autoDjBandComposer;
      const esGeneroDeBandaSello = (typeof window.isBandGenre === "function" && window.isBandGenre(generoDelSello))
        || (window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(generoDelSello));
      clip.__genArmoniaPendiente = window.AUTODJ_ARMONIA_PENDIENTE !== false && esGeneroDeBandaSello
        && Boolean(compositorDeBanda) && typeof compositorDeBanda.getBandChordOffsetForBar === "function"
        && !Number.isFinite(compositorDeBanda.getBandChordOffsetForBar(generoDelSello, Number(clip.startBar) || 0));
    }
    ({ chordRootPerBarForClip, chordRootForClip } = window.RegistroDeAcordes.unificar({ raices: chordRootPerBarForClip, raiz: chordRootForClip, clip, referencia: Number(state.autoComposerPhraseRoot) + keyShiftForClip }));   // una raíz por compás (registro-de-acordes.js)
    // La raíz que sigue al clip, para que el último compás conduzca a donde va la canción (cuelga como `segundaMitad`).
    if (Array.isArray(chordRootPerBarForClip)) chordRootPerBarForClip.raizTrasElClip = raicesPorCompasDelClip({ clip: { ...clip, startBar: (Number(clip.startBar) || 0) + (Math.round(Number(clip.durationBars)) || 1), durationBars: 1 }, imponerCadenciaAlPeriodo, periodoFundamentalDeGrados, keyShiftForClip, chordRootForClip })[0];
    chordRootPerBarForClip = window.RegistroDeAcordes.anclasSobreElVamp ? window.RegistroDeAcordes.anclasSobreElVamp({ pista: clip.trackId, raices: chordRootPerBarForClip, compasDeInicio: clip.startBar, tonica: Number(state.autoComposerPhraseRoot) + keyShiftForClip }) : chordRootPerBarForClip;   // cara vamp: quien canta viaja por zonas del acorde
    // La raíz por compás viaja con el clip: los pases de cierre del punto único (cadencia
    // de periodo) no tienen acceso a este ámbito.
    if (midiClip && Array.isArray(chordRootPerBarForClip)) Object.assign(midiClip, { __chordRootPerBar: chordRootPerBarForClip.slice(), __raicesDelVamp: chordRootPerBarForClip.raicesDelVamp || null });
    // La dominante de paso de la segunda mitad (jazz, "dos acordes por compás"): el .slice() de arriba no la copia.
    if (midiClip) midiClip.__chordRootSegundaMitad = (chordRootPerBarForClip && Array.isArray(chordRootPerBarForClip.segundaMitad)) ? chordRootPerBarForClip.segundaMitad.slice() : null;
    // El contexto de arreglo del clip, del que salen DOS cosas: el nombre de su sección y
    // —desde 2026-08-30— cuántos compases lleva dentro de ella, que es lo que permite poner
    // un tope al veto de capas (ver EL VETO NO PUEDE DURAR UNA SECCIÓN ENTERA, más abajo).
    const contextoDelClip = (() => {
      const clipStartStep = Math.max(0, Number(clip.startBar) || 0) * (window.STEPS || 16);
      if (typeof getArrangementContextForStep === "function") {
        try { return getArrangementContextForStep(clipStartStep) || null; } catch (e) { return null; }
      }
      return null;
    })();
    const sectionForClip = (() => {
      const name = contextoDelClip?.section?.name || contextoDelClip?.sectionName || null;
      if (name) return name;
      return state.autoComposerBandSection || state.autoComposerMacroPhase;
    })();
    const compasDentroDeLaSeccion = Number.isFinite(Number(contextoDelClip?.barInSection))
      ? Number(contextoDelClip.barInSection) : 0;
    const traceComposition = (info = {}) => {
      if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.writeTrace === "function") {
        window.AutoDJCompositionTrace.writeTrace(clip, midiClip, {
          source: "refresh-managed-clip-midi",
          genre: state.autoComposerGenre,
          scale: state.autoComposerScale,
          section: sectionForClip,
          chordRootMidi: chordRootForClip,
          chordSymbol: state.autoComposerBandChordSymbol || "",
          ...info,
        });
      }
    };
  
    // FIX: Para tracks melódicos, usar state.clipNotes como fuente de pitches
    const trackLower = trackId.toLowerCase();
    if (trackLower === 'instrument' && Number.isFinite(chordRootForClip)
        && escribirVozDelAlmaEnLaPistaDeVoz(midiClip, String(state.autoComposerGenre || '').toLowerCase(), { clip, trackId, trackLower,
          chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, traceComposition })) return true;
    // LA FALSETA DEL TECHNO (falseta-del-techno.js): en el tramo de algunas canciones, la frase flamenca en el fm-metal.
    if (trackLower === 'instrument' && window.FalsetaDelTechno && Number.isFinite(chordRootForClip)
        && window.SymbolicComposer && typeof window.SymbolicComposer.generateMelodyForClip === 'function'
        && window.FalsetaDelTechno.escribir(midiClip, clip, () => !!generarLeadConModelo(midiClip, { clip, trackId, trackLower,
          chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, traceComposition,
          genreForLead: 'flamenco', generoDeLaFrase: 'flamenco', isLeadForModel: true, bandLeadSectionMode: null }))) return true;
    if (window.CapasDelAlma && Number.isFinite(chordRootForClip) && window.CapasDelAlma.escribirColorDelAlmaEnLaArmonia(midiClip, trackLower, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;   // el COLOR del alma
    if (window.JunglePorCara && !window.JunglePorCara.suena(trackLower)) {   // jungle: lo que esta cara no lleva, calla
      midiClip.notes = [];
      traceComposition({ generator: 'JungleCaraCalla', role: 'silencio' });
      return true;
    }
    if (window.MaquinaDeLaRabia?.escribir(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;   // fusión crossover: solista, martillo y colchón son de su máquina
    if (window.MaquinaDeLaTribu?.escribir(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition })) return true;   // fusión raíz-tribal: voz, golpes y colchón son de su máquina
    if (window.MaquinaDeLaPersecucion?.escribir(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition })) return true;   // fusión cine-breaks: el tráiler
    if (trackLower === 'guitarra_metal' || trackLower === 'maquina' || trackLower === 'banda_del_alma') { const escritorDePistaPropia = trackLower === 'maquina' ? window.MaquinaDelAlma : (trackLower === 'banda_del_alma' ? window.MaquinaDelAlma?.banda : window.GuitarraMetalDeLosDuros); if (escritorDePistaPropia) return escritorDePistaPropia.escribirClip(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition }); }   // los guitarrazos de los duros · la secuencia del alma electrónica (maquina-del-alma.js)
    // FLAMENCO, POR TABLA (2026-10-07, piloto de la fase E4): respuesta del instrumento, piano y cuerda de
    // cuadro y el dúo canónico que calla el resto. Las filas, su orden y su porqué están en
    // FlamencoDeClip.rutasDelEnrutador (flamenco-de-clip.js).
    if (String(state.autoComposerGenre || "").toLowerCase() === "flamenco"
        && recorrerRutasDeFamilia(window.FlamencoDeClip.rutasDelEnrutador, midiClip, trackLower,
          { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    // EL BUBBLE DEL ÓRGANO (2026-08-12, oído: "el órgano toca como un niño de segundo
    // curso de organillo, muy pobre"). Medido: keys en reggae salía de
    // PentatonicMelodyGenerator (¡una melodía suelta al azar en el órgano!) o de
    // PatternFallback (la misma nota a negras). El órgano de reggae/ska no toca
    // melodías: toca el BUBBLE — chops de ACORDE cortos en el contratiempo de corchea
    // (pasos 2,6,10,14), complementando el skank, con la mano que alterna peso y un
    // doble-chop de remate al final de frase. Voicing sin raíz grave (esa es del bajo):
    // tercera+quinta+octava del acorde del compás, diatónicas de la escala viva.
    // …Y EL BUBBLE ES DEL ÓRGANO, NO DE LA TROMPETA (2026-08-15). El bloque de arriba
    // entraba mirando SOLO el nombre de la pista (`keys`), y en ska/reggae `keys` no es el
    // órgano: es la SECCIÓN DE METALES. El mapa lo dice con todas las letras —
    // `keys: "trumpet"  // la pista keys recibe los clips de melodía → horns brillantes` —
    // y el órgano tiene su propia entrada (`organ: "organ"`, "bubble del reggae = SYNTH
    // Hammond"). Resultado medido con eval:guitarras en ska: `inst=trumpet` con
    // `generador BubbleOrgan`, 136 notas y el 100% de un solo paso. O sea una trompeta
    // picando chops de corchea —pitidos— y, peor, la línea de metales del género no se
    // escribía NUNCA, porque este bloque hace `return true` antes de llegar a ella. Es
    // buena parte de "al ska le faltan los metales" y "reggae y ska están muy pobres".
    // La regla que faltaba está enunciada veinte líneas más abajo, en este mismo archivo:
    // "el rol melódico debe mirar el INSTRUMENTO asignado, no solo el nombre del track".
    // Así que el bubble se aplica cuando esa pista SUENA con un órgano, que es lo que pasa
    // en el ~25% de canciones donde el solista invitado de vientos se lo lleva
    // (HORN_GUEST_SOLOIST). El resto, keys toca los horns, como estaba escrito.
    // …Y RAGGAMUFFIN TAMBIÉN LO PIDE (2026-08-15). Su blueprint crea una pista llamada
    // literalmente "Bubble Organ" (composer-track-blueprints) con `keys: "organ"` en el
    // mapa, o sea que el género declara el bubble por contrato — pero el generador solo
    // miraba ska y reggae, así que el corazón del riddim de dancehall salía del generador
    // genérico. El bubble ES el dancehall digital: el órgano picando el contratiempo sobre
    // el sub es lo que separa un riddim digital de un patrón cualquiera con eco.
    // Aquí no hace falta el guard de los horns —en ragga `keys` es órgano de verdad, no la
    // sección de metales—, pero la condición del instrumento se aplica igual: si algún día
    // el sorteo le pone otra cosa a esa pista, que no toque el idioma que no le toca.
    const instrumentoDeKeysBubble = (trackLower === "keys" && typeof window.getGenreTrackInstrument === "function")
      ? String(window.getGenreTrackInstrument(String(state.autoComposerGenre || "").toLowerCase(), trackId) || "").toLowerCase()
      : "";
    // UN SOLO BUBBLE (2026-09-22): reggae y ska ya tienen su pista `organ` picando el bubble;
    // cuando el sorteo le daba órgano también a `keys`, sonaban DOS bubbles iguales. Si la
    // pista del bubble existe, keys sigue su ruta (la melodía con timbre de órgano).
    const hayPistaDeBubble = Array.isArray(window.arrangementState?.tracks)
      && window.arrangementState.tracks.some((pista) => String(pista?.id || "").toLowerCase() === "organ");
    if (bubbleDeKeysSinPistaDeOrgano(midiClip, { trackLower, instrumentoDeKeysBubble, hayPistaDeBubble, chordRootForClip, clip, chordRootPerBarForClip, traceComposition })) return true;
    // SKA / REGGAE — LA CUARTA CAPA, CALLADA DE VERDAD (2026-08-03). Historia corta y
    // con dos errores míos dentro. El 07-20 se quitó del blueprint la pista `organ`
    // porque el usuario oyó que restaba ("cada instrumento con su volumen y su ritmo").
    // Pero la capa seguía existiendo por otra puerta: el arreglo crea `instrument` y
    // sonaba con lo que hubiera en el pool — un RHODES ajeno al género, un cuarto de
    // las notas. Hoy lo "arreglé" dándole el ÓRGANO… y el usuario volvió a oírlo al
    // instante: "ska no suena a ska" (ni al jamaicano ni al punk vasco) "¿no hay guitarras?, suena un
    // organillo todo el rato". Le habían quitado esa capa una vez y se la metí otra.
    // Un ska es guitarra rítmica + metales + bajo + batería: eso es lo que suena en
    // el ska-punk vasco y en el ska jamaicano. La cuarta voz no falta, SOBRA. Se calla aquí en
    // vez de en el blueprint porque la pista la crea la siembra genérica, no el
    // blueprint — quitarla de allí no la silencia (esa fue la primera lección).
    if (/^(ska|reggae)$/.test(String(state.autoComposerGenre || "").toLowerCase())
        && trackLower === "instrument") {
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "SkaCoreTrio", role: "silence-fourth-layer" });
      return true;
    }
    // BRASS FUERA EN LAS CARAS ÉTNICAS DE FUSIÓN (2026-08-28, decisión del oído: "que
    // rote con la cara, fuera en las étnicas"). La rotación de TIMBRE se hace en el mapa
    // (getGenreTrackInstrument), pero allí no se puede callar: devolver null no silencia,
    // hace caer al preset por defecto del canal. El silencio se firma aquí, dejando el
    // clip VACÍO — el clip existe, así que ninguna rama posterior lo rellena por detrás.
    // Una trompeta sobre una electro-flamenca o una electro-árabe es exactamente el
    // "pin ton" ajeno al idioma que ya molestó con el clang industrial.
    if ((String(state.autoComposerGenre || "").toLowerCase() === "fusion" && trackLower === "brass") && typeof window.getActiveSongRecipe === "function") {
      const caraSinMetal = String((window.getActiveSongRecipe() || {}).subgenre || "").toLowerCase();
      if (/^(flamenca|arabe|celta|balcan|latina)$/.test(caraSinMetal)) {
        midiClip.notes = [];
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "FusionBrassSinMetal", role: "silence-ethnic-face" });
        return true;
      }
    }
    if (/^balkan/.test(String(state.autoComposerGenre || "").toLowerCase()) && trackLower === "brass") {
      if (generarRespuestaBrassBalkan(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    // El rol melódico debe mirar el INSTRUMENTO asignado, no solo el nombre del track:
    // al cambiar de género, un track heredado (p.ej. "ney" de arabic) puede recibir un
    // bajo (bass-electric en ska/reggae) → si solo miramos el nombre, el bajo acababa
    // tocando frases de 50 notas (barro en graves). isBassLikeTrack(track, instr) cubre ambos.
    const assignedInstrument = String(state.channels?.[trackId]?.instrument || "");
    const isBassByInstrument = typeof isBassLikeTrack === "function"
      && isBassLikeTrack(trackLower, assignedInstrument)
      && !window.CeltaDeClip.elContrabajoEsElBordon(trackLower, assignedInstrument);   // 12-28: el bordón celta de contrabajo no es un 2.º bajo
    const isMelodicTrack = !isDrumLikeInstrument(trackId, trackId)
      && !/(bass|sub|808)/.test(trackLower)
      && !isBassByInstrument;
    const isRhythmAccompaniment = /(rhythm|chord)/.test(trackLower);
    const applySleepCradleIfNeeded = () => {
      if (!isMelodicTrack
          || typeof window.isIngravidezSleepMode !== "function" || !window.isIngravidezSleepMode()
          || (Array.isArray(midiClip.notes) && midiClip.notes.length > 0)) return false;
      const motion = (typeof window.getIngravidezSleepMotion === "function")
        ? window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0)
        : { stage: "light", breath: 1, droneDegree: 0 };
      const SPB_SAFE = window.STEPS || 16;
      const clipSteps = Math.max(SPB_SAFE, Math.round((Number(clip.durationBars) || 1) * SPB_SAFE));
      let p = (Number(chordRootForClip) || Number(state.autoComposerPhraseRoot) || 48)
        + Number(motion.droneDegree || 0);
      const isStringWarm = /strings|violin|cello/.test(trackLower);
      const lo = isStringWarm ? 48 : 40;
      const hi = isStringWarm ? 67 : 62;
      while (p > hi) p -= 12;
      while (p < lo) p += 12;
      const vel = String(motion.stage || "light") === "deep" ? 22 : 28;
      midiClip.notes = [(typeof createMidiNote === "function")
        ? createMidiNote(p, 0, Math.max(SPB_SAFE * 2, clipSteps - 1), Math.round(vel * Number(motion.breath || 1)))
        : { pitch: p, startStep: 0, durationSteps: Math.max(SPB_SAFE * 2, clipSteps - 1), velocity: Math.round(vel * Number(motion.breath || 1)), selected: false }];
      midiClip.length = clipSteps;
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "SleepCradle", role: `sleep-cradle:${trackLower || trackId || "track"}`, meta: String(motion.stage || "light") });
      return true;
    };

    if (applySleepCradleIfNeeded()) return true;

    // INTENTIONAL_REST — "breakdown" en la fase macro de menor energía ('break'): la queja
    // recurrente es "suena todo lleno siempre / no respira". Vaciamos las capas rítmicas ALTAS
    // y DENSAS (arp, stabs) durante el break → contraste clásico breakdown→drop SIN riesgo de
    // silencio (bajo/pad/batería/lead siguen sonando). Estos tracks solo existen en blueprints
    // electrónicos → naturalmente genre-scoped (banda ya respira vía SectionOrchestration).
    // Cuando la fase deja de ser 'break', el refresh los repuebla normal.
    // EL DESCANSO MIRA LA FASE DEL CLIP (2026-10-24, motor de club): el clip del 1 del drop se escribe mientras aún suena el
    // break, y con la fase EN CURSO salía vacío: arp y stab entraban dos compases tarde. Igual que el veto de abajo. Knob: DESCANSO_DEL_BREAK_POR_CLIP.
    const faseDelDescanso = String((window.DESCANSO_DEL_BREAK_POR_CLIP !== false && typeof window.getAutoComposerPhaseAtBar === "function"
      && window.getAutoComposerPhaseAtBar(Number(clip.startBar) || 0)?.key) || state.autoComposerMacroPhase || "");
    if ((/^(arp|synth_stab|stab)$/.test(trackLower))
        && faseDelDescanso.toLowerCase() === "break" && window.BarajaDeBreaks?.capaSuenaEnElBreak?.(state.autoComposerGenre, trackLower) !== true) {   // salvo si la baraja de breaks la pide
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "IntentionalRest", role: "rest-break" });
      return true;
    }

    // PLAN DE CAPAS POR SECCIÓN (dramaturgia Fase 2, ver section-layer-plan.js):
    // la matriz sección×capa decide qué capas melódicas CALLAN de verdad (notas
    // vacías, no un duck de volumen) en cada sección — así el arreglo tiene
    // entradas/salidas reales y la aparición del lead en el peak es un evento.
    // Usa sectionForClip (la sección EN el compás del clip, no la fase actual)
    // para que los clips escritos por adelantado respeten el plan de SU sección.
    // EL VETO NO PUEDE DURAR UNA SECCIÓN ENTERA (2026-08-30, del volcado de radio del
    // usuario: "pistas(4)" en fusion, y el snapshot dando keys, brass y synth_stab con los
    // 21 clips vacíos).
    //
    // Vaciarlos era CORRECTO —el plan de fusion veta brass y keys en el build— pero ese
    // veto se resuelve con `sectionForClip`, que es la sección del ARRANGEMENT, y esas
    // secciones son largas: en el snapshot, "Build" ocupaba los compases 46 a 62.
    // Diecisiete compases, casi cuarenta segundos, sin metales ni teclados. Un veto pensado
    // para "el build de cuatro compases" acababa durando diez veces más, y por eso sonaban
    // cuatro pistas en veinte segundos.
    //
    // El contraste que se buscaba está en la ENTRADA de la sección: la capa calla, se nota
    // el hueco, y después vuelve. Sostenerlo cuarenta segundos no es contraste, es una
    // pista perdida. Así que el veto tiene tope: manda los primeros compases de la sección
    // y luego la capa regresa. En secciones cortas (4 compases o menos) no cambia nada.
    // Knob: window.VETO_MAX_COMPASES (def 6; 0 = sin tope, comportamiento anterior).
    // …PERO EN LA ELECTRÓNICA DE CANCIÓN EL VETO ES LA FORMA (2026-09-03, oído: "en
    // synthwave se han perdido los estribillos explosivos"). Medido con el arco de capas
    // audibles: intro 7,2 → groove 7,8 → peak 8,5 → break 8,8. Plano. El tope de seis
    // compases devolvía arp, stab y pad al verso a partir del séptimo compás, y al llegar
    // el estribillo ya sonaba todo. En synthwave, edm, trance o house el verso ES "sin
    // arp ni stab" durante todo el verso, y el estribillo es que entren. Aquí el veto dura
    // la sección entera; fusión y las bandas conservan el tope, que allí sí era pista perdida.
    // Knob: window.VETO_MAX_COMPASES_POR_GENERO = { synthwave: 0, … } (0 = sección entera).
    // HOUSE, DEEPHOUSE Y TECHHOUSE VUELVEN A TENER TOPE (2026-09-07, el usuario: "house
    // desarrollaba más el fraseo días atrás, era más dinámico"). Hasta hoy el veto leía la
    // sección del ARREGLO, que etiquetaba "Chorus" desde mitad del groove: por esa rendija el
    // lead entraba a mitad de sección. Era un error, pero le daba a house la entrada y salida
    // que se oía como fraseo. Con el veto fiel a la fase macro y sin tope, el groove —la
    // sección más larga— se quedaba sin lead ni pad entero: correcto en el papel, plano al
    // oído. Ocho compases: el hueco se nota al entrar y la voz vuelve; el drop sigue siendo
    // la entrada grande. Synthwave/trance/edm se quedan a sección entera (sus estribillos).
    const VETO_POR_GENERO = { palimpsesto: 0 /* 2026-10-15: sección entera; solo tiene plan el modo duro */, synthwave: 0 /* 2026-09-08: sección entera, arreglo de referencia */, edm: 0, trance: 0, psytrance: 0, goa: 0, house: 8, deephouse: 8, techhouse: 8, dubstep: 0, drumandbass: 0, acid: 0 };
    // FUSION SE QUEDA CON EL TOPE POR DEFECTO (probado y descartado el 2026-09-15): ponerle 0
    // —sección entera, como synthwave— la dejaba con 1,5 voces SONANDO por compás contra 7,5
    // compuestas, y las pistas que componen sin sonar subían de 5 a 12. Más rápido (0,65× en
    // vez de 0,62×) y peor: este es el género que el usuario no llama plano, y vaciarle el
    // verso entero es cambiarle el carácter. El desajuste de fondo sigue ahí y está anotado:
    // el fader calla la capa toda la sección y el compositor se la devuelve pasado el tope,
    // así que algo se escribe sin que se oiga. Arreglarlo es alinear los dos relojes, no
    // subir el tope   // acid (2026-09-06): la intro es 303 + bombo; con el tope de 6 el pad volvía a los 6 compases
    const generoDelVeto = String(state.autoComposerGenre || '').toLowerCase();
    const topePorGenero = (window.VETO_MAX_COMPASES_POR_GENERO && Number.isFinite(Number(window.VETO_MAX_COMPASES_POR_GENERO[generoDelVeto])))
      ? Number(window.VETO_MAX_COMPASES_POR_GENERO[generoDelVeto]) : VETO_POR_GENERO[generoDelVeto];
    const topeDelVeto = Number.isFinite(Number(window.VETO_MAX_COMPASES))
      ? Math.max(0, Number(window.VETO_MAX_COMPASES))
      : (Number.isFinite(topePorGenero) ? Math.max(0, topePorGenero) : 6);
    // ENTRADAS ESCALONADAS (2026-09-07 noche, "las electrónicas se han aplanado, no sorprenden"):
    // con el tope plano, al compás 9 volvía TODO a la vez y el resto de la sección sonaba a
    // estribillo. Un arreglista devuelve las capas de una en una: la primera vetada vuelve al
    // tope, la siguiente cuatro compases después, la tercera ocho. El orden es el de la fila
    // `off` del plan (escrita de más a menos protagonista). Solo cuando hay tope (los géneros
    // de sección entera siguen igual). (Retirado el 2026-10-17, ver abajo.)
    // Escalonado OPT-IN desde 2026-09-08 (el usuario oyó la noche como 'menos instrumentos') y nunca encendido: se
    // retiró con su knob el 2026-10-17. El tope es el mismo para todas las pistas.
    const topeEfectivo = topeDelVeto;
    let vetoAgotado = topeEfectivo > 0 && compasDentroDeLaSeccion >= topeEfectivo;
    // EL VETO LEE EL RELOJ MACRO, NO EL DEL ARREGLO (2026-09-07, sonda de dos relojes en
    // synthwave): el plan del arreglo ponía "Chorus" desde mitad del groove hasta el final
    // del peak y "Bridge" EN EL PEAK (compases 32-38 de un ciclo de 64), así que el clip del
    // clímax se componía con la fila 'build' (sin vetos) y el pad seguía sonando donde el
    // plan lo quita; y en el groove tardío sonaba todo como en un estribillo. Los otros dos
    // consumidores del plan (run-bar y resolve-effective-track-mix) ya leen la fase macro;
    // este era el único que leía el arreglo. En géneros de banda (SONG_STRUCTURES reales) la
    // sección del arreglo sí es la verdad y se conserva.
    const seccionDelVeto = (() => {
      try {
        if (typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre)) return sectionForClip;
        const fase = (typeof window.getAutoComposerPhaseAtBar === "function")
          ? window.getAutoComposerPhaseAtBar(Number(clip.startBar) || 0) : null;
        return (fase && fase.key) ? fase.key : sectionForClip;
      } catch (e) { return sectionForClip; }
    })();
    // EN LAS FASES DE CONTRASTE EL VETO DURA LA SECCIÓN ENTERA (2026-09-08, eval:intencion: house
    // con el lead sonando el 88 % del outro y el 71 % del break; minimal con el stab el 100 % del
    // outro). El tope de 8 compases se validó de oído para el CUERPO (el lead que entra y sale en
    // el groove de house), no para la intro, el puente ni la salida, donde el vacío es la idea —
    // el propio presupuesto de cuerpo ya las excluye. Las bandas conservan su tope.
    if (vetoAgotado && /^(intro|break|breakdown|outro)$/.test(String(seccionDelVeto || '').toLowerCase())
        && !(typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre))) {
      vetoAgotado = false;
    }
    // TECHNO: EL VETO DEL GROOVE DURA EL GROOVE (2026-09-17, oído: "demasiado melódico para ser techno";
    // sonda: el plan decía acordes fuera y sonaban 31 golpes). El tope de 8 compases es para el lead que
    // entra y sale de house; en techno el groove sin acordes ES la idea.
    // + HOUSE (2026-09-23, oído: "muchas cosas a la vez"): el tope se escribió para que su lead entrara y
    // saliera del groove, y con él a partir del 9.º compás de cada sección volvían lead e instrument a la
    // vez (arnés: 3,0 voces melódicas en el groove con el plan fiel, la mitad justa de compases con las
    // dos melodías). En house el veto también dura la sección; el lead ya tiene su sitio: el drop.
    if (vetoAgotado
        && /^(techno|house|fusion)$/.test(String(state.autoComposerGenre || '').toLowerCase())) {   // + fusion (09-23): una idea a la vez
      vetoAgotado = false;
    }
    // …Y EN LA CARA QUE TRAE SU REPARTO (2026-09-25): su `planDeCapas` es la forma de la canción
    // (orquesta-y-beat-lento calla el piano en el verso); con el tope, a partir del 9.º compás volvía.
    const recetaDelVeto = state.autoComposerSongRecipe;
    if (vetoAgotado && recetaDelVeto && recetaDelVeto.planDeCapas && window.PLAN_DE_CAPAS_POR_CARA !== false
        && String(recetaDelVeto.genre || '').toLowerCase() === String(state.autoComposerGenre || '').toLowerCase()) {
      vetoAgotado = false;
    }
    if (isMelodicTrack
        && (!vetoAgotado || window.getSectionLayerPlanRow?.(state.autoComposerGenre, seccionDelVeto)?.fiel === true)   // en la fila fiel se calla la sección entera (12-17, puente de funkrock)
        && !window.PasajeInstrumental?.soleaElClip?.(trackLower, clip.startBar, clip.durationBars)   // quien solea en el pasaje no se veta (como el invitado del oyente)
        && typeof window.sectionLayerPlanSaysRest === "function"
        && window.sectionLayerPlanSaysRest(state.autoComposerGenre, seccionDelVeto, trackLower)) {
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "SectionLayerPlan", role: "plan-rest", section: seccionDelVeto });
      return true;
    }

    if (laVozDescansaEnElPasaje(midiClip, { trackLower, clip, traceComposition })) return true;
    if (isMelodicTrack && soloQuePideElOyente(midiClip, { trackLower, clip, trackId, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition })) return true;

    // CELTA — COHERENCIA DE ENSEMBLE (queja: "cada instrumento va por su lado / melodías
    // distintas que no se entienden / falta épica"). Una sesión celta toca UNA tonada (el
    // fiddle) doblada al UNÍSONO por el whistle, sobre un DRONE de cuerda/acordeón — NO tres
    // melodías independientes pisándose. Aquí las voces NO-lead de celta: los VIENTOS doblan
    // el lead (octava arriba = whistle); cuerda/pad hacen BORDÓN sostenido (raíz+5ª) = la base
    // ÉPICA. El fiddle (track 'lead') sigue su ruta normal.
    if (/^(celtic|celta)$/.test(String(state.autoComposerGenre || "").toLowerCase())
        && isMelodicTrack && !isRhythmAccompaniment
        && !/(^lead$|_lead$|guitar_lead|solo|^melody$)/.test(trackLower)) {
      if (generarConjuntoCelta(midiClip, { clip, trackLower, assignedInstrument, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }

    // ARABIC — el NEY dobla al oud en HETEROFONÍA (una melodía, dos intérpretes): retraso,
    // esqueleto en los melismas y apoyatura propia. Antes el ney caía al "apoyo escaso de
    // clipNotes" (para evitar el wash de 3 líneas independientes) — la heterofonía es el
    // término medio idiomático: segunda voz VIVA sin línea nueva. Ver generarHeterofoniaNey.
    if (/^arabic$/.test(String(state.autoComposerGenre || "").toLowerCase())
        && trackLower === "ney" && isMelodicTrack) {
      if (generarHeterofoniaNey(midiClip, { clip, traceComposition })) return true;
    }
    if (trackLower === "segunda_voz" && isMelodicTrack && window.CapasDelAlma
        && window.CapasDelAlma.abrirSegundaVoz(midiClip, { clip, traceComposition })) return true;

    // STAB HIPNÓTICO (techno duro): UNA sola nota (la tónica) martilleando en los
    // CONTRATIEMPOS (el "tss" entre kicks), SIN melodía. NO pasa por el generador melódico
    // (que componía melodías que PISABAN todo y sonaban a progressive). El registro varía
    // por canción (autoComposerSongVariant).
    //
    // CLAVE: en hardtechno la melodía no venía de un track del blueprint sino de la pista
    // BASE "instrument" (de las 5 TRACKS iniciales), que el LearnedMelody llenaba de una
    // melodía protagonista (log: "[LearnedMelody] hardtechno/i ... track=instrument"). Por
    // eso quitar synth_stab/arp del blueprint no la callaba. Aquí capturamos CUALQUIER pista
    // melódica de hardtechno (instrument/lead/stab/arp/melody) y la convertimos en el stab de
    // 1 nota. El bass_synth/bass (groove) y la percusión NO se tocan.
    const _hypnoGenre = String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase();
    const _isHardtechno = /hardtechno/.test(_hypnoGenre);
    const _isExplicitHypnoTrack = /hypno/.test(trackLower);
    const _isHardtechnoMelodicTrack = _isHardtechno
      && /(instrument|lead|stab|arp|melody)/.test(trackLower)
      && !/bass/.test(trackLower);
    if ((_isExplicitHypnoTrack || _isHardtechnoMelodicTrack) && Number.isFinite(chordRootForClip)) {
      if (generarStabHipnotico(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }

    // MONTUNO (salsa/latin): el piano (keys) toca el GUAJEO sincopado — la firma de la salsa —
    // en vez de acordes en bloque. Arpegio de la tríada en corcheas con acento de clave +
    // octava doblada en los acentos, variando el contorno por compás (no estático), multi-compás.
    const _montGenre = String(state.autoComposerGenre || '').toLowerCase();
    if ((_montGenre === 'salsa' || _montGenre === 'latin')
        && (trackLower === 'keys' || /piano|montuno|tres/.test(trackLower))
        && Number.isFinite(chordRootForClip)) {
      if (generarMontuno(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    // EL TRES/NYLON DE SALSA Y LATIN (2026-09-03, censo de rítmicas tras el pop ortopédico):
    // el blueprint crea "Tres/Nylon" (guitar_rhythm) y caía al comping genérico, que a las
    // pistas de guitarra les escribe POWER CHORDS sin tercera. Un tres toca el guajeo.
    if ((_montGenre === 'salsa' || _montGenre === 'latin')
        && /^guitar_rhythm/.test(trackLower) && Number.isFinite(chordRootForClip)) {
      if (generarMontuno(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, registroBajo: true })) return true;
    }

    // COMPING DE JAZZ (jazz/blues/bossanova): el piano (keys/chords) toca SHELL VOICINGS
    // (raíz + 3ª + 7ª menor = la voz esencial del jazz) en un ritmo SINCOPADO tipo Charleston,
    // no acordes en bloque al pulso. La 3ª sigue el modo; la balada usa voicings LARGOS que
    // respiran. Acorde POR COMPÁS (sigue la progresión).
    const _jzGenre = String(state.autoComposerGenre || '').toLowerCase();
    // EL PIANO TENÍA EL TURNO Y SEGUÍA ACOMPAÑANDO (2026-09-13, sonda de trazas sobre jazz).
    // combo-solo-turns le da al piano 1 de cada 3 turnos de solo y el viento CALLA para
    // dejárselo — pero esta cadena de comping se apodera de `keys` y hace `return true`
    // MUCHO antes de la ruta de lead (donde vive `isLeadForModel`), así que el piano nunca
    // llegaba a componer melodía: salía JazzComping/rhythm en 15 de 15 clips. Resultado
    // medido: 5 compases de cada 15 sin NINGÚN solista — el viento retirado por cortesía y
    // el piano acompañándose a sí mismo. En su turno el piano pasa de largo y solea; el que
    // sostiene la armonía mientras tanto es la guitarra (JazzCompingGuitar, 15/15 clips),
    // que es justo lo que hace un combo real cuando el pianista se lanza a improvisar.
    // EL CLIP ENTERO O NADA: los clips del piano y los del viento NO comparten rejilla, y el
    // turno cambia cada 8 compases. Decidiendo por el compás de inicio, un clip de piano que
    // cruzaba un borde de turno se quedaba el solo en compases que ya eran del viento —
    // medido: 2 compases de 30 con las DOS melodías a la vez, justo el bug que los turnos
    // vienen a evitar. Así que el piano solo se lanza si el turno es suyo en TODOS los
    // compases que cubre su clip; si el clip cruza el borde, hace comping. OJO (corregido
    // 2026-09-14): NO "manda el viento" — el viento aplica la MISMA regla de clip entero en
    // ComboSoloTurns.debeCallarEnCompas, así que en un cruce callan los dos y esos compases
    // se quedan sin ninguna melodía, sostenidos por el comping de piano y guitarra. Es el
    // precio aceptado a propósito (ver la cabecera de combo-solo-turns: "un compás sin
    // solista es un respiro; dos solistas a la vez es el bug"), no un descuido — pero que
    // conste bien, porque el hueco es real y aquí se leía lo contrario.
    const compasDelClipParaComping = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const compasesDelClipParaComping = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const elPianoSoleaEsteCompas = _jzGenre === 'jazz' && trackLower === 'keys'
      && typeof window.ComboSoloTurns?.solistaEnCompas === 'function'
      && Array.from({ length: compasesDelClipParaComping }, (_, i) => compasDelClipParaComping + i)
        .every((compas) => window.ComboSoloTurns.solistaEnCompas(_jzGenre, compas) === 'keys');
    // EL PIANO SE QUEDA FUERA MIENTRAS SOLEA EL CONTRABAJO (stroll): el bajo solo se oye si el
    // comping le deja el hueco; la guitarra sostiene los acordes (ver combo-solo-turns.js).
    if (_jzGenre === 'jazz' && trackLower === 'keys'
        && window.ComboSoloTurns?.clipEnteroEsDelContrabajo?.(_jzGenre, compasDelClipParaComping, compasesDelClipParaComping)) {
      escribirReposoIntencional(midiClip);
      traceComposition({ generator: 'ComboSoloTurns', role: 'piano-stroll' });
      return true;
    }
    // CLÁSICA: Alberti o bloques homofónicos según la receta (ver generarAcompClasico).
    // CINEMATIC TAMBIÉN, EL PIANO (2026-11-05, F2): sus keys no tenían escritor y caían a la ruta genérica (ClipNotes),
    // que copia la semilla del secuenciador sin mirar el acorde — FuerteEsAcorde le movía ~300 notas por canción. El
    // piano de cine es el mismo oficio: el arpegio que late (ostinato en corcheas) o el coral conducido. capas-del-alma
    // ya le daba este escritor cuando cinematic es el alma de una mezcla; ahora también cuando es él mismo.
    if ((_jzGenre === 'classical' || _jzGenre === 'orchestral' || (_jzGenre === 'cinematic' && trackLower === 'keys'))
        && (trackLower === 'keys' || trackLower === 'chords')
        && Number.isFinite(chordRootForClip)) {
      if (generarAcompClasico(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    if (pianoADosManosDeBanda(midiClip, { elPianoSoleaEsteCompas, trackLower, chordRootForClip, trackId, clip, chordRootPerBarForClip, _jzGenre, traceComposition })) return true;
    // EL COLCHÓN TENIDO DE LA CARA (2026-11-16, slow-bossa): la cara que pide cuerdas lentas las tiene sostenidas, no una
    // segunda melodía a negras (ver generarColchonTenido en comping-de-clip.js).
    if (trackLower === 'strings' && Number.isFinite(chordRootForClip)
        && window.UtilesDeClipMidi.recetaVivaDeCancion().cuerdasTenidas === true) {
      if (generarColchonTenido(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    if ((((_jzGenre === 'jazz' || _jzGenre === 'blues' || _jzGenre === 'bossanova') && (trackLower === 'keys' || trackLower === 'chords'))
        || window.FiddleDeCountry?.pianoDeWesternSwing?.(_jzGenre, trackLower))   // el piano de western swing acompaña como en jazz
        && !elPianoSoleaEsteCompas
        && Number.isFinite(chordRootForClip)) {
      if (generarCompingJazz(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }

    // LÍNEA 303 (acid): en acid el track "arp" ES el 303 — la voz definitoria del
    // género. Hasta ahora recibía el arpegio de acordes genérico y el
    // AcidSequenceGenerator (slides, octavas, acentos, mutación hipnótica) NO
    // sonaba en la ruta viva (medido: el lead de acid = arp/pad/stab; clipNotes
    // muere con el arrangement activo). Las notas llevan slideFromMidi (sufijo
    // '~' del generador) → la voz synth desliza el pitch (el resbalón del TB-303).
    const _arpGenre = String(state.autoComposerGenre || '').toLowerCase();
    // FUSIÓN PRESTA DE ACID (oído 08-26 "usa más cosas de los géneros que tenemos"):
    // las caras psicobeat/bigbeat/electrofrances llevan la línea ácida en el ADN — el mismo
    // 303 vivo (slides, acentos, mutación) que el arp de acid.
    const caraAcida = (_arpGenre === 'fusion' && /^(arp|arpeggiator)$/.test(trackLower))
      ? String((typeof window.getActiveSongRecipe === 'function'
        ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase()
      : '';
    if ((_arpGenre === 'acid' || /^(psicobeat|bigbeat|electrofrances)$/.test(caraAcida))
        && /^(arp|arpeggiator)$/.test(trackLower)
        && Number.isFinite(chordRootForClip) && window.AcidSequenceGenerator
        && typeof window.AcidSequenceGenerator.generateRhythmicPhrase === 'function') {
      if (generarLinea303(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    // LÍNEA 303 EN EL LEAD DE GOA/PSYTRANCE (2026-08-24, oído: "a goa le falta bastante
    // carácter"): el mismo hueco que se cazó en acid en 07-29, un track más arriba. El
    // AcidSequenceGenerator escribe la firma del género (slides, octavas, cromatismos)
    // en la ruta SIMBÓLICA, pero con el arrangement activo el lead vivo no pasa por ahí
    // — medido 30 s de goa en vivo: lead 364 notas, CERO slides. Aquí se le da al lead
    // la misma línea 303 viva que ya tiene el arp de acid, SOLO cuando la cara de la
    // receta es acid (o aún no hay receta, primera canción): las caras melódicas
    // (goa-melodic, psy-progressive… lead supersaw) conservan su melodía soaring —
    // misma verja que psyConLeadMelodico en symbolic-composer.
    // + LA SEGUNDA 303 (2026-10-14): en goa, si el solista de la cara NO es la 303, la línea va a `instrument`.
    const segunda303 = _arpGenre === 'goa' && trackLower === 'instrument' && window.GOA_SEGUNDA_303 === true; // apagada por defecto desde el 10-19 (los «pollos»)
    if ((/^(goa|psytrance|techhouse)$/.test(_arpGenre))   // techhouse: solo la cara con `linea303` (opcionesDeLaSecuenciaDelLead)
        && (/^lead$/.test(trackLower) || segunda303)
        && Number.isFinite(chordRootForClip) && window.AcidSequenceGenerator
        && typeof window.AcidSequenceGenerator.generateRhythmicPhrase === 'function') {
      let leadDeCara = '';
      try {
        leadDeCara = String((typeof window.getActiveSongRecipe === 'function'
          ? (window.getActiveSongRecipe() || {}).lead : '') || '').toLowerCase();
      } catch (_e) { leadDeCara = ''; }
      // La segunda 303 mira el timbre que SUENA en el lead, no el `lead` de la receta (el solista de la vuelta lo rota).
      const leadQueSuena = segunda303 && typeof window.getGenreTrackInstrument === 'function'
        ? String(window.getGenreTrackInstrument('goa', 'lead') || '').toLowerCase() : '';
      const secuencia = segunda303 ? ((leadQueSuena && leadQueSuena !== 'acid') ? {} : null) : opcionesDeLaSecuenciaDelLead(_arpGenre, leadDeCara);
      if (secuencia && generarLinea303(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition, ...secuencia })) return true;
    }
    // ARP TRANCE-FAMILY: el track "arp" del blueprint recibía melodía genérica del
    // modelo ("no suena a trance"). El idioma real = arpegio de SEMICORCHEAS del
    // acorde de SU posición, dirección up/updown estable por clip, acentos en los
    // beats y salto de octava — el motor hipnótico del género.
    // STAB DE HOUSE: ver generarStabHouse (la familia house no entraba en el arp
    // trance ni en ningún otro escritor → synth_stab quedaba SIN-NOTAS).
    // FUSIÓN YA NO PRESTA DE HOUSE (2026-12-21, el usuario: «fusión es muy housero… housero de melodía y flojo»). Desde el
    // 08-26 cuatro caras (rave, sintenocturno, darkpop, electrofrances) tocaban el stab de house —m7 y 6/9 de piano a
    // contratiempo—: era el house que se oía. Ahora todas las caras contestan a SU batería (generarAcompanamientoFusion).
    // La máquina del estribillo de crossover (guitarra-del-riff.js) va antes: su stab es el riff, no el acople.
    if (_arpGenre === 'fusion' && trackLower === 'synth_stab' && window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.guitarra === 'function'
        && window.RiffDeBajoDeCancion.guitarra(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    if (_arpGenre === 'fusion' && /^(synth_stab|stab)$/.test(trackLower)) {
      // EL STAB CONTESTA A LA BATERÍA (2026-09-03, "juega con el stab a ver qué sale"): el
      // reposo del 09-02 nació del muro de nueve voces; hoy el plan de capas ya lo apaga en
      // intro y groove, así que solo suena en build/drop/final — donde pega. Ahí, en vez de
      // callar, dobla la caja y contesta en los contratiempos sin bombo de la variante de
      // la cara (generarAcompanamientoFusion, rol stab).
      // devuelve el reposo.
      if (Number.isFinite(chordRootForClip)
          && generarAcompanamientoFusion(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) {
        return true;
      }
      escribirReposoIntencional(midiClip);
      traceComposition({ generator: 'FusionStabEnReposo', role: 'reposo' });
      return true;
    }
    if (/^(house|techhouse|deephouse|garage|disco)$/.test(_arpGenre)
        && /^(synth_stab|stab)$/.test(trackLower)
        && Number.isFinite(chordRootForClip)) {
      if (generarStabHouse(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    // BUBBLE ORGAN de reggae/ska (2026-08-24). El track `organ` se QUITÓ el 07-20 porque
    // era huérfano (sin escritor caía a la frase mínima anti-silencio = ritmo aleatorio);
    // su comentario dejó la receta: "el bubble de verdad necesita su escritor idiomático
    // (offbeat ligado al skank)". Este es ese escritor: acorde diatónico del compás en
    // corcheas del CONTRATIEMPO (el burbujeo que respira con el skank), staccato, registro
    // medio (57-68), velocidad contenida y variada por semilla. Respira por fase: en
    // intro/break/outro calla (el hueco es parte del idioma dub).
    // El ÓRGANO SINFÓNICO sostiene el acorde (colchon-de-organo.js): sin esto caía a ClipNotes y doblaba al violín.
    if (trackLower === 'organ' && window.ColchonDeOrgano && window.ColchonDeOrgano.escribir(midiClip, { clip, genero: _arpGenre, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition })) { midiClip.modifiedAt = Date.now(); return true; }
    // El FIDDLE de country acompaña (fiddle-de-country.js): sin esto caía a la ruta genérica de secundarias (notas pentatónicas al azar).
    if (trackLower === 'strings' && window.FiddleDeCountry && window.FiddleDeCountry.escribir(midiClip, { clip, genero: _arpGenre, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) { midiClip.modifiedAt = Date.now(); return true; }
    if (bubbleDelOrganoDeReggae(midiClip, { _arpGenre, trackLower, chordRootForClip, clip, trackId, chordRootPerBarForClip, traceComposition })) return true;
    // + fusión (2026-08-26, oído: "lo electrónico no se oye por ningún sitio" — el arp
    // del blueprint decía "el rave melódico ES un arpegio" y caía a ClipNotes genérico: 86 notas
    // en 45 s, un goteo. El generador real es ESTE; sin el gate, intención sin lector.)
    // + órbita psicodélica (2026-09-27): las caras `arpPsy` ruedan el arpegio de goa (orbita-mode.js).
    const orbitaConArpPsy = (typeof window.isIngravidezOrbitaMode === "function")
      && window.isIngravidezOrbitaMode() && Boolean((window.getActiveSongRecipe && window.getActiveSongRecipe() || {}).arpPsy);
    if ((/(trance|goa|psytrance|synthwave|edm|fusion)/.test(_arpGenre) || orbitaConArpPsy)
        && /^(arp|arpeggiator)$/.test(trackLower)
        && Number.isFinite(chordRootForClip)) {
      if (generarArpTrance(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    // El arpegio de house, solo en las caras que lo declaran (generarArpDeHouse, electronica-que-pulsa).
    if (/^(house|deephouse|techhouse)$/.test(_arpGenre) && /^(arp|arpeggiator)$/.test(trackLower) && window.HOUSE_ARPEGIO !== false
        && generarArpDeHouse(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    // TECHNO / `instrument` (2026-08-15, oído: "el arpa eléctrica hace melodías muy cutres
    // que suenan a música de ferias"). El diagnóstico no era la melodía ni el timbre por
    // separado, sino el CRUCE: `instrument` es el slot melódico principal (+0.24 en
    // select-melodic-seed-tracks) y en techno lo cubre el preset `electro-arp`, que es un
    // ARPEGIADOR — saw doble con wah resonante barriendo por nota, hecho para figuras
    // rápidas repetidas de fondo. Un arpegiador con wah CANTANDO una línea melódica del
    // modelo genérico es, nota a nota, el sonido de un organillo de feria.
    // Ahora que techno tiene lead propio, cada patch recupera su papel: el lead canta la
    // melodía y el electro-arp habla su idioma, el arpegio del acorde en semicorcheas con
    // dirección estable y salto de octava — la figura hipnótica de Berlín, que es lo que
    // este preset hace bien. Mismo generador que trance/goa, distinto timbre: el supersaw
    // eufórico allí, el saw oscuro con wah aquí. Revertir: borrar este bloque.
    // …Y LO QUE TOCA DEPENDE DE LA CARA DE LA CANCIÓN (2026-08-15). El arpegio de arriba
    // fue el primer arreglo del día para que el electro-arp dejara de "cantar" como un
    // organillo; el oído siguiente dijo que el arpa electrónica no pega en techno, y es
    // verdad: en el techno actual la voz de arriba es un ACORDE corto con cola sobre el que
    // trabaja el filtro, no una figura que se pasea. Pero techno tiene SEIS caras y darles
    // a todas la misma voz aplanaría la variedad entre canciones, así que cada una hace lo
    // suyo (el timbre lo elige la tabla gemela de genre-track-instrument-map):
    //
    //   deepdub / hipnotico → ACORDE con cola, muy escaso (1 golpe cada dos compases)
    //   peaktime / push     → STAB: el mismo acorde, dos golpes por compás, más presente
    //   warehouse           → NADA. "Groove seco de nave sin adornos", dice su receta
    //   melodica            → el ARPEGIO de siempre: es la cara melódica por diseño
    //
    // Knob: window.TECHNO_VOZ_POR_CARA = false → arpegio en todas, como estaba.
    // EL SUB MACHACÓN DE TECHNO (2026-08-16, oído: "le pide más sonidos estilo bass sub…
    // más machacón"). Techno acaba de recibir su pista `bass_synth` —era el único de la
    // familia de club sin línea de bajo, todo el grave salía del kick y su rumble— y sin
    // idioma propio caería al generador genérico, que escribe melodía de bajo.
    // El motor hipnótico del género no es una melodía: es el sub en los CONTRATIEMPOS,
    // entre los bombos. El kick pisa 0-4-8-12 y el bajo rellena 2-6-10-14: "bom-BAS-bom-BAS".
    // Esa alternancia es lo que hace que un techno empuje sin que pase nada, y es
    // machacona por construcción — la misma figura, compás tras compás, sobre el pedal.
    // Nota corta (2 pasos) para que no invada el ataque del bombo siguiente, y tónica del
    // acorde del compás casi siempre: la quinta entra solo al cerrar la frase de cuatro,
    // que es el único movimiento que se permite un bassline de este estilo.
    // LA CAMA DE TECHNO (2026-08-16): una nota TENIDA por compás y nada más. No es una voz
    // —no tiene figura, no responde a nadie, no cambia de altura salvo con el acorde— y esa
    // es exactamente su función: llenar el hueco entre golpes para que el tema nunca suene
    // hueco. En un club es la capa que no identificas hasta que la quitan.
    // Grave (36-48) y con la nota cubriendo el compás entero: el industrial-drone tiene
    // sustain 0,85 y release largo, así que empalma con la siguiente sin costura.
    // La CAMA vale para dos sitios: la pista `texture` de techno y el `instrument` de
    // industrial, que dejó de ser un segundo stab por el mismo motivo — en los dos casos
    // el papel es idéntico (zumbido sostenido que llena el hueco, sin figura ni
    // protagonismo), así que comparten idioma en vez de duplicarlo.
    // La CAMA la comparten todos los que la reciben: la pista `texture` de techno,
    // minimal, hardtechno y gabber, más el `instrument` de industrial (que dejó de ser un
    // segundo stab). El papel es idéntico en los cinco —zumbido sostenido que llena el
    // hueco, sin figura ni protagonismo— así que comparten idioma en vez de duplicarlo.
    // SYNTHWAVE PEDÍA ESTA CAMA Y NO LA RECIBÍA (2026-09-10, ficha de audita). Su `texture`
    // (darkpad) se añadió el 08-31 como "la cama sostenida sin melodía que ya usan gabber,
    // industrial y compañía" (eea3cd06), pero esta condición nunca lo incluyó: la pista caía a
    // ClipNotes y copiaba el búfer de frase — 480 notas a 16 por compás en la ficha, más que el
    // arp y que el bajo, un colchón oscuro en semicorcheas que tapa todos los huecos.
    // En synthwave la cama va una octava por ENCIMA de la de techno (48-60): el bajo eléctrico
    // del género vive en 36-48 y un zumbido ahí lo emborronaría.
    // ACTIVA POR DEFECTO (2026-09-10, el usuario: "los electrónicos suenan más saturados"). Frente a la
    // tanda aprobada del 09-09 la textura de synthwave es lo que más creció (192 → 448 notas en la ficha).
    // Sondas de audita, 3 fichas por variante: textura 257 → 23 notas, choques bajo×textura 42 → 0 y
    // arp×textura 34 → 0, parejas con choque 1063 → 653. Al oído fue neutra en el groove: no quita nada.
    const esCamaDeSynthwave = (_arpGenre === 'synthwave') && trackLower === 'texture';
    const esCamaDeGenero = (/^(techno|minimal|hardtechno|gabber)$/.test(_arpGenre) && trackLower === 'texture')
      || (_arpGenre === 'industrial' && trackLower === 'instrument')
      || esCamaDeSynthwave;
    if (camaTenidaDelGenero(midiClip, { esCamaDeGenero, chordRootForClip, clip, chordRootPerBarForClip, esCamaDeSynthwave, _arpGenre, trackLower, traceComposition })) return true;
    // LA PISTA DE LA BASE EN FUSIÓN (2026-10-19, fusion-material-de-la-base.js): `strings` la escribe el escritor
    // del género base de la cara — la campana fúnebre de dark, la cama de synthwave —, antes de que el colchón
    // de fusión (TrancePad) la tome por un pad más.
    const baseQueEscribe = _arpGenre === 'fusion' && trackLower === 'strings' && Number.isFinite(chordRootForClip)
      ? (window.MaterialDeLaBase?.escribeLaBase('strings') || '') : '';
    if (baseQueEscribe === 'dark' && generarCampanaFunebre(midiClip, { clip, trackId, trackLower, chordRootForClip, traceComposition })) return true;
    if (baseQueEscribe === 'synthwave' && camaTenidaDelGenero(midiClip, { esCamaDeGenero: true, chordRootForClip, clip, chordRootPerBarForClip,
      esCamaDeSynthwave: true, _arpGenre, trackLower, traceComposition })) return true;
    if (subDeTechnoEnLosContratiempos(midiClip, { _arpGenre, trackLower, chordRootForClip, clip, chordRootPerBarForClip, traceComposition })) return true;
    // FUSIÓN, ESCRITURA ELECTRO (oído 08-26 "suena a composición de banda aunque los
    // instrumentos sean electros"): el timbre no basta — en caras máquina los CHORDS
    // se escribían como comping funk. Aquí cambian de idioma: el acorde de techno con
    // cola (stab a contratiempo, quieto, la cola rellena) — la armonía como textura,
    // no como acompañante de banda.
    // TECLAS Y ACORDES DE FUSIÓN ACOPLADOS A LA BATERÍA DE LA CARA (2026-09-03). El stab
    // conserva la decisión del 09-02 (reposo salvo rave/sintenocturno/darkpop/electrofrances, que van a
    // casa) y los acordes de las caras máquina siguen en el acorde de techno con cola (abajo).
    // Lo que caía al patrón de secuenciador sin relación con el bombo eran las TECLAS (la
    // cadena de idiomas no las ve: exige 'rhythm'/'chord' en el id) y los acordes de las
    // caras que no son máquina.
    if ((_arpGenre === 'fusion')
        && /^(keys|chords)$/.test(trackLower) && Number.isFinite(chordRootForClip)) {
      const caraAcople = (() => { try { return String((window.getActiveSongRecipe() || {}).subgenre || '').toLowerCase(); } catch (e) { return ''; } })();
      const caraMaquinaAcople = /^(bigbeat|rave|darkpop|dublento|cine|psicobeat|indusjungle|hardtek|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|art|fundamental|digitalduro|ebm|electrofrances|sintenocturno|indusrock|riffsaturado|raiztribal|rabia)$/.test(caraAcople);
      if (caraAcople === 'funk') {
        // La cara de electro-funk: el clavinet hace CHANK (el idioma que ya tiene funk).
        if (generarChankFunk(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      if (trackLower === 'keys' || !caraMaquinaAcople) {
        if (generarAcompanamientoFusion(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
      }
    }
    // FIGURA PARA EL STAB Y LAS TECLAS DE LA ELECTRÓNICA (2026-09-04, "que todo sean
    // temazos"): medido con la ficha, estos dos roles caían al escritor de SEMILLA y
    // tocaban 1,4-2 notas por compás en una o dos posiciones — un stab que no stabea y unas
    // teclas que no acompañan. Es el mismo hueco que tenían las teclas de fusión: la parte
    // no está escrita para la familia. Aquí toman la figura del acoplamiento (contestan en
    // los contratiempos sin bombo y doblan la caja del patrón VIVO), con tríadas del acorde
    // de cada compás. Los géneros con idioma propio de stab (house/techno) no entran: ya
    // tienen el suyo y han vuelto antes. Knob: window.ACOMP_ACOPLADO = false.
    if (window.ACOMP_ACOPLADO !== false && Number.isFinite(chordRootForClip)
        && /^(synth_stab|keys)$/.test(trackLower)
        && /^(synthwave|trance|edm|psytrance|goa|breakbeat|dubstep|drumandbass|jungle|dark|minimal|acid|hardtechno|industrial|gabber|hardcore|trap|drill|reggaeton|afrobeats|chillout|lofi)$/.test(_arpGenre)) {
      window.__acopladoDeGenero = true;
      try {
        if (generarAcompanamientoFusion(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
      } finally { window.__acopladoDeGenero = false; }
    }
    // ACORDES SOSTENIDOS DE CLUB (2026-09-04, ficha de house soulful: 10 % fuera de escala,
    // todo en `chords`, escrito por el comping genérico desde la altura de la semilla).
    // Tríada del acorde de cada compás, conducida, en 0 y 8. Knob: ACORDES_CLUB_SOSTENIDOS=false.
    // SOLO DEEPHOUSE (2026-09-07, el usuario: "house desarrollaba más el fraseo días atrás").
    // Medido con la misma vara en el árbol del 09-03 y en el de hoy, misma cara: los acordes
    // de house pasaron de RhythmPattern (4,8 notas/compás, 5,9 pasos, 21 figuras, rep 0,16) a
    // AcordesSostenidos (3,1 · 8,8 · 13 · rep 0,50). El comping que sincopaba se volvió un
    // colchón. El 10 % fuera que motivó el cambio venía de la escala contra el modo de la
    // progresión y del patrón sin raíz por compás; las dos cosas ya están arregladas aparte.
    // Deephouse se queda tenido: ahí los acordes largos y jazzy SON el género.
    // …Y LA CARA DE HOUSE QUE CANTA EN ONDA (2026-10-11, «más sonar en onda, no tanto ti ti ti»): con
    // `fraseo: 'onda'` (peak, progressive) los acordes se TIENEN como en deephouse; el comping que sincopa sigue
    // en el resto de caras. Knob: window.FRASEO_EN_ONDA = false.
    const recetaEnOnda = (window.FRASEO_EN_ONDA !== false && _arpGenre === 'house' && typeof window.getActiveSongRecipe === 'function')
      ? window.getActiveSongRecipe() : null;
    const houseEnOnda = !!(recetaEnOnda && recetaEnOnda.fraseo === 'onda');
    if (window.ACORDES_CLUB_SOSTENIDOS !== false && (/^(deephouse)$/.test(_arpGenre) || houseEnOnda)
        && trackLower === 'chords' && Number.isFinite(chordRootForClip)) {
      if (generarAcompanamientoFusion(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
    }
    if (_arpGenre === 'techno' && trackLower === 'chords' && Number.isFinite(chordRootForClip) && window.TechnoPorCara?.escribirAcordes(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;   // acordes de techno (techno-por-cara.js)
    if (_arpGenre === 'fusion' && trackLower === 'chords'
        && Number.isFinite(chordRootForClip)) {
      let caraEscritura = '';
      try {
        caraEscritura = String((typeof window.getActiveSongRecipe === 'function'
          ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
      } catch (e) { caraEscritura = ''; }
      if (/^(bigbeat|rave|darkpop|dublento|cine|psicobeat|indusjungle|hardtek|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|art|fundamental|digitalduro|ebm|electrofrances|sintenocturno|indusrock|riffsaturado|raiztribal|rabia)$/.test(caraEscritura)) {
        const golpesCara = /^(bigbeat|hardtek|digitalduro|ebm|electrofrances|indusjungle)$/.test(caraEscritura) ? 2 : 1;
        if (generarAcordeDeTechnoConCola(midiClip, {
          clip, chordRootForClip, chordRootPerBarForClip, golpesPorCompas: golpesCara, traceComposition,
        })) return true;
      }
    }
    if (hammondDeRockSostieneElAcorde(midiClip, { trackLower, _arpGenre, chordRootForClip, clip, chordRootPerBarForClip, traceComposition })) return true;
    // LA GUITARRA DEL RIFF (2026-10-29, crossover y groove thrash en fusión): la cara que lo pide toca su riff de bajo en la guitarra.
    if (window.RiffDeBajoDeCancion && typeof window.RiffDeBajoDeCancion.guitarra === 'function' && window.RiffDeBajoDeCancion.guitarra(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    if (segundaGuitarraDoblaElRiff(midiClip, { trackLower, _arpGenre, clip, traceComposition })) return true;
    if (window.IdiomasDeMundo.escribirRiffDeTumbi(midiClip, { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;   // bhangra-dub
    if (vozDeTechnoPorCara(midiClip, { _arpGenre, trackLower, chordRootForClip, traceComposition, clip, chordRootPerBarForClip, trackId })) return true;

    // FRASE FANTASMAL DE INGRAVIDEZ (lead): "frases más largas y complejas, con
    // espacios, rotas, semiacabadas, fantasmales". El modelo genérico hacía frases
    // cortas y uniformes. Aquí: ~30% de clips en SILENCIO total (espacio); el resto,
    // UNA frase larga (7-14 notas) que deriva por la escala con ritmo irregular y
    // pausas internas, y que o SE DESVANECE (velocities muriendo) o SE ROMPE en seco
    // a mitad; termina en nota NO resolutiva (semiacabada) y deja 1-2 ECOS pianissimo
    // una octava arriba.
    // También el track instrument (vibraphone/glass): por la ruta del modelo emitía
    // un chorro DENSO continuo de campanitas n-gram ("todo el rato campanillas
    // iguales") que tapaba a las apariciones. En ingravidez TODO lo melódico habla
    // el idioma fantasmal. (El seed depende del trackId → frases distintas por pista.)
    // …salvo la pista de VOZ cuando el reparto de la mezcla se la da a otro género (2026-10-08, «ingravidez no se
    // mezcla»: el fantasma escribía antes de que el alma pudiera cantar). Ver RepartoDePapeles.generoDeLaVozEnPista.
    const vozDeOtroEnIngravidez = !!(window.RepartoDePapeles && window.RepartoDePapeles.generoDeLaVozEnPista(trackLower, 'ingravidez') !== 'ingravidez');
    if (_arpGenre === 'ingravidez' && !vozDeOtroEnIngravidez
        && /^(lead|melody|instrument)$/.test(trackLower)
        && Number.isFinite(chordRootForClip)) {
      if (generarFraseFantasmalIngravidez(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition })) return true;
    }

    // SOSTENIDOS DE INGRAVIDEZ: chords/pad/strings con notas LARGAS y suaves. El
    // generador de patrón les metía rejilla rítmica densa — el glass (chords) a 26
    // golpes/8s sonaba a CENCERRO marcando el ritmo, justo lo contrario de flotar.
    // Aquí: 1-2 notas por compás-par, velocity baja, registro según capa, y silencios
    // de compás entero (respiración) — campanadas ocasionales sobre el colchón.
    if (_arpGenre === 'ingravidez'
        && /^(chords|pad|strings|synth_pad)$/.test(trackLower)
        && Number.isFinite(chordRootForClip)) {
      if (generarSostenidosIngravidez(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }

    if (bordonNativoAmericano(midiClip, { _arpGenre, trackLower, chordRootForClip, clip, chordRootPerBarForClip, traceComposition })) return true;

    // PAD TRANCE-FAMILY: pad/strings sostenidos — el colchón etéreo. El modelo n-gram
    // les escribía la MISMA frase arpegiada machacona que al lead ("trance va fatal":
    // 60-63-67 en bucle por todas las capas). Un pad real = acorde LARGO (2 notas por
    // compás como mucho), con la 5ª/octava abriéndose en compases alternos.
    // PROBADO Y DESCARTADO — meter techno y hardcore en esta lista (2026-08-09). Su pad no
    // tiene generador propio y cae al poblador de patrones, con acorde fijo todo el clip, así
    // que parecía obvio darles el TrancePad, que sí construye tríadas con voice-leading por
    // compás. EMPEORA mucho: en techno la energía de roce en tritonos sube de 0,12% y 0% a
    // 3,63% y 4,60%. La razón no es un fallo, es de estilo: el stab de techno reparte b2 y
    // tritonos DELIBERADOS (hypnoDark 0,40) como carácter, y esos acentos funcionan contra un
    // drone, no contra un colchón de tríadas completas y sostenidas que los armoniza en falso.
    // Y TAMBIÉN DESCARTADO el drone propio que apuntaba esa conclusión: raíz + quinta
    // sostenidas (sin tercera, para no armonizar en falso los acentos del stab), bloques
    // agrupados por raíz igual y respiración por dinámica. Empeora igual — semitono 0,93→2,72
    // y 1,38→2,07, tritono sin cambio. Una textura que suena entera y continua choca con todo
    // lo que se mueva cromáticamente por debajo (las aproximaciones del bajo, los b2 del stab),
    // y el poblador de patrones, tocando menos, molestaba menos. Subirle el registro fuera del
    // bajo tampoco lo arregla.
    //
    // CONCLUSIÓN tras tres intentos: el pad de techno no tiene un problema de ARMONÍA sino de
    // naturaleza. Las tres vías fallan porque las tres le dan altura definida y sostenida. El
    // pad del techno real es ruido filtrado con barrido —textura sin altura clara— y eso no se
    // escribe en notas MIDI: es una capa de síntesis, del lado de audio, no de este archivo.
    // GÉNEROS ACORDALES AÑADIDOS (2026-08-17). generarPadTrance NO es un pad de trance:
    // es un colchón GENÉRICO —tríada diatónica, inversión por semilla estable, voice
    // leading compás a compás sobre chordRootPerBarForClip y esquive de la melodía—, y su
    // puerta solo dejaba pasar cinco géneros. Los demás caían a generarDesdeClipNotes, que
    // COPIA el clip melódico en vez de componer acordes: medido en un snapshot real de
    // deephouse, sus nueve clips de pad los escribía ClipNotes y alternaban entre DOS
    // conjuntos de notas, mientras la progresión publicada ([2,1,4,0]) llegaba correcta
    // hasta esta misma puerta. Es la segunda ruta de la patología `armonia-inerte`
    // ("suenan 2 huellas de acorde de las 4 que promete").
    //   QUIÉN NO ENTRA, y es deliberado: techno, minimal, hardtechno e industrial se
    // quedan fuera por la conclusión medida que narra el comentario de arriba — su pad no
    // tiene un problema de armonía sino de NATURALEZA (ruido filtrado con barrido, textura
    // sin altura clara), y darle tríadas sostenidas empeoró el roce en tres intentos.
    // Tampoco entran los modales de bordón (arabic/indian/nativeamerican) ni los de banda,
    // que tienen su propia maquinaria de teclas.
    // ORQUESTALES AÑADIDOS (2026-08-18): cinematic quedaba en ALTA de `choque-vertical`
    // por `chords × pad`, y al mirarlo compás a compás no era un roce de voicing sino DOS
    // ARMONÍAS A LA VEZ — compás 54: chords tocaba [Reb,Fa,Lab] y pad [Do,Mi,Fa]. La causa
    // es la misma que en los otros: su pad lo escribía ClipNotes (copia transpuesta de la
    // melodía) mientras `chords` sí seguía chordRootPerBarForClip vía RhythmPattern. Con el
    // colchón armónico, ambos beben de la MISMA raíz por compás y dejan de contradecirse.
    // BORDÓN DEL MAQAM (2026-08-25). El pad accordion que arabic ganó
    // ayer (censo declara↔crea) caía a generarDesdeClipNotes = copia TRANSPUESTA de la
    // melodía: un fuelle persiguiendo al oud. Medido en snapshot fresco: pad con clases
    // [2,7,9] fuera del vocabulario común y choque-vertical ALTA (2ª menor sostenida).
    // El idioma correcto no es tríada (los modales de bordón están excluidos del pad
    // acordal A PROPÓSITO) ni melodía: es el BORDÓN — tónica + quinta TENIDAS, sin
    // tercera, que es lo que sostiene un fuelle/qanun bajo una melodía heterofónica.
    // Sigue la raíz por compás si la progresión se mueve; registro grave-medio para no
    // invadir el canto. Knob: window.MAQAM_BORDON = false.
    // + el COLOR de un alma modal: el pad de la base sostiene el bordón (RepartoDePapeles.elAlmaPoneBordon).
    const almaDeBordon = !!(window.RepartoDePapeles && window.RepartoDePapeles.elAlmaPoneBordon(_arpGenre));
    if (bordonModalDelMaqam(midiClip, { _arpGenre, almaDeBordon, trackLower, chordRootForClip, clip, chordRootPerBarForClip, traceComposition })) return true;
    if (_arpGenre === 'techno' && trackLower === 'pad' && window.TechnoPorCara?.escribirPad(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) { midiClip.modifiedAt = Date.now(); return true; }   // pad de techno: nota larga (techno-por-cara.js)
    // SECCIÓN DE CUERDA ORQUESTAL (11-03, F6.4): divisi conducido en vez del colchón de trance. Ver seccion-de-cuerda-orquestal.js.
    if (/^(classical|orchestral|cinematic|newage)$/.test(_arpGenre) && /^(strings|pad)$/.test(trackLower) && Number.isFinite(chordRootForClip) && window.SeccionDeCuerdaOrquestal?.escribir(midiClip, { clip, trackId, trackLower, genero: _arpGenre, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) { midiClip.modifiedAt = Date.now(); return true; }
    const GENEROS_PAD_ACORDAL = /^(house|deephouse|techhouse|ambient|chillout|newage|lofi|cinematic|classical|orchestral)$/;
    const padAcordalAmpliado = GENEROS_PAD_ACORDAL.test(_arpGenre);
    // +acid (2026-09-23): su pad caía a ClipNotes, que depende de la frase compartida, y cuando no la
    // había, al patrón vacío — la mitad de los clips de groove y build sin una nota (arnés, 2 canciones).
    if ((/(trance|goa|psytrance|synthwave|edm|fusion|acid)/.test(_arpGenre) || padAcordalAmpliado) // +fusion (caza gemelas 08-28: el arp :9413 lo tenía y el pad caía a ClipNotes genérico)
        && /^(pad|strings|synth_pad)$/.test(trackLower)
        && Number.isFinite(chordRootForClip)) {
      // chordRootPerBarForClip AÑADIDO A LOS CUATRO COLCHONES (2026-08-04): el voice-leading
      // del TrancePad existía desde el 07-22 DENTRO de la función… y este caller nunca le
      // pasó el array — voiceLeadOn siempre false, acorde FIJO todo el clip. Medido compás a
      // compás en trance: el bajo rotaba D#-B-C-F y el pad aguantaba G-G-G-G, dos armonías a
      // la vez. La intención sin cable, a un metro del enchufe.
      if (generarPadTrance(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    // El colchón que se oye ya no copia la melodía (huecos de idioma, 2026-10-07): ver
    // ElectronicaQueSostiene.escribirColchonIdiomatico (electronica-que-sostiene.js).
    if (window.ElectronicaQueSostiene.escribirColchonIdiomatico(midiClip, { clip, trackId, trackLower, genero: _arpGenre, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;

    // EL ARP URBANO (2026-09-04). Tercera vez el mismo patrón en una tarde: el idioma
    // existía y su puerta no dejaba pasar a quien lo necesitaba. generarArpTrance cubre
    // trance/goa/psytrance/synthwave/edm/fusion, y trap/hiphop caían al genérico — con el
    // agravante de que ahí el arp NO es relleno: el plan de secciones le da el spotlight
    // del build en los dos. Aquí va su propio idioma (campana con huecos y roll), porque el
    // arp continuo del trance en un trap suena a demo de teclado.
    // Knob aparte: window.ARP_URBANO = false.
    if (typeof window.generarArpUrbano === 'function'
        && window.generarArpUrbano(midiClip, {
          clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
          acordeDiatonicoDesde,
        })) return true;

    // LA MOÑA DE LA SALSA (2026-09-04). Mismo patrón que el colchón de abajo: el idioma
    // existía (MamboStaccato, escrito de oído porque "las trompetas suenan lánguidas") pero
    // se aplicaba a `guitar_lead`, y la pista `brass` —los metales, media salsa— caía a la
    // ruta genérica con 100 notas prestadas. Knob aparte: window.SALSA_BRASS_MONA = false.
    if (typeof window.generarMetalesDeSalsa === 'function'
        && window.generarMetalesDeSalsa(midiClip, {
          clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
          acordeDiatonicoDesde,
        })) return true;

    // LOS METALES DEL REGGAE (2026-09-06): riff de llamada a contratiempo, en bloque, corto y
    // con ganas — ver reggae-horns-generator.js. Misma puerta que la moña de salsa.
    if (typeof window.generarMetalesDeReggae === 'function'
        && window.generarMetalesDeReggae(midiClip, {
          clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
          acordeDiatonicoDesde,
        })) return true;

    // LA SECCIÓN DE METALES (2026-09-09). Reggae y salsa tenían idioma; los otros DIEZ géneros
    // con pista `brass` la tocaban por la ruta genérica (material prestado), y encima con notas
    // más cortas que lo que tarda el instrumento en hablar — medido: ska escribía 100 ms sobre
    // un trombón que necesita 178. Ataque en bloque, emisión respetada y fall-off al soltar;
    // ver src/autodj/seccion-de-metales.js. Va DESPUÉS de reggae y salsa: donde ellos hablan,
    // mandan ellos. Knob de lectura: SECCION_DE_METALES.
    if (typeof window.generarSeccionDeMetales === 'function'
        && window.generarSeccionDeMetales(midiClip, {
          clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
          acordeDiatonicoDesde,
        })) return true;
    // EL COLCHÓN DE LAS BANDAS (2026-09-04). El pad acordal de arriba excluye a las bandas a
    // propósito —"tienen su propia maquinaria de teclas"— y es verdad: HammondSostiene. Pero
    // el Hammond escribe en `keys`, y `synth_pad` se quedaba SIN NADIE, cayendo a la ruta
    // genérica de ClipNotes. Medido con `npm run audita` en 19 géneros: 315 notas de pad en
    // punk (más que su guitarra rítmica, 300), 217 en metal, 187 en rock, 153 en blues.
    // La exclusión era correcta; el hueco que dejaba, no. Knob: window.BAND_PAD = false.
    if (typeof window.generarPadDeBanda === 'function'
        && window.generarPadDeBanda(midiClip, {
          clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
          acordeDiatonicoDesde,
        })) return true;

    // COLCHÓN LIQUID (dnb/breakbeat/dubstep, receta 'liquid'): el alma SOUL del
    // liquid dnb son los acordes extendidos flotando sobre los breaks — el pad
    // genérico daba tríadas sueltas. Acorde m7/m9 completo, UNO cada 2 compases,
    // sostenido (la armonía respira lenta mientras la batería corre). Solo en la
    // receta liquid: las demás conservan su pad.
    if (/^(drumandbass|dubstep|breakbeat)$/.test(_arpGenre)
        && trackLower === 'pad' && Number.isFinite(chordRootForClip)) {
      if (generarPadLiquido(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      // Si no es liquid, el colchón acordal (COLCHON_IDIOMATICO, arriba) en vez de la copia de la melodía.
      if (window.COLCHON_IDIOMATICO !== false
          && generarPadTrance(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }

    // LOOP BOOM-BAP (hiphop): la estética del género ES el loop — el mismo giro
    // de acordes m7/m9 "sampleado" repitiéndose EXACTO cada 2 compases, con la
    // pereza del MPC (microShift tardío en las réplicas) y velocities
    // polvorientas. hiphop era el único urbano SIN firma (trap tiene su 808,
    // drill su campana).
    if (_arpGenre === 'hiphop'
        && trackLower === 'chords' && Number.isFinite(chordRootForClip)) {
      if (generarLoopBoomBap(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }

    // CAMPANA FÚNEBRE (dark): la FIRMA que le faltaba al género (único electrónico
    // con familia propia sin gesto reconocible — el lead sale del generador genérico).
    // La pista strings deja el colchón y DOBLA: una nota grave espaciada que tañe
    // (larga, decae sola) y su respuesta de AMENAZA a tritono o segunda menor una
    // octava arriba — la disonancia aquí es EL PUNTO (como en orbita-lisergica), no
    // un accidente de escala. Cada 4º compás, SILENCIO total: el miedo respira, el
    // hueco es parte del gesto.
    if (_arpGenre === 'dark'
        && /^(strings|synth_pad)$/.test(trackLower) && Number.isFinite(chordRootForClip)) {
      if (generarCampanaFunebre(midiClip, { clip, trackId, trackLower, chordRootForClip, traceComposition })) return true;
    }

    if (clangDeIndustrial(midiClip, { _arpGenre, trackLower, clip, trackId, traceComposition }) || window.PercusionDeGenero.percusionDeLaCara(midiClip, { clip, trackLower, traceComposition })) return true;

    // TIMBALES de orchestral: mismo track `perc`, oficio opuesto — dos parches afinados
    // marcando el apoyo estructural, no un clang sincopado. Ver generarTimbalesOrquestales.
    if (/(orchestral|cinematic)/.test(_arpGenre) && trackLower === 'perc') {
      if (generarTimbalesOrquestales(midiClip, { clip, trackId, traceComposition })) return true;
    }

    // Rhythm tracks (guitar_rhythm, rhythm_chord) necesitan densidad propia
    // del seed pattern, no heredar la escasez del lead via state.clipNotes.
    // Antes: rhythm usaba clipNotes global → phrase-composer deja 1-2 notas por
    // bar → guitar_rhythm density 3% cuando rock requiere ~50% (audit objetivo).
    if (isRhythmAccompaniment) {
      // IDIOMA SKA / REGGAE — el "skank": la rítmica NO toca acordes al pulso, sino la
      // TRÍADA completa CORTA y picada (staccato) en los CONTRATIEMPOS (las corcheas "y"
      // de cada pulso → steps 2,6,10,14, que clip-strum-profile rasguea hacia ARRIBA).
      // Es el sello del género. Sin esto, ska caía al patrón semilla por defecto
      // [0,4,8,12] (downbeats) → power chords al pulso → "no parecía ska". Va ANTES del
      // generador genérico y es autocontenido (no depende de getBestPatternDataForArrangementClip).
      const idiomGenreForRhythm = String(state.autoComposerGenre || "").toLowerCase();
      // jungle/raggamuffin (2026-07-09): la pareja sound system HEREDA el skank —
      // en jungle suena a ragga-jungle (chops rápidos sobre el break), en ragga
      // al contratiempo del riddim digital. Velocidad base la de reggae (relajada).
      // asiandub (2026-08-05, oído: "suena súper feo, pobre y sin marcha"): es DUB — la
      // raíz jamaicana del género, y era el ÚNICO de esta lista sin skank. Sin él, sus
      // cinco voces eran colchones sostenidos sin nadie marcando el contratiempo: por eso
      // no tenía marcha. Su `chords` ya existe en el blueprint (ver abajo).
      // FUSIÓN PRESTA DE REGGAE (oído 08-26): las caras trip/dublento son hijas del dub —
      // su guitarra marca el skank relajado de reggae, no el chank funk.
      let idiomaSkankFusion = "";
      if (idiomGenreForRhythm === "fusion") {
        try {
          const caraSkank = String((typeof window.getActiveSongRecipe === "function"
            ? (window.getActiveSongRecipe() || {}) : {}).subgenre || "").toLowerCase();
          if (/^(trip|dublento)$/.test(caraSkank)) idiomaSkankFusion = "reggae";
          if (caraSkank === "ragga") idiomaSkankFusion = "raggamuffin"; // chops rápidos
        } catch (e) { idiomaSkankFusion = ""; }
      }
      if (idiomGenreForRhythm === "ska" || idiomGenreForRhythm === "reggae"
          || idiomGenreForRhythm === "jungle" || idiomGenreForRhythm === "raggamuffin"
          || idiomGenreForRhythm === "asiandub" || idiomaSkankFusion) {
        // COLCHÓN antes del skank (2026-09-07): en reggae la pista `chords` es el Hammond tenido
        // (cuerpo), no otro chop. Ver reggae-horns-generator.js::generarColchonDeReggae.
        if (trackLower === "chords" && typeof window.generarColchonDeReggae === "function"
            && window.generarColchonDeReggae(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition, acordeDiatonicoDesde })) return true;
        if (generarSkank(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, idiomGenreForRhythm: idiomaSkankFusion || idiomGenreForRhythm, traceComposition })) return true;
      }
      // LA BATIDA (bossa): ver generarBatidaBossa — sin idioma propio, la rítmica
      // caía al patrón genérico suave y el corazón del género no se oía.
      if (idiomGenreForRhythm === "bossanova" && /guitar_rhythm|rhythm/.test(trackLower)) {
        if (generarBatidaBossa(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      if (idiomGenreForRhythm === "gypsyswing" && /guitar_rhythm|rhythm/.test(trackLower)) {
        if (generarPompeGypsy(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      // FLAMENCO: rasgueado de la guitarra flamenca (ver generarRasgueoFlamenco) — sin idioma
      // propio, la rítmica caía a acordes en bloque al pulso ("guitarra pop con timbre nylon").
      if (idiomGenreForRhythm === "flamenco" && /guitar_rhythm|rhythm|chord/.test(trackLower)) {
        if (generarRasgueoFlamenco(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      // ACÚSTICO: fingerpicking de cantautor (ver generarFingerpickingAcustico) — mismo
      // criterio que el rasgueo: sin idioma, la guitarra que acompaña era díadas a plomo.
      if (idiomGenreForRhythm === "acustico" && /guitar_rhythm|rhythm/.test(trackLower)) {
        if (generarFingerpickingAcustico(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      // JAZZ combo: comping de guitarra propio (big band / bop) — ver generador.
      if (idiomGenreForRhythm === "jazz" && /guitar_rhythm|rhythm/.test(trackLower)
) {
        if (generarCompingJazzGuitarra(midiClip, { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      if ((idiomGenreForRhythm === "funk" || idiomGenreForRhythm === "soul")
          && /guitar_rhythm|rhythm|chord/.test(trackLower)) {
        if (generarChankFunk(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      if (/^balkan/.test(idiomGenreForRhythm) && /chords|rhythm/.test(trackLower)) {
        if (generarAcordesBalkan(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
      }
      if ((idiomGenreForRhythm === "country") && /guitar_rhythm|rhythm|chords/.test(trackLower)) {
        if (generarRitmicaCountry(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
      }
      if ((idiomGenreForRhythm === "pop") && /guitar_rhythm|rhythm/.test(trackLower)) {
        if (generarRitmicaPop(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
      }
      // (Rama de brass balcánico RETIRADA 2026-08-17: era inalcanzable por partida
      // doble — este bloque exige isRhythmAccompaniment = /(rhythm|chord)/, que excluye
      // "brass" por construcción, y el mismo caso ya se atiende y retorna más arriba,
      // antes de calcularse esa guarda, con exactamente los mismos argumentos.)
      // guitar_rhythm lo gestiona este escritor unificado: pattern + power chords +
      // multi-compás + acorde-por-posición (fase 4: el legacy fue retirado).
      const pattern = getBestPatternDataForArrangementClip(clip);
      if (pattern) {
        if (generarRitmicaDesdePatron(midiClip, { clip, trackId, pattern, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
      }
    }

    // LEAD: MELODÍA APRENDIDA (frases reales del modelo n-gram / Maqam) — el
    // chokepoint del relleno de clips. Antes el lead se rellenaba copiando
    // state.clipNotes (2 notas sueltas → "no existen frases de melodía"),
    // saltándose el modelo entrenado salvo en el bloque de banda. Ahora cualquier
    // ruta de refresco (micro-variations, evolution, seed) genera frases para el
    // lead. beginSyncCycle con tag único: este clip genera su propia frase sin que
    // el dedup del ciclo de sync (pensado para banda) lo bloquee. Cae a clipNotes
    // si el modelo no aplica.
    // SOLO el solista designado (lead/guitar_lead/solo/melody) recibe la melodía
    // desarrollada. Antes también 'instrument' y 'ney' → en arabic, oud-lead +
    // oud-instrument + ney generaban tres líneas densas casi iguales en registro
    // grave = un "wash" constante que sonaba a techno. Las voces secundarias
    // (ney/instrument/pad) caen al apoyo escaso de clipNotes → una sola línea
    // melódica clara en vez de tres encimadas.
    // JAZZ (opción B del usuario): el piano (keys) es TAMBIÉN un lead solista que se turna
    // con la trompeta (guitar_lead). Sin esto, keys caía a clipNotes (la ruta vieja de
    // banda, sin las mejoras de fraseo/registro) → jazz inconsistente ("un trozo bueno y
    // otro malo"). Ahora ambos leads usan la melodía desarrollada del SymbolicComposer.
    const genreForLead = String(state.autoComposerGenre || "").toLowerCase();
    let isLeadForModel = /(lead|solo|melody)/.test(trackLower)
      || (genreForLead === "jazz" && trackLower === "keys");
    // JAZZ — combo liderado por SAXO: el SAX (guitar_lead) es el ÚNICO solista; el piano
    // (keys) ACOMPAÑA con acordes (no solea). Así nunca hay dos líneas melódicas pisándose
    // y el solista es siempre claro. (El piano cae al comp de acordes por isRhythmTrack /keys/.)
    // TURNOS (07-28, "¿el piano no podía lucirse un poco más de vez en cuando?"): en
    // jazz el solista ROTA cada pocos compases (ver combo-solo-turns.js) — 1 de cada 3
    // turnos es del piano. En el resto de géneros del combo sigue mandando el viento.
    const COMBO_LEAD_GENRES = new Set(["jazz", "salsa", "latin", "soul", "bossanova"]);
    const compasDelClipParaTurno = Math.max(0, Math.round(Number(clip.startBar) || 0));
    if (COMBO_LEAD_GENRES.has(genreForLead) && (trackLower === "keys" || trackLower === "guitar_lead")) {
      const solistaDelTurno = (typeof window.ComboSoloTurns?.solistaEnCompas === "function")
        ? window.ComboSoloTurns.solistaEnCompas(genreForLead, compasDelClipParaTurno)
        : "guitar_lead";
      isLeadForModel = (trackLower === solistaDelTurno);
    }
    // SKA / REGGAE — la TROMPETA (asignada a keys) toca la LÍNEA DE METALES (horns): es el
    // lead melódico. guitar_lead sigue siendo el SKANK de guitarra (riff de banda, no
    // melódico). Sin esto, la trompeta caía en una pista 'brass' sin clips → muda y "no
    // sonaba a ska" (al ska le faltaban justo los metales).
    if ((genreForLead === "ska" || genreForLead === "reggae") && trackLower === "keys") {
      isLeadForModel = true;
    }
    // BANDA — el lead RESPETA la orquestación por sección (SectionOrchestration):
    // esta ruta componía melodía DESARROLLADA en TODAS las secciones, pisando la
    // intención off/riff/melody → "el lead suena todo el rato" sin contraste
    // verso<estribillo (visto en vivo: [LearnedMelody] en intro/verse/outro sin
    // parar). Ahora: off → clip mudo; riff → frase ADELGAZADA (presente pero no
    // protagonista); melody → frase plena (chorus/solo/bridge/final), como antes.
    let bandLeadSectionMode = null;
    if (isLeadForModel) {
      const bandGenresSet = window.AUTO_COMPOSER_REAL_BAND_GENRES;
      const isBandGenreForLead = bandGenresSet && typeof bandGenresSet.has === "function"
        && bandGenresSet.has(genreForLead);
      if (isBandGenreForLead) {
        const bandComposerRef = window.BandComposer || window._autoDjBandComposer;
        const sectionInfoForClip = (bandComposerRef && typeof bandComposerRef.getCurrentSection === "function")
          ? bandComposerRef.getCurrentSection(genreForLead, Math.max(0, Math.round(Number(clip.startBar) || 0)))
          : null;
        if (sectionInfoForClip && window.SectionOrchestration
            && typeof window.SectionOrchestration.resolveLeadMode === "function") {
          bandLeadSectionMode = window.SectionOrchestration.resolveLeadMode(sectionInfoForClip);
        }
      }
    }
    if (window.JamSession?.esLaPistaDelSolista?.(trackLower)) { isLeadForModel = true; bandLeadSectionMode = "melody"; } // el solista de la jam toca todo su turno (jam-session.js)
    const soleaPorElOyente = !!window.DirigirLaBanda?.soleaLaPista?.(trackLower);   // con la palabra del oyente, el viento del combo solea aunque el turno sea del piano
    const soloPrestadoPorElOyente = soleaPorElOyente && !isLeadForModel;
    if (soloPrestadoPorElOyente) { isLeadForModel = true; bandLeadSectionMode = "melody"; midiClip.__soloPrestado = true; }
    // SECCIÓN DE METALES ska/reggae: keys=TROMPETA, brass=TROMBÓN (la sección está partida en
    // dos pistas). La trompeta estaba marcada como lead → GENERABA la línea de horns (que el
    // trombón dobla vía clipNotes) PERO su propio clip lo silenciaba el section-gate fuera del
    // estribillo → medido: trompeta MUDA en toda la canción, solo sonaba el trombón = medio
    // metal. La sección de vientos del ska toca JUNTA en toda la canción, no es un solo
    // section-gated. Por eso, en ska/reggae la trompeta NO se silencia por sección: cae al
    // generador y suena la línea de metales con el trombón.
    // recupera el gate (trompeta solo en estribillo).
    const esSeccionMetalesSkaReggae = (genreForLead === "ska" || genreForLead === "reggae") && trackLower === "keys";
    // PLAN FIEL (2026-09-08): si el género declara su arreglo por sección como forma (synthwave,
    // arreglo de referencia), el lead lo gobierna ESE plan, no la orquestación de banda —
    // aquí el section-gate dejaba el verso sin voz (lead 0,12 en el groove, medido) cuando el
    // plan pedía justo lo contrario: la voz sola sobre el riff.
    const planFielGobiernaElLead = !!(window.GENRE_SECTION_LAYER_PLANS && window.GENRE_SECTION_LAYER_PLANS[genreForLead] && window.GENRE_SECTION_LAYER_PLANS[genreForLead].fiel === true);
    if (bandLeadSectionMode === "off" && !esSeccionMetalesSkaReggae && !planFielGobiernaElLead) {
      escribirReposoIntencional(midiClip);
      traceComposition({ generator: "SectionGate", role: "lead-off" });
      return true;
    }
    // EL VIENTO SE RETIRA MIENTRAS SOLEA EL PIANO. No baja de volumen: CALLA, como en
    // cualquier combo real — el saxofonista baja el instrumento durante el solo de
    // piano. Sin este silencio, "turnarse" sería solo mezclar más bajo a uno de los
    // dos y seguirían sonando dos melodías a la vez, que es el problema que los
    // turnos vienen a resolver.
    if (!soleaPorElOyente && typeof window.ComboSoloTurns?.debeCallarEnCompas === "function"
        && window.ComboSoloTurns.debeCallarEnCompas(genreForLead, trackLower, compasDelClipParaTurno,
          Math.max(1, Math.round(Number(clip.durationBars) || 1)))) {
      escribirReposoIntencional(midiClip);
      traceComposition({ generator: "ComboSoloTurns", role: "viento-escucha" });
      return true;
    }
    if (solistaDesdeElModelo(midiClip, { isLeadForModel, trackLower, genreForLead, clip, trackId, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, bandLeadSectionMode, traceComposition, soloPrestadoPorElOyente })) return true;

    // VOCES SECUNDARIAS melódicas (ney/instrument/strings/2ª voz): antes caían a
    // state.clipNotes (apoyo escaso) → repetían UNA nota = "u u u" monótono, poco
    // armónico (queja del usuario sobre la flauta/ney). Ahora generan su PROPIA
    // frase con el modelo. DOS roles:
    //   • ney/2ª-solista → voz melódica PLENA, casi como el lead (en árabe el ney
    //     es solista igual que el oud), en su registro AGUDO para que complemente
    //     al lead en vez de embarrarse en el mismo registro (cada voz genera su
    //     propia frase, así no son idénticas → no es el "wash" de líneas iguales).
    //   • strings/instrument → armonía SOSTENIDA por debajo (adelgazada, octava
    //     baja): colchón, no tercera melodía densa.
    // "winds" (madera de classical/orchestral) es voz secundaria lead-like, como el ney:
    // sin esto no matcheaba ningún escritor y caía a la línea rala de clipNotes.
    // +flute (auditoría 07-23 "la flauta celta aparece sin notas y no dialoga"): el track 'flute'
    // (celta/indio/balkan) no matcheaba NI lead-like NI pad-like → caía al fallback ralo de
    // clipNotes (a veces vacío). Como lead-like gana la ANTIFONÍA (responde en los huecos del
    // lead) y el doblaje a 3ª en secciones fuertes — el diálogo flauta↔fiddle de una sesión.
    // HETEROFONÍA DE SESIÓN CELTA (oído "en celta cada instrumento lleva su propia intención"): el
    // track 'instrument' (2º fiddle) caía en isPadLikeSecondary → generaba su PROPIA línea = "va a su
    // aire". En una sesión irlandesa el 2º violín toca LA MISMA tonada que el 1º (heterofonía). Para
    // celta lo pasamos a lead-like → dobla el motivo del fiddle como la flauta.
    const celtaSegundoFiddleDobla = /^(celtic|celta)$/.test(String(genreForLead || ""))
      && /^instrument$/.test(trackLower);
    // HETEROFONÍA DE MAQAM (2026-08-09) — el mismo caso que la sesión celta de arriba, y por
    // la misma razón musical. La música árabe e india no es polifónica: todas las voces tocan
    // LA MISMA melodía, cada una con sus adornos y su registro. Aquí `strings` e `instrument`
    // caían en pad-secundario y cada una desarrollaba su propio motivo — el estado del motivo
    // de MaqamMelodyGenerator está indexado por voz—, así que sonaban tres melodías distintas
    // sobre el mismo modo. Medido con sonda de textura: solo el 16-27 % de los solapes van al
    // unísono (en heterofonía debería ser la mayoría) y el 25-30 % son disonantes, contra el
    // 21 % del jazz, donde la independencia de voces sí es lo correcto.
    const maqamSegundaVozDobla = (/^(arabic|indian)$/.test(String(genreForLead || "")) && /^(instrument|strings)$/.test(trackLower))
      || ((state.autoComposerSongRecipe || {}).heterofonia === true && trackLower === 'instrument');   // la cara que la declara (melodico-secundario.js)
    // HETEROFONÍA DE BODA BALCÁNICA (2026-10-19, oído: «el violín creo que debería tocar de
    // otra manera»). El violín de `instrument` salía como pad secundario: notas largas sueltas,
    // 1,7 ataques/s y mucho silencio. En una banda de boda búlgara o macedonia el violín toca LA
    // MISMA tonada que el clarinete, a la vez y con sus propios adornos: esa textura es el sonido.
    // Knob: window.BALKAN_VIOLIN_HETEROFONIA = false devuelve el violín de colchón.
    const balkanViolinHeterofonia = /^balkan$/.test(String(genreForLead || ""))
      && /^instrument$/.test(trackLower) && window.BALKAN_VIOLIN_HETEROFONIA !== false;
    let isLeadLikeSecondary = celtaSegundoFiddleDobla || maqamSegundaVozDobla || balkanViolinHeterofonia
      || /(ney|second|segunda_voz|counter|solo2|melody2|winds|flute|whistle|txistu)/.test(trackLower);
    // "instrument" es pad de apoyo… SALVO cuando es la única voz melódica que hay (07-27,
    // "el lead de techno va a su pedo, notas sueltas muy separadas"). Los blueprints de
    // techno y compañía crean synth_stab/pad/perc/chords y NINGUNA pista llamada lead: la
    // melodía que se oye la lleva `instrument`, y esta regla la degradaba a pad secundario.
    // Como pad recibe densidad de pad —medido: 3.5 notas por compás, una cada 4-5 pasos—
    // mientras su generador produce 9. No era que se perdieran notas: es que se le pedían
    // pocas, porque el motor creía que era relleno.
    //
    // Si el arreglo NO tiene ninguna pista de lead, la voz melódica principal es esta y se
    // trata como tal. Donde sí hay lead (bandas, celta, jazz…), `instrument` sigue siendo
    // el apoyo que era.
    const hayLeadEnElArreglo = (() => {
      try {
        const lista = (typeof arrangementState !== "undefined" && arrangementState && Array.isArray(arrangementState.clips))
          ? arrangementState.clips : null;
        if (!lista) return true;
        return lista.some((c) => c && window.esClipDelMotor(c) && /(lead|solo|melody)/.test(String(c.trackId || "").toLowerCase()));
      } catch (e) { return true; }
    })();
    const instrumentEsLaVozPrincipal = !hayLeadEnElArreglo && /^instrument$/.test(trackLower);
    if (instrumentEsLaVozPrincipal) isLeadLikeSecondary = true;
    const isPadLikeSecondary = !celtaSegundoFiddleDobla && !instrumentEsLaVozPrincipal
      && /(strings|instrument|harmony)/.test(trackLower);
    const isSecondaryMelodic = isMelodicTrack && !isRhythmAccompaniment
      && !/(lead|solo|melody)/.test(trackLower)
      && (isLeadLikeSecondary || isPadLikeSecondary);
    if (trackLower === 'segunda_voz' && window.CapasDelAlma && !isSecondaryMelodic) return window.CapasDelAlma.cerrarSegundaVoz(midiClip, traceComposition);
    if (isSecondaryMelodic
        && window.SymbolicComposer && typeof window.SymbolicComposer.generateMelodyForClip === "function") {
      const generoDeLaSecundaria = (trackLower === 'segunda_voz' && window.RepartoDePapeles) ? (window.RepartoDePapeles.generoDe('lead') || genreForLead) : genreForLead;
      if (trackLower === 'segunda_voz' && window.CapasDelAlma) { generarMelodicoSecundario(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, isLeadLikeSecondary, genreForLead: generoDeLaSecundaria, traceComposition }); return window.CapasDelAlma.cerrarSegundaVoz(midiClip, traceComposition); }
      if (generarMelodicoSecundario(midiClip, { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, isLeadLikeSecondary, genreForLead: generoDeLaSecundaria, traceComposition })) {
        // EL TEMA TAMBIÉN PARA LA VOZ PRINCIPAL SIN NOMBRE DE LEAD (2026-08-04, informe
        // integral). En techno/minimal/jungle/hardtechno/industrial/gabber el blueprint no
        // crea pista `lead`: la melodía la lleva `instrument` como voz principal, que sale
        // por ESTA ruta — y el motor de tema (song-theme.js) solo observaba/inyectaba en
        // las rutas del lead nominal. Medido en 64 snapshots: 51 géneros con inyecciones
        // del tema y estos SEIS con CERO capturas — justo la familia entera del techno.
        // Su forma era A-B-C sin retorno: variedad sin hilo, con el motor de motivos
        // funcionando a un metro. La captura filtra dignidad por sí misma y la inyección
        // trae sus propios gates y presupuesto anti-machaque: aquí solo se le acerca el
        // clip que le faltaba.
        if (instrumentEsLaVozPrincipal
            && typeof window.observeSongThemeLeadClip === "function"
            && Array.isArray(midiClip.notes) && midiClip.notes.length >= 3) {
          const metaTemaInstrument = {
            startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
            durationBars: Math.max(1, Math.round(Number(clip.durationBars) || 1)),
            chordRootPerBar: chordRootPerBarForClip,
            trackId,   // para el foco de reprise del gobernador (2026-08-26)
          };
          window.observeSongThemeLeadClip(midiClip.notes, metaTemaInstrument);
          if (typeof window.applySongThemeAudible === "function"
              && window.applySongThemeAudible(midiClip, metaTemaInstrument)
              && typeof normalizeMidiClipNotePositionsInClip === "function") {
            normalizeMidiClipNotePositionsInClip(midiClip);
          }
        }
        // LA FRASE CADENCIA, NO LA CORTA EL CLIP (2026-08-05, sonda de frases: techno/
        // minimal/ambient con el 100 % de las frases del lead terminando EXACTO en el
        // borde del clip). Esta ruta hacía return SIN el arco de frase compartido — la
        // voz principal de la familia techno no recibía la respiración de cadencia que
        // el lead nominal gana en el pase genérico (role 'lead'). Solo a la voz
        // principal: los pads de esta misma ruta conservan sus sostenidos.
        // BALCÁNICO: la segunda voz (violín en `instrument`) pasa por el idioma aksak como
        // voz LIGADA — antes salía de aquí en rejilla 4/4 a ff, la única voz sin cojera
        // (ver applyBalkanIdiom, papel 'segunda'). Si es la voz principal (sin lead en el
        // arreglo) toca como solista.
        if (typeof window.applyBalkanIdiom === "function" && /^instrument$/.test(trackLower)) {
          window.applyBalkanIdiom(midiClip, {
            genre: state.autoComposerGenre,
            seed: semillaMusicalDelClip(clip),
            stepsPerBar: window.STEPS || 16,
            startBar: compasMusicalDelClip(clip),
            // Si copió la tonada del clarinete, la adorna a su manera; si no la encontró, sostiene.
            papel: instrumentEsLaVozPrincipal ? "solista" : (midiClip.__heterofonia ? "heterofonia" : "segunda"),
            pista: trackLower,
          });
          // Se guarda tal cual: la cadena de acabado la reescribiría (ver el final de refreshAutoDjManagedClipMidi).
          if (midiClip.__heterofonia) midiClip.__notasDeLaHeterofonia = midiClip.notes.map((nota) => ({ ...nota }));
          else delete midiClip.__notasDeLaHeterofonia;
        }
        if (instrumentEsLaVozPrincipal
            && typeof window.applySharedPhraseArcToClipNotes === "function"
            && Array.isArray(midiClip.notes) && midiClip.notes.length) {
          midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
            startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
            stepsPerBar: window.STEPS || 16,
            role: "lead",
          });
          if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
        }
        return true;
      }
    }

    // EL SOLISTA NO CAMBIA DE MANO A MITAD DE CANCIÓN (2026-09-15, usuario en synthwave:
    // "suenan dos leads, a veces parecen ser distintas canciones"). Medido con la ficha: la
    // pista `lead` de UNA canción la escribían CINCO manos, y la densidad delataba a la
    // intrusa — ElectronicMelodyGenerator 5,5 notas/compás, el período 5,2, el tema escrito
    // 3,8… y el clip que caía aquí, a la ruta genérica del patrón del secuenciador, 12. El
    // doble que sus hermanos, con otro fraseo y otro registro: cuando entra ese clip, la voz
    // principal suena a otra canción, que es literalmente lo que se oyó.
    //
    // Esta ruta existe para las pistas melódicas SIN idioma propio, y ahí sigue. Lo que no
    // tiene sentido es que la protagonista de un género con melodista propio toque el patrón
    // del secuenciador porque su melodista no escribió en ese clip: si el solista no tiene
    // nada que decir, CALLA — y callar es musical, más en synthwave, donde el arp es un
    // ostinato que no para y el silencio del lead es el hueco que hace que su vuelta se note.
    // Son 2 clips de 17 en la canción medida.
    // Acotado a los géneros electrónicos, que son los que tienen ElectronicMelodyGenerator;
    // en el resto no cambia nada.
    const esLaVozDelGenero = /^(lead|melody)$/.test(trackLower) || instrumentEsLaVozPrincipal
      || String((window.VOZ_DE_MOTIVO_POR_GENERO || {})[String(state.autoComposerGenre || '').toLowerCase()] || '') === trackLower;
    const solistaConMelodistaPropio = esLaVozDelGenero
      && typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(state.autoComposerGenre);
    if (isMelodicTrack && window.AutoDJCompositionTrace?.compositorConservaSuClip(midiClip)) return true;   // ver autodj-composition-trace.js
    // LA PISTA ARMÓNICA SIN ESCRITOR TOCA EL ACORDE, NO LA SEMILLA (2026-11-05, F2). Las teclas, el órgano, los acordes y
    // el colchón que ningún idioma reclamaba caían aquí abajo, a la ruta genérica, que copia la frase de la semilla del
    // secuenciador sin mirar el acorde: medido en 22 géneros, FuerteEsAcorde corregía después ~1.400 notas por canción de
    // keys·ClipNotes (soul, funk, metal, reggae, ska, ambient) y ~300 de pad·ClipNotes. Se escriben con los escritores
    // armónicos que ya existen, por acorde y conducidos: el clavinet de funk hace chank; las teclas y los acordes, el
    // acompañamiento acoplado a la batería que suena; el colchón, y las teclas cuando no hay batería, el colchón por acorde.
    // Fuera quedan los idiomas que tienen su armonía propia (modales, jazz, celta…), que no deberían llegar aquí.
    const generoSinEscritor = String(state.autoComposerGenre || '').toLowerCase();
    // …SALVO EL COLCHÓN DEL PALIMPSESTO DE SIEMPRE (2026-12-18, carta: pad ≥70 % de los compases, raspadura ≥80 %; sonaba el
    // 30-52 %). Sin escritor, su pad caía a la semilla compartida o, si estaba vacía, al patrón del secuenciador: dos golpes
    // cortos en el primer compás de cada clip de dos. Es el pergamino de debajo: se sostiene por acorde. El modo duro no.
    const colchonDelPalimpsesto = generoSinEscritor === 'palimpsesto' && state.autoComposerPalimpsestoDuro !== true && /^(pad|synth_pad)$/.test(trackLower);
    if (isMelodicTrack && Number.isFinite(chordRootForClip) && /^(keys|organ|chords|pad|synth_pad)$/.test(trackLower)
        && (colchonDelPalimpsesto || !/^(jazz|gypsyswing|blues|bossanova|arabic|indian|flamenco|medieval|nativeamerican|asiandub|balkan|balkanbeats|celtic|world|ingravidez|sueno|orbita|palimpsesto|palimpsesto-hard)$/.test(generoSinEscritor))) {
      const contextoArmonico = { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition };
      if (trackLower === 'keys' && generoSinEscritor === 'funk'
          && (window.GuitarrasDeClip.generarRiffDeClavinet(midiClip, contextoArmonico) || generarChankFunk(midiClip, contextoArmonico))) return true;
      if (/^(keys|organ|chords)$/.test(trackLower)) {
        window.__acopladoDeGenero = true;
        try { if (generarAcompanamientoFusion(midiClip, contextoArmonico)) return true; } finally { window.__acopladoDeGenero = false; }
      }
      if (/^(pad|synth_pad|keys|organ)$/.test(trackLower) && generarPadTrance(midiClip, contextoArmonico)) return true;
    }
    if (isMelodicTrack && !solistaConMelodistaPropio
        && Array.isArray(state.clipNotes) && state.clipNotes.some(n => n && n.midi)) {
      if (generarDesdeClipNotes(midiClip, { clip, trackId, trackLower, traceComposition, chordRootPerBarForClip, keyShiftForClip })) return true;
    }

    // SUEÑO — RED DE CUNA GLOBAL: cualquier clip melódico gestionado que llegue
    // vacío se convierte en una nota larga, baja y cálida. Así el modo dormir no
    // arranca con "nada" ni depende de que justo ese tramo contenga una aparición.
    if (isMelodicTrack
        && typeof window.isIngravidezSleepMode === "function" && window.isIngravidezSleepMode()
        && (!Array.isArray(midiClip.notes) || midiClip.notes.length === 0)) {
      if (applySleepCradleIfNeeded()) return true;
    }
  
    if (redDelSolistaSinNotas(midiClip, { isMelodicTrack, isLeadForModel, trackLower, clip, traceComposition })) return true;

    // Fallback: usar patrón del secuenciador
    const isBassTrack = isBassByInstrument || /(bass|sub|808)/.test(trackLower);
    // BASS (escritor unificado): usar el riff de bajo de banda (bandBassRiff) como el pipeline
    // legacy, vía el módulo compartido buildRiffNotes, plegado a registro grave y replicado
    // por los compases del clip. Antes B caía a `if (!pattern) return false` → bajo MUDO
    // (medido: 12/14 clips de bass vacíos con el unificado). Esto garantiza cobertura+calidad.
    // BASS con CONTORNO: generador idiomático por género (walking/tumbao/octavas/
    // offbeat...) en vez de la raíz plana repetida ("siempre la misma melodía").
    // Módulo aparte: bass-line-generator.js.
    // SABOR BACH (bass-ngram entrenado con la voz B de J.S. Bach): el modelo estaba
    // MUERTO desde la unificación del escritor de bajo (cero call sites). En géneros
    // calmados donde el contrapunto pega, ~1 de cada 3 clips usa la línea aprendida
    // como bajo melódico — variedad real con un modelo ya entrenado. La frase se
    // ancla por compás a la raíz del acorde de SU compás.
    // Un solo grave: si el género quiere el sintético, la pista `bass` no compone (ver
    // elGraveLoLlevaElSintetico). Va ANTES de las tres ramas de bajo para que ninguna la
    // rellene por su cuenta.
    // NO SE ESCRIBE LO QUE EL COLCHÓN VA A CALLAR SIEMPRE (2026-09-09, panel en vivo del
    // usuario en blues: `pad 182 notas · fader 0.00 · componen y NO se oyen`). La política de
    // colchon-por-excepcion deja `pad: {}` en groove, rock y jazz —un blues no lleva colchón—,
    // así que esas notas no van a sonar en ninguna fase. Y no es solo trabajo tirado: una
    // pista que compone y no suena cuenta como voz para quien reparte densidad y presupuesto
    // de capas, de modo que el arreglo se cree más lleno de lo que se oye.
    // Mismo gesto que el grave delegado de abajo: clip vacío y fuera, sin tocar el fader (el
    // volumen lo sigue gobernando su sumidero, que es donde debe estar).
    if (window.ColchonPorExcepcion
        && typeof window.ColchonPorExcepcion.nuncaSuena === 'function'
        && window.ColchonPorExcepcion.nuncaSuena(trackLower, String(state.autoComposerGenre || '').toLowerCase())) {
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "ColchonPorExcepcion", role: "mudo-por-politica" });
      return true;
    }
    if (isBassTrack && elGraveLoLlevaElSintetico(trackLower)) {
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BassSynthExclusivo", role: "bass-muted" });
      return true;
    }
    if (isBassTrack && window.AsiaIdioma?.sinBajo?.(midiClip, traceComposition)) return true;   // Asia 🏯: la pieza tradicional no lleva bajo
    // Celta: el sean-nós es una voz sola. Y la cara que declara `sinBajo` (violão e voz: el pulgar de la guitarra es el bajo).
    if (isBassTrack && (window.CeltaDeClip?.sinBajoEnLaVozSola?.(midiClip, traceComposition) || window.BajoDeClip.sinBajoEnLaCara(midiClip, traceComposition))) return true;
    // AMBIENT: el bajo es un dron (bajo-de-clip.js, generarDronDeAmbient), antes del contrapunto bachiano.
    if (isBassTrack && window.AMBIENT_BAJO_EN_PEDAL !== false && String(state.autoComposerGenre || "").toLowerCase() === "ambient"
        && window.BajoDeClip.generarDronDeAmbient(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    const GENEROS_BAJO_BACH = new Set(["lofi", "chillout", "ambient", "classical", "orchestral", "newage"]);
    if (isBassTrack
        && GENEROS_BAJO_BACH.has(String(state.autoComposerGenre || "").toLowerCase()) && window.getActiveSongRecipe?.()?.bajoDeContrapunto !== false   // 11-26: el sub de triphop no camina
        && window.BassNgramSampler && typeof window.BassNgramSampler.isReady === "function"
        && window.BassNgramSampler.isReady()
        && (window.Semillas?.tiradaPorClave('refresh-managed-clip-midi', 'bajo-bach', (Number(clip && clip.startBar) || 0)) ?? Math.random()) < 0.35) {
      if (generarBajoBachNgram(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition })) return true;
    }
    // EN EL METAL EL BAJO DOBLA EL RIFF, NO ARMONIZA (2026-08-18). El riff de guitarra y
    // el de bajo se componen COORDINADOS en band-composer (getRiffForSection devuelve
    // {guitar, bass} del mismo material), pero esa coordinación se perdía: la rama
    // genérica de abajo (BassLineGen) gana siempre y el bajo acababa tocando la raíz
    // armónica mientras la guitarra chugueaba su figura cromática. Medido en metal con el
    // detector `choque-vertical`: bass × guitar_rhythm con 9,6% de 2ª menor y 14% de 9ª —
    // en el compás 48 la guitarra tocaba La Y La# (dos power chords a semitono, que es su
    // idioma) y el bajo se quedaba en La.
    //   En los géneros de riff el unísono bajo-guitarra ES el sonido, así que ahí el riff
    // coordinado va PRIMERO. Los demás conservan el orden de siempre: su bajo tiene vida
    // propia (walking de jazz, tumbao de salsa, líneas de funk) y no debe doblar nada.
    const GENEROS_BAJO_DOBLA_RIFF = /^(metal|punk|hardcore|hardrock|grunge)$/;
    // Si la cara trae riff de canción (riffs-de-metal.js), ese es el que toca la banda: va por generateBassLineForClip.
    // Con el de plantilla delante, el bajo de thrash, groove y metalcore nunca llegó a tocarlo (10-31).
    const generoDelClip = String(state.autoComposerGenre || '').toLowerCase();
    const bajoDoblaRiff = GENEROS_BAJO_DOBLA_RIFF.test(generoDelClip) && !window.RiffDeBajoDeCancion?.escritorDeCaraPara?.(generoDelClip);
    if (isBassTrack && bajoDoblaRiff && typeof window.buildRiffNotes === "function") {
      if (generarRiffDeBajoBanda(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    if (isBassTrack && typeof window.generateBassLineForClip === "function") {
      if (generarLineaDeBajo(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    if (isBassTrack && typeof window.buildRiffNotes === "function") {
      if (generarRiffDeBajoBanda(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition })) return true;
    }
    const pattern = getBestPatternDataForArrangementClip(clip);
    if (!pattern) {
      // ÚLTIMO RECURSO GARANTIZADO DEL BAJO (bug "el bajo suena raro, 3 días"):
      // los clips de bajo nacen con un placeholder de 1 nota (C2=36) que NO
      // cuenta como vacío → el fast-path de relleno los ignora, y si aquí
      // declinan todas las ramas (Bach es probabilístico, BassLineGen puede
      // declinar, no hay riff de banda en géneros no-band y sin patrón se
      // devolvía false), el placeholder sobrevive PARA SIEMPRE: bajo clavado
      // en un C2 fijo sin seguir acordes (medido en lofi: la mayoría de los
      // clips sin traza y todo 36). Si nadie escribe, escribimos NOSOTROS la
      // raíz del acorde de CADA compás (redonda a 2 golpes) — un bajo humilde
      // pero SIEMPRE musical. Opt-out: window.BASS_ROOT_GUARANTEE = false.
      // LA GARANTÍA NO ESCRIBE SI EL GRAVE ESTÁ DELEGADO (2026-09-08, acid: `bass` con raíces sin traza
      // sonando por el synth acid ENCIMA de bass_synth → dos graves, rango 2,3 dB, chasquidos, 'ha
      // perdido pegada'). La delegación vacía el clip a propósito; el último recurso lo rellenaba.
      const graveDelegadoGar = isBassTrack && typeof window.elGraveLoLlevaElSintetico === 'function' && window.elGraveLoLlevaElSintetico('bass');
      if (isBassTrack && !graveDelegadoGar) {
        const stepsPorCompasGar = window.STEPS || 16;
        const compasesGar = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
        const notasGarantizadas = [];
        for (let b = 0; b < compasesGar; b += 1) {
          let raizBar = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b])))
            ? Number(chordRootPerBarForClip[b]) : chordRootForClip;
          if (!Number.isFinite(raizBar)) raizBar = 36;
          while (raizBar > 47) raizBar -= 12;
          while (raizBar < 24) raizBar += 12;
          // 2 golpes por compás (pasos 0 y 8), duración larga, velocity con vida
          // (jitter leve: los valores clavados suenan mecánicos).
          for (const paso of [0, 8]) {
            notasGarantizadas.push({
              pitch: raizBar,
              startStep: b * stepsPorCompasGar + paso,
              duration: 7,
              velocity: 88 + Math.floor((window.Semillas?.tiradaPorClave('refresh-managed-clip-midi', 'raiz-garantizada', (Number(clip && clip.startBar) || 0) + b, paso) ?? Math.random()) * 10) - 5,
            });
          }
        }
        midiClip.notes = notasGarantizadas;
        midiClip.length = compasesGar * stepsPorCompasGar;
        if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "BassRootGuarantee", role: "bass" });
        return true;
      }
      if (isMelodicTrack && Array.isArray(midiClip.notes) && midiClip.notes.length > 0
          && !midiClip.__compositionTrace && !clip.__compositionTrace) {
        // UN PLACEHOLDER NO ES MATERIAL PRESERVADO (2026-09-06). Los clips nacen con una
        // nota suelta de marcador, y si todas las ramas declinan se sellaba como
        // "PreservedMidi" —material del usuario, respetable— cuando en realidad es una nota
        // huérfana. En los informes salía como `lead` con MIDI 60/60, repetición 0, sin
        // generador y al 100 % de notas fuera: un Do central fijo contra cualquier tonalidad.
        // Es el mismo bug que el bajo ya tenía resuelto (BASS_ROOT_GUARANTEE, "el bajo suena
        // una sola nota, 3 días") y que a las melódicas nadie les había arreglado.
        // Se corrige igual: la nota pasa a la raíz del acorde de su compás, plegada al
        // registro de la pista. Una nota humilde pero DENTRO de la armonía; vaciar el clip
        // sería la otra opción, pero en esta base el silencio se ha pagado caro más veces que
        // una nota discreta.
        const alturas = new Set(midiClip.notes.map((n) => Math.round(Number(n.pitch) || 0)));
        const esPlaceholder = midiClip.notes.length <= 2 && alturas.size === 1;
        if (esPlaceholder
            && Number.isFinite(Number(chordRootForClip))) {
          const registroPista = ventanaRegistroDeBanco(bancoEfectivoDePista(trackId)) || [48, 72];
          let raizMel = Math.round(Number(chordRootForClip));
          while (raizMel > registroPista[1]) raizMel -= 12;
          while (raizMel < registroPista[0]) raizMel += 12;
          for (const nota of midiClip.notes) nota.pitch = raizMel;
          midiClip.modifiedAt = Date.now();
          traceComposition({ generator: "PlaceholderAlAcorde", role: trackLower || "melodic" });
          return true;
        }
        traceComposition({ generator: "PreservedMidi", role: trackLower || "melodic" });
        return true;
      }
      return false;
    }
    // BASS: seguir el acorde de la POSICIÓN del clip (coherente con lead/rhythm → no
    // desafina) plegado a registro grave; el resto usa su nota base de track.
    let fallbackBaseNote = getTrackBaseNote(trackId);
    if (isBassTrack) {
      let bassRoot = chordRootForClip;
      while (bassRoot > 47) bassRoot -= 12;
      while (bassRoot < 24) bassRoot += 12;
      fallbackBaseNote = bassRoot;
    } else if (isMelodicTrack && Number.isFinite(Number(chordRootForClip))) {
      // EL ACOMPAÑAMIENTO TAMBIÉN SIGUE EL ACORDE (07-26). getTrackBaseNote devuelve una
      // CONSTANTE por pista — 48 para pad/strings, 60 para todo lo demás — así que por esta
      // ruta chords, keys, strings, pad y synth_stab tocaban un DO fijo pasara lo que pasara
      // en la armonía. Medido en los snapshots de QA: los chords de balkan son cuatro golpes
      // de C4 con la canción en fa; el pad de trance, un C2 clavado con la raíz en sol. No es
      // un acorde ni sigue nada: es el valor por defecto del poblador de patrones.
      //
      // El bajo (arriba) y la rítmica (generarRitmicaDesdePatron) ya se curaron de esto en su
      // día — el comentario de allí dice "cuando la progresión iba a IV/V/vi el rhythm seguía
      // en I → sonaba banda de locos". Es exactamente el mismo fallo, en la ruta hermana, que
      // se quedó sin curar.
      //
      // La raíz del acorde se pliega al REGISTRO que la pista ya tenía, para no mover un pad
      // grave al centro ni subir un lead: cambia la altura, no el papel de cada voz.
      const registroDePista = fallbackBaseNote;
      let raizEnRegistro = Math.round(Number(chordRootForClip));
      while (raizEnRegistro < registroDePista - 6) raizEnRegistro += 12;
      while (raizEnRegistro > registroDePista + 6) raizEnRegistro -= 12;
      fallbackBaseNote = Math.max(24, Math.min(96, raizEnRegistro));
    }
    // PROBADO Y DESCARTADO — repartir el acorde por compás también aquí (2026-08-09). Esta
    // ruta pliega la raíz del PRIMER compás, así que un clip de 4 compases toca el mismo
    // acorde los cuatro, y es donde caen las pistas sin generador propio (el pad de techno y
    // hardcore). Se probó a desplazar cada compás, tras poblar, por su diferencia con la raíz
    // base (plegada a ±6 para que fuera conducción de voces). EMPEORA: en hardcore, energía de
    // roce en semitonos 1,68→3,22 y 3,07→3,70; en tritonos 1,52→2,00 y 2,36→2,60 — las cuatro
    // comparaciones a peor. La razón es que un patrón genérico NO es una tríada: transportarlo
    // entero mueve la raíz donde toca y saca de la escala a todas las demás notas del patrón.
    // Misma clase que la quinta del power chord (ver segundaVozDelPowerChord). Para curar esto
    // de verdad habría que darle al pad de techno/hardcore un generador propio que construya
    // acordes, no reciclar el poblador de patrones.
    // EL SOLISTA NO SE RELLENA (2026-09-18, el usuario sobre house: "lo melódico más cuidado").
    // Aquí acaban los clips cuyo generador melódico no tuvo nada que decir, y este poblador no
    // compone: reparte por la rejilla del secuenciador notas del acorde. En un pad o un stab eso
    // pasa por acompañamiento, pero en el SOLISTA se oye como lo que es —una línea anónima— y es
    // justo la voz que el oyente sigue. Medido sobre 4 barridos del arnés: 159 clips de lead en
    // 21 géneros (hiphop 14 %, gypsyswing 13 %, breakbeat 12 %, techhouse y house 7 y 4 %).
    // Un solista que calla es una decisión musical; uno que rellena, ninguna — y el plan de capas
    // ya trabaja con la idea de que la entrada del lead SEA el evento.
    if (/(^|_)(lead|solo|melody)(_|$)/.test(String(trackLower || ''))) {
      escribirReposoIntencional(midiClip);
      traceComposition({ generator: "SinRelleno", role: "solista-calla" });
      return true;
    }
    if (window.PercusionDeGenero.rellenarConChapa(midiClip, { clip, pattern, trackId, trackLower, traceComposition })) return true;
    populateMidiClipFromPattern(midiClip, pattern, fallbackBaseNote);
    // La batería de patrón cubre el clip entero (relleno-de-patron.js): sin esto, un compás de cada dos sin percusión.
    if (!isBassTrack && window.RellenoDePatron) window.RellenoDePatron.rellenar(midiClip, clip, pattern, trackId);
    // EL PATRÓN DE SECUENCIADOR TAMBIÉN SIGUE EL ACORDE DE CADA COMPÁS (2026-09-03, dos
    // quienSono del usuario: la rhodes de `instrument` en fusión arpegiando Mi mayor —con
    // su Sol♯— mientras acordes y pad ya iban por Sol; y las teclas de ragga clavadas en
    // el acorde inicial). Este fallback escribía las alturas relativas al acorde de INICIO
    // del clip y las copiaba idénticas a todos los compases: era el único escritor
    // melódico que no seguía la progresión. Misma corrección que el bajo de banda del
    // 08-17: cada compás se desplaza a SU raíz. Knob: window.PATRON_SIGUE_ACORDE = false.
    if (!isBassTrack && isMelodicTrack && window.PATRON_SIGUE_ACORDE !== false
        && Array.isArray(midiClip.notes) && midiClip.notes.length
        && Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length > 1
        && Number.isFinite(Number(chordRootForClip))) {
      const pasosPorCompasPat = window.STEPS || 16;
      let desplazadas = 0;
      for (const nota of midiClip.notes) {
        const compasNota = Math.floor((Number(nota.startStep) || 0) / pasosPorCompasPat);
        const raizCompas = Number(chordRootPerBarForClip[Math.min(compasNota, chordRootPerBarForClip.length - 1)]);
        if (!Number.isFinite(raizCompas)) continue;
        // Delta plegado a ±6 st: seguir el acorde, no saltar de octava con él.
        let delta = raizCompas - Number(chordRootForClip);
        while (delta > 6) delta -= 12;
        while (delta < -6) delta += 12;
        if (delta === 0) continue;
        nota.pitch = Math.max(24, Math.min(96, Math.round(Number(nota.pitch) + delta)));
        desplazadas += 1;
      }
      if (desplazadas) midiClip.modifiedAt = Date.now();
    }
    // Sección de metales O DE CUERDA sin semilla: figuras, no un patrón con una nota en
    // cada paso (que es la "banda del Titanic": todos tocando en todos los pulsos).
    if (!isBassTrack && Array.isArray(midiClip.notes) && figuraDeSeccionPara(trackLower, clip.startBar)) {
      const pasosPorCompasFig = window.STEPS || 16;
      const compasBaseFig = Math.round(Number(clip.startBar) || 0);
      midiClip.notes = midiClip.notes.filter((nota) => {
        const inicio = Math.round(Number(nota.startStep) || 0);
        const figura = figuraDeSeccionPara(trackLower, compasBaseFig + Math.floor(inicio / pasosPorCompasFig));
        const pasoEnCompas = inicio % pasosPorCompasFig;
        if (!figura || !figura.includes(pasoEnCompas)) return false;
        nota.durationSteps = duracionDeGolpeDeFigura(figura, pasoEnCompas, pasosPorCompasFig, topeDeGolpePara(trackLower));
        return true;
      });
    }
    // DINÁMICA DEL BAJO DE FALLBACK (2026-07-26). populateMidiClipFromPattern saca la velocity
    // de la rejilla del secuenciador: un patrón on/off SIN dinámica normaliza a 1.0 → 127 en
    // TODAS las notas. Y 127 no es solo "sin matiz": la velocity ELIGE la capa del sampler, así
    // que condena al bajo a su capa ff en cada golpe (el "atrona" de siempre). El bajo queda
    // fuera de applyDeterministicClipVariation y del arco de frase (a propósito: sumárselos lo
    // volvía alto y violento), así que era la ÚNICA voz del fallback sin nada que le diera vida.
    // Solo intervenimos si el patrón venía PLANO — si traía dinámica real, se respeta.
    if (isBassTrack && Array.isArray(midiClip.notes) && midiClip.notes.length > 1) {
      const velocidades = new Set(midiClip.notes.map((nota) => Math.round(Number(nota.velocity) || 0)));
      if (velocidades.size === 1) {
        // Mismo criterio que BassRootGuarantee unas líneas más abajo (88 con jitter leve):
        // nivel musical, acento en el primer tiempo del compás y jitter para que no suene clavado.
        for (const nota of midiClip.notes) {
          const enDownbeat = (Math.round(Number(nota.startStep) || 0) % (window.STEPS || 16)) === 0;
          const acento = enDownbeat ? 8 : 0;
          nota.velocity = Math.max(1, Math.min(127, 88 + acento + Math.floor((window.Semillas?.tiradaPorClave('refresh-managed-clip-midi', 'bajo-plano', (Number(clip && clip.startBar) || 0), Number(nota.startStep) || 0) ?? Math.random()) * 10) - 5));
        }
      }
    }
    if (!isBassTrack) applyDeterministicClipVariation(midiClip, clip, trackId, "pattern");
    // Arco de frase+macro compartido (dramaturgia F3): el fallback de patrón (stabs/
    // pads/lead sin generador dedicado) sigue la misma curva que el resto de voces.
    // El BASS del fallback queda fuera (como siempre estuvo): sumarle el arco lo
    // volvía "alto y violento" — su nivel lo gobierna la mezcla por rol.
    if (!isBassTrack && typeof window.applySharedPhraseArcToClipNotes === "function") {
      midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: window.STEPS || 16,
        role: "accomp" });
    }
    normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "PatternFallback", role: isBassTrack ? "bass" : "pattern" });
    return true;
  }










  window.__aplicarFinalDeBanda = aplicarFinalDeBanda;

  window.__aplicarStutterPreDrop = aplicarStutterPreDrop;





  // GENEROS_CON_RESPIRACION_ORQUESTAL vive en src/autodj/acabado-fraseo-y-dinamica.js (2026-09-14).
  // GENEROS_CON_COLCHON_QUE_RESPIRA vive en src/autodj/acabado-fraseo-y-dinamica.js (2026-09-14).








  // RE-PLIEGUE AL CAMBIAR DE BANCO (2026-08-25). El residuo del censo de estirados
  // ("pocas notas, MUY estiradas, de vez en cuando") tiene una causa única: el sorteo
  // cambia el instrumento del canal y las notas YA ESCRITAS se quedan en el registro del
  // banco viejo — `assignInstrumentToTrack` actualiza el canal, los clips y el caché de
  // render, pero nadie re-pliega las alturas. Esto NO regenera la música (eso rompería la
  // continuidad de la frase): solo pliega OCTAVAS a la ventana del banco nuevo, que es
  // exactamente lo que evita el pitch-shift audible conservando la línea.
  window.replegarClipsDePistaAlBanco = function (trackId) {
    if (!trackId || typeof window.getClipsForTrack !== "function") return 0;
    const pista = String(trackId).toLowerCase();
    if (/kick|snare|hihat|clap|perc|drum|tom|crash|ride/.test(pista)) return 0;
    const banco = bancoEfectivoDePista(trackId);
    if (!banco || !Object.prototype.hasOwnProperty.call(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}, banco)) return 0;
    let plegados = 0;
    try {
      for (const clipDePista of (window.getClipsForTrack(trackId) || [])) {
        // Lo que escribió el oyente es suyo y el tema del club ya eligió su octava: los mismos dos respetos
        // que el barrido del atril. Sin ellos, cambiar de instrumento movía de octava un clip editado a mano.
        if (!clipDePista || !window.esClipReescribiblePorElMotor(clipDePista)) continue;
        const midiDePista = (clipDePista.midiClipId && typeof getMidiClip === "function")
          ? getMidiClip(clipDePista.midiClipId) : null;
        if (!midiDePista || !Array.isArray(midiDePista.notes) || !midiDePista.notes.length || midiDePista.__temaDelClub) continue;
        const antesDePlegar = midiDePista.notes.map((n) => n.pitch).join(",");
        aplicarPliegueRegistroLead(midiDePista, {
          trackInstrumentBankForFold: banco, trackIdParaRegistro: trackId,
        });
        if (midiDePista.notes.map((n) => n.pitch).join(",") !== antesDePlegar) {
          midiDePista.modifiedAt = Date.now();
          plegados += 1;
        }
      }
    } catch (_e) { window.RedDeFallos?.avisar(_e, "nunca romper una asignación de instrumento"); }
    return plegados;
  };








  window.refreshAutoDjManagedClipMidi = function (clip) {
    // TREGUA DEL REDOBLE EN EL PUNTO ÚNICO (2026-08-11). El lead se re-refresca ~80
    // veces/minuto desde varias fuentes, y cada una borraba el redoble pre-drop que el
    // JIT acababa de escribir (la tregua en un solo barrido no bastó: escrito 8 veces,
    // sonando 0). Aquí pasan TODOS los escritores: mientras el pre-drop inminente caiga
    // dentro de este clip de lead, el clip queda CONGELADO tal cual está — son 1-2
    // compases; pasado el drop, la frescura recupera el mando.
    // TREGUA DEL FINAL DE BANDA: mientras el último compás de la canción caiga dentro de
    // este clip, nadie lo reescribe (el acorde congelado debe sobrevivir a la frescura,
    // la misma carrera que perdió tres veces el redoble pre-drop).
    if (clip
        && typeof window.isBandGenre === "function" && window.isBandGenre(state.autoComposerGenre)) {
      // (gate de género 2026-08-12: si el usuario salta de banda a electrónico con la
      // tregua armada, el flag quedaba vivo y congelaba clips del género NUEVO que
      // cayeran en ese compás absoluto — el bloque de banda ya no corría para limpiarlo.)
      const compasFinal = Number(window.__compasFinalDeCancion);
      if (Number.isFinite(compasFinal) && compasFinal >= 0
          && /^(bass|guitar_rhythm|guitar_lead|keys|chords|strings|brass|instrument|lead|melody)$/.test(String(clip.trackId || "").toLowerCase())) {
        const cStartF = Number(clip.startBar) || 0;
        const cLenF = Math.max(1, Math.round(Number(clip.durationBars) || 1));
        if (compasFinal >= cStartF && compasFinal < cStartF + cLenF) return true;
      }
    }
    if (clip
        && /^(lead|melody)$/.test(String(clip.trackId || "").toLowerCase())
        && typeof window.isElectronicGenre === "function"
        && window.isElectronicGenre(state.autoComposerGenre)) {
      const preDropInm = Number(window.__compasPreDropInminente);
      if (Number.isFinite(preDropInm) && preDropInm >= 0) {
        const cStart = Number(clip.startBar) || 0;
        const cLen = Math.max(1, Math.round(Number(clip.durationBars) || 1));
        if (preDropInm >= cStart && preDropInm < cStart + cLen) {
          return true;   // el clip ya tiene contenido (y quizá el redoble): no tocar
        }
      }
    }
    // NO SE COMPONE LO QUE NO PUEDE SONAR, EN EL PUNTO ÚNICO (2026-09-17, censo de fallos
    // silenciosos). La comprobación de `nuncaSuena` vivía dentro de UNA rama del escritor y las
    // rutas que retornan antes se la saltaban: rock/punk/metal/grunge escribían 60-70 compases de
    // synth_pad (PadDeBanda), country su pad (ClipNotes:rhythm), indian sus strings
    // (SecondaryDoublesLead) — todo con el fader a 0 los 96 compases. Aquí pasan todos.
    // Clip vacío con traza; el volumen lo sigue gobernando su sumidero.
    if (clip && !isAudioArrangementClip(clip)
        && window.esClipReescribiblePorElMotor(clip)) {
      const pistaDelClip = String(clip.trackId || "").toLowerCase();
      const generoActual = String(state.autoComposerGenre || "").toLowerCase();
      let quienLaCalla = null;
      try {
        // El colchón vale para todos: su política se aplica en el sumidero común. El director NO en
        // general (probado y retirado el mismo día): su partitura dice "descansa" en todas las escenas
        // para pistas que SÍ suenan porque su volumen lo pone otra autoridad (gypsyswing, salsa).
        if (window.ColchonPorExcepcion?.nuncaSuena?.(pistaDelClip, generoActual)) quienLaCalla = "ColchonPorExcepcion";
        // FUSIÓN, y solo fusión: ahí el director SÍ aplica el volumen (espía: el cero sale de su rama en
        // run-bar) y su presupuesto de voces calla keys/chords/pad/instrument en toda la canción máquina.
        else if (generoActual === "fusion" && window.DirectorMusical?.descansaSiempre?.(generoActual, pistaDelClip)) {
          quienLaCalla = "DirectorMusical";
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'no componer lo mudo'); }
      const midiDelClip = quienLaCalla && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (midiDelClip) {
        midiDelClip.notes = [];
        midiDelClip.modifiedAt = Date.now();
        if (typeof window.AutoDJCompositionTrace?.writeTrace === "function") {
          window.AutoDJCompositionTrace.writeTrace(clip, midiDelClip, {
            source: "refresh-managed-clip-midi", genre: state.autoComposerGenre,
            generator: quienLaCalla, role: "mudo-por-politica",
          });
        }
        return true;
      }
    }
    // Las marcas de la heterofonía valen para ESTA escritura: si hoy otra ruta escribe el clip,
    // el final de la cadena no debe restaurar una tonada de la vez anterior.
    const midiAntesDeEscribir = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (midiAntesDeEscribir) { delete midiAntesDeEscribir.__heterofonia; delete midiAntesDeEscribir.__notasDeLaHeterofonia; delete midiAntesDeEscribir.__notasDelRiffDeBanda; }
    const resultado = refreshAutoDjManagedClipMidi(clip);
    // El fraseo, a la salida: aquí pasan TODAS las rutas de escritura, incluidas las que
    // retornan antes de los pases finales (ver aplicarFraseoAlSalir, arriba).
    if (resultado) aplicarFraseoAlSalir(clip);
    if (resultado) { try { aplicarAnticiposDeFrase(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarAnticiposDeFrase'); } }
    // La última nota antes de un silencio se SOSTIENE (ver acabado-fraseo-y-dinamica): el catálogo
    // tenía géneros con el 96 % de notas de dos pasos — la ametralladora que el usuario imitó.
    if (resultado) { try { sostenerFinalesDeFrase(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'sostenerFinalesDeFrase'); } }
    // El acento del compás: apoyar el 1 (y el backbeat en la banda) donde la pista viene plana.
    if (resultado) { try { aplicarAcentoMetrico(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarAcentoMetrico'); } }
    if (resultado) { try { aplicarLlamadaRespuestaInvitado(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarLlamadaRespuestaInvitado'); } }
    if (resultado && clip) {
      // Antes de los post-procesos de registro/dinámica: el tema entra como material, y
      // desde aquí lo pulen los mismos filtros que a cualquier otra nota.
      try { aplicarTemaEnPortadora(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarTemaEnPortadora'); }
    }
    if (resultado && clip) {
      try { plegarRegistroDeCapasAgudas(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'plegarRegistroDeCapasAgudas'); }
    }
    if (resultado && clip) {
      try { aplicarStutterPreDrop(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarStutterPreDrop'); }
    }
    if (resultado && clip) {
      try { rellenarClipHastaSuDuracion(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'rellenarClipHastaSuDuracion'); }
    }
    if (resultado && clip) {
      try { recortarSolapesDeVozUnica(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'recortarSolapesDeVozUnica'); }
    }
    if (resultado && clip) {
      try { suavizarDinamicaDeFrase(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'suavizarDinamicaDeFrase'); }
    }
    if (resultado && clip) {
      try { aplicarAireDeFinDeFrase(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarAireDeFinDeFrase'); }
    }
    // EL PERÍODO DEL SOLISTA (2026-09-08): A · A' · B · reposo por compás musical, con el motivo
    // memorizado por canción. Sustituye en la práctica al gancho (que sigue opt-in). Ver
    // src/autodj/periodo-del-solista.js. Knob: PERIODO_DEL_SOLISTA=false.
    // COLCHÓN RÍTMICO (2026-09-08): donde la política deja sonar al pad en build/clímax, lo
    // ritmiza (gate de trance, acordes bombeados del house, stabs urbanos). Ver colchon-por-excepcion.js.
    if (resultado && clip && window.ColchonPorExcepcion) {
      try { window.ColchonPorExcepcion.ritmizarClip(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'ColchonPorExcepcion.ritmizarClip'); }
    }
    // FUERTE = ACORDE (2026-09-08, tanda 1d): acompañamiento y bajo, nota del acorde real en los
    // tiempos fuertes y de la escala en los débiles. Va ANTES del período (que ya escribe en el acorde).
    if (resultado && clip && window.FuerteEsAcorde) {
      try { window.FuerteEsAcorde.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FuerteEsAcorde.aplicar'); }
    }
    // IDIOMAS CRUZADOS (2026-09-09, horizonte 2 del informe): una canción de cada cuatro, en el
    // clímax, la voz principal toma prestada la técnica de otro idioma (el enclosure manouche en
    // un lead de club, el meend en un hook urbano, el roll celta en una guitarra de banda). Va
    // DESPUÉS del período y del tema: adorna lo ya compuesto, no lo sustituye.
    if (resultado && clip && window.IdiomasCruzados) {
      try { window.IdiomasCruzados.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'IdiomasCruzados.aplicar'); }
    }
    if (resultado && clip && window.PeriodoDelSolista) {
      try { window.PeriodoDelSolista.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'PeriodoDelSolista.aplicar'); }
      try { window.PeriodoDelSolista.aplicarAcompanamiento(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'PeriodoDelSolista.aplicarAcompanamiento'); }
    }
    if (resultado && clip) {
      try { aplicarCadenciaDePeriodo(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarCadenciaDePeriodo'); }
    }
    if (resultado && clip) {
      try { aplicarDinamicaDeSeccion(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarDinamicaDeSeccion'); }
    }
    // EL SOLISTA NO SE QUEDA EN LA NOTA QUE MUERDE, Y SE MIRA AL FINAL (2026-10-17, ronda nocturna): la regla
    // del solista de FuerteEsAcorde corría arriba, ANTES del período, y el período reescribe la voz — el censo
    // midió 233 notas tenidas del solista a un semitono de la nota del acorde que la regla nunca llegó a ver.
    // Aquí ya está todo escrito (período, cadencia, dinámica). Knob: SOLISTA_SIN_AVOID = false.
    if (resultado && clip && window.FuerteEsAcorde && typeof window.FuerteEsAcorde.aplicarSolista === 'function') {
      try { window.FuerteEsAcorde.aplicarSolista(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FuerteEsAcorde.aplicarSolista'); }
    }
    // Los dos knobs son independientes: apagar la respiración de la ORQUESTA no debe
    // apagar de paso la del colchón electrónico (y al revés). La función decide cuál
    // aplica según el género.
    // ANTES de la respiración: primero se unen los reataques del colchón (el pad sostiene)
    // y después la respiración le abre la coma al final del periodo. Al revés, la fusión se
    // comería el silencio que la respiración acaba de escribir.
    // La guitarra se aparta del arp ANTES de cualquier otro retoque: mueve ataques, y
    // el resto de capas (dinámica, respiración) deben ver ya las posiciones definitivas.
    // Lo primero de los pases de cierre: si hay unísonos exactos, que las capas de abajo
    // (sostener, respiración, dinámica) no trabajen sobre notas fantasma.
    if (resultado && clip) {
      try { quitarUnisonosExactos(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'quitarUnisonosExactos'); }
    }
    if (resultado && clip) {
      try { alternarRitmicaConElArp(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'alternarRitmicaConElArp'); }
    }
    // …NI EL SOSTÉN DEL PAD (2026-09-24, espiado en trance: gate16 6 → 44 notas, y la rejilla seguía
    // tenida). Esta pasada funde golpes pegados de la misma nota en una tenida, y el gate de trance
    // son semicorcheas separadas por una semicorchea: "encadenadas" para ella. El trance gate que la
    // política pide en build/peak/final no sonaba desde que se escribió. El swell sigue pasando.
    const colchonRitmizadoAntesDelSosten = clip
      && /^ColchonRitmico:(?!swell)/.test(String((clip.__compositionTrace || {}).generator || ""));
    if (resultado && clip && window.PAD_SOSTENIDO !== false
        && !(colchonRitmizadoAntesDelSosten)) {
      try { sostenerElPadEnVezDeReatacar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'sostenerElPadEnVezDeReatacar'); }
    }
    // La suspensión va DESPUÉS del sostén, y el orden importa: el sostén funde notas
    // consecutivas del mismo pitch, y la 4ª→3ª son dos pitches distintos seguidos — si
    // corriera antes, el sostén no las tocaría, pero la 3ª retrasada sí podría fundirse con
    // la nota del compás siguiente y perder su ataque, que es justo el gesto.
    if (resultado && clip && window.SUSPENSION_4_3 !== false) {
      try { resolverLaSuspensionDelClip(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'resolverLaSuspensionDelClip'); }
    }
    // Y la voz de arriba del comping quieto se mueve a su vecina (voz-de-arriba-que-canta.js): después de la suspensión,
    // que se queda con su compás.
    if (resultado && clip && window.VozDeArribaQueCanta) {
      try { window.VozDeArribaQueCanta.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'VozDeArribaQueCanta.aplicar'); }
    }
    if (resultado && clip) {
      try { aplicarRespiracionOrquestal(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarRespiracionOrquestal'); }
    }
    // RASGUEO POR BANCO (plucked-string-expression.js, 2026-08-22): si la pista suena con una
    // guitarra, sus acordes se barren cuerda a cuerda. Aquí, donde pasan TODOS los escritores
    // (rítmica genérica, comping de jazz, batida, skank…). Fuera flamenco y manouche, que
    // ya barren con su propio perfil, y el lead: un solista no rasguea.
    // (El REPARTO DE REGISTROS por rol se retiró el 2026-12-18: cedía siempre ante el atril. Ver acabado-saneo-y-registro.js.)
    // DIGITABILIDAD (guitar-fretboard.js, 2026-08-22): antes del rasgueo, cada golpe de acorde
    // de una guitarra tiene que caber en seis cuerdas y cuatro trastes. Mismo punto único.
    if (resultado && clip && window.GUITAR_FRETBOARD !== false) {
      try { digitarSiEsGuitarra(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'digitarSiEsGuitarra'); }
    }
    if (resultado && clip) {
      try { barrerCuerdasSiEsGuitarra(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'barrerCuerdasSiEsGuitarra'); }
    }
    // BENDS Y SLIDES (guitar-bends.js, 2026-08-22): el solista de guitarra LLEGA a la nota
    // (bend de la 4ª a la 5ª en blues, slide de entrada en country/soul). Mismo punto único.
    if (resultado && clip && window.GUITAR_BENDS !== false) {
      try { doblarCuerdasSiEsSolistaDeGuitarra(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'doblarCuerdasSiEsSolistaDeGuitarra'); }
    }
    // ECO DEL TOASTING en el punto único (2026-08-14): el primer cableado iba en la
    // cadena del lead simbólico y el lead REAL de raggamuffin sale por `melody`
    // (MelodyNgramSampler) — la lección de siempre: los post-pases van AQUÍ, donde
    // pasan TODOS los escritores. Medido: 0 ecos por la ruta vieja.
    if (resultado && clip && /^(lead|melody)$/.test(String(clip.trackId || "").toLowerCase())) {
      try {
        const midiClipEco = window.midiClips && window.midiClips[clip.midiClipId];
        if (midiClipEco) {
          aplicarEcoDeToasting(midiClipEco, {
            clip, trackId: clip.trackId,
            genreForLead: String(window.state?.autoComposerGenre || "").toLowerCase(),
          });
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "nunca rompe la generación"); }
    }
    if (resultado && clip) {
      try {
        sanearRoceIngravidez(clip);
        // BIDIRECCIONAL (2026-08-14): el saneo corre al escribir el MELÓDICO, pero si
        // la TENIDA (strings/pad/chords) se escribe después, nadie re-sanea — el orden
        // de escritura decidía si el roce vivía (medido: 24% en una canción, 7% en
        // otra, mismo motor). Al escribir una capa, se re-sanean los melódicos de su
        // mismo tramo (el melódico cede siempre; la capa nunca se mueve).
        if (/^(strings|pad|chords)$/.test(String(clip.trackId || "").toLowerCase())
            && String(window.state?.autoComposerGenre || "").toLowerCase() === "ingravidez"
            && typeof window.getClipsForTrack === "function") {
          const barCapa = Math.round(Number(clip.startBar) || 0);
          for (const pistaMel of ["lead", "instrument"]) {
            const clipMel = (window.getClipsForTrack(pistaMel) || [])
              .find((c) => Math.round(Number(c.startBar) || 0) === barCapa);
            if (clipMel) sanearRoceIngravidez(clipMel);
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "nunca rompe la generación"); }
    }
    // EL PASO DEL SOLISTA (paso-del-solista.js, 2026-09-09): el 76 % de las notas del
    // solista son nota del acorde y el 48 % de sus intervalos son saltos — armónicamente
    // impecable y por eso arpegiado. Aquí se talla la nota de paso que convierte el salto en
    // camino. ANTES del cierre de frase a propósito: primero la línea queda con sus notas
    // definitivas, y luego se cierra la frase mirando ESAS duraciones.
    if (resultado && clip) {
      try { window.LeadConModelo.adaptarLaVozDelAlmaEnElPuntoUnico(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'adaptarLaVozDelAlmaEnElPuntoUnico'); }
      try { window.FalsetaDelTechno?.asentarEnElPuntoUnico(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FalsetaDelTechno.asentarEnElPuntoUnico'); }
    }
    if (resultado && clip && window.PasoDelSolista) {
      try { window.PasoDelSolista.caminarSiEsSolista(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'PasoDelSolista.caminarSiEsSolista'); }
    }
    // EL CIERRE DE FRASE (cierre-de-frase.js, 2026-09-09): la última nota de cada frase del
    // solista recupera su valor en vez de cortarse (25 % de cierres cortos medidos, y era
    // 0 % en agosto). Antes que el sitio del solista a propósito: primero la melodía queda
    // con sus duraciones definitivas, y luego el acompañamiento se aparta de ESAS.
    if (resultado && clip && window.CierreDeFrase) {
      try { window.CierreDeFrase.cerrarSiEsSolista(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'CierreDeFrase.cerrarSiEsSolista'); }
    }
    // EL SITIO DEL SOLISTA (sitio-del-solista.js, 2026-09-09): el acompañamiento no ataca
    // encima de la melodía. Medido en eval:frases sobre los 63 géneros: 45 % de mediana de
    // onsets pisados, synthwave y goa al 100 %. Va aquí, en el punto único, y es
    // bidireccional (el orden de escritura entre lead y capa no está garantizado), igual
    // que el saneo de roce de ingravidez de más arriba. Knob: SITIO_DEL_SOLISTA = false.
    if (resultado && clip && window.SitioDelSolista) {
      try { window.SitioDelSolista.hacerSitio(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'SitioDelSolista.hacerSitio'); }
    }
    // CONTORNO EMOCIONAL EN EL PUNTO ÚNICO (2026-08-12). Estaba cableado en 3 rutas de
    // lead, pero medido en vivo (jazz, 40 s): la pista `lead` salía por OTRA ruta y se
    // quedaba sin el pase — solo guitar_lead lo recibía. Perseguir ruta por ruta es el
    // juego perdido de siempre: aquí pasan TODOS los escritores. Re-aplicarlo sobre una
    // línea ya conforme es un no-op (pliega octavas solo cuando el intervalo se sale de
    // la ventana), así que no importa que una ruta ya lo haya hecho. Sella el clip
    // (__emotionShaped) para que eval:artistica mida cobertura de verdad.
    const clipSelladoPorTema = !!(window.midiClips && clip && clip.midiClipId && window.midiClips[clip.midiClipId]
      && window.midiClips[clip.midiClipId].__songThemeProtegido);
    if (resultado && clip && !clipSelladoPorTema && window.EMOTION_CONTOUR_SHAPING !== false
        && /^(lead|melody|instrument|guitar_lead)$/.test(String(clip.trackId || "").toLowerCase())
        && typeof window.applyEmotionContourToClipNotes === "function") {
      try {
        const midiClipEmo = window.midiClips && window.midiClips[clip.midiClipId];
        // La tonada real celta queda fuera de contorno y aspereza (11-16): sus octavas y sus grados son la
        // tonada; el pliegue la partía y la aspereza le metía cromatismos (B→A pasaba a A#→A).
        if (midiClipEmo && Array.isArray(midiClipEmo.notes) && midiClipEmo.notes.length
            && !window.CeltaDeClip?.esTonadaIntacta(midiClipEmo)) {
          midiClipEmo.notes = window.applyEmotionContourToClipNotes(midiClipEmo.notes);
          midiClipEmo.__emotionShaped = true;
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "la emoción es un plus: nunca debe tumbar la voz"); }
    }
    // ASPEREZA EMOCIONAL (emotion-roughness.js): la disonancia declarada por fin
    // escribe cromatismo en la línea (aproximaciones cromáticas dosificadas). Va en
    // esta misma puerta y no en cada ruta: por aquí pasan todos los escritores, y la
    // capa es idempotente (sorteo por hash determinista; una aproximación convertida
    // deja de ser candidata), así que re-aplicarla es un no-op como el contorno.
    if (resultado && clip && !clipSelladoPorTema && window.EMOTION_ROUGHNESS_SHAPING !== false
        && /^(lead|melody|instrument|guitar_lead)$/.test(String(clip.trackId || "").toLowerCase())
        && typeof window.applyEmotionRoughnessToClipNotes === "function") {
      try {
        const midiClipRoce = window.midiClips && window.midiClips[clip.midiClipId];
        if (midiClipRoce && Array.isArray(midiClipRoce.notes) && midiClipRoce.notes.length
            && !window.CeltaDeClip?.esTonadaIntacta(midiClipRoce)) {
          midiClipRoce.notes = window.applyEmotionRoughnessToClipNotes(midiClipRoce.notes);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "la emoción es un plus: nunca debe tumbar la voz"); }
    }
    // EL RIFF AVISA A SUS DEPENDIENTES (2026-09-01). keys (acorde por puntuación +
    // esquiva) e instrument (doble de la punta) derivan su contenido LEYENDO el clip de
    // guitar_rhythm — pero se regeneran en momentos distintos, así que leían un riff
    // RANCIO (medido: el roce instrument×keys resistía en 10-17 % tras dos vueltas de
    // filtro porque la esquiva se calculaba contra el riff anterior; mismo mal que el
    // "órgano un acorde atrás" de la banda). Al reescribirse el riff, refresca aquí a
    // los dos dependientes de sus compases: leen SIEMPRE el riff recién escrito. La
    // bandera corta cualquier reentrada (los dependientes no disparan nada al refrescarse,
    // pero mejor cinturón y tirantes).
    if (resultado && clip
        && !window.__refrescandoDependientesDelRiff
        && String(clip.trackId || '').toLowerCase() === 'guitar_rhythm'
        && /^(rock|metal|punk|grunge|hardrock|funkrock)$/.test(String(window.state?.autoComposerGenre || '').toLowerCase())
        && typeof window.getActiveArrangementClipForTrack === 'function') {
      window.__refrescandoDependientesDelRiff = true;
      try {
        const compasDelRiff = Math.max(0, Math.round(Number(clip.startBar) || 0));
        for (const pistaDependiente of ['keys', 'instrument']) {
          const clipDependiente = window.getActiveArrangementClipForTrack(pistaDependiente, compasDelRiff * (window.STEPS || 16));
          if (clipDependiente && typeof window.esClipReescribiblePorElMotor === 'function'
              && window.esClipReescribiblePorElMotor(clipDependiente)) {
            try { window.refreshAutoDjManagedClipMidi(clipDependiente); } catch (e) { window.RedDeFallos?.avisar(e, 'refreshAutoDjManagedClipMidi'); }
          }
        }
      } finally { window.__refrescandoDependientesDelRiff = false; }
    }
    // EL COLCHÓN RITMIZADO YA TRAE SU ARTICULACIÓN (2026-09-24, espiado en el chop del bluegrass:
    // 12 notas → 6). El papel `colchon` del director topa a 3 NOTAS por compás, pensado para el
    // acorde tenido; un colchón que ColchonPorExcepcion ya pasó a golpes (acordes bombeados, stabs,
    // chop) son varios golpes × 3-4 notas, y el tope lo desarmaba y alargaba lo que quedaba: la
    // ritmización se deshacía en silencio (house 2,5 → 1,5 golpes de pad por compás, trap 3,1 → 2,0).
    // El swell (acorde tenido) sigue pasando.
    const colchonYaRitmizado = clip
      && /^ColchonRitmico:(?!swell)/.test(String((clip.__compositionTrace || {}).generator || ""));
    if (resultado && clip && !colchonYaRitmizado) {
      try { aplicarDirectorDeFrasePorPapel(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarDirectorDeFrasePorPapel'); }
    }
    if (resultado && clip && window.EnsembleListening) {
      try { window.EnsembleListening.aplicarEscucha(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarEscucha'); }
    }
    if (resultado && clip) {
      try { sanearAcordeonBalkanFinal(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'sanearAcordeonBalkanFinal'); }
    }
    if (resultado && clip) {
      try { sanearVozBalkanMonofonica(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'sanearVozBalkanMonofonica'); }
    }
    // MOTIVO EN LOS GÉNEROS SIN "LEAD" (2026-07-30). El motor de tema (song-theme.js) solo
    // observa e inyecta desde la rama `isLeadForModel`, cuyo gate es el NOMBRE de la pista:
    // /(lead|solo|melody)/. En la electrónica y la atmósfera la voz principal se llama
    // synth_stab, arp o keys, así que el motor NUNCA las veía y esos géneros salían
    // "SIN-MOTIVO" en eval:dramaturgia (medido: de los 16 sin motivo, DIEZ eran por esto).
    //
    // Ensanchar `isLeadForModel` sería el arreglo equivocado: rutearía el stab de techno por
    // el compositor melódico y le cambiaría el carácter. Lo que se ensancha es SOLO la
    // mirada del motor de tema, sobre el clip ya escrito por su propio generador.
    //
    // Y NO se aplica a todos los que faltan, porque no en todos es un defecto: hardtechno,
    // gabber, hardcore, industrial y minimal viven del machaque hipnótico y sus propios
    // blueprints dicen que una melodía protagonista "les quita seriedad" — ahí la ausencia de
    // motivo es la identidad, igual que section-layer-plan los deja fuera a propósito. La
    // tabla es declarativa para que la decisión sea revisable, no un regex que arrastre a
    // quien no toca.
    if (resultado && clip
        && typeof window.observeSongThemeLeadClip === "function") {
      try {
        const generoMotivo = String(window.state?.autoComposerGenre || '').toLowerCase();
        const vozDeMotivo = VOZ_DE_MOTIVO_POR_GENERO[generoMotivo];
        const pistaDelClip = String(clip.trackId || '').toLowerCase();
        if (vozDeMotivo && vozDeMotivo === pistaDelClip) {
          const midiClipMotivo = window.midiClips && window.midiClips[clip.midiClipId];
          const yaEsReprise = /ThemeReprise/.test(String(midiClipMotivo?.__compositionTrace?.generator || ''));
          if (midiClipMotivo && Array.isArray(midiClipMotivo.notes) && midiClipMotivo.notes.length && !yaEsReprise) {
            const metaMotivo = {
              startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
              durationBars: Math.max(1, Math.round(Number(clip.durationBars) || 1)),
            };
            window.observeSongThemeLeadClip(midiClipMotivo.notes, metaMotivo);
            if (typeof window.applySongThemeAudible === "function"
                && window.applySongThemeAudible(midiClipMotivo, metaMotivo)) {
              if (typeof normalizeMidiClipNotePositionsInClip === "function") {
                normalizeMidiClipNotePositionsInClip(midiClipMotivo);
              }
              midiClipMotivo.modifiedAt = Date.now();
            }
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "el motivo nunca rompe la generación"); }
    }
    // ESCENAS A/B: en los hipnóticos el arp y el stab se turnan por bloques de 8 (escenas-ab.js, knob ESCENAS_AB).
    if (resultado && clip && window.EscenasAB) window.EscenasAB.aplicar(clip);
    // ── TEMA SIN TRACK `lead` (2026-09-01): el mapa estático que vivía aquí se retiró —
    // la portadora la decide SOLO aplicarTemaEnPortadora (más arriba, en este mismo punto
    // de salida; buscar PRELACION_PORTADORA). Con los dos mecanismos vivos,
    // gabber/industrial/acid capturaban e inyectaban DOS veces sobre el mismo clip, y en
    // techno cada uno elegía pista distinta (chords vs bass_synth): dos temas compitiendo.
    // ── LECTOR GARANTIZADO DEL ATRIL (2026-08-25) ────────────────────────────────────
    // REGISTRO_POR_GENERO_Y_ATRIL reparte las voces por octavas (la cura medida del
    // "medios-amontonados" de bossanova), pero su ÚNICO lector era
    // aplicarPliegueRegistroLead… al que los generadores de colchón y comping NO llaman
    // (verificado: generarPadTrance y las rutas de acordes, cero llamadas). Es decir:
    // poblar la tabla para un género de pads no habría hecho NADA — el patrón "intención
    // declarada sin lector" otra vez. Aquí, en el punto único de salida, cualquier pista
    // con entrada de atril recibe el reparto, venga del generador que venga. El gate es
    // estrecho por definición (solo actúa donde la tabla tiene entrada) y la propia
    // función cruza el atril con la ventana del BANCO, que sigue mandando sobre lo que
    // existe. Knob: window.SEPARAR_REGISTROS_POR_ATRIL = false (el mismo de la tabla).
    // Y EL ATRIL SE APLICA AUNQUE EL CLIP NO SE HAYA REGENERADO (2026-08-31). Estaba tras
    // `resultado`, como los otros nueve pases: si la regeneración devolvía falsy —el clip ya
    // existía— la voz no recibía su ventana NUNCA. Se probó a sacarlo solo, y EMPEORÓ: el
    // lead se iba al grave. La causa era la otra mitad del problema (el plan de frase escribía
    // el lead en el registro del hint, no en el del atril), así que el pliegue peleaba contra
    // el generador. Con las dos tablas ya alineadas —el plan prefiere el atril— este pase
    // corrige a las voces que heredan el registro del plan sin ser el lead (el `organ` de
    // classical acababa en 69-72 con ventana 40-55).
    //   Es seguro porque el pliegue por octavas es IDEMPOTENTE, y se mantiene el requisito de
    // que el material sea DEL MOTOR: un clip que el usuario tocó a mano no se mueve de octava.
    try {
      const clipEsDelMotor = !clip || !window.ClipOwnership
        || typeof window.ClipOwnership.esClipDelMotor !== "function"
        || window.ClipOwnership.esClipDelMotor(clip);
      if (window.SEPARAR_REGISTROS_POR_ATRIL !== false && clip && clipEsDelMotor) {
        const pistaAtril = String(clip.trackId || "").toLowerCase();
        const generoAtril = String(state.autoComposerGenre || "").toLowerCase();
        const ventanaAtril = (REGISTRO_POR_GENERO_Y_ATRIL[generoAtril] || {})[pistaAtril];
        // RED DE REGISTRO UNIVERSAL (2026-08-25): además del atril, CUALQUIER pista
        // melódica con banco REAL pasa por aquí. El pliegue del lead solo protegía al
        // solista y las voces secundarias (pad/chords/flute/strings/brass) las escriben
        // generadores propios que nunca lo llamaban — de ahí los estirones que seguían
        // oyéndose "en ciertos géneros e instrumentos". Percusión fuera (no tiene
        // ventana y su altura no es melódica).
        const bancoDeLaPista = bancoEfectivoDePista(clip.trackId);
        const esPistaMelodica = !/kick|snare|hihat|clap|perc|drum|tom|crash|ride/.test(pistaAtril);
        const tieneBancoReal = bancoDeLaPista
          && Object.prototype.hasOwnProperty.call(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}, bancoDeLaPista);
        if (Array.isArray(ventanaAtril) || (esPistaMelodica && tieneBancoReal)) {
          const midiAtril = (clip.midiClipId && typeof getMidiClip === "function")
            ? getMidiClip(clip.midiClipId) : null;
          if (midiAtril && Array.isArray(midiAtril.notes) && midiAtril.notes.length && !midiAtril.__temaDelClub) {   // el tema del club ya eligió octava por canción (PeriodoDelSolista.centroDelTema)
            const antes = midiAtril.notes.map((n) => n.pitch).join(",");
            aplicarPliegueRegistroLead(midiAtril, {
              trackInstrumentBankForFold: bancoDeLaPista,
              trackIdParaRegistro: clip.trackId, compasDelClip: clip.startBar,   // registro de SU sección (faseDeRegistro)
            });
            // Bajado a su ventana, el colchón se abre en el grave aquí mismo (F3, VoicingAbiertoEnElGrave.abrirAlColocar).
            if (window.VoicingAbiertoEnElGrave?.abrirAlColocar) window.VoicingAbiertoEnElGrave.abrirAlColocar(clip);
            if (midiAtril.notes.map((n) => n.pitch).join(",") !== antes) {
              midiAtril.modifiedAt = Date.now();
            }
          }
        }
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "el atril nunca rompe la generación"); }
    // ── EL COLCHÓN DE BANDA TAMBIÉN ESQUIVA (2026-08-25) ─────────────────────────────
    // Detectores sobre snapshots frescos: `choque-vertical` ALTA en metal
    // (guitar_rhythm × synth_pad 14,6% de 2ª menor sostenida — compás 81: D3 contra D#3),
    // MEDIA en punk y BAJA en grunge, siempre con el MISMO culpable: `synth_pad`. El
    // esquive de melodía (PAD_ESQUIVA_MELODIA) existe desde el 08-09… pero vive DENTRO de
    // generarPadTrance, y el colchón de los géneros de banda lo escribe ClipNotes (336
    // notas medidas en metal) — nunca pasaba por él. Mismo criterio que el original: la
    // voz del colchón que roza a semitono con una voz cantante de SU compás entra MUY
    // floja; el acorde conserva sus notas (no se vuelve díada) y el roce deja de oírse.
    // Solo géneros de banda con armonía triádica: jazz y blues fuera (sus clusters y
    // novenas son idioma, y el propio detector les relaja el umbral).
    try {
      const generoEsquive = String(state.autoComposerGenre || "").toLowerCase();
      const pistaEsquive = String((clip && clip.trackId) || "").toLowerCase();
      if (clip && resultado
          && /^(rock|metal|punk|hardrock|grunge|funkrock|pop)$/.test(generoEsquive)
          && /^(pad|synth_pad|strings)$/.test(pistaEsquive)
          && typeof window.getClipsForTrack === "function") {
        const midiEsquive = (clip.midiClipId && typeof getMidiClip === "function")
          ? getMidiClip(clip.midiClipId) : null;
        if (midiEsquive && Array.isArray(midiEsquive.notes) && midiEsquive.notes.length) {
          const SPB_ESQ = window.STEPS || 16;
          const barBaseEsq = Math.max(0, Math.round(Number(clip.startBar) || 0));
          // Clases que cantan en cada compás absoluto (guitarras, teclas y lead).
          const clasesCantantes = new Map();
          for (const pistaCanta of ["guitar_rhythm", "guitar_lead", "keys", "lead", "instrument"]) {
            for (const clipCanta of (window.getClipsForTrack(pistaCanta) || [])) {
              const midiCanta = (clipCanta && clipCanta.midiClipId && typeof getMidiClip === "function")
                ? getMidiClip(clipCanta.midiClipId) : null;
              if (!midiCanta || !Array.isArray(midiCanta.notes)) continue;
              const baseCanta = Math.round(Number(clipCanta.startBar) || 0);
              for (const notaCanta of midiCanta.notes) {
                if (!notaCanta || !Number.isFinite(notaCanta.pitch)) continue;
                const barCanta = baseCanta + Math.floor((Number(notaCanta.startStep) || 0) / SPB_ESQ);
                if (!clasesCantantes.has(barCanta)) clasesCantantes.set(barCanta, new Set());
                clasesCantantes.get(barCanta).add((((Math.round(notaCanta.pitch) % 12) + 12) % 12));
              }
            }
          }
          let esquivadas = 0;
          for (const notaPad of midiEsquive.notes) {
            if (!notaPad || !Number.isFinite(notaPad.pitch)) continue;
            const barPad = barBaseEsq + Math.floor((Number(notaPad.startStep) || 0) / SPB_ESQ);
            const clases = clasesCantantes.get(barPad);
            if (!clases || !clases.size) continue;
            const clasePad = (((Math.round(notaPad.pitch) % 12) + 12) % 12);
            if (clases.has((clasePad + 1) % 12) || clases.has((clasePad + 11) % 12)) {
              notaPad.velocity = Math.max(12, Math.round((Number(notaPad.velocity) || 70) * 0.25));
              esquivadas += 1;
            }
          }
          if (esquivadas) midiEsquive.modifiedAt = Date.now();
        }
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "el esquive nunca rompe la generación"); }
    // ── EL BAJO PULSADO RESUENA (2026-08-25, oído: "en synthwave suena mucho la cuerda")
    // La articulación por clase (applyInstrumentArticulation) garantiza que un pulsado
    // suene hasta el siguiente ataque en vez de estrangularse en el gate del sampler…
    // pero solo se llamaba en las rutas del LEAD. El bajo eléctrico/contrabajo es un
    // pulsado igual, y sus notas de 2 steps (~150 ms) dejaban oír solo el ataque de la
    // púa. Aquí recibe el mismo trato, con su banco real como criterio (los bajos synth
    // no lo necesitan: su envolvente ya la decide el preset).
    try {
      const pistaBajo = String((clip && clip.trackId) || "").toLowerCase();
      if (clip && resultado
          && /^(bass|bass_synth|bass_mid)$/.test(pistaBajo)
          && typeof window.applyInstrumentArticulation === "function") {
        const bancoBajo = bancoEfectivoDePista(clip.trackId);
        if (bancoBajo && Object.prototype.hasOwnProperty.call(window.INSTRUMENT_REAL_SAMPLER_BANKS || {}, bancoBajo)) {
          const midiBajo = (clip.midiClipId && typeof getMidiClip === "function")
            ? getMidiClip(clip.midiClipId) : null;
          if (midiBajo && Array.isArray(midiBajo.notes) && midiBajo.notes.length) {
            const antesBajo = midiBajo.notes.map((n) => n.durationSteps).join(",");
            window.applyInstrumentArticulation(midiBajo.notes, { bankId: bancoBajo });
            if (midiBajo.notes.map((n) => n.durationSteps).join(",") !== antesBajo) {
              midiBajo.modifiedAt = Date.now();
            }
          }
        }
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "la articulación nunca rompe la generación"); }
    // DEEJAY INSTRUMENTAL (2026-09-09): en ragga, la voz principal frasea como un toaster en vez
    // de cantar. Va antes del registro y del rubato porque REESCRIBE las notas enteras.
    if (resultado && clip && window.DeejayInstrumental) {
      try { window.DeejayInstrumental.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'DeejayInstrumental.aplicar'); }
    }
    // LA VOZ QUE CANTA (2026-10-10, «melodías cortas»): en country y soul el solista canta el tema de la
    // partitura en verso y estribillo, y el lick contesta en las notas largas. Antes de que el estribillo suba.
    // FIDDLE DE BLUEGRASS (2026-10-11): en la cara bluegrass el solista toca tonadas de old-time; la voz que canta se aparta.
    if (resultado && clip && window.FiddleDeBluegrass) {
      try { window.FiddleDeBluegrass.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FiddleDeBluegrass.aplicar'); }
    }
    if (resultado && clip && window.VozQueCanta) {
      try { window.VozQueCanta.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'VozQueCanta.aplicar'); }
    }
    // EL ESTRIBILLO SUBE (2026-10-09, lector `melodia`): el solista de pop canta el estribillo a la
    // siguiente nota del acorde. Antes del registro negociado: el acompañamiento se aparta de la altura nueva.
    if (resultado && clip && window.EstribilloSube) {
      try { window.EstribilloSube.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'EstribilloSube.aplicar'); }
    }
    // EL ESCALOFRÍO (2026-10-11): apoyatura en la cumbre de la llegada del clímax, con la cumbre ya a su altura.
    if (resultado && clip && window.Escalofrio) {
      try { window.Escalofrio.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'Escalofrio.aplicar'); } }
    // LA NOTA AJENA RESUELVE (2026-10-15): la apoyatura del solista de club baja por grado al acorde. Tras el escalofrío
    // (que escribe la suya), antes del registro negociado (que mueve octavas). Ver la-ajena-resuelve.js.
    if (resultado && clip && window.LaAjenaResuelve) {
      try { window.LaAjenaResuelve.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'LaAjenaResuelve.aplicar'); }
    }
    // EL SOLISTA SATURADO RECUPERA SU ARCO (2026-10-11): después de todo lo que escala velocity, antes del registro.
    if (resultado && clip && window.AcabadoFraseoYDinamica && window.AcabadoFraseoYDinamica.devolverDinamicaAlSolista) {
      try { window.AcabadoFraseoYDinamica.devolverDinamicaAlSolista(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'devolverDinamicaAlSolista'); }
    }
    if (resultado && clip && window.applyClaveAccentsToClipNotes?.cederElLadoContrarioDelClip) try { window.applyClaveAccentsToClipNotes.cederElLadoContrarioDelClip(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'cederElLadoContrarioDelClip'); }   // LA CLAVE MANDA (clave-grid.js): nadie acentúa el golpe del otro lado
    if (resultado && clip && window.GestoDeFinal) try { window.GestoDeFinal.posarElLead(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'GestoDeFinal.posarElLead'); }   // EL GESTO DE FINAL POSA AL SOLISTA (gesto-de-final.js): antes del registro, que mueve octavas, no clases
    if (resultado && clip && window.PasoDelSolista) try { window.PasoDelSolista.volverSiEsSolista(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'PasoDelSolista.volverSiEsSolista'); }   // LA VUELTA POR GRADO (paso-del-solista.js): tras el último que reescribe al solista
    // REGISTRO NEGOCIADO (2026-09-09): el acompañamiento armónico se aparta EN ALTURA del lead
    // (una octava) cuando comparten tesitura. Va antes del rubato porque cambia alturas, no
    // tiempos, y el rubato necesita ver las notas ya colocadas.
    if (resultado && clip && window.RegistroNegociado) {
      try { window.RegistroNegociado.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'RegistroNegociado.aplicar'); }
    }
    // RED FINAL DE SEMITONOS EN EL ACOMPAÑAMIENTO (2026-09-11, segundo barrido de fichas). Tras arreglar el voicing
    // conducido, bossanova seguía con Sol#3+La3 en los contratiempos del violão: un paso posterior cuadra una voz
    // a la escala (La# → La) y la pega a la vecina. Perseguirlo pase por pase es el juego perdido de siempre; aquí,
    // después del último escritor de alturas (registro negociado) y antes del rubato, que solo mueve tiempos, se
    // quita la voz de arriba de cualquier pareja a semitono del mismo golpe por debajo de Do5.
    // (Este punto único no tiene `midiClip` en su ámbito: la red lee el suyo del clip.)
    if (resultado && clip
        && /^(keys|chords|pad|synth_pad|guitar_rhythm|strings|organ|synth_stab|piano|rhodes)$/.test(String(clip.trackId || '').toLowerCase())) {
      try {
        const midiDeLaRed = (clip.midiClipId && window.midiClips) ? window.midiClips[clip.midiClipId] : null;
        if (midiDeLaRed && Array.isArray(midiDeLaRed.notes) && midiDeLaRed.notes.length > 1) {
          // EN LOS GÉNEROS DEL MUNDO, A CUALQUIER ALTURA (2026-09-11, world saz-semai: el acordeón vive por encima del
          // saz grave —RegistroNegociado lo sube porque bajarlo lo mete en el bajo— y metía la 2ª menor de la escala
          // árabe DENTRO del golpe: 79+80, 81+82, 71+72). El techo de Do5 protege el color de los acordes de club y
          // de banda (novenas y séptimas abiertas arriba); en acordeón, harmonium o qanun la segunda pegada no es
          // color, es un racimo.
          const generoDeLaRed = String((state && state.autoComposerGenre) || '').toLowerCase();
          const esMundoSinTecho = (typeof window.getGenreFamily === 'function') && window.getGenreFamily(generoDeLaRed) === 'world'
            && /^(keys|chords)$/.test(String(clip.trackId || '').toLowerCase());
          const TECHO_DE_LA_RED = esMundoSinTecho ? 128 : 72;
          const porGolpe = new Map();
          for (const nota of midiDeLaRed.notes) {
            const paso = Math.round(Number(nota && nota.startStep) || 0);
            if (!porGolpe.has(paso)) porGolpe.set(paso, []);
            porGolpe.get(paso).push(nota);
          }
          const quitadas = new Set();
          for (const golpe of porGolpe.values()) {
            if (golpe.length < 2) continue;
            const orden = golpe.slice().sort((a, b) => Number(a.pitch) - Number(b.pitch));
            const puestas = [];
            for (const nota of orden) {
              const altura = Math.round(Number(nota.pitch));
              if (altura < TECHO_DE_LA_RED && puestas.some((p) => Math.abs(p - altura) === 1)) { quitadas.add(nota); continue; }
              puestas.push(altura);
            }
          }
          if (quitadas.size) {
            midiDeLaRed.notes = midiDeLaRed.notes.filter((nota) => !quitadas.has(nota));
            midiDeLaRed.modifiedAt = Date.now();
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'RedFinalDeSemitonos'); }
    }
    // RUBATO NARRATIVO (2026-09-09, horizonte 2 del informe): lo ÚLTIMO de la cadena a propósito.
    // Escribe el desvío de tiempo siguiendo la frase (retraso hacia el ápice, devolución después),
    // y para eso necesita ver las notas definitivas: el período, la cadencia, la dinámica y los
    // idiomas aún mueven ataques, y cualquiera de ellos borraría un microShift escrito antes.
    // LA SECCIÓN QUE VUELVE, VUELVE (2026-09-22, oído: "las canciones son A/B… no componen canciones
    // complejas"). Va antes del rubato para que el desvío de tiempo se escriba sobre las notas que
    // de verdad van a sonar. Ver src/autodj/seccion-que-vuelve.js. Knob: SECCION_QUE_VUELVE=false.
    // EL CUERPO DEL COLCHÓN (2026-09-22, oído: "falta algo, cuerpo o algo así"): las pistas de sostén
    // que suenan monofónicas reciben la 3ª (y la 5ª en las notas largas) del acorde del compás. Va
    // ANTES del retorno de sección para que lo que vuelva ya lleve su acorde. Ver cuerpo-del-colchon.js.
    // LA PASADA DEL VIRTUOSO (2026-09-23): una vez por canción, el solista se suelta en el compás
    // anterior al clímax. Va antes del retorno de sección y del rubato. Ver pasada-de-virtuoso.js.
    if (resultado && clip && window.PasadaDeVirtuoso) {
      try { window.PasadaDeVirtuoso.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'PasadaDeVirtuoso'); }
    }
    if (resultado && clip && window.CuerpoDelColchon) {
      try { window.CuerpoDelColchon.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'CuerpoDelColchon'); }
    }
    // TECHNO A PEDAL (2026-09-23): las voces tonales de techno se clavan a la tónica antes de que la
    // sección que vuelve las recuerde. Ver proceso-de-techno.js.
    if (resultado && clip && window.ProcesoDeTechno && typeof window.ProcesoDeTechno.clavarAPedal === 'function') {
      try { window.ProcesoDeTechno.clavarAPedal(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'ProcesoDeTechno.clavarAPedal'); }
    }
    // EL COLCHÓN SE ABRE EN EL GRAVE (2026-10-15): sin terceras bajo Do3 en los pads electrónicos. Después del
    // cuerpo del colchón (que añade terceras) y del pedal de techno y antes de la sección que vuelve. Ver voicing-abierto-en-el-grave.js.
    if (resultado && clip && window.VoicingAbiertoEnElGrave) {
      try { window.VoicingAbiertoEnElGrave.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'VoicingAbiertoEnElGrave'); }
    }
    // LA TANPURA ES SA-PA (2026-10-26): el pad con timbre de tanpura se queda en tónica y quinta, sin la tercera que le
    // puso el cuerpo del colchón. Ver tanpura-en-quintas.js.
    if (resultado && clip && window.TanpuraEnQuintas) {
      try { window.TanpuraEnQuintas.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'TanpuraEnQuintas'); }
    }
    // EL SOLISTA DEJA DE CANTAR (2026-09-24, "house de todo a 100"): en house el lead ocupaba el sitio
    // de la diva y cantaba el 77-92 % de cada compás. Aquí, después de todos los que escriben notas
    // y antes de la sección que vuelve, se le da forma de instrumento: llama y deja contestar al
    // groove. Ver src/autodj/solista-instrumental.js. Knob: SOLISTA_INSTRUMENTAL=false.
    if (resultado && clip && window.SolistaInstrumental) {
      try { window.SolistaInstrumental.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'SolistaInstrumental'); }
    }
    if (resultado && clip && window.SeccionQueVuelve) {
      try { window.SeccionQueVuelve.recordarODevolver(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'SeccionQueVuelve'); }
    }
    // La voz interior de la orquesta se conduce por grados (melodico-secundario.js, «LA SEGUNDA VOZ DE LA ORQUESTA SE CONDUCE»).
    if (resultado && clip && window.MelodicoSecundario) {
      try { window.MelodicoSecundario.conducirLaSegundaVoz(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'MelodicoSecundario.conducirLaSegundaVoz'); }
    }
    // LA SEGUNDA MITAD DEL COMPÁS (2026-11-22, segunda-mitad-del-compas.js): donde la progresión trae dos acordes en un
    // compás, la armonía y el bajo cambian a mitad. DESPUÉS de la sección que vuelve: esa devuelve las notas de la
    // primera vuelta, que pudo caer en un compás sin segundo acorde (medido: piano y guitarra de pop volvían sin el cambio).
    if (resultado && clip && window.SegundaMitadDelCompas) {
      try { window.SegundaMitadDelCompas.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'SegundaMitadDelCompas.aplicar'); }
    }
    // EL RIFF QUE TROPIEZA (2026-10-13) y EL GRITO DE DARK (09-29): después de la sección que vuelve, para no memorizarlos.
    if (resultado && clip && window.RiffQueTropieza) { try { window.RiffQueTropieza.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'RiffQueTropieza.aplicar'); } }
    if (resultado && clip && window.MiedoDeDark) {
      try { window.MiedoDeDark.gritar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'MiedoDeDark.gritar'); }
    }
    // LA FRASE BAJA ENTERA (2026-10-15): el solista de sinte que pasa del techo de direccion-seria baja la frase
    // entera en vez de partirse nota a nota al sonar. Lo último que mueve alturas. Ver frase-bajo-el-techo.js.
    if (resultado && clip && window.FraseBajoElTecho) { try { window.FraseBajoElTecho.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FraseBajoElTecho.aplicar'); } }
    // LAS DOS 303 DE ACID SE TURNAN (11-10): tras la sección que vuelve, para que no memorice el silencio de un turno. Ver electronica-que-pulsa.js.
    if (resultado && clip && typeof window.ElectronicaQuePulsa?.turnarLas303DeAcid === 'function') { try { window.ElectronicaQuePulsa.turnarLas303DeAcid(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'ElectronicaQuePulsa.turnarLas303DeAcid'); } }
    // EL INVITADO CANTA EN SU REGISTRO (11-09): las notas de los compases del invitado, juntas a la octava de su banco. Ver plan-de-cancion.js.
    if (resultado && clip && typeof window.PlanDeCancion?.encajarClipEnElInvitado === 'function') { try { window.PlanDeCancion.encajarClipEnElInvitado(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.encajarClipEnElInvitado'); } }
    // (LA DISONANCIA ESCRITA —disonancia-expresiva.js, 11-03— se retiró el 2026-12-18: apagada de serie desde el día que
    // entró por el oído del usuario, «desafinan, parece un banjo desafinado», y la cadena en marcha la vio sin actuar en
    // los 72 géneros. Está en la historia de git si se quiere volver a probar.)
    // LA NOTA TENIDA QUE MUERDE, MIRADA DE VERDAD AL FINAL (2026-10-17): fraseo, sección que vuelve y techo alargan o
    // traen notas después de aplicarSolista; aquí ya no se mueve nada más de altura. Ver FuerteEsAcorde.revisarTenidas.
    if (resultado && clip && typeof window.FuerteEsAcorde?.revisarTenidas === 'function') { try { window.FuerteEsAcorde.revisarTenidas(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FuerteEsAcorde.revisarTenidas'); } }
    if (resultado && clip && window.RubatoNarrativo) { try { window.RubatoNarrativo.aplicar(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'RubatoNarrativo.aplicar'); } }
    // ZORTZIKO EN 5/8 (03-10): tras todos los retoques, un adorno o anticipo que cae en la misma semicorchea que su nota se va.
    if (resultado && clip && window.celtaMeter && typeof window.celtaMeter.limpiarClipEn58 === 'function') {
      try { window.celtaMeter.limpiarClipEn58(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'celtaMeter.limpiarClipEn58'); }
    }
    // LA HETEROFONÍA SALE COMO LA ESCRIBIÓ SU RUTA (2026-10-19). El violín de balkan copia la
    // tonada del clarinete ya acabada (con su período, su rubato y su registro) y le pone sus
    // adornos. Esta cadena no sabe que una voz puede ir doblando: medido con una foto antes de
    // cada pase, el período del solista le cambiaba la tonada por una célula propia, el
    // registro negociado lo bajaba una octava (a veces por debajo del Sol3 del violín), y el
    // contorno de emoción, el director de frase y el esquive de semitonos retocaban el resto.
    // Solo el 46 % de sus notas acababa en la clase de la que sonaba en el clarinete. Lo
    // que la cadena le hiciera se deshace aquí, en un único sitio, en vez de eximirlo pase a pase.
    if (resultado && clip) {
      const midiDeLaHeterofonia = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (midiDeLaHeterofonia && midiDeLaHeterofonia.__heterofonia && Array.isArray(midiDeLaHeterofonia.__notasDeLaHeterofonia)) {
        midiDeLaHeterofonia.notes = midiDeLaHeterofonia.__notasDeLaHeterofonia.map((nota) => ({ ...nota }));
        // La nota tenida que el clarinete posa en el acorde (revisarTenidas, arriba) la posa también el violín: si no,
        // el clarinete baja de la b2 a la tónica y el violín se queda en la b2, el semitono que se quería quitar.
        try { window.FuerteEsAcorde?.revisarTenidas?.(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FuerteEsAcorde.revisarTenidas'); }
      }
    }
    // EL RIFF DE BANDA SALE COMO LO ESCRIBIÓ (2026-10-29, guitarra-del-riff.js), por la misma razón que la heterofonía:
    // el riff de crossover/Roots va en la pista `lead` y la cadena lo trataba como solista. Medido con foto del clip: el
    // atril lo subía dos octavas (45 → 69), el director de frase lo raleaba (24 → 9 notas), el recorte de voz única le
    // quitaba la quinta y el cierre de frase le alargaba las notas hasta borrar los silencios que lo hacen respirar.
    if (resultado && clip) {
      const midiDelRiff = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (midiDelRiff && Array.isArray(midiDelRiff.__notasDelRiffDeBanda)) midiDelRiff.notes = midiDelRiff.__notasDelRiffDeBanda.map((nota) => ({ ...nota }));
      // …y el solo de metal (SolistaDeMetal también deja foto) vuelve a escuchar al riff tras restaurarla (12-16).
      try { window.FuerteEsAcorde?.escucharAlRiff?.(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'FuerteEsAcorde.escucharAlRiff'); }
    }
    if (resultado && clip && window.AsiaIdioma?.frasearClip) window.AsiaIdioma.frasearClip(clip);   // Asia 🏯: la frase a la manera de la cara, lo último (tema y período reescriben antes)
    // EL 303 DEL GOA SE ESTIRA (2026-10-25): lo último, para que ningún pase lo vuelva a picar. Ver electronica-que-pulsa.js.
    if (resultado && clip && window.ElectronicaQuePulsa) {
      try { window.ElectronicaQuePulsa.ligarElAcidoDeGoa(clip); window.ElectronicaQuePulsa.vaciarLaNave?.(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'ligarElAcidoDeGoa'); }
      try { window.ElectronicaQuePulsa.cantarLaToplineDeTrance?.(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'cantarLaToplineDeTrance'); }
    }
    // EN LA CANCIÓN EN SAMA'I, TODA LA BANDA EN SU CICLO DE 10 (2026-11-06): lo último, como el 303. Melodía, ney, bajo y
    // acompañamiento escriben en semicorcheas de 4/4; aquí cada nota va a la corchea más cercana del ciclo (arabic-rhythms,
    // arabicAcentosDelIqa.samai), que el reloj suena iguales. Sin esto, darbuka en 10 y melodía en 16: dos compases a la vez.
    const samai = window.arabicAcentosDelIqa && window.arabicAcentosDelIqa.samai;
    if (resultado && clip && samai && samai.cancionEnSamai() && !/(kick|snare|hihat|clap|perc|drum|tom|darbuka|riq)/.test(String(clip.trackId || '').toLowerCase())) {
      const midiDelCiclo = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      try { samai.cenirAlCiclo(midiDelCiclo); } catch (e) { window.RedDeFallos?.avisar(e, 'samai.cenirAlCiclo'); }
    }
    // LA VOZ SIGUE CALLADA EN EL PASAJE (2026-11-21, pasaje-instrumental.js): el reposo se escribe dentro, pero las pasadas
    // de arriba que reescriben al solista entero (VozQueCanta, DeejayInstrumental, FiddleDeBluegrass…) volvían a meter su
    // frase — medido con el espía de pila en pop: tras VozQueCanta.aplicar. Lo último antes de avisar al acompañamiento.
    if (clip && window.PasajeInstrumental?.callaLaVoz?.(String(clip.trackId || '').toLowerCase(), clip.startBar, clip.durationBars)) {
      const midiDeLaVoz = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (midiDeLaVoz && Array.isArray(midiDeLaVoz.notes) && midiDeLaVoz.notes.length) { midiDeLaVoz.notes = []; midiDeLaVoz.__intentionalRest = true; midiDeLaVoz.modifiedAt = Date.now(); }
    }
    // …Y CALLA EL COMPÁS QUE CIERRA SU PERÍODO DE OCHO (2026-12-01, acabado-fraseo-y-dinamica.js, «EL COMPÁS QUE LA VOZ SE CALLA»).
    if (resultado && clip) { try { window.AcabadoFraseoYDinamica?.callarElCompasDelPeriodo?.(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'callarElCompasDelPeriodo'); } }
    // F5: el solista, ya definitivo, avisa al acompañamiento que lo escuchó antes de existir (EnsembleListening).
    if (resultado && clip) { try { window.EnsembleListening?.avisarALosQueEscuchan?.(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'avisarALosQueEscuchan'); } }
    return resultado;
  };

  // UNIFICACIÓN (fase 4 completada): barrido por-clip, ÚNICO escritor de midiClip.notes
  // (el legacy syncMelodicClipsWithClipNotes fue retirado). Rellena los clips melódicos
  // VACÍOS SIN tocar el clip que suena ahora (disciplina loopedBar, igual que
  // run-bar-maintenance) → cero glitch. La FRESCURA/variedad la da la regeneración de
  // run-bar-maintenance (clips a punto de sonar).
  function refreshAutoDjMelodicClipsUnified() {
    const as = window.arrangementState;
    if (!as || !Array.isArray(as.clips)) return 0;
    const STEPS = window.STEPS || 16;
    const isMelodic = window.isAutoDjMelodicTrackId || (() => true);
    const isAudioClip = typeof isAudioArrangementClip === "function" ? isAudioArrangementClip : (() => false);
    const getMc = typeof getMidiClip === "function" ? getMidiClip : (window.getMidiClip || (() => null));
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const loopStart = Number(as.loopStart) || 0;
    const loopEnd = Number(as.loopEnd) || 0;
    const loopLen = loopEnd - loopStart;
    const loopActivo = as.loopEnabled && loopLen > 1;
    const loopedBar = loopActivo
      ? loopStart + (((currentBar - loopStart) % loopLen) + loopLen) % loopLen
      : currentBar;
    // CAP ANTI-CORTES: al cambiar/aplicar género, TODOS los clips melódicos quedan
    // vacíos a la vez y este barrido los rellenaba TODOS en el mismo compás (cientos
    // de generaciones n-gram síncronas con 240+ clips) → satura el hilo principal y
    // el scheduler de audio se queda sin tiempo = CORTES. Limitamos cuántos clips
    // vacíos rellenamos por barrido: el resto se cubre en los compases siguientes
    // (la cobertura sigue siendo completa, solo se DISTRIBUYE la carga). Ajustable en
    // vivo: window.AUTODJ_MAX_FILL_PER_SWEEP (def 6).
    const maxPerSweep = Math.max(1, Number(window.AUTODJ_MAX_FILL_PER_SWEEP) || 6);
    let refreshed = 0;
    for (let i = 0; i < as.clips.length; i += 1) {
      const clip = as.clips[i];
      if (!clip || !window.esClipReescribiblePorElMotor(clip) || isAudioClip(clip)) continue;
      // Incluir el BASS (isAutoDjMelodicTrackId lo excluye por no ser "melódico", pero el
      // escritor unificado SÍ lo rellena — si no, el barrido lo saltaba y el bajo quedaba mudo).
      // Ídem el track "perc" (Metal Perc de industrial): drum-like pero con escritor propio.
      const _tid = String(clip.trackId || '').toLowerCase();
      const _isBass = /(^bass$|_bass$|^bass_|bass|sub|808)/.test(_tid);
      const _isPercWriter = _tid === 'perc';
      if (!isMelodic(clip.trackId) && !_isBass && !_isPercWriter) continue;
      const clipStart = Number(clip.startBar) || 0;
      const clipLen = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      // No tocar el clip que suena AHORA.
      if (loopedBar >= clipStart && loopedBar < clipStart + clipLen) continue;
      // Rellenar solo si está vacío (cobertura). La frescura la da maintenance.
      const mc = clip.midiClipId ? getMc(clip.midiClipId) : null;
      const isEmpty = !mc || !Array.isArray(mc.notes) || mc.notes.length === 0;
      if (!isEmpty) continue;
      // Vía window: así el barrido pasa por el wrapper de escucha de conjunto (ensemble-listening).
      try { if (window.refreshAutoDjManagedClipMidi(clip)) refreshed++; } catch (_e) { window.RedDeFallos?.avisar(_e, 'refreshAutoDjManagedClipMidi'); }
      // Distribuir la carga: cubrimos el resto en barridos posteriores.
      if (refreshed >= maxPerSweep) break;
    }
    return refreshed;
  }
  window.refreshAutoDjMelodicClipsUnified = refreshAutoDjMelodicClipsUnified;

  // CAMBIO DE GÉNERO: vaciar las notas HEREDADAS de los clips melódicos/bass/rhythm
  // managed (sin tocar el clip que suena ahora). Los tracks compartidos entre géneros
  // (guitar_rhythm en ska Y hardrock, lead, bass...) conservaban su contenido del
  // género anterior y de pronto sonaba con el DRIVE/tono del nuevo (ska denso a
  // velocity alta × voiceDrive 62-88 de hardrock = "peta al cambio"). Vaciar = el
  // barrido unificado los rellena con el idioma del género nuevo en 1-2 compases,
  // enmascarado por el dip de la transición.
  // `opciones.sinBajo` (2026-09-07 noche): en la frontera de CANCIÓN no se vacía el bajo. Vaciarlo
  // hacía que el relleno urgente plantara el placeholder de Do1 en géneros con el grave delegado al
  // sinte (acid: `bass` 6 notas en 36 sin generador junto a bass_synth → dos graves, rango 2,3 dB,
  // chasquidos). El bajo ya sigue la raíz por compás de la canción nueva por su propio camino.
  function flushAutoDjInheritedClipNotesForGenreChange(opciones) {
    const sinBajo = !!(opciones && opciones.sinBajo);
    const as = window.arrangementState;
    if (!as || !Array.isArray(as.clips)) return 0;
    const STEPS = window.STEPS || 16;
    const isMelodic = window.isAutoDjMelodicTrackId || (() => true);
    const isAudioClip = typeof isAudioArrangementClip === "function" ? isAudioArrangementClip : (() => false);
    const getMc = typeof getMidiClip === "function" ? getMidiClip : (window.getMidiClip || (() => null));
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const loopStart = Number(as.loopStart) || 0;
    const loopEnd = Number(as.loopEnd) || 0;
    const loopLen = loopEnd - loopStart;
    const loopActivo = as.loopEnabled && loopLen > 1;
    let loopedBar = loopActivo
      ? loopStart + (((currentBar - loopStart) % loopLen) + loopLen) % loopLen
      : currentBar;
    // MISMO FALLO QUE r283 EN run-bar-maintenance: sin loop activo, loopedBar era el compás
    // ABSOLUTO (300, 900...) mientras los clips viven en 0-16. Entonces la guarda de abajo
    // ("no vacíes el clip que suena AHORA") no protegía a NINGUNO, porque ningún clip
    // contiene el compás 300 — y el cambio de género vaciaba también el clip que estaba
    // sonando. Se oye como que las primeras canciones tras el cambio salen rotas (oído
    // 07-27). El AutoDJ recorre el arreglo en bucle aunque loopEnabled sea false, así que
    // hay que plegar el compás al rango real de los clips igual que hace el barrido.
    if (!loopActivo) {
      let primerCompas = Infinity;
      let ultimoCompas = -Infinity;
      for (const c of as.clips) {
        if (!c || !window.esClipReescribiblePorElMotor(c)) continue;
        const inicio = Number(c.startBar) || 0;
        primerCompas = Math.min(primerCompas, inicio);
        ultimoCompas = Math.max(ultimoCompas, inicio + Math.max(1, Math.round(Number(c.durationBars) || 1)));
      }
      const ventana = ultimoCompas - primerCompas;
      if (Number.isFinite(primerCompas) && ventana > 1 && currentBar >= ultimoCompas) {
        loopedBar = primerCompas + (((currentBar - primerCompas) % ventana) + ventana) % ventana;
      }
    }
    let flushed = 0;
    for (const clip of as.clips) {
      if (!clip || !window.esClipReescribiblePorElMotor(clip) || isAudioClip(clip)) continue;
      const tid = String(clip.trackId || '').toLowerCase();
      const esBass = /(bass|sub|808)/.test(tid);
      if (!isMelodic(clip.trackId) && !esBass) continue;
      if (sinBajo && esBass) continue;
      const clipStart = Number(clip.startBar) || 0;
      const clipLen = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      // No tocar el clip que suena AHORA (glitch); su regen llegará al salir el playhead.
      if (loopedBar >= clipStart && loopedBar < clipStart + clipLen) continue;
      // EL TIMBRE TAMBIÉN SE HEREDA (2026-08-30, quienSono del usuario: en TECHNO la pista
      // `instrument` sonaba con `industrial-stab`, el stab saturado del género anterior).
      // Esta limpieza vaciaba las NOTAS del clip heredado pero dejaba intacto
      // `clip.instrument` — y en el disparo el instrumento del CLIP tiene PRIORIDAD sobre el
      // del canal (track-step-trigger: "Instrumento del CLIP > Instrumento del TRACK"). Así
      // que la sincronización de género ponía `pluck` en el canal, el clip seguía diciendo
      // `industrial-stab`, y ganaba el clip. Un stab con drive tocando acordes de tres notas
      // sobre un bus que ya satura es exactamente el "suena sucio en exceso" del oído.
      // Se limpia solo en clips MANAGED (los que el motor reescribe): un clip con
      // instrumento puesto por el usuario no pasa el filtro de arriba.
      let limpiado = false;
      if (clip.instrument) {
        const delGenero = (typeof getGenreTrackInstrument === "function")
          ? String(getGenreTrackInstrument(state.autoComposerGenre, clip.trackId) || "") : "";
        if (!delGenero || String(clip.instrument).toLowerCase() !== delGenero.toLowerCase()) {
          delete clip.instrument;   // que herede el del canal, ya sincronizado al género nuevo
          limpiado = true;
        }
      }
      const mc = clip.midiClipId ? getMc(clip.midiClipId) : null;
      if (!mc || !Array.isArray(mc.notes) || mc.notes.length === 0) { if (limpiado) flushed += 1; continue; }
      mc.notes = [];
      mc.modifiedAt = Date.now();
      clip.__lastRegenBar = undefined;
      flushed += 1;
    }
    return flushed;
  }
  window.flushAutoDjInheritedClipNotesForGenreChange = flushAutoDjInheritedClipNotesForGenreChange;

  // Cuántos clips se escriben sobre la TÓNICA PELADA en vez de sobre el grado del compás,
  // por género y pista. Nació de una hipótesis MÍA que resultó falsa (deduje que los clips
  // no seguían la progresión leyendo `autoComposerPhraseRoot`, una variable suelta, cuando
  // la gemela por compás sí consulta los grados congelados). Queda como vara para que la
  // próxima vez el dato salga del motor y no de una suposición.
  function raizDeClipStats(reiniciar) {
    const alm = window.__raizClip || {};
    const salida = {};
    for (const [k, f] of Object.entries(alm)) {
      const t = f.tonica + f.progresion;
      if (!t) continue;
      salida[k] = { clips: t, '% sobre la tónica pelada': Number((f.tonica * 100 / t).toFixed(1)) };
    }
    if (reiniciar) window.__raizClip = Object.create(null);
    return salida;
  }
  window.raizDeClipStats = raizDeClipStats;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoDjManagedClipMidi cargado');
})();
