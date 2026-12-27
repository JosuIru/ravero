#!/usr/bin/env node
/**
 * QUIÉN PISA A QUIÉN — por pista y género: quién escribe el clip FINAL y a quién reescribió. (2026-10-05)
 * ================================================================================================
 * Plan docs/PLAN-SANEAR-EL-MOTOR-2026-10-05.md, tanda S3. El 2026-10-05 se encontraron cinco «pisotones
 * silenciosos» (un escritor deshace el trabajo de otro sin que nadie lo vea): el bajo de techno, la
 * progresión congelada, el arco fijo, el kit de club, el bajo de banda sin precarga. Esto los busca en
 * cualquier género con la traza de composición, que desde ese día guarda el HISTORIAL de escritores de
 * cada clip (autodj-composition-trace: `pisados`).
 *
 * Lo que ve: SOBRESCRITURAS (un generador compone el clip y otro lo reescribe después).
 * Lo que NO ve: las SOMBRAS (la rama del escritor bueno nunca llega a ejecutarse porque otra responde
 * antes en el enrutador) — no dejan traza; para esas, mirar el escritor final contra el que el género
 * declara (docs/INVENTARIO-MOTOR.md).
 *
 * Y marca con ◌ las pistas que escriben los generadores GENÉRICOS de reserva (ClipNotes, RhythmPattern,
 * PatternFallback, sin traza): ahí nadie conoce el idioma del género para esa pista (hueco de idioma). Medido
 * el mismo día: en techno, los acordes (RhythmPattern) y el pad (ClipNotes).
 *
 * Cada pisotón encontrado es una DECISIÓN pendiente: se borra el escritor que sobra o se declara el orden.
 *   npm run pisotones -- techno minimal house        (una canción de 64 compases por género)
 *   npm run pisotones -- techno --canciones=3
 */
'use strict';
const arnes = require('../lib/arnes-cancion');

const GENERICOS = /^(ClipNotes|RhythmPattern|PatternFallback|\?|unknown)(:|$)/;

const argOf = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};

async function principal() {
  const generos = process.argv.slice(2).filter((argumento) => !argumento.startsWith('--'));
  if (!generos.length) { console.log('Uso: npm run pisotones -- <género…> [--canciones=1]'); process.exit(1); }
  const canciones = Math.max(1, Number(argOf('canciones', 1)));
  const sesion = await arnes.abrir({ cache: !process.argv.includes('--sin-cache') });
  const resumen = [];
  const huecos = [];
  try {
    for (const genero of generos) {
      const pisotones = {};
      const finales = {};
      for (let numeroCancion = 1; numeroCancion <= canciones; numeroCancion += 1) {
        const grabacion = await sesion.grabar({ genero, numeroCancion, compases: 64 });
        for (const [pista, relevos] of Object.entries(grabacion.pisotonesPorPista || {})) {
          for (const [relevo, veces] of Object.entries(relevos)) {
            const porPista = pisotones[pista] || (pisotones[pista] = {});
            porPista[relevo] = (porPista[relevo] || 0) + veces;
          }
        }
        for (const [pista, cuenta] of Object.entries(grabacion.generadoresPorPista || {})) {
          const porPista = finales[pista] || (finales[pista] = {});
          for (const [generador, veces] of Object.entries(cuenta)) porPista[generador] = (porPista[generador] || 0) + veces;
        }
      }
      const totalPisotones = Object.values(pisotones).reduce((suma, relevos) => suma + Object.values(relevos).reduce((a, b) => a + b, 0), 0);
      console.log(`\n${genero} · ${canciones} canción(es) · ${totalPisotones} clips reescritos por otro escritor`);
      for (const pista of Object.keys(finales).sort()) {
        const ordenados = Object.entries(finales[pista]).sort((a, b) => b[1] - a[1]);
        const escritores = ordenados.map(([generador, veces]) => `${generador}×${veces}`).join(', ');
        const conNotas = ordenados.filter(([generador]) => !/^(SectionLayerPlan|SectionGate|ElectronicSceneGate)/.test(generador));
        const total = conNotas.reduce((suma, [, veces]) => suma + veces, 0);
        const genericos = conNotas.filter(([generador]) => GENERICOS.test(generador)).reduce((suma, [, veces]) => suma + veces, 0);
        const hueco = total && genericos / total >= 0.5;
        if (hueco) huecos.push(`${genero}:${pista}`);
        console.log(`  ${hueco ? '◌' : ' '} ${pista.padEnd(13)} escribe: ${escritores.slice(0, 110)}`);
        for (const [relevo, veces] of Object.entries(pisotones[pista] || {}).sort((a, b) => b[1] - a[1])) {
          console.log(`  ${''.padEnd(14)} ⚠ ${relevo} ×${veces}`);
        }
      }
      resumen.push([genero, totalPisotones]);
    }
  } finally { await sesion.cerrar(); }
  console.log('\nResumen (clips reescritos): ' + resumen.map(([genero, total]) => `${genero} ${total}`).join(' · '));
  console.log(`Huecos de idioma (◌, ≥ 50 % escrito por genéricos): ${huecos.length ? huecos.join(', ') : 'ninguno'}`);
}

principal().catch((error) => { console.error(error); process.exit(1); });
