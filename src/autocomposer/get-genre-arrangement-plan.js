/**
 * AUTO-MIGRATED: getAutoComposerGenreArrangementPlan (Fase 3 + planes dedicados)
 */
(function() {
  'use strict';

  function getAutoComposerGenreArrangementPlan(genreKey) {
    // ========= PLANES DEDICADOS (con sus propios ARRANGEMENT_PLAN_*_REAL64) =========
    // Familia BANDAS (guitar/drums/bass)
    if (genreKey === "punk") return { plan: ARRANGEMENT_PLAN_PUNK_REAL64, key: "punk64" };
    if (genreKey === "reggae") return { plan: ARRANGEMENT_PLAN_REGGAE_REAL64, key: "reggae64" };
    if (genreKey === "ska") return { plan: ARRANGEMENT_PLAN_SKA_REAL64, key: "ska64" };
    if (genreKey === "rock") return { plan: ARRANGEMENT_PLAN_ROCK_REAL64, key: "rock64" };
    if (genreKey === "hardrock") return { plan: ARRANGEMENT_PLAN_HARDROCK_REAL64, key: "hardrock64" };
    if (genreKey === "grunge") return { plan: ARRANGEMENT_PLAN_GRUNGE_REAL64, key: "grunge64" };
    if (genreKey === "funkrock") return { plan: ARRANGEMENT_PLAN_FUNKROCK_REAL64, key: "funkrock64" };
    if (genreKey === "metal") return { plan: ARRANGEMENT_PLAN_METAL_REAL64, key: "metal64" };
    if (genreKey === "blues") return { plan: ARRANGEMENT_PLAN_BLUES_REAL64, key: "blues64" };
    if (genreKey === "jazz") return { plan: ARRANGEMENT_PLAN_JAZZ_REAL64, key: "jazz64" };
    if (genreKey === "funk") return { plan: ARRANGEMENT_PLAN_FUNK_REAL64, key: "funk64" };
    // fusión (2026-08-26): LA FORMA SIGUE AL BANDO de la cara. Las caras de banda
    // (electro-funk/cumbia/andina/campanasprog…) viven en verso/estribillo (funk64); las
    // caras máquina (bigbeat/rave/digitalduro/ebm/electrofrances…) piden forma de CLUB — intro/build/
    // drop/break (breakbeat64, la misma que usa jungle). ATR con estructura de
    // El acid jazz no es fusión, es un disfraz. La receta es estable por canción, así
    // que el plan cambia solo en la frontera.
    if (genreKey === "fusion") {
      let caraForma = "";
      try {
        caraForma = String((typeof window.getActiveSongRecipe === "function"
          ? window.getActiveSongRecipe() : null)?.subgenre || "").toLowerCase();
      } catch (e) { caraForma = ""; }
      const esMaquinaForma = /^(bigbeat|rave|darkpop|dublento|cine|psicobeat|indusjungle|hardtek|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|art|fundamental|digitalduro|ebm|electrofrances|sintenocturno|indusrock|riffsaturado|raiztribal|rabia)$/.test(caraForma);
      return esMaquinaForma
        ? { plan: ARRANGEMENT_PLAN_BREAKBEAT_REAL64, key: "breakbeat64" }
        : { plan: ARRANGEMENT_PLAN_FUNK_REAL64, key: "funk64" };
    }

    // Familia POP/URBAN
    if (genreKey === "pop") return { plan: ARRANGEMENT_PLAN_POP_REAL64, key: "pop64" };
    if (genreKey === "reggaeton") return { plan: ARRANGEMENT_PLAN_REGGAETON_REAL64, key: "reggaeton64" };
    if (genreKey === "afrobeats") return { plan: ARRANGEMENT_PLAN_AFROBEATS_REAL64, key: "afrobeats64" };
    if (genreKey === "synthwave") return { plan: ARRANGEMENT_PLAN_SYNTHWAVE_REAL64, key: "synthwave64" };

    // Familia TRAP/HIP-HOP
    if (genreKey === "trap") return { plan: ARRANGEMENT_PLAN_TRAP_REAL64, key: "trap64" };
    if (genreKey === "hiphop") return { plan: ARRANGEMENT_PLAN_HIPHOP_REAL64, key: "hiphop64" };
    if (genreKey === "drill") return { plan: ARRANGEMENT_PLAN_DRILL_REAL64, key: "drill64" };

    // Familia TECHNO/HOUSE
    if (genreKey === "techno") return { plan: ARRANGEMENT_PLAN_TECHNO_REAL64, key: "techno64" };
    if (genreKey === "house") return { plan: ARRANGEMENT_PLAN_HOUSE_REAL64, key: "house64" };
    if (genreKey === "techhouse") return { plan: ARRANGEMENT_PLAN_TECHHOUSE_REAL64, key: "techhouse64" };
    if (genreKey === "deephouse") return { plan: ARRANGEMENT_PLAN_DEEPHOUSE_REAL64, key: "deephouse64" };
    if (genreKey === "minimal") return { plan: ARRANGEMENT_PLAN_MINIMAL_REAL64, key: "minimal64" };
    if (genreKey === "acid") return { plan: ARRANGEMENT_PLAN_ACID_REAL64, key: "acid64" };
    if (genreKey === "edm") return { plan: ARRANGEMENT_PLAN_EDM_REAL64, key: "edm64" };

    // Familia TRANCE/PSY
    if (genreKey === "trance") return { plan: ARRANGEMENT_PLAN_TRANCE_REAL64, key: "trance64" };
    if (genreKey === "goa") return { plan: ARRANGEMENT_PLAN_GOA_REAL64, key: "goa64" };
    if (genreKey === "psytrance") return { plan: ARRANGEMENT_PLAN_PSYTRANCE_REAL64, key: "psytrance64" };

    // Familia HARD (hardtechno/gabber/hardcore/industrial/dark)
    if (genreKey === "hardtechno") return { plan: ARRANGEMENT_PLAN_HARDTECHNO_REAL64, key: "hardtechno64" };
    if (genreKey === "gabber") return { plan: ARRANGEMENT_PLAN_GABBER_REAL64, key: "gabber64" };
    if (genreKey === "hardcore") return { plan: ARRANGEMENT_PLAN_HARDCORE_REAL64, key: "hardcore64" };
    if (genreKey === "industrial") return { plan: ARRANGEMENT_PLAN_INDUSTRIAL_REAL64, key: "industrial64" };
    if (genreKey === "dark") return { plan: ARRANGEMENT_PLAN_DARK_REAL64, key: "dark64" };

    // Familia BASS/BREAK
    if (genreKey === "drumandbass") return { plan: ARRANGEMENT_PLAN_DNB_REAL64, key: "dnb64" };
    if (genreKey === "dubstep") return { plan: ARRANGEMENT_PLAN_DUBSTEP_REAL64, key: "dubstep64" };
    if (genreKey === "breakbeat") return { plan: ARRANGEMENT_PLAN_BREAKBEAT_REAL64, key: "breakbeat64" };
    // JUNGLE: familia break — sin plan propio caía a null (energía por sección genérica).
    // Reusa el arco de breakbeat (intro rota→build de breaks→drop con sub), coherente con
    // su groove. Clave propia ("jungle64") para que la variación por sección no se solape con breakbeat.
    if (genreKey === "jungle") return { plan: ARRANGEMENT_PLAN_BREAKBEAT_REAL64, key: "jungle64" };

    // Familia AMBIENT/LOFI
    if (genreKey === "ambient") return { plan: ARRANGEMENT_PLAN_AMBIENT_REAL64, key: "ambient64" };
    if (genreKey === "lofi") return { plan: ARRANGEMENT_PLAN_LOFI_REAL64, key: "lofi64" };
    if (genreKey === "chillout") return { plan: ARRANGEMENT_PLAN_CHILLOUT_REAL64, key: "chillout64" };
    if (genreKey === "arabic") return { plan: ARRANGEMENT_PLAN_ARABIC_REAL64, key: "arabic64" };
    // FORMAS WORLD/CLÁSICA (plan 08-26 punto 2): antes caían a null → energía genérica.
    if (/^(celtic|celta)$/.test(genreKey)) return { plan: window.ARRANGEMENT_PLAN_CELTIC_REAL64, key: "celtic64" };
    if (genreKey === "flamenco") return { plan: window.ARRANGEMENT_PLAN_FLAMENCO_REAL64, key: "flamenco64" };
    if (/^(salsa|latin)$/.test(genreKey)) return { plan: window.ARRANGEMENT_PLAN_SALSA_REAL64, key: "salsa64" };
    if (/^(classical|orchestral|cinematic)$/.test(genreKey)) return { plan: window.ARRANGEMENT_PLAN_CLASSICAL_REAL64, key: "classical64" };
    if (/^(bossanova|gypsyswing)$/.test(genreKey)) return { plan: window.ARRANGEMENT_PLAN_BOSSA_REAL64, key: "bossa64" };

    return null;
  }

  window.getAutoComposerGenreArrangementPlan = getAutoComposerGenreArrangementPlan;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerGenreArrangementPlan cargado');
})();
