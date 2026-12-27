#!/usr/bin/env node
/**
 * GUARDIÁN: EL CROSSOVER DEL MÁSTER SUMA PLANO
 * ============================================================================
 * (2026-09-01. Nace de un fallo mío desplegado: repartí el máster en dos bandas con un
 * lowpass y un highpass Butterworth de 2º orden a la misma frecuencia y las volví a sumar.
 * Eso NO suma plano — en el cruce las dos ramas van a 180° y se CANCELAN—, así que abrí un
 * agujero justo en 80-110 Hz, donde viven el cuerpo del bombo y el fundamental del bajo.
 * El usuario lo oyó al primer compás: "suena fatal de lo mal". El smoke test no lo vio
 * porque la app arrancaba perfectamente: lo que estaba mal era la RESPUESTA, y eso hay que
 * medirlo.)
 *
 * Calcula la respuesta en frecuencia EXACTA de los biquads de la Web Audio API (fórmulas
 * de la Audio EQ Cookbook, las mismas que implementa BiquadFilterNode), suma las dos ramas
 * en COMPLEJO —con su fase, que es donde estaba el fallo— y comprueba que la magnitud
 * resultante no se desvía de 0 dB más de lo tolerado en toda la banda audible.
 *
 * RECUPERADO EL 2026-11-01 (auditoría de bugs, punto 29). Se borró con un revert el 09-01 y
 * el comentario del máster siguió citándolo. Y traía el mismo error que debía vigilar: usaba
 * la Q LINEAL del Cookbook, cuando en lowpass/highpass Web Audio la lee en DECIBELIOS, y el
 * máster sumaba +7,43 dB a 110 Hz. Ahora la Q se lee del propio create-audio-graph.js y se
 * interpreta en dB, como Chrome.
 *
 * Uso: node scripts/audit/check-crossover-master.js [--verbose]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const VERBOSE = process.argv.includes('--verbose');
const FS = 48000;
const TOLERANCIA_DB = 0.5;

// Coeficientes de BiquadFilterNode (Audio EQ Cookbook).
function coefs(tipo, f0, qEnDb) {
  const w0 = (2 * Math.PI * f0) / FS;
  const cosw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.pow(10, qEnDb / 20));   // lowpass/highpass: la Q de Web Audio va en dB
  let b0, b1, b2;
  if (tipo === 'lowpass') {
    b0 = (1 - cosw) / 2; b1 = 1 - cosw; b2 = (1 - cosw) / 2;
  } else {
    b0 = (1 + cosw) / 2; b1 = -(1 + cosw); b2 = (1 + cosw) / 2;
  }
  return { b0, b1, b2, a0: 1 + alpha, a1: -2 * cosw, a2: 1 - alpha };
}

// H(e^jw) como número complejo {re, im}.
function respuesta(c, f) {
  const w = (2 * Math.PI * f) / FS;
  const cos1 = Math.cos(w); const sin1 = Math.sin(w);
  const cos2 = Math.cos(2 * w); const sin2 = Math.sin(2 * w);
  const numRe = c.b0 + c.b1 * cos1 + c.b2 * cos2;
  const numIm = -(c.b1 * sin1 + c.b2 * sin2);
  const denRe = c.a0 + c.a1 * cos1 + c.a2 * cos2;
  const denIm = -(c.a1 * sin1 + c.a2 * sin2);
  const den = denRe * denRe + denIm * denIm;
  return { re: (numRe * denRe + numIm * denIm) / den, im: (numIm * denRe - numRe * denIm) / den };
}
const mul = (x, y) => ({ re: x.re * y.re - x.im * y.im, im: x.re * y.im + x.im * y.re });
const suma = (x, y) => ({ re: x.re + y.re, im: x.im + y.im });
const dB = (x) => 20 * Math.log10(Math.max(1e-12, Math.hypot(x.re, x.im)));

/** Respuesta de la SUMA de las dos ramas del crossover. */
function sumaDelCrossover({ f0, Q, etapas, retrasoAgudos = 0, retrasoBajos = 0, sr = 44100 }) {
  const lp = coefs('lowpass', f0, Q);
  const hp = coefs('highpass', f0, Q);
  return (f) => {
    let bajos = { re: 1, im: 0 };
    let agudos = { re: 1, im: 0 };
    for (let i = 0; i < etapas; i += 1) {
      bajos = mul(bajos, respuesta(lp, f));
      agudos = mul(agudos, respuesta(hp, f));
    }
    // Un retraso de n muestras es e^(-jωn/sr): el sobremuestreo de los saturadores retrasa la rama de agudos (12-10).
    const fase = (muestras) => ({ re: Math.cos(-2 * Math.PI * f * muestras / sr), im: Math.sin(-2 * Math.PI * f * muestras / sr) });
    return dB(suma(mul(bajos, fase(retrasoBajos)), mul(agudos, fase(retrasoAgudos))));
  };
}

function evaluar(nombre, config) {
  const H = sumaDelCrossover(config);
  let peor = { f: 0, dB: 0 };
  const muestras = [];
  for (let f = 20; f <= 20000; f *= 1.02) {
    const v = H(f);
    muestras.push({ f, v });
    if (Math.abs(v) > Math.abs(peor.dB)) peor = { f, dB: v };
  }
  const ok = Math.abs(peor.dB) <= TOLERANCIA_DB;
  console.log(`  ${ok ? '✓' : '✗'} ${nombre}`);
  console.log(`      desviación máxima ${peor.dB >= 0 ? '+' : ''}${peor.dB.toFixed(2)} dB en ${Math.round(peor.f)} Hz`);
  if (VERBOSE) {
    for (const f of [40, 60, 80, 110, 150, 220, 440]) {
      console.log(`        ${String(f).padStart(5)} Hz → ${H(f) >= 0 ? '+' : ''}${H(f).toFixed(2)} dB`);
    }
  }
  return ok;
}

/** La Q que pone de verdad el máster: la expresión de Q_BUTTERWORTH_EN_DB en create-audio-graph.js. */
function qDelMaster() {
  const fuente = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'audio', 'create-audio-graph.js'), 'utf8');
  const declaracion = fuente.match(/const Q_BUTTERWORTH_EN_DB = ([^;]+);/);
  if (!declaracion || !/f\.Q\.value = Q_BUTTERWORTH_EN_DB/.test(fuente)) {
    console.error('  No encuentro Q_BUTTERWORTH_EN_DB aplicada al cruce en create-audio-graph.js.');
    process.exit(2);
  }
  return Number(new Function(`return (${declaracion[1]});`)());
}

console.log('\n  RESPUESTA DE LA SUMA DE LAS DOS RAMAS (tolerancia ±' + TOLERANCIA_DB + ' dB)\n');
// Los dos controles negativos: una etapa por rama cancela en el cruce, y 0,707 sin pasar a dB es el bug del 11-01.
const unaEtapa = evaluar('2º orden Butterworth a 110 Hz — el que se desplegó el 09-01', { f0: 110, Q: 20 * Math.log10(Math.SQRT1_2), etapas: 1 });
const qLinealEnDb = evaluar('LR4 con Q 0,707 escrita sin pasar a dB — el bug del 11-01', { f0: 110, Q: Math.SQRT1_2, etapas: 2 });
// Linkwitz-Riley 4: DOS Butterworth en cascada por rama, con la Q real del máster.
const delMaster = evaluar('Linkwitz-Riley 4º orden a 110 Hz, Q del máster', { f0: 110, Q: qDelMaster(), etapas: 2 });
// 12-10: drive + fuzz a 2x retrasan los agudos 256 muestras (Chrome, medido con un impulso). Sin esperar en la rama de
// graves, el cruce se resta; con RamaSubLimpio.retardo (create-audio-graph.js) las dos llegan a la vez.
const sinAlinear = evaluar('LR4 con los agudos 256 muestras tarde (drive + fuzz a 2x), sin alinear', { f0: 110, Q: qDelMaster(), etapas: 2, retrasoAgudos: 256 });
const alineado = evaluar('LR4 con los agudos 256 muestras tarde y la rama de graves esperando lo mismo', { f0: 110, Q: qDelMaster(), etapas: 2, retrasoAgudos: 256, retrasoBajos: 256 });
const fuenteDelMaster = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'audio', 'create-audio-graph.js'), 'utf8');
const ramaAlineadaEnElMaster = /reajusteSub\.connect\(RamaSubLimpio\.retardo\(audioCtx\)\)/.test(fuenteDelMaster);
console.log(`  ${ramaAlineadaEnElMaster ? '✓' : '✗'} la rama de graves del máster pasa por RamaSubLimpio.retardo`);

console.log('\n  Un LR4 suma plano porque en el cruce cada rama cae 6 dB y las dos llegan EN FASE;');
console.log('  con una sola etapa llegan a 180° y se restan. Eso era el agujero del bombo.\n');

if (unaEtapa || qLinealEnDb || sinAlinear) { console.error('  Un caso que suena mal ha pasado la prueba: la vara está rota.'); process.exit(2); }
process.exit(delMaster && alineado && ramaAlineadaEnElMaster ? 0 : 1);
