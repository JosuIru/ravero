/**
 * LA MELODÍA ESCRITA SOBRE LOS CAMBIOS, COMPROBADA NOTA A NOTA (2026-12-25, cinematic batalla y asombro)
 * =====================================================================================================
 * Los temas de src/autodj/melodia-sobre-los-cambios.js están escritos a mano. Si uno falla, no avisa: FuerteEsAcorde le mueve
 * la nota al colocarlo y el gesto se deshace sin ruido. Aquí se comprueba que cada compás suma ocho corcheas, que lo que cae en
 * tiempo fuerte es del acorde de su compás o resuelve en él por grado, que ninguna nota tenida muerde a un semitono, que cada
 * tema cabe en el registro de su voz en las doce tónicas, y que la cara declara los mismos acordes sobre los que se escribió.
 *
 * Uso: npm run test:melodiacine
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..', '..');
const contexto = vm.createContext({ window: { FraseRealYTema: {} }, state: {} });
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/autodj/melodia-sobre-los-cambios.js'), 'utf8'), contexto);
const REPERTORIO = contexto.window.FraseRealYTema.REPERTORIO_SOBRE_LOS_CAMBIOS;

const claseDe = (semitono) => ((semitono % 12) + 12) % 12;
const ESCALAS = { fanfarria: [0, 2, 4, 5, 7, 9, 11], maravilla: [0, 2, 4, 6, 7, 9, 11] };
const CARAS = { fanfarria: 'batalla', maravilla: 'asombro' };

// La tríada del compás y su séptima: de la escala, o mayor con séptima mayor en los acordes prestados (bVI y bVII de batalla).
function acordeSobre(raiz, escala) {
  const grado = escala.indexOf(raiz);
  return grado < 0 ? [0, 4, 7, 11].map((intervalo) => claseDe(raiz + intervalo)) : [0, 2, 4, 6].map((salto) => escala[(grado + salto) % 7]);
}

function fallosDelTema(compases, cambios, escala) {
  const fallos = [];
  const notas = [];
  compases.forEach((figuras, compas) => {
    let corchea = 0;
    for (const [semitono, duracion] of figuras) { if (semitono !== null) notas.push({ compas, corchea, semitono, duracion }); corchea += duracion; }
    if (corchea !== 8) fallos.push(`compás ${compas + 1}: suma ${corchea} corcheas`);
  });
  notas.forEach((nota, indice) => {
    const acorde = acordeSobre(cambios[nota.compas], escala);
    if (acorde.includes(claseDe(nota.semitono))) return;
    const muerde = [-1, 1].some((roce) => acorde.includes(claseDe(nota.semitono + roce)));
    if (nota.duracion >= 2 && muerde) fallos.push(`compás ${nota.compas + 1}: ${nota.semitono} tenida muerde el acorde`);
    const siguiente = notas[indice + 1];
    const resuelve = siguiente && siguiente.semitono !== nota.semitono && Math.abs(siguiente.semitono - nota.semitono) <= 2
      && acordeSobre(cambios[siguiente.compas], escala).includes(claseDe(siguiente.semitono));
    if (nota.corchea % 2 === 0 && !resuelve) fallos.push(`compás ${nota.compas + 1}: ${nota.semitono} en tiempo fuerte sin resolver`);
  });
  return fallos;
}

for (const [nombre, repertorio] of Object.entries(REPERTORIO)) {
  test(`${nombre}: cada tema va sobre sus acordes`, () => {
    for (const tema of repertorio.temas) {
      const conOtraCadencia = [...tema.compases.slice(0, 6), ...tema.otraCadencia];
      for (const version of [tema.compases, conOtraCadencia]) {
        assert.strictEqual(version.length, 8, tema.nombre);
        assert.deepStrictEqual(fallosDelTema(version, repertorio.cambios, ESCALAS[nombre]), [], tema.nombre);
      }
    }
  });

  test(`${nombre}: cada tema cabe en el registro de su voz en las doce tónicas`, () => {
    const [suelo, techo] = repertorio.registro;
    for (const tema of repertorio.temas) {
      const semitonos = [...tema.compases, ...tema.otraCadencia].flat().map(([semitono]) => semitono).filter((semitono) => semitono !== null);
      assert.ok(Math.max(...semitonos) - Math.min(...semitonos) + 11 <= techo - suelo, tema.nombre);
    }
  });

  test(`${nombre}: la cara ${CARAS[nombre]} declara los acordes sobre los que está escrito`, () => {
    const recetas = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'), 'utf8');
    const receta = recetas.split('\n').find((linea) => linea.includes(`{ name: '${CARAS[nombre]}'`));
    assert.ok(receta.includes(`melodiaSobreLosCambios: '${nombre}'`));
    assert.ok(receta.includes(`cambiosDeFuera: [${[...repertorio.cambios].join(', ')}]`));
  });
}

test('control: un tema con una nota fuera del acorde en el uno se ve', () => {
  const [, ...resto] = REPERTORIO.fanfarria.temas[0].compases;
  const roto = [[[6, 2], [0, 6]], ...resto];
  assert.ok(fallosDelTema(roto, REPERTORIO.fanfarria.cambios, ESCALAS.fanfarria).length > 0);
});
