#!/usr/bin/env node
/**
 * PRUEBA DE IDA Y VUELTA DE LA PERSISTENCIA (2026-11-05, fase 2 de la resolución en ticks)
 * ================================================================================================
 * El material del usuario se guarda en localStorage (src/persistence/midi-clips-store.js). Antes guardaba
 * `round(startStep)` y perdía el `subStep` (una nota entre dos celdas volvía a la celda entera al recargar) y, en un
 * clip en ticks, su verdad (`startTick`). Aquí, sin navegador: un clip de pasos de siempre se guarda IGUAL que antes
 * (mismas claves), uno con subStep lo conserva, y uno en ticks conserva marca, startTick y durationTicks.
 *   node scripts/test-persistencia-de-ticks.js
 * Síntomas: «al recargar la nota se mueve de sitio», se pierde el humanize, se pierde el tresillo al guardar.
 */
'use strict';
const path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'src/core/resolucion-de-clip.js'));
require(path.join(__dirname, '..', 'src/persistence/midi-clips-store.js'));
const { serializarMidiClip, deserializarMidiClip } = window.MidiClipsStore;
let fallos = 0;
const comprobar = (condicion, mensaje) => { if (!condicion) { fallos += 1; console.log('✗', mensaje); } };

const dePasos = { id: 'a', name: 'pasos', length: 16, notes: [{ pitch: 60, startStep: 4, durationSteps: 2, velocity: 90 }] };
const guardadoDePasos = serializarMidiClip(dePasos);
comprobar(JSON.stringify(Object.keys(guardadoDePasos.notes[0])) === JSON.stringify(['p', 's', 'd', 'v']), 'un clip de pasos se guarda con las mismas claves de siempre');
comprobar(!('tpn' in guardadoDePasos), 'un clip de pasos no lleva marca de ticks');

const conFraccion = { id: 'b', length: 16, notes: [{ pitch: 62, startStep: 4, subStep: 0.5, durationSteps: 2, velocity: 80 }] };
const vueltaConFraccion = deserializarMidiClip(serializarMidiClip(conFraccion));
comprobar(vueltaConFraccion.notes[0].subStep === 0.5 && vueltaConFraccion.notes[0].startStep === 4, 'el subStep sobrevive a guardar y recargar');

const enTicks = { id: 'c', length: 16, ticksPorNegra: 480, notes: [{ pitch: 64, startStep: 1, subStep: 1 / 3, startTick: 160, durationTicks: 160, durationSteps: 1, velocity: 70 }] };
const vueltaEnTicks = deserializarMidiClip(serializarMidiClip(enTicks));
comprobar(vueltaEnTicks.ticksPorNegra === 480, 'la marca del clip en ticks sobrevive');
comprobar(vueltaEnTicks.notes[0].startTick === 160 && vueltaEnTicks.notes[0].durationTicks === 160, 'startTick y durationTicks sobreviven');
comprobar(window.ResolucionDeClip.vistaDesincronizada(vueltaEnTicks).length === 0, 'la vista del clip en ticks recargado sigue sincronizada');

const viejo = { id: 'd', length: 16, notes: [{ p: 60, s: 2, d: 1, v: 100 }] };
const cargadoViejo = deserializarMidiClip(viejo);
comprobar(cargadoViejo.notes[0].startStep === 2 && !('subStep' in cargadoViejo.notes[0]) && !('ticksPorNegra' in cargadoViejo), 'lo guardado antes de este cambio carga igual');

if (fallos) { console.log(`✗ persistencia de ticks: ${fallos} fallo(s)`); process.exit(1); }
console.log('✓ persistencia de ticks: ida y vuelta de pasos, subStep y ticks sin perder nada (7 comprobaciones)');
