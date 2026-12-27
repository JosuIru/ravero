/**
 * MANDO MÓVIL — JET, LO-FI Y SATURACIÓN: el color del máster (2026-10-06; saturación 2026-11-16)
 * ===============================================================================================
 * Ruletas que no SUMAN sobre un parámetro, como las de mando-desvio.js, sino que pasan TODA
 * la mezcla por un efecto:
 *   · JET → phaser (seis pasatodo barridos a un ciclo por compás) · ← flanger (un retardo de
 *     milisegundos que oscila cada dos compases, realimentado: el avión).
 *   · LO-FI → bitcrusher (menos bits y muestras retenidas: la consola de 8 bits) · ← radio (solo
 *     la banda media, como un transistor).
 *   · SATURACIÓN → distorsión (tanh empujada fuerte) · ← cinta (empuje suave y los agudos redondeados).
 *     Lo-fi ensucia y quita calidad; esta da cuerpo y pegada.
 * El mismo montaje sirve para una sola PARTE (mando-parte.js): `montar(ctx, {toma, vuelta})`.
 *
 * CÓMO, sin recablear nada: las cadenas TOMAN de `masterBus` y DEVUELVEN a la entrada de
 * `masterHighpassNode`, en paralelo al camino seco de siempre. Para que el efecto pueda quedarse
 * solo (un bitcrusher con el seco debajo no suena a 8 bits), una ganancia NEGATIVA del mismo
 * `masterBus` resta el seco en el mismo sitio: el grafo no añade retardo, así que se cancela
 * muestra a muestra. Seco que queda = 1 − lo que piden las dos ruletas (acotado a 0).
 *
 * Vive colgado de `MandoDesvio.color` (sin global nuevo): mando-desvio.js lo monta con sus nodos,
 * le pasa los valores en su bucle y lo desmonta con ellos. Las tomas solo se conectan mientras una
 * ruleta pide algo; quietas, el máster no paga ni un nodo.
 */
(function () {
  'use strict';

  const ETAPAS_DEL_PHASER = 6;
  const PHASER_CENTRO_HZ = 900;
  const PHASER_RECORRIDO_HZ = 700;     // barre de 200 Hz a 1,6 kHz
  const PHASER_COMPASES_POR_CICLO = 1;
  const FLANGER_RETARDO_S = 0.0025;
  const FLANGER_RECORRIDO_S = 0.0018;
  const FLANGER_COMPASES_POR_CICLO = 2;
  const FLANGER_REALIMENTACION = 0.6;
  // El jet a tope deja medio seco y medio efecto: ahí las muescas del phaser son más hondas.
  const JET_MEZCLA_A_TOPE = 0.5;
  // Lo-fi a la derecha: de 16 bits a 3 y de retener 1 muestra a 16 (48 kHz → 3 kHz).
  const LOFI_BITS_A_TOPE = 3;
  const LOFI_RETENCION_A_TOPE = 16;
  // A la izquierda, la radio: la banda se estrecha hasta 600 Hz – 2,5 kHz, con algo de bits menos
  // y una ganancia que devuelve lo que la banda quita (si no, la radio era «bajar el volumen»).
  const RADIO_GRAVE_HZ = 600;
  const RADIO_AGUDO_HZ = 2500;
  const RADIO_BITS_A_TOPE = 9;
  const RADIO_COMPENSACION = 0.3; // con 0,8 los picos de la radio doblaban los del control (sonda headless 06-10)
  // Saturación: cuánto se empuja la señal contra la curva (×) y cuánto se baja después para que el
  // volumen no salte (medido con la sonda del máster, 16-11: ±2 dB de RMS a tope en house y rock).
  const DISTORSION_EMPUJE_A_TOPE = 14;
  const CINTA_EMPUJE_A_TOPE = 3;
  const CINTA_AGUDOS_HZ = 5000;          // la cinta a tope redondea por encima de aquí
  // La curva cubre ±RECORRIDO_DE_LA_CURVA de señal (la entrada se divide por él): a empuje 1, pendiente 1 en el centro.
  // Antes cubría ±1 con pendiente 4, y la «cinta» ya recortaba a lo bruto.
  const RECORRIDO_DE_LA_CURVA = 16;
  const SATURACION_MEZCLA_A_TOPE = 1;   // entera: con seco debajo, el retardo del sobremuestreo hacía peine
  const RAMPA_S = 0.03;
  const QUIETO_ANTES_DE_SOLTAR_MS = 2000;

  /** tanh(x) para x en ±RECORRIDO_DE_LA_CURVA. Fija; el empuje va en la ganancia de antes. */
  function curvaDeSaturacion() {
    const muestras = 8192;
    const curva = new Float32Array(muestras);
    for (let indice = 0; indice < muestras; indice += 1) curva[indice] = Math.tanh(((indice / (muestras - 1)) * 2 - 1) * RECORRIDO_DE_LA_CURVA);
    return curva;
  }
  /**
   * Lo que se baja tras empujar, para que el volumen no salte. Poco empuje casi no recorta (hay que bajar casi todo lo
   * empujado); mucho lo aplasta contra ±1 (hay que bajar menos). Medido en house (16-11, alternando seco y efecto).
   */
  function compensacionDelEmpuje(empuje) {
    const e = Math.max(1, empuje);
    return 1 / Math.pow(e, 1 - 0.14 * Math.log(e));
  }

  const FUENTE_DEL_WORKLET = `
    class NgTriturador extends AudioWorkletProcessor {
      static get parameterDescriptors() {
        return [
          { name: 'bits', defaultValue: 16, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
          { name: 'retencion', defaultValue: 1, minValue: 1, maxValue: 64, automationRate: 'k-rate' },
        ];
      }
      constructor() {
        super();
        this.retenido = [0, 0];
        this.cuenta = 0;
        this.port.onmessage = (evento) => { if (evento.data === 'fin') this.terminado = true; };
      }
      process(entradas, salidas, parametros) {
        if (this.terminado) return false;
        const entrada = entradas[0];
        const salida = salidas[0];
        if (!entrada || !entrada.length) return true;
        const bits = parametros.bits[0];
        const escalones = Math.pow(2, bits - 1);
        const retencion = Math.max(1, Math.round(parametros.retencion[0]));
        for (let indice = 0; indice < salida[0].length; indice += 1) {
          if (this.cuenta <= 0) {
            for (let canal = 0; canal < salida.length; canal += 1) {
              const muestra = (entrada[canal] || entrada[0])[indice];
              this.retenido[canal] = bits >= 16 ? muestra : Math.round(muestra * escalones) / escalones;
            }
            this.cuenta = retencion;
          }
          this.cuenta -= 1;
          for (let canal = 0; canal < salida.length; canal += 1) salida[canal][indice] = this.retenido[canal];
        }
        return true;
      }
    }
    registerProcessor('ng-triturador', NgTriturador);
  `;

  function llevar(parametro, objetivo, ctx) {
    if (!parametro) return;
    if (parametro.__objetivo !== undefined && Math.abs(parametro.__objetivo - objetivo) < 1e-5) return;
    parametro.__objetivo = objetivo;
    parametro.setTargetAtTime(objetivo, Number(ctx.currentTime) || 0, RAMPA_S);
  }

  function segundosPorCompas() {
    const bpm = Number(window.MandoMovil && typeof window.MandoMovil.bpm === 'function' ? window.MandoMovil.bpm() : window.state?.bpm) || 120;
    const pulsos = Number(window.timeSignatureSystem?.beatsPerBar) || 4;
    return (60 / Math.max(40, Math.min(240, bpm))) * pulsos;
  }

  function montar(ctx, puntos) {
    const toma = puntos ? puntos.toma : window.masterBus;
    const vuelta = puntos ? puntos.vuelta : window.masterHighpassNode;
    if (!toma || !vuelta || typeof ctx.createBiquadFilter !== 'function' || typeof ctx.createOscillator !== 'function') return null;
    const nodos = [];
    const crear = (nodo) => { nodos.push(nodo); return nodo; };
    const ganancia = (valor) => { const nodo = crear(ctx.createGain()); nodo.gain.value = valor; return nodo; };

    // El seco que se resta: la misma señal que ya entra por el camino de siempre, en negativo.
    const secoRestado = ganancia(0);

    // PHASER: pasatodo en cadena, todos movidos por el mismo oscilador lento.
    const entradaPhaser = ganancia(1);
    let ultimo = entradaPhaser;
    const pasatodos = [];
    for (let etapa = 0; etapa < ETAPAS_DEL_PHASER; etapa += 1) {
      const pasatodo = crear(ctx.createBiquadFilter());
      pasatodo.type = 'allpass';
      pasatodo.frequency.value = PHASER_CENTRO_HZ;
      ultimo.connect(pasatodo);
      ultimo = pasatodo;
      pasatodos.push(pasatodo);
    }
    const mezclaPhaser = ganancia(0);
    ultimo.connect(mezclaPhaser);
    const osciladorPhaser = crear(ctx.createOscillator());
    const recorridoPhaser = ganancia(PHASER_RECORRIDO_HZ);
    osciladorPhaser.connect(recorridoPhaser);
    for (const pasatodo of pasatodos) recorridoPhaser.connect(pasatodo.frequency);

    // FLANGER: retardo corto que oscila, con realimentación (el ciclo lleva un DelayNode: permitido).
    const entradaFlanger = ganancia(1);
    const lazoFlanger = window.LazoCorto.crear(ctx, { segundos: FLANGER_RETARDO_S, realimentacion: 0, toma: 'retardo' });
    lazoFlanger.nodos.forEach(crear);
    entradaFlanger.connect(lazoFlanger.entrada);
    const mezclaFlanger = ganancia(0);
    lazoFlanger.salida.connect(mezclaFlanger);
    const osciladorFlanger = crear(ctx.createOscillator());
    const recorridoFlanger = ganancia(FLANGER_RECORRIDO_S);
    osciladorFlanger.connect(recorridoFlanger);
    recorridoFlanger.connect(lazoFlanger.delayTime);
    osciladorPhaser.start();
    osciladorFlanger.start();

    // LO-FI: el triturador (worklet, llega cuando cargue) y la banda de la radio detrás.
    const entradaLofi = ganancia(1);
    const graveRadio = crear(ctx.createBiquadFilter());
    graveRadio.type = 'highpass';
    graveRadio.frequency.value = 20;
    const agudoRadio = crear(ctx.createBiquadFilter());
    agudoRadio.type = 'lowpass';
    agudoRadio.frequency.value = 20000;
    const mezclaLofi = ganancia(0);
    graveRadio.connect(agudoRadio);
    agudoRadio.connect(mezclaLofi);
    // SATURACIÓN: empuje → curva (sobremuestreada: sin aliasing en los agudos) → agudos → bajada → mezcla.
    const empuje = ganancia(1);
    const curva = crear(ctx.createWaveShaper());
    curva.curve = curvaDeSaturacion();
    curva.oversample = '2x';
    const agudosSaturacion = crear(ctx.createBiquadFilter());
    agudosSaturacion.type = 'lowpass';
    agudosSaturacion.frequency.value = 20000;
    const mezclaSaturacion = ganancia(0);
    empuje.connect(curva);
    curva.connect(agudosSaturacion);
    agudosSaturacion.connect(mezclaSaturacion);
    // Las salidas cuelgan de la vuelta SOLO con la toma puesta (2026-12-10): sueltas por la entrada pero colgadas de la
    // salida, Chrome seguía recorriendo los 25 nodos en cada bloque con el color sin usar.
    const salidas = [secoRestado, mezclaPhaser, mezclaFlanger, mezclaLofi, mezclaSaturacion];
    const montaje = { ctx, toma, vuelta, nodos, secoRestado, salidas, entradas: [entradaPhaser, entradaFlanger, entradaLofi, empuje], tomado: false, quietoDesde: 0, delMaster: !puntos,
      pasatodos, mezclaPhaser, osciladorPhaser, realimentacionDelFlanger: lazoFlanger.realimentacion, mezclaFlanger, osciladorFlanger, graveRadio, agudoRadio, mezclaLofi, triturador: null, entradaLofi,
      empuje, agudosSaturacion, mezclaSaturacion };
    entradaLofi.connect(graveRadio); // hasta que cargue el triturador, la radio funciona igual
    if (ctx.audioWorklet && typeof AudioWorkletNode === 'function' && window.MandoMovil && typeof window.MandoMovil.cargarModuloDeWorklet === 'function') {
      window.MandoMovil.cargarModuloDeWorklet(ctx, FUENTE_DEL_WORKLET)
        .then(() => {
          if (montaje.desmontado) return;
          const triturador = new AudioWorkletNode(ctx, 'ng-triturador', { numberOfInputs: 1, outputChannelCount: [2] });
          entradaLofi.disconnect(graveRadio);
          entradaLofi.connect(triturador);
          triturador.connect(graveRadio);
          montaje.triturador = triturador;
        })
        .catch((e) => window.RedDeFallos?.avisar(e, 'cargar el triturador del lo-fi del mando'));
    }
    return {
      animar: (valores) => animar(montaje, valores),
      desmontar: () => desmontar(montaje),
      estado: () => ({ tomado: montaje.tomado, seco: -montaje.secoRestado.gain.__objetivo || 0, triturador: !!montaje.triturador, saturacion: montaje.mezclaSaturacion.gain.__objetivo || 0 }), // sondas
    };
  }

  function tomar(montaje, conectar) {
    if (montaje.tomado === conectar) return;
    montaje.tomado = conectar;
    for (const entrada of montaje.entradas.concat([montaje.secoRestado])) {
      try {
        if (conectar) montaje.toma.connect(entrada);
        else montaje.toma.disconnect(entrada);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'conectar el color del máster del mando');
      }
    }
    for (const salida of montaje.salidas) {
      try {
        if (conectar) salida.connect(montaje.vuelta);
        else salida.disconnect(montaje.vuelta);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'colgar el color del mando de su vuelta');
      }
    }
  }

  function animar(montaje, valores) {
    const { ctx } = montaje;
    const jet = Number(valores.jet) || 0;
    const lofi = Number(valores.lofi) || 0;
    const saturacion = Number(valores.saturacion) || 0;
    if (jet === 0 && lofi === 0 && saturacion === 0) {
      // Las mezclas ya bajaron a cero; pasado un rato sin pedir nada, se suelta la toma.
      if (!montaje.quietoDesde) montaje.quietoDesde = Date.now();
      else if (montaje.tomado && Date.now() - montaje.quietoDesde > QUIETO_ANTES_DE_SOLTAR_MS) tomar(montaje, false);
    } else {
      montaje.quietoDesde = 0;
      tomar(montaje, true);
    }
    const compas = segundosPorCompas();
    llevar(montaje.osciladorPhaser.frequency, 1 / (compas * PHASER_COMPASES_POR_CICLO), ctx);
    llevar(montaje.osciladorFlanger.frequency, 1 / (compas * FLANGER_COMPASES_POR_CICLO), ctx);

    // Si un gesto (freno, tiro de eco: mando-gestos.js) ya se lleva la música seca, el color se aparta en
    // la misma medida: restar los dos el seco entero lo devolvería en contrafase.
    // (Solo en el máster: los gestos no tocan la cadena de una parte.)
    const libre = montaje.delMaster ? 1 - Math.min(1, Math.max(0, Number(window.MandoDesvio?.secoDeLosGestos) || 0)) : 1;
    const phaser = Math.max(0, jet) * JET_MEZCLA_A_TOPE * libre;
    const flanger = Math.max(0, -jet) * JET_MEZCLA_A_TOPE * libre;
    llevar(montaje.mezclaPhaser.gain, phaser, ctx);
    llevar(montaje.mezclaFlanger.gain, flanger, ctx);
    llevar(montaje.realimentacionDelFlanger, Math.max(0, -jet) * FLANGER_REALIMENTACION, ctx);

    const triturar = Math.max(0, lofi);
    const radio = Math.max(0, -lofi);
    if (montaje.triturador) {
      const bits = 16 - (16 - LOFI_BITS_A_TOPE) * Math.pow(triturar, 0.7) - (16 - RADIO_BITS_A_TOPE) * radio;
      llevar(montaje.triturador.parameters.get('bits'), Math.max(1, bits), ctx);
      llevar(montaje.triturador.parameters.get('retencion'), 1 + (LOFI_RETENCION_A_TOPE - 1) * triturar, ctx);
    }
    llevar(montaje.graveRadio.frequency, 20 * Math.pow(RADIO_GRAVE_HZ / 20, radio), ctx);
    llevar(montaje.agudoRadio.frequency, 20000 * Math.pow(RADIO_AGUDO_HZ / 20000, radio), ctx);
    const mezclaLofi = Math.abs(lofi) * libre;
    llevar(montaje.mezclaLofi.gain, mezclaLofi * (1 + RADIO_COMPENSACION * radio), ctx);

    const distorsion = Math.max(0, saturacion);
    const cinta = Math.max(0, -saturacion);
    const empujeDeSaturacion = 1 + (DISTORSION_EMPUJE_A_TOPE - 1) * Math.pow(distorsion, 1.5) + (CINTA_EMPUJE_A_TOPE - 1) * cinta;
    llevar(montaje.empuje.gain, empujeDeSaturacion / RECORRIDO_DE_LA_CURVA, ctx);
    llevar(montaje.agudosSaturacion.frequency, 20000 * Math.pow(CINTA_AGUDOS_HZ / 20000, cinta), ctx);
    const mezclaSaturacion = Math.min(1, Math.abs(saturacion) / 0.3) * SATURACION_MEZCLA_A_TOPE * libre;
    llevar(montaje.mezclaSaturacion.gain, mezclaSaturacion * compensacionDelEmpuje(empujeDeSaturacion), ctx);

    // El seco que queda es lo que no se llevan los efectos; nunca por debajo de cero.
    llevar(montaje.secoRestado.gain, -Math.min(1, phaser + flanger + mezclaLofi + mezclaSaturacion), ctx);
  }

  function desmontar(montaje) {
    montaje.desmontado = true;
    tomar(montaje, false);
    if (montaje.triturador) {
      montaje.triturador.port.postMessage('fin');
      montaje.nodos.push(montaje.triturador);
    }
    for (const nodo of montaje.nodos) {
      try {
        if (typeof nodo.stop === 'function') nodo.stop(); // los dos osciladores: se paran una sola vez, aquí
        nodo.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'desmontar el color del máster del mando');
      }
    }
  }

  function colgar() {
    if (window.MandoDesvio) window.MandoDesvio.color = { montar: montar };
  }

  // Mismo encendido que mando-desvio.js (§0): con ?mando= al cargar, o con el botón «Mando». Este
  // archivo se carga DESPUÉS, así que su oyente salta después y MandoDesvio ya existe.
  if (new URLSearchParams(location.search).get('mando')) {
    colgar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', colgar, { once: true });
  }
})();
