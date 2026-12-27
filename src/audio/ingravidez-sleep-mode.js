/**
 * SUB-MODO "SUEÑO" DE INGRAVIDEZ
 *
 * "Sueño" es un género VIRTUAL seleccionable que HEREDA toda la maquinaria de
 * ingravidez (tempo/escala/drone/atmósfera/reverb/journey) SIN duplicar nada de
 * config: el setter de género reescribe 'sueno' → 'ingravidez' y enciende el flag
 * state.autoComposerSuenoMode, de modo que los ~500 lookups por género ven
 * 'ingravidez' tal cual. Lo ÚNICO que cambia es que aplanamos el "viaje épico"
 * (clímax, oleadas de 8 compases, disonancia, truenos/whoosh) para convertirlo en
 * un colchón monótono e hipnótico apto para DORMIR.
 *
 * Lo consultan vía window.isIngravidezSleepMode():
 *   - get-macro-phase-profile  → aplana la curva de energía (sin valle/clímax)
 *   - reroll-song-variation    → fuerza una receta plana y consonante
 *   - atmosphere-layer         → quita truenos y los whoosh de despegue/aterrizaje
 *   - refresh-managed-clip-midi→ aplana las oleadas épicas del colchón
 *   - mastering-chain          → más compresión / techo más bajo (sin picos)
 *
 * Reversible: con el flag apagado, ingravidez se comporta como siempre (modo viaje).
 */
(function() {
  'use strict';

  function isIngravidezSleepMode() {
    const st = window.state;
    if (!st || !st.autoComposerSuenoMode) return false;
    // Cinturón de seguridad: el modo sueño SOLO aplica sobre ingravidez (el género
    // del que hereda). Si el flag quedara activo con otro género (p.ej. una rotación
    // automática), no aplanamos ese otro género por error.
    return String(st.autoComposerGenre || '').toLowerCase() === 'ingravidez';
  }
  // ── MOTIVO DE FAMILIA (2026-08-24): la seña común de ingravidez y sus hijos ────
  // Cuatro notas en semitonos desde la tónica: tónica → quinta → octava → quinta
  // (la llamada que sube y se queda flotando, sin resolver — ingravidez en cuatro
  // notas). Cada hijo la dice a su manera: ingravidez/sueño como aparición del lead
  // (rama 'familia' en GhostPhrase, raleada en sueño), órbita en el sonar Nostromo
  // (el ping cae quinta→tónica, el mismo intervalo). No es la firma C-A-D-E de
  // palimpsesto: esta es de la casa ingravidez.
  window.INGRAVIDEZ_MOTIVO_FAMILIA = [0, 7, 12, 7];

  // ── RELOJ DE PARED (2026-08-24): sueño es el único género donde importa la HORA ──
  // Es música para dormirse: a los ~45 min el oyente debería estar dormido y la
  // melodía sobra — todo canto es un riesgo de despertarlo. Se cronometra el tiempo
  // REAL con el modo activo (Date.now, no compases: aquí el reloj correcto es el de
  // la almohada — la excepción consciente a unidades-musicales-vs-reloj-de-pared) y
  // pasado el umbral entra la NOCHE PROFUNDA: el lead calla del todo (solo colchón,
  // cuna y respiración binaural). Salir del modo resetea. OJO radio/pre-render: el
  // render offline corre más rápido que la pared, así que allí el gate NO se activa —
  // se detecta porque la radio apunta window.audioCtx a un OfflineAudioContext
  // (render-ahead-probe hace audioCtx = offlineCtx al construir el grafo).
  // Knob: window.SUENO_MINUTOS (def 45; 0 = sin noche profunda… es decir, nunca).
  let suenoDesdeMs = null;
  // La canción con la que se entró en sueño: la noche cuenta sus canciones desde ahí (ver LA NOCHE EN ORDEN).
  let cancionDeEntrada = null;
  // Minutos de pared con el modo sueño activo (0 fuera de él). UN solo reloj para todo lo que
  // depende de la hora: la noche profunda de aquí y la CALMA de abajo.
  function minutosDormido() {
    if (!isIngravidezSleepMode()) { suenoDesdeMs = null; cancionDeEntrada = null; return 0; }
    if (suenoDesdeMs == null) suenoDesdeMs = Date.now();
    return (Date.now() - suenoDesdeMs) / 60000;
  }
  function cancionDeLaNoche() {
    if (!isIngravidezSleepMode()) { cancionDeEntrada = null; return 0; }
    const contador = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    if (cancionDeEntrada == null || contador < cancionDeEntrada) cancionDeEntrada = contador;
    return contador - cancionDeEntrada;
  }
  window.suenoNocheProfunda = function () {
    const minutosEnSueno = minutosDormido();
    if (!isIngravidezSleepMode()) return false;
    const ctx = window.audioCtx;
    if (ctx && typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) return false;
    const minutos = Number.isFinite(Number(window.SUENO_MINUTOS)) ? Number(window.SUENO_MINUTOS) : 45;
    if (minutos <= 0) return false;
    return minutosEnSueno > minutos;
  };

  // LA CALMA QUE BAJA (2026-10-08, "más efectos hipnóticos que te hipnoticen y te duerman").
  // Quien se duerme no respira ni late igual a los dos minutos que a los cuarenta: el pulso y la
  // respiración BAJAN. Si los ritmos corporales del género (el latido de la atmósfera, la
  // respiración de 0,1 Hz de la capa psicoactiva) bajan con él, el oyente tiende a seguirlos
  // —arrastre, el mismo principio que la coherencia cardíaca a 6/min—. 0 al entrar en sueño,
  // 1 a los `minutosDeRampa`, con curva suave (smoothstep: ni arranca ni llega de golpe).
  // En el render offline también vale: es reloj de PARED, y la radio va a tiempo real.
  // Ajuste: window.RelojDeSueno.ajustes.minutosDeRampa (def 40; 0 = sin descenso).
  const ajustesDelReloj = { minutosDeRampa: 40 };
  // LA ENTRADA (2026-10-25, el usuario: «la primera fase también es muy importante, que esté cómodo… riesgo: que
  // se aburra a los tres minutos y nunca llegue a la segunda fase»). Los primeros minutos eran los MÁS POBRES de
  // la noche: la cara salía del contador global (la primera podía ser la profunda, casi silencio, o la
  // hipnagogia, la inquietante), la melodía ya estaba raleada al 40 % y un tercio de sus clips mudos, y la nana
  // nunca sonaba en el primer tramo. Una relajación guiada hace lo contrario: primero da algo a lo que
  // agarrarse y después lo suelta. 1 al entrar, 0 a los 15 minutos (smoothstep).
  const MINUTOS_DE_ENTRADA = 15;
  // LA NOCHE EN ORDEN: la ligera abre (la más melódica: dórica, nostalgia), la hipnagogia es el umbral, luego
  // el descanso y el sueño vívido. Cuenta desde que se entra en sueño, no desde el contador global.
  const ORDEN_DE_LA_NOCHE = ['sueno-ligero', 'sueno-hipnagogia', 'sueno-profundo', 'sueno-rem'];
  window.RelojDeSueno = {
    ajustes: ajustesDelReloj,
    minutos: minutosDormido,
    cancionDeLaNoche,
    entrada() {
      const avance = Math.max(0, Math.min(1, minutosDormido() / MINUTOS_DE_ENTRADA));
      return 1 - avance * avance * (3 - 2 * avance);
    },
    recetaDeLaNoche() {
      const recetas = Array.isArray(window.SUENO_RECIPES) ? window.SUENO_RECIPES : [];
      const cancion = cancionDeLaNoche();
      const nombre = ORDEN_DE_LA_NOCHE[cancion % ORDEN_DE_LA_NOCHE.length];
      const receta = recetas.find((candidata) => candidata.name === nombre) || recetas[0] || null;
      // LA PRIMERA, LUMINOSA Y CÁLIDA (2026-10-25, el usuario: «un poco más luminoso y cálido en la fase 1»). La
      // ligera que abre la noche va en MIXOLIDIO: tercera mayor —la luz— con la séptima menor que la deja en
      // música vieja de pueblo y no en canción. Las ligeras que vuelven luego, ya dentro, siguen en dórico.
      if (cancion === 0 && receta && receta.name === 'sueno-ligero') return { ...receta, scale: 'mixolydian', emocion: 'amor' };
      return receta;
    },
    calma() {
      const rampa = Number(ajustesDelReloj.minutosDeRampa);
      if (!Number.isFinite(rampa) || rampa <= 0) return 0;
      const avance = Math.max(0, Math.min(1, minutosDormido() / rampa));
      return avance * avance * (3 - 2 * avance);
    },
  };

  // CLAVE DE TABLA PARA LOS GÉNEROS VIRTUALES. sueño y órbita se reescriben a
  // 'ingravidez' en el setter —heredan sus ~500 lookups a propósito—, así que cualquier
  // tabla consultada con state.autoComposerGenre NUNCA ve 'sueno' ni 'orbita': si alguien
  // escribió ahí un perfil para ellos, queda inerte. Ya había pasado con el espacio
  // (RETURN_PROFILES.sueno, r356) y con tres tablas más: GENRE_BANKS,
  // GENRE_INSTRUMENT_IDENTITY y RHYTHM_VOICE_PROFILES.
  // Este helper devuelve la clave virtual SOLO si la tabla tiene entrada para ella; si no,
  // la de siempre. Así añadir un perfil de sueño a cualquier tabla basta para que se
  // aplique, y quitarlo devuelve el comportamiento heredado.
  // MISMO CINTURÓN QUE isIngravidezSleepMode/isIngravidezOrbitaMode (arriba): los flags de
  // modo solo se ENCIENDEN, y el único sitio que los apaga al elegir otro género es el
  // handler del select Pro — no lo hacen radio, pre-render, playlists, presets, snapshots,
  // modos firma ni control remoto. Sin esta comprobación, un flag olvidado hacía que un
  // techno pidiese las tablas por la clave 'sueno' y sonara con el ney y el arpa. Las dos
  // funciones hermanas ya lo llevaban con su comentario; esta se quedó sin él.
  window.claveGeneroVirtual = function claveGeneroVirtual(tabla, genero) {
    if (!tabla) return genero;
    const st = window.state || {};
    const generoVivo = String(st.autoComposerGenre || '').toLowerCase();
    // PALIMPSESTO HARD: mismo mecanismo que sueño/órbita pero sobre otro tronco — el setter
    // lo reescribe a "palimpsesto" y enciende autoComposerPalimpsestoDuro, así que
    // state.autoComposerGenre nunca vale 'palimpsesto-hard' y cualquier fila que una tabla
    // le dedique sería inalcanzable (el bug que ya se cazó con órbita, y por eso esta
    // función existe). Solo devuelve la clave dura si la tabla la tiene.
    if (generoVivo === 'palimpsesto') {
      return (st.autoComposerPalimpsestoDuro && tabla['palimpsesto-hard']) ? 'palimpsesto-hard' : genero;
    }
    if (generoVivo === 'industrial') return (st.autoComposerTallerMode && tabla.taller) ? 'taller' : genero;
    if (generoVivo === 'world') return (st.autoComposerAsiaMode && tabla.asia) ? 'asia' : genero;
    if (generoVivo === 'reggae') return (st.autoComposerDubMode && tabla.dub) ? 'dub' : genero;
    if (generoVivo !== 'ingravidez') return genero;
    if (st.autoComposerSuenoMode && tabla.sueno) return 'sueno';
    if (st.autoComposerOrbitaMode && tabla.orbita) return 'orbita';
    return genero;
  };

  // EL GÉNERO QUE VE EL OYENTE (2026-10-29, el usuario: «cuando selecciono sueño u órbita
  // siempre pone que es ingravidez»). El setter reescribe el estado a 'ingravidez' y deja el
  // modo en un flag; la portada (simple-mode) ya lo deshacía a mano, pero el selector Pro
  // (refresh-controls) y el mando (mobile-dj) pintaban el estado crudo. UN dueño del nombre:
  // fusión a la vista (director-de-fusion) y, si es ingravidez con modo, su nombre virtual.
  window.generoALaVista = function generoALaVista(genero) {
    const conFusion = (window.DirectorDeFusion && typeof window.DirectorDeFusion.generoALaVista === 'function')
      ? window.DirectorDeFusion.generoALaVista(genero) : genero;
    const st = window.state || {};
    if (String(conFusion || '').toLowerCase() === 'industrial' && st.autoComposerTallerMode) return 'taller';
    if (String(conFusion || '').toLowerCase() === 'world' && st.autoComposerAsiaMode) return 'asia';
    if (String(conFusion || '').toLowerCase() === 'reggae' && st.autoComposerDubMode) return 'dub';
    // Palimpsesto Hard vive como 'palimpsesto' + flag duro (2026-11-20, el usuario: «palimpsesto hard sale como palimpsesto»).
    if (String(conFusion || '').toLowerCase() === 'palimpsesto' && st.autoComposerPalimpsestoDuro === true) return 'palimpsesto-hard';
    if (String(conFusion || '').toLowerCase() !== 'ingravidez') return conFusion;
    if (st.autoComposerSuenoMode) return 'sueno';
    if (st.autoComposerOrbitaMode) return 'orbita';
    return conFusion;
  };

  window.isIngravidezSleepMode = isIngravidezSleepMode;

  // Receta ÚNICA de sueño: lo más lento (bpm hacia el suelo del rango 48-66),
  // plano (energy/intensity bajos) y consonante (dissonance 0, sin ecos a tritono)
  // posible. Pisa la rotación de recetas de ingravidez (nocturno/amanecer/abismo/
  // dub/psiconauta), que metían swells, disonancia y derivas — contrarios al sueño.
  window.INGRAVIDEZ_SLEEP_RECIPE = {
    name: 'sueno', bpm: [0.00, 0.18], energy: 0.58, intensity: 0.55, progression: 'drone',
    ghost: {
      presenceLo: 0.14,
      presenceHi: 0.28,
      drift: 0.10,
      dissonance: 0.0,
      sleepMotif: true,
      motifEveryBars: 8,
      breath: 0.10,
    },
  };

  // CICLOS DE SUEÑO (petición 07-06: "que las propias canciones parezcan
  // sueños"): en vez de UNA receta plana, la noche rota por sus fases reales —
  // ligero → profundo → REM — cada una con su carácter onírico, usando el
  // arsenal fantasmal de ingravidez SIN despertar a nadie (todo flojo y lento):
  //   ligero   — la deriva suave del quedarse dormido; el motivo vuelve entero.
  //   profundo — casi silencio; notas contadas que se derriten (melt).
  //   REM      — el sueño vívido: deriva alta, notas que se DERRITEN, ecos
  //              fantasma, y el motivo vuelve MAL RECORDADO más a menudo
  //              (motifShifts = la memoria falsa del sueño); un roce disonante
  //              muy leve = la lógica extraña de los sueños.
  // El reroll rota por songCounter en ese orden. Knob: SUENO_CYCLES=false
  // recupera la receta única plana.
  // Presencias y densidades A LA MITAD (oído 2026-07-10 "muy denso, necesita más
  // espacios, que respire"): el motivo vuelve menos a menudo y con menos notas;
  // el silencio ES parte de la música de dormir.
  // ESCALA MODAL POR FASE (07-29). Dirección del usuario: "canciones lejanas de pueblos
  // olvidados, añoranza de volver… y a la vez calidez y confort", más "incitar el sueño y
  // en él un viaje astral casi, sueños lúcidos, confianza y bienestar".
  // Lo que da esa sensación no es el timbre sino el MODO: el dórico suena a música
  // anterior al sistema mayor/menor, a algo recordado a medias. El mayor lo rompería al
  // instante — suena a canción, no a memoria.
  // Una por fase de sueño, y el reparto no es decorativo:
  //   ligero  → DÓRICO + nostalgia. La entrada: menor pero con la 6ª mayor, que es lo que
  //             impide que suene a tristeza cerrada. Añoranza, no duelo.
  //   profundo→ MENOR + serenidad. El descanso, sin color que llame la atención.
  //   REM     → LIDIO + asombro. El viaje: la 4ª aumentada es LA nota de flotar y de lo
  //             maravilloso. Se probó frigio y se descartó — su 2ª menor suena inquietante
  //             y el usuario pide confianza y bienestar, no desasosiego. Lidio es asombro
  //             LUMINOSO, que es lo que distingue un sueño lúcido de una pesadilla.
  // UNA VOZ POR FASE (2026-12-17, crítica de sueño: las cuatro sonaban con el mismo cello solista y otro cello en las
  // cuerdas, y la dirección del 07-29 —flauta, arpa, el ney— no sonaba). La ligera abre con la travesera en su octava
  // grave (cálida, sin el soplo agudo que pincha); la hipnagogia, con el clarinete en su registro grave, velado e
  // inquietante —el ney no cabe: su banco empieza en Si4 y el techo de sueño es Mi5—; la profunda se queda el cello,
  // con las cuerdas en conjunto para no doblarlo; el REM, el violín (el usuario: el veto del 09 era del banco de
  // entonces, «podemos probarlos»).
  window.SUENO_RECIPES = [
    { name: 'sueno-ligero', bpm: [0.02, 0.2], energy: 0.6, intensity: 0.56, progression: 'drone', scale: 'dorian', emocion: 'nostalgia', lead: 'transverse-flute',
      sleepStage: 'light',
      ghost: { presenceLo: 0.14, presenceHi: 0.24, drift: 0.18, melt: 0.34, dissonance: 0.01, sleepMotif: true, motifEveryBars: 12, breath: 0.42 } },
    // presencia 0.04→0.12 de suelo (2026-07-08, "ha desaparecido todo resquicio de
    // melodías"): con 0.04-0.12 y motivo cada 12 compases (~90s a este tempo), la
    // fase profunda —1 de cada 3 canciones, ~4 min— era silencio total salvo drone,
    // y lo único audible quedaba siendo la capa psicoactiva. Sigue siendo la fase
    // más quieta (la mitad que ligero), pero el motivo EXISTE cuando vuelve.
    { name: 'sueno-profundo', bpm: [0.0, 0.12], energy: 0.5, intensity: 0.48, progression: 'drone', scale: 'minor', emocion: 'serenidad', lead: 'cello', bancos: { strings: 'strings-ensemble' },
      sleepStage: 'deep',
      ghost: { presenceLo: 0.11, presenceHi: 0.17, drift: 0.05, melt: 0.26, dissonance: 0.0, sleepMotif: true, motifEveryBars: 16, breath: 0.58 } },
    { name: 'sueno-rem', bpm: [0.05, 0.22], energy: 0.62, intensity: 0.58, progression: 'drone', scale: 'lydian', emocion: 'asombro', lead: 'violin',
      sleepStage: 'rem',
      ghost: { presenceLo: 0.15, presenceHi: 0.28, drift: 0.36, melt: 0.6, dissonance: 0.05, sleepMotif: true, motifEveryBars: 8, breath: 0.4, orbitChance: 0.05 } },
    // HIPNAGOGIA — la cuarta cara (07-29): "también inquietante un poco". Los sueños no
    // son solo bienestar; el momento de caer tiene algo extraño, imágenes que no encajan.
    // Aquí SÍ el FRIGIO, que descarté para REM por inquietante: es exactamente lo que se
    // busca cuando se busca a propósito. Su 2ª menor da ese desasosiego suave de "esto no
    // es del todo un buen sueño", y la disonancia sube a 0.09 — todavía lejos del 0.16 de
    // órbita, porque inquietar no es alarmar: quien escucha esto se está durmiendo.
    // Motivo más raro y espaciado (cada 14 compases) y drift alto: las frases se van sin
    // terminar, que es como se recuerda un sueño.
    { name: 'sueno-hipnagogia', bpm: [0.02, 0.16], energy: 0.54, intensity: 0.52, progression: 'drone', scale: 'phrygian', emocion: 'nostalgia', lead: 'clarinet',
      sleepStage: 'light',
      ghost: { presenceLo: 0.12, presenceHi: 0.22, drift: 0.44, melt: 0.5, dissonance: 0.09, sleepMotif: true, motifEveryBars: 14, breath: 0.5 } },
  ];

  // Movimiento lento y estable por cancion/compas. No crea nodos ni temporizadores:
  // solo da a los orquestadores una "personalidad" suave para que sueno no sea una
  // copia plana de ingravidez ni repita exactamente el mismo lamento entre canciones.
  window.getIngravidezSleepMotion = function getIngravidezSleepMotion(ref) {
    const st = window.state || {};
    const song = Math.max(0, Math.round(Number(st.autoComposerSongCounter) || 0));
    const bar = Math.max(0, Math.round(Number(ref) || 0));
    const phase = song * 17 + bar;
    const stages = ['light', 'deep', 'rem'];
    // LA ETAPA LA MANDA LA RECETA, no un contador paralelo. Había DOS relojes: el reroll
    // rota SUENO_RECIPES (4 entradas) y esto rotaba 3 etapas, así que a partir de la cuarta
    // canción la receta "ligera" tocaba con la densidad y el melt de "profundo". Cada receta
    // ya declara su `sleepStage` y era dato muerto: el único consumidor
    // (refresh-managed-clip-midi) lee `motion.stage`. Leyéndolo de aquí, los dos relojes son
    // el mismo por construcción y añadir una quinta receta no vuelve a descuadrarlo.
    const recetaActiva = (typeof window.getActiveSongRecipe === 'function')
      ? window.getActiveSongRecipe() : null;
    const etapaDeLaReceta = String(recetaActiva?.sleepStage || '').toLowerCase();
    const stage = stages.includes(etapaDeLaReceta) ? etapaDeLaReceta : stages[song % stages.length];
    const stageIdx = stage === 'deep' ? 1 : (stage === 'rem' ? 2 : 0);
    const motifMaps = {
      light: [0, 0, -2, 0, 2, 0, -5, 0],
      deep: [0, 0, 0, -5, 0, 0, -7, 0],
      rem: [0, -2, 2, -5, 0, 3, -2, 0],
    };
    const droneMaps = {
      light: [0, 0, 7, 0, 5, 0, 0, -2],
      deep: [0, 0, -12, 0, -7, 0, 0, -5],
      rem: [0, 7, 0, 5, -2, 0, 9, 0],
    };
    const motifShifts = motifMaps[stage];
    const droneDegrees = droneMaps[stage];
    const slowBreath = 0.88 + 0.12 * Math.sin(phase * (stage === 'deep' ? 0.035 : 0.055));
    return {
      stage,
      stageIdx,
      breath: slowBreath,
      motifShift: motifShifts[Math.floor(phase / 8) % motifShifts.length],
      droneDegree: droneDegrees[Math.floor(phase / 16) % droneDegrees.length],
      density: stage === 'deep' ? 0.36 : (stage === 'rem' ? 0.6 : 0.48),   // respira, pero no desaparece
      melt: stage === 'rem' ? 0.62 : (stage === 'deep' ? 0.3 : 0.38),
      naturalRate: stage === 'deep' ? 0.52 : (stage === 'rem' ? 0.82 : 0.68),
      spectral: stage === 'rem' ? 0.75 : (stage === 'deep' ? 0.38 : 0.52),
      shade: (song + Math.floor(bar / 8)) % 3,
    };
  };

  // Bancos NO aptos para dormir: ataque percusivo metálico (campanas/mallets) que
  // tintinea, o cañas penetrantes — desvelan. Se filtran de las paletas de sección y
  // de lead en modo sueño, dejando solo timbres sostenidos y suaves (cello/flauta/arpa).
  const BANCOS_NO_SUENO = ['glass', 'kalimba', 'vibraphone', 'vibes', 'tubular-bells', 'bagpipe', 'bell', 'celesta'];
  window.filtrarBancosSueno = function filtrarBancosSueno(banks) {
    if (!Array.isArray(banks) || !isIngravidezSleepMode()) return banks;
    const suaves = banks.filter((b) => !BANCOS_NO_SUENO.includes(String(b).toLowerCase()));
    return suaves.length ? suaves : banks; // nunca dejar la sección sin banco
  };

  window.ensureIngravidezSleepCradleForClip = function ensureIngravidezSleepCradleForClip(clip) {
    if (!clip || !isIngravidezSleepMode()) return false;
    const trackId = String(clip.trackId || '').toLowerCase();
    if (!trackId || /kick|snare|hihat|clap|tom|drum|perc|bass|sub|808/.test(trackId)) return false;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === 'function'
      ? window.getMidiClip(clip.midiClipId)
      : null;
    if (!midiClip) return false;
    const st = window.state || {};
    const SPB = window.STEPS || 16;
    const motion = typeof window.getIngravidezSleepMotion === 'function'
      ? window.getIngravidezSleepMotion(Number(clip.startBar) || 0)
      : { stage: 'light', breath: 1, droneDegree: 0 };
    const clipSteps = Math.max(SPB, Math.round((Number(clip.durationBars) || 1) * SPB));
    // INVERSIÓN LENTA (07-23 "SleepCradle se repite mucho — inversión de acordes, no más notas"):
    // la cuna rota raíz → 5ª → 4ª cada 16 compases — el drone SE MUEVE sin dejar de ser cuna
    // (movimiento de bajo lentísimo, hipnótico). Determinista por posición.
    const inversionCuna = [0, 7, 5][Math.floor(Math.max(0, Number(clip.startBar) || 0) / 16) % 3];
    let pitch = (Number(st.autoComposerBandChordRoot) || Number(st.autoComposerPhraseRoot) || 48)
      + Number(motion.droneDegree || 0) + inversionCuna;
    const isStringWarm = /strings|violin|cello/.test(trackId);
    const lo = isStringWarm ? 48 : 40;
    const hi = isStringWarm ? 67 : 62;
    while (pitch > hi) pitch -= 12;
    while (pitch < lo) pitch += 12;
    const vel = String(motion.stage || 'light') === 'deep' ? 22 : 28;
    const trace = {
      generator: 'SleepCradle',
      role: `sleep-cradle:${trackId}`,
      meta: String(motion.stage || 'light'),
      genre: st.autoComposerGenre || 'ingravidez',
      scale: st.autoComposerScale || '',
      source: 'ingravidez-sleep-mode',
    };
    if (Array.isArray(midiClip.notes) && midiClip.notes.length > 0) {
      if (!midiClip.__compositionTrace && !clip.__compositionTrace) {
        midiClip.__compositionTrace = trace;
        clip.__compositionTrace = trace;
        return true;
      }
      return false;
    }
    const note = typeof window.createMidiNote === 'function'
      ? window.createMidiNote(pitch, 0, Math.max(SPB * 2, clipSteps - 1), Math.round(vel * Number(motion.breath || 1)))
      : { pitch, startStep: 0, durationSteps: Math.max(SPB * 2, clipSteps - 1), velocity: Math.round(vel * Number(motion.breath || 1)), selected: false };
    midiClip.notes = [note];
    midiClip.length = clipSteps;
    midiClip.modifiedAt = Date.now();
    midiClip.__compositionTrace = trace;
    clip.__compositionTrace = trace;
    return true;
  };
})();
