/**
 * RULETA DE LA MÚSICA: ¿a cero calla TODO, también la batería, aunque cambie el género?
 * ============================================================================
 * 2026-12-24, el usuario: «solo suena percusión, ha sido al cambiar a techno y mezclarlo con dub». La ruleta del mando
 * restaba lo que valía la preganancia de la batería al moverla; el motor la cambiaba con el género y la diferencia se
 * colaba. Carga src/mando/mando-musica.js con un audio de mentira y mira lo que queda sonando, el cartel y su botón.
 * Síntomas: solo suena percusión, solo suena batería, no se oye la música, música callada desde el mando.
 * Uso: npm run test:ruleta
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const codigo = fs.readFileSync(path.resolve(__dirname, '../../src/mando/mando-musica.js'), 'utf8');
let fallos = 0;
function comprobar(condicion, texto) {
  console.log(`  ${condicion ? '✓' : '✗'} ${texto}`);
  if (!condicion) fallos += 1;
}

function elementoFalso() {
  return {
    style: {}, hijos: [], oyentes: {}, textContent: '',
    setAttribute() {}, append(...nuevos) { this.hijos.push(...nuevos); },
    addEventListener(nombre, oyente) { this.oyentes[nombre] = oyente; },
  };
}

const contexto = { currentTime: 1 };
const musica = { value: 1 };
const bateria = { value: 2 };
const restado = new Map();   // lo que el aparte quita a cada parámetro, fijado al pedir (como en mando-puente.js)
const intervalos = new Map();
const cuerpo = elementoFalso();
let mandos = 1;
const ventana = {
  audioCtx: contexto,
  musicDuckGainNode: { context: contexto, gain: musica },
  MandoMovil: {
    extensiones: {}, mandos: () => mandos, enviar() {},
    aparte: {
      preparar: () => true,
      pedir: (ctx, parametro, quien, profundidad) => restado.set(parametro, parametro.value * profundidad),
      retirar: (parametro) => restado.delete(parametro),
    },
  },
};
vm.runInNewContext(codigo, {
  window: ventana, URLSearchParams, location: { search: '?mando=prueba' },
  document: { body: cuerpo, createElement: elementoFalso },
  drumsBusPreGainNode: { context: contexto, gain: bateria },
  setInterval: (tarea) => { intervalos.set(1, tarea); return 1; },
  clearInterval: (cual) => intervalos.delete(cual),
});
const pasaElTiempo = () => { for (const tarea of intervalos.values()) tarea(); };
const loQueSuena = (parametro) => Math.abs(parametro.value - (restado.get(parametro) || 0));
const mandar = (dato) => ventana.MandoMovil.extensiones.musica.recibir(dato);

console.log('RULETA DE LA MÚSICA:');
mandar({});
comprobar(intervalos.size === 0 && cuerpo.hijos.length === 0, 'preguntar el nivel no vigila nada ni enseña el cartel');
mandar({ nivel: 0, de: 'Ane' });
comprobar(loQueSuena(musica) === 0 && loQueSuena(bateria) === 0, 'a cero callan la música y la batería');
bateria.value = 0.9;   // techno: otra preganancia
pasaElTiempo();
comprobar(loQueSuena(bateria) === 0, 'al cambiar de género la batería sigue callada');
const cartel = cuerpo.hijos[0];
comprobar(cartel && cartel.style.display !== 'none' && /callada.*Ane/.test(cartel.hijos[0].textContent), 'el cartel dice que está callada y quién ha sido');
mandar({ nivel: 0.25 });
bateria.value = 1.6;
pasaElTiempo();
comprobar(Math.abs(loQueSuena(bateria) - 0.4) < 1e-9, 'al 25 % la batería se queda en su 25 %');
cartel.hijos[1].oyentes.click();
comprobar(loQueSuena(musica) === 1 && loQueSuena(bateria) === 1.6, 'el botón del cartel devuelve la música entera');
comprobar(cartel.style.display === 'none' && intervalos.size === 0, 'y se van el cartel y el vigilante');
mandar({ nivel: 0 });
mandos = 0;
ventana.MandoMovil.extensiones.musica.soltar();
comprobar(loQueSuena(bateria) === 1.6 && cartel.style.display === 'none', 'si se van todos los móviles, la música vuelve');

console.log(fallos ? `✗ ${fallos} fallos` : '✓ la ruleta de la música cumple');
process.exit(fallos ? 1 : 0);
