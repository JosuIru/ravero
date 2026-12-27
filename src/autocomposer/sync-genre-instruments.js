/**
 * AUTO-MIGRATED: syncGenreInstrumentsToMelodicTracks (Fase 3)
 */
(function() {
  'use strict';

  function syncGenreInstrumentsToMelodicTracks(genreKey) {
    if (!arrangementState?.tracks || !state.channels) return;
  
    // Clave virtual: sueño/órbita llegan aquí como 'ingravidez' (el setter los reescribe),
    // así que sin esto su identidad propia —arpa de primaria, sidechain casi nulo— quedaba
    // escrita y sin usar. Ver claveGeneroVirtual en ingravidez-sleep-mode.js.
    const claveIdentidad = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY, genreKey) : genreKey;
    const identity = AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[claveIdentidad] || AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY.mixed;
    if (!identity) return;
  
    const primaryInstrument = identity.primaryBank || identity.fallbackPreset || "lead";
  
    // 1. NUEVO: Precargar TODOS los bancos de instrumentos del género para multi-instrumento
    // Esto es CRÍTICO para que TODOS los instrumentos suenen, no solo el principal
    // P4: Deduplicar lista de bancos para evitar cargas redundantes
    const explicitTrackBanksForLoad = [];
    if (typeof getGenreTrackInstrument === "function") {
      const trackIdsForPreload = [
        ...(Array.isArray(arrangementState.tracks) ? arrangementState.tracks.map((track) => String(track?.id || "")) : []),
        // `chords`, `instrument`, `melody`, `arp` y `winds` FALTABAN en esta lista fija
        // (2026-08-05): solo entraban si el arreglo ya tenía la pista creada en el momento
        // de sincronizar — y una pista recién añadida al blueprint todavía no está. Sin su
        // banco precargado, la pista hereda el timbre de otra al dispararse: el skank de
        // asiandub sonaba con NEY teniendo `organ` declarado en el mapa.
        "guitar_lead", "guitar_rhythm", "lead", "brass", "keys", "pad", "strings", "bass",
        "chords", "instrument", "melody", "arp", "winds",
      ];
      trackIdsForPreload.forEach((trackId) => {
        // La guitarra metal pide su banco ella misma en las canciones que la llevan (una o dos de diez), al sembrarlas:
        // aquí techno bajaba 18 MB de guitarra en todas (auditoría de la web, 2026-12-24).
        if (window.GuitarraMetalDeLosDuros && trackId === window.GuitarraMetalDeLosDuros.ID_DE_LA_PISTA) return;
        const bank = getGenreTrackInstrument(genreKey, trackId);
        if (bank && bank !== "none") explicitTrackBanksForLoad.push(bank);
      });
    }
    const genreBanksForLoad = AUTO_COMPOSER_GENRE_BANKS[genreKey] || AUTO_COMPOSER_GENRE_BANKS.mixed || [primaryInstrument];
    // PRIMERO LO QUE TOCAN LAS PISTAS (2026-10-14, el primer play): la precarga baja en este orden, y
    // con la lista del género delante la guitarra del skank de reggae —la pista `keys`— era la última
    // de once bancos (usable a los 88 s en 4G, medido con scripts/eval/primer-play.js).
    const uniqueBanksForLoad = [...new Set([...explicitTrackBanksForLoad, ...genreBanksForLoad])];
    // Bancos de ARTICULACIÓN hermana: si un género usa la trompeta (banco 'trumpet' =
    // SUSVIB, ataque lento + vibrato), las notas cortas (salsa, p.ej.) suenan a "cuac de
    // pato" hasta que el staccato esté cacheado. Su precarga era lazy (al primer uso) →
    // las primeras notas (y si fallaba, todas) salían con el cuac. Lo precargamos JUNTO
    // con la trompeta para que el staccato esté listo desde el primer compás.
    // 2026-08-23: también los stabs f/ff de Philharmonia (trumpet-stab-phil), que
    // trigger-one-shot prefiere sobre el VSCO cuando están cacheados.
    const ARTICULATION_SIBLING_BANKS = {
      trumpet: ["trumpet-stab-phil", "trumpet-stac"],
      // 2026-09-16: el violín ya no tiene banco hermano. Había DOS violines —el de Iowa y un
      // "solista" (Philharmonia, luego VSCO-2)— y el motor alternaba entre ellos nota a nota
      // según la duración: "un violín que cambia de instrumento a media frase", parcheado con
      // un umbral. El apaño existía porque el Iowa troceado entraba en swell; medido el
      // 2026-09-16 ya no es verdad (ataca en 160 ms contra 250 el otro), y con el troceo nuevo
      // son 44 notas y TRES capas contra 15 y dos. Un solo violín, y se acabó el flapeo.
      "bass-electric": ["bass-finger-kar", "bass-pick-kar", "bass-ghost-kar", "bass-stac-kar"],   // Karoryfer B&B (2026-08-23; staccato 2026-09-03)
    };
    // LAS HERMANAS SOLO SI ESTA CANCIÓN TOCA EL BANCO (2026-09-16, memoria: tras 2 min de house solo sonaba
    // rhodes y las cuatro articulaciones del bajo —108 MB decodificados— estaban cargadas con el bajo en
    // `sub`, sintetizado). Se miraba la lista del GÉNERO entero, donde bass-electric está por si alguna cara
    // lo pide. Las articulaciones solo se usan cuando suena el banco padre (trigger-one-shot), así que se
    // precargan si alguna PISTA de esta canción lo tiene asignado.
    Object.keys(ARTICULATION_SIBLING_BANKS).forEach((bank) => {
      const loPideLaCancion = explicitTrackBanksForLoad.includes(bank);
      const loPideElGenero = uniqueBanksForLoad.includes(bank);
      if (loPideLaCancion) {
        uniqueBanksForLoad.push(...ARTICULATION_SIBLING_BANKS[bank]);
      }
    });
    // INVITADO EXÓTICO por género (07-25): bancos de un solista invitado OCASIONAL (no en el pool fijo
    // del género para no ensuciar todas las canciones) que hay que precargar para que entre limpio cuando
    // le toque. Flamenco: OUD (~1/4 canciones toma la falseta, ver genre-track-instrument-map). Sin esto
    // el guest solo dispararía si el banco quedó caliente de otro género. Knob: FLAMENCO_GUEST_OUD.
    const GUEST_BANKS_BY_GENRE = {
      flamenco: window.FLAMENCO_GUEST_OUD !== false ? ["oud"] : [],
      balkan: ["saz"], asiandub: ["dantranh"], arabic: ["qanun"],
    };
    (GUEST_BANKS_BY_GENRE[genreKey] || []).forEach((bank) => {
      if (!uniqueBanksForLoad.includes(bank)) uniqueBanksForLoad.push(bank);
    });
    // BANCOS DEL GUITARRISTA (2026-09-03): el modelo sorteado por canción puede pedir otro
    // instrumento para el solista («dedos» → acústica de acero). El disparo solo lo usa si
    // está cacheado, así que se precarga con el género, como los invitados de arriba.
    if (window.GuitarristaDeLaCancion && typeof window.GuitarristaDeLaCancion.bancosDelPool === "function") {
      window.GuitarristaDeLaCancion.bancosDelPool(genreKey).forEach((bank) => {
        if (!uniqueBanksForLoad.includes(bank)) uniqueBanksForLoad.push(bank);
      });
    }
    const realBanksToPreload = uniqueBanksForLoad.filter(bank => {
      const normalizedBank = normalizeRealSamplerBankKey(bank);
      return normalizedBank && normalizedBank !== "none" && INSTRUMENT_REAL_SAMPLER_BANKS?.[normalizedBank];
    });
  
    // KNOB PRECARGA_BANCOS_AL_FIJAR_GENERO (2026-09-25): por defecto, fijar el género descarga YA
    // todo lo que podría usar — bien en la app, donde el siguiente compás puede pedir cualquiera.
    // tonos.html lo apaga: ahí se sabe qué suena tras componer, y esta descarga de más (house: 5
    // bancos, la canción usa 2) le costaba ~30 s con 4G, porque Motor.preparar espera a que no
    // quede NINGUNA descarga en vuelo.
    // El kit de batería del género, delante de los demás kits (real-drum-samples, 2026-10-14).
    if (typeof window.prepararKitDelGenero === "function") {
      window.prepararKitDelGenero(genreKey).catch((error) => window.RedDeFallos?.avisar(error, "adelantar el kit del género"));
    }
    if (window.PRECARGA_BANCOS_AL_FIJAR_GENERO !== false && realBanksToPreload.length > 0 && typeof preloadInstrumentBanks === "function") {
      preloadInstrumentBanks(realBanksToPreload, { porSiAcaso: true, genero: genreKey }).then(() => {
        if (DEBUG_AUTODJ_LOGGING) autoDjLog(`Bancos precargados para "${genreKey}": ${realBanksToPreload.join(", ")}`);
      }).catch((err) => {
        console.warn(`[Auto DJ] Error precargando bancos para "${genreKey}":`, err);
      });
    }

    // PRECARGA DIFERIDA de bancos de GESTO (articulaciones V3): el fix del atasco
    // de classical los sacó de la precarga eager (18 bancos decodificando de golpe
    // colgaban el arranque) y, como el swap ORCH_ARTICULATIONS solo entra "si el
    // banco YA está en caché", spiccato/trémolo/pizz/sordina/swell/trino quedaron
    // MUDOS. Ahora entran ESCALONADOS (uno cada ~2,5 s, empezando a los 6 s) cuando
    // el género ya suena — y la caché los EXIME del tope (son diminutos, ver
    // sampler-bank-loading), así que no re-crean el thrashing.
    if (window.ORCH_ARTICULATIONS !== false
        && /^(classical|orchestral|cinematic)$/.test(genreKey)
        && typeof preloadInstrumentBanks === "function") {
      const GESTOS_POR_PADRE = {
        violin: ["violin-spic", "violin-trem", "violin-pizz", "violin-sord", "violin-trill"],
        cello: ["cello-spic"],
        "french-horn": ["french-horn-swell"],
      };
      const gestosDiferidos = [];
      for (const padre of Object.keys(GESTOS_POR_PADRE)) {
        if (uniqueBanksForLoad.includes(padre)) gestosDiferidos.push(...GESTOS_POR_PADRE[padre]);
      }
      gestosDiferidos.forEach((bancoGesto, indice) => {
        setTimeout(() => {
          // El género pudo rotar durante la espera: cargarlo igual es inocuo
          // (exento del tope), pero no gastar red si ya no toca.
          if (String(state.autoComposerGenre || "").toLowerCase() !== genreKey) return;
          try { preloadInstrumentBanks([bancoGesto]); } catch (_e) { window.RedDeFallos?.avisar(_e, 'preloadInstrumentBanks'); }
        }, 6000 + indice * 2500);
      });
    }
  
    // ASIGNAR EL BANCO DEL BAJO POR GÉNERO: el bass está EXCLUIDO de la re-asignación melódica de
    // abajo, y el reroll solo lo cambia SI la receta trae `bassBank` (celta/balcánico/árabe) → los
    // demás géneros se quedaban con el MISMO banco de bajo siempre ("el bajo suena igual en todos
    // los géneros, mismo timbre"). Aquí lo fijamos por género (upright-bass folk/jazz, bass-electric
    // rock/reggae/funk, sub/reese synth en electrónicos) en CADA cambio de género.
    // OJO: también cuando el destino es SYNTH (sub/reese/808) — antes "solo bancos
    // reales" se saltaba el assign y el canal CONSERVABA el banco real heredado del
    // género anterior ("en techno y en bandas eléctricas se oye el bajo de cuerda
    // siempre": el upright de jazz/folk se quedaba pegado; se OYE desde que los
    // samples de contrabajo suenan fuerte y afinados).
    if ((typeof getGenreTrackInstrument === "function")
        && typeof window.assignInstrumentToTrack === "function") {
      const bassBankForGenre = getGenreTrackInstrument(genreKey, "bass");
      if (bassBankForGenre && bassBankForGenre !== "none") {
        try { window.assignInstrumentToTrack("bass", bassBankForGenre, { batch: true }); } catch (e) { window.RedDeFallos?.avisar(e, 'assignInstrumentToTrack'); }
      }
    }
    // También cargar el banco principal en el panel de instrumentos (para UI).
    // MODO ÓRBITA: NO — el primaryBank de ingravidez (harp) pisaba el slot del lead
    // que el sorteo acababa de dejar en preset sideral ("flautas terrenales"); en
    // órbita el slot es 100% synth y este load queda vetado.
    const orbitaSlotSynth = genreKey === "ingravidez"
      && typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode();
    const bankKey = normalizeRealSamplerBankKey(primaryInstrument);
    if (!orbitaSlotSynth && bankKey && bankKey !== "none" && INSTRUMENT_REAL_SAMPLER_BANKS?.[bankKey]) {
      if (state.instrumentSamplerBank !== bankKey && typeof loadInstrumentSamplerBank === "function") {
        loadInstrumentSamplerBank(bankKey, true).then(() => {
          if (DEBUG_AUTODJ_LOGGING) autoDjLog(`Banco principal "${bankKey}" cargado para panel de instrumentos`);
        }).catch((err) => {
          console.warn(`[Auto DJ] Error cargando banco "${bankKey}":`, err);
        });
      }
    }
  
    // 2. Identificar tracks melódicos que no son drums ni bass puro.
    // theremin/sawblade son dispositivos expresivos MANUALES (no instrumentos del
    // arreglo): si reciben un banco melódico acaban sonando a la vez que las
    // guitarras/teclados → mezcla saturada ("grupo afinando"). Se excluyen.
    const NON_MELODIC_BLACKLIST = /(theremin|sawblade)/;
    const melodicTrackKeywords = ["lead", "melody", "pad", "chords", "synth", "keys", "instrument", "strings"];
    const melodicTracks = arrangementState.tracks.filter((track) => {
      const trackId = String(track.id || "").toLowerCase();
      if (NON_MELODIC_BLACKLIST.test(trackId)) return false;
      // Excluir drums (808/drum incluidos: el track "808" de drill pasaba el filtro y
      // recibía instrumentos melodicos — el assign se bloqueaba pero el send se aplicaba)
      // EXCEPCIÓN: si el mapeo explícito del género le define instrumento (p.ej.
      // industrial: perc → metal-perc), el track drum-like SÍ recibe su asignación.
      if (/(kick|snare|hihat|clap|perc|tom|cymbal|crash|ride|808|drum)/.test(trackId)) {
        const explicito = typeof getGenreTrackInstrument === "function"
          ? getGenreTrackInstrument(genreKey, trackId) : null;
        return Boolean(explicito && explicito !== "none");
      }
      // Excluir bass puro (pero incluir si también es melódico)
      if (trackId === "bass") return false;
      // Incluir si tiene keywords melódicas
      return melodicTrackKeywords.some((kw) => trackId.includes(kw)) || !/(kick|snare|hihat|clap|bass)/.test(trackId);
    });
  
    // SILENCIAR dispositivos MANUALES (theremin/sawblade) cuando el AutoDJ toma el
    // control: tienen patrones de step-sequencer que disparan synth crudo A LA VEZ que
    // la composición → en géneros acústicos (celtic) sonaba "electrónico y fuera de
    // sitio" ("suena theremin"). No son parte del arreglo (van en NON_MELODIC_BLACKLIST),
    // así que el AutoDJ los silencia (muted + volumen ~0 por si el secuenciador ignora
    // el mute). Reversible: AUTODJ_SILENCE_MANUAL_DEVICES (inlineado el 2026-10-16: siempre activo) = false.
    ["theremin", "sawblade"].forEach((manualId) => {
        const manualChannel = state.channels?.[manualId];
        if (manualChannel && !manualChannel.muted) {
          manualChannel.muted = true;
          if (typeof setChannelVolume === "function") setChannelVolume(manualId, 0.0001);
          else if (typeof setTrackVolume === "function") setTrackVolume(manualId, 0.0001);
          else manualChannel.volume = 0.0001;
        }
      });

    // Debug: mostrar tracks disponibles (solo en modo debug)
    if (DEBUG_AUTODJ_LOGGING) {
      const allTrackIds = arrangementState.tracks.map(t => t.id).join(", ");
      const melodicIds = melodicTracks.map(t => t.id).join(", ");
      autoDjLog(`Instrumentos: Tracks melódicos detectados: [${melodicIds}] de [${allTrackIds}]`);
    }
  
    if (melodicTracks.length === 0) {
      return;
    }
  
    // 3. Obtener bancos disponibles para el género
    const genreBanks = AUTO_COMPOSER_GENRE_BANKS[genreKey] || AUTO_COMPOSER_GENRE_BANKS.mixed || [primaryInstrument];
    // Lista VACÍA en un electrónico = "género synth puro" A PROPÓSITO (techno/
    // hardtechno/trance/gabber…, ver auto-composer-advanced.js). Antes se rellenaba
    // con [primaryInstrument] → el SLOT arrastraba el banco del género anterior y el
    // fallback lo repartía (medido 07-11: fm-piano goteando en hardtechno). Vacía se
    // queda vacía: sin bancos reales que repartir, los tracks viven de sus presets.
    const esElectronicoSinBancos = genreBanks.length === 0
      && typeof window.isElectronicGenre === "function" && window.isElectronicGenre(genreKey);
    const availableBanks = genreBanks.length > 0 ? genreBanks
      : (esElectronicoSinBancos ? [] : [primaryInstrument]);
  
    // P3: Obtener roles de instrumentos por track (evita asignaciones incorrectas)
    // Ampliado con todos los tracks que antes caían al fallback index%length y
    // recibían bancos sin coherencia (ej. theremin → bass-electric).
    //
    // Para generos electronicos (techno, house, hardtechno, dubstep, etc.):
    // synth_pad/lead/arp PREFIEREN fm-piano/rhodes en vez de violin/cello
    // orquestales. guitar_lead/guitar_rhythm directamente no tienen rol
    // (dejados al fallback de supresion en ensureTrackInstrument).
    const isElectronic = typeof window.isElectronicGenre === "function" && window.isElectronicGenre(genreKey);
    const trackRoles = isElectronic ? {
      // Electronica: proxys de synth (fm-piano/rhodes), NO violin/cello/trumpet
      guitar_lead: ["fm-piano", "rhodes"],
      guitar_rhythm: ["fm-piano", "rhodes"],
      synth_pad: ["rhodes", "fm-piano"],
      pad: ["rhodes", "fm-piano"],
      lead: ["fm-piano", "rhodes"],
      keys: ["rhodes", "fm-piano"],
      instrument: ["fm-piano", "rhodes"],
      bass: ["bass-electric"],
      sub: ["bass-electric"],
      theremin: ["fm-piano", "rhodes"],
      sawblade: ["fm-piano", "rhodes"],
      arp: ["fm-piano", "rhodes"],
      arpeggiator: ["fm-piano", "rhodes"],
      synth_stab: ["fm-piano", "rhodes"],
      stab: ["fm-piano", "rhodes"],
      synth_lead: ["fm-piano", "rhodes"],
      melody: ["fm-piano", "rhodes"],
      chords: ["rhodes", "fm-piano"],
      strings: ["rhodes", "fm-piano"],
      organ: ["rhodes", "fm-piano"],
      ...(window.TRACK_INSTRUMENT_ROLES || {}),
    } : {
      guitar_lead: ["guitar-electric", "guitar-spanish", "violin"],
      guitar_rhythm: ["guitar-electric", "guitar-spanish"],
      synth_pad: ["rhodes", "violin", "cello"],
      pad: ["rhodes", "violin", "cello", "accordion-real"],
      lead: ["guitar-electric", "violin", "trumpet"],
      keys: ["rhodes", "accordion-real", "guitar-spanish", "fm-piano"],
      brass: ["trumpet", "violin"],
      instrument: ["guitar-electric", "guitar-spanish", "rhodes"],
      bass: ["bass-electric", "upright-bass"],
      sub: ["bass-electric"],
      theremin: ["violin", "flute"],
      sawblade: ["violin", "bass-electric"],
      arp: ["rhodes", "accordion-real", "fm-piano", "flute"],
      arpeggiator: ["rhodes", "accordion-real", "fm-piano", "flute"],
      synth_stab: ["accordion-real", "rhodes", "trumpet", "fm-piano"],
      stab: ["accordion-real", "rhodes", "trumpet"],
      synth_lead: ["violin", "trumpet", "guitar-electric"],
      melody: ["violin", "guitar-electric", "rhodes", "flute"],
      chords: ["rhodes", "guitar-spanish", "accordion-real"],
      strings: ["violin", "cello"],
      organ: ["rhodes", "accordion-real"],
      ...(window.TRACK_INSTRUMENT_ROLES || {}),
    };
  
    let assignedCount = 0;
    const instrumentAssignments = {};
    const usedInstruments = new Set(); // Para evitar duplicados cuando sea posible
  
    // 4. Distribuir instrumentos entre tracks basado en roles explícitos
    melodicTracks.forEach((track, index) => {
      const trackId = track.id;
      const trackIdLower = trackId.toLowerCase();
      const currentInstrument = String(state.channels?.[trackId]?.instrument || "").trim().toLowerCase();
  
      // P3: Buscar rol específico para este track
      let selectedInstrument = null;

      // PRIORIDAD MÁXIMA: mapeo EXPLÍCITO por NOMBRE de track
      // (genre-track-instrument-map). Define la asignación de forma estable y correcta
      // (p.ej. arabic: lead→oud, ney→ney) en vez de caer al fallback por índice, que
      // cruzaba instrumentos (lead recibía ney, ney recibía un preset synth) según el
      // orden de los tracks. Esto es lo que hace la asignación "bien definida".
      if (typeof getGenreTrackInstrument === "function") {
        const byName = getGenreTrackInstrument(genreKey, trackId);
        if (byName && byName !== "none") selectedInstrument = byName;
      }

      // Buscar coincidencia exacta o parcial en TRACK_INSTRUMENT_ROLES
      for (const [roleKey, roleBanks] of Object.entries(trackRoles)) {
        if (selectedInstrument) break;
        if (trackIdLower === roleKey || trackIdLower.includes(roleKey)) {
          // Encontrar un banco del rol que esté disponible para el género
          const compatibleBank = roleBanks.find(bank =>
            availableBanks.includes(bank) && !usedInstruments.has(bank)
          );
          if (compatibleBank) {
            selectedInstrument = compatibleBank;
            break;
          }
          // Si no hay compatible sin usar, buscar cualquier compatible
          const anyCompatibleBank = roleBanks.find(bank => availableBanks.includes(bank));
          if (anyCompatibleBank && !selectedInstrument) {
            selectedInstrument = anyCompatibleBank;
            break;
          }
        }
      }
  
      // Fallback: si no hay rol específico, usar lógica original + filtro semántico.
      // Antes: `availableBanks[index % length]` → aleatorio. Ahora intentamos evitar
      // bancos groseramente incompatibles con el track (ej. bass-electric en lead,
      // pad, melody, brass, arp; o guitar/rhodes en bass/sub).
      if (!selectedInstrument) {
        if (index === 0 && !esElectronicoSinBancos) {
          selectedInstrument = primaryInstrument;
        } else if (!esElectronicoSinBancos) {
          // Categorías incompatibles por track
          const isBassBank = (bank) => /bass|sub/i.test(bank);
          const isMelodicTrack = /(lead|pad|melody|arp|brass|stab|theremin|synth_pad|chords|strings|keys|instrument)/i.test(trackIdLower);
          // reese incluido (07-11): la pista Reese del blueprint dnb/dubstep es BAJO
          // pero no casaba aquí → recibía el primer banco melódico del pool (fm-piano).
          const isBassTrack = /(bass|sub|reese)/i.test(trackIdLower) && !/sub_pad|subpad/.test(trackIdLower);
  
          const filterCompatible = (bank) => {
            if (isMelodicTrack && isBassBank(bank)) return false;  // no bass en lead/pad/etc.
            if (isBassTrack && !isBassBank(bank)) return false;    // no melódicos en bass/sub
            return true;
          };
  
          const filteredBanks = availableBanks.filter(filterCompatible);
          const poolToUse = filteredBanks.length > 0 ? filteredBanks : availableBanks;
          const unusedBank = poolToUse.find(bank => !usedInstruments.has(bank));
          selectedInstrument = unusedBank || poolToUse[index % poolToUse.length];
        }
      }

      // Electrónico synth puro sin mapeo explícito para este track: no hay banco que
      // asignar — el track conserva su preset synth. PERO si arrastra un banco de SAMPLE
      // REAL acústico de un género ANTERIOR (celta→acordeón, world→flauta, classical→
      // violín), hay que LIMPIARLO: la pista `instrument` no se poda al cambiar de género
      // (ensure-composer-tracks la excluye a propósito) → el acústico sobrevive y suena
      // bajo el electrónico ("flauta/acordeón en techno"). Vaciar el banco → cae al preset
      // synth del género. Bug real dependiente del ORDEN de géneros (también en directo;
      // en móvil la poda térmica lo silenciaba, por eso solo se oía en el render).
      if (!selectedInstrument) {
        const registeredRealBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
        const arrastraAcusticoReal = esElectronicoSinBancos && currentInstrument
          && Object.prototype.hasOwnProperty.call(registeredRealBanks, currentInstrument);
        if (arrastraAcusticoReal && typeof assignInstrumentToTrack === "function") {
          assignInstrumentToTrack(trackId, "", { batch: true });
          if (DEBUG_AUTODJ_LOGGING) autoDjLog(`Track "${trackId}": limpiado banco acústico rancio "${currentInstrument}" (electrónico ${genreKey})`);
          assignedCount++;
        }
        return;
      }

      usedInstruments.add(selectedInstrument);
  
      const selectedLower = selectedInstrument.toLowerCase();
  
      // Verificar si ya tiene el instrumento correcto
      const isAlreadyCorrect = currentInstrument === selectedLower;
  
      if (!isAlreadyCorrect) {
        if (typeof assignInstrumentToTrack === "function") {
          // batch: diferir invalidate/render/save globales; flush único al final
          assignInstrumentToTrack(trackId, selectedInstrument, { batch: true });
          if (DEBUG_AUTODJ_LOGGING) autoDjLog(`Track "${trackId}": "${currentInstrument || '(vacío)'}" → "${selectedInstrument}"`);
          assignedCount++;
        } else {
          // Fallback: asignar directamente
          if (!state.channels[trackId]) state.channels[trackId] = {};
          state.channels[trackId].instrument = selectedInstrument;
          assignedCount++;
        }
  
        // Aplicar perfil de send (reverb/delay) según tipo de instrumento
        if (typeof applyInstrumentSendProfile === "function") {
          applyInstrumentSendProfile(trackId, selectedInstrument);
        }
      }
  
      // Registrar asignación
      instrumentAssignments[trackId] = selectedInstrument;
    });
  
    // FIX: Tracks como guitar_lead, guitar_rhythm, bass existen en state.channels
    // pero pueden NO estar en arrangementState.tracks (usados solo vía mixer).
    // Si el género es banda, forzar que reciban instrumentos coherentes;
    // si no, al menos evitar que queden con bancos incompatibles semánticamente.
    const ensureTrackInstrument = (trackId, preferredBanks) => {
      const current = String(state.channels?.[trackId]?.instrument || "").toLowerCase().trim();
      // El mapa EXPLÍCITO género→pista manda (jazz.bass = upright-bass, jazz.guitar_lead =
      // trumpet). BUG que arregla esto ("el bajo suena a sinte / no hay trompetas en jazz"):
      // antes esta función usaba SOLO la lista hardcodeada `preferredBanks`, que pone
      // bass-electric / guitar-electric PRIMERO. Resultado:
      //   - bass: si la pista arrastraba bass-electric de otro género, el early-return lo daba
      //     por "compatible" y NUNCA aplicaba upright-bass (que NO está cacheado → caía a synth).
      //   - guitar_lead: la fase A ponía trumpet y aquí se pisaba con guitar-electric.
      // Ahora el instrumento del mapa va PRIMERO en la preferencia, así gana tanto el
      // early-return como el pick. Para géneros donde el mapa coincide con la lista (rock →
      // guitar-electric, etc.) el comportamiento es idéntico al anterior.
      const mappedInstrument = (typeof getGenreTrackInstrument === "function")
        ? String(getGenreTrackInstrument(genreKey, trackId) || "").toLowerCase().trim()
        : "";
      const rankedBanks = [mappedInstrument, ...preferredBanks]
        .filter((bank, index, all) => bank && all.indexOf(bank) === index);
      // El deseado: el del MAPA si su banco está REGISTRADO (aunque aún no esté
      // cargado: la voz pide precarga sola). BUG que arregla ("en blues las
      // guitarras suenan a rock"): blues pide guitar-electric-clean, pero si la
      // clean no estaba cargada EN ESE INSTANTE caía a guitar-electric (la
      // distorsionada que quedó de rock) y nadie lo corregía después → timbre
      // del género anterior para siempre. Fallback: el primero disponible.
      const registeredRealBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      const mappedIsRegistered = mappedInstrument
        && Object.prototype.hasOwnProperty.call(registeredRealBanks, mappedInstrument);
      const desiredBank = (mappedIsRegistered ? mappedInstrument : null)
                || rankedBanks.find((bank) => availableBanks.includes(bank))
                || rankedBanks.find((bank) => bank !== "")
                || null;
      // Si el banco del mapa aún no está disponible, DISPARAR su precarga ya:
      // sin esto, las voces saltan notas hasta que algo lo cargue ("guitarra
      // entrecortada/de mierda tras el reload" — guitar-electric-clean sin cachear).
      if (mappedIsRegistered && !availableBanks.includes(mappedInstrument)
          && typeof window.preloadInstrumentBanks === "function") {
        try { window.preloadInstrumentBanks([mappedInstrument]); } catch (_e) { window.RedDeFallos?.avisar(_e, 'preloadInstrumentBanks'); }
      }
      if (!desiredBank) return;
      if (current === desiredBank) return;  // Ya está bien
      if (typeof assignInstrumentToTrack === "function") {
        assignInstrumentToTrack(trackId, desiredBank, { batch: true });
      } else if (state.channels[trackId]) {
        state.channels[trackId].instrument = desiredBank;
      }
      assignedCount++;
      instrumentAssignments[trackId] = desiredBank;
    };
  
    const isBandGenreNow = typeof window.isBandGenre === "function" && window.isBandGenre(genreKey);
    if (isBandGenreNow) {
      // En géneros banda, guitar_lead/guitar_rhythm DEBEN tener guitar-electric o guitar-spanish.
      ensureTrackInstrument("guitar_lead", ["guitar-electric", "guitar-spanish", "guitar-classical"]);
      ensureTrackInstrument("guitar_rhythm", ["guitar-electric", "guitar-spanish", "guitar-classical"]);
      ensureTrackInstrument("bass", ["bass-electric", "upright-bass"]);
    } else {
      // Para otros géneros, al menos evitar percusión en guitar_*
      const isPercussive = (inst) => /^(timpani|bongo|conga|djembe|drums-)/i.test(inst);
      if (isPercussive(state.channels?.guitar_lead?.instrument || "")) {
        ensureTrackInstrument("guitar_lead", ["guitar-electric", "guitar-spanish", "rhodes", "violin"]);
      }
      if (isPercussive(state.channels?.guitar_rhythm?.instrument || "")) {
        ensureTrackInstrument("guitar_rhythm", ["guitar-electric", "guitar-spanish", "rhodes"]);
      }
    }
  
    // FLUSH único: las asignaciones anteriores corrieron en modo batch (sin
    // invalidar caché de render ni guardar a storage). Hacerlo UNA vez aquí evita
    // repetir ese trabajo N veces (era el bloqueo de ~580ms que cortaba el audio
    // al cambiar de género). Si nada cambió, no hay nada que refrescar.
    if (assignedCount > 0 && typeof flushArrangementInstrumentChanges === "function") {
      flushArrangementInstrumentChanges();
    }

    if (DEBUG_AUTODJ_LOGGING) {
      if (assignedCount > 0) {
        const uniqueInstruments = [...new Set(Object.values(instrumentAssignments))];
        autoDjLog(`Instrumentos: Género "${genreKey}" → ${assignedCount} tracks asignados con: ${uniqueInstruments.join(", ")}`);
      } else {
        autoDjLog(`Instrumentos: Género "${genreKey}" → Todos los tracks ya tienen instrumentos correctos`);
      }
    }
  }

  window.syncGenreInstrumentsToMelodicTracks = syncGenreInstrumentsToMelodicTracks;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] syncGenreInstrumentsToMelodicTracks cargado');
})();
