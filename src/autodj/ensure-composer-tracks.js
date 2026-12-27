/**
 * AUTO-MIGRATED: ensureAutoDjArrangementComposerTracks (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjArrangementComposerTracks(options = {}) {
    if (!arrangementState || !Array.isArray(arrangementState.tracks)) return 0;
    const genre = String(options.genre || state.autoComposerGenre || "mixed");
    const existingIds = new Set(arrangementState.tracks.map((track) => String(track?.id || "").trim()).filter(Boolean));
    const desired = [
      ...getAutoDjFoundationTrackBlueprints(genre),
      ...getAutoDjComposerTrackBlueprints(genre),
    ];
    let created = 0;

    // ANTES: si baseId existia creaba baseId_2, baseId_3 etc aunque estuvieran
    // vacios. Resultado tras varios cambios de genero: lead, lead_2, lead_3,
    // lead_4 todos vacios. Ahora reutilizamos el baseId existente (ya sea
    // creado antes o restaurado de storage). Los sufijos solo aparecen si
    // hay conflicto real — p.ej. rename manual del usuario.
    desired.forEach((entry, index) => {
      const baseId = String(entry.id || `autodj_track_${index + 1}`).trim().toLowerCase();
      if (!baseId) return;
      // Si ya existe (cualquier instancia), no crear otra — reutilizar tal cual.
      if (existingIds.has(baseId)) return;

      // Crear baseId directo sin sufijos automaticos (si hay conflicto de
      // nombre, addArrangementTrack lo manejara internamente con su propia
      // logica de deduplicacion).
      addArrangementTrack({
        id: baseId,
        name: entry.name || baseId,
        instrumentCategory: entry.type || "synth",
        seedClip: false
      }, { silencioso: true });
      existingIds.add(baseId);
      created += 1;
    });

    // PODA inter-género: al cambiar de género, los tracks melódicos del blueprint
    // ANTERIOR (p.ej. chords/pad/synth_stab de house) se quedaban con clips y sonaban
    // ENCIMA del nuevo género → "suena a varios géneros a la vez / parece techno".
    // Eliminamos los tracks que son nombres de blueprint conocidos pero NO pertenecen
    // al género actual. No tocamos foundation (drums/bass), dispositivos (theremin/
    // sawblade/instrument) ni tracks con nombre custom del usuario.
    const validNow = new Set(desired.map((e) => String(e.id || "").trim().toLowerCase()));
    const KNOWN_BLUEPRINT_TRACKS = new Set([
      "pad", "chords", "synth_stab", "stab", "reese", "bass_synth", "arp", "melody",
      "keys", "brass", "guitar_lead", "guitar_rhythm", "lead", "strings", "oud_backing",
      "perc", "organ", "synth_pad",
      "segunda_voz",   // la 2ª voz del alma en la mezcla (capas-del-alma.js): se poda cuando el alma deja de cantar
      "maquina",   // la secuencia del alma electrónica sobre una banda (maquina-del-alma.js): se poda al quitar la mezcla
      "banda_del_alma",   // el acompañamiento de la banda invitada sobre un club (banda-del-alma.js): ídem
      "guitarra_metal",   // los guitarrazos de techno/hardtechno/industrial (guitarra-metal-de-los-duros.js): fuera de ellos se poda
      // "ney" faltaba: al salir de arabic el track ney sobrevivía, el sync del género
      // nuevo le asignaba OTRO instrumento (bass-electric en funkrock) y sonaba ENCIMA
      // de la banda nueva → doble capa/saturación en el cambio de género.
      "ney",
      // "winds" (madera de classical/orchestral): mismo caso que el ney — sin esto
      // sobrevive al salir del género y suena encima del siguiente.
      "winds",
      // "flute" (asiandub/étnicos): TERCERA vez el mismo patrón (ney, winds…) —
      // medido: tras asiandub→grunge la flauta seguía disparando 17 veces/15s
      // ENCIMA de las guitarras. La whitelist ahora se verifica contra TODOS los
      // ids de composer-track-blueprints (diff en la sesión 07-06: solo faltaba
      // este). Si se añade un track nuevo al blueprint, añadirlo AQUÍ también.
      "flute",
      // "texture" y "bass_mid" (CUARTA y quinta vez el mismo patrón, 2026-08-25): los
      // añadió el blueprint el 08-16 —la cama de techno/minimal/hardtechno/gabber y la
      // capa de medios del bajo— y esta lista se quedó sin ellos. Cazados con el
      // quienSono() del usuario (`texture` tocando rhodes en rock y bass-pick-kar en
      // metal: un banco de BAJO haciendo de textura en registro medio) y con el panel 🧪
      // en synthwave, cuyo blueprint es lead/pad/arp/synth_stab y aun así mostraba
      // `bass_mid×14` — un bajo de medios de la electrónica dura sonando sobre el
      // synthwave. Sin la entrada aquí, ni esta poda ni la red de SUPPRESS_FOREIGN_TRACKS
      // (schedule-note, que usa el mismo criterio) los ven.
      // `instrument` NO va aquí a propósito, aunque también salga en los blueprints: es
      // un DISPOSITIVO del núcleo (como theremin/sawblade), no una capa de género — ver
      // la nota de arriba. El guardián `npm run check:blueprinttracks` vigila el resto.
      "texture", "bass_mid",
    ]);
    const removed = [];
    for (const track of [...arrangementState.tracks]) {
      const id = String(track?.id || "").trim().toLowerCase();
      if (!id || validNow.has(id)) continue;
      if (!KNOWN_BLUEPRINT_TRACKS.has(id)) continue; // solo tracks de blueprint conocidos
      if (typeof removeArrangementTrack === "function") {
        removeArrangementTrack(track.id, { silencioso: true });
        removed.push(id);
      }
    }
    // También eliminar CLIPS huérfanos de blueprints de otros géneros (clips cuyo
    // trackId es un nombre de blueprint conocido, no pertenece al género actual y
    // ya no tiene track). Sin esto, esos clips seguían sonando ("parece techno").
    if (Array.isArray(arrangementState.clips)) {
      const before = arrangementState.clips.length;
      const survivors = arrangementState.clips.filter((c) => {
        const tid = String(c?.trackId || "").trim().toLowerCase();
        if (validNow.has(tid)) return true;
        // Lo capturado/bloqueado es material del usuario aunque su trackId sea de un
        // blueprint ajeno: la poda existe para que el género anterior no siga sonando,
        // no para borrar la canción que alguien decidió quedarse.
        if (window.ClipOwnership && !window.ClipOwnership.esClipReescribiblePorElMotor(c)
            && window.ClipOwnership.esClipDelMotor(c)) return true;
        return !KNOWN_BLUEPRINT_TRACKS.has(tid); // descartar clips de blueprint ajeno
      });
      if (survivors.length !== before) {
        // arrangementReplaceClips y NO reasignar+notify: notifyArrangementClipMutation
        // solo reconstruye el índice ESPACIAL — ClipIndex.byId es un Map aparte que
        // retenía los clips podados hasta el siguiente seed (regla de
        // [[clip-index-prune-leak]]: toda poda debe limpiar ambos índices).
        if (typeof arrangementReplaceClips === "function") {
          arrangementReplaceClips(survivors);
        } else {
          arrangementState.clips = survivors;
          if (typeof notifyArrangementClipMutation === "function") {
            notifyArrangementClipMutation({ trackId: null, rebuildSpatialIndex: true });
          }
        }
      }
    }
    if (removed.length && typeof DEBUG_AUTODJ_LOGGING !== "undefined" && DEBUG_AUTODJ_LOGGING) {
      autoDjLog(`Poda inter-género: eliminados [${removed.join(", ")}] (no pertenecen a "${genre}")`);
    }

    return created;
  }

  // Purga tracks managed por Auto DJ con sufijo numerico (lead_2, pad_3, ...)
  // si no tienen clips, instrumento meaningful y no estan en muted. Se llama
  // al cambiar genero y periodicamente.
  function pruneStaleAutoDjTracks() {
    if (!arrangementState || !Array.isArray(arrangementState.tracks)) return 0;
    const clips = Array.isArray(arrangementState.clips) ? arrangementState.clips : [];
    const tracksWithClips = new Set(clips.map((c) => String(c?.trackId || "")));
    const channels = (typeof state !== "undefined" && state.channels) || {};
    const pruned = [];

    arrangementState.tracks = arrangementState.tracks.filter((track) => {
      const id = String(track?.id || "").trim();
      if (!id) return true;
      // Solo afectamos tracks con sufijo numerico (creados por duplicacion).
      const hasNumericSuffix = /_\d+$/.test(id);
      if (!hasNumericSuffix) return true;
      // No borrar si tiene clips activos.
      if (tracksWithClips.has(id)) return true;
      // No borrar si el usuario asigno instrumento real (no default).
      const instrument = String(channels[id]?.instrument || "").trim();
      if (instrument) return true;
      pruned.push(id);
      return false;
    });

    return pruned.length;
  }

  window.ensureAutoDjArrangementComposerTracks = ensureAutoDjArrangementComposerTracks;
  window.pruneStaleAutoDjTracks = pruneStaleAutoDjTracks;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjArrangementComposerTracks cargado');
})();
