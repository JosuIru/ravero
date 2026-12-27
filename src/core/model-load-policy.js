/**
 * POLÍTICA DE CARGA DE MODELOS (perf móvil, 2026-07-05).
 *
 * Los modelos n-gram (~7.8 MB de JSON, melody solo son 6.1 MB) se cargaban EAGER
 * en el arranque con cache:'no-cache' → en móvil, re-descarga en cada visita +
 * JSON.parse + decenas de MB retenidos ANTES de que el usuario toque nada.
 *
 *  - scheduleModelLoad(fn): en desktop ejecuta YA (comportamiento de siempre);
 *    en móvil difiere al PRIMER GESTO táctil (el play necesita gesto igualmente,
 *    así el modelo va cargando mientras el usuario decide) con red de seguridad
 *    de 12s por si no hay gesto. Los samplers ya degradan con elegancia si el
 *    modelo aún no llegó (generativo básico hasta que inyecta).
 *
 *  - MODEL_FETCH_OPTS: en móvil deja cachear los JSON por HTTP (los nombres van
 *    VERSIONADOS -v1/-v2, y el coste de datos de 8 MB/visita es real); en desktop
 *    conserva 'no-cache' (el trauma del stale-cache de manifests es de samples,
 *    y en dev se quiere ver el modelo recién re-entrenado).
 *
 * Carga ANTES que los samplers (sección Core de index.html); el guardián
 * check:load-order valida ese contrato.
 */
(function () {
  'use strict';

  // __NGM_REAL_MOBILE la fija el shim del deploy ANTES del disfraz de escritorio
  // (en producción IS_MOBILE_DEVICE es false en móviles A PROPÓSITO, por audio);
  // para políticas de RAM/red manda el dispositivo REAL.
  const isMobile = () => window.__NGM_REAL_MOBILE === true || window.IS_MOBILE_DEVICE === true;

  window.MODEL_FETCH_OPTS = Object.freeze({ cache: isMobile() ? 'default' : 'no-cache' });

  // ESCALONADO (auditoría 07-15 "petardea al principio"): diferir al primer gesto
  // colocaba TODOS los JSON.parse (melody 6,4 MB, síncrono en el main thread) en el
  // MISMO instante que el tap de Play — junto al grafo, los worklets y el decode de
  // kits. Ahora los modelos entran en COLA: el primero a los 6 s del gesto y uno cada
  // 4 s, con los pesados (heavy:true) al final. Los samplers ya degradan con elegancia
  // hasta que su modelo llega.
  const MODEL_STAGGER_FIRST_MS = 6000;
  const MODEL_STAGGER_GAP_MS = 4000;
  const colaModelos = [];
  let drenajeArmado = false;
  let drenando = false;
  let gestoOcurrido = false;
  function drenarCola() {
    if (drenando) return;
    drenando = true;
    const paso = () => {
      const siguiente = colaModelos.shift();
      if (!siguiente) { drenando = false; return; }
      try { siguiente(); } catch (e) { console.warn('[ModelLoadPolicy] carga diferida falló:', e && e.message); }
      setTimeout(paso, MODEL_STAGGER_GAP_MS);
    };
    setTimeout(paso, MODEL_STAGGER_FIRST_MS);
  }
  function armarDrenaje() {
    if (drenajeArmado) return;
    drenajeArmado = true;
    const fire = () => {
      window.removeEventListener('pointerdown', fire);
      gestoOcurrido = true;
      drenarCola();
    };
    window.addEventListener('pointerdown', fire, { once: true, passive: true });
    setTimeout(fire, 12000); // red de seguridad (autostart / sin gesto)
  }
  window.scheduleModelLoad = function scheduleModelLoad(loadFn, opts) {
    if (typeof loadFn !== 'function') return;
    if (!isMobile()) { loadFn(); return; }
    if (opts && opts.heavy === true) colaModelos.push(loadFn);
    else colaModelos.unshift(loadFn);
    if (gestoOcurrido) drenarCola(); // registro tardío: drenar (no-op si ya drenando)
    else armarDrenaje();
  };
})();
