/**
 * AUTO-MIGRATED: reconnectMasterToneChain (Fase 3)
 */
(function() {
  'use strict';

  function reconnectMasterToneChain(opciones) {
    if (!driveNode || !masterFuzzNode) return;
    // { siCambia: true } (02-10): no reconectar en caliente si ya está así (cada fase lo pedía).
    const conectada = reconnectMasterToneChain.conectada;
    if (opciones && opciones.siCambia && conectada && conectada.drive === driveNode && conectada.ecualizador === Boolean(state.masterEqEnabled)) return;
    // El nodo de AIRE (highshelf ~13kHz) va SIEMPRE en la cadena, lo abra o no el EQ
    // master: es el "sheen" pro de fábrica. Si por algún motivo no existe, la cadena
    // cae con elegancia al comportamiento anterior (conexión directa al fuzz).
    const airNode = (typeof masterAirNode !== 'undefined' && masterAirNode) ? masterAirNode : null;
    const toneChainTail = airNode || masterFuzzNode; // dónde entra el tono antes del aire/fuzz
    try {
      driveNode.disconnect();
    } catch {}
    try {
      masterEqLowNode?.disconnect();
    } catch {}
    try {
      masterEqMidNode?.disconnect();
    } catch {}
    try {
      masterEqHighNode?.disconnect();
    } catch {}
    try {
      airNode?.disconnect();
    } catch {}
    if (airNode) airNode.connect(masterFuzzNode);
    // Cómo queda conectada (02-10): setMasterEqEnabled no vuelve a reconectar en caliente si nada cambió.
    reconnectMasterToneChain.conectada = { drive: driveNode, ecualizador: Boolean(state.masterEqEnabled) };
    if (state.masterEqEnabled && masterEqLowNode && masterEqMidNode && masterEqHighNode) {
      driveNode.connect(masterEqLowNode);
      masterEqLowNode.connect(masterEqMidNode);
      masterEqMidNode.connect(masterEqHighNode);
      masterEqHighNode.connect(toneChainTail);
      return;
    }
    driveNode.connect(toneChainTail);
  }

  window.reconnectMasterToneChain = reconnectMasterToneChain;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] reconnectMasterToneChain cargado');
})();
