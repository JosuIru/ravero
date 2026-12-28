/**
 * AUTO-COMPOSER — Volume Balance (Fase 1) · app.js:19186
 * Balancea volumenes por canal segun el perfil de tono del genero.
 *
 * NORTE DECLARADO: src/config/mix-target-table.js es la tabla objetivo de mezcla
 * (percusión/bajo/protagonista/colchón en dB relativos, por género). Este lazo es
 * uno de sus músculos: trabaja en espacio de FADER, y sus ratios (techo del bajo,
 * piso del melódico) son la implementación a oído de esas relaciones — si un día
 * divergen de la tabla, gana lo validado a oído y se actualiza la tabla, no al revés
 * a ciegas. La desviación real se mide con eval:balance (columna desv(obj)).
 */
(function() {
  'use strict';

  // CANALES MELÓDICOS FUERA DE GOBIERNO (2026-07-27). Esta tabla solo cubría percusión,
  // bajo e `instrument`. Los siete canales melódicos de abajo —incluido `lead`, que es
  // LA VOZ PRINCIPAL— no aparecían aquí, y casi ningún género los declara en su
  // channelVols (medido: de 50 perfiles, ninguno declara strings/pad/chords/arp).
  // Como `targetVols` sale de fusionar ambas cosas, esos canales sencillamente NO
  // TENÍAN OBJETIVO: el lazo de volumen no los movía nunca y se quedaban con el valor
  // que les hubiera dejado el género anterior. De ahí las dos quejas a la vez —
  // "hay pistas muy altas y otras muy bajas" y "al cambiar de género se arrastran
  // cosas"—: lo que no se gobierna, se hereda.
  // Medido en asiandub: strings a −31.6 dB y pad a −34.5 con el suelo en −31.5 (o sea,
  // inaudibles) mientras `instrument`, que SÍ estaba declarado, aguantaba a −29.6.
  //
  // Los niveles siguen la jerarquía de roles, no un número plano: el lead por encima de
  // la percusión melódica, el pad claramente por debajo (es colchón, no protagonista).
  // Un género que quiera otra cosa lo declara en su channelVols y pisa esto.
  //
  // AVISO SOBRE ESTOS NÚMEROS: que estos canales FALTABAN está medido y es un bug
  // claro. Los NIVELES concretos, en cambio, NO se han podido validar headless.
  // eval:balance mide cada pista en solo durante unos segundos de una canción
  // sorteada, y entre tres pasadas seguidas del MISMO género dio: lead −32.3, −32.8
  // y −40.2 dB, y batería −19.1, −25.2 y −24.5 — con distinto número de notas cada
  // vez, porque cada pasada es otra canción y otra sección. Con esa varianza (6-8 dB)
  // no se puede atribuir una diferencia de 5 dB a un fader: subiendo el lead de 0.80
  // a 0.92 la medida BAJÓ, que por la vía directa es imposible.
  // O sea: la jerarquía es de criterio de mezcla, no de medición, y se afina A OÍDO.
  //
  // En ámbito de módulo y EXPORTADA (censo de pausas 2026-07-31, S11): los idioms de
  // flamenco/balkan/arabic restauraban sus canales a 1 al salir del género — un pico
  // de un compás sobre kick/clap/bass hasta que este lazo convergía. Ahora restauran
  // al default del canal, leyendo esta misma tabla (fuente única).
  const DEFAULT_CHANNEL_VOLS = {
    kick: 0.78,
    snare: 0.72,
    hihat: 0.55,
    bass: 0.75,
    clap: 0.58,
    instrument: 0.72,
    tom: 0.65,
    perc: 0.60,
    fx: 0.55,
    lead: 0.92,        // voz principal: al techo de canal del sistema (SAFE_LIMITS 0.92)
    brass: 0.74,       // sección de vientos, protagonista en salsa/ska/funk
    keys: 0.72,        // al nivel de instrument (comparten rol de comping)
    chords: 0.70,
    synth_stab: 0.70,
    strings: 0.68,
    segunda_voz: 0.58,  // la 2ª voz del alma en la mezcla (capas-del-alma.js): dobla, no tapa
    maquina: 0.78,     // la secuencia del alma electrónica sobre una banda (maquina-del-alma.js): por encima del
                       // stab (0,70) porque es LO que dice «club» en la mezcla; medida a −11 dB del órgano sin esto
    arp: 0.66,         // figura de fondo: presente pero sin tapar al lead
    pad: 0.60,         // colchón armónico: el más bajo a propósito
    organ: 0.60,       // MISMO ROL QUE `pad` (2026-08-23): el órgano de la orquesta es el
                       // colchón sostenido, no una voz que dice nada — y un pleno de tubos
                       // tapa a toda la cuerda si se le deja subir. Al nivel del pad, que
                       // es el suelo a propósito de esta tabla.
    // PISTAS SIN NINGÚN GOBERNADOR (2026-08-14, barrido tras el caso del metal balcánico):
    // estas cuatro no estaban ni aquí ni en los channelVols de sus géneros ni en ningún
    // idioma/arco — o sea que su fader se quedaba donde cayera, para siempre. Medido:
    // raggamuffin.melody ENTERRADA en las dos pasadas (−11,6/−9,7), y es la voz que lleva
    // el hook del género. Reparto por ROL, igual que el resto de la tabla:
    melody: 0.78,      // voz principal de los urbanos (afrobeats/drill/hiphop/raggamuffin/
                       // reggaeton/trap). MEDIDO Y CORREGIDO EL MISMO DÍA: con 0,88 (como
                       // `lead`) afrobeats.melody pasó de estar en su sitio a ATRONAR
                       // (+8,4) — en el urbano la melodía es un HOOK sobre el 808, no una
                       // voz que manda. 0,78 la deja entre `instrument` (0,72) y `lead`.
    bass_synth: 0.72,  // el sub de acid/breakbeat/dubstep/gabber/hardcore/hardtechno/minimal
    // SEGUNDA CAPA DEL BAJO (2026-08-16): el apilado sub + medios, como se construye un
    // bajo en un disco. Va por DEBAJO del sub (0,58 contra 0,72) porque su papel es dar
    // DEFINICIÓN TONAL —que se oiga QUÉ nota toca el bajo, no solo que hay grave— y no
    // peso. Si sube al nivel del sub, las dos capas compiten y el bajo se vuelve una masa
    // sin fundamental claro, que es justo lo contrario de lo que se busca.
    bass_mid: 0.58,
    // LA CAMA de textura (2026-08-16): el colchón que llena el hueco entre golpes. Va por
    // DEBAJO del pad (0,60), que ya es "el más bajo a propósito" — esta capa no debe
    // oírse como una voz, solo notarse cuando falta. Si sube, deja de ser cama y se
    // convierte en un drone que emborrona, que es como suena el industrial mal puesto.
    // 0,44 -> 0,30 el mismo día: medido con eval:balance, la cama salía a −18,8 dB con
    // DESVIACIÓN +8,4 sobre su objetivo de colchón — por encima del bajo y de los acordes.
    // El industrial-drone tiene sustain 0,85 y sub propio, así que con nota de compás
    // entero suma mucho más de lo que su volumen sugiere. Una cama que se oye deja de ser
    // cama.
    texture: 0.30,
    reese: 0.72,       // el bajo de breakbeat/drumandbass/dubstep
    guitar_rhythm: 0.66, // comping de acustico (en banda lo gobierna SectionOrchestration y
                       // en flamenco su propio idioma: este default solo cubre el hueco)
  };
  window.AUTO_COMPOSER_DEFAULT_CHANNEL_VOLS = DEFAULT_CHANNEL_VOLS;

  // Pistas con GOBERNADOR VIVO propio (la respiración melódica de run-bar, que ya lleva
  // su limitador de pendiente RESPIRACION_SALTO_MAX_DB). El SNAP del balance (f9332196)
  // no debe escribirlas en seco: medido con censo-de-faders tras el snap, lead saltaba
  // 31,3 dB DE GOLPE en edm (el tope histórico eran los 12 del limitador) — el snap las
  // subía al perfil y la respiración las devolvía a su fase al compás siguiente: guerra
  // de escritores audible como "el volumen sube y baja de golpe". El snap gobierna lo
  // que NO tiene gobernador vivo (percusión/bajo/instrument/organ…).
  const PISTAS_DE_RESPIRACION = new Set([
    'lead', 'melody', 'pad', 'synth_pad', 'arp', 'synth_stab',
    'chords', 'keys', 'strings', 'brass', 'flute',
    'instrument',   // en la lista de respiración desde 2026-07-31 (más abajo del comentario de la flauta)
  ]);

  function applyAutoComposerVolumeBalance(genreKey, smooth = true) {
    // La mezcla del máster también sigue a la cara de la canción en fusión (medios,
    // compresión y espacio). Va aquí porque este es el reloj que ya lee la receta activa
    // y corre en la frontera de canción; montar un segundo reloj para lo mismo es como
    // acaban dos árbitros peleándose por el mismo valor.
    if (typeof window.aplicarCaraDeMezclaDeFusion === 'function') {
      try { window.aplicarCaraDeMezclaDeFusion(genreKey); } catch (_e) { window.RedDeFallos?.avisar(_e, 'aplicarCaraDeMezclaDeFusion'); }
    }
    const state = window.state || {};
    if (!state.channels) return 0;

    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const TONE_PROFILES = window.AUTO_COMPOSER_TONE_PROFILES || {};
    const instrumentBus = window.instrumentBus;
    const audioCtx = window.audioCtx;

    const effectiveGenreKey = (typeof window.isIngravidezSleepMode === 'function'
      && window.isIngravidezSleepMode()
      && TONE_PROFILES?.sueno)
      ? 'sueno'
      : genreKey;
    const tone = TONE_PROFILES?.[effectiveGenreKey] || TONE_PROFILES?.mixed;
    const channelVols = tone?.channelVols;

    // Tabla base compartida (ver DEFAULT_CHANNEL_VOLS arriba, en ámbito de módulo).
    const targetVols = { ...DEFAULT_CHANNEL_VOLS, ...(channelVols || {}) };

    // EL BALANCE SIGUE AL DESLIZADOR (2026-10-12, mezcla de banda con electrónico). La tabla era SOLO la del
    // género vivo: con rock + techno al 50 % el kit y el charles seguían donde los pone el rock aunque encima
    // suene un 4x4. La sección rítmica (bombo, caja, charles, palmas, bajo) se acerca a la del alma en
    // proporción a cuánta alma hay: al 50 % del deslizador, a mitad de camino. Las melódicas no: cada género
    // tiene sus pistas y la del alma no existe en la base. Knob: window.BALANCE_SIGUE_A_LA_MEZCLA = false.
    const pesoDelAlmaEnElBalance = (() => {
      if (window.BALANCE_SIGUE_A_LA_MEZCLA === false || !window.RepartoDePapeles) return 0;
      const reparto = window.RepartoDePapeles.actual();
      if (!reparto.activo || reparto.base !== String(genreKey || '').toLowerCase()) return 0;
      const almaTone = TONE_PROFILES?.[reparto.alma];
      if (!almaTone || !almaTone.channelVols) return 0;
      const pesoDelAlma = (Number(reparto.cantidadDeAlma) || 0) * 0.5;
      for (const pistaRitmica of ['kick', 'snare', 'hihat', 'clap', 'bass']) {
        const delAlma = Number(almaTone.channelVols[pistaRitmica]);
        if (Number.isFinite(delAlma) && targetVols[pistaRitmica] != null) {
          targetVols[pistaRitmica] += (delAlma - targetVols[pistaRitmica]) * pesoDelAlma;
        }
      }
      return pesoDelAlma;
    })();

    // FUSIÓN: LA CARA DECIDE QUIÉN DOMINA (2026-08-26, pedido del usuario: "la banda
    // puede dominar lo electrónico también, ¿está así?" — no lo estaba: la tabla es una
    // y la banda mandaba SIEMPRE). Las caras synth (big beat/rave melódico/synthpop frío) invierten el
    // eje: pad/arp/lead synth al frente y los reales (metales/clavinet/guitarra) de
    // color detrás — el lead de esas caras YA es synth (distorted/supersaw/pluck) y el
    // kit por cara ya acompaña; esto alinea los VOLÚMENES con esa identidad. Las caras
    // de banda (electro-funk/cine/art) se quedan con la tabla tal cual, que ya es
    // banda-dominante. Con el snap del balance, el dominio entra con la canción.
    if ((genreKey === 'fusion')
        && typeof window.getActiveSongRecipe === 'function') {
      try {
        const recetaDominio = window.getActiveSongRecipe();
        const etiquetaDominio = (String(recetaDominio?.name || '') + ' ' + String(recetaDominio?.subgenre || '')).toLowerCase();
        // VOZ REAL vs SINTES (oído 2026-08-27, "apenas se oyen los samples frente a los
        // sintéticos"): los bancos (cello/oud/violin…) no pasan por el carácter de
        // síntesis y la pasada de caña (suciedad 1.40, drive 8) calentó SOLO a los
        // sintes — el cello cruzado quedaba enterrado bajo pad/arp/pluck. Doctrina de
        // la casa: bajar lo caliente, no inflar la voz contra el limitador. Cuando el
        // lead de la canción es banco real (cruzado o propio de la cara), los sintes
        // le hacen hueco.
        // Banco real = lo que dice el RESOLVEDOR, no una lista de sintes a mano (2026-09-17): la lista se
        // quedaba atrás cada vez que una cara estrenaba preset (fm-golpe-oscuro, hoover, wt-metal) y el
        // sinte nuevo se trataba como voz real — bajaba toda la base para dejarle un hueco que no pedía.
        const leadDeLaReceta = String(recetaDominio?.lead || 'distorted');
        const resueltoDelLead = typeof window.resolveInstrumentId === 'function' ? window.resolveInstrumentId(leadDeLaReceta, { trackId: 'lead', genre: 'fusion' }) : null;
        const vozEsBancoReal = resueltoDelLead
          ? resueltoDelLead.kind === 'real-bank'
          : !/^(distorted|supersaw|pluck|acid|industrial-stab|organ)$/.test(leadDeLaReceta);
        // dublento/cine añadidas al lado máquina (2026-08-26, 'que pueda más la base electrónica'):
        // son beats con un instrumento real ENCIMA — el lead (violín/trompeta) sigue a 0.95.
        if (/bigbeat|big-beat|rave|darkpop|dark-synthpop|dublento|dub-cinematico|cine|psicobeat|breaks-psicodelicos|indusjungle|indus-jungle|hardtek|hard-techno|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|indie-electro|art-electronica|fundamental|digitalduro|digital-hardcore|ebm|electrofrances|french-electro|sintenocturno|outrun|riffsaturado|raiztribal|rabia|cuerda-volcanica/.test(etiquetaDominio)) {
          // dark-chord/pluck son presets CALIENTES (oído 08-26 'el dark chord suena
          // mucho más alto'): bajan ellos, no se infla el resto contra el limitador.
          // "Suena más ambient que baile" (oído 08-27): la v1 del hueco bajaba también
          // arp y stab — el MOTOR. El baile vive en kick+bajo+arp+stab; el hueco de la
          // voz sale de las capas ARMÓNICAS (pad/keys/chords), que son las que enmascaran.
          // supersaw = saws apiladas + suciedad 1.40: el preset más caliente del catálogo
          // ("el supersaw está súper alto", oído 08-27). Baja él, no se infla el resto.
          const leadSupersaw = /^supersaw$/.test(String(recetaDominio?.lead || ''));
          targetVols.lead = vozEsBancoReal ? 1.0 : (leadSupersaw ? 0.80 : 0.95);
          targetVols.pad = vozEsBancoReal ? 0.56 : 0.70;
          targetVols.arp = vozEsBancoReal ? 0.72 : 0.74;
          targetVols.brass = 0.80; targetVols.keys = vozEsBancoReal ? 0.38 : 0.46;
          targetVols.synth_stab = vozEsBancoReal ? 0.62 : 0.66;
          targetVols.chords = vozEsBancoReal ? 0.34 : 0.42;
          // El chank limpio es banda pura — fuera del bando máquina, SALVO trip/dublento:
          // su guitarra toca el skank dub (préstamo de reggae) y tiene que oírse.
          targetVols.guitar_rhythm = /trip|dublento|dub-cinematico|ragga/.test(etiquetaDominio) ? 0.52 : 0.0;
        } else {
          // CARAS DE BANDA: la electrónica es COLOR, pero color AUDIBLE (2026-08-26,
          // oído: "lo electrónico no se oye por ningún sitio" — quienSono: 60 voces,
          // ni una de pad/arp). Sin este suelo, la mitad synth del género solo existía
          // en las 3 caras synth-dominantes; en las otras 5 fusión sonaba a banda a
          // secas. El pad y el arp suben a presencia de colchón claro, sin disputar
          // el frente a los reales.
          const sueloPad = vozEsBancoReal ? 0.62 : 0.70;   // con voz real, el colchón cede un paso
          const sueloArp = vozEsBancoReal ? 0.72 : 0.80;
          if (!(Number(targetVols.pad) > sueloPad)) targetVols.pad = sueloPad;
          if (!(Number(targetVols.arp) > sueloArp)) targetVols.arp = sueloArp;
          if (!(Number(targetVols.synth_pad) > 0.70)) targetVols.synth_pad = 0.70;
          // LA GUITARRA Y LA MÁQUINA A PARTES IGUALES (2026-11-16, el usuario: «en la fusión electro-rage las guitarras
          // suenan muy por encima del resto de instrumentos»). La cara que pide `maquinaQueContesta` es mitad riff de
          // guitarra y mitad máquina, pero caía en esta rama de banda, donde la guitarra es el solista con la tabla de
          // un clavinet o una trompeta. Medido (renders de 150 s, una pista cada vez y mezcla sin la guitarra, sin lazos):
          // guitarra −14,3 dB frente a stab −32,9, colchón −28,2 y reese −33,6; la guitarra 11,4 dB sobre todo lo demás
          // junto, cuando en crossover-rage queda +2,9 y en raiz-tribal +1,6. La guitarra con ampli de metal es un banco
          // caliente: baja ella. Medido después: guitarra +11,4 → +5,4 dB sobre el resto (−5,8 dB; batería igual).
          // Subir aquí stab, colchón y reese NO movió nada (el resto siguió a −9 dB de la batería): su nivel lo fija
          // otro dueño, sin localizar (como el reese «enterrado» del 11-12). Por eso solo baja la guitarra.
          if (recetaDominio && recetaDominio.maquinaQueContesta === true) targetVols.lead = 0.55;
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "sin receta: tabla del género tal cual"); }
    }

    // ── EL DIRECTOR REPARTE LA SECCIÓN: MÁQUINA, BANDA O LOS DOS ────────────────────
    // (2026-08-28, el usuario: "el director ha de llevar a todos hacia el mismo sitio…
    // que sepan cuándo tocan más electrónico, más banda o las dos por igual").
    // Lo de arriba decide el dominio por CARA y dura toda la canción; esto lo hace
    // RESPIRAR por sección: la banda presenta en la intro, la máquina toma el mando en el
    // build, el drop es suyo, y en el break se cae la producción y quedan los reales.
    // Ese vaivén es lo que hace que las capas se entiendan entre ellas: todas saben, en
    // cada sección, quién lleva.
    //
    // Va DESPUÉS y como MULTIPLICADOR ACOTADO (±22 %) a propósito: la tabla de arriba
    // está calibrada a oído en varias tandas y no se toca. El director inclina; no
    // reescribe el trabajo de nadie. Knob: window.DIRECTOR_DOMINIO = false.
    const repartoDeSeccion = (typeof window.ArtisticDirector?.dominioDeAhora === 'function')
      ? window.ArtisticDirector.dominioDeAhora() : null;
    if (repartoDeSeccion) {
      const CAPAS_DE_MAQUINA = ['pad', 'synth_pad', 'arp', 'synth_stab', 'chords'];
      const CAPAS_DE_BANDA = ['brass', 'keys', 'guitar_rhythm', 'strings', 'perc'];
      // Del peso 0..1 a un multiplicador en torno a 1: peso 0,8 = neutro, 1 = +22 %,
      // 0,3 = −22 %. Nunca invierte la jerarquía, solo la inclina.
      const comoMultiplicador = (peso) => Math.max(0.78, Math.min(1.22, 1 + (peso - 0.8) * 0.55));
      const factorMaquina = comoMultiplicador(repartoDeSeccion.maquina);
      const factorBanda = comoMultiplicador(repartoDeSeccion.banda);
      for (const trackId of CAPAS_DE_MAQUINA) {
        if (Number.isFinite(Number(targetVols[trackId]))) {
          targetVols[trackId] = clamp(Number(targetVols[trackId]) * factorMaquina, 0, 1);
        }
      }
      for (const trackId of CAPAS_DE_BANDA) {
        if (Number.isFinite(Number(targetVols[trackId]))) {
          targetVols[trackId] = clamp(Number(targetVols[trackId]) * factorBanda, 0, 1);
        }
      }
      // El LEAD sigue al bando de su propio timbre: si la voz de la canción es un banco
      // real va con la banda, y si es un synth va con la máquina. Es la capa que más
      // define de qué lado suena la sección, así que mandarla al bando equivocado
      // desharía todo lo demás.
      if (Number.isFinite(Number(targetVols.lead))) {
        const vozDeLaCancion = String(window.state?.channels?.lead?.instrument || '').toLowerCase();
        const leadEsMaquina = !vozDeLaCancion
          || /^(supersaw|pluck|acid|lead|distorted|industrial-stab|darkpad|bell|sub|reese)$/.test(vozDeLaCancion);
        targetVols.lead = clamp(Number(targetVols.lead) * (leadEsMaquina ? factorMaquina : factorBanda), 0, 1);
      }
    }

    // ÓRBITA (07-15 "suena a ingravidez total, ni pump ni kick"): órbita es ingravidez
    // por debajo, y este lazo arrastraba kick/snare/hihat/bass hacia el perfil de
    // ingravidez = CERO (con convergencia acelerada ×4 para objetivos bajos) mientras
    // orbita-mode los subía por compás — una GUERRA que la percusión perdía siempre.
    // En órbita, los objetivos de percusión/bajo son los del modo (publicados por
    // orbita-mode en ORBITA_CHANNEL_TARGETS); el resto de canales siguen al perfil.
    if (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()
        && window.ORBITA_CHANNEL_TARGETS) {
      Object.assign(targetVols, window.ORBITA_CHANNEL_TARGETS);
    }

    // TECHO RELATIVO DEL BAJO (def ON): el grave se percibe MÁS FUERTE que medios/agudos al mismo
    // nivel numérico y consume más headroom del máster, así que aunque el perfil del género pida
    // bass alto (media 0.84, 62% de géneros ≥0.85, al nivel del kick), lo limitamos a una fracción
    // del KICK —el ancla grave de la mezcla— para que NO se salga "por encima de todo lo demás"
    // (síntoma reportado en casi todos los géneros). Es DINÁMICO y por género: usa el kick del
    // propio perfil como referencia, y solo recorta los bajos que exceden el techo (los que ya
    // están por debajo —ambient, etc.— no se tocan). Tunable: window.BASS_VS_KICK_RATIO (0.85 ≈
    // bajo al nivel del lead; súbelo para más bajo, bájalo para menos). Opt-out: =0 lo desactiva.
    const bassVsKickRatio = Number.isFinite(Number(window.BASS_VS_KICK_RATIO))
      ? Number(window.BASS_VS_KICK_RATIO) : 0.60;   // 0.72→0.60 (07-12, oído "el bajo sigue por encima de todo" + auditoría: bass sobre drums+3 en 15 géneros, hiphop +11 — la energía real va DETRÁS del fader (banco+makeup+ff), el techo debe morder más)
    // DUBSTEP (auditoría docs/auditorias/generos.md + familias-generos.md, dos veces: "identidad
    // fuerte pero controlar exceso de reese/bass/sub"): el reese/wobble no es un sub estático — es
    // una onda de sierra con movimiento de filtro que ocupa más espectro medio-grave y se percibe
    // más fuerte que un sub limpio al mismo nivel de fader (además bassSubMul 1.2 y scMax bajo en
    // auto-composer-advanced.js ya lo hacen prominente por diseño). El techo genérico 0.60 no basta
    // para este timbre concreto; se aprieta más solo para dubstep. Tunable: window.BASS_VS_KICK_RATIO_DUBSTEP.
    const bassVsKickRatioDubstep = Number.isFinite(Number(window.BASS_VS_KICK_RATIO_DUBSTEP))
      ? Number(window.BASS_VS_KICK_RATIO_DUBSTEP) : 0.48;
    const bassRatioEfectivo = (effectiveGenreKey === 'dubstep') ? bassVsKickRatioDubstep : bassVsKickRatio;
    // SIN KICK NO HAY TECHO. El techo es RELATIVO al kick porque el kick es el ancla grave;
    // en un género que apaga el kick A PROPÓSITO (classical y newage lo tienen a 0: orquesta
    // y ambiente sin batería) la cuenta daba `0 × 0.60 = 0` y el bajo se forzaba a cero —
    // luego el clamp lo dejaba en 0.02, o sea −26 dB en classical y −32 dB en newage. Una
    // orquesta sin contrabajos, con su línea de bajo compuesta y todo (GENRE_TRACK_INSTRUMENTS
    // .classical.bass = "double-bass", BASS_ROLE_WEIGHTS con walk/pedal). Es el fallo conocido
    // de los clamps al revés: en vez de resucitar un cero intencional, CREABA uno.
    // Sin ancla grave no hay nada contra lo que medir, así que aquí el techo no opina.
    if (bassRatioEfectivo > 0 && targetVols.bass != null && Number(targetVols.kick) > 0) {
      const bassCeiling = targetVols.kick * bassRatioEfectivo;
      if (targetVols.bass > bassCeiling) targetVols.bass = bassCeiling;
      // …Y AL SUB SINTÉTICO (2026-08-14): al darles default a bass_synth/reese habrían
      // escapado del techo que existe justo para que "el bajo no se salga por encima de
      // todo" — y en dubstep/dnb/hardtechno el grave ES el que más headroom come.
      for (const idGrave of ['bass_synth', 'reese']) {
        if (targetVols[idGrave] != null && targetVols[idGrave] > bassCeiling) {
          targetVols[idGrave] = bassCeiling;
        }
      }
    }

    // PISO DE AUDIBILIDAD DEL MELÓDICO (def ON): el reverso del techo del bajo. El conjunto
    // melódico (lead/teclas/pads = canal "instrument") es el PROTAGONISTA y no debe quedar
    // enterrado bajo el bajo ("otros instrumentos se oyen muy bajos a veces"). Garantiza que su
    // target no caiga por debajo del bajo ya acotado. Es relativo, así que NO afecta a géneros
    // donde el bajo es bajo a propósito (ambient: bass ~0.05 → piso trivial); solo levanta el
    // melódico cuando el bajo es prominente y lo tapaba. Tunable: window.MELODIC_VS_BASS_RATIO
    // (=0 lo desactiva). Junto con el techo del bajo: bass acotado arriba, melódico acotado abajo.
    // El piso de 0.95×bajo es para BANDA/MIXED, donde el lead melódico se ENTERRABA bajo el bajo.
    // Pero en ELECTRÓNICOS el "lead" es un stab/arp/acid y el bajo es prominente A PROPÓSITO: un piso
    // de 0.95×bajo subía el lead POR ENCIMA de todo y SATURABA (feedback dubstep/acid/dark/goa/gabber
    // "el lead lo tapa todo y peta"). Piso más bajo para electrónicos (el lead acompaña, no aplasta).
    // Tunables: MELODIC_VS_BASS_RATIO (base) / MELODIC_VS_BASS_RATIO_ELECTRONIC.
    const famMezcla = (typeof window.getGenreFamily === 'function') ? window.getGenreFamily(state.autoComposerGenre) : null;
    const ratioBaseMel = Number.isFinite(Number(window.MELODIC_VS_BASS_RATIO)) ? Number(window.MELODIC_VS_BASS_RATIO) : 0.95;
    const ratioElecMel = Number.isFinite(Number(window.MELODIC_VS_BASS_RATIO_ELECTRONIC)) ? Number(window.MELODIC_VS_BASS_RATIO_ELECTRONIC) : 0.60;
    // Con mezcla, el piso también viaja entre el de la base y el del alma (mismo peso que la sección rítmica).
    const familiaDelAlma = (pesoDelAlmaEnElBalance > 0 && typeof window.getGenreFamily === 'function')
      ? window.getGenreFamily(window.RepartoDePapeles.actual().alma) : null;
    const ratioDe = (familia) => (familia === 'electronic' ? ratioElecMel : ratioBaseMel);
    const melodicVsBassRatio = ratioDe(famMezcla) + (familiaDelAlma ? (ratioDe(familiaDelAlma) - ratioDe(famMezcla)) * pesoDelAlmaEnElBalance : 0);
    // 07-12 ("hay instrumentos que apenas se escuchan"): el piso solo levantaba el
    // canal 'instrument' — lead/keys/chords quedaban FUERA y se enterraban sin red
    // (medido: mixed lead a −49.6 dB, 26 dB bajo el bajo). El bloque melódico
    // PROTAGONISTA entero recibe el piso; pad/strings quedan fuera a propósito
    // (son textura y viven más abajo por diseño).
    const CANALES_MELODICOS_PROTAGONISTAS = ["instrument", "lead", "keys", "chords"];
    if (melodicVsBassRatio > 0 && targetVols.bass != null) {
      const melodicFloor = targetVols.bass * melodicVsBassRatio;
      for (const canalMelodico of CANALES_MELODICOS_PROTAGONISTAS) {
        if (targetVols[canalMelodico] != null && targetVols[canalMelodico] < melodicFloor) {
          targetVols[canalMelodico] = melodicFloor;
        }
      }
    }

    // AUTO-MIX POR MEDICIÓN: el módulo auto-mix-meter mide drums↔música en vivo y publica un trim
    // (0.75–1.4) que sube la música cuando se entierra bajo la base o la baja cuando se sale. Aquí
    // se aplica al bloque melódico — ADAPTATIVO sobre los targets estáticos. Inerte (1.0) si el
    // módulo no cargó o está desactivado (window.AUTO_MIX_ENABLED=false). El clamp final lo acota.
    const autoMixTrim = Number.isFinite(Number(window.autoMixMusicTrim)) ? Number(window.autoMixMusicTrim) : 1.0;
    if (autoMixTrim !== 1.0) {
      // 07-12: el trim por medición también cubría solo 'instrument' — ahora
      // levanta/baja el bloque melódico protagonista entero (mismo set del piso).
      for (const canalMelodico of ["instrument", "lead", "keys", "chords"]) {
        if (targetVols[canalMelodico] != null) {
          targetVols[canalMelodico] = clamp(targetVols[canalMelodico] * autoMixTrim, 0.02, 1);
        }
      }
    }

    const lerpFactor = smooth ? 0.15 : 1.0;
    let changes = 0;

    for (const track of Object.keys(targetVols)) {
      if (!state.channels[track]) continue;
      if (state.channels[track].muted) continue;
      // En modo SNAP (smooth=false), las pistas de la respiración quedan fuera: tienen
      // gobernador vivo con limitador de pendiente y el snap en seco les hacía dar
      // saltos de 30 dB que la respiración deshacía al compás siguiente (ver arriba).
      if (!smooth && PISTAS_DE_RESPIRACION.has(track)) continue;
      // RESPETO AL AJUSTE MANUAL (2026-07-09): si el usuario acaba de tocar este
      // fader, este lazo NO lo arrastra hacia el perfil del género — antes el
      // ajuste "se revertía al compás siguiente" (auditoría 2026-07-08). La
      // retención la gobierna USER_MIX_HOLD_SECONDS (def 240; 0 = pisado antiguo).
      if (typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(track)) continue;
      // SILENCIO SELLADO (censo de pausas 2026-07-31): un canal que un gobernador dejó
      // callado a propósito no se arrastra hacia el perfil — el suelo 0.02 del clamp
      // convertía el silencio pedido en un fantasma a −34 dB (la misma patología que
      // sueloDeVolumen acababa de eliminar en la otra punta de la cadena).
      if (typeof window.isChannelSilencioIntencional === 'function' && window.isChannelSilencioIntencional(track)) continue;
      // NIVEL DE SECCIÓN (2026-11-10): lo que la textura de la sección que suena puso en este canal no se arrastra al
      // perfil del género a mitad de sección. Solo el lazo suave: el salto al entrar en un género o canción sigue igual.
      if (smooth && typeof window.isChannelNivelDeSeccion === 'function' && window.isChannelNivelDeSeccion(track)) continue;

      const currentVol = Number(state.channels[track].volume);
      if (isNaN(currentVol)) continue;

      const targetVol = targetVols[track];
      if (targetVol === undefined) continue;

      // Suelo 0.02 (antes 0.1): los géneros ambient (ingravidez/newage/ambient)
      // piden bajo/percusión casi mudos en su perfil (bass 0.05, kick 0.06, snare
      // 0.04...). El suelo 0.1 los FORZABA al doble → "el synth del bass suena alto"
      // en ingravidez y una percusión que no debería notarse. 0.02 deja que el
      // perfil mande; el resto de géneros tienen targets ≥0.5, no les afecta.
      const gap = targetVol - currentVol;
      // Convergencia ADAPTATIVA: el balance solo corre cada 4 ciclos con lerp 0.15,
      // así que bajar del default (~0.69) al casi-mudo de ambient (0.05) tardaba
      // minutos → el bajo/percu se quedaban altos. Acelerar ×4 cuando el OBJETIVO es
      // bajo (track casi mudo: ambient) o el salto hacia abajo es grande, para que
      // llegue al target en pocos ciclos; el resto de ajustes siguen suaves.
      const wantsFast = targetVol < 0.2 || gap < -0.2;
      const adaptiveLerp = wantsFast ? Math.min(1, lerpFactor * 4) : lerpFactor;
      // REMATE DEL ÚLTIMO TRAMO (2026-08-18). Sin esto el lazo NUNCA llega al objetivo: como
      // el paso es una fracción del hueco y solo se escribe si mueve más de 0,01, en cuanto
      // el hueco baja de 0,01/lerp el paso deja de superar el umbral y no se escribe nunca
      // más. No es lento: es un punto fijo.
      //   MEDIDO (bossanova, hihat, objetivo 0,72, 3 minutos leyendo cada 10 s):
      //   0,8 → 0,788 (ciclo 4) → 0,7778 (ciclo 8) → 0,7778 … congelado. El siguiente paso
      //   valdría −0,0087 y el umbral es 0,01. Se queda a 0,058 del objetivo, 0,67 dB de
      //   sesgo permanente, y en TODOS los canales de los 66 géneros: cada perfil acababa
      //   sonando un poco más cerca del valor por defecto que de lo que declara.
      //   Por qué rematar y no subir el lerp ni bajar el umbral: ambos harían que el lazo
      //   escriba constantemente cambios inaudibles —zipper, y más pelea con los otros
      //   escritores de volumen—. Aquí se da UN salto al objetivo cuando lo que queda ya no
      //   cabe en un paso, y a partir de ahí el hueco es 0 y no se escribe nada más.
      //   La rama rápida (lerp 0,6) apenas lo notaba (banda muerta 0,017), así que esto
      //   corrige sobre todo los ajustes SUAVES, que son la mayoría.
      const restoQueYaNoAvanza = 0.01 / Math.max(1e-6, adaptiveLerp);
      const rematar = (Math.abs(gap) > 1e-9) && Math.abs(gap) <= restoQueYaNoAvanza;
      const newVol = rematar
        ? clamp(targetVol, 0.02, 1)
        : clamp(currentVol + gap * adaptiveLerp, 0.02, 1);

      if (Math.abs(newVol - currentVol) > 0.01) {
        // ARBITRAJE (2026-07-08): estado+nodo+UI van por el setter canónico, con
        // rampa (este lazo corre cada 4 compases; sin rampa haría zipper/clicks).
        // El caso instrument→instrumentBus se queda aquí: el setter no gobierna ese bus.
        setChannelVolume(track, newVol, { smoothSec: smooth ? 0.06 : 0.01 });
        if (track === 'instrument' && instrumentBus?.gain) {
          state.instrumentVol = newVol;
          if (audioCtx) {
            instrumentBus.gain.setTargetAtTime(Math.max(0.0001, newVol), audioCtx.currentTime, 0.05);
          }
        }
        changes += 1;
      }
    }

    return changes;
  }

  window.applyAutoComposerVolumeBalance = applyAutoComposerVolumeBalance;
  console.log('[AutoComposer.ApplyVolumeBalance] Modulo cargado');
})();
