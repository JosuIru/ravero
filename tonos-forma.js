/**
 * TONOS: LA FORMA — cortar un tono de una canción ya grabada (2026-09-25).
 * ============================================================================
 * La usan los dos caminos de tonos.html: el INSTANTÁNEO (corta de una base pregrabada con el motor
 * en Node, scripts/build/render-bases-tonos.js) y el de COMPONER DESDE CERO (src/motor/tonos-ui.js,
 * que graba en el aparato). build-motor.js la mete EN LÍNEA en la página: el camino instantáneo no
 * espera a que cargue el motor.
 *
 * Reglas de corte (heredadas de tonos-ui, medidas el 2026-09-24):
 *   - La ventana se cuadra a COMPASES: el móvil repite la llamada en bucle y un corte a mitad de
 *     tiempo tropieza. Un mensaje más corto que un compás se corta en seco con salida suave.
 *   - Dónde cortar (zona): 'fuerte' = el primer compás que llega al 70 % del más fuerte (la intro
 *     es lo que menos suena: jazz −35 dB de media en sus primeros 20 s); 'intensa' = la ventana que
 *     más suena; 'tranquila' = la que menos, sin caer en silencios.
 *   - Crecida (alarma por defecto): sube del 25 % al pleno en los primeros N segundos. No en todo el
 *     archivo: el móvil lo repite y cada vuelta volvería a empezar bajito.
 *   - Pico a −1 dBFS.
 *
 * Namespace de la página: window.TonosForma = { TIPOS, darForma, codificarWav, ANIMOS, animoDeCara }.
 */
(function () {
  'use strict';

  const TIPOS = {
    llamada: { nombre: 'Llamada', segundos: 20, minimo: 8, maximo: 40, salida: 1.0, crecida: 0, zona: 'fuerte' },
    mensaje: { nombre: 'Mensaje', segundos: 3, minimo: 1, maximo: 6, salida: 0.35, crecida: 0, zona: 'intensa' },
    alarma: { nombre: 'Alarma', segundos: 30, minimo: 15, maximo: 45, salida: 1.0, crecida: 8, zona: 'fuerte' },
  };
  const UMBRAL_DE_ENERGIA = 0.7;
  const PICO_FINAL = 0.89;            // −1 dBFS
  const SUELO_DE_LA_CRECIDA = 0.25;

  function energiaPorCompas(buffer, muestrasPorCompas) {
    const canales = [];
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) canales.push(buffer.getChannelData(canal));
    const total = Math.floor(buffer.length / muestrasPorCompas);
    const energias = [];
    for (let compas = 0; compas < total; compas += 1) {
      let suma = 0;
      const inicio = compas * muestrasPorCompas;
      for (let muestra = inicio; muestra < inicio + muestrasPorCompas; muestra += 4) {
        for (const datos of canales) suma += datos[muestra] * datos[muestra];
      }
      energias.push(Math.sqrt(suma / ((muestrasPorCompas / 4) * canales.length)));
    }
    return energias;
  }

  function sumaDeVentana(energias, desde, largo) {
    let suma = 0;
    for (let indice = desde; indice < desde + largo; indice += 1) suma += energias[indice] || 0;
    return suma;
  }

  function compasDeInicio(energias, compases, zona) {
    const ultimoPosible = Math.max(0, energias.length - compases);
    if (zona === 'intensa' || zona === 'tranquila') {
      const mediaGeneral = energias.reduce((suma, energia) => suma + energia, 0) / Math.max(1, energias.length);
      let mejor = null;
      for (let desde = 0; desde <= ultimoPosible; desde += 1) {
        const media = sumaDeVentana(energias, desde, compases) / compases;
        // "Tranquila" no es "en silencio": la ventana tiene que tener música.
        if (zona === 'tranquila' && media < 0.35 * mediaGeneral) continue;
        if (mejor === null || (zona === 'intensa' ? media > mejor.media : media < mejor.media)) mejor = { desde, media };
      }
      if (mejor) return mejor.desde;
    }
    const maximo = Math.max(...energias, 1e-9);
    let desde = energias.findIndex((energia, indice) => indice > 0 && energia >= UMBRAL_DE_ENERGIA * maximo);
    if (desde < 0) desde = 0;
    return Math.min(desde, ultimoPosible);
  }

  /**
   * @param buffer   AudioBuffer (o algo con numberOfChannels, sampleRate, length, getChannelData)
   * @param tempo    BPM de la canción
   * @param opciones { tipo, segundos, crecida (s), zona: 'fuerte'|'intensa'|'tranquila' }
   * @returns { canales, frecuencia, segundos, compases, desdeSegundo }
   */
  function darForma(buffer, tempo, opciones) {
    const tipo = TIPOS[opciones && opciones.tipo] || TIPOS.llamada;
    const segundosPedidos = Math.max(tipo.minimo, Math.min(tipo.maximo, Number(opciones && opciones.segundos) || tipo.segundos));
    const crecida = Math.max(0, Number(opciones && opciones.crecida !== undefined ? opciones.crecida : tipo.crecida) || 0);
    const zona = (opciones && opciones.zona) || tipo.zona;
    const frecuencia = buffer.sampleRate;
    const segundosPorCompas = 4 * 60 / (Number(tempo) || 120);
    const muestrasPorCompas = Math.round(segundosPorCompas * frecuencia);
    const energias = energiaPorCompas(buffer, muestrasPorCompas);
    // Compases enteros que caben; si el tono es más corto que un compás (mensajes), un compás que
    // luego se recorta a los segundos pedidos.
    const compases = Math.max(1, Math.min(energias.length, Math.floor(segundosPedidos / segundosPorCompas)));
    const desde = compasDeInicio(energias, compases, zona);
    const primeraMuestra = desde * muestrasPorCompas;
    const muestrasPedidas = segundosPedidos < segundosPorCompas
      ? Math.round(segundosPedidos * frecuencia)   // mensaje más corto que un compás: se corta en seco
      : compases * muestrasPorCompas;              // compases enteros: el bucle no tropieza
    const totalDeMuestras = Math.min(muestrasPedidas, buffer.length - primeraMuestra);
    const muestrasDeEntrada = Math.round(0.012 * frecuencia);
    const muestrasDeSalida = Math.min(Math.round(tipo.salida * frecuencia), Math.floor(totalDeMuestras / 3));
    const muestrasDeCrecida = Math.min(Math.round(crecida * frecuencia), Math.floor(totalDeMuestras * 0.6));
    const canales = [];
    let pico = 0;
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const origen = buffer.getChannelData(canal);
      const destino = new Float32Array(totalDeMuestras);
      for (let muestra = 0; muestra < totalDeMuestras; muestra += 1) {
        let ganancia = 1;
        if (muestra < muestrasDeEntrada) ganancia *= muestra / muestrasDeEntrada;
        const restantes = totalDeMuestras - muestra;
        if (restantes < muestrasDeSalida) ganancia *= restantes / muestrasDeSalida;
        if (muestrasDeCrecida > 0 && muestra < muestrasDeCrecida) {
          const avance = muestra / muestrasDeCrecida;
          ganancia *= SUELO_DE_LA_CRECIDA + (1 - SUELO_DE_LA_CRECIDA) * avance * avance;
        }
        const valor = origen[primeraMuestra + muestra] * ganancia;
        destino[muestra] = valor;
        if (Math.abs(valor) > pico) pico = Math.abs(valor);
      }
      canales.push(destino);
    }
    const ajuste = pico > 0 ? PICO_FINAL / pico : 1;
    for (const datos of canales) for (let muestra = 0; muestra < datos.length; muestra += 1) datos[muestra] *= ajuste;
    return { canales, frecuencia, segundos: totalDeMuestras / frecuencia, compases, desdeSegundo: primeraMuestra / frecuencia };
  }

  /** WAV PCM de 16 bits: lo que aceptan los tonos de Android sin conversión. */
  function codificarWav(canales, frecuencia) {
    const numeroDeCanales = canales.length;
    const muestras = canales[0].length;
    const bytesDeDatos = muestras * numeroDeCanales * 2;
    const vista = new DataView(new ArrayBuffer(44 + bytesDeDatos));
    const escribirTexto = (posicion, texto) => { for (let indice = 0; indice < texto.length; indice += 1) vista.setUint8(posicion + indice, texto.charCodeAt(indice)); };
    escribirTexto(0, 'RIFF'); vista.setUint32(4, 36 + bytesDeDatos, true); escribirTexto(8, 'WAVE');
    escribirTexto(12, 'fmt '); vista.setUint32(16, 16, true); vista.setUint16(20, 1, true);
    vista.setUint16(22, numeroDeCanales, true); vista.setUint32(24, frecuencia, true);
    vista.setUint32(28, frecuencia * numeroDeCanales * 2, true); vista.setUint16(32, numeroDeCanales * 2, true);
    vista.setUint16(34, 16, true); escribirTexto(36, 'data'); vista.setUint32(40, bytesDeDatos, true);
    let posicion = 44;
    for (let muestra = 0; muestra < muestras; muestra += 1) {
      for (let canal = 0; canal < numeroDeCanales; canal += 1) {
        const valor = Math.max(-1, Math.min(1, canales[canal][muestra]));
        vista.setInt16(posicion, valor < 0 ? valor * 0x8000 : valor * 0x7fff, true);
        posicion += 2;
      }
    }
    return new Blob([vista], { type: 'audio/wav' });
  }

  // EL ÁNIMO DE UNA CARA — lo que ofrece «¿Cómo quieres que suene?» (2026-09-25, el usuario:
  // «rabioso, furioso, serio»). Antes el panel enseñaba el perfil del director, que tiene ocho y
  // aplasta furia, agresividad y lo visceral en uno solo ("himno" → «Con fuerza»); y en las caras
  // que no declaran nada, ese perfil salía del SORTEO de emoción por canción (bossa «con fuerza»,
  // dembow crudo «triste», balada de jazz «bailable»). Aquí manda solo la cara:
  //   1. su emoción declarada (la más fina: agresividad = rabioso, furia = furioso);
  //   2. si no, su intención, matizada por su escala y su energía;
  //   3. si no declara nada, su escala y su energía. Nunca el sorteo.
  const ANIMOS = {
    rabioso: 'Rabioso', furioso: 'Furioso', serio: 'Serio', conFuerza: 'Con fuerza', bailable: 'Bailable',
    alegre: 'Alegre', triste: 'Triste', nostalgico: 'Nostálgico', romantico: 'Romántico', epico: 'Épico',
    hipnotico: 'Hipnótico', luminoso: 'Luminoso', sereno: 'Sereno', esperanzador: 'Esperanzador',
  };
  const ANIMO_POR_EMOCION_DECLARADA = {
    agresividad: 'rabioso', furia: 'furioso', melancolia: 'serio', tristeza: 'triste', lamento: 'triste',
    nostalgia: 'nostalgico', alegria: 'alegre', euforia: 'alegre', danza: 'bailable', himno: 'conFuerza',
    asombro: 'epico', hipnotico: 'hipnotico', aire: 'luminoso', serenidad: 'sereno', esperanza: 'esperanzador',
    amor: 'romantico',
  };
  // Escalas de color oscuro. Fuera a propósito la armónica menor, la árabe y la húngara: en estos
  // estilos son escalas de BAILE (cocek, pravo horo, shaabi), no de sombra.
  const ESCALAS_OSCURAS = new Set(['minor', 'phrygian', 'locrian', 'blues', 'minorPentatonic']);

  function animoDeCara(receta, escala) {
    const cara = receta || {};
    const declarada = ANIMO_POR_EMOCION_DECLARADA[String(cara.emocion || '').toLowerCase()];
    if (declarada) return declarada;
    const oscura = ESCALAS_OSCURAS.has(String(cara.scale || escala || ''));
    const energia = Number.isFinite(Number(cara.energy)) ? Number(cara.energy) : 1;
    switch (String(cara.intencion || '').toLowerCase()) {
      // Lo visceral con poca energía y color oscuro no empuja: amenaza (trap oscuro).
      case 'visceral': return oscura && energia <= 1.0 ? 'serio' : 'conFuerza';
      case 'intima': return 'nostalgico';
      case 'festiva': return 'bailable';
      case 'epica': return 'epico';
      case 'hipnotica': return oscura ? 'serio' : 'hipnotico';
      default: break;
    }
    if (oscura) return energia >= 1.08 ? 'conFuerza' : 'serio';
    if (energia >= 1.04) return 'bailable';
    return energia <= 0.9 ? 'sereno' : 'luminoso';
  }

  window.TonosForma = { TIPOS, darForma, codificarWav, ANIMOS, animoDeCara };
})();
