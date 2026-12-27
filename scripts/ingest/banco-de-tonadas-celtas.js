#!/usr/bin/env node
/**
 * BANCO DE TONADAS DE SESIÓN (2026-09-11) → src/autocomposer/celtic-tune-bank.js
 *
 * Por qué: el usuario, en celta, "intentamos que sonara como en las canciones irlandesas pero no lo hemos
 * conseguido". Las 7 tonadas del banco estaban escritas a mano como "contorno reconocible" — Silver Spear era
 * un arpegio de tónica que la tonada real no tiene — y no había hornpipes, polkas ni strathspeys. Aquí se toman
 * las VERSIONES DE REFERENCIA (el primer setting de cada tonada en thesession.org, volcado local en
 * data-raw/thesession/tunes.json) de estándares de sesión y se convierten a lo que el motor toca.
 *
 * El lector de scripts/ingest/lib/abc-melody.js no sirve para esto: ignora octavas, armadura, puntillos (> <),
 * tresillos, repeticiones y finales alternativos — justo lo que hace que un hornpipe o un strathspey lo sean.
 *
 * Formato de salida por tonada:
 *   { nombre, tipo, compas, modo, idSesion, corcheasPorCompas, compases,
 *     vuelta: [[semitonos | null, corcheas, roll?], …] }
 * `vuelta` = la tonada ENTERA como se toca una vez (AABB, con sus repeticiones y finales expandidos), en
 * semitonos relativos a la tónica (Do4 + tónica = 0) y duraciones en corcheas (L:1/8). null = silencio.
 * roll = 1 si el ABC marca `~` (lo lee celta-idiom como sugerencia de roll).
 *
 * Uso:  node scripts/ingest/banco-de-tonadas-celtas.js [--solo-informe]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const ORIGEN = path.join(RAIZ, 'data-raw/thesession/tunes.json');
const DESTINO = path.join(RAIZ, 'src/autocomposer/celtic-tune-bank.js');
const soloInforme = process.argv.includes('--solo-informe');

// Estándares de sesión por tipo (ids de thesession). Elegidos entre los más tocados de cada tipo.
const SELECCION = {
  'celtic-reel': [27, 1, 182, 64, 72, 116, 75, 138, 208, 248],
  // REELS ESCOCESES (2026-10-30, auditoría de caras: reel-escoces era GEMELA de reel porque tocaba las MISMAS diez
  // tonadas irlandesas). La carta pide arpegios angulosos y algún snap: reels de violín y de gaita de Escocia y Cape
  // Breton — Lord MacDonald, High Road To Linton, Jenny Dang, Fairy Dance, Mrs MacPherson, Spey In Spate, Sleepy
  // Maggie, Hamish The Carpenter, The Ale Is Dear, Brenda Stubbert's.
  // OJO al regenerar: el volcado de thesession de 2026-10-30 trae otro primer setting de Drowsy Maggie (27) y Out On The
  // Ocean (108); en el banco se dejaron los de antes para no mover reels y jigs ajenos a este cambio.
  'celtic-reel-escoces': [5593, 1118, 380, 424, 10248, 2602, 787, 3103, 866, 727],
  'celtic-jig': [55, 71, 92, 106, 108, 19, 12, 6],
  'celtic-slipjig': [10, 52, 482, 750],
  'celtic-hornpipe': [872, 83, 651, 49, 475, 566],
  'celtic-polka': [441, 291, 1075, 238, 559],
  'celtic-strathspey': [1556, 3262, 3637, 647],
  // MARCHAS DE GAITA (2026-11-11, el usuario en pipe-march: «las melodías son como súper pobres»). La cara se llama
  // marcha y tocaba reels irlandeses: no había ninguna marcha en el banco. Marchas escocesas de gaita de las más
  // tocadas en thesession: Dornoch Links, Mairi's Wedding, Chanter's Tune, The Drunken Piper, The Burning Of The
  // Piper's Hut, The Cameron Highlanders, The Barren Rocks Of Aden, The 72nd Highlanders' Farewell To Aberdeen.
  'celtic-march': [1649, 706, 2082, 2123, 660, 2864, 3640, 6970],
};
const TIPO_ESPERADO = {
  'celtic-reel': 'reel', 'celtic-reel-escoces': 'reel', 'celtic-jig': 'jig', 'celtic-slipjig': 'slip jig',
  'celtic-hornpipe': 'hornpipe', 'celtic-polka': 'polka', 'celtic-strathspey': 'strathspey', 'celtic-march': 'march',
};

const NOTA_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// Distancia de la tónica del modo a la tónica de su mayor relativa (Mi dórico → Re mayor = −2).
const A_MAYOR_RELATIVA = { major: 0, ionian: 0, dorian: -2, phrygian: -4, lydian: -5, mixolydian: -7, minor: -9, aeolian: -9, locrian: -11 };

function leerModo(campoModo) {
  const encaje = /^([A-G])([#b]?)(major|minor|dorian|mixolydian|aeolian|ionian|lydian|phrygian|locrian)$/i.exec(String(campoModo || '').trim());
  if (!encaje) return null;
  let tonicaPc = NOTA_PC[encaje[1].toUpperCase()];
  if (encaje[2] === '#') tonicaPc += 1;
  if (encaje[2] === 'b') tonicaPc -= 1;
  return { tonicaPc: ((tonicaPc % 12) + 12) % 12, modo: encaje[3].toLowerCase() };
}

// Alteración de armadura de cada letra (+1 sostenido, −1 bemol, 0 natural) para una tonalidad y modo.
function armaduraDe(tonicaPc, modo) {
  const relativa = (((tonicaPc + (A_MAYOR_RELATIVA[modo] ?? 0)) % 12) + 12) % 12;
  const escala = new Set([0, 2, 4, 5, 7, 9, 11].map((intervalo) => (relativa + intervalo) % 12));
  const armadura = {};
  for (const [letra, pc] of Object.entries(NOTA_PC)) {
    if (escala.has(pc)) armadura[letra] = 0;
    else if (escala.has((pc + 1) % 12)) armadura[letra] = 1;
    else armadura[letra] = -1;
  }
  return armadura;
}

function corcheasPorCompasDe(compas) {
  const encaje = /^(\d+)\/(\d+)$/.exec(String(compas || ''));
  if (!encaje) return 8;
  return Number(encaje[1]) * (8 / Number(encaje[2]));
}

// ABC → compases con sus marcas de repetición. Cada compás: { notas: [{midi|null, corcheas, roll}], abreRepeticion,
// cierraRepeticion, final (1|2|0), cierraSeccion, abreSeccion }.
function leerCompases(cuerpo, tonicaPc, modo) {
  const armadura = armaduraDe(tonicaPc, modo);
  const texto = String(cuerpo)
    .replace(/\r/g, '\n')
    .replace(/%.*$/gm, '')
    .replace(/![A-Za-z0-9().<>+-]+!/g, '')
    .replace(/!/g, ' ')
    .replace(/\{[^}]*\}/g, '')
    .replace(/"[^"]*"/g, '')
    .replace(/\[[A-Za-z]:[^\]]*\]/g, '');
  const compases = [];
  let actual = null;
  let finalVigente = 0;
  let alteracionesDelCompas = {};
  let tresilloRestante = 0;
  let factorTresillo = 1;
  let rollPendiente = false;
  let ligaduraPendiente = false;
  let puntilloPendiente = 0;   // factor para la SIGUIENTE nota tras > o <
  const nuevoCompas = (marcas) => {
    actual = { notas: [], abreRepeticion: false, cierraRepeticion: false, final: finalVigente, cierraSeccion: false, abreSeccion: false, ...marcas };
    compases.push(actual);
    alteracionesDelCompas = {};
  };
  nuevoCompas({ abreSeccion: true });
  const cerrarCompas = (marcas) => {
    Object.assign(actual, marcas);
    nuevoCompas({});
  };
  const agregarNota = (midi, corcheas) => {
    let duracion = corcheas;
    if (tresilloRestante > 0) { duracion *= factorTresillo; tresilloRestante -= 1; }
    if (puntilloPendiente) { duracion *= puntilloPendiente; puntilloPendiente = 0; }
    const anterior = actual.notas[actual.notas.length - 1];
    if (ligaduraPendiente && anterior && anterior.midi === midi) {
      anterior.corcheas += duracion;
      ligaduraPendiente = false;
      return;
    }
    ligaduraPendiente = false;
    actual.notas.push({ midi, corcheas: duracion, roll: rollPendiente });
    rollPendiente = false;
  };
  const ultimaNotaGlobal = () => {
    for (let indice = compases.length - 1; indice >= 0; indice -= 1) {
      const lista = compases[indice].notas;
      if (lista.length) return lista[lista.length - 1];
    }
    return null;
  };
  const duracionDe = (numero, barras, divisor) => {
    const multiplicador = numero ? Number(numero) : 1;
    let division = 1;
    if (barras) division = divisor ? Number(divisor) : Math.pow(2, barras.length);
    return multiplicador / division;
  };
  const midiDe = (alteracion, letra, octavas) => {
    const mayuscula = letra.toUpperCase();
    let midi = 60 + NOTA_PC[mayuscula] + (letra === mayuscula ? 0 : 12);
    for (const signo of octavas) midi += signo === "'" ? 12 : -12;
    const claveAlteracion = mayuscula + midi;
    if (alteracion) {
      const valor = alteracion.includes('=') ? 0 : (alteracion.split('^').length - 1) - (alteracion.split('_').length - 1);
      alteracionesDelCompas[claveAlteracion] = valor;
    }
    const vigente = Object.prototype.hasOwnProperty.call(alteracionesDelCompas, claveAlteracion)
      ? alteracionesDelCompas[claveAlteracion] : armadura[mayuscula];
    return midi + vigente;
  };

  let posicion = 0;
  while (posicion < texto.length) {
    const resto = texto.slice(posicion);
    let encaje;
    if ((encaje = /^:\|\s*\[?([12])/.exec(resto))) {          // :|2  :| [2
      cerrarCompas({ cierraRepeticion: true });
      finalVigente = Number(encaje[1]); actual.final = finalVigente;
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^(:\|:|::|:\|\|:)/.exec(resto))) {          // fin + inicio de repetición
      cerrarCompas({ cierraRepeticion: true });
      finalVigente = 0; actual.final = 0; actual.abreRepeticion = true; actual.abreSeccion = true;
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^:\|\]?/.exec(resto))) {
      cerrarCompas({ cierraRepeticion: true });
      finalVigente = 0; actual.final = 0; actual.abreSeccion = true;
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^\|:/.exec(resto)) || (encaje = /^\[\|:?/.exec(resto))) {
      if (actual.notas.length) cerrarCompas({});
      finalVigente = 0; actual.final = 0; actual.abreRepeticion = true; actual.abreSeccion = true;
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^(\|\||\|\])/.exec(resto))) {
      cerrarCompas({ cierraSeccion: true });
      finalVigente = 0; actual.final = 0; actual.abreSeccion = true;
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^\|\s*\[?([12])/.exec(resto)) || (encaje = /^\[([12])/.exec(resto))) {   // |1  |[1  [1
      if (actual.notas.length) cerrarCompas({});
      finalVigente = Number(encaje[1]); actual.final = finalVigente;
      posicion += encaje[0].length; continue;
    }
    if (resto[0] === '|') { cerrarCompas({}); posicion += 1; continue; }
    if ((encaje = /^\((\d)/.exec(resto))) {
      const cuantas = Number(encaje[1]);
      tresilloRestante = cuantas;
      factorTresillo = cuantas === 3 ? 2 / 3 : (cuantas === 2 ? 3 / 2 : (cuantas === 4 ? 3 / 4 : 1));
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^\[([\^_=]*[A-Ga-g][',]*[\d/]*)+\]([\d]*)(\/*)(\d*)/.exec(resto))) {   // acorde: la voz más aguda
      const notasDelAcorde = [...encaje[0].matchAll(/([\^_=]*)([A-Ga-g])([',]*)(\d*)(\/*)(\d*)/g)];
      const alturas = notasDelAcorde.map((parte) => midiDe(parte[1], parte[2], parte[3]));
      const primera = notasDelAcorde[0];
      agregarNota(Math.max(...alturas), duracionDe(primera[4], primera[5], primera[6]));
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^([\^_=]*)([A-Ga-g])([',]*)(\d*)(\/*)(\d*)/.exec(resto))) {
      agregarNota(midiDe(encaje[1], encaje[2], encaje[3]), duracionDe(encaje[4], encaje[5], encaje[6]));
      posicion += encaje[0].length; continue;
    }
    if ((encaje = /^[zx](\d*)(\/*)(\d*)/.exec(resto))) {
      agregarNota(null, duracionDe(encaje[1], encaje[2], encaje[3]));
      posicion += encaje[0].length; continue;
    }
    if (resto[0] === '>' || resto[0] === '<') {
      const anterior = ultimaNotaGlobal();
      const alargar = resto[0] === '>';
      if (anterior) anterior.corcheas *= alargar ? 1.5 : 0.5;
      puntilloPendiente = alargar ? 0.5 : 1.5;
      posicion += 1; continue;
    }
    if (resto[0] === '~') { rollPendiente = true; posicion += 1; continue; }
    if (resto[0] === '-') { ligaduraPendiente = true; posicion += 1; continue; }
    posicion += 1;   // espacios, saltos, ( ) de ligadura de expresión, decoraciones de una letra
  }
  return compases.filter((compas) => compas.notas.length || compas.cierraRepeticion);
}

// Compases → vuelta tocada: repeticiones y finales expandidos; anacrusas fuera; compases cortos completados.
function expandirVuelta(compases, corcheasPorCompas) {
  const hayRepeticiones = compases.some((compas) => compas.cierraRepeticion);
  const secuencia = [];
  if (hayRepeticiones) {
    let inicio = 0;
    for (let indice = 0; indice < compases.length; indice += 1) {
      const compas = compases[indice];
      if (compas.abreRepeticion) inicio = indice;
      secuencia.push(compas);
      if (compas.cierraRepeticion) {
        for (let repaso = inicio; repaso <= indice; repaso += 1) {
          if (compases[repaso].final !== 1) secuencia.push(compases[repaso]);
        }
        inicio = indice + 1;
      }
    }
  } else {
    // Sin barras de repetición (John Ryan's): en sesión cada parte se toca dos veces igualmente.
    let parte = [];
    const volcarParte = () => { secuencia.push(...parte, ...parte); parte = []; };
    for (const compas of compases) {
      if (compas.abreSeccion && parte.length) volcarParte();
      parte.push(compas);
      if (compas.cierraSeccion) volcarParte();
    }
    if (parte.length) volcarParte();
  }
  // Un final 1 no puede sonar en el repaso ni un final 2 en la primera pasada: el bucle de arriba ya lo respeta
  // para el 1; los compases de final 2 aparecen una sola vez porque vienen DESPUÉS del cierre de la repetición.
  // Tres clases de ajuste: la ANACRUSA de cada parte (se descarta para caer en compás) y el compás de CIERRE que la
  // compensa (se completa) son la escritura normal del ABC de sesión; cualquier otro compás que no cuadre es una
  // lectura dudosa, y solo esas descartan la tonada.
  const vuelta = [];
  let correcciones = 0;
  let anacrusas = 0;
  let cierres = 0;
  secuencia.forEach((compas, orden) => {
    const total = compas.notas.reduce((suma, nota) => suma + nota.corcheas, 0);
    const esArranqueDeSeccion = orden === 0 || compas.abreSeccion || compas.abreRepeticion;
    if (total < corcheasPorCompas - 1e-6 && esArranqueDeSeccion && total <= corcheasPorCompas / 2) {
      anacrusas += 1;
      return;
    }
    const notas = compas.notas.map((nota) => ({ ...nota }));
    if (!notas.length) return;
    let suma = notas.reduce((acumulado, nota) => acumulado + nota.corcheas, 0);
    const esCierre = compas.cierraRepeticion || compas.cierraSeccion || orden === secuencia.length - 1
      || (secuencia[orden + 1] && (secuencia[orden + 1].abreSeccion || secuencia[orden + 1].abreRepeticion));
    if (Math.abs(suma - corcheasPorCompas) > 1e-6) {
      if (esCierre && suma < corcheasPorCompas) cierres += 1; else correcciones += 1;
      if (suma < corcheasPorCompas) notas[notas.length - 1].corcheas += corcheasPorCompas - suma;
      else {
        while (notas.length > 1 && suma - notas[notas.length - 1].corcheas >= corcheasPorCompas - 1e-6) {
          suma -= notas.pop().corcheas;
        }
        const exceso = notas.reduce((acumulado, nota) => acumulado + nota.corcheas, 0) - corcheasPorCompas;
        notas[notas.length - 1].corcheas = Math.max(0.25, notas[notas.length - 1].corcheas - exceso);
      }
    }
    vuelta.push(...notas);
  });
  const compasesTocados = Math.round(vuelta.reduce((suma, nota) => suma + nota.corcheas, 0) / corcheasPorCompas);
  return { vuelta, compasesTocados, correcciones, anacrusas, cierres, compasesLeidos: secuencia.length };
}

function construir() {
  const lista = JSON.parse(fs.readFileSync(ORIGEN, 'utf8'));
  const primerSettingDe = new Map();
  for (const entrada of lista) {
    const previa = primerSettingDe.get(entrada.tune_id);
    if (!previa || Number(entrada.setting_id) < Number(previa.setting_id)) primerSettingDe.set(entrada.tune_id, entrada);
  }
  const banco = {};
  const informe = [];
  for (const [modelo, ids] of Object.entries(SELECCION)) {
    banco[modelo] = [];
    for (const id of ids) {
      const entrada = primerSettingDe.get(String(id));
      if (!entrada) { informe.push(`✗ ${modelo} id ${id}: no está en el volcado`); continue; }
      if (entrada.type !== TIPO_ESPERADO[modelo]) { informe.push(`✗ ${entrada.name}: tipo ${entrada.type}, se esperaba ${TIPO_ESPERADO[modelo]}`); continue; }
      const tonalidad = leerModo(entrada.mode);
      if (!tonalidad) { informe.push(`✗ ${entrada.name}: modo ilegible ${entrada.mode}`); continue; }
      const corcheasPorCompas = corcheasPorCompasDe(entrada.meter);
      const compases = leerCompases(entrada.abc, tonalidad.tonicaPc, tonalidad.modo);
      const { vuelta, compasesTocados, correcciones, anacrusas, cierres, compasesLeidos } = expandirVuelta(compases, corcheasPorCompas);
      const proporcionDudosa = correcciones / Math.max(1, compasesLeidos);
      // ¿CUADRA LA VUELTA CON LA REJILLA DEL MOTOR? (2026-09-14). El filtro miraba compases dudosos y
      // un mínimo de 8, pero nunca si la vuelta ENTERA cabe en un número redondo de compases de 16
      // pasos. `The Green Cottage` (polka 2/4) pasó con 33 compases —las otras cuatro polkas tienen
      // 32—: en 2/4 un compás son 8 pasos, así que 33 dan 264, y secuenciaDeTonadaCelta redondea la
      // vuelta hacia arriba al compás siguiente (272). Resultado: medio compás mudo en cada vuelta y
      // la parte B sonando medio compás corrida respecto a los acordes, que van por compás de rejilla.
      // Un descuadre así no se arregla solo, se arrastra en cada repetición: mejor descartar la tonada.
      const pasosDeLaVuelta = corcheasPorCompas === 6
        ? compasesTocados * 16                                            // el esqueleto del jig: 16 pasos por compás
        : Math.round(compasesTocados * corcheasPorCompas * (corcheasPorCompas === 9 || corcheasPorCompas === 12 ? 16 / corcheasPorCompas : 2));
      const cuadraConLaRejilla = pasosDeLaVuelta % 16 === 0;
      const marca = (proporcionDudosa > 0.08 || !cuadraConLaRejilla) ? '✗' : '✓';
      const linea = `${marca} ${modelo.padEnd(18)} ${entrada.name.padEnd(36)} ${entrada.mode.padEnd(12)} ${entrada.meter} · ${compasesTocados} compases · ${vuelta.length} notas · anacrusas ${anacrusas} · cierres ${cierres} · dudosos ${correcciones}/${compasesLeidos}${cuadraConLaRejilla ? '' : ` · ✗ NO CUADRA: ${pasosDeLaVuelta} pasos, no es múltiplo de 16`}`;
      informe.push(linea);
      if (proporcionDudosa > 0.08 || compasesTocados < 8 || !cuadraConLaRejilla) continue;
      const tonicaMidi = 60 + tonalidad.tonicaPc;
      const modoMotor = /^(aeolian)$/.test(tonalidad.modo) ? 'minor' : (tonalidad.modo === 'ionian' ? 'major' : tonalidad.modo);
      banco[modelo].push({
        nombre: entrada.name.replace(/^(.*), The$/, 'The $1'),
        tipo: entrada.type,
        compas: entrada.meter,
        modo: modoMotor,
        idSesion: Number(id),
        corcheasPorCompas,
        compases: compasesTocados,
        vuelta: vuelta.map((nota) => {
          const semitonos = nota.midi === null ? null : nota.midi - tonicaMidi;
          const corcheas = Math.round(nota.corcheas * 1000) / 1000;
          return nota.roll ? [semitonos, corcheas, 1] : [semitonos, corcheas];
        }),
      });
    }
  }
  return { banco, informe };
}

// El lector ABC lo reutiliza el banco de tonadas americanas (bluegrass, 2026-10-11): mismo ABC de sesión.
module.exports = { leerModo, corcheasPorCompasDe, leerCompases, expandirVuelta };
if (require.main === module) escribirBanco();

function escribirBanco() {
const { banco, informe } = construir();
console.log(informe.join('\n'));
if (soloInforme) return;

const original = fs.readFileSync(DESTINO, 'utf8');
const INICIO = '// <<TONADAS-DE-SESION';
const FIN = '// TONADAS-DE-SESION>>';
const desde = original.indexOf(INICIO);
const hasta = original.indexOf(FIN);
if (desde < 0 || hasta < 0) { console.error('✗ No encuentro los marcadores en ' + DESTINO); process.exitCode = 1; return; }
const lineas = ['  const TONADAS_DE_SESION = {'];
for (const [modelo, tonadas] of Object.entries(banco)) {
  lineas.push(`    '${modelo}': [`);
  // Apóstrofos como ' ("Cooley's"): el mismo texto en JS, pero los guardianes que quitan cadenas con una
  // expresión de comilla simple se comían desde ese apóstrofo hasta el final del archivo, asignación incluida.
  for (const tonada of tonadas) lineas.push('      ' + JSON.stringify(tonada).replace(/'/g, '\\u0027') + ',');
  lineas.push('    ],');
}
lineas.push('  };');
const cabecera = INICIO + ' (generado por scripts/ingest/banco-de-tonadas-celtas.js desde thesession.org; no editar a mano)\n';
const nuevo = original.slice(0, desde) + cabecera + lineas.join('\n') + '\n  ' + original.slice(hasta);
fs.writeFileSync(DESTINO, nuevo);
const total = Object.values(banco).reduce((suma, tonadas) => suma + tonadas.length, 0);
console.log(`\n✓ ${total} tonadas escritas en ${path.relative(RAIZ, DESTINO)}`);
}
