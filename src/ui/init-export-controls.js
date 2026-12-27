/**
 * AUTO-MIGRATED: initExportControls (Fase 3)
 */
(function() {
  'use strict';

  function initExportControls() {
    const exportMasterBtn = document.getElementById("exportMasterBtn");
    const exportStemsBtn2 = document.getElementById("exportStemsBtn");
    const exportMidiBtn = document.getElementById("exportMidiBtn");
    const exportFormat = document.getElementById("exportFormat");
    const exportBars = document.getElementById("exportBars");
    const exportSampleRate = document.getElementById("exportSampleRate");
    const exportNormalize = document.getElementById("exportNormalize");
    const exportDither = document.getElementById("exportDither");
  
    if (exportMasterBtn) {
      exportMasterBtn.addEventListener("click", async () => {
        // Verificar si hay exportación en progreso
        const isExporting = typeof ProExporter !== "undefined" && ProExporter.isExporting;
        if (isExporting) {
          devLog("Export"," Already exporting...");
          return;
        }
  
        const formatValue = exportFormat?.value || "wav16";
        const bars = Number(exportBars?.value) || 8;
        const sampleRate = Number(exportSampleRate?.value) || 48000;
        const normalize = exportNormalize?.checked !== false;
        const dither = exportDither?.checked !== false;
  
        exportMasterBtn.disabled = true;
        exportMasterBtn.textContent = tUi("exporting");
  
        try {
          // Usar exportProjectUnified si está disponible (compatibility-bridge.js)
          if (typeof exportProjectUnified === "function") {
            const format = formatValue.startsWith("mp3") ? "mp3" : "wav";
            const bitDepth = formatValue === "wav24" ? 24 : 16;
            const bitrate = formatValue.startsWith("mp3") ? parseInt(formatValue.split("-")[1], 10) || 320 : undefined;
            await exportProjectUnified({ format, bars, bitDepth, sampleRate, normalize, dither, bitrate });
          } else if (typeof ProExporter !== "undefined") {
            // Fallback a ProExporter
            if (formatValue.startsWith("mp3")) {
              const bitrate = parseInt(formatValue.split("-")[1], 10) || 320;
              await ProExporter.exportMp3({ bars, bitrate, sampleRate });
            } else {
              const bitDepth = formatValue === "wav24" ? 24 : 16;
              await ProExporter.exportWav({ bars, bitDepth, sampleRate, normalize, dither });
            }
          } else {
            console.error("[Export] No hay sistema de exportación disponible");
          }
        } finally {
          exportMasterBtn.disabled = false;
          exportMasterBtn.textContent = tUi("exportMaster");
        }
      });
    }
  
    if (exportStemsBtn2) {
      exportStemsBtn2.addEventListener("click", async () => {
        if (!window.StemsExport || typeof window.StemsExport.exportStems !== "function") {
          devLog("Export", " StemsExport no disponible");
          return;
        }
        if (window.StemsExport.isExporting()) return;
        const bars = Number(exportBars?.value) || 8;
        exportStemsBtn2.disabled = true;
        const previousLabel = exportStemsBtn2.textContent;
        exportStemsBtn2.textContent = tUi ? tUi("exporting") : "Grabando…";
        try {
          await window.StemsExport.exportStems({ bars });
        } finally {
          exportStemsBtn2.disabled = false;
          exportStemsBtn2.textContent = previousLabel;
        }
      });
    }

    // EXPORTACIÓN OFFLINE (src/export/offline-song-export.js): renderiza el motor completo
    // sobre un OfflineAudioContext en vez de grabar en tiempo real. Más rápido que la
    // reproducción y, sobre todo, con los stems alineados por construcción (una sola pasada
    // multicanal). Botón aparte y no sustitución de "Exportar Stems": aquella graba lo que
    // suena AHORA con los mandos donde estén, y eso sigue teniendo su uso en directo.
    const exportOfflineBtn = document.getElementById("exportOfflineBtn");
    const exportStatus = document.getElementById("exportStatus");
    if (exportOfflineBtn) {
      exportOfflineBtn.addEventListener("click", async () => {
        if (typeof window.exportarCancionOffline !== "function") {
          if (exportStatus) exportStatus.textContent = "La exportación offline no está disponible en esta build.";
          return;
        }
        // El render reconstruye el grafo de audio: con el transporte en marcha, ni funciona
        // ni sería seguro. Se dice con palabras, no se falla en silencio.
        if (window.state && window.state.playing) {
          if (exportStatus) exportStatus.textContent = "Para la reproducción antes de exportar en modo rápido.";
          return;
        }
        // Los compases del panel se traducen a segundos con el tempo actual (4 tiempos por
        // compás): el exportador razona en tiempo, el usuario en compases.
        const compases = Number(exportBars?.value) || 8;
        const bpm = Number(window.state?.bpm) || 120;
        const segundos = Math.max(5, Math.round(compases * 4 * (60 / bpm)));

        exportOfflineBtn.disabled = true;
        const etiquetaPrevia = exportOfflineBtn.textContent;
        exportOfflineBtn.textContent = "Renderizando…";
        try {
          const informe = await window.exportarCancionOffline({
            segundos,
            stems: true,
            sampleRate: Number(exportSampleRate?.value) || undefined,
            onStatus: (texto) => { if (exportStatus) exportStatus.textContent = texto; },
          });
          if (informe && informe.error) {
            if (exportStatus) exportStatus.textContent = "No se pudo exportar: " + informe.error;
          } else if (informe && exportStatus) {
            const mudos = (informe.archivos || []).filter((a) => a.mudo).map((a) => a.clave);
            // Offline no siempre gana: en géneros densos (metal, hardtechno) el render puede
            // ir MÁS LENTO que la reproducción. Decir "0,4× más rápido" sería engañoso.
            const v = Number(informe.velocidadVsTiempoReal) || 0;
            const ritmo = v >= 1
              ? `${v.toFixed(1)}× más rápido que en directo`
              : `${(1 / Math.max(v, 0.01)).toFixed(1)}× más lento que en directo (género denso)`;
            exportStatus.textContent = `Listo: ${informe.archivos.length} archivos de ${informe.segundos}s (${ritmo}).`
              + (mudos.length ? ` Ojo: ${mudos.join(" y ")} sin señal.` : "")
              // El grafo de audio se reconstruye solo al acabar; solo hay que recargar si eso falló.
              + (informe.directoRecuperado ? "" : " RECARGA LA PÁGINA para volver a tocar.");
          }
        } catch (e) {
          if (exportStatus) exportStatus.textContent = "Error exportando: " + (e && e.message ? e.message : e);
        } finally {
          exportOfflineBtn.disabled = false;
          exportOfflineBtn.textContent = etiquetaPrevia;
        }
      });
    }

    if (exportMidiBtn) {
      exportMidiBtn.addEventListener("click", () => {
        if (window.MidiExport && typeof window.MidiExport.exportArrangementMidi === "function") {
          window.MidiExport.exportArrangementMidi();
        } else {
          devLog("Export", " MidiExport no disponible");
        }
      });
    }
  }

  window.initExportControls = initExportControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initExportControls cargado');
})();
