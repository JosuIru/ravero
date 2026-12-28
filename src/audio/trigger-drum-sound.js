/**
 * AUTO-MIGRATED: triggerDrumSound (Fase 3)
 */
(function() {
  'use strict';

  // BOLSILLO (pocket) POR GÉNERO — micro-desplazamientos por pieza en ms. La snare
  // "laid-back" (tarde) del lofi/hiphop/soul y los hats empujando (pronto) en funk son
  // lo que separa la rejilla perfecta de "lo toca alguien". Positivo = retrasa,
  // negativo = adelanta. Jitter humano ±1.5 ms por golpe. kick SIEMPRE en rejilla
  // (es el ancla).
  const GENRE_POCKET_MS = {
    lofi: { snare: 12, hihat: 4 },
    hiphop: { snare: 10, hihat: 3 },
    trap: { snare: 8 },
    soul: { snare: 9, hihat: 3 },
    jazz: { snare: 6, hihat: 3 },
    blues: { snare: 7 },
    bossanova: { snare: 6 },
    reggae: { snare: 8 },
    funk: { snare: 3, hihat: -5 },
    funkrock: { hihat: -4 },
    // ── Géneros cuyo pocket ES su carácter y caían a 0 (batería clavada) ──
    // Ojo con el signo: positivo = detrás del pulso (relajado), negativo = delante
    // (urgente). Todos los que van delante se quedan en -3 como mucho: el colchón del
    // schedule son 10 ms y pasarse adelanta el golpe fuera de la ventana.
    punk: { snare: -3, hihat: -2 },        // urgencia: la caja empuja el tempo
    ska: { snare: -2, hihat: -3 },         // el skank tira hacia delante
    grunge: { snare: 8 },                  // lo contrario del punk: arrastrado, pesado
    gypsyswing: { snare: -3, hihat: -2 },  // "la pompe" no se sienta en el pulso
    balkanbeats: { snare: -3, hihat: -2 }, // fanfarria en vivo, siempre encima
    celtic: { snare: -2 },                 // el bodhrán va delante en los reels
    salsa: { snare: -2, hihat: -2 },       // la percusión latina empuja la clave
    latin: { snare: -2 },
    afrobeats: { snare: 5, hihat: 2 },     // laid back suave, sin llegar al hiphop
  };
  function getDrumPocketSeconds(soundOrType) {
    const genre = String(window.state?.autoComposerGenre || "").toLowerCase();
    const pocket = GENRE_POCKET_MS[genre];
    if (!pocket) return 0;
    const raw = String(soundOrType || "").toLowerCase();
    const pieza = raw.startsWith("hihat") || raw === "hat" ? "hihat"
      : (raw.startsWith("snare") ? "snare" : raw);
    const base = pocket[pieza] || 0;
    if (!base) return 0;
    const jitter = (AzarDeAudio.tirar() - 0.5) * 3; // ±1.5 ms
    // El offset máximo negativo (-5 ms) nunca supera el colchón de +10 ms del schedule.
    return (base + jitter) / 1000;
  }

  // Rol de la sección de percusión de mano para un nombre de pieza del secuenciador (null = pieza
  // que no es de la batería: bajo, riser, texturas industriales… siguen su camino de siempre).
  function rolDePercusionDeMano(sound) {
    const pieza = String(sound || "").toLowerCase();
    if (/clap/.test(pieza)) return "clap";
    if (/(snare|rim|sidestick)/.test(pieza)) return "snare";
    if (/hat/.test(pieza)) return /open/.test(pieza) ? "hihatOpen" : "hihat";
    if (/crash/.test(pieza)) return "crash";
    if (/ride/.test(pieza)) return "ride";
    if (/tom/.test(pieza)) return "tom";
    if (/^kick$/.test(pieza)) return "kick";
    return null;
  }

  function triggerDrumSound(sound, velocity = 1, extraParams = {}) {
    if (!audioCtx) return false;

    // RESPETAR EL MUTE DEL MEZCLADOR (comportamiento profesional). La batería real, el
    // worklet y el bajo four-on-floor se disparan por buses/worklets DIRECTOS que se
    // saltan los faders del mezclador → mutear kick/snare/hihat/clap/bass NO los callaba
    // (y cortar el gain del drumsBus tampoco vale: el lazo de loudness lo revierte). Ahora
    // el DISPARO no suena si el canal de control de esa pieza está muteado. Cubre TODAS las
    // rutas porque está al principio.
    if ((typeof state !== 'undefined') && state && state.channels) {
      const s = String(sound || '').toLowerCase();
      const controlChannel =
        /clap/.test(s) ? 'clap'
        : /(snare|rim|sidestick|noise)/.test(s) ? 'snare'
        : /(hat|cymbal|crash|ride|shaker|tamb|cabasa|cowbell|clave|maraca)/.test(s) ? 'hihat'
        : /(bass|sub|reese|wobble|808|distorted)/.test(s) ? 'bass'
        : 'kick';
      const ch = state.channels[controlChannel];
      if (ch && ch.muted) return false;
      // ÓRBITA sin bajo de PASOS ("golpes con un palo a la cuerda"): el bajo del
      // modo es el CLIP MIDI synth; el disparo drum-like del canal bass es el thump
      // monótono. applyOrbitaDrums vacía el patrón, pero los motores de mutación
      // (genetic/creativity/seed) lo RE-SIEMBRAN entre compases y colaba golpes
      // hasta la siguiente limpieza — esta puerta lo corta en el disparo, a prueba
      // de re-siembras. Knob de vuelta: ORBITA_STEP_BASS (inlineado el 2026-10-16: siempre activo) = true.
      if ((controlChannel === 'bass')
          && typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) {
        return false;
      }
      // TACET DE CONJUNTO (Fase 3, "final compuesto" + "sorpresa"): en el último compás de la
      // canción (__songFinalTacet: la cadencia final respira sin batería) o en el compás de
      // stop-time sembrado (__songDrumTacet: la banda calla y el lead canta solo), la batería
      // NO dispara. El BAJO se salva: sostiene la tónica del acorde final. Lo arma run-bar.
      if (controlChannel !== 'bass' && (state.__songFinalTacet === true || state.__songDrumTacet === true)) {
        return false;
      }
      // INTRO LIBRE (2026-08-23, dramaturgia étnica): en árabe/india/flamenco la pieza real
      // EMPIEZA sin percusión — taqsim, alap, la guitarra sola — y el ritmo entra como evento.
      // Aquí el iqa/tabla empezaba en el compás 1 con la intensidad bajada, que no es lo
      // mismo. Lo arma run-bar (state.__introLibre) en la fase intro; el bajo se salva
      // (sostiene el bordón).
      if (controlChannel !== 'bass' && state.__introLibre === true) {
        if (window.__introLibreStats) window.__introLibreStats.callados += 1;
        return false;
      }
      if (window.__introLibreStats && controlChannel !== 'bass') {
        const faseStats = String(state.autoComposerMacroPhase || '?');
        window.__introLibreStats.porFase[faseStats] = (window.__introLibreStats.porFase[faseStats] || 0) + 1;
      }
      // BUILD QUE SE OYE (r185): la batería también sube en el build y se retira en el break —
      // el mismo multiplicador de fase que los melódicos (banda entera a una).
      if (state.autoComposerEnabled && Number.isFinite(Number(state.__phaseEnergyVelMul))) {
        velocity *= Number(state.__phaseEnergyVelMul);
      }
      // DESPEDIDA (run-bar ENDING_GESTURE): la batería se apaga con el resto en los últimos
      // compases — si no, el fade de los melódicos queda desmentido por un kick a tope.
      if (state.autoComposerEnabled && Number.isFinite(Number(state.__despedidaVelMul))) {
        velocity *= Number(state.__despedidaVelMul);
      }
    }

    // PERCUSIÓN DE MANO ANTES DEL KIT (2026-10-28, ficha de latin contra sus referencias: el bus de batería
    // 15 dB bajo la música y ni una conga). La conga/bongó (latin, salsa) y el djembé (afrobeats, world) viven en
    // latin-percussion.js y se preguntan en triggerKick/triggerSnare/triggerHat… pero el secuenciador entra por
    // AQUÍ y, con el kit real activo —y lo está en todos los de banda—, se iba al kit de rock dos líneas más abajo
    // sin pasar por ellos: medido, 54 bombos y 73 cajas de muestra en 20 s de son cubano, 0 congas. El gancho va
    // delante del kit, con el mismo reparto de roles que ya hace maybeTriggerLatinDrum (los que no existen en
    // la sección de mano —palmada, platos, toms— los suprime él). Sin knob (tope de 693): se juzga de oído.
    if (typeof window.maybeTriggerLatinDrum === "function"
        && typeof window.latinPercActive === "function" && window.latinPercActive()) {
      const rolDeMano = rolDePercusionDeMano(sound);
      if (rolDeMano && window.maybeTriggerLatinDrum(rolDeMano, audioCtx.currentTime + 0.01 + getDrumPocketSeconds(sound), velocity)) return true;
    }

    // BATERÍA REAL (opcional): si está activada y hay sample real para esta pieza
    // (kick/snare/hihat/crash...), reproducirlo en vez del synth. Las piezas sin sample
    // (ride/tom/perc) caen al synth de abajo como siempre.
    if (typeof realDrumsActiveNow === "function" && realDrumsActiveNow()
        && typeof triggerRealDrumSample === "function"
        && typeof realDrumPieceForSound === "function" && realDrumPieceForSound(sound)) {
      // OJO firma: el 3er parámetro es `when` (tiempo), NO extraParams. Pasar el objeto
      // hacía que el sample sonara en currentTime+0.001 mientras el synth del worklet va
      // a +0.01 → micro-flam sistemático de ~9 ms en kits mixtos (piezas reales
      // adelantadas). Alineado con el schedule del worklet (+ bolsillo por género).
      if (triggerRealDrumSample(sound, velocity, audioCtx.currentTime + 0.01 + getDrumPocketSeconds(sound))) return true;
    }

    const currentTime = audioCtx.currentTime;
  
    // Mapeo de sonidos del kit a tipos del worklet
    const soundMapping = {
      'kick': 'kick',
      'snare': 'snare',
      'hihat': 'hihat',
      'hihat-close': 'hihat',
      'hihat-closed': 'hihat',
      'hihat-open': 'hihat',
      'openhat': 'hihat',
      'clap': 'clap',
      'bass': 'bass',
      'wobble': 'wobble',     // Wobble bass para dubstep/EDM
      'subbass': 'subbass',   // Sub-bass dedicado (20-60Hz)
      'riser': 'riser',       // Riser/sweep para builds EDM
      'impact': 'impact',     // Impact hit para drops
      'hihatroll': 'hihatroll', // Hi-hat roll para fills
      'pitchdrop': 'pitchdrop', // Pitch drop para transiciones
      // Sonidos industriales
      'industrialkick': 'industrialkick',   // Kick distorsionado industrial
      'industrialsnare': 'industrialsnare', // Snare metálico industrial
      'metalcrash': 'metalcrash',           // Impacto metálico
      'machinegun': 'machinegun',           // Golpes mecánicos repetitivos
      'noiseburst': 'noiseburst',           // Ráfaga de ruido
      'industrial': 'industrialkick',       // Alias para kick industrial
      'gabber': 'industrialkick',           // Gabber usa kick industrial
      'noise': 'industrialsnare',           // Alias para snare industrial
      // Sintetizadores industriales graves y sonidos de fábrica
      'industrialbass': 'industrialbass',   // Bajo saturado grave
      'factoryhum': 'factoryhum',           // Zumbido de maquinaria
      'hydraulic': 'hydraulic',             // Pistón hidráulico
      'grinder': 'grinder',                 // Amoladora industrial
      'steampipe': 'steampipe',             // Vapor/tubería
      'motorloop': 'motorloop',             // Motor industrial
      'distorted': 'industrialbass',        // Alias para bajo industrial
      'reese': 'industrialbass',            // Reese bass → industrial
      // Texturas metálicas y percusión industrial
      'anvil': 'anvil',                     // Martillo sobre yunque
      'chains': 'chains',                   // Cadenas arrastrándose
      'sheetmetal': 'sheetmetal',           // Chapa metálica
      'feedback': 'feedback',               // Acople de amplificador
      'distortednoise': 'distortednoise',   // Ruido harsh/abrasivo
      'clang': 'clang',                     // Golpe metálico resonante
      'gatedsynth': 'gatedsynth',           // Synth con gate (EBM style)
      // Mappings adicionales - usar samples si disponibles
      'rimshot': 'snare',
      'tom-low': 'kick',
      'tom-mid': 'kick',
      'tom-hi': 'snare',
      'cowbell': 'hihat',
      'conga-low': 'kick',
      'conga-mid': 'snare',
      'conga-hi': 'snare',
      'clave': 'hihat',
      'maracas': 'hihat',
      'cymbal': 'hihat',
      'crash': 'hihat',
      'ride': 'hihat',
      'sidestick': 'snare',
      'tom1': 'kick',
      'tom2': 'kick',
      'tom3': 'snare',
      'cabasa': 'hihat',
      'tamb': 'hihat',
      'shaker': 'hihat',
      'tom': 'kick',
      'conga': 'snare',
    };
  
    const drumType = soundMapping[sound] || 'kick';
  
    // Construir parámetros para el worklet usando state.drumSounds
    const drumSoundParams = state.drumSounds?.[drumType] || {};
    const params = { ...extraParams };
  
    // Aplicar parámetros del preset de drums
    if (drumType === 'kick') {
      // pitch en drumSounds está en semitonos (-24 a 24), convertir a multiplicador
      const pitchSemitones = drumSoundParams.pitch ?? 0;
      params.tune = Math.pow(2, pitchSemitones / 12);
      // decay en drumSounds es 0-1, boom también es 0-1
      params.boom = drumSoundParams.decay ?? 0.5;
    } else if (drumType === 'hihat') {
      // Hi-hat open/closed: añadir openness
      if (sound.includes('open') || sound === 'openhat') {
        params.openness = extraParams.openness ?? 0.8;
      } else if (sound.includes('close') || sound === 'hihat-close' || sound === 'hihat-closed') {
        params.openness = extraParams.openness ?? 0;
      } else {
        params.openness = extraParams.openness ?? 0.3;
      }
      // Aplicar parámetros adicionales del preset
      if (drumSoundParams.decay !== undefined) {
        params.decay = drumSoundParams.decay;
      }
    } else if (drumType === 'snare') {
      // Añadir parámetros de snare
      if (drumSoundParams.pitch !== undefined) {
        params.pitch = drumSoundParams.pitch;
      }
      if (drumSoundParams.decay !== undefined) {
        params.decay = drumSoundParams.decay;
      }
    } else if (drumType === 'bass') {
      // Aplicar pitch al bass
      if (drumSoundParams.pitch !== undefined) {
        const pitchSemitones = drumSoundParams.pitch ?? 0;
        params.freq = 55 * Math.pow(2, pitchSemitones / 12);
      }
    }
  
    // Aplicar volumen del preset de drums a la velocidad final
    const presetVolume = drumSoundParams.volume ?? 1;
    // El suelo de 0.05 solo levanta golpes POSITIVOS: un preset con volume 0 (pieza
    // apagada a propósito) debe quedarse en 0, no resucitar a −26 dB.
    const rawVelocity = velocity * presetVolume;
    let finalVelocity = rawVelocity > 0 ? Math.max(0.05, Math.min(1, rawVelocity)) : 0;
    if ((drumType === 'kick' || drumType === 'snare') && finalVelocity > 0
        && String(state.autoComposerGenre || '').toLowerCase() === 'fusion'
        && /peak|final/.test(String(state.autoComposerMacroPhase || ''))) {
      const dropVel = Number.isFinite(Number(window.FUSION_DROP_VEL))
        ? Math.max(1, Math.min(1.35, Number(window.FUSION_DROP_VEL))) : 1.12;
      finalVelocity = Math.min(1, finalVelocity * dropVel);
    }

    // GOLPE FIRME EN EL DROP (oído 08-26 "¿más velocity?"): en peak/final de fusión
    // el kick y la snare no acarician — velocity ×1.12 (los ghosts siguen siendo
    // ghosts: solo escala, no aplana). Knob: window.FUSION_DROP_VEL (def 1.12).
    // Intentar usar worklet primero (con el bolsillo de micro-timing por género)
    const workletTriggered = triggerDrumViaWorklet(drumType, currentTime + 0.01 + getDrumPocketSeconds(drumType), finalVelocity, params);
  
    if (!workletTriggered) {
      // Fallback: usar oscillator básico
      triggerDrumFallback(drumType, finalVelocity, params);
    }

    // PEGADA DE CLUB (oído 08-26 "suena a batería, no a base electrónica"): en las
    // caras máquina de fusión cada kick dispara DEBAJO una cola de sub (~48 Hz, la
    // voz 'bass' del worklet) — el kick deja de ser un golpe de batería y pasa a ser
    // la BASE: transiente arriba + suelo que empuja, como un kick de club horneado
    // por capas. El sidechain (0.55) ya aparta el bajo melódico para hacerle sitio.
    // Knobs: window.CLUB_KICK_SUB = false apaga; window.CLUB_KICK_SUB_GAIN (def 0.3).
    if (drumType === 'kick' && workletTriggered && window.CLUB_KICK_SUB !== false
        && finalVelocity > 0.2
        && String(state.autoComposerGenre || '').toLowerCase() === 'fusion') {
      let caraClub = '';
      try {
        caraClub = String((typeof window.getActiveSongRecipe === 'function'
          ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
      } catch (e) { caraClub = ''; }
      if (/^(bigbeat|rave|darkpop|psicobeat|indusjungle|hardtek|digitalduro|ebm|electrofrances|sintenocturno|ragga|balcan|celta|flamenca|fundamental|raiztribal|rabia)$/.test(caraClub)) {
        // 0.5→0.3 y cola CORTA (oído 08-26 "ahora suena sucia la percusión"): a 0.5
        // con la cola larga del boom, dos graves apilados por golpe embarraban el bus
        // (la lección de los tres pisos de graves). El sub es un refuerzo del golpe,
        // no una segunda voz: corto y por debajo.
        const subGain = Number.isFinite(Number(window.CLUB_KICK_SUB_GAIN))
          ? Math.max(0, Math.min(1, Number(window.CLUB_KICK_SUB_GAIN))) : 0.3;
        if (subGain > 0) {
          triggerDrumViaWorklet('bass', currentTime + 0.01 + getDrumPocketSeconds(drumType),
            Math.min(1, finalVelocity * subGain), { freq: 48, decay: 0.18 });
        }
      }
    }
  
    return true;
  }

  window.triggerDrumSound = triggerDrumSound;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerDrumSound cargado');
})();
