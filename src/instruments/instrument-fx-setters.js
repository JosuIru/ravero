/**
 * Setters de efectos por instrumento (distorsión, cabinet, fold, crush, ring, disperse).
 * Migrado del monolito app.js (lote 45). Mueve las funciones intactas: el resultado
 * sonoro es idéntico; solo cambia DÓNDE viven.
 *
 * Dependencias globales (permanecen en app.js, accesibles por el entorno léxico
 * global compartido): los nodos `instrument*` (let top-level), `instrumentCabinetActive`
 * (let, se reasigna aquí), `state`, `audioCtx`, `IS_MOBILE_DEVICE`, y las curvas
 * globales `makeDistortionCurve`/`makeFoldCurve`/`makeCrushCurve`.
 */
(function () {
  "use strict";

  function setInstrumentDistort(amount) {
    if (!instrumentSaturator) return;
    const intensity = Math.max(0, amount);
    // Guitarra eléctrica: ganancia ALTA tipo high-gain moderno (crossover), no crunch
    // vintage. Base de drive alta + escalado, y 4x oversample para que la mucha
    // ganancia no aliasee/fizz. El resto de timbres usa la curva suave de siempre.
    const bank = String(state.instrumentSamplerBank || "").toLowerCase();
    const preset = String(state.instrumentPreset || "").toLowerCase();
    const isElectricGuitar = bank === "guitar-electric"
      || preset === "guitar-electric-synth"
      || preset === "guitar";
    // Drive de guitarra: por canción si hay perfil de amp (state.autoComposerAmpTone,
    // elegido en el reroll dentro del rango del género); si no, base high-gain.
    const songDrive = state.autoComposerAmpTone && Number.isFinite(state.autoComposerAmpTone.drive)
      ? state.autoComposerAmpTone.drive
      : null;
    // Base rebajada (antes 45+i*90): k alto amplificaba la señal baja ×8 → fizz
    // constante y dinámica aplastada. k≈26-40 mantiene el carácter high-gain.
    const drive = isElectricGuitar
      ? (songDrive != null ? songDrive : (26 + intensity * 40))
      : (intensity * 42);
    instrumentSaturator.curve = makeDistortionCurve(drive);
    // 4x oversample solo en desktop (en móvil cuesta CPU → parones); 2x es suficiente.
    // Por la política central (2026-11-03): la misma preferencia, pero si falta CPU la política la baja —escrito
    // a mano, este setter la volvía a subir en cada llamada (mismo fallo que setDrive el 09-01).
    const preferidoSaturador = (isElectricGuitar && !IS_MOBILE_DEVICE) ? "4x" : "2x";
    if (typeof window.aplicarOversampleSaturador === "function") window.aplicarOversampleSaturador(instrumentSaturator, preferidoSaturador);
    else instrumentSaturator.oversample = preferidoSaturador;
  }

  function setInstrumentCabinet(bankKey, presetKey) {
    if (!instrumentCabinetWet || !instrumentCabinetDry || !audioCtx) return;
    const bank = String(bankKey ?? state.instrumentSamplerBank ?? "").toLowerCase();
    const preset = String(presetKey ?? state.instrumentPreset ?? "").toLowerCase();
    const isElectricGuitar = bank === "guitar-electric"
      || preset === "guitar-electric-synth"
      || preset === "guitar";
    // El cab por convolución solo en DESKTOP + guitarra eléctrica (en móvil cuesta
    // CPU → parones). Conectar/desconectar la entrada del convolver para que no
    // procese cuando no se usa.
    const useCab = isElectricGuitar && !IS_MOBILE_DEVICE;
    if (instrumentCabinetConvolver && instrumentCrusher) {
      if (useCab && !instrumentCabinetActive) {
        try { instrumentCrusher.connect(instrumentCabinetConvolver); } catch (e) { window.RedDeFallos?.avisar(e, 'connect'); }
        instrumentCabinetActive = true;
      } else if (!useCab && instrumentCabinetActive) {
        try { instrumentCrusher.disconnect(instrumentCabinetConvolver); } catch (e) { window.RedDeFallos?.avisar(e, "ya desconectado"); }
        instrumentCabinetActive = false;
      }
    }
    const now = audioCtx.currentTime;
    instrumentCabinetWet.gain.setTargetAtTime(useCab ? 1 : 0, now, 0.06);
    instrumentCabinetDry.gain.setTargetAtTime(useCab ? 0 : 1, now, 0.06);
    // Tight pre-distorsión: solo con guitarra eléctrica (también en móvil, un biquad
    // es barato); resto de timbres → neutro (10Hz) para no comerse graves de bajo/synth.
    if (instrumentPreDistortTight) {
      const tightHz = state.autoComposerAmpTone && Number.isFinite(state.autoComposerAmpTone.tightHz)
        ? state.autoComposerAmpTone.tightHz
        : 95;
      instrumentPreDistortTight.frequency.setTargetAtTime(isElectricGuitar ? tightHz : 10, now, 0.06);
    }
  }

  function setInstrumentFold(amount) {
    if (!instrumentWavefolder) return;
    let intensity = Math.max(0, Math.min(1, amount));
    // Tope por género para que el fold no pliegue la salida del saturador (acid, 2026-09-26).
    if (window.MargenDelBusDeSintes) intensity = window.MargenDelBusDeSintes.foldAcotado(intensity);
    instrumentWavefolder.curve = makeFoldCurve(intensity);
    // La POLÍTICA CENTRAL decide (2026-11-03, rendimiento): estaba clavado a 4x en TODOS los géneros —el bus de
    // instrumentos entero, en serie— con un pliegue de 0,03-0,08 que casi nunca actúa. La doctrina medida es 2x por
    // defecto y 4x solo donde el género es de fuzz (4x cuesta +393 % de CPU por nodo, ver oversampleQueTocaAhora).
    if (typeof window.aplicarOversampleSaturador === "function") window.aplicarOversampleSaturador(instrumentWavefolder);
    else instrumentWavefolder.oversample = "2x";
  }

  function setInstrumentCrush(amount) {
    if (!instrumentCrusher) return;
    const intensity = Math.max(0, Math.min(1, amount));
    instrumentCrusher.curve = makeCrushCurve(intensity);
    instrumentCrusher.oversample = "none";
  }

  function setInstrumentRing(amount) {
    if (!instrumentRingDepthGain || !instrumentRingBaseGain || !instrumentRingOsc || !audioCtx) return;
    const depth = Math.max(0, Math.min(1, amount));
    const now = audioCtx.currentTime;
    instrumentRingDepthGain.gain.setTargetAtTime(depth, now, 0.02);
    instrumentRingBaseGain.gain.setTargetAtTime(1 - depth, now, 0.02);
    instrumentRingOsc.frequency.setTargetAtTime(14 + depth * 260, now, 0.03);
  }

  function setInstrumentDisperse(amount) {
    if (!instrumentDisperseSend || !instrumentDisperseFeedback || !instrumentDisperseDelay || !audioCtx) return;
    const depth = Math.max(0, Math.min(1, amount));
    const now = audioCtx.currentTime;
    instrumentDisperseSend.gain.setTargetAtTime(depth * 0.55, now, 0.02);
    instrumentDisperseFeedback.gain.setTargetAtTime(0.08 + depth * 0.62, now, 0.05);
    instrumentDisperseDelay.delayTime.setTargetAtTime(0.012 + depth * 0.07, now, 0.03);
  }

  window.setInstrumentDistort = setInstrumentDistort;
  window.setInstrumentCabinet = setInstrumentCabinet;
  window.setInstrumentFold = setInstrumentFold;
  window.setInstrumentCrush = setInstrumentCrush;
  window.setInstrumentRing = setInstrumentRing;
  window.setInstrumentDisperse = setInstrumentDisperse;
})();
