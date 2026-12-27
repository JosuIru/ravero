/**
 * ONBOARDING MÍNIMO DE PRIMER USO — "la app parece un laboratorio" (auditoría UX).
 *
 * La primera vez (y solo la primera: localStorage) una tarjeta discreta explica
 * el flujo esencial en 3 pasos: elegir género → play → dejarse llevar. Se cierra
 * con el botón, con Escape, o sola al pulsar play (el mejor onboarding es que el
 * usuario ya lo haya conseguido). No usa modales del navegador ni bloquea nada.
 * Reset: localStorage.removeItem('mmOnboarded').
 */
(function () {
  'use strict';

  const YA_VISTO = 'mmOnboarded';

  function mostrar() {
    try { if (localStorage.getItem(YA_VISTO)) return; } catch (e) { return; }
    // Con la portada (o la fachada estrecha) delante, la tarjeta nacía oculta bajo ella sin poder cerrarse y asomaba
    // al pasar al Estudio, encima del asistente de bienvenida, que ya espera a ese momento. La portada se explica
    // sola: se da por vista.
    const clases = document.body.classList;
    if (clases.contains('sm-active') || clases.contains('mdj-active')) {
      try { localStorage.setItem(YA_VISTO, '1'); } catch (e) { window.RedDeFallos?.anotar(e, 'tarjeta de primer uso'); }
      return;
    }

    const tarjeta = document.createElement('div');
    tarjeta.id = 'firstRunHint';
    tarjeta.setAttribute('role', 'dialog');
    tarjeta.style.cssText = [
      'position:fixed', 'left:50%', 'top:18%', 'transform:translateX(-50%)',
      'z-index:9500', 'max-width:min(420px,92vw)', 'padding:20px 22px',
      'border-radius:14px', 'background:rgba(8,22,30,0.97)',
      'border:1px solid rgba(42,247,178,0.45)',
      'box-shadow:0 8px 40px rgba(0,0,0,0.55)',
      'color:#eafff8', 'font:400 14px/1.55 "Space Grotesk",system-ui,sans-serif',
    ].join(';');
    tarjeta.innerHTML = [
      '<div style="font-size:17px;font-weight:700;margin-bottom:10px;color:#2af7b2">🎛️ Música infinita en 3 pasos</div>',
      '<ol style="margin:0 0 14px;padding-left:20px">',
      '<li style="margin-bottom:6px"><strong>Elige un género</strong> en el selector (o déjalo rotar solo).</li>',
      '<li style="margin-bottom:6px">Pulsa <strong>▶ Play</strong> — la música se compone sola, sin fin.</li>',
      '<li>Ajusta <strong>energía e intensidad</strong> a tu gusto; cambia de género cuando quieras.</li>',
      '</ol>',
      '<button id="firstRunHintOk" style="width:100%;padding:9px 0;border:none;border-radius:8px;background:linear-gradient(135deg,#2af7b2,#00d3ff);color:#04222b;font:700 14px \'Space Grotesk\',sans-serif;cursor:pointer">¡Vamos! ▶</button>',
    ].join('');
    document.body.appendChild(tarjeta);

    const cerrar = () => {
      try { localStorage.setItem(YA_VISTO, '1'); } catch (e) { /* privado */ }
      tarjeta.remove();
      document.removeEventListener('keydown', porTecla);
      playBtn?.removeEventListener('click', cerrar);
    };
    const porTecla = (ev) => { if (ev.key === 'Escape') cerrar(); };
    const playBtn = document.getElementById('playBtn');
    document.getElementById('firstRunHintOk')?.addEventListener('click', cerrar);
    document.addEventListener('keydown', porTecla);
    // El mejor cierre: el usuario ya pulsó play (objetivo conseguido).
    playBtn?.addEventListener('click', cerrar);
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(mostrar, 800);
  else document.addEventListener('DOMContentLoaded', () => setTimeout(mostrar, 800));
})();
