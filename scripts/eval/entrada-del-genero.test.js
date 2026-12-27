'use strict';
// ¿Entra un género con sus instrumentos puestos, y suelta la caché lo que ya no toca? Lógica pura, sin Chrome ni audio.
// Caso que lo motivó (2026-12-23): «al cambiar de género suena mal porque no están cargados los instrumentos», y una caja
// negra con 370 MB de gestos de violín pegados dos horas después de salir de clásica. Carga los archivos REALES en el
// orden de index.html (bank-preload antes que las políticas: un enganche al cargar se perdía sin avisar).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '../..');
const AHORA = 10_000_000;
const HACE_RATO = AHORA - 200_000;

function montar(estado = {}) {
  const pendientes = [];   // cargas pedidas: { banco, cobertura, terminar }
  const contexto = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, performance, Promise,
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null },
    loadedRealInstrumentBanks: new Map(),
    _preloadBanksGeneration: 0,
    devLog() {},
    normalizeRealSamplerBankKey: (clave) => (clave === 'accordion' ? 'accordion-real' : String(clave)),
    INSTRUMENT_REAL_SAMPLER_BANKS: Object.fromEntries(['oud', 'ney', 'upright-bass', 'violin', 'violin-sord', 'qanun', 'piano', 'rhodes'].map((clave) => [clave, {}])),
  };
  contexto.window = contexto;
  contexto.state = { playing: true, autoComposerGenre: 'house', autoComposerBars: 4, bpm: 120, channels: {}, ...estado };
  contexto.arrangementState = { tracks: [{ id: 'bass' }, { id: 'lead' }] };
  contexto.GENRE_TRACK_INSTRUMENTS = { arabic: { bass: 'upright-bass', lead: 'oud', winds: 'ney', flauta_que_no_existe: 'qanun' }, house: { bass: 'sub' } };
  contexto.AUTO_COMPOSER_GENRE_BANKS = { arabic: ['oud', 'qanun', 'violin'] };
  contexto.getAutoDjComposerTrackBlueprints = (genero) => (genero === 'arabic' ? [{ id: 'lead' }, { id: 'winds' }] : []);
  contexto.getGenreTrackInstrument = (genero, pista) => (contexto.GENRE_TRACK_INSTRUMENTS[genero] || {})[pista] || '';
  contexto.isElectronicGenre = (genero) => genero === 'house';
  contexto.loadRealInstrumentSamplerBank = (banco, _spec, _preset, _globales, opciones) => new Promise((resolver) => {
    pendientes.push({ banco, cobertura: Boolean(opciones && opciones.soloCobertura), terminar() {
      contexto.loadedRealInstrumentBanks.set(banco, { megas: 10, loadedAt: AHORA, provisional: Boolean(opciones && opciones.soloCobertura) });
      resolver();
    } });
  });
  vm.createContext(contexto);
  for (const archivo of ['src/instruments/bank-preload.js', 'src/instruments/politicas-de-banco-de-sampler.js', 'src/core/genre-transition.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'), contexto, { filename: archivo });
  }
  return { contexto, pendientes, meter: (banco, megas, extra = {}) => contexto.loadedRealInstrumentBanks.set(banco, { megas, loadedAt: HACE_RATO, ...extra }) };
}
const unRespiro = () => new Promise((resolver) => setTimeout(resolver, 5));
async function terminarTodo(pendientes) {
  for (let vuelta = 0; vuelta < 40; vuelta += 1) {
    while (pendientes.length) pendientes.shift().terminar();
    await unRespiro();
  }
}

test('los bancos de la entrada son los de sus pistas, no la paleta ni pistas que no existen', () => {
  const { contexto } = montar();
  assert.deepStrictEqual([...contexto.GenreTransition.bancosDeLaEntrada('arabic')], ['upright-bass', 'oud', 'ney']);
});

test('los bancos de la entrada llevan el nombre con el que se guardan en la caché', () => {
  const { contexto } = montar();
  contexto.INSTRUMENT_REAL_SAMPLER_BANKS.accordion = {};
  contexto.GENRE_TRACK_INSTRUMENTS.arabic.winds = 'accordion';
  assert.ok([...contexto.GenreTransition.bancosDeLaEntrada('arabic')].includes('accordion-real'));
});

test('el género encolado espera mientras baja y entra en cuanto tiene sus instrumentos', async () => {
  const { contexto, pendientes } = montar({ autoComposerPendingGenre: 'arabic' });
  contexto.precargarBancosDelGeneroPendiente('arabic');
  await unRespiro();
  assert.strictEqual(contexto.GenreTransition.puedeEntrar('arabic', true), false);
  await terminarTodo(pendientes);
  assert.strictEqual(contexto.GenreTransition.puedeEntrar('arabic', true), true);
});

test('la espera tiene tope: a mano 12 s, en rotación una sola vez', async () => {
  const { contexto } = montar({ autoComposerPendingGenre: 'arabic' });
  contexto.precargarBancosDelGeneroPendiente('arabic');
  await unRespiro();
  const respuestas = (esManual) => [1, 2, 3].map(() => contexto.GenreTransition.puedeEntrar('arabic', esManual));
  assert.deepStrictEqual(respuestas(false), [false, true, false]);
  contexto.state.bpm = 240;   // ciclos de 4 s: caben tres en 12 s
  contexto.GenreTransition.puedeEntrar('otro', true);   // cambia el destino: la cuenta empieza de cero
  assert.deepStrictEqual([1, 2, 3, 4].map(() => contexto.GenreTransition.puedeEntrar('arabic', true)), [false, false, false, true]);
});

test('no se espera a lo que nadie está bajando, ni en los electrónicos', () => {
  const { contexto } = montar();
  assert.strictEqual(contexto.GenreTransition.puedeEntrar('arabic', true), true);
  assert.strictEqual(contexto.GenreTransition.puedeEntrar('house', true), true);
});

test('lo que toca al entrar baja antes que el resto de la paleta', async () => {
  const { contexto, pendientes } = montar({ autoComposerPendingGenre: 'arabic' });
  contexto.precargarBancosDelGeneroPendiente('arabic');
  const orden = [];
  for (let vuelta = 0; vuelta < 30 && orden.length < 3; vuelta += 1) {
    await unRespiro();
    while (pendientes.length) { const carga = pendientes.shift(); orden.push(carga.banco); carga.terminar(); }
  }
  assert.deepStrictEqual(orden.slice().sort(), ['ney', 'oud', 'upright-bass']);
});

test('respiro: la cobertura del que entra no espera; las capas de lo que ya suena, sí', () => {
  const { contexto, meter } = montar({ autoComposerPendingGenre: 'arabic' });
  const { puedeEsperar } = contexto.PoliticasDeBanco.decodificacionConRespiro;
  assert.strictEqual(puedeEsperar('oud', true), false);
  assert.strictEqual(puedeEsperar('qanun', true), true);   // de su paleta, pero no toca al entrar
  contexto.state.autoComposerGenre = 'arabic';
  contexto.state.autoComposerPendingGenre = null;
  assert.strictEqual(puedeEsperar('oud', true), false);
  meter('oud', 5, { provisional: true });
  assert.strictEqual(puedeEsperar('oud', false), true);
  contexto.state.playing = false;
  assert.strictEqual(puedeEsperar('oud', false), false);
});

test('la prisa se engancha aunque bank-preload cargue antes que las políticas', async () => {
  const { contexto } = montar({ autoComposerPendingGenre: 'arabic' });
  const { decodificacionConRespiro } = contexto.PoliticasDeBanco;
  contexto.preloadInstrumentBanks(['rhodes']);
  await unRespiro();
  assert.strictEqual(decodificacionConRespiro.hayPrisa(), false);
  contexto.preloadInstrumentBanks(['oud']);
  await unRespiro();
  assert.strictEqual(decodificacionConRespiro.hayPrisa(), true);
});

test('los gestos de cuerda salen al dejar la orquesta, y con ella ni salen ni echan a nadie', () => {
  for (const [genero, quedan] of [['techno', ['rhodes']], ['classical', ['violin-sord', 'rhodes']]]) {
    const { contexto, meter } = montar({ autoComposerGenre: genero });
    meter('violin-sord', 300);
    meter('rhodes', 18);
    contexto.PoliticasDeBanco.acotarCachePorMegas(null, AHORA);
    assert.deepStrictEqual([...contexto.loadedRealInstrumentBanks.keys()], quedan, genero);
  }
});

test('un canal sin pista no protege su banco; con pista, el principal y el que entra, sí', () => {
  const { contexto, meter } = montar({
    autoComposerPendingGenre: 'arabic', instrumentSamplerBank: 'rhodes',
    channels: { strings: { instrument: 'violin' }, lead: { instrument: 'piano' } },
  });
  for (const banco of ['violin', 'piano', 'rhodes', 'oud']) meter(banco, 100);
  contexto.PoliticasDeBanco.acotarCachePorMegas(null, AHORA);
  assert.deepStrictEqual([...contexto.loadedRealInstrumentBanks.keys()], ['piano', 'rhodes', 'oud']);
});
