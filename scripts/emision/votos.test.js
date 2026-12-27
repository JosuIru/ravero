// Prueba del recuento del `!genero` (node scripts/emision/votos.test.js).
'use strict';
const assert = require('assert');
const { leerOrden, crearReconocedor, crearRonda } = require('./votos');

const catalogo = [
  { id: 'celtic', nombre: 'Atlántica' }, { id: 'psytrance', nombre: 'Psytrance' },
  { id: 'house', nombre: 'House' }, { id: 'hardtechno', nombre: 'Hard techno' }, { id: 'techno', nombre: 'Techno' },
];
const reconocer = crearReconocedor(catalogo);

assert.strictEqual(leerOrden('!genero celta'), 'celta');
assert.strictEqual(leerOrden('!GÉNERO  hard techno'), 'hard techno');
assert.strictEqual(leerOrden('hola !genero house'), null, 'solo al principio del mensaje');
assert.strictEqual(leerOrden('!genero'), null);

assert.strictEqual(reconocer('ATLANTICA'), 'celtic', 'por el nombre, sin tildes');
assert.strictEqual(reconocer('celtic'), 'celtic', 'por el id');
assert.strictEqual(reconocer('hard techno'), 'hardtechno', 'con espacio');
assert.strictEqual(reconocer('psy'), 'psytrance', 'prefijo único');
assert.strictEqual(reconocer('tec'), 'techno', 'prefijo único (hardtechno no empieza por tec)');
assert.strictEqual(reconocer('ha'), null, 'prefijo demasiado corto');
assert.strictEqual(reconocer('polka'), null, 'fuera de la parrilla');
assert.strictEqual(reconocer('Celta'), 'celtic', 'alias en castellano');
assert.strictEqual(reconocer('balcanico'), null, 'alias cuyo destino no está en la parrilla');

const ronda = crearRonda();
assert.strictEqual(ronda.lider(), null);
ronda.votar('ana', 'house');
ronda.votar('ben', 'celtic');
assert.strictEqual(ronda.lider(), 'house', 'empate: el que llegó antes');
ronda.votar('cris', 'celtic');
assert.strictEqual(ronda.lider(), 'celtic');
ronda.votar('ben', 'house');
assert.strictEqual(ronda.lider(), 'house', 'el último voto del autor manda');
assert.deepStrictEqual(ronda.recuento(), { house: 2, celtic: 1 });
assert.strictEqual(ronda.cuantos(), 3);
console.log('✓ votos: orden, reconocedor y ronda');
