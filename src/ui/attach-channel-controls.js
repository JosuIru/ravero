/**
 * AUTO-MIGRATED: attachChannelControls (Fase 3)
 */
(function() {
  'use strict';
  /* eslint-disable no-unreachable -- función desactivada (return temprano) con implementación aparcada */

  function attachChannelControls() {
    // MIXER DESHABILITADO - no adjuntar controles de canales. La implementación de abajo
    // queda aparcada (reactivable si se quita el return). Intencional, no código muerto.
    return;
    const panels = Array.from(document.querySelectorAll(".channel"));
    const hasUnbound = panels.some((panel) => panel.dataset.channelBound !== "1");
    if (channelControlsAttached && !hasUnbound) return;
  
    panels.forEach((panel) => {
      if (panel.dataset.channelBound === "1") {
        const track = String(panel.dataset.channel || "");
        if (track) refreshChannelCompactSummary(track);
        return;
      }
      const track = panel.dataset.channel;
      const title = panel.querySelector("h2");
      const vol = panel.querySelector(".vol");
      const pan = panel.querySelector(".pan");
      const filter = panel.querySelector(".filter");
      const prob = panel.querySelector(".prob");
      const mute = panel.querySelector(".mute");
      const solo = panel.querySelector(".solo");
      let cue = panel.querySelector(".cue");
      const lock = panel.querySelector(".lock");
      const actions = panel.querySelectorAll(".track-action");
      if (title && !title.querySelector(".channel-minimize-btn")) {
        const currentTitle = title.textContent?.trim() || String(track || "Track");
        title.textContent = "";
        const titleText = document.createElement("span");
        titleText.className = "channel-title-text";
        titleText.textContent = currentTitle;
        const minimizeBtn = document.createElement("button");
        minimizeBtn.type = "button";
        minimizeBtn.className = "mini channel-minimize-btn";
        minimizeBtn.textContent = "Min";
        minimizeBtn.setAttribute("aria-pressed", "false");
        minimizeBtn.setAttribute("aria-label", "Minimizar pista");
        minimizeBtn.title = "Minimizar pista";
        minimizeBtn.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          panel.dataset.userMinimizeTouched = "1";
          const nextMinimized = !panel.classList.contains("channel-minimized");
          setChannelMinimized(panel, nextMinimized);
        });
        title.appendChild(titleText);
        title.appendChild(minimizeBtn);
      }
      if (!panel.querySelector(".channel-compact-summary")) {
        const summary = document.createElement("p");
        summary.className = "channel-compact-summary hint hint-mini";
        summary.textContent = "Vol 0% · Pan C · Cut 0Hz · Prob 100% · -/-";
        const typeEl = panel.querySelector(".channel-type");
        if (typeEl) typeEl.insertAdjacentElement("afterend", summary);
        else panel.insertBefore(summary, panel.firstChild);
      }
      ensureChannelSendDefaults(track);
      ensureChannelInsertDefaults(track);
      if (!cue) {
        cue = document.createElement("button");
        cue.className = "mini cue";
        cue.textContent = "Cue";
        lock?.insertAdjacentElement("beforebegin", cue);
      }
  
      let sendWrap = panel.querySelector(".channel-sends");
      if (!sendWrap) {
        sendWrap = document.createElement("div");
        sendWrap.className = "channel-sends";
        sendWrap.innerHTML = `
          <label>Send Dly
            <input class="send-delay" type="range" min="0" max="1" step="0.01" value="0" />
          </label>
          <label>Mode Dly
            <select class="send-delay-mode" aria-label="Modo envío delay">
              <option value="post">Post</option>
              <option value="pre">Pre</option>
            </select>
          </label>
          <label>Send Rev
            <input class="send-reverb" type="range" min="0" max="1" step="0.01" value="0" />
          </label>
          <label>Mode Rev
            <select class="send-reverb-mode" aria-label="Modo envío reverb">
              <option value="post">Post</option>
              <option value="pre">Pre</option>
            </select>
          </label>
          <label>Insert FX
            <select class="insert-type" aria-label="Insert por canal">
              <option value="none">None</option>
              <option value="drive">Drive</option>
              <option value="tilt">Tilt</option>
              <option value="lowcut">Lowcut</option>
            </select>
          </label>
          <label>Ins Curve
            <select class="insert-curve" aria-label="Curva de distorsión del insert drive">
              <option value="softclip">Soft Clip</option>
              <option value="hardclip">Hard Clip</option>
              <option value="tanh">Tanh</option>
              <option value="bitcrush">Bitcrush</option>
            </select>
          </label>
          <label>Ins Amt
            <input class="insert-amount" type="range" min="0" max="1" step="0.01" value="0" />
          </label>
          <label>PDC ms
            <input class="pdc-latency" type="range" min="0" max="120" step="1" value="0" />
          </label>
        `;
        panel.insertBefore(sendWrap, panel.querySelector(".channel-buttons"));
      }
      const delaySendInput = sendWrap.querySelector(".send-delay");
      const delayModeSelect = sendWrap.querySelector(".send-delay-mode");
      const reverbSendInput = sendWrap.querySelector(".send-reverb");
      const reverbModeSelect = sendWrap.querySelector(".send-reverb-mode");
      const insertTypeSelect = sendWrap.querySelector(".insert-type");
      const insertCurveSelect = sendWrap.querySelector(".insert-curve");
      const insertAmountInput = sendWrap.querySelector(".insert-amount");
      const latencyInput = sendWrap.querySelector(".pdc-latency");
      delaySendInput.value = String(state.channelSends[track].delay);
      delayModeSelect.value = state.channelSends[track].delayPre ? "pre" : "post";
      reverbSendInput.value = String(state.channelSends[track].reverb);
      reverbModeSelect.value = state.channelSends[track].reverbPre ? "pre" : "post";
      if (insertTypeSelect) insertTypeSelect.value = state.channelInserts[track].type;
      if (insertCurveSelect) insertCurveSelect.value = state.channelInserts[track].curveType || "softclip";
      if (insertAmountInput) insertAmountInput.value = String(state.channelInserts[track].amount);
      ensureChannelLatencyDefaults(track);
      if (latencyInput) latencyInput.value = String(state.channelLatencyMs[track]);
  
      vol.addEventListener("input", () => {
        // setTrackVolume ya actualiza audio, state y UI via syncTrackMixUi.
        // userTouched: gesto real del usuario → los lazos de auto-mezcla
        // respetan este canal durante la retención (USER_MIX_HOLD_SECONDS).
        setTrackVolume(track, Number(vol.value), { userTouched: true });
      });
      pan.addEventListener("input", () => {
        // setTrackPan ya actualiza audio, state y UI via syncTrackMixUi
        setTrackPan(track, Number(pan.value));
      });
      filter.addEventListener("input", () => {
        // Solo actualizar audio y state, ya que refreshChannelCompactSummary tiene throttling
        syncChannelUiToAudio(track, vol.value, pan.value, filter.value);
        refreshChannelCompactSummary(track);
      });
      if (prob) {
        state.channelProbability[track] = Number(prob.value);
        prob.addEventListener("input", () => {
          state.channelProbability[track] = Number(prob.value);
          refreshChannelCompactSummary(track);
        });
      }
      delaySendInput.addEventListener("input", () => {
        state.channelSends[track].delay = Number(delaySendInput.value);
        applyChannelSendRouting(track);
      });
      delayModeSelect.addEventListener("change", () => {
        state.channelSends[track].delayPre = delayModeSelect.value === "pre";
        applyChannelSendRouting(track);
      });
      reverbSendInput.addEventListener("input", () => {
        state.channelSends[track].reverb = Number(reverbSendInput.value);
        applyChannelSendRouting(track);
      });
      reverbModeSelect.addEventListener("change", () => {
        state.channelSends[track].reverbPre = reverbModeSelect.value === "pre";
        applyChannelSendRouting(track);
      });
      if (insertTypeSelect) {
        insertTypeSelect.addEventListener("change", () => {
          state.channelInserts[track].type = insertTypeSelect.value;
          ensureChannelInsertDefaults(track);
          applyChannelInsertState(track);
        });
      }
      if (insertCurveSelect) {
        insertCurveSelect.addEventListener("change", () => {
          state.channelInserts[track].curveType = insertCurveSelect.value;
          ensureChannelInsertDefaults(track);
          applyChannelInsertState(track);
        });
      }
      if (insertAmountInput) {
        insertAmountInput.addEventListener("input", () => {
          state.channelInserts[track].amount = Number(insertAmountInput.value);
          ensureChannelInsertDefaults(track);
          applyChannelInsertState(track);
        });
      }
      if (latencyInput) {
        latencyInput.addEventListener("input", () => {
          state.channelLatencyMs[track] = Math.max(0, Math.min(120, Number(latencyInput.value)));
          updatePdcCompensationRouting();
        });
      }
  
      mute.addEventListener("click", () => toggleMuteTrack(track));
      solo.addEventListener("click", () => toggleSoloTrack(track));
      cue?.addEventListener("click", () => toggleCueTrack(track));
      if (lock) lock.addEventListener("click", () => toggleLockTrack(track));
      actions.forEach((button) => {
        button.addEventListener("click", () => {
          const action = button.dataset.action;
          if (action === "clear") clearTrackPattern(track);
          if (action === "rand") randomizeTrackPattern(track);
          if (action === "left") shiftTrackPattern(track, "left");
          if (action === "right") shiftTrackPattern(track, "right");
        });
      });
  
      syncChannelUiToAudio(track, vol.value, pan.value, filter.value);
      applyChannelSendRouting(track);
      applyChannelInsertState(track);
      refreshChannelCompactSummary(track);
      setChannelMinimized(panel, getDefaultChannelMinimized(track));
      updateChannelButtonState(track);
      panel.dataset.channelBound = "1";
    });
    applyDefaultMixerChannelDensity(false);
    requestChannelHoverAssistAnchorsRefresh();
    updatePdcCompensationRouting();
    syncMixerInstrumentUi();
    channelControlsAttached = true;
  }

  window.attachChannelControls = attachChannelControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachChannelControls cargado');
})();
