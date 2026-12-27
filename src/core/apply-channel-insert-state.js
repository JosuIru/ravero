/**
 * AUTO-MIGRATED: applyChannelInsertState (Fase 3)
 */
(function() {
  'use strict';

  function applyChannelInsertState(track) {
    const ch = channels[track];
    if (!ch) return;
    // Guard: el consumidor puede correr antes de que channel-defaults.js exporte
    // la función → evita el ReferenceError en createAudioGraph.
    if (typeof window.ensureChannelInsertDefaults === 'function') window.ensureChannelInsertDefaults(track);
    const cfg = state.channelInserts[track];
    const amount = cfg.amount;
    const wet = cfg.type === "none" ? 0 : amount;
    const dry = Math.max(0, 1 - wet * 0.75);
    // EL INSERT SUBÍA EL VOLUMEN, NO SOLO EL COLOR (2026-08-30, el usuario en hardtechno:
    // "solo se oye el bombo, lo demás está mucho mucho más bajo").
    //
    // La mezcla dry/wet de arriba no conserva el nivel: el seco baja a 1 − wet·0,75 pero el
    // húmedo llega SATURADO, y saturar sube el RMS. Medido con la curva `tanh` que usan los
    // inserts por género (scratchpad, seno a pico 0,3 y 0,7):
    //     amount 0,14 → +2,5/+1,1 dB      amount 0,24 → +4,3/+1,9 dB
    //     amount 0,30 → +5,3/+2,4 dB      amount 0,38 → +6,6/+3,0 dB
    // Mientras NINGÚN canal tenía insert eso daba igual. Con la tabla por género encendida,
    // en hardtechno el kick (0,30) subió ~5 dB y el bass (0,24) ~4, y las capas melódicas
    // —que llevan amount 0— se quedaron donde estaban. De ahí "solo se oye el bombo": no es
    // que lo demás bajara, es que la percusión subió sola. Y el brick-wall del máster
    // remata, porque agacha el resto en cada golpe de un bombo más gordo.
    //
    // La compensación devuelve el nivel de entrada. Con ella, medido igual: el kick de
    // hardtechno pasa de +5,3 dB a +1,4 dB con señal floja y −1,5 dB con señal fuerte. Ese
    // residuo NO es error: es lo que hace un saturador de verdad —realza lo flojo y contiene
    // lo fuerte—, o sea la pegada que se buscaba, ahora sin el salto de volumen. Se aplica SOLO a los
    // inserts que pone el género: el que el usuario ajusta a mano en la mesa lo hace de
    // oído y ahí manda él.
    const compensarNivel = (cfg.__puestoPorElGenero === true)
      && wet > 0;
    const compensacion = compensarNivel ? 1 / (1 + amount * 1.9) : 1;
    ch.insertDryGain.gain.value = dry * compensacion;
    ch.insertWetGain.gain.value = wet * compensacion;
    // SIN INSERT, LA RAMA HÚMEDA NO SE CALCULA (2026-09-30, «el motor hace gasto innecesario»).
    // Con wet 0 la rama saturador → tilt → corte seguía colgada del canal y se calculaba entera
    // en cada bloque para acabar multiplicada por cero: medido en hardtechno, 5 canales con la
    // rama procesándose sin oírse nunca. Cortando su ENTRADA la rama recibe silencio y el motor
    // de audio deja de procesarla; al volver un insert se reengancha antes de oírse. Es una
    // decisión de configuración, no de tiempo: vale igual en directo y en un render offline.
    const ramaHumedaHaceFalta = wet > 0;
    if (ramaHumedaHaceFalta !== (ch.__ramaHumedaConectada !== false)) {
      if (ramaHumedaHaceFalta) ch.sidechainGain.connect(ch.insertDriveNode);
      else ch.sidechainGain.disconnect(ch.insertDriveNode);
      ch.__ramaHumedaConectada = ramaHumedaHaceFalta;
    }
    if (cfg.type === "drive") {
      // Curva SELECCIONABLE: default 'softclip' = comportamiento histórico EXACTO
      // (getInsertCurve('softclip', d) === makeDistortionCurve(d)). El usuario puede
      // elegir hardclip/tanh/bitcrush por canal vía cfg.curveType. Cacheada por (tipo, drive).
      const driveAmount = 8 + amount * 36;
      const curveType = typeof cfg.curveType === "string" ? cfg.curveType : "softclip";
      ch.insertDriveNode.curve = typeof window.getInsertCurve === "function"
        ? window.getInsertCurve(curveType, driveAmount)
        : makeDistortionCurve(driveAmount);
      // bitcrush es un escalonado duro: el oversample 2x suaviza el alias del propio
      // WaveShaper; lo mantenemos en todas las curvas como antes (era "2x" para drive).
      // COSTE DEL SOBREMUESTREO (2026-08-29, "va todo ralentizado"). El 2x cuesta el doble
      // de proceso por canal, y hasta hoy daba igual porque NINGÚN canal tenía insert
      // activo: era una ruta que no se recorría. Con los inserts por género encendidos son
      // cinco o seis canales sobremuestreando a la vez, y eso se nota en el hilo de audio.
      // El 2x hace falta cuando la curva genera armónicos agudos que se replican (hardclip,
      // bitcrush); con `tanh` —que es la que usan los inserts automáticos, precisamente por
      // suave— el alias es despreciable y no compensa pagar el doble.
      // El insert puesto A MANO conserva el 2x: ahí manda la calidad, no el coste.
      ch.insertDriveNode.oversample = (curveType === "tanh" && cfg.__puestoPorElGenero === true)
        ? "none"
        : "2x";
    } else {
      ch.insertDriveNode.curve = makeDistortionCurve(0);
      ch.insertDriveNode.oversample = "none";
    }
    ch.insertTiltNode.gain.value = cfg.type === "tilt" ? -6 + amount * 12 : 0;
    ch.insertLowcutNode.frequency.value = cfg.type === "lowcut" ? 60 + amount * 1200 : 20;
  }

  window.applyChannelInsertState = applyChannelInsertState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyChannelInsertState cargado');
})();
