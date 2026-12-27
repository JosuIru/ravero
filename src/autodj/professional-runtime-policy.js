/**
 * AUTO-MIGRATED: getAutoDjProfessionalRuntimePolicy (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjProfessionalRuntimePolicy(options = {}) {
    const {
      isMobileDevice = IS_MOBILE_DEVICE,
      startupWarmupActive = false,
      mobileRecoveryMode = false,
      mobileTempoFreeze = false,
      globalAudioStress = false,
      highPressure = false,
      ultraStableMode = false,
      realBandMode = false,
      performanceProfileName = performanceProfile,
      runtimeCapsProfile = autoDjRuntimeCapsProfile,
    } = options;
    // EL ESTRÉS EN UN ORDENADOR YA NO QUITA MÚSICA (2026-11-03, plan de fluidez 2.2): con lag, estrés de audio o
    // topes 'hard', el escritorio caía en runtime duro —sin hooks, sin temas, sin transiciones, una acción por
    // compás—: la canción se empobrecía justo cuando otro programa robaba CPU. Ahora queda en 'guarded' (menos
    // acciones por compás, sin capa vocal: reparte el trabajo y no suma voces) y el alivio va por el render
    // (topes de voces, AlivioDeCarga, vigía). En el teléfono, como siempre.
    const estresDelDirecto = globalAudioStress || highPressure || runtimeCapsProfile === "hard";
    const hardRuntime = startupWarmupActive
      || mobileRecoveryMode
      || mobileTempoFreeze
      || (estresDelDirecto && isMobileDevice)
      // 'eco' solo endurece en móvil (aquí isMobileDevice ya es el móvil real). En un PC modesto el perfil
      // 'eco' es para siempre desde el arranque y quitaba hooks, temas, voz y transiciones sin atasco
      // ninguno: «en PCs menos potentes compone mucho menos rico» (11-03). El atasco real sigue entrando
      // por highPressure / globalAudioStress.
      || (performanceProfileName === "eco" && isMobileDevice);
    const guardedRuntime = hardRuntime
      || estresDelDirecto
      || ultraStableMode
      || isMobileDevice
      || runtimeCapsProfile === "medium"
      || runtimeCapsProfile === "mobile-fast";
  
    // densityBudget (0-1): presupuesto ÚNICO de "cuánta riqueza EXTRA" pueden añadir las palancas
    // transversales del plan (SECTION_FILLS, INTENTIONAL_REST, GENRE_AUTOMATION...). Deriva del
    // MISMO perfil de estrés/rendimiento (mobile/hard/eco/FPS vía runtimeCapsProfile) para que
    // NINGUNA feature reinvente su gate móvil — el guardarraíl no negociable del plan. open =
    // desktop sano → pleno; guarded = móvil/medio/ultraStable → reducido; safe = estrés → mínimo.
    // guarded 0,6 → 0,8 (2026-08-23, "más monótono en móvil"): lo que gobierna este presupuesto
    // (fills, rests, automatización) se ESCRIBE en los clips, no carga nada; el coste real del
    // móvil está en los bancos, que van por otro gate. Bajo estrés (hard) sigue en 0,3.
    const densityBudget = hardRuntime ? 0.3 : (guardedRuntime ? 0.8 : 1);

    return {
      profile: hardRuntime ? "safe" : (guardedRuntime ? "guarded" : "open"),
      allowHooks: !hardRuntime,
      // Las capas de tema/counterline son las que evitan canciones "planas":
      // antes se apagaban en banda real, dejando rock/reggae/jazz/etc. con base
      // correcta pero poca segunda voz. Se mantienen fuera solo en runtime duro.
      allowThemes: !hardRuntime,
      // La capa vocal/hum/ooh estaba implementada pero globalmente muerta. Solo
      // se abre en desktop/runtime abierto; creative-layer conserva sus gates por
      // género, sección, hook y novedad.
      allowVocals: !hardRuntime && !guardedRuntime,
      allowTransitions: !hardRuntime && !isMobileDevice,
      // 2026-08-23: el móvil SANO (guarded solo por ser móvil) ya no veta theremín/sawblade —
      // son osciladores, no cargas de banco; bajo estrés real (hardRuntime) siguen fuera.
      // BANDAS QUE SÍ LLEVAN SINTETIZADOR (2026-09-06, a propuesta del usuario: "¿en reggae,
      // raggamuffin y pop?"). El veto en banda real existe para que una banda suene a banda,
      // y es correcto en rock, metal, salsa o jazz. Pero hay bandas cuyo idioma incluye
      // sintetizadores desde siempre:
      //   · pop — el pop moderno ES sintetizador; su blueprint ya trae `sawblade` y la
      //     política lo estaba apagando, así que componía sin sonar nunca.
      //   · reggae — el roots es banda pura y un theremin ahí sonaría a chiste, pero el DUB
      //     vive de efectos y sintes. Entra con las verjas que ya existen (sólo en fases de
      //     tensión, THEREMIN_TENSION_ONLY), que es justo donde el dub los usa.
      // raggamuffin no hace falta ponerlo: no está en la lista de bandas reales, así que ya
      // los tenía permitidos (el ragga digital es sintetizador por definición desde el
      // riddim digital de 1985).
      allowExpressiveDevices: !hardRuntime
        && (!realBandMode || (/^(pop|reggae)$/.test(String((window.state || {}).autoComposerGenre || '').toLowerCase())))
        && (!guardedRuntime || (isMobileDevice && window.MOBILE_EXPRESSIVE !== false)),
      // RADIO MÓVIL (2026-08-23, A/B medido: bStyle 80 en móvil vs 3 en escritorio — el cambio de
      // estilo es la 3ª acción de la cola y con presupuesto 1 nunca le llega el turno): en el
      // render offline el móvil sano pasa a 2. En directo móvil sigue en 1.
      hardActionBudget: hardRuntime ? 1
        : (isMobileDevice ? ((window.__RADIO_RENDER_OFFLINE === true) ? 2 : 1)
          : (guardedRuntime ? 2 : 3)),
      chaosCap: hardRuntime ? 0.12 : (guardedRuntime ? 0.2 : 0.28),
      densityBudget,
    };
  }

  window.getAutoDjProfessionalRuntimePolicy = getAutoDjProfessionalRuntimePolicy;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjProfessionalRuntimePolicy cargado');
})();
