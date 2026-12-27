/**
 * AUTO-MIGRATED: shouldTrackPlayWithArrangement (Fase 3)
 */
(function() {
  'use strict';

  function shouldTrackPlayWithArrangement(track, step, absoluteStep, patterns, muted, soloed) {
    // Si AutoDJ está activo, resetear flag de patrones limpiados
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, silencio total
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return false;
  
    const channelState = state.channels?.[track];
    const channelMuted = Boolean(channelState?.muted);
    const channelStaggerMuted = Boolean(channelState?._staggerMuted); // Mute temporal para intro escalonado
    const channelSolo = Boolean(channelState?.solo);
    let anyChannelSolo = false;
    if (shouldTrackPlayWithArrangement._soloCacheStep === absoluteStep) {
      anyChannelSolo = shouldTrackPlayWithArrangement._soloCacheValue;
    } else {
      anyChannelSolo = Object.values(state.channels || {}).some((ch) => Boolean(ch?.solo));
      shouldTrackPlayWithArrangement._soloCacheStep = absoluteStep;
      shouldTrackPlayWithArrangement._soloCacheValue = anyChannelSolo;
    }
    const isBassTrack = track === "bass" || isBassLikeTrack(track, state.channels?.[track]?.instrument);
    const usePatternDirectly = isDrumLikeInstrument(track, track) || isBassTrack;
    const backingGrooveActivo = (window.AUTODJ_DRUMS_BACKING_GROOVE === true
      || (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()))
      && state.autoComposerEnabled
      && usePatternDirectly;
    const hasActivePatternStep = () => {
      const trackPattern = patterns?.[track] || state.patterns?.[track];
      if (!Array.isArray(trackPattern) || trackPattern.length <= 0) return false;
      const stepValue = trackPattern[step];
      return stepValue === true
        || stepValue === 1
        || (typeof stepValue === "number" && stepValue > 0)
        || (stepValue && typeof stepValue === "object" && (stepValue.active === true || Number(stepValue.velocity) > 0));
    };
  
    if (muted.has(track) || channelMuted || channelStaggerMuted) return false;
    // LOS CUATROS DE LA BATERÍA (2026-11-03, combo-solo-turns): en el cuatro del batería la banda entera calla —solista,
    // comping y contrabajo— y vuelve en el compás siguiente. Una consulta por compás, no por paso y pista.
    if (!usePatternDirectly || isBassTrack) {
      const compasDelPaso = Math.floor((Number(absoluteStep) || 0) / (Number(window.STEPS) || 16));
      if (shouldTrackPlayWithArrangement._cuatroCompas !== compasDelPaso) {
        shouldTrackPlayWithArrangement._cuatroCompas = compasDelPaso;
        const genero = String(state.autoComposerGenre || '').toLowerCase();
        shouldTrackPlayWithArrangement._cuatroDeBateria = genero === 'jazz' && state.autoComposerEnabled
          && window.ComboSoloTurns?.solistaEnCompas?.(genero, compasDelPaso) === 'bateria';
      }
      if (shouldTrackPlayWithArrangement._cuatroDeBateria && !isDrumLikeInstrument(track, track)) return false;
    }
    if ((soloed.size > 0 && !soloed.has(track)) || (anyChannelSolo && !channelSolo)) return false;
    // EL SOLO DE LA CAJA DE RITMOS (2026-11-18, dirigir-la-banda.js): con la palabra en la batería de club, sus piezas tocan
    // el patrón VIVO del solo, sin pasar por los clips del arreglo. Medido: en la intro de techno no hay clip de caja y la
    // exposición salía muda; en house y trance el clip guarda su copia del patrón y la caja tardaba de 2 a 6 compases.
    if (usePatternDirectly && !isBassTrack && state.autoComposerEnabled && window.DirigirLaBanda?.soleaLaMaquina?.() === true) {
      const pasoDelSolo = Array.isArray(state.patterns?.[track]) ? state.patterns[track][step] : 0;
      return pasoDelSolo === true || Number(pasoDelSolo) > 0;
    }
  
    // Si el arrangement está activo, usar los clips
    if (arrangementState && arrangementState.enabled) {
      const activeClip = getActiveArrangementClipForTrack(track, absoluteStep);
  
      // Si hay clip activo, usar su patrón
      if (activeClip) {
        if (activeClip.muted) return false;
        // FIX: Si el clip tiene notas MIDI, SOLO sonar en steps con notas MIDI reales
        // Esto evita que el patrón global genere notas adicionales
        const hasMidiClip = Boolean(activeClip.midiClipId);
        if (hasMidiClip) {
          // Verificar si el clip MIDI realmente existe y tiene notas
          const midiClip = typeof getMidiClip === "function" ? getMidiClip(activeClip.midiClipId) : null;
          const midiClipHasNotes = midiClip && Array.isArray(midiClip.notes) && midiClip.notes.length > 0;
          if (midiClipHasNotes) {
            // Clip MIDI válido: solo sonar donde hay notas reales
            return hasMidiNoteAtArrangementStep(track, absoluteStep);
          }
          // Clip del AutoDJ con MIDI VACÍO = SILENCIO COMPUESTO (GhostPhrase/espacios
          // de ingravidez). Antes caía al patrón de rejilla → "campanillas continuas
          // todo el rato": el silencio intencional sonaba como metralleta automática.
          if (window.esClipDelMotor(activeClip) && midiClip) {
            if (backingGrooveActivo && hasActivePatternStep()) return true;
            return false;
          }
          // FIX: Si el clip MIDI no existe o está vacío (clips de usuario), continuar con fallback al patrón
        }
  
        // Clip sin MIDI (drums, etc.): usar patrón del clip
        const arrangementPattern = getArrangementPatternForTrack(track, absoluteStep);
        if (arrangementPattern) {
          const stepValue = arrangementPattern[step];
          return stepValue === true
            || stepValue === 1
            || (typeof stepValue === "number" && stepValue > 0)
            || (stepValue && typeof stepValue === "object" && (stepValue.active === true || Number(stepValue.velocity) > 0));
        }
        // FIX: Si hay clip activo pero sin patrón en el clip, usar patrón global como fallback
        // Esto permite que clips vacíos (tipo "midi" sin midiClipId) usen el patrón del secuenciador
        if (state.autoComposerEnabled && usePatternDirectly) {
          if (hasActivePatternStep()) return true;
        }
        if (backingGrooveActivo && hasActivePatternStep()) return true;
        // Hay clip activo pero sin nota/patrón disponible en este step.
        return false;
      }
  
      // FIX: Si no hay clip activo para esta pista en el arrangement, debemos
      // respetar la visión del usuario: "si no lo ves en el arrangement, no
      // debería sonar". Pero el AutoDJ necesita seguir tocando el groove base
      // (drums + bass) aunque el usuario no haya creado clips explícitos para
      // ellos — es el "backing track". Para tracks MELÓDICOS (guitar_lead, pad,
      // lead, synth_stab, etc.) sin clip, silenciamos.
      //
      // Esto evita el bug reportado: "se reproducen pistas que no se ven
      // reflejadas en el arrangement".
      // OPCIÓN B — EL ARRANGEMENT MANDA: un track de drums/bass SIN clip ahora se
      // SILENCIA, igual que los melódicos ("si no lo ves en el arrangement, no suena").
      // Antes el AutoDJ seguía tocando el groove base desde state.patterns aunque no
      // hubiera clip → la batería sonaba aunque vaciaras el arrangement y no se podía
      // silenciar. El AutoDJ SIEMBRA clips de batería continuos desde el bar 0
      // (ensure-arrangement-seed: kick/snare/hihat/clap), así que el beat sigue sonando
      // desde SUS clips; borrar los clips = silencio. Para volver al groove base
      // permanente: window.AUTODJ_DRUMS_BACKING_GROOVE = true.
      // ÓRBITA (07-15 "no hay pump ni kick" — CERO disparos medidos con patrón 4/4 y
      // faders bien): el sembrador del AutoDJ no crea clips de batería para ingravidez
      // (etéreo por diseño) y órbita escribe su groove bailable en state.patterns…
      // que esta regla ignora sin clip. En modo órbita, la batería toca el groove
      // base — exactamente el caso "backing groove" que este knob ya contempla.
      if (backingGrooveActivo) {
        if (hasActivePatternStep()) return true;
      }

      // Sin clip activo (drums/bass/melódicos) → silencio. El arrangement visible
      // refleja TODO lo que suena.
      return false;
    }
  
    if (state.autoComposerEnabled && usePatternDirectly) {
      const trackPattern = state.patterns?.[track];
      if (Array.isArray(trackPattern) && trackPattern.length > 0) {
        const stepValue = trackPattern[step];
        return stepValue === true
          || stepValue === 1
          || (typeof stepValue === "number" && stepValue > 0)
          || (stepValue && typeof stepValue === "object" && (stepValue.active === true || Number(stepValue.velocity) > 0));
      }
    }
  
    // FIX: Para tracks melódicos sin clips, también usar patrones cuando autoComposer está activo
    // Esto permite que instrument/theremin/sawblade suenen sin necesidad de clips de arrangement
    if (state.autoComposerEnabled && !usePatternDirectly) {
      const trackPattern = state.patterns?.[track];
      if (Array.isArray(trackPattern) && trackPattern.length > 0) {
        const stepValue = trackPattern[step];
        if (stepValue === true
          || stepValue === 1
          || (typeof stepValue === "number" && stepValue > 0)
          || (stepValue && typeof stepValue === "object" && (stepValue.active === true || Number(stepValue.velocity) > 0))) {
          return true;
        }
      }
    }
  
    return false;
  }

  window.shouldTrackPlayWithArrangement = shouldTrackPlayWithArrangement;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] shouldTrackPlayWithArrangement cargado');
})();
