// ============================================================================
// DIRECTOR ARTÍSTICO — la "pregunta artística" por canción (dramaturgia Fase 5)
// ----------------------------------------------------------------------------
// La última pieza del plan: cada canción tiene una INTENCIÓN («¿qué quiere ser
// esta pieza?») y el director la traduce a un ajuste COHERENTE de las palancas
// expresivas que ya existen — no es un motor nuevo, es quien las conjunta:
//
//   arco       → cuánto respira la dinámica con la tensión (EMOTION_ARC)
//   apoyaturas → cuánta tensión/resolución escribe la línea (TENSION_ORNAMENTS)
//   rubato     → cuánta agógica vive entre los pasos (MELODIC_AGOGICS)
//   foco       → cuánto destaca el protagonista de sección (section-layer-plan)
//   cierre     → cuánto se despide la canción (ENDING_GESTURE)
//
// Sin director, cada palanca corre con su valor global: una balada y un
// peak-time reciben el MISMO rubato y las MISMAS apoyaturas. Con él, la
// intención decide: la íntima se carga de apoyaturas y rubato, la hipnótica
// los apaga (su drama es la repetición), la épica ensancha el arco.
//
// La intención sale de la RECETA (`recipe.intencion`, gana siempre) o del
// género (GENRE_DEFAULT_INTENT). Memoizada por canción (songCounter).
// Diagnóstico: window.__artisticDirectorDiag()
// ============================================================================
(() => {
  "use strict";

  // Perfiles de intención: multiplicadores sobre el valor base de cada palanca.
  const INTENT_PROFILES = {
    // Todo en su valor base (géneros sin intención declarada ni default).
    neutra: { arco: 1, apoyaturas: 1, rubato: 1, foco: 1, cierre: 1 },
    // El viaje que ERIZA: arco ancho, la línea apoya, el protagonista manda,
    // la despedida se toma su tiempo.
    epica: { arco: 1.25, apoyaturas: 1.2, rubato: 0.8, foco: 1.3, cierre: 1.3 },
    // El trance de la REPETICIÓN: casi sin arco de dinámica, sin apoyos ni
    // rubato (la rejilla ES el ritual), foco discreto, cierre seco-corto.
    hipnotica: { arco: 0.5, apoyaturas: 0.2, rubato: 0, foco: 0.7, cierre: 0.7 },
    // La CONFIDENCIA: la línea se carga de apoyos y respira libre; el arco es
    // suave (no hay drop) y el final se apaga largo.
    intima: { arco: 0.8, apoyaturas: 1.4, rubato: 1.35, foco: 1.0, cierre: 1.5 },
    // El CUERPO: el groove manda — pocos adornos que estorben el baile, arco
    // normal, final sin ceremonia.
    festiva: { arco: 1.0, apoyaturas: 0.7, rubato: 0.7, foco: 1.1, cierre: 0.8 },
    // El GOLPE: arco ancho y foco duro, sin delicadezas (apoyos y rubato mínimos).
    visceral: { arco: 1.2, apoyaturas: 0.5, rubato: 0.4, foco: 1.2, cierre: 0.6 },
  };

  // Intención por defecto por género (la receta la puede sobreescribir).
  const GENRE_DEFAULT_INTENT = {
    // Épicos: el viaje con clímax que se anticipa.
    // GOSPEL es épico, no íntimo: su forma ES la subida —empieza recogido y termina en el
    // shout, con toda la congregación dentro—. Ponerlo con su hermano el soul en "intima"
    // le habría quitado justo lo que lo distingue.
    gospel: "epica",
    trance: "epica", goa: "epica", edm: "epica", celtic: "epica",
    cinematic: "epica", orchestral: "epica", classical: "epica",
    // Hipnóticos: la repetición es el ritual.
    techno: "hipnotica", minimal: "hipnotica", psytrance: "hipnotica",
    acid: "hipnotica", hardtechno: "hipnotica", dark: "hipnotica", asiandub: "hipnotica",
    jungle: "visceral", raggamuffin: "festiva",
    // Íntimos: la confidencia.
    // COUNTRY y RNB son confidencia: uno cuenta una historia, el otro la susurra. Ninguno
    // de los dos busca el clímax de pista que sí busca el gospel.
    country: "intima", rnb: "intima",
    jazz: "intima", blues: "intima", bossanova: "intima", soul: "intima",
    lofi: "intima", ambient: "intima", chillout: "intima", newage: "intima",
    ingravidez: "intima", arabic: "intima", indian: "intima", nativeamerican: "intima",
    // CANTAUTOR: la confidencia es literalmente el género — alguien cantándote algo.
    // Apoyaturas y rubato altos (la voz humana no va a rejilla), arco suave (no hay
    // drop en una canción de autor) y el final se apaga tomándose su tiempo.
    // Sus recetas festivas (`cancion-luz`, `protesta`) declaran su propia intención.
    acustico: "intima",
    // Festivos: el cuerpo.
    house: "festiva", deephouse: "festiva", techhouse: "festiva", salsa: "festiva",
    latin: "festiva", ska: "festiva", funk: "festiva", funkrock: "festiva",
    reggaeton: "festiva", afrobeats: "festiva", disco: "festiva", pop: "festiva",
    balkan: "festiva", reggae: "festiva", hiphop: "festiva", gypsyswing: "festiva", flamenco: "visceral",
    // Viscerales: el golpe.
    metal: "visceral", punk: "visceral", hardcore: "visceral", gabber: "visceral",
    industrial: "visceral", dnb: "visceral", drumandbass: "visceral",
    dubstep: "visceral", breakbeat: "visceral", rock: "visceral", hardrock: "visceral",
    grunge: "visceral", trap: "visceral", drill: "visceral",
    // HUECOS TAPADOS (2026-08-03, auditoría de la paleta): estos tres caían al perfil
    // NEUTRA, o sea a ninguna dirección artística, y son justo los más contemplativos
    // del catálogo. medieval compone canto llano (energía 0,52 — la receta más baja de
    // las 346), organum y trovador: música de contemplación, no de arco. sueño es
    // literalmente dormir. órbita, en cambio, es el ritual de la repetición — su drama
    // es la oleada que vuelve, no el clímax (ver orbita-guerra-de-capas).
    // Quedan a propósito SIN defecto: `synthwave`, porque anota la intención receta a
    // receta (neon-noir íntima, outrun visceral, retro-anthem épica) y eso es más fino
    // que un default; y `world`, que es un cajón de sastre donde cualquier defecto
    // sería una invención mía.
    medieval: "intima", sueno: "intima", orbita: "hipnotica",
    // Los otros dos que destapó el guardián: balkanbeats hereda el cuerpo de la
    // fanfarria balcánica; palimpsesto es CONFIDENCIA — su drama no es el clímax
    // sino el material que vuelve citado y corregido, así que pide la línea que
    // apoya y respira, no el arco ancho.
    balkanbeats: "festiva", palimpsesto: "intima",
    fusion: "festiva",   // la banda de electro-funk sale a la fiesta por defecto
    // Palimpsesto Hard: VISCERAL, y no por gusto — sus dos recetas (raspado y
    // sobrescritura) ya declaran `intencion: 'visceral'` y `emocion: furia/agresividad`.
    // La cuchilla sobre el pergamino no pide la línea que respira, que es justo lo que
    // da la "intima" del palimpsesto contemplativo. La clave se alcanza vía
    // claveGeneroVirtual (el setter reescribe el género a "palimpsesto"); sin eso esta
    // fila sería inalcanzable, que es el bug que ya se cazó con órbita.
    "palimpsesto-hard": "visceral",
    // Taller 🏭 (11-05, virtual sobre industrial): HIPNÓTICA — la nave es repetición de máquina que se va
    // transformando, no el puñetazo visceral; es también la intención de su cara (receta 'taller').
    taller: "hipnotica",
    // Asia 🏯 (11-09, virtual sobre world): ÍNTIMA por defecto — cámara de koto, seda y bambú, sanjo; las caras de fiesta
    // (matsuri, luogu, kebyar) declaran la suya.
    asia: "intima",
    // Dub 🎚 (12-14, virtual sobre reggae): HIPNÓTICA — el riddim que se repite y la mesa que lo transforma.
    dub: "hipnotica",
  };

  // Memoización por canción: la intención no cambia a mitad de tema.
  let cachedIntentKey = null;
  let cachedProfile = INTENT_PROFILES.neutra;
  let cachedIntentName = "neutra";

  function resolveActiveIntent() {
    const state = window.state || {};
    // GÉNEROS VIRTUALES: sueño y órbita se reescriben a 'ingravidez' en el setter, así que
    // state.autoComposerGenre NUNCA vale 'orbita' y la fila `orbita: "hipnotica"` de la tabla
    // de abajo era inalcanzable: órbita corría con la intención de ingravidez, "intima" —el
    // máximo de rubato y apoyaturas del catálogo— justo lo contrario de lo que declara, en un
    // género cuya rejilla ES el ritual. claveGeneroVirtual solo devuelve la clave virtual si
    // la tabla tiene esa entrada, así que sueño (que también la tiene) sigue igual.
    const generoDelEstado = String(state.autoComposerGenre || "").toLowerCase();
    const genreKey = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(GENRE_DEFAULT_INTENT, generoDelEstado)
      : generoDelEstado;
    const songCounter = Math.round(Number(state.autoComposerSongCounter) || 0);
    const cacheKey = genreKey + "#" + songCounter;
    if (cacheKey === cachedIntentKey) return cachedProfile;
    const recipeIntent = (typeof window.getActiveSongRecipe === "function")
      ? String(window.getActiveSongRecipe()?.intencion || "").toLowerCase()
      : "";
    const intentName = (recipeIntent && INTENT_PROFILES[recipeIntent])
      ? recipeIntent
      : (GENRE_DEFAULT_INTENT[genreKey] || "neutra");
    cachedIntentKey = cacheKey;
    cachedIntentName = intentName;
    cachedProfile = INTENT_PROFILES[intentName] || INTENT_PROFILES.neutra;
    return cachedProfile;
  }

  // API para los consumidores: multiplicador de una palanca (1 = valor base).
  function getKnob(knobName, fallback = 1) {
    const profile = resolveActiveIntent();
    const value = Number(profile[knobName]);
    return Number.isFinite(value) ? value : fallback;
  }

  // ══ QUIÉN MANDA EN CADA SECCIÓN: LA MÁQUINA, LA BANDA O LOS DOS ══════════════════
  // (2026-08-28, el usuario: "el director ha de llevar a todos hacia el mismo sitio, que
  // se entiendan y que sepan cuándo tocan más electrónico, más banda o las dos por igual").
  //
  // En los géneros HÍBRIDOS —fusión, balkanbeats, asiandub, raggamuffin, ska— conviven una
  // banda de instrumentos reales y una producción electrónica, y hasta ahora el reparto
  // era fijo por canción: la cara decidía si mandaban los sintes o los reales y ese
  // dominio duraba los cuatro minutos. Eso es una mezcla, no una dirección. Un disco de
  // verdad va y viene: la banda presenta, la máquina empuja, el break deja a los reales
  // desnudos y el drop es de la máquina. Ese vaivén es media dramaturgia del género, y es
  // lo que hace que las capas "se entiendan": todas saben, en cada sección, quién lleva.
  //
  // Devuelve pesos 0..1 (no un interruptor) para que cada consumidor los aplique en su
  // escala: volúmenes, densidad de capas, quién descansa. `ambos` es el reparto neutro.
  const DOMINIO_POR_FASE = {
    intro:  { maquina: 0.35, banda: 0.85 },   // presentan los reales, casi a solas
    verse:  { maquina: 0.65, banda: 0.85 },   // conversación: los dos, con la banda al frente
    groove: { maquina: 0.80, banda: 0.75 },   // equilibrio de crucero
    build:  { maquina: 0.95, banda: 0.55 },   // la máquina toma el mando y empuja
    peak:   { maquina: 1.00, banda: 0.60 },   // el clímax es de la producción
    drop:   { maquina: 1.00, banda: 0.45 },   // aquí manda la máquina, sin discusión
    break:  { maquina: 0.30, banda: 1.00 },   // se cae la producción: quedan los reales
    bridge: { maquina: 0.55, banda: 0.90 },
    final:  { maquina: 0.75, banda: 0.90 },   // vuelven todos, juntos
    outro:  { maquina: 0.40, banda: 0.85 },   // se despide la banda
  };

  // Solo donde hay de verdad dos mundos que repartir. En un género de banda pura o de
  // electrónica pura esto no significa nada, y aplicarlo sería inventar un conflicto.
  const GENEROS_HIBRIDOS = /^(fusion|balkanbeats|asiandub|raggamuffin|electroswing|nudisco)$/;

  function esGeneroHibrido(genero) {
    return GENEROS_HIBRIDOS.test(String(genero || window.state?.autoComposerGenre || '').toLowerCase());
  }

  /**
   * Quién lleva la sección que suena AHORA. Null si el género no es híbrido: quien
   * pregunte debe seguir con su comportamiento de siempre, no con un reparto inventado.
   * Knob: window.DIRECTOR_DOMINIO = false.
   */
  function dominioDeAhora() {
    if (window.DIRECTOR_DOMINIO === false) return null;
    if (!esGeneroHibrido()) return null;
    const fase = String(window.state?.autoComposerMacroPhase || 'groove').toLowerCase();
    const reparto = DOMINIO_POR_FASE[fase] || DOMINIO_POR_FASE.groove;
    // La CARA inclina el reparto sin sustituirlo: una cara de máquina (big-beat, ebm) hace
    // que hasta su break sea más eléctrico; una de banda (electro-funk, cine) mantiene a
    // los reales presentes incluso en el drop. El arco de la sección manda; la cara matiza.
    let inclinacion = 0;
    const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    if (receta) {
      const etiqueta = (String(receta.name || '') + ' ' + String(receta.subgenre || '')).toLowerCase();
      if (/bigbeat|hardtek|digitalduro|ebm|indusjungle|psicobeat|electrofrances|rave|raiztribal|rabia/.test(etiqueta)) inclinacion = 0.15;
      else if (/funk|cine|art|clasica|campanasprog|latina|balcan|arabe|celta|flamenca/.test(etiqueta)) inclinacion = -0.15;
    }
    const acotar = (valor) => Math.max(0.15, Math.min(1, valor));
    return {
      fase,
      maquina: acotar(reparto.maquina + inclinacion),
      banda: acotar(reparto.banda - inclinacion),
    };
  }

  window.ArtisticDirector = { getKnob, dominioDeAhora, esGeneroHibrido };
  window.__artisticDirectorDiag = () => {
    resolveActiveIntent();
    return {
      genre: String(window.state?.autoComposerGenre || ""),
      receta: (typeof window.getActiveSongRecipe === "function")
        ? (window.getActiveSongRecipe()?.name || null) : null,
      intencion: cachedIntentName,
      perfil: { ...cachedProfile },
    };
  };
})();
