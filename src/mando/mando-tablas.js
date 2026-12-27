/**
 * MANDO MÓVIL — DE QUÉ SON LAS TABLAS DE LA TXALAPARTA (2026-12-24)
 * ================================================================
 * El usuario: «¿se podría dejar la opción de cambiar el sonido material de los tablones?». Madera (la de siempre),
 * piedra, hierro y hielo, los otros tablones con los que se toca la txalaparta. El móvil manda el material en CADA golpe
 * (`{tipo:"golpe", …, material}`): dos móviles pueden tocar a la vez uno en madera y otro en piedra, y un móvil de antes,
 * sin `material`, suena en madera.
 *
 * Cada material es un banco del motor (scripts/build/generar-txalaparta.py) y, aparte, sus muestras sueltas para el
 * refuerzo y la radio (mando-instrumento.js). Se bajan con el primer golpe que las pide; mientras llegan suena la
 * madera, así que ningún golpe se pierde.
 *
 * Como todo el mando: hasta que se enciende (?mando= o el botón «Mando») no publica nada.
 * Sin global propio: window.MandoMovil.tablas (el puente ya existe al encender).
 */
(function () {
  'use strict';

  const DE_SIEMPRE = 'madera';
  // `dura`: lo que el motor deja sonar el golpe. El hierro se queda cantando; cortado a medio segundo no es hierro.
  const MATERIALES = {
    madera: { banco: 'txalaparta', dura: 0.5 },
    piedra: { banco: 'txalaparta-piedra', dura: 0.7 },
    hierro: { banco: 'txalaparta-hierro', dura: 1.4 },
    hielo: { banco: 'txalaparta-hielo', dura: 0.45 },
  };
  const REINTENTO_MS = 10000;

  const muestras = new Map();   // material → [{ nota, velLow, velHigh, buffer, pico }] cuando han llegado
  const pedidas = new Set();
  let turnoDeLaToma = 0;        // las tomas rotan: dos golpes seguidos no son la misma muestra

  const materialValido = (material) => (Object.prototype.hasOwnProperty.call(MATERIALES, material) ? material : DE_SIEMPRE);

  /** Baja las muestras sueltas de un material (una vez; si falla, se reintenta a los 10 s). */
  function cargarMuestras(ctx, material) {
    if (pedidas.has(material) || !ctx || typeof fetch !== 'function') return;
    pedidas.add(material);
    fetch('assets/multisamples/' + MATERIALES[material].banco + '-manifest.json')
      .then((respuesta) => respuesta.json())
      .then((manifiesto) => Promise.all((manifiesto.files || []).map(async (entrada) => {
        const respuesta = await fetch(entrada.file);
        const buffer = await ctx.decodeAudioData(await respuesta.arrayBuffer());
        let pico = 0;
        for (const dato of buffer.getChannelData(0)) pico = Math.max(pico, Math.abs(dato));
        return { nota: entrada.midi, velLow: entrada.velLow, velHigh: entrada.velHigh, buffer, pico: pico || 1 };
      })))
      .then((tomas) => {
        if (!tomas.length) throw new Error('el manifiesto de la txalaparta de ' + material + ' está vacío');
        muestras.set(material, tomas);
      })
      .catch((error) => {
        window.RedDeFallos?.avisar(error, 'cargar la txalaparta de ' + material + ' del mando');
        setTimeout(() => pedidas.delete(material), REINTENTO_MS);
      });
  }

  function bancoListo(material) {
    const { banco } = MATERIALES[material];
    if (typeof isBankCached !== 'function' || isBankCached(banco)) return true;
    window.MandoTecladoSonido?.pedirBanco?.(banco);
    return false;
  }

  /**
   * El material con el que suena este golpe: el pedido si ya ha llegado, y si no, la madera (y se pide). En directo
   * tienen que estar las dos voces, la del motor y la del refuerzo: si no, sonaría piedra sobre madera.
   */
  function materialQueSuena(pedido, ctx, enRadio) {
    const material = materialValido(pedido);
    if (material === DE_SIEMPRE) return material;
    cargarMuestras(ctx, material);
    const delMotor = enRadio || bancoListo(material);
    return delMotor && muestras.has(material) ? material : DE_SIEMPRE;
  }

  /** La toma de un golpe: la de su tabla y su fuerza, y cada vez la siguiente. null si no han llegado. */
  function toma(material, nota, velocidad) {
    const deLaTabla = (muestras.get(material) || []).filter((una) => una.nota === nota);
    if (!deLaTabla.length) return null;
    const fuerza = Math.round(velocidad * 127);
    const deSuFuerza = deLaTabla.filter((una) => fuerza >= una.velLow && fuerza <= una.velHigh);
    const tomas = deSuFuerza.length ? deSuFuerza : deLaTabla;
    turnoDeLaToma += 1;
    return tomas[turnoDeLaToma % tomas.length];
  }

  /** La madera, en cuanto hay audio: si no estaba, el primer golpe salía por el sintetizador de reserva. */
  function precargarLaMadera(ctxDeLasMuestras, hayMotor) {
    cargarMuestras(ctxDeLasMuestras, DE_SIEMPRE);
    if (hayMotor) bancoListo(DE_SIEMPRE);
  }

  function iniciar() {
    if (!window.MandoMovil) return;
    window.MandoMovil.tablas = {
      materialQueSuena, toma, precargarLaMadera,
      banco: (material) => MATERIALES[material].banco,
      dura: (material) => MATERIALES[material].dura,
      cargada: (material) => muestras.has(material || DE_SIEMPRE),
    };
  }
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
