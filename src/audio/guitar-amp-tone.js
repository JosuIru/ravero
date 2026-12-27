// Tono de amplificador/cabina de guitarra: IR de cabina por convolución y aplicación del tono
// por canción. Migrado VERBATIM del monolito app.js (lote 138). Familia 2 audio-crítica:
// createCabinetImpulseResponse GENERA una IR (cola de ruido aleatoria → no byte-idéntica pero el
// carácter es el mismo); applyGuitarAmpTone MUTA nodos (pre-distort tight + buffer del convolver).
// Migrados intactos = mismo cálculo, mismo sonido. Deps globales (runtime): state, audioCtx,
// IS_MOBILE_DEVICE, instrumentPreDistortTight / instrumentCabinetConvolver (nodos let de app.js),
// setInstrumentDistort (src/autocomposer/apply-instrument-effects.js), performance,
// window.__prevAmpVoiceDrive / window.__ampToneAppliedAt.
(function () {
  "use strict";

  // IR de cabina de guitarra: impulso + reflexiones + cola de ruido + realces (cuerpo/presencia)
  // + lowpass/highpass + normalización. Determinista salvo la cola de ruido (aire de sala).
  function createCabinetImpulseResponse(ctx, opts) {
    const o = opts || {};
    const presFreq = Number.isFinite(o.presFreq) ? o.presFreq : 2800; // frecuencia de la mordida
    const presAmt = Number.isFinite(o.presAmt) ? o.presAmt : 0.06;     // cantidad de presencia
    const bodyAmt = Number.isFinite(o.bodyAmt) ? o.bodyAmt : 0.012;    // cuerpo low-mid (boxy si sube)
    const lpCut = Number.isFinite(o.lpCutoff) ? o.lpCutoff : 6000;     // brillo (techo de la pantalla)
    const hpCut = Number.isFinite(o.hpCutoff) ? o.hpCutoff : 120;      // apriete de graves
    const sr = ctx.sampleRate;
    const len = Math.max(64, Math.floor(sr * 0.030));
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    d[0] = 1.0;
    // Reflexiones (carácter de cono/pantalla + micro)
    const taps = [
      { t: 0.0009, g: -0.72 }, { t: 0.0017, g: 0.52 }, { t: 0.0026, g: -0.34 },
      { t: 0.004, g: 0.24 }, { t: 0.006, g: -0.16 }, { t: 0.009, g: 0.11 }, { t: 0.013, g: -0.07 },
    ];
    for (const tap of taps) { const i = Math.floor(tap.t * sr); if (i < len) d[i] += tap.g; }
    // Cola de ruido con decaimiento (cuerpo/aire de la sala). 0.12 ensuciaba el
    // tono (lavado granuloso sobre la distorsión); 0.07 conserva el aire sin mugre.
    for (let i = 1; i < len; i++) {
      const env = Math.exp(-i / (sr * 0.006));
      d[i] += (AzarDeAudio.tirar() * 2 - 1) * env * 0.07;
    }
    // Realce: resonancias (senos amortiguados = picos en el espectro de la IR) →
    // CUERPO en low-mid ~420Hz y PRESENCIA ~2.5kHz, para que la guitarra tenga
    // más medios y carácter de pantalla de ampli en vez de sonar fina/cutre.
    for (let i = 0; i < len; i++) {
      const bodyEnv = Math.exp(-i / (sr * 0.006));
      const presEnv = Math.exp(-i / (sr * 0.004));
      // Voicing crossover: POCO cuerpo en 420Hz (el exceso sonaba boxy/órgano de rock psicodélico)
      // y MUCHA mordida en upper-mid ~2.8kHz (agresividad de high-gain moderno).
      d[i] += Math.cos(2 * Math.PI * 420 * i / sr) * bodyEnv * bodyAmt;
      d[i] += Math.cos(2 * Math.PI * presFreq * i / sr) * presEnv * presAmt;
    }
    // Lowpass 1-polo (brillo/techo de pantalla)
    const lpA = Math.exp(-2 * Math.PI * lpCut / sr);
    let lp = 0;
    for (let i = 0; i < len; i++) { lp = lp * lpA + d[i] * (1 - lpA); d[i] = lp; }
    // Highpass 1-polo (apriete de graves)
    const hpA = Math.exp(-2 * Math.PI * hpCut / sr);
    let hpPrev = 0, hpY = 0;
    for (let i = 0; i < len; i++) { hpY = hpA * (hpY + d[i] - hpPrev); hpPrev = d[i]; d[i] = hpY; }
    // Normalizar pico
    let max = 0;
    for (let i = 0; i < len; i++) { const a = Math.abs(d[i]); if (a > max) max = a; }
    if (max > 0) for (let i = 0; i < len; i++) d[i] /= max;
    return buf;
  }

  // Aplica el tono de ampli de la canción: rampa de drive saliente, pre-distort tight y, en
  // desktop, regenera la IR de cabina. Deja el distort del instrumento coherente.
  // EL PEDAL (2026-08-22, manos de guitarrista). El tono de ampli era UNO por canción: el
  // mismo drive en la intro, el verso, el estribillo y el solo. Un guitarrista pisa el pedal
  // al entrar al estribillo y lo pisa más en el solo; en el verso limpia. Es la distorsión
  // como GESTO, no como color fijo — y es por sección, nunca por nota (ver la nota de
  // trigger-one-shot: modular por nota reescribe la curva del ampli compartido y churnea el
  // timbre de lo que aún suena). Multiplicador sobre el drive de la canción, acotado a
  // 12-95; el cambio entra por la misma rampa de 2,5 s que el cambio de tono. Solo géneros
  // donde el pedal es idioma.
  const PEDAL_POR_SECCION = {
    intro: 0.75, verse: 0.85, prechorus: 1.0, chorus: 1.2, solo: 1.35, bridge: 0.9,
    breakdown: 0.7, final: 1.25, outro: 0.8,
  };
  const GENEROS_CON_PEDAL = /^(rock|hardrock|grunge|punk|metal|hardcore|funkrock|blues|country|pop|soul|funk)$/;
  // GRUNGE: EL CONTRASTE ES EL GÉNERO (2026-09-02, dictamen: "estrofa limpia, estribillo
  // roto"). La tabla de arriba es la de una banda cualquiera (estrofa 0,85 / estribillo
  // 1,2); en grunge la estrofa va casi LIMPIA y el estribillo con el pedal a fondo —
  // Grunge y rock alternativo: el salto es la canción. Solo se sobreescriben las secciones listadas.
  const PEDAL_POR_GENERO = {
    grunge: { intro: 0.5, verse: 0.5, prechorus: 0.75, chorus: 1.45, solo: 1.5, bridge: 0.6, breakdown: 0.45, final: 1.45, outro: 0.55 },
  };
  let ultimoPedal = { clave: '', drive: NaN };
  function driveConPedal(driveDeCancion) {
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (!GENEROS_CON_PEDAL.test(genero)) return driveDeCancion;
    const seccion = String(state.autoComposerBandSection || '').toLowerCase();
    const mul = (PEDAL_POR_GENERO[genero] && Number.isFinite(PEDAL_POR_GENERO[genero][seccion]))
      ? PEDAL_POR_GENERO[genero][seccion] : PEDAL_POR_SECCION[seccion];
    if (!Number.isFinite(mul) || !Number.isFinite(driveDeCancion)) return driveDeCancion;
    const drive = Math.max(12, Math.min(95, driveDeCancion * mul));
    const clave = genero + ':' + seccion;
    { const s = window.__pedalStats || (window.__pedalStats = { historia: [] }); s.llamadas = (s.llamadas || 0) + 1; s.porSeccion = s.porSeccion || {}; s.porSeccion[seccion] = (s.porSeccion[seccion] || 0) + 1; s.ultimaSeccion = seccion; }
    if (clave !== ultimoPedal.clave) {
      // Cambio de sección = pisar el pedal: entra por la rampa de 2,5 s desde el drive anterior.
      // …SALVO EN RENDER OFFLINE (radio): la rampa mide reloj de PARED y un trozo entero se
      // compone en milisegundos → el progreso se quedaba en ~0 y el drive de la sección nunca
      // llegaba (bug cazado 2026-08-22). Offline, el pedal entra de golpe: no hay nada
      // sonando "a medias" que proteger, el trozo se renderiza entero.
      const ctxAhora = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : window.audioCtx;
      const esOffline = !!(ctxAhora && typeof ctxAhora.startRendering === 'function');
      if (!esOffline && Number.isFinite(ultimoPedal.drive) && Math.abs(ultimoPedal.drive - drive) > 3) {
        window.__prevAmpVoiceDrive = ultimoPedal.drive;
        window.__ampToneAppliedAt = performance.now();
      }
      ultimoPedal = { clave, drive };
      const s = window.__pedalStats || (window.__pedalStats = { historia: [] });
      s[seccion] = Math.round(drive);
      if (Array.isArray(s.historia) && s.historia.length < 64) s.historia.push({ seccion, drive: Math.round(drive), base: Math.round(driveDeCancion) });
    }
    return drive;
  }
  window.driveConPedalDeSeccion = driveConPedal;

  function applyGuitarAmpTone(tone) {
    if (!tone) return;
    // RAMPA DE DRIVE: recordar el drive saliente para que las voces nuevas interpolen
    // hacia el nuevo durante ~2.5s (trigger-one-shot). Sin esto, al cambiar de género
    // el contenido aún sonando recibía el voiceDrive nuevo DE GOLPE (ej. ska→hardrock
    // 62-88) = "la guitarra rítmica peta al cambio".
    const prevTone = state.autoComposerAmpTone;
    const prevDrive = prevTone ? Number(prevTone.voiceDrive ?? prevTone.drive) : NaN;
    if (Number.isFinite(prevDrive)) {
      window.__prevAmpVoiceDrive = prevDrive;
      window.__ampToneAppliedAt = performance.now();
    }
    state.autoComposerAmpTone = tone;
    // Tight pre-distorsión del tono de canción (barato, también en móvil). Solo si
    // ya está activo (guitarra eléctrica sonando); si está neutro lo deja en paz.
    if (instrumentPreDistortTight && audioCtx && Number.isFinite(tone.tightHz)
        && instrumentPreDistortTight.frequency.value > 20) {
      instrumentPreDistortTight.frequency.setTargetAtTime(tone.tightHz, audioCtx.currentTime, 0.06);
    }
    // En móvil no se usa el cab (convolver desconectado) → no regenerar la IR.
    if (IS_MOBILE_DEVICE) {
      if (typeof setInstrumentDistort === 'function') setInstrumentDistort(state.instrumentDistort);
      return;
    }
    if (instrumentCabinetConvolver && audioCtx) {
      try {
        instrumentCabinetConvolver.buffer = createCabinetImpulseResponse(audioCtx, {
          lpCutoff: tone.lpCutoff, hpCutoff: tone.hpCutoff,
          presFreq: tone.presFreq, presAmt: tone.presAmt, bodyAmt: tone.bodyAmt,
        });
      } catch (err) { window.RedDeFallos?.avisar(err, "IR opcional"); }
    }
    if (typeof setInstrumentDistort === 'function') setInstrumentDistort(state.instrumentDistort);
  }

  window.createCabinetImpulseResponse = createCabinetImpulseResponse;
  window.applyGuitarAmpTone = applyGuitarAmpTone;
})();
