/**
 * PANEL DE LA RADIO — la interfaz del modo Radio: chips de género, estaciones,
 * favoritos, volumen, temporizador y el informe de sesión.
 * ============================================================================
 * SALE DE `render-ahead-probe.js` el 2026-09-21. Ese archivo nació siendo una SONDA ("¿se
 * puede renderizar el AutoDJ offline más rápido que tiempo real?") y acabó siendo el modo
 * Radio entero: 5.123 líneas y 82 funciones, de las cuales UNA —`mountRenderProbeUI`—
 * ocupaba 1.184. Medido ese día: el archivo creció un 58 %% en dos meses.
 *
 * Se va la INTERFAZ, que es lo que menos tiene que ver con la pregunta original y lo que
 * menos acopla: necesita 7 ayudantes del motor de radio y solo 2 de sus funciones se
 * llaman desde fuera. El estado compartido viaja por `window.RadioEstado`, que ya estaba
 * expuesto desde el 2026-09-03.
 *
 * Lo que NO está aquí, y es deliberado: el render por trozos, el exciter de graves, la
 * puerta de calidad y el transporte. Eso es el motor de la radio y se queda en su sitio.
 */
(function() {
  'use strict';

  // ICONO CON PALABRA DEBAJO (auditoría de interfaz 12-15): en el móvil el `title` no se ve nunca —no hay
  // ratón que pase por encima— y ❤ 🔥 🎵 ⚡ 🎨 🎶 🎙 a solas no dicen qué hacen a quien no lo sabe ya.
  // La palabra va pequeña bajo el icono; el aria-label lleva la frase entera para el lector de pantalla.
  function iconoConRotulo(boton, icono, rotulo, frase) {
    boton.innerHTML = `<span style="display:block;line-height:1.1">${icono}</span>`
      + `<span style="display:block;font-size:10px;line-height:1.2;margin-top:2px;opacity:.8;letter-spacing:.01em">${rotulo}</span>`;
    boton.setAttribute('aria-label', frase || rotulo);
  }

  // 🎨 MEZCLAR (2026-10-29, el usuario: «la opción de mezclar géneros» en la radio): cada canción suma
  // un segundo género compatible al que suena (mezcla-de-la-radio.js). Se recuerda entre sesiones.
  function botonMezclarDeLaRadio(avisar) {
    const botonMezclar = document.createElement('button');
    iconoConRotulo(botonMezclar, '🎨', 'Mezclar', 'Mezclar géneros');
    function pintarMezclar() {
      const encendido = !!(window.MezclaDeLaRadio && window.MezclaDeLaRadio.activa());
      botonMezclar.title = encendido ? 'Mezclando géneros: cada canción suma un segundo estilo. Toca para quitarlo.'
        : 'Mezclar géneros: cada canción suma un segundo estilo al que suena';
      botonMezclar.setAttribute('aria-pressed', encendido ? 'true' : 'false');
      botonMezclar.style.background = encendido ? '#14463d' : '#0c2128';
      botonMezclar.style.borderColor = encendido ? '#2af7b2' : '#1e4a44';
    }
    botonMezclar.style.cssText = 'flex:0 0 48px;border-radius:10px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:15px';
    const CLAVE_DE_MEZCLAR = 'ravero.radioMezclar';
    try { if (window.MezclaDeLaRadio && localStorage.getItem(CLAVE_DE_MEZCLAR) === '1') window.MezclaDeLaRadio.activar(true); } catch (error) { window.RedDeFallos?.anotar(error, 'radio 🎨: sin almacenamiento, apagado'); }
    botonMezclar.onclick = () => {
      if (!window.MezclaDeLaRadio) return;
      const encendido = window.MezclaDeLaRadio.activar(!window.MezclaDeLaRadio.activa());
      try { localStorage.setItem(CLAVE_DE_MEZCLAR, encendido ? '1' : '0'); } catch (error) { window.RedDeFallos?.anotar(error, 'radio 🎨: solo esta sesión'); }
      pintarMezclar();
      avisar(encendido ? '🎨 Mezclando: se oye en la próxima canción.' : '🎨 Sin mezcla: vuelve el estilo solo.');
    };
    pintarMezclar();
    return botonMezclar;
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  PANEL EN PANTALLA (para móvil sin consola). Se activa con ?renderprobe=1
  // ─────────────────────────────────────────────────────────────────────────
  function mountRenderProbeUI() {
    if (document.getElementById('renderAheadPanel')) return;
    // El índice de previas se pide YA: en el clic del play no hay tiempo de esperarlo.
    if (window.PreviaDeArranque) window.PreviaDeArranque.preparar();
    // Ocultar el HUD verde de rendimiento de la app (estorba en la vista de radio).
    try { const hud = document.getElementById('performanceHud'); if (hud) hud.style.display = 'none'; } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · mountRenderProbeUI'); /* noop */ }
    // Cerrar los modales/overlays de la app: el onboarding de primer uso y otros salen por
    // encima y bloquean la vista de radio (y la automatización del navegador al probar).
    function cerrarModalesApp() {
      try {
        document.querySelectorAll('.modal.open, .modal.active, dialog[open]').forEach((m) => {
          try {
            if (m.classList) { m.classList.remove('open'); m.classList.remove('active'); }
            if (typeof m.close === 'function') { try { m.close(); } catch (_e2) { /* noop */ } }
            m.style.display = 'none';
          } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · cerrarModalesApp'); /* noop */ }
        });
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · cerrarModalesApp'); /* noop */ }
    }
    cerrarModalesApp();
    setTimeout(cerrarModalesApp, 800);   // el onboarding aparece tras cargar / al 1er play
    setTimeout(cerrarModalesApp, 2500);
    // Backdrop: atenúa la app detrás y evita toques accidentales en sus botones/modales.
    const backdrop = document.createElement('div');
    backdrop.id = 'renderAheadBackdrop';
    backdrop.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(3,10,12,.78);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)';
    backdrop.addEventListener('click', cerrarModalesApp);
    document.body.appendChild(backdrop);
    // Ocultar la UI ENTERA de la app (el "laboratorio" no sirve en móvil/radio). Los
    // elementos siguen en el DOM (display:none) → el motor puede leer sus valores igual.
    const appMain = document.getElementById('main-content');
    if (appMain) appMain.style.display = 'none';
    // Retirar el splash de carga del shim del build (radio-primero en móvil): el panel
    // ya está aquí — desde este momento la radio ES la pantalla.
    try {
      const splashRadio = document.getElementById('radioSplash');
      if (splashRadio) splashRadio.remove();
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · mountRenderProbeUI'); /* noop */ }

    // TODOS los géneros reales de la app (no una lista fija — antes tenía claves
    // inexistentes como 'flamenco'/'celta'). Excluye auto/mixed (no son géneros).
    const TODOS_GENEROS = (Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) && window.AUTO_COMPOSER_ALL_GENRES.length)
      ? window.AUTO_COMPOSER_ALL_GENRES.filter((g) => g && g !== 'auto' && g !== 'mixed')
      : ['techno', 'house', 'dnb', 'trance', 'rock', 'jazz', 'arabic', 'celtic'];
    const generosSugeridos = TODOS_GENEROS;

    const panel = document.createElement('div');
    panel.id = 'renderAheadPanel';
    panel.style.cssText = [
      'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'width:calc(100% - 24px)', 'max-width:460px', 'z-index:2147483647',
      'background:#07131a', 'color:#eafff8', 'border:1px solid #1e4a44', 'border-radius:16px',
      'padding:18px', "font:14px/1.45 'Space Grotesk',system-ui,sans-serif", 'box-shadow:0 12px 44px rgba(0,0,0,.7)',
    ].join(';');

    // CABECERA DE PRODUCTO, no de laboratorio. El titular era "📻 Ravero Radio · build
    // r309": el número de build es imprescindible para depurar con el usuario (la caché
    // ha servido builds viejos muchas veces) pero no es lo primero que debe leer quien
    // solo quiere música. Sigue a la vista, en pequeño y al pie — mismo protocolo, otro
    // sitio. Lee __BUILD__ (logger.js) para no quedarse rancio.
    //
    // El LOGO es el de la marca (el mismo ecualizador de cinco barras del favicon) y aquí
    // hace doble trabajo: identifica la app y dice si suena. Las barras se mueven solo
    // mientras hay música — un indicador de estado que se lee sin leer, en vez de un
    // adorno. Se anima con transform (scaleY sobre la base), no con los atributos height/y
    // del SVG original: es lo que compone en GPU y no repinta en cada frame, que en un
    // móvil justo importa. El estilo se inyecta una vez.
    const cabecera = document.createElement('div');
    cabecera.style.cssText = 'display:flex;align-items:center;gap:9px;margin-bottom:10px';
    if (!document.getElementById('raveroLogoStyle')) {
      const estiloLogo = document.createElement('style');
      estiloLogo.id = 'raveroLogoStyle';
      estiloLogo.textContent = '#raveroLogo rect{transform-origin:50% 100%;transform:scaleY(.55)}'
        + '#raveroLogo.sonando rect{animation:raveroEq .9s ease-in-out infinite}'
        + '#raveroLogo.sonando rect:nth-child(2){animation-duration:.62s}'
        + '#raveroLogo.sonando rect:nth-child(3){animation-duration:.78s}'
        + '#raveroLogo.sonando rect:nth-child(4){animation-duration:.54s}'
        + '#raveroLogo.sonando rect:nth-child(5){animation-duration:.86s}'
        + '@keyframes raveroEq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}';
      document.head.appendChild(estiloLogo);
    }
    const logo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    logo.id = 'raveroLogo';
    logo.setAttribute('viewBox', '0 0 100 100');
    logo.setAttribute('width', '24');
    logo.setAttribute('height', '24');
    logo.style.cssText = 'flex:0 0 auto;overflow:visible';
    [[8, 60, 30], [26, 40, 50], [44, 20, 70], [62, 45, 45], [80, 55, 35]].forEach(([x, y, alto]) => {
      const barra = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      barra.setAttribute('x', String(x));
      barra.setAttribute('y', String(y));
      barra.setAttribute('width', '12');
      barra.setAttribute('height', String(alto));
      barra.setAttribute('rx', '3');
      barra.setAttribute('fill', '#2af7b2');
      logo.appendChild(barra);
    });
    cabecera.appendChild(logo);
    // LOGO DE MARCA (pedido 2026-08-01 "añade el logo ravero en el modo radio"): el
    // wordmark PNG de assets/brand, como en el modo simple. El ecualizador SVG de arriba
    // se queda — no es adorno, es el indicador de "está sonando". El texto sigue siendo
    // el titular ACCESIBLE y el respaldo visible si el PNG no carga (hosting sin
    // assets/brand, offline…): la imagen lo tapa solo cuando carga bien.
    const titulo = document.createElement('div');
    titulo.textContent = 'Ravero Radio';
    titulo.style.cssText = 'font-weight:800;font-size:19px;letter-spacing:.2px';
    const marca = document.createElement('img');
    marca.src = 'assets/brand/ravero-wordmark.png';
    marca.alt = 'Ravero Radio';
    // 1442×297 → a 26px de alto queda ~126px de ancho: cabe de sobra en el panel de 460.
    marca.style.cssText = 'height:26px;width:auto;display:none';
    marca.onload = () => { marca.style.display = 'block'; titulo.style.display = 'none'; };
    cabecera.appendChild(marca);
    cabecera.appendChild(titulo);
    // El mapa del resto de Ravero (apps, Composer, juegos, aprender…): lo abre menu-ravero.js; sin
    // él, el enlace lleva al directorio de apps.
    const enlaceMenu = document.createElement('a');
    enlaceMenu.href = 'apps.html';
    enlaceMenu.textContent = '☰';
    enlaceMenu.setAttribute('data-abre-menu-ravero', '');
    enlaceMenu.setAttribute('aria-label', 'Más de Ravero: apps, juegos, aprender, ayuda');
    enlaceMenu.style.cssText = 'margin-left:auto;padding:6px 11px;border:1px solid #1e4a44;border-radius:10px;color:#7eb8aa;text-decoration:none;font-size:15px;line-height:1';
    cabecera.appendChild(enlaceMenu);
    panel.appendChild(cabecera);

    // AUTO-VIGILANCIA DE VERSIÓN ("¿la radio no puede ver qué suena?"): comparar el
    // v= de los <script> en ejecución con el index.html FRESCO del servidor. El hosting
    // servía el index sin Cache-Control → el navegador cacheaba el index viejo y se
    // escuchaban builds antiguos tras cada subida, depurando a ciegas (07-17: el
    // usuario oía r58 con r59 ya subido). Si difieren: aviso GRANDE, imposible no verlo.
    try {
      const scriptPropio = document.querySelector('script[src*="bundle-000"]')
        || document.querySelector('script[src*="bundle-011"]');
      const vLocal = scriptPropio ? (scriptPropio.src.match(/[?&]v=(\d+)/) || [])[1] : null;
      if (vLocal) {
        fetch('index.html', { cache: 'no-store' }).then((r) => r.text()).then((html) => {
          const vServidor = (html.match(/bundle-000\.js\?v=(\d+)/) || [])[1];
          if (vServidor && vServidor !== vLocal) {
            titulo.textContent = 'Ravero Radio — ⚠ CACHÉ VIEJA';
            // Con caché vieja el titular vuelve a ser TEXTO (el logo lo taparía).
            titulo.style.display = 'block';
            marca.style.display = 'none';
            const avisoCache = document.createElement('div');
            avisoCache.style.cssText = 'background:#7a2030;color:#fff;padding:8px 10px;border-radius:8px;margin:0 0 8px;font-weight:700;font-size:12px';
            avisoCache.textContent = '⚠ Estás oyendo una versión ANTIGUA (caché del navegador). Recarga con Ctrl+Shift+R (móvil: cierra la app del todo y vuelve a abrir).';
            panel.insertBefore(avisoCache, cabecera.nextSibling);
          }
        }).catch(() => { /* sin red o sin permiso: no avisar */ });
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · mountRenderProbeUI'); /* opcional */ }

    // El aviso de convivencia con el estudio ("no le des al play antes") es una
    // instrucción de banco de pruebas: se va con los controles de desarrollo, más abajo.
    const aviso = document.createElement('div');
    aviso.textContent = 'Convive con el estudio: no le des al play del secuenciador antes. Al terminar, recarga para recuperar el directo.';
    aviso.style.cssText = 'opacity:.7;font-size:11px;flex:1 0 100%';

    // ── DISPOSICIÓN MOBILE-FIRST ─────────────────────────────────────────────
    // Fila 1: género (ancho completo) · Fila 2: [📻 Radio grande][⏭][🧪][⚙]
    // Fila 3: volumen · (fila dev oculta tras ⚙). El botón principal manda.
    const filaGenero = document.createElement('div');
    filaGenero.style.cssText = 'display:flex;gap:8px;margin-bottom:10px';

    const selectorGenero = document.createElement('select');
    selectorGenero.id = 'renderAheadGenero';
    const opcionMix = document.createElement('option');
    opcionMix.value = '__mix__';
    opcionMix.textContent = '🎲 Mix electrónico';
    selectorGenero.appendChild(opcionMix);
    const opcionAleatorio = document.createElement('option');
    opcionAleatorio.value = '__all__';
    opcionAleatorio.textContent = '🎲 Aleatorio (todos)';
    selectorGenero.appendChild(opcionAleatorio);
    // AGRUPADOS POR FAMILIA ("hay 63 géneros y cuesta encontrar el buscado"): una lista
    // plana de 63 identificadores en crudo, ordenada por antigüedad de implementación, no
    // se puede recorrer con el dedo. Con <optgroup> nativo el desplegable del móvil pinta
    // las cabeceras y el salto por familia es inmediato — y sin sustituir el <select> por
    // un widget propio, que en móvil siempre sale peor que el nativo.
    // La agrupación vive en config/genre-display-groups.js; si no está cargado, la lista
    // plana de siempre (un selector feo es mejor que un selector vacío).
    if (typeof window.agruparGenerosParaInterfaz === 'function') {
      window.agruparGenerosParaInterfaz(generosSugeridos).forEach((grupo) => {
        const cabecera = document.createElement('optgroup');
        cabecera.label = grupo.titulo;
        grupo.generos.forEach((entrada) => {
          const opcion = document.createElement('option');
          opcion.value = entrada.id;
          opcion.textContent = entrada.nombre;
          cabecera.appendChild(opcion);
        });
        selectorGenero.appendChild(cabecera);
      });
    } else {
      generosSugeridos.forEach((g) => {
        const opcion = document.createElement('option');
        opcion.value = g; opcion.textContent = g;
        selectorGenero.appendChild(opcion);
      });
    }
    selectorGenero.style.cssText = 'flex:1;min-width:0;padding:11px 10px;border-radius:10px;background:#0c2128;color:#eafff8;border:1px solid #1e4a44;font-size:15px';
    // Las apps del directorio llegan con ?g= o ?franjas= (ver radio-por-url.js): el selector
    // arranca ahí, porque el play arranca lo que diga el selector.
    const generoPedidoPorEnlace = window.RadioPorUrl ? window.RadioPorUrl.generoInicial() : null;
    if (generoPedidoPorEnlace && Array.from(selectorGenero.options).some((opcion) => opcion.value === generoPedidoPorEnlace)) {
      selectorGenero.value = generoPedidoPorEnlace;
    }
    // Cambio EN CALIENTE también desde el selector: elegir un género concreto mientras
    // la radio suena salta a él sin parar/reiniciar.
    selectorGenero.onchange = () => {
      const v = selectorGenero.value;
      if (!radioSonando || !v || typeof window.__radioCambiarGeneroAhora !== 'function') return;
      // El selector MANDA sobre la playlist en cualquier caso (redundaban y se pisaban):
      // chips fuera y la lista pasa a ser lo que diga el selector.
      const apagarChips = () => {
        if (!chipsSeleccionados.size) return;
        chipsSeleccionados.forEach((gg) => {
          const c = chipsPorGenero.get(gg);
          if (c) { c.style.background = '#0c2128'; c.style.color = '#b9e0d4'; c.style.borderColor = '#1e4a44'; }
        });
        chipsSeleccionados.clear();
        refrescarOrdenChips();
      };
      if (v === '__mix__' || v === '__all__') {
        // 🎲 EN CALIENTE: antes elegir Mix/Aleatorio con la radio sonando no hacía NADA
        // (ni feedback) — había que parar y arrancar. Ahora monta la lista y salta ya.
        apagarChips();
        const listaNueva = v === '__mix__'
          ? mixElectronicoBarajado(TODOS_GENEROS)
          : ordenarConFavoritosDelante(TODOS_GENEROS);
        window.RadioEstado.listaRotacion = listaNueva;
        window.RadioEstado.indiceRotacion = 0;
        lineaEstado.textContent = '⏳ Cambiando a ' + nombreChip(listaNueva[0]) + '…';
        window.__radioCambiarGeneroAhora(listaNueva[0]).then(() => { lineaEstado.textContent = ''; });
        return;
      }
      // Un género SUELTO desde el selector APAGA la playlist: radio de un solo género.
      apagarChips();
      window.RadioEstado.listaRotacion = null;
      lineaEstado.textContent = '⏳ Cambiando a ' + nombreChip(v) + '…';
      window.__radioCambiarGeneroAhora(v).then(() => { lineaEstado.textContent = ''; });
    };
    filaGenero.appendChild(selectorGenero);

    // La playlist (chips) vive COLAPSADA tras este botón: mostrada siempre, selector y
    // chips parecían dos controles para lo mismo ("redundan"). El contador del botón
    // delata una playlist activa aunque esté plegada.
    let playlistVisible = false;
    const botonPlaylist = document.createElement('button');
    iconoConRotulo(botonPlaylist, '🎶', 'Lista', 'Lista de géneros');
    botonPlaylist.title = 'Playlist: elige varios géneros y la radio rota entre ellos por canciones enteras';
    botonPlaylist.style.cssText = 'flex:0 0 48px;border-radius:10px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:15px';
    botonPlaylist.onclick = () => {
      playlistVisible = !playlistVisible;
      filaChips.style.display = playlistVisible ? 'flex' : 'none';
      lineaOrden.style.display = playlistVisible ? '' : 'none';
      botonPlaylist.style.background = playlistVisible ? '#14463d' : '#0c2128';
      botonPlaylist.style.color = playlistVisible ? '#fff' : '#b9e0d4';
    };
    filaGenero.appendChild(botonPlaylist);

    filaGenero.insertBefore(botonMezclarDeLaRadio((texto) => { lineaEstado.textContent = texto; }), botonPlaylist);

    // Fila dev (oculta): segundos + Renderizar + Cadena — herramientas de prueba.
    const filaDev = document.createElement('div');
    filaDev.style.cssText = 'display:none;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px';
    filaDev.appendChild(aviso);

    const entradaSegundos = document.createElement('input');
    entradaSegundos.type = 'number';
    entradaSegundos.value = '3';
    entradaSegundos.min = '2';
    entradaSegundos.max = '120';
    entradaSegundos.style.cssText = 'width:64px;padding:8px;border-radius:8px;background:#0c2128;color:#eafff8;border:1px solid #1e4a44';
    filaDev.appendChild(entradaSegundos);

    const etiquetaSeg = document.createElement('span');
    etiquetaSeg.textContent = 's';
    etiquetaSeg.style.opacity = '.7';
    filaDev.appendChild(etiquetaSeg);

    const botonRenderizar = document.createElement('button');
    botonRenderizar.textContent = 'Renderizar';
    botonRenderizar.style.cssText = 'padding:9px 14px;border-radius:8px;background:#4a5bd6;color:#fff;border:0;font-weight:700;cursor:pointer';
    filaDev.appendChild(botonRenderizar);

    const botonCadena = document.createElement('button');
    botonCadena.textContent = 'Cadena 3×';
    botonCadena.title = 'Renderiza 3 trozos encadenados con estado continuo (radio sin costuras)';
    botonCadena.style.cssText = 'padding:9px 14px;border-radius:8px;background:#7a4ad6;color:#fff;border:0;font-weight:700;cursor:pointer';
    filaDev.appendChild(botonCadena);

    const botonFidelidad = document.createElement('button');
    botonFidelidad.textContent = 'Fidelidad: ON';
    botonFidelidad.title = 'A/B: apaga los parches de fidelidad de géneros (rolls/wobble/caja-3) para comparar';
    botonFidelidad.style.cssText = 'padding:9px 12px;border-radius:8px;background:#6b5b2f;color:#fff;border:0;font-weight:700;cursor:pointer';
    let fidelidadActiva = true;
    botonFidelidad.onclick = () => {
      fidelidadActiva = !fidelidadActiva;
      const msg = window.__fidelidad(fidelidadActiva);
      botonFidelidad.textContent = 'Fidelidad: ' + (fidelidadActiva ? 'ON' : 'OFF');
      lineaEstado.textContent = msg + ' — se nota en los PRÓXIMOS trozos.';
    };
    filaDev.appendChild(botonFidelidad);

    // Fila principal: el botón Radio MANDA (grande, con aire), acompañado de ⏭ 🧪 ⚙.
    const filaPrincipal = document.createElement('div');
    filaPrincipal.style.cssText = 'display:flex;gap:8px;align-items:stretch;margin-bottom:10px';

    const botonRadio = document.createElement('button');
    botonRadio.id = 'radioEscuchar';   // el ▶/⏹ del mando lo pulsa como el dedo (mando-acciones.js, 13-11)
    botonRadio.textContent = '▶ Escuchar';
    botonRadio.title = 'Suena sin parar: el motor va componiendo y renderizando por delante';
    botonRadio.style.cssText = 'flex:1;min-width:0;padding:14px 12px;border-radius:12px;background:#2af7b2;color:#042018;border:1px solid #2af7b2;font-weight:800;cursor:pointer;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    filaPrincipal.appendChild(botonRadio);

    const botonSiguiente = document.createElement('button');
    botonSiguiente.textContent = '⏭';
    botonSiguiente.title = 'Siguiente género (en orden de playlist, o al azar)';
    botonSiguiente.style.cssText = 'flex:0 0 52px;border-radius:12px;background:#1e4a44;color:#fff;border:0;font-weight:700;cursor:pointer;font-size:19px';
    botonSiguiente.onclick = () => {
      if (typeof window.__radioSiguiente === 'function') {
        lineaEstado.textContent = '⏳ Siguiente…';
        window.__radioSiguiente().then(() => { lineaEstado.textContent = ''; });
      }
    };
    filaPrincipal.appendChild(botonSiguiente);

    const botonTest = document.createElement('button');
    botonTest.textContent = '🧪';
    botonTest.title = 'Test 20s: graba lo que SUENA y cuenta cortes reales';
    botonTest.style.cssText = 'flex:0 0 52px;border-radius:12px;background:#2f6b4f;color:#fff;border:0;font-weight:700;cursor:pointer;font-size:18px';
    botonTest.onclick = async () => {
      if (!radioSonando || typeof window.__radioTestSalida !== 'function') {
        lineaEstado.textContent = 'Arranca la radio antes del test.';
        return;
      }
      botonTest.disabled = true;
      lineaEstado.textContent = '🧪 Grabando 20s de la salida real…';
      try {
        window.__radioTrace = { should: {}, trigger: {}, actual: {}, velSum: {}, skip: {} };
        const res = await window.__radioTestSalida(20);
        if (res.error) { lineaEstado.textContent = '🧪 ' + res.error; return; }
        // Inventario de PISTAS que han sonado (quienSono registra los one-shots):
        // el usuario ve qué voces faltan sin consola.
        let pistasTxt = '';
        try {
          const recientes = (typeof window.quienSono === 'function' ? window.quienSono() : []) || [];
          const porPista = {};
          recientes.forEach((v) => { const k = v.track || '?'; porPista[k] = (porPista[k] || 0) + 1; });
          const claves = Object.keys(porPista);
          if (claves.length) pistasTxt = ` · pistas(${claves.length}): ` + claves.map((k) => k + '×' + porPista[k]).join(', ');

          // BANCOS: ¿suenan las MUESTRAS o el fallback sintético? (2026-07-28)
          //
          // "está cayendo al fallback sintético" era imposible de confirmar desde el móvil:
          // el dato existe (el anillo marca las voces synth con el prefijo "(synth) ") pero
          // solo se veía por consola, y en un teléfono no hay. Aquí se resume: el porcentaje
          // de disparos que salieron por síntesis y QUÉ bancos concretos.
          //
          // Cómo leerlo: `(synth) organ` y `(synth) sub` son sintéticos POR DISEÑO en varios
          // géneros, así que un 10-20% es normal. Lo que delata un fallo de carga es ver
          // `(synth) guitar`, `(synth) piano` o similares con muchos disparos — eso significa
          // que el banco real no llegó y el motor tiró de síntesis mientras esperaba.
          const porBanco = {};
          let disparosBanco = 0;
          let disparosSynth = 0;
          recientes.forEach((v) => {
            const banco = String(v.banco || v.bank || '');
            if (!banco) return;
            disparosBanco += 1;
            if (banco.indexOf('(synth)') === 0) { disparosSynth += 1; porBanco[banco] = (porBanco[banco] || 0) + 1; }
          });
          if (disparosBanco) {
            const pct = Math.round((disparosSynth / disparosBanco) * 100);
            const cuales = Object.entries(porBanco).sort((a, b) => b[1] - a[1]).slice(0, 3)
              .map(([k, n]) => k.replace('(synth) ', '') + '×' + n).join(',');
            pistasTxt += ` · 🎛${100 - pct}% real` + (disparosSynth ? ` (synth ${pct}%: ${cuales})` : '');
          }
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* opcional */ }
        let radioTraceTxt = '';
        try {
          const trace = window.__radioTrace || {};
          const pistasTrace = ['kick', 'snare', 'hihat', 'clap', 'bass', 'lead', 'synth_stab', 'chords', 'pad'];
          const partesTrace = pistasTrace
            .map((k) => {
              const should = Number(trace.should?.[k] || 0);
              const trigger = Number(trace.trigger?.[k] || 0);
              return should || trigger ? `${k}:${should}/${trigger}` : '';
            })
            .filter(Boolean);
          if (partesTrace.length) radioTraceTxt = ' · radioTrace should/trigger ' + partesTrace.join(', ');
          const partesActual = pistasTrace
            .map((k) => {
              const actual = Number(trace.actual?.[k] || 0);
              if (!actual) return '';
              const media = Number(trace.velSum?.[k] || 0) / actual;
              return `${k}:${actual}@${media.toFixed(2)}`;
            })
            .filter(Boolean);
          if (partesActual.length) radioTraceTxt += ' · actual ' + partesActual.join(', ');
          // POR QUÉ no sonó: traceRadioSalida lleva meses anotando el motivo de cada
          // abandono (clip-muted, sin-midi-clip, managed-vacio, voice-pool, midi-no-finito…)
          // y el panel NO lo pintaba — justo el dato que distingue "ese paso no tenía nota"
          // (normal) de "había nota y se descartó" (bug). Sin consola en el móvil, esta
          // línea es la única forma de saberlo. Se ordena por frecuencia y se corta a 6.
          try {
            const motivos = Object.entries(trace.salida || {})
              .filter(([, veces]) => Number(veces) > 0)
              .sort((a, b) => Number(b[1]) - Number(a[1]))
              .slice(0, 6)
              .map(([motivo, veces]) => `${motivo}×${veces}`);
            if (motivos.length) radioTraceTxt += ' · ⛔ ' + motivos.join(', ');
          } catch (_e2) { window.RedDeFallos?.anotar(_e2, 'radio-panel-ui.js · onclick'); /* opcional */ }
          // FRESCURA: ¿se está regenerando la melodía? Sin este dato no se distingue "la
          // regeneración no corre" (bug) de "corre y el generador devuelve lo mismo" (otro
          // bug), y piden arreglos opuestos. compás = dónde cree el motor que está;
          // buscado = dónde busca clips que refrescar (con ↩ si hubo que plegarlo dentro
          // de la ventana sembrada). Lo llena run-bar-maintenance.
          try {
            const fr = window.__autoDjFrescura;
            if (fr) {
              radioTraceTxt += ` · 🔄 regen ${fr.regens || 0}/rellenos ${fr.fills || 0} en ${fr.ticks || 0} ticks`
                + ` · compás ${fr.compasActual}→${fr.compasBuscado}${fr.plegado ? '↩' : ''}`;
            }
          } catch (_e3) { window.RedDeFallos?.anotar(_e3, 'radio-panel-ui.js · onclick'); /* opcional */ }
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* opcional */ }
        const bandasBuffer = window.RadioEstado._bandasUltimoBuffer;
        const bufferTxt = bandasBuffer ? ` · buffer 🥁${bandasBuffer.graves}/🎹${bandasBuffer.medios}` : '';
        // Dónde se pierde la música DENTRO del trozo (sin consola: se lee la barra).
        let perfilTxt = '';
        try {
          const perfilMedios = window.UtilesDeRadio.perfilMediosBufferRadio(window.RadioEstado._ultimoBuffer);
          if (perfilMedios) {
            perfilTxt = ` · 🎹perfil ${perfilMedios.sparkline}`
              + (perfilMedios.vacias ? ` (${perfilMedios.vacias}/${perfilMedios.ventanas} medios seg vacíos)` : '');
          }
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* diagnóstico opcional */ }
        res.telemetria = pistasTxt + radioTraceTxt + ` · reanclajes:${window.RadioEstado.cortes || 0} · suspensiones:${window.RadioEstado.suspensiones || 0} · ${window.RadioEstado.ultimaVelocidad}× · ${Math.round(window.RadioEstado.sampleRate / 1000)}kHz${window.RadioEstado.sampleRateLiberado ? '⚠auto' : ''} · 🎚norm ${Number(window.RadioEstado.gainNorm || 1).toFixed(2)} · 🥁graves ${res.gravesRms} · 🎹medios ${res.mediosRms}${bufferTxt}${perfilTxt} · salida ${res.salida}${window.RadioEstado.soloBacking ? ` · solo:${window.RadioEstado.soloBacking}` : ''}${window.RadioEstado.exciterEnRender && window.RadioEstado.exciterPistas && window.RadioEstado.exciterPistas.length ? ` · exciter-grave:${window.RadioEstado.exciterPistas.map((c) => String(c).split(':').pop()).join(',')}` : (window.RadioEstado.exciter ? ` · exciter:${window.RadioEstado.exciter}` : '')}${window.RadioEstado.salidaForzada ? ` · salida-forzada:${window.RadioEstado.salidaForzada}` : ''}${window.RadioEstado.mudosDescartados ? ` · mudos:${window.RadioEstado.mudosDescartados}` : ''}${window.RadioEstado.cortesInternos ? ` · internos:${window.RadioEstado.cortesInternos}` : ''}${window.RadioEstado.desmuteados && window.RadioEstado.desmuteados.length ? ` · 🔓${window.RadioEstado.desmuteados.join(',')}` : ''}`;
        if (res.cortesReales === 0) {
          lineaEstado.innerHTML = '🧪 <b style="color:#7fe08a">0 cortes reales</b> en 20s' + res.telemetria;
        } else {
          const det = res.detalle.map((c) => `${c.tSeg}s(${c.durMs}ms)`).join(', ');
          lineaEstado.innerHTML = `🧪 <b style="color:#ff8a8a">${res.cortesReales} cortes</b>: ${det}` + res.telemetria;
        }
      } finally { botonTest.disabled = false; }
    };
    // 🧪 y 🔀 son instrumentos de medida, no controles de escucha: al cajón ⚙, a un
    // toque. La fila principal se queda con lo que usa quien solo quiere música.
    botonTest.style.cssText = 'padding:9px 12px;border-radius:8px;background:#2f6b4f;color:#fff;border:0;font-weight:700;cursor:pointer;font-size:16px';
    filaDev.appendChild(botonTest);

    // A/B de salida (solo tiene efecto en móvil): directa ↔ stream, para cazar de oído
    // si la ruta <audio>+MediaStream del SO se come la base (procesado de voz).
    const botonSalida = document.createElement('button');
    botonSalida.textContent = '🔀';
    botonSalida.title = 'A/B de salida: directa (nueva) ↔ stream (antigua). Si con una se oye la base y con la otra no, hemos cazado el bug.';
    // 📋 INFORME: el diagnóstico dejaba de depender de que el usuario transcriba números
    // de la pantalla (y de que yo pida "mándame otra vez el 🧪"). Un archivo con lo que
    // pasó y por qué. En el móvil se ofrece COMPARTIR primero (que es como sale de un
    // teléfono) y descarga como respaldo.
    const botonInforme = document.createElement('button');
    botonInforme.textContent = '📋';
    botonInforme.title = 'Informe de sesión: qué calidad estás oyendo y qué pasó';
    botonInforme.style.cssText = 'padding:9px 12px;border-radius:8px;background:#2f4a6b;color:#fff;border:0;font-weight:700;cursor:pointer;font-size:16px';
    botonInforme.onclick = async () => {
      const texto = informeSesionRadio();
      const nombre = 'ravero-radio-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '') + '.txt';
      try {
        // typeof-guard: el constructor File no existe en todos los navegadores (y el
        // guardián de llamadas inexistentes cuenta los constructores nativos como huecos).
        const archivo = (typeof File === 'function') ? new File([texto], nombre, { type: 'text/plain' }) : null;
        if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
          await navigator.share({ files: [archivo], title: 'Informe Ravero Radio' });
          lineaEstado.textContent = '📋 Informe compartido.';
          return;
        }
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* el usuario canceló o no hay share: seguimos a la descarga */ }
      try {
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
        enlace.download = nombre;
        enlace.click();
        setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
        lineaEstado.textContent = '📋 Informe descargado (' + nombre + ').';
      } catch (e) {
        console.log(texto);   // último recurso: al menos queda en consola
        lineaEstado.textContent = '📋 No se pudo guardar; el informe está en la consola.';
      }
    };
    filaDev.appendChild(botonInforme);

    botonSalida.style.cssText = 'padding:9px 12px;border-radius:8px;background:#6b5a2f;color:#fff;border:0;font-weight:700;cursor:pointer;font-size:16px';
    botonSalida.onclick = () => {
      const modo = (typeof window.__radioSalida === 'function') ? window.__radioSalida() : '?';
      lineaEstado.textContent = '🔀 salida: ' + modo;
    };
    filaDev.appendChild(botonSalida);

    const toggleDev = document.createElement('button');
    iconoConRotulo(toggleDev, '⚙', 'Ajustes');
    // HERRAMIENTAS DE PRUEBA SOLO CON ?dev (12-15, el usuario: «escóndelas con ?dev»). El ⚙ enseñaba a cualquier
    // oyente Renderizar, Cadena 3×, Fidelidad, el test de 20 s, el informe, la salida A/B, los veredictos y la
    // telemetría. Sin ?dev en la dirección el ⚙ abre solo graves y calidad.
    const modoDePrueba = (() => { try { return new URLSearchParams(window.location.search).has('dev'); } catch (e) { return false; } })();
    toggleDev.title = modoDePrueba ? 'Ajustes: graves, calidad, veredictos y herramientas de prueba' : 'Ajustes: graves y calidad';
    toggleDev.style.cssText = 'flex:0 0 44px;border-radius:12px;background:transparent;color:#7eb8aa;border:1px solid #1e4a44;cursor:pointer;font-size:16px';
    let devVisible = false;
    toggleDev.onclick = () => {
      devVisible = !devVisible;
      filaDev.style.display = devVisible && modoDePrueba ? 'flex' : 'none';
      filaSonido.style.display = devVisible ? 'flex' : 'none';
    };
    filaPrincipal.appendChild(toggleDev);

    // ── FILA DE SESIÓN: ❤️ favorito · ⏾ dormir · 🎙 estaciones ────────────────
    // Lo que hace que se vuelva a una radio no es el catálogo, es poder decirle "esto sí"
    // y "apágate sola". Tres controles, sin submenús.
    const filaSesion = document.createElement('div');
    // ENVUELVE (2026-09-17, el usuario en el móvil: "los iconos alineados se desbordan y se salen
    // de la pantalla"): nueve controles fijos —siete reacciones de 44 px, el temporizador y el
    // micro— son 400 px y a 360 px de ancho se salían 125 px por la derecha. Las reacciones
    // envuelven; el temporizador y el micro van en su propia fila (filaDormir).
    filaSesion.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:stretch;margin-bottom:10px';

    const botonFavorito = document.createElement('button');
    botonFavorito.style.cssText = 'flex:1 1 0;min-height:44px;border-radius:12px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:18px';
    function refrescarFavorito() {
      const sonando = (window.state && window.state.autoComposerGenre) || '';
      const marcado = sonando && esFavoritoRadio(sonando);
      iconoConRotulo(botonFavorito, marcado ? '❤️' : '🤍', 'Me gusta', marcado ? 'Quitar de favoritos' : 'Marcar como favorito');
      botonFavorito.title = sonando
        ? (marcado ? `Quitar ${nombreChip(sonando)} de favoritos` : `Marcar ${nombreChip(sonando)} como favorito`)
        : 'Marca lo que suena como favorito';
      botonFavorito.style.borderColor = marcado ? '#2af7b2' : '#1e4a44';
    }
    botonFavorito.onclick = () => {
      const sonando = (window.state && window.state.autoComposerGenre) || '';
      if (!sonando) { lineaEstado.textContent = 'Arranca la radio para marcar favoritos.'; return; }
      const marcado = alternarFavoritoRadio(sonando);
      refrescarFavorito();
      lineaEstado.textContent = marcado
        ? `❤️ ${nombreChip(sonando)} sonará más a menudo.`
        : `🤍 ${nombreChip(sonando)} ya no es favorito.`;
    };
    refrescarFavorito();
    filaSesion.appendChild(botonFavorito);

    // ── MANDO EN VIVO (2026-09-08, punto 5 de la UI unificada): los mismos tres empujes que la
    // portada. La radio renderiza por delante, así que "la próxima frase" llega tras el colchón.
    if (window.PlanDeCancion && typeof window.PlanDeCancion.empujar === 'function') {
      [['drop', '🔥', 'Dame el drop', 'Drop'], ['tema', '🎵', 'Cambia el tema', 'Tema'], ['energia', '⚡', 'Más energía', 'Energía']].forEach(([tipo, icono, texto, rotulo]) => {
        const botonEmpuje = document.createElement('button');
        iconoConRotulo(botonEmpuje, icono, rotulo, texto);
        botonEmpuje.title = texto + ' (llega en la próxima frase, tras el colchón)';
        botonEmpuje.style.cssText = 'flex:1 1 0;min-height:44px;border-radius:12px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:17px';
        botonEmpuje.onclick = () => {
          if (!window.RadioEstado.activo) { lineaEstado.textContent = 'Arranca la radio para mandar.'; return; }
          let r = null;
          try { r = window.PlanDeCancion.empujar(tipo); } catch (e) { window.RedDeFallos?.avisar(e, 'radio.empujar'); }
          const colchon = Math.max(0, Math.round((window.RadioEstado.siguienteInicio || 0) - ((window.RadioEstado.playbackCtx && window.RadioEstado.playbackCtx.currentTime) || 0)));
          lineaEstado.textContent = !r || r.sinEfecto ? (icono + ' ' + (r && r.sinEfecto ? r.sinEfecto : 'sin canción todavía'))
            : icono + ' ' + texto + (r.enBar !== undefined ? ' en el compás ' + r.enBar : '') + (colchon ? ' (tras ~' + colchon + ' s de colchón)' : '') + '.';
        };
        filaSesion.appendChild(botonEmpuje);
      });
    }

    // ── VEREDICTO (frente 7, 2026-09-08): el oído que aprende también desde el teléfono. El
    // móvil no tiene consola ni panel de diagnóstico: aquí es donde escucha de verdad, y cada
    // pulsación guarda la foto de la canción, el aparato y los cortes de la radio.
    // LA INTERFAZ PARA CUALQUIERA (2026-10-29, el usuario: «elimina lo que no sea necesario para un usuario
    // convencional»): los veredictos son para afinar el motor (se exportan por consola o por el panel ◉),
    // así que viven en el cajón ⚙ con graves, calidad y las pruebas.
    const filaVeredictos = document.createElement('div');
    filaVeredictos.style.cssText = 'display:flex;gap:8px;flex:1 0 100%';
    if (window.Veredictos && typeof window.Veredictos.guardar === 'function') {
      // DOS FILAS LLENAS en vez de siete botones que envolvían dejando el 👎 solo debajo:
      // arriba lo que DIRIGE la canción (❤️ 🔥 🎵 ⚡), abajo lo que la JUZGA (👍 😐 👎).
      // Un salto de flex de ancho completo parte la fila; los botones crecen a partes iguales.
      [['+', '👍', 'me gusta'], ['=', '😐', 'correcta'], ['-', '👎', 'no me gusta']].forEach(([valor, cara, texto]) => {
        const botonVeredicto = document.createElement('button');
        botonVeredicto.textContent = cara;
        botonVeredicto.title = `Veredicto: ${texto}`;
        botonVeredicto.style.cssText = 'flex:1 1 0;min-height:44px;border-radius:12px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:17px';
        botonVeredicto.onclick = () => {
          if (!window.RadioEstado.activo) { lineaEstado.textContent = 'Arranca la radio para dar un veredicto.'; return; }
          let entrada = null;
          try { entrada = window.Veredictos.guardar(valor, 'radio'); } catch (e) { window.RedDeFallos?.avisar(e, 'radio.veredicto'); }
          const cortes = entrada && entrada.dispositivo && entrada.dispositivo.radio ? entrada.dispositivo.radio.cortes : null;
          lineaEstado.textContent = entrada
            ? `${cara} guardado (${nombreChip(entrada.genero)} nº${entrada.cancion}${cortes ? ', ' + cortes + ' cortes' : ''}). Exporta desde el panel ◉ o Veredictos.exportar().`
            : 'No se pudo guardar el veredicto.';
          botonVeredicto.style.borderColor = '#7fd6a1';
          setTimeout(() => { botonVeredicto.style.borderColor = '#1e4a44'; }, 1200);
        };
        filaVeredictos.appendChild(botonVeredicto);
      });
    }

    const selectorDormir = document.createElement('select');
    selectorDormir.title = 'Se desvanece y para sola';
    selectorDormir.style.cssText = 'flex:1 1 150px;min-width:0;padding:10px;border-radius:12px;background:#0c2128;color:#eafff8;border:1px solid #1e4a44;font-size:14px';
    // 🌙 y no ⏾ (13-11): la fuente de Android no tiene ⏾ y salía un cuadrito delante de «Sin temporizador».
    [['0', '🌙 Sin temporizador'], ['15', '🌙 15 min'], ['30', '🌙 30 min'],
      ['45', '🌙 45 min'], ['60', '🌙 1 hora'], ['120', '🌙 2 horas']].forEach(([valor, etiqueta]) => {
      const opcion = document.createElement('option');
      opcion.value = valor; opcion.textContent = etiqueta;
      selectorDormir.appendChild(opcion);
    });
    const minutosPedidosPorEnlace = window.RadioPorUrl ? window.RadioPorUrl.minutosDeApagado() : 0;
    if (minutosPedidosPorEnlace) selectorDormir.value = String(minutosPedidosPorEnlace);
    selectorDormir.onchange = () => {
      const min = radioTemporizador(selectorDormir.value);
      lineaEstado.textContent = min
        ? `🌙 Se apagará en ${min} min, desvaneciendo al final.`
        : '🌙 Temporizador cancelado.';
    };
    // Temporizador y micro en su PROPIA fila: con flex-wrap a solas, a 360 px quedaban dos
    // reacciones sueltas junto al temporizador y el micro huérfano debajo.
    const filaDormir = document.createElement('div');
    filaDormir.style.cssText = 'display:flex;gap:8px;align-items:stretch;margin-bottom:10px';
    filaDormir.appendChild(selectorDormir);

    const botonGuardarEstacion = document.createElement('button');
    iconoConRotulo(botonGuardarEstacion, '🎙', 'Estación', 'Guardar como estación');
    botonGuardarEstacion.title = 'Guardar la selección actual como estación';
    botonGuardarEstacion.style.cssText = 'flex:0 0 52px;border-radius:12px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:18px';
    filaDormir.appendChild(botonGuardarEstacion);
    // (El 🧩 de «más apps» se fue el 2026-10-29: el menú ☰ de la cabecera ya lleva a ellas.)

    // Fila volumen: icono + slider a ancho completo.
    const filaVolumen = document.createElement('div');
    filaVolumen.style.cssText = 'display:flex;gap:10px;align-items:center;margin-bottom:10px';
    const iconoVolumen = document.createElement('span');
    iconoVolumen.textContent = '🔉';
    iconoVolumen.style.cssText = 'font-size:16px;opacity:.8';
    filaVolumen.appendChild(iconoVolumen);
    const sliderVolumen = document.createElement('input');
    sliderVolumen.type = 'range';
    // Con nombre y paso fino (12-07): los botones de volumen del mando mueven ESTE deslizador cuando suena la radio
    // (mando-instrumento.js); antes movían el del directo, que con la radio no se oye.
    sliderVolumen.id = 'radioVolumenDeslizador';
    sliderVolumen.min = '0'; sliderVolumen.max = '1'; sliderVolumen.step = '0.01'; sliderVolumen.value = '1';
    sliderVolumen.title = 'Volumen de la radio';
    sliderVolumen.style.cssText = 'flex:1;accent-color:#2af7b2;height:28px';
    sliderVolumen.oninput = () => { if (typeof window.__radioVolumen === 'function') window.__radioVolumen(sliderVolumen.value); };
    filaVolumen.appendChild(sliderVolumen);

    // Contenedor lógico legado (algunos añadidos posteriores cuelgan de él).
    const filaControles = document.createElement('div');
    filaControles.style.cssText = 'display:none';

    panel.appendChild(filaGenero);
    // ══ CONTROLES DE SONIDO DE LA RADIO, EN EL PANEL ═══════════════════════════════════
    // (2026-08-30, el usuario: "no puedo ejecutar window, estoy en móvil".) Los dos ajustes
    // que de verdad cambian cómo suena la radio —cuánta octava se le añade al grave y con
    // cuánto ancho de banda se renderiza— solo existían como knobs de consola, y en un
    // teléfono no hay consola. Es el mismo caso del inventario de pistas del test 🧪: el
    // dato o el mando existen, pero fuera del alcance de quien está escuchando.
    //   Aquí van los dos en la fila principal, no en la de desarrollo: quien oye algo raro
    // en el sofá tiene que poder probar sin un portátil delante.
    const filaSonido = document.createElement('div');
    filaSonido.style.cssText = 'display:none;gap:8px;align-items:center;margin-bottom:10px';

    const estiloSelector = 'flex:1;min-width:0;padding:9px 8px;border-radius:10px;'
      + 'background:#0c2128;color:#eafff8;border:1px solid #1e4a44;font-size:14px';

    const selectorGraves = document.createElement('select');
    selectorGraves.title = 'Cuánta octava se le añade al grave (para que se oiga el bajo en un altavoz pequeño)';
    selectorGraves.style.cssText = estiloSelector;
    [['', '🔊 graves: auto'], ['0', 'graves: sin refuerzo'], ['0.3', 'graves: suave'],
      ['0.45', 'graves: medio'], ['0.72', 'graves: fuerte']].forEach(([valor, texto]) => {
      const opcion = document.createElement('option');
      opcion.value = valor; opcion.textContent = texto;
      selectorGraves.appendChild(opcion);
    });
    selectorGraves.onchange = () => {
      const v = selectorGraves.value;
      if (v === '') { delete window.RADIO_EXCITER_GAIN; delete window.RADIO_EXCITER; }
      else if (v === '0') { window.RADIO_EXCITER = 0; delete window.RADIO_EXCITER_GAIN; }
      else { delete window.RADIO_EXCITER; window.RADIO_EXCITER_GAIN = Number(v); }
      // Los trozos ya cocinados llevan el ajuste viejo: se nota en los siguientes.
      lineaEstado.textContent = 'Graves: ' + selectorGraves.options[selectorGraves.selectedIndex].textContent
        + ' — se oirá en los próximos trozos.';
    };
    filaSonido.appendChild(selectorGraves);

    const selectorCalidad = document.createElement('select');
    selectorCalidad.title = 'Ancho de banda del render. Más calidad cuesta más CPU: si aparecen cortes, baja.';
    selectorCalidad.style.cssText = estiloSelector;
    [['', '🎚 calidad: auto'], ['24000', 'calidad: 24 kHz (ligera)'],
      ['32000', 'calidad: 32 kHz'], ['44100', 'calidad: 44 kHz (máxima)']].forEach(([valor, texto]) => {
      const opcion = document.createElement('option');
      opcion.value = valor; opcion.textContent = texto;
      selectorCalidad.appendChild(opcion);
    });
    selectorCalidad.onchange = () => {
      const v = selectorCalidad.value;
      if (v === '') { delete window.RADIO_SAMPLE_RATE; }
      else {
        window.RADIO_SAMPLE_RATE = Number(v);
        // Cada elección empieza con la cuenta de cortes a cero: si la anterior ya había
        // liberado el mando, la nueva merece su propia oportunidad de cumplirse.
        window.RadioEstado.cortes = 0;
        window.RadioEstado.sampleRateLiberado = false;
        // Y se aplica YA: `fijarSampleRateRadio` respeta el valor del usuario, así que sin
        // esto el cambio no entraría hasta que la escalera adaptativa intentara moverse —
        // y con el valor fijado no lo intenta nunca. El mando parecería no hacer nada.
        window.RadioEstado.sampleRate = Number(v);
      }
      lineaEstado.textContent = selectorCalidad.options[selectorCalidad.selectedIndex].textContent
        + ' — si salen cortes, baja un escalón.';
    };
    filaSonido.appendChild(selectorCalidad);

    filaDev.appendChild(filaVeredictos);
    panel.appendChild(filaPrincipal);
    panel.appendChild(filaSonido);
    panel.appendChild(filaDev);
    panel.appendChild(filaSesion);
    panel.appendChild(filaDormir);
    panel.appendChild(filaVolumen);
    // 🎛 El mando en este mismo móvil, encima de la radio (mando-en-la-radio.js, 13-11).
    if (window.MandoEnLaRadio) panel.appendChild(window.MandoEnLaRadio.boton());
    // 🔊 La canción por todos los móviles o solo por este (mando-radio-en-todos.js, 25-12).
    if (window.RadioEnTodos && window.MandoNube) panel.appendChild(window.RadioEnTodos.boton());
    panel.appendChild(filaControles);

    // PLAYLIST A GUSTO: chips de género. Ninguno → usa el selector de arriba. 1 → radio de
    // ese género. 2+ → playlist rotando entre los elegidos (auto-DJ a tu medida).
    const chipsSeleccionados = new Set();
    const filaChips = document.createElement('div');
    filaChips.style.cssText = 'display:none;flex-wrap:wrap;gap:6px;margin-bottom:10px;max-height:132px;overflow-y:auto';
    const etiquetaChips = document.createElement('div');
    etiquetaChips.textContent = 'Playlist (toca varios para rotar entre ellos):';
    etiquetaChips.style.cssText = 'width:100%;font-size:11px;opacity:.6;margin-bottom:2px;position:sticky;top:0;background:#07131a';
    filaChips.appendChild(etiquetaChips);
    const chipsPorGenero = new Map();
    // Refresca los NÚMEROS de orden en los chips (1·, 2·…) y la línea de secuencia.
    // Reordenar = quitar un chip y volver a tocarlo en la posición deseada.
    // Los chips y la línea de orden enseñaban el IDENTIFICADOR interno ('techhouse',
    // 'nativeamerican'), que es como lo escribe el motor, no como lo lee una persona.
    // El selector ya usaba los nombres del catálogo (genre-display-groups): mismo criterio aquí.
    // Declaración (no const) a propósito: se usa también en handlers escritos más arriba.
    function nombreChip(g) {
      return (typeof window.nombreVisibleDeGenero === 'function')
        ? window.nombreVisibleDeGenero(g) : g;
    }
    function refrescarOrdenChips() {
      const orden = Array.from(chipsSeleccionados);
      chipsPorGenero.forEach((chipEl, genero) => {
        const posicion = orden.indexOf(genero);
        chipEl.textContent = posicion >= 0 ? `${posicion + 1}·${nombreChip(genero)}` : nombreChip(genero);
      });
      lineaOrden.textContent = orden.length >= 2 ? ('Orden: ' + orden.map(nombreChip).join(' → ')) : '';
      iconoConRotulo(botonPlaylist, orden.length ? `🎶${orden.length}` : '🎶', 'Lista', 'Lista de géneros');
    }
    TODOS_GENEROS.forEach((g) => {
      const chip = document.createElement('button');
      chip.textContent = nombreChip(g);
      chip.style.cssText = 'padding:5px 10px;border-radius:14px;background:#0c2128;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:12px';
      chipsPorGenero.set(g, chip);
      chip.onclick = () => {
        if (chipsSeleccionados.has(g)) {
          chipsSeleccionados.delete(g);
          chip.style.background = '#0c2128'; chip.style.color = '#b9e0d4'; chip.style.borderColor = '#1e4a44';
          // La lista VIVA refleja los chips: quitarlo también de la rotación (antes el
          // chip se apagaba pero la radio seguía rotando por él — "no funciona como lista").
          if (radioSonando && Array.isArray(window.RadioEstado.listaRotacion)) {
            window.RadioEstado.listaRotacion = window.RadioEstado.listaRotacion.filter((x) => x !== g);
            if (window.RadioEstado.listaRotacion.length < 2) {
              window.RadioEstado.listaRotacion = null;
            } else {
              // Re-anclar el índice al género que SUENA: tras filtrar, el índice viejo
              // apuntaba a otra posición y el "siguiente" saltaba o repetía un género.
              const posGeneroSonando = window.RadioEstado.listaRotacion
                .indexOf(window.state && window.state.autoComposerGenre);
              window.RadioEstado.indiceRotacion = posGeneroSonando >= 0 ? posGeneroSonando : 0;
            }
          }
        } else {
          chipsSeleccionados.add(g);
          chip.style.background = '#2af7b2'; chip.style.color = '#042018'; chip.style.borderColor = '#2af7b2';
          // CAMBIO EN CALIENTE: si la radio está sonando, saltar YA a este género
          // (sin parar/reiniciar) y que la lista VIVA refleje los chips — antes solo se
          // añadía si YA había lista, así que una radio arrancada con un género suelto
          // nunca se convertía en playlist por mucho chip que tocaras.
          if (radioSonando && typeof window.__radioCambiarGeneroAhora === 'function') {
            const chipsAhora = Array.from(chipsSeleccionados);
            if (!Array.isArray(window.RadioEstado.listaRotacion)) {
              if (chipsAhora.length >= 2) window.RadioEstado.listaRotacion = chipsAhora;
            } else if (!window.RadioEstado.listaRotacion.includes(g)) {
              window.RadioEstado.listaRotacion.push(g);
            }
            lineaEstado.textContent = '⏳ Cambiando a ' + nombreChip(g) + '…';
            window.__radioCambiarGeneroAhora(g).then(() => { lineaEstado.textContent = ''; });
          }
        }
        refrescarOrdenChips();
      };
      filaChips.appendChild(chip);
    });
    panel.appendChild(filaChips);
    const lineaOrden = document.createElement('div');
    lineaOrden.style.cssText = 'font-size:11px;color:#7eb8aa;margin:-4px 0 8px;min-height:14px;display:none';
    panel.appendChild(lineaOrden);

    // ── MIS ESTACIONES (playlists guardadas) ──────────────────────────────────
    // Montar una lista de siete géneros en el orden que a uno le gusta cuesta siete toques,
    // y hasta ahora se perdía al recargar. Una estación es esa lista con nombre.
    // SIN prompt(): un diálogo del navegador bloquea el hilo (y de paso la automatización),
    // así que el nombre sale de los propios géneros y el botón 🎙 hace de interruptor —
    // guarda si no está, borra si ya estaba. Mismo gesto que el ❤️.
    const CLAVE_ESTACIONES = 'RADIO_ESTACIONES_USUARIO';
    const filaEstaciones = document.createElement('div');
    filaEstaciones.style.cssText = 'display:none;gap:6px;flex-wrap:wrap;margin:0 0 10px';
    panel.appendChild(filaEstaciones);

    function estacionesGuardadas() {
      try {
        const crudo = JSON.parse(localStorage.getItem(CLAVE_ESTACIONES) || '[]');
        return Array.isArray(crudo) ? crudo.filter((e) => e && Array.isArray(e.generos) && e.generos.length) : [];
      } catch (_e) { return []; }
    }
    function escribirEstaciones(lista) {
      try { localStorage.setItem(CLAVE_ESTACIONES, JSON.stringify(lista.slice(0, 12))); } catch (_e) { /* sin storage */ }
    }
    function nombreDeEstacion(generos) {
      const visibles = generos.slice(0, 2).map(nombreChip).join(' + ');
      return generos.length > 2 ? `${visibles} +${generos.length - 2}` : visibles;
    }
    function firmaEstacion(generos) { return generos.join('>'); }

    function refrescarEstaciones() {
      const lista = estacionesGuardadas();
      filaEstaciones.innerHTML = '';
      if (!lista.length) { filaEstaciones.style.display = 'none'; return; }
      filaEstaciones.style.display = 'flex';
      const etiqueta = document.createElement('div');
      etiqueta.textContent = 'Mis estaciones:';
      etiqueta.style.cssText = 'flex:1 0 100%;font-size:11px;opacity:.65;margin-bottom:2px';
      filaEstaciones.appendChild(etiqueta);
      lista.forEach((estacion) => {
        const chip = document.createElement('button');
        chip.textContent = '🎙 ' + estacion.nombre;
        chip.title = estacion.generos.map(nombreChip).join(' → ');
        chip.style.cssText = 'padding:6px 11px;border-radius:14px;background:#0f2a30;color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:12px';
        chip.onclick = () => {
          // Cargar = dejar los chips como estaban al guardarla, y saltar ya si suena.
          chipsSeleccionados.clear();
          estacion.generos.forEach((g) => chipsSeleccionados.add(g));
          chipsPorGenero.forEach((elemento, genero) => {
            const dentro = chipsSeleccionados.has(genero);
            elemento.style.background = dentro ? '#2af7b2' : '#0c2128';
            elemento.style.color = dentro ? '#042018' : '#b9e0d4';
            elemento.style.borderColor = dentro ? '#2af7b2' : '#1e4a44';
          });
          refrescarOrdenChips();
          window.RadioEstado.listaRotacion = estacion.generos.slice();
          window.RadioEstado.indiceRotacion = 0;
          if (radioSonando && typeof window.__radioCambiarGeneroAhora === 'function') {
            lineaEstado.textContent = '⏳ ' + estacion.nombre + '…';
            window.__radioCambiarGeneroAhora(estacion.generos[0]).then(() => { lineaEstado.textContent = ''; });
          } else {
            lineaEstado.textContent = '🎙 ' + estacion.nombre + ' lista. Dale a Escuchar.';
          }
          refrescarBotonEstacion();
        };
        filaEstaciones.appendChild(chip);
      });
    }

    // Géneros que compondrían la estación AHORA: los chips si los hay, si no lo que suena.
    function generosParaEstacion() {
      const elegidos = Array.from(chipsSeleccionados);
      if (elegidos.length) return elegidos;
      const sonando = (window.state && window.state.autoComposerGenre) || '';
      return sonando ? [sonando] : [];
    }
    function refrescarBotonEstacion() {
      const generos = generosParaEstacion();
      const yaEsta = generos.length
        && estacionesGuardadas().some((e) => firmaEstacion(e.generos) === firmaEstacion(generos));
      botonGuardarEstacion.style.borderColor = yaEsta ? '#2af7b2' : '#1e4a44';
      botonGuardarEstacion.title = !generos.length
        ? 'Elige géneros (o arranca la radio) para guardar una estación'
        : (yaEsta ? 'Borrar esta estación' : 'Guardar "' + nombreDeEstacion(generos) + '" como estación');
    }
    botonGuardarEstacion.onclick = () => {
      const generos = generosParaEstacion();
      if (!generos.length) { lineaEstado.textContent = 'Elige géneros o arranca la radio antes de guardar.'; return; }
      const lista = estacionesGuardadas();
      const firma = firmaEstacion(generos);
      const posicion = lista.findIndex((e) => firmaEstacion(e.generos) === firma);
      if (posicion >= 0) {
        const fuera = lista.splice(posicion, 1)[0];
        escribirEstaciones(lista);
        lineaEstado.textContent = '🗑 Estación "' + fuera.nombre + '" borrada.';
      } else {
        lista.unshift({ nombre: nombreDeEstacion(generos), generos: generos.slice() });
        escribirEstaciones(lista);
        lineaEstado.textContent = '🎙 Estación "' + nombreDeEstacion(generos) + '" guardada.';
      }
      refrescarEstaciones();
      refrescarBotonEstacion();
    };
    refrescarEstaciones();
    refrescarBotonEstacion();

    // ═══ ESTACIONES PRE-COCINADAS ═══
    // Mixes largos renderizados en ESCRITORIO a calidad completa (44.1k, todas las
    // capas) y comprimidos a Opus. El móvil SOLO reproduce el archivo en streaming:
    // cero CPU, cero cortes, todas las voces — funciona en cualquier teléfono.
    // Catálogo en estaciones/manifest.json (junto al index del deploy).
    const seccionEstaciones = document.createElement('div');
    seccionEstaciones.style.cssText = 'margin-bottom:10px';
    // Sonda SOLO bajo demanda (RADIO_ESTACIONES=1): las estaciones están dormidas por
    // decisión del usuario ("no quiero la bala de plata") y el fetch pintaba un 404 de
    // estaciones/manifest.json en cada carga — ruido que ensucia las depuraciones.
    (window.RADIO_ESTACIONES === 1
      ? fetch('estaciones/manifest.json', { cache: 'no-store' })
      : Promise.resolve({ ok: false }))
      .then((r) => (r.ok ? r.json() : null))
      .then((manifiesto) => {
        const lista = (manifiesto && manifiesto.estaciones) || [];
        if (!lista.length) return;
        const cab = document.createElement('div');
        cab.textContent = '🎙 Estaciones (calidad estudio, cero cortes):';
        cab.style.cssText = 'font-size:12px;opacity:.75;margin:2px 0 6px';
        seccionEstaciones.appendChild(cab);
        lista.forEach((est) => {
          const fila = document.createElement('div');
          fila.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px';
          const nombre = document.createElement('span');
          nombre.textContent = est.titulo || est.archivo;
          nombre.style.cssText = 'font-size:13px;min-width:90px';
          const reproductorEst = document.createElement('audio');
          reproductorEst.controls = true;
          reproductorEst.preload = 'none';
          reproductorEst.src = 'estaciones/' + est.archivo;
          reproductorEst.style.cssText = 'flex:1;height:34px;min-width:0';
          reproductorEst.addEventListener('play', () => {
            // exclusividad: parar la radio en vivo y otras estaciones
            try { if (radioSonando) botonRadio.click(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · mountRenderProbeUI'); /* noop */ }
            seccionEstaciones.querySelectorAll('audio').forEach((a) => { if (a !== reproductorEst) a.pause(); });
          });
          fila.appendChild(nombre);
          fila.appendChild(reproductorEst);
          seccionEstaciones.appendChild(fila);
        });
      })
      .catch(() => { /* sin manifest = sin sección */ });
    panel.appendChild(seccionEstaciones);

    const lineaEstado = document.createElement('div');
    lineaEstado.id = 'renderAheadEstado';
    lineaEstado.style.cssText = 'min-height:18px;font-size:12px;opacity:.85;margin-bottom:6px';
    panel.appendChild(lineaEstado);

    const cajaResultado = document.createElement('div');
    cajaResultado.id = 'renderAheadResultado';
    cajaResultado.style.cssText = 'font-size:13px;margin-bottom:8px';
    panel.appendChild(cajaResultado);

    const reproductor = document.createElement('audio');
    reproductor.id = 'renderAheadAudio';
    reproductor.controls = true;
    reproductor.style.cssText = 'width:100%;display:none';
    panel.appendChild(reproductor);

    const botonCerrar = document.createElement('button');
    botonCerrar.textContent = 'Cerrar panel';
    botonCerrar.style.cssText = 'margin-top:8px;padding:4px 10px;border-radius:8px;background:transparent;color:#7eb8aa;border:1px solid #1e4a44;cursor:pointer;font-size:11px';
    botonCerrar.onclick = () => {
      panel.remove();
      const bd = document.getElementById('renderAheadBackdrop');
      if (bd) bd.remove();
      // La hoja del shim del build (#radioSplashStyle) deja #main-content con
      // display:none !important — sin retirarla, "Cerrar" dejaba PANTALLA VACÍA
      // (oído 07-18): el style.display='' de abajo no puede ganar a un !important.
      try { const st = document.getElementById('radioSplashStyle'); if (st) st.remove(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* noop */ }
      if (appMain) appMain.style.display = '';   // devolver la UI de la app
      try { const hud = document.getElementById('performanceHud'); if (hud) hud.style.display = ''; } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* noop */ }
    };
    // En MÓVIL REAL la radio ES la vista principal: sin botón de cerrar (cerraba a
    // pantalla vacía porque el DOM de escritorio está podado — oído 07-18). El escape
    // a la fachada AutoDJ es ?renderprobe=0.
    if (!(window.__NGM_REAL_MOBILE === true
        || (typeof window.IS_MOBILE_DEVICE !== 'undefined' && window.IS_MOBILE_DEVICE))) {
      // Con las herramientas de prueba solo en ?dev, cerrar va con graves y calidad: sin ?dev no habría forma de cerrar.
      filaSonido.appendChild(botonCerrar);
    }

    // PIE: el marcador de build sigue SIEMPRE visible (todo parte de prueba empieza por
    // confirmarlo; si no coincide con el último deploy, el parte no vale), pero en
    // pequeño y al final — información de servicio, no titular.
    const pie = document.createElement('div');
    pie.textContent = 'build ' + (window.__BUILD__ || 'r?');
    pie.style.cssText = 'margin-left:auto;font-size:10px;opacity:.4;letter-spacing:.3px';
    const apoyar = document.createElement('a');
    apoyar.href = 'apoyar.html';
    apoyar.target = '_blank';   // en esta pestaña cortaría la música
    apoyar.rel = 'noopener';
    apoyar.textContent = '♥ Apoyar Ravero';
    apoyar.style.cssText = 'padding:8px 0;color:#7eb8aa;font-size:13px;text-decoration:none';
    const filaDelPie = document.createElement('div');
    filaDelPie.style.cssText = 'display:flex;align-items:center;margin-top:10px';
    filaDelPie.append(apoyar, pie);
    panel.appendChild(filaDelPie);

    document.body.appendChild(panel);

    // Un contexto por clic que nunca se cerraba: cada escucha dejaba otro AudioContext vivo (Chrome los
    // limita y cada uno gasta hilo de audio) y dos clics sonaban encima. Ahora uno a la vez, cerrado al acabar.
    let ctxDeLaEscucha = null;
    async function reproducirBufferDirecto() {
      const handle = window.__lastRenderAhead;
      if (!handle || !handle.buffer) return;
      if (ctxDeLaEscucha) { try { ctxDeLaEscucha.close(); } catch (e) { window.RedDeFallos?.anotar(e, 'radio-panel-ui · cerrar escucha'); } ctxDeLaEscucha = null; }
      try {
        const ctxReproduccion = new (window.AudioContext || window.webkitAudioContext)();
        ctxDeLaEscucha = ctxReproduccion;
        if (ctxReproduccion.state === 'suspended') await ctxReproduccion.resume();
        const fuente = ctxReproduccion.createBufferSource();
        fuente.buffer = handle.buffer;
        fuente.connect(ctxReproduccion.destination);
        fuente.onended = () => {
          if (ctxDeLaEscucha === ctxReproduccion) ctxDeLaEscucha = null;
          ctxReproduccion.close().catch((e) => window.RedDeFallos?.anotar(e, 'radio-panel-ui · cerrar escucha'));
        };
        fuente.start();
      } catch (e) {
        lineaEstado.textContent = 'No se pudo reproducir: ' + ((e && e.message) || e);
      }
    }

    botonRenderizar.onclick = async () => {
      botonRenderizar.disabled = true;
      botonRenderizar.style.opacity = '.5';
      cajaResultado.innerHTML = '';
      reproductor.style.display = 'none';
      try {
        const genero = selectorGenero.value;
        const segundos = Math.max(2, Math.min(120, Number(entradaSegundos.value) || 3));
        const informe = await window.UtilesDeRadio.renderAheadProbe(genero, segundos, {
          onStatus: (t) => { lineaEstado.textContent = '⏳ ' + t; },
        });
        lineaEstado.textContent = '';
        if (!informe || informe.error) {
          cajaResultado.innerHTML = `<span style="color:#ff8a8a">✗ ${informe && informe.error ? informe.error : 'fallo desconocido'}</span>`;
          return;
        }
        const viable = informe.velocidadVsTiempoReal >= 1;
        const colorVel = viable ? '#7fe08a' : '#ff8a8a';
        const veredicto = viable
          ? 'MÁS RÁPIDO que tiempo real → render-ahead VIABLE aquí'
          : 'más LENTO que tiempo real → habría que aligerar el motor';
        cajaResultado.innerHTML = [
          `<div style="font-size:26px;font-weight:800;color:${colorVel}">${informe.velocidadVsTiempoReal}× <span style="font-size:12px;font-weight:400;opacity:.8">tiempo real</span></div>`,
          `<div style="font-size:11px;color:${colorVel};margin-bottom:6px">${veredicto}</div>`,
          `<div style="opacity:.85">género <b>${informe.genero}</b> · ${informe.segundos}s @ ${informe.frecuenciaMuestreo}Hz · ${informe.pasosTotales} pasos${informe.pasosConError ? ` · <span style="color:#ffcf6a">${informe.pasosConError} con error</span>` : ''}</div>`,
          `<div style="opacity:.85">conducción ${informe.msConduccion}ms + render ${informe.msRender}ms = <b>${informe.msTotales}ms</b></div>`,
          `<div style="opacity:.85">nivel: pico ${informe.pico} · rms ${informe.rms} ${informe.mudo ? '<span style="color:#ffcf6a">⚠ CASI MUDO</span>' : ''}</div>`,
        ].join('');
        // Botón de reproducción directa del buffer (no depende del WAV, y el clic
        // satisface el gesto de usuario que exige el AudioContext en móvil).
        const botonPlay = document.createElement('button');
        botonPlay.textContent = '▶ Reproducir';
        botonPlay.style.cssText = 'margin-top:8px;padding:8px 14px;border-radius:8px;background:#2e9e5b;color:#fff;border:0;font-weight:700;cursor:pointer';
        botonPlay.onclick = reproducirBufferDirecto;
        cajaResultado.appendChild(botonPlay);
        if (informe.url) {
          reproductor.src = informe.url;
          reproductor.style.display = 'block';
        }
      } catch (e) {
        lineaEstado.textContent = '';
        cajaResultado.innerHTML = `<span style="color:#ff8a8a">✗ excepción: ${(e && e.message) || e}</span>`;
        console.error('[render-ahead] excepción en la UI:', e);
      } finally {
        botonRenderizar.disabled = false;
        botonRenderizar.style.opacity = '1';
      }
    };

    botonCadena.onclick = async () => {
      botonCadena.disabled = true;
      botonRenderizar.disabled = true;
      botonCadena.style.opacity = '.5';
      cajaResultado.innerHTML = '';
      reproductor.style.display = 'none';
      try {
        const genero = selectorGenero.value;
        const informe = await window.UtilesDeRadio.renderAheadChain(genero, 3, 2, {
          onStatus: (t) => { lineaEstado.textContent = '⏳ ' + t; },
        });
        lineaEstado.textContent = '';
        if (!informe || informe.error) {
          cajaResultado.innerHTML = `<span style="color:#ff8a8a">✗ ${informe && informe.error ? informe.error : 'fallo desconocido'}</span>`;
          return;
        }
        const viable = informe.velocidadMedia >= 1;
        const colorVel = viable ? '#7fe08a' : '#ff8a8a';
        const filas = informe.porTrozo.map((r) =>
          `trozo ${r.trozo}: <b>${r.velocidad}×</b> · fase ${r.faseAntes ?? '—'}→${r.faseDespues ?? '—'}`).join('<br>');
        cajaResultado.innerHTML = [
          `<div style="font-size:22px;font-weight:800;color:${colorVel}">cadena · ${informe.velocidadMedia}× <span style="font-size:12px;font-weight:400;opacity:.8">medio</span></div>`,
          `<div style="font-size:11px;margin-bottom:4px">${informe.trozos} trozos · ${informe.segundosTotales}s @ ${informe.frecuenciaMuestreo}Hz · continuo: <b style="color:${informe.estadoFluyo ? '#7fe08a' : '#ff8a8a'}">${informe.estadoFluyo ? 'SÍ' : 'NO'}</b> · evolucionó: <b>${informe.evoluciono ? 'sí' : 'no'}</b> ${informe.mudo ? '<span style="color:#ffcf6a">⚠ MUDO</span>' : ''}</div>`,
          `<div style="opacity:.8;font-size:11px">${filas}</div>`,
        ].join('');
        const botonPlay = document.createElement('button');
        botonPlay.textContent = '▶ Reproducir cadena';
        botonPlay.style.cssText = 'margin-top:8px;padding:8px 14px;border-radius:8px;background:#2e9e5b;color:#fff;border:0;font-weight:700;cursor:pointer';
        botonPlay.onclick = reproducirBufferDirecto;
        cajaResultado.appendChild(botonPlay);
      } catch (e) {
        lineaEstado.textContent = '';
        cajaResultado.innerHTML = `<span style="color:#ff8a8a">✗ excepción: ${(e && e.message) || e}</span>`;
        console.error('[render-ahead] excepción en la cadena:', e);
      } finally {
        botonCadena.disabled = false;
        botonRenderizar.disabled = false;
        botonCadena.style.opacity = '1';
      }
    };

    let radioSonando = false;
    botonRadio.onclick = async () => {
      if (radioSonando) {
        try { window.__pararRadio(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · onclick'); /* noop */ }
        if (window.PreviaDeArranque) window.PreviaDeArranque.parar();
        radioSonando = false;
        logo.classList.remove('sonando');
        botonRadio.textContent = '▶ Escuchar';
        botonRadio.style.background = '#2af7b2'; botonRadio.style.color = '#042018';
        lineaEstado.textContent = 'Radio parada.';
        return;
      }
      botonRadio.disabled = true;
      cajaResultado.innerHTML = '';
      reproductor.style.display = 'none';
      // ANIMACIÓN DE GENERACIÓN: un vinilo girando + frases rotando mientras el motor
      // compone y renderiza los primeros trozos (petición del usuario: que se VEA que
      // se está generando, con gracia).
      const frasesCarga = ['componiendo la banda…', 'afinando el bajo…', 'cocinando el groove…',
        'calentando sintes…', 'mezclando en la cocina…', 'buscando la pegada…'];
      let fraseIdx = 0;
      cajaResultado.innerHTML = '<div id="radioLoading" style="display:flex;align-items:center;gap:12px;padding:6px 0">'
        + '<div style="font-size:34px;display:inline-block;animation:radioSpin 1.6s linear infinite">💿</div>'
        + '<div><div style="font-weight:700">Ravero está generando…</div>'
        + '<div id="radioLoadingFrase" style="font-size:12px;opacity:.75">' + frasesCarga[0] + '</div></div></div>'
        + '<style>@keyframes radioSpin{from{transform:rotate(0)}to{transform:rotate(360deg)}}</style>';
      const timerFrases = setInterval(() => {
        fraseIdx = (fraseIdx + 1) % frasesCarga.length;
        const el = document.getElementById('radioLoadingFrase');
        if (el) el.textContent = frasesCarga[fraseIdx];
      }, 1400);
      lineaEstado.textContent = '';
      try {
        // Prioridad: los chips de playlist mandan. 2+ → rota entre ellos; 1 → ese
        // género; 0 → el selector de arriba (género suelto o 🎲 Mix electrónico).
        const elegidos = Array.from(chipsSeleccionados);   // Set → conserva el ORDEN de selección
        const seleccion = selectorGenero.value;
        let listaRotacion = null;
        let generoInicial;
        if (elegidos.length >= 2) {
          // Playlist del usuario: rotación SECUENCIAL en el orden en que tocó los chips.
          listaRotacion = elegidos;
          generoInicial = elegidos[0];
        } else if (elegidos.length === 1) {
          generoInicial = elegidos[0];
        } else if (seleccion === '__mix__') {
          listaRotacion = mixElectronicoBarajado(TODOS_GENEROS);
          generoInicial = listaRotacion[0];
        } else if (seleccion === '__all__') {
          // Aleatorio (todos): orden barajado UNA vez → recorre todos sin repetir.
          listaRotacion = ordenarConFavoritosDelante(TODOS_GENEROS);
          generoInicial = listaRotacion[0];
        } else {
          generoInicial = seleccion;
        }
        const esMix = !!listaRotacion;
        // PREVIA DEL ESTILO mientras la radio prepara (radio-previa-de-arranque.js). Aquí, antes
        // del primer await: fuera del gesto del clic el móvil no la dejaría sonar.
        if (window.PreviaDeArranque) window.PreviaDeArranque.empezar(generoInicial, Number(sliderVolumen.value) * 0.9);
        const resultado = await window.__iniciarRadio(generoInicial, {
          barsPerChunk: (window.__NGM_REAL_MOBILE === true || window.IS_MOBILE_DEVICE) ? 2 : 4,
          rotar: listaRotacion,
          onUpdate: (info) => {
            if (window.PreviaDeArranque) window.PreviaDeArranque.fundirYParar();   // ya suena la radio
            if (timerFrases) clearInterval(timerFrases);
            const colorColchon = info.colchonSeg > 0.5 ? '#7fe08a' : '#ffcf6a';
            // Playlist visible con ORDEN y el género actual resaltado + el siguiente.
            let lineaPlaylist = '';
            // Con una lista larga (el Mix son ~25 géneros) basta con saber qué viene después.
            if (info.lista && info.lista.length > 6) {
              const legible = (g) => ((typeof window.nombreVisibleDeGenero === 'function')
                ? window.nombreVisibleDeGenero(g) : g);
              lineaPlaylist = info.siguiente ? `<div style="font-size:11px;opacity:.75;margin-top:3px">siguiente: <b>${legible(info.siguiente)}</b></div>` : '';
            } else if (info.lista && info.lista.length > 1) {
              const legible = (g) => ((typeof window.nombreVisibleDeGenero === 'function')
                ? window.nombreVisibleDeGenero(g) : g);
              const ordenada = info.lista.map((g) => (g === info.genero
                ? `<b style="color:#7fe08a">${legible(g)}</b>` : legible(g))).join(' → ');
              lineaPlaylist = `<div style="font-size:11px;opacity:.75;margin-top:3px">🎶 ${ordenada}${info.siguiente ? ` · siguiente: <b>${legible(info.siguiente)}</b>` : ''}</div>`;
            }
            const mm = Math.floor((info.tiempoSeg || 0) / 60);
            const ss = String((info.tiempoSeg || 0) % 60).padStart(2, '0');
            // AHORA SUENA: nombre legible ("Tech House", no "techhouse") y tiempo. La
            // telemetría (trozos, colchón, velocidad, nivel) es lenguaje de ingeniería y
            // solo aparece con el cajón ⚙ abierto — salvo los cortes, que son un aviso
            // para cualquiera y por eso se pintan siempre.
            const nombreBonito = (typeof window.nombreVisibleDeGenero === 'function')
              ? window.nombreVisibleDeGenero(info.generoQueSuena || info.genero) : (info.generoQueSuena || info.genero);
            const nombreDeLaMezcla = info.mezcla ? ((typeof window.nombreVisibleDeGenero === 'function')
              ? window.nombreVisibleDeGenero(info.mezcla) : info.mezcla) : '';
            // el ❤️ y el 🎙 hablan del género que suena AHORA, que la rotación cambia solo
            refrescarFavorito();
            refrescarBotonEstacion();
            const lineaTecnica = devVisible && modoDePrueba
              ? `<div style="font-size:12px;opacity:.85">${info.chunks} trozos · colchón <b style="color:${colorColchon}">${info.colchonSeg}${info.objetivoSeg ? `/${info.objetivoSeg}` : ''}s</b> · render ${info.velocidad}×${info.nivel ? ` · nivel ${info.nivel}` : ''}</div>`
              : '';
            const avisoCortes = info.cortes
              ? `<div style="font-size:12px"><b style="color:#ff8a8a">⚠ ${info.cortes} corte${info.cortes === 1 ? '' : 's'}</b></div>` : '';
            // LA CARA de lo que suena («crossover-rage» → «Crossover rabia»), bajo el género.
            const caraLegible = info.cara
              ? info.cara.replace(/[-_]+/g, ' ').replace(/^./, (letra) => letra.toUpperCase()) : '';
            cajaResultado.innerHTML =
              `<div style="font-size:17px;font-weight:700">${nombreBonito}${nombreDeLaMezcla ? ` <span style="font-weight:400;opacity:.8">+ ${nombreDeLaMezcla}</span>` : ''}${esMix ? ' <span style="opacity:.55;font-size:11px;font-weight:400">playlist</span>' : ''}</div>` +
              (caraLegible ? `<div style="font-size:13px;opacity:.85">cara · ${caraLegible}</div>` : '') +
              `<div style="font-size:12px;opacity:.7">sonando · ${mm}:${ss}</div>` +
              lineaTecnica + avisoCortes +
              lineaPlaylist;
          },
        });
        if (!resultado || resultado.error) {
          if (window.PreviaDeArranque) window.PreviaDeArranque.parar();
          clearInterval(timerFrases);
          lineaEstado.textContent = '';
          cajaResultado.innerHTML = `<span style="color:#ff8a8a">✗ ${resultado && resultado.error ? resultado.error : 'fallo'}</span>`;
          botonRadio.disabled = false;
          return;
        }
        radioSonando = true;
        // Temporizador puesto ANTES del play (por enlace ?apagar= o a mano): empieza a contar
        // ahora, con la música sonando.
        if (Number(selectorDormir.value) > 0 && !(Number(window.RadioEstado.dormirHasta) > Date.now())) {
          radioTemporizador(selectorDormir.value);
        }
        if (window.RadioPorUrl) {
          window.RadioPorUrl.arrancarVigiaDeFranjas((genero) => {
            if (Array.from(selectorGenero.options).some((opcion) => opcion.value === genero)) selectorGenero.value = genero;
          });
        }
        logo.classList.add('sonando');
        botonRadio.textContent = '⏹ Parar';
        botonRadio.style.background = 'transparent'; botonRadio.style.color = '#2af7b2';
        // "Debería sonar sin parar y sin saltos" era una nota de banco de pruebas: pedía
        // al oyente que vigilara el bug del día. La ficha de "ahora suena" ya dice todo
        // lo que necesita saber quien escucha.
        lineaEstado.textContent = '';
      } catch (e) {
        lineaEstado.textContent = '';
        cajaResultado.innerHTML = `<span style="color:#ff8a8a">✗ excepción: ${(e && e.message) || e}</span>`;
        console.error('[render-ahead] excepción en la radio:', e);
        if (window.PreviaDeArranque) window.PreviaDeArranque.parar();
      } finally {
        // El intervalo de las frases de carga se limpiaba en las rutas de éxito y de
        // error, pero NO si __iniciarRadio lanzaba: cada intento fallido dejaba un
        // setInterval vivo para siempre, en silencio (2026-08-17). Limpiarlo aquí
        // cubre las tres salidas; clearInterval sobre un id ya limpiado es inocuo.
        clearInterval(timerFrases);
        botonRadio.disabled = false;
      }
    };
  }

  // Volumen de la radio (0-1) sobre el masterGain del reproductor.
  function radioVolumen(valor) {
    const v = Math.max(0, Math.min(1, Number(valor)));
    if (window.RadioEstado.masterGain && window.RadioEstado.playbackCtx) {
      window.RadioEstado.masterGain.gain.setTargetAtTime(v * 0.9, window.RadioEstado.playbackCtx.currentTime, 0.03);
    }
    return v;
  }

  // ── BITÁCORA DE SESIÓN ─────────────────────────────────────────────────────
  // La telemetría que ya existe dice cómo va la radio AHORA; lo que nunca hubo es QUÉ
  // PASÓ. Cuando algo suena mal en el móvil, el diagnóstico dependía de que el usuario
  // transcribiera números de la pantalla, y esa ida y vuelta se come la sesión (y su
  // paciencia). Esto apunta los hechos con su instante: qué género entró, cuándo se
  // cortó, cuándo bajó la calidad. Con eso, un informe vale más que diez mensajes.
  //
  // Anillo acotado: una radio puede estar horas y esto no debe crecer sin límite.
  const TOPE_BITACORA = 300;

  function apuntarRadio(tipo, detalle) {
    if (!Array.isArray(window.RadioEstado._bitacora)) window.RadioEstado._bitacora = [];
    const desdeInicio = window.RadioEstado._inicioSesion ? (Date.now() - window.RadioEstado._inicioSesion) / 1000 : 0;
    window.RadioEstado._bitacora.push({ seg: Math.round(desdeInicio), tipo, detalle: String(detalle == null ? '' : detalle) });
    if (window.RadioEstado._bitacora.length > TOPE_BITACORA) window.RadioEstado._bitacora.shift();
  }

  // Informe de sesión en texto plano. La pregunta que tiene que responder de un vistazo es
  // "¿estoy oyendo la máxima calidad, o algo me la está recortando, y por qué?" — por eso
  // lo primero es el VEREDICTO de riqueza y fidelidad, no la lista de números.
  function informeSesionRadio() {
    const estado = window.RadioEstado;
    const lineas = [];
    const esMovilInforme = window.__NGM_REAL_MOBILE === true
      || (typeof window.IS_MOBILE_DEVICE !== 'undefined' && window.IS_MOBILE_DEVICE);
    const minutos = estado._inicioSesion ? ((Date.now() - estado._inicioSesion) / 60000) : 0;
    const nivel = Number(estado.nivelCalidad) || 0;
    const lujo = estado._riquezaLujo === true;
    const voces = Number(window.MOBILE_MAX_SUSTAINED_VOICES) || 0;
    const sr = Number(estado.sampleRate) || 0;

    lineas.push('INFORME DE SESIÓN · Ravero Radio');
    lineas.push('build ' + (window.__BUILD__ || '?') + ' · ' + (esMovilInforme ? 'móvil' : 'escritorio')
      + ' · ' + new Date().toISOString().slice(0, 16).replace('T', ' '));
    lineas.push('');
    lineas.push('¿CALIDAD MÁXIMA?');
    lineas.push('  riqueza instrumental : ' + (lujo ? 'LUJO (24 voces sostenidas)' : 'RECORTADA (12 voces)')
      + (lujo ? '' : '  ← exige nivel 0 y velocidad de pared > 1.5×'));
    lineas.push('  fidelidad            : nivel ' + nivel + ' de 3 · ' + Math.round(sr / 1000) + ' kHz'
      + (nivel === 0 ? '  (plena)' : '  ← DEGRADADA, el render no llegaba a tiempo'));
    lineas.push('  voces máximas        : ' + voces);
    // dormirHasta se escribía en 4 sitios y no lo leía NADIE (2026-08-17): el informe
    // es su sitio natural — decir cuánto queda para que la radio se apague sola.
    if (Number(estado.dormirHasta) > Date.now()) {
      lineas.push('  temporizador dormir  : ' + Math.ceil((estado.dormirHasta - Date.now()) / 60000) + ' min restantes');
    }
    lineas.push('  densidad             : ' + (Number(window.MOBILE_DENSITY_RELIEF) === 1 ? 'completa' : String(window.MOBILE_DENSITY_RELIEF)));
    lineas.push('');
    lineas.push('SESIÓN');
    lineas.push('  duración      : ' + minutos.toFixed(1) + ' min · ' + (Number(estado.chunksRenderizados) || 0) + ' trozos');
    lineas.push('  sonando ahora : ' + ((window.state && window.state.autoComposerGenre) || '?'));
    lineas.push('  cortes        : ' + (Number(estado.cortes) || 0)
      + ' · suspensiones ' + (Number(estado.suspensiones) || 0)
      + ' · mudos descartados ' + (Number(estado.mudosDescartados) || 0));
    lineas.push('  velocidad     : ' + (Number(estado.ultimaVelocidad) || 0).toFixed(2) + '× instantánea · '
      + (Number(estado.velocidadPared) || 0).toFixed(2) + '× de pared · sesión ' + (Number(estado.velocidadSesion) || 0).toFixed(2) + '×');
    // El colchón NO vive en RadioEstado: se calcula (radioInfo hace lo mismo). Leerlo
    // como propiedad daba un 0,0 constante — un dato falso en un informe de diagnóstico
    // es peor que no darlo, porque manda a investigar un problema que no existe.
    const ctxInforme = estado.playbackCtx;
    const colchonReal = ctxInforme ? Math.max(0, (Number(estado.siguienteInicio) || 0) - ctxInforme.currentTime) : 0;
    lineas.push('  colchón       : ' + colchonReal.toFixed(1) + 's de ' + (Number(estado.objetivoColchonSeg) || 0).toFixed(0) + 's'
      + (estado.activo ? '' : '  (radio parada)'));
    lineas.push('  normalización : ×' + (Number(estado.gainNorm) || 1).toFixed(2));
    // LA SALIDA DE AUDIO (2026-10-24, petardeo en el coche con 0 cortes): el colchón no ve si la TARJETA se queda sin
    // datos — eso es otro fallo (búfer de salida pequeño con el móvil ahorrando energía). playoutStats solo existe en
    // Chrome reciente: si está, cuenta las faltas de datos de verdad.
    try {
      const contexto = estado.playbackCtx;
      if (contexto) {
        const ms = (segundos) => (Number.isFinite(Number(segundos)) ? Math.round(Number(segundos) * 1000) + ' ms' : '?');
        let faltas = '';
        const estadisticas = contexto.playoutStats;
        if (estadisticas && Number.isFinite(Number(estadisticas.fallbackFramesEvents))) {
          faltas = ' · faltas de datos ' + estadisticas.fallbackFramesEvents + ' (' + ms(estadisticas.fallbackDuration) + ')';
        }
        lineas.push('  salida        : ' + contexto.sampleRate + ' Hz · búfer ' + ms(contexto.baseLatency) + ' · latencia ' + ms(contexto.outputLatency)
          + ' · pedida ' + (estado.latenciaPedida || '?') + faltas);
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · informeSesionRadio salida'); }
    if (estado.desmuteados && estado.desmuteados.length) lineas.push('  candados liberados: ' + estado.desmuteados.join(', '));

    // Qué pistas han sonado de verdad: la diferencia entre "no se compuso" y "se compuso
    // y no llegó a sonar" es la que decide dónde mirar, y sin esto no se distingue.
    try {
      const recientes = (typeof window.quienSono === 'function' ? window.quienSono() : []) || [];
      const porPista = {};
      recientes.forEach((v) => { const k = (v && v.track) || '?'; porPista[k] = (porPista[k] || 0) + 1; });
      const claves = Object.keys(porPista).sort((a, b) => porPista[b] - porPista[a]);
      lineas.push('');
      lineas.push('PISTAS QUE HAN SONADO (' + claves.length + ')');
      lineas.push('  ' + (claves.length ? claves.map((k) => k + '×' + porPista[k]).join(', ') : '(ninguna registrada)'));
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · informeSesionRadio'); /* quienSono no disponible */ }

    try {
      const salidas = Object.entries((window.__radioTrace || {}).salida || {})
        .filter(([, veces]) => Number(veces) > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
      if (salidas.length) {
        lineas.push('');
        lineas.push('NOTAS QUE NO LLEGARON A SONAR (motivo × veces)');
        salidas.forEach(([motivo, veces]) => lineas.push('  ' + motivo + ' × ' + veces));
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · informeSesionRadio'); /* sin traza */ }

    const perfiles = Array.isArray(estado._perfiles) ? estado._perfiles : [];
    if (perfiles.length) {
      lineas.push('');
      lineas.push('ÚLTIMOS TROZOS (género · sr · duración · ms de DSP · nodos grafo+notas)');
      perfiles.slice(-12).forEach((p) => {
        lineas.push('  ' + String(p.genero || '?').padEnd(12) + ' ' + String(p.sr).padStart(5) + ' Hz · '
          + String(p.durMusical) + 's · ' + String(p.msMotor).padStart(5) + ' ms · '
          + p.nodosGrafo + '+' + p.nodosNotas + (p.podados ? ' (−' + p.podados + ' podados)' : ''));
      });
    }

    const bitacora = Array.isArray(estado._bitacora) ? estado._bitacora : [];
    lineas.push('');
    lineas.push('QUÉ PASÓ (segundo · hecho)');
    if (!bitacora.length) lineas.push('  (sin eventos)');
    bitacora.forEach((e) => {
      const mm = Math.floor(e.seg / 60);
      const ss = String(e.seg % 60).padStart(2, '0');
      lineas.push('  ' + String(mm + ':' + ss).padStart(6) + '  ' + e.tipo.padEnd(8) + ' ' + e.detalle);
    });
    return lineas.join('\n');
  }

  // ── FAVORITOS ──────────────────────────────────────────────────────────────
  // Un ❤️ solo vale si CAMBIA lo que suena después; si no, es un botón decorativo. Aquí
  // el efecto es concreto y acotado: sesga la elección AL AZAR (el ⏭ sin playlist y el
  // orden del modo Aleatorio) hacia los géneros marcados. Lo que NO hace es tocar una
  // playlist explícita: si el usuario ha puesto una lista en un orden, esa lista manda —
  // adivinar por encima de una instrucción directa es justo lo que molesta de las apps
  // que "aprenden". Persistido en localStorage con clave propia.
  const CLAVE_FAVORITOS = 'RADIO_FAVORITOS';

  const SESGO_FAVORITOS = 0.7;   // 7 de cada 10 saltos al azar caen en un favorito

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).

  function favoritosRadio() {
    try {
      const crudo = JSON.parse(localStorage.getItem(CLAVE_FAVORITOS) || '[]');
      return Array.isArray(crudo) ? crudo.filter((g) => typeof g === 'string') : [];
    } catch (_e) { return []; }   // storage lleno/bloqueado: sin favoritos, no romper
  }

  function esFavoritoRadio(genero) {
    return favoritosRadio().indexOf(String(genero || '').toLowerCase()) >= 0;
  }

  function alternarFavoritoRadio(genero) {
    const clave = String(genero || '').toLowerCase();
    if (!clave) return false;
    const lista = favoritosRadio();
    const posicion = lista.indexOf(clave);
    if (posicion >= 0) lista.splice(posicion, 1);
    else lista.push(clave);
    try { localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(lista)); } catch (_e) { /* sin storage */ }
    return posicion < 0;   // true = acaba de marcarse
  }

  // Elige de `candidatos` favoreciendo los marcados. Sin favoritos entre ellos, azar puro.
  function elegirConSesgoDeFavoritos(candidatos) {
    const lista = Array.isArray(candidatos) ? candidatos.filter(Boolean) : [];
    if (!lista.length) return null;
    const favoritos = favoritosRadio();
    const preferidos = lista.filter((g) => favoritos.indexOf(g) >= 0);
    const fuente = (preferidos.length && Math.random() < SESGO_FAVORITOS) ? preferidos : lista;
    return fuente[Math.floor(Math.random() * fuente.length)];
  }

  // Baraja poniendo delante los favoritos (también barajados): el modo Aleatorio recorre
  // todos los géneros sin repetir, así que el sesgo aquí es de ORDEN, no de probabilidad.
  // 🎲 MIX ELECTRÓNICO = TODOS los electrónicos, BARAJADOS (2026-10-21, el usuario: «en el mix electrónico siempre
  // salen los mismos géneros»). Antes era una lista fija de siete (techno, house, deephouse, techhouse, trance, dnb,
  // minimal) que empezaba siempre por techno y rotaba en ese orden: goa, psytrance, acid, edm, dubstep, hardtechno,
  // industrial… no salían nunca. Ahora la lista es la familia electrónica de la taxonomía del motor (la misma que
  // decide máster y sidechain), cruzada con los géneros que la radio puede tocar, barajada con los favoritos delante,
  // como «Aleatorio». Sin taxonomía cargada, la lista fija de siempre.
  function mixElectronicoBarajado(generosDeLaRadio) {
    const taxonomia = window.GENRE_TAXONOMY || {};
    const esElectronico = (typeof taxonomia.isElectronicGenre === 'function') ? taxonomia.isElectronicGenre
      : ((typeof window.isElectronicGenre === 'function') ? window.isElectronicGenre : null);
    const electronicos = esElectronico ? generosDeLaRadio.filter((g) => esElectronico(g)) : [];
    if (electronicos.length < 2) return window.UtilesDeRadio.RADIO_MIX_ELECTRONICO.slice();
    return ordenarConFavoritosDelante(electronicos);
  }

  function ordenarConFavoritosDelante(generos) {
    const favoritos = favoritosRadio();
    const barajar = (a) => window.Barajar.mezclar(a);
    const preferidos = barajar(generos.filter((g) => favoritos.indexOf(g) >= 0));
    const resto = barajar(generos.filter((g) => favoritos.indexOf(g) < 0));
    return preferidos.concat(resto);
  }

  // ── TEMPORIZADOR DE DORMIR ─────────────────────────────────────────────────
  // Existe ya un window.setSleepTimer (src/ui/sleep-timer.js) y NO sirve aquí: modula
  // window.masterBus, que es el máster del grafo del ESTUDIO. La radio reproduce por su
  // propio AudioContext y su salida es RadioEstado.masterGain — usar el otro no bajaría
  // ni un decibelio de lo que se está oyendo. (Comprobar la cadena de consumo antes de
  // reutilizar: el nombre coincidía, el destino no.)
  //
  // El desvanecido es el último minuto, no todo el tiempo: bajar durante 30 minutos se
  // percibe como que la música "se apaga" desde el principio. Al terminar, para la radio
  // y devuelve la ganancia a su sitio, para que el siguiente play suene normal.
  function radioTemporizador(minutos) {
    const min = Math.max(0, Number(minutos) || 0);
    if (window.RadioEstado._timerDormir) {
      clearTimeout(window.RadioEstado._timerDormir);
      window.RadioEstado._timerDormir = null;
    }
    if (window.RadioEstado._timerFade) {
      clearTimeout(window.RadioEstado._timerFade);
      window.RadioEstado._timerFade = null;
    }
    // Cancelar: restaurar la ganancia por si el desvanecido ya había empezado.
    if (!min) {
      if (window.RadioEstado.masterGain && window.RadioEstado.playbackCtx) {
        const ahora = window.RadioEstado.playbackCtx.currentTime;
        window.RadioEstado.masterGain.gain.cancelScheduledValues(ahora);
        window.RadioEstado.masterGain.gain.setTargetAtTime(window.RadioEstado._gainAntesDormir || 0.9, ahora, 0.2);
      }
      window.RadioEstado.dormirHasta = 0;
      return 0;
    }
    window.RadioEstado.dormirHasta = Date.now() + min * 60000;
    const fadeSeg = Math.min(60, min * 60 * 0.15);
    const msHastaFade = Math.max(0, min * 60000 - fadeSeg * 1000);
    window.RadioEstado._timerFade = setTimeout(() => {
      if (!window.RadioEstado.activo || !window.RadioEstado.masterGain || !window.RadioEstado.playbackCtx) return;
      const ahora = window.RadioEstado.playbackCtx.currentTime;
      window.RadioEstado._gainAntesDormir = Number(window.RadioEstado.masterGain.gain.value) || 0.9;
      window.RadioEstado.masterGain.gain.setValueAtTime(window.RadioEstado._gainAntesDormir, ahora);
      window.RadioEstado.masterGain.gain.linearRampToValueAtTime(0.0001, ahora + fadeSeg);
    }, msHastaFade);
    window.RadioEstado._timerDormir = setTimeout(() => {
      // La ganancia se restaura ANTES de parar: pararRadio() pone masterGain a null
      // (y dormirHasta a 0), así que hacerlo después era una rama inalcanzable —
      // el `if (RadioEstado.masterGain)` nunca se cumplía (2026-08-17).
      if (window.RadioEstado.masterGain) {
        try { window.RadioEstado.masterGain.gain.value = window.RadioEstado._gainAntesDormir || 0.9; } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · radioTemporizador'); /* ctx cerrado */ }
      }
      try { window.UtilesDeRadio.pararRadio(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · radioTemporizador'); /* ya parada */ }
    }, min * 60000);
    return min;
  }

  // TEST DE LO QUE SUENA: graba la salida real de la radio (masterGain) durante N seg
  // con un ScriptProcessor y busca CORTES reales (rachas de silencio digital >=8ms).
  // Corre en el equipo del usuario, que es donde se reproduce el problema.
  async function testSalidaRadio(segundos = 20) {
    if (!window.RadioEstado.activo || !window.RadioEstado.playbackCtx || !window.RadioEstado.masterGain) {
      return { error: 'la radio no está sonando' };
    }
    const ctx = window.RadioEstado.playbackCtx;
    const tap = ctx.createScriptProcessor(4096, 1, 1);
    const mudo = ctx.createGain(); mudo.gain.value = 0;
    const trozos = [];
    tap.onaudioprocess = (ev) => { trozos.push(new Float32Array(ev.inputBuffer.getChannelData(0))); };
    window.RadioEstado.masterGain.connect(tap);
    tap.connect(mudo); mudo.connect(ctx.destination);
    await new Promise((r) => setTimeout(r, segundos * 1000));
    try { window.RadioEstado.masterGain.disconnect(tap); } catch (_e) { /* noop */ }
    try { tap.disconnect(); mudo.disconnect(); } catch (_e) { /* noop */ }
    const total = trozos.reduce((a, t) => a + t.length, 0);
    const datos = new Float32Array(total);
    let off = 0; trozos.forEach((t) => { datos.set(t, off); off += t.length; });
    const sr = ctx.sampleRate;
    // PCM PUBLICADO (2026-09-06): para medir kick/hihat por bandas desde una sonda sin
    // repetir el render. Es la última salida grabada, mono, al sample rate de la radio.
    window.RadioEstado._ultimaSalidaPcm = datos; window.RadioEstado._ultimaSalidaSr = sr;
    // BANDAS (¿está la BASE en la salida del grafo?): graves = paso-bajo 150 Hz de un
    // polo; medios = señal − paso-bajo 300 Hz. Si aquí hay graves fuertes pero en el
    // altavoz no se oyen → el corte está MÁS ABAJO (ruta de salida del SO), no en el motor.
    const alfa150 = (2 * Math.PI * 150 / sr) / (1 + 2 * Math.PI * 150 / sr);
    const alfa300 = (2 * Math.PI * 300 / sr) / (1 + 2 * Math.PI * 300 / sr);
    let lp150 = 0, lp300 = 0, sumaGraves = 0, sumaMedios = 0;
    for (let i = 0; i < datos.length; i += 2) {
      const x = datos[i];
      lp150 += alfa150 * (x - lp150);
      lp300 += alfa300 * (x - lp300);
      sumaGraves += lp150 * lp150;
      const medio = x - lp300;
      sumaMedios += medio * medio;
    }
    const nBandas = Math.max(1, Math.floor(datos.length / 2));
    const gravesRms = Math.sqrt(sumaGraves / nBandas);
    const mediosRms = Math.sqrt(sumaMedios / nBandas);
    const minRun = Math.floor(sr * 0.008);
    const cortes = [];
    let ini = -1;
    for (let i = 0; i < datos.length; i += 1) {
      if (Math.abs(datos[i]) < 0.00002) { if (ini < 0) ini = i; }
      else if (ini >= 0) {
        if (i - ini >= minRun) cortes.push({ tSeg: Number((ini / sr).toFixed(2)), durMs: Math.round((i - ini) / sr * 1000) });
        ini = -1;
      }
    }
    return {
      segundos, cortesReales: cortes.length, detalle: cortes.slice(0, 12), sr,
      gravesRms: Number(gravesRms.toFixed(3)), mediosRms: Number(mediosRms.toFixed(3)),
      salida: window.RadioEstado._salidaModo || 'stream',
    };
  }

  // A/B DE FIDELIDAD: apaga TODOS los parches de fidelidad de la auditoría 07-16 y
  // restaura al vuelo los valores originales de tabla (trap/dubstep snare, goa, jungle
  // se quedan; los patrones/knobs vuelven). Permite atribuir "suena mal" con un toque.
  function fidelidadOnOff(activar) {
    const w = window;
    w.WOBBLE_TEMPO_SYNC = activar ? undefined : false;
    w.TRAP_HAT_ROLLS = activar ? undefined : false;
    try {
      const tablas = w.AUTO_COMPOSER_GENRE_PATTERNS || null;
      if (tablas && tablas.trap && tablas.dubstep) {
        if (!activar) {
          // ORIGINALES pre-07-16 (backbeat 4/12)
          tablas.trap.kick  = [1,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0];
          tablas.trap.snare = [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0];
          tablas.trap.clap  = [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0];
          tablas.dubstep.kick  = [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0];
          tablas.dubstep.snare = [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0];
          tablas.dubstep.clap  = [0,0,0,0,1,0,0,1,0,0,0,0,1,0,1,0];
        } else {
          // half-time canónico (07-16)
          tablas.trap.kick  = [1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0];
          tablas.trap.snare = [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0];
          tablas.trap.clap  = [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0];
          tablas.dubstep.kick  = [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0];
          tablas.dubstep.snare = [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0];
          tablas.dubstep.clap  = [0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0];
        }
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · fidelidadOnOff'); /* tabla no expuesta: knobs siguen valiendo */ }
    return activar ? 'fidelidad 07-16 ACTIVA' : 'fidelidad OFF (sonido pre-07-16)';
  }

  // A/B de salida móvil EN VIVO: 'directa' (audible por ctx.destination, <audio> como
  // keepalive casi mudo) ↔ 'stream' (todo por el <audio>, la ruta antigua). Para cazar
  // EN EL DISPOSITIVO si Android procesa el MediaStream con la vía de voz (paso-alto +
  // supresión de ruido) comiéndose kick/bajo/hats — eso ocurre más allá del grafo y
  // ninguna medición JS puede verlo; solo el oído con este conmutador.
  function alternarSalidaRadio() {
    const ctx = window.RadioEstado.playbackCtx;
    const limiter = window.RadioEstado.limiter;
    const ganguKeepAlive = window.RadioEstado._keepAliveGain;
    if (!ctx || !limiter || !ganguKeepAlive) return 'A/B de salida: solo en móvil con la radio sonando';
    if (window.UtilesDeRadio.necesitaBackingGrooveRadio(window.state?.autoComposerGenre) && !document.hidden) {
      window.UtilesDeRadio.forzarSalidaDirectaRadio('electronica-visible');
      return window.RadioEstado._salidaModo;
    }
    if (window.RadioEstado._salidaModo === 'directa') {
      try { limiter.disconnect(ctx.destination); } catch (_e) { /* noop */ }
      ganguKeepAlive.gain.setValueAtTime(1, ctx.currentTime);
      window.RadioEstado._salidaModo = 'stream';
    } else {
      try { limiter.connect(ctx.destination); } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · alternarSalidaRadio'); /* noop */ }
      ganguKeepAlive.gain.setValueAtTime(0.0004, ctx.currentTime);
      window.RadioEstado._salidaModo = 'directa';
    }
    return window.RadioEstado._salidaModo;
  }

  // Censo de nodos EN VIVO (perf del AutoDJ): mide cuántos nodos/segundo crea el
  // directo por tipo — la misma técnica del perfil del render offline, apuntada al
  // audioCtx vivo. Uso con el AutoDJ sonando: await __censoNodosVivo(10). Envuelve
  // los create* con una propiedad propia (sombra del prototipo) y la borra al
  // acabar → cero coste fuera de la ventana de medición.
  async function censoNodosVivo(segundos = 10) {
    const ctx = window.audioCtx;
    if (!ctx) return { error: 'sin audioCtx' };
    if (typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) {
      return { error: 'audioCtx apunta a un ctx offline (¿render en curso?) — mide con el directo sonando' };
    }
    const duracionSeg = Math.max(1, Math.min(60, Number(segundos) || 10));
    const censo = { total: 0 };
    const metodos = ['createGain', 'createOscillator', 'createBiquadFilter', 'createBufferSource',
      'createStereoPanner', 'createDynamicsCompressor', 'createConvolver', 'createWaveShaper',
      'createDelay', 'createChannelMerger', 'createChannelSplitter', 'createConstantSource',
      'createPanner', 'createAnalyser'];
    const envueltos = [];
    metodos.forEach((metodo) => {
      const original = typeof ctx[metodo] === 'function' ? ctx[metodo].bind(ctx) : null;
      if (!original) return;
      ctx[metodo] = function (...argumentos) {
        censo.total += 1;
        censo[metodo] = (censo[metodo] || 0) + 1;
        return original(...argumentos);
      };
      envueltos.push(metodo);
    });
    try {
      await new Promise((r) => setTimeout(r, duracionSeg * 1000));
    } finally {
      envueltos.forEach((metodo) => { try { delete ctx[metodo]; } catch (_e) { window.RedDeFallos?.anotar(_e, 'radio-panel-ui.js · censoNodosVivo'); /* noop */ } });
    }
    const porSegundo = {};
    Object.keys(censo).sort((a, b) => censo[b] - censo[a]).forEach((clave) => {
      porSegundo[clave] = Number((censo[clave] / duracionSeg).toFixed(1));
    });
    return { segundos: duracionSeg, genero: (window.state && window.state.autoComposerGenre) || '', porSegundo };
  }

  window.PanelDeRadio = {
    mountRenderProbeUI,
    radioVolumen,
    apuntarRadio,
    informeSesionRadio,
    favoritosRadio,
    esFavoritoRadio,
    alternarFavoritoRadio,
    elegirConSesgoDeFavoritos,
    ordenarConFavoritosDelante,
    radioTemporizador,
    testSalidaRadio,
    fidelidadOnOff,
    alternarSalidaRadio,
    censoNodosVivo,
  };
})();
