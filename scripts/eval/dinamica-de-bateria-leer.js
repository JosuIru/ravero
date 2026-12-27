#!/usr/bin/env node
/**
 * LEER LA DINÁMICA DE LA BATERÍA — bateristas de verdad (Groove MIDI) frente a nuestro directo, con la misma regla (2026-11-05)
 * ================================================================================================
 * Pareja de dinamica-de-bateria.js (que graba nuestros golpes en directo). Aquí no hay navegador: lee los golpes y las tomas
 * largas de Groove MIDI (data-raw/groove, >2 min, «beat») y saca por pieza —canción nuestra o toma humana—:
 *   energía     Σ fuerza×fader por compás, relativa a su mediana. p90/p10 = cuánto se mueve de compás a compás.
 *   respira %   compases por debajo de la mitad de la mediana (paro, break, verso a media voz).
 *   revienta %  compases por encima de 1,4× la mediana (el estribillo a tope, el remate).
 *   bloques     cambio medio de energía entre bloques de 8 compases (en dB): ¿la intensidad sigue a la forma?
 *   crescendos  tramos de 4 compases que suben compás a compás y acaban ≥ 1,3× por encima, cada 100 compases.
 *   redobles    compases con tom o con la caja ≥ 3 golpes por encima de su mediana, cada 100; y cuántos DISTINTOS.
 *   fantasmas % golpes de caja por debajo de 0,35 de su p95. backbeat: p90−p10 de la fuerza de los golpes de caja fuertes.
 * Groove MIDI son bateristas tocando solos, sin banda ni forma de canción: es el SUELO de lo que se mueve un humano,
 * no el techo (con banda y estribillos se mueve más). Nuestro lado sale también «sin fader» para separar lo que toca el
 * baterista de lo que hace la mesa.
 * Uso: node scripts/eval/dinamica-de-bateria-leer.js [--groove=rock,funk] [carpeta-o-json de dinamica-de-bateria.js …]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { parseMidi } = require('../ingest/lib/midi-parser.js');

const RAIZ = path.resolve(__dirname, '..', '..');
// data-raw no se versiona: en un worktree se busca en el árbol principal.
const CARPETA_GROOVE = [path.join(RAIZ, 'data-raw', 'groove'), path.join(RAIZ, '..', 'mesa-mezclas', 'data-raw', 'groove')].find((carpeta) => fs.existsSync(path.join(carpeta, 'info.csv'))) || path.join(RAIZ, 'data-raw', 'groove');
const NOTAS_GM = { 36: 'kick', 35: 'kick', 38: 'snare', 40: 'snare', 37: 'snare', 42: 'hihat', 44: 'hihat', 46: 'hihat',
  26: 'hihat', 22: 'hihat', 49: 'crash', 57: 'crash', 55: 'crash', 52: 'crash', 51: 'ride', 59: 'ride', 53: 'ride',
  48: 'tom', 50: 'tom', 45: 'tom', 47: 'tom', 43: 'tom', 58: 'tom' };

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const percentil = (valores, p) => {
  if (!valores.length) return NaN;
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.round((p / 100) * (ordenados.length - 1))))];
};
const mediana = (valores) => percentil(valores, 50);

// Pieza = lista de compases; compás = lista de golpes { pieza, fuerza, paso } (paso 0-15 cuantizado).
function medirPieza(compases) {
  const utiles = compases.slice(1, -1);
  if (utiles.length < 24) return null;
  const energia = utiles.map((golpes) => golpes.reduce((suma, golpe) => suma + golpe.fuerza, 0));
  const medianaEnergia = mediana(energia) || 1e-9;
  const relativa = energia.map((valor) => valor / medianaEnergia);
  const cajas = utiles.flatMap((golpes) => golpes.filter((golpe) => golpe.pieza === 'snare').map((golpe) => golpe.fuerza));
  const techoDeCaja = percentil(cajas, 95) || 1;
  const fuertes = cajas.filter((fuerza) => fuerza >= 0.5 * techoDeCaja).map((fuerza) => fuerza / techoDeCaja);
  const cajasPorCompas = utiles.map((golpes) => golpes.filter((golpe) => golpe.pieza === 'snare').length);
  const medianaCajas = mediana(cajasPorCompas);
  const redobles = [];
  utiles.forEach((golpes, indice) => {
    const conTom = golpes.some((golpe) => golpe.pieza === 'tom');
    if (conTom || cajasPorCompas[indice] >= medianaCajas + 3) {
      redobles.push(golpes.filter((golpe) => golpe.pieza === 'snare' || golpe.pieza === 'tom').map((golpe) => `${golpe.pieza[0]}${golpe.paso}`).sort().join(''));
    }
  });
  const bloques = [];
  for (let inicio = 0; inicio + 8 <= relativa.length; inicio += 8) bloques.push(relativa.slice(inicio, inicio + 8).reduce((a, b) => a + b, 0) / 8);
  const saltos = bloques.slice(1).map((valor, indice) => Math.abs(20 * Math.log10(Math.max(1e-3, valor) / Math.max(1e-3, bloques[indice]))));
  let crescendos = 0;
  for (let inicio = 0; inicio + 4 <= relativa.length; inicio += 1) {
    const tramo = relativa.slice(inicio, inicio + 4);
    if (tramo.every((valor, indice) => indice === 0 || valor > tramo[indice - 1]) && tramo[3] >= 1.3 * tramo[0]) { crescendos += 1; inicio += 3; }
  }
  const cada100 = (cuenta) => Math.round((cuenta / utiles.length) * 1000) / 10;
  // Fuerza, no cantidad: un batería de verdad PEGA más fuerte cuando sube (el backbeat de 2 y 4 se mueve con la
  // canción); una máquina sube metiendo golpes a la misma fuerza. deriva = rango del backbeat promediado a 4 compases;
  // pegaAlSubir = correlación entre lo cargado del compás y la fuerza de su backbeat.
  const backbeatPorCompas = utiles.map((golpes) => {
    const tiempos = golpes.filter((golpe) => golpe.pieza === 'snare' && (golpe.paso === 4 || golpe.paso === 12) && golpe.fuerza >= 0.5 * techoDeCaja);
    return tiempos.length ? tiempos.reduce((suma, golpe) => suma + golpe.fuerza, 0) / tiempos.length / techoDeCaja : null;
  });
  const promedioMovil = [];
  for (let inicio = 0; inicio + 4 <= backbeatPorCompas.length; inicio += 1) {
    const tramo = backbeatPorCompas.slice(inicio, inicio + 4).filter((valor) => valor != null);
    if (tramo.length >= 3) promedioMovil.push(tramo.reduce((a, b) => a + b, 0) / tramo.length);
  }
  const pares = utiles.map((golpes, indice) => [golpes.length, backbeatPorCompas[indice]]).filter(([, fuerza]) => fuerza != null);
  const correlacion = (lista) => {
    if (lista.length < 8) return NaN;
    const mediaX = lista.reduce((a, [x]) => a + x, 0) / lista.length; const mediaY = lista.reduce((a, [, y]) => a + y, 0) / lista.length;
    let cov = 0; let varX = 0; let varY = 0;
    for (const [x, y] of lista) { cov += (x - mediaX) * (y - mediaY); varX += (x - mediaX) ** 2; varY += (y - mediaY) ** 2; }
    return varX && varY ? cov / Math.sqrt(varX * varY) : 0;
  };
  return {
    compases: utiles.length,
    energia_p90_p10: Math.round((percentil(relativa, 90) / Math.max(1e-3, percentil(relativa, 10))) * 100) / 100,
    respira_pct: Math.round(relativa.filter((valor) => valor < 0.5).length / relativa.length * 100),
    revienta_pct: Math.round(relativa.filter((valor) => valor > 1.4).length / relativa.length * 100),
    bloques_dB: Math.round(mediana(saltos) * 10) / 10,
    crescendos_100: cada100(crescendos),
    redobles_100: cada100(redobles.length),
    redobles_distintos: redobles.length ? Math.round(new Set(redobles).size / redobles.length * 100) : 0,
    fantasmas_pct: cajas.length ? Math.round(cajas.filter((fuerza) => fuerza < 0.35 * techoDeCaja).length / cajas.length * 100) : 0,
    backbeat_p90_p10: Math.round((percentil(fuertes, 90) - percentil(fuertes, 10)) * 100) / 100,
    deriva_backbeat: promedioMovil.length ? Math.round((percentil(promedioMovil, 90) - percentil(promedioMovil, 10)) * 100) / 100 : NaN,
    pega_al_subir: Math.round(correlacion(pares) * 100) / 100,
  };
}

function tomasDeGroove(estilos) {
  const filas = fs.readFileSync(path.join(CARPETA_GROOVE, 'info.csv'), 'utf8').trim().split('\n').slice(1).map((linea) => linea.split(','));
  const piezas = [];
  for (const fila of filas) {
    const [, , , estilo, , tipo, compasDeTiempo, archivoMidi, , duracion] = fila;
    if (tipo !== 'beat' || compasDeTiempo !== '4-4' || Number(duracion) < 120) continue;
    const familia = estilo.split('/')[0];
    if (!estilos.includes(familia)) continue;
    let midi;
    try { midi = parseMidi(fs.readFileSync(path.join(CARPETA_GROOVE, archivoMidi))); } catch (error) { continue; }
    const ticksPorCompas = midi.ticksPerQuarter * 4;
    const compases = [];
    for (const nota of midi.notes) {
      const pieza = NOTAS_GM[nota.note];
      if (!pieza || !(nota.velocity > 0)) continue;
      const pasoAbsoluto = Math.round(nota.tick / (ticksPorCompas / 16));
      const indice = Math.floor(pasoAbsoluto / 16);
      (compases[indice] = compases[indice] || []).push({ pieza, fuerza: nota.velocity / 127, paso: pasoAbsoluto % 16 });
    }
    piezas.push({ origen: `groove ${familia}`, nombre: archivoMidi, compases: Array.from(compases, (golpes) => golpes || []) });
  }
  return piezas;
}

function cancionesNuestras(archivo, conFader) {
  const datos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  const porCancion = new Map();
  for (const [sonido, fuerza, cuando, fader, , , , cancion, bpm, sono] of datos.golpes) {
    if (!sono || !(bpm > 0)) continue;
    if (!porCancion.has(cancion)) porCancion.set(cancion, []);
    porCancion.get(cancion).push({ sonido, fuerza: fuerza * (conFader ? fader : 1), cuando, bpm });
  }
  const piezas = [];
  for (const [cancion, golpes] of porCancion) {
    golpes.sort((a, b) => a.cuando - b.cuando);
    const bpm = mediana(golpes.map((golpe) => golpe.bpm));
    const duracionDelPaso = 60 / bpm / 4;
    const inicio = golpes[0].cuando;
    const clasificados = golpes.map((golpe) => {
      const nombre = golpe.sonido.toLowerCase();
      const pieza = /^tom/.test(nombre) ? 'tom' : /kick/.test(nombre) ? 'kick' : /snare|rim/.test(nombre) ? 'snare'
        : /ride/.test(nombre) ? 'ride' : /crash|china|splash/.test(nombre) ? 'crash' : /hat/.test(nombre) ? 'hihat' : 'otro';
      return { ...golpe, pieza, pasoCrudo: Math.round((golpe.cuando - inicio) / duracionDelPaso) };
    });
    // El primer golpe no siempre cae en el 1 (anacrusa, entrada de la batería a mitad): se busca la fase del compás
    // que pone más cajas en 2 y 4 y más bombos en el 1.
    let mejorFase = 0; let mejorPuntuacion = -1;
    for (let fase = 0; fase < 16; fase += 1) {
      let puntuacion = 0;
      for (const golpe of clasificados) {
        const paso = (golpe.pasoCrudo + fase) % 16;
        if (golpe.pieza === 'snare' && (paso === 4 || paso === 12)) puntuacion += 1;
        if (golpe.pieza === 'kick' && paso === 0) puntuacion += 1;
      }
      if (puntuacion > mejorPuntuacion) { mejorPuntuacion = puntuacion; mejorFase = fase; }
    }
    const compases = [];
    for (const golpe of clasificados) {
      const { pieza } = golpe;
      const pasoAbsoluto = golpe.pasoCrudo + mejorFase;
      const indice = Math.floor(pasoAbsoluto / 16);
      (compases[indice] = compases[indice] || []).push({ pieza, fuerza: golpe.fuerza, paso: pasoAbsoluto % 16 });
    }
    piezas.push({ origen: `${datos.genero}${conFader ? '' : ' (sin fader)'}`, nombre: `canción ${cancion}`, compases: Array.from(compases, (lista) => lista || []) });
  }
  return piezas;
}

// ¿QUIÉN APLANA? Por ventanas de 4 s: lo que se TOCA (Σ (fuerza×fader)², dB) frente al bus de batería, su salida y el
// máster (RMS en dB). Rango p90−p10 de cada una y su correlación con lo tocado.
function quienAplana(archivo) {
  const datos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  if (!datos.niveles || !datos.niveles.bus || !datos.niveles.bus.length) return null;
  const VENTANA = 4;
  const inicio = datos.niveles.bus[0][0];
  const final = datos.niveles.bus[datos.niveles.bus.length - 1][0];
  const ventanas = Math.floor((final - inicio) / VENTANA);
  const tocado = new Array(ventanas).fill(0);
  for (const [, fuerza, cuando, fader, , , , , , sono] of datos.golpes) {
    const indice = Math.floor((cuando - inicio) / VENTANA);
    if (sono && indice >= 0 && indice < ventanas) tocado[indice] += (fuerza * fader) ** 2;
  }
  const nivelPorVentana = (toma) => {
    const potencia = new Array(ventanas).fill(0); const cuenta = new Array(ventanas).fill(0);
    for (const [cuando, rms] of toma || []) { const indice = Math.floor((cuando - inicio) / VENTANA); if (indice >= 0 && indice < ventanas) { potencia[indice] += rms * rms; cuenta[indice] += 1; } }
    return potencia.map((valor, indice) => 10 * Math.log10(Math.max(1e-12, valor / Math.max(1, cuenta[indice]))));
  };
  const series = { tocado: tocado.map((valor) => 10 * Math.log10(Math.max(1e-6, valor))), bus: nivelPorVentana(datos.niveles.bus), salida: nivelPorVentana(datos.niveles.salida), master: nivelPorVentana(datos.niveles.master) };
  const vivas = series.tocado.map((valor, indice) => tocado[indice] > 0 && series.master[indice] > -60);
  const filtrar = (serie) => serie.filter((_, indice) => vivas[indice]);
  const correlacion = (a, b) => { const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < a.length; i += 1) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); };
  const BARRAS = '▁▂▃▄▅▆▇█';
  const curva = (serie) => { const centro = mediana(serie); return serie.map((valor) => BARRAS[Math.max(0, Math.min(7, Math.floor((valor - centro + 12) / 16 * 8)))]).join(''); };
  const salida = { genero: datos.genero };
  const tocadas = filtrar(series.tocado);
  for (const [nombre, serie] of Object.entries(series)) {
    const viva = filtrar(serie);
    salida[nombre] = { rango_dB: Math.round((percentil(viva, 90) - percentil(viva, 10)) * 10) / 10, correlacion: Math.round(correlacion(tocadas, viva) * 100) / 100, curva: curva(viva) };
  }
  return salida;
}

const COLUMNAS = ['compases', 'energia_p90_p10', 'respira_pct', 'revienta_pct', 'bloques_dB', 'crescendos_100', 'redobles_100', 'redobles_distintos', 'fantasmas_pct', 'backbeat_p90_p10', 'deriva_backbeat', 'pega_al_subir'];
function imprimir(filas) {
  console.log(['origen'.padEnd(26), ...COLUMNAS.map((columna) => columna.replace(/_/g, ' ').padStart(11))].join(''));
  for (const fila of filas) console.log([fila.origen.padEnd(26), ...COLUMNAS.map((columna) => String(fila[columna]).padStart(11))].join(''));
}

(() => {
  const estilos = String(valorDeArgumento('groove', 'rock,funk,jazz,latin,hiphop')).split(',').filter(Boolean);
  const entradas = process.argv.slice(2).filter((argumento) => !argumento.startsWith('--'));
  const archivos = entradas.flatMap((entrada) => (fs.statSync(entrada).isDirectory()
    ? fs.readdirSync(entrada).filter((nombre) => nombre.endsWith('.json')).map((nombre) => path.join(entrada, nombre)) : [entrada]));
  const resumenPorOrigen = new Map();
  const apuntar = (pieza) => {
    const medida = medirPieza(pieza.compases);
    if (!medida) return;
    if (!resumenPorOrigen.has(pieza.origen)) resumenPorOrigen.set(pieza.origen, []);
    resumenPorOrigen.get(pieza.origen).push(medida);
  };
  if (estilos.length) for (const pieza of tomasDeGroove(estilos)) apuntar(pieza);
  for (const archivo of archivos) {
    for (const pieza of cancionesNuestras(archivo, true)) apuntar(pieza);
    for (const pieza of cancionesNuestras(archivo, false)) apuntar(pieza);
  }
  const filas = [...resumenPorOrigen].map(([origen, medidas]) => {
    const fila = { origen: `${origen} ·${medidas.length}` };
    for (const columna of COLUMNAS) fila[columna] = columna === 'compases' ? medidas.reduce((a, m) => a + m.compases, 0) : Math.round(mediana(medidas.map((m) => m[columna])) * 100) / 100;
    return fila;
  });
  imprimir(filas);
  for (const archivo of archivos) {
    const aplana = quienAplana(archivo);
    if (!aplana) continue;
    console.log(`\n¿QUIÉN APLANA? ${aplana.genero} — rango p90−p10 por ventanas de 4 s y correlación con lo tocado`);
    for (const nombre of ['tocado', 'bus', 'salida', 'master']) console.log(`  ${nombre.padEnd(7)} ${String(aplana[nombre].rango_dB).padStart(5)} dB  r=${String(aplana[nombre].correlacion).padStart(5)}  ${aplana[nombre].curva}`);
  }
})();
