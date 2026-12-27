#!/usr/bin/env node
/**
 * FUERA DE LA REJILLA — ¿quién programa audio «ya» mientras el compositor prepara el compás siguiente? (2026-11-03)
 * ================================================================================================
 * Fase 1.1 del plan de fluidez (docs/PLAN-FLUIDEZ-2026-11-03.md). runAutoComposerBar corre por delante del reloj
 * del audio y prepara el compás SIGUIENTE; lo que programe con `audioCtx.currentTime` suena antes de su primer
 * tiempo (0,15-0,45 s hoy; segundos con el colchón grande que pide el plan). RejillaDelCompas.instante() es la
 * hora buena. Esta vara, en directo, envuelve los métodos de AudioParam (setValueAtTime, setTargetAtTime,
 * linearRampToValueAtTime, exponentialRampToValueAtTime, setValueCurveAtTime, cancelScheduledValues) y el
 * start() de las fuentes, y MIENTRAS SE COMPONE apunta cada llamada cuyo tiempo cae más de 5 ms antes del primer
 * tiempo del compás, con la pila de quién la pidió. Lo que sale es la lista de sitios por anclar, por frecuencia.
 *
 * Uso: npm run eval:rejilla -- --generos=house,rock,industrial,ambient --segundos=45
 * Pesada (Chrome con el motor entero): de una en una, con el usuario sin escuchar.
 */
'use strict';
const { abrirMotorEnVivo } = require('../lib/sonda-en-vivo');
const valor = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = valor('generos', 'house,rock,industrial,ambient').split(',').filter(Boolean);
const SEGUNDOS = Math.max(15, Number(valor('segundos', '45')) || 45);

function instalarEspia() {
  window.__fueraDeLaRejilla = { porSitio: {}, llamadas: 0, fuera: 0 };
  const registro = window.__fueraDeLaRejilla;
  const sitio = () => String(new Error().stack || '').split('\n').slice(3, 7)
    .map((linea) => linea.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '').replace(/\?[^:)]*/, ''))
    .join(' ← ');
  function vigilar(prototipo, metodo, indiceDelTiempo) {
    const original = prototipo[metodo];
    if (typeof original !== 'function') return;
    prototipo[metodo] = function (...argumentos) {
      const rejilla = window.RejillaDelCompas;
      if (rejilla && rejilla.componiendo()) {
        registro.llamadas += 1;
        const tiempo = Number(argumentos[indiceDelTiempo]);
        const ctx = this.context || window.audioCtx;
        const primerTiempo = rejilla.instante(ctx);
        // start() sin tiempo = «ya»; el resto, su argumento de tiempo.
        const efectivo = Number.isFinite(tiempo) ? tiempo : (ctx ? ctx.currentTime : 0);
        if (efectivo < primerTiempo - 0.005) {
          registro.fuera += 1;
          const clave = `${metodo} · ${sitio()}`;
          const fila = registro.porSitio[clave] || (registro.porSitio[clave] = { veces: 0, adelantoMaxMs: 0 });
          fila.veces += 1;
          fila.adelantoMaxMs = Math.max(fila.adelantoMaxMs, Math.round((primerTiempo - efectivo) * 1000));
        }
      }
      return original.apply(this, argumentos);
    };
  }
  const parametro = window.AudioParam && window.AudioParam.prototype;
  if (parametro) {
    vigilar(parametro, 'setValueAtTime', 1);
    vigilar(parametro, 'setTargetAtTime', 1);
    vigilar(parametro, 'linearRampToValueAtTime', 1);
    vigilar(parametro, 'exponentialRampToValueAtTime', 1);
    vigilar(parametro, 'setValueCurveAtTime', 1);
    vigilar(parametro, 'cancelScheduledValues', 0);
  }
  const fuente = window.AudioScheduledSourceNode && window.AudioScheduledSourceNode.prototype;
  if (fuente) vigilar(fuente, 'start', 0);
}

(async () => {
  const resultados = [];
  for (const genero of GENEROS) {
    const motor = await abrirMotorEnVivo({ genero, antesDeCargar: (pagina) => pagina.evaluateOnNewDocument(instalarEspia) });
    try {
      await new Promise((resolver) => setTimeout(resolver, SEGUNDOS * 1000));
      resultados.push({ genero, datos: await motor.pagina.evaluate(() => window.__fueraDeLaRejilla) });
    } finally { await motor.cerrar(); }
  }
  const total = {};
  for (const { genero, datos } of resultados) {
    console.log(`\n${genero}: ${datos ? `${datos.fuera} de ${datos.llamadas} programaciones durante la composición caen antes del 1` : 'sin datos (¿no cargó RejillaDelCompas?)'}`);
    for (const [clave, fila] of Object.entries((datos && datos.porSitio) || {})) {
      const acumulado = total[clave] || (total[clave] = { veces: 0, adelantoMaxMs: 0, generos: new Set() });
      acumulado.veces += fila.veces;
      acumulado.adelantoMaxMs = Math.max(acumulado.adelantoMaxMs, fila.adelantoMaxMs);
      acumulado.generos.add(genero);
    }
  }
  console.log('\nSITIOS POR ANCLAR (más frecuentes primero)');
  for (const [clave, fila] of Object.entries(total).sort((a, b) => b[1].veces - a[1].veces).slice(0, 40)) {
    console.log(`  ${String(fila.veces).padStart(5)}×  hasta ${String(fila.adelantoMaxMs).padStart(4)} ms antes  [${[...fila.generos].join(',')}]  ${clave}`);
  }
})().catch((error) => { console.error(error); process.exit(1); });
