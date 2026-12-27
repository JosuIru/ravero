/**
 * EMISIÓN 24/7 — lo que corre DENTRO de la página de Ravero (2026-11-04).
 * ================================================================================================
 * Cada función se manda a la página con `pagina.evaluate` / `evaluateOnNewDocument`, así que no puede
 * cerrar sobre nada de este archivo: todo lo que usa lo recibe por argumento o lo lee de `window`.
 *
 * LA TOMA DEL MÁSTER: lo que llega al altavoz es todo lo que se conecta a `audioCtx.destination` (el
 * máster y, si los hay, avisos o previas). Se intercepta `connect`/`disconnect` desde antes de que cargue
 * la app y cada nodo que va al destino se conecta TAMBIÉN a una entrada de la toma: la emisión es lo que
 * se oiría por los altavoces, sin tocar el grafo del motor. Un AudioWorklet junta bloques de 4.096
 * muestras intercaladas (float32 estéreo) y la página los manda por WebSocket al emisor.
 */
'use strict';

/** Antes de cargar la app: apuntar quién se conecta al destino. */
function interceptarElDestino() {
  const conectarOriginal = AudioNode.prototype.connect;
  const desconectarOriginal = AudioNode.prototype.disconnect;
  const toma = { conectados: new Set(), entrada: null, conectarOriginal, desconectarOriginal };
  window.__emisionToma = toma;
  AudioNode.prototype.connect = function conectarConToma(destino, ...resto) {
    const resultado = conectarOriginal.call(this, destino, ...resto);
    if (destino instanceof AudioDestinationNode) {
      toma.conectados.add(this);
      if (toma.entrada && toma.entrada.context === this.context) conectarOriginal.call(this, toma.entrada);
    }
    return resultado;
  };
  AudioNode.prototype.disconnect = function desconectarConToma(...argumentos) {
    const destino = argumentos[0];
    const sueltaElDestino = argumentos.length === 0 || destino instanceof AudioDestinationNode;
    if (sueltaElDestino && toma.conectados.has(this)) {
      toma.conectados.delete(this);
      // disconnect() sin argumentos ya suelta la toma; solo hace falta cuando se suelta el destino a secas.
      if (argumentos.length && toma.entrada) { try { desconectarOriginal.call(this, toma.entrada); } catch (_e) { /* no estaba */ } }
    }
    return desconectarOriginal.apply(this, argumentos);
  };
}

/** Con la app ya cargada y el AudioContext creado: montar el worklet y abrir el WebSocket hacia el emisor. */
async function montarLaToma(direccionDelSocket) {
  const toma = window.__emisionToma;
  const contexto = window.audioCtx;
  if (!toma || !contexto) throw new Error('sin toma o sin window.audioCtx');
  const codigoDelWorklet = `
    class TomaDeEmision extends AudioWorkletProcessor {
      constructor() { super(); this.bloque = new Float32Array(4096 * 2); this.lleno = 0; this.silencio = new Float32Array(128); }
      process(entradas) {
        const canales = entradas[0];
        // Sin nada sonando la entrada llega vacía: se manda silencio igual, o la emisión tendría huecos
        // (y ffmpeg, que cuenta el tiempo por muestras, se adelantaría al reloj).
        const izquierdo = (canales && canales[0]) || this.silencio;
        const derecho = (canales && canales[1]) || izquierdo;
        for (let muestra = 0; muestra < izquierdo.length; muestra += 1) {
          this.bloque[this.lleno++] = izquierdo[muestra];
          this.bloque[this.lleno++] = derecho[muestra];
          if (this.lleno === this.bloque.length) {
            this.port.postMessage(this.bloque, [this.bloque.buffer]);
            this.bloque = new Float32Array(4096 * 2);
            this.lleno = 0;
          }
        }
        return true;
      }
    }
    registerProcessor('toma-de-emision', TomaDeEmision);`;
  const urlDelWorklet = URL.createObjectURL(new Blob([codigoDelWorklet], { type: 'application/javascript' }));
  await contexto.audioWorklet.addModule(urlDelWorklet);
  // El worklet sale a una ganancia 0 hacia el destino solo para que el grafo lo procese (un nodo que no
  // llega al destino no se ejecuta).
  const entrada = contexto.createGain();
  const worklet = new AudioWorkletNode(contexto, 'toma-de-emision', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
  const sumidero = contexto.createGain();
  sumidero.gain.value = 0;
  toma.conectarOriginal.call(entrada, worklet);
  toma.conectarOriginal.call(worklet, sumidero);
  toma.conectarOriginal.call(sumidero, contexto.destination);
  toma.entrada = entrada;
  for (const nodo of toma.conectados) if (nodo.context === contexto) toma.conectarOriginal.call(nodo, entrada);

  const socket = new WebSocket(direccionDelSocket);
  socket.binaryType = 'arraybuffer';
  toma.bloquesEnviados = 0;
  toma.bloquesPerdidos = 0;
  worklet.port.onmessage = (evento) => {
    // Con el socket atascado se tira el bloque en vez de acumular memoria sin fin: el emisor lo verá como hueco.
    if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 8 * 1024 * 1024) { socket.send(evento.data.buffer); toma.bloquesEnviados += 1; }
    else toma.bloquesPerdidos += 1;
  };
  await new Promise((resolver, rechazar) => { socket.onopen = resolver; socket.onerror = () => rechazar(new Error('el WebSocket de la toma no abre')); });
  return { frecuencia: contexto.sampleRate, conectados: toma.conectados.size };
}

/** Los estilos que ofrece la app (el selector unificado del AutoDJ, como lee el mando), sin los modos. */
function leerCatalogo() {
  const selector = document.getElementById('autoDjGenreUnified');
  const lista = [];
  if (!selector) return lista;
  for (const opcion of selector.options) {
    const padre = opcion.parentElement;
    if (!opcion.value || !padre || padre.tagName !== 'OPTGROUP') continue;
    lista.push({ id: opcion.value, nombre: String(opcion.textContent || opcion.value).trim(), grupo: String(padre.label || '').trim() });
  }
  return lista;
}

/** Arrancar: ▶, AutoDJ, y la parrilla como lista barajada en bucle (la lista ya encadena cualquier género). */
function arrancarLaParrilla(generos) {
  document.getElementById('playBtn')?.click();
  window.setAutoComposerEnabled?.(true);
  const lista = window.GenrePlaylist;
  if (!lista || typeof lista.ponerSiguiente !== 'function') throw new Error('esta versión de la app no trae GenrePlaylist.ponerSiguiente');
  lista.clear();
  for (const genero of generos) lista.add(genero);
  lista.setOrder('shuffle');
  lista.setLoop(true);
  lista.setTransition('smooth');
  lista.activate();
  return window.state.autoComposerGenre;
}

/** Lo que suena ahora, para los rótulos y el recuento. */
function queSuena() {
  const estado = window.state || {};
  let cara = null;
  try { cara = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()?.name) || estado.autoComposerSongRecipe?.name || null; } catch (_e) { cara = null; }
  const actual = (estado.autoComposerPlaylist || []).find((entrada) => entrada.id === estado.autoComposerPlaylistCurrentId);
  return {
    genero: estado.autoComposerGenre || null,
    cara,
    bpm: Math.round(Number(estado.bpm) || 0),
    entrada: estado.autoComposerPlaylistCurrentId || null,
    // El de la entrada de la lista: tras el salto, el género que suena aún es el saliente hasta el empalme.
    generoDeLaEntrada: actual ? actual.genre : null,
    pedida: Boolean(actual && actual.pedida),
    sonando: Boolean(estado.playing),
    relojDeAudio: window.audioCtx ? window.audioCtx.currentTime : null,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    bloquesPerdidos: window.__emisionToma ? window.__emisionToma.bloquesPerdidos : null,
  };
}

function ponerSiguiente(genero) { return Boolean(window.GenrePlaylist?.ponerSiguiente(genero)); }
function saltarCancion() { return Boolean(window.GenrePlaylist?.skipToNext()); }

module.exports = { interceptarElDestino, montarLaToma, leerCatalogo, arrancarLaParrilla, queSuena, ponerSiguiente, saltarCancion };
