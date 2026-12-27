// Instrumentación dinámica de cobertura de funciones globales.
//
// Objetivo: detectar código muerto en RUNTIME, que el análisis estático no puede
// (ver docs/historico/auditorias-cerradas/auditoria-codigo-muerto-duplicado.md). Envuelve cada función global de
// usuario con un contador de invocaciones; tras ejercitar la app, las funciones con
// cero llamadas son candidatas a muertas.
//
// Activación: añade ?audit (o ?audit=1) a la URL. Sin ese flag no hace NADA, así que
// es seguro dejar el <script> cargado en producción.
//
// Uso:
//   1. Abre la app con  http://localhost:8000/index.html?audit
//   2. Ejercita de verdad: reproduce, cambia de género varias veces, dispara
//      transiciones, toca paneles. Cuanto más cubras, más fiable el reporte.
//   3. En la consola:  __coverageReport()       -> resumen + lista de nunca-llamadas
//      o:              __coverageReport(true)    -> incluye también las llamadas
//
// LIMITACIÓN conocida (patrón wrapper): si app.js envuelve window.X capturando el
// original en una variable local (p.ej. professional-systems-integration.js con
// runAutoComposerBar), la versión interna NO pasa por window y este contador solo ve
// la entrada al wrapper. Para esos casos hay que leer el cuerpo, no basta el coverage.
(function () {
  'use strict';
  if (!/[?&]audit\b/.test(location.search)) return;

  const callCounts = new Map();      // nombre global -> nº de invocaciones
  const wrappedNames = new Set();    // ya envueltas (evita doble envoltura)

  const esFuncionNativa = (fn) => /\{\s*\[native code\]\s*\}/.test(Function.prototype.toString.call(fn));
  // PascalCase suele ser clase/constructor: no la envolvemos para no romper `new X()`.
  const pareceConstructor = (nombre) => /^[A-Z]/.test(nombre);

  function envolverFuncionesGlobales() {
    let envueltasAhora = 0;
    for (const nombre of Object.getOwnPropertyNames(window)) {
      if (wrappedNames.has(nombre)) continue;
      let descriptor;
      try { descriptor = Object.getOwnPropertyDescriptor(window, nombre); } catch { continue; }
      if (!descriptor || descriptor.get || !descriptor.writable || !descriptor.configurable) continue;

      const funcionOriginal = descriptor.value;
      if (typeof funcionOriginal !== 'function') continue;
      if (esFuncionNativa(funcionOriginal)) continue;     // built-ins del navegador
      if (pareceConstructor(nombre)) continue;            // evita romper instanciación

      callCounts.set(nombre, 0);
      const funcionEnvuelta = function (...argumentos) {
        callCounts.set(nombre, callCounts.get(nombre) + 1);
        return funcionOriginal.apply(this, argumentos);
      };
      try {
        Object.defineProperty(funcionEnvuelta, 'name', { value: funcionOriginal.name || nombre });
        // preservar propiedades estáticas colgadas de la función original
        for (const clave of Object.keys(funcionOriginal)) funcionEnvuelta[clave] = funcionOriginal[clave];
        window[nombre] = funcionEnvuelta;
        wrappedNames.add(nombre);
        envueltasAhora++;
      } catch { /* propiedad protegida: omitir */ }
    }
    return envueltasAhora;
  }

  const totalInicial = envolverFuncionesGlobales();
  // Re-barrido por si algún módulo asigna funciones globales de forma diferida.
  setTimeout(envolverFuncionesGlobales, 3000);

  window.__coverageReport = function (incluirLlamadas) {
    const llamadas = [];
    const nuncaLlamadas = [];
    for (const [nombre, veces] of callCounts) (veces > 0 ? llamadas : nuncaLlamadas).push(nombre);
    llamadas.sort();
    nuncaLlamadas.sort();
    console.log('[Coverage] instrumentadas=%d  llamadas=%d  nunca=%d',
      callCounts.size, llamadas.length, nuncaLlamadas.length);
    console.log('[Coverage] NUNCA invocadas (candidatas a muerto):\n  ' + nuncaLlamadas.join('\n  '));
    const reporte = {
      instrumentadas: callCounts.size,
      llamadas: llamadas.length,
      nuncaLlamadas: nuncaLlamadas.length,
      candidatasMuertas: nuncaLlamadas
    };
    if (incluirLlamadas) reporte.invocadas = llamadas;
    return reporte;
  };

  console.log('[Coverage] Instrumentadas %d funciones globales. Ejercita la app y llama __coverageReport()', totalInicial);
})();
