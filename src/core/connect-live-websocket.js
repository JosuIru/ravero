/**
 * AUTO-MIGRATED: connectLiveWebSocket (Fase 3)
 */
(function() {
  'use strict';

  function connectLiveWebSocket() {
    const input = document.getElementById("liveWsUrl");
    const rawUrl = input?.value?.trim() || "";
    if (!rawUrl) {
      updateLiveControlStatus("URL WS vacia", true);
      return;
    }
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") {
        updateLiveControlStatus("URL debe ser ws:// o wss://", true);
        return;
      }
    } catch {
      updateLiveControlStatus("URL WS invalida", true);
      return;
    }
  
    disconnectLiveWebSocket();
    const ws = new WebSocket(rawUrl);
    externalLiveControl.ws = ws;
    externalLiveControl.wsUrl = rawUrl;
    updateLiveControlStatus("conectando...");
  
    ws.onopen = () => {
      const btn = document.getElementById("liveWsConnectBtn");
      if (btn) {
        btn.textContent = tUi("wsDisconnect");
        btn.classList.add("active");
      }
      updateLiveControlStatus("WS conectado");
    };
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleLiveControlMessage(data);
      } catch {
        updateLiveControlStatus("mensaje WS invalido", true);
      }
    };
    ws.onerror = () => {
      updateLiveControlStatus("error WS", true);
    };
    ws.onclose = () => {
      const btn = document.getElementById("liveWsConnectBtn");
      if (btn) {
        btn.textContent = tUi("wsConnect");
        btn.classList.remove("active");
      }
      externalLiveControl.ws = null;
      updateLiveControlStatus("WS desconectado");
    };
  }

  // Cierra y limpia el WebSocket de control en vivo (handlers + botón UI). [lote 132]
  function disconnectLiveWebSocket() {
    if (!externalLiveControl.ws) return;
    externalLiveControl.ws.onopen = null;
    externalLiveControl.ws.onclose = null;
    externalLiveControl.ws.onerror = null;
    externalLiveControl.ws.onmessage = null;
    externalLiveControl.ws.close();
    externalLiveControl.ws = null;
    const btn = document.getElementById("liveWsConnectBtn");
    if (btn) {
      btn.textContent = tUi("wsConnect");
      btn.classList.remove("active");
    }
  }

  window.connectLiveWebSocket = connectLiveWebSocket;
  window.disconnectLiveWebSocket = disconnectLiveWebSocket;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] connectLiveWebSocket cargado');
})();
