/**
 * CAJA NEGRA VISIBLE — HUD de composición del AutoDJ.
 * Muestra, en vivo, QUÉ está decidiendo el motor para la canción actual: género,
 * sección, emoción, escala+tónica, groove de batería (el de [[bases-no-varian]]),
 * recipe y BPM. Es el diferenciador frente a Suno/Mubert/NEURAI (que son cajas negras):
 * aquí la decisión composicional es legible.
 *
 * Autocontenido: estilo inline (sin CSS nuevo), no toca el motor (solo LEE window.state).
 * OPT-IN: no aparece salvo que se pida con window.COMPOSITION_HUD = true (o
 * ?knob=COMPOSITION_HUD=true). Botón "–" para cerrarlo en vivo.
 */
(function () {
  'use strict';
  if (window.__compositionHud) return;

  const PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  let el = null;
  let body = null;
  let lastHudHtml = null;

  function noteName(midi) {
    return Number.isFinite(midi) ? PC[((midi % 12) + 12) % 12] : '—';
  }

  function row(label, val) {
    const v = (val == null || val === '') ? '—' : val;
    return '<div style="display:flex;justify-content:space-between;gap:12px">' +
      '<span style="opacity:.55">' + label + '</span>' +
      '<span style="color:#eafff8;text-align:right">' + v + '</span></div>';
  }

  function build() {
    el = document.createElement('div');
    el.id = 'compositionHud';
    el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9998;' +
      'font:11px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;' +
      'background:rgba(10,14,20,.82);color:#9fe9dd;backdrop-filter:blur(6px);' +
      'border:1px solid rgba(80,220,200,.25);border-radius:8px;padding:8px 11px;' +
      'min-width:200px;max-width:260px;box-shadow:0 4px 18px rgba(0,0,0,.45)';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;' +
      'gap:8px;margin-bottom:5px;font-weight:700;letter-spacing:.05em;color:#cffaf0';
    const titulo = document.createElement('span');
    titulo.textContent = '▣ COMPOSICIÓN';
    const close = document.createElement('button');
    close.textContent = '–';
    close.title = 'Ocultar este panel';
    close.setAttribute('aria-label', 'Ocultar panel de composición');
    close.style.cssText = 'background:none;border:none;color:#9fe9dd;cursor:pointer;' +
      'font-size:15px;line-height:1;padding:0 3px';
    close.addEventListener('click', () => { window.COMPOSITION_HUD = false; if (el) el.style.display = 'none'; });
    head.appendChild(titulo);
    head.appendChild(close);
    body = document.createElement('div');
    el.appendChild(head);
    el.appendChild(body);
    document.body.appendChild(el);
  }

  function tick() {
    // Misma forma que start(): opt-in. El botón "–" lo pone a false y esto lo oculta.
    if (window.COMPOSITION_HUD !== true) { if (el) el.style.display = 'none'; return; }
    const S = window.state;
    if (!S) return;
    if (!el) build();
    el.style.display = 'block';
    // Atenuado cuando el AutoDJ no compone (los valores son del último estado).
    el.style.opacity = S.autoComposerEnabled ? '1' : '0.5';

    const g = S.autoComposerSongGroove;
    const grooveTxt = g
      ? (g.hatStyle
        + (Number.isFinite(g.hatRotate) && g.hatRotate ? (' r' + g.hatRotate) : '')
        + (g.hatDensityDelta ? (' ' + (g.hatDensityDelta > 0 ? '+' : '') + g.hatDensityDelta) : ''))
      : null;
    const scaleRaw = S.autoComposerSongScale
      || (S.autoComposerScale && S.autoComposerScale !== 'profile' ? S.autoComposerScale : null);
    const tonica = noteName(S.autoComposerPhraseRoot);
    const escala = scaleRaw ? (tonica + ' ' + scaleRaw) : (tonica !== '—' ? tonica : null);

    const html =
      row('género', S.autoComposerGenre) +
      row('sección', S.autoComposerMacroPhase) +
      row('emoción', S.autoComposerSongEmotion) +
      row('escala', escala) +
      row('groove', grooveTxt) +
      row('recipe', S.autoComposerSongRecipe ? S.autoComposerSongRecipe.name : null) +
      row('BPM', Math.round(S.bpm || 0) || null);
    // Solo reescribir si cambió: innerHTML incondicional cada tick = reflow gratuito
    // permanente (se notaba en móviles de gama baja).
    if (html !== lastHudHtml) {
      lastHudHtml = html;
      body.innerHTML = html;
    }
  }

  function start() {
    // OPT-IN EN TODAS PARTES (2026-09-05, a petición del usuario: "un panel con texto verde
    // en la esquina inferior izquierda, lo puedes quitar"). Nació encendido por defecto en
    // escritorio como escaparate —"la decisión composicional es legible", frente a las cajas
    // negras—, pero se come una esquina de la pantalla en TODAS las sesiones de escucha, y
    // hoy es redundante: la pestaña MÚSICA del panel de diagnóstico da lo mismo y más, sin
    // ocupar sitio hasta que la abres. La herramienta no se borra; deja de imponerse.
    // Encenderlo: window.COMPOSITION_HUD = true, o ?knob=COMPOSITION_HUD=true en la URL.
    // (En móvil, además, quedaba tapado por la fachada mobile-dj y costaba un reflow cada
    // 800 ms en gama baja; con el opt-in general ese caso ya está cubierto por esta línea.)
    if (window.COMPOSITION_HUD !== true) return;
    build();
    tick();
    setInterval(tick, 800);
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[CompositionHud] cargado');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  window.__compositionHud = { tick };
})();
