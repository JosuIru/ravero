/**
 * Freeze/unfreeze de pistas (Fase 3 — desmontaje de app.js).
 *
 * Helpers de PERSISTENCIA/UI (no audio): marcan los clips de una pista como "frozen"
 * (efecto visual + metadata en state.frozenTracks), sin render. Sus dependencias son
 * solo globals de runtime ya presentes en window (arrangementState, showToast,
 * updateArrangementUI) y state, así que es seguro cargar este archivo antes de app.js.
 *
 * NOTA: bounceTrack / bounceAllToStem (export de audio real) NO se movieron: dependen de
 * renderClipToOfflineContext, audioBufferToWav, downloadBlob y TRACKS, definidos como
 * símbolos top-level de app.js sin exponer a window.
 */
(function() {
  'use strict';

  window.freezeTrack = function(trackId) {
    // FREEZE (marcado, sin render desperdiciado): la versión anterior renderizaba la pista
    // entera en un OfflineAudioContext y guardaba el AudioBuffer en state.frozenTracks, pero
    // ese buffer NUNCA se reproducía (el path de audio no consulta frozen) → gastaba CPU/
    // tiempo (un tirón en móvil con pistas largas) para tirar el resultado. Hasta que el
    // freeze reproduzca el buffer de verdad (reproducción sincronizada con el transporte +
    // saltarse el procesamiento en vivo de la pista — pendiente, requiere validación
    // auditiva), marcamos los clips como frozen (efecto visual) sin el render inútil.
    try {
      const trackClips = (arrangementState?.clips || []).filter(clip => clip.trackId === trackId);

      if (trackClips.length === 0) {
        showToast(`Pista ${trackId} no tiene clips para congelar`, { severity: "warning" });
        return;
      }

      // Metadata del freeze (sin buffer: el render real se hará cuando el freeze sea audible).
      if (!state.frozenTracks) state.frozenTracks = {};
      state.frozenTracks[trackId] = {
        buffer: null,
        frozenAt: Date.now(),
        originalClipCount: trackClips.length
      };

      trackClips.forEach(clip => {
        clip.frozen = true;
      });

      if (typeof updateArrangementUI === 'function') updateArrangementUI(true);

      showToast(`Pista ${trackId} congelada (${trackClips.length} clips)`, { severity: "success" });
      console.log(`[Freeze] Track ${trackId} marcado frozen: ${trackClips.length} clips (sin render)`);
    } catch (error) {
      console.error("[Freeze] Error:", error);
      showToast(`Error al congelar pista: ${error.message}`, { severity: "error" });
    }
  };

  /**
   * Descongela una pista, volviendo al procesamiento en tiempo real.
   * @param {string} trackId - ID de la pista a descongelar
   */
  window.unfreezeTrack = function(trackId) {
    if (state.frozenTracks && state.frozenTracks[trackId]) {
      delete state.frozenTracks[trackId];

      // Desmarcar clips como frozen
      const trackClips = (arrangementState?.clips || []).filter(clip => clip.trackId === trackId);
      trackClips.forEach(clip => {
        clip.frozen = false;
      });

      if (typeof updateArrangementUI === 'function') updateArrangementUI(true);
      showToast(`Pista ${trackId} descongelada`, { severity: "success" });
    }
  };

  window.freezeAllTracks = async function() {
    const tracks = arrangementState?.tracks || [];
    if (tracks.length === 0) {
      showToast("No hay pistas para congelar", { severity: "warning" });
      return;
    }

    showToast(`Congelando ${tracks.length} pistas...`, { severity: "info" });

    for (const track of tracks) {
      await window.freezeTrack(track.id);
    }

    showToast("Todas las pistas congeladas", { severity: "success" });
  };
})();
