/**
 * NEON GRID MIXER - Clip Utilities
 * Funciones centralizadas para operaciones con clips.
 */

(function () {
  "use strict";

  function checkClipCollision(clip, clips, excludeClipId) {
    if (excludeClipId === undefined) excludeClipId = null;
    var trackId = clip.trackId;
    var startBar = clip.startBar;
    var durationBars = clip.durationBars;

    // Usar índice espacial O(1) si está disponible
    if (typeof ClipSpatialIndex !== "undefined" && ClipSpatialIndex.trackGrids.size > 0) {
      return ClipSpatialIndex.hasCollision(trackId, startBar, durationBars, excludeClipId);
    }

    // Fallback a búsqueda lineal O(n)
    var endBar = startBar + durationBars;
    return clips.some(function(existing) {
      if (excludeClipId && existing.id === excludeClipId) return false;
      if (existing.trackId !== trackId) return false;
      var existingEnd = existing.startBar + existing.durationBars;
      return startBar < existingEnd && endBar > existing.startBar;
    });
  }

  function findCollidingClips(clip, clips, excludeClipId) {
    if (excludeClipId === undefined) excludeClipId = null;
    var trackId = clip.trackId;
    var startBar = clip.startBar;
    var durationBars = clip.durationBars;
    var endBar = startBar + durationBars;

    return clips.filter(function(existing) {
      if (excludeClipId && existing.id === excludeClipId) return false;
      if (existing.trackId !== trackId) return false;
      var existingEnd = existing.startBar + existing.durationBars;
      return startBar < existingEnd && endBar > existing.startBar;
    });
  }

  function findNextFreeSpace(trackId, clips, minDuration, startFrom) {
    if (minDuration === undefined) minDuration = 1;
    if (startFrom === undefined) startFrom = 0;
    
    var trackClips = clips
      .filter(function(c) { return c.trackId === trackId; })
      .sort(function(a, b) { return a.startBar - b.startBar; });

    if (trackClips.length === 0) {
      return { startBar: startFrom, maxDuration: Infinity };
    }

    var currentBar = startFrom;

    for (var i = 0; i < trackClips.length; i++) {
      var clip = trackClips[i];
      var clipEnd = clip.startBar + clip.durationBars;
      if (clipEnd <= currentBar) continue;

      if (clip.startBar > currentBar) {
        var gap = clip.startBar - currentBar;
        if (gap >= minDuration) {
          return { startBar: currentBar, maxDuration: gap };
        }
      }
      currentBar = Math.max(currentBar, clipEnd);
    }

    return { startBar: currentBar, maxDuration: Infinity };
  }

  function validateClip(clip) {
    var errors = [];
    if (!clip.id) errors.push("Missing clip id");
    if (!clip.trackId) errors.push("Missing trackId");
    if (typeof clip.startBar !== "number" || clip.startBar < 0) {
      errors.push("Invalid startBar");
    }
    if (typeof clip.durationBars !== "number" || clip.durationBars <= 0) {
      errors.push("Invalid durationBars");
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function normalizeClip(clip) {
    var normalized = {
      id: clip.id || generateClipId(),
      trackId: clip.trackId || "drums",
      name: clip.name || "New Clip",
      startBar: Math.max(0, clip.startBar || 0),
      durationBars: Math.max(1, clip.durationBars || 4),
      type: clip.type || "midi",
      color: clip.color || getDefaultClipColor(clip.trackId || "drums"),
      velocity: clip.velocity !== undefined ? clip.velocity : 100,
      pattern: clip.pattern || null,
      audioBuffer: clip.audioBuffer || null,
      instrumentCategory: clip.instrumentCategory || clip.trackId || "drums"
    };
    // Merge additional properties
    for (var key in clip) {
      if (clip.hasOwnProperty(key) && !(key in normalized)) {
        normalized[key] = clip[key];
      }
    }
    return normalized;
  }

  function pixelToBar(pixelX, barWidth, headerOffset) {
    if (headerOffset === undefined) headerOffset = 180;
    return (pixelX - headerOffset) / barWidth;
  }

  function barToPixel(bar, barWidth, headerOffset) {
    if (headerOffset === undefined) headerOffset = 180;
    return headerOffset + bar * barWidth;
  }

  function snapToGrid(bar, gridSize) {
    if (gridSize === undefined) gridSize = 1;
    return Math.round(bar / gridSize) * gridSize;
  }

  function duplicateClip(clip, newStartBar) {
    var result = {};
    for (var key in clip) {
      if (clip.hasOwnProperty(key)) {
        result[key] = clip[key];
      }
    }
    result.id = generateClipId();
    result.startBar = newStartBar !== undefined ? newStartBar : clip.startBar + clip.durationBars;
    return result;
  }

  function splitClip(clip, splitBar) {
    var clipEnd = clip.startBar + clip.durationBars;
    if (splitBar <= clip.startBar || splitBar >= clipEnd) return null;

    var leftDuration = splitBar - clip.startBar;
    var rightDuration = clipEnd - splitBar;

    var leftClip = {};
    var rightClip = {};
    for (var key in clip) {
      if (clip.hasOwnProperty(key)) {
        leftClip[key] = clip[key];
        rightClip[key] = clip[key];
      }
    }
    
    leftClip.durationBars = leftDuration;
    leftClip.name = clip.name + " (L)";
    
    rightClip.id = generateClipId();
    rightClip.startBar = splitBar;
    rightClip.durationBars = rightDuration;
    rightClip.name = clip.name + " (R)";

    return { left: leftClip, right: rightClip };
  }

  function mergeClips(clipA, clipB) {
    var first, second;
    if (clipA.startBar < clipB.startBar) {
      first = clipA;
      second = clipB;
    } else {
      first = clipB;
      second = clipA;
    }
    
    var firstEnd = first.startBar + first.durationBars;
    if (first.trackId !== second.trackId || firstEnd !== second.startBar) {
      return null;
    }
    
    var result = {};
    for (var key in first) {
      if (first.hasOwnProperty(key)) {
        result[key] = first[key];
      }
    }
    result.durationBars = first.durationBars + second.durationBars;
    result.name = first.name.replace(/ \([LR]\)$/, "");
    return result;
  }

  var clipIdCounter = 0;

  function generateClipId() {
    return "clip_" + Date.now() + "_" + (++clipIdCounter);
  }

  function getDefaultClipColor(trackId) {
    var colors = {
      drums: "#ff6b35",
      kick: "#ff6b35",
      snare: "#ff8c5a",
      hihat: "#ffad7f",
      bass: "#00ff88",
      theremin: "#00aaff",
      sawblade: "#ff3e7a",
      "default": "#888888"
    };
    return colors[trackId] || colors["default"];
  }

  var ClipUtils = {
    checkClipCollision: checkClipCollision,
    findCollidingClips: findCollidingClips,
    findNextFreeSpace: findNextFreeSpace,
    validateClip: validateClip,
    normalizeClip: normalizeClip,
    pixelToBar: pixelToBar,
    barToPixel: barToPixel,
    snapToGrid: snapToGrid,
    duplicateClip: duplicateClip,
    splitClip: splitClip,
    mergeClips: mergeClips,
    generateClipId: generateClipId,
    getDefaultClipColor: getDefaultClipColor
  };

  if (typeof window !== "undefined") {
    window.ClipUtils = ClipUtils;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ClipUtils;
  }
})();
