/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║              NEON GRID MIXER - Automation Bezier Curves                   ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de curvas de automation con interpolación Bezier cúbica.        ║
 * ║  - Handles arrastrables (handleIn/handleOut)                             ║
 * ║  - Presets de curvas (linear, easeIn, easeOut, exponential, etc.)        ║
 * ║  - Renderizado de curvas suaves                                          ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
(function() {
  'use strict';

  // ============================================
  // PRESETS DE CURVAS
  // ============================================

  const CURVE_PRESETS = {
    linear: {
      label: 'Linear',
      handleIn: { x: -0.33, y: 0 },
      handleOut: { x: 0.33, y: 0 }
    },
    easeIn: {
      label: 'Ease In',
      handleIn: { x: -0.42, y: 0 },
      handleOut: { x: 0.58, y: 1 }
    },
    easeOut: {
      label: 'Ease Out',
      handleIn: { x: -0.42, y: 1 },
      handleOut: { x: 0.58, y: 0 }
    },
    easeInOut: {
      label: 'Ease In/Out',
      handleIn: { x: -0.42, y: 0 },
      handleOut: { x: 0.42, y: 0 }
    },
    exponential: {
      label: 'Exponential',
      handleIn: { x: -0.1, y: 0 },
      handleOut: { x: 0.9, y: 1 }
    },
    logarithmic: {
      label: 'Logarithmic',
      handleIn: { x: -0.9, y: 1 },
      handleOut: { x: 0.1, y: 0 }
    },
    sCurve: {
      label: 'S-Curve',
      handleIn: { x: -0.25, y: 0.1 },
      handleOut: { x: 0.25, y: -0.1 }
    },
    step: {
      label: 'Step',
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      isStep: true
    },
    punch: {
      label: 'Punch',
      handleIn: { x: -0.2, y: 0.8 },
      handleOut: { x: 0.6, y: 0.2 }
    },
    smooth: {
      label: 'Smooth',
      handleIn: { x: -0.4, y: 0.2 },
      handleOut: { x: 0.4, y: -0.2 }
    }
  };

  // ============================================
  // AUTOMATION POINT CON BEZIER
  // ============================================

  /**
   * Crea un punto de automation con handles bezier
   * @param {number} step - Posición en steps
   * @param {number} value - Valor normalizado (0-1)
   * @param {string} curvePreset - Preset de curva a usar
   * @returns {Object} Punto de automation
   */
  function createAutomationPoint(step, value, curvePreset = 'linear') {
    const preset = CURVE_PRESETS[curvePreset] || CURVE_PRESETS.linear;

    return {
      step,
      value,
      curveType: curvePreset,
      // Handle de entrada (relativo al punto)
      handleIn: {
        x: preset.handleIn.x,
        y: preset.handleIn.y
      },
      // Handle de salida (relativo al punto)
      handleOut: {
        x: preset.handleOut.x,
        y: preset.handleOut.y
      }
    };
  }

  // ============================================
  // INTERPOLACIÓN BEZIER CÚBICA
  // ============================================

  /**
   * Calcula un punto en una curva bezier cúbica
   * @param {number} t - Parámetro (0-1)
   * @param {number} p0 - Punto inicial
   * @param {number} p1 - Control point 1
   * @param {number} p2 - Control point 2
   * @param {number} p3 - Punto final
   * @returns {number} Valor interpolado
   */
  function cubicBezier(t, p0, p1, p2, p3) {
    const t2 = t * t;
    const t3 = t2 * t;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;

    return (
      mt3 * p0 +
      3 * mt2 * t * p1 +
      3 * mt * t2 * p2 +
      t3 * p3
    );
  }

  /**
   * Calcula la derivada de una curva bezier cúbica
   * @param {number} t - Parámetro (0-1)
   * @param {number} p0 - Punto inicial
   * @param {number} p1 - Control point 1
   * @param {number} p2 - Control point 2
   * @param {number} p3 - Punto final
   * @returns {number} Derivada
   */
  function cubicBezierDerivative(t, p0, p1, p2, p3) {
    const t2 = t * t;
    const mt = 1 - t;
    const mt2 = mt * mt;

    return (
      3 * mt2 * (p1 - p0) +
      6 * mt * t * (p2 - p1) +
      3 * t2 * (p3 - p2)
    );
  }

  /**
   * Encuentra el valor t para un valor x dado usando Newton-Raphson
   * @param {number} x - Valor X a buscar
   * @param {number} x0 - X inicial
   * @param {number} x1 - X control 1
   * @param {number} x2 - X control 2
   * @param {number} x3 - X final
   * @param {number} iterations - Iteraciones máximas
   * @returns {number} Valor t correspondiente
   */
  function findTForX(x, x0, x1, x2, x3, iterations = 8) {
    // Estimación inicial lineal
    let t = (x - x0) / (x3 - x0);
    t = Math.max(0, Math.min(1, t));

    // Newton-Raphson para refinar
    for (let i = 0; i < iterations; i++) {
      const currentX = cubicBezier(t, x0, x1, x2, x3);
      const dx = cubicBezierDerivative(t, x0, x1, x2, x3);

      if (Math.abs(dx) < 0.0001) break;

      const diff = currentX - x;
      if (Math.abs(diff) < 0.0001) break;

      t -= diff / dx;
      t = Math.max(0, Math.min(1, t));
    }

    return t;
  }

  // ============================================
  // INTERPOLACIÓN ENTRE PUNTOS
  // ============================================

  /**
   * Interpola el valor entre dos puntos de automation usando bezier
   * @param {Object} pointA - Punto inicial
   * @param {Object} pointB - Punto final
   * @param {number} step - Step actual
   * @returns {number} Valor interpolado
   */
  function interpolateBezier(pointA, pointB, step) {
    if (!pointA || !pointB) return pointA?.value ?? pointB?.value ?? 0;

    // Si es un step, no interpolar
    if (pointA.curveType === 'step' || CURVE_PRESETS[pointA.curveType]?.isStep) {
      return pointA.value;
    }

    const stepRange = pointB.step - pointA.step;
    if (stepRange <= 0) return pointA.value;

    const normalizedStep = (step - pointA.step) / stepRange;

    // Calcular posiciones de control points en coordenadas absolutas
    const x0 = 0;
    const x3 = 1;
    const x1 = pointA.handleOut.x + 0.33; // Ajustar offset
    const x2 = 1 + pointB.handleIn.x - 0.33;

    const y0 = pointA.value;
    const y3 = pointB.value;

    // Los handles son relativos a la diferencia de valor
    const valueDiff = y3 - y0;
    const y1 = y0 + (pointA.handleOut.y * valueDiff) + valueDiff * 0.33;
    const y2 = y3 + (pointB.handleIn.y * valueDiff) - valueDiff * 0.33;

    // Encontrar t para el step actual
    const t = findTForX(normalizedStep, x0, x1, x2, x3);

    // Calcular valor Y
    const interpolatedValue = cubicBezier(t, y0, y1, y2, y3);

    // Clampear a rango válido
    return Math.max(0, Math.min(1, interpolatedValue));
  }

  /**
   * Obtiene el valor de automation en un step usando bezier
   * @param {Array} points - Array de puntos de automation
   * @param {number} step - Step a evaluar
   * @returns {number|null} Valor o null si no hay puntos
   */
  function getValueAtStepBezier(points, step) {
    if (!points || points.length === 0) return null;

    // Antes del primer punto
    if (step <= points[0].step) return points[0].value;

    // Después del último punto
    if (step >= points[points.length - 1].step) {
      return points[points.length - 1].value;
    }

    // Buscar segmento
    for (let i = 0; i < points.length - 1; i++) {
      if (step >= points[i].step && step < points[i + 1].step) {
        return interpolateBezier(points[i], points[i + 1], step);
      }
    }

    return null;
  }

  // ============================================
  // RENDERIZADO DE CURVAS
  // ============================================

  /**
   * Genera puntos de ruta para dibujar la curva bezier
   * @param {Object} pointA - Punto inicial
   * @param {Object} pointB - Punto final
   * @param {number} resolution - Número de segmentos
   * @returns {Array} Array de puntos {x, y}
   */
  function generateCurvePath(pointA, pointB, resolution = 20) {
    const path = [];

    if (!pointA || !pointB) return path;

    // Si es step, dibujar líneas rectas
    if (pointA.curveType === 'step' || CURVE_PRESETS[pointA.curveType]?.isStep) {
      path.push({ step: pointA.step, value: pointA.value });
      path.push({ step: pointB.step, value: pointA.value });
      path.push({ step: pointB.step, value: pointB.value });
      return path;
    }

    for (let i = 0; i <= resolution; i++) {
      const t = i / resolution;
      const currentStep = pointA.step + t * (pointB.step - pointA.step);
      const value = interpolateBezier(pointA, pointB, currentStep);
      path.push({ step: currentStep, value });
    }

    return path;
  }

  /**
   * Renderiza una lane de automation con curvas bezier en un canvas
   * @param {CanvasRenderingContext2D} ctx - Contexto del canvas
   * @param {Array} points - Puntos de automation
   * @param {Object} options - Opciones de renderizado
   */
  function renderBezierLane(ctx, points, options = {}) {
    const {
      width = ctx.canvas.width,
      height = ctx.canvas.height,
      totalSteps = 16,
      color = '#2af7b2',
      lineWidth = 2,
      showHandles = false,
      handleColor = '#00d3ff',
      pointRadius = 5,
      handleRadius = 4
    } = options;

    const stepWidth = width / totalSteps;

    ctx.clearRect(0, 0, width, height);

    if (!points || points.length === 0) return;

    // Dibujar curvas entre puntos
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const x = point.step * stepWidth + stepWidth / 2;
      const y = height - (point.value * (height - 10)) - 5;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        // Generar curva bezier hacia este punto
        const prevPoint = points[i - 1];
        const curvePath = generateCurvePath(prevPoint, point, 20);

        curvePath.forEach((pathPoint, idx) => {
          if (idx === 0) return; // Ya estamos en el punto anterior
          const px = pathPoint.step * stepWidth + stepWidth / 2;
          const py = height - (pathPoint.value * (height - 10)) - 5;
          ctx.lineTo(px, py);
        });
      }
    }

    ctx.stroke();

    // Dibujar área bajo la curva (opcional)
    if (options.fillArea) {
      ctx.lineTo(points[points.length - 1].step * stepWidth + stepWidth / 2, height);
      ctx.lineTo(points[0].step * stepWidth + stepWidth / 2, height);
      ctx.closePath();
      ctx.fillStyle = color.replace(')', ', 0.15)').replace('rgb', 'rgba');
      ctx.fill();
    }

    // Dibujar handles si están activos
    if (showHandles) {
      points.forEach((point, idx) => {
        const x = point.step * stepWidth + stepWidth / 2;
        const y = height - (point.value * (height - 10)) - 5;

        // Handle In (solo si no es el primer punto)
        if (idx > 0 && point.handleIn) {
          const hInX = x + point.handleIn.x * stepWidth * 3;
          const hInY = y - point.handleIn.y * (height - 10);

          ctx.strokeStyle = handleColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(hInX, hInY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Punto del handle
          ctx.fillStyle = handleColor;
          ctx.beginPath();
          ctx.arc(hInX, hInY, handleRadius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Handle Out (solo si no es el último punto)
        if (idx < points.length - 1 && point.handleOut) {
          const hOutX = x + point.handleOut.x * stepWidth * 3;
          const hOutY = y - point.handleOut.y * (height - 10);

          ctx.strokeStyle = handleColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(hOutX, hOutY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Punto del handle
          ctx.fillStyle = handleColor;
          ctx.beginPath();
          ctx.arc(hOutX, hOutY, handleRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    // Dibujar puntos principales
    ctx.fillStyle = color;
    points.forEach(point => {
      const x = point.step * stepWidth + stepWidth / 2;
      const y = height - (point.value * (height - 10)) - 5;

      ctx.beginPath();
      ctx.arc(x, y, pointRadius, 0, Math.PI * 2);
      ctx.fill();

      // Borde del punto
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }

  // ============================================
  // EDICIÓN DE HANDLES
  // ============================================

  /**
   * Detecta si un click está sobre un handle
   * @param {number} clickX - X del click
   * @param {number} clickY - Y del click
   * @param {Array} points - Puntos de automation
   * @param {Object} options - Opciones (width, height, totalSteps)
   * @returns {Object|null} {pointIndex, handleType: 'in'|'out'|'point'}
   */
  function hitTestHandles(clickX, clickY, points, options = {}) {
    const {
      width = 800,
      height = 100,
      totalSteps = 16,
      handleRadius = 6,
      pointRadius = 7
    } = options;

    const stepWidth = width / totalSteps;

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const x = point.step * stepWidth + stepWidth / 2;
      const y = height - (point.value * (height - 10)) - 5;

      // Comprobar punto principal
      const distToPoint = Math.hypot(clickX - x, clickY - y);
      if (distToPoint <= pointRadius) {
        return { pointIndex: i, handleType: 'point' };
      }

      // Comprobar handle In
      if (i > 0 && point.handleIn) {
        const hInX = x + point.handleIn.x * stepWidth * 3;
        const hInY = y - point.handleIn.y * (height - 10);
        const distToHandleIn = Math.hypot(clickX - hInX, clickY - hInY);
        if (distToHandleIn <= handleRadius) {
          return { pointIndex: i, handleType: 'in' };
        }
      }

      // Comprobar handle Out
      if (i < points.length - 1 && point.handleOut) {
        const hOutX = x + point.handleOut.x * stepWidth * 3;
        const hOutY = y - point.handleOut.y * (height - 10);
        const distToHandleOut = Math.hypot(clickX - hOutX, clickY - hOutY);
        if (distToHandleOut <= handleRadius) {
          return { pointIndex: i, handleType: 'out' };
        }
      }
    }

    return null;
  }

  /**
   * Actualiza la posición de un handle
   * @param {Object} point - Punto de automation
   * @param {string} handleType - 'in' o 'out'
   * @param {number} deltaX - Cambio en X (normalizado)
   * @param {number} deltaY - Cambio en Y (normalizado)
   * @param {boolean} symmetric - Si mover el handle opuesto simétricamente
   */
  function updateHandle(point, handleType, deltaX, deltaY, symmetric = false) {
    if (handleType === 'in') {
      point.handleIn.x += deltaX;
      point.handleIn.y += deltaY;
      // Limitar rango
      point.handleIn.x = Math.max(-1, Math.min(0, point.handleIn.x));
      point.handleIn.y = Math.max(-1, Math.min(1, point.handleIn.y));

      if (symmetric && point.handleOut) {
        point.handleOut.x = -point.handleIn.x;
        point.handleOut.y = -point.handleIn.y;
      }
    } else if (handleType === 'out') {
      point.handleOut.x += deltaX;
      point.handleOut.y += deltaY;
      // Limitar rango
      point.handleOut.x = Math.max(0, Math.min(1, point.handleOut.x));
      point.handleOut.y = Math.max(-1, Math.min(1, point.handleOut.y));

      if (symmetric && point.handleIn) {
        point.handleIn.x = -point.handleOut.x;
        point.handleIn.y = -point.handleOut.y;
      }
    }

    // Marcar como curva personalizada
    point.curveType = 'custom';
  }

  /**
   * Aplica un preset de curva a un punto
   * @param {Object} point - Punto de automation
   * @param {string} presetName - Nombre del preset
   */
  function applyPresetToPoint(point, presetName) {
    const preset = CURVE_PRESETS[presetName];
    if (!preset) return;

    point.curveType = presetName;
    point.handleIn = { ...preset.handleIn };
    point.handleOut = { ...preset.handleOut };
  }

  // ============================================
  // UTILIDADES
  // ============================================

  /**
   * Convierte puntos legacy (sin handles) a formato bezier
   * @param {Array} legacyPoints - Puntos en formato { step, value }
   * @param {string} defaultCurve - Curva por defecto
   * @returns {Array} Puntos con handles bezier
   */
  function convertLegacyPoints(legacyPoints, defaultCurve = 'linear') {
    return legacyPoints.map(p => createAutomationPoint(p.step, p.value, defaultCurve));
  }

  /**
   * Simplifica una curva de automation reduciendo puntos redundantes
   * @param {Array} points - Puntos de automation
   * @param {number} tolerance - Tolerancia de simplificación
   * @returns {Array} Puntos simplificados
   */
  function simplifyAutomation(points, tolerance = 0.01) {
    if (points.length <= 2) return points;

    const result = [points[0]];

    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1];

      // Calcular si el punto está cerca de la línea entre prev y next
      const expectedValue = prev.value +
        ((curr.step - prev.step) / (next.step - prev.step)) * (next.value - prev.value);

      if (Math.abs(curr.value - expectedValue) > tolerance) {
        result.push(curr);
      }
    }

    result.push(points[points.length - 1]);
    return result;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  const AutomationBezier = {
    CURVE_PRESETS,
    createAutomationPoint,
    cubicBezier,
    cubicBezierDerivative,
    findTForX,
    interpolateBezier,
    getValueAtStepBezier,
    generateCurvePath,
    renderBezierLane,
    hitTestHandles,
    updateHandle,
    applyPresetToPoint,
    convertLegacyPoints,
    simplifyAutomation
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AutomationBezier;
  }

  if (typeof window !== 'undefined') {
    window.AutomationBezier = AutomationBezier;
    window.CURVE_PRESETS = CURVE_PRESETS;
  }

})();
