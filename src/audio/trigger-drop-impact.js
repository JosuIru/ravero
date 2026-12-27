/**
 * IMPACTO DE DROP (2026-08-11) — la otra mitad del redoble pre-drop: el ¡PUM! al
 * aterrizar. Crash + boom de sub (seno con caída de tono 80→45 Hz) programados al
 * downbeat exacto del drop. Se dispara desde el mismo detector canónico que el riser
 * (run-bar), así que riser → redoble → impacto forman una sola frase musical.
 * Mismo gobierno que el riser: bus de música/drums (no el máster), respeta el mute del
 * kick y lleva cooldown.
 */
(function () {
  'use strict';

  let ultimoImpactoBar = -8;

  function triggerDropImpact(tiempoDrop, energia) {
    if (typeof audioCtx === 'undefined' || !audioCtx) return;
    // mismo canal de control que el riser: sin kick no hay drop que anunciar
    if ((typeof state !== 'undefined') && state?.channels?.kick?.muted) return;
    // En el transporte, como el riser: el compás de reproducción vuelve atrás con la ventana y callaba los golpes siguientes.
    const barActual = window.PlanDeCancion?.barActual?.() ?? ((typeof state !== 'undefined' && state)
      ? (Number(state.playbackStepCounter) || 0) / (window.STEPS || 16) : 0);
    if (barActual >= ultimoImpactoBar && barActual - ultimoImpactoBar < 4) return;   // cooldown, como el riser
    ultimoImpactoBar = barActual;

    const t = Math.max(audioCtx.currentTime, Number(tiempoDrop) || audioCtx.currentTime);
    const fuerza = Math.max(0.4, Math.min(1, Number(energia) || 0.7));

    // 1) El crash del aterrizaje (el trigger ya existente, programable).
    if (typeof window.triggerCrashCymbal === 'function') {
      try { window.triggerCrashCymbal(t, 0.85 * fuerza); } catch (e) { window.RedDeFallos?.avisar(e, 'triggerCrashCymbal'); }
    }

    // 2) El BOOM de sub: seno corto con caída de tono — el pecho del impacto.
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(80, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.28);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5 * fuerza, t + 0.012);   // ataque de golpe
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);          // cola corta: no pisa el bajo del drop
      osc.connect(gain);
      // Al bus de DRUMS: recibe el gobierno de la mezcla (trims, mute, sidechain),
      // no al máster — la lección del riser, aprendida allí y aplicada aquí de serie.
      // busDelContexto respeta ?solo= (escucha.html): el golpe del drop se colaba sobre la pista aislada.
      const destino = window.busDelContexto(audioCtx, (typeof drumsBus !== 'undefined' && drumsBus) || null,
        (typeof musicBus !== 'undefined' && musicBus) || null);
      gain.connect(destino);
      osc.start(t);
      osc.stop(t + 0.6);
      const reg = window.AudioNodeRegistry;
      // OJO AL NOMBRE (2026-09-15): esto llamaba a `reg.releaseNode(...)`, que NO EXISTE — la
      // API del registro es `release(id)`. El try/catch se tragaba el TypeError, así que el
      // impacto se registraba y no se soltaba nunca: nodo colgado del bus Y entrada muerta en
      // el Map del registro, en cada drop. Lo cazó `eval/censo-de-nodos-vivos.js`.
      if (reg && typeof reg.registerNode === 'function' && typeof reg.release === 'function') {
        try { const id1 = reg.registerNode(osc, 'drop-impact'); const id2 = reg.registerNode(gain, 'drop-impact');
          osc.onended = () => { try { reg.release(id1); reg.release(id2); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }; } catch (e) { window.RedDeFallos?.avisar(e, "sin registro"); }
      } else {
        osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } };
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "nunca rompe el compás"); }
  }

  window.triggerDropImpact = triggerDropImpact;
})();
