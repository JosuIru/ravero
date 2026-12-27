#!/usr/bin/env node
/**
 * PALANCA — ¿dónde se decide esto? (2026-09-22)
 * ================================================================================================
 * `npm run ver` enseña una función SI SABES SU NOMBRE, y `npm run que` busca una VARA de
 * diagnóstico. Faltaba la pregunta con la que de verdad se llega a un ajuste: "¿dónde está el
 * suelo del bombo?", "¿quién decide el swing del hiphop?". Con 1.209 archivos, 1.875 knobs y 137
 * tablas por género, sin el nombre no se encuentra nada — y lo que no se encuentra se reescribe:
 * así nacen las dos tablas para lo mismo y el literal que pisa a la tabla (el `0.66` del suelo del
 * bombo en schedule-note.js, que dejaba SUELO_POR_PISTA.kick muerto fuera de los breaks).
 *
 *   npm run palanca "suelo del bombo"
 *   npm run palanca "swing hiphop" --todas
 *
 * Busca, sin índice que caduque (lee el código en cada llamada, <1 s), en tres clases de palanca:
 *   KNOB   window.MAYÚSCULAS que el código lee (interruptores y ajustes de atribución)
 *   TABLA  const MAYÚSCULAS = { … } / [ … ] (tablas por género, por pista, por cara…)
 *   FUNC   function x / window.x = function (quien decide en tiempo real)
 * y puntúa por el NOMBRE (troceado: SUELO_POR_PISTA → suelo por pista) y por el comentario de
 * encima, que en este repo es donde vive el porqué. Entiende el español del oído contra el inglés
 * del código (bombo↔kick, suelo↔floor…) y reutiliza los sinónimos de `que`.
 *
 * Y AVISA DE DOS DUEÑOS: si un knob o una tabla se ESCRIBE desde más de un archivo, lo marca —
 * ajustar uno y que el otro lo pise es el "toco y no cambia nada" de la mitad de la memoria.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { normalizar, terminosDeLaConsulta } = require('./que');
const { cabeceraDe, archivosDeCodigo, RAIZ_DEL_PROYECTO } = require('./ver');

// El oído habla español y el código mezcla los dos idiomas: sin este puente, "bombo" no encuentra
// `kick` ni "suelo" encuentra `floor`.
const BILINGUE = {
  bombo: ['kick'], caja: ['snare'], charles: ['hihat', 'hat'], platos: ['ride', 'crash', 'cymbal'],
  bajo: ['bass', 'sub'], suelo: ['floor', 'min'], techo: ['ceiling', 'max', 'cap'],
  volumen: ['volume', 'gain', 'fader', 'nivel'], filtro: ['filter', 'cutoff'], mezcla: ['mix'],
  escala: ['scale'], acorde: ['chord'], compas: ['bar'], paso: ['step'], tempo: ['bpm'],
  melodia: ['melody', 'lead'], bateria: ['drum', 'perc'], cara: ['recipe', 'receta', 'subgenre'],
  genero: ['genre'], pista: ['track'], seccion: ['section'], fase: ['phase'], swing: ['groove', 'shuffle'],
  brillo: ['bright', 'treble'], reverb: ['reverb', 'room', 'space'], sidechain: ['sidechain', 'ducking'],
  densidad: ['density', 'budget', 'presupuesto'], colchon: ['pad'], arpegio: ['arp'], velocidad: ['velocity', 'vel'],
  movil: ['mobile', 'lite'], voces: ['voices', 'voice', 'polyphony'], sostenido: ['sustain', 'sustained', 'hold'],
  maximo: ['max', 'limit', 'cap'], minimo: ['min', 'floor'], duracion: ['duration', 'length', 'dur'],
  nota: ['note', 'pitch', 'midi'], registro: ['register', 'range'], ataque: ['attack'], cola: ['release', 'tail'],
  transicion: ['transition', 'crossfade'], estribillo: ['chorus', 'hook'], verso: ['verse'], intro: ['intro'],
  final: ['outro', 'end'], relleno: ['fill'], timbre: ['instrument', 'preset', 'bank'], banco: ['bank', 'sampler'],
  afinacion: ['tune', 'tuning', 'detune'], energia: ['energy', 'intensity'], carga: ['load', 'cpu'],
};

function terminos(consulta) {
  const pesos = terminosDeLaConsulta(consulta);
  for (const [palabra] of [...pesos]) {
    for (const [espanol, equivalentes] of Object.entries(BILINGUE)) {
      if (!palabra.startsWith(espanol.slice(0, 4)) && !equivalentes.includes(palabra)) continue;
      for (const termino of [espanol, ...equivalentes]) if (!pesos.has(termino)) pesos.set(termino, 0.9);
    }
  }
  return pesos;
}

// SUELO_POR_PISTA → "suelo por pista"; nivelDeSeccionParaPista → "nivel de seccion para pista".
const trocearNombre = (nombre) => normalizar(nombre.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' '));

const DEFINICIONES = [
  { clase: 'TABLA', patron: /^\s*(?:const|let|var)\s+([A-Z][A-Z0-9_]{3,})\s*=\s*(?:Object\.freeze\(\s*)?[{[]/ },
  { clase: 'FUNC', patron: /^\s*(?:async\s+)?function\s+([A-Za-z_]\w{3,})\s*\(/ },
  { clase: 'FUNC', patron: /^\s*window\.([a-z_]\w{3,})\s*=\s*(?:async\s*)?(?:function|\()/ },
];

function recoger() {
  const candidatos = new Map();   // nombre → { clase, archivo, linea, cabecera }
  const textos = [];
  for (const archivo of archivosDeCodigo()) {
    const contenido = fs.readFileSync(path.join(RAIZ_DEL_PROYECTO, archivo), 'utf8');
    textos.push({ archivo, contenido });
    const lineas = contenido.split('\n');
    lineas.forEach((linea, indice) => {
      for (const { clase, patron } of DEFINICIONES) {
        const encontrado = linea.match(patron);
        if (!encontrado || candidatos.has(encontrado[1])) continue;
        candidatos.set(encontrado[1], { clase, archivo, linea: indice + 1, cabecera: cabeceraDe(lineas, indice).join(' ') });
      }
      // KNOB: primera LECTURA de window.MAYÚSCULAS con su comentario (las escrituras no definen un knob).
      for (const lectura of linea.matchAll(/window\.([A-Z][A-Z0-9_]{3,})\b(?!\s*=[^=])/g)) {
        if (candidatos.has(lectura[1])) continue;
        candidatos.set(lectura[1], { clase: 'KNOB', archivo, linea: indice + 1, cabecera: `${cabeceraDe(lineas, indice).join(' ')} ${linea}` });
      }
    });
  }
  return { candidatos, textos };
}

function puntuar(nombre, datos, pesos) {
  const nombreTroceado = trocearNombre(nombre);
  const comentario = normalizar(datos.cabecera);
  let puntos = 0;
  let acertados = 0;
  for (const [termino, peso] of pesos) {
    const enNombre = nombreTroceado.split(' ').some((trozo) => trozo.startsWith(termino) || (trozo.length > 3 && termino.startsWith(trozo)));
    const enComentario = comentario.includes(termino);
    if (!enNombre && !enComentario) continue;
    acertados += 1;
    puntos += peso * (enNombre ? 5 : 1);
  }
  return puntos * (1 + 0.8 * Math.max(0, acertados - 1));
}

// Quién ESCRIBE la palanca (fuera de su definición): más de un archivo = dos dueños.
function escritores(nombre, datos, textos) {
  const escapado = nombre.replace(/[$]/g, '\\$');
  const patron = datos.clase === 'KNOB'
    ? new RegExp(`window\\.${escapado}\\s*=[^=]`)
    : new RegExp(`\\b${escapado}(?:\\.\\w+|\\[[^\\]]+\\])+\\s*=[^=]`);
  const archivos = textos.filter(({ contenido }) => contenido.includes(nombre) && patron.test(contenido)).map(({ archivo }) => archivo);
  return [...new Set(archivos)];
}

function principal() {
  const argumentos = process.argv.slice(2);
  const consulta = argumentos.filter((argumento) => !argumento.startsWith('--')).join(' ').trim();
  if (!consulta) { console.log('Uso: npm run palanca "suelo del bombo"   (--todas para ver más)'); process.exit(1); }
  const pesos = terminos(consulta);
  const { candidatos, textos } = recoger();
  const resultados = [...candidatos].map(([nombre, datos]) => ({ nombre, datos, puntos: puntuar(nombre, datos, pesos) }))
    .filter((resultado) => resultado.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, argumentos.includes('--todas') ? 25 : 8);
  if (!resultados.length) { console.log(`\nNinguna palanca responde a "${consulta}". Prueba con la palabra del código (kick, floor…).\n`); return; }
  console.log(`\n¿Dónde se decide "${consulta}"?\n`);
  for (const { nombre, datos } of resultados) {
    const quienEscribe = datos.clase === 'FUNC' ? [] : escritores(nombre, datos, textos);
    const aviso = quienEscribe.length > 1 ? `  ⚠ la escriben ${quienEscribe.length} archivos: ${quienEscribe.join(', ')}` : '';
    const porque = datos.cabecera.replace(/\s*(\/\*\*?|\*\/|\*|\/\/)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    console.log(`  ${datos.clase.padEnd(5)} ${nombre}   ${datos.archivo}:${datos.linea}${aviso}`);
    if (porque) console.log(`        ${porque.slice(0, 160)}`);
  }
  console.log(`\n  Ver una entera: npm run ver <nombre> [--usos]\n`);
}

principal();
