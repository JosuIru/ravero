/**
 * LIMITADOR DE MÁSTER CON ANTICIPACIÓN — el techo que no aplasta (2026-10-16, PLAN-DIEZ F2.3)
 * ============================================================================
 * El máster llegaba al techo con soft-clip ×2 + un DynamicsCompressor de ratio 10 + un recorte de
 * seguridad a 0,985 sin sobremuestreo: ninguno mira hacia delante, así que el pico ya ha pasado
 * cuando reaccionan y lo que queda es distorsión y una cresta de 5,6 dB en techno frente a 10-15 en
 * discos reales (auditoría 10-16). Un limitador de verdad VE el pico 1,5 ms antes de que salga: baja
 * la ganancia justo a tiempo, sin recortar la onda, y la devuelve despacio.
 *
 * Qué hace, en un AudioWorklet, estéreo enlazado:
 *   · retardo de anticipación de 1,5 ms (72 muestras a 48 kHz);
 *   · ganancia requerida por muestra = techo / |pico| (el mayor de los dos canales);
 *   · mínimo deslizante sobre la ventana de anticipación (la reducción empieza ANTES del pico);
 *   · ataque suavizado en la ventana (sin clic), retención de 50 ms y liberación de 300 ms (más rápida
 *     distorsionaba el grave: la ganancia oscilaba dentro de cada ciclo del bajo);
 *   · el techo por defecto es −1 dBTP (lo que piden las plataformas), con un margen que cubre
 *     el pico entre muestras; aguas abajo sigue el recorte de seguridad, que ya casi no trabaja.
 *
 * Se cablea entre la presencia del máster y el trim de seguridad, en el hueco donde `masterLimiter`
 * era un GainNode sin función. Al construir el grafo pasa por un hilo directo; cuando el worklet
 * carga, se intercala (antes de que suene nada). Sin worklet (navegador viejo), todo como antes.
 * Knobs: LIMITADOR_LOOKAHEAD = false (fuera) · LIMITADOR_TECHO_DB (−1 por defecto).
 * Validar: cresta y % de muestras en la rodilla con `npm run boletin` / eval:volumen; A/B en techno.
 */
(function () {
  'use strict';

  const CODIGO_DEL_WORKLET = `
    class LimitadorConAnticipacion extends AudioWorkletProcessor {
      constructor(opciones) {
        super();
        const ajustes = (opciones && opciones.processorOptions) || {};
        this.anticipacion = Math.max(8, Math.round(sampleRate * (ajustes.anticipacionMs || 1.5) / 1000));
        this.techo = Math.pow(10, (Number.isFinite(ajustes.techoDb) ? ajustes.techoDb : -1) / 20) * 0.94; // margen para el pico entre muestras
        this.retardo = [new Float32Array(this.anticipacion), new Float32Array(this.anticipacion)];
        this.gananciasPedidas = new Float32Array(this.anticipacion).fill(1);
        // Cuántas de la ventana piden reducir (< 1). Casi siempre 0: entonces el mínimo es 1 sin recorrerla
        // (2026-11-03, rendimiento del hilo de audio: 72 lecturas por muestra, ~3,5 M/s, para obtener un 1).
        this.pedidasQueReducen = 0;
        this.posicion = 0;
        this.ganancia = 1;
        this.coefAtaque = 1 - Math.exp(-1 / (this.anticipacion / 3));          // llega al objetivo dentro de la ventana
        // Liberación LENTA y con retención (2026-10-17, el usuario: «pop suena sucio, el bajo, el primer rato»):
        // con 80 ms la ganancia subía y bajaba DENTRO de cada ciclo de un bajo grave (un La1 dura 18 ms) y eso es
        // distorsión armónica del grave, no limitación. 300 ms de liberación y 50 ms de retención: la ganancia
        // se queda abajo mientras el pico se repite y vuelve despacio, como un limitador de programa.
        this.coefLiberacion = 1 - Math.exp(-1 / (sampleRate * (ajustes.liberacionMs || 300) / 1000));
        this.retencion = Math.round(sampleRate * (ajustes.retencionMs || 50) / 1000);
        this.quedaRetencion = 0;
        this.reduccionMaxima = 0; this.muestrasDesdeInforme = 0;
      }
      process(entradas, salidas) {
        const entrada = entradas[0]; const salida = salidas[0];
        if (!entrada || !entrada.length) return true;
        const canales = Math.min(2, entrada.length, salida.length);
        const largo = entrada[0].length;
        for (let i = 0; i < largo; i++) {
          let pico = 0;
          for (let c = 0; c < canales; c++) { const v = entrada[c][i]; const a = v < 0 ? -v : v; if (a > pico) pico = a; }
          const pedida = pico > this.techo ? this.techo / pico : 1;
          // La muestra entra en el retardo; la que sale es de hace una ventana entera.
          const indiceSalida = this.posicion;
          if (this.gananciasPedidas[this.posicion] < 1) this.pedidasQueReducen -= 1;
          this.gananciasPedidas[this.posicion] = pedida;
          if (this.gananciasPedidas[this.posicion] < 1) this.pedidasQueReducen += 1;   // el valor GUARDADO (Float32)
          // Mínimo de las ganancias pedidas por TODA la ventana: lo que va a hacer falta hasta que ese pico salga.
          // Si nadie en la ventana pide reducir, es 1 (el mismo valor que daría el recorrido).
          let objetivo = 1;
          if (this.pedidasQueReducen > 0) {
            for (let k = 0; k < this.anticipacion; k++) { const g = this.gananciasPedidas[k]; if (g < objetivo) objetivo = g; }
          }
          if (objetivo < this.ganancia) { this.ganancia += (objetivo - this.ganancia) * this.coefAtaque; this.quedaRetencion = this.retencion; }
          else if (this.quedaRetencion > 0) this.quedaRetencion -= 1;
          else this.ganancia += (objetivo - this.ganancia) * this.coefLiberacion;
          for (let c = 0; c < canales; c++) {
            const retrasada = this.retardo[c][indiceSalida];
            this.retardo[c][indiceSalida] = entrada[c][i];
            salida[c][i] = retrasada * this.ganancia;
          }
          for (let c = canales; c < salida.length; c++) salida[c][i] = 0;
          this.posicion = (this.posicion + 1) % this.anticipacion;
          const reduccion = 1 - this.ganancia; if (reduccion > this.reduccionMaxima) this.reduccionMaxima = reduccion;
        }
        this.muestrasDesdeInforme += largo;
        if (this.muestrasDesdeInforme >= sampleRate / 10) {
          this.port.postMessage({ reduccionDb: this.reduccionMaxima > 0 ? 20 * Math.log10(1 - this.reduccionMaxima) : 0 });
          this.reduccionMaxima = 0; this.muestrasDesdeInforme = 0;
        }
        return true;
      }
    }
    registerProcessor('limitador-con-anticipacion', LimitadorConAnticipacion);
  `;

  const modulosPorContexto = new WeakMap();
  const estado = { activo: false, reduccionDb: 0, intercalado: false };

  /**
   * Cablea desde → (limitador) → hasta. Devuelve true si se hizo cargo del tramo (con un hilo directo
   * mientras el worklet carga); false si no hay worklet o está apagado, y el llamador conecta directo.
   */
  // FUERA DEL RENDER OFFLINE (2026-10-18, el usuario en el móvil: «más de 5 minutos y no ha iniciado, y luego todo
  // cortes»). El intercalado es asíncrono: hilo directo, el worklet carga, y al resolver se cambia el hilo por el
  // nodo. En un OfflineAudioContext ese cambio puede llegar con el render ya en marcha: se corta el hilo directo y el
  // nodo nuevo no llega a procesar → el trozo sale MUDO. La radio descarta los mudos y vuelve a renderizar: medido con
  // el web-deploy en local (móvil simulado), 0 trozos útiles y 63 mudos en 90 s; con el limitador fuera, primer trozo a
  // los 2,4 s y 0 mudos. En el código sin empaquetar la carrera caía del lado bueno, por eso no se vio. El render
  // offline (radio, exportaciones) va por el hilo directo, como antes del 10-16; en vivo, el limitador sigue.
  function esRenderOffline(ctx) {
    return typeof ctx.startRendering === 'function';   // solo el contexto offline renderiza a demanda
  }

  function cablear(ctx, desde, hasta) {
    if (window.LIMITADOR_LOOKAHEAD === false || !ctx || !desde || !hasta || !ctx.audioWorklet) return false;
    if (esRenderOffline(ctx)) return false;
    try {
      const entrada = ctx.createGain(); const salida = ctx.createGain();
      desde.connect(entrada); entrada.connect(salida); salida.connect(hasta);
      if (!modulosPorContexto.has(ctx)) {
        const blob = new Blob([CODIGO_DEL_WORKLET], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        modulosPorContexto.set(ctx, ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)));
      }
      modulosPorContexto.get(ctx).then(() => {
        const techoDb = Number.isFinite(Number(window.LIMITADOR_TECHO_DB)) ? Number(window.LIMITADOR_TECHO_DB) : -1;
        const nodo = new AudioWorkletNode(ctx, 'limitador-con-anticipacion', {
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit',
          processorOptions: { techoDb, anticipacionMs: 1.5, liberacionMs: 300, retencionMs: 50 },
        });
        nodo.port.onmessage = (evento) => { if (evento.data) estado.reduccionDb = evento.data.reduccionDb; };
        // Intercalar: primero el camino nuevo, luego fuera el hilo directo (sin hueco de silencio).
        entrada.connect(nodo); nodo.connect(salida);
        entrada.disconnect(salida);
        estado.activo = true; estado.intercalado = true;
      }).catch((error) => { window.RedDeFallos?.avisar(error, 'limitador de máster: el worklet no cargó; sigue el hilo directo'); });
      return true;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'limitador de máster: cablear');
      return false;
    }
  }

  window.LimitadorDeMaster = { cablear, estado: () => Object.assign({}, estado) };
})();
