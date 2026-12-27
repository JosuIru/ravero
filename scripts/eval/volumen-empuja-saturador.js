#!/usr/bin/env node
/**
 * EL VOLUMEN POR ENCIMA DE 100 % — ¿sube el nivel o mete la mezcla en el saturador? (A/B en directo)
 * ============================================================================
 * Oído 2026-09-30: «se oye muy mal cuando subo el volumen, muy denso, saturado».
 *
 * POR QUÉ EXISTE. El 29-09 el volumen por encima de 100 % pasó a empujar el makeup del máster
 * y se dio por limpio mirando UNA etapa (la rodilla del brick-wall: 0,01 %) en UN género
 * (minimal). Lo que hay detrás del makeup es el SOFT-CLIP, y ahí techno pasaba del 12 al 45 %
 * de las muestras dentro de la rodilla, con el crest de 6,7 a 3,9 dB. Esta vara mira las TRES
 * etapas (soft-clip, compresor de techo, brick-wall) y el nivel que de verdad sale.
 *
 * CÓMO. Alterna el volumen entre varios niveles DENTRO de la misma canción (bloques cortos,
 * varias vueltas, orden rotado) para que la música sea la misma en todos los lados.
 *
 * CÓMO LEERLA:
 *   · makeup      — si no cambia entre niveles, el máster NO concedió empuje (no había margen).
 *   · %soft-clip  — muestras dentro de la rodilla del saturador: lo que se oye «denso/sucio».
 *   · el RUIDO de la vara es el género que no recibe empuje: techno con makeup idéntico en los
 *     tres niveles dio ±1 dB de salida y ±5 puntos de soft-clip solo porque la música cambia
 *     de un bloque a otro. Una diferencia menor que eso no es un efecto.
 *   · ORDEN de géneros: de flojo a fuerte. El máster recuerda el pasaje más fuerte del último
 *     minuto y medio, así que un jazz medido justo después de un techno sale sin empuje.
 *
 * Uso: node scripts/eval/volumen-empuja-saturador.js --generos=jazz,rock,techno --niveles=1,1.25,1.5 --vueltas=3
 *      … --knobs='{"LOUDNESS_OBJETIVO_DOCE":false}'   (A/B de un knob: dos pasadas, una con él apagado)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { abrirMotorEnVivo } = require('../lib/sonda-en-vivo');

const RAIZ_DEL_PROYECTO = path.resolve(__dirname, '..', '..');

const argumentos = process.argv.slice(2);
const leerArgumento = (nombre, porDefecto) => {
  const encontrado = argumentos.find((argumento) => argumento.startsWith('--' + nombre + '='));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = leerArgumento('generos', 'jazz,rock,techno').split(',').map((genero) => genero.trim()).filter(Boolean);
const NIVELES = leerArgumento('niveles', '1,1.25,1.5').split(',').map(Number);
const VUELTAS = Number(leerArgumento('vueltas', '3'));
const SEGUNDOS_POR_BLOQUE = Number(leerArgumento('bloque', '13'));
const SEGUNDOS_DE_RAMPA = Number(leerArgumento('rampa', '6'));
const SEGUNDOS_DE_ASIENTO = Number(leerArgumento('asiento', '20'));
// --knobs='{"X":false}': atribuir apagando una autoridad (los knobs se ponen antes de cargar la página).
const KNOBS = JSON.parse(leerArgumento('knobs', '{}'));

async function medirEnLaPagina({ generos, niveles, vueltas, segundosPorBloque, segundosDeAsiento, segundosDeRampa }) {
  const dormir = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));
  const contexto = window.audioCtx;
  if (!contexto) return { error: 'no hay audioCtx' };

  const crearAnalizador = (nodoOrigen) => {
    const analizador = contexto.createAnalyser();
    analizador.fftSize = 32768;
    nodoOrigen.connect(analizador);
    return analizador;
  };
  // La rodilla de una curva de waveshaper: el primer punto donde deja de ser la identidad.
  const rodillaDeCurva = (curva) => {
    if (!curva) return null;
    const mitad = curva.length / 2;
    for (let indice = mitad; indice < curva.length; indice += 1) {
      const entrada = (indice * 2) / curva.length - 1;
      if (Math.abs(curva[indice] - entrada) > 0.002) return entrada;
    }
    return 1;
  };

  /* global masterCompMakeup, masterSoftClipper, masterCeilingCompressor, masterCompressor, masterSafetyClip */
  const analizadorPreSoftClip = crearAnalizador(masterCompMakeup);
  const analizadorPreBrickWall = crearAnalizador(window.masterUserVolGain);
  const analizadorSalida = crearAnalizador(masterSafetyClip);
  const muestrasPreSoftClip = new Float32Array(analizadorPreSoftClip.fftSize);
  const muestrasPreBrickWall = new Float32Array(analizadorPreBrickWall.fftSize);
  const muestrasSalida = new Float32Array(analizadorSalida.fftSize);

  const resultados = [];
  for (const genero of generos) {
    window.setAutoComposerGenre(genero, { apply: true });
    window.state.autoComposerGenreManualLock = true;
    window.state.autoComposerLockedGenre = window.state.autoComposerGenre;
    window.applyMasterUserVolume(1);
    await dormir(segundosDeAsiento * 1000);

    const acumuladoPorNivel = {};
    for (const nivel of niveles) {
      acumuladoPorNivel[nivel] = {
        ventanas: 0, sumaCuadradosSalida: 0, totalMuestras: 0, picoSalida: 0,
        sumaReduccionTecho: 0, reduccionTechoMaxima: 0, sumaReduccionGlue: 0,
        muestrasEnSoftClip: 0, muestrasEnBrickWall: 0, sumaMakeup: 0, sumaCuadradosPreSoftClip: 0,
      };
    }
    for (let vuelta = 0; vuelta < vueltas; vuelta += 1) {
      // Orden rotado en cada vuelta: ningún nivel cae siempre en el mismo sitio del compás.
      const ordenDeLaVuelta = niveles.map((_, posicion) => niveles[(posicion + vuelta) % niveles.length]);
      for (const nivel of ordenDeLaVuelta) {
        window.applyMasterUserVolume(nivel);
        await dormir(segundosDeRampa * 1000); // la rampa del empuje sube con 1,5 s de constante
        const rodillaSoftClip = rodillaDeCurva(masterSoftClipper.curve);
        const rodillaBrickWall = rodillaDeCurva(masterSafetyClip.curve);
        const finDelBloque = Date.now() + (segundosPorBloque - segundosDeRampa) * 1000;
        const acumulado = acumuladoPorNivel[nivel];
        while (Date.now() < finDelBloque) {
          await dormir(700);
          analizadorPreSoftClip.getFloatTimeDomainData(muestrasPreSoftClip);
          analizadorPreBrickWall.getFloatTimeDomainData(muestrasPreBrickWall);
          analizadorSalida.getFloatTimeDomainData(muestrasSalida);
          for (let indice = 0; indice < muestrasSalida.length; indice += 1) {
            const valorSalida = muestrasSalida[indice];
            acumulado.sumaCuadradosSalida += valorSalida * valorSalida;
            if (Math.abs(valorSalida) > acumulado.picoSalida) acumulado.picoSalida = Math.abs(valorSalida);
            const valorPreSoftClip = muestrasPreSoftClip[indice];
            acumulado.sumaCuadradosPreSoftClip += valorPreSoftClip * valorPreSoftClip;
            if (Math.abs(valorPreSoftClip) > rodillaSoftClip) acumulado.muestrasEnSoftClip += 1;
            if (Math.abs(muestrasPreBrickWall[indice]) > rodillaBrickWall) acumulado.muestrasEnBrickWall += 1;
          }
          acumulado.totalMuestras += muestrasSalida.length;
          const reduccionTecho = Math.abs(Number(masterCeilingCompressor.reduction) || 0);
          acumulado.sumaReduccionTecho += reduccionTecho;
          acumulado.reduccionTechoMaxima = Math.max(acumulado.reduccionTechoMaxima, reduccionTecho);
          acumulado.sumaReduccionGlue += Math.abs(Number(masterCompressor.reduction) || 0);
          acumulado.sumaMakeup += masterCompMakeup.gain.value;
          acumulado.ventanas += 1;
        }
      }
    }
    window.applyMasterUserVolume(1);

    const aDecibelios = (lineal) => (lineal > 0 ? 20 * Math.log10(lineal) : -120);
    const filas = niveles.map((nivel) => {
      const acumulado = acumuladoPorNivel[nivel];
      const rmsSalida = Math.sqrt(acumulado.sumaCuadradosSalida / Math.max(1, acumulado.totalMuestras));
      const rmsPreSoftClip = Math.sqrt(acumulado.sumaCuadradosPreSoftClip / Math.max(1, acumulado.totalMuestras));
      return {
        nivel,
        ventanas: acumulado.ventanas,
        rmsSalidaDb: aDecibelios(rmsSalida),
        rmsPreSoftClipDb: aDecibelios(rmsPreSoftClip),
        picoSalida: acumulado.picoSalida,
        crestDb: aDecibelios(acumulado.picoSalida) - aDecibelios(rmsSalida),
        reduccionTechoMediaDb: acumulado.sumaReduccionTecho / Math.max(1, acumulado.ventanas),
        reduccionTechoMaximaDb: acumulado.reduccionTechoMaxima,
        reduccionGlueMediaDb: acumulado.sumaReduccionGlue / Math.max(1, acumulado.ventanas),
        porcentajeEnSoftClip: 100 * acumulado.muestrasEnSoftClip / Math.max(1, acumulado.totalMuestras),
        porcentajeEnBrickWall: 100 * acumulado.muestrasEnBrickWall / Math.max(1, acumulado.totalMuestras),
        makeupMedio: acumulado.sumaMakeup / Math.max(1, acumulado.ventanas),
      };
    });
    resultados.push({
      genero,
      generoResuelto: window.state.autoComposerGenre,
      driveDeLoudness: Number(window.MASTER_LOUDNESS_DRIVE) || null,
      rodillaSoftClip: rodillaDeCurva(masterSoftClipper.curve),
      rodillaBrickWall: rodillaDeCurva(masterSafetyClip.curve),
      umbralTechoDb: masterCeilingCompressor.threshold.value,
      filas,
    });
  }
  return {
    resultados,
    esMovil: typeof IS_MOBILE_DEVICE !== 'undefined' ? Boolean(IS_MOBILE_DEVICE) : null,
    frecuenciaDeMuestreo: contexto.sampleRate,
    lagDelPlanificador: typeof performanceMonitorSchedulerLagEma !== 'undefined' ? Number(performanceMonitorSchedulerLagEma) : null,
  };
}

(async () => {
  const { pagina, cerrar } = await abrirMotorEnVivo({
    genero: GENEROS[0],
    antesDeCargar: async (paginaNueva) => {
      await paginaNueva.setViewport({ width: 1600, height: 900 });
      await paginaNueva.evaluateOnNewDocument((knobs) => { Object.assign(window, knobs); }, KNOBS);
    },
  });
  try {
    pagina.on('pageerror', (fallo) => console.error('  [página]', fallo.message));
    const informe = await pagina.evaluate(medirEnLaPagina, {
      generos: GENEROS, niveles: NIVELES, vueltas: VUELTAS,
      segundosPorBloque: SEGUNDOS_POR_BLOQUE, segundosDeAsiento: SEGUNDOS_DE_ASIENTO, segundosDeRampa: SEGUNDOS_DE_RAMPA,
    });
    if (informe.error) { console.error('✗ ' + informe.error); process.exitCode = 1; return; }
    console.log(`móvil=${informe.esMovil} · ${informe.frecuenciaDeMuestreo} Hz · lag del planificador ${informe.lagDelPlanificador}`);
    for (const resultado of informe.resultados) {
      console.log(`\n══ ${resultado.genero} · drive ${resultado.driveDeLoudness} · rodilla soft-clip ${resultado.rodillaSoftClip?.toFixed(2)} · rodilla brick-wall ${resultado.rodillaBrickWall?.toFixed(2)} · umbral techo ${resultado.umbralTechoDb.toFixed(1)} dB`);
      console.log('   nivel  makeup  entra(dB)  sale(dB)   Δsale   crest   techo med/máx (dB)  glue   %soft-clip  %brick-wall  pico');
      const filaNominal = resultado.filas.find((fila) => fila.nivel === 1) || resultado.filas[0];
      for (const fila of resultado.filas) {
        console.log(
          `   ${fila.nivel.toFixed(2).padStart(5)}`
          + `${fila.makeupMedio.toFixed(2).padStart(8)}`
          + `${fila.rmsPreSoftClipDb.toFixed(1).padStart(10)}`
          + `${fila.rmsSalidaDb.toFixed(1).padStart(10)}`
          + `${((fila.rmsSalidaDb - filaNominal.rmsSalidaDb >= 0 ? '+' : '') + (fila.rmsSalidaDb - filaNominal.rmsSalidaDb).toFixed(1)).padStart(8)}`
          + `${fila.crestDb.toFixed(1).padStart(8)}`
          + `${(fila.reduccionTechoMediaDb.toFixed(1) + ' / ' + fila.reduccionTechoMaximaDb.toFixed(1)).padStart(16)}`
          + `${fila.reduccionGlueMediaDb.toFixed(1).padStart(10)}`
          + `${fila.porcentajeEnSoftClip.toFixed(2).padStart(11)}`
          + `${fila.porcentajeEnBrickWall.toFixed(2).padStart(12)}`
          + `${fila.picoSalida.toFixed(3).padStart(8)}`);
      }
    }
    const rutaDelInforme = path.join(RAIZ_DEL_PROYECTO, 'reportes', 'volumen-empuja-saturador.json');
    fs.mkdirSync(path.dirname(rutaDelInforme), { recursive: true });
    fs.writeFileSync(rutaDelInforme, JSON.stringify(informe, null, 2));
  } finally {
    await cerrar();
  }
})().catch((fallo) => { console.error('✗', fallo && fallo.message || fallo); process.exit(1); });
