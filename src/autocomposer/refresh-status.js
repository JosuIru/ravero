/**
 * AUTO-MIGRATED: refreshAutoComposerStatus (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutoComposerStatus(message = "") {
    const now = performance.now();
    const msg = String(message || "");
    const normalizedMsg = msg.replace(/^auto\s*dj\s*:\s*/i, "").trim();
    const isCriticalMessage = /freeze|lag|recovery|error|detenido|activo|warmup|recalibrado/i.test(msg);
    if (!isCriticalMessage && now - autoComposerStatusLastAt < AUTO_DJ_STATUS_MIN_INTERVAL_MS) {
      if (normalizedMsg && normalizedMsg !== autoComposerStatusLastMessage) autoComposerStatusPendingMessage = normalizedMsg;
      return;
    }
    autoComposerStatusPendingMessage = normalizedMsg || null;
    if (autoComposerStatusRafId) return;
    autoComposerStatusRafId = requestAnimationFrame(() => {
      autoComposerStatusRafId = 0;
      if (!autoComposerStatusEl) autoComposerStatusEl = document.getElementById("autoComposerStatus");
      if (!autoComposerThemeStateEl) autoComposerThemeStateEl = document.getElementById("autoComposerThemeState");
      if (!autoComposerStatusEl) return;
      const pendingMessage = autoComposerStatusPendingMessage;
      autoComposerStatusPendingMessage = null;
      let text = "";
      if (pendingMessage) {
        text = `Auto DJ: ${pendingMessage}`;
      } else {
        const mode = state.autoComposerEnabled ? "activo" : "inactivo";
        const pendingGenre = state.autoComposerPendingGenre && state.autoComposerPendingGenre !== state.autoComposerGenre
          ? ` -> ${state.autoComposerPendingGenre} (queue)`
          : "";
        const autoInst = state.autoComposerInstrumentEnabled ? "inst on" : "inst off";
        const autoTheremin = state.autoComposerThereminEnabled ? "theremin on" : "theremin off";
        const autoSaw = state.autoComposerSawbladeEnabled ? "sierra on" : "sierra off";
        const tempoLock = state.autoComposerTempoLockEnabled ? `lock ${Math.round(state.autoComposerTempoLockBpm)} bpm` : "lock off";
        const transitionFx = state.autoComposerTransitionFxEnabled ? "fx on" : "fx off";
        const liveSet = state.autoComposerLiveSetMode ? `live ${state.autoComposerLivePhraseBars}b` : "live off";
        const ultraStable = state.autoComposerUltraStableMode ? "ultra on" : "ultra off";
        const concert = state.autoComposerConcertMode ? "concert on" : "concert off";
        const ceremony = state.autoComposerCeremonyMode ? `ceremony ${state.autoComposerCeremonyBars}b` : "ceremony off";
        const drift = state.autoComposerRitualDriftMode ? "drift on" : "drift off";
        const infinite = state.autoComposerInfiniteMelodyMode ? "melodia∞ on" : "melodia∞ off";
        const progBuild = state.autoComposerProgBuildMode ? "prog build on" : "prog build off";
        const driftDepth = Math.round(clamp(Number(state.autoComposerRitualDriftDepth) || 0.38, 0, 1) * 100);
        const thereminLeft = Math.max(0, Number(state.autoComposerThereminBarsLeft) || 0);
        const sawLeft = Math.max(0, Number(state.autoComposerSawbladeBarsLeft) || 0);
        const phraseLeft = Math.max(0, Number(state.autoComposerPhraseBarsLeft) || 0);
        const mel = Math.round(clamp(Number(state.autoComposerMelody) || 0, 0, 1) * 100);
        const novelty = Math.round(clamp(Number(state.autoComposerMelodyNovelty) || 0.42, 0, 1) * 100);
        const hook = Math.round(clamp(Number(state.autoComposerHookAmount) || 0.68, 0, 1) * 100);
        const riff = getAutoDjRiffIntensityLabel(state.autoComposerRiffIntensity);
        const melRange = Math.max(2, Math.min(24, Number(state.autoComposerMelodyRange) || 10));
        const toneAmt = Math.round(clamp(Number(state.autoComposerToneAmount) || 0, 0, 1) * 100);
        const energy = Math.round(getAutoComposerEnergy01() * 100);
        const stability = Math.round(clamp(Number(state.autoComposerStability) || 0.72, 0, 1) * 100);
        const drummerFeel = Math.round(getAutoComposerDrummerFeel01() * 100);
        const drummerStyle = getAutoComposerDrummerStyle(state.autoComposerDrummerStyle);
        const fidelity = normalizeAutoDjGenreFidelity(state.autoComposerGenreFidelity);
        const tempoRps = Math.max(0.1, Math.min(8, Number(state.autoComposerTempoRps) || 1.6));
        const songLength = normalizeAutoComposerSongLengthBars(state.autoComposerSongLengthBars);
        const songLengthLabel = songLength === "auto" ? "auto" : `${songLength}b`;
        text = `Auto DJ: ${mode} · ${state.autoComposerGenre}${pendingGenre} · form ${AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(state.autoComposerSongForm) ? state.autoComposerSongForm : "auto"} · gLock ${state.autoComposerGenreManualLock ? "on" : "off"} · len ${songLengthLabel} · ${autoInst} · ${autoTheremin} · ${autoSaw} · ${tempoLock} · ${transitionFx} · ${liveSet} · ${ultraStable} · ${concert} · ${ceremony} · ${drift} ${driftDepth}% · ${infinite} · ${progBuild} · fidelity ${fidelity} · T:${thereminLeft}b S:${sawLeft}b P:${phraseLeft}b · cada ${state.autoComposerBars} bars · int ${Math.round(state.autoComposerIntensity * 100)}% · energy ${energy}% · stab ${stability}% · drf ${drummerFeel}%/${drummerStyle} · rpm/s ${tempoRps.toFixed(1)} · tone ${toneAmt}% · mel ${mel}%/${melRange}st · nov ${novelty}% · hook ${hook}% · riff ${riff} · sc ${state.autoComposerScale}`;
      }
      if (text !== autoComposerStatusLastText) {
        autoComposerStatusEl.textContent = text;
        autoComposerStatusLastText = text;
        autoComposerStatusLastAt = performance.now();
        autoComposerStatusLastMessage = pendingMessage || "";
      }
      if (autoComposerThemeStateEl) {
        const slot = String(state.autoComposerLeadThemeSlot || "A").toUpperCase();
        const repeat = Math.max(1, Number(state.autoComposerLeadThemeRepeat) || 1);
        const section = String(state.autoComposerLeadThemeSection || "loop");
        const family = String(state.autoComposerLeadThemeFamily || "A").toUpperCase();
        autoComposerThemeStateEl.textContent = `Motif ${slot} · x${repeat} · ${section} · fam ${family}`;
        autoComposerThemeStateEl.classList.toggle("active", Boolean(state.autoComposerEnabled && state.playing));
        autoComposerThemeStateEl.classList.toggle("emphasis", repeat >= 3 || section === "drop" || section === "chorus");
      }
      // Actualizar panel de feedback visual
      updateAutoDjFeedbackPanel();
    });
  }

  window.refreshAutoComposerStatus = refreshAutoComposerStatus;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoComposerStatus cargado');
})();
