/**
 * TEMA RAVERO — una sola piel para la portada, el panel ◉ y la radio (2026-09-08).
 * ============================================================================
 * Los controles crecieron en tres sitios con tres paletas: la portada (menta/espuma sobre
 * abismo), el panel de diagnóstico (azul sobre gris) y la radio (inline, azul/violeta). Aquí viven
 * los tokens UNA vez, en :root, y unas pocas clases compartidas (.rv-boton, .rv-campo, .rv-nota,
 * .rv-fila, .rv-chip). La portada sigue definiendo sus --sm-* con los mismos valores; el panel y la
 * radio se visten desde aquí. Solo CSS: no toca el motor.
 *
 * Namespace único: window.RaveroTema = { asegurar }. Se inyecta al cargar.
 */
(function () {
  'use strict';

  const ID = 'rvTema';
  const CSS = `
    :root{
      --rv-abismo:#04141b;--rv-panel:#0a2028;--rv-panel-alto:#0e2933;--rv-hundido:#061a21;
      --rv-espuma:#e9fff7;--rv-espuma-dim:#9db8b2;
      --rv-menta:#5dffc9;--rv-menta-suave:#9affe4;--rv-rosa:#ff5fa8;--rv-ambar:#ffc46b;--rv-rojo:#ff7b7b;--rv-verde:#7fdca0;
      --rv-linea:rgba(154,255,228,.14);--rv-linea-fuerte:rgba(154,255,228,.32);
      --rv-display:'Unica One','Arial Narrow',sans-serif;
      --rv-cuerpo:'Atkinson Hyperlegible','Segoe UI',sans-serif;
      --rv-mono:ui-monospace,'Cascadia Mono',Menlo,monospace;
      --rv-radio:12px;
    }
    .rv-boton{font-family:var(--rv-cuerpo);font-weight:700;font-size:.85rem;color:var(--rv-espuma);
      background:var(--rv-panel-alto);border:1px solid var(--rv-linea-fuerte);border-radius:999px;
      padding:.4rem .85rem;cursor:pointer;line-height:1.1;transition:border-color .15s,background .15s,transform .1s}
    .rv-boton:hover,.rv-boton:focus-visible{border-color:var(--rv-menta);color:var(--rv-menta);outline:none}
    .rv-boton:active{transform:scale(.97)}
    .rv-boton--primario{background:var(--rv-menta);color:var(--rv-abismo);border-color:var(--rv-menta)}
    .rv-boton--primario:hover{color:var(--rv-abismo);background:var(--rv-menta-suave)}
    .rv-boton--quieto{opacity:.75}
    .rv-boton--activo{border-color:var(--rv-rosa);color:var(--rv-rosa)}
    .rv-campo{width:100%;box-sizing:border-box;font:12px/1.4 var(--rv-mono);color:var(--rv-espuma);
      background:var(--rv-hundido);border:1px solid var(--rv-linea);border-radius:var(--rv-radio);padding:8px}
    .rv-campo:focus{border-color:var(--rv-menta);outline:none}
    .rv-nota{color:var(--rv-espuma-dim);font:12px/1.45 var(--rv-cuerpo);margin:.35rem 0}
    .rv-titulo{font:400 1.05rem/1 var(--rv-display);letter-spacing:.14em;text-transform:uppercase;color:var(--rv-menta);margin:.9rem 0 .35rem}
    .rv-titulo:first-child{margin-top:.2rem}
    .rv-fila{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.3rem 0 .5rem}
    .rv-chip{display:inline-block;font:11px/1.2 var(--rv-mono);color:var(--rv-espuma-dim);
      border:1px solid var(--rv-linea);border-radius:999px;padding:.2rem .55rem;background:var(--rv-hundido)}
    .rv-chip--vivo{color:var(--rv-menta);border-color:var(--rv-linea-fuerte)}
    .rv-chip[hidden]{display:none}
    .rv-seccion{border-top:1px solid var(--rv-linea);padding-top:.3rem;margin-top:.5rem}
    .rv-seccion:first-child{border-top:none;margin-top:0;padding-top:0}

    /* ── Panel ◉ vestido con la misma piel ── */
    #panelDiag{background:var(--rv-abismo)!important;color:var(--rv-espuma)!important;
      border-top:1px solid var(--rv-linea-fuerte)!important;border-left:1px solid var(--rv-linea-fuerte)!important;
      border-top-left-radius:14px;font-family:var(--rv-mono)!important;box-shadow:0 -8px 40px rgba(0,0,0,.45)}
    #panelDiag h4{color:var(--rv-menta)!important;font:400 .95rem/1 var(--rv-display);letter-spacing:.12em;text-transform:uppercase}
    #panelDiag th{color:var(--rv-menta-suave)!important}
    #panelDiag th,#panelDiag td{border-bottom-color:var(--rv-linea)!important}
    #panelDiag .nota,#panelDiag .gris{color:var(--rv-espuma-dim)!important}
    #panelDiag .ctx{color:var(--rv-espuma)!important}
    #panelDiag .temazoVer{color:var(--rv-menta)!important}
    #panelDiag .mal{color:var(--rv-rojo)!important}#panelDiag .bien{color:var(--rv-verde)!important}#panelDiag .aviso{color:var(--rv-ambar)!important}
    #panelDiag nav button,#panelDiag button,#panelDiagCerrar{background:var(--rv-panel-alto)!important;color:var(--rv-espuma)!important;
      border:1px solid var(--rv-linea-fuerte)!important;border-radius:999px!important;font-family:var(--rv-cuerpo)!important;font-weight:700;padding:4px 10px!important}
    #panelDiag nav button:hover,#panelDiag button:hover{border-color:var(--rv-menta)!important;color:var(--rv-menta)!important}
    #panelDiag nav button[aria-current="true"]{background:var(--rv-menta)!important;color:var(--rv-abismo)!important;border-color:var(--rv-menta)!important}
    #panelDiag .rv-boton--primario{background:var(--rv-menta)!important;color:var(--rv-abismo)!important;border-color:var(--rv-menta)!important}
    #panelDiagCopiar{border-color:var(--rv-linea-fuerte)!important;color:var(--rv-menta-suave)!important}
    #panelDiagCerrar{background:var(--rv-abismo)!important}
    #panelDiagCerrar:hover{background:var(--rv-rosa)!important;color:var(--rv-abismo)!important}
    #panelDiagMotivo input,#panelDiag textarea,#panelDiag select{background:var(--rv-hundido)!important;color:var(--rv-espuma)!important;
      border:1px solid var(--rv-linea)!important;border-radius:var(--rv-radio)!important;font-family:var(--rv-mono)!important}
    #panelDiagAbrir{border-color:var(--rv-linea-fuerte)!important;background:rgba(4,20,27,.8)!important;color:var(--rv-menta)!important}
    /* ── La esquina de abajo a la derecha: UNA bandeja (2026-10-08) ── Tres módulos colgaban ahí
       su botón fijo sin saber del otro (◉ diagnóstico en 8 px, 📱 Mando en 10, ⊞ Ravero en 14) y
       los avisos en 12: en el Estudio salían cuatro cosas apiladas, ilegibles. Ahora van en fila
       de derecha a izquierda con la misma piel, y los avisos suben por encima de la fila. */
    #mandoBotonNube{right:50px!important;bottom:11px!important;border-radius:999px!important;
      background:rgba(4,20,27,.8)!important;color:var(--rv-menta-suave)!important;border-color:var(--rv-linea-fuerte)!important;
      font-family:var(--rv-cuerpo)!important}
    #smLauncher{right:142px!important;bottom:8px!important}
    .toast-stack{bottom:52px!important}

    /* ── Radio (móvil): sus botones llevan estilo inline; la piel entra por encima ── */
    #renderAheadBackdrop{background:rgba(4,20,27,.82)!important}
    #renderAheadBackdrop>div{background:var(--rv-panel)!important;color:var(--rv-espuma)!important;
      border:1px solid var(--rv-linea-fuerte)!important;font-family:var(--rv-cuerpo)!important}
    #renderAheadBackdrop button{background:var(--rv-panel-alto)!important;color:var(--rv-espuma)!important;
      border:1px solid var(--rv-linea-fuerte)!important;border-radius:999px!important;font-family:var(--rv-cuerpo)!important;font-weight:700}
    #renderAheadBackdrop button:hover{border-color:var(--rv-menta)!important;color:var(--rv-menta)!important}
    #renderAheadBackdrop select,#renderAheadBackdrop input[type="text"],#renderAheadBackdrop input[type="number"]{
      background:var(--rv-hundido)!important;color:var(--rv-espuma)!important;border:1px solid var(--rv-linea)!important;border-radius:var(--rv-radio)!important}
    #renderAheadBackdrop input[type="range"]{accent-color:var(--rv-menta)}
  `;

  function asegurar() {
    if (document.getElementById(ID)) return;
    const estilo = document.createElement('style');
    estilo.id = ID;
    estilo.textContent = CSS;
    (document.head || document.documentElement).appendChild(estilo);
  }

  asegurar();
  window.RaveroTema = { asegurar };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[RaveroTema] cargado');
})();
