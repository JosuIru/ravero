/**
 * Producer Packs Library - Auto-extracted from app.js
 */
(function() {
  'use strict';

  const PRODUCER_PACKS_LIBRARY = [
    {
      id: "pack_edm_essentials",
      name: "EDM Essentials",
      producer: "Ravero",
      category: "EDM",
      description: "Los sonidos esenciales para producción EDM: leads brillantes, bajos potentes y drums energéticos.",
      bpm: 128,
      key: "Am",
      totalLoops: 42,
      totalSamples: 86,
      totalPresets: 12,
      coverColor: "#00D4FF",
      tags: ["festival", "main stage", "progressive"],
      size: "245 MB",
      rating: 4.8,
      downloads: 12500,
      featured: true,
      contents: {
        drums: ["kick_edm_01", "snare_edm_01", "hihat_edm_01", "clap_edm_01"],
        bass: ["bass_saw_01", "bass_sub_01"],
        leads: ["lead_supersaw_01", "lead_pluck_01"],
        fx: ["riser_01", "downlifter_01", "impact_01"]
      }
    },
    {
      id: "pack_trap_gods",
      name: "Trap Gods",
      producer: "808 Dynasty",
      category: "Trap",
      description: "808s que hacen temblar, hi-hats rápidos y melodías oscuras para trap moderno.",
      bpm: 140,
      key: "Cm",
      totalLoops: 38,
      totalSamples: 124,
      totalPresets: 8,
      coverColor: "#FF3E7A",
      tags: ["808", "dark", "modern trap"],
      size: "312 MB",
      rating: 4.9,
      downloads: 18200,
      featured: true,
      contents: {
        drums: ["kick_808_hard", "snare_trap_01", "hihat_fast_01"],
        bass: ["bass_808_01", "bass_808_distorted"],
        melodics: ["melody_dark_01", "arp_trap_01"],
        fx: ["vinyl_01", "tape_stop_01"]
      }
    },
    {
      id: "pack_lofi_dreams",
      name: "Lo-Fi Dreams",
      producer: "Chill Collective",
      category: "Lo-Fi",
      description: "Texturas cálidas, samples de vinyl y beats relajados para lo-fi hip hop.",
      bpm: 85,
      key: "Dm",
      totalLoops: 56,
      totalSamples: 92,
      totalPresets: 6,
      coverColor: "#9B59B6",
      tags: ["chill", "study beats", "vintage"],
      size: "198 MB",
      rating: 4.7,
      downloads: 9800,
      featured: false,
      contents: {
        drums: ["kick_lofi_01", "snare_lofi_vinyl", "hihat_lofi_01"],
        keys: ["rhodes_lofi_01", "piano_tape_01"],
        bass: ["bass_mellow_01"],
        fx: ["vinyl_crackle", "rain_01", "cafe_ambience"]
      }
    },
    {
      id: "pack_house_vibes",
      name: "House Vibes",
      producer: "Deep Frequency",
      category: "House",
      description: "Grooves house clásicos: kicks profundos, hats shuffle y bajos funky.",
      bpm: 124,
      key: "Gm",
      totalLoops: 48,
      totalSamples: 78,
      totalPresets: 10,
      coverColor: "#E74C3C",
      tags: ["deep house", "tech house", "groove"],
      size: "267 MB",
      rating: 4.6,
      downloads: 7400,
      featured: false,
      contents: {
        drums: ["kick_house_01", "snare_clap_house", "hihat_shuffle_01"],
        bass: ["bass_funky_01", "bass_deep_01"],
        synths: ["stab_house_01", "pad_deep_01"],
        fx: ["vocal_chop_01", "riser_house_01"]
      }
    },
    {
      id: "pack_pop_hits",
      name: "Pop Hits Toolkit",
      producer: "Chart Masters",
      category: "Pop",
      description: "Sonidos de radio ready: synths brillantes, drums punchy y melodías pegajosas.",
      bpm: 118,
      key: "C",
      totalLoops: 52,
      totalSamples: 95,
      totalPresets: 14,
      coverColor: "#3498DB",
      tags: ["radio", "commercial", "uplifting"],
      size: "289 MB",
      rating: 4.5,
      downloads: 11200,
      featured: true,
      contents: {
        drums: ["kick_pop_01", "snare_pop_bright", "hihat_pop_01"],
        bass: ["bass_pop_01"],
        synths: ["lead_pop_01", "pad_lush_01", "pluck_pop_01"],
        vocals: ["vocal_chop_pop_01", "oh_01", "ah_01"]
      }
    },
    {
      id: "pack_dubstep_warfare",
      name: "Dubstep Warfare",
      producer: "Bass Mechanics",
      category: "Dubstep",
      description: "Bajos monstruosos, wobbles agresivos y drums que golpean fuerte.",
      bpm: 150,
      key: "Dm",
      totalLoops: 32,
      totalSamples: 148,
      totalPresets: 16,
      coverColor: "#2ECC71",
      tags: ["brostep", "heavy", "filthy"],
      size: "445 MB",
      rating: 4.8,
      downloads: 8900,
      featured: false,
      contents: {
        drums: ["kick_dubstep_01", "snare_dubstep_hard"],
        bass: ["bass_wobble_01", "bass_growl_01", "bass_reese_01"],
        synths: ["lead_screech_01", "stab_dubstep_01"],
        fx: ["drop_01", "laser_01", "impact_dubstep_01"]
      }
    },
    {
      id: "pack_jazz_sessions",
      name: "Jazz Sessions",
      producer: "Blue Note Digital",
      category: "Jazz",
      description: "Samples de jazz auténtico: piano acústico, contrabajo y batería con swing.",
      bpm: 110,
      key: "Bb",
      totalLoops: 44,
      totalSamples: 68,
      totalPresets: 8,
      coverColor: "#F39C12",
      tags: ["acoustic", "swing", "smooth"],
      size: "356 MB",
      rating: 4.9,
      downloads: 5600,
      featured: false,
      contents: {
        drums: ["drums_jazz_swing_01", "brushes_01"],
        bass: ["bass_upright_01", "bass_walking_01"],
        keys: ["piano_jazz_01", "rhodes_jazz_01"],
        brass: ["trumpet_01", "sax_tenor_01"]
      }
    },
    {
      id: "pack_cinematic_epic",
      name: "Cinematic Epic",
      producer: "Film Score Pro",
      category: "Cinematic",
      description: "Orquestaciones épicas, texturas atmosféricas y percusión cinematográfica.",
      bpm: 90,
      key: "Dm",
      totalLoops: 36,
      totalSamples: 112,
      totalPresets: 18,
      coverColor: "#34495E",
      tags: ["epic", "trailer", "orchestral"],
      size: "512 MB",
      rating: 4.9,
      downloads: 6200,
      featured: true,
      contents: {
        percussion: ["taiko_01", "epic_drums_01", "cymbals_crash_01"],
        strings: ["strings_epic_01", "strings_tension_01"],
        brass: ["brass_epic_01", "horns_01"],
        fx: ["whoosh_01", "boom_01", "rise_cinematic_01"],
        choir: ["choir_epic_01", "voices_ethereal_01"]
      }
    }
  ];

  // CONFIG DEL PANEL. producer-packs-subsystem.js la lee (sin ningún `typeof` que lo
  // protegiera) para pintar los dos <select> de la cabecera, pero no estaba definida en
  // NINGUNA parte: abrir el panel lanzaba ReferenceError y no se pintaba nada (2026-08-17).
  // No se inventa el contenido: las categorías se DERIVAN de los packs reales —así añadir
  // un pack no obliga a tocar esta lista— y los órdenes son exactamente los cuatro casos
  // que el `switch` de filtrarPacks ya sabe resolver (Popular/Recent/Name/Size); cualquier
  // otro valor caería en su `default` y no ordenaría nada.
  const PRODUCER_PACKS_CONFIG = {
    get categories() {
      const presentes = Array.from(new Set(
        PRODUCER_PACKS_LIBRARY.map((pack) => String(pack?.category || "").trim()).filter(Boolean),
      )).sort((a, b) => a.localeCompare(b));
      // "All" es el valor por defecto de producerPacksState.selectedCategory.
      return ["All", ...presentes];
    },
    sortOptions: ["Popular", "Recent", "Name", "Size"],
  };

  window.PRODUCER_PACKS_LIBRARY = PRODUCER_PACKS_LIBRARY;
  window.PRODUCER_PACKS_CONFIG = PRODUCER_PACKS_CONFIG;
  console.log('[ProducerPacksLibrary] Módulo cargado');
})();
