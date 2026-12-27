/**
 * AUTO-MIGRATED: selectAutoDjMelodicSeedTracks (Fase 3)
 */
(function() {
  'use strict';

  function selectAutoDjMelodicSeedTracks(candidates, maxTracks = 3) {
    const scored = (Array.isArray(candidates) ? candidates : []).map((trackId) => {
      const id = String(trackId || "").toLowerCase();
      let roleScore = 0;
      if (id.includes("chord")) roleScore += 0.45;
      if (id.includes("pad")) roleScore += 0.35;
      if (id.includes("rhythm")) roleScore += 0.3;
      if (id.includes("keys")) roleScore += 0.28;
      if (id.includes("organ")) roleScore += 0.27;
      if (id.includes("brass") || id.includes("horn")) roleScore += 0.26;
      if (id.includes("lead")) roleScore += 0.22;
      if (id.includes("melody")) roleScore += 0.2;
      // Roles melódicos REALES que antes puntuaban 0 y no pasaban el umbral 0.12, así que
      // solo se sembraba 'lead': en arabic el ney y la cuerda/drone (qanun) quedaban sin
      // ventana de clips; en minimal/industrial el arp/stab sólo entraban por el fallback.
      // "winds" = la madera del blueprint orquestal (classical/orchestral): sin esto la
      // capa de viento puntuaba 0 y quedaba MUDA (mismo bug que tuvo el ney).
      if (id.includes("ney") || id.includes("qanun") || id.includes("oud")
          || id.includes("flute") || id.includes("winds") || id.includes("strings")
          || id.includes("arp") || id.includes("stab") || id.includes("drone")) roleScore += 0.18;
      if (id.includes("texture")) roleScore += 0.15;
      // 'instrument' ES el slot melódico principal (los perfiles de mezcla de TODOS
      // los géneros le asignan channelVol y gobierno propio) pero puntuaba 0 → nunca
      // se sembraba → "instrument SIN-NOTAS" en techno/house/trap/celtic (eval:balance
      // 2026-07-09). Mismo bug de clase que ney/qanun/winds/perc de arriba.
      if (id === "instrument") roleScore += 0.24;
      // BONUS DE INTENCIÓN DEL GÉNERO: si el mapa explícito pista→instrumento del
      // género define esta pista (celtic: flute→flute, arabic: ney→ney…), el género
      // la QUIERE sonando — que no la corte el tope por puntuar bajo su keyword
      // (la flauta celta a 0.18 perdía contra chords/pad/keys y quedaba SIN-NOTAS).
      if (typeof getGenreTrackInstrument === "function") {
        const generoSeed = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
        const instrumentoExplicito = generoSeed ? getGenreTrackInstrument(generoSeed, trackId) : null;
        if (instrumentoExplicito && instrumentoExplicito !== "none") roleScore += 0.25;
      }
      // PLAZA GARANTIZADA AL PROTAGONISTA DE LA SECCIÓN (maratón 2026-08-02:
      // afrobeats/melody con 0 disparos en 120 s). El plan de capas declara a
      // melody protagonista de groove/peak, pero aquí competía con 0.2 por 3
      // plazas y perdía contra chords/pad/arp — el plan vaciaba a los demás
      // mientras la estrella no tenía CLIPS que enfocar. Los dos gobiernos ahora
      // se hablan: el spotlight de la sección en curso puntúa sobre cualquier
      // keyword (0.6 > 0.45 de chords) y siempre gana asiento en la resiembra.
      if (typeof window.sectionLayerPlanSpotlight === "function") {
        const generoParaSpotlight = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
        const seccionEnCurso = (typeof state !== "undefined" && state) ? state.autoComposerMacroPhase : "";
        if (generoParaSpotlight
            && window.sectionLayerPlanSpotlight(generoParaSpotlight, seccionEnCurso) === id) {
          roleScore += 0.6;
        } else if (generoParaSpotlight && window.GENRE_SECTION_LAYER_PLANS) {
          // …Y ASIENTO PARA EL PROTAGONISTA DE CUALQUIER FASE (rastreo 2026-08-04): el
          // bonus de arriba solo mira la fase EN CURSO — si la resiembra cae en groove
          // (spotlight chords), el lead pierde su plaza y cuando llega el peak la
          // estrella no tiene clips que enfocar (house declara al lead "el evento" del
          // drop y la siembra lo dejaba fuera con 0.47 contra 0.70 de chords). Quien va
          // a ser protagonista en ALGÚN momento de la canción reserva asiento ya: 0.4
          // basta para ganar a chords (0.22+0.25+0.4=0.87 > 0.70) sin destronar al
          // protagonista actual (0.6).
          const planDelGenero = window.GENRE_SECTION_LAYER_PLANS[generoParaSpotlight];
          if (planDelGenero) {
            for (const nombreFase in planDelGenero) {
              if (planDelGenero[nombreFase] && planDelGenero[nombreFase].spotlight === id) {
                roleScore += 0.4;
                break;
              }
            }
          }
        }
      }
      if (/_\d+$/.test(id)) roleScore -= 0.1;
      const activityScore = getAutoDjTrackPatternActivityScore(trackId);
      return { trackId, score: roleScore + activityScore };
    });
  
    const selected = scored
      .filter((entry) => entry.score >= 0.12)
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(1, Math.floor(Number(maxTracks) || 3)))
      .map((entry) => entry.trackId);
  
    if (selected.length > 0) return selected;
  
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(1, Math.floor(Number(maxTracks) || 3)))
      .map((entry) => entry.trackId);
  }

  window.selectAutoDjMelodicSeedTracks = selectAutoDjMelodicSeedTracks;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] selectAutoDjMelodicSeedTracks cargado');
})();
