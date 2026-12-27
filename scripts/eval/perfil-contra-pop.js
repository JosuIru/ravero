#!/usr/bin/env node
/**
 * PERFIL CONTRA LO REAL — la voz principal de Ravero, rasgo a rasgo, contra la melodía de 874 canciones de pop reales (2026-11-21).
 * ============================================================================
 * ¿En qué se sale Ravero de lo que hace la música de verdad? Los lectores juzgan con umbrales; esto compara
 * DISTRIBUCIONES: para cada rasgo (notas por compás, contratiempo, duraciones, ámbito, largo de frase, frases que vuelven,
 * compases callados, cumbre, repetidas) da el p10/p50/p90 de POP909 (scripts/lib/corpus-pop909.js) y qué parte de las
 * canciones de Ravero de la caché del arnés cae fuera de p10-p90. Más del 40 % fuera = ◀ (el rasgo a mirar).
 *
 * 21-11, primera pasada (33 canciones de géneros de banda): el paso, las repetidas, la frase y el contratiempo están dentro;
 * fuera, los COMPASES CALLADOS (real 12 %, Ravero 1 %: la voz no deja nunca un pasaje instrumental — el 68 % del pop real
 * tiene uno de ~8 compases hacia el 40 % de la canción) y las notas largas (real 13 %, Ravero 32 %; POP909 es pop chino
 * de baladas a semicorcheas silábicas: tomarlo como pista, no como veredicto).
 *
 * Uso: node scripts/eval/perfil-contra-pop.js --grabar[=N] ['<regex>']   (graba N canciones por género, 2 por defecto, ~1 min cada una)
 *      node scripts/eval/perfil-contra-pop.js ['<regex de archivos de la caché>']   (solo lo que ya haya en la caché)
 *      DETALLE='compases callados,notas largas (≥ negra)' node scripts/eval/perfil-contra-pop.js   (una fila por canción)
 * Sin --grabar lee la caché (reportes/cache/arnes, últimos 6 días, canciones enteras) y avisa si está vacía.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const repo = path.resolve(__dirname, '..', '..');
const melodia = require(path.join(repo, 'scripts/eval/lectores/melodia.js'));
const pop909 = require(path.join(repo, 'scripts/lib/corpus-pop909.js'));

function rasgosDe(grabacion) {
  const medida = melodia.medir(grabacion);
  if (!medida || medida.insuficiente || medida.noCanta) return null;
  const linea = melodia.lineaDeLaVoz(grabacion, medida.voz);
  if (linea.length < 64) return null;
  const frases = melodia.cortarEnFrases(linea);
  const compasesConNotas = new Set(linea.map((nota) => Math.floor(nota.inicio / 16)));
  const enContratiempo = linea.filter((nota) => nota.inicio % 2 === 1).length / linea.length;          // semicorchea impar
  const fueraDelPulso = linea.filter((nota) => nota.inicio % 4 !== 0).length / linea.length;           // no cae en negra
  const duraciones = linea.map((nota) => nota.duracion);
  const largas = duraciones.filter((duracion) => duracion >= 4).length / duraciones.length;
  const cortas = duraciones.filter((duracion) => duracion <= 1).length / duraciones.length;
  const valoresDistintos = new Set(duraciones.map((duracion) => Math.min(16, duracion))).size;
  const alturas = linea.map((nota) => nota.altura).sort((a, b) => a - b);
  const ambitoCancion = alturas[Math.floor(0.95 * (alturas.length - 1))] - alturas[Math.floor(0.05 * (alturas.length - 1))];
  const notasPorFrase = frases.map((frase) => frase.length);
  const largoDeFrase = frases.map((frase) => (frase[frase.length - 1].inicio + frase[frase.length - 1].duracion - frase[0].inicio) / 16);
  // Repetición de frases: ¿cuántas frases (contorno de intervalos + ritmo relativo) vuelven exactas en la canción?
  const huellaDeFrase = (frase) => frase.map((nota, indice) => indice ? `${nota.altura - frase[indice - 1].altura}@${nota.inicio - frase[indice - 1].inicio}` : '').join(',');
  const veces = new Map();
  for (const frase of frases) veces.set(huellaDeFrase(frase), (veces.get(huellaDeFrase(frase)) || 0) + 1);
  const frasesQueVuelven = frases.filter((frase) => veces.get(huellaDeFrase(frase)) > 1).length / frases.length;
  // Silencio: fracción de compases (dentro del tramo en que la voz canta) sin notas
  const primero = Math.min(...compasesConNotas); const ultimo = Math.max(...compasesConNotas);
  const huecos = 1 - compasesConNotas.size / (ultimo - primero + 1);
  const notasPorCompas = linea.length / compasesConNotas.size;
  const mediana = (valores) => valores.slice().sort((a, b) => a - b)[Math.floor(valores.length / 2)];
  return {
    'notas por compás': notasPorCompas, 'contratiempo (16ª impar)': enContratiempo, 'fuera de la negra': fueraDelPulso,
    'notas largas (≥ negra)': largas, 'notas cortas (16ª)': cortas, 'valores de duración': valoresDistintos,
    'ámbito de canción (st)': ambitoCancion, 'ámbito de frase (st)': medida.ambitoMediano, 'notas por frase': mediana(notasPorFrase),
    'largo de frase (compases)': mediana(largoDeFrase), 'frases que vuelven exactas': frasesQueVuelven, 'compases callados': huecos,
    'cumbre única': medida.cumbreUnica, 'repetidas': medida.repetidas,
  };
}

const real = [];
for (const indice of pop909.indices()) { let grabacion; try { grabacion = pop909.grabacion(indice); } catch (error) { continue; } if (!grabacion) continue; const rasgos = rasgosDe(grabacion); if (rasgos) real.push(rasgos); }
const GENEROS_CANTABLES = ['pop', 'rock', 'soul', 'funk', 'funkrock', 'hiphop', 'raggamuffin', 'reggae', 'ska', 'latin', 'salsa', 'country', 'gospel', 'rnb', 'blues', 'disco', 'bossanova', 'acustico', 'grunge', 'punk', 'hardrock'];
const patronPedido = process.argv.slice(2).find((argumento) => !argumento.startsWith('--'));
const CANTABLES = new RegExp(patronPedido || `^(${GENEROS_CANTABLES.join('|')})-`);
const banderaGrabar = process.argv.find((argumento) => /^--grabar(=\d+)?$/.test(argumento));
const CANCIONES_A_GRABAR = banderaGrabar ? Number(banderaGrabar.split('=')[1] || 2) : 0;

// LA CACHÉ YA NO SE LLENA SOLA (2026-11-30). El juez nocturno graba sin caché desde el 11-19 y esta vara solo leía lo
// que hubiera de los últimos 6 días: a la semana comparaba 874 canciones reales con CERO de Ravero y reventaba al
// formatear un percentil de lista vacía. `--grabar[=N]` graba ella misma N canciones enteras por género cantable con
// el arnés (con caché: repetir sin tocar el motor no abre el navegador) y lee SOLO esas, todas del código de ahora.
async function grabacionesDeAhora() {
  const arnes = require(path.join(repo, 'scripts/lib/arnes-cancion.js'));
  const generos = GENEROS_CANTABLES.filter((genero) => CANTABLES.test(`${genero}-`));
  const sesion = await arnes.abrir();
  const grabaciones = [];
  try {
    for (const genero of generos) {
      for (let numeroCancion = 1; numeroCancion <= CANCIONES_A_GRABAR; numeroCancion += 1) {
        try {
          const grabacion = await sesion.grabar({ genero, numeroCancion, compases: 'entera' });
          grabaciones.push([`${genero}-${numeroCancion}`, grabacion]);
          console.error(`  ${genero}-${numeroCancion} ${grabacion.cara || '?'}${grabacion.deCache ? ' (caché)' : ''}`);
        } catch (error) { console.error(`  ${genero}-${numeroCancion} ERROR ${error.message}`); }
      }
    }
  } finally { await sesion.cerrar(); }
  return grabaciones;
}

function grabacionesDeLaCache() {
  const base = path.join(repo, 'reportes/cache/arnes');
  const masReciente = {};
  for (const huella of fs.existsSync(base) ? fs.readdirSync(base) : []) {
    const carpeta = path.join(base, huella);
    if (!fs.statSync(carpeta).isDirectory()) continue;
    for (const archivo of fs.readdirSync(carpeta)) {
      if (!/-entera\.json$/.test(archivo)) continue;
      const ruta = path.join(carpeta, archivo); const fecha = fs.statSync(ruta).mtimeMs;
      if (fecha < Date.now() - 6 * 86400e3) continue;
      if (!masReciente[archivo] || masReciente[archivo].fecha < fecha) masReciente[archivo] = { ruta, fecha };
    }
  }
  const grabaciones = [];
  for (const [archivo, { ruta }] of Object.entries(masReciente)) {
    if (!CANTABLES.test(archivo)) continue;
    try { grabaciones.push([archivo.replace('-entera.json', ''), JSON.parse(fs.readFileSync(ruta, 'utf8'))]); } catch (error) { /* archivo a medio escribir: se salta */ }
  }
  return grabaciones;
}

(async () => {
const ravero = []; const porCancion = [];
for (const [nombre, grabacion] of CANCIONES_A_GRABAR ? await grabacionesDeAhora() : grabacionesDeLaCache()) {
  if (!grabacion.porCompas) continue;
  const rasgos = rasgosDe(grabacion);
  if (rasgos) { ravero.push(rasgos); porCancion.push([nombre, rasgos]); }
}
if (!ravero.length) {
  console.error(`perfil: ninguna canción de Ravero que comparar (real ${real.length}). La caché del arnés no tiene canciones enteras de los últimos 6 días: corre con --grabar (unos ${GENEROS_CANTABLES.length * 2} min).`);
  process.exit(2);
}
const percentil = (valores, fraccion) => { const orden = valores.slice().sort((a, b) => a - b); return orden[Math.floor(fraccion * (orden.length - 1))]; };
const formato = (valor) => (Math.abs(valor) < 1.5 && !Number.isInteger(valor) ? `${Math.round(100 * valor)}%` : valor.toFixed(1)).padStart(6);
console.log(`real ${real.length} canciones · Ravero ${ravero.length} canciones\n`);
console.log('rasgo                           real p10   p50   p90 │ Ravero p50  · fuera de p10-p90 de lo real');
for (const rasgo of Object.keys(real[0])) {
  const valoresReales = real.map((fila) => fila[rasgo]);
  const valoresRavero = ravero.map((fila) => fila[rasgo]);
  const bajo = percentil(valoresReales, 0.1); const alto = percentil(valoresReales, 0.9);
  const fuera = valoresRavero.filter((valor) => valor < bajo || valor > alto).length / valoresRavero.length;
  const porDebajo = valoresRavero.filter((valor) => valor < bajo).length; const porEncima = valoresRavero.filter((valor) => valor > alto).length;
  console.log(`${rasgo.padEnd(30)} ${formato(bajo)} ${formato(percentil(valoresReales, 0.5))} ${formato(alto)} │ ${formato(percentil(valoresRavero, 0.5))}     ${Math.round(100 * fuera)} % (↓${porDebajo} ↑${porEncima})${fuera > 0.4 ? '  ◀' : ''}`);
}
if (process.env.DETALLE) for (const [nombre, rasgos] of porCancion) console.log(nombre.padEnd(24), Object.entries(rasgos).filter(([rasgo]) => process.env.DETALLE.split(',').includes(rasgo)).map(([rasgo, valor]) => `${rasgo}=${formato(valor).trim()}`).join(' '));
})().catch((error) => { console.error(error); process.exit(1); });
