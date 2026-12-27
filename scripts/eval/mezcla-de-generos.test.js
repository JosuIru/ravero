'use strict';
/**
 * MEZCLA DE GÉNEROS: ¿la base se queda quieta, hay un solo bombo y se respeta el tono declarado? Lógica pura, sin navegador (2026-12-27).
 *   node --test scripts/eval/mezcla-de-generos.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const RAIZ = path.join(__dirname, '../..');
const BOMBO_A_NEGRAS = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

function motor() {
  const nada = () => {};
  const window = {
    console: { log: nada, warn: nada, error: nada }, setTimeout: nada, STEPS: 16, audioCtx: { currentTime: 0 },
    document: { getElementById: () => null }, isBankCached: () => true, PercusionDeMuestras: { tocarBuffer: nada },
    state: { patterns: { kick: BOMBO_A_NEGRAS }, autoComposerSongCounter: 1, playing: false },
  };
  window.window = window;
  vm.createContext(window);
  for (const archivo of ['config/pattern-configs.js', 'autodj/edm-engine.js', 'autodj/caracter-de-genero.js', 'autodj/reparto-de-papeles.js',
    'autodj/deriva-de-genero.js', 'audio/percusion-del-alma.js', 'autocomposer/genre-blend.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', archivo), 'utf8'), window, { filename: archivo });
  }
  window.mezclar = (base, alma, cantidad) => Object.assign(window.state,
    { autoComposerGenre: base, autoComposerSecondaryGenre: alma, autoComposerGenreBlend: cantidad });
  return window;
}

test('la deriva no cambia de base hasta el outro, y allí propone el relevo', () => {
  const forma = ['groove', 'build', 'peak', 'break', 'build', 'peak', 'final'];
  for (const inicio of [0.25, 0.35, 0.5]) {
    const window = motor();
    window.mezclar('house', 'trance', inicio);
    window.DerivaDeGenero.adoptarBlendDeRotacion(inicio);
    for (const fase of forma) {
      window.DerivaDeGenero.alCambiarDeFase(fase);
      assert.equal(window.RepartoDePapeles.actual().base, 'house', `${fase} desde ${inicio}`);
    }
    window.DerivaDeGenero.alCambiarDeFase('outro');
    assert.equal(window.RepartoDePapeles.actual().base, 'trance');
    assert.equal(window.DerivaDeGenero.relevoPropuesto(), 'trance');
  }
});

function piezasDelInvitado(base, alma) {
  const window = motor();
  const piezas = new Set();
  window.triggerDrumViaWorklet = (pieza) => { piezas.add(pieza); return true; };
  window.PercusionDeMuestras.tocarBuffer = (banco) => piezas.add(banco);
  window.mezclar(base, alma, 0.5);
  for (let paso = 0; paso < 16; paso += 1) window.PercusionDelAlma.disparar(paso, 1);
  return piezas;
}

test('entre dos máquinas hay un solo bombo; sobre una banda, la máquina pone el suyo', () => {
  for (const [base, alma] of [['house', 'techno'], ['techno', 'drumandbass']]) {
    const piezas = piezasDelInvitado(base, alma);
    assert.ok(!piezas.has('kick'), `${base} + ${alma}`);
    assert.ok(piezas.has('hihat') && piezas.has('clap'), 'el invitado conserva charles y palmas');
  }
  const conChapa = piezasDelInvitado('techno', 'industrial');
  assert.ok(!conChapa.has('kick') && conChapa.has('metal-perc'));
  assert.ok(piezasDelInvitado('rock', 'techno').has('kick'));
});

test('un cero declarado en el tono sigue siendo cero, y manda el swing de la cara', () => {
  const window = motor();
  window.AUTO_COMPOSER_TONE_PROFILES = { mixed: {}, acustico: { sidechain: 0, swing: 0.1 }, medieval: { sidechain: 0, swing: 0 } };
  window.swingIdiomaticoDelGenero = (genero) => (genero === 'acustico' ? 0.3 : 0);
  window.mezclar('acustico', 'medieval', 0.5);
  window.applyBlendedGenreSettings();
  assert.equal(window.state.sidechain, 0);
  assert.ok(Math.abs(window.state.swing - 0.225) < 1e-9);   // 0,3 de la cara, un cuarto de camino hacia 0
});

test('entre dos clubs el invitado acompaña con su firma y su sinte, sin repetir la de la base', () => {
  const window = motor();
  for (const archivo of ['autodj/color-de-almas-sueltas.js', 'autodj/capas-del-alma.js', 'autodj/maquina-del-alma.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', archivo), 'utf8'), window, { filename: archivo });
  }
  const llamadas = [];
  const escritor = (nombre) => (midiClip, contexto) => { llamadas.push([nombre, contexto.generoDelAlma]); midiClip.notes = [1]; return true; };
  window.ElectronicaQuePulsa = { generarStabHipnotico: escritor('stab'), generarStabHouse: escritor('house'), generarArpTrance: escritor('arpegio'), generarLinea303: escritor('303') };
  window.GENRE_TRACK_INSTRUMENTS = { house: { synth_stab: 'fm-epiano' }, trance: { arp: 'pluck' }, acid: { arp: 'acid' }, goa: { arp: 'pluck' }, drumandbass: { lead: 'x' } };
  window.getAutoDjComposerTrackBlueprints = () => [{ id: 'chords' }, { id: 'synth_stab' }];
  const color = (base, alma, cantidad = 0.35) => {
    window.mezclar(base, alma, cantidad);
    llamadas.length = 0;
    const midiClip = {};
    const escrito = window.CapasDelAlma.escribirColorDelAlmaEnLaArmonia(midiClip, 'chords', { clip: {} });
    assert.equal(window.CapasDelAlma.escribirColorDelAlmaEnLaArmonia({}, 'synth_stab', { clip: {} }), false, 'una sola pista de armonía');
    return { quien: escrito ? llamadas[0].join(':') : null, timbre: window.CapasDelAlma.instrumentoDelColorDe(base, 'chords'), entera: midiClip.__figuraQueNoSeRalea === true };
  };
  assert.deepEqual(color('house', 'trance'), { quien: 'arpegio:trance', timbre: 'pluck', entera: true });
  assert.deepEqual(color('techno', 'house'), { quien: 'house:house', timbre: 'fm-epiano', entera: true });
  assert.deepEqual(color('house', 'acid'), { quien: '303:acid', timbre: 'acid', entera: true });
  // El sinte del invitado se precarga: si es un banco real y no está en la caché, sonaría el de la base.
  window.GENRE_TRACK_INSTRUMENTS.hardcore = { synth_stab: 'fm-piano' };
  window.mezclar('house', 'hardcore', 0.35);
  assert.ok(window.CapasDelAlma.bancosParaPrecargar('hardcore').includes('fm-piano'));
  const nada = { quien: null, timbre: null, entera: false };
  assert.deepEqual(color('trance', 'goa'), nada);          // firman igual
  assert.deepEqual(color('house', 'drumandbass'), nada);   // su firma es una frase
  assert.deepEqual(color('house', 'trance', 0.05), nada);  // al 5 % solo asoma
  assert.deepEqual(color('rock', 'trance'), nada);         // sobre una banda ya está la pista `maquina`
});

test('el timbre de la firma de una máquina se precarga con el invitado: el piano de hardcore', () => {
  const window = motor();
  for (const archivo of ['autodj/color-de-almas-sueltas.js', 'autodj/capas-del-alma.js', 'autodj/maquina-del-alma.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', archivo), 'utf8'), window, { filename: archivo });
  }
  window.GENRE_TRACK_INSTRUMENTS = { hardcore: { synth_stab: 'fm-piano' }, rock: { synth_stab: 'organ' } };
  assert.ok(window.CapasDelAlma.bancosParaPrecargar('hardcore').includes('fm-piano'));
  assert.ok(!window.CapasDelAlma.bancosParaPrecargar('rock').includes('organ'), 'una banda no firma como máquina');
});
