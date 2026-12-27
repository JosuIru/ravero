#!/usr/bin/env node
/**
 * ARRANCAR EL MOTOR EN NODE (A3, segunda forma — EXPERIMENTAL, 2026-09-17).
 *
 * Ejecuta los scripts del perfil `motor` (dist/motor/perfil-motor.json + stubs de interfaz) UNO A
 * UNO en el contexto global de Node, como hace el navegador con cada <script>: un archivo que lance
 * al cargar no tumba a los demás, y se anota. Después pide a Motor.componer la parrilla de un
 * género y la compara con la huella del navegador (el harness: house/20260709/24 = 2fcb7d60).
 *
 * Lo que este script imprime ES la lista de la fase B: archivo por archivo, qué falta del
 * navegador para que el compositor corra sin él.
 *
 * Uso: node scripts/motor/node/arrancar-motor.js [--genero=house] [--compases=24] [--semilla=20260709] [--completa]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const repo = path.resolve(__dirname, '..', '..', '..');
const { instalarEntorno } = require('./entorno-node.js');

function argVal(name, fallback) { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.slice(name.length + 3) : fallback; }
const genero = argVal('genero', 'house');
const compases = Number(argVal('compases', '24')) || 24;
const semilla = Number(argVal('semilla', '20260709')) >>> 0;
const completa = process.argv.includes('--completa');

// La consola propia se guarda ANTES de silenciar la del motor (instalarEntorno la sustituye).
const salida = console.log.bind(console);
const entorno = instalarEntorno({ repo, silencioso: !process.argv.includes('--verboso') });

const perfil = JSON.parse(fs.readFileSync(path.join(repo, 'dist', 'motor', 'perfil-motor.json'), 'utf8'));
const scripts = ['dist/motor/stubs-interfaz.js', ...perfil.dentro];
const erroresDeCarga = [];
const t0 = Date.now();
for (const ruta of scripts) {
  let codigo;
  try { codigo = fs.readFileSync(path.join(repo, ruta), 'utf8'); } catch (e) { erroresDeCarga.push({ ruta, error: `no existe (${e.message})` }); continue; }
  try {
    vm.runInThisContext(codigo, { filename: ruta });
  } catch (e) {
    erroresDeCarga.push({ ruta, error: String(e && e.message || e).slice(0, 140) });
  }
}
const porClase = {};
for (const { error } of erroresDeCarga) { const k = error.replace(/'[^']*'|"[^"]*"/g, '…').replace(/\b[a-zA-Z_$][\w$]*\b(?= is not defined)/, 'X').slice(0, 60); porClase[k] = (porClase[k] || 0) + 1; }
salida(`Cargados ${scripts.length - erroresDeCarga.length}/${scripts.length} scripts (${erroresDeCarga.length} con error al cargar).`);
for (const [k, n] of Object.entries(porClase).sort((a, b) => b[1] - a[1]).slice(0, 12)) salida(`  ${String(n).padStart(3)}× ${k}`);
if (process.argv.includes('--lista')) for (const e of erroresDeCarga) salida(`  - ${e.ruta}: ${e.error}`);

const g = globalThis;
salida(`Motor: ${typeof g.Motor} · state: ${typeof g.state} · refresh: ${typeof g.refreshAutoDjManagedClipMidi} · setGenre: ${typeof g.setAutoComposerGenre} · runBar: ${typeof g.runAutoComposerBar}`);
if (typeof g.Motor !== 'object' || typeof g.state !== 'object') { salida('✗ Sin Motor o sin state: no se puede componer todavía.'); process.exit(1); }

(async () => {
// Los scripts ya corrieron: ahora los inits enganchados a DOMContentLoaded y load (y el timer que
// crea las pistas del arreglo), como en el navegador antes de que el usuario pulse nada.
await entorno.dispararEventosDeCarga();
// PREPARAR como en el navegador: bancos del género "cargados" (decodificador de mentira) y modelos
// n-gram leídos del disco; sin esto el bootstrap toma otras ramas y la huella no es comparable.
try { g.scheduleModelLoad?.flushNow?.(); } catch (_e) { /* */ }
const preparacion = await g.Motor.preparar(genero, { tiempoMaximoMs: 20000 });
const limite = Date.now() + 15000;
const modelos = ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler'];
while (Date.now() < limite && !modelos.every((n) => !g[n] || typeof g[n].isReady !== 'function' || g[n].isReady())) await new Promise((r) => setTimeout(r, 100));
salida(`preparar: bancos ${preparacion.cargados.length}/${preparacion.bancos.length} cargados${preparacion.faltan.length ? ` (faltan ${preparacion.faltan.join(', ')})` : ''} · batería real ${preparacion.bateriaReal} · modelos ${modelos.map((n) => `${n.replace(/Sampler|Ngram/g, '')}:${g[n] && g[n].isReady ? (g[n].isReady() ? 1 : 0) : '-'}`).join(' ')}`);
let cancion;
try {
  cancion = g.Motor.componer({ genero, semilla, compases, completa });
} catch (e) {
  salida(`✗ Motor.componer lanzó: ${e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e}`);
  process.exit(1);
}
salida(`componer(${genero}, ${semilla}, ${compases}${completa ? ', completa' : ''}) → ${cancion.huella.clips} clips, ${cancion.huella.notas} notas, huella ${cancion.huella.hash}, tempo ${cancion.tempo}, cara ${cancion.cara || '-'}, errores ${cancion.errores.length}`);
for (const e of cancion.errores.slice(0, 8)) salida(`  · ${e.slice(0, 160)}`);
salida(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
setTimeout(() => { const a = g.__erroresAsincronos || []; salida(`errores asíncronos: ${a.length}${a.length ? ' · ' + a.slice(0, 3).join(' || ') : ''}`); process.exit(0); }, 800);
// Dejar vaciar los temporizadores un momento y listar lo que reventó en segundo plano.
})();
setTimeout(() => {
  const asincronos = g.__erroresAsincronos || [];
  salida(`errores asíncronos (temporizadores/promesas): ${asincronos.length}`);
  const clases = {}; for (const e of asincronos) { const k = e.replace(/'[^']*'/g, '…').slice(0, 90); clases[k] = (clases[k] || 0) + 1; }
  for (const [k, n] of Object.entries(clases).sort((a, b) => b[1] - a[1]).slice(0, 8)) salida(`  ${String(n).padStart(3)}× ${k}`);
  process.exit(0);
}, 45000);
