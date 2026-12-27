/**
 * LAZO CORTO — un eco de pocos milisegundos que se realimenta y suena igual con cualquier tamaño de bloque. (2026-12-23)
 * ================================================================================================
 * El directo calcula el audio en bloques de más de 128 muestras (BLOQUE_DE_AUDIO, audio-context.js) porque gasta bastante
 * menos. El precio: en Chrome, un ciclo de nodos tarda UN BLOQUE de más en cada vuelta (medido: un lazo de 12 ms repite
 * cada 14,7 ms con 128, 17,3 con 256 y 22,7 con 512). En un eco largo no se nota; en uno de 2-8 ms ESO es la nota: el metal
 * y el canto del taller industrial, la cuerda y el flanger del mando bajarían de tono.
 *
 * Aquí el lazo vive dentro de un worklet y reproduce la vuelta de 128 muestras de siempre: sonido idéntico al de antes, no
 * «corregido» (esos timbres se eligieron de oído tal como sonaban). Con bloque de 128 —todo render offline— se montan los
 * nodos nativos de toda la vida, y también si el módulo aún no hubiera llegado.
 *
 *   LazoCorto.crear(ctx, { segundos, realimentacion, b, a, toma }) → { entrada, salida, delayTime, realimentacion, nodos }
 *     b, a   filtro de un polo dentro del lazo (como createIIRFilter); sin ellos, el lazo va sin filtro
 *     toma   'retardo' (lo que sale del eco) o 'filtro' (lo que sale del filtro)
 *     vida   segundos hasta que el worklet se apaga solo (las voces por nota)
 *   Al terminar con él hay que llamar a `apagar()`: un worklet desconectado SIGUE trabajando (medido 26-12: 14 ecos sin
 *   uso con su vaivén, 7 puntos del hilo de audio).
 * Prueba: npm run test:lazocorto (resta la versión nativa y la del worklet).
 */
(function () {
  'use strict';

  const VUELTA_DE_SIEMPRE = 128;
  const FUENTE_DEL_WORKLET = `
    const LARGO_QUE_SE_LEE = Math.ceil(0.05 * sampleRate) + 128;
    class NgLazoCorto extends AudioWorkletProcessor {
      static get parameterDescriptors() {
        return [{ name: 'retardo', defaultValue: 0.005, minValue: 0, maxValue: 0.05 },
          { name: 'realimentacion', defaultValue: 0, minValue: -1, maxValue: 1 }];
      }
      constructor(opciones) {
        super();
        const pedido = opciones.processorOptions;
        this.b0 = pedido.b[0]; this.b1 = pedido.b[1] || 0; this.a1 = pedido.a[1] || 0;
        this.tomaDelFiltro = pedido.toma === 'filtro';
        this.muereEn = pedido.muereEn || Infinity;
        this.port.onmessage = () => { this.muereEn = -1; };   // apagar()
        this.mascara = 8191;
        this.canales = [0, 1].map(() => ({ linea: new Float32Array(8192), vuelta: new Float32Array(${VUELTA_DE_SIEMPRE}), x1: 0, y1: 0 }));
        this.escritas = 0;
        this.calladasSeguidas = 0;   // muestras sin entrada y sin cola: a partir de la línea entera, no hay nada que calcular
      }
      /** ¿Entra algo? Un canal ausente o a cero exacto es silencio. */
      entraSonido(entrada) {
        for (const datos of entrada) for (let i = 0; i < datos.length; i += 1) if (datos[i] !== 0) return true;
        return false;
      }
      process(entradas, salidas, parametros) {
        if (currentTime > this.muereEn) return false;
        const entrada = entradas[0]; const salida = salidas[0];
        const muestras = salida[0].length;
        const entraAlgo = this.entraSonido(entrada);
        if (entraAlgo) this.calladasSeguidas = 0;
        if (this.calladasSeguidas > LARGO_QUE_SE_LEE) { this.escritas += muestras; return true; }   // la salida ya nace a cero
        let picoDeLaCola = 0;
        const retardo = parametros.retardo; const realimentacion = parametros.realimentacion;
        for (let canal = 0; canal < salida.length && canal < 2; canal += 1) {
          const datos = entrada[canal] || entrada[0];
          const estado = this.canales[canal];
          const { linea, vuelta } = estado;
          for (let i = 0; i < muestras; i += 1) {
            const ahora = this.escritas + i;
            const hueco = ahora % ${VUELTA_DE_SIEMPRE};
            linea[ahora & this.mascara] = (datos ? datos[i] : 0) + vuelta[hueco];
            const atras = Math.max(0, retardo.length > 1 ? retardo[i] : retardo[0]) * sampleRate;
            const entero = Math.floor(atras); const resto = atras - entero;
            const leido = linea[(ahora - entero) & this.mascara] * (1 - resto) + linea[(ahora - entero - 1) & this.mascara] * resto;
            const filtrado = this.b0 * leido + this.b1 * estado.x1 - this.a1 * estado.y1;
            estado.x1 = leido; estado.y1 = Math.abs(filtrado) < 1e-20 ? 0 : filtrado;
            picoDeLaCola = Math.max(picoDeLaCola, Math.abs(leido), Math.abs(filtrado));
            vuelta[hueco] = filtrado * (realimentacion.length > 1 ? realimentacion[i] : realimentacion[0]);
            salida[canal][i] = this.tomaDelFiltro ? filtrado : leido;
          }
        }
        this.escritas += muestras;
        // Por debajo de −120 dB durante una línea entera, la cola se da por muerta y se vacía para no arrastrar restos.
        this.calladasSeguidas = entraAlgo || picoDeLaCola > 1e-6 ? 0 : this.calladasSeguidas + muestras;
        if (this.calladasSeguidas > LARGO_QUE_SE_LEE) for (const canal of this.canales) { canal.linea.fill(0); canal.vuelta.fill(0); canal.x1 = 0; canal.y1 = 0; }
        return true;
      }
    }
    registerProcessor('ng-lazo-corto', NgLazoCorto);
  `;

  const moduloPorContexto = new WeakMap();   // contexto → { listo }

  /** Se llama al crear el contexto (audio-context.js): cuando el primer género lo pida, el módulo ya está. */
  function preparar(contexto) {
    if (!contexto || !contexto.audioWorklet || !(contexto.renderQuantumSize > VUELTA_DE_SIEMPRE)) return Promise.resolve(false);
    const yaEsta = moduloPorContexto.get(contexto);
    if (yaEsta) return yaEsta.promesa;
    const modulo = { listo: false, promesa: null };
    const url = URL.createObjectURL(new Blob([FUENTE_DEL_WORKLET], { type: 'application/javascript' }));
    modulo.promesa = contexto.audioWorklet.addModule(url)
      .then(() => { modulo.listo = true; return true; })
      .catch((fallo) => { window.RedDeFallos?.avisar(fallo, 'LazoCorto: cargar el worklet'); return false; })
      .finally(() => URL.revokeObjectURL(url));
    moduloPorContexto.set(contexto, modulo);
    return modulo.promesa;
  }

  function conNodos(contexto, pedido) {
    const retardo = contexto.createDelay(0.05); retardo.delayTime.value = pedido.segundos;
    const vuelta = contexto.createGain(); vuelta.gain.value = pedido.realimentacion;
    const filtro = pedido.b ? contexto.createIIRFilter(pedido.b, pedido.a) : null;
    if (filtro) { retardo.connect(filtro); filtro.connect(vuelta); } else retardo.connect(vuelta);
    vuelta.connect(retardo);
    return { entrada: retardo, salida: pedido.toma === 'filtro' && filtro ? filtro : retardo,
      delayTime: retardo.delayTime, realimentacion: vuelta.gain, nodos: [retardo, vuelta, filtro].filter(Boolean),
      apagar: () => { retardo.disconnect(); vuelta.disconnect(); } };
  }

  function crear(contexto, pedido) {
    if (!moduloPorContexto.get(contexto)?.listo) return conNodos(contexto, pedido);
    const nodo = new AudioWorkletNode(contexto, 'ng-lazo-corto', {
      parameterData: { retardo: pedido.segundos, realimentacion: pedido.realimentacion },
      processorOptions: { b: pedido.b || [1], a: pedido.a || [1], toma: pedido.toma, muereEn: pedido.vida ? contexto.currentTime + pedido.vida : 0 },
    });
    return { entrada: nodo, salida: nodo, delayTime: nodo.parameters.get('retardo'), realimentacion: nodo.parameters.get('realimentacion'), nodos: [nodo],
      apagar: () => { nodo.disconnect(); nodo.port.postMessage('fin'); } };
  }

  window.LazoCorto = { preparar, crear };
})();
