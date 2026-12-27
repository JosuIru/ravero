/**
 * AUTO-COMPOSER — Instrument Effects (Fase 1) · app.js:26105
 * Ajusta FX del canal instrumento (dirt/fold/crush/ring/disperse/glide/LFO/spread).
 */
(function() {
  'use strict';

  function applyAutoComposerInstrumentEffects(profile, intensity, blend = 1) {
    if (!profile || !profile.instrumentFx) return;

    const state = window.state || {};
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    const lerp = window.lerp || ((a, b, t) => a + (b - a) * t);
    const normalizeBank = window.normalizeRealSamplerBankKey || ((k) => String(k || 'none'));
    const instrumentReverbSend = window.instrumentReverbSend;

    const fx = profile.instrumentFx;
    const effectiveBlend = clamp(blend * intensity, 0, 1);
    if (effectiveBlend <= 0.0001) return;
    const normalizedBank = normalizeBank(state.instrumentSamplerBank || 'none');
    // Toda guitarra eléctrica real (no solo mic-sample): ahora pasa por instrumentBus
    // para coger saturador+cabinet (trigger-one-shot), así que aquí acotamos los FX
    // SUCIOS (fold/crush/ring) a ~0 para que sea ampli+cabinet limpio, no fizz/buzz.
    // La distorsión de verdad la pone el saturador con el drive del género (songDrive).
    // realGuitarMode dependía SOLO de state.instrumentSamplerBank (slot GLOBAL compartido
    // que flapea). Cuando el slot no era 'guitar-electric', la guitarra de rock NO se
    // limpiaba → fold/crush/ring la volvían "organillo" (fizz/buzz). Ahora también es modo
    // eléctrico si el LEAD del género es guitarra eléctrica (se resuelve más abajo en
    // genreLeadInstrument), independientemente del slot global → tono de ampli limpio
    // estable + la distorsión real la pone el saturador (songDrive).
    let realGuitarMode = normalizedBank === 'guitar-electric';
    // Sample REAL acústico cargado (trompeta, violín, cello, accordion, rhodes,
    // nylon, contrabajo, oud, ney...): cualquier banco real que NO sea eléctrico
    // (la eléctrica/bajo eléctrico quieren grit y tienen su propio modo).
    const realBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const isRealSampleLoaded = state.instrumentPreset === 'mic-sample'
      && Object.prototype.hasOwnProperty.call(realBanks, normalizedBank);
    const isDirtyElectricBank = normalizedBank === 'guitar-electric' || normalizedBank === 'bass-electric';
    // Géneros de instrumento ACÚSTICO/real cuyo lead (trompeta, sax, oud, violín, piano,
    // clarinete...) se vuelve "turuta"/buzz metálico con el ring-mod/bitcrush del bus.
    // Antes el modo acústico se detectaba SOLO por state.instrumentSamplerBank (slot
    // COMPARTIDO, poco fiable: en jazz la trompeta es el lead pero el slot puede tener
    // otro banco) → el dirt se colaba sobre la trompeta. Forzamos modo acústico también
    // por GÉNERO para estos. (La eléctrica/bajo eléctrico mantienen su grit propio.)
    // salsa/world/balkan/gypsyswing añadidos (oído 07-20 "trompetas malsonantes"): son
    // géneros de metal/cuerda ACÚSTICOS — sin ellos aquí, su trompeta/clarinete/violín
    // podían recibir el dirt/distorsión de la ruta genérica = timbre sucio ("organillo").
    // salsa era la omisión más flagrante (el género más trompetero, y latin sí estaba).
    // +acustico: el género que se LLAMA acústico no estaba en la lista de géneros acústicos.
    // Hoy se salva por la segunda red (su lead es guitar-spanish y casa con el regex de
    // instrumentos de abajo), así que esto no cambia el sonido — pero declararlo lo protege
    // si algún día rota el lead a un banco que no case, que es justo el tipo de dependencia
    // silenciosa que deja a un género sin su cadena limpia sin que nadie se entere.
    const ACOUSTIC_LEAD_GENRES = new Set(['jazz', 'blues', 'arabic', 'reggae', 'ska', 'funk', 'bossanova', 'latin', 'salsa', 'flamenco', 'world', 'balkan', 'balkanbeats', 'gypsyswing', 'acustico']);
    const genreNow = String(state.autoComposerGenre || '').toLowerCase();
    const genreWantsAcoustic = ACOUSTIC_LEAD_GENRES.has(genreNow);
    // CLAVE ("todo suena agudo menos arabic"): el árabe suena limpio porque su dirt está
    // clampado (lead acústico). El ring-mod/bitcrush/wavefolder del bus convierte
    // CUALQUIER sample acústico en "agudo/fino/chillón". La lista de 8 géneros se quedaba
    // corta. Ahora detectamos por el INSTRUMENTO real del lead del género: si es acústico
    // (trompeta, sax, flauta, violín, piano, oud, rhodes...) → modo acústico (dirt limpio),
    // sea cual sea el género. Así TODOS suenan tan llenos como el árabe. La guitarra/bajo
    // eléctricos quedan fuera (tienen su grit propio por ampli de voz).
    const ACOUSTIC_LEAD_INSTRUMENTS = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|sax|saxophone|clarinet|oboe|bassoon|flute|recorder|ney|nay|kawala|oud|qanun|sitar|bansuri|piano-acoustic|upright-bass|violin|cello|viola|harp|accordion|rhodes|kalimba|vibraphone|marimba|glass|organ|bagpipe|mizmar|zurna|guitar-classical|guitar-spanish|guitar-flamenca|nylon)/;
    let genreLeadInstrument = '';
    try {
      if (typeof window.getGenreTrackInstrument === 'function') {
        genreLeadInstrument = String(
          window.getGenreTrackInstrument(genreNow, 'lead')
          || window.getGenreTrackInstrument(genreNow, 'guitar_lead')
          || window.getGenreTrackInstrument(genreNow, 'keys')
          || ''
        ).toLowerCase();
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "fallback al whitelist"); }
    const genreLeadIsAcoustic = ACOUSTIC_LEAD_INSTRUMENTS.test(genreLeadInstrument);
    // Modo eléctrico también por GÉNERO (no solo por el slot global flapeante): si el lead
    // del género es guitarra eléctrica/distorsión, limpiar el dirt → fin del "organillo".
    const genreLeadIsElectricGuitar = /(guitar-electric|guitar-distortion|electric|distortion|overdrive|gtr)/.test(genreLeadInstrument);
    if (genreLeadIsElectricGuitar) realGuitarMode = true;
    const realAcousticMode = (isRealSampleLoaded || genreWantsAcoustic || genreLeadIsAcoustic) && !isDirtyElectricBank;

    const setInputSmooth = (id, targetValue, min, max) => {
      const el = document.getElementById(id);
      if (!el) return;
      const current = Number(el.value);
      const next = clamp(lerp(current, targetValue, effectiveBlend), min, max);
      el.value = String(next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };

    if (fx.dirt !== undefined) {
      setInputSmooth('instrumentDistort', fx.dirt, 0, 1);
      state.instrumentDistort = clamp(lerp(state.instrumentDistort ?? 0.26, fx.dirt, effectiveBlend), 0, 1);
      if (typeof window.setInstrumentDistort === 'function') window.setInstrumentDistort(state.instrumentDistort);
    }

    if (fx.fold !== undefined) {
      setInputSmooth('instrumentFold', fx.fold, 0, 1);
      state.instrumentFold = clamp(lerp(state.instrumentFold ?? 0.22, fx.fold, effectiveBlend), 0, 1);
      if (typeof window.setInstrumentFold === 'function') window.setInstrumentFold(state.instrumentFold);
    }

    if (fx.crush !== undefined) {
      setInputSmooth('instrumentCrush', fx.crush, 0, 1);
      state.instrumentCrush = clamp(lerp(state.instrumentCrush ?? 0.18, fx.crush, effectiveBlend), 0, 1);
    }

    if (fx.ring !== undefined) {
      setInputSmooth('instrumentRing', fx.ring, 0, 1);
      state.instrumentRing = clamp(lerp(state.instrumentRing ?? 0.24, fx.ring, effectiveBlend), 0, 1);
    }

    if (fx.disperse !== undefined) {
      setInputSmooth('instrumentDisperse', fx.disperse, 0, 1);
      state.instrumentDisperse = clamp(lerp(state.instrumentDisperse ?? 0.2, fx.disperse, effectiveBlend), 0, 1);
    }

    if (fx.glide !== undefined) {
      setInputSmooth('instrumentGlide', fx.glide, 0, 0.25);
      state.instrumentGlide = clamp(lerp(state.instrumentGlide ?? 0.03, fx.glide, effectiveBlend), 0, 0.25);
    }

    if (fx.lfoRate !== undefined) {
      setInputSmooth('instrumentLfoRate', fx.lfoRate, 0.1, 12);
      state.instrumentLfoRate = clamp(lerp(state.instrumentLfoRate ?? 2.4, fx.lfoRate, effectiveBlend), 0.1, 12);
    }

    if (fx.lfoDepth !== undefined) {
      setInputSmooth('instrumentLfoDepth', fx.lfoDepth, 0, 1);
      state.instrumentLfoDepth = clamp(lerp(state.instrumentLfoDepth ?? 0.22, fx.lfoDepth, effectiveBlend), 0, 1);
    }

    if (fx.spread !== undefined) {
      setInputSmooth('instrumentSpread', fx.spread, 0, 40);
      state.instrumentSpread = clamp(lerp(state.instrumentSpread ?? 14, fx.spread, effectiveBlend), 0, 40);
    }

    if (realGuitarMode) {
      const clampRealtimeInput = (id, value, min, max) => {
        const next = clamp(value, min, max);
        const el = document.getElementById(id);
        if (el) el.value = String(next);
        return next;
      };
      state.instrumentDistort = clampRealtimeInput('instrumentDistort', state.instrumentDistort, 0, 0.16);
      state.instrumentFold = clampRealtimeInput('instrumentFold', state.instrumentFold, 0, 0.08);
      state.instrumentCrush = clampRealtimeInput('instrumentCrush', state.instrumentCrush, 0, 0.05);
      state.instrumentRing = clampRealtimeInput('instrumentRing', state.instrumentRing, 0, 0.03);
      state.instrumentDisperse = clampRealtimeInput('instrumentDisperse', state.instrumentDisperse, 0, 0.06);
      state.instrumentSpread = clampRealtimeInput('instrumentSpread', state.instrumentSpread, 0, 8);
      state.instrumentLfoDepth = clampRealtimeInput('instrumentLfoDepth', state.instrumentLfoDepth, 0, 0.08);
      state.instrumentReverb = clampRealtimeInput('instrumentReverb', state.instrumentReverb, 0, 0.08);
      if (typeof window.setInstrumentDistort === 'function') window.setInstrumentDistort(state.instrumentDistort);
      if (typeof window.setInstrumentFold === 'function') window.setInstrumentFold(state.instrumentFold);
      if (typeof window.setInstrumentDisperse === 'function') window.setInstrumentDisperse(state.instrumentDisperse);
      if (instrumentReverbSend) instrumentReverbSend.gain.value = state.instrumentReverb;
    } else if (realAcousticMode) {
      // Instrumento acústico real: el dirt de género (ring/crush/fold/distort) lo
      // convertía en "trompetilla"/buzz metálico. Se acota fuerte: SIN ring ni
      // bitcrush, fold y distort mínimos (solo presencia). Se conservan
      // reverb/spread/lfo (aire y vibrato naturales). Llama a los setters reales
      // para que el cambio llegue a los nodos de audio, no solo al estado/DOM.
      const clampRealtimeInput = (id, value, min, max) => {
        const next = clamp(value, min, max);
        const el = document.getElementById(id);
        if (el) el.value = String(next);
        return next;
      };
      state.instrumentDistort = clampRealtimeInput('instrumentDistort', state.instrumentDistort, 0, 0.08);
      state.instrumentFold = clampRealtimeInput('instrumentFold', state.instrumentFold, 0, 0.04);
      state.instrumentCrush = clampRealtimeInput('instrumentCrush', state.instrumentCrush, 0, 0);
      state.instrumentRing = clampRealtimeInput('instrumentRing', state.instrumentRing, 0, 0);
      state.instrumentDisperse = clampRealtimeInput('instrumentDisperse', state.instrumentDisperse, 0, 0.14);
      // REVERB con tope suave (oído 07-18 "guitarra lejana"): la rama realGuitarMode
      // clampa a 0.08 pero esta rama acústica conservaba la reverb SIN tope, y el
      // espacio por receta (wet+0.14 en soleá/fandango) acumulaba cola. Techo 0.12:
      // aire sí, lejanía no. Mismo mecanismo de send directo que la rama de guitarra.
      state.instrumentReverb = clampRealtimeInput('instrumentReverb', state.instrumentReverb, 0, 0.12);
      const instrumentReverbSendAcoustic = window.instrumentReverbSend;
      if (instrumentReverbSendAcoustic) instrumentReverbSendAcoustic.gain.value = state.instrumentReverb;
      if (typeof window.setInstrumentDistort === 'function') window.setInstrumentDistort(state.instrumentDistort);
      if (typeof window.setInstrumentFold === 'function') window.setInstrumentFold(state.instrumentFold);
      if (typeof window.setInstrumentCrush === 'function') window.setInstrumentCrush(state.instrumentCrush);
      if (typeof window.setInstrumentRing === 'function') window.setInstrumentRing(state.instrumentRing);
      if (typeof window.setInstrumentDisperse === 'function') window.setInstrumentDisperse(state.instrumentDisperse);
    }
  }

  window.applyAutoComposerInstrumentEffects = applyAutoComposerInstrumentEffects;
  console.log('[AutoComposer.ApplyInstrumentEffects] Modulo cargado');
})();
