/**
 * SITAR: TARAF (cuerdas simpáticas) + JAWARI (puente que zumba) — lo que el banco no trae.
 * ============================================================================
 * EL DATO (censo de samples 2026-09-09): el banco `sitar` son OCHO grabaciones de un soundfont
 * GM de los 90 estiradas a tres octavas. Lo que hace sitar a un sitar no está en esas ocho
 * notas: (1) las 11-13 cuerdas simpáticas (taraf) afinadas al raga, que resuenan solas con
 * cada nota que pulsas y forman la nube que sigue sonando; (2) el jawari, el puente ancho y
 * curvo contra el que la cuerda golpea y que produce el zumbido brillante que decae. El meend
 * y la gamaka ya los pone trigger-one-shot; esto pone la caja.
 *
 * CÓMO, BARATO Y SIN WORKLET (vale para la radio offline):
 *  · TARAF: UN banco compartido por contexto de 13 filtros paso-banda de Q alto (τ ≈ Q/(π·f):
 *    Q entre 300 y 6000 para que cada cuerda resuene ~1,2 s), afinados a los grados de la
 *    escala VIVA sobre la tónica de la canción (como afina el sitarista antes del raga). Cada
 *    voz del sitar ENVÍA una copia a ese banco; la suma va filtrada (250 Hz–5,5 kHz: las
 *    simpáticas son finas y brillantes) al mismo destino que la voz. 13 biquads en todo el
 *    motor, no por voz: coste nulo frente al apilado.
 *  · JAWARI: un WaveShaper POR VOZ con curva asimétrica suave (tanh + término cuadrático): el
 *    zumbido son armónicos pares e impares que crecen con la amplitud, o sea, con el ataque, y
 *    se apagan solos con la cuerda. Un nodo por voz, sin filtros.
 *  · Se reafina sin recrear nodos cuando cambian tónica o escala (setTargetAtTime 50 ms).
 *
 * Knobs de lectura (A/B en vivo, poner a false en consola): SITAR_TARAF (apaga las simpáticas),
 * SITAR_TARAF_NIVEL (def 0,32), SITAR_TARAF_TAU (segundos de resonancia, def 1,2), SITAR_JAWARI,
 * SITAR_JAWARI_DRIVE (def 1,6). Diagnóstico: window.SitarTaraf.estado().
 */
(function () {
  'use strict';

  // ctx → Map(destino → banco). FUGA CAZADA (2026-09-09, "se ralentiza"): la voz sale por un
  // nodo DISTINTO según la pista (salidaDeVozMelodica), y con un solo banco por contexto se
  // reconstruían los 13 filtros cada vez que alternaban lead e instrument, sin soltar los
  // anteriores. Un banco por destino (son pocos y estables) y nunca se reconstruye.
  const bancosPorCtx = new WeakMap();
  const contadores = { voces: 0, reafinaciones: 0 };

  function tauDeResonancia() {
    const knob = Number(window.SITAR_TARAF_TAU);
    return Number.isFinite(knob) ? Math.max(0.2, Math.min(4, knob)) : 1.2;
  }

  /** Las 13 alturas de las simpáticas: grados de la escala viva sobre la tónica, ~1,5 octavas. */
  function alturasDelTaraf() {
    let tonica = Math.round(window.KeyModulation.tonicaViva(60));   // con el lift: el taraf se afina a la tonalidad que suena
    while (tonica < 55) tonica += 12;      // el taraf real vive entre Sa grave (~G3) y dos octavas arriba
    while (tonica > 66) tonica -= 12;
    const grados = (typeof window.gradosDeEscalaViva === 'function')
      ? window.gradosDeEscalaViva('sitar-taraf') : [0, 2, 4, 5, 7, 9, 11];
    const alturas = [];
    for (let octava = 0; octava < 3 && alturas.length < 13; octava += 1) {
      for (const g of grados) {
        const m = tonica + octava * 12 + g;
        if (alturas.length < 13 && m <= 91) alturas.push(m);
      }
    }
    return alturas;
  }

  function firmaDeAfinacion(alturas) { return alturas.join(','); }

  function construirBanco(ctx, destino) {
    const entrada = ctx.createGain();
    entrada.gain.value = 1;
    const suma = ctx.createGain();
    suma.gain.value = 1;
    const alturas = alturasDelTaraf();
    const tau = tauDeResonancia();
    const filtros = alturas.map((midi) => {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      const hz = 440 * Math.pow(2, (midi - 69) / 12);
      f.frequency.value = hz;
      f.Q.value = Math.max(300, Math.min(6000, tau * Math.PI * hz));
      entrada.connect(f);
      f.connect(suma);
      return f;
    });
    // Las simpáticas son finas: nada de graves (barro con el bajo) ni de siseo.
    const paso = ctx.createBiquadFilter();
    paso.type = 'highpass'; paso.frequency.value = 250; paso.Q.value = 0.7;
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass'; techo.frequency.value = 5500; techo.Q.value = 0.7;
    const salida = ctx.createGain();
    const nivel = Number(window.SITAR_TARAF_NIVEL);
    // Los paso-banda de Q alto capturan poca energía: el nivel compensa (×6) y el knob escala.
    salida.gain.value = 6 * (Number.isFinite(nivel) ? Math.max(0, Math.min(2, nivel)) : 0.32);
    suma.connect(paso); paso.connect(techo); techo.connect(salida); salida.connect(destino);
    return { entrada, filtros, salida, destino, afinacion: firmaDeAfinacion(alturas) };
  }

  function reafinarSiHaceFalta(ctx, banco) {
    const alturas = alturasDelTaraf();
    const firma = firmaDeAfinacion(alturas);
    if (firma === banco.afinacion) return;
    const tau = tauDeResonancia();
    const ahora = ctx.currentTime;
    banco.filtros.forEach((f, i) => {
      const midi = alturas[i] || alturas[alturas.length - 1];
      const hz = 440 * Math.pow(2, (midi - 69) / 12);
      try {
        f.frequency.setTargetAtTime(hz, ahora, 0.05);
        f.Q.setTargetAtTime(Math.max(300, Math.min(6000, tau * Math.PI * hz)), ahora, 0.05);
      } catch (e) { window.RedDeFallos?.avisar(e, 'SitarTaraf.reafinar'); }
    });
    banco.afinacion = firma;
    contadores.reafinaciones += 1;
  }

  // BANCOS DORMIDOS (2026-10-02, como en resonancia-simpatica.js): el taraf no se soltaba nunca
  // y seguía procesándose tras dejar el indio. Sin voces en 3 min se desconecta de su destino;
  // con la siguiente voz, vuelve.
  const BANCO_DORMIDO_S = 180;
  let ultimaRevision = 0;
  function despertar(banco) {
    if (!banco.dormido) return;
    banco.dormido = false;
    try { banco.salida.connect(banco.destino); } catch (e) { window.RedDeFallos?.avisar(e, 'SitarTaraf.despertar'); }
  }
  function dormirLosQuietos(ctx, porDestino) {
    if (ctx.currentTime - ultimaRevision < 15) return;
    if (typeof ctx.startRendering === 'function') return;
    ultimaRevision = ctx.currentTime;
    for (const banco of porDestino.values()) {
      if (banco.dormido || ctx.currentTime - (banco.ultimoUso || 0) < BANCO_DORMIDO_S) continue;
      banco.dormido = true;
      try { banco.salida.disconnect(banco.destino); } catch (e) { window.RedDeFallos?.avisar(e, 'SitarTaraf.dormir'); }
    }
  }

  /**
   * Conecta la voz del sitar al taraf compartido. `destino` es el nodo al que ya va la voz seca
   * (la suma de instrumentos): las simpáticas salen por el mismo sitio. Devuelve el gain de envío
   * de esta voz, para que el llamador lo suelte en onended.
   */
  function conectar(ctx, nodoVoz, destino) {
    if (!ctx || !nodoVoz || !destino) return null;
    try {
      let porDestino = bancosPorCtx.get(ctx);
      if (!porDestino) { porDestino = new Map(); bancosPorCtx.set(ctx, porDestino); }
      let banco = porDestino.get(destino);
      if (!banco) {
        banco = construirBanco(ctx, destino);
        porDestino.set(destino, banco);
      } else {
        despertar(banco);
        reafinarSiHaceFalta(ctx, banco);
      }
      banco.ultimoUso = ctx.currentTime;
      dormirLosQuietos(ctx, porDestino);
      const envio = ctx.createGain();
      envio.gain.value = 1;
      nodoVoz.connect(envio);
      envio.connect(banco.entrada);
      contadores.voces += 1;
      return envio;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'SitarTaraf.conectar');
      return null;
    }
  }

  /** El puente: curva asimétrica suave. Un WaveShaper por voz; el llamador lo inserta en serie. */
  let curvaCache = null;
  let curvaDrive = null;
  function jawari(ctx) {
    if (!ctx) return null;
    const drive = Number.isFinite(Number(window.SITAR_JAWARI_DRIVE))
      ? Math.max(0.5, Math.min(4, Number(window.SITAR_JAWARI_DRIVE))) : 1.6;
    if (!curvaCache || curvaDrive !== drive) {
      const n = 2048;
      const curva = new Float32Array(n);
      const norm = Math.tanh(drive);
      for (let i = 0; i < n; i += 1) {
        const x = (i / (n - 1)) * 2 - 1;
        // tanh = compresión suave (impares); el término cuadrático = pares, la asimetría del
        // puente curvo; 0,85 compensa el nivel para que el jawari no suba el volumen.
        curva[i] = 0.85 * (Math.tanh(drive * x) / norm + 0.18 * x * Math.abs(x));
      }
      curvaCache = curva;
      curvaDrive = drive;
    }
    try {
      // Uno por voz: con el ayudante que suelta la curva al acabar (src/core/audio-pool.js, 02-10).
      const shaper = window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(ctx) : ctx.createWaveShaper();
      shaper.curve = curvaCache;
      shaper.oversample = '2x';   // los pares generados arriba de Nyquist aliasan sin esto
      return shaper;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'SitarTaraf.jawari');
      return null;
    }
  }

  function estado() {
    const ctx = window.audioCtx;
    const porDestino = ctx ? bancosPorCtx.get(ctx) : null;
    const bancos = porDestino ? [...porDestino.values()] : [];
    return Object.assign({
      taraf: true,
      jawari: true,
      afinacion: bancos[0] ? bancos[0].afinacion : null,
      bancos: bancos.length,
      cuerdas: bancos.reduce((a, b) => a + b.filtros.length, 0),
      tau: tauDeResonancia(),
    }, contadores);
  }

  window.SitarTaraf = { conectar, jawari, estado };
})();
