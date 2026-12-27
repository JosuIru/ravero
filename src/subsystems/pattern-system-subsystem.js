/**
 * ============================================================================
 * PATTERN SYSTEM SUBSYSTEM
 * Sistema de patrones, longitud variable y escalas diatónicas
 * ============================================================================
 *
 * Incluye:
 * - PATTERN BANK: Sistema de patrones guardables estilo GarageBand
 * - PATTERN LENGTH: Patrones de longitud variable
 * - ESCALAS DIATÓNICAS: Sistema de escalas para sesiones melódicas
 *
 * Exporta:
 * - Pattern Bank: createEmptyPattern, getPatternEntry, selectPattern, etc.
 * - Pattern Length: setPatternLength, updatePatternLengthUI, etc.
 * - Escalas: DIATONIC_SCALES, updateDiatonicScaleMode, etc.
 */

(function() {
  'use strict';

// ============================================================================
// === PATTERN BANK: Sistema de patrones guardables estilo GarageBand ===
// ============================================================================

function createEmptyPattern(patternLength = STEPS) {
  return {
    id: crypto.randomUUID?.() || `p${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: "",
    length: patternLength,
    steps: Array.from({ length: patternLength }, () => 0),
    velocity: Array.from({ length: patternLength }, () => 1),
    probability: Array.from({ length: patternLength }, () => 1),
    color: PATTERN_COLORS[0],
    createdAt: Date.now(),
    modifiedAt: Date.now(),
  };
}

function normalizePatternStepsArray(steps, length = STEPS, defaultValue = 0) {
  const safeLength = Math.max(1, Math.round(Number(length) || STEPS));
  const result = Array.from({ length: safeLength }, () => defaultValue);
  if (!Array.isArray(steps)) return result;
  const copyLength = Math.min(steps.length, safeLength);
  for (let i = 0; i < copyLength; i += 1) {
    const value = steps[i];
    result[i] = value && typeof value === "object"
      ? value
      : (value ? 1 : 0);
  }
  return result;
}

function getPatternEntry(trackName, patternIndex = null) {
  if (!trackName) return null;
  ensureTrackPatternState(trackName, patternIndex);
  const safePatternIndex = Number.isFinite(Number(patternIndex))
    ? Math.max(0, Math.floor(Number(patternIndex)))
    : Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackName]) || 0));
  return state.patternBank?.[trackName]?.[safePatternIndex] || null;
}

function notifyPatternBankMutation(trackName, patternIndex = null, options = {}) {
  const pattern = getPatternEntry(trackName, patternIndex);
  if (!pattern) return null;
  pattern.modifiedAt = Date.now();

  const safePatternIndex = Number.isFinite(Number(patternIndex))
    ? Math.max(0, Math.floor(Number(patternIndex)))
    : Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackName]) || 0));
  const shouldSyncSelected = options.syncSelected !== false
    && Number(state.selectedPatternIndex?.[trackName] || 0) === safePatternIndex;
  if (shouldSyncSelected && Array.isArray(pattern.steps)) {
    state.patterns[trackName] = [...pattern.steps];
  }
  if (options.refreshGrid) requestStepGridVisualRefresh();
  if (options.renderSelectors) renderPatternSelectors();
  if (options.updateSelectorUi) updatePatternSelectorUI(trackName);
  if (options.persist !== false) savePatternBankToStorage();
  return pattern;
}

function syncPatternWorkspaceFromSelection(trackName, options = {}) {
  if (!trackName) return null;
  ensureTrackPatternState(trackName);
  const selectedIndex = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackName]) || 0));
  const pattern = getPatternEntry(trackName, selectedIndex);
  if (!pattern) return null;
  const patternLength = Math.max(1, Number(pattern.length) || pattern.steps?.length || STEPS);
  pattern.steps = normalizePatternStepsArray(pattern.steps, patternLength, 0);
  state.patterns[trackName] = [...pattern.steps];
  if (options.refreshGrid) requestStepGridVisualRefresh();
  return state.patterns[trackName];
}

function diagnosePatternWorkspace() {
  const summary = {
    tracks: 0,
    missingWorkspacePatterns: 0,
    mismatchedWorkspacePatterns: 0,
    invalidSelectedIndexes: 0,
  };
  const details = [];

  // FIX: Incluir tracks melódicos además de drums
  const MELODIC_TRACKS = ["instrument", "theremin", "sawblade"];
  const ALL_TRACKS_FOR_PATTERNS = [...TRACKS, ...MELODIC_TRACKS];
  ALL_TRACKS_FOR_PATTERNS.forEach((trackName) => {
    ensureTrackPatternState(trackName);
    summary.tracks += 1;
    const selectedIndex = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[trackName]) || 0));
    const patterns = Array.isArray(state.patternBank?.[trackName]) ? state.patternBank[trackName] : [];
    const selectedPattern = patterns[selectedIndex] || null;
    const workspacePattern = Array.isArray(state.patterns?.[trackName]) ? state.patterns[trackName] : null;
    if (!selectedPattern) {
      summary.invalidSelectedIndexes += 1;
      details.push({ trackId: trackName, issue: "selectedPatternMissing", selectedIndex });
      return;
    }
    if (!workspacePattern) {
      summary.missingWorkspacePatterns += 1;
      details.push({ trackId: trackName, issue: "workspaceMissing", selectedIndex });
      return;
    }
    const expected = normalizePatternStepsArray(selectedPattern.steps, selectedPattern.length || selectedPattern.steps?.length || STEPS, 0);
    const actual = normalizePatternStepsArray(workspacePattern, expected.length, 0);
    if (expected.length !== actual.length || expected.some((value, index) => value !== actual[index])) {
      summary.mismatchedWorkspacePatterns += 1;
      details.push({ trackId: trackName, issue: "workspaceMismatch", selectedIndex, expectedLength: expected.length, actualLength: actual.length });
    }
  });

  devLog("PatternWorkspace"," Diagnose]", summary);
  if (details.length > 0) console.table(details);
  return { summary, details };
}

function repairPatternWorkspace(options = {}) {
  // FIX: Incluir tracks melódicos además de drums
  const MELODIC_TRACKS = ["instrument", "theremin", "sawblade"];
  const ALL_TRACKS_FOR_PATTERNS = [...TRACKS, ...MELODIC_TRACKS];
  ALL_TRACKS_FOR_PATTERNS.forEach((trackName) => {
    syncPatternWorkspaceFromSelection(trackName, { refreshGrid: false });
  });
  if (options.refreshGrid !== false) requestStepGridVisualRefresh();
  const report = diagnosePatternWorkspace();
  devLog("PatternWorkspace"," Repair]", report.summary);
  return report;
}

function setWorkspaceIntegrityStatus(message, options = {}) {
  const panel = document.getElementById("workspaceToolsPanel");
  if (panel && typeof options.running === "boolean") {
    panel.dataset.integrityRunning = options.running ? "true" : "false";
  }
  const el = document.getElementById("workspaceIntegrityStatus");
  if (!el) return;
  el.textContent = String(message || "Integridad: listo");
  el.dataset.severity = String(options.severity || "info");
  const badge = document.getElementById("workspaceIntegrityActionBadge");
  if (badge) {
    badge.textContent = String(options.actionLabel || "idle");
    badge.dataset.severity = String(options.severity || "info");
  }
}

function setWorkspaceIntegrityCardSeverity(domain, severity = "info") {
  const card = document.querySelector(`.workspace-integrity-card[data-domain="${domain}"]`);
  if (card) card.dataset.severity = severity;
  const pill = document.querySelector(`.workspace-integrity-pill[data-kind="${domain === "patterns" ? "patterns" : domain}"]`);
  if (pill) pill.dataset.severity = severity;
  const chipMap = {
    arrangement: "workspaceIntegrityArrangementChip",
    midi: "workspaceIntegrityMidiChip",
    patterns: "workspaceIntegrityPatternsChip",
    routing: "workspaceIntegrityRoutingChip",
  };
  const chip = document.getElementById(chipMap[domain] || "");
  if (chip) {
    chip.dataset.severity = severity;
    chip.textContent = severity === "error" ? "error" : (severity === "warning" ? "review" : "ok");
  }
}

function inferWorkspaceIntegritySeverityFromCounts(primary = 0, secondary = 0) {
  if ((Number(primary) || 0) > 0 || (Number(secondary) || 0) > 0) return "warning";
  return "info";
}

function refreshWorkspaceIntegrityDetailMode() {
  const details = document.getElementById("workspaceIntegrityDetails");
  const btn = document.getElementById("workspaceIntegrityDetailModeBtn");
  if (!details || !btn) return;
  const compact = btn.dataset.mode !== "full";
  details.classList.toggle("compact", compact);
  btn.textContent = compact ? "Compact" : "Full";
  try {
    localStorage.setItem("ngm-workspace-integrity-detail-mode", compact ? "compact" : "full");
  } catch {}
}

function hydrateWorkspaceIntegrityDetailMode() {
  const btn = document.getElementById("workspaceIntegrityDetailModeBtn");
  if (!btn) return;
  try {
    const saved = localStorage.getItem("ngm-workspace-integrity-detail-mode");
    btn.dataset.mode = saved === "full" ? "full" : "compact";
  } catch {
    btn.dataset.mode = "compact";
  }
  refreshWorkspaceIntegrityDetailMode();
}

function hydrateWorkspaceIntegrityOverview() {
  const arrState = window.arrangementState;
  const arrangementInvalid = Array.isArray(arrState?.clips)
    ? arrState.clips.filter((clip) =>
        !clip
        || !clip.id
        || !clip.trackId
        || !Number.isFinite(clip.startBar)
        || !Number.isFinite(clip.durationBars)
        || clip.durationBars <= 0
      ).length
    : 0;
  const midiDiag = diagnoseMidiClipReferences();
  const patternBankDiag = diagnosePatternBank();
  const patternWorkspaceDiag = diagnosePatternWorkspace();
  const routingInfo = typeof inspectRoutingStorage === "function" ? inspectRoutingStorage() : { error: "routing unavailable" };
  updateWorkspaceIntegritySummaryFromResult("export-snapshot", {
    payload: {
      arrangement: { clipsInvalid: arrangementInvalid, midiMissingRefs: 0 },
      midi: midiDiag,
      patternBank: patternBankDiag,
      patternWorkspace: patternWorkspaceDiag,
      routing: routingInfo,
    },
  });
  setWorkspaceIntegrityStatus("Integridad: panel listo", { severity: "info", actionLabel: "ready", running: false });
}

function formatWorkspaceIntegrityDetails(action, result) {
  const header = `Action: ${action}\nTime: ${new Date().toLocaleTimeString()}`;
  try {
    return `${header}\n\n${JSON.stringify(result, null, 2)}`;
  } catch {
    return `${header}\n\n${String(result)}`;
  }
}

function pushWorkspaceIntegrityLog(actionLabel, message, severity = "info", durationMs = null) {
  const root = document.getElementById("workspaceIntegrityLog");
  if (!root) return;
  const item = document.createElement("article");
  item.className = "workspace-integrity-log-item";
  item.dataset.severity = severity;
  const when = new Date().toLocaleTimeString();
  const durationLabel = Number.isFinite(Number(durationMs)) ? `${Math.max(0, Math.round(Number(durationMs)))}ms` : null;
  item.innerHTML = `<strong>${actionLabel} · ${when}</strong><span>${message}</span>${durationLabel ? `<em>${durationLabel}</em>` : ""}`;
  root.prepend(item);
  while (root.children.length > 6) {
    root.removeChild(root.lastElementChild);
  }
}

function clearWorkspaceIntegrityLog() {
  const root = document.getElementById("workspaceIntegrityLog");
  if (root) root.innerHTML = "";
  setWorkspaceIntegrityStatus("Integridad: historial limpiado", { severity: "info", actionLabel: "cleared", running: false });
}

function updateWorkspaceIntegrityDetails(action, result) {
  const el = document.getElementById("workspaceIntegrityDetails");
  if (!el) return;
  el.textContent = formatWorkspaceIntegrityDetails(action, result);
}

function updateWorkspaceIntegritySummaryFromResult(action, result) {
  const arrangementEl = document.getElementById("workspaceIntegrityArrangementValue");
  const midiEl = document.getElementById("workspaceIntegrityMidiValue");
  const patternsEl = document.getElementById("workspaceIntegrityPatternsValue");
  const routingEl = document.getElementById("workspaceIntegrityRoutingValue");
  if (!arrangementEl || !midiEl || !patternsEl || !routingEl) return;

  const setValues = (arrangementText, midiText, patternsText, routingText) => {
    arrangementEl.textContent = arrangementText;
    midiEl.textContent = midiText;
    patternsEl.textContent = patternsText;
    routingEl.textContent = routingText;
  };

  if (action === "diag-arrangement" || action === "repair-arrangement") {
    const arrangementText = `${Number(result?.clipsInvalid) || 0} invalid`;
    const midiText = action === "diag-arrangement"
      ? `${Number(result?.midiMissingRefs) || 0}/${Number(result?.midiOrphansDetected) || 0}`
      : midiEl.textContent;
    setValues(arrangementText, midiText, patternsEl.textContent, routingEl.textContent);
    setWorkspaceIntegrityCardSeverity("arrangement", inferWorkspaceIntegritySeverityFromCounts(result?.clipsInvalid, result?.clipsRemoved));
    return;
  }
  if (action === "diag-midi" || action === "repair-midi") {
    const missing = Number(result?.summary?.missingRefs ?? result?.summary?.regenerated) || 0;
    const orphans = Number(result?.summary?.orphanMidiClips ?? result?.summary?.removedOrphans) || 0;
    setValues(arrangementEl.textContent, `${missing}/${orphans}`, patternsEl.textContent, routingEl.textContent);
    setWorkspaceIntegrityCardSeverity("midi", inferWorkspaceIntegritySeverityFromCounts(missing, orphans));
    return;
  }
  if (action === "diag-pattern-bank" || action === "repair-pattern-bank") {
    setValues(arrangementEl.textContent, midiEl.textContent, `bank ${Number(result?.summary?.malformedPatterns) || 0}`, routingEl.textContent);
    setWorkspaceIntegrityCardSeverity("patterns", inferWorkspaceIntegritySeverityFromCounts(result?.summary?.malformedPatterns, result?.summary?.invalidSelectedIndexes));
    return;
  }
  if (action === "diag-pattern-workspace" || action === "repair-pattern-workspace") {
    setValues(arrangementEl.textContent, midiEl.textContent, `ws ${Number(result?.summary?.mismatchedWorkspacePatterns) || 0}`, routingEl.textContent);
    setWorkspaceIntegrityCardSeverity("patterns", inferWorkspaceIntegritySeverityFromCounts(result?.summary?.mismatchedWorkspacePatterns, result?.summary?.missingWorkspacePatterns));
    return;
  }
  if (action === "inspect-routing" || action === "repair-routing") {
    if (result?.error) {
      setValues(arrangementEl.textContent, midiEl.textContent, patternsEl.textContent, "error");
      setWorkspaceIntegrityCardSeverity("routing", "error");
    } else {
      setValues(arrangementEl.textContent, midiEl.textContent, patternsEl.textContent, `${Number(result?.buses) || 0}/${Number(result?.sends) || 0}`);
      setWorkspaceIntegrityCardSeverity("routing", "info");
    }
    return;
  }
  if (action === "repair-all-safe") {
    setValues(
      `${Number(result?.arrangement?.clipsInvalid) || 0} invalid`,
      `${Number(result?.midi?.summary?.regenerated) || 0}/${Number(result?.midi?.summary?.removedOrphans) || 0}`,
      `b${Number(result?.patternBank?.summary?.malformedPatterns) || 0} · w${Number(result?.patternWorkspace?.summary?.mismatchedWorkspacePatterns) || 0}`,
      result?.routing?.error ? "error" : `${Number(result?.routing?.buses) || 0}/${Number(result?.routing?.sends) || 0}`,
    );
    setWorkspaceIntegrityCardSeverity("arrangement", inferWorkspaceIntegritySeverityFromCounts(result?.arrangement?.clipsInvalid, result?.arrangement?.clipsRemoved));
    setWorkspaceIntegrityCardSeverity("midi", inferWorkspaceIntegritySeverityFromCounts(result?.midi?.summary?.regenerated, result?.midi?.summary?.removedOrphans));
    setWorkspaceIntegrityCardSeverity("patterns", inferWorkspaceIntegritySeverityFromCounts(result?.patternBank?.summary?.malformedPatterns, result?.patternWorkspace?.summary?.mismatchedWorkspacePatterns));
    setWorkspaceIntegrityCardSeverity("routing", result?.routing?.error ? "error" : "info");
    return;
  }
  if (action === "export-snapshot") {
    const payload = result?.payload || {};
    setValues(
      `${Number(payload?.arrangement?.clipsInvalid) || 0} invalid`,
      `${Number(payload?.midi?.summary?.missingRefs) || 0}/${Number(payload?.midi?.summary?.orphanMidiClips) || 0}`,
      `b${Number(payload?.patternBank?.summary?.malformedPatterns) || 0} · w${Number(payload?.patternWorkspace?.summary?.mismatchedWorkspacePatterns) || 0}`,
      payload?.routing?.error ? "error" : `${Number(payload?.routing?.buses) || 0}/${Number(payload?.routing?.sends) || 0}`,
    );
    setWorkspaceIntegrityCardSeverity("arrangement", inferWorkspaceIntegritySeverityFromCounts(payload?.arrangement?.clipsInvalid, payload?.arrangement?.midiMissingRefs));
    setWorkspaceIntegrityCardSeverity("midi", inferWorkspaceIntegritySeverityFromCounts(payload?.midi?.summary?.missingRefs, payload?.midi?.summary?.orphanMidiClips));
    setWorkspaceIntegrityCardSeverity("patterns", inferWorkspaceIntegritySeverityFromCounts(payload?.patternBank?.summary?.malformedPatterns, payload?.patternWorkspace?.summary?.mismatchedWorkspacePatterns));
    setWorkspaceIntegrityCardSeverity("routing", payload?.routing?.error ? "error" : "info");
  }
}

function getWorkspaceIntegrityActionLabel(action) {
  return ({
    "diag-arrangement": "diag arrangement",
    "repair-arrangement": "repair arrangement",
    "diag-midi": "diag midi",
    "repair-midi": "repair midi",
    "diag-pattern-bank": "diag pattern bank",
    "repair-pattern-bank": "repair pattern bank",
    "diag-pattern-workspace": "diag pattern ws",
    "repair-pattern-workspace": "repair pattern ws",
    "inspect-routing": "inspect routing",
    "repair-routing": "repair routing",
    "repair-all-safe": "safe repair",
    "export-snapshot": "export snapshot",
  })[action] || action;
}

function shouldConfirmWorkspaceIntegrityAction(action) {
  return [
    "repair-arrangement",
    "repair-midi",
    "repair-pattern-bank",
    "repair-pattern-workspace",
    "repair-routing",
    "repair-all-safe",
  ].includes(action);
}

function confirmWorkspaceIntegrityAction(action) {
  if (!shouldConfirmWorkspaceIntegrityAction(action)) return true;
  const label = getWorkspaceIntegrityActionLabel(action);
  return window.confirm(`Esto puede modificar estado persistido o caches.\n\nContinuar con: ${label}?`);
}

function summarizeWorkspaceIntegrityResult(action, result) {
  switch (action) {
    case "diag-arrangement":
      return `Arrangement: ${Number(result?.clipsInvalid) || 0} invalidos, ${Number(result?.midiMissingRefs) || 0} refs MIDI faltantes, ${Number(result?.midiOrphansDetected) || 0} huérfanos`;
    case "repair-arrangement":
      return `Arrangement repair: ${Number(result?.clipsInvalid) || 0} invalidos, ${Number(result?.clipsRemoved) || 0} eliminados, ${Number(result?.midiRefsRegenerated) || 0} MIDI regenerados`;
    case "diag-midi":
      return `MIDI: ${Number(result?.summary?.missingRefs) || 0} refs faltantes, ${Number(result?.summary?.orphanMidiClips) || 0} huerfanos`;
    case "repair-midi":
      return `MIDI repair: ${Number(result?.summary?.regenerated) || 0} regenerados, ${Number(result?.summary?.removedOrphans) || 0} huerfanos eliminados`;
    case "diag-pattern-bank":
    case "repair-pattern-bank":
      return `PatternBank: ${Number(result?.summary?.malformedPatterns) || 0} rotos, ${Number(result?.summary?.invalidSelectedIndexes) || 0} selectedIndex invalidos`;
    case "diag-pattern-workspace":
    case "repair-pattern-workspace":
      return `Pattern WS: ${Number(result?.summary?.mismatchedWorkspacePatterns) || 0} desajustes, ${Number(result?.summary?.missingWorkspacePatterns) || 0} faltantes`;
    case "inspect-routing":
      if (result?.error) return `Routing storage: error ${result.error}`;
      if (!result?.exists) return "Routing storage: sin datos persistidos";
      return `Routing storage: ${Number(result?.buses) || 0} buses, ${Number(result?.sends) || 0} sends`;
    case "repair-routing":
      if (result?.error) return `Routing repair: error ${result.error}`;
      if (result?.reason === "missing") return "Routing repair: no habia storage";
      return `Routing repair: ${Number(result?.buses) || 0} buses, ${Number(result?.sends) || 0} sends`;
    case "repair-all-safe":
      return `Safe repair: arr ${Number(result?.arrangement?.clipsRemoved) || 0} clips, MIDI ${Number(result?.midi?.summary?.regenerated) || 0}/${Number(result?.midi?.summary?.removedOrphans) || 0}, PB ${Number(result?.patternBank?.summary?.malformedPatterns) || 0}, WS ${Number(result?.patternWorkspace?.summary?.mismatchedWorkspacePatterns) || 0}, routing ${Number(result?.routing?.buses) || 0}/${Number(result?.routing?.sends) || 0}`;
    case "export-snapshot":
      return `Snapshot exportado: ${Number(result?.reportCount) || 0} bloques`;
    default:
      return "Integridad: accion completada";
  }
}

function collectWorkspaceIntegritySnapshot() {
  return {
    version: 1,
    exportedAt: Date.now(),
    arrangement: diagnoseAndRepairArrangement({ repair: false }),
    midi: diagnoseMidiClipReferences(),
    patternBank: diagnosePatternBank(),
    patternWorkspace: diagnosePatternWorkspace(),
    routing: typeof inspectRoutingStorage === "function" ? inspectRoutingStorage() : { error: "routing unavailable" },
  };
}

function runAllSafeWorkspaceRepairs() {
  return {
    arrangement: diagnoseAndRepairArrangement(),
    midi: repairMidiClipReferences(),
    patternBank: repairPatternBank(),
    patternWorkspace: repairPatternWorkspace(),
    routing: typeof repairRoutingStorage === "function" ? repairRoutingStorage() : { error: "routing unavailable" },
  };
}

function exportWorkspaceIntegritySnapshot() {
  const payload = collectWorkspaceIntegritySnapshot();
  const serialized = JSON.stringify(payload, null, 2);
  const clipboardPromise = navigator.clipboard?.writeText
    ? navigator.clipboard.writeText(serialized)
    : Promise.reject(new Error("clipboard_unavailable"));

  clipboardPromise.then(() => {
    showToast("Snapshot de integridad copiado.", { severity: "ok", duration: 2200 });
  }).catch(() => {
    const stamp = new Date(payload.exportedAt).toISOString().replace(/[:.]/g, "-");
    const blob = new Blob([serialized], { type: "application/json" });
    downloadBlob(blob, `neon-grid-integrity-${stamp}.json`);
    showToast("Snapshot de integridad descargado.", { severity: "info", duration: 2400 });
  });

  return {
    reportCount: Object.keys(payload).filter((key) => !["version", "exportedAt"].includes(key)).length,
    payload,
  };
}

function runWorkspaceIntegrityAction(action) {
  if (!confirmWorkspaceIntegrityAction(action)) {
    setWorkspaceIntegrityStatus("Integridad: accion cancelada", { severity: "info", actionLabel: "cancelled" });
    return Promise.resolve(null);
  }
  const actionLabel = getWorkspaceIntegrityActionLabel(action);
  const startedAt = performance.now();
  setWorkspaceIntegrityStatus(`Ejecutando ${actionLabel}...`, { severity: "info", actionLabel, running: true });
  updateWorkspaceIntegrityDetails(action, { status: "running" });
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      try {
        let result = null;
        switch (action) {
          case "diag-arrangement":
            result = diagnoseAndRepairArrangement({ repair: false });
            break;
          case "repair-arrangement":
            result = diagnoseAndRepairArrangement({ repair: action !== "diag-arrangement" });
            break;
          case "diag-midi":
            result = diagnoseMidiClipReferences();
            break;
          case "repair-midi":
            result = repairMidiClipReferences();
            break;
          case "diag-pattern-bank":
            result = diagnosePatternBank();
            break;
          case "repair-pattern-bank":
            result = repairPatternBank();
            break;
          case "diag-pattern-workspace":
            result = diagnosePatternWorkspace();
            break;
          case "repair-pattern-workspace":
            result = repairPatternWorkspace();
            break;
          case "inspect-routing":
            result = typeof inspectRoutingStorage === "function" ? inspectRoutingStorage() : { error: "routing unavailable" };
            break;
          case "repair-routing":
            result = typeof repairRoutingStorage === "function" ? repairRoutingStorage() : { error: "routing unavailable" };
            break;
          case "repair-all-safe":
            result = runAllSafeWorkspaceRepairs();
            break;
          case "export-snapshot":
            result = exportWorkspaceIntegritySnapshot();
            break;
          default:
            throw new Error(`Accion de integridad no soportada: ${action}`);
        }

        const message = summarizeWorkspaceIntegrityResult(action, result);
        const severity = /error/i.test(message) ? "error" : (/repair|eliminad|invalid|faltantes|desajustes|rotos/i.test(message) ? "warning" : "info");
        const elapsedMs = performance.now() - startedAt;
        setWorkspaceIntegrityStatus(message, { severity, actionLabel, running: false });
        updateWorkspaceIntegrityDetails(action, result);
        updateWorkspaceIntegritySummaryFromResult(action, result);
        pushWorkspaceIntegrityLog(actionLabel, message, severity, elapsedMs);
        if (typeof showToast === "function") {
          showToast(message, { severity, duration: 2600 });
        }
        resolve(result);
      } catch (error) {
        const message = `Integridad: error en ${actionLabel}`;
        const elapsedMs = performance.now() - startedAt;
        setWorkspaceIntegrityStatus(message, { severity: "error", actionLabel, running: false });
        updateWorkspaceIntegrityDetails(action, { error: error?.message || String(error) });
        pushWorkspaceIntegrityLog(actionLabel, error?.message || String(error), "error", elapsedMs);
        if (typeof showToast === "function") {
          showToast(message, { severity: "error", duration: 2600 });
        }
        resolve(null);
      }
    });
  });
}

function appendPatternEntry(trackName, pattern, options = {}) {
  if (!trackName || !pattern) return null;
  ensureTrackPatternState(trackName);
  const patterns = state.patternBank[trackName];
  patterns.push(pattern);
  const nextIndex = patterns.length - 1;
  notifyPatternBankMutation(trackName, nextIndex, {
    syncSelected: false,
    persist: options.persist !== false,
    renderSelectors: options.renderSelectors === true,
  });
  return nextIndex;
}

function removePatternEntry(trackName, patternIndex, options = {}) {
  ensureTrackPatternState(trackName, patternIndex);
  const patterns = state.patternBank[trackName];
  if (!Array.isArray(patterns) || patternIndex < 0 || patternIndex >= patterns.length) return null;
  const removed = patterns.splice(patternIndex, 1)[0] || null;
  if (options.persist !== false) savePatternBankToStorage();
  if (options.renderSelectors) renderPatternSelectors();
  return removed;
}

function initPatternBank() {
  // FIX: Incluir tracks melódicos (synths) además de los drums básicos
  const MELODIC_TRACKS = ["instrument", "theremin", "sawblade"];
  const ALL_TRACKS_FOR_PATTERNS = [...TRACKS, ...MELODIC_TRACKS];

  // Inicializar patternBank con un patrón por track (slot 0)
  ALL_TRACKS_FOR_PATTERNS.forEach((trackName, idx) => {
    if (!state.patternBank[trackName]) {
      state.patternBank[trackName] = [];
    }
    // Asegurar que existe al menos el patrón 0
    if (state.patternBank[trackName].length === 0) {
      const initialPattern = createEmptyPattern();
      initialPattern.name = `${trackName.charAt(0).toUpperCase() + trackName.slice(1)} P1`;
      initialPattern.steps = [...(defaultPatterns[trackName] || Array(STEPS).fill(0))];
      initialPattern.color = PATTERN_COLORS[idx % PATTERN_COLORS.length];
      state.patternBank[trackName].push(initialPattern);
    }
    // Inicializar índice seleccionado
    if (state.selectedPatternIndex[trackName] === undefined) {
      state.selectedPatternIndex[trackName] = 0;
    }
  });

  // Sincronizar state.patterns con los patrones seleccionados
  syncPatternsFromBank();

  // Cargar desde localStorage si existe
  loadPatternBankFromStorage();

  // Renderizar UI de selectores de patrón
  renderPatternSelectors();
}

function syncPatternsFromBank() {
  // FIX: Sincronizar también tracks melódicos
  const MELODIC_TRACKS = ["instrument", "theremin", "sawblade"];
  const ALL_TRACKS_FOR_PATTERNS = [...TRACKS, ...MELODIC_TRACKS];
  ALL_TRACKS_FOR_PATTERNS.forEach((trackName) => {
    syncPatternWorkspaceFromSelection(trackName, { refreshGrid: false });
  });
}

// Con el autocompositor apagado el patrón alto de la cara es uno normal, editable a mano (ver esPatronAlto en ensure-drum-seed).
const patronProtegidoDeLaCara = (patron) => Boolean(state.autoComposerEnabled)
  && Boolean(window.ensureAutoDjDrumSeedPattern?.esPatronAlto?.(patron));

function syncPatternToBank(trackName) {
  ensureTrackPatternState(trackName);
  const selectedIndex = state.selectedPatternIndex[trackName] || 0;
  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[selectedIndex]) return;
  if (patronProtegidoDeLaCara(patterns[selectedIndex])) return;

  patterns[selectedIndex].steps = [...state.patterns[trackName]];
  notifyPatternBankMutation(trackName, selectedIndex, { syncSelected: false });
}

function syncPatternToActiveArrangementClip(trackName, persist = false) {
  if (!arrangementState?.enabled) return false;
  const absoluteStep = Math.max(0, Number(state.playbackStepCounter) || 0);
  const resolveTargetClip = () => {
    const byPlayback = getActiveArrangementClipForTrack(trackName, absoluteStep);
    if (byPlayback && Number.isFinite(Number(byPlayback.patternId)) && !isAudioArrangementClip(byPlayback)) return byPlayback;

    const selectedClip = arrangementState?.selectedClipId ? getClipById(arrangementState.selectedClipId) : null;
    if (selectedClip
      && selectedClip.trackId === trackName
      && Number.isFinite(Number(selectedClip.patternId))
      && !isAudioArrangementClip(selectedClip)) {
      return selectedClip;
    }

    const barFromUi = Math.max(0, Math.floor(Number(arrangementState?.currentBar) || 0));
    const byCurrentBar = arrangementState.clips.find((clip) =>
      clip.trackId === trackName
      && Number.isFinite(Number(clip.patternId))
      && !isAudioArrangementClip(clip)
      && barFromUi >= (Number(clip.startBar) || 0)
      && barFromUi < ((Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1))
    );
    if (byCurrentBar) return byCurrentBar;

    const firstTrackMidiClip = arrangementState.clips.find((clip) =>
      clip.trackId === trackName
      && Number.isFinite(Number(clip.patternId))
      && !isAudioArrangementClip(clip)
    );
    return firstTrackMidiClip || null;
  };

  const activeClip = resolveTargetClip();
  if (!activeClip) return false;

  const patternId = Math.max(0, Math.floor(Number(activeClip.patternId)));
  ensureTrackPatternState(trackName, patternId);
  const patterns = state.patternBank?.[trackName];
  if (!patterns || !patterns[patternId]) return false;
  if (patronProtegidoDeLaCara(patterns[patternId])) return false;

  patterns[patternId].steps = [...(state.patterns?.[trackName] || createEmptyPattern().steps)];
  notifyPatternBankMutation(trackName, patternId, { syncSelected: false, persist });
  return true;
}

function selectPattern(trackName, patternIndex) {
  if (!isTrackInWorkspace(trackName)) return;
  ensureTrackPatternState(trackName, patternIndex);
  if (patternIndex < 0 || patternIndex >= MAX_PATTERNS_PER_TRACK) return;

  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[patternIndex]) return;

  // Guardar patrón actual antes de cambiar
  syncPatternToBank(trackName);

  // Seleccionar nuevo patrón
  state.selectedPatternIndex[trackName] = patternIndex;
  syncPatternWorkspaceFromSelection(trackName, { refreshGrid: false });

  requestStepGridVisualRefresh();
  updatePatternSelectorUI(trackName);
  savePatternBankToStorage();
}

function createNewPattern(trackName, copyFromCurrent = false) {
  if (!isTrackInWorkspace(trackName)) return null;
  ensureTrackPatternState(trackName);

  const patterns = state.patternBank[trackName];
  if (patterns.length >= MAX_PATTERNS_PER_TRACK) {
    showToast(`Máximo ${MAX_PATTERNS_PER_TRACK} patrones por pista`, { severity: "warning" });
    return null;
  }

  const newPattern = createEmptyPattern();
  const newIndex = patterns.length;
  newPattern.name = `${trackName.charAt(0).toUpperCase() + trackName.slice(1)} P${newIndex + 1}`;
  newPattern.color = PATTERN_COLORS[newIndex % PATTERN_COLORS.length];

  if (copyFromCurrent) {
    const currentIndex = state.selectedPatternIndex[trackName] || 0;
    const currentPattern = patterns[currentIndex];
    if (currentPattern) {
      newPattern.steps = [...currentPattern.steps];
      newPattern.velocity = [...currentPattern.velocity];
      newPattern.probability = [...currentPattern.probability];
      newPattern.name = `${currentPattern.name} (copia)`;
    }
  }

  return appendPatternEntry(trackName, newPattern, { renderSelectors: true });
}

function duplicatePattern(trackName, patternIndex) {
  if (!isTrackInWorkspace(trackName)) return null;
  ensureTrackPatternState(trackName, patternIndex);

  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[patternIndex]) return null;

  if (patterns.length >= MAX_PATTERNS_PER_TRACK) {
    showToast(`Máximo ${MAX_PATTERNS_PER_TRACK} patrones por pista`, { severity: "warning" });
    return null;
  }

  const sourcePattern = patterns[patternIndex];
  const newPattern = createEmptyPattern();
  newPattern.steps = [...sourcePattern.steps];
  newPattern.velocity = [...sourcePattern.velocity];
  newPattern.probability = [...sourcePattern.probability];
  newPattern.color = PATTERN_COLORS[(patterns.length) % PATTERN_COLORS.length];
  newPattern.name = `${sourcePattern.name} (copia)`;

  return appendPatternEntry(trackName, newPattern, { renderSelectors: true });
}

function deletePattern(trackName, patternIndex) {
  if (!isTrackInWorkspace(trackName)) return false;
  ensureTrackPatternState(trackName, patternIndex);

  const patterns = state.patternBank[trackName];
  if (!patterns || patterns.length <= 1) {
    showToast("Debe existir al menos un patrón", { severity: "warning" });
    return false;
  }

  if (patternIndex < 0 || patternIndex >= patterns.length) return false;

  removePatternEntry(trackName, patternIndex, { persist: false });

  // Ajustar índice seleccionado si es necesario
  if (state.selectedPatternIndex[trackName] >= patterns.length) {
    state.selectedPatternIndex[trackName] = patterns.length - 1;
  }

  // Si se borró el patrón seleccionado, cargar el nuevo seleccionado
  if (state.selectedPatternIndex[trackName] === patternIndex || patternIndex < state.selectedPatternIndex[trackName]) {
    syncPatternsFromBank();
    requestStepGridVisualRefresh();
  }

  savePatternBankToStorage();
  renderPatternSelectors();

  return true;
}

function renamePattern(trackName, patternIndex, newName) {
  if (!isTrackInWorkspace(trackName)) return false;
  ensureTrackPatternState(trackName, patternIndex);

  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[patternIndex]) return false;

  patterns[patternIndex].name = newName.trim().slice(0, 32);
  notifyPatternBankMutation(trackName, patternIndex, { syncSelected: false, updateSelectorUi: true });

  return true;
}

function setPatternColor(trackName, patternIndex, colorHex) {
  if (!isTrackInWorkspace(trackName)) return false;
  ensureTrackPatternState(trackName, patternIndex);

  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[patternIndex]) return false;

  patterns[patternIndex].color = colorHex;
  notifyPatternBankMutation(trackName, patternIndex, { syncSelected: false, updateSelectorUi: true });

  return true;
}

function copyPatternToClipboard(trackName, patternIndex) {
  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[patternIndex]) return null;

  // MISMO ESQUEMA que el otro escritor del portapapeles (src/sequencer/pattern-bank.js):
  // los dos pisan `window._patternClipboard` sin guard, así que si uno escribe menos
  // campos, el pegador del otro los lee como undefined. (2026-08-17)
  window._patternClipboard = {
    source: trackName,
    sourceIndex: patternIndex,
    pattern: structuredClone(patterns[patternIndex]),
    copiedAt: Date.now(),
  };

  showToast(`Patrón copiado al portapapeles`, { severity: "info" });
  return window._patternClipboard;
}

function pastePatternFromClipboard(trackName, patternIndex) {
  if (!window._patternClipboard || !window._patternClipboard.pattern) {
    showToast("No hay patrón en el portapapeles", { severity: "warning" });
    return false;
  }

  const patterns = state.patternBank[trackName];
  if (!patterns || !patterns[patternIndex]) return false;

  const sourcePattern = window._patternClipboard.pattern;
  patterns[patternIndex].steps = [...sourcePattern.steps];
  patterns[patternIndex].velocity = [...sourcePattern.velocity];
  patterns[patternIndex].probability = [...sourcePattern.probability];
  // `length` y `modifiedAt` faltaban aquí (2026-08-17): pegar un patrón de 32 pasos
  // sobre uno de 16 por ESTA ruta dejaba los arrays largos y la longitud corta —
  // incoherencia que la otra ruta (pattern-bank.js) no tenía.
  if (sourcePattern.length !== undefined) patterns[patternIndex].length = sourcePattern.length;
  patterns[patternIndex].modifiedAt = Date.now();

  // Si es el patrón activo, sincronizar
  if (state.selectedPatternIndex[trackName] === patternIndex) {
    notifyPatternBankMutation(trackName, patternIndex, { refreshGrid: true });
  } else {
    notifyPatternBankMutation(trackName, patternIndex, { syncSelected: false });
  }
  showToast(`Patrón pegado en ${trackName} P${patternIndex + 1}`, { severity: "success" });

  return true;
}

function sanitizePatternEntry(pattern, trackName, patternIndex) {
  if (!pattern || typeof pattern !== "object") return null;
  const fallback = createEmptyPattern();
  const normalized = {
    ...fallback,
    ...pattern,
  };
  normalized.id = String(normalized.id || fallback.id);
  normalized.name = String(normalized.name || `${trackName} P${patternIndex + 1}`).slice(0, 32);
  normalized.length = Math.max(1, Math.round(Number(normalized.length) || STEPS));
  normalized.steps = Array.isArray(pattern.steps) ? [...pattern.steps] : [...fallback.steps];
  normalized.velocity = Array.isArray(pattern.velocity) ? [...pattern.velocity] : [...fallback.velocity];
  normalized.probability = Array.isArray(pattern.probability) ? [...pattern.probability] : [...fallback.probability];
  normalized.color = typeof normalized.color === "string" && normalized.color ? normalized.color : fallback.color;
  normalized.createdAt = Number.isFinite(Number(normalized.createdAt)) ? Number(normalized.createdAt) : Date.now();
  normalized.modifiedAt = Number.isFinite(Number(normalized.modifiedAt)) ? Number(normalized.modifiedAt) : Date.now();
  return normalized;
}

function sanitizePatternBankPayload(payload = {}) {
  const nextPatternBank = {};
  const nextSelectedPatternIndex = {};

  TRACKS.forEach((trackName) => {
    const rawPatterns = Array.isArray(payload.patternBank?.[trackName]) ? payload.patternBank[trackName] : [];
    const normalizedPatterns = rawPatterns
      .map((pattern, index) => sanitizePatternEntry(pattern, trackName, index))
      .filter(Boolean);
    nextPatternBank[trackName] = normalizedPatterns.length > 0 ? normalizedPatterns : [sanitizePatternEntry(createEmptyPattern(), trackName, 0)];
    nextSelectedPatternIndex[trackName] = Math.max(
      0,
      Math.min(
        nextPatternBank[trackName].length - 1,
        Math.floor(Number(payload.selectedPatternIndex?.[trackName]) || 0),
      ),
    );
  });

  return {
    patternBank: nextPatternBank,
    selectedPatternIndex: nextSelectedPatternIndex,
  };
}

function diagnosePatternBank() {
  const summary = {
    tracks: 0,
    patterns: 0,
    emptyTracks: 0,
    malformedPatterns: 0,
    invalidSelectedIndexes: 0,
  };
  const details = [];

  TRACKS.forEach((trackName) => {
    const patterns = Array.isArray(state.patternBank?.[trackName]) ? state.patternBank[trackName] : [];
    summary.tracks += 1;
    summary.patterns += patterns.length;
    if (patterns.length === 0) summary.emptyTracks += 1;

    const selectedIndex = Math.floor(Number(state.selectedPatternIndex?.[trackName]) || 0);
    if (selectedIndex < 0 || selectedIndex >= Math.max(1, patterns.length)) {
      summary.invalidSelectedIndexes += 1;
      details.push({ trackId: trackName, issue: "selectedIndex", value: selectedIndex });
    }

    patterns.forEach((pattern, patternIndex) => {
      if (!pattern || !Array.isArray(pattern.steps) || !Array.isArray(pattern.velocity) || !Array.isArray(pattern.probability)) {
        summary.malformedPatterns += 1;
        details.push({ trackId: trackName, patternIndex, issue: "shape" });
      }
    });
  });

  devLog("PatternBank"," Diagnose]", summary);
  if (details.length > 0) console.table(details);
  return { summary, details };
}

function repairPatternBank() {
  const sanitized = sanitizePatternBankPayload({
    patternBank: state.patternBank,
    selectedPatternIndex: state.selectedPatternIndex,
  });
  state.patternBank = sanitized.patternBank;
  state.selectedPatternIndex = {
    ...(state.selectedPatternIndex || {}),
    ...sanitized.selectedPatternIndex,
  };
  syncPatternsFromBank();
  savePatternBankToStorage();
  renderPatternSelectors();
  const report = diagnosePatternBank();
  devLog("PatternBank"," Repair]", report.summary);
  return report;
}

window.diagnosePatternWorkspace = diagnosePatternWorkspace;
window.repairPatternWorkspace = repairPatternWorkspace;

let patternBankSaveTimerId = null;

function savePatternBankToStorageNow() {
  if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return ;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)
  try {
    const dataToSave = {
      version: 1,
      savedAt: Date.now(),
      patternBank: state.patternBank,
      selectedPatternIndex: state.selectedPatternIndex,
    };
    localStorage.setItem(PATTERN_BANK_STORAGE_KEY, JSON.stringify(dataToSave));
  } catch (err) {
    console.warn("[PatternBank] Error al guardar:", err);
    if (typeof showToast === "function") {
      showToast("Error al guardar patrones: almacenamiento lleno", { severity: "error" });
    }
  }
}

function flushPatternBankSave() {
  if (patternBankSaveTimerId !== null) {
    clearTimeout(patternBankSaveTimerId);
    patternBankSaveTimerId = null;
  }
  savePatternBankToStorageNow();
}

function savePatternBankToStorage() {
  if (patternBankSaveTimerId !== null) clearTimeout(patternBankSaveTimerId);
  patternBankSaveTimerId = setTimeout(() => {
    patternBankSaveTimerId = null;
    savePatternBankToStorageNow();
  }, state.playing ? 650 : 120);
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("beforeunload", flushPatternBankSave);
  window.addEventListener("pagehide", flushPatternBankSave);
}

function loadPatternBankFromStorage() {
  if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return false;   // sesión efímera de un enlace: ni restaura ni guarda (ver enlace-de-cancion.js)
  try {
    const stored = localStorage.getItem(PATTERN_BANK_STORAGE_KEY);
    if (!stored) return false;

    const data = JSON.parse(stored);
    if (!data || data.version !== 1 || !data.patternBank) return false;
    const sanitized = sanitizePatternBankPayload(data);

    // Restaurar patternBank
    TRACKS.forEach((trackName) => {
      state.patternBank[trackName] = sanitized.patternBank[trackName];
      state.selectedPatternIndex[trackName] = sanitized.selectedPatternIndex[trackName];
    });

    syncPatternsFromBank();
    return true;
  } catch (err) {
    console.warn("[PatternBank] Error al cargar:", err);
    if (typeof showToast === "function") {
      showToast("Error al cargar patrones guardados", { severity: "warn" });
    }
    return false;
  }
}

function renderPatternSelectors() {
  TRACKS.forEach((trackName) => {
    const channel = document.querySelector(`.channel[data-channel="${trackName}"]`);
    if (!channel) return;

    // Buscar o crear contenedor de selector de patrón
    let selectorContainer = channel.querySelector(".pattern-selector");
    if (!selectorContainer) {
      selectorContainer = document.createElement("div");
      selectorContainer.className = "pattern-selector";

      // Insertar después de channel-tools
      const toolsDiv = channel.querySelector(".channel-tools");
      if (toolsDiv) {
        toolsDiv.after(selectorContainer);
      } else {
        const stepsDiv = channel.querySelector(".steps");
        if (stepsDiv) {
          stepsDiv.before(selectorContainer);
        }
      }
    }

    renderPatternSelectorForTrack(trackName, selectorContainer);
  });
}

function renderPatternSelectorForTrack(trackName, container) {
  const patterns = state.patternBank[trackName] || [];
  const selectedIndex = state.selectedPatternIndex[trackName] || 0;

  container.innerHTML = "";

  // Contenedor de botones de patrones
  const buttonsRow = document.createElement("div");
  buttonsRow.className = "pattern-selector-buttons";

  patterns.forEach((pattern, patternIndex) => {
    const patternButton = document.createElement("button");
    patternButton.className = `pattern-btn ${patternIndex === selectedIndex ? "active" : ""}`;
    patternButton.textContent = `P${patternIndex + 1}`;
    patternButton.title = pattern.name || `Patrón ${patternIndex + 1}`;
    patternButton.style.borderColor = pattern.color;
    if (patternIndex === selectedIndex) {
      patternButton.style.backgroundColor = pattern.color + "33";
    }

    patternButton.addEventListener("click", () => {
      selectPattern(trackName, patternIndex);
    });

    // Menú contextual con click derecho
    patternButton.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      showPatternContextMenu(trackName, patternIndex, event.clientX, event.clientY);
    });

    buttonsRow.appendChild(patternButton);
  });

  // Botón para añadir nuevo patrón
  if (patterns.length < MAX_PATTERNS_PER_TRACK) {
    const addButton = document.createElement("button");
    addButton.className = "pattern-btn pattern-btn-add";
    addButton.textContent = "+";
    addButton.title = "Crear nuevo patrón";
    addButton.addEventListener("click", () => {
      const newIndex = createNewPattern(trackName, false);
      if (newIndex !== null) {
        selectPattern(trackName, newIndex);
      }
    });
    buttonsRow.appendChild(addButton);
  }

  container.appendChild(buttonsRow);
}

function updatePatternSelectorUI(trackName) {
  const channel = document.querySelector(`.channel[data-channel="${trackName}"]`);
  if (!channel) return;

  const selectorContainer = channel.querySelector(".pattern-selector");
  if (!selectorContainer) return;

  renderPatternSelectorForTrack(trackName, selectorContainer);
}

function showPatternContextMenu(trackName, patternIndex, positionX, positionY) {
  // Eliminar menú existente si hay
  const existingMenu = document.getElementById("patternContextMenu");
  if (existingMenu) existingMenu.remove();

  const patterns = state.patternBank[trackName];
  const pattern = patterns?.[patternIndex];
  if (!pattern) return;

  const menuElement = document.createElement("div");
  menuElement.id = "patternContextMenu";
  menuElement.className = "context-menu glass";
  menuElement.style.left = `${positionX}px`;
  menuElement.style.top = `${positionY}px`;

  const menuActions = [
    { label: "Duplicar", action: () => duplicatePattern(trackName, patternIndex) },
    { label: "Copiar", action: () => copyPatternToClipboard(trackName, patternIndex) },
    { label: "Pegar aquí", action: () => pastePatternFromClipboard(trackName, patternIndex) },
    { label: "Renombrar...", action: () => promptRenamePattern(trackName, patternIndex) },
    { label: "Cambiar color", action: () => promptPatternColor(trackName, patternIndex) },
    { divider: true },
    { label: "Eliminar", action: () => deletePattern(trackName, patternIndex), danger: true },
  ];

  menuActions.forEach((item) => {
    if (item.divider) {
      const dividerElement = document.createElement("div");
      dividerElement.className = "context-menu-divider";
      menuElement.appendChild(dividerElement);
    } else {
      const menuOption = document.createElement("button");
      const classNames = ['context-menu-item'];
      if (item.danger) classNames.push('danger');
      if (item.highlight) classNames.push('highlight');
      menuOption.className = classNames.join(' ');
      menuOption.textContent = item.label;
      menuOption.addEventListener("click", () => {
        item.action();
        menuElement.remove();
        // Quitar también el listener global: si no, queda colgado de document hasta
        // el siguiente click y se acumula al reabrir el menú vía click-en-ítem.
        document.removeEventListener("click", closeHandler);
      });
      menuElement.appendChild(menuOption);
    }
  });

  document.body.appendChild(menuElement);

  // Cerrar al hacer click fuera
  const closeHandler = (event) => {
    if (!menuElement.contains(event.target)) {
      menuElement.remove();
      document.removeEventListener("click", closeHandler);
    }
  };
  setTimeout(() => document.addEventListener("click", closeHandler), 10);
}

function promptRenamePattern(trackName, patternIndex) {
  const patterns = state.patternBank[trackName];
  const pattern = patterns?.[patternIndex];
  if (!pattern) return;

  const newName = prompt("Nombre del patrón:", pattern.name);
  if (newName !== null) {
    renamePattern(trackName, patternIndex, newName);
  }
}

function promptPatternColor(trackName, patternIndex) {
  const patterns = state.patternBank[trackName];
  const pattern = patterns?.[patternIndex];
  if (!pattern) return;

  // Mostrar selector de colores simple
  const colorIndex = PATTERN_COLORS.indexOf(pattern.color);
  const nextColor = PATTERN_COLORS[(colorIndex + 1) % PATTERN_COLORS.length];
  setPatternColor(trackName, patternIndex, nextColor);
}

// Observador para sincronizar cambios en patterns al bank
function hookPatternChangesToBank() {
  // Sobrescribir clearTrackPattern para sincronizar
  const originalClearTrackPattern = clearTrackPattern;
  window._originalClearTrackPattern = originalClearTrackPattern;

  // Nota: Las funciones ya modifican state.patterns directamente,
  // necesitamos sincronizar después de cada cambio
}

// ============================================================================
// === PATTERN LENGTH: Patrones de longitud variable ===
// ============================================================================

// Opciones predefinidas + soporte para valores arbitrarios 1-64
const PATTERN_LENGTH_OPTIONS = [3, 4, 5, 6, 7, 8, 12, 16, 24, 32, 48, 64];
const PATTERN_LENGTH_MIN = 1;
const PATTERN_LENGTH_MAX = 64;
const DEFAULT_PATTERN_LENGTH = 16;

// Estado de longitudes de patrón por pista (polirritmos)
const patternLengthState = {
  lengths: {},  // { kick: 16, snare: 12, hihat: 7, ... }
  lcm: 16,      // LCM de todas las longitudes (para visualización)
};

// Calcular LCM de todas las longitudes de patrón
function calculatePatternLCM() {
  const lengths = Object.values(patternLengthState.lengths);
  if (lengths.length === 0) {
    patternLengthState.lcm = DEFAULT_PATTERN_LENGTH;
    return;
  }

  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
  const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);

  patternLengthState.lcm = lengths.reduce((acc, len) => lcm(acc, len), lengths[0]);
  // Limitar a 256 para evitar ciclos muy largos
  patternLengthState.lcm = Math.min(patternLengthState.lcm, 256);

  // Actualizar indicador visual
  updateLCMIndicator();
}

function updateLCMIndicator() {
  let lcmIndicator = document.querySelector("#patternLCMIndicator");
  if (!lcmIndicator) {
    // Crear indicador si no existe
    const stepsContainer = document.querySelector(".steps-grid, .step-sequencer");
    if (stepsContainer) {
      lcmIndicator = document.createElement("div");
      lcmIndicator.id = "patternLCMIndicator";
      lcmIndicator.className = "pattern-lcm-indicator";
      stepsContainer.insertBefore(lcmIndicator, stepsContainer.firstChild);
    }
  }

  if (lcmIndicator) {
    const lengths = Object.values(patternLengthState.lengths);
    const hasPolyrhythm = new Set(lengths).size > 1;

    lcmIndicator.textContent = hasPolyrhythm
      ? `Ciclo: ${patternLengthState.lcm} steps`
      : "";
    lcmIndicator.classList.toggle("active", hasPolyrhythm);
  }
}

function initPatternLengths() {
  TRACKS.forEach((trackName) => {
    if (!patternLengthState.lengths[trackName]) {
      patternLengthState.lengths[trackName] = DEFAULT_PATTERN_LENGTH;
    }
  });
  calculatePatternLCM();
  renderPatternLengthSelectors();
}

function setPatternLength(trackName, newLength) {
  if (!TRACKS_SET.has(trackName)) return;

  // Validar rango (1-64)
  const validLength = Math.max(PATTERN_LENGTH_MIN, Math.min(PATTERN_LENGTH_MAX, Math.floor(newLength)));
  if (validLength !== newLength) {
    console.warn(`[PatternLength] Longitud ${newLength} ajustada a ${validLength}`);
  }

  const oldLength = patternLengthState.lengths[trackName] || DEFAULT_PATTERN_LENGTH;
  patternLengthState.lengths[trackName] = validLength;

  // Recalcular LCM para polirritmos
  calculatePatternLCM();

  // Actualizar el patrón actual en el bank
  const selectedIndex = state.selectedPatternIndex[trackName] || 0;
  const patterns = state.patternBank[trackName];
  if (patterns && patterns[selectedIndex]) {
    const pattern = patterns[selectedIndex];
    const oldSteps = pattern.steps || [];
    const oldVelocity = pattern.velocity || [];
    const oldProbability = pattern.probability || [];

    // Redimensionar arrays
    pattern.length = newLength;
    pattern.steps = resizePatternArray(oldSteps, newLength, 0);
    pattern.velocity = resizePatternArray(oldVelocity, newLength, 1);
    pattern.probability = resizePatternArray(oldProbability, newLength, 1);

    // Sincronizar con state.patterns
    state.patterns[trackName] = normalizePatternStepsArray(pattern.steps, newLength, 0);
    notifyPatternBankMutation(trackName, selectedIndex, { syncSelected: false, persist: false });
  }

  // Notificar al transport processor
  if (transportWorkletNode) {
    transportWorkletNode.port.postMessage({
      type: "setPatternLength",
      track: trackName,
      length: newLength,
    });
  }

  // Recrear la grilla de steps para esta pista
  recreateStepGridForTrack(trackName);
  savePatternBankToStorage();
  updatePatternLengthSelector(trackName);
}

function resizePatternArray(sourceArray, newLength, defaultValue) {
  const result = Array.from({ length: newLength }, () => defaultValue);
  const copyLength = Math.min(sourceArray.length, newLength);
  for (let i = 0; i < copyLength; i++) {
    result[i] = sourceArray[i];
  }
  return result;
}

function recreateStepGridForTrack(trackName) {
  const container = document.querySelector(`.steps[data-track="${trackName}"]`);
  if (!container) return;

  const patternLength = patternLengthState.lengths[trackName] || DEFAULT_PATTERN_LENGTH;
  const currentPattern = state.patterns[trackName] || [];

  // Asegurar que el patrón tiene la longitud correcta
  while (currentPattern.length < patternLength) {
    currentPattern.push(0);
  }
  if (currentPattern.length > patternLength) {
    currentPattern.length = patternLength;
  }
  state.patterns[trackName] = currentPattern;

  container.innerHTML = "";
  container.classList.toggle("pattern-extended", patternLength > 16);

  currentPattern.forEach((active, stepIndex) => {
    const stepButton = document.createElement("button");
    stepButton.className = `step ${active ? "on" : ""}`;
    stepButton.setAttribute("aria-label", `${trackName} paso ${stepIndex + 1}`);
    stepButton.dataset.index = stepIndex;

    // Marca visual cada 4 pasos
    if (stepIndex % 4 === 0) {
      stepButton.classList.add("beat-start");
    }
    // Marca visual cada 16 pasos
    if (stepIndex % 16 === 0 && stepIndex > 0) {
      stepButton.classList.add("bar-start");
    }

    stepButton.addEventListener("click", () => {
      // Snapshot del gesto: `patterns` está en las trackedKeys de UndoSystem, pero el
      // toggle no registraba nada, así que un Ctrl+Z después de editar pasos a mano
      // saltaba hasta el último snapshot que hubiera apilado OTRA acción (armonía,
      // "Random patterns", AI Creator) y se llevaba por delante todo lo editado desde
      // entonces. Debounced: pintar una fila son 16 clicks seguidos y deben deshacerse
      // como un solo gesto (el debounce captura al final de la ráfaga, que es el estado
      // que UndoSystem espera en su pila de estados).
      if (typeof pushUndoStateDebounced === "function") {
        pushUndoStateDebounced("Editar pasos");
      }
      state.patterns[trackName][stepIndex] = state.patterns[trackName][stepIndex] ? 0 : 1;
      stepButton.classList.toggle("on");
      syncPatternToBank(trackName);
    });

    container.appendChild(stepButton);
  });

  // Invalidar caches
  stepGridContainerCache = null;
  stepGridButtonsCache = null;
  invalidatePlayheadNodeCache();
}

function renderPatternLengthSelectors() {
  TRACKS.forEach((trackName) => {
    const channel = document.querySelector(`.channel[data-channel="${trackName}"]`);
    if (!channel) return;

    // Buscar o crear contenedor
    let lengthSelector = channel.querySelector(".pattern-length-selector");
    if (!lengthSelector) {
      lengthSelector = document.createElement("div");
      lengthSelector.className = "pattern-length-selector";

      const patternSelector = channel.querySelector(".pattern-selector");
      if (patternSelector) {
        patternSelector.after(lengthSelector);
      } else {
        const stepsDiv = channel.querySelector(".steps");
        if (stepsDiv) {
          stepsDiv.before(lengthSelector);
        }
      }
    }

    renderPatternLengthSelectorForTrack(trackName, lengthSelector);
  });
}

function renderPatternLengthSelectorForTrack(trackName, container) {
  const currentLength = patternLengthState.lengths[trackName] || DEFAULT_PATTERN_LENGTH;

  container.innerHTML = "";

  // Label
  const labelElement = document.createElement("span");
  labelElement.className = "pattern-length-label";
  labelElement.textContent = "Steps:";
  container.appendChild(labelElement);

  // Input numérico para longitud arbitraria
  const lengthInput = document.createElement("input");
  lengthInput.type = "number";
  lengthInput.className = "pattern-length-input";
  lengthInput.min = PATTERN_LENGTH_MIN;
  lengthInput.max = PATTERN_LENGTH_MAX;
  lengthInput.value = currentLength;
  lengthInput.title = `Longitud del patrón (${PATTERN_LENGTH_MIN}-${PATTERN_LENGTH_MAX} steps)`;
  lengthInput.addEventListener("change", (event) => {
    const newValue = parseInt(event.target.value, 10);
    if (!isNaN(newValue)) {
      setPatternLength(trackName, newValue);
    }
  });
  // Evitar que scroll cambie el valor
  lengthInput.addEventListener("wheel", (event) => {
    event.preventDefault();
  }, { passive: false });
  container.appendChild(lengthInput);

  // Botones de presets comunes para acceso rápido
  const presetsContainer = document.createElement("div");
  presetsContainer.className = "pattern-length-presets";

  const commonPresets = [4, 8, 12, 16];
  commonPresets.forEach((preset) => {
    const presetButton = document.createElement("button");
    presetButton.className = `pattern-length-preset ${preset === currentLength ? "active" : ""}`;
    presetButton.textContent = preset.toString();
    presetButton.title = `${preset} pasos`;
    presetButton.addEventListener("click", () => {
      setPatternLength(trackName, preset);
    });
    presetsContainer.appendChild(presetButton);
  });

  // Botón para valores polirrítmicos comunes
  const polyButton = document.createElement("button");
  polyButton.className = "pattern-length-poly-btn";
  polyButton.textContent = "∿";
  polyButton.title = "Valores polirrítmicos (3, 5, 7, 9, 11)";
  polyButton.addEventListener("click", () => {
    showPolyrhythmSelector(trackName, container);
  });
  presetsContainer.appendChild(polyButton);

  container.appendChild(presetsContainer);
}

function showPolyrhythmSelector(trackName, parentContainer) {
  // Remover selector existente si hay
  const existingSelector = parentContainer.querySelector(".polyrhythm-selector");
  if (existingSelector) {
    existingSelector.remove();
    return;
  }

  const polyValues = [3, 5, 6, 7, 9, 10, 11, 13, 14, 15];
  const selectorDiv = document.createElement("div");
  selectorDiv.className = "polyrhythm-selector";

  polyValues.forEach((value) => {
    const valueButton = document.createElement("button");
    valueButton.className = "polyrhythm-value-btn";
    valueButton.textContent = value.toString();
    valueButton.title = `${value} pasos (polirritmo)`;
    valueButton.addEventListener("click", () => {
      setPatternLength(trackName, value);
      selectorDiv.remove();
    });
    selectorDiv.appendChild(valueButton);
  });

  // Botón de cerrar
  const closeButton = document.createElement("button");
  closeButton.className = "polyrhythm-close-btn";
  closeButton.textContent = "×";
  closeButton.addEventListener("click", () => selectorDiv.remove());
  selectorDiv.appendChild(closeButton);

  parentContainer.appendChild(selectorDiv);
}

function updatePatternLengthSelector(trackName) {
  const channel = document.querySelector(`.channel[data-channel="${trackName}"]`);
  if (!channel) return;

  const lengthSelector = channel.querySelector(".pattern-length-selector");
  if (!lengthSelector) return;

  renderPatternLengthSelectorForTrack(trackName, lengthSelector);
}

function getPatternLengthForTrack(trackName) {
  return patternLengthState.lengths[trackName] || DEFAULT_PATTERN_LENGTH;
}

// ============================================================================
// === ESCALAS DIATÓNICAS: Sistema de escalas para sesiones melódicas ===
// ============================================================================


const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const diatonicSessionState = {
  enabled: false,
  rootNote: 0,   // 0 = C, 1 = C#, etc.
  scale: "minor",
  octave: 4,
};

function isDiatonicSessionEnabled() {
  return diatonicSessionState.enabled;
}

function setDiatonicSession(enabled, rootNote = null, scale = null) {
  diatonicSessionState.enabled = enabled;
  if (rootNote !== null && rootNote >= 0 && rootNote < 12) {
    diatonicSessionState.rootNote = rootNote;
  }
  if (scale !== null && DIATONIC_SCALES[scale]) {
    diatonicSessionState.scale = scale;
  }
  updateDiatonicSessionUI();
}

/**
 * Función centralizada para cambiar la escala del Auto Composer.
 * Sincroniza automáticamente con diatonicSessionState si está habilitado.
 * @param {string} newScale - Nueva escala a usar
 * @param {boolean} updateUI - Si debe actualizar los selectores de UI
 */
/**
 * CAMBIAR DE ESCALA NO BASTA: HAY QUE VACIAR LO ESCRITO EN LA ANTERIOR (2026-09-06).
 *
 * Al cambiar de GÉNERO ya se vaciaban los clips heredados (genre-transition.js), con este
 * motivo escrito allí: "las notas del género anterior en tritono contra el vamp nuevo".
 * Pero al cambiar de CANCIÓN dentro del mismo género no se vaciaba nada, y la escala sí
 * cambia —goa·morning va en armónica menor y goa·melodic en frigia—. Medido en el registro
 * de sesión del usuario, justo en el instante del cambio y siempre en `intro`: seis pistas a
 * la vez entre el 31 % y el 51 % de notas fuera, y el TEMAZO cayendo de 93 a 69.
 *
 * El BAJO se reescribe aparte y en el acto, igual que en el cambio de género: vaciarlo y
 * esperar al presupuesto lo deja mudo o con las notas viejas sonando contra la escala nueva,
 * y es la voz que marca la tonalidad, así que es lo más audible. Con el flush puesto pero sin
 * esto, seguía saliendo al 30 % de notas fuera mientras el resto ya estaba limpio.
 *
 * Knobs: window.FLUSH_AL_CAMBIAR_ESCALA = false · window.BASS_REWRITE_INMEDIATO = false.
 */
function vaciarLoEscritoEnLaEscalaAnterior(escalaAnterior, escalaNueva) {
  try {
    // No hace falta preguntar si el AutoDJ está activo: el flush sólo toca clips del motor,
    // así que sin material heredado no hace nada.
    const cambioReal = escalaAnterior && escalaAnterior !== escalaNueva;
    if (window.FLUSH_AL_CAMBIAR_ESCALA === false || !cambioReal) return;
    if (typeof window.flushAutoDjInheritedClipNotesForGenreChange !== "function") return;
    window.flushAutoDjInheritedClipNotesForGenreChange();

    // Y EL MATERIAL QUE SOBREVIVE SE RE-CUANTIZA EN EL ACTO. El flush vacía lo heredado de
    // otras canciones, pero los clips de ESTA canción siguen escritos en la escala de hace un
    // momento, y regenerarlos todos es caro. Re-cuantizar es casi gratis: sólo se mueven las
    // notas que caen fuera de la escala nueva, y sólo hasta el grado más cercano.
    // Medido en el registro del usuario: diez segundos después de cada cambio de canción
    // saltaban cinco pistas a la vez (bass 59 %, strings 57 %, pad 45 %, rítmica 35 %,
    // chords 32 %), siempre en `intro`, y se limpiaba solo cuando a cada clip le llegaba su
    // turno de regeneración. Es la misma idea que ya usa el transpositor de modulación
    // ("regenerar es caro; transponer es gratis"), aplicada al cambio de ESCALA.
    try {
      if ((typeof window.quantizeToGenreScale === "function")
          && typeof window.gradosArmonicosVivos === "function"
          && window.arrangementState && Array.isArray(window.arrangementState.clips)) {
        const gradosNuevos = window.gradosArmonicosVivos("cambio-de-escala");
        const tonicaNueva = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
        if (Array.isArray(gradosNuevos) && gradosNuevos.length >= 5) {
          const clasesNuevas = new Set(gradosNuevos.map((g) => (((Number(g) % 12) + 12) % 12)));
          for (const clipEsc of window.arrangementState.clips) {
            if (!clipEsc || typeof window.esClipReescribiblePorElMotor !== "function"
                || !window.esClipReescribiblePorElMotor(clipEsc)) continue;
            const pistaEsc = String(clipEsc.trackId || "").toLowerCase();
            if (/kick|snare|hihat|clap|perc|drum|tom|crash|ride/.test(pistaEsc)) continue;
            const midiEsc = clipEsc.midiClipId && window.midiClips ? window.midiClips[clipEsc.midiClipId] : null;
            if (!midiEsc || !Array.isArray(midiEsc.notes) || !midiEsc.notes.length) continue;
            let movidas = 0;
            for (const notaEsc of midiEsc.notes) {
              const altura = Math.round(Number(notaEsc.pitch));
              if (!Number.isFinite(altura)) continue;
              if (clasesNuevas.has((((altura - tonicaNueva) % 12) + 12) % 12)) continue;
              notaEsc.pitch = window.quantizeToGenreScale(altura, tonicaNueva, gradosNuevos);
              movidas += 1;
            }
            if (movidas) midiEsc.modifiedAt = Date.now();
          }
        }
      }
    } catch (errorEsc) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(errorEsc, "cambio de escala: re-cuantizar lo que sobrevive");
    }

    if (window.BASS_REWRITE_INMEDIATO !== false
        && typeof window.refreshAutoDjManagedClipMidi === "function"
        && window.arrangementState && Array.isArray(window.arrangementState.clips)) {
      for (const clipBajo of window.arrangementState.clips) {
        if (!clipBajo || typeof window.esClipReescribiblePorElMotor !== "function"
            || !window.esClipReescribiblePorElMotor(clipBajo)) continue;
        if (!/(bass|sub|808)/.test(String(clipBajo.trackId || "").toLowerCase())) continue;
        const reescribirElBajo = () => {
          try { window.refreshAutoDjManagedClipMidi(clipBajo); } catch (errorBajo) {
            if (window.RedDeFallos) window.RedDeFallos.avisar(errorBajo, "cambio de escala: reescribir el bajo");
          }
        };
        // El que suena y el de los dos compases siguientes, en el acto; el resto ya está
        // re-cuantizado arriba y se reescribe de fondo, fuera del tick del reloj (run-bar-maintenance.js).
        if (window.RegeneracionDeFondo) window.RegeneracionDeFondo.regenerarSegunElCompas(clipBajo, reescribirElBajo);
        else reescribirElBajo();
      }
    }
  } catch (error) {
    if (window.RedDeFallos) window.RedDeFallos.avisar(error, "cambio de escala: vaciar clips heredados");
  }
}

function setAutoComposerScale(newScale) {
  if (!newScale || typeof newScale !== "string") return;

  // Normalizar a la clave CANÓNICA del mapa de escalas en vez de toLowerCase()
  // ciego: las escalas camelCase (harmonicMinor, melodicMinor, minorPentatonic)
  // NO existen en minúsculas en AUTO_COMPOSER_SCALE_MAP, así que "harmonicMinor"
  // → "harmonicminor" → undefined → el composer caía a 'chromatic' (sin
  // cuantización real) y el reroll de modo por canción (trance/goa/psy/metal/
  // pentatónico) no surtía efecto. Si la escala no está en el mapa, se mantiene
  // el lowercase de siempre como fallback seguro.
  const scaleMap = window.AUTO_COMPOSER_SCALE_MAP || null;
  const requestedScale = String(newScale).trim();
  let validScale = requestedScale;
  if (scaleMap && !scaleMap[requestedScale]) {
    const requestedScaleLower = requestedScale.toLowerCase();
    const canonicalScaleKey = Object.keys(scaleMap).find(
      (scaleKey) => scaleKey.toLowerCase() === requestedScaleLower
    );
    validScale = canonicalScaleKey || requestedScaleLower;
  } else if (!scaleMap) {
    validScale = requestedScale.toLowerCase();
  }
  const escalaAnterior = state.autoComposerScale;
  state.autoComposerScale = validScale;

  // Limpiar caché de intervalos para forzar recálculo
  if (typeof autoComposerScaleIntervalsCache !== "undefined") {
    autoComposerScaleIntervalsCache.clear();
  }

  // El material escrito en la escala anterior deja de valer en cuanto cambia la escala.
  vaciarLoEscritoEnLaEscalaAnterior(escalaAnterior, validScale);

  // Sincronizar con sistema diatónico si está habilitado
  if (diatonicSessionState.enabled && DIATONIC_SCALES[validScale]) {
    diatonicSessionState.scale = validScale;
    updateDiatonicSessionUI();
  }

  // Actualizar selector de escala en UI si existe (match case-insensitive)
  const scaleSelect = document.getElementById("autoComposerScale");
  if (scaleSelect) {
    const options = Array.from(scaleSelect.options || []);
    const matchOpt = options.find(o => o.value === validScale)
      || options.find(o => String(o.value).toLowerCase() === validScale.toLowerCase());
    if (matchOpt) scaleSelect.value = matchOpt.value;
  }
}

function getScaleNotes(rootNote, scaleName, octaveStart = 3, octaveEnd = 6) {
  const scaleIntervals = DIATONIC_SCALES[scaleName] || DIATONIC_SCALES.minor;
  const notes = [];

  for (let octave = octaveStart; octave <= octaveEnd; octave++) {
    for (const interval of scaleIntervals) {
      const midiNote = (octave * 12) + rootNote + interval;
      if (midiNote >= 0 && midiNote < 128) {
        notes.push(midiNote);
      }
    }
  }

  return notes;
}

function quantizeToScale(midiNote, rootNote, scaleName) {
  const scaleIntervals = DIATONIC_SCALES[scaleName] || DIATONIC_SCALES.minor;
  const octave = Math.floor(midiNote / 12);
  const noteInOctave = midiNote % 12;
  const relativeNote = (noteInOctave - rootNote + 12) % 12;

  // Encontrar el intervalo más cercano en la escala
  let closestInterval = scaleIntervals[0];
  let minDistance = Math.abs(relativeNote - closestInterval);

  for (const interval of scaleIntervals) {
    const distance = Math.min(
      Math.abs(relativeNote - interval),
      Math.abs(relativeNote - (interval + 12)),
      Math.abs(relativeNote - (interval - 12))
    );
    if (distance < minDistance) {
      minDistance = distance;
      closestInterval = interval;
    }
  }

  return (octave * 12) + rootNote + closestInterval;
}

function isNoteInScale(midiNote, rootNote, scaleName) {
  const scaleIntervals = DIATONIC_SCALES[scaleName] || DIATONIC_SCALES.minor;
  const relativeNote = (midiNote - rootNote + 120) % 12;
  return scaleIntervals.includes(relativeNote);
}

function getNoteNameWithOctave(midiNote) {
  const octave = Math.floor(midiNote / 12) - 1;
  const noteName = NOTE_NAMES[midiNote % 12];
  return `${noteName}${octave}`;
}

function updateDiatonicSessionUI() {
  // Actualizar indicador en la UI si existe
  const diatonicIndicator = document.getElementById("diatonicSessionIndicator");
  if (diatonicIndicator) {
    if (diatonicSessionState.enabled) {
      const rootName = NOTE_NAMES[diatonicSessionState.rootNote];
      diatonicIndicator.textContent = `🎹 ${rootName} ${diatonicSessionState.scale}`;
      diatonicIndicator.classList.add("active");
    } else {
      diatonicIndicator.textContent = "🎹 Free";
      diatonicIndicator.classList.remove("active");
    }
  }
}

// ============================================================================
// === FIN PATTERN BANK Y LONGITUD VARIABLE ===
// ============================================================================

// ============================================================================
// === EXPORTACIONES ===
// ============================================================================

  // Pattern Bank
  window.createEmptyPattern = createEmptyPattern;
  window.normalizePatternStepsArray = normalizePatternStepsArray;
  window.getPatternEntry = getPatternEntry;
  // appendPatternEntry se consumía vía window desde drummer-ai.js (Generar) e
  // import/record de Session View, pero nunca se había exportado → safeCall lo
  // tragaba y los clips no se creaban (no-op silencioso).
  window.appendPatternEntry = appendPatternEntry;
  window.notifyPatternBankMutation = notifyPatternBankMutation;
  window.syncPatternWorkspaceFromSelection = syncPatternWorkspaceFromSelection;
  window.diagnosePatternWorkspace = diagnosePatternWorkspace;
  window.repairPatternWorkspace = repairPatternWorkspace;
  window.initPatternBank = initPatternBank;
  window.syncPatternsFromBank = syncPatternsFromBank;
  window.syncPatternToBank = syncPatternToBank;
  window.syncPatternToActiveArrangementClip = syncPatternToActiveArrangementClip;
  window.selectPattern = selectPattern;
  window.createNewPattern = createNewPattern;
  window.duplicatePattern = duplicatePattern;
  window.deletePattern = deletePattern;
  window.renamePattern = renamePattern;
  window.setPatternColor = setPatternColor;
  window.copyPatternToClipboard = copyPatternToClipboard;
  window.pastePatternFromClipboard = pastePatternFromClipboard;
  window.diagnosePatternBank = diagnosePatternBank;
  window.repairPatternBank = repairPatternBank;
  window.savePatternBankToStorage = savePatternBankToStorage;
  window.loadPatternBankFromStorage = loadPatternBankFromStorage;
  window.renderPatternSelectors = renderPatternSelectors;
  window.updatePatternSelectorUI = updatePatternSelectorUI;
  window.hookPatternChangesToBank = hookPatternChangesToBank;

  // Workspace Integrity
  window.setWorkspaceIntegrityStatus = setWorkspaceIntegrityStatus;
  window.setWorkspaceIntegrityCardSeverity = setWorkspaceIntegrityCardSeverity;
  window.hydrateWorkspaceIntegrityOverview = hydrateWorkspaceIntegrityOverview;
  window.hydrateWorkspaceIntegrityDetailMode = hydrateWorkspaceIntegrityDetailMode;
  window.refreshWorkspaceIntegrityDetailMode = refreshWorkspaceIntegrityDetailMode;
  window.clearWorkspaceIntegrityLog = clearWorkspaceIntegrityLog;
  window.runWorkspaceIntegrityAction = runWorkspaceIntegrityAction;
  window.collectWorkspaceIntegritySnapshot = collectWorkspaceIntegritySnapshot;
  window.runAllSafeWorkspaceRepairs = runAllSafeWorkspaceRepairs;

  // Pattern Length
  window.patternLengthState = patternLengthState;
  window.calculatePatternLCM = calculatePatternLCM;
  window.initPatternLengths = initPatternLengths;
  window.setPatternLength = setPatternLength;
  window.getPatternLengthForTrack = getPatternLengthForTrack;
  window.recreateStepGridForTrack = recreateStepGridForTrack;
  window.renderPatternLengthSelectors = renderPatternLengthSelectors;
  window.updatePatternLengthSelector = updatePatternLengthSelector;

  // Escalas Diatónicas
  window.NOTE_NAMES = NOTE_NAMES;
  window.diatonicSessionState = diatonicSessionState;
  window.isDiatonicSessionEnabled = isDiatonicSessionEnabled;
  window.setDiatonicSession = setDiatonicSession;
  // La misma limpieza la necesita el reroll cuando cambia la TÓNICA: es otro camino por el
  // que el material escrito deja de valer, y no pasa por este setter.
  window.limpiarMaterialDeOtraTonalidad = (motivo) => vaciarLoEscritoEnLaEscalaAnterior('cambio:' + (motivo || '?'), 'ahora');
  window.setAutoComposerScale = setAutoComposerScale;
  window.getScaleNotes = getScaleNotes;
  window.quantizeToScale = quantizeToScale;
  window.isNoteInScale = isNoteInScale;
  window.getNoteNameWithOctave = getNoteNameWithOctave;
  window.updateDiatonicSessionUI = updateDiatonicSessionUI;

  console.log('[PatternSystem] Subsistema cargado (Pattern Bank, Length, Escalas Diatónicas)');

})();
