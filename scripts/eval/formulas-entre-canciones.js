#!/usr/bin/env node
/**
 * FÓRMULAS ENTRE CANCIONES — ¿qué gesto sale IGUAL en todas las canciones del género? (2026-11-19)
 * ================================================================================================
 * El usuario (11-17): «que salga en todas hace que Ravero se quede sin repertorio… originalidad y frescura, no siempre
 * los mismos gestos». Aquel día se encontraron a mano, uno a uno y con una sonda por pregunta: el break de ocho
 * compases exactos en 18 de 18 canciones, la misma forma en todo trance, el stab del pico en los mismos dos pasos, las
 * mismas seis capas en 7 de 8 picos. `variedad:pistas` y `eval:melodias` miran si se repiten las NOTAS; esto mira los
 * GESTOS de forma y de arreglo, que es donde una canción se parece a la anterior aunque cambie la melodía.
 *
 * Graba N canciones enteras por género (sin fijar la cara: lo que sobrevive al cambio de cara es lo peor) y saca de cada
 * una sus gestos como (nombre → valor):
 *   forma                      la secuencia de fases con sus compases
 *   duración:<fase>            compases de la primera intro, subida, break, pico y final
 *   cuántos:<fase>             cuántos breaks y cuántos picos
 *   capas:<fase>               qué pistas suenan en más de la mitad de la primera intro, break y pico
 *   entrada                    en qué orden entran las pistas
 *   ritmo:<pista>:<fase>       el ritmo de compás más repetido del acompañamiento en groove y pico
 *   rellenos:<fase>            en qué compás de la frase de ocho se sale la batería de su patrón
 *   respiros:<fase>            en qué compás de la frase de ocho callan todas las pistas melódicas
 *   batería:<pieza>:<fase>     el patrón más repetido de cada pieza (BASE RÍTMICA: se cuenta aparte, es el género)
 * FÓRMULA = el mismo valor en TODAS las canciones (hacen falta 3 o más). CASI = en todas menos una (con 4 o más).
 * Lo que es idioma del género y no fórmula se aparta en scripts/eval/formulas-idioma.json, con su razón.
 *
 *   npm run formulas -- trance                      # 4 canciones de trance
 *   npm run formulas -- blues,rock --canciones=6
 *   npm run formulas -- house --knobs='{"X":false}' # atribuir apagando una pieza
 *   npm run formulas -- trance --json=/ruta/salida.json
 * Control: --autoprueba (canciones idénticas → todo fórmula; canciones distintas → ninguna).
 * Usa la caché del arnés (por huella del código): la segunda pasada del mismo código no abre Chrome. --sin-cache la salta.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const argOf = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const FRASE = 8;
const PISTAS_DE_ACOMPANAMIENTO = /^(bass|bass_synth|bass_mid|synth_stab|chords|keys|guitar_rhythm|arp|pad|strings|brass)$/;
const FASES_CON_NOMBRE = { intro: 'la intro', build: 'la subida', break: 'el break', peak: 'el pico', final: 'el final', outro: 'la salida', groove: 'el groove' };
const RUTA_IDIOMA = path.join(__dirname, 'formulas-idioma.json');

const masRepetido = (valores) => {
  const cuenta = new Map();
  for (const valor of valores) cuenta.set(valor, (cuenta.get(valor) || 0) + 1);
  let mejor = null;
  for (const [valor, veces] of cuenta) if (!mejor || veces > mejor[1]) mejor = [valor, veces];
  return mejor ? { valor: mejor[0], veces: mejor[1] } : null;
};
const ritmoDe = (notas) => {
  const rejilla = new Array(16).fill('.');
  for (const nota of notas) rejilla[((Math.round(Number(nota[0]) || 0) % 16) + 16) % 16] = 'x';
  return rejilla.join('');
};

/** Los gestos de una canción grabada: { nombre → valor (texto) }. */
function gestosDe(grabacion) {
  const filas = grabacion.porCompas || [];
  const gestos = {};
  // ── la forma ──
  const tramos = [];
  filas.forEach((fila, compas) => {
    const fase = String(fila.fase || '?');
    if (!tramos.length || tramos[tramos.length - 1].fase !== fase) tramos.push({ fase, desde: compas, compases: 0 });
    tramos[tramos.length - 1].compases += 1;
  });
  gestos.forma = tramos.map((tramo) => `${tramo.fase} ${tramo.compases}`).join(' → ');
  const primero = (fase) => tramos.find((tramo) => tramo.fase === fase) || null;
  for (const fase of ['intro', 'build', 'break', 'peak', 'final']) {
    const tramo = primero(fase);
    if (tramo) gestos[`duración:${fase}`] = `${tramo.compases} compases`;
  }
  for (const fase of ['break', 'peak']) gestos[`cuántos:${fase}`] = String(tramos.filter((tramo) => tramo.fase === fase).length);
  // ── quién suena ──
  const pistasMelodicas = [...new Set(filas.flatMap((fila) => Object.keys(fila.notas || {})))].sort();
  const filasDe = (tramo) => filas.slice(tramo.desde, tramo.desde + tramo.compases);
  for (const fase of ['intro', 'break', 'peak']) {
    const tramo = primero(fase);
    if (!tramo || tramo.compases < 2) continue;
    const delTramo = filasDe(tramo);
    const suenan = pistasMelodicas.filter((pista) => delTramo.filter((fila) => ((fila.notas || {})[pista] || []).length).length * 2 > delTramo.length);
    // «Toda la banda en el pico» no es un gesto, es el clímax (y en banda es regla: en el pico no suena menos gente que en
    // el verso, decisión del usuario). Mapa del 11-19: en pop, salsa, blues y psytrance las «mismas capas del pico» eran
    // todas las pistas de la canción. Se apunta como «todas» y no cuenta como fórmula.
    gestos[`capas:${fase}`] = (fase === 'peak' && suenan.length === pistasMelodicas.length) ? 'todas' : (suenan.join(' + ') || 'ninguna');
  }
  const primeraVez = pistasMelodicas.map((pista) => [pista, filas.findIndex((fila) => ((fila.notas || {})[pista] || []).length)]).filter(([, compas]) => compas >= 0);
  gestos.entrada = primeraVez.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).map(([pista, compas]) => `${pista}@${compas}`).join(' › ');
  // ── qué tocan (groove y pico, todas sus apariciones) ──
  for (const fase of ['groove', 'peak']) {
    const delTipo = tramos.filter((tramo) => tramo.fase === fase);
    if (!delTipo.length) continue;
    const todas = delTipo.flatMap(filasDe);
    for (const pista of pistasMelodicas.filter((nombre) => PISTAS_DE_ACOMPANAMIENTO.test(nombre))) {
      const ritmos = todas.map((fila) => (fila.notas || {})[pista] || []).filter((notas) => notas.length).map(ritmoDe);
      const dominante = ritmos.length >= FRASE ? masRepetido(ritmos) : null;
      if (dominante && dominante.veces * 2 > ritmos.length) gestos[`ritmo:${pista}:${fase}`] = dominante.valor;
    }
    const piezas = [...new Set(todas.flatMap((fila) => Object.keys(fila.rejillaBateria || {})))];
    const dominantes = {};
    for (const pieza of piezas) {
      const dibujos = todas.map((fila) => (fila.rejillaBateria || {})[pieza]).filter(Boolean).map(String);
      const dominante = dibujos.length >= FRASE ? masRepetido(dibujos) : null;
      if (dominante && dominante.veces * 2 > dibujos.length) { dominantes[pieza] = dominante.valor; gestos[`batería:${pieza}:${fase}`] = dominante.valor; }
    }
    // Rellenos y respiros: en qué compás de la frase de ocho, contado desde la entrada de cada tramo.
    const rellenos = new Set(); const respiros = new Set();
    for (const tramo of delTipo) {
      filasDe(tramo).forEach((fila, dentro) => {
        const fuera = ['kick', 'snare'].some((pieza) => dominantes[pieza] && (fila.rejillaBateria || {})[pieza] && String(fila.rejillaBateria[pieza]) !== dominantes[pieza]);
        if (fuera) rellenos.add(dentro % FRASE);
        const melodicasQueSuelenSonar = pistasMelodicas.filter((pista) => PISTAS_DE_ACOMPANAMIENTO.test(pista));
        if (melodicasQueSuelenSonar.length && melodicasQueSuelenSonar.every((pista) => !((fila.notas || {})[pista] || []).length)) respiros.add(dentro % FRASE);
      });
    }
    gestos[`rellenos:${fase}`] = [...rellenos].sort((a, b) => a - b).map((posicion) => posicion + 1).join(',') || 'ninguno';
    gestos[`respiros:${fase}`] = [...respiros].sort((a, b) => a - b).map((posicion) => posicion + 1).join(',') || 'ninguno';
  }
  return gestos;
}

const idioma = () => { try { return JSON.parse(fs.readFileSync(RUTA_IDIOMA, 'utf8')).idioma.filter((fila) => fila.gesto && fila.razon); } catch (error) { return []; } };
const esIdioma = (lista, genero, gesto) => lista.find((fila) => new RegExp(fila.gesto).test(gesto) && (!fila.genero || new RegExp(`^(${fila.genero})$`).test(genero)));

/** Compara los gestos de varias canciones: { formulas, casi, base, apartadas }. */
function compararCanciones(genero, gestosPorCancion, listaDeIdioma = []) {
  const total = gestosPorCancion.length;
  const nombres = [...new Set(gestosPorCancion.flatMap((gestos) => Object.keys(gestos)))].sort();
  const salida = { formulas: [], casi: [], base: [], apartadas: [] };
  if (total < 3) return salida;
  for (const nombre of nombres) {
    const valores = gestosPorCancion.map((gestos) => gestos[nombre]).filter((valor) => valor !== undefined);
    if (valores.length < total) continue;   // el gesto no existe en todas (una canción sin break): no hay con qué comparar
    const dominante = masRepetido(valores);
    // Un «ninguno» compartido no es un gesto que se repita: es que no pasa nada.
    if (/^(rellenos|respiros):/.test(nombre) && dominante.valor === 'ninguno') continue;
    if (/^cuántos:/.test(nombre) && dominante.valor === '0') continue;
    if (nombre === 'capas:peak' && dominante.valor === 'todas') continue;   // «ningún break en todas» lo dice ya la forma
    const hallazgo = { gesto: nombre, valor: dominante.valor, canciones: dominante.veces, de: total };
    const razon = esIdioma(listaDeIdioma, genero, nombre);
    if (dominante.veces === total) {
      if (razon) salida.apartadas.push({ ...hallazgo, razon: razon.razon });
      else if (/^batería:/.test(nombre)) salida.base.push(hallazgo);
      else salida.formulas.push(hallazgo);
    } else if (total >= 4 && dominante.veces === total - 1 && !razon && !/^batería:/.test(nombre)) salida.casi.push(hallazgo);
  }
  return salida;
}

const PESO = (gesto) => (/^forma$/.test(gesto) ? 0 : /^duración:/.test(gesto) ? 1 : /^capas:/.test(gesto) ? 2 : /^entrada$/.test(gesto) ? 3 : /^cuántos:/.test(gesto) ? 4 : /^ritmo:/.test(gesto) ? 5 : 6);
function decirlo(hallazgo) {
  const [clase, parteA, parteB] = hallazgo.gesto.split(':');
  const fase = (nombre) => FASES_CON_NOMBRE[nombre] || nombre;
  const que = clase === 'forma' ? 'la misma forma'
    : clase === 'duración' ? `${fase(parteA)} dura lo mismo`
      : clase === 'cuántos' ? `el mismo número de ${parteA === 'peak' ? 'picos' : 'breaks'}`
        : clase === 'capas' ? `las mismas capas en ${fase(parteA)}`
          : clase === 'entrada' ? 'las pistas entran en el mismo orden y compás'
            : clase === 'ritmo' ? `${parteA} toca el mismo ritmo en ${fase(parteB)}`
              : clase === 'rellenos' ? `los rellenos de batería caen en el mismo compás de la frase en ${fase(parteA)}`
                : clase === 'respiros' ? `el acompañamiento calla en el mismo compás de la frase en ${fase(parteA)}`
                  : hallazgo.gesto;
  return `${que}: ${hallazgo.valor} (${hallazgo.canciones} de ${hallazgo.de})`;
}

function autoprueba() {
  const cancion = (semilla) => ({ porCompas: Array.from({ length: 48 }, (unused, compas) => {
    const fase = compas < 8 ? 'intro' : compas < 24 ? 'groove' : compas < 24 + 4 + semilla * 4 ? 'break' : 'peak';
    const paso = (compas + semilla * 3) % 16;
    const delBreak = semilla >= 2 ? { pad: [[0, 50, 16, 80]] } : {};
    return { fase, notas: fase === 'break' ? delBreak : { bass: [[semilla ? paso : 2, 40, 2, 90], [semilla ? (paso + 5 + semilla) % 16 : 10, 40, 2, 90]], ...(semilla % 2 ? { synth_stab: [[(semilla * 5) % 16, 60, 1, 90]] } : {}) },
      rejillaBateria: { kick: (compas % 8 === (7 - semilla)) ? 'X...X...X.X.XXXX' : 'X...X...X...X...' } };
  }) });
  const iguales = compararCanciones('prueba', [0, 0, 0, 0].map((semilla) => gestosDe(cancion(semilla))));
  const distintas = compararCanciones('prueba', [0, 1, 2, 3].map((semilla) => gestosDe(cancion(semilla))));
  const bien = iguales.formulas.length >= 6 && !iguales.casi.length && distintas.formulas.filter((hallazgo) => !/^(cuántos|duración:intro|capas:intro)/.test(hallazgo.gesto)).length === 0;
  console.log(`${bien ? '✓' : '✗'} autoprueba: cuatro canciones idénticas → ${iguales.formulas.length} fórmulas; cuatro distintas → ${distintas.formulas.map((hallazgo) => hallazgo.gesto).join(', ') || 'ninguna'}`);
  process.exit(bien ? 0 : 1);
}

async function main() {
  if (process.argv.includes('--autoprueba')) autoprueba();
  const generos = (process.argv.slice(2).find((argumento) => !argumento.startsWith('--')) || argOf('genres', '')).split(',').map((genero) => genero.trim()).filter(Boolean);
  if (!generos.length) { console.error('uso: npm run formulas -- <género[,género…]> [--canciones=4] [--knobs={…}] [--json=ruta]'); process.exit(1); }
  const canciones = Math.max(3, Number(argOf('canciones', 4)) || 4);
  const knobs = JSON.parse(argOf('knobs', '{}'));
  const listaDeIdioma = idioma();
  const arnes = require('../lib/arnes-cancion');
  const sesion = await arnes.abrir({ cache: !process.argv.includes('--sin-cache') });
  const informe = [];
  try {
    for (const genero of generos) {
      const gestosPorCancion = []; const caras = [];
      for (let numeroCancion = 1; numeroCancion <= canciones; numeroCancion += 1) {
        try {
          const grabacion = await sesion.grabar({ genero, numeroCancion, compases: 'entera', knobs });
          gestosPorCancion.push(gestosDe(grabacion)); caras.push(grabacion.cara || '?');
        } catch (error) { console.error(`  ⚠ ${genero} #${numeroCancion}: ${error.message}`); }
      }
      const comparacion = compararCanciones(genero, gestosPorCancion, listaDeIdioma);
      informe.push({ genero, canciones: gestosPorCancion.length, caras, ...comparacion, gestosPorCancion });
      const orden = (a, b) => PESO(a.gesto) - PESO(b.gesto) || a.gesto.localeCompare(b.gesto);
      console.log(`\n${genero} · ${gestosPorCancion.length} canciones (${[...new Set(caras)].join(', ')}) · ${comparacion.formulas.length} fórmulas · ${comparacion.casi.length} casi${comparacion.apartadas.length ? ` · ${comparacion.apartadas.length} apartadas por idioma` : ''}`);
      comparacion.formulas.sort(orden).slice(0, 12).forEach((hallazgo) => console.log(`  FÓRMULA  ${decirlo(hallazgo)}`));
      if (comparacion.formulas.length > 12) console.log(`  … y ${comparacion.formulas.length - 12} más (en el JSON)`);
      comparacion.casi.sort(orden).slice(0, 5).forEach((hallazgo) => console.log(`  casi     ${decirlo(hallazgo)}`));
      if (comparacion.base.length) console.log(`  base rítmica común (el género, no se cuenta): ${[...new Set(comparacion.base.map((hallazgo) => hallazgo.gesto.split(':')[1]))].join(', ')}`);
    }
  } finally { await sesion.cerrar(); }
  const rutaJson = argOf('json', '');
  if (rutaJson) fs.writeFileSync(rutaJson, JSON.stringify({ generadoEn: new Date().toISOString(), canciones, knobs, informe }, null, 1));
}

module.exports = { gestosDe, compararCanciones };
if (require.main === module) main();
