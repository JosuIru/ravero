/**
 * RAVERO SIMPLE — el AutoDJ como reproductor de escritorio para no-productores.
 * ============================================================================
 * Fachada a pantalla completa con vocabulario de OYENTE (ambientes agrupados por
 * intención, energía verbal, "Sorpréndeme"), pensada para quien quiere música y
 * no una mesa de mezclas. Mismo contrato que la fachada móvil (mobile-dj.js):
 * NO duplica lógica — cada control espeja su control real de escritorio y
 * dispara input/change para que los listeners existentes hagan el trabajo:
 *   - ambiente  → #autoDjGenreUnified (+change: reenvía al select Pro, que
 *                 gestiona géneros virtuales órbita/sueño, manualLock y la
 *                 transición DJ cuantizada)
 *   - energía   → #autoDjEnergyUnified
 *   - volumen   → #headerMasterVol
 *   - play      → #autoDjPlayBtn / window.stop() (mismo fix que móvil: el botón
 *                 de escritorio solo ARRANCA, nunca para)
 *   - viz       → canvas PROPIO (anillos radiales) alimentado por el analyser
 *                 real (visualizerState.analyser). No se adopta el canvas del
 *                 panel porque su bucle exige el panel visible en el workspace
 *                 (shouldRunVisualizerNow → isPanelUiSurfaceVisible) y aquí el
 *                 DAW está oculto; solo se lee el analyser, sin duplicar audio.
 *
 * ACCESO COMPLETO sin renderizar el DAW: dos desplegables ADOPTAN los paneles
 * reales del AutoDJ (#autoDjUnifiedPanel con sus niveles Básico/Normal/Pro y
 * #autoDjProControls, el motor avanzado) — se MUEVE el nodo dentro del overlay
 * (los listeners viajan con él y los delegados siguen burbujeando) y al salir
 * se devuelve a su sitio. Cero controles re-implementados.
 *
 * A diferencia de móvil: SIN poda de DOM y SIN perfil mobile-fast → entrar y
 * salir es instantáneo (solo overlay + visibility:hidden del DAW).
 *
 * Activación: escritorio por defecto · ?simple=1 · botón flotante "Ravero" · window.SimpleMode.show().
 * La elección persiste en localStorage ('ngm_simple_mode'); "Modo avanzado" la borra.
 * Opt-out total: window.SIMPLE_MODE_ENABLED = false (también oculta el botón).
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'ngm_simple_mode';
  const MOBILE_MQ = '(max-width: 768px)';

  // Catálogo curado de "ambientes": subconjunto amable de AUTO_COMPOSER_ALL_GENRES
  // con lenguaje de oyente. El resto de géneros sigue accesible en modo avanzado.
  // hue tiñe el escenario (gradiente + halo) para que cada ambiente tenga clima propio.
  // RESELECCIÓN 2026-09-07 (el usuario: "los más pulidos, desarrollados y que mejor
  // suenan"). Criterio: las fichas `npm run audita` de los 65 géneros (09-06/07) y lo que
  // el oído ha aprobado. Entran los que salen LIMPIOS de ficha y tienen identidad
  // trabajada (goa, afrobeats, cinematic, orchestral, reggae, nativeamerican). Salen:
  // house (8,5 % fuera residual, HouseStab 12 %), trance (arp 13 % y bucles; el arp se
  // recentró hoy, PENDIENTE de oír), balcánica ("nunca sonó bien", choques 13 %),
  // chillout (bajo 24 %, cuerdas 26 %), salsa (moña 53 %→6 % hoy, sin oír aún), órbita y
  // sueño (colchón con clamp arreglado hoy, el usuario lo oyó "feo" esta mañana). Cuando
  // el oído apruebe esos arreglos, pueden volver. Todos siguen en modo avanzado.
  const AMBIENTES = [
    { genero: 'techno', nombre: 'Techno', glifo: '🤖', pista: 'oscuro, de motor', grupo: 'PARA BAILAR', hue: 190 },
    { genero: 'psytrance', nombre: 'Psytrance', glifo: '👽', pista: 'hipnótico y ácido', grupo: 'PARA BAILAR', hue: 130 },
    { genero: 'goa', nombre: 'Goa 🇵🇸', glifo: '🔆', pista: 'trance de amanecer', grupo: 'PARA BAILAR', hue: 45 },
    // HOUSE Y TRANCE SE QUEDAN (2026-09-07, el usuario: "vamos a ponerlos en la cima del
    // desarrollo"): son los nombres que más reconoce un oyente y la portada es la promesa.
    { genero: 'house', nombre: 'House', glifo: '🕺', pista: 'clásico y cálido', grupo: 'PARA BAILAR', hue: 160 },
    { genero: 'trance', nombre: 'Trance', glifo: '🌀', pista: 'épico, en oleadas', grupo: 'PARA BAILAR', hue: 175 },
    { genero: 'ambient', nombre: 'Ambient', glifo: '🌫️', pista: 'paisaje sin pulso', grupo: 'PARA VIAJAR', hue: 185 },
    { genero: 'cinematic', nombre: 'Cinemático', glifo: '🎬', pista: 'banda sonora en crecida', grupo: 'PARA VIAJAR', hue: 260 },
    { genero: 'orchestral', nombre: 'Orquestal', glifo: '🎻', pista: 'orquesta y marcha', grupo: 'PARA VIAJAR', hue: 280 },
    { genero: 'nativeamerican', nombre: 'Nativa', glifo: '🪶', pista: 'flauta y procesión', grupo: 'PARA VIAJAR', hue: 90 },
    { genero: 'celtic', nombre: 'Atlántica', glifo: '🍀', pista: 'sesión atlántica', grupo: 'MÚSICAS DEL MUNDO', hue: 120 },
    { genero: 'arabic', nombre: 'Árabe', glifo: '🌙', pista: 'maqam y darbuka', grupo: 'MÚSICAS DEL MUNDO', hue: 40 },
    { genero: 'flamenco', nombre: 'Flamenco', glifo: '🎸', pista: 'guitarra y compás andaluz', grupo: 'MÚSICAS DEL MUNDO', hue: 12 },
    { genero: 'reggae', nombre: 'Reggae', glifo: '🌿', pista: 'skank y metales', grupo: 'MÚSICAS DEL MUNDO', hue: 100 },
  ];

  let rootEl = null, vizHostEl = null, vizCanvasEl = null;
  let built = false, visible = false;
  let vizFrameId = 0, vizEnergiaSuavizada = 0, vizHue = 175, vizFrequencyData = null;
  // El viz es DECORATIVO: a 60fps se comía CPU continua (auditoría 07-15). Sonando basta
  // 30fps (los anillos respiran igual de suaves); en pausa, 8fps de vaivén lento. El ritmo
  // lo marca un setTimeout que duerme entre frames (rAF solo, sin dormir, despierta a 60Hz).
  const VIZ_FRAME_MS_SONANDO = 33, VIZ_FRAME_MS_PAUSA = 125;
  let vizSleepTimerId = 0;

  // ── ECUALIZADOR DE INSTRUMENTOS (modo alterno del escenario) ──────────────────
  // COSTE CERO POR FRAME, a propósito. Un ecualizador "de verdad" (un AnalyserNode por
  // canal + una FFT por frame) serían ~12 FFT a 60fps: en este motor el planificador de
  // notas vive en el MISMO hilo principal que el dibujo, así que competir con él es
  // exactamente el mecanismo de los microparones. Aquí NO se analiza audio:
  //   · el nivel sale de state.channels[pista].volume, que los gobernadores ya escriben
  //     por compás (dato gratis, ya en memoria);
  //   · la ACTIVIDAD sale de si el clip activo tiene notas en el compás en curso —
  //     porque el fader NO es lo que suena: una pista puede estar a 0.8 y callada porque
  //     su sección la deja descansar (la distinción que persigue eval:patologias);
  //   · se refresca en el setInterval de 700ms que ESTE módulo ya tenía para refresh():
  //     ni un temporizador nuevo, ni un requestAnimationFrame;
  //   · el movimiento lo hace CSS (transition sobre transform/opacity) → lo anima el
  //     compositor, no el hilo del JS. Por eso usa scaleX y no width: width dispara
  //     layout en cada cambio; transform no toca el layout.
  // Resultado: en modo ecualizador se APAGA el bucle rAF del anillo, así que gasta
  // MENOS que el visualizador actual. Opt-out: window.SIMPLE_EQ = false.
  let eqHostEl = null;
  const eqFilas = new Map();          // pista → { barra, valorAnterior }
  let modoEscenario = 'anillo';       // 'anillo' | 'eq'
  const EQ_STORAGE_KEY = 'ngm_simple_escenario';
  // Orden y etiqueta humana. Solo se pinta lo que el género tenga: la lista es el catálogo.
  const EQ_PISTAS = [
    ['kick', 'bombo'], ['snare', 'caja'], ['hihat', 'charles'], ['clap', 'palmas'],
    ['bass', 'bajo'], ['bass_synth', 'bajo synth'],
    ['guitar_rhythm', 'guitarra'], ['guitar_lead', 'solista'], ['lead', 'solista'],
    ['keys', 'teclas'], ['organ', 'órgano'], ['chords', 'acordes'], ['synth_stab', 'stab'],
    ['pad', 'colchón'], ['synth_pad', 'colchón'], ['strings', 'cuerdas'], ['brass', 'metales'],
    ['flute', 'viento'], ['ney', 'ney'], ['arp', 'arpegio'], ['perc', 'percusión'],
    ['instrument', 'invitado'], ['theremin', 'theremin'], ['sawblade', 'sierra'],
  ];
  // Paneles reales adoptados dentro del overlay: id → {el, parent, next} para devolverlos.
  const panelesAdoptados = new Map();

  // La ficha «fase» enseñaba la clave interna en inglés (groove, build, peak…).
  const NOMBRE_DE_FASE = { intro: 'entrada', groove: 'ritmo', build: 'subida', peak: 'pico', break: 'respiro', drop: 'pico', outro: 'final', final: 'remate' };
  function byId(id) { return document.getElementById(id); }

  // Dispara input+change para que los listeners (delegados) del control real reaccionen.
  function fire(el) {
    if (!el) return;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function isViewportMobile() {
    try { return window.matchMedia(MOBILE_MQ).matches; } catch (_e) { return window.innerWidth <= 768; }
  }

  // La hoja de estilos, fuera de injectStyles: es texto, no lógica, y dentro la hacía pasar de su tope de tamaño.
  const ESTILOS_DE_LA_PORTADA = `
  @font-face{font-family:'Unica One';font-style:normal;font-weight:400;font-display:swap;
    src:url('assets/fonts/UnicaOne-Regular.woff2') format('woff2');}
  @font-face{font-family:'Atkinson Hyperlegible';font-style:normal;font-weight:400;font-display:swap;
    src:url('assets/fonts/AtkinsonHyperlegible-Regular.woff2') format('woff2');}
  @font-face{font-family:'Atkinson Hyperlegible';font-style:normal;font-weight:700;font-display:swap;
    src:url('assets/fonts/AtkinsonHyperlegible-Bold.woff2') format('woff2');}

  #simpleMode{position:fixed;inset:0;z-index:8900;display:none;flex-direction:column;gap:14px;
    box-sizing:border-box;padding:16px 24px 14px;overflow-y:auto;
    --sm-hue:175;
    --sm-abismo:#04141b;--sm-panel:#0a2028;--sm-panel-alto:#0e2933;
    --sm-espuma:#e9fff7;--sm-espuma-dim:#9db8b2;
    --sm-menta:#5dffc9;--sm-menta-suave:#9affe4;--sm-rosa:#ff5fa8;--sm-ambar:#ffc46b;
    --sm-linea:rgba(154,255,228,.14);
    --sm-display:'Unica One','Arial Narrow',sans-serif;
    --sm-cuerpo:'Atkinson Hyperlegible','Segoe UI',sans-serif;
    --sm-mono:ui-monospace,'Cascadia Mono',Menlo,monospace;
    background:
      radial-gradient(1100px 700px at 28% 30%,hsla(var(--sm-hue),90%,60%,.06),transparent 60%),
      radial-gradient(900px 600px at 85% 85%,rgba(255,95,168,.04),transparent 55%),
      var(--sm-abismo);
    color:var(--sm-espuma);font-family:var(--sm-cuerpo);}
  #simpleMode.sm-on{display:flex;}
  /* .sm-flota-encima: paneles que deben verse SOBRE la fachada (el QR del mando móvil). */
  body.sm-active>*:not(#simpleMode):not(.sm-flota-encima){visibility:hidden!important;}
  /* EL SCROLL FANTASMA (2026-09-04, el usuario: "el doble scroll que se genera con lo
     desplegado por detrás"). La regla de arriba oculta la mesa con visibility, que la DEJA
     EN EL FLUJO: medido con Ravero abierto, #main-content seguía midiendo 4.416 px y el
     documento arrastraba 3.423 px de scroll por debajo de una pantalla que ocupa el alto
     entero. Una barra que no llevaba a ninguna parte, compitiendo con el scroll propio de
     la columna: dos barras para el mismo gesto.
       Se corta el scroll del DOCUMENTO y no se saca nada del flujo: display:none habría
     roto las mediciones de layout de la mesa (canvas y anchos se calculan con ella
     montada), que es justo por lo que aquí se usa visibility. */
  html:has(body.sm-active),body.sm-active{overflow:hidden!important;height:100%;}

  .sm-cabecera{display:flex;align-items:baseline;gap:14px;border-bottom:1px solid var(--sm-linea);
    padding-bottom:10px;flex:none;}
  .sm-wordmark{font-family:var(--sm-display);font-size:1.35rem;letter-spacing:.14em;color:var(--sm-menta-suave);}
  .sm-wordmark b{color:var(--sm-espuma);font-weight:400;}
  .sm-header-logo{display:block;width:min(220px,44vw);height:auto;filter:drop-shadow(0 8px 18px rgba(0,0,0,.35));}
  .sm-brand-img{display:block;width:min(330px,58vw);height:auto;opacity:.94;filter:drop-shadow(0 10px 24px rgba(0,0,0,.42));}
  .sm-brand-slogan{margin-top:5px;color:var(--sm-espuma);font-size:clamp(.92rem,1.6vw,1.08rem);
    line-height:1.25;text-shadow:0 2px 14px rgba(0,0,0,.85);}
  .sm-brand-slogan b{color:var(--sm-rosa);}
  .sm-etiqueta{font-family:var(--sm-display);font-size:.64rem;letter-spacing:.22em;color:var(--sm-abismo);
    background:var(--sm-menta);border-radius:3px;padding:4px 8px 3px;transform:translateY(-2px);}
  .sm-avanzado{margin-left:auto;font-size:.82rem;color:var(--sm-espuma-dim);background:none;cursor:pointer;
    border:1px solid transparent;border-radius:6px;padding:6px 10px;font-family:var(--sm-cuerpo);}
  .sm-avanzado:hover,.sm-avanzado:focus-visible{color:var(--sm-menta-suave);border-color:var(--sm-linea);}
  /* «Más apps» abre el directorio (apps.html) aparte: lo que suena aquí sigue sonando. */
  .sm-apps{text-decoration:none;}
  .sm-apps + .sm-avanzado,.sm-cabecera .sm-idioma{margin-left:0;}
  .sm-idioma{padding:0;}
  .sm-idioma:empty{display:none;}
  .sm-idioma select{font:inherit;color:var(--sm-espuma-dim);background:var(--sm-abismo);border:1px solid var(--sm-linea);border-radius:6px;padding:4px 8px;cursor:pointer;}
  /* «⏰ Quedada» abre el accesorio de quedadas (src/ui/quedada.js); va delante del mando. */
  .sm-quedada + .sm-mando-movil{margin-left:0;}
  /* «📱 Mando» abre el QR del mando móvil (src/mando/mando-nube.js); va delante de «Más apps».
     Es .sm-mando-movil y no .sm-mando, que ya es la zona de controles del escenario. */
  /* Solo se ve si hay un relé del mando configurado (mando-nube.js marca <html>). */
  .sm-mando-movil{display:none;}
  html.mando-disponible .sm-mando-movil{display:inline-block;}
  html.mando-disponible .sm-mando-movil + .sm-apps{margin-left:0;}

  .sm-principal{flex:1;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(320px,1fr);
    gap:16px;min-height:0;}
  /* UNA COLUMNA YA DESDE 1100 (2026-09-04, el usuario: "ajusta para resoluciones 1024px").
     El corte estaba en 980, así que a 1024 el layout aguantaba en DOS columnas y las
     cuentas no salen: con el padding, el reparto 1.35fr / 1fr deja el escenario en ~551 px
     —con su círculo grande dentro— y la columna de estilos en ~409 px, que baja las
     tarjetas a dos por fila. Entre 980 y 1100 las dos columnas caben pero no se leen.
     Prefiero una columna con scroll a dos apretadas: en un portátil de 1024 el gesto
     natural es desplazarse, no entrecerrar los ojos. */
  /* …y para que ese scroll exista (12-09, medido a 1024×768 y 900×700): con flex:1 y min-height:0 la rejilla
     quedaba a la altura de la ventana, el escenario recortaba sus últimos 70 px («Guarda esto» partido) y la
     columna de estilos se quedaba en 70-105 px con scroll propio. En una columna crece con su contenido y
     desplaza #simpleMode entero. */
  @media (max-width:1100px){.sm-principal{grid-template-columns:1fr;flex:none;min-height:auto;}
    #simpleMode .sm-columna{overflow:visible;}}

  .sm-escenario{position:relative;border:1px solid var(--sm-linea);border-radius:18px;overflow:hidden;
    display:flex;flex-direction:column;min-height:420px;
    background:linear-gradient(180deg,hsla(var(--sm-hue),45%,16%,.55),rgba(6,21,28,.9));}
  .sm-viz{position:absolute;inset:0;}
  .sm-viz canvas{width:100%;height:100%;display:block;}
  /* Ecualizador: la animación la hace el COMPOSITOR vía transition sobre transform.
     Nada de width (dispara layout) ni de un bucle de dibujo. */
  .sm-eq{position:absolute;inset:0;display:none;flex-direction:column;justify-content:center;
         gap:5px;padding:22px 26px;pointer-events:none;}
  .sm-eq.visible{display:flex;}
  .sm-eq-fila{display:grid;grid-template-columns:74px 1fr;align-items:center;gap:11px;
              opacity:.3;transition:opacity .5s ease-out;}
  .sm-eq-fila.suena{opacity:1;}
  .sm-eq-nombre{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;
                color:rgba(255,255,255,.5);text-align:right;white-space:nowrap;overflow:hidden;
                transition:color .5s ease-out,text-shadow .5s ease-out;}
  .sm-eq-fila.suena .sm-eq-nombre{color:hsl(var(--h),80%,78%);
                text-shadow:0 0 12px hsla(var(--h),90%,60%,.5);}
  .sm-eq-pista{position:relative;height:13px;border-radius:7px;
               background:rgba(255,255,255,.045);
               box-shadow:inset 0 1px 2px rgba(0,0,0,.45);}
  /* CAPAS DE LA BARRA (todas comparten el mismo scaleX, así que se mueven a la vez):
     barra sólida + segmentado tipo LED + bloom desenfocado detrás. Nada de esto cuesta
     por frame: son gradientes estáticos y un filtro que el compositor cachea. */
  .sm-eq-barra,.sm-eq-brillo{position:absolute;left:0;top:0;bottom:0;right:0;
               border-radius:7px;transform-origin:left center;transform:scaleX(0);
               transition:transform .62s cubic-bezier(.22,.9,.3,1);}
  .sm-eq-barra{background:linear-gradient(90deg,hsl(var(--h),85%,48%),hsl(var(--h2),90%,68%));
               box-shadow:0 0 10px hsla(var(--h2),90%,60%,.45);}
  /* Segmentado: el "LED" clásico, un gradiente repetido por encima. Gratis. */
  .sm-eq-barra::after{content:'';position:absolute;inset:0;border-radius:7px;
               background:repeating-linear-gradient(90deg,rgba(0,0,0,0) 0 7px,rgba(0,0,0,.42) 7px 9px);}
  /* Bloom: copia desenfocada DETRÁS que late AL TEMPO de la canción. La animación es de
     opacity → la ejecuta el compositor sin tocar el hilo del JS. --eq-tempo lo escribe
     el tick solo cuando cambia el BPM. */
  .sm-eq-brillo{background:linear-gradient(90deg,hsl(var(--h),90%,55%),hsl(var(--h2),95%,70%));
               filter:blur(9px);opacity:0;z-index:-1;}
  .sm-eq-fila.suena .sm-eq-brillo{animation:smEqLatido var(--eq-tempo,.5s) ease-in-out infinite;}
  .sm-eq-fila.percusion.suena .sm-eq-brillo{animation-duration:calc(var(--eq-tempo,.5s) / 2);}
  @keyframes smEqLatido{0%{opacity:.5}45%{opacity:.16}100%{opacity:.5}}
  /* «🎨 Estilo» en pantalla ancha: la columna ya está a la vista y el scroll no movía nada; un destello dice «aquí». */
  @keyframes smDestello{0%{box-shadow:0 0 0 3px var(--sm-menta);}100%{box-shadow:0 0 0 0 transparent;}}
  .sm-destello{animation:smDestello 1.1s ease-out;border-radius:14px;}
  /* Cresta que cae despacio: el "peak hold" de un medidor de verdad. */
  /* La cresta ocupa TODO el ancho y se mueve con translateX en %: así el porcentaje es
     relativo al ancho de la pista y no al de la propia línea (que son 2px). La línea
     visible la pinta el ::after en su borde izquierdo. Sigue siendo transform puro. */
  .sm-eq-cresta{position:absolute;top:-2px;bottom:-2px;left:0;width:100%;
               transform:translateX(0);opacity:0;pointer-events:none;
               transition:transform 1.5s cubic-bezier(.4,0,.9,.4),opacity .6s ease-out;}
  .sm-eq-cresta::after{content:'';position:absolute;left:0;top:0;bottom:0;width:2px;
               border-radius:2px;background:#fff;
               box-shadow:0 0 9px hsla(var(--h2),95%,72%,.95);}
  .sm-eq-fila.suena .sm-eq-cresta{opacity:.85;}
  /* Reflejo tenue debajo: da profundidad y no cuesta nada (es la misma barra espejada). */
  .sm-eq-reflejo{position:absolute;left:0;right:0;top:100%;height:7px;border-radius:7px;
               transform-origin:left center;transform:scaleX(0) scaleY(-1);
               transition:transform .62s cubic-bezier(.22,.9,.3,1);
               background:linear-gradient(90deg,hsl(var(--h),85%,48%),hsl(var(--h2),90%,68%));
               -webkit-mask-image:linear-gradient(to bottom,rgba(0,0,0,.42),transparent);
               mask-image:linear-gradient(to bottom,rgba(0,0,0,.42),transparent);}
  @media (prefers-reduced-motion: reduce){
    .sm-eq-barra,.sm-eq-brillo,.sm-eq-cresta,.sm-eq-reflejo,.sm-eq-fila{transition:none;}
    .sm-eq-fila.suena .sm-eq-brillo{animation:none;opacity:.35;}
  }
  @media (max-width: 760px){ .sm-eq{padding:14px;gap:4px;} .sm-eq-fila{grid-template-columns:58px 1fr;} }
  /* Pantalla completa del ESCENARIO (no de todo el Ravero): queda un "sonando ahora"
     a pantalla llena con el anillo o el ecualizador de protagonista. */
  /* Los mandos del escenario SIEMPRE se ven (tenues). Con opacity:0 + :hover eran
     invisibles en móvil y tablet —no hay hover— y en escritorio nadie los encontraba:
     el ecualizador existía pero no había forma de saberlo. */
  .sm-mandos-viz{position:absolute;top:10px;right:10px;z-index:3;display:flex;gap:6px;}
  .sm-pantalla,.sm-modo-viz{width:32px;height:32px;border-radius:8px;
               border:1px solid rgba(255,255,255,.16);background:rgba(10,14,20,.5);
               color:rgba(255,255,255,.7);font-size:14px;line-height:1;cursor:pointer;
               opacity:.55;transition:opacity .25s ease-out,color .25s ease-out;}
  .sm-escenario:hover .sm-pantalla,.sm-escenario:hover .sm-modo-viz,
  .sm-pantalla:focus-visible,.sm-modo-viz:focus-visible{opacity:1;}
  .sm-pantalla:hover,.sm-modo-viz:hover{color:#fff;border-color:rgba(255,255,255,.45);}
  .sm-modo-viz.activo{color:#7fe3ff;border-color:rgba(127,227,255,.5);opacity:1;}
  .sm-escenario:fullscreen{border-radius:0;border:0;width:100vw;height:100vh;}
  .sm-escenario:fullscreen .sm-pantalla{opacity:.5;}
  /* A pantalla llena el ecualizador respira: barras más altas y etiqueta mayor. */
  .sm-escenario:fullscreen .sm-eq{padding:6vh 9vw;gap:1.1vh;}
  .sm-escenario:fullscreen .sm-eq-fila{grid-template-columns:12vw 1fr;}
  .sm-escenario:fullscreen .sm-eq-nombre{font-size:clamp(11px,1.5vh,20px);}
  .sm-escenario:fullscreen .sm-eq-pista{height:clamp(10px,2.2vh,30px);}
  .sm-escenario:fullscreen .sm-ambiente-nombre{font-size:clamp(28px,5vh,64px);}
  /* LOS TRES ATAJOS (2026-10-14, PLAN-LA-REHOSTIA F1·T1): elegir, invitar y mirar, a un toque y en
     grande, bajo el play. No abren nada nuevo: llevan a la columna de estilos, al panel del Mando (QR y
     enlaces de conjunto) y al escenario a pantalla completa sin mandos. */
  /* Cinco en una fila cuando caben (auditoría de interfaz 12-15): con 520 px «Guarda esto» caía solo a una
     segunda fila y partido en dos líneas, y parecía un botón roto. */
  .sm-atajos{position:relative;z-index:2;display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));
    gap:10px;padding:0 24px 14px;max-width:690px;}
  .sm-atajo{font-family:var(--sm-cuerpo);font-weight:800;font-size:1.05rem;letter-spacing:.02em;color:var(--sm-espuma);
    background:rgba(4,20,27,.6);border:1px solid var(--sm-linea);border-radius:14px;padding:14px 12px;cursor:pointer;
    transition:border-color .2s ease,box-shadow .2s ease,transform .15s ease;}
  .sm-atajo:hover,.sm-atajo:focus-visible{border-color:var(--sm-menta);box-shadow:0 0 18px rgba(93,255,201,.22);transform:translateY(-1px);}
  .sm-atajo:disabled{opacity:.45;cursor:default;transform:none;box-shadow:none;}
  .sm-atajo-invita{display:none;}
  html.mando-disponible .sm-atajo-invita{display:block;}
  .sm-escenario:fullscreen .sm-atajos{display:none;}
  /* «Mira»: solo la imagen. Sin mandos ni fichas; un toque o Esc devuelve la portada. */
  .sm-escenario.sm-solo-mirar .sm-mando,.sm-escenario.sm-solo-mirar .sm-chips,
  .sm-escenario.sm-solo-mirar .sm-atajos,.sm-escenario.sm-solo-mirar .sm-mandos-viz{display:none;}
  .sm-titulo{position:relative;z-index:2;padding:20px 24px 0;pointer-events:none;}
  .sm-marca{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;margin-bottom:10px;}
  .sm-eyebrow{font-family:var(--sm-display);font-size:.66rem;letter-spacing:.3em;color:var(--sm-espuma-dim);}
  .sm-ambiente-nombre{margin:4px 0 0;font-family:var(--sm-display);font-weight:400;
    font-size:clamp(1.9rem,4vw,2.9rem);letter-spacing:.06em;text-shadow:0 2px 18px rgba(4,20,27,.8);}
  .sm-lema{margin-top:2px;color:var(--sm-espuma-dim);font-size:.93rem;text-shadow:0 1px 10px rgba(4,20,27,.9);}
  .sm-mezcla{margin-top:2px;font-family:var(--sm-display);font-size:1rem;letter-spacing:.06em;color:var(--sm-rosa);
    text-shadow:0 1px 10px rgba(4,20,27,.9);}

  .sm-mando{position:relative;z-index:2;margin-top:auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;
    padding:0 24px 14px;}
  .sm-play{width:96px;height:96px;border-radius:50%;border:2px solid var(--sm-menta);
    background:rgba(4,20,27,.72);color:var(--sm-menta);cursor:pointer;display:grid;place-items:center;
    transition:box-shadow .25s ease,border-color .25s ease,color .25s ease,transform .15s ease;flex:none;}
  .sm-play:hover{transform:scale(1.04);box-shadow:0 0 34px rgba(93,255,201,.35);}
  .sm-play svg{width:36px;height:36px;fill:currentColor;}
  .sm-play .sm-icono-pausa{display:none;}
  .sm-play.sm-sonando{border-color:var(--sm-rosa);color:var(--sm-rosa);
    box-shadow:0 0 44px rgba(255,95,168,.45);}
  .sm-play.sm-sonando .sm-icono-play{display:none;}
  .sm-play.sm-sonando .sm-icono-pausa{display:block;}
  .sm-sorpresa{font-family:var(--sm-cuerpo);font-weight:700;font-size:.9rem;color:var(--sm-espuma);
    background:rgba(4,20,27,.6);border:1px solid var(--sm-linea);border-radius:999px;padding:11px 18px;
    cursor:pointer;transition:border-color .2s ease,box-shadow .2s ease;}
  /* Los empujes son mando, como Sorpréndeme: misma pieza, mismo tamaño. Un separador fino
     los agrupa; en pantallas estrechas la fila envuelve sin cambiar de estilo. */
  .sm-separador{width:1px;align-self:stretch;background:var(--sm-linea);margin:0 2px}
  .sm-empuje{border-color:rgba(255,196,107,.35)}
  .sm-empuje:hover,.sm-empuje:focus-visible{border-color:var(--sm-ambar);color:var(--sm-ambar)}
  .sm-empuje-activo{border-color:var(--sm-menta)!important;opacity:1;transform:scale(1.04)}
  .sm-sorpresa:hover,.sm-sorpresa:focus-visible{border-color:var(--sm-menta);
    box-shadow:0 0 18px rgba(93,255,201,.22);}
  .sm-siguiente{padding:11px 14px;font-size:1.05rem;line-height:1;}
  /* TOCAR ENCIMA (08-10, «los botones de acompaña se ven raros»): el selector vivía entre las fichas de ESTADO y el
     botón se iba solo a otra fila. Es un mando: botón, modo y «el 1» juntos, y el estado debajo en letra pequeña. */
  /* Comparte fila con el volumen: crece en lo que queda y el estado baja DENTRO del bloque, no a una fila propia. */
  .sm-encima{display:flex;flex-wrap:wrap;align-items:center;gap:8px;flex:1 1 320px;}
  /* forms-tooltips.css da a TODO select ancho completo (y fondo, con !important): aquí, a su tamaño. */
  #simpleMode select.sm-encima-modo{width:auto!important;min-width:0;max-width:11em;flex:none;
    appearance:none;-webkit-appearance:none;font-family:var(--sm-cuerpo);font-weight:700;
    font-size:.82rem;color:var(--sm-espuma);border:1px solid var(--sm-linea);border-radius:999px;padding:10px 30px 10px 14px;
    cursor:pointer;background:rgba(4,20,27,.6) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%239affe4' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 12px center!important;}
  #simpleMode select.sm-encima-modo:hover,#simpleMode select.sm-encima-modo:focus-visible{border-color:var(--sm-menta);}
  #simpleMode select.sm-encima-modo option{color:#111;}
  .sm-encima-estado{flex-basis:100%;font-size:.76rem;color:var(--sm-espuma-dim);padding-left:6px;}
  .sm-volumen{margin-left:auto;display:flex;align-items:center;gap:10px;color:var(--sm-espuma-dim);
    font-size:.78rem;background:rgba(4,20,27,.6);border-radius:999px;padding:8px 14px;}
  .sm-volumen input{width:110px;}
  .sm-salidas{background:none;border:0;color:inherit;font-size:1rem;cursor:pointer;padding:0 0 0 2px;}

  .sm-chips{position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:8px;padding:0 24px 18px;}
  /* Fichas de ESTADO, no de depuración: la monoespaciada de 0,7 rem y las esquinas de 6 px
     las hacían leer como un volcado de consola al lado de las tarjetas. Misma letra que el
     resto de la columna, píldora, etiqueta apagada y valor brillante, sin partirse. */
  .sm-chip[hidden]{display:none!important;}
  .sm-chip{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;
    font-family:var(--sm-cuerpo);font-size:.76rem;font-variant-numeric:tabular-nums;
    color:var(--sm-espuma-dim);background:rgba(4,20,27,.75);border:1px solid var(--sm-linea);
    border-radius:999px;padding:5px 12px;}
  .sm-chip b{color:var(--sm-espuma);font-weight:700;}
  /* forms-tooltips.css pone a TODO select un fondo con !important: hay que pisarlo igual. */
  .sm-chip.sm-cara select{appearance:none;-webkit-appearance:none;color:var(--sm-espuma);
    border:0;border-radius:0;font:inherit;font-weight:700;cursor:pointer;max-width:12em;padding:0 13px 0 0;
    background:transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%239affe4' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right center!important;}
  .sm-chip.sm-cara select option{color:#111;}
  .sm-chip.sm-vivo{border-color:rgba(255,95,168,.55);color:var(--sm-rosa);}

  .sm-columna{display:flex;flex-direction:column;gap:13px;min-height:0;overflow-y:auto;padding-right:2px;}
  .sm-pregunta{font-family:var(--sm-display);font-weight:400;font-size:1.1rem;letter-spacing:.12em;margin:2px 2px 0;}
  .sm-grupo h2{font-family:var(--sm-display);font-weight:400;font-size:.68rem;letter-spacing:.3em;
    color:var(--sm-espuma-dim);margin:0 2px 7px;}
  .sm-tarjetas{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;}
  .sm-tarjeta{display:flex;align-items:center;gap:10px;text-align:left;background:var(--sm-panel);
    border:1px solid var(--sm-linea);border-radius:12px;padding:9px 12px;cursor:pointer;
    color:var(--sm-espuma);font-family:var(--sm-cuerpo);
    transition:border-color .18s ease,box-shadow .18s ease,background .18s ease;}
  .sm-tarjeta:hover{border-color:rgba(154,255,228,.45);background:var(--sm-panel-alto);}
  .sm-tarjeta[aria-pressed="true"]{border-color:var(--sm-menta);background:var(--sm-panel-alto);
    box-shadow:0 0 22px rgba(93,255,201,.18),inset 0 0 0 1px rgba(93,255,201,.35);}
  .sm-glifo{font-size:1.3rem;flex:none;}
  .sm-nombre{font-weight:700;font-size:.9rem;display:block;}
  .sm-pista{color:var(--sm-espuma-dim);font-size:.72rem;display:block;margin-top:1px;}

  .sm-divisor{font-family:var(--sm-display);font-weight:400;font-size:.82rem;letter-spacing:.26em;
    color:var(--sm-menta-suave);margin:8px 2px 0;padding-top:12px;border-top:1px solid var(--sm-linea);}
  /* La lista adoptada trae sus propios estilos (autodj.css); solo enmarcamos su
     hueco para que respire dentro de la columna del modo sencillo. */
  .sm-sesion #smHuecoLista{background:var(--sm-panel);border:1px solid var(--sm-linea);
    border-radius:12px;padding:2px 4px;}
  .sm-sesion #autoDjPlaylist{margin-top:0;background:transparent;border:none;}
  /* …y se viste con los tokens de la portada: traía la monoespaciada y los botones de la
     mesa, y un rótulo propio que repetía el h2 del grupo. */
  .sm-sesion #autoDjPlaylist,.sm-sesion #autoDjPlaylist *{font-family:var(--sm-cuerpo);}
  .sm-sesion #autoDjPlaylist .auto-dj-playlist-head .hint-mini{display:none;}
  .sm-sesion #autoDjPlaylist .auto-dj-playlist-empty{color:var(--sm-espuma-dim);font-size:.8rem;}
  .sm-sesion #autoDjPlaylist .btn,.sm-sesion #autoDjPlaylist select{background:var(--sm-panel-alto);
    border:1px solid var(--sm-linea);border-radius:999px;color:var(--sm-espuma);font-size:.8rem;
    padding:7px 13px;min-height:0;box-shadow:none;text-transform:none;letter-spacing:0;}
  .sm-sesion #autoDjPlaylist .toggle-btn.active{border-color:var(--sm-menta);color:var(--sm-menta-suave);background:var(--sm-panel-alto);}
  .sm-sesion #autoDjPlaylistToggleBtn{background:var(--sm-menta);color:var(--sm-abismo);border-color:transparent;font-weight:700;}
  .sm-sesion #autoDjPlaylistToggleBtn:disabled{background:transparent;color:var(--sm-espuma-dim);
    border:1px dashed var(--sm-linea);opacity:1;cursor:default;}
  .sm-chips-estilos{display:flex;flex-wrap:wrap;gap:6px;}
  .sm-chip-estilo{background:var(--sm-panel);border:1px solid var(--sm-linea);border-radius:999px;
    color:var(--sm-espuma);font-family:var(--sm-cuerpo);font-size:.8rem;padding:7px 13px;cursor:pointer;
    transition:border-color .15s ease,background .15s ease;}
  .sm-chip-estilo:hover{border-color:rgba(154,255,228,.45);background:var(--sm-panel-alto);}
  .sm-chip-estilo[aria-pressed="true"]{border-color:var(--sm-menta);background:var(--sm-panel-alto);
    box-shadow:0 0 14px rgba(93,255,201,.2);}

  details.sm-cajon{background:var(--sm-panel);border:1px solid var(--sm-linea);border-radius:12px;
    flex:none;overflow:hidden;}
  details.sm-cajon>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;
    padding:12px 14px;font-family:var(--sm-display);font-size:.72rem;letter-spacing:.24em;
    color:var(--sm-menta-suave);user-select:none;}
  details.sm-cajon>summary::-webkit-details-marker{display:none;}
  details.sm-cajon>summary::after{content:'▸';margin-left:auto;color:var(--sm-espuma-dim);
    transition:transform .15s ease;}
  details.sm-cajon[open]>summary::after{transform:rotate(90deg);}
  details.sm-cajon>summary:hover{color:var(--sm-menta);}
  .sm-cajon-cuerpo{padding:4px 12px 12px;border-top:1px solid var(--sm-linea);}
  .sm-cajon-cuerpo:empty::after{content:'Panel no disponible en esta sesión.';
    display:block;padding:10px 2px;color:var(--sm-espuma-dim);font-size:.8rem;}
  /* El panel real adoptado manda con sus estilos propios; solo se le quita el
     ancho fijo que pudiera traer de su dock para que fluya dentro del cajón. */
  .sm-cajon-cuerpo>*{max-width:100%!important;width:auto!important;}
  /* El motor pro llega con [hidden] si la vista legacy "simple" del panel AutoDJ
     está activa (setAutoDjSimpleMode); dentro del cajón el usuario lo abre a
     propósito → debe verse. Dos ids ganan a #autoDjProControls[hidden]. */
  #simpleMode #autoDjProControls[hidden]{display:block!important;}
  /* REORGANIZACIÓN 12-15 («todo en su sitio y con coherencia»). El panel del AutoDJ adoptado repetía la portada:
     otro selector de estilo y de cara, otra energía, otro play, otro dado y otro Tocar encima. Aquí dentro solo
     queda lo que NO está fuera (mezclar con, voces, duración, variación, BPM…), siempre desplegado: el nivel
     «Básico» se quedaría vacío. Las emociones ya están en Timón (mismo estado), y la energía de Timón es el
     mismo deslizador de arriba (timon.js: un dueño), así que tampoco se repiten. */
  #smHuecoControles label:has(#autoDjGenreUnified),#smHuecoControles label:has(#autoDjEnergyUnified),
  #smHuecoControles .auto-dj-action-row:has(#autoDjPlayBtn),#smHuecoControles #tocarEncimaPanel,
  #smHuecoControles #autoDjEmotionPanel,#smHuecoControles .auto-dj-level-selector,
  #smHuecoControles #autoDjDropBtn,#smHuecoControles #autoDjMoreEnergyBtn{display:none!important;}
  /* la casilla de Voces heredaba el tamaño de un botón grande */
  #smHuecoControles #autoDjVocesUnified{width:20px!important;height:20px;min-height:0;accent-color:var(--sm-menta);}
  #smHuecoControles .auto-dj-normal{display:block!important;}
  #smHuecoTimon .cs-fila:has(input[data-eje="energia"]){display:none;}
  .sm-avanzado-cuerpo{display:flex;flex-direction:column;gap:10px;padding-top:12px;}
  .sm-boton-avanzado{align-self:flex-start;font-family:var(--sm-cuerpo);font-size:.85rem;color:var(--sm-espuma);
    background:rgba(4,20,27,.6);border:1px solid var(--sm-linea);border-radius:10px;padding:9px 14px;cursor:pointer;}
  .sm-boton-avanzado:hover{border-color:var(--sm-menta);}
  .sm-decir{background:var(--sm-panel);border:1px solid var(--sm-linea);border-radius:12px;padding:12px 14px;flex:none;}
  .sm-decir label{display:block;font-family:var(--sm-display);font-size:.72rem;letter-spacing:.24em;color:var(--sm-menta-suave);margin-bottom:8px;}
  .sm-decir-fila{display:flex;gap:8px;}
  #simpleMode .sm-decir-fila input{flex:1 1 auto;min-width:0;width:auto!important;background:rgba(4,20,27,.7);color:var(--sm-espuma);
    border:1px solid var(--sm-linea);border-radius:10px;padding:9px 12px;font-family:var(--sm-cuerpo);font-size:.9rem;}
  #simpleMode .sm-decir-fila input:focus{outline:none;border-color:var(--sm-menta);}
  .sm-decir-fila button{flex:none;font-family:var(--sm-cuerpo);font-weight:800;color:#04141b;background:var(--sm-menta);
    border:0;border-radius:10px;padding:9px 16px;cursor:pointer;}
  .sm-decir-eco{margin-top:8px;font-size:.8rem;color:var(--sm-espuma-dim);}

  .sm-energia{background:var(--sm-panel);border:1px solid var(--sm-linea);
    border-radius:12px;padding:12px 16px 10px;flex:none;}
  .sm-energia label{font-family:var(--sm-display);font-size:.68rem;letter-spacing:.3em;color:var(--sm-ambar);}
  .sm-escala-verbal{display:flex;justify-content:space-between;color:var(--sm-espuma-dim);
    font-size:.7rem;margin-top:5px;}

  #simpleMode input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:6px;
    border-radius:3px;background:linear-gradient(90deg,rgba(255,196,107,.15),rgba(255,196,107,.55));
    outline:none;margin:10px 0 2px;}
  #simpleMode input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:19px;height:19px;
    border-radius:50%;background:var(--sm-ambar);border:3px solid var(--sm-abismo);
    box-shadow:0 0 12px rgba(255,196,107,.6);cursor:pointer;}
  #simpleMode input[type=range]::-moz-range-thumb{width:15px;height:15px;border-radius:50%;
    background:var(--sm-ambar);border:3px solid var(--sm-abismo);
    box-shadow:0 0 12px rgba(255,196,107,.6);cursor:pointer;}
  #simpleMode .sm-volumen input[type=range]{margin:0;
    background:linear-gradient(90deg,rgba(154,255,228,.15),rgba(154,255,228,.5));}
  #simpleMode .sm-volumen input[type=range]::-webkit-slider-thumb{background:var(--sm-menta-suave);
    box-shadow:0 0 10px rgba(154,255,228,.5);}
  #simpleMode .sm-volumen input[type=range]::-moz-range-thumb{background:var(--sm-menta-suave);
    box-shadow:0 0 10px rgba(154,255,228,.5);}
  #simpleMode :focus-visible{outline:2px solid var(--sm-menta);outline-offset:2px;}

  .sm-pie{color:var(--sm-espuma-dim);font-size:.72rem;text-align:center;
    border-top:1px solid var(--sm-linea);padding-top:8px;flex:none;}

  #smLauncher{position:fixed;right:14px;bottom:14px;z-index:8890;display:none;
    background:#0a2028;color:#9affe4;border:1px solid rgba(154,255,228,.3);border-radius:24px;
    padding:9px 15px;font-size:.8rem;cursor:pointer;font-family:inherit;
    box-shadow:0 6px 18px rgba(0,0,0,.4);}
  #smLauncher:hover{border-color:#5dffc9;box-shadow:0 0 18px rgba(93,255,201,.3);}
  body.sm-launcher-on #smLauncher{display:block;}
  /* Los tres flotantes de abajo a la derecha (Ravero, Mando, diagnóstico) tapaban el final de la mesa: el
     panel de ecualización del master quedaba debajo sin forma de sacarlo (auditoría de interfaz 12-15). Con
     este margen la página se puede bajar hasta dejarlo libre. */
  body.sm-launcher-on{padding-bottom:72px;}
  `;
  function injectStyles() {
    if (byId('smStyles')) return;
    const styleEl = document.createElement('style');
    styleEl.id = 'smStyles';
    styleEl.textContent = ESTILOS_DE_LA_PORTADA;
    document.head.appendChild(styleEl);
  }

  // El cableado de la portada recién montada, sacado de buildShell: se llama una vez, con rootEl ya en la página.
  function cablearLaPortada() {
    // El escenario alterna anillo ↔ ecualizador al pulsarlo. La preferencia persiste
    // (el .sm-eq no captura el clic: pointer-events:none, para no tapar el escenario).
    const escenarioEl = rootEl.querySelector('.sm-escenario');
    if (escenarioEl) {
      escenarioEl.style.cursor = 'pointer';
      escenarioEl.title = 'Pulsa para alternar anillo / instrumentos';
      escenarioEl.addEventListener('click', (evento) => {
        // No robar el clic a los controles reales que viven dentro del escenario.
        // Tampoco las fichas, rótulos ni la caja del volumen: un clic al lado de un control cambiaba el visual sin querer.
        if (evento.target.closest('button, input, select, a, label, .sm-chip-estilo, .sm-chip, .sm-encima, .sm-volumen')) return;
        if (escenarioEl.classList.contains('sm-solo-mirar')) { dejarDeMirar(); return; }
        alternarModoEscenario();
      });
    }
    const botonPantalla = byId('smPantalla');
    if (botonPantalla) botonPantalla.addEventListener('click', alternarPantallaCompleta);
    byId('smAtajoEstilo')?.addEventListener('click', irALosEstilos);
    if (window.IdiomaRavero) byId('smIdioma')?.appendChild(window.IdiomaRavero.crearSelector());
    // El panel del Mando ya trae el QR y los enlaces de conjunto (mando-nube.js escucha el clic en #smMando).
    byId('smAtajoInvita')?.addEventListener('click', () => byId('smMando')?.click());
    byId('smAtajoMira')?.addEventListener('click', empezarAMirar);
    // El monitor del motor (monitor.html) ya se enlaza solo por BroadcastChannel; hasta ahora
    // solo se llegaba desde el mando o escribiendo la dirección. Ventana aparte, no pestaña:
    // una pestaña oculta congela su dibujo (ver Bitacora.abrirMonitor).
    byId('smAtajoMotor')?.addEventListener('click', () => {
      if (window.Bitacora?.abrirMonitor) window.Bitacora.abrirMonitor();
      else window.open('monitor.html', 'ravero-monitor', 'popup,width=1600,height=900');
    });
    byId('smGuardaEsto')?.addEventListener('click', (evento) => window.GuardaEsto?.guardar(evento.currentTarget));
    // DILE ALGO, A LA VISTA (reorganización 12-15): vivía dentro del cajón Director, entre el plan en JSON y la
    // suite, y es la forma más directa de mandar sin saber dónde está cada botón. Misma boca: DecirleAlgo.decir.
    const cajaDeDecir = byId('smDecirCaja');
    if (window.DecirleAlgo && cajaDeDecir) {
      byId('smDecir').hidden = false;
      const decirLoEscrito = () => {
        const respuesta = window.DecirleAlgo.decir(cajaDeDecir.value);
        const eco = byId('smDecirEco');
        eco.hidden = false;
        eco.textContent = (respuesta.ok ? '✓ ' : '· ') + respuesta.hecho;
        if (respuesta.ok) cajaDeDecir.value = '';   // lo que no se entiende se queda escrito, para corregirlo
      };
      byId('smDecirBoton').addEventListener('click', decirLoEscrito);
      cajaDeDecir.addEventListener('keydown', (evento) => { if (evento.key === 'Enter') { evento.preventDefault(); decirLoEscrito(); } });
    }
    const botonModoViz = byId('smModoViz');
    if (botonModoViz) botonModoViz.addEventListener('click', alternarModoEscenario);
    document.addEventListener('fullscreenchange', alCambiarPantallaCompleta);
    document.addEventListener('webkitfullscreenchange', alCambiarPantallaCompleta);
    try {
      const guardado = localStorage.getItem(EQ_STORAGE_KEY);
      if (guardado === 'eq' || guardado === 'anillo') modoEscenario = guardado;
    } catch (_e) { /* sin storage: anillo */ }
  }
  function buildShell() {
    if (built) return;
    injectStyles();
    rootEl = document.createElement('div');
    rootEl.id = 'simpleMode';
    let gruposHtml = '';
    const grupos = [...new Set(AMBIENTES.map((a) => a.grupo))];
    for (const grupo of grupos) {
      const tarjetas = AMBIENTES.filter((a) => a.grupo === grupo).map((ambiente) =>
        `<button class="sm-tarjeta" data-genero="${ambiente.genero}" aria-pressed="false">
           <span class="sm-glifo">${ambiente.glifo}</span>
           <span><span class="sm-nombre">${ambiente.nombre}</span>
           <span class="sm-pista">${ambiente.pista}</span></span>
         </button>`).join('');
      gruposHtml += `<div class="sm-grupo"><h2>${grupo}</h2><div class="sm-tarjetas">${tarjetas}</div></div>`;
    }
    rootEl.innerHTML = `
      <div class="sm-cabecera">
        <span class="sr-only">Ravero</span>
        <button class="sm-avanzado sm-quedada" id="smQuedada" type="button" title="Programa una quedada: género, canción y hora, y comparte el enlace">⏰ Quedada</button>
        <button class="sm-avanzado sm-mando-movil" id="smMando" type="button" title="Dirige Ravero con el móvil: escanea un QR, sin instalar nada">📱 Mando</button>
        <a class="sm-avanzado sm-apps" href="apps.html" data-abre-menu-ravero title="Radio, Composer, juegos, aprender, ayuda…">☰ Más Ravero</a>
        <button class="sm-avanzado" id="smAvanzado">Estudio →</button>
        <span class="sm-avanzado sm-idioma" id="smIdioma"></span>
      </div>
      <div class="sm-principal">
        <section class="sm-escenario">
          <div class="sm-viz" id="smViz"></div>
          <div class="sm-eq" id="smEq" aria-hidden="true"></div>
          <div class="sm-mandos-viz">
            <button class="sm-modo-viz" id="smModoViz" title="Ver los instrumentos que suenan" aria-label="Alternar anillo / instrumentos" aria-pressed="false">▤</button>
            <button class="sm-pantalla" id="smPantalla" title="Pantalla completa (Esc para salir)" aria-label="Pantalla completa">⛶</button>
          </div>
          <div class="sm-titulo">
            <div class="sm-marca">
              <img class="sm-brand-img" src="assets/brand/ravero-wordmark.png" alt="">
              <div class="sm-brand-slogan">Dale al <b>play</b>. Que no pare la fiesta.</div>
            </div>
            <div class="sm-eyebrow" id="smRotulo">LISTO PARA SONAR</div>
            <h1 class="sm-ambiente-nombre" id="smAmbienteNombre">—</h1>
            <div class="sm-mezcla" id="smMezcla" hidden></div>
            <div class="sm-lema" id="smLema"></div>
          </div>
          <div class="sm-mando">
            <button class="sm-play" id="smPlay" aria-pressed="false" aria-label="Reproducir">
              <svg class="sm-icono-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
              <svg class="sm-icono-pausa" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>
            </button>
            <button class="sm-sorpresa sm-siguiente" id="smSiguiente" title="Saltar a la siguiente canción" aria-label="Siguiente canción">⏭</button>
            <button class="sm-sorpresa" id="smSorpresa" title="Otro estilo, ahora">🎲 Sorpréndeme</button>
            <span class="sm-separador" aria-hidden="true"></span>
            <button class="sm-sorpresa sm-empuje" id="smEmpujeDrop" title="Adelanta el pico a la siguiente frase">🔥 Drop</button>
            <button class="sm-sorpresa sm-empuje" id="smEmpujeTema" title="El tema vuelve en la siguiente frase">🎵 Tema</button>
            <button class="sm-sorpresa sm-empuje" id="smEmpujeEnergia" title="Más capas y más empuje desde ya">⚡ Energía</button>
            <div class="sm-encima" role="group" aria-label="Tocar encima de un tema">
              <button class="sm-sorpresa" id="smTocarEncima" title="Escucha un tema que suena en otra pestaña (o por el micro) y la banda toca encima, a su tempo y en su tono">🎧 Tocar encima</button>
              <select class="sm-encima-modo" id="smTocarEncimaModo" style="display:none" title="Qué toca la banda encima del tema: lo que falta (bombo y bajo solo cuando el tema no los trae, como en sus breaks), acompaña (sin bombo, bajo ni solista), ritmo (batería y bajo), armonía (sin batería ni bajo) o entera" aria-label="Qué toca la banda encima del tema"><option value="falta">Lo que falta</option><option value="acompana">Acompaña</option><option value="ritmo">Ritmo</option><option value="armonia">Armonía</option><option value="entera">Entera</option></select>
              <button class="sm-sorpresa" id="smTocarEncimaUno" style="display:none" title="Púlsalo en el primer tiempo de un compás del tema: la banda encaja su compás ahí">🥁 el 1</button>
              <span class="sm-encima-estado" id="smTocarEncimaEstado" role="status" aria-live="polite" style="display:none"></span>
            </div>
            <div class="sm-volumen"><span id="smVolumenRotulo">Volumen</span>
              <input type="range" id="smVolumen" min="0" max="100" value="90" aria-label="Volumen">
              <button type="button" class="sm-salidas boton-salidas-audio" title="Por dónde suena: altavoces, cascos o los dos a la vez" aria-label="Salidas de audio">🔈</button>
            </div>
          </div>
          <nav class="sm-atajos" aria-label="Atajos">
            <button class="sm-atajo" id="smAtajoEstilo" type="button" title="Elige qué suena: los estilos y sus caras">🎨 Estilo</button>
            <button class="sm-atajo sm-atajo-invita" id="smAtajoInvita" type="button" title="Que se una más gente: el QR del mando y los enlaces para sonar a la vez en varios aparatos">📲 Invita</button>
            <button class="sm-atajo" id="smAtajoMira" type="button" title="Solo la imagen, a pantalla completa (Esc o un toque para volver)">👁 Mira</button>
            <button class="sm-atajo" id="smGuardaEsto" type="button" disabled title="Guarda los últimos 30 s de lo que suena, con una carátula y el enlace a la canción entera (un .zip)" aria-label="Guarda esto: los últimos 30 segundos de lo que suena">💾 Guardar</button>
          </nav>
          <div class="sm-chips">
            <span class="sm-chip" id="smEstado">● en pausa</span>
            <label class="sm-chip sm-cara" title="Cara del estilo: auto = sorteo por canción; elegir una arranca canción nueva con esa cara">cara <select id="smCara" aria-label="Cara del estilo"><option value="">auto</option></select></label>
            <span class="sm-chip sm-chip-fase" title="Fase de la canción según el director">fase <b id="smFase">—</b></span>
            <span class="sm-chip">sección <b id="smSeccion">—</b></span>
            <span class="sm-chip">escala <b id="smEscala">—</b></span>
            <span class="sm-chip"><b id="smBpm">—</b> BPM</span>
            <span class="sm-chip">energía <b id="smEnergiaTexto">media</b></span>
          </div>
        </section>
        <section class="sm-columna">
          <h1 class="sm-pregunta">ELIGE UN ESTILO</h1>
          ${gruposHtml}
          <h2 class="sm-divisor">MÁS ESTILOS</h2>
          <div id="smCatalogo"></div>
          <div class="sm-energia">
            <label for="smEnergia">ENERGÍA</label>
            <input type="range" id="smEnergia" min="0" max="100" value="55">
            <div class="sm-escala-verbal"><span>tranquilo</span><span>medio</span><span>a tope</span></div>
          </div>
          <div class="sm-decir" id="smDecir" hidden>
            <label for="smDecirCaja">DILE ALGO</label>
            <div class="sm-decir-fila">
              <input type="text" id="smDecirCaja" placeholder="«más oscuro», «quita el bombo», «tengo 40 minutos»…" autocomplete="off">
              <button type="button" id="smDecirBoton">Decir</button>
            </div>
            <div class="sm-decir-eco" id="smDecirEco" role="status" aria-live="polite" hidden></div>
          </div>
          <div class="sm-grupo sm-sesion"><h2>TU SESIÓN · ENCADENA ESTILOS</h2>
            <div id="smHuecoLista"></div></div>
          <details class="sm-cajon" id="smCajonBanda">
            <summary>🎻 LA BANDA</summary>
            <div class="sm-cajon-cuerpo" id="smHuecoBanda"></div>
          </details>
          <details class="sm-cajon" id="smCajonTimon">
            <summary>🧭 TIMÓN</summary>
            <div class="sm-cajon-cuerpo" id="smHuecoTimon"></div>
          </details>
          <details class="sm-cajon" id="smCajonControles">
            <summary>🎚 MEZCLA Y AJUSTES</summary>
            <div class="sm-cajon-cuerpo" id="smHuecoControles"></div>
          </details>
          <details class="sm-cajon" id="smCajonSesiones">
            <summary>🗂️ SESIONES</summary>
            <div class="sm-cajon-cuerpo" id="smHuecoSesiones"></div>
          </details>
          <details class="sm-cajon" id="smCajonAvanzado">
            <summary>⚙ AVANZADO</summary>
            <div class="sm-cajon-cuerpo sm-avanzado-cuerpo">
              <button class="sm-boton-avanzado" id="smAtajoMotor" type="button" title="El monitor del motor en otra ventana: quién compone, qué suena y quién ocupa cada octava (la misma vista que en el mando)">🔬 Ver el motor por dentro</button>
              <details class="sm-cajon" id="smCajonDirector">
                <summary>🎼 DIRECTOR · EL PLAN DE LA CANCIÓN</summary>
                <div class="sm-cajon-cuerpo" id="smHuecoDirector"></div>
              </details>
              <details class="sm-cajon" id="smCajonMotor">
                <summary>⚙ MOTOR DEL AUTODJ</summary>
                <div class="sm-cajon-cuerpo" id="smHuecoMotor"></div>
              </details>
            </div>
          </details>
        </section>
      </div>
      <div class="sm-pie">«Mira» deja solo la imagen · «Estudio» abre la mesa completa · <a href="apoyar.html" target="_blank" rel="noopener" style="color:inherit">♥ Apoyar Ravero</a><span id="smConectados" hidden></span></div>
    `;
    document.body.appendChild(rootEl);
    vizHostEl = byId('smViz');
    eqHostEl = byId('smEq');
    cablearLaPortada();
    wire();
    built = true;
    // Tocar encima ya puede estar siguiendo, o tener otro modo guardado: que la portada recién hecha lo enseñe.
    window.TocarEncima?.repintar?.();
  }

  // La cara se enseña como se lee, no como se llama por dentro («balada-que-crece» → «Balada que crece»); el valor
  // de la opción sigue siendo el nombre interno. Mismo trato que le da la radio.
  function caraLegible(nombreInterno) {
    return String(nombreInterno || '').replace(/[-_]+/g, ' ').replace(/^./, (letra) => letra.toUpperCase());
  }
  let caraGeneroPoblado = null;
  function refrescarCara(st) {
    const sel = byId('smCara');
    if (!sel || typeof window.recetasDelGenero !== 'function') return;
    const genero = String(st.autoComposerGenre || '');
    const actual = String((st.autoComposerSongRecipe && st.autoComposerSongRecipe.name) || '');
    const forzada = String(window.__forceSongRecipe || '');
    if (caraGeneroPoblado !== genero) {
      caraGeneroPoblado = genero;
      const caras = window.recetasDelGenero(genero);
      sel.innerHTML = '';
      const auto = document.createElement('option'); auto.value = ''; auto.textContent = 'auto'; sel.appendChild(auto);
      for (const c of caras) { const o = document.createElement('option'); o.value = c; o.textContent = caraLegible(c); sel.appendChild(o); }
      sel.parentElement.hidden = !caras.length;
    }
    // Con una cara forzada, se marca esa. Sin forzar, «auto» queda marcado y lleva en su texto la que suena: antes se
    // marcaba la que sonaba y, al elegir «auto», el desplegable volvía a enseñar un nombre (parecía no aplicarse).
    const opcionAuto = sel.options[0];
    if (opcionAuto && opcionAuto.value === '') {
      const textoAuto = actual && !forzada ? 'auto · ' + caraLegible(actual) : 'auto';
      if (opcionAuto.textContent !== textoAuto) opcionAuto.textContent = textoAuto;
    }
    if (forzada) {
      if (sel.value !== forzada && [...sel.options].some((o) => o.value === forzada)) sel.value = forzada;
    } else if (sel.value !== '') {
      sel.value = '';
    }
    sel.parentElement.classList.toggle('sm-vivo', !!forzada);
  }
  function conectarCara() {
    const sel = byId('smCara');
    if (!sel || sel.__conectado) return;
    sel.__conectado = true;
    sel.addEventListener('change', () => {
      const cara = String(sel.value || '');
      if (typeof window.forceSongRecipe === 'function') window.forceSongRecipe(cara || null);
      // Canción nueva con esa cara en el próximo compás, desde su intro y con tonalidad enlazada (run-bar).
      if (cara && typeof window.FronterasDeCancion?.pedirCancionNuevaEnElProximoCompas === 'function') window.FronterasDeCancion.pedirCancionNuevaEnElProximoCompas('cara ' + cara);
      else if (cara && typeof window.rerollAutoComposerSongVariation === 'function') {
        try { window.rerollAutoComposerSongVariation(); } catch (e) { window.RedDeFallos?.avisar(e, 'smCara.reroll'); }
      }
    });
  }

  function ambientePorGenero(genero) {
    return AMBIENTES.find((a) => a.genero === genero) || null;
  }

  // ¿El motor ya va por el género pedido? Con los VIRTUALES no basta mirar el tronco (2026-11-05, «si está en
  // industrial no me deja seleccionar taller»): taller vive como 'industrial' + bandera, así que estando en industrial
  // la portada daba Taller por «tomado» sin haberlo pedido nunca — y lo mismo sueño u órbita desde ingravidez. Cuenta
  // el tronco (sonando o encolado) solo si la bandera del modo coincide con lo que se pidió.
  const BANDERA_DEL_VIRTUAL = { taller: 'autoComposerTallerMode', asia: 'autoComposerAsiaMode', dub: 'autoComposerDubMode', sueno: 'autoComposerSuenoMode', orbita: 'autoComposerOrbitaMode' };
  const TRONCO_DEL_VIRTUAL = { taller: 'industrial', asia: 'world', dub: 'reggae', sueno: 'ingravidez', orbita: 'ingravidez' };
  function generoTomado(st, genero, generoEfectivo) {
    // La jam session (modo, no género): cuaja cuando su director dirige; debajo suena el músico que abre.
    if (genero === 'jam') return window.JamSession?.dirige?.() === true;
    const elModoCoincide = Object.entries(BANDERA_DEL_VIRTUAL)
      .filter(([virtual]) => TRONCO_DEL_VIRTUAL[virtual] === generoEfectivo)
      .every(([virtual, bandera]) => (st[bandera] === true) === (virtual === genero));
    if (!elModoCoincide) return false;
    return st.autoComposerGenre === generoEfectivo
      || st.autoComposerPendingGenre === generoEfectivo
      || window.DirectorDeFusion?.generoALaVista?.(st.autoComposerGenre) === generoEfectivo;
  }

  function aplicarAmbiente(genero, reintentosRestantes = 3) {
    const selectUnificado = byId('autoDjGenreUnified');
    if (!selectUnificado) return;
    // Toda la cadena (unificado→Pro) debe estar poblada antes de disparar.
    asegurarSelectsPoblados();
    if (!selectUnificado.querySelector(`option[value="${genero}"]`)) return;
    selectUnificado.value = genero;
    fire(selectUnificado);
    // Los listeners del AutoDJ (AutoDJControls) no se enganchan hasta que existe
    // el AudioContext (primer gesto del usuario) + un poll de 500 ms: el primer
    // click en frío puede caer en ese hueco y perderse. Verificar que el estado
    // tomó el género y reintentar si no.
    const generoEfectivo = (genero === 'sueno' || genero === 'orbita') ? 'ingravidez' : (genero === 'taller' ? 'industrial' : (genero === 'asia' ? 'world' : (genero === 'dub' ? 'reggae' : genero)));
    setTimeout(() => {
      const st = window.state || {};
      // "Pendiente" también cuenta como aplicado: sonando, el cambio se encola
      // hasta la próxima frontera de frase (transición DJ cuantizada).
      const tomado = generoTomado(st, genero, generoEfectivo);
      if (!tomado && reintentosRestantes > 0) {
        aplicarAmbiente(genero, reintentosRestantes - 1);
      } else {
        refresh();
      }
    }, 700);
    refresh();
  }

  // La portada promete "eliges un estilo y suena": elegir en pausa solo cambiaba el género y
  // dejaba al oyente mirando un "sonando ahora" en silencio. Y en frío (gailu.net, 2026-09-16:
  // "he tenido que hacer doble click") el clic de los primeros segundos se PERDÍA: los selects
  // y el enganche del AutoDJ aún no existen, aplicarAmbiente sale sin hacer nada y sus tres
  // reintentos de 700 ms caducan antes de que la página esté lista. Por eso el clic deja una
  // INTENCIÓN que se persigue hasta que el género cuaja y suena (o se rinde a los 25 s y lo dice).
  let intencionDeSonar = null;
  // refresh() reescribe el lema cada 700 ms con el del género: un aviso de la intención
  // ("Preparando…", "No ha podido arrancar") se borraba antes de poder leerse.
  let lemaDeIntencion = null;
  // La respuesta a un botón (⏭, Drop, Tema, Energía) se queda unos segundos: refresh() reescribe el lema cada 700 ms
  // y, escrita a pelo, duraba entre 0 y 0,7 s (el botón parecía no hacer nada).
  function decirEnElLema(texto, duracionMs = 3000) {
    lemaDeIntencion = { texto, hastaMs: Date.now() + duracionMs };
    const lemaEl = byId('smLema');
    if (lemaEl) lemaEl.textContent = texto;
  }
  let temporizadorIntencion = null;
  const INTENCION_CADUCA_MS = 25000;
  const ESPERA_BANCOS_MAX_MS = 8000;

  // Los bancos reales que tocarán las pistas del arreglo en este género y que aún no se pueden usar
  // (isBankCached: vale el provisional de la primera pasada). Mismo mapa que la precarga
  // (sync-genre-instruments); en móvil honesto los electrónicos no cargan bancos y no hay nada que esperar.
  function bancosDeLasPistasQueFaltan(genero) {
    try {
      if (typeof getGenreTrackInstrument !== 'function' || typeof window.isBankCached !== 'function') return [];
      if (typeof window.honestModeBlocksRealSamples === 'function' && window.honestModeBlocksRealSamples()) return [];
      // Los electrónicos arrancan con sinte de diseño: el mapa les da rhodes o saxo para alguna cara, pero
      // medido (house en 4G) cero notas pidieron banco en 40 s y la espera eran 8 s de silencio para nada.
      if (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero)) return [];
      // Las pistas del arreglo y las fijas de la precarga: antes del play el arreglo aún es el del género anterior.
      const pistasDelArreglo = (typeof arrangementState !== 'undefined' && arrangementState && Array.isArray(arrangementState.tracks))
        ? arrangementState.tracks.map((pista) => String((pista && pista.id) || '')) : [];
      const idsDePista = new Set([...pistasDelArreglo, 'guitar_lead', 'guitar_rhythm', 'lead', 'keys', 'bass', 'chords', 'pad', 'strings', 'brass', 'winds']);
      const bancosReales = (typeof INSTRUMENT_REAL_SAMPLER_BANKS !== 'undefined' && INSTRUMENT_REAL_SAMPLER_BANKS) || {};
      const bancos = new Set();
      for (const idDePista of idsDePista) {
        const banco = getGenreTrackInstrument(genero, idDePista);
        const clave = banco && typeof normalizeRealSamplerBankKey === 'function' ? normalizeRealSamplerBankKey(banco) : banco;
        if (clave && clave !== 'none' && bancosReales[clave]) bancos.add(clave);
      }
      return [...bancos].filter((banco) => !window.isBankCached(banco));
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'portada: bancos que faltan para arrancar');
      return [];
    }
  }

  function elegirYSonar(genero) {
    calentarAudioEnEsteGesto();
    // Ventana de arranque (carga-de-fondo.js): mientras bajan los bancos del estilo, lo accesorio espera.
    if (!(window.state || {}).playing) window.CargaDeFondo?.abrirArranque();
    const generoEfectivo = (genero === 'sueno' || genero === 'orbita') ? 'ingravidez' : (genero === 'taller' ? 'industrial' : (genero === 'asia' ? 'world' : (genero === 'dub' ? 'reggae' : genero)));
    intencionDeSonar = {
      genero,
      generoEfectivo,
      arrancar: !(window.state || {}).playing,
      desde: Date.now(),
      ultimoAplicarMs: 0,
      ultimoPlayMs: 0,
    };
    perseguirIntencion();
    if (!temporizadorIntencion) temporizadorIntencion = setInterval(perseguirIntencion, 300);
  }

  // El desbloqueo del audio lo engancha attachMasterControls() al FINAL del arranque de app.js:
  // un clic anterior no creaba el AudioContext, sin contexto el AutoDJ no se engancha y el género
  // no cuaja nunca. El navegador solo deja crear audio DENTRO del gesto, así que se hace aquí, en
  // el propio clic; si el motor aún no ha cargado lo bastante, se reintenta en el siguiente gesto.
  function calentarAudioEnEsteGesto() {
    if (window.audioCtx && window.audioCtx.state === 'running') return;
    try {
      if (typeof window.warmupAudioFromUserGesture === 'function') window.warmupAudioFromUserGesture();
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'simple-mode.calentarAudio');
    }
  }

  function soltarIntencion() {
    intencionDeSonar = null;
    if (temporizadorIntencion) { clearInterval(temporizadorIntencion); temporizadorIntencion = null; }
    refresh();
  }

  function perseguirIntencion() {
    const intencion = intencionDeSonar;
    if (!intencion) { soltarIntencion(); return; }
    const ahoraMs = Date.now();
    const lemaEl = byId('smLema');
    if (lemaDeIntencion && lemaDeIntencion.texto.startsWith('Preparando')) lemaDeIntencion = null;
    if (ahoraMs - intencion.desde > INTENCION_CADUCA_MS) {
      if (!(window.state || {}).playing) lemaDeIntencion = { texto: 'No ha podido arrancar: pulsa ▶', hastaMs: ahoraMs + 8000 };
      soltarIntencion();
      return;
    }
    const st = window.state || {};
    const tomado = generoTomado(st, intencion.genero, intencion.generoEfectivo);
    if (!tomado) {
      lemaDeIntencion = { texto: 'Preparando…', hastaMs: ahoraMs + 1000 };
      if (lemaEl) lemaEl.textContent = lemaDeIntencion.texto;
      if (ahoraMs - intencion.ultimoAplicarMs > 1000) {
        intencion.ultimoAplicarMs = ahoraMs;
        aplicarAmbiente(intencion.genero, 0);
      }
      return;
    }
    if (!intencion.arrancar || st.playing) { soltarIntencion(); return; }
    // ARRANQUE GARANTIZADO (2026-10-14, PLAN-LA-REHOSTIA F1·T2): elegido el estilo, el play espera a que
    // los bancos de sus pistas se puedan tocar —basta la primera pasada de la precarga, una muestra por
    // nota— diciendo «Preparando los instrumentos…». Sin esto, medido en 4G con scripts/eval/primer-play.js,
    // los primeros 15 s de flamenco eran el sinte que imita la guitarra mientras la de verdad bajaba: la
    // primera impresión. Con tope: pasado ESPERA_BANCOS_MAX_MS suena igual (mejor el sustituto que el
    // silencio). Knob: window.PORTADA_ESPERA_BANCOS = false (arranca en cuanto el género cuaja, como antes).
    if (window.PORTADA_ESPERA_BANCOS !== false && !intencion.ultimoPlayMs) {
      if (!intencion.generoTomadoMs) intencion.generoTomadoMs = ahoraMs;
      const faltan = bancosDeLasPistasQueFaltan(intencion.genero === 'jam' ? st.autoComposerGenre : intencion.generoEfectivo);
      if (faltan.length && ahoraMs - intencion.generoTomadoMs < ESPERA_BANCOS_MAX_MS) {
        lemaDeIntencion = { texto: 'Preparando los instrumentos…', hastaMs: ahoraMs + 1000 };
        if (lemaEl) lemaEl.textContent = lemaDeIntencion.texto;
        return;
      }
    }
    // Solo se pulsa play si NO suena: pulsarlo sonando lo pararía. Reintento solo si el primero
    // NO llegó a encender el AutoDJ (el enganche aún no existía): con el AutoDJ encendido y sin
    // sonar, el arranque está EN CURSO (bancos cargando) y un segundo start() lo duplicaría.
    // Con 8 s sin sonar se admite otro intento aunque conste encendido.
    const desdeUltimoPlayMs = ahoraMs - intencion.ultimoPlayMs;
    const arranqueEnCurso = intencion.ultimoPlayMs > 0 && st.autoComposerEnabled;
    if ((!arranqueEnCurso && desdeUltimoPlayMs > 2500) || desdeUltimoPlayMs > 8000) {
      intencion.ultimoPlayMs = ahoraMs;
      const botonPlay = byId('smPlay');
      if (botonPlay) botonPlay.click();
    }
  }

  // ⏭ SIGUIENTE (2026-07-11): saltar la canción actual RESPETANDO el modo.
  // Con estilo fijado (lock) → canción nueva DEL MISMO estilo (reroll: escala/
  // tónica/tema nuevos). En rotación (Aleatorio/Combinar) → adelantar el salto
  // al siguiente estilo por la MISMA vía que la rotación natural (pendiente +
  // transición suave telegrafiada), SIN fijar lock — la rotación sigue viva.
  // Con las canciones largas de ahora (2-3 min) es la válvula de escape natural.
  // Es función con nombre (y no lambda) porque el mando móvil la llama por la API
  // pública (window.SimpleMode.siguiente): botón y móvil comparten UNA sola copia.
  function siguienteCancion() {
    const st = window.state || {};
    const generoActual = String(st.autoComposerGenre || '');
    // Con la lista de estilos sonando, ⏭ salta a su SIGUIENTE entrada (su candado hacía que
    // aquí se rerolleara siempre el mismo estilo).
    if (window.GenrePlaylist?.skipToNext?.()) {
      decirEnElLema('Siguiente de la lista…');
      return;
    }
    if (!st.autoComposerGenreManualLock
        && typeof window.pickNextAutoComposerGenre === 'function') {
      const siguiente = window.pickNextAutoComposerGenre(generoActual);
      if (siguiente && siguiente !== generoActual) {
        st.autoComposerPendingGenre = siguiente;
        st.autoComposerPendingGenreManual = false; // rotación, no elección: sin lock
        window.precargarBancosDelGeneroPendiente?.(siguiente);   // que baje ya: el siguiente ciclo puede tardar 8 s en pedirlo
        return; // el lema "Cambiando a X en la próxima frase…" sale solo
      }
    }
    // Canción nueva del mismo estilo en el próximo compás, desde su intro (run-bar), no a mitad de compás.
    if (typeof window.FronterasDeCancion?.pedirCancionNuevaEnElProximoCompas === 'function') {
      window.FronterasDeCancion.pedirCancionNuevaEnElProximoCompas('siguiente');
      decirEnElLema('Canción nueva…');
    } else if (typeof window.rerollAutoComposerSongVariation === 'function') {
      window.rerollAutoComposerSongVariation(generoActual);
      decirEnElLema('Canción nueva…');
    }
  }

  // Play/pausa: mismo fix que móvil — autoDjPlayBtn solo arranca; parar es window.stop().
  let esperaDelPlay = null;
  // UN SOLO ARRANQUE EN CAMINO (2026-12-09): en frío el ▶ espera hasta 4 s al enganche del AutoDJ sin enseñar nada, y
  // un segundo clic en ese rato abría OTRA espera: dos arranques, y si faltaban bancos dos sondeos de los que solo uno
  // se apagaba (el otro seguía pulsando el play cada 300 ms). Mientras dura el enganche el clic ya está atendido.
  let esperaDelEnganche = null;
  function alPulsarPlay() {
    calentarAudioEnEsteGesto();
    if (esperaDelEnganche) return;
    const st = window.state || {};
    // Segunda pulsación mientras dice «Preparando los instrumentos…»: arranca ya, con lo que haya.
    const saltarEspera = Boolean(esperaDelPlay);
    // ¿Pulsó en «Aleatorio»? Decide si el estilo, sorteado aquí o no, debe seguir rotando libre (ver abajo).
    const pulsadoEnAleatorio = (byId('autoDjGenreUnified') || {}).value === 'auto';
    if (esperaDelPlay) { clearInterval(esperaDelPlay); esperaDelPlay = null; }
    if (st.playing) {
      if (typeof window.stop === 'function') window.stop();
      else if (typeof window.togglePlay === 'function') window.togglePlay();
      setTimeout(refresh, 120);
      return;
    }
    window.CargaDeFondo?.abrirArranque();
    const arrancar = () => {
      // Ya suena: lo accesorio (atmósfera, modelo melódico) baja en cuanto los primeros compases piden lo suyo.
      window.CargaDeFondo?.cerrarTrasSonar();
      const botonReal = byId('autoDjPlayBtn');
      if (botonReal) botonReal.click();
      else if (typeof window.togglePlay === 'function') window.togglePlay();
      // Modo coche: la ruta <audio>+MediaSession (notificación del sistema y controles del
      // volante) solo se enganchaba desde la fachada móvil; en modo sencillo quedaba sin
      // notificación. Es idempotente: si el grafo aún no existe, no hace nada y el próximo
      // play lo reintenta.
      if (window.BackgroundPlayback) window.BackgroundPlayback.enable();
      setTimeout(refresh, 120);
    };
    // ARRANQUE GARANTIZADO también aquí (PLAN-LA-REHOSTIA F1·T2): el ▶ a secas sorteaba el estilo DENTRO
    // del arranque del AutoDJ y sonaba al momento con sustitutos (medido en 4G: lofi, 129 notas con el
    // sinte que imita al banco en 40 s). Se sortea antes —lo mismo que hacía set-enabled, en modo
    // system: la rotación sigue libre— y se espera a sus bancos como con las tarjetas, con el mismo tope.
    // El play del AutoDJ (autodj-controls) relee los selectores. Con el del panel Pro en otra cosa que el de la
    // portada lo igualaba CON evento: el estilo ya decidido volvía a «auto» y set-enabled sorteaba otro —el ▶
    // precargaba y esperaba los bancos de un estilo para que sonara otro (cazado con el demo: techno elegido,
    // sonó afrobeats)—. Y con el de la portada diciendo el estilo (lo escribe el aplicador de abajo) la receta
    // sencilla lo fijaba CON bloqueo y la rotación se paraba. Si se pulsó en «Aleatorio», los dos dicen «auto»
    // (sin eventos) al pulsar: la receta conserva el estilo decidido sin bloqueo, como siempre.
    const pulsarConElGeneroDecidido = () => {
      const genero = (window.state || {}).autoComposerGenre;
      const unificado = byId('autoDjGenreUnified');
      const delPanel = byId('autoComposerGenre');
      if (pulsadoEnAleatorio && genero && genero !== 'auto' && unificado && delPanel
          && delPanel.querySelector('option[value="auto"]')) {
        unificado.value = 'auto';
        delPanel.value = 'auto';
      }
      arrancar();
    };
    const arrancarConBancos = () => {
      if (saltarEspera || window.PORTADA_ESPERA_BANCOS === false) { pulsarConElGeneroDecidido(); return; }
      const estado = window.state || {};
      if (estado.autoComposerGenre === 'auto' && typeof window.resolveAutoComposerGenre === 'function'
          && typeof window.setAutoComposerGenre === 'function') {
        window.setAutoComposerGenre(window.resolveAutoComposerGenre('auto'), { mode: 'system' });
      }
      const genero = (window.state || {}).autoComposerGenre;
      // Fijar el género así no precarga nada (eso lo hace el arranque del AutoDJ). Se aplica ya, como hace
      // una tarjeta sin sonar (autodj-setups): la sincronización baja los bancos en su orden —las pistas y el
      // bajo delante— y el kit. Con una lista propia, en 4G reggae bajaba la trompeta la primera y sonaba
      // con 219 sustitutos en 40 s. Sin el aplicador, la lista propia de reserva.
      const faltanAlPulsar = genero && genero !== 'auto' ? bancosDeLasPistasQueFaltan(genero) : [];
      let caraPreparada = null;
      if (faltanAlPulsar.length && typeof window.applyAutoComposerGenreImmediate === 'function') {
        try {
          window.applyAutoComposerGenreImmediate(genero, { smoothTransition: false, skipSongReroll: true });
          // Aplicar el estilo ha sorteado la cara cuyos bancos se esperan: que el arranque la conserve (set-enabled).
          caraPreparada = { genero, cara: ((window.state || {}).autoComposerSongRecipe || {}).name || '' };
        } catch (error) { window.RedDeFallos?.avisar(error, 'portada: aplicar el estilo al pulsar ▶'); }
      } else if (faltanAlPulsar.length && typeof window.preloadInstrumentBanks === 'function') {
        window.preloadInstrumentBanks(faltanAlPulsar).catch((error) => window.RedDeFallos?.avisar(error, 'portada: precargar al pulsar ▶'));
        if (typeof window.prepararKitDelGenero === 'function') {
          window.prepararKitDelGenero(genero).catch((error) => window.RedDeFallos?.avisar(error, 'portada: kit al pulsar ▶'));
        }
      }
      const desdeMs = Date.now();
      const intentarArrancar = () => {
        const faltan = genero && genero !== 'auto' ? bancosDeLasPistasQueFaltan(genero) : [];
        if (faltan.length && Date.now() - desdeMs < ESPERA_BANCOS_MAX_MS) {
          lemaDeIntencion = { texto: 'Preparando los instrumentos…', hastaMs: Date.now() + 1000 };
          if (byId('smLema')) byId('smLema').textContent = lemaDeIntencion.texto;
          return false;
        }
        if (esperaDelPlay) { clearInterval(esperaDelPlay); esperaDelPlay = null; }
        lemaDeIntencion = null;
        // La cara sorteada al pulsar viaja al arranque (set-enabled la fija) solo durante este clic.
        const estadoDelPlay = window.state || {};
        estadoDelPlay.autoComposerCaraDeLaPortada = caraPreparada;
        try { pulsarConElGeneroDecidido(); } finally { estadoDelPlay.autoComposerCaraDeLaPortada = null; }
        return true;
      };
      if (!intentarArrancar()) {
        if (esperaDelPlay) clearInterval(esperaDelPlay);
        esperaDelPlay = setInterval(intentarArrancar, 300);
      }
    };
    // En frío el listener de autoDjPlayBtn aún no existe (AutoDJControls se
    // engancha cuando nace el AudioContext con el primer gesto + poll 500 ms):
    // esperar al enganche en vez de clicar al vacío.
    if (window.AutoDJControls && window.AutoDJControls.isActive === false) {
      let intentosRestantes = 10;
      // Que se vea que el clic ha entrado: sin esto, hasta 4 s sin ninguna señal (y la gente pulsa otra vez).
      if (byId('smLema')) byId('smLema').textContent = 'Preparando los instrumentos…';
      esperaDelEnganche = setInterval(() => {
        if (window.AutoDJControls.isActive || --intentosRestantes <= 0) {
          clearInterval(esperaDelEnganche);
          esperaDelEnganche = null;
          arrancarConBancos();
        }
      }, 400);
      return;
    }
    arrancarConBancos();
  }

  function wire() {
    rootEl.querySelectorAll('.sm-tarjeta').forEach((tarjeta) => {
      tarjeta.addEventListener('click', () => elegirYSonar(tarjeta.dataset.genero));
    });

    byId('smPlay').addEventListener('click', alPulsarPlay);

    byId('smSorpresa').addEventListener('click', () => {
      const actual = window.DirectorDeFusion?.generoALaVista?.(window.state?.autoComposerGenre) ?? window.state?.autoComposerGenre;
      const candidatos = AMBIENTES.filter((a) => a.genero !== actual);
      const elegido = candidatos[Math.floor(Math.random() * candidatos.length)];
      // Como las tarjetas y los chips: en pausa, aplicarAmbiente cambiaba el nombre y el color pero no sonaba.
      elegirYSonar(elegido.genero);
    });

    conectarCara();
    byId('smSiguiente').addEventListener('click', siguienteCancion);


    // MANDO EN VIVO (frente 8, 2026-09-08): los tres empujes del director. El plan replanifica
    // en la siguiente frontera de frase (múltiplo de 8): lo que pides llega cuadrado, no de golpe.
    const EMPUJES = { smEmpujeDrop: 'drop', smEmpujeTema: 'tema', smEmpujeEnergia: 'energia' };
    for (const [idBoton, tipo] of Object.entries(EMPUJES)) {
      const boton = byId(idBoton);
      if (!boton) continue;
      boton.addEventListener('click', () => {
        if (!window.PlanDeCancion || typeof window.PlanDeCancion.empujar !== 'function') return;
        let resultado = null;
        try { resultado = window.PlanDeCancion.empujar(tipo); } catch (e) { window.RedDeFallos?.avisar(e, 'simple-mode.empujar'); }
        if (!resultado || resultado.sinEfecto) {
          decirEnElLema(tipo === 'drop' ? 'El pico ya está aquí…' : 'No hay canción todavía…');
        } else {
          const enBar = Number.isFinite(resultado.enBar) ? ` (compás ${resultado.enBar})` : '';
          decirEnElLema(tipo === 'drop' ? `Drop en la próxima frase${enBar}…`
            : tipo === 'tema' ? `El tema vuelve en la próxima frase${enBar}…` : 'Subiendo la energía…');
        }
        boton.classList.add('sm-empuje-activo');
        setTimeout(() => boton.classList.remove('sm-empuje-activo'), 1600);
      });
    }

    byId('smEnergia').addEventListener('input', () => {
      const fader = byId('smEnergia');
      const real = byId('autoDjEnergyUnified');
      if (real) { real.value = fader.value; fire(real); }
      pintarEnergia(Number(fader.value));
    });

    // Volumen 0-100 ↔ headerMasterVol (0-1.5, 1 = nominal).
    byId('smVolumen').addEventListener('input', () => {
      const real = byId('headerMasterVol');
      if (!real) return;
      const max = Number(real.max) || 1.5;
      real.value = String(window.MasterChain.valorDelVolumenEnLaPosicion(Number(byId('smVolumen').value) / 100, max));   // como se oye (12-07)
      fire(real);
    });

    // TIMÓN Y SESIONES (2026-10-13, plan de sesiones): se pintan al abrir el cajón (cajon-de-sesiones.js).
    // LA BANDA (2026-11-18): señalar a un músico. Solo mira y escucha con el cajón abierto (cajon-de-la-banda.js).
    const cajonBanda = byId('smCajonBanda');
    if (cajonBanda) cajonBanda.addEventListener('toggle', () => { if (cajonBanda.open) window.DirigirLaBanda?.cajon?.montar('smHuecoBanda'); else window.DirigirLaBanda?.cajon?.desmontar(); });
    const cajonTimon = byId('smCajonTimon');
    if (cajonTimon) cajonTimon.addEventListener('toggle', () => { if (cajonTimon.open) window.CajonDeSesiones?.montarTimon('smHuecoTimon'); });
    const cajonSesiones = byId('smCajonSesiones');
    if (cajonSesiones) cajonSesiones.addEventListener('toggle', () => { if (cajonSesiones.open) window.CajonDeSesiones?.montarSesiones('smHuecoSesiones'); });

    // DIRECTOR (2026-09-08): plan manual, sesión y suite en la portada, con el mando compartido.
    const cajonDirector = byId('smCajonDirector');
    if (cajonDirector) {
      cajonDirector.addEventListener('toggle', () => {
        if (!window.DirectorUI) return;
        if (cajonDirector.open) window.DirectorUI.montarEn('smHuecoDirector', { conEmpujes: false, sinDecir: true });
        else window.DirectorUI.desmontar('smHuecoDirector');
      });
    }

    byId('smAvanzado').addEventListener('click', () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch (_e) { /* sin storage */ }
      hide();
    });
  }

  function pintarEnergia(valor01a100) {
    const texto = valor01a100 < 34 ? 'tranquila' : valor01a100 < 67 ? 'media' : 'a tope';
    const chip = byId('smEnergiaTexto');
    if (chip) chip.textContent = texto;
  }

  // ---- Adopción de paneles reales del AutoDJ (acceso completo sin renderizar el DAW) ----
  // Mueve el nodo real dentro del cajón; sus listeners directos viajan con él y los
  // delegados en document siguen burbujeando. Al salir se devuelve a su sitio exacto.
  function adoptarPanelReal(idPanel, idHueco) {
    if (panelesAdoptados.has(idPanel)) return;
    const panel = byId(idPanel);
    const hueco = byId(idHueco);
    if (!panel || !hueco) return;
    panelesAdoptados.set(idPanel, { el: panel, parent: panel.parentNode, next: panel.nextSibling });
    hueco.appendChild(panel);
  }
  function liberarPanelesReales() {
    panelesAdoptados.forEach(({ el, parent, next }) => {
      try { parent.insertBefore(el, next); } catch (_e) { window.RedDeFallos?.anotar(_e, 'simple-mode.js · liberarPanelesReales'); /* padre desmontado: se queda donde está */ }
    });
    panelesAdoptados.clear();
  }

  // Asegura que los selects reales estén poblados con TODOS los géneros (sus
  // pobladores son perezosos) antes de espejar o adoptar. Incluye el select Pro
  // (#autoComposerGenre): la cadena unificado→Pro se rompe en silencio si el Pro
  // aún tiene sus opciones estáticas viejas (sin los géneros nuevos, el value
  // queda "" y el estado no cambia).
  function asegurarSelectsPoblados() {
    const selectUnificado = byId('autoDjGenreUnified');
    try {
      if (selectUnificado && !selectUnificado.querySelector('optgroup')
          && typeof window.rebuildUnifiedGenreSelectGrouped === 'function') {
        window.rebuildUnifiedGenreSelectGrouped();
      }
      const selectPro = byId('autoComposerGenre');
      if (selectPro && !selectPro.querySelector('optgroup')
          && typeof window.refreshAutoComposerControls === 'function') {
        window.refreshAutoComposerControls();
      }
      const selectSecundario = byId('autoDjSecondaryGenreUnified');
      if (selectSecundario && selectSecundario.options.length < 5
          && typeof window.populateSecondaryGenreSelects === 'function') {
        window.populateSecondaryGenreSelects();
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'simple-mode.js · asegurarSelectsPoblados'); /* poblar es best-effort; los selects estáticos siguen valiendo */ }
  }

  // Catálogo COMPLETO de estilos como chips visibles agrupados por familia,
  // construido desde el select real (una sola fuente de verdad: si mañana hay
  // un género nuevo, aparece solo). Los 12 de las tarjetas grandes no se repiten.
  function construirCatalogoEstilos() {
    const origen = byId('autoDjGenreUnified');
    const contenedor = byId('smCatalogo');
    if (!origen || !contenedor) return;
    const firma = origen.innerHTML;
    if (contenedor.dataset.firma === firma) return;
    contenedor.dataset.firma = firma;

    // Los dos MODOS rotan ("¿cuál es el de rotación?" no estaba claro, 2026-07-11):
    // Aleatorio = un estilo por canción; Combinar = además fusiona dos en capas.
    const TOOLTIP_MODO = {
      auto: 'Rotación libre: cada canción un estilo distinto, elegido por Ravero',
      mixed: 'Rotación libre + fusión: cada canción puede mezclar DOS estilos en capas',
    };
    const chipHtml = (opcion) =>
      `<button class="sm-chip-estilo" data-genero="${opcion.value}"${TOOLTIP_MODO[opcion.value] ? ` title="${TOOLTIP_MODO[opcion.value]}"` : ''}>${opcion.textContent}</button>`;
    const enTarjetas = new Set(AMBIENTES.map((a) => a.genero));
    let html = '';
    // Aleatorio/Combinar viven fuera de los optgroups: van primero.
    const modos = [...origen.querySelectorAll(':scope > option')];
    if (modos.length) {
      html += `<div class="sm-grupo"><h2>MODOS</h2><div class="sm-chips-estilos">${modos.map(chipHtml).join('')}</div></div>`;
    }
    origen.querySelectorAll('optgroup').forEach((grupo) => {
      const opciones = [...grupo.querySelectorAll('option')].filter((o) => !enTarjetas.has(o.value));
      if (!opciones.length) return;
      html += `<div class="sm-grupo"><h2>${grupo.label.toUpperCase()}</h2><div class="sm-chips-estilos">${opciones.map(chipHtml).join('')}</div></div>`;
    });
    contenedor.innerHTML = html;
    contenedor.style.display = 'flex';
    contenedor.style.flexDirection = 'column';
    contenedor.style.gap = '13px';
    contenedor.querySelectorAll('.sm-chip-estilo').forEach((chip) => {
      chip.addEventListener('click', () => elegirYSonar(chip.dataset.genero));
    });
  }

  // ---- Visualizador propio: anillos radiales que respiran con el analyser real ----
  function ensureVizCanvas() {
    if (vizCanvasEl || !vizHostEl) return;
    vizCanvasEl = document.createElement('canvas');
    vizCanvasEl.setAttribute('aria-hidden', 'true');
    vizHostEl.appendChild(vizCanvasEl);
    window.addEventListener('resize', resizeVizCanvas);
  }
  function resizeVizCanvas() {
    if (!vizCanvasEl || !visible) return;
    const caja = vizHostEl.getBoundingClientRect();
    // Tope 2 (como la rejilla, escenario-visual.js): a pantalla completa en 4K eran ~8 MP en 'lighter' a 30 fps.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    vizCanvasEl.width = Math.max(1, Math.round(caja.width * dpr));
    vizCanvasEl.height = Math.max(1, Math.round(caja.height * dpr));
    vizCanvasEl.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Energía 0..1 desde el analyser compartido del visualizador (solo lectura).
  function leerEnergiaAnalyser() {
    const analyser = window.visualizerState?.analyser;
    if (!analyser || !window.state?.playing) return 0;
    if (!vizFrequencyData || vizFrequencyData.length !== analyser.frequencyBinCount) {
      vizFrequencyData = new Uint8Array(analyser.frequencyBinCount);
    }
    analyser.getByteFrequencyData(vizFrequencyData);
    const bandas = Math.min(64, vizFrequencyData.length);
    let suma = 0;
    for (let i = 0; i < bandas; i++) suma += vizFrequencyData[i];
    return bandas ? suma / (bandas * 255) : 0;
  }

  function dibujarViz(tiempoMs) {
    vizFrameId = 0;
    if (!visible || !vizCanvasEl) return;
    const ancho = vizHostEl.clientWidth, alto = vizHostEl.clientHeight;
    const ctx = vizCanvasEl.getContext('2d');
    ctx.clearRect(0, 0, ancho, alto);

    const t = tiempoMs / 1000;
    const energiaObjetivo = window.state?.playing ? (0.15 + leerEnergiaAnalyser() * 1.1) : 0.1;
    vizEnergiaSuavizada += (energiaObjetivo - vizEnergiaSuavizada) * 0.08;

    // El color MUTA hacia la paleta del género en curso en vez de saltar (una interpolación
    // por frame; el camino corto por la rueda de tonos para que no dé la vuelta larga).
    let deltaTono = ((vizIdioma.tono - vizHue + 540) % 360) - 180;
    vizHue = (vizHue + deltaTono * 0.05 + 360) % 360;
    const giroEnTempo = t * vizIdioma.giro * Math.PI * 2;   // una vuelta por compás

    // VISUAL LIGADO AL PLAN (frente 9, 2026-09-08): el anillo CRECE hacia el clímax, el color
    // gira en la modulación y el invitado aparece como órbita propia. Solo lectura del plan.
    const lecturaPlan = window.VisualDelPlan ? window.VisualDelPlan.leer() : null;
    if (lecturaPlan && lecturaPlan.modulado) vizHue = (vizHue + 0.6) % 360;   // deriva lenta tras la subida: otro color, mismo género
    const centroX = ancho * 0.62, centroY = alto * 0.44;
    const radioBase = Math.min(ancho, alto) * 0.22 * vizIdioma.expansion * (lecturaPlan ? lecturaPlan.crecimiento : 1);

    // EL ESCENARIO NUEVO (2026-10-23, src/ui/escenario-visual.js): radar, espectro radial, ondas de
    // pulso, arcos de HUD y chispas. El dibujo de abajo es el de antes: queda con EscenarioVisual.activo = false.
    const escenarioNuevo = window.EscenarioVisual && window.EscenarioVisual.activo !== false;
    if (escenarioNuevo) {
      window.EscenarioVisual.dibujar(ctx, ancho, alto, t, {
        // Algo más pequeño que el anillo de antes: el espectro y los arcos se abren hasta ×2,4.
        centroX, centroY, radioBase: radioBase * 0.78, radioRejilla: Math.min(ancho, alto) * 0.22 * 0.78, tono: vizHue, tono2: vizIdioma.tono2, sat: vizIdioma.sat,
        idioma: vizIdioma, energia: vizEnergiaSuavizada, giroEnTempo,
        frecuencias: window.state?.playing && vizFrequencyData ? vizFrequencyData : null,
      });
    }
    for (let anillo = 0; !escenarioNuevo && anillo < vizIdioma.anillos; anillo++) {
      ctx.beginPath();
      const puntos = 90;
      // Los lóbulos son las notas de la escala: cada anillo dibuja una subdivisión del modo.
      const lobulos = vizIdioma.lobulos + anillo * 2;
      for (let i = 0; i <= puntos; i++) {
        const angulo = (i / puntos) * Math.PI * 2 + giroEnTempo * (anillo % 2 ? -0.5 : 1);
        const onda = Math.sin(angulo * lobulos + t * (0.4 + anillo * 0.25) * vizIdioma.nervio)
          * Math.sin(angulo * 2 - t * 0.6 * vizIdioma.nervio);
        const radio = radioBase * (1 + anillo * 0.34)
          + onda * radioBase * 0.3 * vizEnergiaSuavizada;
        const x = centroX + Math.cos(angulo) * radio;
        const y = centroY + Math.sin(angulo) * radio;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      // Los anillos alternan entre los dos tonos de la paleta del género.
      const tonoAnillo = anillo % 2 ? vizIdioma.tono2 : vizHue;
      ctx.strokeStyle = `hsla(${tonoAnillo}, ${vizIdioma.sat}%, ${68 - anillo * 8}%, ${0.5 - anillo * 0.09})`;
      ctx.lineWidth = 1.6 - anillo * 0.3;
      ctx.stroke();
    }

    // Las partículas orbitan EN TEMPO y se reparten según los lóbulos de la escala, así que
    // su constelación también cambia con el modo. Mismo bucle de antes: solo otros números.
    for (let particula = 0; !escenarioNuevo && particula < 26; particula++) {
      const anguloOrbita = giroEnTempo * (0.35 + (particula % 5) * 0.12)
        + particula * (Math.PI * 2 / vizIdioma.lobulos);
      const radioOrbita = radioBase * (1.15 + (particula % 7) * 0.22);
      const x = centroX + Math.cos(anguloOrbita) * radioOrbita * 1.25;
      const y = centroY + Math.sin(anguloOrbita) * radioOrbita * 0.82;
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + (particula % 3) * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${particula % 3 ? vizHue : vizIdioma.tono2}, ${vizIdioma.sat}%, 75%, ${0.2 + vizEnergiaSuavizada * 0.4})`;
      ctx.fill();
    }

    if (lecturaPlan) window.VisualDelPlan.dibujar(ctx, ancho, alto, t, lecturaPlan, { centroX, centroY, radioBase, tono: vizHue, tono2: vizIdioma.tono2, sat: vizIdioma.sat, limiteY: (byId('smPlay') || {}).parentElement ? byId('smPlay').parentElement.offsetTop : alto * 0.7,
      techoY: (byId('smLema') || {}).parentElement ? byId('smLema').parentElement.offsetTop + byId('smLema').parentElement.offsetHeight : 0 });

    if (!escenarioNuevo) {
      const brillo = ctx.createRadialGradient(centroX, centroY, 0, centroX, centroY, radioBase * 2.2);
      brillo.addColorStop(0, `hsla(${vizHue}, 90%, 60%, ${0.04 + vizEnergiaSuavizada * 0.1})`);
      brillo.addColorStop(1, 'transparent');
      ctx.fillStyle = brillo;
      ctx.fillRect(0, 0, ancho, alto);
    }

    // EN PAUSA LARGA EL ANILLO SE QUEDA QUIETO (2026-12-09, «lo dejé en pausa y no debería gastar»): a 8 fotogramas
    // por segundo el lienzo con sus degradados se comía ~24 % de un núcleo con Ravero callado toda la noche. Cuando
    // el audio ya duerme (15 s tras parar: scheduleAudioContextIdleSuspend) se queda el último dibujo y el bucle
    // vuelve con el evento audioContextResumed (play, un toque).
    const audioDormido = !window.state?.playing && window.audioCtx && window.audioCtx.state !== 'running';
    // Y LA PORTADA QUE NADIE HA TOCADO TAMBIÉN (12-15): antes del primer play no hay audioCtx, así que lo de arriba
    // no la dormía nunca y una pestaña abierta sin sonar dibujaba 8 veces por segundo para siempre. A los dos
    // minutos sin sonar ni mover el ratón se queda en el último dibujo; vuelve con el ratón, un toque o el play.
    if (window.state?.playing) ultimaSenalDeVidaMs = tiempoMs;
    const portadaOlvidada = !window.state?.playing && !window.audioCtx && tiempoMs - ultimaSenalDeVidaMs > 120000;
    if (!prefersReducedMotion() && !audioDormido && !portadaOlvidada) {
      const descansoMs = window.state?.playing ? VIZ_FRAME_MS_SONANDO : VIZ_FRAME_MS_PAUSA;
      vizSleepTimerId = window.setTimeout(() => {
        vizSleepTimerId = 0;
        if (visible && !vizFrameId) vizFrameId = requestAnimationFrame(dibujarViz);
      }, descansoMs);
    }
  }
  let ultimaSenalDeVidaMs = 0;
  for (const tipoDeSenal of ['pointermove', 'pointerdown', 'keydown']) {
    document.addEventListener(tipoDeSenal, () => {
      ultimaSenalDeVidaMs = performance.now();
      if (visible && vizCanvasEl && !window.audioCtx && modoEscenario !== 'eq' && !vizFrameId && !vizSleepTimerId && !prefersReducedMotion()) vizFrameId = requestAnimationFrame(dibujarViz);
    }, { passive: true });
  }
  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_e) { return false; }
  }
  function startVizLoop() {
    ensureVizCanvas();
    resizeVizCanvas();
    // Idempotente: crea el analyser si el ctx ya existe y aún no lo tiene
    // (su propio gate impide que arranque el bucle del panel de escritorio).
    try { if (typeof window.initVisualizer === 'function') window.initVisualizer(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'simple-mode.js · startVizLoop'); /* noop */ }
    if (!vizFrameId && !vizSleepTimerId) vizFrameId = requestAnimationFrame(dibujarViz);
  }
  function stopVizLoop() {
    if (vizFrameId) { cancelAnimationFrame(vizFrameId); vizFrameId = 0; }
    if (vizSleepTimerId) { window.clearTimeout(vizSleepTimerId); vizSleepTimerId = 0; }
  }
  // El anillo dormido con el audio (ver dibujarViz) despierta con él.
  document.addEventListener('audioContextResumed', () => {
    if (visible && modoEscenario !== 'eq') startVizLoop();
  });

  // ── EL ANILLO HABLA EL IDIOMA DE LA MÚSICA ────────────────────────────────────
  // El anillo reaccionaba al volumen del máster y nada más: mismo color, mismos 3 anillos
  // y los mismos lóbulos tanto en un techno como en un lamento celta. Ahora su FORMA sale
  // de lo que se está componiendo — y sale GRATIS, porque son datos que ya viven en state:
  //   · LÓBULOS = nº de notas de la escala vigente (pentatónica 5, modal 7, cromática 12).
  //     La figura tiene literalmente la forma del modo que suena. Es la parte que más
  //     "habla el idioma": un maqam de 7 y un blues de 6 dibujan geometrías distintas.
  //   · TONO = paleta por familia de género (electrónica fría, world ámbar, banda cálida,
  //     atmósfera profunda). Se lerpea suave, así que al cambiar de género el color MUTA.
  //   · GIRO = bloqueado al BPM: una vuelta por compás. El anillo gira EN TEMPO.
  //   · FASE MACRO = cuántos anillos y cuánto se expanden (intro recogido, build creciendo,
  //     peak en flor, break contraído).
  //   · EMOCIÓN de la canción (emotion-engine) = saturación y nervio del trazo.
  // Todo esto se recalcula en el tick de 700ms que ya existía. El bucle de dibujo hace
  // exactamente el mismo trabajo que antes: los mismos bucles, con otros números.
  const vizIdioma = { tono: 175, tono2: 285, lobulos: 3, anillos: 3, expansion: 1, sat: 88, nervio: 1, giro: 0.5 };
  // Diagnóstico en vivo: window.__vizIdioma dice qué está leyendo el anillo de la música.
  try { window.__vizIdioma = vizIdioma; } catch (_e) { window.RedDeFallos?.anotar(_e, 'simple-mode.js · arranque'); /* solo lectura: no es crítico */ }
  const PALETA_POR_GENERO = [
    [/^(techno|hardtechno|acid|minimal|industrial|gabber|hardcore|dark)/, 188, 300],
    [/^(house|deephouse|techhouse|edm|trance|psytrance|goa|synthwave)/, 205, 320],
    [/^(drumandbass|jungle|dubstep|breakbeat|trap|drill|raggamuffin)/, 150, 275],
    [/^(rock|hardrock|metal|punk|grunge|funkrock)/, 12, 45],
    [/^(jazz|blues|soul|funk|bossanova)/, 32, 200],
    [/^(reggae|ska|dub|afrobeats)/, 80, 45],
    [/^(salsa|latin|reggaeton|flamenco|gypsyswing)/, 20, 340],
    [/^(celtic|celta|balkan|balkanbeats|arabic|indian|asiandub|nativeamerican|world|maqam)/, 40, 165],
    [/^(ambient|newage|ingravidez|orbita|sueno|chillout|lofi|downtempo)/, 225, 275],
    [/^(classical|orchestral|cinematic)/, 210, 45],
  ];
  // Sesgo por emoción: la música alegre satura y se mueve; la triste se apaga y se aquieta.
  const EMOCION_VIZ = {
    alegria: [1.08, 1.15], esperanza: [1.04, 1.05], asombro: [1.0, 0.9],
    amor: [0.96, 0.85], nostalgia: [0.82, 0.8], tristeza: [0.7, 0.68],
    furia: [1.12, 1.3], agresividad: [1.1, 1.25], misterio: [0.85, 0.78],
    ansiedad: [0.9, 1.2], epica: [1.1, 1.0], osadia: [1.1, 1.2], deseo: [0.95, 0.8], euforia: [1.15, 1.35],
  };

  function actualizarIdiomaViz() {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    for (const [patron, tono, tono2] of PALETA_POR_GENERO) {
      if (patron.test(genero)) { vizIdioma.tono = tono; vizIdioma.tono2 = tono2; break; }
    }
    // Los lóbulos SON las notas de la escala: la geometría dice qué modo suena.
    const mapaEscalas = window.AUTO_COMPOSER_SCALE_MAP;
    const escala = mapaEscalas && mapaEscalas[st.autoComposerScale];
    vizIdioma.lobulos = Array.isArray(escala) ? Math.max(3, Math.min(12, escala.length)) : 5;
    // La fase macro decide cuánto respira la figura.
    const fase = String(st.autoComposerMacroPhase || 'groove');
    const PORFASE = { intro: [3, 0.82], groove: [3, 1], build: [4, 1.12], peak: [5, 1.3],
      drop: [5, 1.28], break: [2, 0.72], final: [4, 1.2], outro: [2, 0.7] };
    const [anillos, expansion] = PORFASE[fase] || PORFASE.groove;
    vizIdioma.anillos = anillos;
    vizIdioma.expansion = expansion;
    const [satMul, nervioMul] = EMOCION_VIZ[String(st.autoComposerSongEmotion || '')] || [1, 1];
    vizIdioma.sat = Math.max(35, Math.min(100, 88 * satMul));
    vizIdioma.nervio = nervioMul;
    // Giro EN TEMPO: una vuelta por compás (4 negras).
    const bpm = Math.max(40, Math.min(220, Number(st.bpm) || 120));
    vizIdioma.giro = (bpm / 60) / 4;
  }

  // ---- Ecualizador de instrumentos (ver el bloque de diseño arriba) ----
  const esPercusionEq = (id) => /^(kick|snare|hihat|clap|perc|tom)/.test(id);

  // COLOR POR FAMILIA: el arcoíris no informa; un color por rol sí. Grave→ámbar/rojo,
  // fundamento→naranja, cuerda/rítmica→verde, solista→cian, armonía→azul, aire→violeta.
  // Se escribe UNA vez al construir la fila (dos variables CSS), no por frame.
  function tonoDePista(id) {
    if (/^kick/.test(id)) return [12, 30];
    if (/^(snare|clap)/.test(id)) return [28, 45];
    if (/^(hihat|perc|tom)/.test(id)) return [45, 60];
    if (/^bass/.test(id)) return [155, 130];
    if (/^(guitar_rhythm|chords|organ)/.test(id)) return [95, 140];
    if (/^(guitar_lead|lead|melody|flute|ney|brass)/.test(id)) return [185, 205];
    if (/^(keys|arp|synth_stab)/.test(id)) return [215, 250];
    if (/^(pad|synth_pad|strings)/.test(id)) return [265, 295];
    return [200, 240];
  }

  // Firma del juego de canales: cambia cuando el género crea/poda sus pistas melódicas.
  // Sin esto el ecualizador se construía UNA vez —antes de que el género montara sus
  // pistas— y se quedaba enseñando solo batería y bajo para siempre.
  let eqFirmaCanales = '';
  function firmaDeCanales() {
    const canales = window.state?.channels || {};
    let firma = '';
    for (const [id] of EQ_PISTAS) if (canales[id]) firma += id + '|';
    return firma;
  }

  function construirEq() {
    if (!eqHostEl) return;
    const firma = firmaDeCanales();
    if (eqFilas.size && firma === eqFirmaCanales) return;
    eqFirmaCanales = firma;
    eqFilas.clear();
    const canales = window.state?.channels || {};
    const html = EQ_PISTAS.filter(([id]) => canales[id]).map(([id, etiqueta]) => {
      const [tono, tono2] = tonoDePista(id);
      return `
      <div class="sm-eq-fila${esPercusionEq(id) ? ' percusion' : ''}" data-pista="${id}"
           style="--h:${tono};--h2:${tono2}">
        <span class="sm-eq-nombre">${etiqueta}</span>
        <span class="sm-eq-pista">
          <i class="sm-eq-brillo"></i><i class="sm-eq-barra"></i>
          <i class="sm-eq-cresta"></i><i class="sm-eq-reflejo"></i>
        </span>
      </div>`;
    }).join('');
    eqHostEl.innerHTML = html;
    eqHostEl.querySelectorAll('.sm-eq-fila').forEach((fila) => {
      eqFilas.set(fila.dataset.pista, {
        fila,
        barra: fila.querySelector('.sm-eq-barra'),
        brillo: fila.querySelector('.sm-eq-brillo'),
        cresta: fila.querySelector('.sm-eq-cresta'),
        reflejo: fila.querySelector('.sm-eq-reflejo'),
        anterior: -1,
        cresta01: 0,
      });
    });
  }

  // ¿Cuánto material tiene esta pista en el compás en curso? Es lo que distingue
  // "el fader está arriba" de "está sonando": una pista puede estar a 0.8 y callada
  // porque su sección la deja descansar. Se consulta 1 vez cada 700ms, no por nota.
  function densidadEnCompas(idPista, pasoAbsoluto) {
    try {
      const clip = window.getActiveArrangementClipForTrack?.(idPista, pasoAbsoluto);
      if (!clip) return 0;
      const PASOS = window.STEPS || 16;
      if (!clip.midiClipId) {
        // Percusión: vive en el secuenciador de pasos, no en clips MIDI.
        const patron = window.state?.patterns?.[idPista];
        if (!Array.isArray(patron)) return 0;
        let golpes = 0;
        for (const paso of patron) if (paso) golpes += 1;
        return Math.min(1, golpes / 6);
      }
      const midi = window.getMidiClip?.(clip.midiClipId);
      const notas = midi && Array.isArray(midi.notes) ? midi.notes : null;
      if (!notas || !notas.length) return 0;
      const compasLocal = Math.floor((Math.round(Number(window.getClipLocalStep?.(clip, pasoAbsoluto)) || 0)) / PASOS);
      const desde = compasLocal * PASOS, hasta = desde + PASOS;
      let enCompas = 0;
      for (const nota of notas) {
        const paso = Number(nota.startStep) || 0;
        if (paso >= desde && paso < hasta) enCompas += 1;
      }
      // Si el clip es de 1 compás y el reloj cae fuera, contar el clip entero (se repite).
      if (!enCompas) enCompas = Math.min(notas.length, 4);
      return Math.min(1, enCompas / 6);
    } catch (_e) { return 0; }
  }

  function actualizarEq() {
    if (modoEscenario !== 'eq' || !eqHostEl) return;
    construirEq();   // no-op salvo que el género haya cambiado el juego de pistas
    if (!eqFilas.size) return;
    const st = window.state || {};
    const canales = st.channels || {};
    const sonando = Boolean(st.playing);
    const pasoAbsoluto = Math.max(0, Number(st.playbackStepCounter) || 0);
    for (const [idPista, refs] of eqFilas.entries()) {
      const canal = canales[idPista];
      if (!canal) continue;
      const volumen = Number(canal.volume);
      const mudo = canal.muted === true || !Number.isFinite(volumen) || volumen <= 0.0001;
      const actividad = (sonando && !mudo) ? densidadEnCompas(idPista, pasoAbsoluto) : 0;
      // Nivel = cuánto se oye (fader) × cuánto habla (material del compás). Un suelo
      // pequeño cuando hay actividad para que la barra no desaparezca entre golpes.
      const nivel = (!sonando || mudo || actividad <= 0)
        ? 0
        : Math.max(0.12, Math.min(1, volumen * (0.45 + actividad * 0.55)));
      // Solo se escribe en el DOM si el valor CAMBIÓ de verdad: sin esto serían 24
      // escrituras de estilo cada tick aunque no se mueva nada.
      const redondeado = Math.round(nivel * 100) / 100;
      // CRESTA: sube al instante con el pico y cae sola (la transición larga del CSS hace
      // la caída). Es un número por pista, no un bucle.
      if (redondeado >= refs.cresta01) refs.cresta01 = redondeado;
      else refs.cresta01 = Math.max(redondeado, refs.cresta01 - 0.08);

      if (redondeado !== refs.anterior) {
        refs.anterior = redondeado;
        const escala = `scaleX(${redondeado})`;
        refs.barra.style.transform = escala;
        if (refs.brillo) refs.brillo.style.transform = escala;
        if (refs.reflejo) refs.reflejo.style.transform = `scaleX(${redondeado}) scaleY(-1)`;
        refs.fila.classList.toggle('suena', redondeado > 0.02);
      }
      // Tope al 98% para que la línea no se salga por el borde derecho de la pista.
      if (refs.cresta) refs.cresta.style.transform = `translateX(${(Math.min(0.98, refs.cresta01) * 100).toFixed(1)}%)`;
    }
    // El LATIDO va AL TEMPO: una variable CSS con la duración del pulso, escrita solo
    // cuando el BPM cambia. La animación la corre el compositor, no el JS.
    const bpm = Number(st.bpm) || 120;
    if (bpm !== eqBpmAnterior) {
      eqBpmAnterior = bpm;
      eqHostEl.style.setProperty('--eq-tempo', `${(60 / Math.max(40, Math.min(220, bpm))).toFixed(3)}s`);
    }
  }
  let eqBpmAnterior = 0;

  function aplicarModoEscenario() {
    const esEq = modoEscenario === 'eq';
    if (eqHostEl) {
      eqHostEl.classList.toggle('visible', esEq);
      eqHostEl.setAttribute('aria-hidden', esEq ? 'false' : 'true');
    }
    const botonModo = byId('smModoViz');
    if (botonModo) {
      botonModo.classList.toggle('activo', esEq);
      botonModo.setAttribute('aria-pressed', esEq ? 'true' : 'false');
      botonModo.textContent = esEq ? '◎' : '▤';
      botonModo.title = esEq ? 'Volver al anillo' : 'Ver los instrumentos que suenan';
    }
    if (vizCanvasEl) vizCanvasEl.style.opacity = esEq ? '0.16' : '1';
    if (esEq) {
      // El anillo deja de dibujarse: el ecualizador NO necesita bucle, así que este
      // modo consume MENOS que el visualizador normal.
      stopVizLoop();
      construirEq();
      actualizarEq();
    } else if (visible) {
      startVizLoop();
    }
  }

  // ---- Pantalla completa del escenario ----
  // Va sobre .sm-escenario y no sobre todo el Ravero: así el anillo/ecualizador quedan de
  // protagonistas ("sonando ahora") sin arrastrar los controles. Esc sale (lo da el
  // navegador). Con prefijo webkit para Safari, que aún no lleva el estándar sin prefijo.
  function elementoAPantallaCompleta() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function alternarPantallaCompleta() {
    const escenario = rootEl && rootEl.querySelector('.sm-escenario');
    if (!escenario) return;
    try {
      if (elementoAPantallaCompleta()) {
        (document.exitFullscreen || document.webkitExitFullscreen || (() => {})).call(document);
      } else {
        (escenario.requestFullscreen || escenario.webkitRequestFullscreen || (() => {})).call(escenario);
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'simple-mode.js · alternarPantallaCompleta'); /* el navegador puede negarlo sin gesto de usuario: no es crítico */ }
  }
  function irALosEstilos() {
    const pregunta = rootEl && rootEl.querySelector('.sm-pregunta');
    if (!pregunta) return;
    pregunta.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const columna = pregunta.closest('.sm-columna') || pregunta;
    columna.classList.remove('sm-destello');
    void columna.offsetWidth;   // reinicia la animación si se pulsa dos veces seguidas
    columna.classList.add('sm-destello');
    setTimeout(() => columna.classList.remove('sm-destello'), 1200);
    const primeraTarjeta = rootEl.querySelector('.sm-tarjeta');
    if (primeraTarjeta) primeraTarjeta.focus({ preventScroll: true });
  }
  // Sin pantalla completa (el iPhone no la da a un elemento) «Mira» igual esconde los mandos.
  function empezarAMirar() {
    const escenario = rootEl && rootEl.querySelector('.sm-escenario');
    if (!escenario) return;
    escenario.classList.add('sm-solo-mirar');
    if (!elementoAPantallaCompleta()) alternarPantallaCompleta();
    resizeVizCanvas();
  }
  function dejarDeMirar() {
    const escenario = rootEl && rootEl.querySelector('.sm-escenario');
    if (escenario) escenario.classList.remove('sm-solo-mirar');
    if (elementoAPantallaCompleta()) alternarPantallaCompleta();
    resizeVizCanvas();
  }
  function alCambiarPantallaCompleta() {
    // Salir con Esc también es dejar de mirar.
    if (!elementoAPantallaCompleta()) rootEl?.querySelector('.sm-escenario')?.classList.remove('sm-solo-mirar');
    // El canvas del anillo se dimensiona desde getBoundingClientRect: al entrar o salir
    // cambia de tamaño y sin esto se vería estirado o pixelado.
    resizeVizCanvas();
    const boton = byId('smPantalla');
    if (boton) {
      const dentro = Boolean(elementoAPantallaCompleta());
      boton.textContent = dentro ? '⤢' : '⛶';
      boton.title = dentro ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa (Esc para salir)';
    }
  }

  function alternarModoEscenario() {
    modoEscenario = modoEscenario === 'eq' ? 'anillo' : 'eq';
    try { localStorage.setItem(EQ_STORAGE_KEY, modoEscenario); } catch (_e) { /* sin storage */ }
    aplicarModoEscenario();
  }

  // El nombre que ve el oyente: el de su tarjeta si la tiene, si no la etiqueta del selector.
  function nombreDeGeneroALaVista(genero) {
    const ambiente = ambientePorGenero(genero);
    if (ambiente) return ambiente.nombre;
    return (typeof window.formatAutoDjGenreLabel === 'function') ? window.formatAutoDjGenreLabel(genero) : genero;
  }

  // CON QUÉ SE MEZCLA (2026-12-14, el usuario: «pone el género que está sonando, pero no si está
  // mezclado y con qué»). Mismo estado que el deslizador de mezcla: segundo género y su porcentaje.
  // El rótulo del reparto (quién lleva el pulso y qué pone el otro) va de título al pasar el ratón.
  function pintarMezcla(st) {
    const mezclaEl = byId('smMezcla');
    if (!mezclaEl) return;
    const segundo = String((window.SegundoGenero ? window.SegundoGenero.aLaVista(st) : st.autoComposerSecondaryGenre) || 'none');
    const cantidad = Math.max(0, Math.min(1, Number(st.autoComposerGenreBlend) || 0));
    const hayMezcla = segundo !== 'none' && cantidad > 0;
    mezclaEl.hidden = !hayMezcla;
    if (!hayMezcla) return;
    const texto = `+ ${nombreDeGeneroALaVista(segundo)} al ${Math.round(cantidad * 100)} %`;
    if (mezclaEl.textContent !== texto) mezclaEl.textContent = texto;
    const reparto = (window.RepartoDePapeles && typeof window.RepartoDePapeles.rotulo === 'function')
      ? window.RepartoDePapeles.rotulo() : '';
    mezclaEl.title = reparto || 'Mezclado con otro estilo';
  }

  // Info en vivo: género/sección/escala/BPM desde el estado y los badges reales.
  function refresh() {
    if (!visible) return;
    const st = window.state || {};

    // Género efectivo: los virtuales órbita/sueño viven como ingravidez+flag (un dueño: generoALaVista).
    const generoEfectivo = String(((typeof window.generoALaVista === 'function')
      ? window.generoALaVista(st.autoComposerGenre) : st.autoComposerGenre) || '');
    const ambiente = ambientePorGenero(generoEfectivo);
    // CARA (2026-09-09, el usuario: "¿dónde está el desplegable? yo no lo veo" — escucha desde
    // esta fachada, no desde el panel): las caras del género vivo, con la que suena marcada.
    refrescarCara(st);

    const nombreEl = byId('smAmbienteNombre');
    if (ambiente) {
      nombreEl.textContent = ambiente.nombre;
      byId('smLema').textContent = ambiente.pista.charAt(0).toUpperCase() + ambiente.pista.slice(1) + '.';
      rootEl.style.setProperty('--sm-hue', String(ambiente.hue));
      vizHue = ambiente.hue;
    } else {
      // Género fuera del catálogo (select de estilos, rotación en "auto/mixed"…):
      // se muestra tal cual, sin tarjeta marcada.
      const NOMBRES_MODO = { auto: 'Aleatorio', mixed: 'Combinado' };
      nombreEl.textContent = NOMBRES_MODO[generoEfectivo]
        || ((typeof window.formatAutoDjGenreLabel === 'function')
          ? window.formatAutoDjGenreLabel(generoEfectivo) : (generoEfectivo || '—'));
      byId('smLema').textContent = st.autoComposerGenreManualLock
        ? 'Tu elección.' : 'Elegido por Ravero.';
    }
    rootEl.querySelectorAll('.sm-tarjeta').forEach((tarjeta) => {
      tarjeta.setAttribute('aria-pressed', String(!!ambiente && tarjeta.dataset.genero === generoEfectivo));
    });

    pintarMezcla(st);

    // Cambio encolado (transición DJ): avisar de que viene de camino.
    const generoPendiente = String(st.autoComposerPendingGenre || '');
    if (generoPendiente && generoPendiente !== generoEfectivo) {
      const nombrePendiente = nombreDeGeneroALaVista(generoPendiente);
      byId('smLema').textContent = `Cambiando a ${nombrePendiente} en la próxima frase…`;
    }

    construirCatalogoEstilos();
    // Marcar el chip del estilo activo (auto/mixed se marcan por el género crudo).
    const generoCrudo = String(st.autoComposerGenre || '');
    rootEl.querySelectorAll('.sm-chip-estilo').forEach((chip) => {
      chip.setAttribute('aria-pressed',
        String(chip.dataset.genero === generoEfectivo || chip.dataset.genero === generoCrudo
          || (chip.dataset.genero === 'jam' && window.JamSession?.dirige?.() === true)));
    });
    // LA FICHA «SECCIÓN» SOLO CUANDO HAY SECCIONES (12-15): sin arreglo de estudio el dato es «Loop 3/8» para siempre
    // y no dice nada que no diga «fase». Con un arreglo de verdad (intro, estribillo…) vuelve a salir.
    const textoDeSeccion = (byId('autoDjSectionBadge') || {}).textContent || '';
    byId('smSeccion').textContent = textoDeSeccion || '—';
    byId('smSeccion').parentElement.hidden = !textoDeSeccion || /^loop\b/i.test(textoDeSeccion);
    const faseCruda = window.state && window.state.autoComposerMacroPhase;
    const chipFase = byId('smFase'); if (chipFase) chipFase.textContent = (faseCruda && (NOMBRE_DE_FASE[faseCruda] || faseCruda)) || '—';
    byId('smEscala').textContent = (byId('autoDjScaleBadge') || {}).textContent || '—';
    byId('smBpm').textContent = String(Math.round(Number(st.bpm) || 0) || '—');

    const sonando = !!st.playing;
    const playEl = byId('smPlay');
    playEl.classList.toggle('sm-sonando', sonando);
    playEl.setAttribute('aria-pressed', String(sonando));
    playEl.setAttribute('aria-label', sonando ? 'Pausar' : 'Reproducir');
    const estadoEl = byId('smEstado');
    estadoEl.textContent = sonando ? '● sonando' : '● en pausa';
    estadoEl.classList.toggle('sm-vivo', sonando);
    if (lemaDeIntencion && Date.now() < lemaDeIntencion.hastaMs && byId('smLema')) {
      byId('smLema').textContent = lemaDeIntencion.texto;
    }
    const rotuloEl = byId('smRotulo');
    if (rotuloEl) rotuloEl.textContent = sonando ? 'SONANDO AHORA' : 'LISTO PARA SONAR';

    const energiaReal = byId('autoDjEnergyUnified');
    if (energiaReal && document.activeElement !== byId('smEnergia')) {
      byId('smEnergia').value = energiaReal.value;
      pintarEnergia(Number(energiaReal.value));
    }
    const volumenReal = byId('headerMasterVol');
    if (volumenReal && document.activeElement !== byId('smVolumen')) {
      const max = Number(volumenReal.max) || 1.5;
      byId('smVolumen').value = String(Math.round(window.MasterChain.posicionDelVolumen(Number(volumenReal.value), max) * 100));
    }
    // El tercio de arriba del volumen es empuje sobre el nominal, y el máster solo concede el que
    // cabe limpio: en un género que ya va al tope no sube nada («se ha atascado», 30-09). Se dice.
    const rotuloDeVolumen = byId('smVolumenRotulo');
    if (rotuloDeVolumen) {
      const alTope = Boolean(window.MasterChain?.volumenPedidoAlTope?.());
      rotuloDeVolumen.textContent = alTope ? 'Volumen · al tope' : 'Volumen';
      rotuloDeVolumen.title = alTope ? 'La mezcla ya va al máximo limpio: el volumen que falta tiene que salir del altavoz' : '';
    }
  }

  function show() {
    if (window.SIMPLE_MODE_ENABLED === false) return;
    // En móvil manda la fachada móvil (mobile-dj.js); este modo es de escritorio.
    if (isViewportMobile() || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE)) return;
    buildShell();
    rootEl.classList.add('sm-on');
    window.IdiomaRavero?.reducir(document.getElementById('main-content'));
    document.body.classList.add('sm-active');
    document.body.classList.remove('sm-launcher-on');
    visible = true;
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch (_e) { /* sin storage */ }
    asegurarSelectsPoblados();
    adoptarPanelReal('autoDjUnifiedPanel', 'smHuecoControles');
    adoptarPanelReal('autoDjProControls', 'smHuecoMotor');
    // La LISTA DE REPRODUCCIÓN es de primera clase para el oyente que arma una
    // sesión: se saca del nivel Normal (enterrado en el cajón) a su propia sección
    // visible. Mismo nodo real → mismos listeners delegados y el render de
    // escritorio (genre-playlist-ui.js) la pinta esté donde esté. Se adopta DESPUÉS
    // del panel (su padre, la sección Normal, ya viajó al cajón) y liberar la
    // devuelve a su sitio dentro del panel.
    adoptarPanelReal('autoDjPlaylist', 'smHuecoLista');
    if (typeof window.renderGenrePlaylist === 'function') window.renderGenrePlaylist();
    // Entrada serena: cajones recogidos y columna arriba (algún restore del
    // workspace puede haberlos toqueteado durante el boot).
    for (const idDelCajon of ['smCajonControles', 'smCajonMotor', 'smCajonAvanzado']) { const cajon = byId(idDelCajon); if (cajon) cajon.open = false; }
    const columna = rootEl.querySelector('.sm-columna');
    if (columna) columna.scrollTop = 0;
    refresh();
    // aplicarModoEscenario arranca el bucle SOLO si toca anillo; en ecualizador no hay
    // bucle que arrancar (y de paso se ahorra el que había).
    // Siempre por aquí: arranca el anillo o el ecualizador SEGÚN el modo, y de paso deja
    // el botón con el icono/estado correctos (antes, en modo anillo, no se actualizaba).
    aplicarModoEscenario();
  }

  function hide() {
    if (rootEl) rootEl.classList.remove('sm-on');
    window.IdiomaRavero?.ampliar('estudio', document.getElementById('main-content'));
    document.body.classList.remove('sm-active');
    visible = false;
    // El panel de arreglo no se pinta bajo la portada (ui-tracks.js): al destaparlo, se pinta entero.
    try { window.updateArrangementTracks?.(); } catch (e) { window.RedDeFallos?.anotar(e, 'simple-mode · pintar el arreglo al salir'); }
    // Y el resto de lo que duerme bajo Ravero (arreglo, botones de bus, faders, cabezal): se repinta entero.
    try {
      window.updateArrangementUI?.(true);
      window.updateBusButtons?.();
      for (const idDePista of Object.keys((window.state && window.state.channels) || {})) window.syncTrackMixUi?.(idDePista);
    } catch (e) { window.RedDeFallos?.anotar(e, 'simple-mode · repintar la mesa al salir'); }
    stopVizLoop();
    liberarPanelesReales();
    syncLauncher();
  }

  // Botón flotante para entrar desde el modo avanzado (discreto, esquina inferior derecha).
  function buildLauncher() {
    if (byId('smLauncher')) return;
    injectStyles();
    const launcherEl = document.createElement('button');
    launcherEl.id = 'smLauncher';
    launcherEl.textContent = '🎛 Ravero';
    launcherEl.addEventListener('click', show);
    document.body.appendChild(launcherEl);
  }
  function syncLauncher() {
    if (window.SIMPLE_MODE_ENABLED === false) return;
    if (isViewportMobile()) { document.body.classList.remove('sm-launcher-on'); return; }
    buildLauncher();
    document.body.classList.toggle('sm-launcher-on', !visible);
  }

  function init() {
    if (window.SIMPLE_MODE_ENABLED === false) return;
    let arrancarEnSencillo = false;
    let radioPedida = false;
    try {
      // RADIO PEDIDA (?renderprobe=1, la que abren las apps del directorio): la portada CEDE,
      // como ya cede la fachada del móvil (mobile-dj.js). Montada, su regla de visibilidad
      // escondía el panel de la radio en el escritorio y el play de la portada arrancaba el
      // ESTUDIO: dos reproductores peleando por la misma pantalla (2026-09-24).
      radioPedida = /[?&]renderprobe=1\b/.test(location.search);
      if (/[?&]simple=1/.test(location.search)) arrancarEnSencillo = true;
      else if (/[?&]simple=0/.test(location.search)) {
        localStorage.removeItem(STORAGE_KEY);
        arrancarEnSencillo = false;
      }
      else if (localStorage.getItem(STORAGE_KEY) === '1') arrancarEnSencillo = true;
      else arrancarEnSencillo = !isViewportMobile();
    } catch (_e) { /* sin URL/storage: arranque normal */ }
    if (arrancarEnSencillo && !radioPedida) show();
    syncLauncher();
    setInterval(() => {
      if (!visible) return;
      refresh();
      // El ecualizador y el IDIOMA del anillo se refrescan AQUÍ: aprovechan el tick que ya
      // existía en vez de pedir un temporizador propio (y desde luego en vez de un rAF).
      actualizarEq();
      actualizarIdiomaViz();
      // Con reduced-motion no hay bucle rAF: un frame sereno por tick basta.
      if (prefersReducedMotion() && modoEscenario !== 'eq') dibujarViz(performance.now());
    }, 700);
  }

  window.SimpleMode = { show, hide, refresh, siguiente: siguienteCancion, elegirEstilo: elegirYSonar };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    setTimeout(init, 0);
  }
})();
