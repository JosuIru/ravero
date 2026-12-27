/**
 * ¿El modo fiesta reparte bien los instrumentos entre los móviles?
 * Uso: npm run test:fiesta  (node --test, sin navegador: mando-permisos.js y mando-fiesta.js de verdad, reloj simulado)
 * Mira: un puesto por persona, quien vuelve con otro número recupera el suyo, los que no caben votan y entran al quedar
 * sitio, sin permiso de tocar no hay puesto, y sin fiesta no se manda nada.
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { webcrypto } = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const leer = (archivo) => fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'mando', archivo), 'utf8');

/** Un reloj que solo avanza cuando se le dice (el Node del proyecto es el 18: su simulador no lleva la fecha). */
function relojDeMentira() {
  const pendientes = new Map();
  let ahora = 1000;
  let siguiente = 1;
  const apuntar = (hacer, ms, cada) => { pendientes.set(siguiente, { hacer, cuando: ahora + ms, cada }); siguiente += 1; return siguiente - 1; };
  return {
    Date: { now: () => ahora },
    setTimeout: (hacer, ms) => apuntar(hacer, Number(ms) || 0, 0),
    setInterval: (hacer, ms) => apuntar(hacer, ms, ms),
    borrar: (cual) => pendientes.delete(cual),
    avanzar(ms) {
      const fin = ahora + ms;
      for (;;) {
        const [cual, uno] = [...pendientes].filter(([, otro]) => otro.cuando <= fin).sort((a, b) => a[1].cuando - b[1].cuando)[0] || [];
        if (!uno) break;
        ahora = uno.cuando;
        if (uno.cada) uno.cuando += uno.cada; else pendientes.delete(cual);
        uno.hacer();
      }
      ahora = fin;
    },
  };
}

function elementoDeMentira() {
  return {
    style: {}, dataset: {}, open: false, classList: { add() {} },
    setAttribute() {}, addEventListener() {}, append() {}, replaceChildren() {}, remove() {},
    showModal() { this.open = true; }, close() { this.open = false; },
  };
}

function montar() {
  const reloj = relojDeMentira();
  const enviados = [];
  const acciones = [];
  const entorno = {
    URLSearchParams, crypto: webcrypto, console, location: { search: '?mando=ws://localhost' },
    Date: reloj.Date, setTimeout: reloj.setTimeout, setInterval: reloj.setInterval, clearTimeout: reloj.borrar, clearInterval: reloj.borrar,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { createElement: elementoDeMentira, body: elementoDeMentira(), addEventListener() {} },
    MandoMovil: { extensiones: { accion: { recibir: (dato) => acciones.push(dato.accion) } }, enviar: (mensaje) => enviados.push(JSON.parse(JSON.stringify(mensaje))) },
  };
  entorno.window = entorno;
  vm.createContext(entorno);
  vm.runInContext(leer('mando-permisos.js'), entorno);
  vm.runInContext(leer('mando-fiesta.js'), entorno);
  const mando = entorno.MandoMovil;
  const entran = (...ids) => { mando.permisos.alPresencia(ids.map((id) => ({ id, nivel: id === 'jefe' ? 'admin' : 'invitado' }))); reloj.avanzar(1000); };
  const pide = (id, resto, apodo) => {
    const dato = Object.assign({ tipo: 'fiesta-pide', de: apodo, origen: { id, nivel: 'invitado' } }, resto);
    if (mando.permisos.permite(dato)) mando.extensiones['fiesta-pide'].recibir(dato);
  };
  const ultimo = (id) => enviados.filter((uno) => uno.tipo === 'fiesta' && uno.para === id).pop();
  return { reloj, mando, fiesta: mando.fiesta, enviados, acciones, entran, pide, ultimo };
}

test('sin fiesta no se manda ningún mensaje de fiesta', () => {
  const sala = montar();
  sala.entran('jefe', 'm1');
  assert.equal(sala.enviados.filter((uno) => uno.tipo.startsWith('fiesta')).length, 0);
});

test('cada invitado recibe un instrumento distinto; el anfitrión, ninguno sin pedirlo', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('jefe', 'm1', 'm2', 'm3');
  const puestos = ['m1', 'm2', 'm3'].map((id) => sala.ultimo(id).puesto);
  assert.equal(new Set(puestos).size, 3);
  assert.ok(puestos.every(Boolean));
  assert.equal(sala.ultimo('jefe').puesto, null);
  assert.ok(!sala.ultimo('m1').puestos.includes(puestos[1]), 'no se ofrece uno ocupado');
});

test('quien vuelve con otro número y el mismo apodo recupera su instrumento', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('m1', 'm2');
  sala.pide('m1', { accion: 'quiero', puesto: 'violin' }, 'Ane');
  assert.equal(sala.ultimo('m1').puesto, 'violin');
  sala.entran('m2');
  sala.mando.permisos.alPresencia([{ id: 'm2', nivel: 'invitado' }, { id: 'm9', nivel: 'invitado' }]);
  sala.pide('m9', { accion: 'estado' }, 'Ane');
  assert.equal(sala.ultimo('m9').puesto, 'violin');
});

test('el puesto de quien no vuelve queda libre tras el margen', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('m1');
  const suyo = sala.ultimo('m1').puesto;
  sala.entran();
  assert.equal(sala.fiesta.puestos().length, 1);
  sala.reloj.avanzar(26000);
  assert.equal(sala.fiesta.puestos().length, 0);
  sala.entran('m2');
  assert.equal(sala.ultimo('m2').puesto, suyo);
});

test('los que no caben votan, y entran cuando queda un sitio', () => {
  const sala = montar();
  sala.fiesta.ponerPlazas(2);
  sala.fiesta.empezar();
  sala.entran('m1', 'm2', 'm3');
  assert.equal(sala.ultimo('m3').puesto, null);
  assert.deepEqual(sala.ultimo('m3').puestos, []);
  sala.pide('m3', { accion: 'quiero', puesto: 'teremin' }, 'Iker');
  assert.equal(sala.ultimo('m3').motivo, 'ocupado');
  sala.entran('m2', 'm3');
  sala.reloj.avanzar(26000);
  assert.ok(sala.ultimo('m3').puesto);
});

test('«otro» cambia, no quita el suyo a nadie y pedir uno ocupado conserva el propio', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('m1', 'm2');
  const [primero, delOtro] = [sala.ultimo('m1').puesto, sala.ultimo('m2').puesto];
  sala.pide('m1', { accion: 'otro' }, 'Ane');
  const segundo = sala.ultimo('m1').puesto;
  assert.ok(segundo && segundo !== primero && segundo !== delOtro);
  sala.pide('m1', { accion: 'quiero', puesto: delOtro }, 'Ane');
  assert.equal(sala.ultimo('m1').puesto, segundo);
  assert.equal(sala.ultimo('m1').motivo, 'ocupado');
  for (let veces = 0; veces < 30; veces += 1) sala.pide('m1', { accion: 'otro' }, 'Ane');
  assert.equal(sala.fiesta.puestos().length, 2);
  assert.ok(!['violin', 'trikitixa', 'teremin'].includes(sala.ultimo('m1').puesto), 'los difíciles, solo pidiéndolos');
});

test('sin permiso de tocar no hay puesto, y vuelve al devolverlo', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('jefe', 'm1');
  const permisos = (tocar) => sala.mando.extensiones.permisos.recibir({ tipo: 'permisos', invitados: { tocar }, origen: { id: 'jefe', nivel: 'admin' } });
  permisos(false);
  assert.equal(sala.ultimo('m1').puesto, null);
  permisos(true);
  assert.ok(sala.ultimo('m1').puesto);
});

test('la cuenta atrás se repite, llega también al que entra tarde, y acaba en el drop', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('m1');
  sala.fiesta.empezarLaCuenta();
  sala.reloj.avanzar(5000);
  const cuentas = () => sala.enviados.filter((uno) => uno.tipo === 'fiesta-cuenta').map((uno) => uno.faltanMs);
  const antes = cuentas().length;
  assert.ok(antes >= 3);
  sala.entran('m1', 'm2');
  assert.ok(cuentas().length > antes);
  sala.reloj.avanzar(6000);
  assert.equal(cuentas().pop(), 0);
  assert.deepEqual(sala.acciones, ['drop']);
});

test('terminar suelta a todos y no cuenta nada más', () => {
  const sala = montar();
  sala.fiesta.empezar();
  sala.entran('m1');
  sala.fiesta.empezarLaCuenta();
  sala.fiesta.terminar();
  assert.deepEqual(sala.enviados.pop(), { v: 1, tipo: 'fiesta', activa: false });
  sala.reloj.avanzar(60000);
  assert.deepEqual(sala.acciones, []);
  sala.pide('m1', { accion: 'estado' }, 'Ane');
  assert.equal(sala.ultimo('m1').activa, false);
});
