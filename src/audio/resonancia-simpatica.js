/**
 * RESONANCIA SIMPÁTICA — la caja que el sample no trae, compartida por familia (2026-09-09).
 * ============================================================================
 * Generaliza el taraf del sitar (src/audio/sitar-taraf.js) a los instrumentos cuyas cuerdas
 * sueltas resuenan con cada nota que se toca y cuya grabación, nota a nota y aislada, no lo
 * tiene: el piano con pedal (cada tecla hace vibrar las demás cuerdas; sin eso es "piano de
 * muestras"), las dos arpas (todas las cuerdas al aire, las más oídas en ingravidez y celta),
 * el qanun (tres cuerdas por nota), el oud, el saz, el dan tranh y el salterio.
 *
 * MISMA TÉCNICA, PERFIL POR BANCO: un banco compartido por contexto y por instrumento de N
 * filtros paso-banda de Q alto afinados a los grados de la escala viva sobre la tónica de la
 * canción (τ ≈ Q/(π·f) segundos de resonancia), alimentado por cada voz y devuelto por el mismo
 * destino que la voz seca, filtrado a la banda donde esa caja vive. Cada perfil fija cuántas
 * cuerdas, en qué registro, cuánto resuenan y a qué nivel: el pedal del piano es ancho y
 * oscuro, el arpa fina y larga, el oud corto y de cuerpo. Coste: N biquads por instrumento
 * activo, no por voz. Vale para la radio offline (sin worklet).
 *
 * Knobs de lectura: RESONANCIA_SIMPATICA (false apaga todo), RESONANCIA_NIVEL (multiplicador
 * global, def 1), RESONANCIA_TAU (multiplicador de la resonancia, def 1).
 * Diagnóstico: window.ResonanciaSimpatica.estado().
 */
(function () {
  'use strict';

  // cuerdas: nº de resonadores · registro [midi] · tau s · nivel · banda [hp, lp] Hz
  const PERFILES = {
    'piano-acoustic': { cuerdas: 16, registro: [40, 84], tau: 1.6, nivel: 0.16, banda: [120, 4500] },
    'piano-acoustic-1capa': { cuerdas: 16, registro: [40, 84], tau: 1.6, nivel: 0.16, banda: [120, 4500] },
    harp: { cuerdas: 14, registro: [48, 91], tau: 2.2, nivel: 0.26, banda: [200, 6000] },
    'folk-harp': { cuerdas: 12, registro: [50, 86], tau: 1.8, nivel: 0.24, banda: [200, 5500] },
    qanun: { cuerdas: 12, registro: [60, 91], tau: 1.4, nivel: 0.28, banda: [300, 6500] },
    oud: { cuerdas: 8, registro: [43, 72], tau: 0.9, nivel: 0.18, banda: [150, 4000] },
    saz: { cuerdas: 8, registro: [45, 76], tau: 1.0, nivel: 0.2, banda: [200, 5000] },
    dantranh: { cuerdas: 12, registro: [52, 88], tau: 1.6, nivel: 0.24, banda: [250, 6000] },
    psaltery: { cuerdas: 10, registro: [55, 88], tau: 1.8, nivel: 0.22, banda: [250, 6000] },
  };

  const bancosPorCtx = new WeakMap();   // ctx → Map(banco → { entrada, filtros, salida, destino, afinacion })
  const contadores = { voces: 0, reafinaciones: 0, bancos: 0 };

  function perfilDe(banco) { return PERFILES[String(banco || '')] || null; }

  function multiplicador(nombre, defecto) {
    const v = Number(window[nombre]);
    return Number.isFinite(v) ? Math.max(0, Math.min(4, v)) : defecto;
  }

  /** Alturas de las cuerdas: grados de la escala viva repartidos por el registro del perfil. */
  function alturas(perfil) {
    const tonica = Math.round(window.KeyModulation.tonicaViva(60));   // con el lift: las cuerdas simpáticas vibran con la tonalidad que suena
    const grados = (typeof window.gradosDeEscalaViva === 'function')
      ? window.gradosDeEscalaViva('resonancia-simpatica') : [0, 2, 4, 5, 7, 9, 11];
    const [lo, hi] = perfil.registro;
    const candidatas = [];
    for (let m = lo; m <= hi; m += 1) {
      const clase = ((m - tonica) % 12 + 12) % 12;
      if (grados.includes(clase)) candidatas.push(m);
    }
    if (candidatas.length <= perfil.cuerdas) return candidatas;
    // repartir uniformemente por el registro (las cuerdas graves y agudas no se amontonan)
    const paso = candidatas.length / perfil.cuerdas;
    const elegidas = [];
    for (let i = 0; i < perfil.cuerdas; i += 1) elegidas.push(candidatas[Math.floor(i * paso)]);
    return elegidas;
  }

  function qDe(hz, tau) { return Math.max(200, Math.min(6000, tau * Math.PI * hz)); }
  const hzDe = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function construir(ctx, destino, perfil) {
    const entrada = ctx.createGain();
    const suma = ctx.createGain();
    const tau = perfil.tau * multiplicador('RESONANCIA_TAU', 1);
    const notas = alturas(perfil);
    const filtros = notas.map((midi) => {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = hzDe(midi);
      f.Q.value = qDe(hzDe(midi), tau);
      entrada.connect(f); f.connect(suma);
      return f;
    });
    const paso = ctx.createBiquadFilter();
    paso.type = 'highpass'; paso.frequency.value = perfil.banda[0]; paso.Q.value = 0.7;
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass'; techo.frequency.value = perfil.banda[1]; techo.Q.value = 0.7;
    const salida = ctx.createGain();
    // Los paso-banda de Q alto capturan poca energía: ×6 de compensación, como en el sitar.
    salida.gain.value = 6 * perfil.nivel * multiplicador('RESONANCIA_NIVEL', 1);
    suma.connect(paso); paso.connect(techo); techo.connect(salida); salida.connect(destino);
    contadores.bancos += 1;
    return { entrada, filtros, salida, destino, afinacion: notas.join(','), tau };
  }

  function reafinar(ctx, banco, perfil) {
    const notas = alturas(perfil);
    const firma = notas.join(',');
    if (firma === banco.afinacion) return;
    const ahora = ctx.currentTime;
    banco.filtros.forEach((f, i) => {
      const midi = notas[i] || notas[notas.length - 1];
      try {
        f.frequency.setTargetAtTime(hzDe(midi), ahora, 0.05);
        f.Q.setTargetAtTime(qDe(hzDe(midi), banco.tau), ahora, 0.05);
      } catch (e) { window.RedDeFallos?.avisar(e, 'ResonanciaSimpatica.reafinar'); }
    });
    banco.afinacion = firma;
    contadores.reafinaciones += 1;
  }

  // BANCOS DORMIDOS (2026-10-02, la sesión que se carga con las horas): un banco son hasta 16
  // paso-banda de Q alto enchufados a la salida de su pista, y no se soltaba nunca: tras pasar por
  // géneros con piano, arpa, qanun, oud… seguían procesándose sin una nota. Sin voces en
  // BANCO_DORMIDO_S se desconecta de su destino; con la siguiente voz, vuelve (el mismo banco).
  const BANCO_DORMIDO_S = 180;
  let ultimaRevision = 0;
  function despertar(res) {
    if (!res.dormido) return;
    res.dormido = false;
    try { res.salida.connect(res.destino); } catch (e) { window.RedDeFallos?.avisar(e, 'ResonanciaSimpatica.despertar'); }
  }
  function dormirLosQuietos(ctx, porBanco) {
    if (ctx.currentTime - ultimaRevision < 15) return;
    if (typeof ctx.startRendering === 'function') return;
    ultimaRevision = ctx.currentTime;
    for (const porDestino of porBanco.values()) {
      for (const res of porDestino.values()) {
        if (res.dormido || ctx.currentTime - (res.ultimoUso || 0) < BANCO_DORMIDO_S) continue;
        res.dormido = true;
        try { res.salida.disconnect(res.destino); } catch (e) { window.RedDeFallos?.avisar(e, 'ResonanciaSimpatica.dormir'); }
      }
    }
  }

  /**
   * Conecta una voz al banco de su instrumento. Devuelve el gain de envío (el llamador lo
   * suelta en onended) o null si el banco no tiene perfil o la resonancia está apagada.
   */
  function conectar(ctx, nodoVoz, destino, banco) {
    if (!ctx || !nodoVoz || !destino) return null;
    const perfil = perfilDe(banco);
    if (!perfil) return null;
    try {
      let porBanco = bancosPorCtx.get(ctx);
      if (!porBanco) { porBanco = new Map(); bancosPorCtx.set(ctx, porBanco); }
      // clave por banco Y destino: la voz sale por un nodo distinto según la pista y con la
      // clave solo por banco se reconstruía el banco de filtros en cada alternancia sin soltar
      // el anterior (la fuga que ralentizaba, 2026-09-09). Destinos: pocos y estables.
      let porDestino = porBanco.get(banco);
      if (!porDestino) { porDestino = new Map(); porBanco.set(banco, porDestino); }
      let res = porDestino.get(destino);
      if (!res) { res = construir(ctx, destino, perfil); porDestino.set(destino, res); }
      else { despertar(res); reafinar(ctx, res, perfil); }
      res.ultimoUso = ctx.currentTime;
      dormirLosQuietos(ctx, porBanco);
      const envio = ctx.createGain();
      nodoVoz.connect(envio);
      envio.connect(res.entrada);
      contadores.voces += 1;
      return envio;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'ResonanciaSimpatica.conectar');
      return null;
    }
  }

  function estado() {
    const ctx = window.audioCtx;
    const porBanco = ctx ? bancosPorCtx.get(ctx) : null;
    return Object.assign({
      activa: true,
      perfiles: Object.keys(PERFILES),
      vivos: porBanco ? [...porBanco.entries()].flatMap(([b, m]) => [...m.values()].map((r) => `${b}:${r.filtros.length} cuerdas (${r.afinacion})`)) : [],
    }, contadores);
  }

  window.ResonanciaSimpatica = { conectar, estado, PERFILES };
})();
