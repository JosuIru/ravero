#!/usr/bin/env node
/**
 * BASE COMÚN POR PISTA — ¿qué pista toca LO MISMO en todas las canciones del género? (2026-10-05)
 * ================================================================================================
 * Usuario sobre techno: «todas las canciones tienen la misma melodía de base sobre la que oscilan las
 * pistas». `npm run variedad` solo compara el solista y el ritmo del bajo; esto compara CADA pista.
 * El dibujo de un compás de una pista = sus notas como (paso, grado respecto a la tónica vigente), así
 * que cambiar de tonalidad no lo esconde. Por pista: el % medio de dibujos compartidos entre cada par
 * de canciones (Jaccard) y si el dibujo más repetido de la pista es EL MISMO en todas las canciones.
 *
 *   node scripts/eval/base-comun-por-pista.js techno --canciones=6 --bars=64
 *   … --knobs='{"X":false}'   (atribuir apagando)
 * Control: --autoprueba (canciones idénticas → 100 %, distintas → 0 %).
 */
'use strict';
const arnes = require('../lib/arnes-cancion');

const argOf = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};

// pista → lista de dibujos de compás (texto), solo compases con notas.
function dibujosPorPista(grabacion) {
  const salida = {};
  for (const fila of grabacion.porCompas) {
    const tonica = fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases[0] : 0;
    for (const [pista, notas] of Object.entries(fila.notas || {})) {
      if (!Array.isArray(notas) || !notas.length) continue;
      const dibujo = notas.map(([paso, altura]) => `${paso}:${(((Number(altura) - tonica) % 12) + 12) % 12}`).sort().join(' ');
      (salida[pista] = salida[pista] || []).push(dibujo);
    }
  }
  return salida;
}

const jaccard = (a, b) => {
  if (!a.size && !b.size) return 0;
  let comunes = 0;
  for (const elemento of a) if (b.has(elemento)) comunes += 1;
  return comunes / (a.size + b.size - comunes);
};
const masRepetido = (lista) => {
  const cuenta = {};
  for (const elemento of lista) cuenta[elemento] = (cuenta[elemento] || 0) + 1;
  return Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
};

function comparar(canciones) {
  const pistas = [...new Set(canciones.flatMap((cancion) => Object.keys(cancion)))];
  return pistas.map((pista) => {
    const presentes = canciones.filter((cancion) => cancion[pista] && cancion[pista].length);
    const conjuntos = presentes.map((cancion) => new Set(cancion[pista]));
    let suma = 0; let pares = 0;
    for (let primera = 0; primera < conjuntos.length; primera += 1) {
      for (let segunda = primera + 1; segunda < conjuntos.length; segunda += 1) { suma += jaccard(conjuntos[primera], conjuntos[segunda]); pares += 1; }
    }
    const favoritos = presentes.map((cancion) => masRepetido(cancion[pista]));
    const favoritoComun = favoritos.length >= 2 && favoritos.every((favorito) => favorito[0] === favoritos[0][0]) ? favoritos[0][0] : null;
    const pesoDelFavorito = presentes.length ? presentes.reduce((total, cancion, indice) => total + favoritos[indice][1] / cancion[pista].length, 0) / presentes.length : 0;
    return { pista, canciones: presentes.length, compartido: pares ? suma / pares : 0, favoritoComun, pesoDelFavorito };
  }).sort((a, b) => b.compartido - a.compartido);
}

function autoprueba() {
  const igual = { pad: ['0:0 0:7', '0:0 0:7'], bajo: ['0:0 8:0'] };
  const iguales = comparar([igual, igual, igual]);
  const distintas = comparar([{ pad: ['0:0'] }, { pad: ['4:3'] }, { pad: ['8:5'] }]);
  const ok = iguales.every((fila) => fila.compartido === 1 && fila.favoritoComun) && distintas.every((fila) => fila.compartido === 0 && !fila.favoritoComun);
  console.log(`${ok ? '✓' : '✗'} base común: iguales ${iguales.map((fila) => Math.round(fila.compartido * 100)).join('/')} % · distintas ${distintas.map((fila) => Math.round(fila.compartido * 100)).join('/')} %`);
  process.exit(ok ? 0 : 1);
}

async function principal() {
  if (process.argv.includes('--autoprueba')) return autoprueba();
  const generos = process.argv.slice(2).filter((argumento) => !argumento.startsWith('--'));
  const numeroDeCanciones = Math.max(2, Number(argOf('canciones', 6)));
  const sesion = await arnes.abrir({ cache: !process.argv.includes('--sin-cache') });
  try {
    for (const genero of generos) {
      const canciones = [];
      const caras = [];
      for (let numeroCancion = 1; numeroCancion <= numeroDeCanciones; numeroCancion += 1) {
        const grabacion = await sesion.grabar({ genero, numeroCancion, compases: Number(argOf('bars', 64)), knobs: JSON.parse(argOf('knobs', '{}')) });
        canciones.push(dibujosPorPista(grabacion));
        caras.push(grabacion.cara);
      }
      console.log(`\n${genero} · ${numeroDeCanciones} canciones (${caras.join(', ')})`);
      console.log('  pista            canciones  dibujos compartidos  mismo dibujo favorito en todas (peso)');
      for (const fila of comparar(canciones)) {
        console.log(`  ${fila.pista.padEnd(16)} ${String(fila.canciones).padStart(5)}      ${String(Math.round(fila.compartido * 100)).padStart(5)} %            ${fila.favoritoComun ? `SÍ «${fila.favoritoComun.slice(0, 40)}» (${Math.round(fila.pesoDelFavorito * 100)} % de sus compases)` : 'no'}`);
      }
    }
  } finally { await sesion.cerrar(); }
}

principal().catch((error) => { console.error(error); process.exit(1); });
