/**
 * ¿«🎚 El técnico» del mando toca la mesa a tiempo en cualquier género, y sin encenderlo no cambia nada?
 * Uso: npm run test:tecnico  (node --test, sin navegador: tecnico-de-dub.js, mando-tecnico.js y mando-permisos.js de verdad)
 * Mira: apagado no toca nada; el golpe va en la caja que suena de verdad; el bajo vuelve en el uno; la base sola entra y
 * sale en el uno y vuelve si se va un móvil; con una mezcla no se calla nada; en la radio avisa; el pánico lo suelta.
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { webcrypto } = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const leer = (archivo) => fs.readFileSync(path.join(__dirname, '..', '..', 'src', archivo), 'utf8');
const PASO_S = 0.125;

function montar(genero = 'house') {
  const parametro = (valor) => {
    const suyo = { value: valor, apuntes: [] };
    for (const orden of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) suyo[orden] = (objetivo, cuando) => { suyo.apuntes.push([orden, objetivo, cuando]); };
    suyo.cancelScheduledValues = () => {};
    return suyo;
  };
  const contexto = { sampleRate: 8000, currentTime: 0 };
  const nodo = (tipo) => {
    const suyo = { tipo, context: contexto, salidas: [], connect(destino) { this.salidas.push(destino); return destino; }, disconnect() {}, start() {}, stop() {} };
    for (const nombre of ['gain', 'pan', 'frequency', 'detune', 'delayTime', 'Q']) suyo[nombre] = parametro(1);
    return suyo;
  };
  for (const tipo of ['Gain', 'Delay', 'BiquadFilter', 'WaveShaper', 'StereoPanner', 'Oscillator', 'Convolver']) contexto['create' + tipo] = () => nodo(tipo);
  contexto.createBuffer = (canales, largo) => ({ getChannelData: () => new Float32Array(largo) });
  const canales = Object.fromEntries(['kick', 'snare', 'hihat', 'bass', 'clap'].map((pista) => [pista, { sidechainGain: nodo('corte'), pan: nodo('pan') }]));
  const melodicos = ['lead', 'chords', 'pad'].map((pista) => ({ __pista: pista, gain: nodo('corte'), fader: nodo('fader'), filter: nodo('filtro') }));
  const enviados = [];
  const entorno = {
    URLSearchParams, crypto: webcrypto, console, location: { search: '?mando=ws://localhost' }, localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, Math, Date,
    document: { addEventListener() {}, createElement: () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {} }) },
    AzarDeAudio: { tirar: () => 0.5 }, audioCtx: contexto, channels: canales, canalesMelodicosActivos: () => melodicos,
    busDelContexto: () => nodo('destino'), stepDuration: () => PASO_S, STEPS: 16,
    state: { autoComposerGenre: genero, autoComposerMacroPhase: 'groove', autoComposerSongCounter: 1, playing: true },
    MandoMovil: { extensiones: {}, enviar: (mensaje) => enviados.push(JSON.parse(JSON.stringify(mensaje))) },
  };
  entorno.window = entorno;
  vm.createContext(entorno);
  for (const archivo of ['mando/notas-compartidas.js', 'audio/tecnico-de-dub.js', 'audio/golpes-reales-del-tecnico.js', 'mando/mando-permisos.js', 'mando/mando-tecnico-en-la-radio.js', 'mando/mando-tecnico.js']) vm.runInContext(leer(archivo), entorno);
  let absoluto = 0;
  const sala = {
    entorno, canales, melodicos, enviados, mando: entorno.MandoMovil, tecnico: entorno.TecnicoDeDub, cajas: [4, 12],
    pide: (resto) => { const dato = Object.assign({ tipo: 'tecnico', origen: { id: 'm1', nivel: 'admin' } }, resto); if (entorno.MandoMovil.permisos.permite(dato)) entorno.MandoMovil.extensiones.tecnico.recibir(dato); },
    pasos(cuantos) {
      for (let vez = 0; vez < cuantos; vez += 1, absoluto += 1) {
        const numero = absoluto % 16;
        contexto.currentTime = Math.max(0, absoluto * PASO_S - 0.15);
        entorno.TecnicoDeDub.paso(numero, absoluto * PASO_S, absoluto);
        if (sala.cajas.includes(numero)) entorno.NotasCompartidas.golpe('snare', absoluto * PASO_S, 0.9);
        if (numero === 7) entorno.NotasCompartidas.golpe('snare', absoluto * PASO_S, 0.2);   // un fantasma
      }
    },
    saltar: (cuantos) => { absoluto += cuantos; },
    // A qué pasos (del compás) se abrió algún envío de ese canal.
    envios: (canal) => (canal.pan || canal.fader).salidas.flatMap((envio) => envio.gain.apuntes.filter(([orden, valor]) => orden === 'linearRampToValueAtTime' && valor > 0).map(([, , cuando]) => Math.round(cuando / PASO_S) % 16)),
    cortes: (canal) => (canal.sidechainGain || canal.gain).gain.apuntes.map(([, objetivo, cuando]) => [objetivo, Math.round(cuando / PASO_S)]),
  };
  return sala;
}

test('sin encenderlo no toca nada fuera del dub', () => {
  const sala = montar();
  sala.pasos(64);
  sala.pide({});
  sala.pasos(64);
  for (const canal of [...Object.values(sala.canales), ...sala.melodicos]) { assert.deepEqual(sala.cortes(canal), []); assert.deepEqual(sala.envios(canal), []); }
  assert.equal(sala.tecnico.activo(), false);
});

test('la caja se va al eco en el golpe que suena de verdad, no en el fantasma', () => {
  for (const [cajas, esperado] of [[[4, 12], [4]], [[8], [8]]]) {
    const sala = montar();
    sala.cajas = cajas;
    sala.pide({});
    sala.pasos(33);
    sala.pide({ gesto: 'caja' });
    sala.pide({ gesto: 'caja' });
    sala.pasos(32);
    assert.deepEqual(sala.envios(sala.canales.snare), esperado);
    assert.deepEqual(sala.envios(sala.canales.bass), []);
  }
});

test('el bajo se va en el tiempo y vuelve en el uno', () => {
  const sala = montar();
  sala.pide({});
  sala.pasos(18);   // siguiente paso: el 2 del segundo compás
  sala.pide({ gesto: 'bajo' });
  sala.pasos(32);
  assert.deepEqual(sala.cortes(sala.canales.bass), [[0, 20], [1, 32]]);
  assert.deepEqual(sala.cortes(sala.canales.kick), []);
});

test('la base sola entra y sale en el uno, y vuelve la banda si se va un móvil', () => {
  const sala = montar();
  sala.pasos(20);
  sala.pide({ base: true });
  sala.pasos(20);
  assert.equal(sala.cortes(sala.melodicos[0])[0][1], 32);
  assert.deepEqual(sala.cortes(sala.canales.bass), []);
  assert.equal(sala.tecnico.activo(), true);
  sala.mando.extensiones.tecnico.soltar();
  sala.pasos(20);
  assert.deepEqual(sala.cortes(sala.melodicos[0]).pop(), [1, 48]);
  assert.equal(sala.enviados.filter((uno) => uno.tipo === 'tecnico-estado').pop().base, false);
});

test('suave y medio nunca callan pistas enteras; a tope, nunca el bombo', () => {
  for (const nivel of [1, 2, 3]) {
    const sala = montar('techno');
    sala.pide({ nivel });
    sala.pasos(16 * 200);
    assert.deepEqual(sala.cortes(sala.canales.kick), []);
    if (nivel < 3) for (const canal of sala.melodicos) assert.deepEqual(sala.cortes(canal), []);
    else assert.ok(sala.cortes(sala.melodicos[0]).length > 0);
    assert.ok(sala.envios(sala.canales.snare).length > 0);
    assert.equal(sala.tecnico.activo(), nivel === 3);
  }
});

test('con una mezcla no se calla nada, pero el eco sí sale', () => {
  const sala = montar();
  sala.pide({ nivel: 3, base: true });
  sala.entorno.state.autoComposerSecondaryGenre = 'reggae';
  sala.entorno.state.autoComposerGenreBlend = 0.4;
  sala.pasos(33);
  sala.pide({ gesto: 'bajo' });
  sala.pide({ gesto: 'melodia' });
  sala.pasos(40);
  assert.deepEqual(sala.cortes(sala.canales.bass), []);
  assert.deepEqual(sala.cortes(sala.melodicos[0]), []);
  assert.equal(sala.envios(sala.melodicos[0]).length, 1);
});

test('en la radio avisa, y el pánico lo suelta todo', () => {
  const sala = montar();
  sala.entorno.radioActiva = () => true;
  sala.pide({ gesto: 'caja' });
  assert.equal(sala.enviados.find((uno) => uno.tipo === 'acuse').motivo, 'radio');
  sala.entorno.radioActiva = () => false;
  sala.pide({ nivel: 2, base: true });
  sala.pasos(20);
  sala.mando.tecnico.soltarTodo();
  sala.pasos(20);
  assert.deepEqual(sala.cortes(sala.melodicos[0]).pop()[0], 1);
  assert.deepEqual([sala.tecnico.mando.estado().nivel, sala.tecnico.mando.estado().base], [0, false]);
});

test('lo pedido con la música parada no sale todo junto al arrancar', () => {
  const sala = montar();
  sala.pide({});
  sala.pasos(16);
  sala.pide({ gesto: 'sirena' });
  sala.pasos(4);
  assert.equal(sala.tecnico.estado.sirenas, 1);
  sala.pide({ gesto: 'sirena' });   // parada: el reloj del audio sigue y nadie da pasos
  sala.saltar(80);
  sala.pasos(16);
  assert.equal(sala.tecnico.estado.sirenas, 1);
});

test('un invitado sin permiso de efectos no toca la mesa', () => {
  const sala = montar();
  sala.pide({ nivel: 3, origen: { id: 'm2', nivel: 'invitado' } });
  assert.equal(sala.tecnico.mando.estado().nivel, 0);
});

// En la radio: sin pistas sueltas, sobre la canción entera (mando-tecnico-en-la-radio.js).
function conRadio(sala) {
  const { MandoMovil, audioCtx } = sala.entorno;
  const nodoNuevo = () => audioCtx.createGain();
  const radio = { toma: nodoNuevo(), graves: nodoNuevo(), salida: nodoNuevo(), alPaso: null, suena: true };
  sala.entorno.radioActiva = () => radio.suena;
  MandoMovil.dondeSuena = () => (radio.suena ? { ctx: audioCtx, enRadio: true, salida: radio.salida } : { ctx: audioCtx, enRadio: false });
  MandoMovil.efectosEnLaRadio = { nodosDelTecnico: () => ({ toma: radio.toma, graves: radio.graves }) };
  MandoMovil.makina = { PASOS_POR_COMPAS: 16, suscribir: (_nombre, alPaso) => { radio.alPaso = alPaso; }, soltar: () => { radio.alPaso = null; } };
  radio.pasos = (cuantos, desde = 0) => {
    for (let paso = desde; paso < desde + cuantos; paso += 1) {
      radio.alPaso?.({ paso, pasoEnCompas: paso % 16, compas: Math.floor(paso / 16), cuando: paso * PASO_S, duracion: PASO_S, ctx: audioCtx, enRadio: true });
    }
  };
  return radio;
}

test('en la radio toca el sencillo: dice qué gestos hay y no monta nada hasta que se pide', () => {
  const sala = montar();
  const radio = conRadio(sala);
  sala.pide({});
  const estado = sala.enviados.filter((uno) => uno.tipo === 'tecnico-estado').at(-1);
  assert.equal(estado.radio, true);
  assert.equal(estado.sePuede, true);
  assert.deepEqual(estado.gestos, ['melodia', 'muelle', 'cinta', 'bajo', 'sirena']);
  assert.equal(radio.alPaso, null);
  assert.equal(radio.toma.salidas.length, 0);
});

test('en la radio los graves se van en el tiempo y vuelven en el uno; el muelle espera al 2 o al 4', () => {
  const sala = montar();
  const radio = conRadio(sala);
  sala.pide({ gesto: 'bajo' });
  sala.pide({ gesto: 'muelle' });
  radio.pasos(16);
  const cortes = radio.graves.gain.apuntes.filter(([orden]) => orden === 'setTargetAtTime').map(([, objetivo, cuando]) => [objetivo, Math.round(cuando / PASO_S)]);
  assert.deepEqual(cortes, [[-40, 0], [0, 16]]);
  assert.equal(sala.mando.tecnicoEnLaRadio.estado().ultimo.paso, 4);
  assert.equal(sala.enviados.some((uno) => uno.tipo === 'acuse'), false);
});

test('en la radio el nivel toca solo, y con la radio parada o el pánico deja el reloj', () => {
  const sala = montar();
  const radio = conRadio(sala);
  sala.pide({ nivel: 3 });
  radio.pasos(16 * 32);
  assert.ok(sala.mando.tecnicoEnLaRadio.estado().melodia + sala.mando.tecnicoEnLaRadio.estado().cinta > 0);
  sala.mando.tecnico.soltarTodo();
  assert.equal(radio.alPaso, null);
  sala.pide({ nivel: 1 });
  assert.notEqual(radio.alPaso, null);
  radio.suena = false;
  sala.pide({});
  assert.equal(radio.alPaso, null);
});
