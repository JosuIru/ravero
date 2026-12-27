#!/usr/bin/env node
/**
 * NIVEL DE LOS BANCOS — ¿cuánto suena cada banco de samples ANTES del fader, con todos sus factores juntos? (2026-10-18)
 * ================================================================================================
 * PLAN-DIEZ F2.6 («un solo dueño del nivel por pista»). El nivel de una nota de sample es el producto
 * de varios factores que nacieron en fechas distintas, cada uno arreglando una queja: el `gainMul` del
 * perfil del banco (sampler-banks.js, entra por la velocity), el makeup por familia, el empujón de
 * fusión, el trim medido por banco y el trim del comping (los cuatro en NivelDelBanco). El propio
 * código lo confiesa: «0,43 × 0,3 = −17,8 dB antes de tocar el fader. Nadie miró las dos cosas juntas».
 * Esta vara las pone juntas, una fila por banco, con el compuesto en dB, para ver de un vistazo qué
 * banco recibe mucha o poca ganancia por construcción — sin audio, en un segundo. NO dice si suena
 * fuerte: un gainMul alto suele compensar una muestra floja. Es el mapa para no apilar otra palanca
 * encima de las que ya tiene un banco, no un veredicto de mezcla.
 *
 * Lee el código vivo (REAL_BANK_PLAYBACK_PROFILE y NivelDelBanco.factores) en Node; no reproduce las
 * domas por registro (agudos de gaita y de cuerda) ni el trim por muestra del manifest: es el nivel
 * DE DISEÑO del banco, no el de una nota concreta. Para el de una nota: `npm run probe:traza`.
 *
 * Uso:
 *   node scripts/eval/nivel-de-los-bancos.js                       # rol solista, género neutro
 *   node scripts/eval/nivel-de-los-bancos.js --genero=celtic        # con las excepciones del género
 *   node scripts/eval/nivel-de-los-bancos.js --pista=guitar_rhythm  # con el trim del comping
 *   node scripts/eval/nivel-de-los-bancos.js --json
 */
'use strict';

const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const argumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const genero = String(argumento('genero', '')).toLowerCase();
const pista = String(argumento('pista', 'lead'));
const esPadDeApoyo = process.argv.includes('--pad');

global.window = global;
global.clamp = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
global.state = { autoComposerGenre: genero };
global.getActiveSongRecipe = () => ({});
const avisoOriginal = console.log;
console.log = () => {};   // sampler-banks saluda al cargar
require(path.join(RAIZ, 'src/instruments/sampler-banks.js'));
require(path.join(RAIZ, 'src/instruments/nivel-del-banco.js'));
console.log = avisoOriginal;

const enDb = (factor) => 20 * Math.log10(Math.max(1e-6, factor));
const perfiles = window.REAL_BANK_PLAYBACK_PROFILE || {};
const filas = Object.keys(perfiles).sort().map((banco) => {
  const gainMul = window.NivelDelBanco.gananciaDelPerfil({
    bankProfile: perfiles[banco], activeRealBank: banco, generoActual: genero, isSupportPadVoice: esPadDeApoyo,
  });
  const isBassSample = /(^|[-_])bass/.test(banco) || /^bass/.test(banco);
  const factores = window.NivelDelBanco.factores({
    activeRealBank: banco, generoActual: genero, isSupportPadVoice: esPadDeApoyo, isBassSample,
    requestedTrackId: pista, noteNorm: 0.45,
  });
  const pico = gainMul * factores.realBankMakeup * factores.fusionSampleMakeup * factores.bankLoudnessTrim * factores.rhythmCompTrim;
  return { banco, gainMul, ...factores, compuestoDb: enDb(pico) };
}).sort((a, b) => b.compuestoDb - a.compuestoDb);

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ genero, pista, esPadDeApoyo, filas }, null, 2));
} else {
  const mediana = filas.map((fila) => fila.compuestoDb).sort((a, b) => a - b)[Math.floor(filas.length / 2)];
  console.log(`NIVEL DE LOS BANCOS · género=${genero || '(neutro)'} · pista=${pista}${esPadDeApoyo ? ' · pad de apoyo' : ''} · ${filas.length} bancos · mediana ${mediana.toFixed(1)} dB`);
  console.log('  banco                         gainMul  makeup  fusión  trim  comping   compuesto   vs mediana');
  for (const fila of filas) {
    const desvio = fila.compuestoDb - mediana;
    const marca = Math.abs(desvio) >= 6 ? (desvio > 0 ? '  ▲ mucha ganancia' : '  ▼ poca ganancia') : '';
    console.log(`  ${fila.banco.padEnd(28)} ${fila.gainMul.toFixed(2).padStart(7)} ${fila.realBankMakeup.toFixed(2).padStart(7)} ${fila.fusionSampleMakeup.toFixed(2).padStart(7)} ${fila.bankLoudnessTrim.toFixed(2).padStart(5)} ${fila.rhythmCompTrim.toFixed(2).padStart(8)} ${fila.compuestoDb.toFixed(1).padStart(8)} dB ${(desvio >= 0 ? '+' : '') + desvio.toFixed(1).padStart(5)}${marca}`);
  }
  console.log('  OJO: es la GANANCIA que se le aplica al banco, no lo que suena — un gainMul alto puede compensar una');
  console.log('  muestra floja (ver la cabecera de cada perfil). Sin domas por registro ni trim por muestra. Lo que');
  console.log('  suena lo mide eval:balance; quién multiplicó qué en una nota, probe:traza.');
}
