#!/usr/bin/env node
/**
 * COMPARAR SOLISTA — dos renders de la MISMA canción (antes / después de un cambio): ¿qué toca distinto el solista? (2026-12-01)
 * ================================================================================================
 * Para una prueba de oído que valga, lo que se mide tiene que ser lo que se oye. Con dos renders hechos con
 * `oido:render --notas` (misma canción, misma semilla, un cambio de por medio) dibuja el solista compás a compás en los
 * dos, mide «la frase cruza la barra» (lector frase-cruza-la-barra) sobre las notas que SUENAN en cada WAV y dice cuántos
 * clips de cada pista cambiaron: si cambian el bajo o la batería, el A/B no es limpio y la diferencia que oiga el usuario
 * no es solo la del cambio.
 *
 *   node scripts/oido/renderizar.js --generos=soul --cara=southern --cancion=2 --segundos=180 --notas --etiqueta=antes --overrides='{…}'
 *   node scripts/oido/renderizar.js --generos=soul --cara=southern --cancion=2 --segundos=180 --notas --etiqueta=despues
 *   node scripts/oido/comparar-solista.js reportes/oido/wav/antes/soul-southern-c2-s7.json reportes/oido/wav/despues/soul-southern-c2-s7.json [pista]
 *
 * Trampas que lo motivaron: el enlace en directo y el arnés no componen nota a nota lo mismo que el export, y el render de
 * una sola pista (`--solo`) tampoco es idéntico al de la banda entera: se compara siempre el render que se va a oír.
 * Síntomas: «¿qué cambió en la melodía?», «A/B de una canción», «comparar dos renders», «¿el cambio llega a lo que suena?», prueba de oído.
 */
'use strict';
const fs = require('fs');

const [rutaAntes, rutaDespues, pistaPedida] = process.argv.slice(2);
if (!rutaAntes || !rutaDespues) { console.error('uso: node scripts/oido/comparar-solista.js antes.json despues.json [pista]'); process.exit(2); }
const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead', 'vocal'];
const HASTA_COMPAS = Number(process.env.HASTA || 40);

function leer(ruta) {
  const informe = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  if (!Array.isArray(informe.notas)) { console.error(`${ruta}: sin notas (renderizar con --notas)`); process.exit(2); }
  const compasesQueSuenan = Math.floor((informe.segundos * informe.bpm) / 240);
  const notasPorPista = {};
  for (const clip of informe.notas) notasPorPista[clip.pista] = (notasPorPista[clip.pista] || 0) + clip.notas.length;
  const pista = pistaPedida || PISTAS_SOLISTAS.find((candidata) => notasPorPista[candidata]) || Object.keys(notasPorPista)[0];
  const porCompas = Array.from({ length: compasesQueSuenan }, () => []);
  for (const clip of informe.notas) {
    if (clip.pista !== pista) continue;
    for (const [pasoEnElClip, altura, duracion] of clip.notas) {
      const compas = clip.inicio + Math.floor(pasoEnElClip / 16);
      if (compas >= 0 && compas < compasesQueSuenan) porCompas[compas].push({ paso: pasoEnElClip % 16, altura, duracion });
    }
  }
  return { informe, pista, porCompas };
}
function dibujoDe(notas) {
  const rejilla = Array(16).fill('.');
  for (const nota of notas) {
    rejilla[nota.paso] = 'abcdefghijkl'[((nota.altura % 12) + 12) % 12];
    for (let paso = nota.paso + 1; paso < Math.min(16, nota.paso + nota.duracion); paso += 1) if (rejilla[paso] === '.') rejilla[paso] = '-';
  }
  return rejilla.join('').replace(/(.{4})/g, '$1 ');
}
function medidasDe(porCompas) {
  const conNotas = porCompas.map((notas, compas) => ({ compas, pasos: [...new Set(notas.map((nota) => nota.paso))].sort((a, b) => a - b) })).filter((fila) => fila.pasos.length);
  let cuartoTiempo = 0; let mismoDibujo = 0; let paresSeguidos = 0; let ataques = 0; let primeraMitad = 0;
  conNotas.forEach((fila, posicion) => {
    if (fila.pasos.some((paso) => paso >= 12)) cuartoTiempo += 1;
    ataques += fila.pasos.length; primeraMitad += fila.pasos.filter((paso) => paso < 8).length;
    const anterior = conNotas[posicion - 1];
    if (anterior && anterior.compas === fila.compas - 1) { paresSeguidos += 1; if (anterior.pasos.join() === fila.pasos.join()) mismoDibujo += 1; }
  });
  const porcentaje = (parte, todo) => `${Math.round((100 * parte) / Math.max(1, todo))} %`;
  return `${conNotas.length} compases con notas · ataca en el 4.º tiempo ${porcentaje(cuartoTiempo, conNotas.length)} (real 78, p10 51) · mismo dibujo que el anterior ${porcentaje(mismoDibujo, paresSeguidos)} (real 1, p90 14) · ataques en la 1.ª mitad ${porcentaje(primeraMitad, ataques)} (real 52) · ${(ataques / Math.max(1, conNotas.length)).toFixed(1)} notas por compás (real 5,2)`;
}

const antes = leer(rutaAntes); const despues = leer(rutaDespues);
console.log(`pista ${antes.pista}`);
console.log(`ANTES    ${antes.informe.cara} ${antes.informe.bpm} bpm · ${medidasDe(antes.porCompas)}`);
console.log(`DESPUÉS  ${despues.informe.cara} ${despues.informe.bpm} bpm · ${medidasDe(despues.porCompas)}`);
const clipsDeAntes = new Map(antes.informe.notas.map((clip) => [`${clip.pista}@${clip.inicio}`, JSON.stringify(clip.notas)]));
const igualesPorPista = {};
for (const clip of despues.informe.notas) {
  const clave = `${clip.pista}@${clip.inicio}`;
  if (!clipsDeAntes.has(clave)) continue;
  const cuenta = igualesPorPista[clip.pista] || (igualesPorPista[clip.pista] = { iguales: 0, comunes: 0 });
  cuenta.comunes += 1;
  if (clipsDeAntes.get(clave) === JSON.stringify(clip.notas)) cuenta.iguales += 1;
}
console.log(`clips iguales en los dos: ${Object.entries(igualesPorPista).map(([pista, cuenta]) => `${pista} ${cuenta.iguales}/${cuenta.comunes}`).join(' · ')}`);
console.log('\ncompás  antes                 después');
for (let compas = 0; compas < Math.min(antes.porCompas.length, despues.porCompas.length, HASTA_COMPAS); compas += 1) {
  if (!antes.porCompas[compas].length && !despues.porCompas[compas].length) continue;
  const iguales = dibujoDe(antes.porCompas[compas]) === dibujoDe(despues.porCompas[compas]);
  console.log(`${String(compas).padStart(4)}    ${dibujoDe(antes.porCompas[compas])}  ${dibujoDe(despues.porCompas[compas])}${iguales ? '' : ' ◀'}`);
}
