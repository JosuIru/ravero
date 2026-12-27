/**
 * AUTO-MIGRATED: applyAutoDjAutoLevel (Fase 3)
 */
(function() {
  'use strict';

  function normalizeTrackId(track) {
    return String(track || "").trim().toLowerCase();
  }

  function getTrackRole(track) {
    const id = normalizeTrackId(track);
    if (!id) return "other";
    if (id === "kick") return "kick";
    if (id === "snare" || id === "clap") return "snare";
    if (id === "bass" || id === "808" || id.includes("sub") || id.includes("reese") || id.includes("rumble")) return "bass";
    if (id === "hihat" || id.includes("hat") || id === "ride" || id === "crash" || id === "perc" || id === "tom") return "top";
    // LEAD protagonista (lead/solo/melody/instrument): rol PROPIO, casi inmune al auto-level.
    // Antes caía en "melodic" y, al entrar la banda (≥3 canales), el lazo lo arrastraba de 1.0
    // hacia el suelo → "el violín se baja un montón cuando entran los demás". El solista DEBE
    // mantenerse por encima de la mezcla, no normalizarse hacia la media.
    if (id === "instrument" || id === "lead" || id.includes("lead") || id.includes("solo") || id.includes("melody")) return "lead";
    if (
      id.includes("pad")
      || id.includes("arp")
      || id.includes("stab")
      || id.includes("chord")
      || id.includes("guitar")
      || id.includes("synth")
      || id.includes("keys")
      || id.includes("piano")
    ) return "melodic";
    return "other";
  }

  function getRoleConfig(role) {
    switch (role) {
      case "kick":
        return { weight: 1.2, thresholdMul: 1.52, floor: 0.72, maxReduction: 0.06, pullToRef: 0.35 };
      case "snare":
        return { weight: 1.08, thresholdMul: 1.48, floor: 0.64, maxReduction: 0.07, pullToRef: 0.38 };
      case "bass":
        return { weight: 1.15, thresholdMul: 1.44, floor: 0.66, maxReduction: 0.08, pullToRef: 0.42 };
      case "top":
        return { weight: 0.92, thresholdMul: 1.28, floor: 0.42, maxReduction: 0.12, pullToRef: 0.55 };
      case "lead":
        // VOZ PROTAGONISTA (lead/solo/melody/instrument): casi INMUNE al auto-level. Floor muy
        // alto, reducción mínima y pull casi nulo → al entrar la banda NO se hunde hacia la media
        // (la queja "se baja un montón cuando entran otros instrumentos"). El threshold altísimo
        // hace que solo se toque si está MUY por encima de todo (anti-clip), no para "equilibrar".
        return { weight: 1.12, thresholdMul: 2.0, floor: 0.92, maxReduction: 0.02, pullToRef: 0.08 };
      case "melodic":
        // Capas melódicas de acompañamiento (pad/arp/stab/chord/keys/guitar): se equilibran algo
        // hacia la media, pero protegidas (el LEAD ya tiene su propio rol arriba).
        return { weight: 1.12, thresholdMul: 1.62, floor: 0.8, maxReduction: 0.05, pullToRef: 0.28 };
      default:
        return { weight: 0.9, thresholdMul: 1.24, floor: 0.48, maxReduction: 0.1, pullToRef: 0.55 };
    }
  }

  function applyAutoDjAutoLevel() {
    if (!state.channels) return 0;

    const activeChannels = [];
    for (const [track, channel] of Object.entries(state.channels)) {
      if (!channel || channel.muted) continue;
      const vol = Number(channel.volume) || 0;
      if (vol <= 0.08) continue;
      const role = getTrackRole(track);
      const config = getRoleConfig(role);
      activeChannels.push({ track, vol, role, config });
    }

    if (activeChannels.length < 3) return 0;

    let weightedSum = 0;
    let weightTotal = 0;
    for (const entry of activeChannels) {
      weightedSum += entry.vol * entry.config.weight;
      weightTotal += entry.config.weight;
    }
    const referenceVol = weightTotal > 0 ? (weightedSum / weightTotal) : 0.68;
    let changes = 0;

    for (const { track, vol, role, config } of activeChannels) {
      // RESPETO AL AJUSTE MANUAL (2026-07-09): el canal sigue contando para la
      // referencia (arriba), pero si el usuario acaba de fijarlo no se re-nivela.
      if (typeof window.isChannelVolumeUserHeld === "function" && window.isChannelVolumeUserHeld(track)) continue;
      const threshold = Math.max(config.floor + 0.08, referenceVol * config.thresholdMul);
      if (vol <= threshold) continue;

      const pullTarget = referenceVol + (vol - referenceVol) * (1 - config.pullToRef);
      const reducedVol = Math.max(
        config.floor,
        Math.min(vol - config.maxReduction, pullTarget),
      );
      const newVol = Math.max(config.floor, reducedVol);
      if (Math.abs(newVol - vol) < 0.02) continue;

      // ARBITRAJE (2026-07-08): fuera el fallback manual (setChannelVolume es core,
      // siempre existe — esa rama era código muerto y un segundo escritor en el
      // baseline). La rampa 0.08 que el fallback quería la da ahora el setter.
      setChannelVolume(track, newVol, { smoothSec: 0.08 });
      if (role === "melodic" && track === "instrument" && Number.isFinite(newVol)) {
        state.instrumentVol = newVol;
      }
      changes += 1;
    }

    return changes;
  }

  window.applyAutoDjAutoLevel = applyAutoDjAutoLevel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjAutoLevel cargado');
})();
