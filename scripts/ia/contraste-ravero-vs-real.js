#!/usr/bin/env node
/**
 * IA · CONTRASTE RAVERO ↔ REAL — ¿en qué compone Ravero distinto de la música real del género?
 * ============================================================================
 * Plan IA (docs/PLAN-IA-2026-11-09.md, «mejorar los motores con datos»). El arnés da la partitura
 * que Ravero DECIDE (sin audio, con caché por huella del código) y aquí se le miden los mismos
 * rasgos que a dos corpus REALES que el repo ya tiene ingeridos:
 *   · ARMONÍA: Chordonomicon (Apache-2.0, ~680 k canciones con género) en assets/training/chord-corpus.json
 *     → reparto de GRADOS de la raíz del acorde (12 clases respecto a la tónica) y matriz de TRANSICIONES
 *     entre acordes consecutivos. La calidad (mayor/menor) no está en la grabación: se comparan raíces.
 *     ⚠ (2026-12-18) Lee `armonia.raizAcorde`, que es la TÓNICA + el desplazamiento de banda: fuera de banda es la tónica
 *     en todos los compases y el reparto de grados sale todo en I. La raíz que sonó es `armonia.raizQueSuena` (arnés v43).
 *     No se ha cambiado aquí: al pasar a ella cambian sus cifras y hay que releer las conclusiones del plan IA.
 *   · BATERÍA: Groove MIDI (CC BY 4.0, bateristas reales) en assets/training/ingested/groove-drums.json
 *     → densidad de bombo/caja/charles, backbeat (caja en 2 y 4), síncopa (golpes fuera de corchea) y
 *     cuántos patrones distintos por canción.
 * La vara es la divergencia de Jensen-Shannon entre repartos (0 = iguales, 1 = disjuntos) y, por género,
 * los grados y transiciones donde más se separan. NO dice qué está bien: dice dónde Ravero se sale del
 * rango real, y eso apunta a la tabla o función que lo decide. Lo que vale es el oído.
 * Los corpus de assets/training mezclan semillas escritas a mano con lo ingerido: aquí solo cuentan los
 * géneros con ≥ MINIMO_REAL progresiones, que son los que vinieron de Chordonomicon.
 *
 * Uso: node scripts/ia/contraste-ravero-vs-real.js [--generos=rock,metal] [--canciones=3] [--compases=64]
 * Salida: tabla en consola + reportes/ia/contraste-<fecha>.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const arnes = require('../lib/arnes-cancion');

const RAIZ = path.resolve(__dirname, '..', '..');
const MINIMO_REAL = 300;
const GRADOS = ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII'];
const ROMANO_A_SEMITONOS = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}

// «bVII», «ii», «V7», «iv_dim», «#iv» → semitonos desde la tónica (0-11), o null si no se entiende.
function gradoDeRomano(texto) {
  const limpio = String(texto).replace(/[^#bA-Za-z]/g, '');
  const partes = /^([#b]?)([ivIV]+)/.exec(limpio);
  if (!partes) return null;
  const base = ROMANO_A_SEMITONOS[partes[2].toLowerCase()];
  if (base === undefined) return null;
  return (base + (partes[1] === 'b' ? -1 : partes[1] === '#' ? 1 : 0) + 12) % 12;
}

function repartoVacio(tamano) { return Array.from({ length: tamano }, () => 0); }
function normalizar(cuentas) { const total = cuentas.reduce((a, b) => a + b, 0) || 1; return cuentas.map((c) => c / total); }
function jensenShannon(p, q) {
  const m = p.map((valor, indice) => (valor + q[indice]) / 2);
  const kl = (a, b) => a.reduce((suma, valor, indice) => (valor > 0 ? suma + valor * Math.log2(valor / b[indice]) : suma), 0);
  return (kl(p, m) + kl(q, m)) / 2;
}

// ---------------------------------------------------------------- rasgos armónicos
function rasgosArmonicos(secuenciasDeGrados) {
  const grados = repartoVacio(12);
  const transiciones = repartoVacio(144);
  let cambios = 0, pares = 0;
  for (const secuencia of secuenciasDeGrados) {
    for (let indice = 0; indice < secuencia.length; indice += 1) {
      const grado = secuencia[indice];
      if (grado === null || grado === undefined) continue;
      grados[grado] += 1;
      const anterior = secuencia[indice - 1];
      if (indice > 0 && anterior !== null && anterior !== undefined) {
        transiciones[anterior * 12 + grado] += 1;
        pares += 1;
        if (anterior !== grado) cambios += 1;
      }
    }
  }
  return { grados: normalizar(grados), transiciones: normalizar(transiciones), tasaDeCambio: pares ? cambios / pares : 0, acordes: grados.reduce((a, b) => a + b, 0) };
}

function armoniaRealDelGenero(corpus, genero) {
  const progresiones = corpus.genres && corpus.genres[genero];
  if (!Array.isArray(progresiones) || progresiones.length < MINIMO_REAL) return null;
  return rasgosArmonicos(progresiones.map((progresion) => progresion.map(gradoDeRomano)));
}

// La tónica de la grabación: lo que declare el arnés si lo declara; si no, la primera clase de la escala
// del compás (en las grabaciones vistas, `clases` empieza por la tónica: asia → [3,4,8,9,2] con raíz 3).
function tonicaDeLaGrabacion(grabacion) {
  const candidatos = [grabacion.tonica, grabacion.tonalidad && grabacion.tonalidad.tonica, grabacion.temaDeLaCancion && grabacion.temaDeLaCancion.tonica];
  for (const candidato of candidatos) if (Number.isFinite(Number(candidato))) return ((Number(candidato) % 12) + 12) % 12;
  const compas = (grabacion.porCompas || []).find((c) => c && c.armonia && Array.isArray(c.armonia.clases) && c.armonia.clases.length);
  return compas ? compas.armonia.clases[0] : null;
}

function gradosDeLaGrabacion(grabacion) {
  const tonica = tonicaDeLaGrabacion(grabacion);
  if (tonica === null) return [];
  return (grabacion.porCompas || []).map((compas) => {
    const raiz = compas && compas.armonia && compas.armonia.raizAcorde;
    return Number.isFinite(Number(raiz)) ? (((Number(raiz) - tonica) % 12) + 12) % 12 : null;
  });
}

// ---------------------------------------------------------------- rasgos de batería
function rasgosDeBateria(patrones) {
  // patrones: lista de { kick: [16 bits], snare: [...], hihat: [...] }
  const suma = { densidadKick: 0, densidadSnare: 0, densidadHihat: 0, backbeat: 0, sincopaKick: 0, sincopaSnare: 0 };
  const distintos = new Set();
  let cuenta = 0;
  for (const patron of patrones) {
    const kick = patron.kick || [], snare = patron.snare || [], hihat = patron.hihat || [];
    if (kick.length !== 16 && snare.length !== 16) continue;
    cuenta += 1;
    const golpes = (fila) => fila.reduce((a, b) => a + (b ? 1 : 0), 0);
    const fueraDeCorchea = (fila) => fila.reduce((a, b, indice) => a + ((b && indice % 2 === 1) ? 1 : 0), 0);
    suma.densidadKick += golpes(kick) / 16;
    suma.densidadSnare += golpes(snare) / 16;
    suma.densidadHihat += golpes(hihat) / 16;
    suma.backbeat += ((snare[4] ? 1 : 0) + (snare[12] ? 1 : 0)) / 2;
    suma.sincopaKick += golpes(kick) ? fueraDeCorchea(kick) / golpes(kick) : 0;
    suma.sincopaSnare += golpes(snare) ? fueraDeCorchea(snare) / golpes(snare) : 0;
    distintos.add(kick.join('') + '|' + snare.join(''));
  }
  const medias = {};
  for (const clave of Object.keys(suma)) medias[clave] = cuenta ? suma[clave] / cuenta : null;
  medias.patronesDistintos = cuenta ? distintos.size / cuenta : null;
  medias.compases = cuenta;
  return medias;
}

function bateriaRealDelGenero(groove, genero) {
  const pistas = groove.genres && groove.genres[genero];
  if (!pistas || !Array.isArray(pistas.kick)) return null;
  const largo = Math.min(pistas.kick.length, (pistas.snare || []).length, (pistas.hihat || []).length);
  return rasgosDeBateria(Array.from({ length: largo }, (_, indice) => ({ kick: pistas.kick[indice], snare: pistas.snare[indice], hihat: pistas.hihat[indice] })));
}

function bateriaDeLaGrabacion(grabacion) {
  const aBits = (rejilla) => String(rejilla || '').padEnd(16, '.').slice(0, 16).split('').map((c) => (c === 'X' || c === 'x' ? 1 : 0));
  return (grabacion.porCompas || []).filter((c) => c && c.rejillaBateria).map((c) => ({ kick: aBits(c.rejillaBateria.kick), snare: aBits(c.rejillaBateria.snare), hihat: aBits(c.rejillaBateria.hihat) }));
}

module.exports = { gradoDeRomano, rasgosArmonicos, gradosDeLaGrabacion, tonicaDeLaGrabacion, rasgosDeBateria, bateriaDeLaGrabacion, jensenShannon, GRADOS };

// ---------------------------------------------------------------- recorrido
if (require.main === module) (async () => {
  const corpusAcordes = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assets/training/chord-corpus.json'), 'utf8'));
  const groove = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assets/training/ingested/groove-drums.json'), 'utf8'));
  const conArmoniaReal = Object.keys(corpusAcordes.genres).filter((g) => corpusAcordes.genres[g].length >= MINIMO_REAL);
  const conBateriaReal = Object.keys(groove.genres || {});
  const pedidos = valorDeArgumento('generos', '') ? valorDeArgumento('generos', '').split(',') : [...new Set([...conArmoniaReal, ...conBateriaReal])].sort();
  const canciones = Number(valorDeArgumento('canciones', '3'));
  const compases = Number(valorDeArgumento('compases', '64'));
  console.log(`géneros con armonía real (≥${MINIMO_REAL}): ${conArmoniaReal.join(', ')}\ngéneros con batería real: ${conBateriaReal.join(', ')}\n`);

  const sesion = await arnes.abrir();
  const informe = { fecha: new Date().toISOString(), canciones, compases, generos: {} };
  try {
    for (const genero of pedidos) {
      const grabaciones = [];
      for (let numero = 1; numero <= canciones; numero += 1) {
        try { grabaciones.push(await sesion.grabar({ genero, numeroCancion: numero, compases })); } catch (error) { console.log(`  ✗ ${genero} canción ${numero}: ${error.message}`); }
      }
      if (!grabaciones.length) continue;
      const fila = { caras: grabaciones.map((g) => g.cara) };
      const real = armoniaRealDelGenero(corpusAcordes, genero);
      if (real) {
        const ravero = rasgosArmonicos(grabaciones.map(gradosDeLaGrabacion));
        const divergenciaGrados = jensenShannon(ravero.grados, real.grados);
        const divergenciaTransiciones = jensenShannon(ravero.transiciones, real.transiciones);
        const diferencias = GRADOS.map((nombre, indice) => ({ grado: nombre, ravero: ravero.grados[indice], real: real.grados[indice], delta: ravero.grados[indice] - real.grados[indice] }))
          .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 4);
        const transicionesQueFaltan = real.transiciones.map((valor, indice) => ({ de: GRADOS[Math.floor(indice / 12)], a: GRADOS[indice % 12], real: valor, ravero: ravero.transiciones[indice] }))
          .filter((t) => t.de !== t.a).sort((a, b) => (b.real - b.ravero) - (a.real - a.ravero)).slice(0, 3);
        fila.armonia = { divergenciaGrados, divergenciaTransiciones, tasaDeCambioRavero: ravero.tasaDeCambio, tasaDeCambioReal: real.tasaDeCambio, progresionesReales: corpusAcordes.genres[genero].length, diferencias, transicionesQueFaltan };
        console.log(`${genero.padEnd(12)} ARMONÍA  JS grados ${divergenciaGrados.toFixed(3)} · JS transiciones ${divergenciaTransiciones.toFixed(3)} · cambia de acorde ${(ravero.tasaDeCambio * 100).toFixed(0)} % (real ${(real.tasaDeCambio * 100).toFixed(0)} %)`);
        console.log(`             grados que más se separan: ${diferencias.map((d) => `${d.grado} ${(d.ravero * 100).toFixed(0)}/${(d.real * 100).toFixed(0)} %`).join(' · ')}`);
        console.log(`             transiciones reales que Ravero casi no hace: ${transicionesQueFaltan.map((t) => `${t.de}→${t.a} ${(t.real * 100).toFixed(1)}/${(t.ravero * 100).toFixed(1)} %`).join(' · ')}`);
      }
      const bateriaReal = bateriaRealDelGenero(groove, genero);
      if (bateriaReal) {
        const bateriaRavero = rasgosDeBateria(grabaciones.flatMap(bateriaDeLaGrabacion));
        fila.bateria = { ravero: bateriaRavero, real: bateriaReal };
        const pinta = (clave) => `${clave} ${(bateriaRavero[clave] * 100).toFixed(0)}/${(bateriaReal[clave] * 100).toFixed(0)} %`;
        console.log(`${genero.padEnd(12)} BATERÍA  ${['densidadKick', 'densidadSnare', 'densidadHihat', 'backbeat', 'sincopaKick', 'patronesDistintos'].map(pinta).join(' · ')}  (Ravero/real)`);
      }
      informe.generos[genero] = fila;
    }
  } finally {
    await sesion.cerrar();
  }
  const destino = path.join(RAIZ, 'reportes', 'ia');
  fs.mkdirSync(destino, { recursive: true });
  const archivo = path.join(destino, `contraste-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(archivo, JSON.stringify(informe, null, 1));
  console.log(`\ninforme: ${path.relative(RAIZ, archivo)}`);
})();
