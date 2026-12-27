/**
 * GRABADOR DE PISTAS POR SEPARADO (2026-10-06)
 * ============================================
 * Otro ordenador (o varias pestañas de uno) abre el enlace «🎙 Grabador de pistas» del panel del
 * mando: …?seguir=…#t=<anfitrión>&m=graba&g=bateria. Recibe una COPIA de las notas de sus grupos
 * (mando-reparto.js: al máster no se le quita nada), las toca a su hora con el reloj común y graba
 * lo que suena aquí, SIN sacarlo por los altavoces. Una pestaña por grupo = un archivo por grupo:
 * batería, bajo, armonía y melodía, listos para mezclar en otro programa.
 *
 * ALINEADAS AL MISMO 1. El máster manda a todos los grabadores «empieza» (y luego «para») con la HORA
 * DE SALIDA del 1 de un compás. Aquí esa hora se pasa a tiempo de audio y un AudioWorklet empieza a
 * guardar en ESA muestra (no cuando llega el mensaje), así que todas las pistas arrancan juntas. Lo
 * guardado es WAV de 16 bits (lo que se mezcla después no debe llevar pérdidas): 11 MB por minuto, con
 * tope de MINUTOS_MAXIMOS por si se olvida.
 *
 * UNA PESTAÑA, UN ARCHIVO POR GRUPO (2026-10-22). Había que abrir una pestaña por grupo y activar el
 * sonido en cada una. Ahora, con varios grupos marcados al abrir, esta pestaña se queda el primero y
 * abre un Ravero OCULTO (iframe del mismo enlace con `&g=<grupo>&oculto=1`) por cada uno de los demás:
 * el mismo mecanismo de antes —cada grupo suena solo en su motor, con su reverb y su máster—, sin
 * repetir la faena. No se separan los grupos dentro de un solo motor porque el motor no tiene un bus
 * por grupo: la reverb y el máster son compartidos, y un archivo por grupo saldría sin ellos o con los
 * de todos. Cuesta lo mismo que las cuatro pestañas (cuatro motores), pero es un clic.
 *
 * Callado: directMonitorGain a 0 (como la reserva) y sin la ruta <audio> del segundo plano. Se graba
 * de masterOutputGain, lo que iría a los altavoces.
 *
 * Sin `&m=graba` no hace nada. Sin global nuevo: RaveroConjunto.grabador.
 */
(function () {
  'use strict';

  const conjunto = window.RaveroConjunto;
  if (!conjunto || conjunto.modo !== 'graba') return;

  const MINUTOS_MAXIMOS = 30;
  const esOculto = new URLSearchParams((location.hash || '').slice(1)).get('oculto') === '1';
  const ocultos = []; // { grupo, marco }: los Raveros ocultos que graban los otros grupos
  const enCola = []; // los grupos cuyo Ravero oculto aún no se ha abierto (van de uno en uno)
  window.BACKGROUND_PLAYBACK = false;

  // El procesador: guarda desde la muestra `desde` hasta `hasta` (tiempos de contexto), en trozos de un
  // segundo que manda al hilo principal (transferidos, sin copiar).
  const FUENTE_DEL_WORKLET = `
    class GrabadorDePista extends AudioWorkletProcessor {
      constructor() {
        super();
        this.desde = Infinity;
        this.hasta = Infinity;
        this.terminado = false;
        this.nuevoTrozo();
        this.port.onmessage = (evento) => {
          const dato = evento.data || {};
          if (dato.tipo === 'empieza') { this.desde = Math.round(dato.desde * sampleRate); this.hasta = Infinity; }
          if (dato.tipo === 'para') this.hasta = Math.round(dato.hasta * sampleRate);
          if (dato.tipo === 'fin') this.terminado = true;
        };
      }
      nuevoTrozo() {
        this.izquierda = new Int16Array(sampleRate);
        this.derecha = new Int16Array(sampleRate);
        this.lleno = 0;
      }
      soltarTrozo(ultimo) {
        if (this.lleno > 0 || ultimo) {
          const izquierda = this.izquierda.slice(0, this.lleno);
          const derecha = this.derecha.slice(0, this.lleno);
          this.port.postMessage({ tipo: 'trozo', izquierda, derecha, ultimo: !!ultimo, frecuencia: sampleRate }, [izquierda.buffer, derecha.buffer]);
        }
        this.nuevoTrozo();
      }
      process(entradas) {
        if (this.terminado) return false;
        const entrada = entradas[0] || [];
        const canalIzquierdo = entrada[0];
        const primera = currentFrame;
        const cuantas = canalIzquierdo ? canalIzquierdo.length : 128;
        if (primera + cuantas <= this.desde) return true;
        for (let i = 0; i < cuantas; i += 1) {
          const muestra = primera + i;
          if (muestra < this.desde) continue;
          if (muestra >= this.hasta) {
            this.soltarTrozo(true);
            this.desde = Infinity;
            this.hasta = Infinity;
            return true;
          }
          const izquierda = canalIzquierdo ? canalIzquierdo[i] : 0;
          const derecha = entrada[1] ? entrada[1][i] : izquierda;
          this.izquierda[this.lleno] = Math.max(-32768, Math.min(32767, Math.round(izquierda * 32767)));
          this.derecha[this.lleno] = Math.max(-32768, Math.min(32767, Math.round(derecha * 32767)));
          this.lleno += 1;
          if (this.lleno === this.izquierda.length) this.soltarTrozo(false);
        }
        return true;
      }
    }
    registerProcessor('grabador-de-pista', GrabadorDePista);
  `;

  let nodo = null;
  let montando = null;
  let trozos = [];
  let frecuencia = 48000;
  let estado = 'esperando'; // esperando · armado (empieza en un 1 que aún no ha llegado) · grabando · guardado
  let empiezaEn = null;
  let ultimo = null; // { nombre, bytes, segundos, url }
  let avisoDeTope = null;

  function callar() {
    const ganancia = window.directMonitorGain;
    const ctx = window.audioCtx;
    if (window.BackgroundPlayback?.isActive?.()) window.BackgroundPlayback.disable();
    if (!ganancia || !ctx || ganancia.gain.value < 0.001) return;
    ganancia.gain.cancelScheduledValues(ctx.currentTime);
    ganancia.gain.setValueAtTime(0, ctx.currentTime);
  }

  function montar() {
    if (nodo) return Promise.resolve(nodo);
    if (montando) return montando;
    const ctx = window.audioCtx;
    const salida = window.masterOutputGain;
    if (!ctx || !ctx.audioWorklet || !salida) return Promise.resolve(null);
    const url = URL.createObjectURL(new Blob([FUENTE_DEL_WORKLET], { type: 'application/javascript' }));
    montando = ctx.audioWorklet.addModule(url)
      .then(() => {
        nodo = new AudioWorkletNode(ctx, 'grabador-de-pista', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
        nodo.port.onmessage = (evento) => alTrozo(evento.data);
        salida.connect(nodo);
        return nodo;
      })
      .catch((e) => {
        window.RedDeFallos?.avisar(e, 'montar el grabador de pistas');
        return null;
      })
      .finally(() => {
        URL.revokeObjectURL(url);
        montando = null;
      });
    return montando;
  }

  function alTrozo(dato) {
    if (!dato || dato.tipo !== 'trozo') return;
    frecuencia = dato.frecuencia || frecuencia;
    if (estado === 'armado') estado = 'grabando';
    trozos.push([dato.izquierda, dato.derecha]);
    const segundos = trozos.reduce((suma, [izquierda]) => suma + izquierda.length, 0) / frecuencia;
    if (segundos >= MINUTOS_MAXIMOS * 60 && !dato.ultimo) {
      avisoDeTope = 'llegó al tope de ' + MINUTOS_MAXIMOS + ' minutos';
      parar(null);
    }
    if (dato.ultimo) guardar();
  }

  /** Un WAV de 16 bits estéreo con todos los trozos. */
  function wav() {
    const muestras = trozos.reduce((suma, [izquierda]) => suma + izquierda.length, 0);
    const bytesDeDatos = muestras * 4;
    const archivo = new DataView(new ArrayBuffer(44 + bytesDeDatos));
    const texto = (posicion, cadena) => {
      for (let i = 0; i < cadena.length; i += 1) archivo.setUint8(posicion + i, cadena.charCodeAt(i));
    };
    texto(0, 'RIFF');
    archivo.setUint32(4, 36 + bytesDeDatos, true);
    texto(8, 'WAVE');
    texto(12, 'fmt ');
    archivo.setUint32(16, 16, true);
    archivo.setUint16(20, 1, true); // PCM
    archivo.setUint16(22, 2, true); // estéreo
    archivo.setUint32(24, frecuencia, true);
    archivo.setUint32(28, frecuencia * 4, true);
    archivo.setUint16(32, 4, true);
    archivo.setUint16(34, 16, true);
    texto(36, 'data');
    archivo.setUint32(40, bytesDeDatos, true);
    let posicion = 44;
    let pico = 0;
    for (const [izquierda, derecha] of trozos) {
      for (let i = 0; i < izquierda.length; i += 1) {
        archivo.setInt16(posicion, izquierda[i], true);
        archivo.setInt16(posicion + 2, derecha[i], true);
        pico = Math.max(pico, Math.abs(izquierda[i]), Math.abs(derecha[i]));
        posicion += 4;
      }
    }
    return { blob: new Blob([archivo.buffer], { type: 'audio/wav' }), muestras, pico: pico / 32768 };
  }

  function guardar() {
    const { blob, muestras, pico } = wav();
    trozos = [];
    estado = 'guardado';
    const hora = new Date();
    const dosCifras = (numero) => String(numero).padStart(2, '0');
    const nombre = 'ravero-pista-' + conjunto.grupos().join('+') + '-' + dosCifras(hora.getHours()) + dosCifras(hora.getMinutes()) + '.wav';
    if (ultimo && ultimo.url) URL.revokeObjectURL(ultimo.url);
    ultimo = { nombre, bytes: blob.size, muestras, pico, segundos: muestras / frecuencia, url: URL.createObjectURL(blob) };
    const enlace = document.createElement('a');
    enlace.href = ultimo.url;
    enlace.download = nombre;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
  }

  /** Empezar en la muestra que SALE a la hora del máster (`hora` en su reloj común). */
  async function empezar(hora) {
    const ctx = window.audioCtx;
    const desde = Number.isFinite(Number(hora)) ? conjunto.tiempoDeAudio(Number(hora)) : null;
    if (!ctx || desde === null) return;
    const listo = await montar();
    if (!listo) return;
    trozos = [];
    avisoDeTope = null;
    estado = 'armado';
    empiezaEn = Math.max(desde, ctx.currentTime);
    nodo.port.postMessage({ tipo: 'empieza', desde: empiezaEn });
  }

  function parar(hora) {
    const ctx = window.audioCtx;
    if (!nodo || !ctx || (estado !== 'grabando' && estado !== 'armado')) return;
    const hasta = Number.isFinite(Number(hora)) ? conjunto.tiempoDeAudio(Number(hora)) : null;
    nodo.port.postMessage({ tipo: 'para', hasta: Math.max(ctx.currentTime, hasta === null ? ctx.currentTime : hasta) });
  }

  /** Despierta el audio de un Ravero oculto (con esta pestaña ya activada, el navegador lo deja). */
  function activarOculto(marco) {
    try {
      marco.contentWindow?.RaveroConjunto?.activarSonido?.();
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'activar el sonido de un grabador oculto');
    }
  }

  /**
   * Varios grupos marcados: este se queda el primero y cada uno de los demás va a un Ravero oculto.
   * DE UNO EN UNO (medido el 10-22): tres a la vez se pisaban la carga (1.380 guiones cada uno) y dos de
   * tres se quedaban sin la mitad de sus guiones, sin error visible. Uno no empieza hasta que el anterior
   * ha cargado; si un oculto acaba sin RaveroConjunto, se recarga (dos veces como mucho).
   */
  function repartirLosGrupos() {
    const grupos = conjunto.grupos();
    if (esOculto || grupos.length < 2) return;
    conjunto.fijarGrupos(grupos.slice(0, 1));
    // El clic de «Activar el sonido» de aquí despierta también a los ocultos ya cargados; los que
    // cargan después se despiertan solos al acabar (activarSiYaSuena).
    conjunto.alActivarSonido(() => {
      for (const { marco } of ocultos) activarOculto(marco);
    });
    enCola.push(...grupos.slice(1));
    const siguiente = () => {
      const grupo = enCola.shift();
      if (!grupo) return;
      const fragmento = new URLSearchParams((location.hash || '').slice(1));
      fragmento.set('g', grupo);
      fragmento.set('oculto', '1');
      fragmento.delete('de');
      const marco = document.createElement('iframe');
      marco.allow = 'autoplay';
      marco.title = 'Grabador de ' + grupo;
      marco.setAttribute('aria-hidden', 'true');
      marco.style.cssText = 'position:fixed;left:-10px;top:-10px;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
      let recargas = 0;
      marco.addEventListener('load', () => {
        // El seguidor se monta al cargar; un instante para que exista.
        setTimeout(() => {
          if (!marco.contentWindow?.RaveroConjunto && recargas < 2) {
            recargas += 1;
            marco.contentWindow?.location.reload();
            return;
          }
          if (window.audioCtx && window.audioCtx.state === 'running') activarOculto(marco);
          siguiente();
        }, 500);
      });
      marco.src = location.origin + location.pathname + location.search + '#' + fragmento.toString();
      document.body.append(marco);
      ocultos.push({ grupo, marco });
    };
    siguiente();
  }

  /** Cómo va cada Ravero oculto, para la línea del panel. */
  function estadoDeLosOcultos() {
    if (!ocultos.length && !enCola.length) return '';
    const partes = ocultos.map(({ grupo, marco }) => {
      const suyo = marco.contentWindow?.RaveroConjunto;
      const ctx = marco.contentWindow?.audioCtx;
      if (!suyo) return grupo + ' cargando';
      if (!ctx || ctx.state !== 'running') return grupo + ' sin sonido';
      const estadoSuyo = suyo.grabador?.estado?.();
      return grupo + (estadoSuyo === 'grabando' ? ' ⏺' : estadoSuyo === 'guardado' ? ' 💾' : ' ✓');
    });
    const sinSonido = !(window.audioCtx && window.audioCtx.state === 'running') && partes.some((parte) => /sin sonido$/.test(parte));
    for (const grupo of enCola) partes.push(grupo + ' en cola');
    return ' · también: ' + partes.join(', ') + (sinSonido ? ' (pulsa «Activar el sonido»)' : '');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', repartirLosGrupos, { once: true });
  else repartirLosGrupos();

  conjunto.alMensaje((dato) => {
    if (!dato || dato.tipo !== 'graba') return;
    if (dato.accion === 'empieza') empezar(dato.hora);
    else if (dato.accion === 'para') parar(dato.hora);
  });
  setInterval(callar, 250);

  conjunto.grabador = {
    estado: () => estado,
    empiezaEn: () => empiezaEn,
    ultimo: () => (ultimo ? { nombre: ultimo.nombre, bytes: ultimo.bytes, muestras: ultimo.muestras, pico: ultimo.pico, segundos: ultimo.segundos } : null),
    segundos: () => trozos.reduce((suma, [izquierda]) => suma + izquierda.length, 0) / frecuencia,
  };
  conjunto.estadoDelGrabador = () => estadoDeAqui() + estadoDeLosOcultos();
  function estadoDeAqui() {
    if (estado === 'grabando') {
      const segundos = Math.floor(conjunto.grabador.segundos());
      return '⏺ Grabando ' + conjunto.grupos().join(', ') + ' · ' + Math.floor(segundos / 60) + ':' + String(segundos % 60).padStart(2, '0');
    }
    if (estado === 'armado') return '⏺ Empieza en el próximo 1…';
    if (estado === 'guardado' && ultimo) return '💾 Guardada: ' + ultimo.nombre + ' (' + Math.round(ultimo.segundos) + ' s)' + (avisoDeTope ? ' — ' + avisoDeTope : '');
    return '🎙 ' + conjunto.grupos().join(', ') + ': esperando a que el máster pulse «⏺ Grabar las pistas»';
  }
})();
