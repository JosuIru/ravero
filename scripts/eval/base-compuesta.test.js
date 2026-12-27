'use strict';
// La base compuesta (src/autodj/base-compuesta.js): cada canción su suelo, y siempre el mismo dentro de la canción.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '../..');
function motor() {
  const ventana = { state: {} };
  ventana.window = ventana;
  const contexto = vm.createContext(ventana);
  for (const archivo of ['src/core/semillas.js', 'src/autodj/base-compuesta.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'), contexto);
  }
  const poner = (genero, cara, cancion) => Object.assign(ventana.state, {
    autoComposerGenre: genero, autoComposerSongCounter: cancion, autoComposerSongRecipe: { genre: genero, name: cara },
  });
  return { base: ventana.BaseCompuesta, poner };
}
const retrato = (percusion) => JSON.stringify([percusion.bucle.voz, percusion.bucle.compases.map((compas) => [...compas]), percusion.siseo.pesos]);

test('cada canción trae su percusión, y repetir la canción repite la percusión', () => {
  const { base, poner } = motor();
  const vistas = [];
  for (let cancion = 1; cancion <= 40; cancion += 1) { poner('techno', 'bunker', cancion); vistas.push(retrato(base.percusion('techno'))); }
  assert.ok(new Set(vistas).size >= 36, `solo ${new Set(vistas).size} distintas de 40`);
  poner('techno', 'bunker', 7);
  assert.strictEqual(retrato(base.percusion('techno')), vistas[6]);
});

test('nada del siseo cae con el bombo, y el bucle como mucho una vez por compás', () => {
  const { base, poner } = motor();
  for (const [genero, cara] of [['techno', 'peaktime'], ['hardtechno', 'schranz'], ['minimal', 'clicky'], ['techhouse', 'groove']]) {
    for (let cancion = 1; cancion <= 30; cancion += 1) {
      poner(genero, cara, cancion);
      const { siseo, bucle } = base.percusion(genero);
      for (const paso of [0, 4, 8, 12]) assert.strictEqual(siseo.pesos[paso], 0);
      for (const compas of bucle.compases) assert.ok([...compas].filter((paso) => paso % 4 === 0).length <= 2);
    }
  }
});

test('el suelo no se repite en canciones seguidas de la misma vuelta y respeta la cara', () => {
  const { base, poner } = motor();
  for (let vuelta = 1; vuelta < 10; vuelta += 1) {
    const nombres = new Set();
    for (let lugar = 0; lugar < 4; lugar += 1) { poner('techno', 'hipnotico', vuelta * 4 + lugar); nombres.add(base.suelo('techno').nombre); }
    assert.strictEqual(nombres.size, 4);
  }
  for (let cancion = 1; cancion <= 30; cancion += 1) {
    poner('hardtechno', 'mainstage', cancion);
    assert.ok(['seco', 'galope'].includes(base.suelo('hardtechno').nombre));   // carta: bombo seco sin cola
  }
});

test('hard groove lleva tres golpes o más fuera del pulso y del contratiempo (carta)', () => {
  const { base, poner } = motor();
  for (let cancion = 1; cancion <= 40; cancion += 1) {
    poner('hardtechno', 'hard-groove', cancion);
    const compas = [...base.percusion('hardtechno').bucle.compases[0]];
    assert.ok(compas.filter((paso) => paso % 2 === 1).length >= 3, `canción ${cancion}: ${compas}`);
  }
});

test('los géneros de fuera de la familia no se enteran', () => {
  const { base, poner } = motor();
  for (const genero of ['house', 'rock', 'orbita', 'fusion']) {
    poner(genero, 'x', 3);
    for (const parte of ['percusion', 'rumble', 'bombo', 'suelo']) assert.strictEqual(base[parte](genero), null);
  }
});

test('las piezas sintetizadas llevan su preset y la mano de la canción; fuera de la familia, nada', () => {
  const { base, poner } = motor();
  const cadenas = { pitch: 7, decay: 0.26, drive: 0.35 };
  const tonos = new Set();
  for (let cancion = 1; cancion <= 20; cancion += 1) {
    poner('hardtechno', 'schranz', cancion);
    const charles = base.kitDeSintesis('hihat', cadenas);
    assert.ok(charles.pitch >= -7 && charles.pitch <= 9 && charles.decay > 0 && charles.escalaDeCola >= 0.5 && charles.escalaDeCola <= 2.6);
    tonos.add(charles.pitch.toFixed(2));
  }
  assert.ok(tonos.size >= 12, `solo ${tonos.size} afinaciones`);
  poner('dubstep', 'x', 1);
  assert.strictEqual(base.kitDeSintesis('hihat', cadenas), null);
});

test('el worklet de batería hace caso del kit, y sin kit suena como siempre', () => {
  const leer = fs.readFileSync(path.join(RAIZ, 'audio-worklet/drum-synth-processor.js'), 'utf8');
  let Procesador;
  const contexto = vm.createContext({
    sampleRate: 48000, currentTime: 0, Math, Float32Array,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } }, registerProcessor: (_nombre, clase) => { Procesador = clase; },
  });
  vm.runInContext(leer, contexto);
  const colaDe = (params) => {
    const procesador = new Procesador();
    procesador.handleMessage({ type: 'trigger', drum: 'hihat', time: 0, velocity: 0.9, params });
    const muestras = [];
    for (let bloque = 0; bloque < 150; bloque += 1) {
      const salida = [[new Float32Array(128), new Float32Array(128)]];
      contexto.currentTime = (bloque * 128) / 48000;
      procesador.process([], salida, {});
      muestras.push(...salida[0][0]);
    }
    assert.ok(muestras.every((muestra) => Number.isFinite(muestra) && Math.abs(muestra) <= 1));
    const total = muestras.reduce((suma, muestra) => suma + muestra * muestra, 0);
    let llevada = 0;
    return muestras.findIndex((muestra) => { llevada += muestra * muestra; return llevada >= 0.9 * total; });
  };
  const corto = colaDe({ openness: 0, kit: { pitch: -4, escalaDeCola: 0.5, metal: 0 } });
  const largo = colaDe({ openness: 0, kit: { pitch: 9, escalaDeCola: 2.6, metal: 0.7 } });
  assert.ok(largo > corto * 2, `cola corta ${corto}, larga ${largo}`);
});
