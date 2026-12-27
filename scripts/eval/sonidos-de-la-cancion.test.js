/**
 * ¿El mando ofrece los instrumentos de esta canción, y los gestos (rasgueo, arco, soplo) tocan los sonidos nuevos?
 * Uso: npm run test:sonidosdelacancion  (node --test, sin navegador: los mando-*.js de verdad, motor de mentira)
 * Mira: la tira sale de las pistas con clips y se completa con las del género; en la misma canción no quita ni reordena;
 * con la radio es la del compás que suena; solo se manda al preguntar y cuando cambia; los bancos del catálogo existen;
 * lo que el móvil manda de siempre no cambia de sonido ni de notas; el ukelele, el banjo, el saz y el sitar caen en su registro.
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const leer = (archivo) => fs.readFileSync(path.join(__dirname, '..', '..', 'src', archivo), 'utf8');
const PERFILES = Object.fromEntries([...leer('instruments/sampler-banks.js').matchAll(/^\s+"?([\w-]+)"?: \{ midiMin: (\d+), midiMax: (\d+)/gm)]
  .map(([, banco, midiMin, midiMax]) => [banco, { midiMin: Number(midiMin), midiMax: Number(midiMax) }]));

function montar() {
  const enviados = [];
  const relojes = new Map();
  const pistas = {
    balkan: { lead: 'clarinet', brass: 'trumpet-stac', chords: 'accordion', instrument: 'violin' },
    house: { lead: 'pluck', chords: 'dark-chord', pad: 'darkpad' },
  };
  const conClips = new Set(['lead', 'brass', 'chords', 'instrument', 'pad']);
  const entorno = {
    URLSearchParams, console, location: { search: '?mando=ws://localhost' }, STEPS: 16,
    setInterval: (hacer) => { relojes.set(relojes.size + 1, hacer); return relojes.size; }, clearInterval: (cual) => relojes.delete(cual),
    setTimeout: () => 0, clearTimeout: () => {}, document: { addEventListener() {}, getElementById: () => null },
    REAL_BANK_PLAYBACK_PROFILE: PERFILES, INSTRUMENT_REAL_SAMPLER_BANKS: {},
    RecetasYPaletas: { GENRE_LEAD_PALETTE: { balkan: ['clarinet', 'trumpet', 'violin', 'accordion', 'transverse-flute', 'clarinet'], house: ['pluck'] } },
    MandoMovil: { extensiones: {}, enviar: (aviso) => enviados.push(JSON.parse(JSON.stringify(aviso))), loQueSuena: () => null },
  };
  entorno.window = entorno;
  const poner = (genero, contador) => { entorno.state = { playing: true, autoComposerGenre: genero, autoComposerSongCounter: contador, channels: Object.fromEntries(Object.entries(pistas[genero]).map(([pista, instrument]) => [pista, { instrument }])) }; };
  poner('balkan', 1);
  entorno.getAutoDjComposerTrackBlueprints = (genero) => Object.keys(pistas[genero]).map((id) => ({ id }));
  entorno.getClipsForTrack = (pista) => (conClips.has(pista) ? [{}] : []);
  vm.createContext(entorno);
  for (const archivo of ['mando-teclado-sonido.js', 'mando-guitarra.js', 'mando-violin.js', 'mando-sonidos.js']) vm.runInContext(leer('mando/' + archivo), entorno);
  return { entorno, enviados, poner, conClips, pasaElTiempo: () => { for (const hacer of [...relojes.values()]) hacer(); }, preguntar: () => entorno.MandoMovil.extensiones['pide-sonidos'].recibir({}) };
}
const ids = (aviso) => aviso.cancion.map((uno) => uno.id);

test('la tira: lo que la canción lleva delante, y se completa con lo que pega', () => {
  const { enviados, poner, preguntar } = montar();
  preguntar();
  assert.deepStrictEqual(ids(enviados[0]), ['clarinete', 'violin', 'trompeta', 'acordeon', 'flauta']);
  assert.deepStrictEqual(enviados[0].cancion.map((uno) => uno.suena), [true, true, true, true, false]);
  assert.deepStrictEqual(enviados[0].cancion[0].registro, [50, 96]);
  poner('house', 2);   // todo sintes: los que pegan con cualquier cosa
  preguntar();
  assert.deepStrictEqual(ids(enviados[1]), ['electrico', 'organo', 'vibrafono']);
});

test('en la misma canción la tira no se mueve; en la siguiente sí', () => {
  const { entorno, enviados, conClips, poner, preguntar } = montar();
  conClips.delete('instrument');
  preguntar();
  const antes = ids(enviados[0]);
  conClips.delete('brass');
  entorno.state.channels.lead.instrument = 'sax';   // el invitado del puente entra por el que solo pegaba
  preguntar();
  assert.deepStrictEqual(ids(enviados[1]).slice(0, 3), antes.slice(0, 3));
  assert.ok(ids(enviados[1]).includes('saxo'));
  poner('balkan', 2);
  preguntar();
  assert.ok(!ids(enviados[2]).includes('saxo'));
});

test('solo se manda al preguntar y cuando cambia, y el catálogo solo a quien pregunta', () => {
  const { enviados, poner, pasaElTiempo, preguntar } = montar();
  pasaElTiempo();
  assert.strictEqual(enviados.length, 0);
  preguntar();
  pasaElTiempo(); pasaElTiempo();
  assert.strictEqual(enviados.length, 1);
  assert.deepStrictEqual(Object.keys(enviados[0].gestos).sort(), ['guitarra', 'metales', 'teclado', 'violin']);
  poner('house', 2);
  pasaElTiempo();
  assert.strictEqual(enviados.length, 2);
  assert.strictEqual(enviados[1].gestos, undefined);
});

test('con la radio, la del compás que suena y no la que se compone por delante', () => {
  const { entorno, enviados, preguntar } = montar();
  entorno.MandoMovil.loQueSuena = () => ({ genero: 'indian', cara: 'meditativo', sonidos: [{ id: 'sitar', suena: true }] });
  preguntar();
  assert.strictEqual(enviados[0].genero, 'indian');
  assert.deepStrictEqual(ids(enviados[0]), ['sitar']);
});

test('cada sonido del catálogo tiene su banco y su registro, y los de siempre no han cambiado', () => {
  const { entorno } = montar();
  const catalogo = entorno.MandoMovil.sonidos.catalogo;
  const bancos = leer('config/instruments-real.js');
  for (const [id, [banco]] of Object.entries(catalogo)) {
    assert.match(bancos, new RegExp('^    "?' + banco + '"?: \\{', 'm'), id);
    assert.ok(PERFILES[banco], id + ' sin registro');
    assert.strictEqual(entorno.MandoTecladoSonido.bancoDelSonido(id), banco, id);   // si no, mando-sonidos.js y el teclado dicen cosas distintas
  }
  const [, metales] = leer('mando/mando-metales.js').match(/const SOLISTAS_DE_SOPLO = \{([\s\S]*?)\n {2}\};/);
  const deSoplo = Object.fromEntries([...metales.matchAll(/(\w+): \{ banco: '([\w-]+)'/g)].map(([, id, banco]) => [id, banco]));
  assert.deepStrictEqual(deSoplo, Object.fromEntries(Object.entries(catalogo).filter(([, uno]) => uno[1] === 'metales').map(([id, uno]) => [id, uno[0]])));
});

test('el rasgueo: la guitarra, la de siempre; los demás, cada uno en sus cuerdas y su registro', () => {
  const { entorno } = montar();
  const { digitacion } = entorno.MandoMovil.guitarra;
  const plano = (notas) => JSON.parse(JSON.stringify(notas));
  assert.deepStrictEqual(plano(digitacion([0, 4, 7], false, false)), plano(digitacion([0, 4, 7], false, false, 'guitarra-flamenca')));
  assert.deepStrictEqual(plano(digitacion([0, 4, 7], false, false, 'ukelele')), [null, null, 67, 60, 64, 72]);   // el do de siempre: 0003
  for (const sonido of ['ukelele', 'banjo', 'saz', 'sitar']) {
    const { midiMin, midiMax } = PERFILES[entorno.MandoMovil.sonidos.catalogo[sonido][0]];
    for (let raiz = 0; raiz < 12; raiz += 1) {
      const notas = digitacion([raiz, (raiz + 3) % 12, (raiz + 7) % 12], false, false, sonido).filter((nota) => nota !== null);
      assert.ok(notas.length >= 3 && notas.every((nota) => nota >= midiMin && nota <= midiMax), `${sonido} ${raiz}: ${notas}`);
    }
    assert.strictEqual(digitacion([2, 5, 9], false, true, sonido).filter((nota) => nota !== null).length, 1);
  }
});

test('el arco: el erhu no se sale de lo que estira y los demás suben como siempre', () => {
  const { entorno } = montar();
  for (const tonica of [0, 5, 10, 11]) {
    entorno.MandoInstrumento = { escalaViva: () => ({ tonica, grados: [0, 2, 4, 5, 7, 9, 11] }) };
    const alturas = [...Array(14).keys()].map((grado) => entorno.MandoMovil.violin.notaDelGrado(grado, 'erhu'));
    assert.ok(alturas.every((nota, indice) => nota >= 59 && nota <= 84 && (!indice || nota >= alturas[indice - 1])), String(alturas));
  }
  entorno.MandoInstrumento = { escalaViva: () => ({ tonica: 0, grados: [0, 2, 4, 5, 7, 9, 11] }) };
  assert.strictEqual(entorno.MandoMovil.violin.notaDelGrado(13, 'violin'), 83);
});
