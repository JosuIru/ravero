/**
 * Tests de rasgos-de-las-cartas.js sobre EJEMPLOS REALES de docs/caras/cartas (sin navegador).
 *   node --test scripts/lib/rasgos-de-las-cartas.test.js      (npm run test:cartas)
 * Cada caso fija una frase tal cual la escribe una carta y lo que tiene que salir de ella —incluido lo que NO debe
 * salir: un parser que convierte «0 cambios de función armónica» en «el pad toca en el paso 0» acusa al motor de algo
 * que la carta no dice.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const rasgos = require('./rasgos-de-las-cartas');

const sinTexto = (comprobaciones) => comprobaciones.map(({ texto, ignorados, ...resto }) => resto);
const de = (dimension, valor, medida = '', regla = '') => sinTexto(rasgos.normalizarRasgo({ dimension, regla, medida, valor }).comprobaciones);
const rasgoReal = (genero, cara, dimension, indice = 0) => rasgos.rasgosDeLaCara(genero, cara).filter((rasgo) => rasgo.dimension === dimension)[indice];

test('las 503 caras se leen y cada rasgo sale con comprobaciones o con la razón de no medirlo', () => {
  const caras = rasgos.leerTodas();
  // 511 → 501 (2026-10-29): disco, hardrock, lofi y hardcore eran calcos de otro género (32 caras); sus cartas son ahora las de sus 22 caras propias.
  // 501 → 502 (2026-11-21): la cara «descontrol» de hardtechno, con su carta propia.
  assert.equal(caras.length, 503);   // +1 (2026-11-22): neo-rave de hardtechno
  for (const ficha of caras) {
    for (const rasgo of ficha.rasgos) {
      assert.ok(rasgo.comprobaciones.length > 0 || typeof rasgo.noMedible === 'string', `${ficha.genero}/${ficha.cara} ${rasgo.dimension}`);
      for (const comprobacion of rasgo.comprobaciones) assert.ok(comprobacion.tipo && comprobacion.texto, JSON.stringify(comprobacion));
    }
  }
});

test('house/deep: tempo, bombo a negras, shuffle, armonía y timbre', () => {
  assert.deepEqual(sinTexto(rasgoReal('house', 'deep', 'tempo').comprobaciones), [{ tipo: 'tempo', min: 118, max: 122, alternativas: undefined }]);
  const [bombo, shuffle] = rasgos.rasgosDeLaCara('house', 'deep').filter((rasgo) => rasgo.dimension === 'bateria');
  // «sin huecos» (12-26): que no falte ninguna negra; el remate con un golpe de más no es un hueco. Sin esa frase, rejilla exacta.
  assert.deepEqual(sinTexto(bombo.comprobaciones), [{ tipo: 'pasos', pieza: 'kick', alternativas: [[0, 4, 8, 12]], fraccion: 0.9 }]);
  assert.deepEqual(de('bateria', 'kick X...X...X...X...'), [{ tipo: 'rejilla', pieza: 'kick', patrones: ['X...X...X...X...'], fraccion: 0.5 }]);
  assert.deepEqual(sinTexto(shuffle.comprobaciones), [{ tipo: 'swing', min: 54, max: 58 }]);
  assert.deepEqual(sinTexto(rasgoReal('house', 'deep', 'armonia').comprobaciones), [
    { tipo: 'clasesPorAcorde', minClases: 4, fraccion: 0.6 },
    { tipo: 'raices', max: 4, ventana: 8 },
  ]);
  assert.deepEqual(sinTexto(rasgoReal('house', 'deep', 'timbre').comprobaciones), [
    { tipo: 'timbre', pistas: ['chords', 'synth_stab'], permitidos: ['rhodes', 'dark-chord', 'pad', 'organ', 'epiano'], fraccion: 0.5 },
    { tipo: 'timbreProhibido', pistas: null, prohibidos: ['supersaw'] },
  ]);
});

test('tempo: rango con decimales, alternativa entre paréntesis, proyecciones de clave, y lo que no es BPM', () => {
  assert.deepEqual(de('tempo', '64,5-75 BPM', 'BPM'), [{ tipo: 'tempo', min: 64.5, max: 75, alternativas: undefined }]);
  assert.deepEqual(de('tempo', '85–105 (o 140–150 en medio tiempo)', 'BPM'), [{ tipo: 'tempo', min: 85, max: 105, alternativas: [{ min: 85, max: 105 }, { min: 140, max: 150 }] }]);
  // «real; motor …»: el tempo de la carta es el de la música real; el del motor NO es una alternativa aceptable.
  assert.deepEqual(de('tempo', '~108-120 real; motor 101-110', 'BPM'), [{ tipo: 'tempo', min: 108, max: 120, alternativas: undefined }]);
  assert.equal(de('tempo', 'C32: 185–220 · C16: 92–110', 'BPM')[0].alternativas.length, 2);
  assert.deepEqual(de('tempo', '≈3-4,5 s por ciclo', 'duración del ciclo de 12 corcheas'), []);
  assert.deepEqual(de('tempo', '≈80-110', 'negra con puntillo/min'), []);
});

test('swing: % MPC, razón 0,xx y cantidad de swing por debajo de 50', () => {
  assert.deepEqual(de('bateria', 'swing ≥0,62; snare 4 y 12', 'rejilla + swing'), [
    { tipo: 'swing', min: 62, max: 100 },
    { tipo: 'pasos', pieza: 'snare', alternativas: [[4, 12]], minPasos: undefined, fraccion: 0.5 },
  ]);
  const [cantidad] = de('bateria', '0-10 %', 'swing del compás', 'swing');
  assert.equal(cantidad.min, 50);
  assert.equal(cantidad.max, 51.5);
});

test('batería: listas de pasos, número suelto como paso, recuentos y lo que no es ninguna de las dos cosas', () => {
  assert.deepEqual(de('bateria', 'kick 0,4,8,12; clap 4 y 12; hihat 2,6,10,14', 'rejilla').map((c) => [c.pieza, c.alternativas]), [
    // El charles que lleva el tiempo es charles o ride (2026-11-21: en el estribillo la banda pasa el tiempo al ride).
    ['kick', [[0, 4, 8, 12]]], ['clap', [[4, 12]]], ['hihat|ride', [[2, 6, 10, 14]]],
  ]);
  assert.deepEqual(de('bateria', 'kick 0 (+10); snare 8; build con redoble 4→8→16').map((c) => [c.tipo, c.pieza, c.alternativas]), [
    ['pasos', 'kick', [[0]]], ['pasos', 'snare', [[8]]],
  ]);
  assert.deepEqual(de('bateria', 'kick+snare = 0 golpes/compás en ≥90 % de compases; hihat ≤2/compás'), [
    { tipo: 'golpes', piezas: ['kick', 'snare'], min: 0, max: 0, fraccion: 0.9 },
    { tipo: 'golpes', piezas: ['hihat'], min: -Infinity, max: 2, fraccion: null },
  ]);
  // «hihat 8/16» es «corcheas o semicorcheas», no «8 golpes»; «caja desplazada (7 o 9)» no es alternativa de «4 y 12».
  assert.deepEqual(de('bateria', 'hihat 8/16', 'rejilla'), []);
  assert.deepEqual(de('bateria', 'caja en 4 y 12 + ≥1 caja desplazada (7 o 9)').map((c) => c.alternativas), [[[4, 12]]]);
  assert.deepEqual(de('bateria', 'pasos 2,6,10,14 (≥3 de 4 por compás)', "rejilla 'hihat' (abierto) por compás; pasos con X")[0].minPasos, 3);
  // «kick X…X… (o X……)»: un rasgo con dos dibujos válidos, no dos rasgos.
  assert.deepEqual(de('bateria', 'kick X.........X..... (o X......X..X.....); snare 4 y 12 vel ≥110')[0].patrones, ['X.........X.....', 'X......X..X.....']);
});

test('«kick nunca en 4 y 12» prohíbe pasos; el rango de swing puede ir delante de la palabra', () => {
  assert.deepEqual(de('bateria', 'kick nunca en 4 y 12', "rejilla 'kick' de 16 pasos en groove/peak"), [{ tipo: 'pasos', pieza: 'kick', alternativas: [[4, 12]], nunca: true, fraccion: 0.9 }]);
  assert.deepEqual(de('bateria', '56-62 % (el swing de la MPC/Akai es la esencia del garage)', 'desplazamiento medio de los pasos impares (semicorcheas de contratiempo) respecto a la rejilla recta, en % MPC'), [{ tipo: 'swing', min: 56, max: 62 }]);
});

test('frases que NO son pasos: «0 cambios», «compás 1: X en 8», «1 raíz», «o 16avos rodantes»', () => {
  assert.deepEqual(de('armonia', 'drone ≥90 % de compases; 0 cambios de función armónica', 'pc tónica y 5ª sostenidas en pad/drone'), []);
  assert.deepEqual(de('bateria', 'compás 1: X en 8; compás 2: X en 8 o 12', 'rejilla snare de 16 pasos, ciclo de 2 compases'), []);
  // «b2 presente» sí se lee desde el 12-18 (clase que tiene que sonar); «1 raíz ≥32 compases» no es un paso.
  assert.deepEqual(de('armonia', '≤3 clases; b2 presente; 1 raíz ≥32 compases', 'clases de altura del acorde/pad'), [{ tipo: 'clasesPresentes', pistas: ['*'], clases: [1], fraccion: 0.75, conBajo: true }]);
  assert.deepEqual(de('bajo', 'contratiempos 2,6,10,14 o 16avos rodantes'), []);
});

test('armonía en castellano: cuántos acordes, tonalidad, notas de la escala y clases que suenan (12-18)', () => {
  assert.deepEqual(de('armonia', '≤2 acordes por 8 compases'), [{ tipo: 'raices', max: 2, min: undefined, ventana: 8 }]);
  assert.deepEqual(de('armonia', '3-4 raíces por 8 compases'), [{ tipo: 'raices', max: 4, min: 3, ventana: 8 }]);
  assert.deepEqual(de('armonia', '≥2 acordes distintos por 4 compases'), [{ tipo: 'raices', max: Infinity, min: 2, ventana: 4 }]);
  assert.deepEqual(de('armonia', 'misma raíz ≥8 compases seguidos'), [{ tipo: 'raices', max: 1, ventana: 8 }]);
  assert.deepEqual(de('armonia', '≤1 cambio de acorde cada 4 compases'), [{ tipo: 'raices', max: 2, ventana: 4 }]);
  assert.deepEqual(de('armonia', '≤2 acordes por sección en ≥70 %'), [{ tipo: 'raices', max: 2, porSeccion: true, fraccion: 0.7 }]);
  assert.equal(de('armonia', '≥2 raíces por sección de 16 compases').length, 0);   // un suelo por sección: no se adivina
  assert.deepEqual(de('armonia', 'tónica mayor')[0].escalas.includes('mixolydian'), true);
  assert.deepEqual(de('armonia', 'modo mayor').length, 1);                          // lo lee extraerEscala, no dos veces
  assert.deepEqual(de('armonia', 'menor natural ≥85 % de notas'), [{ tipo: 'clasesDentro', pistas: ['*'], clases: [0, 2, 3, 5, 7, 8, 10], fraccion: 0.85 }]);
  assert.equal(de('armonia', 'menor ≥70 %').length, 0);                              // ¿compases o notas? no se adivina
  assert.deepEqual(de('armonia', '≥90 % de notas diatónicas')[0].clases, 'escala');
  assert.deepEqual(de('armonia', 'aparecen 1 y 6 semitonos en ≥1 de cada 2 compases')[0].clases, [1, 6]);
  assert.equal(de('armonia', 'aparecen 1 o 2 semitonos sobre la raíz').length, 0);  // «o»: cualquiera de las dos, no las dos
});

test('melodía en castellano: intervalos, alturas por compás, ámbito, registro de todo y si canta el lead (12-18)', () => {
  const intervalos = (valor, medida = 'intervalos del lead') => de('melodia', valor, medida).filter((comprobacion) => comprobacion.tipo === 'intervalos');
  assert.deepEqual(intervalos('≥60 % de grados conjuntos'), [{ tipo: 'intervalos', pistas: ['lead'], semitonos: [1, 2], sinRepetidas: true, sentido: '≥', fraccion: 0.6 }]);
  assert.deepEqual(intervalos('≥70 % de intervalos ≤2 semitonos')[0].semitonos, [0, 1, 2]);
  assert.deepEqual(intervalos('≥70 % conjuntos; ámbito ≤ 13', '% de intervalos ≤2 semitonos; ámbito')[0].semitonos, [0, 1, 2]);   // canto llano: manda la medida
  assert.deepEqual(intervalos('≥40 % de intervalos de 7 o 12 semitonos')[0].semitonos, [7, 12]);
  assert.deepEqual(intervalos('≥20 % de intervalos ascendentes ≥8 semitonos')[0], { tipo: 'intervalos', pistas: ['lead'], semitonos: { desde: 8 }, ascendentes: true, sentido: '≥', fraccion: 0.2 });
  assert.deepEqual(intervalos('≥20 % intervalos de semitono')[0].semitonos, [1]);
  assert.deepEqual(intervalos('saltos ≥5.ª en ≥20 %')[0].semitonos, { desde: 7 });
  assert.equal(intervalos('3-7 semitonos', 'intervalo entre voces simultáneas').length, 0);   // armonía entre voces, no melodía
  assert.deepEqual(de('melodia', '≤3 clases de altura por compás', 'lead'), [{ tipo: 'alturasPorCompas', pistas: ['lead'], max: 3, fraccion: 0.8 }]);
  assert.equal(de('melodia', '≤3', 'alturas distintas en lead por 8 compases').length, 0);
  assert.deepEqual(de('melodia', 'rango ≤1,5 octavas', 'notas de lead'), [{ tipo: 'ambito', pistas: ['lead'], min: 0, max: 18, ventana: 4 }]);
  assert.deepEqual(de('melodia', 'ámbito 12–20 semitonos', 'ámbito del lead')[0], { tipo: 'ambito', pistas: ['lead'], min: 12, max: 20, ventana: 4 });
  assert.deepEqual(de('melodia', '≤13 semitonos', 'rango MIDI del lead por compás')[0].ventana, 1);
  assert.deepEqual(de('melodia', 'ámbito ≥ 9ª', 'notas del lead')[0].min, 13);
  assert.equal(de('melodia', '≥7 semitonos', 'altura media del primer cuarto de la frase − último cuarto').length, 0);
  assert.deepEqual(de('melodia', 'melodía con rango ≥7 st', 'notas de melodía/arp')[0].pistas, ['lead']);
  assert.deepEqual(de('melodia', 'MIDI 45-79', 'altura de todas las notas'), [{ tipo: 'registro', pistas: ['*'], min: 45, max: 79, media: false, fraccion: 0.8 }]);
  assert.deepEqual(de('melodia', 'lead ausente ≥50 % de compases', 'notas de lead'), [{ tipo: 'presencia', pistas: ['lead'], ambito: 'cancion', min: 0, max: 0.5 }]);
  // «no-pad» niega la pista: «notas en pistas melódicas no-pad» no cuenta el pad.
  assert.equal(de('melodia', '1-3 ataques/compás', 'notas en pistas melódicas no-pad')[0].pistas.includes('pad'), false);
});

test('bajo: ataques, registro, fuera de tiempos y pasos con alternativa', () => {
  const lisergica = rasgoReal('orbita', 'orbita-lisergica', 'bajo');
  assert.deepEqual(sinTexto(lisergica.comprobaciones), [
    { tipo: 'timbre', pistas: ['bass'], permitidos: ['acid'], fraccion: 0.5 },
    { tipo: 'fueraDeTiempos', pistas: ['bass'], pasos: [0, 4, 8, 12], min: 1, max: 1 },
    { tipo: 'ataques', pistas: ['bass'], min: 9, max: 12, media: false },
  ]);
  // «≥1 sección»: se mide sección a sección (ska-punk); sin esa coletilla el campo no existe.
  assert.equal(de('bajo', '≥1 sección con 9-12 ataques/compás')[0].algunaSeccion, true);
  assert.deepEqual(de('bajo', 'MIDI 26-43; ≥2 deslizamientos por 4 compases'), [{ tipo: 'registro', pistas: ['bass'], min: 26, max: 43, media: false, fraccion: 0.8 }]);
  // Fracción propia (12-18, bossanova): «en ≥95 % de notas» tras el rango; «de compases» no es esta cuenta y deja el 0,8.
  assert.deepEqual(de('timbre', 'keys MIDI 52-96 en ≥95 % de notas', 'registro de keys'), [{ tipo: 'registro', pistas: ['keys'], min: 52, max: 96, media: false, fraccion: 0.95 }]);
  assert.deepEqual(de('timbre', 'keys MIDI 52-96 en ≥95 % de compases', 'registro de keys').filter((c) => c.tipo === 'registro').map((c) => c.fraccion), [0.8]);
  assert.deepEqual(de('bajo', 'ataques en 0 y 8, o en 0,4,8,12; slap/pizzicato corto', 'bajo')[0].alternativas, [[0, 8], [0, 4, 8, 12]]);
  assert.deepEqual(de('bajo', '≥70 % fuera de 0,4,8,12', 'ataques del bajo'), [{ tipo: 'fueraDeTiempos', pistas: ['bass'], pasos: [0, 4, 8, 12], min: 0.7, max: 1 }]);
});

test('registro y duración: el sujeto tiene que ser una pista («chelo MIDI …» no lo es)', () => {
  assert.deepEqual(de('melodia', 'chelo MIDI 36-67, violín 55-93', 'notas de lead'), []);
  assert.deepEqual(de('melodia', '2-5 ataques/compás; registro MIDI 67-91', 'notas de lead').map((c) => c.tipo), ['ataques', 'registro']);
  assert.deepEqual(de('timbre', 'pad = orbita-shimmer; altura media de keys/arp ≥ MIDI 72', 'bancos')[1], { tipo: 'registro', pistas: ['keys', 'arp'], min: 72, max: Infinity, media: true });
  assert.deepEqual(de('bajo', '≥50 % de notas ≥4 pasos', 'duración'), [{ tipo: 'duracion', pistas: ['bass'], umbral: 4, sentido: '≥', fraccion: 0.5 }]);
});

test('timbre: ids del motor sí, palabras sueltas no', () => {
  assert.deepEqual(de('timbre', 'keys = harp, instrument = violin, strings = cello, arp = flute presentes en ≥50 % de compases', 'bancos').map((c) => [c.pistas[0], c.permitidos[0], c.fraccion]), [
    ['keys', 'harp', 0.5], ['instrument', 'violin', 0.5], ['strings', 'cello', 0.5], ['arp', 'flute', 0.5],
  ]);
  assert.deepEqual(de('timbre', 'lead de lengüeta doble; percusión de dos parches', 'lead'), []);
  assert.equal(rasgos.instrumentoConocido('organo', rasgos.vocabularioDelMotor()), 'organ');   // alias del motor
  assert.equal(rasgos.instrumentoConocido('flauta de madera', rasgos.vocabularioDelMotor()), null);
});

test('timbre sin «=»: pista e id, o el id solo; nunca palabras sueltas ni la pista a secas', () => {
  const resumen = (valor) => de('timbre', valor, 'bancos').map((c) => [c.pistas.length > 3 ? 'cualquiera' : c.pistas.join('/'), c.permitidos.join(','), c.fraccion]);
  assert.deepEqual(resumen('lead vibraphone'), [['lead', 'vibraphone', 0.5]]);
  assert.deepEqual(resumen('keys rhodes/e-piano en ≥60 % de compases'), [['keys', 'rhodes,epiano', 0.6]]);
  assert.deepEqual(resumen('orbita-glass en ≥80 % de compases'), [['cualquiera', 'orbita-glass', 0.8]]);
  assert.deepEqual(resumen('fm-brass-80s'), [['cualquiera', 'fm-brass-80s', 0.25]]);
  // 12-18: «guitarra» a secas es la FAMILIA entera (cualquier guitarra), nunca guitar-spanish (el alias del motor).
  assert.deepEqual(resumen('guitarra en ≥50 % de compases'), [['cualquiera', 'guitar,cuerda-nylon', 0.5]]);
  assert.deepEqual(resumen('flauta de madera'), []);
  assert.deepEqual(resumen('notas ≥8 pasos ≥30 %'), []);
});

test('escala: nombre explícito o trozo que es solo el nombre; «2ª menor» o «mayor ≥70 %» no son escala', () => {
  assert.deepEqual(de('armonia', 'escala major/lydian; ≥1 IV–I cada 8 compases', 'escala')[0].escalas, ['major', 'ionian', 'majorPentatonic', 'pentatonicMajor', 'lydian']);   // 11-24: la pentatónica mayor está DENTRO de la mayor
  assert.deepEqual(de('armonia', 'phrygian; i–bII o pedal', 'escala')[0].escalas, ['phrygian']);
  assert.deepEqual(de('armonia', 'acorde de reposo E (o A por medio) con 2ª menor sobre la tónica', 'escala'), []);
  assert.deepEqual(de('armonia', '4 acordes mayores/relativos; mayor ≥70 %', 'acordes'), []);
});

test('cartaDeLaCara encuentra la cara exacta y devuelve null si no existe', () => {
  assert.equal(rasgos.cartaDeLaCara('house', 'deep').familia, 'club');
  assert.equal(rasgos.cartaDeLaCara('house', 'cara-que-no-existe'), null);
});

test('«intervalos que se mueven» no cuenta las notas repetidas (orbita-portal, 2026-12-26)', () => {
  const comprobacion = rasgos.normalizarRasgo({ dimension: 'melodia', regla: '', medida: 'intervalos melódicos', valor: '≥90 % de los intervalos que se mueven de 7 o 12 semitonos' }).comprobaciones[0];
  assert.deepEqual([comprobacion.tipo, comprobacion.semitonos, comprobacion.sinRepetidas, comprobacion.fraccion], ['intervalos', [7, 12], true, 0.9]);
});

test('clasificar cuenta las 11 familias y todos los rasgos', () => {
  const porFamilia = rasgos.clasificar();
  assert.equal(Object.keys(porFamilia).length, 11);
  const total = Object.values(porFamilia).reduce((suma, fila) => suma + fila.rasgos, 0);
  assert.equal(total, 2204);   // +1 (2026-12-27): carta nueva de raiz-tribal; +10 (2026-12-26): quién conversa con quién en las diez caras de órbita; −1 (2026-12-21): cartas de fusión rehechas; +4 (2026-11-21): los rasgos de la carta de descontrol; +9 (2026-12-18): batida y teclado en tres caras de bossanova; +3 (2026-12-19): registro del teclado de bossanova
  for (const fila of Object.values(porFamilia)) assert.ok(fila.comprobables <= fila.rasgos);
});

test('«verso: … ; estribillo: …» mide cada regla en su sección (rock:power-balada)', () => {
  const rasgo = rasgos.normalizarRasgo({ dimension: 'bateria', regla: 'half-time en el verso, backbeat en el estribillo', medida: 'rejilla',
    valor: 'verso: kick X.........X..... · snare ........X....... (una caja por compás, en el paso 8); estribillo: snare 4,12' });
  assert.deepEqual(rasgo.comprobaciones.map((comprobacion) => [comprobacion.tipo, comprobacion.pieza, comprobacion.seccion]),
    [['rejilla', 'kick', 'verse'], ['rejilla', 'snare', 'verse'], ['pasos', 'snare', 'chorus']]);
  // Con el lector: verso a medio tiempo y estribillo con backbeat cumple; el verso con backbeat no.
  const lector = require('../eval/lectores/cartas-de-idioma');
  const compas = (seccion, kick, snare) => ({ seccion, fase: seccion === 'verse' ? 'groove' : 'peak', bateria: {}, notas: {}, pistas: {}, rejillaBateria: { kick, snare } });
  const cancion = (versoKick, versoSnare) => {
    const porCompas = [...Array(8).fill(0).map(() => compas('verse', versoKick, versoSnare)), ...Array(8).fill(0).map(() => compas('chorus', 'X.......X.X.....', '....X.......X...'))];
    return { porCompas };
  };
  const juzga = (grabacion) => rasgo.comprobaciones.map((comprobacion) => lector.medir(comprobacion, grabacion).estado);
  assert.deepEqual(juzga(cancion('X.........X.....', '........X.......')), ['cumple', 'cumple', 'cumple']);
  assert.deepEqual(juzga(cancion('X.......X.X.....', '....X.......X...')), ['no-cumple', 'no-cumple', 'cumple']);
});

test('el charles que lleva el tiempo es charles o ride; el abierto, el cerrado o el pie, solo charles', () => {
  const pieza = (valor, regla = '') => rasgos.normalizarRasgo({ dimension: 'bateria', regla, medida: 'rejilla', valor }).comprobaciones.map((c) => c.pieza);
  assert.deepEqual(pieza('hihat X.X.X.X.X.X.X.X. (corcheas)'), ['hihat|ride']);
  assert.deepEqual(pieza('hihat 2,6,10,14', 'charles ABIERTO en los contratiempos'), ['hihat']);
  assert.deepEqual(pieza('hihat 4,12', 'el pie del charles en 2 y 4'), ['hihat']);
});

test('timbre en castellano o por familia (12-18): ids reales; lo dudoso sigue sin medir', () => {
  const resumen = (valor, medida = 'timbres') => de('timbre', valor, medida).map((c) => [c.pistas.length > 3 ? 'cualquiera' : c.pistas.join('/'), c.permitidos.join(','), c.fraccion, Boolean(c.deTodos)]);
  assert.deepEqual(resumen('acordeón ≥90 %', 'lead accordion; perc. de pandero'), [['lead', 'accordion-real', 0.9, true]]);
  assert.deepEqual(resumen('acordeón o flauta', 'lead'), [['lead', 'accordion-real,flute,transverse-flute,tin-whistle,panflute,dizi,ney', 0.5, false]]);
  assert.deepEqual(resumen('guitarra eléctrica activa ≥50 % de compases'), [['cualquiera', 'guitar-electric', 0.5, true]]);
  assert.deepEqual(resumen('violin + cello + piano-acoustic; ≤4 pistas activas en ≥80 % de compases').length, 3);   // «+» es Y: una por instrumento
  assert.deepEqual(resumen('trumpet y trombone en ≥70 % de compases').map((fila) => fila[1]), ['trumpet', 'trombone']);
  assert.deepEqual(resumen('pluck lead, fm-bell arp'), [['lead', 'pluck', 0.5, false], ['arp', 'fm-bell', 0.5, false]]);
  assert.deepEqual(resumen('vibraphone o piano en keys/lead'), [['keys/lead', 'vibraphone,piano-acoustic', 0.5, false]]);
  assert.deepEqual(resumen('cello activo ≥80 % de compases, MIDI 36-64', 'pista strings'), [['strings', 'cello', 0.8, true]]);
  assert.deepEqual(resumen('bajo eléctrico + darbuka'), [['bass', 'bass-electric', 0.5, false]]);   // la darbuka es percusión: no se busca en las melódicas
  assert.deepEqual(resumen('acid, notas ≤2 pasos ≥60 %, deslizamientos', 'pista lead'), [['lead', 'acid', 0.5, false]]);   // la cifra es de las notas, no del timbre
  assert.deepEqual(de('timbre', 'keys = rhodes/clavinet; lead con ≥30 % de notas en corcheas', 'timbre por pista')[0].permitidos, ['rhodes', 'clavinet']);
  assert.deepEqual(de('timbre', 'keys = órgano activo en ≥50 % de compases, notas cortas (≤4 pasos) o sostenidos', 'banco y presencia')[0].permitidos, ['organ']);
  assert.deepEqual(de('timbre', 'pad=industrial-drone y chords=industrial-stab presentes en groove', 'bancos activos').map((c) => [c.pistas[0], c.permitidos[0]]), [['pad', 'industrial-drone'], ['chords', 'industrial-stab']]);
  // Lo que NO se traduce: familias dudosas, un miembro de un «o» que no es del motor, la pista dicha en castellano, cuentas de pistas.
  for (const valor of ['flauta de madera', 'cuerda pulsada + flauta', 'cuerda + percusión de mano', 'guitarra distorsionada presente', 'lengüeta doble presente',
    'voz presente', 'sinte presente', 'pad o vocal-chop activos en ≥80 % de compases', 'keys o guitarra en chords ≥80 %', 'lead guitarra/armónica',
    'bajo con notas que empiezan en paso impar ≥30 %', 'strings-ensemble ≥3 pistas', 'chords con metal o cuerdas', 'sintetizador/pluck']) {
    assert.deepEqual(de('timbre', valor, 'timbres'), [], valor);
  }
  assert.deepEqual(de('timbre', 'lead/instrument = panflute/quena', 'lead'), []);   // «quena» no es del motor: la barra no se parte a medias
});

test('presencia de pista (12-18): activa, silenciosa, sola, en el estribillo', () => {
  const presencia = (valor, medida = 'pistas activas') => de('timbre', valor, medida).map(({ tipo, ...resto }) => (tipo === 'presencia' ? resto : tipo));
  assert.deepEqual(presencia('strings activos ≥70 %'), [{ pistas: ['strings'], ambito: 'cancion', min: 0.7, max: 1 }]);
  assert.deepEqual(presencia('≥70 % de compases', 'pista pad'), [{ pistas: ['pad', 'synth_pad'], ambito: 'cancion', min: 0.7, max: 1 }]);
  assert.deepEqual(presencia('texture/pad activa ≥80 % de compases'), [{ pistas: ['texture', 'pad', 'synth_pad'], ambito: 'cancion', min: 0.8, max: 1 }]);
  assert.deepEqual(presencia('bass, keys, brass, strings silenciosos en ≥90 % de compases; una sola melodía (voz)'), [{ pistas: ['bass', 'keys', 'brass', 'strings'], ambito: 'cancion', min: 0, max: 0.1 }]);
  assert.deepEqual(presencia('solo el lead en ≥80 % de compases'), [{ pistas: ['lead'], soloElla: true, min: 0.8, max: 1, ambito: 'cancion' }]);
  assert.deepEqual(presencia('keys activo en ≥60 % del estribillo con notas de 8-16 pasos'), [{ pistas: ['keys'], seccion: 'chorus', min: 0.6, max: 1 }]);
  assert.deepEqual(presencia('brass activo en estribillos; ataques agrupados'), [{ pistas: ['brass'], seccion: 'chorus', min: 0.5, max: 1 }]);
  assert.deepEqual(presencia('batería: 0 golpes en ≥90 % de compases; bass silencioso; guitar_rhythm activa siempre'),
    [{ pistas: ['bass'], ambito: 'cancion', min: 0, max: 0.1 }, { pistas: ['guitar_rhythm'], ambito: 'cancion', min: 0.9, max: 1 }]);
  // No es presencia: cuentas de pistas, familias, una cifra que es de otra cosa.
  for (const valor of ['≤4 pistas activas en ≥70 % de compases', '≥5 pistas en el clímax; ≤3 en la introducción', '≥2 familias distintas en ≥60 % de secciones', 'pad o vocal-chop activos en ≥80 % de compases']) {
    assert.deepEqual(presencia(valor), [], valor);
  }
  assert.deepEqual(presencia('≥50 % ≥8 pasos', 'duración guitar_rhythm'), []);

  // Con el lector: la sembrada que cumple y la rota, y la pista que no existe cuenta como 0 %, no como «no medible».
  const lector = require('../eval/lectores/cartas-de-idioma');
  const compas = (pistas) => ({ fase: 'groove', notas: {}, rejillaBateria: {}, pistas: Object.fromEntries(pistas.map((pista) => [pista, { notas: 4, volumen: 0.8, muted: false }])) });
  const cancion = (pistas, veces = 10) => ({ porCompas: Array.from({ length: veces }, () => compas(pistas)) });
  const [strings] = de('timbre', 'strings activos ≥70 %', 'timbres');
  assert.equal(lector.medir(strings, cancion(['strings', 'bass'])).estado, 'cumple');
  assert.equal(lector.medir(strings, cancion(['bass'])).estado, 'no-cumple');
  const [sola] = de('timbre', 'solo el lead en ≥80 % de compases', 'pistas activas');
  assert.equal(lector.medir(sola, cancion(['lead'])).estado, 'cumple');
  assert.equal(lector.medir(sola, cancion(['lead', 'chords'])).estado, 'no-cumple');
  assert.equal(lector.medir(sola, cancion(['melody'])).estado, 'cumple');   // la voz que canta cuando lead calla (VOCES_DE_LEAD)
  // El ámbito (12-18): la canción entera, intro incluida; la pista que calla a propósito no cuenta en contra; «de secciones».
  const conFases = (fases) => ({ porCompas: fases.map(([fase, pistas, seccion, silencioBuscado]) => ({ ...compas(pistas), fase, seccion,
    pistas: { ...compas(pistas).pistas, ...(silencioBuscado && { pad: { notas: 0, volumen: 0, muted: false, silencioBuscado: true } }) } })) });
  const [pad] = de('timbre', 'pad ≥60 % compases', 'pistas activas por sección');
  const introSinPad = conFases([...Array(6).fill(['intro', ['bass']]), ...Array(4).fill(['groove', ['pad']])]);
  assert.equal(lector.medir(pad, introSinPad).estado, 'no-cumple');   // 4 de 10 compases: la intro cuenta
  const introCallaAPosta = conFases([...Array(6).fill(['intro', ['bass'], 'intro', true]), ...Array(4).fill(['groove', ['pad']])]);
  assert.equal(lector.medir(pad, introCallaAPosta).estado, 'cumple');   // el silencio buscado se aparta
  const [brass] = de('timbre', 'brass activo en ≥50 % de secciones; organ tenido', 'timbres');
  assert.equal(brass.ambito, 'secciones');
  const porSecciones = (conBrass) => conFases([['groove', conBrass[0] ? ['brass'] : ['bass'], 'verse'], ['groove', ['bass'], 'verse'],
    ['peak', conBrass[1] ? ['brass'] : ['bass'], 'chorus'], ['peak', conBrass[1] ? ['brass'] : ['bass'], 'chorus'], ['groove', ['bass'], 'verse'], ['groove', ['bass'], 'verse']]);
  assert.equal(lector.medir(brass, porSecciones([true, true])).estado, 'cumple');    // verso (1 de 2) y estribillo: 2 de 3 secciones
  assert.equal(lector.medir(brass, porSecciones([false, true])).estado, 'no-cumple'); // solo el estribillo: 1 de 3
});

test('el solista de la vuelta (12-18): la rotación grabada no es timbre ajeno, solo en lo que es del solista', () => {
  const lector = require('../eval/lectores/cartas-de-idioma');
  const compas = () => ({ fase: 'groove', notas: {}, rejillaBateria: {}, pistas: { lead: { notas: 4, volumen: 0.8, muted: false, instrumento: 'pluck', resuelto: { destino: 'pluck' } } } });
  const cancion = (solistaDeLaVuelta) => ({ solistaDeLaVuelta, porCompas: Array.from({ length: 8 }, compas) });
  const delSolista = { tipo: 'timbre', pistas: ['lead'], permitidos: ['supersaw'], fraccion: 0.5, texto: 'lead ∈ {supersaw}' };
  assert.equal(lector.medir(delSolista, cancion('pluck')).estado, 'cumple');
  assert.match(lector.medir(delSolista, cancion('pluck')).cifra, /solista de la vuelta pluck/);
  assert.equal(lector.medir(delSolista, cancion(null)).estado, 'no-cumple');
  assert.equal(lector.medir(delSolista, cancion('hoover')).estado, 'no-cumple');   // rotó a otra voz y suena una tercera: eso sí es ajeno
  assert.equal(lector.medir({ ...delSolista, pistas: ['lead', 'chords'] }, cancion('pluck')).estado, 'no-cumple');
});
