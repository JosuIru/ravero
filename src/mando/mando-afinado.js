/**
 * MANDO MÓVIL — EL AFINADOR DE LAS GRABACIONES (2026-10-02)
 * ===========================================================
 * Las grabaciones largas del móvil (mando-pistas.js) son minutos de voz: no tienen UN tono, como
 * los pads de voz (mando-voz.js, que se suben o bajan enteros), sino una nota detrás de otra. Para
 * afinarlas hay que hacerlo NOTA A NOTA, sin cambiar la duración:
 *
 *   1. EL TONO, cada 10 ms (YIN, sobre una copia a 8 kHz, que para el tono de una voz sobra y
 *      cuesta muchísimo menos). Donde no hay tono (silencio, eses, ruido) la grabación se deja como está.
 *   2. LA NOTA A LA QUE VA: la de la escala que suena más cercana. Con un poco de pereza para
 *      cambiar de nota (un vibrato o una nota a medio camino no salta de una a otra).
 *   3. EL ARREGLO (TD-PSOLA): se cortan granos de dos periodos centrados cada periodo de la voz y se
 *      vuelven a pegar más juntos (sube) o más separados (baja), en el mismo sitio del tiempo.
 *
 * Dos maneras: «suave» llega a la nota en unos 60 ms (la voz se oye tuya, más afinada) y «tope»
 * salta al instante (el efecto de autotune de la radio). Es una cuenta de segundos para una pista
 * de minutos: va en un HILO APARTE, como el estirado de las voces.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, el hilo no existe hasta que se afina la primera grabación.
 */
(function () {
  'use strict';

  const FRECUENCIA_DEL_TONO = 8000;    // la copia donde se busca el tono (sobra para el tono de una voz)
  const PASO_DEL_TONO_S = 0.01;
  const VENTANA_DEL_TONO_S = 0.022;
  const TONO_MINIMO_HZ = 70;
  const TONO_MAXIMO_HZ = 1000;
  const UMBRAL_YIN = 0.15;             // por debajo, la onda se repite: hay tono
  const NIVEL_MINIMO = 0.008;          // RMS: por debajo es silencio
  const PEREZA_DE_NOTA = 0.7;          // semitonos: lo que hay que alejarse de la nota para cambiar de nota
  const RETOQUE_SUAVE_S = 0.06;
  const PERIODO_SIN_TONO_S = 0.005;    // los granos donde no hay tono (no se mueven: solo se copian)
  const PESO_MINIMO = 0.25;            // el reparto de los granos nunca divide por casi cero

  /**
   * `canales` (Float32Array a `frecuencia`) afinados a `clases` (las notas de la escala, de 0 a 11).
   * `retoque`: segundos que tarda en llegar a la nota (0 = al instante). Devuelve canales nuevos.
   */
  function afinar(canales, frecuencia, clases, retoque) {
    const largo = canales[0].length;
    // 1. EL TONO, en una copia mono a ~8 kHz.
    const salto = Math.max(1, Math.round(frecuencia / FRECUENCIA_DEL_TONO));
    const frecuenciaBaja = frecuencia / salto;
    const bajo = new Float32Array(Math.floor(largo / salto));
    for (let k = 0; k < bajo.length; k += 1) {
      let suma = 0;
      for (let i = k * salto; i < (k + 1) * salto; i += 1) for (const canal of canales) suma += canal[i];
      bajo[k] = suma / (salto * canales.length);
    }
    const paso = Math.round(PASO_DEL_TONO_S * frecuenciaBaja);
    const ventana = Math.round(VENTANA_DEL_TONO_S * frecuenciaBaja);
    const retrasoMinimo = Math.floor(frecuenciaBaja / TONO_MAXIMO_HZ);
    const retrasoMaximo = Math.ceil(frecuenciaBaja / TONO_MINIMO_HZ);
    const diferencias = new Float32Array(retrasoMaximo + 2);
    const tramos = Math.max(0, Math.floor((bajo.length - ventana - retrasoMaximo - 1) / paso));
    const notas = new Float32Array(tramos).fill(NaN); // nota MIDI con decimales; NaN = sin tono
    for (let t = 0; t < tramos; t += 1) {
      const inicio = t * paso;
      let energia = 0;
      for (let i = inicio; i < inicio + ventana; i += 1) energia += bajo[i] * bajo[i];
      if (Math.sqrt(energia / ventana) < NIVEL_MINIMO) continue;
      let acumulada = 0;
      let elegido = -1;
      for (let retraso = 1; retraso <= retrasoMaximo + 1; retraso += 1) {
        let suma = 0;
        for (let i = inicio; i < inicio + ventana; i += 2) { // una de cada dos: el tono sale igual y cuesta la mitad
          const resta = bajo[i] - bajo[i + retraso];
          suma += resta * resta;
        }
        acumulada += suma;
        diferencias[retraso] = acumulada > 0 ? (suma * retraso) / acumulada : 1;
      }
      for (let retraso = Math.max(2, retrasoMinimo); retraso <= retrasoMaximo; retraso += 1) {
        if (diferencias[retraso] < UMBRAL_YIN) {
          while (retraso < retrasoMaximo && diferencias[retraso + 1] < diferencias[retraso]) retraso += 1;
          elegido = retraso;
          break;
        }
      }
      if (elegido < 0) continue;
      const antes = diferencias[elegido - 1];
      const despues = diferencias[elegido + 1];
      const curva = antes + despues - 2 * diferencias[elegido];
      const exacto = curva > 0 ? elegido + (antes - despues) / (2 * curva) : elegido;
      notas[t] = 69 + 12 * Math.log2(frecuenciaBaja / exacto / 440);
    }
    // 2. CUÁNTO MOVER CADA TRAMO (en proporción de frecuencia): la nota de la escala más cercana,
    // con pereza para cambiar y con el retoque como tiempo de llegada.
    const proporciones = new Float32Array(tramos).fill(1);
    const seguimiento = retoque > 0 ? 1 - Math.exp(-PASO_DEL_TONO_S / retoque) : 1;
    let destino = null;
    let correccion = 0;
    for (let t = 0; t < tramos; t += 1) {
      const vecinas = [notas[t - 1], notas[t], notas[t + 1]].filter((nota) => !Number.isNaN(nota));
      if (Number.isNaN(notas[t]) || vecinas.length < 2) {
        destino = null;
        continue;
      }
      const nota = vecinas.sort((a, b) => a - b)[Math.floor(vecinas.length / 2)]; // la mediana: un tramo raro no manda
      if (destino === null || Math.abs(nota - destino) > PEREZA_DE_NOTA) {
        let mejor = null;
        for (let octava = Math.floor(nota / 12) - 1; octava <= Math.floor(nota / 12) + 1; octava += 1) {
          for (const clase of clases) {
            const candidata = octava * 12 + clase;
            if (mejor === null || Math.abs(candidata - nota) < Math.abs(mejor - nota)) mejor = candidata;
          }
        }
        const empieza = destino === null;
        destino = mejor;
        if (empieza) correccion = destino - nota; // una nota que arranca, ya afinada
      }
      correccion += (destino - nota - correccion) * seguimiento;
      proporciones[t] = Math.pow(2, correccion / 12);
    }
    // 3. EL ARREGLO: marcas de análisis cada periodo de la voz; las de síntesis, cada periodo / proporción.
    const muestrasPorTramo = paso * salto;
    const tramoDe = (muestra) => Math.min(tramos - 1, Math.max(0, Math.floor(muestra / muestrasPorTramo)));
    const periodoSinTono = Math.round(PERIODO_SIN_TONO_S * frecuencia);
    const marcas = [];
    for (let muestra = 0; muestra < largo;) {
      const t = tramoDe(muestra);
      const conTono = tramos > 0 && !Number.isNaN(notas[t]) && proporciones[t] !== 1;
      const periodo = conTono ? Math.max(8, Math.round(frecuencia / (440 * Math.pow(2, (notas[t] - 69) / 12)))) : periodoSinTono;
      marcas.push(muestra, periodo, conTono ? proporciones[t] : 1);
      muestra += periodo;
    }
    const salidas = canales.map(() => new Float32Array(largo));
    const pesos = new Float32Array(largo);
    const campanas = new Map(); // periodo → la campana de dos periodos (un coseno por muestra era lo que más costaba)
    let cual = 0;
    for (let sintesis = 0; sintesis < largo;) {
      while (cual + 3 < marcas.length && Math.abs(marcas[cual + 3] - sintesis) <= Math.abs(marcas[cual] - sintesis)) cual += 3;
      const centro = marcas[cual];
      const periodo = marcas[cual + 1];
      let campana = campanas.get(periodo);
      if (!campana) {
        campana = new Float32Array(2 * periodo + 1);
        for (let i = -periodo; i <= periodo; i += 1) campana[i + periodo] = 0.5 + 0.5 * Math.cos((Math.PI * i) / periodo);
        campanas.set(periodo, campana);
      }
      const desde = Math.max(-periodo, -centro, -sintesis);
      const hasta = Math.min(periodo, largo - 1 - centro, largo - 1 - sintesis);
      for (let c = 0; c < canales.length; c += 1) {
        const entrada = canales[c];
        const salida = salidas[c];
        for (let i = desde; i <= hasta; i += 1) salida[sintesis + i] += entrada[centro + i] * campana[i + periodo];
      }
      for (let i = desde; i <= hasta; i += 1) pesos[sintesis + i] += campana[i + periodo];
      sintesis += Math.max(4, Math.round(periodo / marcas[cual + 2]));
    }
    for (let c = 0; c < salidas.length; c += 1) {
      const salida = salidas[c];
      for (let i = 0; i < largo; i += 1) salida[i] /= pesos[i] > PESO_MINIMO ? pesos[i] : PESO_MINIMO;
    }
    return salidas;
  }

  // EN UN HILO APARTE: se monta la primera vez, con el código de `afinar` tal cual.
  let hilo = null;
  let siguientePedido = 0;
  const pedidos = new Map(); // id → { resolver, rechazar }
  function afinarAparte(canales, frecuencia, clases, retoque) {
    try {
      if (!hilo) montarHilo();
    } catch (e) {
      return Promise.reject(e);
    }
    return new Promise((resolver, rechazar) => {
      siguientePedido += 1;
      pedidos.set(siguientePedido, { resolver: resolver, rechazar: rechazar });
      const copias = canales.map((canal) => canal.slice());
      hilo.postMessage({ id: siguientePedido, canales: copias, frecuencia: frecuencia, clases: clases, retoque: retoque }, copias.map((copia) => copia.buffer));
    });
  }
  function montarHilo() {
    const constantes = { FRECUENCIA_DEL_TONO, PASO_DEL_TONO_S, VENTANA_DEL_TONO_S, TONO_MINIMO_HZ, TONO_MAXIMO_HZ, UMBRAL_YIN, NIVEL_MINIMO, PEREZA_DE_NOTA, PERIODO_SIN_TONO_S, PESO_MINIMO };
    const fuente = Object.keys(constantes).map((nombre) => 'const ' + nombre + '=' + constantes[nombre] + ';').join('') + afinar.toString()
      + ';onmessage=(e)=>{const d=e.data;const r=afinar(d.canales,d.frecuencia,d.clases,d.retoque);postMessage({id:d.id,canales:r},r.map((c)=>c.buffer));};';
    hilo = new Worker(URL.createObjectURL(new Blob([fuente], { type: 'text/javascript' })));
    hilo.onmessage = (evento) => {
      const pedido = pedidos.get(evento.data.id);
      pedidos.delete(evento.data.id);
      if (pedido) pedido.resolver(evento.data.canales);
    };
    hilo.onerror = (evento) => {
      for (const pedido of pedidos.values()) pedido.rechazar(new Error(evento.message || 'el hilo del afinador ha fallado'));
      pedidos.clear();
      if (hilo) hilo.terminate();
      hilo = null; // el siguiente pedido monta uno nuevo
    };
  }

  /** Cuánto tarda en llegar a la nota cada manera; undefined si no es una manera de afinar. */
  function retoqueDe(manera) {
    return manera === 'suave' ? RETOQUE_SUAVE_S : manera === 'tope' ? 0 : undefined;
  }

  // Las afinadas se guardan (afinar minutos de voz cuesta un par de segundos), pero pocas: una pista
  // de minutos afinada son decenas de MB. Por grabación, manera y escala: otra escala, otra afinada.
  const AFINADAS_GUARDADAS = 2;
  const afinadas = new Map(); // llave → AudioBuffer, la más reciente al final
  const afinando = new Map();  // llave → promesa: varios toques seguidos de un pad esperan al mismo afinado
  const numeroDelOrigen = new WeakMap(); // buffer → número: un archivo cambiado en el disco es otro buffer
  let siguienteOrigen = 0;

  /**
   * `buffer` afinado a la escala que suena, de la `manera` pedida; tal cual si no hay escala o falla.
   * `semitonos`: lo que se moverá después al sonar (grave o aguda, una quinta): se afina a la escala
   * movida al revés, para que tras moverla quede en la que suena.
   */
  function afinada(ctx, clave, buffer, manera, semitonos) {
    const retoque = retoqueDe(manera);
    const voz = window.MandoMovil && window.MandoMovil.voz;
    const viva = voz && typeof voz.escala === 'function' ? voz.escala() : null;
    if (retoque === undefined || !viva) return Promise.resolve(buffer);
    const desplazamiento = Number(semitonos) || 0;
    const clases = Array.from(new Set(viva.grados.map((grado) => (((viva.tonica + grado - desplazamiento) % 12) + 12) % 12))).sort((a, b) => a - b);
    if (!numeroDelOrigen.has(buffer)) numeroDelOrigen.set(buffer, (siguienteOrigen += 1));
    const llave = clave + '|' + numeroDelOrigen.get(buffer) + '|' + manera + '|' + clases.join();
    const guardada = afinadas.get(llave);
    if (guardada) {
      afinadas.delete(llave);
      afinadas.set(llave, guardada);
      return Promise.resolve(guardada);
    }
    if (afinando.has(llave)) return afinando.get(llave);
    const promesa = afinarDeVerdad(ctx, llave, buffer, clases, retoque).finally(() => afinando.delete(llave));
    afinando.set(llave, promesa);
    return promesa;
  }

  async function afinarDeVerdad(ctx, llave, buffer, clases, retoque) {
    try {
      const canales = [];
      for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) canales.push(buffer.getChannelData(canal));
      const hecho = window.MandoMovil.afinado.afinarAparte
        ? await afinarAparte(canales, buffer.sampleRate, clases, retoque)
        : afinar(canales, buffer.sampleRate, clases, retoque);
      const resultado = ctx.createBuffer(hecho.length, buffer.length, buffer.sampleRate);
      hecho.forEach((datos, canal) => resultado.copyToChannel(datos, canal));
      afinadas.set(llave, resultado);
      while (afinadas.size > AFINADAS_GUARDADAS) afinadas.delete(afinadas.keys().next().value);
      return resultado;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'afinar una grabación del mando');
      return buffer; // mejor sin afinar que callada
    }
  }

  // Cuelga del MandoMovil que crea el puente: sin global nuevo.
  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente) return;
    puente.afinado = { afinar: afinar, afinada: afinada, retoqueDe: retoqueDe };
    if ('Worker' in window && 'Blob' in window) puente.afinado.afinarAparte = afinarAparte; // sin hilos, se afina en el acto
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
