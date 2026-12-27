/**
 * AUTO-MIGRATED: startWebcamTracking (Fase 3)
 */
(function() {
  'use strict';

  function startWebcamTracking() {
    if (!thereminState.webcamActive || !thereminState.videoElement) return;
  
    // En móvil priorizamos estabilidad térmica/CPU sobre precisión máxima.
    const trackingCanvas = document.createElement("canvas");
    trackingCanvas.width = IS_MOBILE_DEVICE ? 240 : 320;
    trackingCanvas.height = IS_MOBILE_DEVICE ? 180 : 240;
    const trackCtx = trackingCanvas.getContext("2d", { willReadFrequently: true });
  
    // Inicializar historial
    webcamTrackingState.historyX = [];
    webcamTrackingState.historyY = [];
    webcamTrackingState.lostFrames = 0;
    webcamTrackingState.processEveryNFrames = IS_MOBILE_DEVICE ? 3 : 2;
    webcamTrackingState.scanStep = IS_MOBILE_DEVICE ? 3 : 2;
    webcamTrackingState.frameCounter = 0;
    refreshWebcamPerfModeLabel();
  
    // Capturar frame de fondo después de 1.5 segundos
    setTimeout(() => {
      if (thereminState.webcamActive) {
        trackCtx.drawImage(thereminState.videoElement, 0, 0, trackingCanvas.width, trackingCanvas.height);
        webcamTrackingState.backgroundFrame = trackCtx.getImageData(0, 0, trackingCanvas.width, trackingCanvas.height);
      }
    }, 1500);
  
    function detectHand() {
      if (!thereminState.webcamActive || document.hidden) {
        webcamTrackingState.rafId = null;
        return;
      }
      const thereminOutOfView = isWorkspacePanelOutOfView("theremin");
      const backgroundTracking = thereminOutOfView && !state.autoComposerThereminEnabled;
      const processEveryNFrames = backgroundTracking
        ? Math.max(6, Number(webcamTrackingState.processEveryNFrames) || 2)
        : Math.max(1, Number(webcamTrackingState.processEveryNFrames) || 2);
      const adaptiveScanStep = backgroundTracking
        ? Math.max(3, Number(webcamTrackingState.scanStep) || 2)
        : Math.max(1, Number(webcamTrackingState.scanStep) || 2);
      webcamTrackingState.frameCounter += 1;
      if (webcamTrackingState.frameCounter % processEveryNFrames !== 0) {
        webcamTrackingState.rafId = requestAnimationFrame(detectHand);
        return;
      }
  
      trackCtx.drawImage(thereminState.videoElement, 0, 0, trackingCanvas.width, trackingCanvas.height);
      const imageData = trackCtx.getImageData(0, 0, trackingCanvas.width, trackingCanvas.height);
      const data = imageData.data;
  
      const width = trackingCanvas.width;
      const height = trackingCanvas.height;
      const sensitivity = webcamTrackingState.sensitivity;
      const scanStep = Math.max(1, Math.min(4, Math.round(adaptiveScanStep)));
  
      // PERF: acumular el centroide ponderado directamente durante el escaneo en
      // vez de hacer push de un objeto {x,y,weight} por píxel detectado (cientos/
      // miles de allocations por frame en un loop rAF continuo → presión de GC).
      let detectionCount = 0;
      let weightedX = 0;
      let weightedY = 0;
      let totalWeight = 0;
  
      // Escaneo adaptativo (1..4 px) según estabilidad de detección.
      for (let y = 0; y < height; y += scanStep) {
        for (let x = 0; x < width; x += scanStep) {
          const i = (y * width + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
  
          let isTarget = false;
          let weight = 1; // Peso del punto
  
          switch (webcamTrackingState.mode) {
            case "brightness":
              const brightness = r + g + b;
              const brightnessThreshold = 765 - (sensitivity * 4); // 765 = 255*3
              if (brightness > brightnessThreshold) {
                isTarget = true;
                weight = brightness / 765; // Mayor peso a puntos más brillantes
              }
              break;
  
            case "skin":
              // Modelo de detección de piel mejorado y más inclusivo
              // Modelo RGB relajado para todos los tonos de piel
              const rgbSkin = r > 60 && g > 30 && b > 15 &&
                             r > g - 20 && r > b &&
                             Math.max(r, g, b) - Math.min(r, g, b) > 10;
  
              // Modelo YCbCr (más robusto a iluminación) - rangos expandidos
              const y_val = 0.299 * r + 0.587 * g + 0.114 * b;
              const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
              const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
              const ycbcrSkin = cr > 125 && cr < 185 && cb > 70 && cb < 135;
  
              // Modelo HSV simplificado - rangos expandidos para más tonos
              const maxC = Math.max(r, g, b);
              const minC = Math.min(r, g, b);
              const delta = maxC - minC;
              let h = 0;
              if (delta > 0) {
                if (maxC === r) h = 60 * (((g - b) / delta) % 6);
                else if (maxC === g) h = 60 * (((b - r) / delta) + 2);
                else h = 60 * (((r - g) / delta) + 4);
              }
              if (h < 0) h += 360;
              const s = maxC === 0 ? 0 : delta / maxC;
              const v = maxC / 255;
              // Rango expandido: incluye más tonos rojizos y marrones
              const hsvSkin = ((h >= 0 && h <= 60) || h >= 340) && s >= 0.1 && s <= 0.75 && v > 0.15;
  
              // Combinar modelos con sensibilidad ajustable - más permisivo
              const skinScore = (rgbSkin ? 1 : 0) + (ycbcrSkin ? 1 : 0) + (hsvSkin ? 1 : 0);
              const requiredScore = sensitivity < 40 ? 3 : (sensitivity < 65 ? 2 : 1);
  
              if (skinScore >= requiredScore) {
                isTarget = true;
                weight = (skinScore / 3) * (v * 0.5 + 0.5); // Peso por brillo también
              }
              break;
  
            case "color":
              const targetR = webcamTrackingState.targetColor.r;
              const targetG = webcamTrackingState.targetColor.g;
              const targetB = webcamTrackingState.targetColor.b;
              const dr = r - targetR;
              const dg = g - targetG;
              const db = b - targetB;
              const colorDistSq = (dr * dr) + (dg * dg) + (db * db);
              const colorThreshold = 150 - sensitivity; // Mayor sensibilidad = menor umbral
              const colorThresholdSq = colorThreshold * colorThreshold;
              if (colorDistSq < colorThresholdSq) {
                isTarget = true;
                weight = 1 - (Math.sqrt(colorDistSq) / colorThreshold);
              }
              break;
  
            case "motion":
              if (webcamTrackingState.backgroundFrame) {
                const bgData = webcamTrackingState.backgroundFrame.data;
                const bgR = bgData[i];
                const bgG = bgData[i + 1];
                const bgB = bgData[i + 2];
                const motionDist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
                const motionThreshold = 200 - sensitivity * 1.5;
                if (motionDist > motionThreshold) {
                  isTarget = true;
                  weight = Math.min(1, motionDist / 300);
                }
              }
              break;
          }
  
          if (isTarget) {
            detectionCount += 1;
            weightedX += x * weight;
            weightedY += y * weight;
            totalWeight += weight;
          }
        }
      }
  
      const areaScale = (2 / scanStep) * (2 / scanStep);
      const minArea = webcamTrackingState.minDetectionArea * areaScale;
      const maxArea = webcamTrackingState.maxDetectionArea * areaScale;
  
      // Filtrar por área de detección
      const validDetection = detectionCount >= minArea && detectionCount <= maxArea;
  
      // Auto-ajuste de coste de tracking según calidad de detección.
      if (validDetection) {
        const denseDetection = detectionCount > minArea * 4;
        const weakDetection = detectionCount < minArea * 1.4;
        if (denseDetection) {
          webcamTrackingState.scanStep = Math.max(1, scanStep - 1);
          webcamTrackingState.processEveryNFrames = Math.max(1, webcamTrackingState.processEveryNFrames - 1);
        } else if (weakDetection) {
          webcamTrackingState.scanStep = Math.min(4, scanStep + 1);
          webcamTrackingState.processEveryNFrames = Math.min(3, webcamTrackingState.processEveryNFrames + 1);
        }
      } else if (webcamTrackingState.lostFrames > 6) {
        webcamTrackingState.scanStep = 4;
        webcamTrackingState.processEveryNFrames = 3;
      } else if (webcamTrackingState.lostFrames > 2) {
        webcamTrackingState.scanStep = Math.max(scanStep, 3);
        webcamTrackingState.processEveryNFrames = Math.max(webcamTrackingState.processEveryNFrames, 2);
      }
      refreshWebcamPerfModeLabel();
  
      if (validDetection) {
        webcamTrackingState.handDetected = true;
        webcamTrackingState.lostFrames = 0;
  
        // Centroide ponderado ya acumulado durante el escaneo (sin array intermedio).
        const safeWeight = totalWeight || 1;
        const safeWidth = width || 1;
        const safeHeight = height || 1;
        const rawX = 1 - (weightedX / safeWeight) / safeWidth; // Invertir X para efecto espejo
        const rawY = (weightedY / safeWeight) / safeHeight;
  
        // Añadir al historial para suavizado
        webcamTrackingState.historyX.push(rawX);
        webcamTrackingState.historyY.push(rawY);
  
        // Mantener tamaño del historial
        while (webcamTrackingState.historyX.length > webcamTrackingState.historySize) {
          webcamTrackingState.historyX.shift();
          webcamTrackingState.historyY.shift();
        }
  
        // Calcular media móvil ponderada (más peso a valores recientes)
        let avgX = 0, avgY = 0, weightSum = 0;
        for (let i = 0; i < webcamTrackingState.historyX.length; i++) {
          const w = (i + 1); // Peso creciente
          avgX += webcamTrackingState.historyX[i] * w;
          avgY += webcamTrackingState.historyY[i] * w;
          weightSum += w;
        }
        avgX /= weightSum;
        avgY /= weightSum;
  
        // Aplicar suavizado exponencial adicional
        const smoothing = webcamTrackingState.smoothingFactor;
        let smoothedX = webcamTrackingState.lastX * (1 - smoothing) + avgX * smoothing;
        let smoothedY = webcamTrackingState.lastY * (1 - smoothing) + avgY * smoothing;
  
        // Calcular velocidad para predicción
        webcamTrackingState.velocityX = smoothedX - webcamTrackingState.lastX;
        webcamTrackingState.velocityY = smoothedY - webcamTrackingState.lastY;
  
        // Aplicar zona muerta solo si la velocidad es muy baja
        const speedSq = (webcamTrackingState.velocityX ** 2) + (webcamTrackingState.velocityY ** 2);
        const deadZoneSq = webcamTrackingState.deadZone * webcamTrackingState.deadZone;
        if (speedSq < deadZoneSq) {
          smoothedX = webcamTrackingState.lastX;
          smoothedY = webcamTrackingState.lastY;
        }
  
        // Limitar a rango válido
        smoothedX = Math.max(0, Math.min(1, smoothedX));
        smoothedY = Math.max(0, Math.min(1, smoothedY));
  
        webcamTrackingState.lastX = smoothedX;
        webcamTrackingState.lastY = smoothedY;
        webcamTrackingState.lastDetectionStrength = detectionCount;
  
        if (thereminState.active) {
          updateThereminFromPosition(smoothedX, smoothedY);
        }
  
        // Dibujar en el canvas del theremin
        if (!backgroundTracking) {
          const thereminCanvas = document.getElementById("thereminCanvas");
          drawThereminCanvasWithWebcam(
            thereminCanvas,
            trackingCanvas,
            smoothedX * thereminCanvas.width,
            smoothedY * thereminCanvas.height,
            detectionCount
          );
        }
      } else {
        webcamTrackingState.lostFrames++;
  
        // Mantener última posición por unos frames (histéresis)
        if (webcamTrackingState.lostFrames < 10) {
          // Predicción basada en velocidad
          const predictedX = webcamTrackingState.lastX + webcamTrackingState.velocityX * 0.5;
          const predictedY = webcamTrackingState.lastY + webcamTrackingState.velocityY * 0.5;
  
          webcamTrackingState.lastX = Math.max(0, Math.min(1, predictedX));
          webcamTrackingState.lastY = Math.max(0, Math.min(1, predictedY));
  
          // Reducir velocidad gradualmente
          webcamTrackingState.velocityX *= 0.8;
          webcamTrackingState.velocityY *= 0.8;
  
          if (!backgroundTracking) {
            const thereminCanvas = document.getElementById("thereminCanvas");
            drawThereminCanvasWithWebcam(
              thereminCanvas,
              trackingCanvas,
              webcamTrackingState.lastX * thereminCanvas.width,
              webcamTrackingState.lastY * thereminCanvas.height,
              webcamTrackingState.lastDetectionStrength * (1 - webcamTrackingState.lostFrames / 10)
            );
          }
        } else {
          webcamTrackingState.handDetected = false;
          // Fade out gradual cuando no se detecta nada
          if (thereminState.gainNode && thereminState.active && audioCtx) {
            thereminState.gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.15);
          }
          drawThereminCanvasWithWebcam(
            document.getElementById("thereminCanvas"),
            trackingCanvas,
            -100, -100, 0
          );
        }
      }
  
      webcamTrackingState.rafId = requestAnimationFrame(detectHand);
    }
  
    webcamTrackingState.rafId = requestAnimationFrame(detectHand);
  }

  window.startWebcamTracking = startWebcamTracking;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] startWebcamTracking cargado');
})();
