'use strict';
/**
 * PRUEBA del motivo de bajo por canción (motivo-de-bajo.js): que no mueva el ritmo, que el compás empiece en la raíz, que nada se salga de
 * la escala, que cada canción traiga el suyo y que el sub se quede quieto debajo del bajo medio.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const MENOR = [0, 2, 3, 5, 7, 8, 10];
const GENEROS = ['techno', 'minimal', 'hardtechno', 'gabber', 'hardcore', 'industrial', 'dark', 'edm', 'disco', 'funk', 'techhouse', 'breakbeat', 'trap', 'drill', 'afrobeats', 'dubstep'];
function motor() {
  const ventana = { state: { autoComposerPhraseRoot: 36, autoComposerKeyShift: 0 }, getAutoComposerScaleIntervals: () => MENOR };
  ventana.window = ventana;
  const contexto = vm.createContext(ventana);
  for (const archivo of ['src/core/semillas.js', 'src/autodj/motivo-de-bajo.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../..', archivo), 'utf8'), contexto);
  return ventana;
}
const linea = (raices) => raices.flatMap((raiz, compas) => [0, 3, 6, 8, 10, 14].map((paso) => ({ pitch: raiz, startStep: compas * 16 + paso, durationSteps: 2, velocity: 100 })));
const RAICES = [36, 36, 41, 43, 36, 36, 41, 43];
function tocar(ventana, genero, cancion) {
  ventana.state.autoComposerSongCounter = cancion;
  return ventana.MotivoDeBajo.aplicar(linea(RAICES), { genero, raices: RAICES, raiz: 36 });
}

test('el ritmo no se mueve, el compás empieza en la raíz y todo es de la escala', () => {
  const ventana = motor();
  for (const genero of GENEROS) {
    for (let cancion = 1; cancion <= 30; cancion += 1) {
      const notas = tocar(ventana, genero, cancion);
      assert.deepStrictEqual(notas.map((nota) => nota.startStep), linea(RAICES).map((nota) => nota.startStep));
      for (const nota of notas) {
        assert.ok(MENOR.includes((((nota.pitch - 36) % 12) + 12) % 12), `${genero} ${cancion}: ${nota.pitch}`);
        if (nota.startStep % 16 === 0) assert.strictEqual(nota.pitch, RAICES[nota.startStep / 16]);
      }
      const movidas = notas.filter((nota) => nota.__delMotivo).length;
      assert.ok(movidas / notas.length <= 0.42, `${genero} ${cancion}: se mueve demasiado (${movidas} de ${notas.length})`);
    }
  }
});

test('cada canción trae su dibujo, y la misma canción, el mismo', () => {
  const ventana = motor();
  for (const genero of GENEROS) {
    const dibujo = (cancion) => tocar(ventana, genero, cancion).map((nota) => nota.pitch).join('.');
    const vistas = Array.from({ length: 12 }, (_nada, cancion) => dibujo(cancion + 1));
    assert.ok(new Set(vistas).size >= 9, `${genero}: ${new Set(vistas).size} de 12`);
    assert.strictEqual(dibujo(5), vistas[4]);
  }
});

test('el sub se queda en la raíz, y los géneros que viven del pedal no se tocan', () => {
  const ventana = motor();
  ventana.state.autoComposerSongCounter = 3;
  const sub = ventana.MotivoDeBajo.aquietarElSub(linea([36]).map((nota, indice) => ({ ...nota, pitch: [36, 43, 48, 46, 41, 37][indice] })), { genero: 'techno', raices: [36], raiz: 36 });
  assert.deepStrictEqual(sub.map((nota) => nota.pitch), [36, 36, 48, 36, 36, 37]);   // la b2 del búnker se respeta
  for (const genero of ['goa', 'psytrance', 'trance', 'jazz', 'fusion']) assert.strictEqual(ventana.MotivoDeBajo.deLaCancion(genero), null);
});
