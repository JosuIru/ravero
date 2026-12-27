/**
 * CÓMO CAE EL DROP — durante la subida, el oyente elige entre dos llegadas (2026-11-19)
 * ============================================================================
 * Tercera herramienta de cocreación para el club. Ya se puede decidir CUÁNDO (subida, drop, saltar de sección); faltaba
 * decidir CÓMO. La baraja del club (baraja-de-sorpresas.js) reparte a cada canción una manera de llegar al drop y la
 * elige ella. Aquí, mientras suena la subida, salen dos cartas y el oyente toca una: el drop cae como él ha dicho.
 *
 * LAS CARTAS. Las cuatro llegadas que la baraja ya sabe hacer y que se leen en vivo en el compás del drop:
 *   · de golpe      ningún silencio: el drop cae encima de la subida, sin avisar;
 *   · con silencio  el hueco de negra antes del drop;
 *   · con eco       el último pulso se va al delay y el eco tapa el hueco;
 *   · falso drop    entra un compás sin bombo ni bajo, y el segundo revienta.
 * No salen siempre las mismas dos: cada subida de cada canción enseña su pareja (sale de la canción y del compás en que
 * empieza la subida), y una de ellas nunca es la que la canción ya traía: elegirla cambia algo de verdad o confirma lo
 * que venía. Si no eliges, decide la baraja, como siempre.
 *
 * DÓNDE. Una barra pequeña al pie de la pantalla, solo mientras dura la subida; se va cuando cae el drop. Lo elegido
 * manda hasta que acaba la canción (BarajaDeSorpresas.elegirLlegada) y queda en el cuaderno de sesión (gesto `llegada`).
 *
 * EN EL MANDO TAMBIÉN: la tarjeta 🎻 La banda del móvil enseña las mismas dos cartas (mando-banda.js las cuenta con la
 * banda y recibe la elección); por eso cada cambio avisa con el evento `ravero:banda`.
 *
 * Inerte fuera del club y fuera de las subidas: una mirada cada medio segundo, solo con la música sonando.
 * Sin global propio: window.DirigirLaBanda.llegada = { elegir, aplicarGesto, estado }.
 */
(function () {
  'use strict';

  const banda = window.DirigirLaBanda;
  if (!banda) return;

  const CADA_CUANTO_SE_MIRA_MS = 500;
  const COMPASES_QUE_SE_MIRA_POR_DELANTE = 24;   // hasta dónde se busca el drop al que lleva esta subida
  const CARTAS = [
    { nombre: 'de-golpe', rotulo: '💥 de golpe', dicho: 'El drop caerá de golpe' },
    { nombre: 'hueco', rotulo: '🤫 con silencio', dicho: 'El drop caerá tras un silencio' },
    { nombre: 'eco', rotulo: '🌀 con eco', dicho: 'El drop caerá sobre un eco' },
    { nombre: 'falso-drop', rotulo: '🎭 falso drop', dicho: 'Primero un falso drop, y luego revienta' },
  ];

  const ESTILO = `
    #ccd-barra{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:8px;
      padding:8px 12px;border-radius:14px;background:rgba(18,20,26,.92);border:1px solid rgba(255,255,255,.16);color:#fff;font-size:13px;
      box-shadow:0 6px 22px rgba(0,0,0,.45);max-width:calc(100vw - 24px);flex-wrap:wrap;justify-content:center;}
    #ccd-barra[hidden]{display:none;}
    #ccd-barra button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);color:inherit;border-radius:10px;padding:7px 12px;font-size:13px;cursor:pointer;white-space:nowrap;}
    #ccd-barra button:hover{border-color:var(--sm-menta,#9affe4);}
    #ccd-barra button.ccd-elegida{border-color:var(--sm-menta,#9affe4);background:rgba(154,255,228,.16);}
  `;

  let barra = null;
  let pregunta = null;
  let botones = [];
  let subidaALaVista = null;      // clave de la subida que se está enseñando: `${canción}|${compás en que empieza}`
  let parejaALaVista = [];
  let elegidaEnEstaSubida = '';
  let vigilante = null;

  function estadoDelMotor() { return window.state || {}; }
  function baraja() { return window.BarajaDeSorpresas || null; }

  function compasQueSuena() {
    const compartidas = window.NotasCompartidas;
    const contexto = window.audioCtx;
    if (compartidas && typeof compartidas.compasDeTiempo === 'function' && contexto) {
      const compas = Number(compartidas.compasDeTiempo(contexto.currentTime));
      if (Number.isFinite(compas)) return Math.floor(compas);
    }
    return Math.floor((Number(estadoDelMotor().playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
  }
  function faseEn(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return String((fase && fase.key) || '').toLowerCase();
  }

  /** Si ahora suena una subida que lleva a un drop, dónde empezó; si no, null. */
  function subidaQueSuena() {
    const estado = estadoDelMotor();
    const repartidor = baraja();
    if (estado.playing !== true || !estado.autoComposerEnabled || !repartidor || typeof repartidor.cartaDeClub !== 'function' || !repartidor.cartaDeClub()) return null;
    const compas = compasQueSuena();
    if (faseEn(compas) !== 'build') return null;
    let empieza = compas;
    while (empieza > 0 && compas - empieza < COMPASES_QUE_SE_MIRA_POR_DELANTE && faseEn(empieza - 1) === 'build') empieza -= 1;
    for (let delante = 1; delante <= COMPASES_QUE_SE_MIRA_POR_DELANTE; delante += 1) {
      const fase = faseEn(compas + delante);
      if (fase === 'build') continue;
      return /^(drop|peak)$/.test(fase) ? { empieza, cancion: Number(estado.autoComposerSongCounter) || 0 } : null;
    }
    return null;
  }

  /** Las dos cartas de esta subida: una que la canción NO traía, y otra cualquiera distinta. */
  function parejaDe(subida) {
    const repartidor = baraja();
    const laDeLaCancion = String((repartidor.cartaDeClub() || {}).nombre || '');
    const semilla = Math.abs(Math.imul(subida.cancion * 31 + subida.empieza + 7, 2654435761) >>> 0);
    const distintas = CARTAS.filter((carta) => carta.nombre !== laDeLaCancion);
    const primera = distintas[semilla % distintas.length];
    const resto = CARTAS.filter((carta) => carta.nombre !== primera.nombre);
    const segunda = resto[(semilla >>> 7) % resto.length];
    return [primera, segunda];
  }

  function crearLaBarra() {
    if (barra || !document.body) return;
    const estilo = document.createElement('style');
    estilo.id = 'ccd-estilo';
    estilo.textContent = ESTILO;
    document.head.appendChild(estilo);
    barra = document.createElement('div');
    barra.id = 'ccd-barra';
    barra.hidden = true;
    barra.setAttribute('role', 'group');
    barra.setAttribute('aria-live', 'polite');
    pregunta = document.createElement('span');
    barra.appendChild(pregunta);
    botones = [0, 1].map(() => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.addEventListener('click', () => elegir(boton.dataset.llegada));
      barra.appendChild(boton);
      return boton;
    });
    document.body.appendChild(barra);
  }

  function pintar() {
    if (!barra) return;
    barra.hidden = parejaALaVista.length === 0;
    if (!parejaALaVista.length) return;
    pregunta.textContent = elegidaEnEstaSubida ? 'El drop cae' : '¿Cómo cae el drop?';
    parejaALaVista.forEach((carta, indice) => {
      botones[indice].textContent = carta.rotulo;
      botones[indice].dataset.llegada = carta.nombre;
      botones[indice].classList.toggle('ccd-elegida', carta.nombre === elegidaEnEstaSubida);
    });
  }

  function avisarDelCambio() {
    try { document.dispatchEvent(new CustomEvent('ravero:banda')); } catch (error) { window.RedDeFallos?.anotar?.(error, 'ComoCaeElDrop: aviso del cambio'); }
  }

  /** El oyente elige una llegada. `repitiendo`: lo repite el cuaderno de sesión. */
  function elegir(nombre, opciones = {}) {
    const carta = CARTAS.find((una) => una.nombre === String(nombre || ''));
    const repartidor = baraja();
    if (!carta || !repartidor || typeof repartidor.elegirLlegada !== 'function' || !repartidor.elegirLlegada(carta.nombre)) return '';
    elegidaEnEstaSubida = carta.nombre;
    if (!opciones.repitiendo) window.CuadernoDeSesion?.apuntar?.('llegada', { nombre: carta.nombre });
    try { window.showToast?.(carta.dicho, { severity: 'ok', key: 'como-cae-el-drop', autoCloseMs: 3000 }); } catch (error) { window.RedDeFallos?.anotar?.(error, 'ComoCaeElDrop: aviso'); }
    pintar();
    avisarDelCambio();
    return carta.dicho;   // lo que va a pasar, dicho para una persona (el mando se lo devuelve a quien eligió)
  }

  function aplicarGesto(valor) {
    if (valor && typeof valor === 'object') elegir(valor.nombre, { repitiendo: true });
  }

  function mirar() {
    try {
      const subida = subidaQueSuena();
      const clave = subida ? `${subida.cancion}|${subida.empieza}` : null;
      if (clave === subidaALaVista) return;
      subidaALaVista = clave;
      elegidaEnEstaSubida = '';
      parejaALaVista = subida ? parejaDe(subida) : [];
      if (subida) crearLaBarra();
      pintar();
      avisarDelCambio();
    } catch (error) { window.RedDeFallos?.avisar?.(error, 'ComoCaeElDrop: mirar'); }
  }

  function estado() {
    return { subida: subidaALaVista, cartas: parejaALaVista.map((carta) => ({ nombre: carta.nombre, rotulo: carta.rotulo })), pareja: parejaALaVista.map((carta) => carta.nombre), elegida: elegidaEnEstaSubida, laDeLaCancion: String((baraja()?.cartaDeClub?.() || {}).nombre || '') };
  }

  vigilante = setInterval(mirar, CADA_CUANTO_SE_MIRA_MS);
  banda.llegada = { elegir, aplicarGesto, estado, mirar, parar: () => { clearInterval(vigilante); vigilante = null; } };
})();
