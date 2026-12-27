#!/usr/bin/env node
/**
 * VARIEDAD ENTRE CANCIONES — ¿la segunda canción del género suena a OTRA canción? (2026-09-22)
 * ================================================================================================
 * Los lectores juzgan cada canción sola, así que "siempre suena la misma canción" no lo veía
 * nadie sobre lo que SUENA. `eval:variety` (song-variety-audit.js) comprueba el SORTEO de identidad
 * —cara, lead declarado, escala, variante de batería— y caza el mapa que lo pisa; esto mira el
 * MATERIAL: graba N canciones del género con el arnés (caché por huella) y compara, entre cada par,
 * lo que de verdad toca el solista, la figura del bajo, el tempo y el timbre del solista.
 *
 *   MISMA-MELODIA    el solista comparte ≥ 50 % de sus celdas de contorno de media entre canciones
 *   MISMO-BAJO       el bajo comparte ≥ 60 % de sus ritmos de media entre canciones
 *   MISMO-SOLISTA    el solista suena con el mismo instrumento en TODAS las canciones (≥ 3)
 *   MISMO-TEMPO      todas las canciones a ±2 BPM (≥ 3)
 *   MISMA-PROGRESION ≥ 30 % de las parejas de canciones comparten una progresión de 8 compases idéntica
 *                    (grados: la raíz más votada entre pistas, relativa a la tónica vigente; 2026-10-04,
 *                    celta 100 % y house 56 % antes de la gramática armónica). Repetir una progresión de
 *                    manual de vez en cuando es idioma: el objetivo es 10-20 %, no 0.
 * UMBRALES PROVISIONALES (2026-09-22), sin calibrar con el oído: un riff de género comparte ritmo a
 * propósito (el bajo de house ES el género), así que MISMO-BAJO en club es informativo.
 *
 *   npm run variedad -- house techno --canciones=4
 *   npm run variedad -- minimal --canciones=16 --knobs='{"FORMA_ROTA_CON_LA_BOLSA":false}'   (atribuir apagando)
 */
'use strict';
function medianaDelTempo(grabacion) {
  const tempos = (grabacion.porCompas || []).map((fila) => Number(fila.bpm) || 0).filter(Boolean).sort((a, b) => a - b);
  return tempos.length ? tempos[Math.floor(tempos.length / 2)] : grabacion.bpm;
}
const arnes = require('../lib/arnes-cancion');
const { clavesDeLaCelda } = require('./lectores/desarrollo');
const { vozPrincipal, celdasDeContorno } = require('./lectores/tema');

const MELODIA_COMPARTIDA = 0.5;
const BAJO_COMPARTIDO = 0.6;
const TEMPO_IGUAL_BPM = 2;
const PROGRESION_COMPARTIDA = 0.3;
const GRADOS = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];

// Las progresiones de 8 compases que suenan en la canción (ventanas cada 4), en grados desde la tónica.
function progresionesDe(grabacion) {
  const fila = grabacion.porCompas.map((compas) => {
    const votos = {};
    for (const raiz of Object.values(compas.raices || {})) votos[raiz] = (votos[raiz] || 0) + 1;
    const raiz = Object.entries(votos).sort((a, b) => b[1] - a[1])[0]?.[0];
    const tonica = compas.armonia && Array.isArray(compas.armonia.clases) ? compas.armonia.clases[0] : null;
    return raiz == null || tonica == null ? null : GRADOS[(((Number(raiz) - tonica) % 12) + 12) % 12];
  });
  // EL OUTRO NO CUENTA (2026-10-06): las cuatro canciones de rock "compartían progresión" al 100 %
  // y la única ventana común era I-I-I-I-V-V-I-I en los compases 88-95 — el outro, que vive en la
  // tónica y cierra con V→I por diseño (bandCadenceOffsetAtBar). Un final idiomático compartido no
  // es repetición; el cuerpo de la canción, sí.
  const enOutro = grabacion.porCompas.map((compas) => String(compas.fase || '').toLowerCase() === 'outro');
  const ventanas = new Set();
  for (let inicio = 0; inicio + 8 <= fila.length; inicio += 4) {
    const ventana = fila.slice(inicio, inicio + 8);
    if (enOutro.slice(inicio, inicio + 8).some(Boolean)) continue;
    if (!ventana.includes(null)) ventanas.add(ventana.join('-'));
  }
  return ventanas;
}

function argOf(nombre, porDefecto) {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
}

const jaccard = (a, b) => {
  if (!a.size && !b.size) return 0;
  let comunes = 0;
  for (const elemento of a) if (b.has(elemento)) comunes += 1;
  return comunes / (a.size + b.size - comunes);
};

// Lo que identifica una canción: celdas de contorno del solista, ritmos del bajo, timbre del solista, tempo.
function huellaDe(grabacion) {
  const solista = vozPrincipal(grabacion);
  const alturas = [];
  const ritmosDelBajo = new Set();
  const timbres = {};
  for (const fila of grabacion.porCompas) {
    for (const nota of ((fila.notas || {})[solista] || []).slice().sort((a, b) => a[0] - b[0])) alturas.push(nota[1]);
    for (const [pista, celda] of Object.entries(fila.celdas || {})) {
      // `reese` también es bajo (2026-09-24): en drum and bass es EL bajo, y sin él la vara medía solo
      // el sub de debajo —un pedal de un compás, igual en todas por idioma— y daba 100 % "mismo bajo".
      if (!/bass|bajo|reese/i.test(pista)) continue;
      const claves = clavesDeLaCelda(celda);
      if (claves) ritmosDelBajo.add(claves.ritmo);
    }
    const datosSolista = (fila.pistas || {})[solista];
    if (datosSolista && datosSolista.notas > 0) {
      const timbre = (datosSolista.resuelto && datosSolista.resuelto.destino) || datosSolista.instrumento || '?';
      timbres[timbre] = (timbres[timbre] || 0) + 1;
    }
  }
  return {
    // EL TEMPO DE LA CANCIÓN, NO EL DEL ÚLTIMO COMPÁS (2026-10-22): `grabacion.bpm` es el del final, con el ritardando
    // del outro (−8 %) — reggae salía «todas a 75-77» yendo a 81-84. Mediana por compás si el arnés la trae.
    cara: grabacion.cara, bpm: medianaDelTempo(grabacion), forma: grabacion.forma, solista,
    timbre: Object.entries(timbres).sort((a, b) => b[1] - a[1])[0]?.[0] || '—',
    melodia: new Set(celdasDeContorno(alturas)), ritmosDelBajo, progresiones: progresionesDe(grabacion),
  };
}

function comparar(huellas) {
  const pares = [];
  for (let primera = 0; primera < huellas.length; primera += 1) {
    for (let segunda = primera + 1; segunda < huellas.length; segunda += 1) {
      const comparten = [...huellas[primera].progresiones].some((ventana) => huellas[segunda].progresiones.has(ventana));
      pares.push({ melodia: jaccard(huellas[primera].melodia, huellas[segunda].melodia), bajo: jaccard(huellas[primera].ritmosDelBajo, huellas[segunda].ritmosDelBajo), progresion: comparten ? 1 : 0 });
    }
  }
  const media = (clave) => (pares.length ? pares.reduce((suma, par) => suma + par[clave], 0) / pares.length : 0);
  const hallazgos = [];
  const melodia = media('melodia');
  const bajo = media('bajo');
  const progresion = media('progresion');
  if (huellas.some((huella) => huella.progresiones.size) && progresion >= PROGRESION_COMPARTIDA) hallazgos.push({ clase: 'MISMA-PROGRESION', detalle: `el ${Math.round(progresion * 100)} % de las parejas de canciones comparte una progresión de 8 compases idéntica` });
  if (huellas.some((huella) => huella.melodia.size) && melodia >= MELODIA_COMPARTIDA) hallazgos.push({ clase: 'MISMA-MELODIA', detalle: `el solista comparte el ${Math.round(melodia * 100)} % de sus celdas entre canciones` });
  if (huellas.some((huella) => huella.ritmosDelBajo.size) && bajo >= BAJO_COMPARTIDO) hallazgos.push({ clase: 'MISMO-BAJO', detalle: `el bajo comparte el ${Math.round(bajo * 100)} % de sus ritmos entre canciones` });
  // Sin solista ('—', p. ej. industrial: solo cama, stab y bajo) no hay timbre que repetir (2026-10-03).
  if (huellas.length >= 3 && huellas[0].timbre !== '—' && new Set(huellas.map((huella) => huella.timbre)).size === 1) hallazgos.push({ clase: 'MISMO-SOLISTA', detalle: `el solista suena con "${huellas[0].timbre}" en las ${huellas.length} canciones` });
  const tempos = huellas.map((huella) => huella.bpm).filter(Boolean);
  if (tempos.length >= 3 && Math.max(...tempos) - Math.min(...tempos) <= TEMPO_IGUAL_BPM) hallazgos.push({ clase: 'MISMO-TEMPO', detalle: `todas entre ${Math.min(...tempos)} y ${Math.max(...tempos)} BPM` });
  return { melodia, bajo, progresion, hallazgos };
}

// Control de la vara: canciones idénticas tienen que acusarse, canciones distintas no.
function autoprueba() {
  const huella = (semilla, timbre, bpm) => ({
    timbre, bpm, cara: 'x',
    melodia: new Set(Array.from({ length: 30 }, (unused, indice) => `${(indice * semilla) % 11 - 5},${(indice + semilla) % 7 - 3},${semilla}`)),
    ritmosDelBajo: new Set(Array.from({ length: 8 }, (unused, indice) => `0,${(indice * semilla) % 16}`)),
    progresiones: new Set([`I-${GRADOS[semilla % 12]}-IV-V-I-${GRADOS[semilla % 12]}-V-I`]),
  });
  const iguales = comparar([huella(3, 'organ', 120), huella(3, 'organ', 120), huella(3, 'organ', 121)]).hallazgos.map((h) => h.clase);
  const distintas = comparar([huella(3, 'organ', 96), huella(5, 'piano', 120), huella(7, 'sax', 140)]).hallazgos.map((h) => h.clase);
  const ok = ['MISMA-MELODIA', 'MISMO-BAJO', 'MISMO-SOLISTA', 'MISMO-TEMPO', 'MISMA-PROGRESION'].every((clase) => iguales.includes(clase)) && !distintas.length;
  console.log(`${ok ? '✓' : '✗'} variedad: iguales → ${iguales.join('+') || 'limpia'} · distintas → ${distintas.join('+') || 'limpia'}`);
  process.exit(ok ? 0 : 1);
}

async function principal() {
  if (process.argv.includes('--autoprueba')) return autoprueba();
  const generos = process.argv.slice(2).filter((argumento) => !argumento.startsWith('--'));
  const canciones = Math.max(2, Number(argOf('canciones', 4)));
  if (!generos.length) { console.log('Uso: npm run variedad -- <género…> [--canciones=4]'); process.exit(1); }
  const sesion = await arnes.abrir({ cache: !process.argv.includes('--sin-cache') });
  try {
    for (const genero of generos) {
      const huellas = [];
      for (let numeroCancion = 1; numeroCancion <= canciones; numeroCancion += 1) {
        huellas.push(huellaDe(await sesion.grabar({ genero, numeroCancion, compases: Number(argOf('bars', 96)), knobs: JSON.parse(argOf('knobs', '{}')) })));
      }
      const { melodia, bajo, progresion, hallazgos } = comparar(huellas);
      console.log(`\n${genero} · ${canciones} canciones · melodía compartida ${Math.round(melodia * 100)} % · bajo compartido ${Math.round(bajo * 100)} % · progresión compartida ${Math.round(progresion * 100)} %`);
      huellas.forEach((huella, indice) => console.log(`  #${indice + 1} ${String(huella.cara || '?').padEnd(20)} ${String(huella.bpm).padStart(4)} BPM  ${String(huella.forma || '—').padEnd(18)} solista ${huella.solista || '—'} = ${huella.timbre}`));
      for (const hallazgo of hallazgos) console.log(`  ⚠ ${hallazgo.clase.padEnd(14)} ${hallazgo.detalle}`);
    }
  } finally { await sesion.cerrar(); }
  console.log('');
}

// Como módulo, reutilizable sobre grabaciones ya hechas (p. ej. las del censo) sin regrabar.
if (require.main === module) principal().catch((error) => { console.error('ERROR', error.message); process.exit(1); });
module.exports = { huellaDe, comparar };
