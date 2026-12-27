/**
 * PANTALLA DE GUITARRA GRABADA — el altavoz de verdad al final del ampli (2026-09-29)
 * ================================================================================================
 * El usuario, sobre rock, metal y punk: "las guitarras no tienen mucho sonido de género", con
 * el rock alternativo británico y californiano de los 90, el crossover y el thrash como referencia (entre
 * otros). Todas son un cabezal valvular empujado a una 4x12 cerrada.
 *
 * El ampli por pista (connectGuitarVoiceAmp, trigger-one-shot.js) acababa en dos biquads que hacían
 * de pantalla: un lowpass a 3,5 kHz y un estante de agudos. Una pantalla real tiene resonancia en el
 * grave, picos y valles entre 2 y 5 kHz (el cono, el micro, la caja) y un corte brusco por encima, y
 * es la mitad del sonido de una guitarra de rock. Ningún par de filtros lo imita: el oído
 * artificial oía nuestro metal "a funk/jazz".
 *
 * Aquí viven cinco pantallas grabadas (Jester's Brutal Pack, CC0, ver assets/impulses/LICENSE.txt),
 * una por carácter, y el reparto por género. Un ConvolverNode exige que el buffer tenga la MISMA
 * frecuencia de muestreo que su contexto, y el motor usa varios (directo, radio, export), así que
 * se guardan las muestras en crudo y se construye el buffer para cada contexto: si hay versión a su
 * frecuencia (44,1 o 48 kHz) se usa esa y si no, se remuestrea lineal (a 250 ms de impulso no se oye).
 *
 * La carga arranca al cargar este archivo (diez WAV de 24 KB). Mientras no han llegado, el ampli
 * sigue con los biquads de siempre; cuando llegan, el ampli compartido se reconstruye una vez
 * (getSharedGuitarVoiceAmp).
 *
 * Knobs: window.PANTALLA_GUITARRA_GRABADA = false (vuelve a los biquads) ·
 *        window.PANTALLA_GUITARRA_FORZADA = 'v30-mordida' (la misma en todos los géneros, para A/B).
 */
(function () {
  'use strict';

  const CARPETA = 'assets/impulses/guitarra/';
  const CLAVES = ['v30-clasica', 'v30-mordida', 'v30-equilibrada', 'v30-dv77', 'rockdriver-v30'];
  // Qué pantalla lleva cada género. Solo la familia rock: el resto de guitarras (country, reggae,
  // blues, funk…) viven de otros amplis y otras pantallas, y ahí los biquads no molestan.
  const PANTALLA_POR_GENERO = {
    metal: 'v30-clasica',       // Mesa + V30: thrash
    hardrock: 'v30-mordida',    // presencia y mordida: crossover, rock alternativo británico
    funkrock: 'v30-mordida',
    rock: 'v30-equilibrada',    // alternativo californiano: plana, abierta
    punk: 'v30-dv77',           // medios adelante, áspera
    grunge: 'rockdriver-v30',   // oscura y pesada
  };

  const muestrasPorClave = new Map();   // clave → { 44100: Float32Array, 48000: Float32Array }
  const buffersPorContexto = new WeakMap();   // ctx → Map(clave → AudioBuffer)
  let cargando = false;
  let lista = false;

  function leerWavPcm16(arrayBuffer) {
    const vista = new DataView(arrayBuffer);
    let posicion = 12;
    let tasa = 44100;
    let canales = 1;
    while (posicion + 8 <= vista.byteLength) {
      const nombre = String.fromCharCode(vista.getUint8(posicion), vista.getUint8(posicion + 1),
        vista.getUint8(posicion + 2), vista.getUint8(posicion + 3));
      const tamano = vista.getUint32(posicion + 4, true);
      if (nombre === 'fmt ') {
        canales = vista.getUint16(posicion + 10, true);
        tasa = vista.getUint32(posicion + 12, true);
      } else if (nombre === 'data') {
        const total = Math.floor(tamano / 2 / canales);
        const muestras = new Float32Array(total);
        for (let i = 0; i < total; i += 1) muestras[i] = vista.getInt16(posicion + 8 + i * 2 * canales, true) / 32768;
        return { tasa, muestras };
      }
      posicion += 8 + tamano + (tamano % 2);
    }
    return null;
  }

  async function cargar() {
    if (cargando || lista || typeof fetch !== 'function') return;
    cargando = true;
    try {
      await Promise.all(CLAVES.flatMap((clave) => ['44', '48'].map(async (sufijo) => {
        const respuesta = await fetch(`${CARPETA}${clave}-${sufijo}.wav`);
        if (!respuesta.ok) throw new Error(`${clave}-${sufijo}: HTTP ${respuesta.status}`);
        const leido = leerWavPcm16(await respuesta.arrayBuffer());
        if (!leido) throw new Error(`${clave}-${sufijo}: WAV ilegible`);
        const porTasa = muestrasPorClave.get(clave) || {};
        porTasa[leido.tasa] = leido.muestras;
        muestrasPorClave.set(clave, porTasa);
      })));
      lista = true;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'PantallaDeGuitarra.cargar');
    } finally {
      cargando = false;
    }
  }

  function claveParaGenero(genero) {
    if (window.PANTALLA_GUITARRA_GRABADA === false) return null;
    const forzada = String(window.PANTALLA_GUITARRA_FORZADA || '');
    if (forzada && CLAVES.includes(forzada)) return forzada;
    // La cara manda (2026-10-31): la guitarra de banda en fusión no tenía pantalla, porque esta tabla es por género, y
    // salía por los biquads: 11 dB menos de mordida en 2-5 kHz y 6 de más en medios que una banda real.
    const receta = window.getActiveSongRecipe?.();
    const deLaCara = receta?.pantalla;
    if (CLAVES.includes(deLaCara)) return deLaCara;
    // Sin pantalla declarada, la del ampli de la cara (10-31): electro-rage y raiz-tribal de fusión declaran
    // `ampFamily: 'metal'` y salían por biquads como crossover-rage antes de su arreglo. Va DETRÁS del
    // género para no cambiar las caras de rock que llevan otro ampli (pesado = grunge sobre rock).
    return PANTALLA_POR_GENERO[String(genero || '').toLowerCase()]
      || PANTALLA_POR_GENERO[String(receta?.ampFamily || '').toLowerCase()] || null;
  }

  function remuestrear(muestras, tasaOrigen, tasaDestino) {
    const largo = Math.max(1, Math.round(muestras.length * tasaDestino / tasaOrigen));
    const salida = new Float32Array(largo);
    const paso = tasaOrigen / tasaDestino;
    for (let i = 0; i < largo; i += 1) {
      const x = i * paso;
      const i0 = Math.floor(x);
      const fraccion = x - i0;
      const a = muestras[i0] || 0;
      const b = muestras[i0 + 1] || 0;
      salida[i] = a + (b - a) * fraccion;
    }
    return salida;
  }

  function escalarAUnidadEnMedios(muestras, tasa) {
    let suma = 0;
    let cuantas = 0;
    for (let frecuencia = 500; frecuencia <= 1500; frecuencia += 100) {
      let real = 0;
      let imaginaria = 0;
      const omega = 2 * Math.PI * frecuencia / tasa;
      for (let n = 0; n < muestras.length; n += 1) {
        real += muestras[n] * Math.cos(omega * n);
        imaginaria -= muestras[n] * Math.sin(omega * n);
      }
      suma += Math.sqrt(real * real + imaginaria * imaginaria);
      cuantas += 1;
    }
    const magnitud = suma / Math.max(1, cuantas);
    if (!(magnitud > 1e-6)) return muestras;
    const escalada = new Float32Array(muestras.length);
    for (let n = 0; n < muestras.length; n += 1) escalada[n] = muestras[n] / magnitud;
    return escalada;
  }

  /** AudioBuffer de la pantalla `clave` para este contexto, o null si aún no ha llegado. */
  function bufferPara(ctx, clave) {
    if (!ctx || !clave || !lista) return null;
    let delContexto = buffersPorContexto.get(ctx);
    if (!delContexto) { delContexto = new Map(); buffersPorContexto.set(ctx, delContexto); }
    if (delContexto.has(clave)) return delContexto.get(clave);
    const porTasa = muestrasPorClave.get(clave);
    if (!porTasa) return null;
    const tasa = Number(ctx.sampleRate) || 44100;
    let muestras = porTasa[tasa];
    if (!muestras) {
      const tasaCercana = Math.abs(tasa - 48000) < Math.abs(tasa - 44100) ? 48000 : 44100;
      muestras = remuestrear(porTasa[tasaCercana], tasaCercana, tasa);
    }
    // GANANCIA UNIDAD EN LOS MEDIOS: la pantalla sustituye a un lowpass que deja pasar los medios a
    // 0 dB, así que el impulso se escala para que su respuesta media entre 500 y 1500 Hz sea 1. Sin
    // esto, cambiar a la pantalla grabada subía o bajaba la guitarra entera según el impulso.
    muestras = escalarAUnidadEnMedios(muestras, tasa);
    try {
      const buffer = ctx.createBuffer(1, muestras.length, tasa);
      buffer.copyToChannel(muestras, 0);
      delContexto.set(clave, buffer);
      return buffer;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'PantallaDeGuitarra.bufferPara');
      return null;
    }
  }

  // LA GANANCIA DE METAL SE HACE EN DOS ETAPAS (2026-10-30, el usuario: «mis guitarras metaleras no suenan como las de
  // [mis tres referencias de thrash y groove metal]… sin fuerza y flojas»). Medido: la rítmica sola ya tenía mordida y anchura, pero su
  // distorsión era FINA —planitud 1-4 kHz 0,67 sola y 0,46 en la mezcla, frente a 0,86-0,95 en las referencias—: un solo
  // WaveShaper deja los armónicos sueltos. Un ampli de metal encadena etapas y lleva delante un empuje de medios (el
  // Tube Screamer: joroba hacia 720 Hz) que aprieta el grave y espesa la saturación. Aquí: joroba antes de la primera
  // etapa y una segunda etapa, con su paso de banda entre medias para que el grave no se intermodule ni suba el gremlin.
  // LA SOLISTA NO ES LA RÍTMICA (2026-11-04, «chirrían las guitarras lead… siempre la misma voz»). Medida sola, la
  // solista tenía 2-3 kHz por encima de 1-2 kHz (−4,7 frente a −8,2 dB) y el centroide en 2,6-3 kHz toque lo que
  // toque: chisporroteo, no nota. Pasaba por estas mismas etapas, pensadas para que el power chord muerda (vaciado de
  // medios, mordida a 2 kHz, pantalla a 5,5 kHz). Una solista de metal canta por los medios: joroba más arriba
  // (900 Hz), segunda etapa más suave (sustain sin fizz), SIN vaciar los medios, sin mordida y la pantalla más
  // cerrada (4,3 kHz). La voz por sección (wah a medio pedal, eco) la pone pedalera-de-la-solista.js.
  // EL MANDO DE PRESENCIA (2026-11-07, «mira lo de la presencia de 2,8-5,6 kHz»). Separadas con demucs, nuestra
  // mezcla de thrash y ocho referencias de metal: la guitarra, frente a sus propios medios de 350-1400 Hz, iba −2,7 dB en
  // 1,4-2,8 kHz y −6,0 en 2,8-5,6 kHz; las referencias, +0,3 y −1,9. Era la mitad del hueco de presencia de la mezcla
  // (−2,9 dB). Un cabezal de metal lleva ese mando detrás de las previas: un pico ancho hacia 3,5 kHz. Con +6, 2,8-5,6
  // pasaba de largo (+1,5 sobre las referencias) y 5,6-11 kHz solo subía 1 dB, sin chisporroteo; +4 queda en ellas.
  // Doom no: es la cara oscura a propósito. La solista tampoco: canta por los medios (ver arriba).
  const ALTA_GANANCIA_POR_GENERO = {
    metal: { joroba: 6, jorobaHz: 720, empuje: 2.2, segundaEtapa: 40, cierre: 5500, vaciado: -4, mordida: 3, presencia: 4 },
    'metal:doom': { joroba: 6, jorobaHz: 720, empuje: 2.2, segundaEtapa: 40, cierre: 5500, vaciado: -4, mordida: 3, presencia: 0 },
    'metal:solista': { joroba: 7, jorobaHz: 900, empuje: 1.6, segundaEtapa: 26, cierre: 4300, vaciado: 0, mordida: -2, presencia: 0 },
  };
  function claveDeAltaGanancia(genero, pista) {
    const clave = String(genero || '').toLowerCase();
    if (clave === 'metal' && window.PedaleraDeLaSolista?.esSolistaDeMetal?.(pista)) return 'metal:solista';
    // Clave propia (no solo el ajuste): el ampli compartido se reconstruye al cambiar de clave, y de doom a thrash
    // dentro de metal se quedaría con el mando de la cara anterior.
    if (clave === 'metal' && window.getActiveSongRecipe?.()?.name === 'doom') return 'metal:doom';
    return clave;
  }
  function etapasDeAltaGanancia(ctx, genero, makeCurve, pista) {
    const clave = claveDeAltaGanancia(genero, pista);
    const ajuste = ALTA_GANANCIA_POR_GENERO[clave];
    if (!ajuste || !makeCurve) return null;
    const joroba = ctx.createBiquadFilter();
    joroba.type = 'peaking'; joroba.frequency.value = ajuste.jorobaHz; joroba.Q.value = 0.8; joroba.gain.value = ajuste.joroba;
    const entreEtapasGraves = ctx.createBiquadFilter();
    entreEtapasGraves.type = 'highpass'; entreEtapasGraves.frequency.value = 160; entreEtapasGraves.Q.value = 0.7;
    const entreEtapasAgudos = ctx.createBiquadFilter();
    entreEtapasAgudos.type = 'lowpass'; entreEtapasAgudos.frequency.value = 7000; entreEtapasAgudos.Q.value = 0.7;
    const empuje = ctx.createGain();
    empuje.gain.value = ajuste.empuje;
    const segunda = (window._audioPool && window._audioPool.shaperDeVoz) ? window._audioPool.shaperDeVoz(ctx) : ctx.createWaveShaper();
    segunda.curve = makeCurve(ajuste.segundaEtapa);
    segunda.oversample = window.oversampleDeVoz?.('4x') ?? '2x';   // tope 2x (12-10): el 4x quedaba a −89 dB
    // …Y DETRÁS, LA PANTALLA CERRADA: separada con demucs, la guitarra de las referencias tiene su 8-16 kHz a −42/−45 dB
    // de su total y la nuestra a −24/−27 (y la segunda etapa lo subía 3 dB más): chisporroteo de plástico. Un 4x12 real
    // apenas da nada por encima de 6 kHz; dos polos más a 5,5 kHz (24 dB/oct con los de la pantalla).
    const pantallaCerrada = [ctx.createBiquadFilter(), ctx.createBiquadFilter()];
    // Butterworth, y en dB como lee Web Audio: 0,6 a secas era una Q de 1,07 por etapa, +3,4 dB a 5,5 kHz entre las dos.
    const qButterworthEnDb = 20 * Math.log10(Math.SQRT1_2);
    pantallaCerrada.forEach((filtro) => { filtro.type = 'lowpass'; filtro.frequency.value = ajuste.cierre; filtro.Q.value = qButterworthEnDb; });
    entreEtapasGraves.connect(entreEtapasAgudos); entreEtapasAgudos.connect(empuje); empuje.connect(segunda);
    // EL TONESTACK QUE FALTABA (2026-11-03, «falta consistencia», con dos referencias de metal de los 90). La joroba de 720 Hz va
    // ANTES de distorsionar —espesa la saturación, es su trabajo—, pero en un ampli de metal la señal ya distorsionada
    // pasa después por graves/medios/agudos, que vacían los medios. Aquí no había nada detrás y la joroba llegaba a la
    // salida. Medido en la rítmica sola, relativo a su 180 Hz-11 kHz: 350-1400 Hz −6,3/−6,4 y 1,4-2,8 kHz −6,6; las
    // guitarras de tres temas de referencia (demucs), −7,9..−9,2 y −4,1..−5,2. Medios de caja y poca mordida.
    const vaciadoDeMedios = ctx.createBiquadFilter();
    vaciadoDeMedios.type = 'peaking'; vaciadoDeMedios.frequency.value = 650; vaciadoDeMedios.Q.value = 0.8; vaciadoDeMedios.gain.value = ajuste.vaciado;
    const mordida = ctx.createBiquadFilter();
    mordida.type = 'peaking'; mordida.frequency.value = 2000; mordida.Q.value = 1; mordida.gain.value = ajuste.mordida;
    const presencia = ctx.createBiquadFilter();
    presencia.type = 'peaking'; presencia.frequency.value = 3500; presencia.Q.value = 0.8; presencia.gain.value = ajuste.presencia || 0;
    segunda.connect(vaciadoDeMedios); vaciadoDeMedios.connect(mordida); mordida.connect(presencia);
    presencia.connect(pantallaCerrada[0]); pantallaCerrada[0].connect(pantallaCerrada[1]);
    return { genero: clave, joroba, entrada: entreEtapasGraves, salida: pantallaCerrada[1], nodos: [joroba, entreEtapasGraves, entreEtapasAgudos, empuje, segunda, vaciadoDeMedios, mordida, presencia, ...pantallaCerrada] };
  }

  // Qué etapas le tocan a esta pista en este género (null = ninguna): el ampli compartido lo compara con las que
  // montó para saber si tiene que reconstruirse (la solista y la rítmica de metal llevan etapas distintas).
  function generoDeAltaGanancia(genero, pista) {
    const clave = claveDeAltaGanancia(genero, pista);
    return ALTA_GANANCIA_POR_GENERO[clave] ? clave : null;
  }

  window.PantallaDeGuitarra = {
    etapasDeAltaGanancia,
    generoDeAltaGanancia,
    cargar,
    claveParaGenero,
    bufferPara,
    estaLista: () => lista,
    PANTALLA_POR_GENERO,
  };
  cargar();
})();
