/**
 * PANEL DE CALIDAD SONORA — auditor in-app + A/B perceptivo (ideas 2+7 del
 * roadmap 2026-07-05). Lleva a UI la infraestructura que ya existía:
 *
 *  - window.auditAudibleGenre (audible-genre-auditor.js): mide el MÁSTER real
 *    post-limiter — LUFS, crest, silencio, clipping, densidad, repetición,
 *    espectro — con sus warnings/veredicto.
 *  - window.quienSono (trigger-one-shot.js): qué samples/bancos sonaron.
 *  - window.AuditCompareCore (audit-compare-core.js): las MISMAS tolerancias
 *    que el eval:compare headless — un solo criterio de regresión.
 *
 * Flujo: elegir género (o "lo que suena") → Auditar → guardar como A → cambiar
 * lo que sea → Auditar → guardar como B → veredicto por métrica + "me quedo
 * con A/B" (decisión registrada en localStorage NGM_AB_DECISIONS con contexto).
 */
(function () {
  'use strict';

  const LS_KEY = 'NGM_AB_DECISIONS';
  let resultA = null;
  let resultB = null;
  let ultimo = null;
  let auditando = false;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function opcionesGenero() {
    const sel = document.getElementById('autoComposerGenre');
    const actual = (window.state && window.state.autoComposerGenre) || '';
    let ops = '<option value="">— lo que está sonando —</option>';
    if (sel) {
      for (const o of sel.options) {
        ops += `<option value="${esc(o.value)}"${o.value === actual ? ' selected' : ''}>${esc(o.textContent)}</option>`;
      }
    }
    return ops;
  }

  function tablaMetricas(m) {
    const filas = [
      ['LUFS (percibido)', m.lufs], ['nivel medio (dB)', m.meanDb], ['pico (dB)', m.peakDb],
      ['crest (dB)', m.crestDb], ['silencio %', m.silencePct], ['clipping %', m.clippingPct],
      ['ataques/s', m.onsetsPerSecond], ['repetición', `${m.repetitionPeak} @ ${m.repetitionLagSeconds}s`],
      ['centroide (Hz)', m.spectralCentroidHz], ['rango espectral (Hz)', m.spectralRangeHz],
    ];
    const warns = (m.warnings || []).map((w) => `<li>⚠ ${esc(w)}</li>`).join('');
    return `<p><strong>${esc(m.genre || '(actual)')}</strong> — veredicto <strong>${esc(m.verdict)}</strong></p>
      <table class="sq-tabla">${filas.map(([k, v]) => `<tr><td>${k}</td><td class="sq-v">${esc(v)}</td></tr>`).join('')}</table>
      ${warns ? `<ul class="sq-warns">${warns}</ul>` : ''}`;
  }

  function tablaQuienSono() {
    const hits = typeof window.quienSono === 'function' ? window.quienSono(20) : [];
    if (!hits.length) return '<p class="sq-dim">Sin samples reales en los últimos 20s (¿synth puro o parado?).</p>';
    const filas = hits.slice(0, 14).map((h) =>
      `<tr><td>${esc(h.banco || '?')}</td><td>${esc(h.nota ?? '')}</td><td>${esc(h.semitonos ?? 0)}st ${esc(h.sospechoso || '')}</td><td class="sq-dim">${esc(h.wav || '')}</td></tr>`).join('');
    return `<table class="sq-tabla"><tr><th>banco</th><th>nota</th><th>stretch</th><th>sample</th></tr>${filas}</table>`;
  }

  function tablaComparacion() {
    if (!resultA || !resultB) return '<p class="sq-dim">Guarda un resultado como A y otro como B para comparar.</p>';
    const core = window.AuditCompareCore;
    if (!core) return '<p>⚠ AuditCompareCore no disponible.</p>';
    const { rows, worst } = core.compareMetrics(resultA, resultB);
    const COLOR = { ok: '#2af7b2', aviso: '#ffd25c', cambio: '#ffd25c', mejora: '#7de8ff', regresion: '#ff5d7d' };
    const filas = rows.map((r) =>
      `<tr><td>${esc(r.label)}</td><td class="sq-v">${r.before}</td><td class="sq-v">${r.after}</td>
       <td class="sq-v" style="color:${COLOR[r.klass]}">${r.delta > 0 ? '+' : ''}${r.delta} ${r.klass.toUpperCase()}</td></tr>`).join('');
    return `<p>A: <strong>${esc(resultA.genre || '?')}</strong> · B: <strong>${esc(resultB.genre || '?')}</strong>
      — global: <strong style="color:${COLOR[worst]}">${worst.toUpperCase()}</strong>
      <span class="sq-dim">(mismos umbrales que eval:compare)</span></p>
      <table class="sq-tabla"><tr><th>métrica</th><th>A</th><th>B</th><th>Δ B−A</th></tr>${filas}</table>`;
  }

  function registrarDecision(eleccion) {
    if (!resultA || !resultB) return;
    let log = [];
    try { log = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { /* corrupto: se reinicia */ }
    log.push({
      fecha: new Date().toISOString().slice(0, 16),
      eleccion,
      generoA: resultA.genre || null, generoB: resultB.genre || null,
      lufsA: resultA.lufs, lufsB: resultB.lufs,
      veredictoA: resultA.verdict, veredictoB: resultB.verdict,
    });
    try { localStorage.setItem(LS_KEY, JSON.stringify(log.slice(-100))); } catch { /* lleno: da igual */ }
    if (typeof window.showToast === 'function') {
      window.showToast(`Decisión registrada: me quedo con ${eleccion} (${log.length} en el historial)`, { severity: 'success' });
    }
  }

  function estadoAudio() {
    const ctx = window.audioCtx;
    if (!ctx) return '⚠ Audio sin inicializar — dale al play primero.';
    if (ctx.state !== 'running') return `⚠ AudioContext ${ctx.state} — dale al play.`;
    if (!(window.state && window.state.playing)) return '⚠ El transporte no está sonando — el auditor mide lo que SUENA.';
    return '✓ Sonando — listo para auditar.';
  }

  // SINGLETON: createManagedModal APILA modales y este panel no tenía cierre →
  // cada click del botón 🎧 añadía un panel más ("hay tres paneles repetidos").
  // Guardamos el close del abierto y lo cerramos antes de abrir otro.
  let cerrarPanelAbierto = null;

  function openSoundQualityPanel() {
    if (typeof window.createManagedModal !== 'function') {
      if (typeof window.showToast === 'function') window.showToast('createManagedModal no disponible', { severity: 'warning' });
      return;
    }
    if (typeof cerrarPanelAbierto === 'function') { try { cerrarPanelAbierto(); } catch (e) { window.RedDeFallos?.anotar(e, 'sound-quality-panel.js · openSoundQualityPanel'); /* ya cerrado */ } }
    cerrarPanelAbierto = null;
    document.querySelectorAll('.sound-quality-modal').forEach((huerfano) => huerfano.remove());
    const html = `
      <div class="sq-panel">
        <div class="sq-cabecera"><h3>Calidad sonora — auditor + A/B</h3><button id="sqCerrar" class="btn" title="Cerrar">✕</button></div>
        <p id="sqEstado" class="sq-dim">${estadoAudio()}</p>
        <div class="sq-controls">
          <select id="sqGenero">${opcionesGenero()}</select>
          <label>seg <input id="sqSecs" type="number" min="6" max="60" value="12" /></label>
          <button id="sqAuditar" class="btn">Auditar</button>
          <button id="sqStems" class="btn" title="Mezcla por buses: drums / música / lead por separado">Stems</button>
          <button id="sqGuardarA" class="btn" disabled>→ A</button>
          <button id="sqGuardarB" class="btn" disabled>→ B</button>
        </div>
        <div id="sqResultado"><p class="sq-dim">El auditor mide el máster real (post-limiter) durante N segundos con el mismo motor que eval:render.</p></div>
        <h4>Stems (buses por separado)</h4>
        <div id="sqStemsOut"><p class="sq-dim">Mide drums/música/lead a la vez y avisa de desequilibrios (bajo enterrado, lead ausente, colchón que tapa).</p></div>
        <h4>Qué sonó (samples reales, 20s)</h4>
        <div id="sqQuien">${tablaQuienSono()}</div>
        <h4>Comparación A/B</h4>
        <div id="sqComparacion">${tablaComparacion()}</div>
        <div class="sq-controls">
          <button id="sqQuedoA" class="btn" disabled>Me quedo con A</button>
          <button id="sqQuedoB" class="btn" disabled>Me quedo con B</button>
        </div>
        <style>
          .sq-panel{max-width:620px;max-height:80vh;overflow-y:auto;padding:6px 4px}
          .sq-cabecera{display:flex;justify-content:space-between;align-items:center;gap:8px}
          .sq-cabecera .btn{padding:2px 9px;flex:0 0 auto}
          .sq-panel h3{margin:0 0 6px}.sq-panel h4{margin:14px 0 6px;color:#9bc7be}
          .sq-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}
          .sq-controls select{max-width:220px}.sq-controls input{width:56px}
          .sq-tabla{width:100%;border-collapse:collapse;font-size:.82rem}
          .sq-tabla td,.sq-tabla th{padding:3px 8px;border-bottom:1px solid rgba(154,255,228,.14);text-align:left}
          .sq-v{font-weight:700;white-space:nowrap}.sq-dim{color:#9bc7be;font-size:.82rem}
          .sq-warns{color:#ffd25c;font-size:.82rem;margin:6px 0;padding-left:18px}
        </style>
      </div>`;
    window.createManagedModal({
      html,
      className: 'modal sound-quality-modal',
      setup: (modal, addListener, close) => {
        const $ = (id) => modal.querySelector('#' + id);
        cerrarPanelAbierto = close;
        addListener($('sqCerrar'), 'click', () => { cerrarPanelAbierto = null; close(); });
        const refrescarBotones = () => {
          $('sqGuardarA').disabled = !ultimo;
          $('sqGuardarB').disabled = !ultimo;
          $('sqQuedoA').disabled = !(resultA && resultB);
          $('sqQuedoB').disabled = !(resultA && resultB);
          $('sqComparacion').innerHTML = tablaComparacion();
        };
        addListener($('sqAuditar'), 'click', async () => {
          if (auditando || typeof window.auditAudibleGenre !== 'function') return;
          auditando = true;
          $('sqEstado').textContent = estadoAudio();
          const secs = Math.max(6, Math.min(60, Number($('sqSecs').value) || 12));
          const genero = $('sqGenero').value || null;
          $('sqAuditar').disabled = true;
          $('sqResultado').innerHTML = `<p class="sq-dim">Auditando ${secs}s${genero ? ` de ${esc(genero)}` : ''}… (mide en vivo, no cierres)</p>`;
          try {
            ultimo = await window.auditAudibleGenre(genero, secs);
            $('sqResultado').innerHTML = tablaMetricas(ultimo);
            $('sqQuien').innerHTML = tablaQuienSono();
          } catch (e) {
            ultimo = null;
            $('sqResultado').innerHTML = `<p>✗ ${esc(e && e.message)}</p>`;
          }
          $('sqAuditar').disabled = false;
          auditando = false;
          refrescarBotones();
        });
        addListener($('sqStems'), 'click', async () => {
          if (typeof window.auditAudibleStems !== 'function') return;
          const secs = Math.max(6, Math.min(60, Number($('sqSecs').value) || 12));
          $('sqStems').disabled = true;
          $('sqStemsOut').innerHTML = `<p class="sq-dim">Midiendo buses ${secs}s…</p>`;
          try {
            const r = await window.auditAudibleStems(secs);
            const filas = Object.entries(r.stems).map(([k, v]) =>
              `<tr><td>${esc(k)}</td><td class="sq-v">${v.meanDb}</td><td class="sq-v">${v.peakDb}</td><td>${v.silencePct}%</td><td>${v.onsetsPerSecond}/s</td><td>${v.centroidHz}Hz</td></tr>`).join('');
            const avisos = (r.avisos || []).map((a) => `<li>⚠ ${esc(a)}</li>`).join('');
            $('sqStemsOut').innerHTML = `<p>veredicto <strong>${esc(r.verdict)}</strong></p>
              <table class="sq-tabla"><tr><th>stem</th><th>medio dB</th><th>pico dB</th><th>silencio</th><th>ataques</th><th>centroide</th></tr>${filas}</table>
              ${avisos ? `<ul class="sq-warns">${avisos}</ul>` : ''}`;
          } catch (e) {
            $('sqStemsOut').innerHTML = `<p>✗ ${esc(e && e.message)}</p>`;
          }
          $('sqStems').disabled = false;
        });
        addListener($('sqGuardarA'), 'click', () => { resultA = ultimo; refrescarBotones(); });
        addListener($('sqGuardarB'), 'click', () => { resultB = ultimo; refrescarBotones(); });
        addListener($('sqQuedoA'), 'click', () => registrarDecision('A'));
        addListener($('sqQuedoB'), 'click', () => registrarDecision('B'));
        refrescarBotones();
      },
    });
  }

  window.openSoundQualityPanel = openSoundQualityPanel;
})();
