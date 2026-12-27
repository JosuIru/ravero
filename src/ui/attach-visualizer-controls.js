/**
 * AUTO-MIGRATED: attachVisualizerControls (Fase 3)
 */
(function() {
  'use strict';

  function attachVisualizerControls() {
    // Los controles del visualizador viven en el estudio y aquí se enganchan a pelo
    // (document.getElementById(...).addEventListener, sin comprobar), así que sin ese
    // markup la primera línea lanza y se queda a medias todo lo que venga detrás. En el
    // camino de la radio no se construye (ver "estudio bajo demanda" en build-web-bundle).
    if (!document.getElementById('vizWaveform')) return;
    initVisualizer();

    const modeButtons = ["vizWaveform", "vizSpectrum", "vizBars", "vizCircle"];
    const modes = ["waveform", "spectrum", "bars", "circle"];
  
    modeButtons.forEach((btnId, index) => {
      document.getElementById(btnId).addEventListener("click", () => {
        visualizerState.mode = modes[index];
        modeButtons.forEach((id) => document.getElementById(id).classList.remove("active"));
        document.getElementById(btnId).classList.add("active");
        ["vizPresetCinematic", "vizPresetClub", "vizPresetPsy"].forEach((id) => {
          document.getElementById(id)?.classList.remove("active");
        });
      });
    });
  
    // Segunda pantalla del motor (monitor.html): quién compone, qué suena y qué octava ocupa cada
    // pista. Ventana aparte, para arrastrarla al otro monitor (una pestaña oculta congela su dibujo).
    document.getElementById("vizMonitorMotor")?.addEventListener("click", () => {
      if (window.Bitacora?.abrirMonitor) window.Bitacora.abrirMonitor();
      else window.open('monitor.html', 'ravero-monitor', 'popup,width=1600,height=900');
    });

    document.getElementById("vizSmoothing").addEventListener("input", (e) => {
      visualizerState.smoothing = Number(e.target.value);
      if (visualizerState.analyser) {
        visualizerState.analyser.smoothingTimeConstant = visualizerState.smoothing;
      }
    });
  
    document.getElementById("vizColor").addEventListener("input", (e) => {
      visualizerState.color = e.target.value;
    });
  
    document.getElementById("vizFxStyle").addEventListener("change", (e) => {
      visualizerState.fxStyle = e.target.value;
    });
  
    document.getElementById("vizQuality").addEventListener("change", (e) => {
      applyVisualizerQuality(e.target.value);
    });
  
    document.getElementById("vizGlow").addEventListener("input", (e) => {
      visualizerState.glow = Number(e.target.value);
    });
  
    document.getElementById("vizTrails").addEventListener("input", (e) => {
      visualizerState.trails = Number(e.target.value);
    });
  
    document.getElementById("vizParticles").addEventListener("input", (e) => {
      visualizerState.particleCount = Number(e.target.value);
    });
  
    document.getElementById("vizBgMix").addEventListener("input", (e) => {
      visualizerState.bgMix = Number(e.target.value);
      refreshVisualizerEmbedLayerOpacity();
    });
  
    document.getElementById("vizMediaFit").addEventListener("change", (e) => {
      visualizerState.mediaFit = e.target.value;
    });
    const mediaZoomRange = document.getElementById("vizMediaZoomRange");
    if (mediaZoomRange) {
      mediaZoomRange.addEventListener("input", (e) => setVisualizerMediaZoom(e.target.value));
      setVisualizerMediaZoom(visualizerState.mediaZoom);
    }
    const mediaPanXRange = document.getElementById("vizMediaPanXRange");
    if (mediaPanXRange) {
      mediaPanXRange.addEventListener("input", (e) => setVisualizerMediaPanX(e.target.value));
      setVisualizerMediaPanX(visualizerState.mediaPanX);
    }
    const mediaPanYRange = document.getElementById("vizMediaPanYRange");
    if (mediaPanYRange) {
      mediaPanYRange.addEventListener("input", (e) => setVisualizerMediaPanY(e.target.value));
      setVisualizerMediaPanY(visualizerState.mediaPanY);
    }
    const videoSpeedRange = document.getElementById("vizVideoSpeedRange");
    if (videoSpeedRange) {
      videoSpeedRange.addEventListener("input", (e) => setVisualizerVideoSpeed(e.target.value));
      setVisualizerVideoSpeed(visualizerState.videoSpeed);
    }
    const videoTrimStartRange = document.getElementById("vizVideoTrimStartRange");
    if (videoTrimStartRange) {
      videoTrimStartRange.addEventListener("input", (e) => setVisualizerVideoTrimStart(e.target.value));
      setVisualizerVideoTrimStart(visualizerState.videoTrimStart);
    }
    const videoTrimEndRange = document.getElementById("vizVideoTrimEndRange");
    if (videoTrimEndRange) {
      videoTrimEndRange.addEventListener("input", (e) => setVisualizerVideoTrimEnd(e.target.value));
      setVisualizerVideoTrimEnd(visualizerState.videoTrimEnd);
    }
  
    document.getElementById("vizImageInput").addEventListener("change", (e) => {
      const archivos = Array.from(e.target.files || []);
      if (!archivos.length) return;
      // Varias imágenes → ImagenesVivas (caleidoscopio/deriva, encadenadas por compases); una sola
      // también pasa por ahí para que se mueva. Sin el módulo, la carga clásica.
      if (window.ImagenesVivas) window.ImagenesVivas.cargarArchivos(archivos);
      else setVisualizerImageFile(archivos[0]);
      const videoInput = document.getElementById("vizVideoInput");
      if (videoInput) videoInput.value = "";
    });
    const modoImagenViva = document.getElementById("vizImagenViva");
    if (modoImagenViva && window.ImagenesVivas) {
      modoImagenViva.addEventListener("change", (e) => window.ImagenesVivas.fijarModo(e.target.value));
      window.ImagenesVivas.fijarModo(modoImagenViva.value);
    }
    const gajosImagenViva = document.getElementById("vizImagenGajos");
    if (gajosImagenViva && window.ImagenesVivas) {
      gajosImagenViva.addEventListener("change", (e) => window.ImagenesVivas.fijarGajos(e.target.value));
      window.ImagenesVivas.fijarGajos(gajosImagenViva.value);
    }
  
    document.getElementById("vizVideoInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) {
        setVisualizerVideoFile(file);
        const imageInput = document.getElementById("vizImageInput");
        if (imageInput) imageInput.value = "";
      }
    });
  
    document.getElementById("vizClearMedia").addEventListener("click", () => {
      clearVisualizerMedia();
      if (window.ImagenesVivas) window.ImagenesVivas.liberar();
      const imageInput = document.getElementById("vizImageInput");
      const videoInput = document.getElementById("vizVideoInput");
      if (imageInput) imageInput.value = "";
      if (videoInput) videoInput.value = "";
    });
  
    document.getElementById("vizApplyEmbed").addEventListener("click", () => {
      const input = document.getElementById("vizEmbedUrl");
      if (!input) return;
      const ok = applyVisualizerEmbedUrl(input.value);
      if (!ok) {
        (window.showToast ? window.showToast("URL no valida para embed. Usa un enlace de YouTube o URL HTTPS embebible.", { severity: "warning" }) : window.alert("URL no valida para embed. Usa un enlace de YouTube o URL HTTPS embebible."));
      }
    });
  
    document.getElementById("vizEmbedUrl").addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      document.getElementById("vizApplyEmbed").click();
    });
  
    document.getElementById("vizClearEmbed").addEventListener("click", () => {
      clearVisualizerEmbedUrl();
      const input = document.getElementById("vizEmbedUrl");
      if (input) input.value = "";
    });
  
    document.getElementById("vizOpenEmbedBtn").addEventListener("click", () => {
      if (!visualizerState.embedUrl) {
        (window.showToast ? window.showToast("No hay embed activo.", { severity: "warning" }) : window.alert("No hay embed activo."));
        return;
      }
      window.open(visualizerState.embedUrl, "_blank", "noopener,noreferrer");
    });
  
    document.getElementById("vizPresetCinematic").addEventListener("click", () => applyVisualizerPreset("cinematic"));
    document.getElementById("vizPresetClub").addEventListener("click", () => applyVisualizerPreset("club"));
    document.getElementById("vizPresetPsy").addEventListener("click", () => applyVisualizerPreset("psy"));
  }

  window.attachVisualizerControls = attachVisualizerControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachVisualizerControls cargado');
})();
