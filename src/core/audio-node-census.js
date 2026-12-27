/**
 * CENSO DE NODOS WEB AUDIO (Fase 4 móvil) — hueco #1: nadie contaba los nodos.
 *
 * En una sesión larga del AutoDJ (que compone sin parar) una fuga de nodos es INAUDIBLE hasta
 * que el móvil se cuelga: no hay síntoma progresivo que se oiga. La red de seguridad viva
 * (cap de voces + onended→disconnect) evita la fuga por-voz, pero NADA lo MEDÍA, así que una
 * regresión que dejara nodos colgando pasaría inadvertida hasta el crash.
 *
 * Este módulo parchea BaseAudioContext.prototype.create* para llevar un censo pasivo:
 *   · created  — acumulado por tipo de nodo (¿a qué ritmo se crean?).
 *   · liveSources / peakLiveSources — fuentes vivas (oscillator/bufferSource/constantSource),
 *     que tienen ciclo de vida real (disparan 'ended'). liveSources = creadas − terminadas;
 *     si CRECE sin techo a lo largo de la sesión = fuga (las fuentes son los nodos caros).
 *
 * SEGURIDAD: el conteo ocurre SIEMPRE después de crear el nodo real y va entero en try/catch,
 * y el 'ended' se engancha con addEventListener (apila, no reemplaza la limpieza onended
 * existente). La instrumentación NO PUEDE romper el audio: pase lo que pase, se devuelve el
 * nodo real. OPT-IN (default OFF): parchear cada create* añade overhead por-nodo que en
 * géneros muy densos (hard techno ~733 nodos/s) puede causar micro-cortes, así que solo se
 * instala si se pide: window.AUDIO_NODE_CENSUS = true antes de cargar, o AudioNodeCensus
 * .install() en caliente. Es una herramienta de diagnóstico, no de playback normal.
 *
 * Lectura: window.AudioNodeCensus.getStats(). Se serializa en el snapshot del trace.
 *
 * CAVEAT de interpretación: `liveSources` solo es fiable en PLAYBACK REAL-TIME (una sesión de
 * verdad, donde cada fuente dispara 'ended' cuando llega su stop(t) programado). En el audit
 * headless fast-forward (que compone N compases en pocos segundos sin avanzar el reloj del
 * contexto) las fuentes se programan con stop() en un futuro que nunca llega → 'ended' no
 * dispara y liveSources sale INFLADO: NO es una fuga. Ahí lo fiable es createdByType/
 * createsPerSec (perfil de creación). Diagnóstico de cuelgue móvil: en una sesión real, mirar
 * si liveSources CRECE sin techo a lo largo de minutos (window.AudioNodeCensus.getStats()).
 */
(function() {
  'use strict';

  const census = {
    installed: false,
    startedAtMs: null,
    created: Object.create(null),   // por método create* → cuenta acumulada
    createdSources: 0,
    endedSources: 0,
    peakLiveSources: 0,
  };

  // Fuentes con ciclo de vida real (disparan 'ended' al parar).
  const SOURCE_METHODS = new Set(['createOscillator', 'createBufferSource', 'createConstantSource']);
  const WRAP_METHODS = [
    'createOscillator', 'createBufferSource', 'createConstantSource',
    'createGain', 'createBiquadFilter', 'createDynamicsCompressor', 'createWaveShaper',
    'createDelay', 'createConvolver', 'createStereoPanner', 'createPanner',
    'createAnalyser', 'createChannelSplitter', 'createChannelMerger', 'createIIRFilter',
  ];

  function contarFuenteViva() {
    const viva = census.createdSources - census.endedSources;
    if (viva > census.peakLiveSources) census.peakLiveSources = viva;
  }

  function install(scope) {
    const host = scope || (typeof window !== 'undefined' ? window : null);
    if (!host) return false;
    if (census.installed) return true;
    if (host.AUDIO_NODE_CENSUS === false) return false;
    const Base = host.BaseAudioContext || host.AudioContext || host.webkitAudioContext;
    if (!Base || !Base.prototype) return false;

    for (const metodo of WRAP_METHODS) {
      const original = Base.prototype[metodo];
      if (typeof original !== 'function' || original.__nodeCensus) continue;
      const esFuente = SOURCE_METHODS.has(metodo);
      function patched(...args) {
        const node = original.apply(this, args);   // crea el nodo REAL primero
        try {
          census.created[metodo] = (census.created[metodo] || 0) + 1;
          if (esFuente && node && typeof node.addEventListener === 'function') {
            census.createdSources += 1;
            contarFuenteViva();
            node.addEventListener('ended', () => { census.endedSources += 1; }, { once: true });
          }
        } catch (err) { window.RedDeFallos?.anotar(err, 'audio-node-census.js · patched'); /* la instrumentación NUNCA rompe el audio */ }
        return node;
      }
      patched.__nodeCensus = true;
      Base.prototype[metodo] = patched;
    }
    census.installed = true;
    census.startedAtMs = nowMs();
    return true;
  }

  function nowMs() {
    // Evita depender de Date en Node de test; usa performance si existe.
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
    return (typeof Date !== 'undefined') ? Date.now() : 0;
  }

  function getStats() {
    const liveSources = Math.max(0, census.createdSources - census.endedSources);
    let totalCreated = 0;
    for (const k in census.created) totalCreated += census.created[k];
    const elapsedSec = census.startedAtMs != null ? Math.max(1, (nowMs() - census.startedAtMs) / 1000) : 1;
    return {
      installed: census.installed,
      liveSources,
      peakLiveSources: census.peakLiveSources,
      createdSources: census.createdSources,
      endedSources: census.endedSources,
      totalCreated,
      createsPerSec: Math.round((totalCreated / elapsedSec) * 10) / 10,
      elapsedSec: Math.round(elapsedSec),
      createdByType: Object.assign({}, census.created),
    };
  }

  function reset() {
    census.created = Object.create(null);
    census.createdSources = 0;
    census.endedSources = 0;
    census.peakLiveSources = 0;
    census.startedAtMs = census.installed ? nowMs() : null;
  }

  const api = { install, getStats, reset, _census: census };
  if (typeof window !== 'undefined') {
    window.AudioNodeCensus = api;
    // OPT-IN (default OFF): el censo parchea CADA create* de Web Audio, y en géneros muy
    // densos (hard techno: ~733 nodos/s) ese overhead por-nodo en el hilo principal puede
    // provocar micro-cortes. Es una herramienta de DIAGNÓSTICO, no de playback normal → solo
    // se instala si se pide explícitamente: window.AUDIO_NODE_CENSUS = true ANTES de cargar,
    // o llamar window.AudioNodeCensus.install() en caliente cuando quieras medir una fuga.
    if (window.AUDIO_NODE_CENSUS === true) { try { install(window); } catch (err) { window.RedDeFallos?.anotar(err, 'audio-node-census.js · arranque'); /* noop */ } }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
