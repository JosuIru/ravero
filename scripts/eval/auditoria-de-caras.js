#!/usr/bin/env node
/**
 * AUDITORÍA DE CARAS — ¿cada cara varía entre sus canciones y se distingue de sus hermanas? MEDIDO. (2026-10-29)
 * ================================================================================================
 * El usuario: «tendríamos que auditar todas las caras… buscamos la variación y la originalidad dentro de las caras
 * también; no quiero que todas suenen con los mismos timbres» y «tienes que medirlo, no se puede comprobar viendo
 * el código». Hay 514 caras en 72 géneros. Leer lo que DECLARA cada receta no vale: hoy mismo el código decía
 * «charles por receta» y sonaba un dado por compás, «deriva por fase» y no sonaba nunca, «bombo en la tónica» y
 * sonaba un semitono fuera. Esto mide lo que el motor RESUELVE y TOCA tras todos sus gobernadores.
 *
 * Por cara, N canciones (por defecto 3) con la cara FIJADA (forceSongRecipe) y números de canción distintos, con el
 * arnés. De cada canción: timbre resuelto por pista (banco/preset), dibujo de batería por pieza, dibujo de ataques del
 * bajo, clases de altura y ritmo de la voz principal, tempo y pistas activas. Distancia entre dos canciones (0-1) por
 * dimensión y total. Por cara:
 *   variedad interna   media de distancias entre sus N canciones (¿suena distinta cada vez?);
 *   vecina             la cara hermana más cercana y su distancia media (¿se distingue de las demás?).
 * Marcas:
 *   GEMELA    la vecina está más cerca que las propias canciones entre sí (no se distingue mejor que por azar);
 *   RIGIDA    variedad interna total por debajo del umbral, o timbres idénticos en las N canciones;
 *   ROTA      alguna pista con notas y timbre sin resolver;
 *   MISMA-FRASE  las canciones comparten más de la mitad de sus frases de bajo (notas por paso sobre la tónica) y de
 *             sus giros (cuatro intervalos seguidos de la voz principal): suenan a la misma canción (10-30).
 * Lo que NO mide: el audio (eso es la capa B, en directo, solo para lo marcado).
 *
 * Uso:
 *   node scripts/eval/auditoria-de-caras.js --genres=house,techno --canciones=3 --compases=64
 *   node scripts/eval/auditoria-de-caras.js --control     # misma canción ×3 → variedad 0; géneros distintos → lejos
 * Salida: reportes/eval/auditoria-de-caras.json y resumen por consola.
 * Síntomas: «todas las caras suenan igual», «suenan todas a la misma canción», «el bajo toca siempre la misma frase», «la cara siempre con los mismos timbres», «caras gemelas», auditar caras.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { abrir, RAIZ } = require('../lib/arnes-cancion');

const argumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = String(argumento('genres', 'house,techno,trance,deephouse,techhouse,minimal,acid,psytrance,goa')).split(',').filter(Boolean);
const CANCIONES = Math.max(2, Number(argumento('canciones', 3)));
const COMPASES = Math.max(32, Number(argumento('compases', 64)));
const CONTROL = process.argv.includes('--control');
const UMBRAL_RIGIDA = Number(argumento('umbral-rigida', 0.2));

const ES_BATERIA = /^(kick|snare|hihat|clap)$/;
const ES_BAJO = /bass|sub|808|reese/i;
const NO_MELODICA = /bass|sub|808|reese|pad|drone|texture|perc|drum|kick|snare|hihat|clap|ride|crash|tom/i;
const ES_CANTORA = /^(lead|guitar_lead|vocal|voice|melody|solo)$/i;
const ES_ACOMPANAMIENTO = /chord|keys|organ|stab|arp|rhythm|strings|comp/i;

const modaDe = (lista) => {
  const cuenta = new Map();
  for (const valor of lista) cuenta.set(valor, (cuenta.get(valor) || 0) + 1);
  let mejor = null; let veces = 0;
  for (const [valor, n] of cuenta) if (n > veces) { mejor = valor; veces = n; }
  return mejor;
};

// La huella de UNA canción: solo lo que el motor resolvió y tocó.
function huellaDe(grabacion) {
  const filas = grabacion.porCompas.filter((fila) => !/intro|outro/.test(String(fila.fase || '')));
  const timbres = {};
  const rotas = [];
  const notasPorPista = {};
  for (const fila of filas) {
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      if (!datos.notas) continue;
      notasPorPista[pista] = (notasPorPista[pista] || 0) + datos.notas;
      const destino = datos.resuelto && datos.resuelto.destino;
      (timbres[pista] = timbres[pista] || []).push(destino || '(sin resolver)');
    }
  }
  for (const pista of Object.keys(timbres)) {
    timbres[pista] = modaDe(timbres[pista]);
    if (timbres[pista] === '(sin resolver)') rotas.push(pista);
  }
  const bateria = {};
  for (const pieza of ['kick', 'snare', 'hihat', 'clap']) {
    const dibujos = filas.map((fila) => (fila.rejillaBateria || {})[pieza]).filter(Boolean);
    if (dibujos.length) bateria[pieza] = modaDe(dibujos);
  }
  // LOS COMPASES DE BATERÍA, NO SOLO EL MÁS FRECUENTE (10-30): el dibujo más frecuente es el estilo (el bombo a negras
  // del house) y es igual en todas las canciones; lo que las distingue es el resto —qué variaciones, qué recogidas—.
  // Conjunto de compases enteros (las cuatro piezas juntas) por canción, como las frases del bajo.
  const compasesDeBateria = new Set(filas.map((fila) => ['kick', 'snare', 'hihat', 'clap'].map((pieza) => (fila.rejillaBateria || {})[pieza] || '-').join('|')));
  const ataquesDe = (pistaQueCumple) => {
    const dibujos = [];
    for (const fila of filas) {
      for (const [pista, notas] of Object.entries(fila.notas || {})) {
        if (!pistaQueCumple(pista) || !notas.length) continue;
        const dibujo = Array(16).fill('.');
        for (const [paso] of notas) dibujo[((Math.round(paso) % 16) + 16) % 16] = 'X';
        dibujos.push(dibujo.join(''));
      }
    }
    return dibujos.length ? modaDe(dibujos) : null;
  };
  const bajo = ataquesDe((pista) => ES_BAJO.test(pista));
  // LA VOZ QUE CANTA, NO LA QUE MÁS NOTAS TIENE (2026-10-30): con «la pista con más notas» la principal salía `chords`
  // en balkan, balkanbeats y asiandub —el comping repite ritmo y modo en todas las canciones— y la vara daba melodía
  // 0,00 a caras cuyo lead tocaba temas distintos en cada canción (sonda: kopanica y meditación, 3 canciones). Primero
  // el lead/voz; solo sin él, la pista con más notas que no sea acompañamiento.
  const melodicas = Object.entries(notasPorPista).filter(([pista]) => !NO_MELODICA.test(pista) && !ES_BATERIA.test(pista)).sort((a, b) => b[1] - a[1]);
  const cantoras = melodicas.filter(([pista]) => ES_CANTORA.test(pista));
  const sinAcompanamiento = melodicas.filter(([pista]) => !ES_ACOMPANAMIENTO.test(pista));
  const principal = (cantoras[0] || sinAcompanamiento[0] || melodicas[0] || [null])[0];
  const clases = Array(12).fill(0);
  if (principal) {
    for (const fila of filas) {
      const tonica = Number((fila.armonia || {}).clases && fila.armonia.clases[0]);
      for (const [, altura] of (fila.notas || {})[principal] || []) {
        const relativa = (((Math.round(altura) - (Number.isFinite(tonica) ? tonica : 0)) % 12) + 12) % 12;
        clases[relativa] += 1;
      }
    }
  }
  // LA FRASE, NO SOLO EL RITMO (2026-10-30, el usuario: «que no suenen todas a la misma canción: frases de bajos,
  // melodías…»). `bajo` compara el dibujo de ataques más frecuente, y en muchos idiomas ese dibujo ES el estilo (el
  // contratiempo de house, el 2-step del dnb): igual en todas las canciones sin que suenen a la misma. Lo que hace que
  // dos canciones sean la misma es la FRASE: qué notas toca el bajo en qué paso, sobre la tónica (así una canción en
  // otra tonalidad con la misma línea cuenta como la misma), y los giros de la voz principal (intervalos y duraciones
  // seguidos, de cuatro en cuatro). Conjuntos por canción; la distancia es su Jaccard.
  const tonicaDe = (fila) => { const tonica = Number((fila.armonia || {}).clases && fila.armonia.clases[0]); return Number.isFinite(tonica) ? tonica : 0; };
  const sobreLaTonica = (altura, fila) => (((Math.round(altura) - tonicaDe(fila)) % 12) + 12) % 12;
  const frasesDelBajo = new Set();
  for (const fila of filas) {
    for (const [pista, notas] of Object.entries(fila.notas || {})) {
      if (!ES_BAJO.test(pista) || !notas.length) continue;
      frasesDelBajo.add(notas.map(([paso, altura]) => `${((Math.round(paso) % 16) + 16) % 16}:${sobreLaTonica(altura, fila)}`).sort().join(' '));
    }
  }
  const giros = new Set();
  if (principal) {
    const linea = [];
    filas.forEach((fila, compas) => { for (const [paso, altura] of (fila.notas || {})[principal] || []) linea.push({ momento: compas * 16 + paso, altura }); });
    linea.sort((a, b) => a.momento - b.momento);
    const pasos = [];
    for (let i = 1; i < linea.length; i += 1) pasos.push(`${Math.round(linea[i].altura - linea[i - 1].altura)}/${Math.min(16, Math.round(linea[i].momento - linea[i - 1].momento))}`);
    for (let i = 0; i + 4 <= pasos.length; i += 1) giros.add(pasos.slice(i, i + 4).join(' '));
  }
  const tempos = grabacion.porCompas.map((fila) => Number(fila.bpm)).filter(Boolean).sort((a, b) => a - b);
  return {
    frasesDelBajo: [...frasesDelBajo], giros: [...giros], compasesDeBateria: [...compasesDeBateria],
    cara: grabacion.cara,
    tempo: tempos.length ? tempos[Math.floor(tempos.length / 2)] : 0,
    escala: modaDe(filas.map((fila) => (fila.armonia || {}).escala).filter(Boolean)),
    timbres, rotas, bateria, bajo,
    principal, ritmoPrincipal: principal ? ataquesDe((pista) => pista === principal) : null, clases,
    activas: Object.keys(notasPorPista).sort(),
  };
}

const jaccard = (a, b) => {
  const unoS = new Set(a); const otroS = new Set(b);
  const union = new Set([...unoS, ...otroS]);
  if (!union.size) return 0;
  let comunes = 0; for (const valor of unoS) if (otroS.has(valor)) comunes += 1;
  return 1 - comunes / union.size;
};
const hamming = (a, b) => {
  if (!a && !b) return 0;
  if (!a || !b) return 1;
  let distintos = 0; for (let paso = 0; paso < 16; paso += 1) if (a[paso] !== b[paso]) distintos += 1;
  return distintos / 16;
};
const coseno = (a, b) => {
  let punto = 0; let normaA = 0; let normaB = 0;
  for (let i = 0; i < 12; i += 1) { punto += a[i] * b[i]; normaA += a[i] * a[i]; normaB += b[i] * b[i]; }
  return normaA && normaB ? punto / Math.sqrt(normaA * normaB) : (normaA === normaB ? 1 : 0);
};

function distancia(uno, otro) {
  const timbres = jaccard(Object.entries(uno.timbres).map((par) => par.join(':')), Object.entries(otro.timbres).map((par) => par.join(':')));
  const piezas = new Set([...Object.keys(uno.bateria), ...Object.keys(otro.bateria)]);
  const bateria = piezas.size ? [...piezas].reduce((suma, pieza) => suma + hamming(uno.bateria[pieza], otro.bateria[pieza]), 0) / piezas.size : 0;
  const bajo = hamming(uno.bajo, otro.bajo);
  const melodia = 0.5 * (1 - coseno(uno.clases, otro.clases)) + 0.5 * hamming(uno.ritmoPrincipal, otro.ritmoPrincipal);
  const tempo = Math.min(1, Math.abs(uno.tempo - otro.tempo) / 20);
  const pistas = jaccard(uno.activas, otro.activas);
  const dimensiones = { timbres, bateria, bajo, melodia, tempo, pistas };
  const total = Object.values(dimensiones).reduce((suma, valor) => suma + valor, 0) / 6;
  // Fuera del total a propósito: el total es la referencia de las auditorías del 10-29 y no se mueve.
  const fraseBajo = (uno.frasesDelBajo.length || otro.frasesDelBajo.length) ? jaccard(uno.frasesDelBajo, otro.frasesDelBajo) : 0;
  const motivo = (uno.giros.length || otro.giros.length) ? jaccard(uno.giros, otro.giros) : 0;
  const fraseBateria = (uno.compasesDeBateria.length || otro.compasesDeBateria.length) ? jaccard(uno.compasesDeBateria, otro.compasesDeBateria) : 0;
  return { ...dimensiones, total, fraseBajo, motivo, fraseBateria };
}
const mediaDe = (distancias) => {
  const claves = ['timbres', 'bateria', 'bajo', 'melodia', 'tempo', 'pistas', 'total', 'fraseBajo', 'motivo', 'fraseBateria'];
  const media = {};
  for (const clave of claves) media[clave] = distancias.length ? distancias.reduce((suma, d) => suma + d[clave], 0) / distancias.length : 0;
  return media;
};

// EL KIT TAMBIÉN ES TIMBRE (2026-10-29): la primera versión comparaba el DIBUJO de la batería pero no con qué kit suena,
// y las caras de acid —gemelas en la medida— tienen kits distintos (909, industrial, 808) por KIT_POR_RECETA. Se recoge
// state.drumSounds[pieza].preset al acabar la canción y entra en los timbres como `kit:pieza`.
async function grabarCara(arnes, genero, cara, numero) {
  const espia = `window.forceSongRecipe && window.forceSongRecipe(${JSON.stringify(cara)});`;
  const recoger = `JSON.stringify(Object.fromEntries(['kick', 'snare', 'hihat', 'clap'].map((pieza) => [pieza, ((window.state.drumSounds || {})[pieza] || {}).preset || null])))`;
  const grabacion = await arnes.grabar({ genero, numeroCancion: numero, compases: COMPASES, espia, recoger });
  const huella = huellaDe(grabacion);
  for (const [pieza, preset] of Object.entries(JSON.parse(grabacion.recogido || '{}'))) if (preset) huella.timbres[`kit:${pieza}`] = preset;
  return huella;
}

async function carasDe(arnes, genero) {
  const grabacion = await arnes.grabar({ genero, numeroCancion: 1, compases: 2, recoger: `JSON.stringify(window.recetasDelGenero ? window.recetasDelGenero(${JSON.stringify(genero)}) : [])` });
  return JSON.parse(grabacion.recogido || '[]');
}

(async () => {
  const arnes = await abrir({ cache: false });
  const informe = { fecha: new Date().toISOString(), canciones: CANCIONES, compases: COMPASES, generos: {} };
  try {
    if (CONTROL) {
      // Control negativo: la MISMA canción tres veces tiene que dar variedad 0. Positivo: dos géneros lejanos, lejos.
      const misma = [];
      for (let vez = 0; vez < 3; vez += 1) misma.push(await grabarCara(arnes, 'house', 'jackin', 1));
      const internas = [distancia(misma[0], misma[1]), distancia(misma[0], misma[2]), distancia(misma[1], misma[2])];
      const lejana = distancia(misma[0], await grabarCara(arnes, 'techno', 'peaktime', 1));
      const variedad = mediaDe(internas).total;
      const frases = mediaDe(internas);
      console.log(`CONTROL · misma canción ×3: variedad ${variedad.toFixed(3)}, frase de bajo ${frases.fraseBajo.toFixed(3)}, giros ${frases.motivo.toFixed(3)}, compases de batería ${frases.fraseBateria.toFixed(3)} (tienen que ser 0) · house:jackin ↔ techno:peaktime: ${lejana.total.toFixed(3)}, frase ${lejana.fraseBajo.toFixed(3)}, giros ${lejana.motivo.toFixed(3)} (tienen que ser altas)`);
      const distingue = variedad < 0.01 && frases.fraseBajo < 0.01 && frases.motivo < 0.01 && frases.fraseBateria < 0.01 && lejana.total > 0.3 && lejana.fraseBajo > 0.5 && lejana.motivo > 0.5;
      console.log(`  ${distingue ? '✓ la vara distingue' : '✗ la vara NO distingue: no leer sus marcas'}`);
      process.exit(distingue ? 0 : 1);
    }
    for (const genero of GENEROS) {
      const caras = await carasDe(arnes, genero);
      const huellas = {};
      for (const cara of caras) {
        huellas[cara] = [];
        for (let numero = 1; numero <= CANCIONES; numero += 1) huellas[cara].push(await grabarCara(arnes, genero, cara, numero));
      }
      const fichas = {};
      for (const cara of caras) {
        const propias = huellas[cara];
        const internas = [];
        for (let i = 0; i < propias.length; i += 1) for (let j = i + 1; j < propias.length; j += 1) internas.push(distancia(propias[i], propias[j]));
        const variedad = mediaDe(internas);
        let vecina = null;
        for (const otra of caras) {
          if (otra === cara) continue;
          const cruzadas = [];
          for (const una of propias) for (const otraHuella of huellas[otra]) cruzadas.push(distancia(una, otraHuella));
          const media = mediaDe(cruzadas);
          if (!vecina || media.total < vecina.distancia.total) vecina = { cara: otra, distancia: media };
        }
        const timbresIguales = variedad.timbres === 0;
        const rotas = [...new Set(propias.flatMap((huella) => huella.rotas))];
        const caraQueSono = modaDe(propias.map((huella) => huella.cara));
        const marcas = [];
        if (caraQueSono !== cara) marcas.push(`NO-SE-FIJO(${caraQueSono})`);
        if (vecina && vecina.distancia.total <= variedad.total) marcas.push(`GEMELA(${vecina.cara})`);
        if (variedad.total < UMBRAL_RIGIDA || timbresIguales) marcas.push(timbresIguales ? 'RIGIDA(timbres)' : 'RIGIDA');
        if (rotas.length) marcas.push(`ROTA(${rotas.join(',')})`);
        // MISMA-FRASE: las canciones de la cara comparten más de la mitad de sus frases de bajo Y de sus giros.
        if (variedad.fraseBajo < 0.5 && variedad.motivo < 0.5) marcas.push('MISMA-FRASE');
        fichas[cara] = { variedad, vecina, marcas, timbresPorCancion: propias.map((huella) => huella.timbres), tempos: propias.map((huella) => huella.tempo) };
        const v = variedad;
        console.log(`${genero.padEnd(10)} ${cara.padEnd(18)} variedad ${v.total.toFixed(2)} [timbre ${v.timbres.toFixed(2)} · batería ${v.bateria.toFixed(2)} · bajo ${v.bajo.toFixed(2)} · melodía ${v.melodia.toFixed(2)} · tempo ${v.tempo.toFixed(2)} · frase de bajo ${v.fraseBajo.toFixed(2)} · giros ${v.motivo.toFixed(2)} · compases de batería ${v.fraseBateria.toFixed(2)}]`
          + ` · vecina ${vecina ? `${vecina.cara} ${vecina.distancia.total.toFixed(2)}` : '—'} ${marcas.join(' ')}`);
      }
      informe.generos[genero] = fichas;
      const salida = path.join(RAIZ, 'reportes', 'eval', 'auditoria-de-caras.json');
      fs.mkdirSync(path.dirname(salida), { recursive: true });
      const previo = fs.existsSync(salida) ? JSON.parse(fs.readFileSync(salida, 'utf8')) : { generos: {} };
      previo.generos = { ...(previo.generos || {}), [genero]: fichas };
      previo.fecha = informe.fecha; previo.canciones = CANCIONES; previo.compases = COMPASES;
      fs.writeFileSync(salida, JSON.stringify(previo, null, 2));
    }
  } finally {
    await arnes.cerrar?.();
  }
  const todas = Object.values(informe.generos).flatMap((fichas) => Object.entries(fichas));
  const cuenta = (prefijo) => todas.filter(([, ficha]) => ficha.marcas.some((marca) => marca.startsWith(prefijo))).length;
  console.log(`\nAUDITORÍA DE CARAS · ${todas.length} caras · GEMELA ${cuenta('GEMELA')} · RIGIDA ${cuenta('RIGIDA')} · MISMA-FRASE ${cuenta('MISMA-FRASE')} · ROTA ${cuenta('ROTA')} · NO-SE-FIJO ${cuenta('NO-SE-FIJO')}`);
  console.log('→ reportes/eval/auditoria-de-caras.json');
  process.exit(0);
})();
