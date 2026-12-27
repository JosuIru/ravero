#!/usr/bin/env node
/**
 * MELODÍA CONTRA LO REAL — ¿la melodía de Ravero se parece, rasgo a rasgo y nota a nota, a la música de verdad? (2026-12-01)
 * ================================================================================================
 * El usuario: «compone de maravilla, pero ir al siguiente escalón». Los lectores juzgan con umbrales y `perfil:real`
 * compara rasgos sueltos; faltaba (1) UNA nota por canción que el oído pudiera contrastar y (2) saber cuánto de
 * IMPREVISIBLE es la línea frente a lo real. Tres preguntas, tres modos:
 *
 *   (sin modo)   LA NOTA. Trece rasgos de la voz principal (paso, salto compensado, cumbre, reposo, repetidas, frases que
 *                vuelven, compases callados, densidad, notas largas y cuatro de sorpresa) contra su franja p10-p90 en el
 *                pop real (POP909). Nota = −(suma de lo que cada rasgo se sale de su franja, en medias franjas); 0 = como
 *                lo real. CONTROL NEGATIVO en la misma tanda: cada canción real contra su versión estropeada (alturas
 *                barajadas, un compás en bucle, compases barajados); si la real no gana casi siempre, la nota no vale.
 *                Oído del usuario el 12-01: de dos canciones de soul separadas 2 puntos, «la A suena algo mejor» (la A
 *                era la de mejor nota). Sirve para descartar la peor de varias, no para encontrar la sublime.
 *   --jurados    LA SORPRESA, CON TRES JURADOS. Contenido de información por nota de un modelo de n-gramas (retroceso
 *                tipo PPM) aprendido del pop real, del baile celta real y de todo lo real junto (con Bach), separando
 *                ALTURAS (el intervalo) y RITMO (distancia al ataque anterior y posición en la negra). Lo que dio el
 *                12-01: las alturas de Ravero están dentro de lo real; el RITMO de la melodía, fuera para los tres
 *                jurados (3,0-3,3 bits contra 2,0 del pop, 1,0 del celta y 1,8 de Bach). De ahí salió «la frase cruza
 *                la barra» (lector frase-cruza-la-barra, PartituraDeCancion.conAnacrusas).
 *   --frase      De dónde salen los listones del lector frase-cruza-la-barra: sus medidas en el pop real (p10·p50·p90).
 *
 *   npm run melodia:real                          # la nota de cada canción de la caché del arnés (últimos 6 días)
 *   npm run melodia:real -- --jurados             # sorpresa de alturas y de ritmo, por género y por generador
 *   npm run melodia:real -- --frase
 *   npm run melodia:real -- --renders=reportes/oido/wav/mi-etiqueta   # las notas de renders hechos con `oido:render --notas`
 *   npm run melodia:real -- '^(soul|pop)-'        # solo esos archivos de la caché
 *
 * OJO: POP909 es pop CANTADO y silábico; en trance, metal o celta las notas largas, el riff y el arpegio son idioma y la
 * nota los castiga sin razón: vale para los géneros de canción. Un solo jurado no decide (regla de los dos jurados o el oído).
 * Síntomas: «¿esta canción es mejor que aquella?», «la melodía suena rara», «melodía imprevisible», «nota de la melodía», «elegir la mejor candidata», «sorpresa», «¿se parece a la música real?».
 */
'use strict';
const fs = require('fs');
const path = require('path');
const repo = path.resolve(__dirname, '..', '..');
const melodia = require(path.join(repo, 'scripts/eval/lectores/melodia.js'));
const fraseCruzaLaBarra = require(path.join(repo, 'scripts/eval/lectores/frase-cruza-la-barra.js'));
const pop909 = require(path.join(repo, 'scripts/lib/corpus-pop909.js'));
const reales = require(path.join(repo, 'scripts/lib/corpus-melodias-reales.js'));

const argumentos = process.argv.slice(2);
const MODO_JURADOS = argumentos.includes('--jurados');
const MODO_FRASE = argumentos.includes('--frase');
const CARPETA_DE_RENDERS = (argumentos.find((argumento) => argumento.startsWith('--renders=')) || '').slice(10);
const PATRON_DE_CACHE = new RegExp(argumentos.find((argumento) => !argumento.startsWith('--')) || '.');
const GENEROS_DE_CANCION = /^(pop|soul|funk|rock|rnb|country|disco|gospel|funkrock|hiphop|raggamuffin|blues|acustico|grunge)$/;

// ── la línea como símbolos ──
// 'todo': intervalo + distancia al ataque anterior · 'alturas': solo el intervalo · 'ritmo': distancia + posición en la negra
function simbolosDe(linea, aspecto = 'todo') {
  const simbolos = [];
  for (let indice = 1; indice < linea.length; indice += 1) {
    const intervalo = Math.max(-12, Math.min(12, linea[indice].altura - linea[indice - 1].altura));
    const distancia = linea[indice].inicio - linea[indice - 1].inicio;
    const claseDeDistancia = distancia <= 1 ? 1 : distancia <= 2 ? 2 : distancia <= 4 ? 4 : distancia <= 8 ? 8 : distancia <= 16 ? 16 : 32;
    simbolos.push(aspecto === 'alturas' ? `${intervalo}` : aspecto === 'ritmo' ? `${claseDeDistancia}@${linea[indice].inicio % 4}` : `${intervalo}/${claseDeDistancia}`);
  }
  return simbolos;
}

// ── modelo de n-gramas con retroceso tipo PPM-C (escape = tipos distintos vistos en el contexto) ──
const ORDEN_MAXIMO = 3;
const TAMANO_DE_VOCABULARIO = 25 * 6;
const modeloVacio = () => new Map();
function aprenderUno(modelo, simbolos, posicion) {
  for (let orden = 0; orden <= ORDEN_MAXIMO && orden <= posicion; orden += 1) {
    const contexto = `${orden}|${simbolos.slice(posicion - orden, posicion).join(' ')}`;
    if (!modelo.has(contexto)) modelo.set(contexto, { total: 0, siguientes: new Map() });
    const entrada = modelo.get(contexto);
    entrada.total += 1;
    entrada.siguientes.set(simbolos[posicion], (entrada.siguientes.get(simbolos[posicion]) || 0) + 1);
  }
}
function aprender(modelo, simbolos) { for (let posicion = 0; posicion < simbolos.length; posicion += 1) aprenderUno(modelo, simbolos, posicion); }
function bitsDe(modelo, simbolos, posicion) {
  let probabilidadAcumulada = 0; let pesoRestante = 1;
  for (let orden = Math.min(ORDEN_MAXIMO, posicion); orden >= 0; orden -= 1) {
    const entrada = modelo.get(`${orden}|${simbolos.slice(posicion - orden, posicion).join(' ')}`);
    if (!entrada) continue;
    const tipos = entrada.siguientes.size;
    probabilidadAcumulada += pesoRestante * ((entrada.siguientes.get(simbolos[posicion]) || 0) / (entrada.total + tipos));
    pesoRestante *= tipos / (entrada.total + tipos);
  }
  return -Math.log2(probabilidadAcumulada + pesoRestante / TAMANO_DE_VOCABULARIO);
}
const mediaDe = (valores) => valores.reduce((suma, valor) => suma + valor, 0) / Math.max(1, valores.length);
const percentil = (valores, fraccion) => { const orden = valores.slice().sort((a, b) => a - b); return orden.length ? orden[Math.min(orden.length - 1, Math.floor(fraccion * (orden.length - 1)))] : NaN; };

// Sorpresa contra el modelo de lo real y contra el modelo que la canción va aprendiendo de sí misma.
function sorpresaDe(modeloDeLoReal, linea, aspecto = 'todo') {
  const simbolos = simbolosDe(linea, aspecto);
  const modeloPropio = modeloVacio();
  const contraLoReal = []; const contraSiMisma = [];
  for (let posicion = 0; posicion < simbolos.length; posicion += 1) {
    contraLoReal.push(bitsDe(modeloDeLoReal, simbolos, posicion));
    contraSiMisma.push(bitsDe(modeloPropio, simbolos, posicion));
    aprenderUno(modeloPropio, simbolos, posicion);
  }
  const centro = mediaDe(contraLoReal);
  const mitad = Math.floor(simbolos.length / 2);
  return {
    'sorpresa vs real (bits)': centro,
    'vaivén de sorpresa': Math.sqrt(mediaDe(contraLoReal.map((bits) => (bits - centro) ** 2))),
    'sorpresa vs sí misma': mediaDe(contraSiMisma.slice(16)),
    'se vuelve familiar (2ª mitad − 1ª)': mediaDe(contraSiMisma.slice(mitad)) - mediaDe(contraSiMisma.slice(16, mitad)),
  };
}

function lineaQueCanta(grabacion) {
  const medida = melodia.medir(grabacion);
  if (!medida || medida.insuficiente || medida.noCanta) return null;
  const linea = melodia.lineaDeLaVoz(grabacion, medida.voz);
  return linea.length >= 64 ? { linea, medida } : null;
}
function rasgosDe(grabacion, modeloDeLoReal) {
  const voz = lineaQueCanta(grabacion);
  if (!voz) return null;
  const { linea, medida } = voz;
  const frases = melodia.cortarEnFrases(linea);
  const compasesConNotas = new Set(linea.map((nota) => Math.floor(nota.inicio / 16)));
  const huellaDeFrase = (frase) => frase.map((nota, indice) => (indice ? `${nota.altura - frase[indice - 1].altura}@${nota.inicio - frase[indice - 1].inicio}` : '')).join(',');
  const veces = new Map();
  for (const frase of frases) veces.set(huellaDeFrase(frase), (veces.get(huellaDeFrase(frase)) || 0) + 1);
  return {
    'pasos al moverse': medida.pasosAlMoverse, 'salto compensado': medida.compensacion, 'cumbre única': medida.cumbreUnica,
    'reposo al final de frase': medida.reposo, 'repetidas': medida.repetidas,
    'frases que vuelven': frases.filter((frase) => veces.get(huellaDeFrase(frase)) > 1).length / frases.length,
    'compases callados': 1 - compasesConNotas.size / (Math.max(...compasesConNotas) - Math.min(...compasesConNotas) + 1),
    'notas por compás': linea.length / compasesConNotas.size,
    'notas largas': linea.filter((nota) => nota.duracion >= 4).length / linea.length,
    ...sorpresaDe(modeloDeLoReal, linea),
  };
}
function franjasDe(listaDeRasgos) {
  const franjas = {};
  for (const nombre of Object.keys(listaDeRasgos[0])) {
    const valores = listaDeRasgos.map((rasgos) => rasgos[nombre]).filter(Number.isFinite);
    franjas[nombre] = { p10: percentil(valores, 0.1), p50: percentil(valores, 0.5), p90: percentil(valores, 0.9) };
  }
  return franjas;
}
// 0 dentro de p10-p90; fuera, cuántas medias franjas se aleja (tope 3 por rasgo). La nota es −suma.
function notaDe(rasgos, franjas, fueraDeFranja) {
  let castigo = 0;
  for (const [nombre, franja] of Object.entries(franjas)) {
    const valor = rasgos[nombre];
    if (!Number.isFinite(valor)) continue;
    const mediaFranja = Math.max(1e-6, (franja.p90 - franja.p10) / 2);
    const castigoDelRasgo = Math.min(3, valor < franja.p10 ? (franja.p10 - valor) / mediaFranja : valor > franja.p90 ? (valor - franja.p90) / mediaFranja : 0);
    if (fueraDeFranja && castigoDelRasgo > 0.25) fueraDeFranja.push(`${nombre} ${valor.toFixed(2)} (${franja.p10.toFixed(2)}–${franja.p90.toFixed(2)})`);
    castigo += castigoDelRasgo;
  }
  return -castigo;
}

// ── estropear una canción real: los controles negativos de la nota ──
function azarSembrado(semilla) { let estado = semilla >>> 0; return () => { estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0; return estado / 4294967296; }; }
function barajar(lista, azar) { for (let indice = lista.length - 1; indice > 0; indice -= 1) { const otro = Math.floor(azar() * (indice + 1)); [lista[indice], lista[otro]] = [lista[otro], lista[indice]]; } return lista; }
const ESTROPEOS = {
  'alturas barajadas': (grabacion, voz, azar) => {
    const copia = JSON.parse(JSON.stringify(grabacion));
    const notas = copia.porCompas.flatMap((fila) => (fila.notas && fila.notas[voz]) || []);
    const alturas = barajar(notas.map((nota) => nota[1]), azar);
    notas.forEach((nota, indice) => { nota[1] = alturas[indice]; });
    return copia;
  },
  'un compás en bucle': (grabacion, voz) => {
    const copia = JSON.parse(JSON.stringify(grabacion));
    const conNotas = copia.porCompas.filter((fila) => fila.notas && fila.notas[voz] && fila.notas[voz].length >= 3);
    if (!conNotas.length) return copia;
    const molde = conNotas[Math.floor(conNotas.length / 3)].notas[voz];
    for (const fila of copia.porCompas) if (fila.notas && fila.notas[voz] && fila.notas[voz].length) fila.notas[voz] = JSON.parse(JSON.stringify(molde));
    return copia;
  },
  'compases barajados': (grabacion, voz, azar) => {
    const copia = JSON.parse(JSON.stringify(grabacion));
    const lineas = barajar(copia.porCompas.map((fila) => (fila.notas && fila.notas[voz]) || []), azar);
    copia.porCompas.forEach((fila, indice) => { if (fila.notas) fila.notas[voz] = lineas[indice]; });
    return copia;
  },
};

// ── las canciones de Ravero: la caché del arnés (la más reciente de cada archivo, últimos 6 días) o renders con --notas ──
function grabacionesDeLaCache() {
  const base = path.join(repo, 'reportes/cache/arnes');
  const masReciente = {};
  for (const huella of fs.existsSync(base) ? fs.readdirSync(base) : []) {
    const carpeta = path.join(base, huella);
    if (!fs.statSync(carpeta).isDirectory()) continue;
    for (const archivo of fs.readdirSync(carpeta)) {
      if (!/-entera\.json$/.test(archivo) || !PATRON_DE_CACHE.test(archivo)) continue;
      const ruta = path.join(carpeta, archivo); const fecha = fs.statSync(ruta).mtimeMs;
      if (fecha < Date.now() - 6 * 86400e3) continue;
      if (!masReciente[archivo] || masReciente[archivo].fecha < fecha) masReciente[archivo] = { ruta, fecha };
    }
  }
  const grabaciones = [];
  for (const [archivo, { ruta }] of Object.entries(masReciente).sort()) {
    try { const grabacion = JSON.parse(fs.readFileSync(ruta, 'utf8')); grabaciones.push({ nombre: `${archivo.replace('-entera.json', '')} ${grabacion.cara || ''}`, genero: archivo.split('-')[0], grabacion }); } catch (error) { /* a medio escribir: se salta */ }
  }
  return grabaciones;
}
// Del json de `oido:render --notas` a una grabación mínima: solo lo que SUENA en ese WAV (los compases que caben en sus segundos).
function grabacionDelRender(informe) {
  const compasesQueSuenan = Math.floor((informe.segundos * informe.bpm) / 240);
  const porCompas = Array.from({ length: compasesQueSuenan }, () => ({ notas: {}, celdas: {}, generadores: {}, seccion: '', pistas: {} }));
  for (const clip of informe.notas) {
    for (const [pasoEnElClip, altura, duracion, fuerza] of clip.notas) {
      const compas = clip.inicio + Math.floor(pasoEnElClip / 16);
      if (compas < 0 || compas >= compasesQueSuenan) continue;
      (porCompas[compas].notas[clip.pista] = porCompas[compas].notas[clip.pista] || []).push([pasoEnElClip % 16, altura, duracion, fuerza]);
    }
    for (let compas = Math.max(0, clip.inicio); compas < Math.min(compasesQueSuenan, clip.inicio + (clip.compases || 1)); compas += 1) {
      if (clip.generador) porCompas[compas].generadores[clip.pista] = clip.generador;
      if (clip.seccion && !porCompas[compas].seccion) porCompas[compas].seccion = String(clip.seccion).toLowerCase();
    }
  }
  const grabacion = { genero: informe.generoPedido, cara: informe.cara, bpm: informe.bpm, porCompas };
  // La escala de la melodía, como hace el corpus real: las 5 clases que cubren el 90 % de sus notas o, si no, las 7 más usadas.
  const voz = (melodia.medir(grabacion) || {}).voz;
  const cuentaPorClase = new Array(12).fill(0); let totalDeNotas = 0;
  for (const fila of porCompas) for (const nota of fila.notas[voz] || []) { cuentaPorClase[((nota[1] % 12) + 12) % 12] += 1; totalDeNotas += 1; }
  const clasesOrdenadas = cuentaPorClase.map((cuenta, clase) => ({ cuenta, clase })).sort((a, b) => b.cuenta - a.cuenta);
  const cincoCubren = clasesOrdenadas.slice(0, 5).reduce((suma, entrada) => suma + entrada.cuenta, 0) >= 0.9 * totalDeNotas;
  const escalaDeLaMelodia = clasesOrdenadas.slice(0, cincoCubren ? 5 : 7).filter((entrada) => entrada.cuenta > 0).map((entrada) => entrada.clase);
  for (const fila of porCompas) fila.armonia = { melodia: escalaDeLaMelodia };
  return grabacion;
}
function grabacionesDeLosRenders() {
  const grabaciones = [];
  for (const archivo of fs.readdirSync(CARPETA_DE_RENDERS).filter((nombre) => nombre.endsWith('.json')).sort()) {
    const informe = JSON.parse(fs.readFileSync(path.join(CARPETA_DE_RENDERS, archivo), 'utf8'));
    if (!Array.isArray(informe.notas)) { console.log(`  ${archivo}: sin notas (renderizar con --notas)`); continue; }
    grabaciones.push({ nombre: `${archivo.replace('.json', '')} ${informe.cara || ''}`, genero: informe.generoPedido, grabacion: grabacionDelRender(informe) });
  }
  return grabaciones;
}

// ── lo real ──
if (!pop909.disponible()) { console.error('sin POP909: git clone --depth 1 https://github.com/music-x-lab/POP909-Dataset data-raw/pop909/repo'); process.exit(2); }
const popReal = [];
for (const indice of pop909.indices()) { try { const grabacion = pop909.grabacion(indice); if (grabacion && lineaQueCanta(grabacion)) popReal.push(grabacion); } catch (error) { /* canción que no está en 4/4 */ } }
const deRavero = CARPETA_DE_RENDERS ? grabacionesDeLosRenders() : grabacionesDeLaCache();
if (!deRavero.length) console.log('(sin canciones de Ravero: la caché del arnés está vacía o no casa el patrón; `npm run censo -- --genres=pop,soul` la llena)');

if (MODO_FRASE) {
  const medidas = popReal.map((grabacion) => fraseCruzaLaBarra.medir(grabacion)).filter(Boolean);
  console.log(`LA FRASE Y EL COMPÁS en ${medidas.length} melodías de pop real (p10 · p50 · p90)`);
  for (const [campo, titulo] of [['cuartoTiempo', 'compases que atacan en el 4.º tiempo'], ['dibujoRepetido', 'mismo dibujo que el compás anterior'], ['primeraMitad', 'ataques en la 1.ª mitad del compás']]) {
    const valores = medidas.map((medida) => medida[campo]);
    console.log(`  ${titulo.padEnd(40)} ${[0.1, 0.5, 0.9].map((fraccion) => `${Math.round(100 * percentil(valores, fraccion))} %`.padStart(5)).join(' · ')}`);
  }
  for (const { nombre, grabacion } of deRavero) {
    const medida = fraseCruzaLaBarra.medir(grabacion);
    if (medida) console.log(`  ${nombre.padEnd(40)} 4.º tiempo ${Math.round(100 * medida.cuartoTiempo)} % · mismo dibujo ${Math.round(100 * medida.dibujoRepetido)} % · 1.ª mitad ${Math.round(100 * medida.primeraMitad)} %`);
  }
  process.exit(0);
}

if (MODO_JURADOS) {
  const grupos = { 'pop real': popReal.map((grabacion) => lineaQueCanta(grabacion).linea), 'baile celta real': [], 'Bach (soprano)': [] };
  if (reales.disponible()) {
    for (const pieza of reales.bailes({ piezasPorTipo: 120 })) { try { const voz = lineaQueCanta(reales.grabacionDe(pieza.notas, 'celtic', pieza.cara)); if (voz) grupos['baile celta real'].push(voz.linea); } catch (error) { /* abc que no se deja leer */ } }
    for (const pieza of reales.corales()) { try { const voz = lineaQueCanta(reales.grabacionDe(pieza.notas, 'classical', 'coral')); if (voz) grupos['Bach (soprano)'].push(voz.linea); } catch (error) { /* coral demasiado corto */ } }
  } else console.log('(sin thesession, Nottingham o los corales en data-raw/: solo el jurado del pop)');
  const vocesDeRavero = deRavero.map((cancion) => ({ ...cancion, voz: lineaQueCanta(cancion.grabacion) })).filter((cancion) => cancion.voz);
  const JURADOS = [['el pop real', ['pop real']], ['el baile celta real', ['baile celta real']], ['todo lo real junto', ['pop real', 'baile celta real', 'Bach (soprano)']]]
    .filter(([, nombres]) => nombres.every((nombre) => grupos[nombre].length));
  for (const aspecto of ['alturas', 'ritmo']) {
    console.log(`\n══ SORPRESA DE ${aspecto.toUpperCase()} (bits por nota; cada jurado aprende de la mitad par de su repertorio y se mide la impar) ══`);
    for (const [titulo, nombres] of JURADOS) {
      const modelo = modeloVacio();
      for (const nombre of nombres) grupos[nombre].forEach((linea, posicion) => { if (posicion % 2 === 0) aprender(modelo, simbolosDe(linea, aspecto)); });
      console.log(`  jurado: ${titulo}`);
      for (const [nombre, lineas] of Object.entries(grupos)) {
        const bits = lineas.filter((_, posicion) => posicion % 2 === 1).slice(0, 250).map((linea) => sorpresaDe(modelo, linea, aspecto)['sorpresa vs real (bits)']);
        if (bits.length) console.log(`    ${nombre.padEnd(22)} ${String(bits.length).padStart(4)} piezas   p10 ${percentil(bits, 0.1).toFixed(2)} · p50 ${percentil(bits, 0.5).toFixed(2)} · p90 ${percentil(bits, 0.9).toFixed(2)}`);
      }
      const porGenero = {}; const porGenerador = {};
      for (const { genero, grabacion, voz } of vocesDeRavero) {
        const simbolos = simbolosDe(voz.linea, aspecto);
        const bitsDeLaCancion = simbolos.map((_, posicion) => bitsDe(modelo, simbolos, posicion));
        (porGenero[genero] = porGenero[genero] || []).push(mediaDe(bitsDeLaCancion));
        if (!GENEROS_DE_CANCION.test(genero)) continue;
        bitsDeLaCancion.forEach((bits, posicion) => {
          const fila = grabacion.porCompas[Math.floor(voz.linea[posicion + 1].inicio / 16)] || {};
          const generador = String((fila.generadores || {})[voz.medida.voz] || '?').split(':')[0];
          const entrada = porGenerador[generador] || (porGenerador[generador] = { bits: 0, notas: 0 });
          entrada.bits += bits; entrada.notas += 1;
        });
      }
      const todas = Object.values(porGenero).flat();
      if (todas.length) console.log(`    ${'Ravero'.padEnd(22)} ${String(todas.length).padStart(4)} canc.    p10 ${percentil(todas, 0.1).toFixed(2)} · p50 ${percentil(todas, 0.5).toFixed(2)} · p90 ${percentil(todas, 0.9).toFixed(2)}`);
      if (todas.length) console.log(`      por género: ${Object.entries(porGenero).sort().map(([genero, valores]) => `${genero} ${mediaDe(valores).toFixed(1)}`).join(' · ')}`);
      if (Object.keys(porGenerador).length) console.log(`      por generador (géneros de canción): ${Object.entries(porGenerador).sort((a, b) => b[1].notas - a[1].notas).map(([generador, entrada]) => `${generador} ${(entrada.bits / entrada.notas).toFixed(2)} (${entrada.notas} notas)`).join(' · ')}`);
    }
  }
  console.log('\nLectura: si lo real de OTRO repertorio también sale alto con un jurado, la cifra de Ravero puede ser idioma y no defecto;');
  console.log('lo que queda por encima del p90 de lo real con los tres jurados es lo que hay que mirar (y oír).');
  process.exit(0);
}

// ── la nota: el modelo aprende de la mitad del pop real; las franjas y el control salen de canciones que NO ha visto ──
const modeloDelPop = modeloVacio();
popReal.forEach((grabacion, posicion) => { if (posicion % 2 === 0) aprender(modeloDelPop, simbolosDe(lineaQueCanta(grabacion).linea)); });
const noVistas = popReal.filter((_, posicion) => posicion % 2 === 1).slice(0, Number(process.env.CONTROL || 150));
const franjas = franjasDe(noVistas.filter((_, posicion) => posicion % 2 === 0).map((grabacion) => rasgosDe(grabacion, modeloDelPop)).filter(Boolean));
const deControl = noVistas.filter((_, posicion) => posicion % 2 === 1);
console.log(`pop real: ${popReal.length} melodías · modelo con ${Math.ceil(popReal.length / 2)} · franjas con ${Math.ceil(noVistas.length / 2)} · control con ${deControl.length}\n`);
console.log('FRANJAS DE LO REAL                        p10    p50    p90');
for (const [nombre, franja] of Object.entries(franjas)) console.log(`  ${nombre.padEnd(36)} ${franja.p10.toFixed(2).padStart(6)} ${franja.p50.toFixed(2).padStart(6)} ${franja.p90.toFixed(2).padStart(6)}`);

const notasReales = deControl.map((grabacion) => notaDe(rasgosDe(grabacion, modeloDelPop), franjas));
console.log(`\nCONTROL NEGATIVO  real sin tocar: nota mediana ${percentil(notasReales, 0.5).toFixed(2)} (p10 ${percentil(notasReales, 0.1).toFixed(2)})`);
let controlRoto = false;
for (const [nombre, estropear] of Object.entries(ESTROPEOS)) {
  let ganaLaReal = 0; const notasEstropeadas = [];
  deControl.forEach((grabacion, posicion) => {
    const rasgosEstropeada = rasgosDe(estropear(grabacion, lineaQueCanta(grabacion).medida.voz, azarSembrado(1000 + posicion)), modeloDelPop);
    const notaEstropeada = rasgosEstropeada ? notaDe(rasgosEstropeada, franjas) : -99;
    notasEstropeadas.push(notaEstropeada);
    if (notasReales[posicion] > notaEstropeada) ganaLaReal += 1;
  });
  const basta = ganaLaReal >= 0.85 * deControl.length;
  if (!basta) controlRoto = true;
  console.log(`  ${basta ? '✓' : '✗'} ${nombre.padEnd(22)} nota media ${mediaDe(notasEstropeadas).toFixed(2)} · la real gana en ${ganaLaReal}/${deControl.length}`);
}
if (controlRoto) { console.log('\n✗ la nota no separa lo real de lo estropeado: no vale para puntuar nada.'); process.exit(1); }

const filas = [];
const fueraPorRasgo = {};
for (const { nombre, genero, grabacion } of deRavero) {
  const rasgos = rasgosDe(grabacion, modeloDelPop);
  if (!rasgos) continue;
  const fueraDeFranja = [];
  filas.push({ nombre, genero, nota: notaDe(rasgos, franjas, fueraDeFranja), fueraDeFranja });
  for (const [rasgo, franja] of Object.entries(franjas)) {
    const cuenta = fueraPorRasgo[rasgo] || (fueraPorRasgo[rasgo] = { bajo: 0, alto: 0, valores: [] });
    cuenta.valores.push(rasgos[rasgo]);
    if (rasgos[rasgo] < franja.p10) cuenta.bajo += 1; else if (rasgos[rasgo] > franja.p90) cuenta.alto += 1;
  }
}
if (filas.length) {
  console.log(`\nRAVERO — ${filas.length} canciones${CARPETA_DE_RENDERS ? ` de ${CARPETA_DE_RENDERS}` : ' de la caché del arnés'} · nota mediana ${percentil(filas.map((fila) => fila.nota), 0.5).toFixed(2)} (pop real ${percentil(notasReales, 0.5).toFixed(2)})`);
  console.log('  rasgo                                mediana · real p50 · % bajo p10 · % sobre p90');
  for (const [rasgo, cuenta] of Object.entries(fueraPorRasgo)) {
    const fuera = (cuenta.bajo + cuenta.alto) / filas.length;
    console.log(`  ${rasgo.padEnd(36)} ${percentil(cuenta.valores, 0.5).toFixed(2).padStart(6)} · ${franjas[rasgo].p50.toFixed(2).padStart(6)} · ${String(Math.round((100 * cuenta.bajo) / filas.length)).padStart(3)} % · ${String(Math.round((100 * cuenta.alto) / filas.length)).padStart(3)} %${fuera > 0.4 ? '  ◀' : ''}`);
  }
  console.log('\n  nota   canción');
  for (const fila of filas.sort((a, b) => a.nota - b.nota)) console.log(`  ${fila.nota.toFixed(2).padStart(6)}  ${fila.nombre.padEnd(34)}${GENEROS_DE_CANCION.test(fila.genero) ? '' : '(no es género de canción: la nota no le vale) '}${fila.fueraDeFranja.slice(0, 4).join(' · ')}`);
}
