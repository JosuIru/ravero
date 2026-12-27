/**
 * AUDITOR DEL BAJO (2026-07-11, "creo que el bass funciona mal en muchos géneros").
 *
 * Captura PASIVA: en cada cambio de género (sondeado cada 2 s, coste cero),
 * espera ~10 s a que el género asiente y registra UNA fila con la cadena
 * completa del bajo y un VEREDICTO automático:
 *
 *   mapa      — banco que getGenreTrackInstrument(género,'bass') declara
 *   receta    — bassBank de la receta de canción activa (si la hay; manda sobre el mapa)
 *   canal     — instrumento REALMENTE asignado al canal 'bass'
 *   voces     — qué bancos SONARON de verdad (anillo __sampleTriggerLog con track,
 *               ruta sample/synth incluida) en los últimos 10 s
 *   veredicto — ✅ | ❌ PEGADO (canal≠esperado) | ❌ VOZ AJENA (suena otro banco)
 *               | ⚠ MUDO (0 voces de bajo) | ⚠ SIN MAPA
 *
 * Uso: se arma solo (window.BASS_AUDIT !== false). Tras una sesión saltando
 * géneros: `auditBass()` en consola → tabla, o pegar
 * `JSON.stringify(window.__bassAudit)` en el chat. Snapshot puntual del género
 * actual: `auditBass(true)`.
 */
(function () {
  'use strict';

  const ES_TRACK_BAJO = /^(bass|sub|808|bass_synth|reese)$/;
  const filas = () => (window.__bassAudit = window.__bassAudit || []);

  function vocesDeBajoRecientes(segundos) {
    const ctx = window.audioCtx;
    const ahora = ctx ? ctx.currentTime : 0;
    const anillo = window.__sampleTriggerLog || [];
    return anillo.filter((hit) => hit && ES_TRACK_BAJO.test(String(hit.track || ""))
      && (ahora - hit.t) <= segundos);
  }

  // EL TIMBRE DEL SYNTH-BASS LO SORTEA LA CANCIÓN, NO EL MAPA (2026-08-25, falso
  // positivo en hardcore: "❌ VOZ AJENA ((synth) acid) | esperado: sub"). El mapa declara
  // `bass_synth: "sub"` para hardcore, pero accomp-reroll sortea por canción entre
  // ['infernalbass','sub','acid'] — acid es una CARA legítima del género, no una fuga.
  // El auditor comparaba además peras con manzanas: el `esperado`/`canal` son los de la
  // pista de fundación 'bass' y la voz venía de 'bass_synth', que no tiene canal propio
  // en state.channels. Aquí se acepta cualquier preset del pool de ESA pista.
  function esCaraDelPool(claveDominante, bancoDominante, genero) {
    const pista = String(claveDominante || "").split(":")[0];
    if (pista === "bass") return false;   // la fundación sí manda por mapa/receta
    const paleta = (window.GENRE_ACCOMP_PALETTE || {})[genero] || {};
    const pool = paleta[pista];
    if (!Array.isArray(pool) || !pool.length) return false;
    const voz = String(bancoDominante || "").replace(/^\((synth|bass-synth)\) /, "");
    return pool.some((preset) => voz.includes(preset));
  }

  function snapshotBajo() {
    const genero = String(window.state?.autoComposerGenre || "?").toLowerCase();
    const esOrbita = typeof window.isIngravidezOrbitaMode === "function"
      && window.isIngravidezOrbitaMode();
    const mapa = (typeof window.getGenreTrackInstrument === "function")
      ? String(window.getGenreTrackInstrument(genero, "bass") || "") : "";
    const receta = (typeof window.getActiveSongRecipe === "function")
      ? String(window.getActiveSongRecipe()?.bassBank || "") : "";
    const canal = String(window.state?.channels?.bass?.instrument || "");
    // Órbita vive internamente bajo `ingravidez`, cuyo mapa base no declara bajo
    // para no contaminar el modo contemplativo. En Órbita el bajo es obligatorio:
    // la receta o, durante la transición antes de cargarla, el canal synth son la
    // fuente correcta de verdad.
    const esperado = receta || mapa || (esOrbita ? (canal || "reese") : "");
    const voces = vocesDeBajoRecientes(10);
    // Desglose por PISTA:banco — sin la pista no se distingue el bajo de
    // fundación ('bass') del synth-bass del blueprint ('bass_synth'/'reese'),
    // y la voz ajena suele ser UNO de los dos heredando el banco del lead.
    const bancosVoz = {};
    for (const v of voces) {
      const clave = (v.track || "?") + ":" + v.bank;
      bancosVoz[clave] = (bancosVoz[clave] || 0) + 1;
    }
    const claveDominante = Object.keys(bancosVoz).sort((a, b) => bancosVoz[b] - bancosVoz[a])[0] || "";
    const bancoDominante = claveDominante.split(":").slice(1).join(":");
    // Veredicto: comparar por INCLUSIÓN laxa (canal "bass-electric" casa con voz
    // "bass-electric"; esperado "sub"/"reese" casa con "(synth) sub-*"/reese).
    // ARTICULACIONES HERMANAS (2026-08-25, falsos positivos en rock y metal): el
    // sustituto de bass-electric por articulación Karoryfer (dedos en general, PÚA en
    // punk/metal/hardrock/grunge…, ghost en las dead notes) es el comportamiento
    // BUSCADO —trigger-one-shot lo hace a propósito— y el auditor lo denunciaba como
    // "❌ VOZ AJENA (bass-finger-kar)" en cada pase por rock o metal. Misma lista que
    // ARTICULATION_SIBLING_BANKS en sync-genre-instruments.
    const HERMANAS = {
      "bass-electric": ["bass-finger-kar", "bass-pick-kar", "bass-ghost-kar"],
    };
    const casa = (voz, ref) => !ref || !voz
      || voz.includes(ref) || ref.includes(voz.replace(/^\(synth\) /, ""))
      || (HERMANAS[ref] || []).some((hermana) => voz.includes(hermana))
      // La ruta dedicada del bajo synth reporta "(bass-synth) worklet-…": casa
      // con cualquier expectativa de tipo synth (sub/reese/808/wobble/synth).
      || (voz.startsWith("(bass-synth)") && /^(sub|reese|808|wobble|synth|acid|infernalbass)/.test(ref));
    let veredicto = "✅";
    if (!esperado) veredicto = "⚠ SIN MAPA";
    else if (!voces.length) veredicto = "⚠ MUDO";
    else if (canal && esperado && !casa(canal, esperado) && !casa(esperado, canal)) veredicto = "❌ PEGADO canal≠" + esperado;
    else if (bancoDominante && !casa(bancoDominante, esperado) && !casa(bancoDominante, canal)
             && !esCaraDelPool(claveDominante, bancoDominante, genero)) {
      veredicto = "❌ VOZ AJENA (" + bancoDominante + ")";
    } else {
      // Aunque la voz DOMINANTE sea correcta, cualquier pista de bajo tocando un
      // banco melódico es una fuga (07-11: reese:fm-piano×2 pasaba oculta bajo
      // el worklet dominante y el veredicto salía ✅).
      const fugaMelodica = Object.keys(bancosVoz).find((clave) =>
        /(piano|rhodes|guitar|violin|cello|harp|flute|accordion|organ|trumpet|sax|vibraphone|kalimba)/.test(clave.split(":").slice(1).join(":")));
      if (fugaMelodica) veredicto = "❌ FUGA (" + fugaMelodica + "×" + bancosVoz[fugaMelodica] + ")";
    }
    return {
      t: new Date().toLocaleTimeString(), genero,
      esperado: esperado + (receta ? " (receta)" : mapa ? " (mapa)" : ""),
      canal,
      voces: Object.entries(bancosVoz).map(([b, n]) => b + "×" + n).join(", ") || "(mudo)",
      nVoces: voces.length,
      veredicto,
    };
  }

  // Géneros donde el bajo calla POR DISEÑO (paisajes sin pulso): un ⚠ MUDO ahí
  // es falso positivo, no bug. Órbita NO está (su bajo debe sonar).
  const SIN_BAJO_POR_DISENO = new Set(["ambient", "newage", "chillout", "ingravidez", "sueno", "cinematic"]);

  // Auto-captura: al detectar cambio de género, fila a los ~12 s (que asiente).
  // MUDO a los 12 s puede ser la INTRO (el bajo entra después): re-comprobar a
  // los ~32 s y solo registrar el MUDO si sigue callado. "auto" es pseudo-género
  // transitorio del arranque: se ignora.
  let generoVisto = null;
  function registrar(fila) {
    filas().push(fila);
    if (filas().length > 60) filas().splice(0, filas().length - 40);
    if (fila.veredicto !== "✅") console.warn("[BassAudit]", fila.genero, fila.veredicto, "| esperado:", fila.esperado, "| canal:", fila.canal, "| voces:", fila.voces);
  }
  setInterval(() => {
    if (!window.state) return;
    const g = String(window.state.autoComposerGenre || "");
    if (!g || g === generoVisto) return;
    generoVisto = g;
    if (g === "auto" || g === "?") return;
    setTimeout(() => {
      if (String(window.state?.autoComposerGenre || "") !== g) return; // ya rotó otra vez
      const fila = snapshotBajo();
      if (fila.veredicto === "⚠ MUDO") {
        const orbitaActiva = typeof window.isIngravidezOrbitaMode === "function"
          && window.isIngravidezOrbitaMode();
        if (SIN_BAJO_POR_DISENO.has(fila.genero) && !orbitaActiva) {
          fila.veredicto = "✅ (sin bajo por diseño)"; registrar(fila); return;
        }
        // FALSO MUDO CORREGIDO: la ventana se ancla al FLIP del género, pero el cambio real espera
        // frontera de frase (hasta 8 compases) + dip + intro → el primer disparo del bajo podía
        // llegar pasados los 32s y se registraba ⚠ MUDO ANTES de que entrara. Reintentos hasta
        // ~90s; solo se registra MUDO si tras todos sigue sin sonar.
        let reintentosBass = 0;
        const reintentarBass = () => {
          if (String(window.state?.autoComposerGenre || "") !== g) return;   // ya rotó: descartar
          const f2 = snapshotBajo();
          if (f2.veredicto !== "⚠ MUDO" || reintentosBass >= 3) { registrar(f2); return; }
          reintentosBass += 1;
          setTimeout(reintentarBass, 20000);
        };
        setTimeout(reintentarBass, 20000);
        return;
      }
      registrar(fila);
    }, 12000);
  }, 2000);

  function auditBass(soloAhora = false) {
    if (soloAhora) { const f = snapshotBajo(); console.table([f]); return f; }
    const todas = filas();
    if (typeof console.table === "function") console.table(todas);
    return todas;
  }
  window.auditBass = auditBass;
})();
