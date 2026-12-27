/**
 * Fallback de triggerDrumSound cuando el worklet no atiende (móvil real, radio,
 * worklet aún cargando).
 *
 * REESCRITO 2026-07-31 — era EL FANTASMA DE MÓVIL ("en todos los géneros suena el
 * mismo golpe, alto, tapando todo, sin acoplarse al género", perseguido días):
 *
 *  - El fallback viejo sintetizaba recetas FIJAS (snare = triángulo 200 Hz,
 *    default = seno 100 Hz) ignorando el kit por género, y las conectaba DIRECTO
 *    a masterBus — fuente fuera del gobierno del mixer (ni mute, ni fader, ni
 *    canal, ni sidechain), la clase de bug ya cazada en 2026-07-08.
 *  - Solo se oía en móvil/radio porque en escritorio el worklet atiende estos
 *    disparos con los parámetros del género; con el worklet vetado (móvil) o
 *    stubbeado (radio), TODO triggerDrumSound caía aquí. Los llamadores del
 *    AutoDJ son edm-transitions/edm-risers ('riser'/'impact'/'sweep' en cada
 *    build/drop de los electrónicos/urbanos = "casi todos los géneros") y el
 *    Beat Sequencer.
 *
 * Criterio nuevo (el defecto de un efecto nunca debe ser más agresivo que su
 * ausencia):
 *  1. Voces núcleo → DELEGAR en los triggers nativos, que ya llevan todo el
 *     carácter por género (kit real, bodhrán/darbuka/conga, rimshot, gated
 *     reverb…) y respetan el canal (mute/fader/solo/sidechain).
 *  2. Familia de bajo → seno simple pero POR EL CANAL bass (gobernado), nunca
 *     al máster.
 *  3. Efectos exóticos (riser/impact/texturas industriales) → SILENCIO. Un
 *     bocinazo genérico por encima de la mezcla es peor que un build sin riser.
 */
(function() {
  'use strict';

  function triggerDrumFallback(drumType, velocity, params) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const canalDe = (id) => (typeof channels !== 'undefined' && channels?.[id]?.input) || null;

    switch (drumType) {
      case 'kick':
      case 'industrialkick': {
        if (typeof triggerKick === 'function') {
          triggerKick(audioCtx, canalDe('kick') || drumsBus || masterBus, now, velocity);
        }
        return;
      }
      case 'snare':
      case 'industrialsnare': {
        if (typeof triggerSnare === 'function') {
          triggerSnare(audioCtx, canalDe('snare') || drumsBus || masterBus, now, velocity,
            { rimshot: Boolean(params && params.rimshot) });
        }
        return;
      }
      case 'hihat':
      case 'hihatroll': {
        if (typeof triggerHat === 'function') {
          triggerHat(audioCtx, canalDe('hihat') || drumsBus || masterBus, now, velocity,
            Number(params && params.openness) || 0);
        }
        return;
      }
      case 'clap': {
        if (typeof triggerClap === 'function') {
          triggerClap(audioCtx, canalDe('clap') || drumsBus || masterBus, now, velocity);
        }
        return;
      }
      case 'bass':
      case 'subbass':
      case 'industrialbass': {
        // Sub simple, pero GOBERNADO: por el canal bass (fader/mute/sidechain).
        const canalBass = canalDe('bass') || canalDe('808');
        if (!canalBass) return;   // sin canal no hay gobierno → mejor callar
        const gainNode = getPooledGain(audioCtx);
        gainNode.connect(canalBass);
        const oscillator = audioCtx.createOscillator();
        oscillator.connect(gainNode);
        oscillator.type = 'sine';
        oscillator.frequency.value = Number(params && params.freq) || 55;
        gainNode.gain.setValueAtTime(velocity * 0.5, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        oscillator.onended = () => {
          oscillator.disconnect();
          releasePooledGain(gainNode);
        };
        oscillator.start(now);
        oscillator.stop(now + 0.25);
        return;
      }
      default:
        // riser/impact/wobble/texturas industriales…: sin worklet no hay síntesis
        // digna de estos timbres. Silencio deliberado (fallback conservador).
        return;
    }
  }

  window.triggerDrumFallback = triggerDrumFallback;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerDrumFallback cargado');
})();
