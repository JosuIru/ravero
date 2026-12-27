/**
 * CAZADOR DE ESTIRADAS (2026-09-11) — los resúmenes de la línea ESTIRADAS y TIEMPO del panel de registro.
 *
 * Por qué existe: escuchando celta, el usuario preguntó "¿las notas estiradas las podemos cazar en el panel?" y
 * luego "el violín y el arpa es como que quieren tocar muy rápido… ¿los relojes?". Al oído "estirada" y "con prisa"
 * son varias cosas distintas, y quienSono() solo miraba una (los semitonos a la muestra, que daban 0).
 *
 * El disparador de samples (trigger-one-shot.js) anota en cada entrada del anillo window.__sampleTriggerLog:
 *   · motivos: transpuesta, bucle, sin material, cola larga, cut, deslizada, roll/treble.
 *   · tiempoNota (cuándo suena), pasoSeg (el paso vivo) y desfaseRejillaMs (cuánto la movió el groove).
 * Este módulo solo LEE ese anillo y lo resume por pista. Vive fuera del disparador para no engordar el monolito.
 *
 * El anillo guarda los últimos ~200-400 disparos: en música densa la ventana real es más corta que la pedida.
 * Un solo global (plan antifrágil): window.CazadorDeEstiradas = { estiradas, tiempos }.
 */
(function () {
  'use strict';

  function segundosDelContexto() {
    const contexto = (typeof audioCtx !== 'undefined' && audioCtx) || window.audioCtx;
    return contexto ? contexto.currentTime : 0;
  }

  function entradasRecientesPorPista(segundosAtras, filtro) {
    if (window.SAMPLE_TRIGGER_TRACE === false) return null;
    const anillo = window.__sampleTriggerLog || [];
    const ahora = segundosDelContexto();
    const porPista = new Map();
    for (const entrada of anillo) {
      if (!entrada || !filtro(entrada)) continue;
      if (ahora - (Number(entrada.t) || 0) > segundosAtras) continue;
      const pista = entrada.track || '?';
      if (!porPista.has(pista)) porPista.set(pista, []);
      porPista.get(pista).push(entrada);
    }
    return porPista;
  }

  // estiradas(segundos=90): por pista, notas miradas, cuántas traen algún motivo, reparto por motivo y las últimas
  // sospechosas con su nota. null si el chivato está apagado; [] si no hay nada sospechoso.
  function estiradas(segundosAtras = 90) {
    const porPista = entradasRecientesPorPista(segundosAtras, (entrada) => Array.isArray(entrada.motivos));
    if (!porPista) return null;
    const filas = [];
    for (const [pista, entradas] of porPista) {
      const porMotivo = {};
      const ultimas = [];
      let sospechosas = 0;
      for (const entrada of entradas) {
        if (!entrada.motivos.length) continue;
        sospechosas += 1;
        for (const motivo of entrada.motivos) porMotivo[motivo.codigo] = (porMotivo[motivo.codigo] || 0) + 1;
        ultimas.push(entrada.notaPedida + ' ' + entrada.motivos.map((motivo) => motivo.codigo + (motivo.detalle ? ' ' + motivo.detalle : '')).join('+'));
      }
      if (!sospechosas) continue;
      const reparto = Object.entries(porMotivo).sort((a, b) => b[1] - a[1]).map(([codigo, cuantas]) => codigo + ' ' + cuantas).join(' · ');
      filas.push({
        pista,
        sospechosas,
        texto: pista + ' ' + sospechosas + '/' + entradas.length + ' (' + reparto + ') últimas: ' + ultimas.slice(-3).join('; '),
      });
    }
    return filas.sort((a, b) => b.sospechosas - a.sospechosas);
  }

  const medianaDe = (lista) => { const ordenada = lista.slice().sort((a, b) => a - b); return ordenada.length ? ordenada[Math.floor(ordenada.length / 2)] : null; };
  const percentil90De = (lista) => { const ordenada = lista.slice().sort((a, b) => a - b); return ordenada.length ? ordenada[Math.floor(0.9 * (ordenada.length - 1))] : null; };

  // tiempos(segundos=60): por pista, sobre las notas de sample que sonaron:
  //  · fuera de rejilla: cuánto se aleja cada intervalo entre ataques seguidos de un múltiplo exacto del paso. Un
  //    reloj que se desfasa, o dos relojes mezclados, dan errores grandes aunque cada nota esté en su sitio del clip.
  //  · más juntas que una semicorchea: intervalos por debajo de 0,75 pasos — al oído, "quiere ir rápido".
  //  · desfase buscado: cuánto movió la nota el groove/humanizador/agógica respecto a su paso (negativo = adelantada).
  // Las notas simultáneas (dobles cuerdas, acordes) cuentan como un solo ataque.
  function tiempos(segundosAtras = 60) {
    const porPista = entradasRecientesPorPista(segundosAtras,
      (entrada) => Number.isFinite(entrada.tiempoNota) && Number(entrada.pasoSeg) > 0);
    if (!porPista) return null;
    const filas = [];
    for (const [pista, entradas] of porPista) {
      entradas.sort((a, b) => a.tiempoNota - b.tiempoNota);
      const erroresMs = [];
      const desfases = [];
      let intervalos = 0;
      let muyJuntas = 0;
      let ataqueAnterior = null;
      for (const entrada of entradas) {
        if (Number.isFinite(entrada.desfaseRejillaMs)) desfases.push(entrada.desfaseRejillaMs);
        if (ataqueAnterior && entrada.tiempoNota - ataqueAnterior.tiempoNota <= 0.03) continue;   // mismo golpe
        if (ataqueAnterior) {
          const intervalo = entrada.tiempoNota - ataqueAnterior.tiempoNota;
          const pasos = intervalo / entrada.pasoSeg;
          erroresMs.push(Math.abs(intervalo - Math.round(pasos) * entrada.pasoSeg) * 1000);
          intervalos += 1;
          if (pasos < 0.75) muyJuntas += 1;
        }
        ataqueAnterior = entrada;
      }
      if (intervalos < 8) continue;
      const adelantadas = desfases.filter((desfase) => desfase < -12).length;
      // QUIÉN MUEVE LA NOTA: mediana del valor y de su magnitud por etapa (track-step-trigger componentesTiempo).
      // Una etapa con magnitud grande y mediana cercana a 0 mete RUIDO (unas antes, otras después); con mediana
      // grande, EMPUJA en un sentido.
      const componentes = { humanizador: [], rejilla: [], agogica: [] };
      for (const entrada of entradas) {
        if (!entrada.componentesTiempoMs) continue;
        for (const etapa of Object.keys(componentes)) {
          if (Number.isFinite(Number(entrada.componentesTiempoMs[etapa]))) componentes[etapa].push(Number(entrada.componentesTiempoMs[etapa]));
        }
      }
      const quienMueve = Object.entries(componentes)
        .filter(([, valores]) => valores.length)
        .map(([etapa, valores]) => etapa + ' ' + Math.round(medianaDe(valores)) + '/±' + Math.round(medianaDe(valores.map(Math.abs))))
        .join(' · ');
      filas.push({
        pista,
        texto: pista + ' fuera de rejilla med ' + Math.round(medianaDe(erroresMs)) + ' ms p90 ' + Math.round(percentil90De(erroresMs)) + ' ms'
          + ' · más juntas que una semicorchea ' + Math.round((100 * muyJuntas) / intervalos) + '%'
          + ' · desfase buscado med ' + (desfases.length ? Math.round(medianaDe(desfases)) : '—') + ' ms (adelantadas >12 ms '
          + (desfases.length ? Math.round((100 * adelantadas) / desfases.length) : 0) + '%)'
          + (quienMueve ? ' · quién mueve (med/±med ms): ' + quienMueve : ''),
      });
    }
    return filas;
  }

  // LOS DOS LECTORES DE CONSOLA DEL DISPARADOR (traídos de trigger-one-shot.js el 2026-11-18, sin cambiar una línea).
  // quienSono(segundos=12): al oír una nota rara, escribir quienSono() en la consola →
  // tabla de los últimos samples disparados (más reciente primero) con el wav exacto,
  // la nota pedida y los semitonos de estiramiento (|semitonos| grande = sospechoso:
  // un violín muy estirado hacia abajo suena "a voz"). Se alimenta del anillo
  // window.__sampleTriggerLog que llena el chivato de arriba.
  function quienSono(segundosAtras = 12) {
    const ring = window.__sampleTriggerLog || [];
    const ahora = (typeof audioCtx !== "undefined" && audioCtx) ? audioCtx.currentTime : 0;
    // Bancos con OCTAVA COMPENSADA en el perfil (el manifest etiqueta +12 sobre
    // el sonido real): su estiramiento EFECTIVO = nominal + 12. Sin esto, el
    // chivato marcaba "MUY estirado" a reproducciones AFINADAS (verificado con
    // medición de f0: acordeón nota 47 → 124.4 Hz, clavado a los 123.5 teóricos).
    // OCTAVA_COMPENSADA vaciado (07-21, medido con f0): el manifest del acordeón etiqueta
    // los roots CORRECTOS (Accordion_B3.wav suena MIDI 47 = lo que dice el manifest; la
    // f0 real 125 Hz = B2/47 clavado). El +12 sumaba 12 de más → marcaba "MUY estirado"
    // FALSO en un acordeón AFINADO (nos hizo perseguir un fantasma). El estiramiento real
    // se controla ahora con el rango del perfil (sampler-banks: 47-76 = las muestras).
    const OCTAVA_COMPENSADA = {};
    const recientes = ring
      .filter((hit) => (ahora - hit.t) <= segundosAtras)
      .slice(-60)
      .reverse()
      .map((hit) => {
        const stEfectivo = hit.semitonos + (OCTAVA_COMPENSADA[hit.bank] || 0);
        return {
          "hace(s)": Math.round((ahora - hit.t) * 10) / 10,
          track: hit.track || "",
          banco: hit.bank,
          wav: hit.wav,
          nota: hit.notaPedida,
          zona: hit.zona,
          semitonos: hit.semitonos,
          sospechoso: Math.abs(stEfectivo) >= 5 ? "⚠ MUY estirado" : "",
        };
      });
    if (typeof console.table === "function") console.table(recientes);
    return recientes;
  }
  window.quienSono = quienSono;

  // Cuántas colas de solista se cierran de verdad, y cuánta cola sobraba de media. Es lo
  // que demuestra que el corte monofónico ACTÚA: `estiradoStats` mide la duración
  // programada y no puede verlo.
  function cortesSolistaStats(reiniciar) {
    const cuenta = window.__cortesSolista || {};
    const salida = {};
    for (const [clave, f] of Object.entries(cuenta)) {
      salida[clave] = { cortes: f.cortes, 'cola media cortada (s)': Number((f.colaTotal / f.cortes).toFixed(3)) };
    }
    if (reiniciar) window.__cortesSolista = Object.create(null);
    return salida;
  }
  window.cortesSolistaStats = cortesSolistaStats;

  window.CazadorDeEstiradas = { estiradas, tiempos };
})();
