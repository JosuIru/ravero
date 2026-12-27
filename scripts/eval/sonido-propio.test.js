/**
 * ¿El «🎚 Sonido» de cada instrumento del mando (volumen, espacio y eco) hace lo que dice y no cambia nada si no se toca?
 * Uso: npm run test:sonidopropio  (node --test, sin navegador: mando-sonido-propio.js y mando-permisos.js de verdad, audio de mentira)
 * Mira: sin tocar nada el canal es transparente y no se monta ni sala ni eco; 0,5 es como siempre y 1 el doble; cada
 * móvil lleva lo suyo; el eco sigue al tempo; la sala se desconecta al callar; el pánico seca y deja los volúmenes; con
 * tope de volumen nadie sube por encima de como siempre.
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { webcrypto } = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const leer = (archivo) => fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'mando', archivo), 'utf8');

/** Un contexto de audio que solo apunta qué nodos se crean, a qué se conectan y qué valor se les pide. */
function contextoDeMentira() {
  const creados = [];
  const parametro = (valor) => ({ value: valor, cancelScheduledValues() {}, setValueAtTime(nuevo) { this.value = nuevo; }, linearRampToValueAtTime(nuevo) { this.value = nuevo; } });
  const nodo = (tipo, extra) => {
    const uno = Object.assign({ tipo, salidas: [], connect(destino) { this.salidas.push(destino); return destino; }, disconnect() { this.salidas = []; } }, extra);
    creados.push(uno);
    return uno;
  };
  const ctx = {
    currentTime: 0, sampleRate: 48000, creados,
    createGain: () => nodo('ganancia', { gain: parametro(1) }),
    createBiquadFilter: () => nodo('filtro', { type: '', frequency: parametro(0) }),
    createConvolver: () => nodo('sala', { buffer: null }),
    createDelay: () => nodo('retraso', { delayTime: parametro(0) }),
  };
  ctx.destination = nodo('altavoz', {});
  return ctx;
}

function montar() {
  const pendientes = new Map();
  let ahoraMs = 1000;
  let siguiente = 1;
  const avanzar = (ms) => {
    const fin = ahoraMs + ms;
    for (;;) {
      const [, uno] = [...pendientes].filter(([, otro]) => otro.cuando <= fin).sort((a, b) => a[1].cuando - b[1].cuando)[0] || [];
      if (!uno) break;
      ahoraMs = uno.cuando;
      uno.cuando += uno.cada;
      uno.hacer();
    }
    ahoraMs = fin;
  };
  const entorno = {
    URLSearchParams, crypto: webcrypto, console, location: { search: '?mando=ws://localhost' },
    Date: { now: () => ahoraMs },
    setInterval: (hacer, cada) => { pendientes.set(siguiente, { hacer, cuando: ahoraMs + cada, cada }); siguiente += 1; return siguiente - 1; },
    clearInterval: (cual) => pendientes.delete(cual),
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { addEventListener() {}, createElement: () => ({ style: {}, dataset: {}, classList: { add() {} }, setAttribute() {}, addEventListener() {}, append() {} }) },
    pasoDeAhora: 0.125,
    MandoMovil: { extensiones: {}, enviar: () => {} },
  };
  entorno.window = entorno;
  entorno.stepDuration = () => entorno.pasoDeAhora;
  entorno.createImpulseResponse = () => ({ sala: true });
  vm.createContext(entorno);
  vm.runInContext(leer('mando-permisos.js'), entorno);
  vm.runInContext(leer('mando-sonido-propio.js'), entorno);
  const mando = entorno.MandoMovil;
  const ctx = contextoDeMentira();
  entorno.masterBus = ctx.createGain();
  const deSiempre = ctx.createGain();
  const pide = (id, resto, nivel) => {
    const dato = Object.assign({ tipo: 'sonido', origen: { id, nivel: nivel || 'invitado' } }, resto);
    if (mando.permisos.permite(dato)) mando.extensiones.sonido.recibir(dato);
  };
  const cuantos = (tipo) => ctx.creados.filter((uno) => uno.tipo === tipo).length;
  return { entorno, mando, propio: mando.sonidoPropio, ctx, deSiempre, pide, cuantos, avanzar, vigilantes: () => pendientes.size };
}

test('sin tocar nada, el canal deja pasar el sonido tal cual y no se monta ni sala ni eco', () => {
  const sala = montar();
  const entrada = sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre);
  assert.notEqual(entrada, sala.deSiempre);
  assert.equal(entrada.gain.value, 1);
  assert.deepEqual(entrada.salidas, [sala.deSiempre]);
  assert.equal(sala.cuantos('sala') + sala.cuantos('retraso'), 0);
  assert.equal(sala.vigilantes(), 0, 'nada que vigilar');
  assert.equal(sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre), entrada, 'el mismo canal la segunda vez');
});

test('un instrumento que aún no lleva canal sale por donde salía', () => {
  const sala = montar();
  assert.equal(sala.propio.canal(sala.ctx, 'm1', 'bolas', sala.deSiempre), sala.deSiempre);
  assert.equal(sala.propio.salidaPara(sala.ctx, 'm1', 'bolas', () => sala.deSiempre), sala.deSiempre);
  sala.pide('m1', { instrumento: 'bolas', volumen: 1 });
  assert.equal(sala.propio.estado().length, 0);
});

test('volumen: 0,5 es como siempre, 1 el doble (+6 dB) y 0 calla; llegue antes o después de la primera nota', () => {
  const sala = montar();
  sala.pide('m1', { instrumento: 'pandero', volumen: 1 });
  const entrada = sala.propio.canal(sala.ctx, 'm1', 'pandero', sala.deSiempre);
  assert.equal(entrada.gain.value, 2);
  sala.pide('m1', { instrumento: 'pandero', volumen: 0.5 });
  assert.equal(entrada.gain.value, 1);
  sala.pide('m1', { instrumento: 'pandero', volumen: 0 });
  assert.equal(entrada.gain.value, 0);
  sala.pide('m1', { instrumento: 'pandero', volumen: 7 });
  assert.equal(entrada.gain.value, 2, 'fuera de recorrido, al tope');
  sala.pide('m1', { instrumento: 'pandero', volumen: 'mucho', espacio: null });
  assert.equal(entrada.gain.value, 2, 'lo que no es un número no cambia nada');
});

test('cada móvil y cada instrumento llevan lo suyo', () => {
  const sala = montar();
  const deAne = sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre);
  const deIker = sala.propio.canal(sala.ctx, 'm2', 'guitarra', sala.deSiempre);
  const panderoDeAne = sala.propio.canal(sala.ctx, 'm1', 'pandero', sala.deSiempre);
  sala.pide('m1', { instrumento: 'guitarra', volumen: 0.25, espacio: 0.5 });
  assert.equal(deAne.gain.value, 0.5);
  assert.equal(deIker.gain.value, 1);
  assert.equal(panderoDeAne.gain.value, 1);
  assert.deepEqual(deIker.salidas, [sala.deSiempre], 'a la sala solo manda quien lo pidió');
  assert.equal(deAne.salidas.length, 2);
});

test('el espacio monta UNA sala para todos, y se desconecta cuando nadie manda y la cola se apagó', () => {
  const sala = montar();
  sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre);
  sala.propio.canal(sala.ctx, 'm2', 'pandero', sala.deSiempre);
  sala.pide('m1', { instrumento: 'guitarra', espacio: 1 });
  sala.pide('m2', { instrumento: 'pandero', espacio: 0.5 });
  assert.equal(sala.cuantos('sala'), 1);
  assert.equal(sala.propio.nodos('m1', 'guitarra').salaConectada, true);
  assert.ok(Math.abs(sala.propio.nodos('m2', 'pandero').aLaSala.gain.value - 1) < 1e-9);
  assert.ok(sala.propio.nodos('m1', 'guitarra').retorno.salidas.includes(sala.entorno.masterBus), 'vuelve al máster');
  sala.pide('m1', { instrumento: 'guitarra', espacio: 0 });
  sala.avanzar(8000);
  assert.equal(sala.propio.nodos('m1', 'guitarra').salaConectada, true, 'el otro sigue mandando');
  sala.pide('m2', { instrumento: 'pandero', espacio: 0 });
  sala.avanzar(2000);
  assert.equal(sala.propio.nodos('m1', 'guitarra').salaConectada, true, 'la cola aún suena');
  sala.avanzar(6000);
  assert.equal(sala.propio.nodos('m1', 'guitarra').salaConectada, false);
  assert.equal(sala.vigilantes(), 0, 'y deja de vigilar');
  sala.pide('m2', { instrumento: 'pandero', espacio: 0.3 });
  assert.equal(sala.propio.nodos('m1', 'guitarra').salaConectada, true, 'vuelve al pedirla');
  assert.equal(sala.cuantos('sala'), 1);
});

test('el eco va a tres semicorcheas y sigue al tempo; su lazo no crece', () => {
  const sala = montar();
  sala.propio.canal(sala.ctx, 'm1', 'pandero', sala.deSiempre);
  sala.pide('m1', { instrumento: 'pandero', eco: 1 });
  assert.ok(Math.abs(sala.propio.nodos('m1', 'pandero').retrasoDelEco - 0.375) < 1e-9);
  sala.entorno.pasoDeAhora = 0.1;
  sala.avanzar(1500);
  assert.ok(Math.abs(sala.propio.nodos('m1', 'pandero').retrasoDelEco - 0.3) < 1e-9);
  const retraso = sala.ctx.creados.find((uno) => uno.tipo === 'retraso');
  const lazo = sala.ctx.creados.filter((uno) => uno.tipo === 'ganancia' && uno.salidas.includes(retraso) && uno.gain.value !== 1);
  assert.equal(lazo.length, 1);
  assert.ok(lazo[0].gain.value < 1);
  assert.equal(sala.cuantos('sala'), 1, 'la sala existe pero…');
  assert.equal(sala.propio.nodos('m1', 'pandero').salaConectada, false, '…no trabaja si nadie la pide');
});

test('quien se hacía una salida por voz recibe un nodo suyo, y el canal se hace UNA salida de las de siempre', () => {
  const sala = montar();
  let hechas = 0;
  const fabrica = () => { hechas += 1; return sala.deSiempre; };
  const primera = sala.propio.salidaPara(sala.ctx, 'm1', 'trikitixa', fabrica);
  const segunda = sala.propio.salidaPara(sala.ctx, 'm1', 'trikitixa', fabrica);
  assert.notEqual(primera, segunda);
  assert.equal(hechas, 1);
  const entrada = sala.propio.nodos('m1', 'trikitixa').entrada;
  assert.deepEqual(primera.salidas, [entrada]);
  assert.deepEqual(entrada.salidas, [sala.deSiempre]);
  primera.disconnect();   // la voz acaba y suelta lo suyo: el canal y la otra voz siguen
  assert.deepEqual(segunda.salidas, [entrada]);
  assert.deepEqual(entrada.salidas, [sala.deSiempre]);
  sala.pide('m1', { instrumento: 'trikitixa', volumen: 1 });
  assert.equal(entrada.gain.value, 2);
});

test('el pánico seca a todos y deja los volúmenes', () => {
  const sala = montar();
  const entrada = sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre);
  sala.pide('m1', { instrumento: 'guitarra', volumen: 0.8, espacio: 0.7, eco: 0.6 });
  sala.mando.permisos.panico();
  const nodos = sala.propio.nodos('m1', 'guitarra');
  assert.equal(nodos.aLaSala.gain.value, 0);
  assert.equal(nodos.alEco.gain.value, 0);
  assert.equal(entrada.gain.value, 1.6);
});

test('de la mesa a la radio el canal se rehace en el contexto nuevo con lo que el móvil tenía pedido', () => {
  const sala = montar();
  sala.pide('m1', { instrumento: 'guitarra', volumen: 1, eco: 0.5 });
  const enLaMesa = sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre);
  const radio = contextoDeMentira();
  const salidaDeLaRadio = radio.createGain();
  sala.entorno.MandoMovil.dondeSuena = () => ({ ctx: radio, salida: salidaDeLaRadio, enRadio: true, rejilla: { paso: 0.2 } });
  const enLaRadio = sala.propio.canal(radio, 'm1', 'guitarra', salidaDeLaRadio);
  assert.notEqual(enLaRadio, enLaMesa);
  assert.equal(enLaRadio.gain.value, 2);
  assert.deepEqual(enLaMesa.salidas, [], 'el viejo queda suelto');
  const nodos = sala.propio.nodos('m1', 'guitarra');
  assert.ok(nodos.retorno.salidas.includes(salidaDeLaRadio), 'el eco vuelve por la entrada de la radio');
  assert.ok(Math.abs(nodos.retrasoDelEco - 0.6) < 1e-9, 'y va al tempo de la radio');
});

test('sin permiso de tocar no se cambia nada, y con tope de volumen nadie sube por encima de como siempre', () => {
  const sala = montar();
  const permisos = sala.mando.permisos;
  permisos.alPresencia([{ id: 'jefe', nivel: 'admin' }, { id: 'm1', nivel: 'invitado' }]);
  permisos.darCorona('jefe');
  const entrada = sala.propio.canal(sala.ctx, 'm1', 'guitarra', sala.deSiempre);
  sala.mando.extensiones.permisos.recibir({ tipo: 'permisos', limites: { invitados: { volumen: 0.6 } }, origen: { id: 'jefe', nivel: 'admin' } });
  sala.pide('m1', { instrumento: 'guitarra', volumen: 1 });
  assert.equal(entrada.gain.value, 1, 'acotado a 0,5');
  sala.pide('m1', { instrumento: 'guitarra', volumen: 0.2 });
  assert.equal(entrada.gain.value, 0.4, 'bajar sí puede');
  sala.mando.extensiones.permisos.recibir({ tipo: 'permisos', invitados: { tocar: false }, origen: { id: 'jefe', nivel: 'admin' } });
  sala.pide('m1', { instrumento: 'guitarra', volumen: 0.5, espacio: 1 });
  assert.equal(entrada.gain.value, 0.4);
  assert.equal(sala.propio.nodos('m1', 'guitarra').aLaSala, null);
});
