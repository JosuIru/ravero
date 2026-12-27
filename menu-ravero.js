/**
 * MENÚ COMÚN DE LAS PÁGINAS DE RAVERO (2026-10-28)
 * ================================================
 * Las páginas de la carcasa (apps, radio, tonos, Composer, juegos, educación, ayuda…) nacieron
 * cada una por su lado y se enlazaban a medias: desde los juegos no se llegaba a Composer, desde
 * la ayuda no se llegaba a las apps. El usuario: «hay muchas páginas desconectadas entre sí, así
 * es difícil de navegar». Este archivo es el ÚNICO sitio donde vive el mapa del sitio: una
 * página entra en él con un <script src="menu-ravero.js" defer> y nada más.
 *
 * Es un botón flotante abajo a la izquierda que abre el mapa agrupado por intención. No mueve el
 * diseño de ninguna página (cada una tiene el suyo) ni crea globales: todo vive en este cierre.
 * Los enlaces se resuelven contra la carpeta de ESTE archivo, así que sirve igual desde la raíz
 * que desde juego/ (que lo carga como ../menu-ravero.js).
 *
 * No sale dentro de un iframe, en el dispositivo de Max for Live (composer.html en un jweb), en
 * la app de escritorio ni con ?sinmenu: ahí la página es una herramienta, no una web.
 */
(function () {
  "use strict";

  const scriptPropio = document.currentScript;
  const parametros = new URLSearchParams(location.search);
  if (window.self !== window.top || window.max || window.__TAURI__ || parametros.has("sinmenu")) return;

  const carpetaDelSitio = new URL(".", scriptPropio && scriptPropio.src ? scriptPropio.src : location.href);

  // El mapa, agrupado por lo que el visitante viene a hacer (el mismo orden que la landing).
  const GRUPOS_DEL_MAPA = [
    { titulo: "Escuchar", destinos: [
      ["Ravero", "index.html"],
      ["Radio", "radio.html"],
      ["Dormir y calma", "index.html?renderprobe=1&g=sueno&apagar=30"],
      ["Hilo musical", "hilo-musical.html"],
      ["La canción del día", "tu-cancion.html?hoy=1"],
      ["Tu canción", "tu-cancion.html"],
    ] },
    { titulo: "Crear y tocar", destinos: [
      ["Composer", "composer.html"],
      ["Tonos para tu móvil", "tonos.html"],
      ["Mando del móvil", "landing.html#mando"],
    ] },
    { titulo: "Jugar", destinos: [
      ["Juegos con música", "juego/index.html"],
    ] },
    { titulo: "Aprender", destinos: [
      ["Modo clase", "clase.html"],
      ["Anatomía de una canción", "anatomia.html"],
      ["Entrena el oído", "oido.html"],
      ["Explorador de géneros", "explorador-generos.html"],
      ["Explorador de instrumentos", "explorador-instrumentos.html"],
    ] },
    { titulo: "Sobre Ravero", destinos: [
      ["Qué es Ravero", "landing.html"],
      ["Todas las apps", "apps.html"],
      ["Guía de uso", "ayuda.html"],
      ["Cómo funciona el motor", "ayuda.html#como-funciona-el-motor"],
      ["Legal y licencias", "legal.html"],
      ["♥ Apoyar Ravero", "apoyar.html"],
    ] },
    // Las redes (2026-12-27): estaban solo al pie de la landing y en la página legal, y el usuario no las
    // encontraba «por ningún lado». Aquí salen en todas las páginas, la app incluida. Son enlaces de fuera:
    // se abren en otra pestaña para no cortar la música que esté sonando.
    { titulo: "Síguenos", destinos: [
      ["YouTube", "https://www.youtube.com/@RaveroStudio"],
      ["Instagram", "https://www.instagram.com/raverostudioapp/"],
      ["X", "https://x.com/RaveroStudio"],
      ["Bluesky", "https://bsky.app/profile/ravero-studio.bsky.social"],
    ] },
  ];

  const ESTILOS = `
.rv-menu-boton{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483647;
  display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;cursor:pointer;
  background:rgba(8,20,26,.92);color:#eafff8;border:1px solid rgba(42,247,178,.45);
  font:600 14px/1 'Space Grotesk',system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);backdrop-filter:blur(8px)}
.rv-menu-boton:hover,.rv-menu-boton:focus-visible{border-color:#2af7b2;outline:none}
.rv-menu-boton .rv-menu-raya{display:inline-block;width:14px;height:2px;background:#2af7b2;box-shadow:0 -5px 0 #2af7b2,0 5px 0 #2af7b2}
.rv-menu-panel{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:calc(max(12px,env(safe-area-inset-bottom)) + 48px);z-index:2147483647;
  width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;padding:18px 20px;border-radius:16px;
  background:rgba(6,16,21,.97);color:#eafff8;border:1px solid rgba(42,247,178,.3);box-shadow:0 16px 48px rgba(0,0,0,.6);
  font:14px/1.4 'Space Grotesk',system-ui,sans-serif;display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px 20px}
.rv-menu-panel[hidden]{display:none}
.rv-menu-grupo h2{margin:0 0 6px;font:600 11px/1.2 'Space Grotesk',system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#7eb8aa}
.rv-menu-grupo ul{list-style:none;margin:0;padding:0}
.rv-menu-grupo a{display:block;padding:5px 0;color:#eafff8;text-decoration:none}
.rv-menu-grupo a:hover,.rv-menu-grupo a:focus-visible{color:#2af7b2;outline:none}
.rv-menu-grupo a[aria-current="page"]{color:#2af7b2;font-weight:600}
.rv-menu-idioma{grid-column:1/-1;display:flex;justify-content:flex-end}
.ravero-idioma{background:#0b1c23;color:#eafff8;border:1px solid rgba(42,247,178,.45);border-radius:999px;padding:6px 10px;
  font:600 13px/1.2 'Space Grotesk',system-ui,sans-serif;cursor:pointer}
#rv-menu{display:block;height:64px}
@media print{#rv-menu,.rv-menu-boton,.rv-menu-panel{display:none}}`;

  /** La página en la que estamos, para marcarla en el mapa (sin los parámetros de la URL). */
  function esLaPaginaActual(destinoAbsoluto) {
    const actual = new URL(location.href);
    const nombreActual = actual.pathname.endsWith("/") ? actual.pathname + "index.html" : actual.pathname;
    if (destinoAbsoluto.pathname !== nombreActual) return false;
    // index.html y tu-cancion.html se abren con parámetros distintos: solo la variante exacta.
    return destinoAbsoluto.search === actual.search || (!destinoAbsoluto.search && !actual.search);
  }

  function montarMenu() {
    if (document.getElementById("rv-menu")) return;
    const hojaDeEstilo = document.createElement("style");
    hojaDeEstilo.textContent = ESTILOS;
    document.head.appendChild(hojaDeEstilo);

    const panel = document.createElement("nav");
    panel.className = "rv-menu-panel";
    panel.id = "rvMenuPanel";
    panel.setAttribute("aria-label", "Páginas de Ravero");
    panel.hidden = true;
    for (const grupo of GRUPOS_DEL_MAPA) {
      const bloque = document.createElement("div");
      bloque.className = "rv-menu-grupo";
      const titulo = document.createElement("h2");
      titulo.textContent = grupo.titulo;
      const lista = document.createElement("ul");
      for (const [texto, ruta] of grupo.destinos) {
        const destinoAbsoluto = new URL(ruta, carpetaDelSitio);
        const elemento = document.createElement("li");
        const enlace = document.createElement("a");
        enlace.href = destinoAbsoluto.href;
        enlace.textContent = texto;
        if (destinoAbsoluto.origin !== carpetaDelSitio.origin) {
          enlace.target = "_blank";
          enlace.rel = "me noopener";
        }
        if (esLaPaginaActual(destinoAbsoluto)) enlace.setAttribute("aria-current", "page");
        elemento.appendChild(enlace);
        lista.appendChild(elemento);
      }
      bloque.append(titulo, lista);
      panel.appendChild(bloque);
    }

    // Un solo contenedor con id: Composer y Tonos esconden todo lo que cuelga de <body> salvo su
    // panel (body > :not(#ravero-composer)) y lo excluyen por este id. Ocupa 64 px al final de la
    // página para que el botón flotante nunca tape lo último (el «+ Añadir franja» del hilo musical).
    const contenedor = document.createElement("div");
    contenedor.id = "rv-menu";
    // La fachada de la app esconde los hijos sueltos del body salvo los que llevan esta clase.
    contenedor.className = "sm-flota-encima";
    contenedor.appendChild(panel);

    // INCRUSTADO (la app, index.html): sin botón flotante, que taparía la mesa del Estudio. Lo abre
    // cualquier botón de la propia página marcado con data-abre-menu-ravero (la cabecera del hub y
    // la del DJ móvil), y el panel sale colgado de ese botón.
    const incrustado = !!(scriptPropio && scriptPropio.dataset.modo === "incrustado");
    if (incrustado) {
      contenedor.style.height = "0";
    } else {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "rv-menu-boton";
      boton.setAttribute("data-abre-menu-ravero", "");
      boton.innerHTML = '<span class="rv-menu-raya" aria-hidden="true"></span><span>Ravero</span>';
      contenedor.appendChild(boton);
    }

    let disparadorAbierto = null;
    function cerrar() {
      panel.hidden = true;
      if (disparadorAbierto) disparadorAbierto.setAttribute("aria-expanded", "false");
      disparadorAbierto = null;
    }
    function abrirDesde(disparador) {
      // Al final del body: el panel de la radio usa el z-index máximo y, a igual z, gana el último.
      if (document.body.lastElementChild !== contenedor) document.body.appendChild(contenedor);
      panel.hidden = false;
      disparador.setAttribute("aria-controls", panel.id);
      disparador.setAttribute("aria-expanded", "true");
      disparadorAbierto = disparador;
      if (disparador.classList.contains("rv-menu-boton")) {
        panel.style.top = panel.style.left = panel.style.bottom = panel.style.maxHeight = "";
        return;
      }
      // Colgado del botón que lo abre, sin salirse de la pantalla por la derecha.
      const caja = disparador.getBoundingClientRect();
      const anchoPanel = panel.offsetWidth;
      const margen = 12;
      const izquierda = Math.max(margen, Math.min(caja.right - anchoPanel, window.innerWidth - anchoPanel - margen));
      panel.style.left = `${izquierda}px`;
      panel.style.top = `${caja.bottom + 8}px`;
      panel.style.bottom = "auto";
      panel.style.maxHeight = `${Math.max(200, window.innerHeight - caja.bottom - 8 - margen)}px`;
    }
    // En captura: la app y la landing tienen sus propios oyentes de clic, y algunos paran la
    // propagación; así el menú se entera siempre, y el clic que lo abre no arranca nada más.
    document.addEventListener("click", (evento) => {
      const disparador = evento.target && evento.target.closest ? evento.target.closest("[data-abre-menu-ravero]") : null;
      if (disparador) {
        evento.preventDefault();
        evento.stopPropagation();
        if (disparadorAbierto === disparador) cerrar();
        else abrirDesde(disparador);
        return;
      }
      if (!panel.hidden && !panel.contains(evento.target)) cerrar();
    }, true);
    document.addEventListener("keydown", (evento) => {
      if (evento.key !== "Escape" || panel.hidden) return;
      const disparador = disparadorAbierto;
      cerrar();
      if (disparador) disparador.focus();
    });

    document.body.appendChild(contenedor);
    ponerIdioma(panel);
  }

  /**
   * El desplegable de idioma, arriba del panel. Las páginas traducidas cargan idioma-ravero.js en su cabecera; en
   * las demás (guía, Composer, juegos) lo trae el menú y traduce solo el menú, para no dejar la página a trozos.
   */
  function ponerIdioma(panel) {
    const colocar = () => {
      if (!window.IdiomaRavero) return;
      const fila = document.createElement("div");
      fila.className = "rv-menu-idioma";
      fila.appendChild(window.IdiomaRavero.crearSelector());
      panel.prepend(fila);
    };
    if (window.IdiomaRavero) { colocar(); return; }
    const motorDeIdioma = document.createElement("script");
    motorDeIdioma.src = new URL("idioma-ravero.js", carpetaDelSitio).href + new URL(scriptPropio ? scriptPropio.src : location.href).search;
    motorDeIdioma.dataset.solo = "#rv-menu";
    motorDeIdioma.onload = colocar;
    document.head.appendChild(motorDeIdioma);
  }

  if (document.body) montarMenu();
  else document.addEventListener("DOMContentLoaded", montarMenu);
})();
