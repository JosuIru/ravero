/**
 * DIRECTOR UI — el mando del director en UN sitio (2026-09-08, "separar mando de diagnóstico").
 * ============================================================================
 * Plan manual (modo autor), sesión de DJ, suite y mando en vivo vivían en la pestaña AUTOR del
 * panel de diagnóstico, que es donde se MIDE, no donde se MANDA. Este módulo pinta ese mando
 * con la piel Ravero en cualquier contenedor: el cajón 🎼 DIRECTOR de la portada y la pestaña
 * DIRECTOR del panel (para quien trabaja desde la mesa). Un solo HTML, un solo manejador.
 *
 * Reglas: nada de onclick en cadenas; acciones por `data-accion` delegadas. El refresco periódico
 * NO pisa el cuadro del plan si se está editando. Solo llama a PlanDeCancion / PlanDeSesion /
 * Suite; no toca el motor por su cuenta.
 *
 * Namespace único: window.DirectorUI = { html, montarEn, refrescarTodos, desmontar }.
 */
(function () {
  'use strict';

  const montados = new Map();   // idContenedor → { conEmpujes }
  let temporizador = null;

  function esc(texto) {
    return String(texto == null ? '' : texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function textoDelPlan() {
    const PC = window.PlanDeCancion;
    if (!PC) return { texto: '', origen: 'sin director' };
    const manual = typeof PC.leerManual === 'function' ? PC.leerManual() : null;
    if (manual) return { texto: JSON.stringify(manual, null, 1), origen: 'manual' };
    const delDirector = typeof PC.comoManual === 'function' ? PC.comoManual() : null;
    if (delDirector) return { texto: JSON.stringify(delDirector, null, 1), origen: 'cancion' };
    return { texto: '', origen: 'sin cancion' };
  }

  /** HTML del mando. `opciones.conEmpujes` añade la fila de empujes (el panel; la portada ya los tiene).
   *  `opciones.sinDecir` quita «Dile algo» (la portada lo tiene a la vista, fuera del cajón, desde el 12-15). */
  function html(opciones) {
    const o = opciones || {};
    const PC = window.PlanDeCancion; const PS = window.PlanDeSesion; const SU = window.Suite;
    const plan = textoDelPlan();
    const resumenPlan = PC && typeof PC.resumen === 'function' ? PC.resumen() : null;
    const resumenSesion = PS && typeof PS.resumen === 'function' ? PS.resumen() : null;
    const resumenSuite = SU && typeof SU.resumen === 'function' ? SU.resumen() : null;
    const ayudaPlan = plan.origen === 'manual' ? 'Tu plan manual está ACTIVO: edítalo y vuelve a componer.'
      : plan.origen === 'cancion' ? 'El cuadro trae el plan de la canción que suena, listo para retocar.'
        : 'Arranca una canción y aquí aparecerá su plan.';
    return '<div class="rv-director">'
      // DECIRLE ALGO (2026-09-09): la vía rápida, arriba del todo. Los botones de abajo siguen
      // siendo el camino exacto; esto es para cuando sabes lo que quieres y no dónde está el
      // botón — y sobre todo para el móvil, donde no hay consola donde escribir knobs.
      + (window.DecirleAlgo && !o.sinDecir ? '<div class="rv-seccion"><div class="rv-titulo">Dile algo</div>'
        + '<p class="rv-nota">Como al pinchadiscos, al oído: «más oscuro», «quita el bombo», «que vuelva lo de antes», «tengo 40 minutos», «qué está sonando».</p>'
        + '<div class="rv-fila"><input type="text" class="rv-campo rv-decir" placeholder="dile algo…" autocomplete="off" '
        + 'style="flex:1 1 220px;min-width:0">'
        + '<button type="button" class="rv-boton rv-boton--primario" data-accion="decir">decir</button>'
        + '<span class="rv-chip rv-decir-eco" hidden></span></div></div>' : '')
      + '<div class="rv-seccion"><div class="rv-titulo">Plan de la canción</div>'
      + '<p class="rv-nota">' + esc(resumenPlan || '—') + '</p>'
      + '<p class="rv-nota">' + esc(ayudaPlan) + ' Campos: forma · climax (0-1 o compás) · eventos [{en, tipo: redoble|bombo|tartamudeo|silencio}] · subida (false o {semitonos, en}) · invitado (false o {track, banco, en, hasta}) · densidad {intro…outro: 0-1} · emocion · tema ("1:2 3:2 5:4 / 4:2 3:2 1:4").</p>'
      + '<textarea class="rv-campo rv-plan-txt" rows="12" data-origen="' + plan.origen + '">' + esc(plan.texto) + '</textarea>'
      + '<div class="rv-fila"><button type="button" class="rv-boton rv-boton--primario" data-accion="componer">componer con este plan</button>'
      + '<button type="button" class="rv-boton" data-accion="auto">volver al director automático</button>'
      + (plan.origen === 'manual' ? '<span class="rv-chip rv-chip--vivo">plan manual activo</span>' : '') + '</div></div>'
      + (o.conEmpujes ? '<div class="rv-seccion"><div class="rv-titulo">Mando en vivo</div>'
        + '<p class="rv-nota">Se cumple en la frontera de frase siguiente.</p>'
        + '<div class="rv-fila"><button type="button" class="rv-boton" data-accion="empuje" data-tipo="drop">🔥 dame el drop</button>'
        + '<button type="button" class="rv-boton" data-accion="empuje" data-tipo="tema">🎵 cambia el tema</button>'
        + '<button type="button" class="rv-boton" data-accion="empuje" data-tipo="energia">⚡ más energía</button>'
        + '<span class="rv-chip rv-empuje-eco" hidden></span></div></div>' : '')
      + '<div class="rv-seccion"><div class="rv-titulo">Sesión de DJ</div>'
      + '<p class="rv-nota">' + esc(resumenSesion || 'Sin sesión: rotación libre. Con sesión, la noche tiene warmup, prime time y closing.') + '</p>'
      + '<div class="rv-fila">' + [60, 120, 180].map((m) => '<button type="button" class="rv-boton" data-accion="sesion" data-min="' + m + '">' + m + ' min</button>').join('')
      + '<button type="button" class="rv-boton rv-boton--quieto" data-accion="pararSesion">parar sesión</button></div></div>'
      + '<div class="rv-seccion"><div class="rv-titulo">Suite</div>'
      + '<p class="rv-nota">' + esc(resumenSuite || 'Sin suite: canciones sueltas. La suite encadena tres movimientos del género que suena con el mismo tema, tónicas I → V → I y tempo por movimiento.') + '</p>'
      + '<div class="rv-fila"><button type="button" class="rv-boton" data-accion="suite">suite de 3 movimientos</button>'
      + '<button type="button" class="rv-boton rv-boton--quieto" data-accion="pararSuite">parar suite</button></div></div>'
      + '</div>';
  }

  function areaEnEdicion(contenedor) {
    const area = contenedor && contenedor.querySelector('.rv-plan-txt');
    return !!(area && (document.activeElement === area || area.dataset.editado === '1'));
  }

  function pintar(contenedor, opciones) {
    if (!contenedor) return false;
    if (areaEnEdicion(contenedor)) return false;   // no pisar lo que se escribe
    contenedor.innerHTML = html(opciones);
    return true;
  }

  function manejar(evento) {
    const boton = evento.target.closest('[data-accion]');
    if (!boton) return;
    const contenedor = boton.closest('.rv-director');
    const PC = window.PlanDeCancion; const PS = window.PlanDeSesion; const SU = window.Suite;
    const accion = boton.dataset.accion;
    try {
      if (accion === 'componer' && PC) {
        const area = contenedor.querySelector('.rv-plan-txt');
        PC.fijarManualDesdeTexto(area ? area.value : '');
        if (area) area.dataset.editado = '0';
      } else if (accion === 'auto' && PC) {
        PC.fijarManual(null);
        const area = contenedor.querySelector('.rv-plan-txt'); if (area) area.dataset.editado = '0';
      } else if (accion === 'empuje' && PC) {
        const r = PC.empujar(boton.dataset.tipo);
        const eco = contenedor.querySelector('.rv-empuje-eco');
        if (eco) {
          eco.hidden = false;
          eco.textContent = !r || r.sinEfecto ? (r && r.sinEfecto ? r.sinEfecto : 'sin canción') : (r.enBar !== undefined ? 'llega en el compás ' + r.enBar : 'subiendo la energía');
          setTimeout(() => { eco.hidden = true; }, 2500);
        }
        return;   // los empujes no redibujan: el eco basta
      } else if (accion === 'decir' && window.DecirleAlgo) {
        const caja = contenedor.querySelector('.rv-decir');
        const r = window.DecirleAlgo.decir(caja ? caja.value : '');
        const eco = contenedor.querySelector('.rv-decir-eco');
        if (eco) {
          eco.hidden = false;
          eco.textContent = (r.ok ? '✓ ' : '· ') + r.hecho;
          // Lo que no se entiende se queda escrito, para corregirlo sin volver a teclear.
          if (r.ok && caja) caja.value = '';
        }
        return;   // no redibuja: borraría el eco que acaba de aparecer
      } else if (accion === 'sesion' && PS) PS.iniciar({ minutos: Number(boton.dataset.min) || 120 });
      else if (accion === 'pararSesion' && PS) PS.parar();
      else if (accion === 'suite' && SU) SU.iniciar({ movimientos: 3 });
      else if (accion === 'pararSuite' && SU) SU.parar();
    } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorUI.' + accion); }
    refrescarTodos(true);
  }

  function marcarEdicion(evento) {
    const area = evento.target.closest('.rv-plan-txt');
    if (area) area.dataset.editado = '1';
  }

  function refrescarTodos(forzar) {
    for (const [id, opciones] of montados) {
      const contenedor = document.getElementById(id);
      if (!contenedor) { montados.delete(id); continue; }
      if (!forzar && contenedor.offsetParent === null) continue;   // plegado u oculto: no gastar
      pintar(contenedor, opciones);
    }
    if (window.PanelDiagnostico && typeof window.PanelDiagnostico.refrescar === 'function' && forzar) {
      try { window.PanelDiagnostico.refrescar(); } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorUI.refrescarPanel'); }
    }
    if (montados.size && !temporizador) temporizador = setInterval(() => refrescarTodos(false), 5000);
    if (!montados.size && temporizador) { clearInterval(temporizador); temporizador = null; }
  }

  /** Monta el mando en el contenedor con ese id (idempotente) y lo mantiene al día. */
  function montarEn(idContenedor, opciones) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return false;
    if (!montados.has(idContenedor)) {
      contenedor.addEventListener('click', manejar);
      contenedor.addEventListener('input', marcarEdicion);
      // Enter en la caja de "dile algo" = pulsar decir. En el móvil es LA forma de enviar:
      // el botón obliga a cerrar el teclado y volver a apuntar.
      contenedor.addEventListener('keydown', (evento) => {
        if (evento.key !== 'Enter' || !evento.target.classList.contains('rv-decir')) return;
        evento.preventDefault();
        const boton = contenedor.querySelector('[data-accion="decir"]');
        if (boton) boton.click();
      });
    }
    montados.set(idContenedor, opciones || {});
    pintar(contenedor, opciones);
    refrescarTodos(false);
    return true;
  }

  function desmontar(idContenedor) {
    const contenedor = document.getElementById(idContenedor);
    if (contenedor) { contenedor.removeEventListener('click', manejar); contenedor.removeEventListener('input', marcarEdicion); }
    montados.delete(idContenedor);
    refrescarTodos(false);
  }

  window.DirectorUI = { html, montarEn, refrescarTodos, desmontar };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[DirectorUI] cargado');
})();
