#!/usr/bin/env node
/**
 * RITMOS, SEGUIDORES Y CONTORNOS DE MOTIVO DESDE EL POP REAL — genera src/autocomposer/tablas-reales-de-motivo.js (2026-12-01; contornos y archivo propio, 12-03).
 * ================================================================================================
 * El tema de cada canción nacía de TRES ritmos de motivo por familia, escritos a mano: en 200 canciones seguidas de
 * pop, soul o rock salían 3. El usuario: «no quiero que dentro de dos meses me conozca todas las melodías». Aquí se
 * aprende de la melodía de 874 canciones de pop reales (POP909, scripts/lib/corpus-pop909.js) QUÉ ritmos de un compás
 * existen y en cuántas canciones distintas sale cada uno, y se escribe la tabla que el compositor del tema sortea.
 *
 * Qué entra: el dibujo de un compás como pares paso.duración (16 pasos), con
 *   · de 3 a 6 notas (un motivo, no una carrera ni una nota suelta);
 *   · la primera nota en el primer tiempo o su «y» (pasos 0-4): el motivo abre el compás; los compases de pura anacrusa
 *     (que empiezan en el 3.º o 4.º tiempo) son el final de otra frase, no un motivo;
 *   · presente en al menos MINIMO_DE_CANCIONES canciones DISTINTAS: es vocabulario común del género, no la firma de una
 *     canción (y por eso no es de nadie: un dibujo rítmico de un compás que usan cinco canciones es idioma).
 * Solo ritmo: ninguna altura sale del corpus.
 *
 *   node scripts/build/ritmos-de-motivo-desde-pop909.js            # enseña la tabla y sus cifras
 *   node scripts/build/ritmos-de-motivo-desde-pop909.js --escribir # escribe src/autocomposer/tablas-reales-de-motivo.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const repo = path.resolve(__dirname, '..', '..');
const melodia = require(path.join(repo, 'scripts/eval/lectores/melodia.js'));
const pop909 = require(path.join(repo, 'scripts/lib/corpus-pop909.js'));

const PASOS_POR_COMPAS = 16;
const MINIMO_DE_CANCIONES = 5;
const NOTAS_MINIMAS = 3;
const NOTAS_MAXIMAS = 6;
const PRIMER_PASO_MAXIMO = 4;
// EL COMPÁS QUE SIGUE (2026-12-02, motivo de dos compases). Dos compases enteros con el mismo ritmo en varias canciones
// son escasos (79 parejas en ≥ 3 canciones), así que el listón es 2 canciones distintas: 333 parejas, para 139 de los
// ritmos de la tabla. El seguidor no tiene que ser un motivo: «cuatro negras → redonda» y «motivo → ocho corcheas»
// son las parejas más comunes. No se cuenta el compás que repite el anterior (en lo real, el 2,5 %).
const MINIMO_DE_CANCIONES_DEL_PAR = 2;
const NOTAS_MAXIMAS_DEL_SEGUIDOR = 8;
// EL CONTORNO DEL MOTIVO (2026-12-03). Con el ritmo ya dentro de lo real (sorpresa de ritmo 3,0-3,3 → 2,48; pop real
// 1,92, p90 2,57), lo que queda fuera es la ALTURA, y su forma salía de 6 contornos a mano o de ~8 frases por género.
// Aquí, el contorno de cada compás que abre el compás (3-6 notas) como grados relativos a su primera nota, presente en
// ≥ 5 canciones distintas y sin pasar de una quinta (lo mismo que los contornos a mano: un contorno más ancho ensancha
// el tema, y eso rompe verso/estribillo). Solo la FORMA, de un compás: ni el ritmo ni la tonalidad vienen con ella.
const GRADO_MAXIMO_DEL_CONTORNO = 4;
// Semitonos → grados de escala aproximados; la MISMA tabla que GRADOS_POR_SEMITONO de partitura-de-cancion.js.
const GRADOS_POR_SEMITONO = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const semitonosAGrados = (semitonos) => Math.sign(semitonos) * (Math.floor(Math.abs(semitonos) / 12) * 7 + GRADOS_POR_SEMITONO[Math.abs(semitonos) % 12]);
// Las tablas viven en su propio archivo (antes iban dentro de partitura-de-cancion.js, entre marcas: tres tablas
// generadas engordaban el compositor). Es GENERADO entero: no se edita a mano.
const RUTA_DE_LAS_TABLAS = path.join(repo, 'src/autocomposer/tablas-reales-de-motivo.js');

if (!pop909.disponible()) { console.error('sin POP909: git clone --depth 1 https://github.com/music-x-lab/POP909-Dataset data-raw/pop909/repo'); process.exit(2); }
const cancionesPorDibujo = new Map();
const cancionesPorPar = new Map();
const cancionesPorContorno = new Map();
let cancionesLeidas = 0;
for (const indice of pop909.indices()) {
  let grabacion;
  try { grabacion = pop909.grabacion(indice); } catch (error) { continue; }   // canción que no está en 4/4
  const medida = grabacion && melodia.medir(grabacion);
  if (!medida || medida.insuficiente || medida.noCanta) continue;
  cancionesLeidas += 1;
  const linea = melodia.lineaDeLaVoz(grabacion, medida.voz);
  const notasPorCompas = new Map();
  const alturasPorCompas = new Map();
  linea.forEach((nota, posicion) => {
    const compas = Math.floor(nota.inicio / PASOS_POR_COMPAS);
    const paso = nota.inicio % PASOS_POR_COMPAS;
    if (!alturasPorCompas.has(compas)) alturasPorCompas.set(compas, { primerPaso: paso, alturas: [] });
    alturasPorCompas.get(compas).alturas.push(nota.altura);
    const hastaLaSiguiente = linea[posicion + 1] ? linea[posicion + 1].inicio - nota.inicio : PASOS_POR_COMPAS;
    if (!notasPorCompas.has(compas)) notasPorCompas.set(compas, []);
    // La duración que cabe: ni pisa a la nota siguiente ni cruza la barra (la ligadura al compás siguiente la pone el tema).
    // Y LIGADA si la siguiente llega a una corchea o menos: el corpus viene de MIDI tocado, donde la sílaba corta deja un
    // hueco de semicorchea que en una voz es articulación y en el saxo o la guitarra de Ravero sería un picado continuo.
    const duracionQueCabe = Math.max(1, Math.min(nota.duracion, hastaLaSiguiente, PASOS_POR_COMPAS - paso));
    notasPorCompas.get(compas).push(`${paso}.${hastaLaSiguiente <= 2 ? Math.min(hastaLaSiguiente, PASOS_POR_COMPAS - paso) : duracionQueCabe}`);
  });
  for (const dibujo of new Set([...notasPorCompas.values()].map((notas) => notas.join(' ')))) cancionesPorDibujo.set(dibujo, (cancionesPorDibujo.get(dibujo) || 0) + 1);
  // El compás que SIGUE a cada compás (para el motivo de dos compases): una vez por canción.
  const paresDeLaCancion = new Set();
  for (const [compas, notas] of notasPorCompas) {
    const siguiente = notasPorCompas.get(compas + 1);
    if (siguiente && siguiente.length <= NOTAS_MAXIMAS_DEL_SEGUIDOR && siguiente.join(' ') !== notas.join(' ')) paresDeLaCancion.add(`${notas.join(' ')}>${siguiente.join(' ')}`);
  }
  for (const par of paresDeLaCancion) cancionesPorPar.set(par, (cancionesPorPar.get(par) || 0) + 1);
  const contornosDeLaCancion = new Set();
  for (const { primerPaso, alturas } of alturasPorCompas.values()) {
    if (alturas.length < NOTAS_MINIMAS || alturas.length > NOTAS_MAXIMAS || primerPaso > PRIMER_PASO_MAXIMO) continue;
    contornosDeLaCancion.add(alturas.map((altura) => semitonosAGrados(altura - alturas[0])).join(' '));
  }
  for (const contorno of contornosDeLaCancion) cancionesPorContorno.set(contorno, (cancionesPorContorno.get(contorno) || 0) + 1);
}
const tabla = [...cancionesPorDibujo.entries()]
  .filter(([dibujo, canciones]) => {
    const notas = dibujo.split(' ');
    return canciones >= MINIMO_DE_CANCIONES && notas.length >= NOTAS_MINIMAS && notas.length <= NOTAS_MAXIMAS && Number(notas[0].split('.')[0]) <= PRIMER_PASO_MAXIMO;
  })
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));

const porNotas = {};
for (const [dibujo] of tabla) porNotas[dibujo.split(' ').length] = (porNotas[dibujo.split(' ').length] || 0) + 1;
console.log(`${cancionesLeidas} canciones · ${cancionesPorDibujo.size} dibujos de compás distintos · entran ${tabla.length} (≥ ${MINIMO_DE_CANCIONES} canciones, ${NOTAS_MINIMAS}-${NOTAS_MAXIMAS} notas, abren el compás)`);
console.log(`por número de notas: ${JSON.stringify(porNotas)} · con ataque en el 4.º tiempo: ${tabla.filter(([dibujo]) => dibujo.split(' ').some((nota) => Number(nota.split('.')[0]) >= 12)).length}`);

const enLineas = (entradas, porLinea) => { const lineas = []; for (let desde = 0; desde < entradas.length; desde += porLinea) lineas.push(`      ${entradas.slice(desde, desde + porLinea).map((entrada) => `'${entrada}'`).join(', ')},`); return lineas; };
const indiceDelDibujo = new Map(tabla.map(([dibujo], indice) => [dibujo, indice]));
const pares = [...cancionesPorPar.entries()]
  .filter(([par, canciones]) => canciones >= MINIMO_DE_CANCIONES_DEL_PAR && indiceDelDibujo.has(par.split('>')[0]))
  .map(([par, canciones]) => [indiceDelDibujo.get(par.split('>')[0]), par.split('>')[1], canciones])
  .sort((a, b) => a[0] - b[0] || b[2] - a[2] || (a[1] < b[1] ? -1 : 1));
console.log(`el compás que sigue: ${pares.length} parejas (≥ ${MINIMO_DE_CANCIONES_DEL_PAR} canciones) para ${new Set(pares.map(([indice]) => indice)).size} de los ${tabla.length} ritmos`);
const contornos = [...cancionesPorContorno.entries()]
  .filter(([contorno, canciones]) => canciones >= MINIMO_DE_CANCIONES && contorno.split(' ').every((grado) => Math.abs(Number(grado)) <= GRADO_MAXIMO_DEL_CONTORNO))
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
const contornosPorNotas = {};
for (const [contorno] of contornos) contornosPorNotas[contorno.split(' ').length] = (contornosPorNotas[contorno.split(' ').length] || 0) + 1;
console.log(`contornos: ${cancionesPorContorno.size} distintos · entran ${contornos.length} (≥ ${MINIMO_DE_CANCIONES} canciones, hasta una quinta) · por número de notas: ${JSON.stringify(contornosPorNotas)}`);

const archivo = [
  '/**',
  ' * TABLAS REALES DE MOTIVO — GENERADO por scripts/build/ritmos-de-motivo-desde-pop909.js --escribir. NO EDITAR A MANO.',
  ' * ================================================================================================',
  ` * De la melodía de ${cancionesLeidas} canciones de pop reales (POP909). Qué es cada tabla, por qué esos filtros y cómo se usan:`,
  ' * la cabecera del generador y src/autocomposer/partitura-de-cancion.js (ritmosReales, seguidoresDe, contornosReales).',
  ' * Solo vocabulario común de UN compás: cada entrada sale en varias canciones distintas; ninguna melodía viene entera.',
  ' */',
  '(function () {',
  "  'use strict';",
  '  // Cuelgan de PartituraDeCancion (no hay global nuevo): este archivo se carga DESPUÉS de partitura-de-cancion.js.',
  "  if (!window.PartituraDeCancion) { console.warn('[tablas-reales-de-motivo] cargado antes que PartituraDeCancion: el tema usará arquetipos'); return; }",
  '  window.PartituraDeCancion.tablasReales = Object.freeze({',
  `    // ${tabla.length} ritmos de un compás ('paso.duración …:canciones en que sale').`,
  '    ritmos: Object.freeze([', ...enLineas(tabla.map(([dibujo, canciones]) => `${dibujo}:${canciones}`), 6), '    ]),',
  `    // El compás que SIGUE: ${pares.length} parejas ('índice del ritmo de arriba>dibujo del compás siguiente:canciones').`,
  '    seguidores: Object.freeze([', ...enLineas(pares.map(([indice, seguidor, canciones]) => `${indice}>${seguidor}:${canciones}`), 6), '    ]),',
  `    // ${contornos.length} contornos de un compás ('grados relativos a la primera nota:canciones en que sale').`,
  '    contornos: Object.freeze([', ...enLineas(contornos.map(([contorno, canciones]) => `${contorno}:${canciones}`), 10), '    ]),',
  '  });',
  '})();',
  '',
].join('\n');

if (!process.argv.includes('--escribir')) { console.log(archivo.split('\n').slice(7, 14).join('\n')); console.log('    …'); process.exit(0); }
if (fs.existsSync(RUTA_DE_LAS_TABLAS) && fs.readFileSync(RUTA_DE_LAS_TABLAS, 'utf8') === archivo) console.log('las tablas ya estaban al día');
else { fs.writeFileSync(RUTA_DE_LAS_TABLAS, archivo); console.log(`tablas escritas en ${path.relative(repo, RUTA_DE_LAS_TABLAS)}`); }
