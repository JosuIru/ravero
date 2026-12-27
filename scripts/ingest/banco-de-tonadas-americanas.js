#!/usr/bin/env node
/**
 * BANCO DE TONADAS AMERICANAS (2026-10-11) → src/autocomposer/tonadas-americanas.js
 *
 * Por qué: el usuario comparó nuestros violines con «30 Different Fiddle Styles» («nos falta una barbaridad»).
 * Medido: el fiddle de la cara bluegrass tocaba frases de BALADA country (PhraseBank country-balada-cell) a
 * 1,3 notas/s y con vibrato; un breakdown (Wheel Hoss, Angeline the Baker) es una TONADA de fiddle rápida
 * con sus propios acordes, y es la banda la que sigue a la tonada. Aquí se toman estándares de old-time y
 * bluegrass del volcado local de thesession.org (data-raw/thesession/tunes.json, el mismo que el banco celta)
 * y se convierten a lo que el motor toca, con la ARMONÍA de cada compás.
 *
 * El ABC de sesión casi nunca trae acordes, así que la armonía se DERIVA de la melodía: por compás, el acorde
 * de I, IV y V que más notas cubre, pesando los tiempos fuertes (la armonía de old-time es esa). Donde algún
 * setting trae acordes ("G" "D"…), el informe los pone al lado para comprobar la derivación.
 * Solo tonadas en MAYOR: el bVII del mixolidio no es diatónico al country del motor y lo pisaría el encaje.
 *
 * Formato por tonada: { nombre, idSesion, compas, corcheasPorCompas: 8, compases, vuelta: [[semitonos|null,
 * corcheas], …], acordes: [semitonos desde la tónica por compás de 8 corcheas] }. Las de 2/4 (polkas) se
 * agrupan de dos en dos para que un compás del motor sea siempre 8 corcheas.
 *
 * Uso:  node scripts/ingest/banco-de-tonadas-americanas.js [--solo-informe]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { leerModo, corcheasPorCompasDe, leerCompases, expandirVuelta } = require('./banco-de-tonadas-celtas');

const RAIZ = path.resolve(__dirname, '..', '..');
const ORIGEN = path.join(RAIZ, 'data-raw/thesession/tunes.json');
const DESTINO = path.join(RAIZ, 'src/autocomposer/tonadas-americanas.js');
const soloInforme = process.argv.includes('--solo-informe');

// Estándares de old-time y bluegrass en mayor (los del vídeo y los de cualquier jam). Por nombre: el volcado
// tiene varios settings por tonada y se toma el primero que se lee limpio.
const NOMBRES = [
  "Soldier's Joy", 'Whiskey Before Breakfast', 'Liberty', 'Eighth Of January', 'Ragtime Annie',
  'Turkey In The Straw', 'Bill Cheatham', 'Cripple Creek', 'Billy In The Lowground',
  'Angeline The Baker', 'Sail Away Ladies', 'Arkansas Traveller', 'Arkansas Traveler', 'Sally Goodin',
  'Red Haired Boy', 'Forked Deer', 'Leather Britches', 'Big John McNeil', 'St. Anne\'s',
];
// Golden Slippers fuera: el volcado la etiqueta en Re y la melodía vive en Sol (salía entera en el IV), con 4
// compases dudosos.
const CORCHEAS_DEL_COMPAS_DEL_MOTOR = 8;
const ACORDES_CANDIDATOS = { 0: [0, 4, 7], 5: [5, 9, 0], 7: [7, 11, 2] };   // I, IV, V en mayor
const PESO_TIEMPO_FUERTE = 1.6;
const NOTA_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Acorde de un compás (8 corcheas): el de I/IV/V que más duración de melodía cubre, con los tiempos fuertes
// (corcheas 0 y 4) pesando más, y las convenciones de old-time: la frase de 8 compases ARRANCA y CIERRA en el I
// y el penúltimo compás tira al V. Sin ellas Angeline the Baker empezaba en el IV (La y Re contra Si, casi a la
// par), cuando cualquiera la acompaña D D G D. Empate → el acorde anterior (la armonía se queda), luego el I.
const PREFERENCIA_DEL_I = 0.6;
const SE_QUEDA_EL_ANTERIOR = 0.4;
function acordeDelCompas(notas, anterior, indiceDelCompas) {
  const enLaFrase = indiceDelCompas % 8;
  let mejor = null;
  let mejorPuntos = -Infinity;
  for (const [raiz, tonos] of Object.entries(ACORDES_CANDIDATOS)) {
    let puntos = 0;
    for (const nota of notas) {
      if (nota.semitonos === null) continue;
      const peso = nota.corcheas * ((nota.inicio === 0 || nota.inicio === 4) ? PESO_TIEMPO_FUERTE : 1);
      const clase = ((nota.semitonos % 12) + 12) % 12;
      puntos += tonos.includes(clase) ? peso : -0.5 * peso;
    }
    const raizNumero = Number(raiz);
    if (raizNumero === anterior) puntos += SE_QUEDA_EL_ANTERIOR;
    if (raizNumero === 0) puntos += PREFERENCIA_DEL_I + (enLaFrase === 0 || enLaFrase === 7 ? 2 : 0);
    if (raizNumero === 7 && enLaFrase === 6) puntos += 0.8;
    if (puntos > mejorPuntos) { mejorPuntos = puntos; mejor = raizNumero; }
  }
  return mejor;
}

// La vuelta (lista de [semitonos, corcheas]) troceada en compases de 8 corcheas con la posición de cada nota.
function compasesDeLaVuelta(vuelta) {
  const compases = [];
  let posicion = 0;
  for (const [semitonos, corcheas] of vuelta) {
    let resto = corcheas;
    let inicio = posicion;
    while (resto > 1e-6) {
      const indice = Math.floor(inicio / CORCHEAS_DEL_COMPAS_DEL_MOTOR + 1e-9);
      const dentro = inicio - indice * CORCHEAS_DEL_COMPAS_DEL_MOTOR;
      const cabe = Math.min(resto, CORCHEAS_DEL_COMPAS_DEL_MOTOR - dentro);
      (compases[indice] = compases[indice] || []).push({ semitonos, corcheas: cabe, inicio: Math.round(dentro * 1000) / 1000 });
      resto -= cabe;
      inicio += cabe;
    }
    posicion += corcheas;
  }
  return compases;
}

// Acordes que trae el ABC (si los trae), en orden, para comparar con los derivados en el informe.
function acordesEscritos(abc) {
  return [...String(abc).matchAll(/"([A-G][#b]?)(m?)[^"]*"/g)].map((encaje) => encaje[1] + encaje[2]);
}

function construir() {
  const lista = JSON.parse(fs.readFileSync(ORIGEN, 'utf8'));
  const porNombre = new Map();
  for (const entrada of lista) {
    const clave = String(entrada.name || '').toLowerCase();
    if (!porNombre.has(clave)) porNombre.set(clave, []);
    porNombre.get(clave).push(entrada);
  }
  const banco = [];
  const informe = [];
  const vistas = new Set();
  for (const nombre of NOMBRES) {
    const settings = (porNombre.get(nombre.toLowerCase()) || []).sort((a, b) => Number(a.setting_id) - Number(b.setting_id));
    if (!settings.length) { informe.push(`· ${nombre}: no está en el volcado`); continue; }
    if (vistas.has(settings[0].tune_id)) continue;
    let elegida = null;
    for (const entrada of settings) {
      const tonalidad = leerModo(entrada.mode);
      if (!tonalidad || !/^(major|ionian)$/.test(tonalidad.modo)) continue;
      const corcheasPorCompas = corcheasPorCompasDe(entrada.meter);
      if (corcheasPorCompas !== 8 && corcheasPorCompas !== 4) continue;
      const compases = leerCompases(entrada.abc, tonalidad.tonicaPc, tonalidad.modo);
      const resultado = expandirVuelta(compases, corcheasPorCompas);
      const corcheasTotales = resultado.vuelta.reduce((suma, nota) => suma + nota.corcheas, 0);
      const cuadra = Math.abs(corcheasTotales / CORCHEAS_DEL_COMPAS_DEL_MOTOR - Math.round(corcheasTotales / CORCHEAS_DEL_COMPAS_DEL_MOTOR)) < 1e-6;
      const dudosa = resultado.correcciones / Math.max(1, resultado.compasesLeidos) > 0.08;
      if (!cuadra || dudosa || corcheasTotales < 8 * CORCHEAS_DEL_COMPAS_DEL_MOTOR) continue;
      elegida = { entrada, tonalidad, resultado, corcheasTotales };
      break;
    }
    if (!elegida) { informe.push(`✗ ${nombre}: ningún setting en mayor se lee limpio y cuadra con compases de 8 corcheas`); continue; }
    vistas.add(elegida.entrada.tune_id);
    const tonicaMidi = 60 + elegida.tonalidad.tonicaPc;
    const vuelta = elegida.resultado.vuelta.map((nota) => [nota.midi === null ? null : nota.midi - tonicaMidi, Math.round(nota.corcheas * 1000) / 1000]);
    const compases = compasesDeLaVuelta(vuelta);
    const acordes = [];
    compases.forEach((notas, indice) => acordes.push(acordeDelCompas(notas, acordes[acordes.length - 1], indice)));
    const nombreDe = (raiz) => Object.keys(NOTA_PC).find((letra) => NOTA_PC[letra] === (elegida.tonalidad.tonicaPc + raiz) % 12) || `+${raiz}`;
    const escritos = acordesEscritos(elegida.entrada.abc);
    informe.push(`✓ ${elegida.entrada.name.padEnd(26)} ${elegida.entrada.mode.padEnd(8)} ${elegida.entrada.meter} · ${compases.length} compases de 8 corcheas · ${vuelta.length} notas · dudosos ${elegida.resultado.correcciones}`
      + `\n    derivados: ${acordes.map(nombreDe).join(' ')}${escritos.length ? `\n    en el ABC: ${escritos.join(' ')}` : ''}`);
    banco.push({
      nombre: elegida.entrada.name.replace(/^(.*), The$/, 'The $1'),
      idSesion: Number(elegida.entrada.tune_id),
      compas: elegida.entrada.meter,
      corcheasPorCompas: CORCHEAS_DEL_COMPAS_DEL_MOTOR,
      compases: compases.length,
      vuelta,
      acordes,
    });
  }
  return { banco, informe };
}

const { banco, informe } = construir();
console.log(informe.join('\n'));
if (soloInforme) process.exit(0);

const cabecera = `/**
 * TONADAS AMERICANAS — old-time y bluegrass para el fiddle de la cara bluegrass (2026-10-11).
 * GENERADO por scripts/ingest/banco-de-tonadas-americanas.js desde thesession.org (tonadas tradicionales de
 * dominio público). No editar a mano: se regenera. Semitonos desde la tónica, corcheas, y el acorde de cada
 * compás de 8 corcheas (derivado de la melodía, I/IV/V) que la banda sigue.
 */
(function () {
  'use strict';
  const LISTA = [
`;
const cuerpo = banco.map((tonada) => '    ' + JSON.stringify(tonada).replace(/'/g, '\\u0027') + ',').join('\n');
const pie = `
  ];
  window.TonadasAmericanas = Object.freeze({ lista: LISTA });
})();
`;
fs.writeFileSync(DESTINO, cabecera + cuerpo + pie);
console.log(`\n✓ ${banco.length} tonadas escritas en ${path.relative(RAIZ, DESTINO)}`);
