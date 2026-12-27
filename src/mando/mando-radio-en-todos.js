/**
 * LA RADIO, POR TODOS LOS MÓVILES (2026-12-25)
 * ============================================
 * El usuario: «cuando hay varios móviles, que la canción entera salga por todos o por uno, y se pueda elegir». Con la
 * radio los demás móviles eran solo mandos: sonaba el que la tenía puesta.
 *
 * QUÉ VIAJA: el sonido YA RENDERIZADO, no las notas. La radio prepara la música por trozos (render-ahead-probe.js) con
 * segundos de adelanto, y ese adelanto es justo lo que hace falta: a cada móvil se le manda el trozo entero y «empieza
 * en el segundo S de mi reloj de audio»; él lo programa a esa misma hora con su reloj. Un móvil no tiene que componer
 * ni sintetizar nada (por eso existe la radio: no puede en tiempo real), solo reproducir.
 *
 * POR DÓNDE: un canal de más en la conexión directa de cada móvil con este Ravero (sala-en-ravero.js, `conCanal`). El
 * relé de la nube y el hosting no sirven (16 KB por mensaje; un trozo pesa más de 1 MB): solo suenan los móviles que
 * van directos, es decir, los de la misma wifi.
 *
 * CÓMO SE ENTERA DE LOS TROZOS: mirando `RadioEstado.fuentes` cada 200 ms, sin tocar la radio. Cada fuente trae su
 * buffer, su inicio (`__inicioProgramado`), su final musical y su ganancia; los fundidos se deducen igual que los
 * calcula programarChunkRadio. Una fuente que desaparece antes de acabar (cambio de género: el colchón se recorta) se
 * retira también allí.
 *
 * EL RELOJ: cada 2 s sale la pareja «segundo de audio ↔ hora de este aparato a la que sale por el altavoz». El móvil
 * sabe cuánto va su hora respecto a la de aquí (eco por el mismo canal, 1-5 ms en la wifi) y con eso traduce.
 *
 * LO QUE NO VIAJA: lo que se toca encima con el mando, el técnico y los efectos del mando sobre la radio suenan solo
 * en este aparato (se hacen en vivo, sin adelanto). Los demás oyen la canción tal como se renderizó.
 *
 * Mensajes (texto JSON; el sonido, en tramas binarias: id uint32 · desplazamiento en octetos uint32 · PCM de 16 bits):
 *   → {t:'hola', v}                       al abrir el canal
 *   → {t:'reloj', audio, hora, parada}    la pareja de reloj; `parada`: la radio está en pausa o apagada
 *   → {t:'trozo', id, hz, canales, muestras, inicio, dur, gan, cola, entrada, solapa}   y detrás sus tramas
 *   → {t:'quita', id}                     ese trozo ya no va a sonar
 *   → {t:'pong', n, t1, t2}
 *   ← {t:'ping', n, t1}   ← {t:'quiero', si}   (el móvil ha activado, o apagado, su sonido)
 *
 * Namespace único: window.RadioEnTodos = { boton, modo, ponerModo, estado }. Sin la sala directa no hace nada.
 */
(function () {
  'use strict';

  const ETIQUETA_DEL_CANAL = 'radio';
  const VERSION_DEL_PROTOCOLO = 1;
  const CLAVE_DEL_MODO = 'ravero.radio.dondeSuena';
  const VISTAZO_MS = 200;
  const RELOJ_CADA_MS = 2000;
  const OCTETOS_POR_TRAMA = 32 * 1024;
  const CABECERA_DE_TRAMA = 8;
  const COLA_DEL_CANAL_LLENA = 1024 * 1024;   // por encima se espera: el canal avisa cuando baja
  const FUNDIDO_DE_ENTRADA_S = 0.015;         // el de programarChunkRadio (solo anti-clic)
  const SOLAPE_MINIMO_S = 0.3;                // por debajo no es una transición entre géneros

  let modo = leerModo();           // 'uno' (solo este aparato) | 'todos'
  let vigia = null;
  let pedidoALaSala = false;
  let contadorDeTrozos = 0;
  let ultimoRelojMs = 0;
  let estabaParada = null;
  const oyentes = new Map();       // clave del móvil → { canal, quiere, cola }
  const trozos = new Map();        // fuente de la radio → { id, cabecera, fuente, pcm, finConCola }
  const alCambiar = [];            // los botones pintados, para refrescarlos

  function leerModo() {
    try { return localStorage.getItem(CLAVE_DEL_MODO) === 'todos' ? 'todos' : 'uno'; } catch (_error) { return 'uno'; }
  }
  function horaDeAqui() { return performance.timeOrigin + performance.now(); }
  const salaDirecta = () => (window.SalaEnRavero && typeof window.SalaEnRavero.conCanal === 'function' ? window.SalaEnRavero : null);
  const radioSonando = () => {
    const radio = window.RadioEstado;
    return radio && radio.activo && radio.playbackCtx ? radio : null;
  };

  // --- El envío, con su cola: un trozo son ~40 tramas y el canal no debe atragantarse -------------------------------
  function bombear(oyente) {
    const canal = oyente.canal;
    try {
      while (oyente.cola.length && canal.readyState === 'open' && canal.bufferedAmount < COLA_DEL_CANAL_LLENA) canal.send(oyente.cola.shift());
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'mando-radio-en-todos.js · bombear');
      oyente.cola.length = 0;
    }
  }
  function mandar(oyente, mensaje) {
    oyente.cola.push(typeof mensaje === 'string' || mensaje instanceof ArrayBuffer ? mensaje : JSON.stringify(mensaje));
    bombear(oyente);
  }
  const losQueSuenan = () => [...oyentes.values()].filter((oyente) => oyente.quiere && oyente.canal.readyState === 'open');

  /** El buffer del trozo en PCM de 16 bits entrelazado: la mitad de octetos que en coma flotante, y sobra para un altavoz. */
  function pcmDelTrozo(trozo) {
    if (trozo.pcm) return trozo.pcm;
    const buffer = trozo.fuente.buffer;
    const canales = trozo.cabecera.canales;
    const muestras = buffer.length;
    const entrelazado = new Int16Array(muestras * canales);
    for (let canal = 0; canal < canales; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let muestra = 0, destino = canal; muestra < muestras; muestra += 1, destino += canales) {
        const valor = datos[muestra];
        entrelazado[destino] = valor >= 1 ? 32767 : valor <= -1 ? -32767 : Math.round(valor * 32767);
      }
    }
    trozo.pcm = entrelazado.buffer;
    return trozo.pcm;
  }
  function mandarTrozo(oyente, trozo) {
    const pcm = pcmDelTrozo(trozo);
    mandar(oyente, trozo.cabecera);
    for (let desplazamiento = 0; desplazamiento < pcm.byteLength; desplazamiento += OCTETOS_POR_TRAMA) {
      const octetos = Math.min(OCTETOS_POR_TRAMA, pcm.byteLength - desplazamiento);
      const trama = new ArrayBuffer(CABECERA_DE_TRAMA + octetos);
      const vista = new DataView(trama);
      vista.setUint32(0, trozo.id, true);
      vista.setUint32(4, desplazamiento, true);
      new Uint8Array(trama, CABECERA_DE_TRAMA).set(new Uint8Array(pcm, desplazamiento, octetos));
      oyente.cola.push(trama);
    }
    bombear(oyente);
  }

  // --- El reloj ------------------------------------------------------------------------------------------------------
  /** «El segundo `audio` del reproductor sale por el altavoz a la `hora` de este aparato». */
  function parejaDeReloj(radio) {
    const ctx = radio.playbackCtx;
    if (typeof ctx.getOutputTimestamp === 'function') {
      const marca = ctx.getOutputTimestamp();
      if (marca && marca.contextTime > 0 && marca.performanceTime > 0) return { audio: marca.contextTime, hora: performance.timeOrigin + marca.performanceTime };
    }
    const latencia = Number(ctx.outputLatency) || Number(ctx.baseLatency) || 0;
    return { audio: ctx.currentTime, hora: horaDeAqui() + latencia * 1000 };
  }
  function mensajeDeReloj() {
    const radio = radioSonando();
    if (!radio) return { t: 'reloj', parada: true };
    const parada = radio.playbackCtx.state !== 'running' || radio.pausadaPorUsuario === true;
    return Object.assign({ t: 'reloj', parada: parada }, parada ? null : parejaDeReloj(radio));
  }

  // --- Los trozos de la radio ----------------------------------------------------------------------------------------
  function apuntarTrozo(radio, fuente) {
    const buffer = fuente.buffer;
    const inicio = Number(fuente.__inicioProgramado);
    const finMusical = Number(fuente.__finMusical);
    if (!buffer || !Number.isFinite(inicio) || !(finMusical > inicio)) return null;
    const duracion = finMusical - inicio;
    // Los mismos fundidos que programarChunkRadio: cola de resonancia al final; entrada cortísima, o larga si este
    // trozo entra solapado con el anterior (transición entre géneros: empieza antes de que el otro acabe).
    const cola = Math.max(0.02, Math.min(Number(radio.tailSeg) || 0.35, duracion * 0.5));
    let finDelAnterior = -Infinity;
    for (const otro of trozos.values()) if (otro.cabecera.inicio < inicio) finDelAnterior = Math.max(finDelAnterior, otro.cabecera.inicio + otro.cabecera.dur);
    const solapa = finDelAnterior - inicio > SOLAPE_MINIMO_S ? finDelAnterior - inicio : 0;
    const trozo = {
      id: ++contadorDeTrozos,
      fuente: fuente,
      pcm: null,
      finConCola: finMusical + cola,
      cabecera: {
        t: 'trozo', id: contadorDeTrozos, hz: buffer.sampleRate, canales: Math.min(2, buffer.numberOfChannels), muestras: buffer.length,
        inicio: inicio, dur: duracion, gan: Number(fuente.__gainNorm) || 1, cola: cola, entrada: solapa > 0 ? solapa : FUNDIDO_DE_ENTRADA_S, solapa: solapa,
      },
    };
    trozos.set(fuente, trozo);
    return trozo;
  }

  function vistazo() {
    const radio = radioSonando();
    const suenan = losQueSuenan();
    const mensaje = mensajeDeReloj();
    const ahoraMs = performance.now();
    if (mensaje.parada !== estabaParada || ahoraMs - ultimoRelojMs >= RELOJ_CADA_MS) {
      estabaParada = mensaje.parada;
      ultimoRelojMs = ahoraMs;
      for (const oyente of suenan) mandar(oyente, mensaje);
    }
    const vivas = radio ? radio.fuentes || [] : [];
    // Las que ya no están: si no les había dado tiempo a acabar, es que la radio las ha retirado.
    for (const [fuente, trozo] of trozos) {
      if (vivas.indexOf(fuente) >= 0) continue;
      trozos.delete(fuente);
      const sinAcabar = !radio || radio.playbackCtx.currentTime < trozo.finConCola - 0.1;
      if (sinAcabar) for (const oyente of suenan) mandar(oyente, { t: 'quita', id: trozo.id });
    }
    const nuevas = vivas.filter((fuente) => !trozos.has(fuente)).sort((una, otra) => Number(una.__inicioProgramado) - Number(otra.__inicioProgramado));
    for (const fuente of nuevas) {
      const trozo = apuntarTrozo(radio, fuente);
      if (trozo) for (const oyente of suenan) mandarTrozo(oyente, trozo);
    }
    // Sin nadie sonando no se guarda el PCM de nada (hasta 9 MB de colchón).
    if (suenan.length === 0) for (const trozo of trozos.values()) trozo.pcm = null;
  }

  // --- Los móviles ---------------------------------------------------------------------------------------------------
  function alAbrirCanal(canal, claveDelMovil) {
    const anterior = oyentes.get(claveDelMovil);
    if (anterior && anterior.canal !== canal) { try { anterior.canal.close(); } catch (error) { window.RedDeFallos?.anotar(error, 'radio en todos: cerrar el canal anterior'); } }
    const oyente = { canal: canal, quiere: false, cola: [] };
    oyentes.set(claveDelMovil, oyente);
    canal.binaryType = 'arraybuffer';
    canal.bufferedAmountLowThreshold = COLA_DEL_CANAL_LLENA / 4;
    canal.onbufferedamountlow = () => bombear(oyente);
    canal.onclose = () => { if (oyentes.get(claveDelMovil) === oyente) oyentes.delete(claveDelMovil); avisarDelCambio(); };
    canal.onmessage = ({ data }) => {
      if (typeof data !== 'string') return;
      let mensaje = null;
      try { mensaje = JSON.parse(data); } catch (_error) { return; }
      if (!mensaje) return;
      // El eco va fuera de la cola: detrás de un trozo de 1 MB llegaría tarde y falsearía el reloj.
      if (mensaje.t === 'ping') { try { canal.send(JSON.stringify({ t: 'pong', n: mensaje.n, t1: mensaje.t1, t2: horaDeAqui() })); } catch (error) { window.RedDeFallos?.anotar(error, 'radio en todos: contestar al reloj'); } }
      else if (mensaje.t === 'quiero') {
        oyente.quiere = mensaje.si === true;
        oyente.cola.length = 0;
        if (oyente.quiere) {
          // Lo que ya está programado aquí, de lo más cercano a lo más lejano: lo primero que llega es lo que antes suena.
          mandar(oyente, mensajeDeReloj());
          for (const trozo of [...trozos.values()].sort((uno, otro) => uno.cabecera.inicio - otro.cabecera.inicio)) mandarTrozo(oyente, trozo);
        }
        avisarDelCambio();
      }
    };
    mandar(oyente, { t: 'hola', v: VERSION_DEL_PROTOCOLO });
    avisarDelCambio();
  }

  /** La sala directa se carga cuando hace falta (mando-directo.js): se la espera sin prisa. */
  function ponerAlDia() {
    const sala = salaDirecta();
    if (modo === 'todos') {
      if (sala && !pedidoALaSala) { pedidoALaSala = true; sala.conCanal(ETIQUETA_DEL_CANAL, alAbrirCanal); }
      if (!vigia) vigia = setInterval(() => { ponerAlDia(); if (pedidoALaSala) vistazo(); }, VISTAZO_MS);
    } else {
      if (sala && pedidoALaSala) sala.sinCanal(ETIQUETA_DEL_CANAL);
      pedidoALaSala = false;
      if (vigia) clearInterval(vigia);
      vigia = null;
      oyentes.clear();
      trozos.clear();
      estabaParada = null;
    }
  }

  function ponerModo(nuevo) {
    modo = nuevo === 'todos' ? 'todos' : 'uno';
    try { localStorage.setItem(CLAVE_DEL_MODO, modo); } catch (error) { window.RedDeFallos?.avisar(error, 'recordar dónde suena la radio'); }
    ponerAlDia();
    avisarDelCambio();
  }
  function estado() {
    return { modo: modo, hayDirecta: !!salaDirecta(), moviles: oyentes.size, suenan: losQueSuenan().length, trozos: trozos.size };
  }
  function avisarDelCambio() {
    for (const pintar of alCambiar) pintar();
  }

  // --- El control, en el panel de la radio ---------------------------------------------------------------------------
  function boton() {
    const caja = document.createElement('div');
    caja.style.cssText = 'margin-bottom:10px;padding:10px 12px;border-radius:12px;background:#0c2128;border:1px solid #1e4a44;color:#b9e0d4;font-size:14px';
    const titulo = document.createElement('div');
    titulo.textContent = '🔊 Con varios móviles, ¿dónde suena?';
    titulo.style.cssText = 'font-weight:600;margin-bottom:8px';
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:8px';
    fila.setAttribute('role', 'radiogroup');
    const opciones = [['uno', 'Solo aquí'], ['todos', 'En todos']].map(([clave, rotulo]) => {
      const opcion = document.createElement('button');
      opcion.type = 'button';
      opcion.textContent = rotulo;
      opcion.setAttribute('role', 'radio');
      opcion.style.cssText = 'flex:1 1 0;min-height:44px;border-radius:10px;border:1px solid #1e4a44;cursor:pointer;font-size:15px;font-weight:600';
      opcion.addEventListener('click', () => ponerModo(clave));
      fila.append(opcion);
      return { clave, opcion };
    });
    const nota = document.createElement('div');
    nota.style.cssText = 'margin-top:8px;font-size:13px;opacity:.8;line-height:1.35';
    const pintar = () => {
      for (const { clave, opcion } of opciones) {
        const elegida = clave === modo;
        opcion.setAttribute('aria-checked', elegida ? 'true' : 'false');
        opcion.style.background = elegida ? '#1e6a5c' : '#07131a';
        opcion.style.color = elegida ? '#fff' : '#b9e0d4';
      }
      const ahora = estado();
      if (modo === 'uno') nota.textContent = 'La canción suena solo en este aparato; los demás móviles son mandos.';
      else if (ahora.moviles === 0) nota.textContent = 'Aún no hay ningún móvil que pueda sonar. Tienen que estar en la misma wifi que este aparato.';
      else nota.textContent = (ahora.suenan === 1 ? 'Suena 1 móvil más' : 'Suenan ' + ahora.suenan + ' móviles más') + ' de ' + ahora.moviles
        + '. En cada uno: tocar 🔊 arriba en su mando. Lo que se toca encima suena solo aquí.';
    };
    alCambiar.push(pintar);
    pintar();
    caja.append(titulo, fila, nota);
    // No se ofrece lo que no funciona: hasta que la sala directa está cargada (y es una que sabe abrir el canal; la
    // de un mando publicado antes no) el control no se ve. Se carga al abrir el mando, así que se mira de vez en cuando.
    caja.hidden = !salaDirecta();
    if (caja.hidden) {
      const esperaALaSala = setInterval(() => {
        if (!salaDirecta()) return;
        clearInterval(esperaALaSala);
        caja.hidden = false;
        pintar();
      }, 2000);
    }
    return caja;
  }

  window.RadioEnTodos = { boton: boton, modo: () => modo, ponerModo: ponerModo, estado: estado };
  if (modo === 'todos') ponerAlDia();
})();
