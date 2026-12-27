/**
 * AUTO-MIGRATED: refreshPerformanceMonitorHubUi (Fase 3)
 */
(function() {
  'use strict';

  function refreshPerformanceMonitorHubUi() {
    const audioBtn = document.getElementById("monitorHubAudioBtn");
    const cpuBtn = document.getElementById("monitorHubCpuBtn");
    const guardBtn = document.getElementById("monitorHubGuardBtn");
    const audioGroup = document.getElementById("monitorHubAudioGroup");
    const cpuGroup = document.getElementById("monitorHubCpuGroup");
    const guardGroup = document.getElementById("monitorHubGuardGroup");
    const tab = ["audio", "cpu", "guard"].includes(performanceMonitorHubTab) ? performanceMonitorHubTab : "audio";
    performanceMonitorHubTab = tab;
    if (audioBtn) audioBtn.textContent = "Audio";
    if (cpuBtn) cpuBtn.textContent = "Sistema";
    if (guardBtn) guardBtn.textContent = "Protección";
    if (audioBtn) audioBtn.classList.toggle("active", tab === "audio");
    if (cpuBtn) cpuBtn.classList.toggle("active", tab === "cpu");
    if (guardBtn) guardBtn.classList.toggle("active", tab === "guard");
    if (audioGroup) audioGroup.hidden = tab !== "audio";
    if (cpuGroup) cpuGroup.hidden = tab !== "cpu";
    if (guardGroup) guardGroup.hidden = tab !== "guard";
  }

  window.refreshPerformanceMonitorHubUi = refreshPerformanceMonitorHubUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshPerformanceMonitorHubUi cargado');
})();
