/**
 * AUTO-COMPOSER — Band Phrase Integration
 *
 * Extiende el desarrollo tematico (herencia evolutiva del phrasePlan) a generos
 * de banda (rock, metal, punk, reggae, ska, funkrock, grunge, blues).
 *
 * El band composer genera un `guitarRiff` iconico por genero+seccion (ej.:
 * riff de cuartas paralelas, riff de una sola cuerda) y lo reescribe IDENTICO cada bar.
 * Este modulo:
 *
 *   1. Intercepta `applyBandComposition` via wrapper transparente.
 *   2. Guarda el riff base al inicio de cada frase (cycle 0).
 *   3. En frases siguientes, aplica operador evolutivo sobre los offsets del
 *      riff (transpose / ornament / invert / retrograde).
 *
 * Asi el riff se reconoce pero se desarrolla bar a bar y frase a frase.
 *
 * Estado: state.bandPhrasePlan = {
 *   sectionKey, genreKey, totalBars, barIndex, cycle, baseRiff, inheritedOp
 * }
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 6 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('band-phrase-integration') : Math.random());

  const BAND_GENRES = new Set([
    'rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues',
  ]);

  function clampFn(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function getStore() {
    const state = window.state || {};
    if (!state.bandPhrasePlan || typeof state.bandPhrasePlan !== 'object') {
      state.bandPhrasePlan = {
        sectionKey: null,
        genreKey: null,
        totalBars: 4,
        phraseBars: 4,
        barIndex: 0,
        cycle: 0,
        baseRiff: null,
        baseBassRiff: null,
        inheritedOp: null,
        cachedEvolvedRiff: null,
        cachedEvolvedBassRiff: null,
      };
    }
    return state.bandPhrasePlan;
  }

  // ============================================================
  // Operadores evolutivos SOBRE OFFSETS (array de numbers o entries
  // { offset, velocity }). Preservan la estructura del riff pero le
  // dan variacion entre frases.
  // ============================================================
  function riffOffset(entry) {
    if (entry === null || entry === undefined) return null;
    if (typeof entry === 'number') return entry;
    if (typeof entry === 'object' && Number.isFinite(entry.offset)) return entry.offset;
    return null;
  }
  function withOffset(entry, newOffset) {
    if (entry === null || entry === undefined) return null;
    if (typeof entry === 'number') return newOffset;
    return { ...entry, offset: newOffset };
  }

  function transposeRiff(riff, delta) {
    return riff.map((e) => {
      const o = riffOffset(e);
      return o === null ? null : withOffset(e, o + delta);
    });
  }

  function ornamentRiff(riff) {
    // En un step activo (no null) y no sea step 0, aplica apoyatura +/- 1 semitone.
    const out = riff.slice();
    const activeSteps = [];
    for (let i = 1; i < out.length; i += 1) {
      if (riffOffset(out[i]) !== null) activeSteps.push(i);
    }
    if (activeSteps.length === 0) return out;
    const targets = Math.max(1, Math.min(3, Math.floor(activeSteps.length * 0.25)));
    const picked = new Set();
    for (let n = 0; n < targets; n += 1) {
      const step = activeSteps[Math.floor(tiradaDelCompas() * activeSteps.length)];
      if (picked.has(step)) continue;
      picked.add(step);
      const o = riffOffset(out[step]);
      out[step] = withOffset(out[step], o + (tiradaDelCompas() < 0.5 ? 1 : -1));
    }
    return out;
  }

  function invertRiff(riff) {
    // Inversion alrededor del primer offset activo.
    let pivot = null;
    for (let i = 0; i < riff.length; i += 1) {
      const o = riffOffset(riff[i]);
      if (o !== null) { pivot = o; break; }
    }
    if (pivot === null) return riff.slice();
    return riff.map((e) => {
      const o = riffOffset(e);
      return o === null ? null : withOffset(e, pivot - (o - pivot));
    });
  }

  function retrogradeRiff(riff) {
    // Invertir el orden, conservando los nulls en su posicion relativa.
    // Implementacion simple: reverse del array completo.
    return riff.slice().reverse();
  }

  function pickBandEvolutionOp(cycle, sectionKey) {
    if (cycle === 0) return 'NONE';
    // En chorus/drop: operadores fuertes. En verse/build: operadores sutiles.
    if (sectionKey === 'chorus' || sectionKey === 'drop') {
      const strong = ['ornament', 'transpose', 'invert'];
      return strong[Math.floor(tiradaDelCompas() * strong.length)];
    }
    // Verse/bridge/break: mas conservador
    const gentle = ['ornament', 'ornament', 'transpose'];
    return gentle[Math.floor(tiradaDelCompas() * gentle.length)];
  }

  function getBandPhraseBars(sectionKey, sectionBars) {
    const key = String(sectionKey || 'verse').toLowerCase();
    const bars = Math.max(1, Number(sectionBars) || 4);
    if (key === 'intro' || key === 'outro' || key === 'break' || key === 'bridge') {
      return Math.min(bars, 2);
    }
    if (key === 'solo' || key === 'chorus') {
      return Math.min(bars, 4);
    }
    return Math.min(bars, 4);
  }

  // EL RIFF EVOLUCIONADO SE QUEDA EN EL MODO (2026-08-23). Las tres operaciones son
  // CROMÁTICAS: transpose mueve el riff entero ±2/±5 semitonos, ornament mete apoyaturas
  // de ±1 y invert refleja intervalos; ninguna sabe qué escala toca la banda. Medido en
  // metal (frigio): la guitarra rítmica con el 45 % de sus notas en la 2ª MAYOR y el 14 %
  // en la 6ª mayor —clases que bajo, teclas y pad no tocan nunca— porque un 'transpose'
  // de +2 se cacheaba para toda la subfrase. Los offsets son relativos a la tónica, así
  // que basta ajustar cada uno al grado más cercano de la escala del género. El power
  // chord (quinta fija) se añade después, en el chug, y no pasa por aquí.
  function intervalosDeEscalaDelGenero() {
    try {
      const perfil = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
      const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfil) : null;
      return (Array.isArray(intervalos) && intervalos.length) ? intervalos.map((i) => ((Number(i) % 12) + 12) % 12) : null;
    } catch (_e) { return null; }
  }
  function ajustarOffsetAEscala(offset, intervalos) {
    if (!Number.isFinite(offset) || !intervalos) return offset;
    const clase = ((offset % 12) + 12) % 12;
    let mejorDelta = 0;
    let mejorDistancia = Infinity;
    for (const intervalo of intervalos) {
      let delta = intervalo - clase;
      if (delta > 6) delta -= 12;
      if (delta < -6) delta += 12;
      // Empate: hacia abajo (la apoyatura que resuelve descendiendo es la idiomática del riff).
      if (Math.abs(delta) < mejorDistancia || (Math.abs(delta) === mejorDistancia && delta < mejorDelta)) {
        mejorDistancia = Math.abs(delta);
        mejorDelta = delta;
      }
    }
    return offset + mejorDelta;
  }
  function ajustarRiffAEscala(riff) {
    const intervalos = intervalosDeEscalaDelGenero();
    if (!intervalos) return riff;
    return riff.map((entrada) => {
      const offset = riffOffset(entrada);
      return offset === null ? entrada : withOffset(entrada, ajustarOffsetAEscala(offset, intervalos));
    });
  }

  function applyRiffOp(riff, op) {
    switch (op) {
      case 'transpose': {
        const delta = (tiradaDelCompas() < 0.5 ? 1 : -1) * (tiradaDelCompas() < 0.6 ? 2 : 5);
        return ajustarRiffAEscala(transposeRiff(riff, delta));
      }
      case 'ornament':  return ajustarRiffAEscala(ornamentRiff(riff));
      case 'invert':    return ajustarRiffAEscala(invertRiff(riff));
      case 'retrograde': return retrogradeRiff(riff);
      case 'NONE':
      default: return riff.slice();
    }
  }

  // ============================================================
  // Core: transforma el resultado de applyBandComposition.
  // Si entramos a una nueva seccion o frase, capturamos el riff base.
  // Si estamos en frases siguientes, devolvemos el riff evolucionado.
  // ============================================================
  function transformBandRiffThroughPlan(result) {
    if (!result || !Array.isArray(result.guitarRiff)) return result;
    const state = window.state || {};
    const genreKey = String(state.autoComposerGenre || '').toLowerCase();
    if (!BAND_GENRES.has(genreKey)) return result;

    const sectionInfo = result.sectionInfo || {};
    const sectionKey = String(result.section || 'verse').toLowerCase();
    const barInSection = Number(sectionInfo.barInSection) || 0;
    const sectionBars = Math.max(1, Number(sectionInfo.bars) || 4);
    const phraseBars = getBandPhraseBars(sectionKey, sectionBars);
    const isPhraseStart = barInSection > 0 && (barInSection % phraseBars === 0);

    const plan = getStore();
    const sectionChanged = plan.sectionKey !== sectionKey || plan.genreKey !== genreKey;

    // Si cambio la seccion: entramos a "fresh" y guardamos el riff como base
    // (cycle 0). Inhabilitamos evolucion en esta frase (identidad intacta).
    if (sectionChanged) {
      plan.sectionKey = sectionKey;
      plan.genreKey = genreKey;
      plan.totalBars = sectionBars;
      plan.phraseBars = phraseBars;
      plan.barIndex = 0;
      plan.cycle = 0;
      plan.baseRiff = result.guitarRiff.slice();
      plan.baseBassRiff = Array.isArray(result.bassRiff) ? result.bassRiff.slice() : null;
      plan.inheritedOp = 'NONE';
      plan.cachedEvolvedRiff = null;
      plan.cachedEvolvedBassRiff = null;
      return result; // riff intacto, es la tesis del genero
    }

    // Mantener sincronizado el tamano de subfrase por si la seccion cambia de longitud.
    plan.phraseBars = phraseBars;

    // Misma seccion: al inicio de cada subfrase (2-4 bars) evolucionamos una vez
    // y cacheamos el resultado para toda la subfrase.
    if (isPhraseStart) {
      plan.cycle += 1;
      plan.inheritedOp = pickBandEvolutionOp(plan.cycle, sectionKey);
      if (plan.inheritedOp && plan.inheritedOp !== 'NONE' && Array.isArray(plan.baseRiff)) {
        plan.cachedEvolvedRiff = applyRiffOp(plan.baseRiff, plan.inheritedOp);
        plan.cachedEvolvedBassRiff = Array.isArray(plan.baseBassRiff)
          ? applyRiffOp(plan.baseBassRiff, plan.inheritedOp === 'invert' ? 'ornament' : plan.inheritedOp)
          : null;
      } else {
        plan.cachedEvolvedRiff = null;
        plan.cachedEvolvedBassRiff = null;
      }
    }

    // Si hay riffs cacheados para este cycle/subfrase, usarlos tal cual.
    if (plan.cachedEvolvedRiff) {
      plan.barIndex = barInSection;
      return {
        ...result,
        guitarRiff: plan.cachedEvolvedRiff,
        bassRiff: plan.cachedEvolvedBassRiff || result.bassRiff,
        bandPhraseOp: plan.inheritedOp,
        bandPhraseCycle: plan.cycle,
        bandPhraseBars: plan.phraseBars,
      };
    }

    plan.barIndex = barInSection;
    return { ...result, bandPhraseCycle: plan.cycle, bandPhraseBars: plan.phraseBars };
  }

  // ============================================================
  // Wrapper transparente sobre window.applyBandComposition.
  // Se instala cuando el DOM ya esta listo y el band composer cargado.
  // ============================================================
  function installWrapper() {
    if (typeof window.applyBandComposition !== 'function') return false;
    if (window._bandPhraseIntegrationInstalled) return true;
    const original = window.applyBandComposition;
    window.applyBandComposition = function wrappedApplyBandComposition(...args) {
      const raw = original.apply(this, args);
      try {
        return transformBandRiffThroughPlan(raw);
      } catch (err) {
        console.warn('[BandPhraseIntegration] transform failed, returning raw:', err);
        return raw;
      }
    };
    window._bandPhraseIntegrationInstalled = true;
    console.log('[AutoComposer.BandPhraseIntegration] Wrapper instalado');
    return true;
  }

  // Intenta instalar ahora; si applyBandComposition no esta aun, reintenta en
  // DOMContentLoaded y despues un poll corto.
  if (!installWrapper()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => installWrapper(), { once: true });
    } else {
      let attempts = 0;
      const tick = () => {
        if (installWrapper() || ++attempts >= 50) return;
        setTimeout(tick, 100);
      };
      setTimeout(tick, 100);
    }
  }

})();
