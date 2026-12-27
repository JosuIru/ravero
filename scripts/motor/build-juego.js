#!/usr/bin/env node
/**
 * MÚSICA ADAPTATIVA PARA UN JUEGO, EN CAPAS Y POR NIVELES (SDK de juegos, 2026-09-29/30).
 *
 * Por cada nivel compone UNA canción con el motor y la entrega como capas que suenan siempre en fase
 * (batería, bajo, armonía, melodía) más un estados.json: qué capas suenan en cada estado del juego
 * (calma, tensión, combate) y cuánto se abre el filtro en cada uno. Un niveles.json encadena las
 * canciones: al subir de nivel el juego cambia de canción (y de género) en el compás siguiente.
 * El reproductor es sdk/juego/ravero-adaptativo.js; los juegos, sdk/juego/*.html.
 * Cada capa sale en Ogg Vorbis y, de respaldo, en AAC (.m4a): los iPhone anteriores a iOS 18.4 no
 * descodifican Vorbis y sin respaldo el juego no pasaba de «Cargando la música».
 * Todo sale en dist/juego/, listo para servir o subir a itch.io.
 *
 *   node scripts/motor/build-juego.js                      # el repertorio entero y el cancionero de cada juego
 *   node scripts/motor/build-juego.js --niveles=synthwave:arcade-chase:7,techno::3
 *   node scripts/motor/build-juego.js --solo-pagina        # copia reproductor y demo sin renderizar
 *
 * Cómo: cada capa se renderiza en SU PROCESO con `componer-node.js --solo=<pistas> --grupo`. Misma
 * semilla → misma canción (npm run check:semilla), así que las capas encajan nota a nota. Se recorta
 * el tramo central [desde, desde+bucle) en compases exactos: los primeros y últimos compases llevan
 * la forma de la canción (entrada, cierre) y un bucle de juego necesita material estable.
 *
 * VERSIONES EN LAS DIRECCIONES (2026-09-30). El servidor sirve .js y .css con `Cache-Control:
 * immutable` durante un año (web-deploy/.htaccess: la app principal va con nombres versionados). Los
 * juegos no: el navegador se quedaba para siempre con el primer juegos-comun.js que vio y lo mezclaba
 * con el HTML nuevo → «crearPartida is not a function», lienzo en blanco, Intro no hace nada. Por eso
 * al copiar cada página se le pone a cada script y hoja de estilo `?v=<huella de su contenido>`, y a
 * cada nivel su `version` en niveles.json (el reproductor la arrastra a capas y partitura).
 *
 * Necesita Node ≥ 22 para el audio (node-web-audio-api) y ffmpeg. ~8 min por nivel, uno detrás de
 * otro (en paralelo el portátil pasa de 90 °C). Un nivel ya renderizado se reutiliza salvo --rehacer.
 */
'use strict';
const { createHash } = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const salida = path.join(repo, 'dist', 'juego');

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
// genero:cara:semilla. La cara vacía deja que el motor la sortee con esa semilla.
// EL REPERTORIO (2026-10-01). Eran diez canciones y los nueve juegos las tocaban todas en el mismo
// orden: jugar a dos juegos era oír dos veces el mismo disco, y de un motor de 63 géneros solo se
// enseñaban diez de club. Ahora hay 28 y cada juego tiene SU cancionero (más abajo).
const REPERTORIO_POR_DEFECTO = [
  'reggae:dub:3', 'chillout:triphop:5', 'hiphop:boom-bap:4', 'latin:cumbia:2', 'pop:synthpop:8', 'afrobeats:afro-house:3',
  'funk:classic-funk:6', 'synthwave:arcade-chase:7', 'rock:garage:5', 'disco::4', 'house::4', 'minimal:microhouse:6',
  'techhouse:groove:3', 'fusion:big-beat:3', 'edm:electro:4', 'acid::5', 'breakbeat:bigbeat:2', 'dubstep::3',
  'celtic:reel:3', 'trance::6', 'techno::3', 'goa:full-on:5', 'psytrance::2', 'hardtechno::2',
  'balkanbeats:disko-partizani:2', 'jungle:rollers:4', 'ska:two-tone:3', 'drumandbass::5',
].join(',');
// EL CANCIONERO DE CADA JUEGO, por la `clave` con que el juego llama a crearPartida. Tres reglas:
//  · la primera canción no se repite entre juegos (es la que se oye nada más entrar);
//  · cada juego recibe lo que sabe usar: los que construyen con la melodía (ladrillos, eco, las notas
//    del corredor) no llevan canciones sin capa de melodía; tambores y surf sí (leen batería y bajo);
//  · el build las ordena por tempo: la escalera de cada juego sigue subiendo de velocidad.
// Un juego que no esté aquí recibe el repertorio entero.
const CANCIONERO_DE_CADA_JUEGO = {
  corredor: ['synthwave', 'edm', 'breakbeat', 'celtic', 'psytrance', 'balkanbeats', 'drumandbass'],
  rompeladrillos: ['afrobeats', 'disco', 'fusion', 'acid', 'trance', 'goa', 'hardtechno'],
  serpiente: ['hiphop', 'house', 'techhouse', 'dubstep', 'techno', 'jungle'],
  sombra: ['chillout', 'minimal', 'acid', 'dubstep', 'goa', 'hardtechno', 'jungle'],
  salmon: ['reggae', 'latin', 'disco', 'celtic', 'balkanbeats', 'ska'],
  tabla: ['rock', 'house', 'minimal', 'edm', 'trance', 'psytrance'],
  tambores: ['funk', 'disco', 'fusion', 'breakbeat', 'ska', 'drumandbass'],
  eco: ['pop', 'synthwave', 'techhouse', 'celtic', 'trance', 'goa'],
  surf: ['latin', 'funk', 'house', 'techhouse', 'dubstep', 'techno', 'ska'],
  dj: ['house', 'techhouse', 'edm', 'trance', 'dubstep', 'techno', 'drumandbass'],
  frases: ['pop', 'synthwave', 'reggae', 'techhouse', 'celtic', 'trance', 'goa'],
  // El pinball tiene una mesa por capa: solo canciones con las cuatro (batería, bajo, armonía y melodía).
  pinball: ['disco', 'fusion', 'edm', 'acid', 'breakbeat', 'trance', 'psytrance'],
  // El viaje encadena seis juegos: canciones con melodía, caja y bajo, que es lo que leen entre todos.
  viaje: ['hiphop', 'pop', 'synthwave', 'rock', 'techhouse', 'edm', 'breakbeat', 'celtic', 'goa', 'balkanbeats'],
};
const CON_REPERTORIO_PROPIO = process.argv.some((argumento) => argumento.startsWith('--niveles='));
const NIVELES = valorDeArgumento('niveles', REPERTORIO_POR_DEFECTO).split(',').map((texto) => {
  const [genero, cara, semilla] = texto.split(':');
  return { genero, cara: cara || '', semilla: semilla || '7' };
});
const COMPASES = Number(valorDeArgumento('compases', '32'));
const DESDE = Number(valorDeArgumento('desde', '8'));
const BUCLE = Number(valorDeArgumento('bucle', '16'));
const REHACER = process.argv.includes('--rehacer');
const SOLO_PAGINA = process.argv.includes('--solo-pagina');
// Node con audio real: el de --node, el de RAVERO_NODE_AUDIO o el 22 de nvm si está.
const NODE_CON_AUDIO = valorDeArgumento('node', process.env.RAVERO_NODE_AUDIO
  || [path.join(os.homedir(), '.nvm/versions/node/v22.12.0/bin/node')].find((ruta) => fs.existsSync(ruta))
  || process.execPath);

// Qué pista va a qué capa, por su nombre: la tabla vive en scripts/lib/capa-de-pista.js porque el
// cancionero del Laboratorio de Bolsillo (build-cancionero.js) reparte con la misma.
const { capaDePista } = require('../lib/capa-de-pista.js');

// Los estados de la demo. Cada uno es una mezcla de capas (0 = calla) y el corte del filtro del
// máster en Hz: en calma la música suena LEJOS (filtro cerrado), en combate a pleno. Sin el filtro
// el cambio entre estados era de volumen y apenas se notaba (el usuario, 09-30).
const ESTADOS = {
  calma: { capas: { armonia: 0.9, bajo: 0.5 }, filtro: 650 },
  tension: { capas: { armonia: 0.8, bajo: 0.95, bateria: 0.6 }, filtro: 2400 },
  combate: { capas: { armonia: 0.75, bajo: 1, bateria: 1, melodia: 1 }, filtro: 18000 },
};
const NOMBRE_DE_GENERO = {
  synthwave: 'Synthwave', techno: 'Techno', drumandbass: 'Drum and bass', psytrance: 'Psytrance',
  house: 'House', trance: 'Trance', hardtechno: 'Hard techno', dubstep: 'Dubstep', disco: 'Disco', acid: 'Acid',
  reggae: 'Reggae dub', chillout: 'Trip hop', hiphop: 'Hip hop', latin: 'Cumbia', pop: 'Synthpop', afrobeats: 'Afro house',
  funk: 'Funk', rock: 'Rock de garaje', minimal: 'Minimal', techhouse: 'Tech house', fusion: 'Electro funk', edm: 'Electro',
  breakbeat: 'Big beat', celtic: 'Reel celta', goa: 'Goa', balkanbeats: 'Balkan beats', jungle: 'Jungle', ska: 'Ska',
};

function ejecutar(programa, argumentos, descripcion) {
  const resultado = spawnSync(programa, argumentos, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (resultado.status !== 0) {
    console.error(`✗ ${descripcion}\n${(resultado.stderr || resultado.stdout || '').slice(-2000)}`);
    process.exit(1);
  }
  return resultado.stdout;
}

// LA PARTITURA DEL BUCLE (2026-09-30): qué pista toca en qué paso del tramo que suena en el juego,
// para los juegos que se construyen DESDE la música (obstáculos en los golpes, ladrillos que son las
// notas de la melodía). Cada clip trae `inicioCompas` y sus notas en pasos desde su inicio (16 por
// compás); se queda lo que cae en [DESDE, DESDE+BUCLE) y se cuenta desde el inicio del bucle.
// EL ESCENARIO SALE DE LA CANCIÓN (2026-09-30, formato 2). Además de las notas, la partitura lleva lo
// que un juego necesita para construir su mundo sin analizar nada: género, cara, escala y raíz (el
// tema visual y la afinación de lo que toque el jugador), el instrumento de cada pista y, por compás,
// la raíz del acorde (la nota que más pesa en el bajo) y la energía (cuánto suena, de 0 a 1).
const FORMATO_DE_PARTITURA = 3;
// Formato 3 (2026-09-30): `raiz` es la TÓNICA DE VERDAD de lo que suena. La `raiz` que devuelve el motor
// es la raíz con la que se le PIDIÓ la frase (57, siempre) y no la tonalidad en que acaba la canción:
// un teclado construido sobre ella tocaba fuera de tono (synthwave suena en mi menor, no en la).
const ESCALAS_DE_LA_PARTITURA = {
  minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], minorPentatonic: [0, 3, 5, 7, 10],
};
// La tónica: la nota desde la que la escala declarada recoge más peso de lo que suena (duración de
// bajo y melodía), con el bajo en la tónica como desempate.
function tonicaDe(pistas, capaDePista, escala) {
  const intervalos = ESCALAS_DE_LA_PARTITURA[escala] || ESCALAS_DE_LA_PARTITURA.minor;
  const peso = Array(12).fill(0), pesoDelBajo = Array(12).fill(0);
  for (const [id, notas] of Object.entries(pistas)) {
    const capa = capaDePista(id);
    if (capa === 'bateria') continue;
    for (const nota of notas) {
      const clase = ((nota.midi % 12) + 12) % 12, duracion = Number(nota.duracion) || 1;
      peso[clase] += duracion;
      if (capa === 'bajo') pesoDelBajo[clase] += duracion;
    }
  }
  let mejor = 0, mejorPuntuacion = -Infinity;
  for (let tonica = 0; tonica < 12; tonica += 1) {
    const puntuacion = intervalos.reduce((suma, intervalo) => suma + peso[(tonica + intervalo) % 12], 0) + pesoDelBajo[tonica] * 0.5;
    if (puntuacion > mejorPuntuacion) { mejorPuntuacion = puntuacion; mejor = tonica; }
  }
  return mejor;
}
const PESO_DE_CAPA_EN_LA_ENERGIA = { bateria: 1, melodia: 1.5, bajo: 0.6, armonia: 0.4 };

function compasesDe(pistas, capaDePista) {
  const compases = Array.from({ length: BUCLE }, () => ({ peso: 0, bajo: new Map(), grave: Infinity }));
  for (const [id, notas] of Object.entries(pistas)) {
    const capa = capaDePista(id);
    for (const nota of notas) {
      const compas = compases[Math.min(BUCLE - 1, Math.floor(nota.paso / 16))];
      compas.peso += (PESO_DE_CAPA_EN_LA_ENERGIA[capa] || 0.5) * ((Number(nota.velocidad) || 80) / 127);
      if (capa === 'bajo') compas.bajo.set(nota.midi % 12, (compas.bajo.get(nota.midi % 12) || 0) + (Number(nota.duracion) || 1));
      if (capa === 'armonia') compas.grave = Math.min(compas.grave, nota.midi);
    }
  }
  const pesoMaximo = Math.max(1e-6, ...compases.map((compas) => compas.peso));
  let raizAnterior = 0;
  return compases.map((compas) => {
    const masPesada = [...compas.bajo.entries()].sort((a, b) => b[1] - a[1])[0];
    // Sin bajo en el compás, la nota más grave de la armonía; sin nada, sigue la del compás anterior.
    const raiz = masPesada ? masPesada[0] : Number.isFinite(compas.grave) ? compas.grave % 12 : raizAnterior;
    raizAnterior = raiz;
    return { raiz, energia: Math.round((compas.peso / pesoMaximo) * 100) / 100 };
  });
}

function partituraDe(cancion, capaDePista) {
  const pasoInicial = DESDE * 16;
  const pasoFinal = (DESDE + BUCLE) * 16;
  const pistas = {};
  for (const clip of cancion.pistas) {
    for (const nota of clip.notas || []) {
      const paso = (Number(clip.inicioCompas) || 0) * 16 + (Number(nota.inicio) || 0);
      if (paso < pasoInicial || paso >= pasoFinal) continue;
      (pistas[clip.id] = pistas[clip.id] || []).push({ paso: paso - pasoInicial, midi: nota.midi, duracion: nota.duracion, velocidad: nota.velocidad });
    }
  }
  for (const lista of Object.values(pistas)) lista.sort((a, b) => a.paso - b.paso || a.midi - b.midi);
  return {
    formato: FORMATO_DE_PARTITURA,
    huella: cancion.huella.hash,
    genero: cancion.genero,
    cara: cancion.cara,
    escala: cancion.escala,
    raiz: 60 + tonicaDe(pistas, capaDePista, cancion.escala),     // la tónica real (ver FORMATO_DE_PARTITURA)
    raizPedidaAlMotor: cancion.raiz,
    instrumentos: Object.fromEntries(cancion.pistas.filter((clip) => pistas[clip.id] && clip.instrumento).map((clip) => [clip.id, clip.instrumento])),
    compases: compasesDe(pistas, capaDePista),
    tempo: cancion.tempo,
    pasosPorCompas: 16,
    segundosPorPaso: 60 / cancion.tempo / 4,
    compasesDelBucle: BUCLE,
    capaDePista: Object.fromEntries(Object.keys(pistas).map((id) => [id, capaDePista(id)])),
    pistas,
  };
}

function componerSolo(nivel, rutaJson) {
  const peticion = [`--genero=${nivel.genero}`, `--semilla=${nivel.semilla}`, `--compases=${COMPASES}`, ...(nivel.cara ? [`--cara=${nivel.cara}`] : [])];
  ejecutar(process.execPath, ['--no-warnings', 'scripts/motor/node/componer-node.js', ...peticion, `--json=${rutaJson}`], `componer ${nivel.genero}`);
  return JSON.parse(fs.readFileSync(rutaJson, 'utf8'));
}

// Un nivel renderizado antes de que existiera la partitura: se compone de nuevo (segundos) y solo se
// escribe si la HUELLA coincide con la del audio; si el motor ha cambiado desde el render, la
// partitura no correspondería a lo que suena y se pide --rehacer.
function completarPartitura(nivel, carpeta, manifiesto) {
  const datos = JSON.parse(fs.readFileSync(manifiesto, 'utf8'));
  if (datos.partitura && fs.existsSync(path.join(carpeta, datos.partitura))
    && JSON.parse(fs.readFileSync(path.join(carpeta, datos.partitura), 'utf8')).formato === FORMATO_DE_PARTITURA) return;
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'ravero-partitura-'));
  const cancion = componerSolo(nivel, path.join(temporal, 'cancion.json'));
  fs.rmSync(temporal, { recursive: true, force: true });
  const huellaDelAudio = (String(datos.generadoPor || '').match(/huella (\w+)/) || [])[1];
  if (huellaDelAudio !== cancion.huella.hash) {
    console.warn(`  ⚠ ${nivel.genero}: el motor compone hoy otra canción (${cancion.huella.hash}) que la del audio (${huellaDelAudio}); la partitura se queda como está. Usa --rehacer.`);
    return;
  }
  fs.writeFileSync(path.join(carpeta, 'partitura.json'), JSON.stringify(partituraDe(cancion, capaDePista)));
  datos.partitura = 'partitura.json';
  fs.writeFileSync(manifiesto, JSON.stringify(datos, null, 1));
  console.log(`  ${nivel.genero}: partitura añadida (huella ${cancion.huella.hash} = la del audio)`);
}

// EL RESPALDO EN AAC. De la mezcla original si está (nivel recién renderizado) o del Ogg ya recortado
// (nivel reutilizado: recodificar pierde algo, pero es lo que suena donde si no no sonaría nada).
function codificarRespaldo(origen, destino, filtroDeRecorte) {
  ejecutar('ffmpeg', ['-y', '-loglevel', 'error', '-i', origen, ...(filtroDeRecorte ? ['-af', filtroDeRecorte] : []),
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', destino], `codificar el respaldo ${path.basename(destino)}`);
}

function completarRespaldo(nivel, carpeta, manifiesto) {
  const datos = JSON.parse(fs.readFileSync(manifiesto, 'utf8'));
  const respaldos = {};
  let nuevos = 0;
  for (const [capa, ruta] of Object.entries(datos.capas)) {
    respaldos[capa] = ruta.replace(/\.ogg$/, '.m4a');
    if (fs.existsSync(path.join(carpeta, respaldos[capa]))) continue;
    codificarRespaldo(path.join(carpeta, ruta), path.join(carpeta, respaldos[capa]));
    nuevos += 1;
  }
  if (!nuevos && datos.capasDeRespaldo) return;
  datos.capasDeRespaldo = respaldos;
  fs.writeFileSync(manifiesto, JSON.stringify(datos, null, 1));
  console.log(`  ${nivel.genero}: respaldo AAC añadido (${nuevos} capas)`);
}

const NIVEL_MINIMO_DE_CAPA_DB = -50;
function nivelMedioEnDb(rutaDeAudio) {
  const informe = spawnSync('ffmpeg', ['-hide_banner', '-i', rutaDeAudio, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
  const medida = informe.match(/mean_volume: (-?[\d.]+) dB/);
  return medida ? Number(medida[1]) : 0;
}

// TODAS LAS CANCIONES AL MISMO VOLUMEN (2026-10-01). Con las capas sumadas, el repertorio iba de −4,9
// LUFS (dubstep) a −21,1 (celta): en el corredor, pasar del reel al psytrance era un salto de 15 dB.
// Se mide la suma de las capas y se escribe en el manifiesto la ganancia que la lleva al objetivo; la
// aplica el reproductor. Con tope: lo que falte más allá se queda sin corregir antes que bombear ruido
// o empotrar la canción contra el limitador.
const SONORIDAD_OBJETIVO_LUFS = -12;
const CORRECCION_MAXIMA_DB = 8;
function completarGanancia(carpeta, manifiesto) {
  const datos = JSON.parse(fs.readFileSync(manifiesto, 'utf8'));
  if (Number(datos.ganancia) > 0 && datos.sonoridadObjetivo === SONORIDAD_OBJETIVO_LUFS) return;
  const rutasDeCapas = Object.values(datos.capas).map((ruta) => path.join(carpeta, ruta));
  const entradas = rutasDeCapas.flatMap((ruta) => ['-i', ruta]);
  const informe = spawnSync('ffmpeg', ['-hide_banner', ...entradas, '-filter_complex', `amix=inputs=${rutasDeCapas.length}:normalize=0,ebur128`, '-f', 'null', '-'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stderr || '';
  const medidas = [...informe.matchAll(/^\s+I:\s+(-?[\d.]+) LUFS/gm)];
  if (!medidas.length) { console.warn(`  ⚠ ${path.basename(carpeta)}: no se pudo medir la sonoridad; se queda sin ganancia`); return; }
  const sonoridad = Number(medidas[medidas.length - 1][1]);
  const correccionDb = Math.max(-CORRECCION_MAXIMA_DB, Math.min(CORRECCION_MAXIMA_DB, SONORIDAD_OBJETIVO_LUFS - sonoridad));
  datos.sonoridad = sonoridad;
  datos.sonoridadObjetivo = SONORIDAD_OBJETIVO_LUFS;
  datos.ganancia = Math.round(10 ** (correccionDb / 20) * 1000) / 1000;
  fs.writeFileSync(manifiesto, JSON.stringify(datos, null, 1));
  console.log(`  ${path.basename(carpeta)}: ${sonoridad.toFixed(1)} LUFS → ganancia ${correccionDb >= 0 ? '+' : ''}${correccionDb.toFixed(1)} dB`);
}

const huellaDe = (contenido) => createHash('sha1').update(contenido).digest('hex').slice(0, 10);

// La versión de un nivel: cambia si cambia su manifiesto (otra canción, otras capas, el respaldo).
const versionDeNivel = (manifiesto) => {
  const partitura = path.join(path.dirname(manifiesto), 'partitura.json');
  return huellaDe(Buffer.concat([fs.readFileSync(manifiesto), fs.existsSync(partitura) ? fs.readFileSync(partitura) : Buffer.alloc(0)]));
};

// La carpeta de una canción lleva su género, no su puesto: el puesto es de cada juego, no de la canción.
function construirNivel(nivel, indice) {
  const id = nivel.genero;
  const carpeta = path.join(salida, 'musica', id);
  const manifiesto = path.join(carpeta, 'estados.json');
  if (!REHACER && fs.existsSync(manifiesto)) {
    console.log(`  nivel ${indice + 1} (${nivel.genero}): ya estaba, se reutiliza`);
    completarPartitura(nivel, carpeta, manifiesto);
    completarRespaldo(nivel, carpeta, manifiesto);
    completarGanancia(carpeta, manifiesto);
    return { id, manifiesto: `musica/${id}/estados.json`, version: versionDeNivel(manifiesto), ...JSON.parse(fs.readFileSync(manifiesto, 'utf8')).nivel };
  }
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'ravero-juego-'));
  const peticion = [`--genero=${nivel.genero}`, `--semilla=${nivel.semilla}`, `--compases=${COMPASES}`, ...(nivel.cara ? [`--cara=${nivel.cara}`] : [])];

  // 1. La partitura: qué pistas escriben notas, para repartirlas en capas.
  const rutaJson = path.join(temporal, 'cancion.json');
  ejecutar(process.execPath, ['--no-warnings', 'scripts/motor/node/componer-node.js', ...peticion, `--json=${rutaJson}`], `componer ${nivel.genero}`);
  const cancion = JSON.parse(fs.readFileSync(rutaJson, 'utf8'));
  const pistasPorCapa = {};
  // Solo cuentan las pistas que tocan DENTRO del bucle: una que solo suena en la entrada o el cierre
  // daba una capa muda (la melodía de dubstep salía a −59 dB y el «combate» no añadía nada).
  const tocaEnElBucle = (pista) => (pista.notas || []).some((nota) => {
    const paso = (Number(pista.inicioCompas) || 0) * 16 + (Number(nota.inicio) || 0);
    return paso >= DESDE * 16 && paso < (DESDE + BUCLE) * 16;
  });
  for (const pista of cancion.pistas) {
    if (!tocaEnElBucle(pista)) continue;
    const capa = capaDePista(pista.id);
    (pistasPorCapa[capa] = pistasPorCapa[capa] || new Set()).add(pista.id);
  }
  console.log(`  nivel ${indice + 1}: ${cancion.genero} · cara ${cancion.cara} · ${cancion.tempo} BPM · huella ${cancion.huella.hash}`);

  // 2. Cada capa, en su proceso, y recortada al bucle en compases exactos.
  fs.rmSync(carpeta, { recursive: true, force: true });
  fs.mkdirSync(path.join(carpeta, 'capas'), { recursive: true });
  const segundosPorCompas = (60 / cancion.tempo) * 4;
  const capas = {};
  const capasDeRespaldo = {};
  for (const [capa, pistas] of Object.entries(pistasPorCapa)) {
    const rutaWav = path.join(temporal, `${capa}.wav`);
    process.stdout.write(`    ${capa} (${[...pistas].join(', ')})… `);
    ejecutar(NODE_CON_AUDIO, ['--no-warnings', 'scripts/motor/node/componer-node.js', ...peticion,
      `--solo=${[...pistas].join(',')}`, '--grupo', `--wav=${rutaWav}`], `renderizar la capa ${capa} de ${nivel.genero}`);
    const rutaOgg = path.join(carpeta, 'capas', `${capa}.ogg`);
    // atrim corta a la muestra (un -ss antes de -i puede caer en otro sitio y el bucle se desfasaría).
    const recorte = `atrim=start=${(DESDE * segundosPorCompas).toFixed(6)}:end=${((DESDE + BUCLE) * segundosPorCompas).toFixed(6)},asetpts=N/SR/TB`;
    ejecutar('ffmpeg', ['-y', '-loglevel', 'error', '-i', rutaWav, '-af', recorte, '-c:a', 'libvorbis', '-q:a', '5', rutaOgg], `recortar la capa ${capa}`);
    codificarRespaldo(rutaWav, path.join(carpeta, 'capas', `${capa}.m4a`), recorte);
    // Una capa que no se oye no es una capa: el estado que la «añade» no cambiaría nada (pasó con las
    // melodías de dubstep y drum and bass, a −59 dB, y hubo que quitarlas a mano).
    const nivelMedio = nivelMedioEnDb(rutaOgg);
    if (nivelMedio < NIVEL_MINIMO_DE_CAPA_DB) {
      fs.rmSync(rutaOgg, { force: true }); fs.rmSync(path.join(carpeta, 'capas', `${capa}.m4a`), { force: true });
      console.log(`muda (${nivelMedio.toFixed(0)} dB): se deja fuera`);
      continue;
    }
    capas[capa] = `capas/${capa}.ogg`;
    capasDeRespaldo[capa] = `capas/${capa}.m4a`;
    console.log(`${(fs.statSync(rutaOgg).size / 1024).toFixed(0)} KB · ${nivelMedio.toFixed(0)} dB`);
  }

  // 3. El manifiesto del nivel: solo los estados con capas que existen en esta canción.
  const estados = {};
  for (const [estado, { capas: niveles, filtro }] of Object.entries(ESTADOS)) {
    estados[estado] = { capas: Object.fromEntries(Object.entries(niveles).filter(([capa]) => capas[capa])), filtro };
  }
  const datosDelNivel = { genero: cancion.genero, nombre: NOMBRE_DE_GENERO[cancion.genero] || cancion.genero, cara: cancion.cara, tempo: cancion.tempo };
  fs.writeFileSync(path.join(carpeta, 'partitura.json'), JSON.stringify(partituraDe(cancion, capaDePista)));
  fs.writeFileSync(manifiesto, JSON.stringify({
    partitura: 'partitura.json',
    generadoPor: `Ravero ${cancion.version} · ${cancion.genero} · cara ${cancion.cara} · semilla ${nivel.semilla} · huella ${cancion.huella.hash}`,
    nivel: datosDelNivel,
    tempo: cancion.tempo,
    compasesDelBucle: BUCLE,
    capas,
    capasDeRespaldo,
    estados,
  }, null, 1));
  fs.rmSync(temporal, { recursive: true, force: true });
  completarGanancia(carpeta, manifiesto);
  return { id, manifiesto: `musica/${id}/estados.json`, version: versionDeNivel(manifiesto), ...datosDelNivel };
}

fs.mkdirSync(path.join(salida, 'musica'), { recursive: true });
if (!SOLO_PAGINA) {
  // De la más lenta a la más rápida: quien recorre el repertorio entero también sube de tempo.
  const niveles = NIVELES.map(construirNivel).sort((una, otra) => una.tempo - otra.tempo);
  const cancioneros = {};
  if (!CON_REPERTORIO_PROPIO) {
    for (const [juego, generos] of Object.entries(CANCIONERO_DE_CADA_JUEGO)) {
      const desconocidos = generos.filter((genero) => !niveles.some((nivel) => nivel.id === genero));
      if (desconocidos.length) { console.error(`✗ el cancionero de ${juego} pide canciones que no están en el repertorio: ${desconocidos.join(', ')}`); process.exit(1); }
      cancioneros[juego] = niveles.filter((nivel) => generos.includes(nivel.id)).map((nivel) => nivel.id);
    }
  }
  fs.writeFileSync(path.join(salida, 'musica', 'niveles.json'), JSON.stringify({ niveles, cancioneros }, null, 1));
  console.log(`✓ ${niveles.length} canciones: ${niveles.map((nivel) => nivel.nombre).join(' → ')}`);
  for (const [juego, ids] of Object.entries(cancioneros)) console.log(`  ${juego.padEnd(15)} ${ids.join(' → ')}`);
}
// El reproductor y los juegos, al lado. Cada página pide sus scripts y estilos con ?v=<huella>.
const origenDePaginas = path.join(repo, 'sdk', 'juego');
const archivosDePagina = fs.readdirSync(origenDePaginas).filter((nombre) => /\.(html|js|css)$/.test(nombre));
const huellaDeArchivo = {};
for (const nombre of archivosDePagina.filter((candidato) => /\.(js|css)$/.test(candidato))) {
  huellaDeArchivo[nombre] = huellaDe(fs.readFileSync(path.join(origenDePaginas, nombre)));
}
for (const nombre of archivosDePagina) {
  if (!nombre.endsWith('.html')) { fs.copyFileSync(path.join(origenDePaginas, nombre), path.join(salida, nombre)); continue; }
  const pagina = fs.readFileSync(path.join(origenDePaginas, nombre), 'utf8')
    .replace(/\b(src|href)="([\w.-]+\.(?:js|css))"/g, (todo, atributo, archivo) => (huellaDeArchivo[archivo] ? `${atributo}="${archivo}?v=${huellaDeArchivo[archivo]}"` : todo))
    // El menú común del sitio vive en la raíz (menu-ravero.js): misma huella para esquivar la caché de un año.
    .replace('src="../idioma-ravero.js"', `src="../idioma-ravero.js?v=${huellaDe(['idioma-ravero.js', 'idiomas/textos-web.js', 'idiomas/textos-juegos.js'].map((archivo) => fs.readFileSync(path.join(repo, archivo), 'utf8')).join(''))}"`)
    .replace('src="../menu-ravero.js"', `src="../menu-ravero.js?v=${huellaDe(fs.readFileSync(path.join(repo, 'menu-ravero.js')))}"`);
  fs.writeFileSync(path.join(salida, nombre), pagina);
}
// El reproductor para Godot, al lado (se descarga desde la web de los juegos).
fs.mkdirSync(path.join(salida, 'godot'), { recursive: true });
for (const archivo of fs.readdirSync(path.join(repo, 'sdk', 'godot'))) fs.copyFileSync(path.join(repo, 'sdk', 'godot', archivo), path.join(salida, 'godot', archivo));
console.log(`✓ dist/juego/ — reproductor, menú y juegos copiados (${Object.entries(huellaDeArchivo).map(([nombre, huella]) => `${nombre}?v=${huella}`).join(', ')})`);
