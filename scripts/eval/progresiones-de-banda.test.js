'use strict';
/**
 * PRUEBA de los acordes y los ritmos por canción (progresiones-de-banda.js, ritmos-de-la-cancion.js, deejay-instrumental.js): que cada canción
 * traiga los suyos, que repetir la canción los repita y que ninguna cara se salga de lo que pide su carta.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '../..');
const ESCALAS = { mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], mixolidio: [0, 2, 4, 5, 7, 9, 10] };
function motor(escala = 'mayor') {
  const ventana = { state: {}, PartituraDeCancion: {}, gradosArmonicosVivos: () => ESCALAS[escala] };
  ventana.window = ventana;
  ventana.getActiveSongRecipe = () => ventana.state.autoComposerSongRecipe;
  const contexto = vm.createContext(ventana);
  for (const archivo of ['src/core/semillas.js', 'src/autocomposer/tablas-reales-de-motivo.js', 'src/autocomposer/ritmos-de-la-cancion.js', 'src/autodj/idiomas-de-banda.js', 'src/autodj/progresiones-de-banda.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'), contexto);
  }
  return ventana;
}

test('doce canciones seguidas, casi doce estrofas distintas; y la misma canción, la misma', () => {
  for (const [genero, escala] of [['bossanova', 'mayor'], ['salsa', 'mayor'], ['ska', 'menor'], ['hardrock', 'menor'], ['metal', 'menor'],
    ['rock', 'mayor'], ['punk', 'mayor'], ['grunge', 'menor'], ['funkrock', 'mayor'], ['funk', 'menor'], ['soul', 'mayor'], ['gospel', 'mayor'], ['rnb', 'mayor'], ['country', 'mayor'], ['pop', 'mayor'], ['pop', 'menor'], ['latin', 'menor']]) {
    const { componer } = motor(escala).ProgresionesDeBanda;
    const estrofa = (cancion) => componer({ genero, cara: '', cancion, seccion: 'verse' }).join('-');
    const vistas = Array.from({ length: 12 }, (_nada, cancion) => estrofa(cancion));
    assert.ok(new Set(vistas).size >= 9, `${genero}: ${new Set(vistas).size} de 12`);
    assert.strictEqual(estrofa(5), vistas[5]);
    assert.ok(vistas.every((progresion) => progresion.split('-').length === 8));
  }
});

test('las caras respetan su carta: vamp de dos acordes, tres pilares, y el blues duro no se toca', () => {
  const { componer } = motor('mayor').ProgresionesDeBanda;
  for (let cancion = 1; cancion <= 40; cancion += 1) {
    for (const seccion of ['verse', 'chorus', 'bridge']) {
      assert.ok(new Set(componer({ genero: 'salsa', cara: 'mambo', cancion, seccion })).size <= 2);
      assert.ok(componer({ genero: 'salsa', cara: 'son', cancion, seccion }).every((semitono) => [0, 5, 7].includes(semitono)));
    }
  }
  for (const [genero, cara, raices] of [['latin', 'cumbia', [0, 7]], ['punk', 'oi', [0, 5, 7]], ['rock', 'garage', [0, 5, 7]], ['country', 'cajun', [0, 5, 7]], ['grunge', 'himno-sucio', [0, 5, 10]], ['pop', 'nocturno', [0, 3, 5, 8, 10]]]) {
    for (let cancion = 1; cancion <= 30; cancion += 1) for (const seccion of ['verse', 'chorus', 'bridge']) assert.ok(componer({ genero, cara, cancion, seccion }).every((semitono) => raices.includes(semitono)), `${genero}:${cara}`);
  }
  assert.strictEqual(componer({ genero: 'rock', cara: 'blues-rock', cancion: 1, seccion: 'verse' }), null);
  assert.ok(componer({ genero: 'latin', cara: 'bolero', cancion: 1, seccion: 'verse' }).length === 8);
  assert.strictEqual(componer({ genero: 'hardrock', cara: 'shuffle-duro', cancion: 1, seccion: 'verse' }), null);
  assert.strictEqual(componer({ genero: 'blues', cara: '', cancion: 1, seccion: 'verse' }), null);
});

test('los compases del solista suman dieciséis pasos y cambian de una canción a otra', () => {
  const ventana = motor();
  for (const [genero, cara] of [['bossanova', 'classic-bossa'], ['bossanova', 'samba-jazz'], ['salsa', 'son'], ['hardrock', 'riff-boogie'], ['metal', 'power'], ['raggamuffin', 'singjay'], ['chillout', 'lounge']]) {
    const motivos = [];
    for (let cancion = 1; cancion <= 20; cancion += 1) {
      ventana.state = { autoComposerSongCounter: cancion, autoComposerSongRecipe: { genre: genero, name: cara } };
      for (let sitio = 0; sitio < 4; sitio += 1) {
        const duraciones = ventana.RitmosDeLaCancion.duracionesDelCompas({ genero, compas: sitio, sitio, cierra: sitio === 3 });
        assert.strictEqual(duraciones.reduce((suma, duracion) => suma + duracion, 0), 16);
        if (sitio === 0) motivos.push(duraciones.join());
      }
    }
    assert.ok(new Set(motivos).size >= 12, `${genero}:${cara} ${new Set(motivos).size} de 20`);
  }
});

test('el deejay del ragga recita otro flow en cada canción, y la respuesta empieza como la llamada', () => {
  const ventana = motor('menor');
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/autodj/deejay-instrumental.js'), 'utf8'), ventana.window);
  const flows = [];
  for (let cancion = 1; cancion <= 20; cancion += 1) {
    ventana.state = { autoComposerGenre: 'raggamuffin', autoComposerSongCounter: cancion };
    ventana.midiClips = { voz: { notes: [{ pitch: 60, startStep: 0 }, { pitch: 63, startStep: 4 }] } };
    ventana.DeejayInstrumental.aplicar({ trackId: 'melody', midiClipId: 'voz', startBar: 8, durationBars: 2 });
    const pasos = ventana.midiClips.voz.notes.map((nota) => nota.startStep);
    const [llamada, respuesta] = [pasos.filter((paso) => paso < 16), pasos.filter((paso) => paso >= 16).map((paso) => paso - 16)];
    assert.strictEqual(llamada[0], 0);
    assert.deepStrictEqual(llamada.slice(0, 3), respuesta.slice(0, 3));
    flows.push(pasos.join());
  }
  assert.ok(new Set(flows).size >= 17, `${new Set(flows).size} de 20`);
});
