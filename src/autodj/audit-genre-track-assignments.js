/**
 * ESPEJO DE CONSOLA de la auditoría de asignaciones género × track → instrumento.
 * window.auditGenreTrackAssignments()
 * ============================================================================
 * Versión navegador del script Node scripts/validate/genre-track-assignment-audit.js.
 * Recorre cada género × cada track que su blueprint crea de verdad
 * (getAutoDjComposerTrackBlueprints) y resuelve el instrumento con la MISMA función del
 * runtime (getGenreTrackInstrument), marcando como RARA cualquier asignación que rompa:
 *
 *   - Guitarra en pista LEAD/SOLO de género ELECTRÓNICO.
 *   - Bajo en pista LEAD/MELODY/SOLO.
 *   - Percusión/batería en pista MELÓDICA.
 *   - Pad/drone/strings en pista LEAD/SOLO (se espera solista).
 *   - Género con mapa propio cuya pista solista resuelve a null (¿supresión accidental?).
 *
 * OJO: en el navegador, getGenreTrackInstrument también aplica el sorteo por canción
 * (sessionLeadBank/recipe.bassBank) si hay un género activo — esta auditoría inspecciona
 * el reparto del MOMENTO (incluido ese sorteo), no solo la tabla estática como el Node.
 *
 * Solo LEE (no suena nada, no muta estado). No corrige — reporta.
 *   auditGenreTrackAssignments()  -> matriz + lista de RAROS, devuelve objeto.
 */
(function () {
  'use strict';

  const ELECTRONIC_GENRES = (window.ELECTRONIC_FX_GENRES instanceof Set)
    ? window.ELECTRONIC_FX_GENRES
    : new Set([
      'techno', 'house', 'trance', 'goa', 'psytrance', 'minimal', 'techhouse',
      'deephouse', 'acid', 'edm', 'drumandbass', 'breakbeat', 'dubstep',
      'hardtechno', 'industrial', 'gabber', 'hardcore', 'dark', 'synthwave',
      'orbita',   // +orbita (caza 08-28): el canónico de genre-taxonomy lo lleva y este fallback decía "mismo contenido"
    ]);

  function isGuitarInstrument(instrument) {
    return /^guitar/.test(String(instrument || '').toLowerCase());
  }
  function isBassInstrument(instrument) {
    const id = String(instrument || '').toLowerCase();
    return /^(bass|upright-bass|tuba|sub|808)/.test(id)
      || /^(reese|infernalbass)$/.test(id)
      || /-bass$/.test(id);
  }
  function isPercussionInstrument(instrument) {
    const id = String(instrument || '').toLowerCase();
    return /(conga|bongo|djembe|drum|^perc$|tabla|darbuka|timpani|metal-perc|cajon)/.test(id);
  }
  function isPadDroneStringsInstrument(instrument) {
    // supersaw EXCLUIDO: es preset solista legítimo de electrónica (ver script Node).
    const id = String(instrument || '').toLowerCase();
    return /(^pad$|darkpad|^drone$|industrial-drone|^strings$|strings-ensemble)/.test(id);
  }
  function isLeadSoloTrack(trackId) {
    return /^(lead|solo|instrument|guitar_lead|melody)$/.test(String(trackId || '').toLowerCase());
  }
  function isMelodicTrack(trackId) {
    return /^(lead|solo|instrument|guitar_lead|melody|keys|brass|winds|ney)$/.test(String(trackId || '').toLowerCase());
  }
  function isLeadMelodySoloTrack(trackId) {
    return /^(lead|solo|instrument|melody|guitar_lead)$/.test(String(trackId || '').toLowerCase());
  }

  function reasonsFor(genre, trackId, instrument, hasMap) {
    const reasons = [];
    if (ELECTRONIC_GENRES.has(genre) && isLeadSoloTrack(trackId) && isGuitarInstrument(instrument)) {
      reasons.push(`guitarra "${instrument}" en pista solista de género electrónico`);
    }
    if (isLeadMelodySoloTrack(trackId) && isBassInstrument(instrument)) {
      reasons.push(`bajo "${instrument}" en pista lead/melody/solo`);
    }
    if (isMelodicTrack(trackId) && isPercussionInstrument(instrument)) {
      reasons.push(`percusión "${instrument}" en pista melódica`);
    }
    if (isLeadSoloTrack(trackId) && isPadDroneStringsInstrument(instrument)) {
      reasons.push(`pad/drone/strings "${instrument}" en pista solista (se espera solista)`);
    }
    if (/^(lead|melody|solo|instrument)$/.test(String(trackId).toLowerCase())
      && (instrument === null || instrument === undefined || instrument === 'none')
      && hasMap && genre !== 'ingravidez') {
      reasons.push(`género con mapa propio pero pista solista "${trackId}" resuelve a null (¿supresión accidental?)`);
    }
    return reasons;
  }

  function auditGenreTrackAssignments() {
    const getInstrument = window.getGenreTrackInstrument;
    const getBlueprints = window.getAutoDjComposerTrackBlueprints;
    const allGenres = (window.AUTO_COMPOSER_ALL_GENRES || []).filter((g) => g && g !== 'mixed');
    if (typeof getInstrument !== 'function' || typeof getBlueprints !== 'function' || !allGenres.length) {
      console.warn('[auditGenreTrackAssignments] dependencias aún no cargadas (mapa/blueprints/genres).');
      return null;
    }
    const hasMapSet = new Set(Object.keys(window.GENRE_TRACK_INSTRUMENTS || {}).map((k) => k.toLowerCase()));

    const rows = [];
    const weird = [];
    allGenres.forEach((genre) => {
      let tracks = [];
      try { tracks = getBlueprints(genre) || []; } catch (e) { tracks = []; }
      tracks.forEach((track) => {
        const trackId = track && track.id;
        if (!trackId) return;
        let instrument;
        try { instrument = getInstrument(genre, trackId); } catch (e) { instrument = `(error: ${e.message})`; }
        const reasons = reasonsFor(genre, trackId, instrument, hasMapSet.has(genre));
        const row = {
          genre,
          track: trackId,
          instrument: instrument === null ? 'null' : (instrument === undefined ? '(fallback)' : instrument),
          reasons,
        };
        rows.push(row);
        if (reasons.length) weird.push(row);
      });
    });

    console.log('%c[auditGenreTrackAssignments] género × track → instrumento', 'font-weight:bold;font-size:13px');
    if (!weird.length) {
      console.log(`%c✓ ${rows.length} asignaciones, 0 RARAS.`, 'color:#27ae60');
    } else {
      console.log(`%c⚠ ${weird.length} de ${rows.length} asignaciones RARAS:`, 'color:#d68910;font-weight:bold');
      console.table(weird.map((r) => ({ genero: r.genre, track: r.track, instrumento: r.instrument, motivo: r.reasons.join('; ') })));
    }
    return { total: rows.length, weird: weird.length, rows: weird };
  }

  window.auditGenreTrackAssignments = auditGenreTrackAssignments;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[auditGenreTrackAssignments] cargado — ejecuta auditGenreTrackAssignments() en consola');
  }
})();
