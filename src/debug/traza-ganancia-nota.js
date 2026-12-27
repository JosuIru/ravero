/**
 * TRAZEO POR NOTA — "¿quién multiplicó qué?" (2026-07-31).
 *
 * Nace del hallazgo que enmarca el problema de mezcla: los faders de las pistas
 * melódicas se diferencian 2,5 dB de media, pero lo que llega al oído se diferencia
 * 19,3 dB. Esos 17 dB los ponen media docena de multiplicadores repartidos por
 * trigger-one-shot (makeups, trims, domas, suelos…) que nadie ve juntos. Esta sonda
 * los ve juntos: cada nota disparada registra la lista COMPLETA de factores que
 * compusieron su pico, y el resumen los agrega por pista en dB. Con esto, "esto
 * suena bajo" deja de ser un debate y pasa a ser una lista de factores.
 *
 * Alcance: las voces MELÓDICAS de triggerInstrumentOneShotAt (rutas sample y synth),
 * que es donde vive la dispersión. La percusión tiene su propia herramienta
 * (diagnosticarPercusion). También registra las notas que NO llegaron a sonar
 * (fader a cero exacto, pool de voces lleno): el silencio también tiene autores.
 *
 * Uso desde consola (con la música sonando):
 *   await trazarGanancia()        · 8 s de captura y resumen
 *   await trazarGanancia(15)      · 15 s
 *   resumenTrazaNotas()           · re-imprime el resumen de la última captura
 *
 * Headless: poner window.TrazaNota.activa = true, dejar sonar, y leer
 * window.TrazaNota.entradas (array de {t, ruta, pista, fuente, midi, pico, factores}).
 */
(function () {
  'use strict';

  // Impresión que el logger no se traga: src/core/logger.js convierte console.log
  // en no-op fuera de devMode; la consola original vive en Logger.raw (y warn no
  // está tocado). Mismo apaño que en console-tools-audio.js.
  function imprimirTraza(...args) {
    const original = (typeof window !== "undefined" && window.Logger && window.Logger.raw
      && typeof window.Logger.raw.log === "function") ? window.Logger.raw.log : null;
    if (original) { original.apply(console, args); return; }
    console.warn(...args);
  }

  function aDecibelios(valor) {
    const numero = Number(valor);
    if (!(numero > 0)) return -Infinity;
    return 20 * Math.log10(numero);
  }

  function dbTexto(valor) {
    const db = aDecibelios(valor);
    if (db === -Infinity) return "−∞";
    const redondeado = Math.round(db * 10) / 10;
    return (redondeado > 0 ? "+" : "") + redondeado.toFixed(1);
  }

  function mediana(valores) {
    if (!valores.length) return NaN;
    const ordenados = valores.slice().sort((a, b) => a - b);
    const mitad = Math.floor(ordenados.length / 2);
    return ordenados.length % 2 ? ordenados[mitad] : (ordenados[mitad - 1] + ordenados[mitad]) / 2;
  }

  window.TrazaNota = {
    activa: false,
    entradas: [],
    // Techo generoso: a ~30 notas/s son varios minutos; protege de dejarla activa olvidada.
    maxEntradas: 8000,
    limpiar() { this.entradas = []; },
    // La llama trigger-one-shot en cada nota SOLO si activa (coste cero en reposo).
    // Oyentes (2026-10-11): la Bitácora del motor escucha cada nota para el monitor. Si es ella
    // quien encendió la traza (`soloOyentes`), las entradas no se acumulan: no es una captura.
    oyentes: new Set(),
    soloOyentes: false,
    registrar(entrada) {
      if (!this.activa) return;
      entrada.t = (window.audioCtx && window.audioCtx.currentTime) || 0;
      for (const oyente of this.oyentes) oyente(entrada);
      if (this.soloOyentes || this.entradas.length >= this.maxEntradas) return;
      this.entradas.push(entrada);
    },
  };

  // Resumen agregado: una fila por pista×fuente (banco o preset), con la mediana en dB
  // de CADA factor que multiplicó el pico. Las columnas son la respuesta a "quién
  // multiplicó qué": todo lo que no sea 0.0 dB está moviendo la mezcla.
  window.resumenTrazaNotas = function (entradasExternas) {
    const entradas = Array.isArray(entradasExternas) ? entradasExternas : window.TrazaNota.entradas;
    if (!entradas.length) {
      imprimirTraza("TrazaNota: sin notas capturadas. ¿Estaba sonando la música durante la captura?");
      return [];
    }

    const grupos = new Map();
    const silenciadas = new Map();
    for (const entrada of entradas) {
      if (entrada.ruta === "CALLADA" || entrada.ruta === "BLOQUEADA") {
        const claveSilencio = `${entrada.pista || "?"} · ${entrada.motivo || entrada.ruta}`;
        silenciadas.set(claveSilencio, (silenciadas.get(claveSilencio) || 0) + 1);
        continue;
      }
      const clave = `${entrada.pista || "?"} · ${entrada.fuente || "?"} · ${entrada.ruta}`;
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push(entrada);
    }

    const filas = [];
    for (const [clave, notasDelGrupo] of grupos) {
      const fila = {
        "pista · fuente · ruta": clave,
        notas: notasDelGrupo.length,
        "pico(dB)": dbTexto(mediana(notasDelGrupo.map((n) => n.pico))),
      };
      // Unión de factores del grupo → mediana por factor. Se muestran todos los que
      // aparecen: un factor a 0.0 dB también informa (dice que NO es él).
      const nombresDeFactores = new Set();
      for (const nota of notasDelGrupo) {
        for (const nombre of Object.keys(nota.factores || {})) nombresDeFactores.add(nombre);
      }
      for (const nombre of nombresDeFactores) {
        const valores = notasDelGrupo
          .map((n) => (n.factores ? n.factores[nombre] : undefined))
          .filter((v) => Number.isFinite(Number(v)));
        if (valores.length) fila[nombre] = dbTexto(mediana(valores));
      }
      filas.push(fila);
    }
    filas.sort((a, b) => String(a["pista · fuente · ruta"]).localeCompare(String(b["pista · fuente · ruta"])));

    imprimirTraza(`TrazaNota — ${entradas.length} notas capturadas, ${filas.length} combinaciones pista×fuente.`);
    imprimirTraza("Cada columna es un multiplicador del pico de la nota, en dB (mediana del grupo).");
    if (typeof console.table === "function") console.table(filas);
    else imprimirTraza(filas);

    if (silenciadas.size) {
      imprimirTraza("Notas que NO llegaron a sonar (el silencio también tiene autores):");
      for (const [motivo, cuantas] of silenciadas) imprimirTraza(`  ${motivo}: ${cuantas}`);
    }
    return filas;
  };

  window.trazarGanancia = async function (segundos = 8) {
    if (!window.audioCtx) { imprimirTraza("No hay audioCtx: el motor no ha arrancado."); return []; }
    if (!window.state || !window.state.playing) {
      imprimirTraza("AVISO: no está sonando nada; la captura saldrá vacía.");
    }
    window.TrazaNota.limpiar();
    window.TrazaNota.activa = true;
    imprimirTraza(`TrazaNota: capturando ${segundos} s de notas…`);
    await new Promise((resolver) => setTimeout(resolver, Math.max(1, segundos) * 1000));
    window.TrazaNota.activa = false;
    return window.resumenTrazaNotas();
  };
})();
