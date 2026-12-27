/**
 * INDICADOR DE CARGA DE BANCOS — "estados claros de carga de samples" (auditoría UX).
 *
 * Los bancos reales cargan en segundo plano (precarga por género + carga bajo
 * demanda) y el usuario no tenía NINGUNA señal: en la primera visita o al cambiar
 * a un género acústico podía pasar varios segundos "sin que pase nada" o con un
 * timbre synth provisional, sin saber por qué. Esto pinta una píldora discreta
 * (abajo-izquierda) mientras haya cargas en vuelo: "⏳ cargando violín…".
 *
 * Cero dependencias: envuelve loadInstrumentSamplerBank/preloadInstrumentBanks
 * y cuenta cargas en vuelo. Elemento creado dinámicamente (no toca index.html
 * ni la poda móvil).
 */
(function () {
  'use strict';

  let enVuelo = 0;
  let ultimoNombre = '';
  let pildora = null;
  let ocultarTimer = null;

  function asegurarPildora() {
    if (pildora) return pildora;
    pildora = document.createElement('div');
    pildora.id = 'bankLoadingPill';
    pildora.className = 'sm-flota-encima';   // la portada oculta todo lo que no lleve esta clase
    pildora.setAttribute('role', 'status');
    pildora.style.cssText = [
      'position:fixed', 'left:12px', 'bottom:12px', 'z-index:9000',
      'padding:6px 12px', 'border-radius:999px',
      'background:rgba(10,26,34,0.92)', 'border:1px solid rgba(42,247,178,0.4)',
      'color:#9bffe0', 'font:500 12px/1.4 "Space Grotesk",system-ui,sans-serif',
      'box-shadow:0 2px 12px rgba(0,0,0,0.35)', 'pointer-events:none',
      'opacity:0', 'transition:opacity 0.25s ease', 'max-width:70vw',
      'white-space:nowrap', 'overflow:hidden', 'text-overflow:ellipsis',
    ].join(';');
    document.body.appendChild(pildora);
    return pildora;
  }

  function nombreBonito(bankKey) {
    const banco = (window.INSTRUMENT_REAL_SAMPLER_BANKS || {})[bankKey];
    return (banco && banco.label) ? banco.label : String(bankKey || 'banco');
  }

  function refrescar() {
    const el = asegurarPildora();
    if (enVuelo > 0) {
      if (ocultarTimer) { clearTimeout(ocultarTimer); ocultarTimer = null; }
      el.textContent = enVuelo === 1
        ? `⏳ Cargando ${ultimoNombre}…`
        : `⏳ Cargando ${enVuelo} bancos de sonido…`;
      el.style.opacity = '1';
    } else {
      // pequeño respiro para no parpadear entre cargas encadenadas
      ocultarTimer = setTimeout(() => { if (enVuelo === 0) el.style.opacity = '0'; }, 600);
    }
  }

  function envolver(nombreFn, extraerNombre) {
    const original = window[nombreFn];
    if (typeof original !== 'function' || original.__conIndicador) return;
    const envuelta = function (...args) {
      const resultado = original.apply(this, args);
      if (resultado && typeof resultado.then === 'function') {
        enVuelo += 1;
        try { ultimoNombre = nombreBonito(extraerNombre(args)); } catch (e) { ultimoNombre = 'banco'; }
        refrescar();
        const cerrar = () => { enVuelo = Math.max(0, enVuelo - 1); refrescar(); };
        resultado.then(cerrar, cerrar);
      }
      return resultado;
    };
    envuelta.__conIndicador = true;
    window[nombreFn] = envuelta;
  }

  // Las funciones se definen en scripts que cargan después según el orden del
  // manifest → envolver cuando el DOM esté listo (todas ya en window).
  function instalar() {
    envolver('loadInstrumentSamplerBank', (args) => args[0]);
    envolver('preloadInstrumentBanks', (args) => (Array.isArray(args[0]) ? args[0][0] : args[0]));
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(instalar, 0);
  else document.addEventListener('DOMContentLoaded', () => setTimeout(instalar, 0));
})();
