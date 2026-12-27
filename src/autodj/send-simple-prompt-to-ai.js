/**
 * AUTO-MIGRATED: sendAutoDjSimplePromptToAiChat (Fase 3)
 */
(function() {
  'use strict';

  function sendAutoDjSimplePromptToAiChat() {
    const aiPrompt = buildAutoDjSimplePromptForAi();
    if (typeof PanelDock !== "undefined" && typeof PanelDock.openPanel === "function") {
      PanelDock.openPanel("aichat");
    }
    const input = document.getElementById("aiChatInput");
    if (!input) {
      showToast("Panel IA no disponible en este modo.", { severity: "warn", key: "autodj-simple-ai-missing-input" });
      return;
    }
    input.value = aiPrompt;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (typeof AIMusicCreator !== "undefined" && typeof AIMusicCreator.sendMessage === "function") {
      AIMusicCreator.sendMessage();
      showToast("Prompt enviado al Chat IA", { severity: "ok", key: "autodj-simple-ai-sent" });
      return;
    }
    document.getElementById("aiChatSendBtn")?.click();
  }

  window.sendAutoDjSimplePromptToAiChat = sendAutoDjSimplePromptToAiChat;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] sendAutoDjSimplePromptToAiChat cargado');
})();
