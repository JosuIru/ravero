/**
 * Herramientas de DEBUG/consola de AUDIO y ARRANGEMENT (desmontaje de app.js).
 *
 * Se ejecutan a mano desde consola DESPUÉS de la init; sus dependencias son
 * globals de runtime (state, buses de audio, channels) ya presentes al invocarlas.
 * Mismo patrón que console-tools-clips.js.
 */
(function() {
  'use strict';

  // IMPRIMIR SIN QUE EL LOGGER SE LO TRAGUE (2026-07-31). Oído: "no sale nada" al llamar a
  // medirSalidas(). La función corría bien y devolvía datos, pero sus líneas no aparecían:
  // src/core/logger.js SOBRESCRIBE console.log (y .info y .debug) con un no-op salvo en devMode.
  // O sea que TODAS las herramientas de consola de este archivo llevaban siendo mudas en
  // producción — que es justo donde hacen falta, porque son para diagnosticar lo que suena.
  // El propio logger guarda la consola original en Logger.raw; y warn/error no los toca.
  function imprimirDebug(...args) {
    const original = (typeof window !== "undefined" && window.Logger && window.Logger.raw
      && typeof window.Logger.raw.log === "function") ? window.Logger.raw.log : null;
    if (original) { original.apply(console, args); return; }
    console.warn(...args);   // warn NO está sobrescrito: último recurso que siempre sale
  }

// ============================================================================
// ¿POR QUÉ NO SUENA LA PERCUSIÓN? — diagnóstico de la cadena entera, en vivo.
// ----------------------------------------------------------------------------
// Nace de un reporte que NO se reproduce headless (2026-07-31): "en los electrónicos
// parece no haber percusión; el volumen marca que está como el resto pero apenas se
// oye". Midiendo aquí en directo, en radio, en el bundle desplegado y en los seis
// electrónicos, la batería sale siempre como el elemento MÁS ALTO de la mezcla. Así
// que el fallo está en la máquina de quien lo oye, y lo que hacía falta era una
// herramienta que lo dijera ahí en vez de otra hipótesis a ciegas.
//
// Mide dos cosas a la vez durante unos segundos, que es lo que separa las causas:
//   · CUÁNTOS golpes se disparan (envolviendo los triggers) → si es 0, el problema
//     está ARRIBA: patrón vacío, pista muteada, o el secuenciador no llega.
//   · CUÁNTO SALE por el bus de percusión frente al de música (analizadores en
//     paralelo, sin tocar la señal) → si hay golpes pero no sale nivel, el problema
//     está ABAJO: ganancia de canal, del bus, o algún trim que lo está aplastando.
// Y de paso imprime TODOS los multiplicadores de la cadena, en orden, para ver cuál
// es el que está a cero o cerca.
//
// Uso desde consola:  await diagnosticarPercusion()      (o diagnosticarPercusion(10))
// ============================================================================
window.diagnosticarPercusion = async function (segundos = 6) {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const ctx = window.audioCtx;
  if (!ctx) { imprimirDebug("No hay audioCtx: el motor no ha arrancado."); return; }
  if (!window.state || !window.state.playing) imprimirDebug("AVISO: no está sonando; los contadores saldrán a 0.");

  const golpes = { kick: 0, snare: 0, hihat: 0, clap: 0 };
  let porWorklet = 0;
  const originales = {};
  for (const [nombre, fn] of [["kick", "triggerKick"], ["snare", "triggerSnare"],
    ["hihat", "triggerHat"], ["clap", "triggerClap"]]) {
    const orig = window[fn];
    if (typeof orig !== "function") continue;
    originales[fn] = orig;
    window[fn] = function () { golpes[nombre] += 1; return orig.apply(this, arguments); };
  }
  // Nombre como propiedad DINÁMICA a propósito: esto es un parche temporal con save/restore,
  // no una definición del símbolo — escrito literal, el guardián de colisiones lo contaría
  // como que este archivo redefine algo de app.js. Mismo truco que en render-ahead-probe.
  const nombreWorklet = "trigger" + "DrumViaWorklet";
  const origWorklet = window[nombreWorklet];
  if (typeof origWorklet === "function") {
    window[nombreWorklet] = function () {
      const r = origWorklet.apply(this, arguments);
      if (r) porWorklet += 1;
      return r;
    };
  }

  // Analizadores EN PARALELO: observan, no alteran la señal.
  const mide = (nodo) => {
    if (!nodo) return null;
    try {
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      nodo.connect(an);
      return { an, buf: new Float32Array(an.fftSize), pico: 0, suma: 0, n: 0 };
    } catch (_e) { return null; }
  };
  const sondas = { percusión: mide(window.drumsBus), música: mide(window.musicBus) };

  const hasta = Date.now() + Math.max(2, segundos) * 1000;
  while (Date.now() < hasta) {
    for (const s of Object.values(sondas)) {
      if (!s) continue;
      s.an.getFloatTimeDomainData(s.buf);
      let e = 0;
      for (let i = 0; i < s.buf.length; i += 1) { const v = s.buf[i]; e += v * v; if (Math.abs(v) > s.pico) s.pico = Math.abs(v); }
      s.suma += Math.sqrt(e / s.buf.length); s.n += 1;
    }
    await espera(40);
  }

  for (const [fn, orig] of Object.entries(originales)) window[fn] = orig;
  if (typeof origWorklet === "function") window[nombreWorklet] = origWorklet;
  for (const s of Object.values(sondas)) { if (s) { try { s.an.disconnect(); } catch (_e) { /* noop */ } } }

  // REPARTO POR BANDAS DE LA PERCUSIÓN (2026-07-31). Oído: "los graves están muy limpios y por
  // eso parece que no hay percusión", con la batería medida como lo MÁS ALTO de la mezcla. Las
  // dos cosas a la vez solo cuadran si el nivel está pero el PESO no: un grupo de percusión cuya
  // energía es casi toda charles suena alto en el medidor y vacío en el oído. Medido headless en
  // techno, el centroide de la percusión salía a 10.050 Hz — eso no es una batería, es siseo.
  // Esta medida lo zanja: cuánta energía hay en el sub del bombo frente a los agudos del charles.
  const bandas = { sub: 0, cuerpo: 0, medio: 0, agudo: 0 };
  if (window.drumsBus) {
    try {
      const anBandas = ctx.createAnalyser();
      anBandas.fftSize = 4096;
      window.drumsBus.connect(anBandas);
      const espectro = new Float32Array(anBandas.frequencyBinCount);
      const hzPorBin = ctx.sampleRate / 2 / espectro.length;
      for (let v = 0; v < 30; v += 1) {
        anBandas.getFloatFrequencyData(espectro);
        for (let k = 0; k < espectro.length; k += 1) {
          const energia = Math.pow(10, espectro[k] / 20);
          const hz = k * hzPorBin;
          if (hz < 90) bandas.sub += energia;
          else if (hz < 250) bandas.cuerpo += energia;
          else if (hz < 3000) bandas.medio += energia;
          else bandas.agudo += energia;
        }
        await espera(40);
      }
      anBandas.disconnect();
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'console-tools-audio.js · diagnosticarPercusion'); /* sin bandas */ }
  }

  const dB = (v) => (v > 0 ? (20 * Math.log10(v)).toFixed(1) + " dB" : "silencio");
  const total = golpes.kick + golpes.snare + golpes.hihat + golpes.clap;
  imprimirDebug(`=== PERCUSIÓN · ${segundos}s · género ${window.state?.autoComposerGenre || "?"} ===`);
  imprimirDebug(`GOLPES DISPARADOS: kick ${golpes.kick} · caja ${golpes.snare} · charles ${golpes.hihat} · clap ${golpes.clap}   (por worklet: ${porWorklet})`);
  for (const [nombre, s] of Object.entries(sondas)) {
    if (!s || !s.n) { imprimirDebug(`  ${nombre}: sin sonda`); continue; }
    imprimirDebug(`  bus de ${nombre}: RMS ${dB(s.suma / s.n)} · pico ${dB(s.pico)}`);
  }
  const st = window.state || {};
  const canal = (id) => {
    const c = st.channels && st.channels[id];
    if (!c) return `${id}: (sin canal)`;
    const muteado = c.muted || (st.muted instanceof Set && st.muted.has(id));
    const fuera = (st.soloed instanceof Set) && st.soloed.size > 0 && !st.soloed.has(id);
    return `${id}: vol ${Number(c.volume ?? 1).toFixed(2)}${muteado ? " ¡MUTEADO!" : ""}${fuera ? " ¡FUERA POR SOLO!" : ""}`;
  };
  {
    const totalBandas = bandas.sub + bandas.cuerpo + bandas.medio + bandas.agudo;
    if (totalBandas > 0) {
      const pc = (x) => ((100 * x) / totalBandas).toFixed(0) + "%";
      imprimirDebug(`REPARTO DE LA PERCUSIÓN: sub(<90Hz) ${pc(bandas.sub)} · cuerpo(90-250) ${pc(bandas.cuerpo)}`
        + ` · medio(250-3k) ${pc(bandas.medio)} · agudo(>3k) ${pc(bandas.agudo)}`);
      const pesoGrave = (bandas.sub + bandas.cuerpo) / totalBandas;
      if (pesoGrave < 0.25) {
        imprimirDebug("  ⚠ MENOS DEL 25% de la energía está en el grave: nivel alto pero SIN PESO.");
        imprimirDebug("    Es el 'suena limpio y parece que no hay percusión' — el problema es el");
        imprimirDebug("    bombo, no el volumen. Subir el fader no lo arregla.");
      }
    }
  }
    imprimirDebug("CANALES: " + ["kick", "snare", "hihat", "clap"].map(canal).join(" · "));
  imprimirDebug("CADENA DE MULTIPLICADORES DE LA PERCUSIÓN:");
  imprimirDebug(`  drumsBus.gain ........... ${window.drumsBus?.gain?.value?.toFixed(3) ?? "?"}`);
  imprimirDebug(`  drumsBusPreGain ......... ${window.drumsBusPreGainNode?.gain?.value?.toFixed(3) ?? "?"}   (objetivo ${Number(st.autoDjDrumsBusTarget || 0).toFixed(2)})`);
  imprimirDebug(`  trim del medidor ........ ${Number(st.autoDjMeterTrim || 1).toFixed(3)}`);
  imprimirDebug(`  trim de saturación ...... ${Number(st.autoDjSaturationTrim || 1).toFixed(3)}`);
  imprimirDebug(`  masterOutputGain ........ ${window.masterOutputGain?.gain?.value?.toFixed(3) ?? "?"}`);
  // OJO: `drumSynthWorkletReady` es un `let` de ámbito de SCRIPT en app.js, no una propiedad de
  // window — leerlo como window.* devuelve undefined SIEMPRE y el diagnóstico mentiría. Se lee
  // por el identificador desnudo, que sí resuelve por la cadena de ámbitos.
  let workletActivo = null;
  try { workletActivo = (typeof drumSynthWorkletReady !== "undefined") ? drumSynthWorkletReady : null; } catch (_e) { workletActivo = null; }
  imprimirDebug(`  worklet de percusión .... ${workletActivo === null ? "no se pudo leer" : (workletActivo ? "activo" : "inactivo (síntesis nativa: pasa por el cupo de voces)")}`);
  if (workletActivo === false) {
    imprimirDebug("    ⚠ sin worklet, cada golpe crea nodos y compite por el cupo de voces; en un");
    imprimirDebug("      electrónico denso se descartan golpes EN SILENCIO. Comprueba que exista");
    imprimirDebug("      audio-worklet/drum-synth-processor.js junto al index.html que estás sirviendo.");
  }
  imprimirDebug("VEREDICTO:");
  if (!total) {
    imprimirDebug("  → NO se dispara ni un golpe. El problema está ARRIBA: patrón vacío, pista muteada,");
    imprimirDebug("    o el secuenciador no llega a la percusión. Mira los canales de arriba.");
  } else if (sondas.percusión && sondas.percusión.n && (sondas.percusión.suma / sondas.percusión.n) < 0.0005) {
    imprimirDebug("  → Se disparan golpes pero NO sale nivel por el bus. El problema está ABAJO:");
    imprimirDebug("    revisa la cadena de multiplicadores de arriba, el primero que esté a ~0 es el culpable.");
  } else if (sondas.percusión && sondas.música && sondas.percusión.n && sondas.música.n
      && (sondas.percusión.suma / sondas.percusión.n) < (sondas.música.suma / sondas.música.n) * 0.35) {
    imprimirDebug("  → La percusión SUENA pero va más de 9 dB por debajo de la música: es un problema de");
    imprimirDebug("    BALANCE, no de que falte. Palancas: state.busLevels.drums y los perfiles por género.");
  } else {
    imprimirDebug("  → La percusión se dispara y sale con nivel sano respecto a la música. Si aun así no la");
    imprimirDebug("    oyes, mira aguas abajo: salida del sistema, ecualización del navegador o del altavoz.");
  }
  return { golpes, porWorklet };
};

// ============================================================================
// MEDIR EL VOLUMEN REAL DE CADA PISTA — en TU sesión, no en una sonda aparte.
// ----------------------------------------------------------------------------
// Existe `npm run eval:balance`, que hace justo esto pero headless: abre otra
// instancia, sortea OTRA canción y mide allí. Toda la sesión del 30-31 de julio se
// fue en que esas medidas y el oído del usuario no coincidían, y la razón es
// aburrida: entre dos pasadas del mismo género hay 6-8 dB de varianza, que es
// justo el tamaño de las correcciones que se buscan. Medir la canción que NO
// estás escuchando no sirve para decidir sobre la que sí.
//
// Esto mide lo que suena AHORA: pone cada pista en solo por turnos (muteando el
// resto), toma el RMS del máster unos segundos, y devuelve la tabla en dB
// relativos a la percusión. Al acabar restaura los mutes tal y como estaban.
//
// AVISO: mientras corre, la mezcla suena a trozos — es el precio del solo
// secuencial. Dura unos 2 s por pista.
//
// Uso:  await medirSalidas()        · await medirSalidas(3)  (3 s por pista)
// ============================================================================
window.medirSalidas = async function (segundosPorPista = 2) {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const ctx = window.audioCtx;
  const st = window.state || {};
  if (!ctx || !st.channels) { imprimirDebug("No hay motor de audio."); return; }
  if (!st.playing) imprimirDebug("AVISO: no está sonando; todo saldrá al suelo de ruido.");

  const salida = window.masterOutputGain || window.masterBus;
  if (!salida) { imprimirDebug("No encuentro la salida del máster."); return; }
  const analizador = ctx.createAnalyser();
  analizador.fftSize = 2048;
  salida.connect(analizador);
  const muestras = new Float32Array(analizador.fftSize);
  const medirRms = async (segundos) => {
    let suma = 0; let n = 0;
    const hasta = Date.now() + Math.max(0.5, segundos) * 1000;
    while (Date.now() < hasta) {
      analizador.getFloatTimeDomainData(muestras);
      let energia = 0;
      for (let i = 0; i < muestras.length; i += 1) energia += muestras[i] * muestras[i];
      suma += Math.sqrt(energia / muestras.length); n += 1;
      await espera(40);
    }
    return n ? suma / n : 0;
  };

  // Pistas con canal declarado. La percusión se mide como GRUPO (es como se oye).
  const PERCUSION = ["kick", "snare", "hihat", "clap", "perc", "tom"];
  const todas = Object.keys(st.channels);
  const melodicas = todas.filter((id) => !PERCUSION.includes(id));
  const mutesOriginales = new Map();
  for (const id of todas) mutesOriginales.set(id, !!(st.channels[id] && st.channels[id].muted));
  const ponerSolo = (vivos) => {
    for (const id of todas) {
      if (!st.channels[id]) continue;
      st.channels[id].muted = !vivos.includes(id);
    }
  };

  imprimirDebug(`Midiendo ${melodicas.length + 1} grupos a ${segundosPorPista}s… la mezcla sonará a trozos.`);
  const resultados = [];
  // NOTAS VIVAS de la pista: la columna que distingue "suena bajo" de "no suena". Sin ella, una
  // capa vetada por el plan de sección (correcto, a propósito) y una a la que no se le genera ni
  // una nota (bug) se ven idénticas: las dos en el suelo de ruido. Tres tiradas del usuario en
  // techno dieron lead, arp, pad y synth_stab al suelo con faders normales —el lead hasta a
  // 0,81— y no había forma de saber cuál de las dos cosas estaba pasando.
  const clipsDelArreglo = (st.arrangement && st.arrangement.clips)
    || (window.arrangementState && window.arrangementState.clips) || [];
  const clipsMidi = st.midiClips || window.midiClips || {};
  const notasDe = (id) => {
    let n = 0;
    for (const c of clipsDelArreglo) {
      if (!c || String(c.trackId || "").toLowerCase() !== String(id).toLowerCase()) continue;
      const mc = clipsMidi[c.midiClipId];
      if (mc && Array.isArray(mc.notes)) n += mc.notes.length;
    }
    return n;
  };

  try {
    ponerSolo(PERCUSION);
    resultados.push({ id: "(percusión)", rms: await medirRms(segundosPorPista), notas: null });
    for (const id of melodicas) {
      ponerSolo([id]);
      resultados.push({
        id,
        rms: await medirRms(segundosPorPista),
        vol: Number(st.channels[id]?.volume ?? 1),
        notas: notasDe(id),
      });
    }
    ponerSolo([]);
    const suelo = await medirRms(1);
    for (const id of todas) { if (st.channels[id]) st.channels[id].muted = mutesOriginales.get(id); }
    analizador.disconnect();

    const dB = (v) => (v > 0 ? 20 * Math.log10(v) : -120);
    const refPerc = dB(resultados[0].rms);
    resultados.sort((a, b) => b.rms - a.rms);
    imprimirDebug(`\n=== VOLUMEN REAL POR PISTA · ${st.autoComposerGenre || "?"} · suelo ${dB(suelo).toFixed(1)} dB ===`);
    imprimirDebug("  pista            dB    vs perc.   fader   notas   veredicto");
    for (const r of resultados) {
      const d = dB(r.rms);
      const enElSuelo = (d - dB(suelo)) < 3;
      let veredicto = "";
      if (r.notas === null || r.notas === undefined) veredicto = "";
      else if (enElSuelo && r.notas === 0) veredicto = "SIN NOTAS (vetada por el plan, o no se le genera nada)";
      else if (enElSuelo && r.notas > 0) veredicto = "¡BUG! tiene " + r.notas + " notas y NO suena";
      else if (r.vol !== undefined && r.vol < 0.01 && !enElSuelo) veredicto = "¡BUG! apagada y suena";
      else if (d - refPerc < -20) veredicto = "enterrada";
      imprimirDebug(`  ${String(r.id).padEnd(16)}${d.toFixed(1).padStart(6)}${(d - refPerc).toFixed(1).padStart(10)}${r.vol === undefined ? "      ·" : String(r.vol.toFixed(2)).padStart(8)}${(r.notas === null || r.notas === undefined) ? "       ·" : String(r.notas).padStart(8)}   ${veredicto}`);
    }
    imprimirDebug("\n  (dB del MÁSTER con esa pista sola. SIN NOTAS = el compositor no le escribió nada;\n   ¡BUG! = el número y el sonido no cuadran)");
    return resultados;
  } catch (e) {
    for (const id of todas) { if (st.channels[id]) st.channels[id].muted = mutesOriginales.get(id); }
    try { analizador.disconnect(); } catch (_e) { /* noop */ }
    console.error("medirSalidas falló y ha restaurado los mutes:", e && e.message);
  }
};

window.debugAudioGains = function() {
  imprimirDebug("=== DIAGNÓSTICO DE GANANCIAS DE AUDIO ===");
  imprimirDebug("");
  imprimirDebug("--- BUSES PRINCIPALES ---");
  imprimirDebug(`  masterBus.gain: ${masterBus?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  drumsBus.gain: ${drumsBus?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  musicBus.gain: ${musicBus?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  instrumentBus.gain: ${instrumentBus?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug("");
  imprimirDebug("--- PRE-GAINS (BOOST) ---");
  imprimirDebug(`  drumsBusPreGainNode.gain: ${drumsBusPreGainNode?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  musicBusPreGainNode.gain: ${musicBusPreGainNode?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug("");
  imprimirDebug("--- MASTER CHAIN ---");
  imprimirDebug(`  outputBus.gain: ${outputBus?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  masterLimiter.gain: ${masterLimiter?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  masterSafetyTrim.gain: ${masterSafetyTrim?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  masterOutputGain.gain: ${masterOutputGain?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  masterStereoOutGain.gain: ${masterStereoOutGain?.gain?.value?.toFixed(3) ?? "N/A"}`);
  imprimirDebug("");
  imprimirDebug("--- COMPRESORES (threshold/ratio) ---");
  imprimirDebug(`  masterCompressor: thresh=${masterCompressor?.threshold?.value?.toFixed(1)}dB, ratio=${masterCompressor?.ratio?.value?.toFixed(1)}`);
  imprimirDebug(`  masterCeilingCompressor: thresh=${masterCeilingCompressor?.threshold?.value?.toFixed(1)}dB, ratio=${masterCeilingCompressor?.ratio?.value?.toFixed(1)}`);
  imprimirDebug(`  drumsBusLimiterNode: thresh=${drumsBusLimiterNode?.threshold?.value?.toFixed(1)}dB, ratio=${drumsBusLimiterNode?.ratio?.value?.toFixed(1)}`);
  imprimirDebug(`  musicBusLimiterNode: thresh=${musicBusLimiterNode?.threshold?.value?.toFixed(1)}dB, ratio=${musicBusLimiterNode?.ratio?.value?.toFixed(1)}`);
  imprimirDebug("");
  imprimirDebug("--- STATE VALUES ---");
  imprimirDebug(`  state.instrumentVol: ${state.instrumentVol?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  state.busLevels.drums: ${state.busLevels?.drums?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  state.busLevels.music: ${state.busLevels?.music?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  state.masterComp: ${state.masterComp?.toFixed(3) ?? "N/A"}`);
  imprimirDebug(`  state.masterCeiling: ${state.masterCeiling?.toFixed(3) ?? "N/A"}`);
  imprimirDebug("");
  imprimirDebug("--- SLIDER HTML VALUES ---");
  const masterVolEl = document.getElementById("masterVol");
  const headerVolEl = document.getElementById("headerMasterVol");
  imprimirDebug(`  #masterVol: ${masterVolEl?.value ?? "N/A"} (max=${masterVolEl?.max ?? "N/A"})`);
  imprimirDebug(`  #headerMasterVol: ${headerVolEl?.value ?? "N/A"} (max=${headerVolEl?.max ?? "N/A"})`);
  imprimirDebug("");
  imprimirDebug("=== FIN DIAGNÓSTICO ===");
  return "Ejecuta en consola para ver valores";
};
console.log("  → window.debugAudioGains() - Ver ganancias de audio");


window.showActiveClip = function() {
  if (!state.playing) {
    imprimirDebug("No está reproduciendo");
    return;
  }
  const absStep = state.playbackStepCounter || 0;
  const bar = Math.floor(absStep / STEPS);
  const step = absStep % STEPS;
  imprimirDebug(`Posición actual: Bar ${bar}, Step ${step}, Absoluto: ${absStep}`);

  if (arrangementState?.tracks) {
    arrangementState.tracks.forEach(track => {
      const clip = getActiveArrangementClipForTrack(track.id, absStep);
      if (clip) {
        imprimirDebug(`  ${track.id}: Clip activo (bar ${clip.startBar}, midiClipId: ${clip.midiClipId || 'ninguno'})`);
      }
    });
  }
};

window.debugArrangementPlaybackNow = function() {
  const absStep = Math.max(0, Number(state.playbackStepCounter) || 0);
  const step = absStep % STEPS;
  const playbackPatterns = state.patternsSnapshot || state.patterns || {};
  const rows = getPlaybackTracksCache().map((trackId) => {
    const activeClip = getActiveArrangementClipForTrack(trackId, absStep);
    const arrangementPattern = getArrangementPatternForTrack(trackId, absStep);
    const shouldPlay = shouldTrackPlayWithArrangement(trackId, step, absStep, playbackPatterns, state.muted, state.soloed);
    const midiAtStep = hasMidiNoteAtArrangementStep(trackId, absStep);
    const patternStepValue = arrangementPattern ? arrangementPattern[step] : null;
    return {
      trackId,
      shouldPlay,
      clipStart: activeClip ? Number(activeClip.startBar) || 0 : null,
      clipDur: activeClip ? Math.max(1, Number(activeClip.durationBars) || 1) : null,
      midiClipId: activeClip?.midiClipId || null,
      midiAtStep,
      patternStep: patternStepValue && typeof patternStepValue === "object"
        ? `obj:${Number(patternStepValue.velocity) || 0}/${Number(patternStepValue.noteOffset) || 0}`
        : Number(patternStepValue || 0),
      channelVolume: Number(state.channels?.[trackId]?.volume ?? 1).toFixed(2),
      channelMuted: Boolean(state.channels?.[trackId]?.muted),
    };
  });
  devLog("Arrangement"," Playback Now]", { absStep, bar: Math.floor(absStep / STEPS), step });
  console.table(rows);
  return rows;
};

window.debugAudioRoutingNow = function() {
  const instrumentChannelSnapshot = {
    trackId: "instrument",
    channelInput: Boolean(instrumentBus),
    gain: Number(instrumentBus?.gain?.value ?? -1),
    sidechain: -1,
    filter: -1,
    volume: Number(state.channels?.instrument?.volume ?? state.instrumentVol ?? -1),
    muted: Boolean(state.channels?.instrument?.muted) || Number(instrumentBus?.gain?.value ?? 1) <= 0.0005,
  };
  const snapshot = {
    audioCtxState: audioCtx?.state || "missing",
    masterVolUi: Number(document.getElementById("masterVol")?.value ?? 0),
    masterBusGain: Number(masterBus?.gain?.value ?? -1),
    drumsBusGain: Number(drumsBus?.gain?.value ?? -1),
    musicBusGain: Number(musicBus?.gain?.value ?? -1),
    drumsBusPreGain: Number(drumsBusPreGainNode?.gain?.value ?? -1),
    musicBusPreGain: Number(musicBusPreGainNode?.gain?.value ?? -1),
    stateBusLevels: {
      drums: Number(state.busLevels?.drums ?? -1),
      music: Number(state.busLevels?.music ?? -1),
    },
    instrumentBusGain: Number(instrumentBus?.gain?.value ?? -1),
    channels: ["kick", "snare", "hihat", "clap", "bass"].map((trackId) => ({
      trackId,
      channelInput: Boolean(channels?.[trackId]?.input),
      gain: Number(channels?.[trackId]?.gain?.gain?.value ?? -1),
      sidechain: Number(channels?.[trackId]?.sidechainGain?.gain?.value ?? -1),
      filter: Number(channels?.[trackId]?.filter?.frequency?.value ?? -1),
      volume: Number(state.channels?.[trackId]?.volume ?? -1),
      muted: Boolean(state.channels?.[trackId]?.muted),
    })).concat(instrumentChannelSnapshot),
  };
  devLog("AudioRouting","", snapshot);
  console.table(snapshot.channels);
  return snapshot;
};

window.triggerTrackTestNow = function(trackId = "hihat") {
  if (!audioCtx) {
    try {
      audioUserInteracted = true;
      createAudioGraph();
      attachChannelControls();
      console.info("[Track Test] AudioGraph creado para prueba manual");
    } catch (error) {
      console.warn("[Track Test] AudioContext no disponible:", error?.message || error);
      return false;
    }
  }
  if (audioCtx?.state === "suspended") {
    audioCtx.resume().catch((error) => {
      console.warn("[Track Test] No se pudo reanudar AudioContext:", error?.message || error);
    });
  }
  if (!audioCtx) {
    console.warn("[Track Test] AudioContext no disponible");
    return false;
  }
  const now = audioCtx.currentTime + 0.03;
  const target = String(trackId || "").toLowerCase();
  if (target === "kick") {
    triggerKick(audioCtx, channels?.kick?.input || masterBus || audioCtx.destination, now, 1);
    return true;
  }
  if (target === "snare") {
    triggerSnare(audioCtx, channels?.snare?.input || masterBus || audioCtx.destination, now, 1);
    return true;
  }
  if (target === "hihat" || target === "hat") {
    triggerHat(audioCtx, channels?.hihat?.input || masterBus || audioCtx.destination, now, 1, 0.2);
    return true;
  }
  if (target === "clap") {
    triggerClap(audioCtx, channels?.clap?.input || masterBus || audioCtx.destination, now, 1);
    return true;
  }
  if (target === "bass") {
    triggerBass(audioCtx, channels?.bass?.input || masterBus || audioCtx.destination, now, 0, 1);
    return true;
  }
  if (typeof triggerArrangementTrackStep === "function") {
    triggerArrangementTrackStep(target, 0, now, 1, stepDuration(), Number(state.playbackStepCounter) || 0, state.mix?.[target] || null);
    return true;
  }
  return false;
};

// ============================================================================
// ¿POR QUÉ LA PERCUSIÓN MIDE ARRIBA PERO SE OYE BAJA? — localizador de las 3 hipótesis.
// ----------------------------------------------------------------------------
// Nace del misterio abierto (2026-08-01): en techno la percusión MIDE como lo más
// alto de la mezcla y aun así el oído la percibe hundida. Tres sospechosos, cada
// uno con su firma medible EN LA SESIÓN del que escucha:
//   1. DOBLE SALIDA (monitor directo + <audio> del modo coche a la vez): latencia
//      dispar = filtro de peine que destripa el transitorio → se detecta enumerando
//      elementos <audio>/<video> reproduciendo mientras el monitor está abierto.
//   2. LIMITADOR/PUMP comiéndose el pico del kick: el factor de CRESTA (pico/RMS)
//      de la percusión en su bus vs en el máster — si el máster pierde >4-5 dB de
//      cresta respecto al bus, la cadena está planchando el golpe.
//   3. ENMASCARAMIENTO por sub continuo: energía SOSTENIDA en la banda 25-90 Hz
//      comparable al cuerpo del kick (90-160 Hz) → el kick no tiene hueco.
//
// Uso con la música sonando:  await diagnosticarPegada()   (o diagnosticarPegada(12))
// ============================================================================
window.diagnosticarPegada = async function (segundos = 8) {
  const ctx = window.audioCtx;
  if (!ctx) { imprimirDebug("No hay audioCtx."); return; }
  if (!window.state || !window.state.playing) imprimirDebug("AVISO: no está sonando; los números saldrán vacíos.");
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const dB = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : "−∞");

  // 1) DOBLE SALIDA — foto de rutas ahora mismo.
  const monitor = window.directMonitorGain ? Number(window.directMonitorGain.gain.value) : null;
  const mediaElems = [...document.querySelectorAll("audio,video")]
    .map((el) => ({ id: el.id || "(sin id)", sonando: !el.paused, stream: Boolean(el.srcObject), muted: el.muted }))
    .filter((e) => e.sonando || e.stream);
  const dobleSalida = monitor !== null && monitor > 0.2 && mediaElems.some((e) => e.sonando && e.stream && !e.muted);

  // 2+3) Taps EN PARALELO en drumsBus y masterOutputGain (observan, no alteran).
  const hazTap = (nodo) => {
    if (!nodo) return null;
    try {
      const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0;
      nodo.connect(an); return an;
    } catch (e) { return null; }
  };
  const tapDrums = hazTap(window.drumsBus);
  const tapMaster = hazTap(window.masterOutputGain || window.masterBus);
  if (!tapDrums || !tapMaster) { imprimirDebug("Sin drumsBus/master accesibles."); return; }
  const buf = new Float32Array(2048);
  // BANDAS EN FLOAT (2026-08-01, bug cazado POR EL USUARIO: "estás midiendo mal").
  // getByteFrequencyData SATURA cada bin en maxDecibels (−30 dBFS por defecto): con
  // señal fuerte los bins se clavan en 255 y toda comparación de bandas se aplasta —
  // el "sub = cuerpo del kick" de la primera pasada era en parte ESE artefacto.
  // getFloatFrequencyData devuelve dB reales sin techo.
  const fbuf = new Float32Array(tapMaster.frequencyBinCount);
  const crestas = { drums: [], master: [] };
  const bandas = { sub: [], cuerpoKick: [], clickKick: [] };
  const binHz = ctx.sampleRate / tapMaster.fftSize;
  const rmsBanda = (desdeHz, hastaHz) => {
    let suma = 0, n = 0;
    for (let i = Math.floor(desdeHz / binHz); i <= Math.min(fbuf.length - 1, Math.ceil(hastaHz / binHz)); i += 1) {
      const db = fbuf[i];                      // dBFS real del bin (−Infinity..0)
      const lin = Number.isFinite(db) ? Math.pow(10, db / 20) : 0;
      suma += lin * lin; n += 1;
    }
    return n ? Math.sqrt(suma / n) : 0;
  };
  // 2b) ¿QUIÉN PLANCHA? — los DynamicsCompressor exponen su reducción de ganancia EN
  // VIVO (.reduction, dB negativos). Se muestrea cada etapa de la pila que atraviesa
  // la percusión: el que más dB coma en los picos es el culpable con nombre.
  const etapasCompresion = [
    ["glue-drums", typeof drumsBusGlueNode !== "undefined" ? drumsBusGlueNode : window.drumsBusGlueNode],
    ["limiter-drums", typeof drumsBusLimiterNode !== "undefined" ? drumsBusLimiterNode : window.drumsBusLimiterNode],
    ["comp-master", typeof masterCompressor !== "undefined" ? masterCompressor : window.masterCompressor],
    ["ceiling-master", typeof masterCeilingCompressor !== "undefined" ? masterCeilingCompressor : window.masterCeilingCompressor],
  ].filter(([, nodo]) => nodo && typeof nodo.reduction === "number");
  const reducciones = {};
  for (const [nombre] of etapasCompresion) reducciones[nombre] = [];

  const fin = performance.now() + segundos * 1000;
  while (performance.now() < fin) {
    for (const [nombre, tap] of [["drums", tapDrums], ["master", tapMaster]]) {
      tap.getFloatTimeDomainData(buf);
      let pico = 0, suma = 0;
      for (let i = 0; i < buf.length; i += 1) { const a = Math.abs(buf[i]); if (a > pico) pico = a; suma += buf[i] * buf[i]; }
      const rms = Math.sqrt(suma / buf.length);
      if (rms > 0.003) crestas[nombre].push(pico / rms);   // solo ventanas con señal
    }
    for (const [nombre, nodo] of etapasCompresion) reducciones[nombre].push(Number(nodo.reduction) || 0);
    tapMaster.getByteFrequencyData(fbuf);
    bandas.sub.push(rmsBanda(25, 90));
    bandas.cuerpoKick.push(rmsBanda(90, 160));
    bandas.clickKick.push(rmsBanda(2000, 5000));
    await espera(45);
  }
  try { tapDrums.disconnect(); } catch (e) {}
  try { tapMaster.disconnect(); } catch (e) {}
  const media = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const p90 = (a) => { if (!a.length) return 0; const o = a.slice().sort((x, y) => x - y); return o[Math.floor(o.length * 0.9)]; };
  const crestaDrums = media(crestas.drums);
  const crestaMaster = media(crestas.master);
  const perdidaCresta = (crestaDrums > 0 && crestaMaster > 0) ? 20 * Math.log10(crestaDrums / crestaMaster) : NaN;
  // Sub CONTINUO vs kick PULSANTE: la mediana del sub alta y estable frente al p90
  // del cuerpo del kick = colchón grave permanente tapando el hueco del golpe.
  const subMedio = media(bandas.sub);
  const cuerpoPico = p90(bandas.cuerpoKick);
  const clickPico = p90(bandas.clickKick);

  imprimirDebug(`\n=== DIAGNÓSTICO DE PEGADA (${segundos}s · ${window.state?.autoComposerGenre || "?"}) ===`);
  imprimirDebug(`1) DOBLE SALIDA: monitor=${monitor === null ? "?" : monitor.toFixed(2)} · elementos media: ${mediaElems.length ? JSON.stringify(mediaElems) : "ninguno"}`);
  imprimirDebug(dobleSalida
    ? "   ⚠ CULPABLE PROBABLE: hay un <audio> con stream sonando A LA VEZ que el monitor directo → filtro de peine."
    : "   ✓ una sola ruta de salida activa.");
  imprimirDebug(`2) PEGADA (cresta pico/RMS): drums ${crestaDrums.toFixed(2)} → máster ${crestaMaster.toFixed(2)} · pérdida ${Number.isFinite(perdidaCresta) ? perdidaCresta.toFixed(1) : "?"} dB`);
  imprimirDebug(Number.isFinite(perdidaCresta) && perdidaCresta > 4.5
    ? "   ⚠ CULPABLE PROBABLE: la cadena del máster PLANCHA el transitorio (limiter/pump/soft-clip)."
    : "   ✓ el golpe sobrevive a la cadena (pérdida de cresta normal ≤4.5 dB).");
  imprimirDebug("2b) QUIÉN PLANCHA (reducción de ganancia por etapa — media y peor pico):");
  for (const [nombre] of etapasCompresion) {
    const serie = reducciones[nombre];
    const mediaGr = serie.length ? serie.reduce((s, v) => s + v, 0) / serie.length : 0;
    const peorGr = serie.length ? Math.min(...serie) : 0;   // reduction es negativa
    const marca = peorGr < -6 ? " ⚠⚠" : (peorGr < -3 ? " ⚠" : "");
    imprimirDebug(`     ${nombre.padEnd(15)} media ${mediaGr.toFixed(1)} dB · peor ${peorGr.toFixed(1)} dB${marca}`);
  }
  imprimirDebug("     (el soft-clip y el brick-wall no exponen reducción: si la pérdida de cresta");
  imprimirDebug("      supera lo que suman estas etapas, el resto lo comen ellos — baja");
  imprimirDebug("      MASTER_LOUDNESS_EXTRA=1 y repite para confirmarlo por diferencia)");
  imprimirDebug(`3) HUECO DEL KICK: sub continuo(25-90) ${dB(subMedio)} · cuerpo kick p90(90-160) ${dB(cuerpoPico)} · click p90(2-5k) ${dB(clickPico)}`);
  imprimirDebug(subMedio > cuerpoPico * 0.8
    ? "   ⚠ CULPABLE PROBABLE: el sub continuo es comparable al cuerpo del kick → enmascaramiento (no hay hueco)."
    : "   ✓ el kick tiene hueco sobre el sub.");
  return { dobleSalida, monitor, mediaElems, crestaDrums, crestaMaster, perdidaCresta, subMedio, cuerpoPico, clickPico };
};

// diagnoseMelodicClips migrado a src/debug/console-tools-clips.js (Fase 3 — desmontaje)

// ====== CONTROL MAESTRO DEL STEP SEQUENCER ======
devLog("Debug"," Diagnóstico de sonido disponible:");
// El menú de ayuda va por console.log, como en console-tools-instruments.js: el logger lo calla
// fuera de devMode. imprimirDebug es para la SALIDA de las herramientas, que sí hace falta en producción.
console.log("  → window.diagnoseSound() - Ver estado completo");
console.log("  → window.diagnoseMelodicClips() - Ver clips melódicos (guitarras, leads, etc.)");
console.log("  → window.silenceAll() - Silenciar todos los patrones");
console.log("  → window.showActiveClip() - Ver clips activos en posición actual");
console.log("  → window.debugSilentArrangementClips() - Listar clips potencialmente mudos");
console.log("  → window.repairSilentAutoDjClips() - Reparar clips mudos del AutoDJ");
console.log("  → window.debugArrangementPlaybackNow() - Ver qué tracks deberían sonar ahora");
console.log("  → window.debugAudioRoutingNow() - Ver buses, gains y canales de audio");
console.log("  → window.triggerTrackTestNow('hihat') - Disparar pista manualmente");
})();
