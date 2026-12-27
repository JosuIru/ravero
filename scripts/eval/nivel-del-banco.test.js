'use strict';
// ¿El suelo de la nota deja intactos los bancos calientes y devuelve la dinámica a los fríos? Control exacto (===) sin Chrome.
// Caso que lo motivó (2026-12-19): la regla pura («banco siempre después del suelo») subía las fantasmas de 62 bancos (rhodes +2,9 dB).
// Regla: el suelo protege la nota y el banco solo puede bajarlo. Perfil ≥ 1 → byte a byte la fórmula anterior; < 1 → suelo a la nota.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// En el navegador `clamp` es el global de arrangement/utils.js; aquí, la misma definición.
const acotar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
const contexto = { window: {}, console, clamp: acotar };
vm.createContext(contexto);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../src/instruments/nivel-del-banco.js'), 'utf8'), contexto);
const { suelosDeLaNota } = contexto.window.NivelDelBanco;

// La fórmula de antes del 12-19, copiada tal cual de reproducirVozSample (el banco dentro de los suelos).
function formulaAnterior(velocity, velocityMul, bankGain, sustain, realGuitarMode) {
  const finalVelocity = acotar(velocity * velocityMul * bankGain, 0.12, 2.0);
  return {
    finalVelocity,
    velocidadDelPico: Math.max(0.28, finalVelocity),
    bancoTrasElSuelo: 1,
    sostenDeLaNota: Math.max(realGuitarMode ? 0.14 : 0.18, sustain * Math.max(0.25, finalVelocity)),
  };
}
// La del suelo a la nota (lotes 1-5): el banco después de los suelos.
function formulaSueloALaNota(velocity, velocityMul, bankGain, sustain, realGuitarMode) {
  const fuerzaDeLaNota = acotar(velocity * velocityMul, 0.12, 2.0);
  return {
    finalVelocity: acotar(velocity * velocityMul * bankGain, 0.12, 2.0),
    velocidadDelPico: Math.max(0.28, fuerzaDeLaNota),
    bancoTrasElSuelo: Math.min(2.0, bankGain),
    sostenDeLaNota: Math.max(realGuitarMode ? 0.14 : 0.18, sustain * Math.max(0.25, fuerzaDeLaNota)) * Math.min(2.0, bankGain),
  };
}

const VELOCIDADES = [0.05, 0.12, 0.15, 0.2, 0.25, 0.28, 0.3, 0.385, 0.5, 0.64, 0.8, 1, 1.3, 2.5];
const ARTICULACIONES = [0.6, 0.85, 1, 1.15];
const SOSTENES = [0.1, 0.3, 0.55, 0.9];
const comparar = (obtenido, esperado, etiqueta) => {
  for (const clave of Object.keys(esperado)) {
    assert.strictEqual(obtenido[clave], esperado[clave], `${etiqueta} · ${clave}`);
  }
};

// El trim por muestra y la doma de agudos dejan el bankGain de la NOTA por debajo de 1 en bancos calientes (rhodes): por
// eso la rejilla del caliente incluye 0,6-0,95, y el criterio (bancoEsFrio) es el del perfil, no el de la nota.
test('banco caliente (perfil ≥ 1): byte a byte la fórmula anterior, aunque la nota baje de 1', () => {
  for (const bankGain of [0.6, 0.8, 0.95, 1, 1.02, 1.1, 1.25, 1.4, 1.58, 2.1, 3]) {
    for (const velocity of VELOCIDADES) for (const velocityMul of ARTICULACIONES) for (const sustain of SOSTENES) {
      for (const realGuitarMode of [false, true]) {
        comparar({ ...suelosDeLaNota(velocity, velocityMul, bankGain, false, sustain, realGuitarMode) },
          formulaAnterior(velocity, velocityMul, bankGain, sustain, realGuitarMode),
          `g ${bankGain} v ${velocity} a ${velocityMul} s ${sustain} guitarra ${realGuitarMode}`);
      }
    }
  }
});

test('banco frío (perfil < 1): suelo a la nota, banco después (también si la nota sube de 1)', () => {
  for (const bankGain of [0.05, 0.25, 0.3, 0.43, 0.55, 0.64, 0.73, 0.88, 0.9, 0.999, 1.3, 2.4]) {
    for (const velocity of VELOCIDADES) for (const velocityMul of ARTICULACIONES) for (const sustain of SOSTENES) {
      comparar({ ...suelosDeLaNota(velocity, velocityMul, bankGain, true, sustain, false) },
        formulaSueloALaNota(velocity, velocityMul, bankGain, sustain, false), `g ${bankGain} v ${velocity}`);
    }
  }
});

test('el banco nunca sube el suelo: la nota fantasma de un banco caliente se queda en 0,28', () => {
  const fantasma = suelosDeLaNota(0.15, 1, 1.4, false, 0.5, false);
  assert.strictEqual(fantasma.velocidadDelPico * fantasma.bancoTrasElSuelo, 0.28);
});

test('el banco frío deja la dinámica: fuerza 0,3 y 0,8 suenan distinto', () => {
  const suave = { ...suelosDeLaNota(0.3, 1, 0.44, true, 0.5, false) };   // copia: el resultado es un objeto reutilizado
  const fuerte = { ...suelosDeLaNota(0.8, 1, 0.44, true, 0.5, false) };
  const diferenciaDb = 20 * Math.log10((fuerte.velocidadDelPico * fuerte.bancoTrasElSuelo) / (suave.velocidadDelPico * suave.bancoTrasElSuelo));
  assert.ok(diferenciaDb > 8, `diferencia ${diferenciaDb.toFixed(1)} dB`);
});
