/**
 * CAJONES DE LA PORTADA: 🧭 TIMÓN y 🗂️ SESIONES (plan de sesiones, S2-S4, 2026-10-13).
 * ============================================================================
 * Ravero tiene que poder hacerlo todo SIN el mando (el mando lo hace mejor, no es imprescindible):
 *  - TIMÓN: los cinco ejes del carácter (timon.js) y las emociones de la sesión (los mismos chips que el
 *    panel del AutoDJ: un estado, `autoComposerSessionEmotions`).
 *  - SESIONES: esta sesión (guardar, enlace, archivo, QR), retomar la última, las preestablecidas y las
 *    mías. Todo lo hace el cuaderno (cuaderno-de-sesion.js); aquí solo se pinta y se llama.
 *
 * Se monta al abrir el cajón (simple-mode.js trae los huecos #smHuecoTimon y #smHuecoSesiones) y se
 * repinta con los avisos `ravero:sesion`, `ravero:timon` y `ravero:guion`.
 * Namespace único: window.CajonDeSesiones = { montarTimon, montarSesiones }.
 */
(function () {
  'use strict';

  const ROTULOS_DE_EJES = {
    oscuridad: ['luminoso', 'oscuro'],
    energia: ['tranquilo', 'a tope'],
    densidad: ['desnudo', 'lleno'],
    organico: ['máquina', 'orgánico'],
    sorpresa: ['de siempre', 'sorpréndeme'],
  };
  const EMOCIONES = [
    ['alegria', '😊 Alegría'], ['tristeza', '😢 Tristeza'], ['furia', '😡 Furia'], ['agresividad', '💢 Agresividad'],
    ['amor', '💗 Amor'], ['nostalgia', '🍂 Nostalgia'], ['asombro', '✨ Asombro'], ['serenidad', '🌊 Serenidad'], ['esperanza', '🌅 Esperanza'],
    ['ansiedad', '😰 Ansiedad'], ['epica', '🏔️ Épica'], ['osadia', '😤 Osadía'], ['misterio', '🌑 Misterio'], ['deseo', '🔥 Deseo'], ['euforia', '🙌 Euforia'],
  ];

  const tocadoHasta = new WeakMap();   // deslizador → hasta cuándo es del oyente (ms)

  const ESTILO = `
    .cs-fila{display:grid;grid-template-columns:5.5em 1fr 5.5em;align-items:center;gap:6px;margin:6px 0;font-size:12px;}
    .cs-fila span:first-child{text-align:right;opacity:.75}.cs-fila span:last-child{opacity:.75}
    .cs-fila input[type=range]{width:100%;}
    .cs-titulo{font-size:11px;letter-spacing:.08em;opacity:.7;margin:12px 0 6px;text-transform:uppercase;}
    .cs-chips{display:flex;flex-wrap:wrap;gap:5px;}
    .cs-chip{display:inline-flex;gap:4px;align-items:center;padding:3px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.18);font-size:12px;cursor:pointer;}
    .cs-chip:has(input:checked){border-color:var(--sm-menta,#9affe4);background:rgba(154,255,228,.12);}
    .cs-chip input{margin:0;}
    .cs-botones{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;}
    .cs-botones button,.cs-lista button{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);color:inherit;border-radius:8px;padding:5px 9px;font-size:12px;cursor:pointer;}
    .cs-botones button:hover,.cs-lista button:hover{border-color:var(--sm-menta,#9affe4);}
    .cs-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
    .cs-lista li{border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:7px 9px;}
    .cs-lista .cs-nombre{font-weight:600;font-size:13px;}
    .cs-lista .cs-desc{font-size:11.5px;opacity:.75;margin:2px 0 5px;}
    .cs-aviso{border:1px solid var(--sm-menta,#9affe4);border-radius:10px;padding:7px 9px;font-size:12px;margin:6px 0;}
    .cs-qr svg{width:180px;height:180px;background:#fff;padding:6px;border-radius:8px;}
    .cs-dato{font-size:11.5px;opacity:.75;}
  `;

  function asegurarEstilo() {
    if (document.getElementById('cs-estilo')) return;
    const estilo = document.createElement('style');
    estilo.id = 'cs-estilo';
    estilo.textContent = ESTILO;
    document.head.appendChild(estilo);
  }

  function crear(etiqueta, atributos = {}, hijos = []) {
    const elemento = document.createElement(etiqueta);
    for (const [clave, valor] of Object.entries(atributos)) {
      if (clave === 'texto') elemento.textContent = valor;
      else if (clave.startsWith('on')) elemento.addEventListener(clave.slice(2), valor);
      else elemento.setAttribute(clave, valor);
    }
    for (const hijo of hijos) if (hijo) elemento.appendChild(hijo);
    return elemento;
  }

  // ── TIMÓN ─────────────────────────────────────────────────────────────────
  function montarTimon(idDelHueco) {
    const hueco = document.getElementById(idDelHueco);
    if (!hueco || !window.Timon) return;
    asegurarEstilo();
    hueco.textContent = '';
    hueco.appendChild(crear('div', { class: 'cs-dato', texto: 'Inclina la música hacia donde quieras. Cada género sigue sonando a sí mismo, pero a tu manera.' }));
    for (const eje of window.Timon.EJES) {
      const [izquierda, derecha] = ROTULOS_DE_EJES[eje];
      const deslizador = crear('input', { type: 'range', min: '0', max: '100', 'data-eje': eje, 'aria-label': `${izquierda} – ${derecha}` });
      deslizador.value = String(Math.round(window.Timon.leer(eje) * 100));
      deslizador.addEventListener('input', () => { tocadoHasta.set(deslizador, Date.now() + 1000); window.Timon.mover(eje, Number(deslizador.value) / 100); });
      // Mientras el dedo o el ratón están encima, lo que llegue de fuera no lo mueve (en táctil un deslizador no
      // siempre recibe el foco, así que mirar el foco no bastaba).
      deslizador.addEventListener('pointerdown', () => tocadoHasta.set(deslizador, Infinity));
      const soltar = () => tocadoHasta.set(deslizador, Date.now() + 1000);
      deslizador.addEventListener('pointerup', soltar);
      deslizador.addEventListener('pointercancel', soltar);
      hueco.appendChild(crear('div', { class: 'cs-fila' }, [crear('span', { texto: izquierda }), deslizador, crear('span', { texto: derecha })]));
    }
    hueco.appendChild(crear('div', { class: 'cs-titulo', texto: 'Emociones de la sesión' }));
    const chips = crear('div', { class: 'cs-chips', role: 'group', 'aria-label': 'Emociones de la sesión' });
    const marcadas = (window.state && Array.isArray(window.state.autoComposerSessionEmotions)) ? window.state.autoComposerSessionEmotions : [];
    for (const [valor, rotulo] of EMOCIONES) {
      const casilla = crear('input', { type: 'checkbox', value: valor });
      casilla.checked = marcadas.includes(valor);
      casilla.addEventListener('change', () => {
        const elegidas = Array.from(chips.querySelectorAll('input:checked')).map((otra) => otra.value);
        if (window.state) window.state.autoComposerSessionEmotions = elegidas;
        // Los chips del panel del AutoDJ dicen lo mismo: un estado, dos vistas.
        document.querySelectorAll('#autoDjEmotionChips input[type=checkbox]').forEach((otra) => { otra.checked = elegidas.includes(otra.value); });
        window.CuadernoDeSesion?.apuntar?.('emociones', elegidas, { fundir: true });
      });
      chips.appendChild(crear('label', { class: 'cs-chip' }, [casilla, document.createTextNode(rotulo)]));
    }
    hueco.appendChild(chips);
    hueco.appendChild(crear('div', { class: 'cs-dato', texto: 'Sin ninguna marcada, la emoción la elige cada género (inclinada por el carácter). Se nota en la canción siguiente.' }));
  }

  // ── SESIONES ──────────────────────────────────────────────────────────────
  function hace(fechaIso) {
    const minutos = Math.round((Date.now() - Date.parse(fechaIso || 0)) / 60000);
    if (!Number.isFinite(minutos) || minutos < 0) return '';
    if (minutos < 60) return `hace ${minutos} min`;
    if (minutos < 48 * 60) return `hace ${Math.round(minutos / 60)} h`;
    return `hace ${Math.round(minutos / 1440)} días`;
  }

  async function copiarEnlace(sesion, boton) {
    const cuaderno = window.CuadernoDeSesion;
    const enlace = await cuaderno.enlaceConLaSesion(sesion);
    try { await navigator.clipboard.writeText(enlace); boton.textContent = 'enlace copiado ✓'; } catch (_e) { boton.textContent = 'no se pudo copiar'; }
    setTimeout(() => { boton.textContent = '🔗 Enlace'; }, 1800);
    return enlace;
  }

  async function pintarQR(sesion, destino) {
    destino.textContent = '';
    const enlace = await window.CuadernoDeSesion.enlaceConLaSesion(sesion);
    // El generador se carga al pedir el primer QR, no antes (como en mando-nube.js).
    if (typeof window.qrcode !== 'function') {
      await new Promise((listo) => {
        const guion = document.createElement('script');
        guion.src = 'vendor/qrcode-generator.js';
        guion.onload = listo; guion.onerror = listo;
        document.head.append(guion);
      });
    }
    if (typeof window.qrcode !== 'function') { destino.appendChild(crear('div', { class: 'cs-dato', texto: enlace })); return; }
    try {
      const codigo = window.qrcode(0, 'L');
      codigo.addData(enlace);
      codigo.make();
      destino.innerHTML = codigo.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
      destino.appendChild(crear('div', { class: 'cs-dato', texto: `${Math.round(enlace.length / 100) / 10} k caracteres: apúntalo con la cámara del móvil o del ordenador del sitio.` }));
    } catch (_e) {
      // Una sesión con muchos gestos no cabe en un QR: entonces, el archivo.
      destino.appendChild(crear('div', { class: 'cs-dato', texto: 'Esta sesión es demasiado larga para un QR: usa «⬇️ Archivo» o el enlace.' }));
    }
  }

  function filaDeSesion(sesion, { deFabrica = false } = {}) {
    const cuaderno = window.CuadernoDeSesion;
    const gestos = Array.isArray(sesion.gestos) ? sesion.gestos.length : 0;
    const qr = crear('div', { class: 'cs-qr' });
    const botones = crear('div', { class: 'cs-botones' }, [
      crear('button', { type: 'button', texto: deFabrica ? '▶ Pinchar' : '▶ Oír', title: 'Desde el principio, como sonó', onclick: () => cuaderno.abrir(sesion, 'repetir') }),
      !deFabrica && sesion.fin ? crear('button', { type: 'button', texto: '↩ Retomar', title: 'Donde la dejaste, y sigues tú', onclick: () => cuaderno.abrir(sesion, 'retomar') }) : null,
      crear('button', { type: 'button', texto: '🔗 Enlace', onclick: (evento) => copiarEnlace(sesion, evento.currentTarget) }),
      crear('button', { type: 'button', texto: '▦ QR', onclick: () => (qr.childNodes.length ? (qr.textContent = '') : pintarQR(sesion, qr)) }),
      !deFabrica ? crear('button', { type: 'button', texto: '⬇️ Archivo', onclick: () => cuaderno.exportarArchivo(sesion) }) : null,
      !deFabrica ? crear('button', { type: 'button', texto: '🗑', title: 'Borrar', onclick: () => { cuaderno.borrar(sesion.id); repintarSesiones(); } }) : null,
    ]);
    const descripcion = deFabrica ? sesion.descripcion
      : [sesion.inicio && sesion.inicio.genero, gestos ? `${gestos} gestos` : 'sin gestos', hace(sesion.guardada || sesion.creada)].filter(Boolean).join(' · ');
    return crear('li', {}, [crear('div', { class: 'cs-nombre', texto: sesion.nombre || 'Sin nombre' }), crear('div', { class: 'cs-desc', texto: descripcion || '' }), botones, qr]);
  }

  let huecoDeSesiones = null;
  function montarSesiones(idDelHueco) {
    huecoDeSesiones = idDelHueco;
    repintarSesiones();
  }

  function repintarSesiones() {
    const hueco = huecoDeSesiones && document.getElementById(huecoDeSesiones);
    const cuaderno = window.CuadernoDeSesion;
    if (!hueco || !cuaderno) return;
    asegurarEstilo();
    hueco.textContent = '';
    const actual = cuaderno.actual();
    const semilla = window.SemillaDeSesion && window.SemillaDeSesion.semilla();

    if (cuaderno.repitiendo()) {
      hueco.appendChild(crear('div', { class: 'cs-aviso', texto: `Sonando «${(actual && actual.nombre) || 'sesión'}» como fue. Toca cualquier cosa (un botón, el carácter, la energía) y tomas el mando: lo que hagas queda como tu versión.` }));
    }
    const guion = window.GuionDeSesion && window.GuionDeSesion.estado();
    if (guion && !guion.terminado) {
      hueco.appendChild(crear('div', { class: 'cs-dato', texto: `Guion: tramo ${guion.tramo + 1}/${guion.tramos}${guion.nombreDelTramo ? ` «${guion.nombreDelTramo}»` : ''} · minuto ${Math.round(guion.minuto)} de ${guion.total} · ${guion.generos.join(', ')}` }));
    }

    hueco.appendChild(crear('div', { class: 'cs-titulo', texto: 'Esta sesión' }));
    if (!actual || semilla === null) {
      hueco.appendChild(crear('div', { class: 'cs-dato', texto: 'Esta página no está apuntando la sesión (semilla apagada).' }));
    } else {
      const nombre = crear('input', { type: 'text', placeholder: 'Nombre (p. ej. «La de anoche»)', 'aria-label': 'Nombre de la sesión', style: 'width:100%;margin:4px 0;padding:5px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;' });
      nombre.value = actual.nombre || '';
      const qr = crear('div', { class: 'cs-qr' });
      hueco.appendChild(crear('div', { class: 'cs-dato', texto: `${actual.gestos.length} ${actual.gestos.length === 1 ? 'gesto apuntado' : 'gestos apuntados'} · semilla ${semilla}` }));
      hueco.appendChild(nombre);
      hueco.appendChild(crear('div', { class: 'cs-botones' }, [
        crear('button', { type: 'button', texto: '💾 Guardar', onclick: (evento) => { cuaderno.guardarComo(nombre.value); evento.currentTarget.textContent = 'guardada ✓'; repintarSesiones(); } }),
        crear('button', { type: 'button', texto: '🔗 Enlace', onclick: (evento) => copiarEnlace(actual, evento.currentTarget) }),
        crear('button', { type: 'button', texto: '▦ QR', onclick: () => (qr.childNodes.length ? (qr.textContent = '') : pintarQR(actual, qr)) }),
        crear('button', { type: 'button', texto: '⬇️ Archivo', onclick: () => cuaderno.exportarArchivo(actual) }),
      ]));
      hueco.appendChild(qr);
    }

    const ultima = cuaderno.ultima();
    if (ultima && ultima.fin && (!actual || ultima.id !== actual.id)) {
      hueco.appendChild(crear('div', { class: 'cs-titulo', texto: 'La última' }));
      hueco.appendChild(crear('div', { class: 'cs-botones' }, [
        crear('button', { type: 'button', texto: `↩ Retomar la última (${ultima.fin.genero}, ${hace(ultima.creada)})`, onclick: () => cuaderno.abrir(ultima, 'retomar') }),
      ]));
    }

    if (window.SesionesDeFabrica) {
      hueco.appendChild(crear('div', { class: 'cs-titulo', texto: 'Preestablecidas' }));
      hueco.appendChild(crear('ul', { class: 'cs-lista' }, window.SesionesDeFabrica.lista().map((sesion) => filaDeSesion(sesion, { deFabrica: true }))));
    }

    const mias = cuaderno.misSesiones();
    hueco.appendChild(crear('div', { class: 'cs-titulo', texto: `Mis sesiones${mias.length ? ` (${mias.length})` : ''}` }));
    if (mias.length) hueco.appendChild(crear('ul', { class: 'cs-lista' }, mias.map((sesion) => filaDeSesion(sesion))));
    else hueco.appendChild(crear('div', { class: 'cs-dato', texto: 'Aún ninguna. Dale a «💾 Guardar» cuando una sesión te guste.' }));

    const archivo = crear('input', { type: 'file', accept: '.ravero,.json,application/json', style: 'display:none' });
    archivo.addEventListener('change', async () => {
      const elegido = archivo.files && archivo.files[0];
      if (!elegido) return;
      try { await cuaderno.importarArchivo(elegido); repintarSesiones(); } catch (error) { window.RedDeFallos?.avisar(error, 'CajonDeSesiones: archivo'); }
    });
    hueco.appendChild(crear('div', { class: 'cs-botones' }, [crear('button', { type: 'button', texto: '📂 Abrir archivo .ravero', onclick: () => archivo.click() }), archivo]));
  }

  // Repintar con los avisos (sin repintar mientras el oyente escribe el nombre).
  let repintadoPendiente = null;
  function repintarPronto() {
    if (repintadoPendiente) return;
    repintadoPendiente = setTimeout(() => {
      repintadoPendiente = null;
      const escribiendo = document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text';
      if (!escribiendo) repintarSesiones();
    }, 400);
  }
  document.addEventListener('ravero:sesion', (evento) => { if (evento.detail && evento.detail.tipo !== 'gesto') repintarPronto(); });
  document.addEventListener('ravero:guion', repintarPronto);
  document.addEventListener('ravero:timon', (evento) => {
    document.querySelectorAll(`input[data-eje="${evento.detail && evento.detail.eje}"]`).forEach((deslizador) => {
      if ((tocadoHasta.get(deslizador) || 0) < Date.now()) deslizador.value = String(Math.round(evento.detail.valor * 100));
    });
  });

  window.CajonDeSesiones = { montarTimon, montarSesiones, repintarSesiones };
})();
