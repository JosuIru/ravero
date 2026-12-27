/**
 * MOTOR LIGERO — para móviles cuya CPU no renderiza el grafo completo a tiempo
 * (underruns: badge del deploy con ax alto = "sucio/saturado" inmune a la mezcla).
 *
 * Activación: window.AUDIO_ENGINE_LITE = true ANTES de cargar los módulos
 * (en el deploy: ?lite=1, que el shim traduce a este flag).
 *
 * Apaga las capas de audio SIEMPRE-ON opcionales (las más caras del grafo que no
 * son la música en sí): atmósfera procedural, drone/didgeridoo, psicoacústica y
 * cyber-fx. El freeverb y el delay del máster los fuerza OFF el aplicador de tono
 * (apply-genre-immediate) leyendo este mismo flag. La composición (voces, batería,
 * samples) queda intacta: esto quita ambiente, no música.
 */
(function() {
  'use strict';

  // Nivel guardado por el gobernador adaptativo (audio-adaptive-governor.js): si este
  // dispositivo ya se calibró a lite (≥1), materializarlo desde el arranque. SOLO en
  // viewport móvil — en escritorio un tier guardado es un falso positivo del bug del
  // gobernador v1 (medía durante el warmup): se LIMPIA en vez de honrarse.
  // El dispositivo REAL (UA, estable) manda sobre el viewport: matchMedia(max-width)
  // en el ARRANQUE puede dar false transitorio (viewport sin asentar, landscape) y
  // eso BORRABA el tier calibrado → "al recargar ya no funciona". __NGM_REAL_MOBILE
  // (shim del deploy, antes del disfraz) evita el falso negativo en móviles reales.
  let esViewportMovil = window.__NGM_REAL_MOBILE === true;
  try { esViewportMovil = esViewportMovil || (window.matchMedia && window.matchMedia('(max-width: 768px)').matches); } catch (_e) { window.RedDeFallos?.anotar(_e, 'audio-engine-lite.js · arranque'); /* noop */ }
  let storedTier = 0;
  try { storedTier = Number(localStorage.getItem('NGM_AUDIO_TIER')) || 0; } catch (_e) { /* noop */ }
  // SUELO EN FRÍO (arranque sin caché): el tier es una calibración REACTIVA que arranca
  // en 0 y solo sube tras ~22-60 s de reproducción continua → en la PRIMERA visita sin
  // caché el móvil débil suena a plena calidad y petardea hasta que degrada. Como el
  // móvil real "nunca fue bien" es decisión de PROYECTO (motor reducido, no bug), en un
  // móvil REAL (__NGM_REAL_MOBILE, a prueba del disfraz de escritorio) arrancamos ya en
  // lite (tier 1: quita ambiente, NO música) SIN escribir localStorage → el gobernador
  // sigue midiendo y puede escalar/persistir a 2/3 si hace falta, y no hay bucle de
  // recarga. Opt-out para teléfonos potentes: window.FORCE_FULL_QUALITY = true.
  // SUELO A PRUEBA (2026-08-23): si el gobernador ya midió que este dispositivo aguanta la
  // calidad completa (NGM_AUDIO_TIER_SANO, la borra cualquier ahogo), no se arranca en lite.
  let dispositivoSano = false;
  try { dispositivoSano = localStorage.getItem('NGM_AUDIO_TIER_SANO') === '1'; } catch (_e) { /* noop */ }
  const sueloMovilReal = (window.__NGM_REAL_MOBILE === true && window.FORCE_FULL_QUALITY !== true && !dispositivoSano) ? 1 : 0;
  const tierEfectivo = Math.max(storedTier, sueloMovilReal);
  if (window.AUDIO_ENGINE_LITE !== true) {
    if (tierEfectivo >= 1 && esViewportMovil) window.AUDIO_ENGINE_LITE = true;
    else if (storedTier >= 1 && !esViewportMovil) {
      try { localStorage.removeItem('NGM_AUDIO_TIER'); } catch (_e) { /* noop */ }
    }
  }
  // Nivel 3 ULTRALITE (el tier 2 no bastó — medido ax 400-2400 con t:2): recortes
  // POR VOZ desde el arranque. Los gates de nota (unísono/PWM) ya se apagan solos
  // en móvil real (isRealMobileAudioDevice); aquí queda el cap de voces a 4 y los
  // flags explícitos para dispositivos gobernados solo por viewport (dev local).
  // MODO MÓVIL HONESTO: honesto ⟹ ULTRALITE. Medido en dispositivo (ax:0 = el hilo de
  // AUDIO no se ahoga, pero "lento/trompicones/arrastra" en hard techno = atasco del hilo
  // PRINCIPAL): el supersaw crea muchos osciladores POR NOTA en el main thread → apagar
  // SUPERSAW_UNISON/PWM abarata cada nota, que es la palanca real para géneros densos.
  // GAMA MEDIA (2026-09-17, "denso, ni nítido ni brillante"): honesto ya NO implica ultralite
  // en un teléfono de gama media (NGM_MOVIL_GAMA_MEDIA, lo fija el shim del deploy midiendo
  // núcleos/RAM). El ultralite apaga el espacio para TODOS los géneros y deja muerta la ruta
  // proporcional del aplicador de tono, que devuelve reverb/delay/auto-pan a los ligeros: sin
  // ella la mezcla sale seca y centrada, que es justo lo que se oía "denso". El gobernador
  // adaptativo sigue pudiendo subir a ultralite en vivo si ESTE teléfono se ahoga de verdad.
  const honestoPideUltralite = window.HONEST_MOBILE_MODE === true
    && window.NGM_MOVIL_GAMA_MEDIA !== true;
  if ((storedTier >= 3 && esViewportMovil) || window.AUDIO_ENGINE_ULTRALITE === true
      || honestoPideUltralite) {
    window.AUDIO_ENGINE_ULTRALITE = true;
    window.SUPERSAW_UNISON = false;
    window.PWM_ENABLED = false;
    if (!Number.isFinite(Number(window.MOBILE_MAX_SUSTAINED_VOICES))) {
      window.MOBILE_MAX_SUSTAINED_VOICES = 4;
    }
    console.log('[AudioEngineLite] ULTRALITE: voces sostenidas cap 4, supersaw/PWM fuera');
  }
  // MODO MÓVIL HONESTO (F3): el corte de capas se aplica también por HONEST_MOBILE_MODE,
  // no solo por AUDIO_ENGINE_LITE. En la práctica honesto ⟹ lite (?lite=1 lo pone en el
  // shim; móvil real vía suelo de tier), pero atarlo al flag honesto lo hace AUTÓNOMO y
  // desacoplado del gobernador/tier: si algún día el suelo de tier cambiara, honesto sigue
  // apagando las capas por sí mismo.
  if (window.AUDIO_ENGINE_LITE !== true && window.HONEST_MOBILE_MODE !== true) return;

  window.ATMOSPHERE_ENABLED = false;
  window.DRONE_LAYER = false;
  window.DRONE_DIDGERIDOO = false;
  window.PSYCHOACTIVE_LAYER = false;
  window.CYBER_FX = false;
  // SPACE-MOTION (F3): capa espacial siempre-on (delay ping-pong + auto-pan + espacio de
  // ingravidez) que src/effects/space-motion.js monta por compás. Sus tres sub-efectos son
  // opt-out; apagarlos aquí (antes de que setSpaceMotionForBar corra) los deja fuera.
  window.PINGPONG_DELAY = false;
  window.AUTO_PAN = false;
  window.INGRAVIDEZ_SPACE = false;

  console.log('[AudioEngineLite] activo: atmósfera/drone/psicoacústica/cyber-fx/space-motion apagadas; freeverb+delay de máster fuera vía aplicador de tono');
})();
