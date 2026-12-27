/**
 * MOTOR DEL PLAN — las capas que el plan quiere vivas tienen clip SIEMPRE (2026-09-08).
 * ============================================================================
 * El usuario, tras oír el synthwave de referencia: "se queda muy vacío y sin el frenesí del
 * coche fantástico". Medido compás a compás: el arp —el ostinato que en ese idioma no para desde
 * el compás 1— tenía clip solo dos de cada tres compases. No era el plan de capas: la evolución del
 * arreglo reparte clips POR TURNOS entre las dos primeras pistas melódicas del blueprint (lead y
 * pad) y el arp solo entra en secciones densas. El motor era intermitente por construcción.
 *
 * Aquí, en los géneros con plan de capas, cada compás se comprueba que toda pista melódica que el plan
 * NO veta en la fase actual tenga un clip cubriendo el compás siguiente; si no, se crea uno de dos
 * compases por la misma vía que la evolución (createArrangementClip → insertar → commit → refresh).
 * Las vetadas no se tocan: el vacío del plan sigue siendo suyo. Barato: una pasada por compás.
 *
 * Namespace único: window.MotorDelPlan = { tick, garantizar, stats }. Knob: window.MOTOR_DEL_PLAN = false.
 * Sin plan de capas pero con estructura de banda, la estructura hace de plan (MOTOR_DE_LA_BANDA, 2026-10-20).
 */
(function () {
  'use strict';

  const stats = { creados: 0, ultimoBar: -1 };

  function pistasDelPlan(genero) {
    try {
      const plantilla = typeof window.getAutoDjComposerTrackBlueprints === 'function' ? window.getAutoDjComposerTrackBlueprints(genero) : [];
      return (plantilla || []).map((t) => String((t && t.id) || '').toLowerCase())
        // bass_mid es una capa melódica del medio-grave (techno/minimal), no el fundamento: sí se garantiza.
        .filter((id) => id && !/^(perc|drums|kick|snare|hihat|clap|tom|fx)/.test(id) && (id === 'bass_mid' || !/(bass|sub|808)/.test(id)));
    } catch (e) { return []; }
  }

  function hayClipEn(trackId, bar) {
    for (const c of (window.arrangementState && window.arrangementState.clips) || []) {
      if (!c || String(c.trackId) !== trackId) continue;
      const ini = Number(c.startBar) || 0; const fin = ini + Math.max(1, Math.round(Number(c.durationBars) || 1));
      if (bar >= ini && bar < fin) return true;
    }
    return false;
  }

  /** Compases libres desde `bar` hasta el siguiente clip de la pista (tope 2). */
  function huecoLibre(trackId, bar) {
    let siguiente = Infinity;
    for (const c of (window.arrangementState && window.arrangementState.clips) || []) {
      if (!c || String(c.trackId) !== trackId) continue;
      const ini = Number(c.startBar) || 0;
      if (ini > bar && ini < siguiente) siguiente = ini;
    }
    return Math.max(0, Math.min(2, siguiente - bar));
  }

  function crearClip(trackId, bar, intensidad) {
    const st = window.state || {};
    // El hueco puede ser de UN compás (la evolución coloca clips de 2 en compases pares): un clip
    // de 2 chocaría con el siguiente y canPlace lo negaría — medido en synthwave: arp y pad sin clip
    // la mitad del build con el motor puesto. Se rellena justo lo que hay libre.
    const dur = huecoLibre(trackId, bar);
    if (dur < 1) return false;
    if (typeof window.canPlaceAutoDjArrangementClip === 'function' && !window.canPlaceAutoDjArrangementClip(trackId, bar, dur, null)) return false;
    if (typeof window.createArrangementClip !== 'function' || typeof window.commitAutoDjManagedClip !== 'function') return false;
    const patternId = Math.max(0, Math.floor(Number(st.selectedPatternIndex && st.selectedPatternIndex[trackId]) || 0));
    const clip = window.createArrangementClip(trackId, patternId, bar, dur);
    if (!clip) return false;
    const instrumentoCanal = String((st.channels && st.channels[trackId] && st.channels[trackId].instrument) || '').trim();
    clip.instrument = instrumentoCanal || (typeof window.getDefaultMelodicInstrumentForTrack === 'function' ? window.getDefaultMelodicInstrumentForTrack(trackId) : '');
    if (typeof window.inferClipInstrumentCategory === 'function') clip.instrumentCategory = window.inferClipInstrumentCategory(trackId, clip.instrument);
    if (typeof window.arrangementInsertClip === 'function') window.arrangementInsertClip(clip, { notify: false });
    else if (window.arrangementState && Array.isArray(window.arrangementState.clips)) window.arrangementState.clips.push(clip);
    if (!window.commitAutoDjManagedClip(clip, intensidad)) return false;
    try { if (typeof window.refreshAutoDjManagedClipMidi === 'function') window.refreshAutoDjManagedClipMidi(clip); } catch (e) { window.RedDeFallos?.avisar(e, 'MotorDelPlan.refresh'); }
    return true;
  }

  /** Una pasada por compás. Devuelve cuántos clips creó. */
  function tick(currentBar) {
    const bar = Math.max(0, Math.round(Number(currentBar) || 0));
    if (stats.ultimoBar === bar) return 0;
    // El compás siguiente: se escribe antes de que suene, no cuando ya está sonando.
    const creados = garantizar(bar + 1);
    if (creados !== null) stats.ultimoBar = bar;
    return creados || 0;
  }

  /** Toda capa que el plan quiere viva tiene clip en el compás `objetivo` (del arreglo). null = aquí no manda ningún plan. */
  function garantizar(objetivo) {
    if (window.MOTOR_DEL_PLAN === false) return null;
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const tabla = window.GENRE_SECTION_LAYER_PLANS && window.GENRE_SECTION_LAYER_PLANS[genero];
    // Desde el 09-08 vale para cualquier género con plan de capas (antes solo los fieles): las capas
    // que el plan quiere vivas tienen clip; las vetadas no se tocan. Opt-out por género: `motor: false`.
    if (tabla && tabla.motor === false) return null;
    // LA ESTRUCTURA DE BANDA TAMBIÉN ES UN PLAN (2026-10-20, grabado con el arnés: en bossanova, latin,
    // blues y gospel la guitarra rítmica —y las cuerdas— no tenían clip en los compases 7 y 8 de TODAS
    // las frases de ocho: 20 de 20 frases en latin, 18 de 20 en bossanova, 12 de 14 en blues). Sin plan
    // de capas el motor no entraba y la evolución reparte por turnos con medio presupuesto fuera de la
    // frontera de frase, así que la misma pista perdía siempre el mismo turno: un hueco de plantilla,
    // no un aire. Aquí, si no hay plan pero la banda tiene estructura, manda la estructura: toda pista
    // melódica que la sección NO pone a cero tiene clip. Knob: window.MOTOR_DE_LA_BANDA = false.
    const porLaBanda = !tabla && window.MOTOR_DE_LA_BANDA !== false
      && window.SectionOrchestration && typeof window.SectionOrchestration.compasesCalladosDePista === 'function';
    if (!tabla && !porLaBanda) return null;
    if (!st.playing || (!porLaBanda && typeof window.sectionLayerPlanSaysRest !== 'function')) return null;
    let fase = null;
    try { const f = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(objetivo) : null; fase = f && f.key ? f.key : (st.autoComposerMacroPhase || ''); } catch (e) { fase = st.autoComposerMacroPhase || ''; }
    const intensidad = Math.max(0, Math.min(1, Number(st.autoComposerIntensity) || 0.58));
    let creados = 0;
    for (const pista of pistasDelPlan(genero)) {
      if (porLaBanda) {
        // null = sin estructura de banda que consultar: entonces no hay plan de ningún tipo y no se toca.
        const callados = window.SectionOrchestration.compasesCalladosDePista(genero, pista, objetivo, 1);
        if (!callados || callados.has(0)) continue;
      } else if (window.sectionLayerPlanSaysRest(genero, fase, pista)) continue;   // el plan la quiere callada: nada que garantizar
      if (hayClipEn(pista, objetivo)) continue;
      if (crearClip(pista, objetivo, intensidad)) creados += 1;
    }
    stats.creados += creados;
    return creados;
  }

  window.MotorDelPlan = { tick, garantizar, stats };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[MotorDelPlan] cargado');
})();
