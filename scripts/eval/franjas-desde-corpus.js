#!/usr/bin/env node
/**
 * FRANJAS DESDE CORPUS — qué hace la melodía REAL, medida, para anclar el boletín (PLAN-DIEZ F1.4, 2026-10-16)
 * ================================================================================================
 * Las franjas de `docs/referencias-sonido/franjas.json` nacieron a ojo. Esto las deriva de corpus de dominio
 * público que ya están en data-raw/: las ~1.000 tonadas de Nottingham (ABC: jigs, reels, hornpipes, valses,
 * morris) y los 382 corales de Bach en semicorcheas (soprano). Para cada melodía calcula lo mismo que mide
 * el lector `melodia` sobre el motor —% de intervalos de paso (≤2 st), % de notas repetidas, % de saltos
 * (≥5 st) compensados— y publica el reparto: la franja del 10 es el tramo p25-p75 del corpus.
 *
 *   node scripts/eval/franjas-desde-corpus.js            # imprime el reparto
 *   node scripts/eval/franjas-desde-corpus.js --escribir # y actualiza franjas.json (estado 'corpus')
 *
 * Desde el 2026-10-17 deriva también dos franjas de canción entera (proporción de canciones con el hallazgo):
 *   · melodia.roce-sin-resolver — Nottingham con su acorde ESCRITO: nota en la parte ajena al acorde que no
 *     resuelve por paso; % de tonadas por encima del 15 % (el umbral del lector `expresion`).
 *   · armonia.sin-cadencia — Chordonomicon (--chordonomicon, ~1 min: 260 MB): con qué acorde acaba cada SECCIÓN
 *     de canciones reales, y qué % llamaría SIN-CADENCIA el lector `cadencia` (cierre en I < 1/4 o con rumbo < 1/2).
 *     La franja es la del género real MÁS cadencial: por debajo de eso, cadenciar más no es más música.
 * Desde el 2026-10-18 también ritmo.rigido (--guitarset): las 360 interpretaciones de GuitarSet (guitarras de
 *     acompañamiento y solo, bossa/funk/jazz/rock/cantautor, con los tiempos del metrónomo anotados) cuadradas a
 *     semicorcheas y medidas con `rigidezDe` del lector `fraseo` SIN la pieza de velocity (el corpus no la trae). El
 *     umbral de RIGIDO sale de ahí: más rígida que la más rígida de las guitarras de acompañamiento. NO sirve el
 *     Groove MIDI Dataset: es de baterías y el lector no juzga baterías.
 * Lo que NO deriva (sigue provisional): reposo (necesita frases).
 * Síntomas: «¿cuánto paso tiene una melodía de verdad?», «¿la franja es inventada?», «¿cuántas canciones reales cierran en I?».
 */
'use strict';
const fs = require('fs'); const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');

// ---- ABC (Nottingham) ----------------------------------------------------------------------
const ALTURA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SOSTENIDOS = ['F', 'C', 'G', 'D', 'A', 'E', 'B']; const BEMOLES = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
const ARMADURA = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5 };
function alteracionesDeClave(clave) {
  // K:G, K:Gm, K:Ador, K:Dmix… → nº de sostenidos (+) o bemoles (−). Modos: relativo mayor.
  const m = String(clave).trim().match(/^([A-G][#b]?)\s*(m|min|dor|mix|maj|$)/i);
  if (!m) return 0;
  let tonica = m[1]; const modo = (m[2] || '').toLowerCase();
  const semitonos = { m: 3, min: 3, dor: 10, mix: 5, '': 0, maj: 0 }[modo] ?? 0;
  const base = (ALTURA[tonica[0]] + (tonica[1] === '#' ? 1 : tonica[1] === 'b' ? -1 : 0) + semitonos + 12) % 12;
  const nombre = Object.keys(ARMADURA).find((k) => ((ALTURA[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? -1 : 0)) + 12) % 12 === base);
  return nombre ? ARMADURA[nombre] : 0;
}
function notasDeAbc(cuerpo, alteraciones) {
  const porArmadura = {};
  if (alteraciones > 0) SOSTENIDOS.slice(0, alteraciones).forEach((n) => { porArmadura[n] = 1; });
  if (alteraciones < 0) BEMOLES.slice(0, -alteraciones).forEach((n) => { porArmadura[n] = -1; });
  const limpio = cuerpo.replace(/"[^"]*"/g, '').replace(/![^!]*!/g, '').replace(/\{[^}]*\}/g, '').replace(/\[[A-Za-z]:[^\]]*\]/g, '');
  const alturas = []; const duraciones = []; const accidentalesDelCompas = {};
  const re = /(\^\^|__|\^|_|=)?([A-Ga-g])([,']*)(\d*)(\/+)?(\d*)|(\|)/g; let m;
  while ((m = re.exec(limpio))) {
    if (m[7]) { for (const k of Object.keys(accidentalesDelCompas)) delete accidentalesDelCompas[k]; continue; }
    const letra = m[2].toUpperCase(); let octava = m[2] === letra ? 5 : 6;
    for (const c of m[3]) octava += c === ',' ? -1 : 1;
    let alteracion;
    if (m[1]) { alteracion = { '^^': 2, __: -2, '^': 1, _: -1, '=': 0 }[m[1]]; accidentalesDelCompas[letra] = alteracion; }
    else alteracion = accidentalesDelCompas[letra] ?? porArmadura[letra] ?? 0;
    alturas.push(12 * octava + ALTURA[letra] + alteracion);
    let dur = m[4] ? Number(m[4]) : 1; if (m[5]) dur /= (m[6] ? Number(m[6]) : 2 ** m[5].length);
    duraciones.push(dur);
  }
  return { alturas, duraciones };
}
function tonadasDeNottingham() {
  const carpeta = path.join(RAIZ, 'data-raw/nottingham'); const melodias = [];
  for (const archivo of fs.readdirSync(carpeta).filter((a) => a.endsWith('.abc'))) {
    for (const bloque of fs.readFileSync(path.join(carpeta, archivo), 'utf8').split(/\n(?=X:)/)) {
      const clave = (bloque.match(/^K:(.*)$/m) || [])[1]; if (!clave) continue;
      const cuerpo = bloque.split('\n').filter((l) => !/^[A-Za-z]:|^%/.test(l)).join(' ');
      const { alturas } = notasDeAbc(cuerpo, alteracionesDeClave(clave));
      if (alturas.length >= 16) melodias.push({ fuente: 'nottingham/' + archivo.replace('.abc', ''), alturas });
    }
  }
  return melodias;
}
// ---- JSB (soprano, semicorcheas; la nota tenida se cuenta una vez) ----------------------------
function sopranosDeBach() {
  const datos = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data-raw/jsb/jsb-chorales-16th.json'), 'utf8'));
  const melodias = [];
  for (const particion of Object.values(datos)) for (const coral of particion) {
    const alturas = []; for (const marco of coral) { const s = Math.max(...marco); if (alturas[alturas.length - 1] !== s) alturas.push(s); }
    if (alturas.length >= 16) melodias.push({ fuente: 'jsb', alturas });
  }
  return melodias;
}
// ---- La misma medida que el lector `melodia` -----------------------------------------------------
function medir(alturas) {
  let intervalos = 0; let pasos = 0; let repetidas = 0; let saltos = 0; let compensados = 0;
  for (let i = 1; i < alturas.length; i++) {
    const d = alturas[i] - alturas[i - 1]; intervalos++;
    if (d === 0) repetidas++; else if (Math.abs(d) <= 2) pasos++;
    if (Math.abs(d) >= 5 && i + 1 < alturas.length) { saltos++; const sig = alturas[i + 1] - alturas[i]; if (sig !== 0 && Math.sign(sig) !== Math.sign(d)) compensados++; }
  }
  return { paso: 100 * pasos / intervalos, repetidas: 100 * repetidas / intervalos, compensacion: saltos >= 4 ? 100 * compensados / saltos : null };
}
const percentil = (v, p) => { const o = v.slice().sort((a, b) => a - b); return o[Math.min(o.length - 1, Math.floor(p * o.length))]; };
function reparto(nombre, valores) {
  const v = valores.filter((x) => Number.isFinite(x));
  const r = { n: v.length, p10: percentil(v, 0.1), p25: percentil(v, 0.25), p50: percentil(v, 0.5), p75: percentil(v, 0.75), p90: percentil(v, 0.9) };
  console.log(`  ${nombre.padEnd(14)} n=${String(r.n).padStart(4)}  p10 ${r.p10.toFixed(0)}  p25 ${r.p25.toFixed(0)}  p50 ${r.p50.toFixed(0)}  p75 ${r.p75.toFixed(0)}  p90 ${r.p90.toFixed(0)}`);
  return r;
}
const nottingham = tonadasDeNottingham(); const bach = sopranosDeBach();
console.log(`Nottingham: ${nottingham.length} tonadas · Bach: ${bach.length} sopranos`);
const resultados = {};
for (const [etiqueta, melodias] of [['nottingham', nottingham], ['bach', bach], ['ambos', nottingham.concat(bach)]]) {
  console.log(`\n${etiqueta}`); const medidas = melodias.map((m) => medir(m.alturas));
  resultados[etiqueta] = { paso: reparto('paso %', medidas.map((m) => m.paso)), repetidas: reparto('repetidas %', medidas.map((m) => m.repetidas)), compensacion: reparto('compensación %', medidas.map((m) => m.compensacion)) };
}
// ---- Roce sin resolver contra el acorde ESCRITO (Nottingham) ---------------------------------------
const UMBRAL_DE_ROCE = 0.15;   // el de ROCE-SIN-RESOLVER en el lector `expresion`
function acordeEscrito(simbolo) {
  const m = String(simbolo).match(/^([A-G])([#b]?)(m(?!aj))?(dim)?(maj7|7)?/); if (!m) return null;
  const raiz = (ALTURA[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  const notas = new Set([raiz, (raiz + (m[3] || m[4] ? 3 : 4)) % 12, (raiz + (m[4] ? 6 : 7)) % 12]);
  if (m[5] === '7') notas.add((raiz + 10) % 12); if (m[5] === 'maj7') notas.add((raiz + 11) % 12);
  return notas;
}
function rocesDeNottingham() {
  const carpeta = path.join(RAIZ, 'data-raw/nottingham'); const proporciones = [];
  for (const archivo of fs.readdirSync(carpeta).filter((a) => a.endsWith('.abc'))) {
    for (const bloque of fs.readFileSync(path.join(carpeta, archivo), 'utf8').split(/\n(?=X:)/)) {
      const clave = (bloque.match(/^K:(.*)$/m) || [])[1]; if (!clave) continue;
      const metro = bloque.match(/^M:\s*(\d+)\/(\d+)/m) || []; const unidad = 1 / Number((bloque.match(/^L:\s*1\/(\d+)/m) || [])[1] || 8);
      const numerador = Number(metro[1] || 4); const denominador = Number(metro[2] || 4);
      const parte = (denominador === 8 && numerador % 3 === 0) ? 3 / 8 : 1 / denominador;   // compuesto: negra con puntillo
      const alteraciones = alteracionesDeClave(clave); const porArmadura = {};
      if (alteraciones > 0) SOSTENIDOS.slice(0, alteraciones).forEach((n) => { porArmadura[n] = 1; });
      if (alteraciones < 0) BEMOLES.slice(0, -alteraciones).forEach((n) => { porArmadura[n] = -1; });
      const cuerpo = bloque.split('\n').filter((l) => !/^[A-Za-z]:|^%/.test(l)).join(' ').replace(/![^!]*!/g, '').replace(/\{[^}]*\}/g, '').replace(/\(3/g, '');
      const re = /"([^"]*)"|(\^\^|__|\^|_|=)?([A-Ga-gz])([,']*)(\d*)(\/+)?(\d*)|(\|)/g; let m;
      let tiempo = 0; let inicioDelCompas = 0; let acorde = null; const delCompas = {}; const notas = [];
      while ((m = re.exec(cuerpo))) {
        if (m[1] !== undefined) { acorde = acordeEscrito(m[1]) || acorde; continue; }
        if (m[8]) { for (const k of Object.keys(delCompas)) delete delCompas[k]; inicioDelCompas = tiempo; continue; }
        let duracion = m[5] ? Number(m[5]) : 1; if (m[6]) duracion /= (m[7] ? Number(m[7]) : 2 ** m[6].length);
        if (m[3] === 'z') { tiempo += duracion * unidad; continue; }
        const letra = m[3].toUpperCase(); let octava = m[3] === letra ? 5 : 6; for (const c of m[4]) octava += c === ',' ? -1 : 1;
        let alteracion; if (m[2]) { alteracion = { '^^': 2, __: -2, '^': 1, _: -1, '=': 0 }[m[2]]; delCompas[letra] = alteracion; } else alteracion = delCompas[letra] ?? porArmadura[letra] ?? 0;
        const posicion = (tiempo - inicioDelCompas) / parte;
        if (acorde) notas.push({ altura: 12 * octava + ALTURA[letra] + alteracion, fuerte: Math.abs(posicion - Math.round(posicion)) < 1e-6, acorde });
        tiempo += duracion * unidad;
      }
      let enLaParte = 0; let sinResolver = 0;
      notas.forEach((nota, indice) => {
        if (!nota.fuerte) return; enLaParte += 1;
        if (nota.acorde.has(((nota.altura % 12) + 12) % 12)) return;
        const siguiente = notas[indice + 1];
        const resuelve = siguiente && Math.abs(siguiente.altura - nota.altura) <= 2 && siguiente.altura !== nota.altura && siguiente.acorde.has(((siguiente.altura % 12) + 12) % 12);
        if (!resuelve) sinResolver += 1;
      });
      if (enLaParte >= 40) proporciones.push(sinResolver / enLaParte);
    }
  }
  return proporciones;
}
const roces = rocesDeNottingham();
const tonadasConRoce = roces.filter((p) => p > UMBRAL_DE_ROCE).length / roces.length;
console.log(`\nroce sin resolver (Nottingham, acorde escrito, ${roces.length} tonadas):`);
reparto('sin resolver %', roces.map((p) => 100 * p));
console.log(`  tonadas por encima del ${100 * UMBRAL_DE_ROCE} %: ${(100 * tonadasConRoce).toFixed(0)} %`);

// ---- Con qué acorde acaban las secciones (Chordonomicon) ------------------------------------------------
const GRADOS_MAYORES = [0, 2, 4, 5, 7, 9, 11];
function acordeDeChordonomicon(simbolo) {
  const m = String(simbolo).match(/^([A-G])(s|b)?(min|m(?!aj))?/); if (!m) return null;
  return { raiz: (ALTURA[m[1]] + (m[2] === 's' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, menor: Boolean(m[3]) };
}
// Tónica por ajuste diatónico (raíz en la escala, calidad de I-IV-V mayores y ii-iii-vi menores); la relativa
// menor si la canción empieza y acaba en el vi menor.
function tonicaDeLaCancion(acordes) {
  let mejor = 0; let mejorAjuste = -Infinity;
  for (let tonica = 0; tonica < 12; tonica += 1) {
    const escala = new Set(GRADOS_MAYORES.map((grado) => (tonica + grado) % 12)); let ajuste = 0;
    for (const a of acordes) {
      if (!escala.has(a.raiz)) { ajuste -= 1; continue; }
      ajuste += ([2, 4, 9].includes((a.raiz - tonica + 12) % 12) === a.menor) ? 1 : 0.3;
    }
    if (ajuste > mejorAjuste) { mejorAjuste = ajuste; mejor = tonica; }
  }
  const relativa = (mejor + 9) % 12; const primero = acordes[0]; const ultimo = acordes[acordes.length - 1];
  return (primero.menor && primero.raiz === relativa && ultimo.raiz === relativa) ? relativa : mejor;
}
async function cadenciasDeChordonomicon() {
  const readline = require('readline');
  const porGenero = {}; let primera = true;
  const lineas = readline.createInterface({ input: fs.createReadStream(path.join(RAIZ, 'data-raw/chordonomicon/chordonomicon_v2.csv')) });
  for await (const linea of lineas) {
    if (primera) { primera = false; continue; }
    const campos = linea.split(','); const genero = campos[campos.length - 3] || '';
    if (!genero) continue;
    const secciones = String(campos[1] || '').split(/<[^>]+>/).map((s) => s.trim().split(/\s+/).map(acordeDeChordonomicon).filter(Boolean)).filter((s) => s.length >= 2);
    if (secciones.length < 3) continue;
    const tonica = tonicaDeLaCancion(secciones.flat()); let enI = 0; let enV = 0;
    for (const s of secciones) { const grado = (s[s.length - 1].raiz - tonica + 12) % 12; if (grado === 0) enI += 1; else if (grado === 7) enV += 1; }
    const filas = porGenero[genero] || (porGenero[genero] = []);
    if (filas.length < 20000) filas.push({ cierre: enI / secciones.length, conRumbo: (enI + enV) / secciones.length });
  }
  const resumen = {};
  for (const [genero, filas] of Object.entries(porGenero)) {
    if (filas.length < 1000) continue;
    resumen[genero] = { n: filas.length, sinCadencia: filas.filter((f) => f.cierre < 0.25 || f.conRumbo < 0.5).length / filas.length };
  }
  return resumen;
}

// ---- GuitarSet (rigidez) ---------------------------------------------------------------------
function rigidecesDeGuitarSet() {
  const fraseo = require(path.join(RAIZ, 'scripts/eval/lectores/fraseo.js'));
  const carpeta = path.join(RAIZ, 'data-raw/guitarset');
  if (!fs.existsSync(carpeta)) return null;
  const PASOS_POR_COMPAS = 16;
  const porTipo = { comp: [], solo: [] };
  for (const nombre of fs.readdirSync(carpeta).filter((n) => n.endsWith('.jams'))) {
    const jams = JSON.parse(fs.readFileSync(path.join(carpeta, nombre), 'utf8'));
    const tiempos = (jams.annotations.find((a) => a.namespace === 'beat_position') || { data: [] }).data;
    if (tiempos.length < 2 || tiempos.some((t) => t.value.num_beats !== 4)) continue;
    const pulsos = tiempos.map((t) => ({ tiempo: t.time, paso: (t.value.measure - 1) * PASOS_POR_COMPAS + (t.value.position - 1) * 4 }));
    const duracionDelPulso = (pulsos[pulsos.length - 1].tiempo - pulsos[0].tiempo) / (pulsos.length - 1);
    const notas = [];
    for (const anotacion of jams.annotations.filter((a) => a.namespace === 'note_midi')) for (const nota of anotacion.data) {
      let indice = 0; while (indice + 1 < pulsos.length && pulsos[indice + 1].tiempo <= nota.time) indice += 1;
      const paso = pulsos[indice].paso + Math.round((nota.time - pulsos[indice].tiempo) / duracionDelPulso * 4);
      if (paso >= 0) notas.push({ paso, altura: Math.round(nota.value), duracion: Math.max(1, Math.round(nota.duration / duracionDelPulso * 4)), velocity: 100 });
    }
    if (notas.length < 64) continue;   // el mismo mínimo que el lector
    porTipo[/_comp\./.test(nombre) ? 'comp' : 'solo'].push(fraseo.rigidezSinVelocity(fraseo.rigidezDe(notas)));
  }
  return porTipo;
}

(async () => {
  const cadencias = process.argv.includes('--chordonomicon') ? await cadenciasDeChordonomicon() : null;
  if (cadencias) {
    console.log('\nsecciones sin cadencia (Chordonomicon, % de canciones que el lector `cadencia` acusaría):');
    for (const [genero, r] of Object.entries(cadencias).sort((a, b) => a[1].sinCadencia - b[1].sinCadencia)) console.log(`  ${genero.padEnd(14)} n=${String(r.n).padStart(6)}  ${(100 * r.sinCadencia).toFixed(0)} %`);
  }
  const rigideces = process.argv.includes('--guitarset') ? rigidecesDeGuitarSet() : null;
  if (rigideces) {
    console.log('\nrigidez SIN velocity (4 piezas, 0-80) en GuitarSet — la fórmula del lector fraseo:');
    for (const [tipo, valores] of Object.entries(rigideces)) {
      console.log(`  ${tipo === 'comp' ? 'acompañamiento' : 'solo          '} n=${valores.length}  p10 ${percentil(valores, 0.1)} · p50 ${percentil(valores, 0.5)} · p90 ${percentil(valores, 0.9)} · p95 ${percentil(valores, 0.95)} · máx ${Math.max(...valores)}`);
    }
  }
  if (!process.argv.includes('--escribir')) return;
  const ruta = path.join(RAIZ, 'docs/referencias-sonido/franjas.json'); const franjas = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const r = resultados.ambos; const hoy = new Date().toISOString().slice(0, 10);
  const pon = (clave, rep) => { const f = franjas.indicadores[clave]; f.franja10 = [Math.round(rep.p25), Math.round(rep.p75)]; f.estado = 'corpus'; f.corpus = `Nottingham (${nottingham.length}) + JSB soprano (${bach.length}), p25-p75, ${hoy}: p10 ${rep.p10.toFixed(0)} · p50 ${rep.p50.toFixed(0)} · p90 ${rep.p90.toFixed(0)}`; };
  pon('melodia.paso', r.paso); pon('melodia.compensacion', r.compensacion);
  const roce = franjas.indicadores['melodia.roce-sin-resolver'];
  roce.franja10 = [0, Math.round(100 * tonadasConRoce) / 100]; roce.estado = 'corpus';
  roce.corpus = `Nottingham con su acorde escrito (${roces.length} tonadas), ${hoy}: el ${(100 * tonadasConRoce).toFixed(0)} % pasa del ${100 * UMBRAL_DE_ROCE} % de notas en la parte sin resolver`;
  if (cadencias) {
    const masCadencial = Object.entries(cadencias).sort((a, b) => a[1].sinCadencia - b[1].sinCadencia)[0];
    const cadencia = franjas.indicadores['armonia.sin-cadencia'];
    cadencia.franja10 = [0, Math.round(100 * masCadencial[1].sinCadencia) / 100]; cadencia.estado = 'corpus';
    cadencia.corpus = `Chordonomicon (${Object.values(cadencias).reduce((suma, c) => suma + c.n, 0)} canciones), ${hoy}: el género más cadencial (${masCadencial[0]}) tiene un ${(100 * masCadencial[1].sinCadencia).toFixed(0)} % de canciones que el lector acusaría; pop/rock ~65 %, soul/rap/metal 72-78 %. Mide por SECCIÓN (el lector, por frase de 8: más estricto)`;
  }
  if (rigideces) {
    const masRigida = Math.max(...rigideces.comp);
    const rigido = franjas.indicadores['ritmo.rigido'];
    rigido.estado = 'corpus';
    rigido.corpus = `GuitarSet (${rigideces.comp.length} acompañamientos + ${rigideces.solo.length} solos), ${hoy}: rigidez sin velocity p50 ${percentil(rigideces.comp, 0.5)} · p95 ${percentil(rigideces.comp, 0.95)} · máx ${masRigida} en acompañamiento (solos p95 ${percentil(rigideces.solo, 0.95)}). RIGIDO = más que la más rígida (≥ ${masRigida + 1}): ninguna interpretación del corpus lo es, así que la franja admite un 5 % de canciones`;
    rigido.porque = 'pistas con altura más rígidas que todas las guitarras de acompañamiento de GuitarSet (el umbral RIGIDEZ_ALARMA del lector fraseo sale de aquí)';
  }
  fs.writeFileSync(ruta, JSON.stringify(franjas, null, 2) + '\n');
  console.log(`\n→ franjas.json: melodia.paso, melodia.compensacion y melodia.roce-sin-resolver${cadencias ? ' y armonia.sin-cadencia' : ''}${rigideces ? ' y ritmo.rigido' : ''} ahora son de corpus`);
})();
