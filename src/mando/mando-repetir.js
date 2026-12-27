/**
 * MANDO MÓVIL — REPETIR AL MANTENER (2026-09-29)
 * ================================================
 * El «beat repeat» de los DJ: con el dedo en el botón, el último pulso de la canción se repite
 * en bucle, cada vez más corto (1/4 → 1/8 → 1/16, cada REPETICIONES_POR_ESCALON), y al soltar
 * vuelve la canción. Todo cae en la rejilla del motor (semicorcheas).
 *
 * CÓMO, sin recablear nada (el mismo patrón que el plato, mando-plato.js):
 *   · un AudioWorklet GRABA continuamente lo que sale de los buses de música y batería, justo
 *     antes del máster (tras el limitador de música y la presencia de batería): lo que se repite
 *     suena al mismo nivel que la canción, y entra en masterBus como ella;
 *   · al empezar, la grabación se CONGELA y los dos buses se callan: un ConstantSource del mando
 *     SUMA −(su valor) sobre musicDuckGainNode.gain y sobre la preganancia de batería. Como el
 *     motor reescribe esa preganancia cada poco, el bucle la sigue fotograma a fotograma;
 *   · el worklet repite el último trozo de la grabación congelada con un fundido de 2 ms en cada
 *     vuelta (sin clics).
 * Solo se monta con el primer `repetir` del móvil (§0); al perder el mando, se desmonta.
 */
(function () {
  'use strict';

  const SEGUNDOS_GRABADOS = 4;
  const REPETICIONES_POR_ESCALON = 2;      // cada 2 vueltas, el trozo se acorta a la mitad
  const PASOS_INICIALES = 4;               // un pulso (4 semicorcheas)
  const PASOS_MINIMOS = 1;                 // una semicorchea
  const REPETICION_MAXIMA_S = 16;          // mantenido más, se suelta solo
  const RAMPA_DEL_SILENCIO_S = 0.003;
  // ⏪ AL REVÉS y ❄️ CONGELAR (16-11): el mismo gesto, con otro `modo`. Al revés suena hacia atrás el último compás
  // (como mucho lo que cabe en la grabación); congelar deja flotando los últimos 0,3 s como una nube de granos que
  // también se manda a la reverb, y al soltar se apaga en COLA_CONGELAR_S mientras vuelve la canción.
  const MODOS = ['repetir', 'reves', 'congelar'];
  const PASOS_DEL_COMPAS_AL_REVES = 16;
  const COLA_CONGELAR_S = 1.2;
  const NUBE_A_LA_REVERB = 0.6;

  const FUENTE_DEL_WORKLET = `
    const SEGUNDOS_GRABADOS = ${SEGUNDOS_GRABADOS};
    const FUNDIDO_S = 0.002;
    // ❄️ CONGELAR: granos de GRANO_S tomados al azar de los últimos VENTANA_S, VOCES a la vez con ventana de Hann.
    const GRANO_S = 0.11;
    const VOCES = 4;
    const VENTANA_S = 0.3;
    const ENTRADA_CONGELAR_S = 0.06;
    const COLA_CONGELAR_S = ${COLA_CONGELAR_S};
    class NgRepetir extends AudioWorkletProcessor {
      constructor() {
        super();
        this.anillo = [new Float32Array(Math.round(SEGUNDOS_GRABADOS * sampleRate)), new Float32Array(Math.round(SEGUNDOS_GRABADOS * sampleRate))];
        this.escritas = 0;
        this.eventos = [];     // { tipo: 'empieza' | 'trozo' | 'suelta', t, segundos, modo }
        this.congeladaEn = -1; // índice de la última muestra grabada antes de repetir, o −1
        this.modo = 'repetir'; // 'repetir' | 'reves' | 'congelar'
        this.trozo = 0;        // muestras del trozo que se repite
        this.desde = 0;        // índice (en la grabación) donde empieza el trozo
        this.fase = 0;         // muestras dentro del trozo
        this.granos = [];      // congelar: { inicio, fase } por voz
        this.nube = null;      // congelar: { punto, nivel, paso } — sigue sonando un poco tras soltar
        this.semilla = 1;
        this.port.onmessage = (evento) => {
          if (evento.data && evento.data.tipo === 'fin') { this.terminado = true; return; }
          this.eventos.push(evento.data);
          this.eventos.sort((a, b) => a.t - b.t);
        };
      }
      azar() {
        this.semilla = (this.semilla * 1664525 + 1013904223) >>> 0;
        return this.semilla / 4294967296;
      }
      atender(t) {
        while (this.eventos.length && this.eventos[0].t <= t) {
          const evento = this.eventos.shift();
          if (evento.tipo === 'suelta') {
            if (this.congeladaEn >= 0 && this.modo === 'congelar' && this.nube) this.nube.paso = -this.nube.nivel / Math.max(1, COLA_CONGELAR_S * sampleRate);
            this.congeladaEn = -1;
            continue;
          }
          if (evento.tipo === 'empieza') {
            this.congeladaEn = this.escritas - 1;
            this.fase = 0;
            this.modo = evento.modo === 'reves' || evento.modo === 'congelar' ? evento.modo : 'repetir';
            if (this.modo === 'congelar') {
              const grano = Math.round(GRANO_S * sampleRate);
              this.granos = [];
              for (let voz = 0; voz < VOCES; voz += 1) this.granos.push({ inicio: this.puntoDeGrano(this.congeladaEn), fase: Math.round((voz * grano) / VOCES) });
              this.nube = { punto: this.congeladaEn, nivel: 0, paso: 1 / Math.max(1, ENTRADA_CONGELAR_S * sampleRate) };
            }
          }
          if (this.congeladaEn < 0) continue;
          // El trozo nuevo es lo ÚLTIMO grabado antes de congelar: el pulso (o el compás, al revés) que acababa de sonar.
          this.trozo = Math.max(16, Math.min(this.anillo[0].length - 1, Math.round(evento.segundos * sampleRate)));
          this.desde = this.congeladaEn + 1 - this.trozo;
          this.fase = 0;
        }
      }
      puntoDeGrano(punto) {
        const grano = Math.round(GRANO_S * sampleRate);
        return punto - grano - Math.floor(this.azar() * Math.max(1, VENTANA_S * sampleRate - grano));
      }
      /** Una muestra de la nube: VOCES granos solapados, cada uno con su Hann; al acabar, otro de otro sitio. */
      nubeEn(canal) {
        const largo = this.anillo[0].length;
        const grano = Math.round(GRANO_S * sampleRate);
        let suma = 0;
        for (const voz of this.granos) {
          const indice = (((voz.inicio + voz.fase) % largo) + largo) % largo;
          suma += this.anillo[canal][indice] * (0.5 - 0.5 * Math.cos((2 * Math.PI * voz.fase) / grano));
        }
        return (suma * 2) / VOCES;   // cuatro Hann a un cuarto de grano suman 2
      }
      avanzarGranos() {
        const grano = Math.round(GRANO_S * sampleRate);
        for (const voz of this.granos) {
          voz.fase += 1;
          if (voz.fase >= grano) { voz.fase = 0; voz.inicio = this.puntoDeGrano(this.nube.punto); }
        }
      }
      process(entradas, salidas) {
        if (this.terminado) return false; // desmontado: sin esto el procesador (y su anillo) vive para siempre
        const entrada = entradas[0] || [];
        const salida = salidas[0];
        const aLaSala = salidas[1];   // lo congelado también va a la reverb: nube, no bucle
        const largo = this.anillo[0].length;
        const fundido = Math.max(1, Math.round(FUNDIDO_S * sampleRate));
        for (let i = 0; i < salida[0].length; i += 1) {
          const t = currentTime + i / sampleRate;
          this.atender(t);
          let izquierda = 0;
          let derecha = 0;
          if (this.nube && (this.congeladaEn >= 0 || this.nube.paso < 0)) {
            this.nube.nivel = Math.max(0, Math.min(1, this.nube.nivel + this.nube.paso));
            izquierda = this.nubeEn(0) * this.nube.nivel;
            derecha = this.nubeEn(1) * this.nube.nivel;
            this.avanzarGranos();
            if (this.nube.paso < 0 && this.nube.nivel <= 0) this.nube = null;
          }
          if (this.congeladaEn < 0) {
            const hueco = this.escritas % largo;
            this.anillo[0][hueco] = entrada[0] ? entrada[0][i] : 0;
            this.anillo[1][hueco] = entrada[1] ? entrada[1][i] : (entrada[0] ? entrada[0][i] : 0);
            this.escritas += 1;
          } else if (this.modo !== 'congelar') {
            // Repetir avanza por el trozo; al revés lo recorre hacia atrás desde lo último que sonó.
            const indice = this.modo === 'reves'
              ? (((this.congeladaEn - this.fase) % largo) + largo) % largo
              : (((this.desde + this.fase) % largo) + largo) % largo;
            const envolvente = Math.min(1, this.fase / fundido, (this.trozo - this.fase) / fundido);
            izquierda = this.anillo[0][indice] * envolvente;
            derecha = this.anillo[1][indice] * envolvente;
            this.fase = (this.fase + 1) % this.trozo;
          }
          salida[0][i] = izquierda;
          if (salida[1]) salida[1][i] = derecha;
          if (aLaSala) {
            const deLaNube = this.modo === 'congelar' && this.nube ? 1 : 0;
            aLaSala[0][i] = izquierda * deLaNube;
            if (aLaSala[1]) aLaSala[1][i] = derecha * deLaNube;
          }
        }
        return true;
      }
    }
    registerProcessor('ng-repetir', NgRepetir);
  `;

  let montaje = null;   // { ctx, nodo, silencios: [parámetros que se callan], listo }
  let repeticion = null; // { desde, paso, pasos, siguienteCambio, hasta, dueño }
  let bucle = 0;

  function mando() {
    return window.MandoMovil;
  }

  function ahoraEnAudio() {
    return montaje ? Number(montaje.ctx.currentTime) || 0 : 0;
  }

  function duracionDelPaso() {
    const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0;
    return Number.isFinite(paso) && paso > 0 ? paso : 0.125;
  }

  /** La siguiente semicorchea de la rejilla del motor en o después de `desde`, o null. */
  function siguienteSemicorchea(desde) {
    const st = (typeof state !== 'undefined') ? state : null;
    if (!st || st.playing === false || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const paso = duracionDelPaso();
    const ancla = Number(st.nextNoteTime);
    return ancla + Math.ceil((desde - ancla) / paso - 1e-9) * paso;
  }

  /** Los dos parámetros que se callan al repetir: el duck de la música y la preganancia de batería. */
  function parametrosQueCallar() {
    const params = [];
    if (window.musicDuckGainNode && window.musicDuckGainNode.gain) params.push(window.musicDuckGainNode.gain);
    if (typeof drumsBusPreGainNode !== 'undefined' && drumsBusPreGainNode && drumsBusPreGainNode.gain) params.push(drumsBusPreGainNode.gain);
    return params;
  }

  // La carga (una vez por contexto) vive en el puente: mando-puente.js, cargarModuloDeWorklet.
  function cargarModulo(ctx) {
    return window.MandoMovil.cargarModuloDeWorklet(ctx, FUENTE_DEL_WORKLET);
  }

  function montar(ctx) {
    if (montaje && montaje.ctx === ctx) return;
    desmontar();
    if (!ctx.audioWorklet || typeof AudioWorkletNode !== 'function') return;
    const esteMontaje = { ctx, nodo: null, silencios: [], listo: false };
    montaje = esteMontaje;
    cargarModulo(ctx)
      .then(() => {
        if (montaje !== esteMontaje) return;
        const nodo = new AudioWorkletNode(ctx, 'ng-repetir', { numberOfInputs: 1, numberOfOutputs: 2, outputChannelCount: [2, 2] });
        const tomas = [typeof musicBusLimiterNode !== 'undefined' ? musicBusLimiterNode : null, window.drumsBusPresenceNode];
        for (const toma of tomas) if (toma && typeof toma.connect === 'function') toma.connect(nodo);
        nodo.connect(window.masterBus, 0);
        // La segunda salida (solo lo congelado) entra en la reverb del motor: el «freeze» de una mesa, una nube y no un bucle.
        const aLaReverb = ctx.createGain();
        aLaReverb.gain.value = NUBE_A_LA_REVERB;
        nodo.connect(aLaReverb, 1);
        if (typeof fxReverbInput !== 'undefined' && fxReverbInput) aLaReverb.connect(fxReverbInput);
        esteMontaje.aLaReverb = aLaReverb;
        // Los parámetros que se callan; quién resta y cuánto lo lleva el puente (aparte).
        const silencios = parametrosQueCallar().filter((param) => mando().aparte.preparar(ctx, param));
        Object.assign(esteMontaje, { nodo, silencios, tomas, listo: true });
      })
      .catch((e) => {
        window.RedDeFallos?.avisar(e, 'montar el repetir del mando');
        if (montaje === esteMontaje) desmontar(); // sin esto el montaje a medias impedía todo reintento
      });
  }

  function desmontar() {
    if (!montaje) return;
    const { nodo, silencios, tomas, aLaReverb } = montaje;
    montaje = null;
    repeticion = null;
    for (const param of silencios || []) mando().aparte.retirar(param, 'repetir');
    for (const toma of tomas || []) {
      try {
        if (toma && nodo) toma.disconnect(nodo);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'soltar una toma del repetir del mando');
      }
    }
    if (nodo) { nodo.port.postMessage({ tipo: 'fin' }); nodo.disconnect(); }
    if (aLaReverb) aLaReverb.disconnect();
  }

  function callar(cuando) {
    for (const param of montaje.silencios) mando().aparte.pedir(montaje.ctx, param, 'repetir', 1, cuando, RAMPA_DEL_SILENCIO_S);
  }

  function devolver(cuando) {
    for (const param of montaje.silencios) mando().aparte.pedir(montaje.ctx, param, 'repetir', 0, cuando, RAMPA_DEL_SILENCIO_S);
  }

  /** El acuse lleva el modo como acción («repetir», «reves», «congelar»): cada botón del móvil oye el suyo. */
  function contestar(aceptada, motivo, modo) {
    const puente = mando();
    if (puente && typeof puente.enviar === 'function') {
      puente.enviar({ v: 1, tipo: 'acuse', accion: modo || 'repetir', aceptada: aceptada, motivo: aceptada ? null : motivo });
    }
  }

  function animar() {
    bucle = 0;
    if (!repeticion || !montaje) return;
    const ahora = ahoraEnAudio();
    if (repeticion.hasta !== null && ahora >= repeticion.hasta + 0.02) {
      repeticion = null;
      return;
    }
    if (ahora >= repeticion.desde) {
      // El motor mueve la preganancia de batería cada poco: el silencio la sigue.
      // (`param.value` es el valor propio del parámetro, sin lo que le suman las fuentes.)
      if (repeticion.hasta === null) for (const param of montaje.silencios) mando().aparte.reajustar(param, ahora, RAMPA_DEL_SILENCIO_S);
    }
    // Cada REPETICIONES_POR_ESCALON vueltas, el trozo a la mitad (hasta una semicorchea).
    if (repeticion.modo === 'repetir' && repeticion.hasta === null && repeticion.pasos > PASOS_MINIMOS && ahora >= repeticion.siguienteCambio - 0.1) {
      const cuando = repeticion.siguienteCambio;
      repeticion.pasos = Math.max(PASOS_MINIMOS, repeticion.pasos / 2);
      montaje.nodo.port.postMessage({ tipo: 'trozo', t: cuando, segundos: repeticion.pasos * duracionDelPaso() });
      repeticion.siguienteCambio = cuando + repeticion.pasos * duracionDelPaso() * REPETICIONES_POR_ESCALON;
    }
    if (repeticion.hasta === null && ahora - repeticion.desde > REPETICION_MAXIMA_S) soltarRepeticion();
    bucle = mando().alSiguientePaso(animar);
  }

  // EL TARTAMUDEO ES DE QUIEN LO EMPIEZA (2026-11-03): solo `empieza` pide permiso, `suelta` no (quien mantiene el dedo
  // debe poder soltar aunque le quiten el permiso), y la repetición es una para toda la sala: cualquier móvil, también
  // uno sin permiso, se la cortaba a otro. Suelta el que empezó; si se ha ido de la sala (o el relé no dice quién
  // hay), cualquiera, para que no quede repitiendo sin nadie que lo suelte.
  function esDeQuienRepite(dato) {
    const dueño = repeticion && repeticion.hasta === null ? repeticion.dueño : null;
    if (!dueño || (dato.origen && dato.origen.id === dueño)) return true;
    const permisos = mando().permisos;
    const sala = permisos && typeof permisos.estado === 'function' ? permisos.estado().moviles : null;
    return !(Array.isArray(sala) && sala.some((movil) => movil.id === dueño));
  }

  function empezar(dueño, modo) {
    const ctx = window.audioCtx;
    if (!ctx) return contestar(false, 'sin-boton', modo);
    montar(ctx);
    if (!montaje || !montaje.listo) return contestar(false, 'espera', modo); // el primer toque monta; el siguiente ya repite
    if (repeticion && repeticion.hasta === null) return contestar(false, 'ocupado', modo); // otro gesto (o móvil) lo tiene
    const desde = siguienteSemicorchea(ahoraEnAudio() + 0.01);
    if (desde === null) return contestar(false, 'sin-boton', modo); // sin música no hay nada que repetir
    // Al revés, el compás entero que acaba de sonar (lo que quepa en la grabación); repetir, un pulso que se acorta.
    const segundos = modo === 'reves'
      ? Math.min(PASOS_DEL_COMPAS_AL_REVES * duracionDelPaso(), SEGUNDOS_GRABADOS - 0.1)
      : PASOS_INICIALES * duracionDelPaso();
    repeticion = { desde, modo, pasos: PASOS_INICIALES, siguienteCambio: desde + segundos * REPETICIONES_POR_ESCALON, hasta: null, dueño: dueño || null };
    montaje.nodo.port.postMessage({ tipo: 'empieza', t: desde, segundos, modo });
    callar(desde);
    contestar(true, null, modo);
    if (!bucle) bucle = mando().alSiguientePaso(animar);
  }

  function soltarRepeticion() {
    if (!repeticion || repeticion.hasta !== null || !montaje) return;
    const hasta = Math.max(repeticion.desde, siguienteSemicorchea(ahoraEnAudio() + 0.01) || ahoraEnAudio() + 0.01);
    repeticion.hasta = hasta;
    montaje.nodo.port.postMessage({ tipo: 'suelta', t: hasta });
    devolver(hasta);
  }

  function recibir(dato) {
    if (dato.accion === 'prepara') {
      if (window.audioCtx && !mando().salidaDeLaRadio()) montar(window.audioCtx);
    } else if (dato.accion === 'empieza') {
      const modo = MODOS.indexOf(dato.modo) >= 0 ? dato.modo : 'repetir';
      if (mando().soloEnDirecto(modo)) return; // en radio sus tomas son de un contexto que no suena
      empezar(dato.origen && dato.origen.id, modo);
    } else if (dato.accion === 'suelta') {
      if (esDeQuienRepite(dato)) soltarRepeticion();
    }
  }

  // Sin mando (o sin móvil en la sala): la canción vuelve y se desmonta todo. Si aún quedan móviles
  // (02-10) solo se suelta la repetición en curso: desmontar y volver a montar en cada entrada y
  // salida de un móvil reservaba y tiraba el anillo dentro del hilo de audio cada vez.
  function soltar() {
    if (montaje && montaje.silencios) devolver(ahoraEnAudio());
    const p = mando();
    if (p && typeof p.mandos === 'function' && p.mandos() > 0) {
      // Nunca antes de que empiece: una «suelta» anterior a su «empieza» dejaba el tartamudeo para siempre.
      if (repeticion && montaje && montaje.nodo) montaje.nodo.port.postMessage({ tipo: 'suelta', t: Math.max(ahoraEnAudio(), repeticion.desde) });
      repeticion = null;
      return;
    }
    desmontar();
  }

  function iniciar() {
    const puente = mando();
    if (!puente || !puente.extensiones) return;
    puente.extensiones.repetir = { recibir: recibir, soltar: soltar };
    puente.repetir = {
      estado: () => ({ montado: Boolean(montaje && montaje.listo), repitiendo: Boolean(repeticion && repeticion.hasta === null), pasos: repeticion ? repeticion.pasos : null, modo: repeticion ? repeticion.modo : null }),
      fuenteDelWorklet: FUENTE_DEL_WORKLET,
    }; // sondas
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
