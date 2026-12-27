/**
 * Helpers de despacho de eventos UI y de controles de rango.
 * Migrado del monolito app.js (lote 42).
 *
 * Dependencias globales (definidas en app.js, accesibles por el entorno léxico
 * global compartido entre <script> del mismo documento):
 *   - queuedUiDispatchEvents (const array), queuedUiDispatchRaf (let, se reasigna
 *     desde aquí: la escritura cruzada al binding global funciona en runtime).
 *   - clamp -> window.clamp (src/core/utils.js).
 */
(function () {
  "use strict";

  function flushQueuedUiDispatchEvents() {
    queuedUiDispatchRaf = 0;
    if (queuedUiDispatchEvents.length === 0) return;
    const events = queuedUiDispatchEvents.splice(0, queuedUiDispatchEvents.length);
    events.forEach(({ el, type }) => {
      if (!el || !type) return;
      if (!el.isConnected) return;
      el.dispatchEvent(new Event(type, { bubbles: true }));
    });
  }

  function queueUiElementEvent(el, type = "input") {
    if (!el || !type) return;
    const alreadyQueued = queuedUiDispatchEvents.some((entry) => entry.el === el && entry.type === type);
    if (!alreadyQueued) queuedUiDispatchEvents.push({ el, type });
    if (queuedUiDispatchRaf) return;
    queuedUiDispatchRaf = requestAnimationFrame(flushQueuedUiDispatchEvents);
  }

  // setRangeValueWithInput / nudgeRangeValueWithInput viven ahora en src/core/ajustes-del-motor.js
  // (el AutoDJ escribe el estado). La UI se suscribe: refleja el slider y encola su `input`, con lo
  // que el listener de master-controls escribe el mismo valor (idempotente) y capta la automatización.
  // Para los ids sin entrada en la tabla del motor, el valor actual lo da el propio slider (`leer`).
  if (window.AjustesDelMotor && typeof window.AjustesDelMotor.alAplicar === 'function') {
    const reflejar = (id, valor) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = String(valor);
      queueUiElementEvent(el, "input");
    };
    reflejar.leer = (id) => { const el = document.getElementById(id); return el ? Number(el.value) : NaN; };
    window.AjustesDelMotor.alAplicar(reflejar);
  }

  // --- Texto de estado con throttling (lote 43) ---
  // statusThrottleTimers/statusThrottleNextText son consts Map top-level de app.js
  // (se mutan, no se reasignan): accesibles por el entorno léxico global.
  function setThrottledStatusText(statusKey, applyFn, text, delayMs = 140) {
    if (typeof applyFn !== "function") return;
    statusThrottleNextText.set(statusKey, String(text || ""));
    if (statusThrottleTimers.has(statusKey)) return;
    const timer = window.setTimeout(() => {
      statusThrottleTimers.delete(statusKey);
      const next = String(statusThrottleNextText.get(statusKey) || "");
      statusThrottleNextText.delete(statusKey);
      applyFn(next);
    }, delayMs);
    statusThrottleTimers.set(statusKey, timer);
  }

  window.setThrottledStatusText = setThrottledStatusText;
  window.flushQueuedUiDispatchEvents = flushQueuedUiDispatchEvents;
  window.queueUiElementEvent = queueUiElementEvent;
})();
