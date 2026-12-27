/**
 * EthnicSectionArc — MOTOR DE SECCIONES para los géneros ACÚSTICOS/ÉTNICOS no-banda
 * ============================================================================
 * El problema de fondo del "sonido plano" (oído 2026-07-21, tras 135 versiones): los
 * géneros de BANDA (rock/jazz/pop...) tienen band-composer.js → estructura verse/chorus/
 * bridge CON contraste de energía Y lista de qué instrumentos suenan por sección → el
 * arreglo "respira" (intro despojado → estribillo pleno → puente que cae). Los géneros
 * ACÚSTICOS/ÉTNICOS (celta, gypsyswing, flamenco, balkan, árabe, indio, nativo, orquestal)
 * NO estaban en BAND_GENRES ni son electrónicos → NO tenían NINGÚN motor de arco: caían en
 * una rampa macro suave que ni siquiera apaga instrumentos → todas las pistas sonando
 * SIEMPRE, densidad constante = loop. Ajustar emoción/timbre no lo curaba porque el
 * MECANISMO del arco NO EXISTÍA para estos géneros.
 *
 * Este módulo les da un motor de secciones genérico modelado como el crecer de un conjunto
 * en vivo: empieza el solista sobre el drone, se van SUMANDO voces (armonía → 2ª voz +
 * bajo), clímax con todo + percusión, un PUENTE que se despoja a solista+drone (el respiro
 * que hace que el siguiente clímax emocione) y cierre que decrece.
 *
 * Cómo generaliza: clasifica los canales EXISTENTES en CATEGORÍAS de capa (lead/drone/armonía/
 * 2ª voz/bajo/percusión) por su id, y el arco decide qué categorías suenan en cada sección. NO
 * toca las NOTAS (los motores de melodía siguen mandando): solo modula el VOLUMEN de canal.
 *
 * ── ALCANCE REAL (auditoría 07-22) ──────────────────────────────────────────
 * Este arco COMPLEMENTA, no sustituye, a dos sistemas que ya existían y corren cada compás:
 *   1) el bloque "breathe" (AUTODJ_ELECTRONIC_BREATHE en run-bar.js) es el gobernador dominante
 *      de las capas MELÓDICAS/ARMÓNICAS (lead/pad/keys/chords/strings/arp) en no-banda → esas
 *      las respira ÉL; el arco NO las gana (corre antes y el breathe las re-lerpa). El arco
 *      gobierna de verdad el BAJO (fundamento) y las 2ª VOCES no incluidas en el breathe
 *      (flute/ney/winds/guitar_rhythm) → esas entran/salen por sección.
 *   2) flamenco, balkan/balkanbeats y arabic ya tienen su PROPIO motor de dinámica de sección
 *      (flamenco-idiom/balkan-idiom/arabic-rhythms, r97-r99, sobre autoComposerMacroPhase) →
 *      aplicar el arco encima = dos arcos en relojes distintos pisándose. Por eso el arco se
 *      EXCLUYE de esos géneros; solo actúa donde es trabajo nuevo sin conflicto.
 * La percusión (kick/snare/hihat/clap) la gestionan los idioms de cada género, no el arco: el arco
 * NUNCA la apaga por volumen. Desde 2026-09-17 sí le da forma al ADORNO por sección (charles y
 * palmas, ver aplicarPercusionDeSeccion); el esqueleto sigue intocable.
 *
 * Flag: window.ETHNIC_SONG_ARC (default ON; =false vuelve al comportamiento anterior).
 */
(function () {
  "use strict";

  const clamp = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));

  // Géneros con arco: SOLO los que NO tienen ya un motor de sección propio (flamenco/balkan/
  // balkanbeats/arabic/maqam/oriental/turkish lo tienen vía sus idioms → excluidos para no
  // pisarse en dos relojes). Aquí el arco es trabajo nuevo no-conflictivo. Atmosféricos
  // (ambient/lofi/chillout/newage/cinematic) NO entran: son planos por diseño.
  // +medieval y +world (2026-08-12): eran los DOS ÚNICOS de la familia étnica sin ningún
  // motor de secciones — ni arco aquí ni idiom propio como flamenco/balkan/arabic —, y por
  // eso sonaban con todas las capas a la vez de principio a fin. Cumplen las dos condiciones
  // de esta lista: no tienen motor propio que pisar, y no son atmosféricos por diseño.
  // No entran en ARCO_GOBIERNA_PERCUSION (abajo), así que su percusión sigue siendo continua.
  const GENEROS_CON_ARCO = /^(celtic|gypsyswing|asiandub|indian|nativeamerican|classical|orchestral|medieval|world)/;
  // DÓNDE PUEDE EL ARCO APAGAR LA PERCUSIÓN. En una orquesta los timbales SÍ entran y salen
  // como capa dramática, y ahí el despojo por sección es justo lo que se busca. En el resto
  // de géneros de esta lista el ritmo es CONTINUO —tabla, tambor pow-wow, dub, la caja del
  // manouche— y apagarlo deja la música sin pulso. Medido el 2026-08-10: con el arco
  // gobernando, indian 68 %, gypsyswing 73 % y asiandub 75 % del tiempo con
  // kick/snare/hihat a CERO, y nativeamerican con el grupo (drums) a −64,3 dB (silencio).
  // El default (no gobernar) es además lo que declara la cabecera de este módulo desde
  // julio: "la percusión la gestionan los idioms de cada género, no el arco".
  const ARCO_GOBIERNA_PERCUSION = /^(classical|orchestral)/;

  // Clasificación de track → CATEGORÍA de capa (ids de composer-track-blueprints.js).
  const LEAD_TRACKS = new Set(["lead", "guitar_lead", "melody"]);          // el solista
  const DRONE_TRACKS = new Set(["strings"]);                               // colchón sostenido (cello/drone/falseta)
  const ARMONIA_TRACKS = new Set(["pad", "keys", "chords"]);               // acompañamiento armónico (acordeón/piano/stab)
  // + instrument (2026-09-07 noche, informe de nativeamerican: dramaturgia 7 — la intro llevaba
  // `instrument` al 0,5 porque NO tenía categoría y el arco no lo gobernaba; en los étnicos es la
  // segunda voz (el segundo violín de classical, el doblaje de indian, la flauta de madera aquí).
  // Entra en tuneB como las demás segundas voces.
  const SEGUNDA_VOZ_TRACKS = new Set(["flute", "ney", "winds", "guitar_rhythm", "guitar_rhythm2", "arp"]
    .concat(["instrument"])); // 2ª voz / relleno rítmico
  const BAJO_TRACKS = new Set(["bass", "bass_synth"]);
  // LOS IDS REALES DE LA PERCUSIÓN (2026-08-05): foundation-track-blueprints crea
  // kick/snare/hihat/clap — con solo {drums,perc,percussion} categoriaDeTrack devolvía
  // null para TODA la batería, así que el arco no la gobernaba: medido en classical,
  // kick/snare/clap sonando constantes los 64 compases (3 valores en toda la canción,
  // nunca 0) mientras el arco apagaba bajo y armonía. Una orquesta sinfónica con caja
  // y palmas de principio a fin.
  const PERCUSION_TRACKS = new Set(["drums", "perc", "percussion", "kick", "snare", "hihat", "hat", "clap", "tom", "ride", "crash"]);

  function categoriaDeTrack(trackId) {
    if (LEAD_TRACKS.has(trackId)) return "LEAD";
    if (DRONE_TRACKS.has(trackId)) return "DRONE";
    if (ARMONIA_TRACKS.has(trackId)) return "ARMONIA";
    if (SEGUNDA_VOZ_TRACKS.has(trackId)) return "SEGUNDA";
    if (BAJO_TRACKS.has(trackId)) return "BAJO";
    if (PERCUSION_TRACKS.has(trackId)) return "PERCUSION";
    return null; // desconocido → no lo gobierno (lo dejo a su volumen)
  }

  // ARCO de conjunto en vivo con dinámica de canción REAL. `cats` = qué CATEGORÍAS de capa
  // SUENAN en la sección (las ausentes callan). El contraste vive aquí: intro/bridge/outro
  // despojados (solista+drone) vs lift/climax plenos (tutti) → el arreglo respira en vez de
  // sonar como un muro constante.
  const ARCO_SECCIONES = [
    // Abre el solista sobre el drone (el conjunto "entra").
    // CON EL BAJO (2026-08-10). Faltaba la otra mitad del arreglo del outro: allí se quitó el
    // silencio del bajo porque "el outro sin bajo empalmaba con el INTRO SIN BAJO de la vuelta
    // siguiente" — se corrigió el cierre y el arranque se quedó igual, así que cada vuelta
    // seguía abriendo sin cimiento. Medido en asiandub: el bajo el 19 % del tiempo a cero, en
    // un género donde el bajo ES la identidad (el dub se construye sobre él; su channelVol es
    // 0,96 y su preset el de amp más alto de la familia — nadie lo quería bajo, simplemente se
    // apagaba). Vale el mismo argumento que se escribió para el cierre: un arranque se abre en
    // DINÁMICA, no quitando el suelo — la energía 0,34 de esta sección ya lo mantiene tenue.
    { key: "intro",  start: 0.00, end: 0.12, energy: 0.34, cats: ["LEAD", "DRONE", "BAJO"] },
    // Entra la armonía (acordeón/piano/stab) + el BAJO: el bajo es FUNDAMENTO, entra pronto y
    // sostiene (no es una capa decorativa — silenciarlo dejaba el tema "sin cimiento", medido
    // en flamenco Radio bass 24/116). Solo calla en el arranque (intro) y el cierre (outro).
    { key: "tuneA",  start: 0.12, end: 0.30, energy: 0.54, cats: ["LEAD", "DRONE", "ARMONIA", "BAJO"] },
    // Entra la 2ª voz (flauta/ney/rasgueo) → el conjunto se llena.
    { key: "tuneB",  start: 0.30, end: 0.46, energy: 0.64, cats: ["LEAD", "DRONE", "ARMONIA", "SEGUNDA", "BAJO"] },
    // LIFT (estribillo): tutti + percusión → el clímax de la vuelta.
    { key: "lift",   start: 0.46, end: 0.62, energy: 0.90, cats: ["LEAD", "DRONE", "ARMONIA", "SEGUNDA", "BAJO", "PERCUSION"] },
    // PUENTE: se despoja las voces melódicas pero el BAJO SOSTIENE (pedal) — el respiro sin
    // perder el suelo. Sin este valle melódico, el clímax que viene no emociona.
    { key: "bridge", start: 0.62, end: 0.74, energy: 0.32, cats: ["LEAD", "DRONE", "BAJO"] },
    // CLÍMAX final: tutti de nuevo, el conjunto entero vuelve con fuerza.
    { key: "climax", start: 0.74, end: 0.92, energy: 0.96, cats: ["LEAD", "DRONE", "ARMONIA", "SEGUNDA", "BAJO", "PERCUSION"] },
    // Cierre: decrece al drone (solista que se apaga) — CON EL BAJO (2026-08-05, oído:
    // "la clásica tiene muchos parones y no parece la misma canción"). El outro sin bajo
    // empalmaba con el intro sin bajo de la vuelta siguiente: medido en classical, NUEVE
    // compases seguidos (36-44) con bass, keys y winds a cero mientras lead/strings/brass
    // seguían sonando — melodías flotando sin cimiento, el 22 % de la canción. Un cierre
    // se apaga en dinámica, no quitando el suelo: la energía 0.42 ya lo baja.
    { key: "outro",  start: 0.92, end: 1.01, energy: 0.42, cats: ["LEAD", "DRONE", "BAJO"] },
  ];

  // Categorías que van POR DEBAJO del solista focal (colchón sostenido + armónico).
  const CATEGORIAS_ACOMPANAMIENTO = new Set(["DRONE", "ARMONIA"]);

  function seccionParaProgreso(progreso) {
    for (const seccion of ARCO_SECCIONES) {
      if (progreso >= seccion.start && progreso < seccion.end) return seccion;
    }
    return ARCO_SECCIONES[ARCO_SECCIONES.length - 1];
  }

  // La percusión por sección vive en percusion-de-seccion-etnica.js (el arco decide la sección;
  // la orquesta queda fuera porque ahí el arco ya gobierna la percusión por volumen).
  function aplicarPercusionDeSeccion(state, genero, claveSeccion) {
    if (ARCO_GOBIERNA_PERCUSION.test(genero)) return;
    if (window.PercusionDeSeccionEtnica) window.PercusionDeSeccionEtnica.aplicar(state, genero, claveSeccion);
  }

  function estaSujetoPorUsuario(trackId) {
    return typeof window.isChannelVolumeUserHeld === "function"
      && window.isChannelVolumeUserHeld(trackId);
  }

  /**
   * Aplica el arco de sección a un género acústico/étnico: elige la sección por posición en
   * el ciclo y ajusta el volumen de cada track según su categoría (silenciando las capas
   * ausentes de la sección). Corre cada compás pero SOLO toca los faders cuando la sección
   * CAMBIA (para no spamear re-renders); la energía de state sí se suaviza cada compás.
   */
  function applyEthnicSongArc(state) {
    if (!state) return;
    if (typeof window.setChannelVolume !== "function") return;
    const genero = String(state.autoComposerGenre || "").toLowerCase();
    if (!GENEROS_CON_ARCO.test(genero)) return;
    // Taqsim árabe (forma 'arabic-journey') tiene su propio desarrollo continuo: no imponer
    // el molde verse/chorus encima.
    if (state.autoComposerSongForm === "arabic-journey") {
      // …pero la percusión sí sigue la forma (indian usa este viaje: sin esto su alap nunca
      // perdía la tabla). Se lee la fase macro, que es el reloj de ese desarrollo.
      // Fase del compás que SUENA, no la publicada: el arco corre antes de que se actualice y
      // entraba un compás tarde (medido en indian: la tabla en el compás 17, fuera de frase).
      let faseDeViaje = String(state.autoComposerMacroPhase || "").toLowerCase();
      if (typeof window.getAutoComposerPhaseAtBar === "function") {
        try {
          const compasQueSuena = Math.floor((Number(state.playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
          const faseDelCompas = window.getAutoComposerPhaseAtBar(compasQueSuena);
          if (faseDelCompas && faseDelCompas.key) faseDeViaje = String(faseDelCompas.key).toLowerCase();
        } catch (e) { window.RedDeFallos?.avisar(e, 'EthnicSectionArc.faseDeViaje'); }
      }
      const claveDeViaje = ({ intro: "intro", groove: "tuneA", build: "lift", peak: "climax", final: "climax", break: "bridge", outro: "outro" })[faseDeViaje];
      aplicarPercusionDeSeccion(state, genero, claveDeViaje);
      return;
    }

    // Progress propio del ciclo (robusto al orden de ejecución vs apply-macro-structure):
    // posición absoluta del tema mod el ciclo EFECTIVO (r133 short-cycle publica esto).
    const ciclo = Math.max(8, Math.round(Number(state.autoComposerEffectiveCycleBars) || 40));
    const posicionBar = typeof window.getAutoDjSongPositionBar === "function"
      ? Number(window.getAutoDjSongPositionBar()) || 0
      : Math.floor((Number(state.playbackStepCounter) || 0) / (window.STEPS || 16));
    // CUARTO RELOJ (2026-09-07, sonda en classical): `posicionBar % ciclo` es la posición
    // ABSOLUTA, sin anclar al inicio de la canción (autoComposerSongStartStep), así que el arco
    // derivaba respecto a la fase macro y su "bridge" (keys y winds a 0) caía en pleno peak.
    // Se ancla al inicio de la canción y, si la fase macro se conoce, se casa POR NOMBRE con
    // ella (el mismo remedio que get-context-for-step el 08-22 y la banda esta noche):
    // intro→intro · groove→tuneA/tuneB · build→lift · peak→climax · break→bridge ·
    // final→climax · outro→outro.
    const STEPS_ARCO = Number(window.STEPS) || 16;
    const inicioDeCancion = Math.floor(Math.max(0, Number(state.autoComposerSongStartStep) || 0) / STEPS_ARCO);
    // getAutoDjSongPositionBar es el reloj de reproducción, que da la vuelta; el inicio vive en el transporte.
    const posicionMusical = typeof window.normalizarCompasAlRelojMusical === "function"
      ? window.normalizarCompasAlRelojMusical(posicionBar) : posicionBar;
    const relativo = posicionMusical >= inicioDeCancion ? posicionMusical - inicioDeCancion : posicionMusical;
    const barEnCiclo = ((relativo % ciclo) + ciclo) % ciclo;
    const progreso = clamp(barEnCiclo / Math.max(1, ciclo - 1), 0, 1);
    const porFase = (() => {
      // LA FASE DEL COMPÁS QUE SUENA, TAMBIÉN AQUÍ (2026-11-10, barrido de la caché del arnés: «la capa entra un compás
      // tarde»). El arco corre antes de que apply-macro-structure publique la fase del compás, así que leía la del
      // anterior: en celta, medieval, balcánica, manouche, nativo y world la sección llegaba un compás después que la
      // fase (medido: fase peak / sección tuneA en el compás 24, climax en el 25) y con ella los faders de las capas,
      // la percusión de sección y el turno — el clímax abría un compás sin su violín, su flauta o su colchón. Es el
      // mismo remedio que la rama del viaje árabe de arriba (indian, la tabla en el compás 17).
      let fase = String(state.autoComposerMacroPhase || "").toLowerCase();
      if (typeof window.getAutoComposerPhaseAtBar === "function") {
        try {
          const faseDelCompas = window.getAutoComposerPhaseAtBar(Math.floor((Number(state.playbackStepCounter) || 0) / STEPS_ARCO));
          if (faseDelCompas && faseDelCompas.key) fase = String(faseDelCompas.key).toLowerCase();
        } catch (e) { window.RedDeFallos?.avisar(e, 'EthnicSectionArc.faseDelCompas'); }
      }
      const nombre = ({
        intro: "intro", groove: progreso < 0.26 ? "tuneA" : "tuneB", build: "lift",
        peak: "climax", break: "bridge", final: "climax", outro: "outro",
      })[fase];
      return nombre ? ARCO_SECCIONES.find((seccionArco) => seccionArco.key === nombre) || null : null;
    })();
    const seccion = porFase || seccionParaProgreso(progreso);

    // Energía de la sección → coherencia con mastering/hook (band-composer hace lo mismo
    // en su :3110). Suavizado cada compás; el contraste real audible lo dan los volúmenes.
    const energiaActual = clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1);
    state.autoComposerEnergy = clamp(energiaActual + (seccion.energy - energiaActual) * 0.3, 0, 1);
    // Publicar la sección para trazas/atmósfera (mismo campo que banda para reusar lectores).
    state.autoComposerBandSection = seccion.key;

    aplicarPercusionDeSeccion(state, genero, seccion.key);

    // Solo re-mezclar en la ENTRADA de una sección nueva (evita spamear setChannelVolume).
    if (seccion.key === state.__ethnicArcSection) return;
    state.__ethnicArcSection = seccion.key;

    const categoriasPresentes = new Set(seccion.cats);
    // WORLD: LA 2ª VOZ ENTRA UN TRAMO ANTES (2026-08-28, censo-de-faders: flute 70 % muda
    // con RACHA de 42,5 s — intro+tuneA seguidos; y el dump en vivo del usuario la
    // enseñó a 0.00 con clip). El arco es correcto como dramaturgia, pero en world la
    // flauta es color IDENTITARIO (kalimba+flauta+djembé) y 40 s de ausencia se oyen
    // como "esa pista ha desaparecido" (la leyenda del propio censo). Solo world y solo
    // tuneA: el despojo de intro/puente/cierre —donde vive el contraste— queda intacto,
    // y los demás géneros del arco (ya validados a oído) no se tocan.
    if (genero.startsWith("world") && seccion.key === "tuneA") categoriasPresentes.add("SEGUNDA");
    // GYPSYSWING: la pompe abre la intro (09-10). Con la partitura de jazz el violín descansa y el
    // arco callaba la 2ª voz: 12 compases de batería y bajo solos. La pompe es el pulso del manouche.
    if (genero.startsWith("gypsyswing") && seccion.key === "intro") categoriasPresentes.add("SEGUNDA");
    // LA VOZ QUE DA NOMBRE A LA CARA NO ESPERA AL SEGUNDO TEMA (2026-12-26, juez de caras: classical heroico, «trompa como voz
    // heroica, activa en ≥60 % de los compases», medido 54 %). La trompa vive en `winds`, que aquí es SEGUNDA voz: sus llamadas
    // del primer tema estaban escritas y el arco las dejaba a fader 0. La receta nombra la pista (`cantaDesdeElPrimerTema`);
    // intro, puente y cierre siguen despojados, y las demás caras de la orquesta, igual.
    const recetaDelArco = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
    const abrenConElTema = seccion.key === "tuneA" && recetaDelArco && Array.isArray(recetaDelArco.cantaDesdeElPrimerTema)
      ? recetaDelArco.cantaDesdeElPrimerTema : [];
    const escalaEnergia = 0.55 + seccion.energy * 0.45;
    const recorteLead = Number.isFinite(Number(window.LEAD_VOL_TRIM)) ? Number(window.LEAD_VOL_TRIM) : 0.9;

    const canales = state.channels || {};
    for (const trackId of Object.keys(canales)) {
      // LA POMPE ES EL PULSO, NO UNA SEGUNDA VOZ (2026-09-11, ficha de gypsyswing musette: guitar_rhythm con 257
      // notas de LaPompePattern y el fader a 0 en groove). Como SEGUNDA solo sonaba en tuneB/lift/clímax; en tuneA
      // (el primer tramo del groove) callaba y el manouche quedaba en violín, bajo y batería. La guitarra rítmica
      // del manouche va con el BAJO: presente en todas las secciones.
      const categoria = (genero.startsWith("gypsyswing") && trackId === "guitar_rhythm")
        ? "BAJO"
        : categoriaDeTrack(trackId);
      if (!categoria) continue;           // track no clasificado → no lo gobierno
      const canal = canales[trackId];
      if (!canal) continue;
      if (canal.muted) continue;           // respetar mute manual del usuario
      if (estaSujetoPorUsuario(trackId)) continue; // respetar fader recién tocado

      // EL TAMBOR TRADICIONAL NO ES UNA CAPA QUE ENTRE Y SALGA (2026-08-10). La cabecera de
      // este módulo ya lo dice —"la percusión la gestionan los idioms de cada género, no el
      // arco"— pero el código sí la gobernaba: PERCUSION solo figura en 2 de las 7 secciones
      // (lift y climax), o sea que el arco la apagaba el 66 % de la canción. Medido en
      // nativeamerican: kick/snare/hihat/clap al 68 % del tiempo en cero, el grupo (drums) a
      // −64,3 dB, y 16 golpes en 60 s cuando su patrón declara el latido en CADA tiempo. Un
      // pow-wow sin tambor no es un pow-wow: ahí el parche es el pulso, no un adorno de
      // clímax. En los géneros con percusión tradicional propia el arco la deja en paz y
      // sigue gobernando el resto de capas (que es donde aporta el arco).
      if ((categoria === "PERCUSION")
          && !ARCO_GOBIERNA_PERCUSION.test(genero)) {
        continue;
      }
      let volumenObjetivo = 0;
      // EL DIRECTOR MANDA (2026-09-08, ficha fresca de classical y asiandub: instrument 76-114
      // notas y winds 60 notas COMPUESTAS y a fader 0 en groove). La partitura del director
      // les da papel en esa fase (responde 0,4-0,5) y este arco los apagaba y sellaba el
      // silencio: dos autoridades, gana la que escribe cero. Donde el director tiene papel
      // declarado para la pista, su volumen es el objetivo; 'descansa' sigue siendo cero.
      const papelDirector = (typeof window.DirectorMusical?.papelDe === "function")
        ? window.DirectorMusical.papelDe(genero, String(state.autoComposerMacroPhase || ""), trackId) : null;
      if (papelDirector && papelDirector !== "descansa") {
        const volDirector = window.DirectorMusical.volObjetivo(genero, String(state.autoComposerMacroPhase || ""), trackId);
        if (Number.isFinite(volDirector) && volDirector > 0) {
          window.setChannelVolume(trackId, volDirector);
          continue;
        }
      }
      if (categoriasPresentes.has(categoria) || abrenConElTema.includes(trackId)) {
        volumenObjetivo = escalaEnergia;
        if (categoria === "LEAD") {
          // Solista FOCAL: la voz protagonista, con un trim suave para no reventar el máster.
          volumenObjetivo = escalaEnergia * recorteLead;
        } else if (CATEGORIAS_ACOMPANAMIENTO.has(categoria)) {
          // Drone + armonía por debajo del solista para que la melodía destaque.
          volumenObjetivo = escalaEnergia * 0.82;
        }
        // BAJO/SEGUNDA/PERCUSION: escala plena (base rítmica y segunda voz).
      }
      // El cero del arco es SILENCIO PEDIDO: se sella para que la siembra, el balance
      // (suelo 0.02) y la respiración no lo resuciten a mitad de sección (censo de
      // pausas 2026-07-31, solapes S1-S3). La escritura >0 de la sección siguiente
      // —esta misma línea, sin flag— limpia el sello.
      window.setChannelVolume(trackId, volumenObjetivo,
        volumenObjetivo <= 0.001 ? { silencioIntencional: "arco-etnico" } : { nivelDeSeccion: true });
    }
  }

  window.applyEthnicSongArc = applyEthnicSongArc;
  // Alias legado: el primer motor se llamó applyCelticSongArc (celta fue el primero).
  window.applyCelticSongArc = applyEthnicSongArc;
  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) {
    console.log("[EthnicSectionArc] motor de secciones acústico/étnico cargado");
  }
})();
