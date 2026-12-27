/**
 * LA VARIACIÓN DE LA FIGURA — cada canción toca la figura de su cara a su manera (2026-10-30).
 * ============================================================================
 * El usuario: «hemos de mejorar la variación en las caras para que no suenen todas a la misma canción: frases de
 * bajos, melodías…». Medido con auditoria-de-caras (3 canciones por cara fijada): el dibujo del bajo, idéntico en las
 * tres canciones en 187 de 502 caras; en techno y minimal, en todas.
 *
 * Dos lectores, los dos en tiempo de canción:
 *   · figurasDeLaCancion(figura, aleatorio, permitidos) — las figuras de club de riff-de-bajo-de-cancion.js (bajistas
 *     de la rueda y figuras de cara de house): [pregunta, respuesta], dos compases.
 *   · pasosDeLaCancion(genero, pasos, compasIndex) — el sub a contratiempo de techno y minimal (TechnoSubOffbeat, en
 *     refresh-managed-clip-midi).
 * Se cuelga de window.RiffDeBajoDeCancion (cargado antes): sin global nuevo.
 */
(function () {
  'use strict';

  const azar = () => window.StrudelPatterns;

  // LA FIGURA DE LA CARA, TOCADA POR ESTA CANCIÓN (2026-10-30, el usuario: «hemos de mejorar la variación en las caras
  // para que no suenen todas a la misma canción: frases de bajos…»). Medido con auditoria-de-caras (3 canciones por
  // cara): el dibujo del bajo, idéntico en las tres en 187 de 502 caras. Las figuras de club son el IDIOMA de la cara (el
  // contratiempo, las octavas de disco, la síncopa de Chicago), y un bajista no toca dos temas igual dentro de su idioma:
  // deja las notas fuertes y juega con las débiles. Aquí: las notas acentuadas de la figura (desvío > −8) son el ancla y
  // no se tocan; sobre las débiles, dos gestos sembrados por canción —adelantar o retrasar una semicorchea, quitarla,
  // meter un fantasma junto a un golpe fuerte, cambiarle el color (raíz ↔ octava, quinta)—. Y el segundo compás de cada
  // pareja es la RESPUESTA, con un gesto más: la frase dura dos compases en vez de un compás clonado.
  const ES_ANCLA = ([, , , desvio]) => desvio > -8;
  function variarFigura(figura, aleatorio, gestos, permitidos) {
    let notas = figura.map((golpe) => golpe.slice());
    const ocupado = () => new Set(notas.map(([paso]) => paso));
    const debiles = () => notas.map((golpe, indice) => indice).filter((indice) => !ES_ANCLA(notas[indice]));
    const GESTOS = {
      mover() {
        const candidatas = debiles(); if (!candidatas.length) return;
        const indice = candidatas[Math.floor(aleatorio() * candidatas.length)];
        const destino = notas[indice][0] + (aleatorio() < 0.5 ? -1 : 1);
        if (destino >= 0 && destino < 16 && !ocupado().has(destino)) notas[indice][0] = destino;
      },
      quitar() {
        const candidatas = debiles(); if (!candidatas.length || notas.length <= 4) return;   // una figura de cuatro ya es el esqueleto
        notas.splice(candidatas[Math.floor(aleatorio() * candidatas.length)], 1);
      },
      fantasma() {
        const anclas = notas.filter(ES_ANCLA); if (!anclas.length) return;
        const ancla = anclas[Math.floor(aleatorio() * anclas.length)];
        const paso = ancla[0] + (aleatorio() < 0.6 ? -1 : 1);
        if (paso >= 0 && paso < 16 && !ocupado().has(paso)) notas.push([paso, aleatorio() < 0.5 ? 'r' : 'o', 1, -14]);
      },
      // El color sube una raíz débil a la octava o a la quinta; una octava nunca baja (en disco ES el idioma).
      color() {
        const candidatas = debiles().filter((indice) => notas[indice][1] === 'r'); if (!candidatas.length) return;
        notas[candidatas[Math.floor(aleatorio() * candidatas.length)]][1] = aleatorio() < 0.7 ? 'o' : 'q';
      },
      // La quinta de paso: una octava débil se vuelve quinta (el bajo de disco la usa para caminar sin sumar notas).
      quintaDePaso() {
        const candidatas = debiles().filter((indice) => notas[indice][1] === 'o'); if (!candidatas.length) return;
        notas[candidatas[Math.floor(aleatorio() * candidatas.length)]][1] = 'q';
      },
    };
    // Solo los gestos que se pueden hacer: una figura toda de anclas (el contratiempo puro) solo admite el fantasma.
    const deLaFigura = Array.isArray(permitidos) && permitidos.length ? permitidos : Object.keys(GESTOS);
    for (let vez = 0; vez < gestos; vez += 1) {
      const posibles = debiles().length ? deLaFigura.filter((gesto) => gesto in GESTOS) : deLaFigura.filter((gesto) => gesto === 'fantasma');
      if (!posibles.length) break;
      GESTOS[posibles[Math.floor(aleatorio() * posibles.length)]]();
    }
    return notas.sort((a, b) => a[0] - b[0]);
  }
  // A = la figura de la canción (dos gestos sobre la de la cara); B = su respuesta (un gesto más sobre A).
  function figurasDeLaCancion(figura, aleatorio, permitidos) {
    if (!figura) return null;
    const pregunta = variarFigura(figura, aleatorio, 2, permitidos);
    const pareja = [pregunta, variarFigura(pregunta, aleatorio, 1, permitidos)];
    // LA VUELTA (2026-12-05, juez de caras: en deep y disco-house el bajo no estrenaba nada desde el compás 57 y seguía
    // 60 compases más). Un bajista no toca la segunda mitad del tema como la primera: mismo dibujo, un gesto más en cada
    // compás de la pareja. Quien la quiera la pide (riff-de-bajo-de-cancion, `conVuelta`); el resto ni la ve.
    pareja.deLaVuelta = [variarFigura(pareja[0], aleatorio, 1, permitidos), variarFigura(pareja[1], aleatorio, 1, permitidos)];
    return pareja;
  }
  // EL SUB A CONTRATIEMPO TAMBIÉN ES DE LA CANCIÓN (2026-10-30, misma auditoría: techno y minimal, bajo idéntico en las
  // tres canciones de TODAS sus caras). Allí el bajo que suena es el sub de TechnoSubOffbeat (refresh-managed-clip-midi),
  // no la pista `bass`: los pasos de la cara o el contratiempo de siempre. Misma regla que las figuras de club: el
  // contratiempo (pasos 2, 6, 10, 14) es el ancla; el resto, dos gestos de la canción y uno más en el compás de respuesta.
  // Solo pasos: alturas, velocidades y gate los sigue poniendo el generador.
  let cacheDePasos = { clave: null, pares: null };
  function pasosDeLaCancion(genero, pasos, compasIndex) {
    if (window.RIFF_DE_BAJO_DE_CANCION === false || !Array.isArray(pasos) || !pasos.length || !azar() || typeof azar().mulberry32 !== 'function') return pasos;
    const contador = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const cara = String(((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).name || '');
    const clave = `${genero}|${cara}|${contador}|${pasos.join(',')}`;
    if (cacheDePasos.clave !== clave) {
      const { mulberry32, hashSeed } = azar();
      const aleatorio = mulberry32(hashSeed(genero, contador, cara, 'pasos-del-sub'));
      const comoFigura = pasos.map((paso) => [paso, 'r', 1, paso % 4 === 2 ? 0 : -12]);
      const pares = figurasDeLaCancion(comoFigura, aleatorio).map((figura) => figura.map(([paso]) => paso));
      cacheDePasos = { clave, pares };
    }
    return cacheDePasos.pares[((compasIndex % 2) + 2) % 2];
  }

  // EL TOQUE DE LA CANCIÓN EN LOS BAJOS DE BANDA (2026-10-30, el usuario: «sigue con la variación de deephouse y las
  // bandas»). Rock, salsa, edm, pop… sacan el bajo del generador por género (bass-line-generator), con figuras que
  // dependen de la posición del compás y nunca de la canción: medido, el mismo dibujo en las tres canciones de cada cara
  // (classic-rock X...X.X.X.X.X.X., son X.....X...X.X.X., big-room ..X...X...X...X.). Aquí, sobre lo que el generador
  // ya escribió, la misma regla que las figuras de club: en tiempo fuerte (0, 4, 8, 12) y la nota más fuerte del compás
  // son el ancla; sobre las débiles, los gestos de la canción. La semilla es (género, cara, canción, forma del compás,
  // compás de la pareja): la misma figura recibe el mismo toque dentro de la canción —la línea se reconoce— y otro en
  // la siguiente. Las alturas se mueven solo a la octava (doblar una débil arriba es seguro sobre cualquier acorde).
  // Fuera: los que ya varían por canción (club, riff-de-bajo-de-cancion) y los que tienen el bajo como idioma estricto
  // (reggae, jazz, salsa, flamenco…).
  // Salsa, latin y reggaetón fuera: el tumbao (la anticipación del 2 y el 4) y el dembow SON el idioma, no figura que variar.
  const GENEROS_CON_TOQUE = /^(rock|hardrock|grunge|indie|stoner|punk|emo|metal|funkrock|rocknroll|blues|pop|afrobeats|edm|trap|hiphop|drill|synthwave|disco|funk|soul|rnb|gospel|country|ska|breakbeat|dubstep)$/;
  // Qué gestos admite cada familia (cartas de rock, pop y edm, 10-30): en rock, punk y metal el machaque de corcheas ES
  // el idioma («8 corcheas/compás») → solo el color, la corchea que salta a la octava; en pop, edm y urbano nada se
  // quita (piden «≥8 ataques») → fantasma, mover y color; el resto (funk, soul, blues, country…), todos.
  const GESTOS_POR_FAMILIA = [
    [/^(rock|hardrock|grunge|stoner|punk|emo|metal|rocknroll)$/, ['color']],
    [/^(pop|edm|synthwave|disco|dubstep|breakbeat|trap|hiphop|drill)$/, ['fantasma', 'mover', 'color']],
  ];
  function toqueDeBanda(notas, genero, pasosPorCompas) {
    const clave = String(genero || '').toLowerCase();
    if (window.RIFF_DE_BAJO_DE_CANCION === false || !GENEROS_CON_TOQUE.test(clave) || !Array.isArray(notas) || !notas.length) return notas;
    // LA CARA PUEDE ACOTAR LOS GESTOS (2026-11-18, juez de caras: jump-blues pide «walking a negras» y medía 5 ataques por
    // compás). El bajo ya caminaba a negras; el toque de la canción le añadía la misma corchea suelta en 82 de 96 compases
    // de groove y lo volvía un riff de cinco golpes. `toqueDelBajo: ['color']` en la receta deja solo el salto de octava.
    const recetaDelToque = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    // `toqueDelBajo: []` = la cara no deja tocar su bajo (delta: el pulgar monótono). Hay que cortarlo aquí: para
    // variarFigura una lista vacía es «todos los gestos».
    if (Array.isArray(recetaDelToque.toqueDelBajo) && !recetaDelToque.toqueDelBajo.length) return notas;
    const gestosDeLaFamilia = Array.isArray(recetaDelToque.toqueDelBajo) ? recetaDelToque.toqueDelBajo
      : (GESTOS_POR_FAMILIA.find(([familia]) => familia.test(clave)) || [null, ['mover', 'quitar', 'fantasma', 'color']])[1];
    const patrones = azar();
    if (!patrones || typeof patrones.mulberry32 !== 'function') return notas;
    const pasos = Math.max(1, Number(pasosPorCompas) || 16);
    const contador = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const cara = String(((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).name || '');
    return tocarConGestos(notas, pasos, [clave, contador, cara], gestosDeLaFamilia, 'toque-de-banda');
  }
  // Los gestos de la canción sobre notas ya escritas, compás a compás. Lo usan el toque de banda (arriba) y la última
  // vuelta del bajo (ultima-vuelta-del-acompanamiento.js), cada uno con su semilla.
  function tocarConGestos(notas, pasos, semilla, gestosPermitidos, pasada) {
    const patrones = azar();
    const porCompas = new Map();
    for (const golpe of notas) {
      const compas = Math.floor((Number(golpe.startStep) || 0) / pasos);
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(golpe);
    }
    const salida = [];
    for (const [compas, delCompas] of porCompas) {
      const base = compas * pasos;
      const masFuerte = Math.max(...delCompas.map((golpe) => Number(golpe.velocity) || 0));
      // Como figura: [paso, nota original, duración, desvío]; el ancla con desvío 0, la débil con −12.
      const figura = delCompas.map((golpe) => {
        const paso = Math.round(golpe.startStep - base);
        return [paso, golpe, golpe.durationSteps, (paso % 4 === 0 || Number(golpe.velocity) >= masFuerte) ? 0 : -12];
      });
      const forma = figura.map(([paso]) => paso).sort((a, b) => a - b).join(',');
      const aleatorio = patrones.mulberry32(patrones.hashSeed(...semilla, forma, Math.abs(compas) % 2, pasada));
      const variada = variarFigura(figura.map(([paso, golpe, duracion, desvio]) => [paso, 'r', duracion, desvio, golpe]), aleatorio, 2, gestosPermitidos);
      for (const [paso, papel, duracion, desvio, original] of variada) {
        const modelo = original || delCompas.reduce((cerca, golpe) => (Math.abs(golpe.startStep - base - paso) < Math.abs(cerca.startStep - base - paso) ? golpe : cerca));
        // El color salta de octava SIN salir de la franja del bajo (MIDI 28-50; medido 10-30: subirla a pelo dejaba
        // classic-rock con el 74 % de notas en su registro, frente al 99 %): arriba si cabe, si no abajo, si no se queda.
        const alturaEscrita = Number(modelo.pitch);
        const altura = papel !== 'o' ? alturaEscrita
          : (alturaEscrita + 12 <= 50 ? alturaEscrita + 12 : (alturaEscrita - 12 >= 28 ? alturaEscrita - 12 : alturaEscrita));
        salida.push({ ...modelo, pitch: altura, startStep: base + paso, durationSteps: original ? Math.min(duracion, Math.max(1, pasos - paso)) : 1, velocity: original ? modelo.velocity : Math.max(30, Math.round(Number(modelo.velocity) * 0.6)) });
      }
    }
    return salida.sort((a, b) => a.startStep - b.startStep);
  }

  // EL RELLENO AL FINAL DE LA FRASE (2026-12-09, juez de caras: en disco-house el bajo no estrenaba nada desde el compás 62
  // hasta el 123; la vuelta del 12-05 solo movía el desierto a la mitad). Un bajista de disco no varía la figura: la
  // mantiene y, en el último compás de cada frase de ocho, corre hacia el acorde siguiente —y no dos veces igual—. La figura
  // queda intacta hasta el paso 8 (raíz y octava) y el final del compás se cambia por una carrera de tres notas: cabe en
  // los 6-8 ataques de su carta y la última nota es la de aproximación al cambio (la pone compasDeClub). Seis carreras en
  // una bolsa barajada por canción: las frases estrenan hasta casi el final.
  const RELLENOS_DE_FRASE = {
    'disco-octavas': [
      [[12, 'o', 1, -6], [14, 'q', 1, -8], [15, 'r', 1, -4]],   // octava, quinta y al acorde
      [[11, 'o', 1, -8], [13, 'q', 1, -8], [15, 'r', 1, -4]],   // a contrapié
      [[12, 'r', 1, -4], [13, 'o', 1, -6], [15, 'r', 1, -4]],   // el salto de octava en semicorcheas
      [[10, 'o', 2, -6], [12, 'q', 1, -8], [14, 'r', 2, -4]],   // la que llega un paso antes
      [[13, 'q', 1, -8], [14, 'o', 1, -6], [15, 'r', 1, -4]],   // la carrera tardía
      [[10, 'q', 1, -8], [13, 'o', 1, -6], [15, 'r', 1, -4]],   // quinta, hueco y octava
    ],
  };
  function rellenosDeFrase(nombre, aleatorio) {
    const rellenos = RELLENOS_DE_FRASE[nombre] || window.RiffDeBajoDeCancion.REMATES_DE_CARA?.[nombre];
    if (!rellenos) return null;
    const bolsa = rellenos.slice();
    for (let hueco = bolsa.length - 1; hueco > 0; hueco -= 1) {
      const otro = Math.floor(aleatorio() * (hueco + 1));
      [bolsa[hueco], bolsa[otro]] = [bolsa[otro], bolsa[hueco]];
    }
    return bolsa;
  }

  // El compás de la canción y si está en su segunda mitad (el compás absoluto arrastra las canciones anteriores).
  function enLaCancion(compasAbsoluto) {
    const pasosPorCompas = Number(window.STEPS);
    const contexto = pasosPorCompas > 0 ? window.getArrangementContextForStep?.(compasAbsoluto * pasosPorCompas) : null;
    const compas = Number(contexto?.currentBar);
    const total = Number(contexto?.plan?.totalBars);
    return { compas: Number.isFinite(compas) ? compas : compasAbsoluto, segundaMitad: total > 0 && compas >= total / 2 };
  }
  // La carrera de este compás si es el último de una frase de ocho, o null. En la segunda mitad la misma carrera cambia
  // octava por quinta: seis carreras que no han sonado (el relleno tapa justo los pasos donde la vuelta varía la figura).
  function rellenoDelCompas(riff, compasAbsoluto) {
    if (!riff || !riff.rellenos) return null;
    try {
      const { compas, segundaMitad } = enLaCancion(compasAbsoluto);
      if (((compas % 8) + 8) % 8 !== 7) return null;
      const carrera = riff.rellenos[Math.floor(compas / 8) % riff.rellenos.length];
      if (!segundaMitad) return carrera;
      return carrera.map(([paso, papel, dur, desvio]) => [paso, papel === 'o' ? 'q' : (papel === 'q' ? 'o' : papel), dur, desvio]);
    } catch (e) { window.RedDeFallos?.avisar(e, 'rellenoDelCompas'); return null; }
  }
  // EL SUB DE DUB NO SUBE CON LA TÓNICA (2026-12-22, juez de caras: deephouse:dubby, 0 % del bajo en 24-40 en Fa#). Desde que
  // el club sortea todas las tónicas (LAS TÓNICAS DEL CLUB, auto-composer-genre-extensions.js) la raíz puede caer entre 41 y
  // 47, donde un seno ya no es sub. Baja el compás ENTERO una octava, por la raíz: nota a nota se rompería la figura.
  const RAIZ_MAS_ALTA_DEL_SUB = { 'sub-de-dub': 40, 'rodante-oscuro': 40 };   // rodante-oscuro: house dark, su carta 28-43
  function enElSubDeSuCara(notas, raiz) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const techo = receta && RAIZ_MAS_ALTA_DEL_SUB[receta.riffDeBajo];
    if (!techo || !(Number(raiz) > techo)) return notas;
    return notas.map((nota) => ({ ...nota, pitch: nota.pitch - 12 }));
  }
  // LAS DOS IDEAS SE JUNTAN AL FINAL (2026-12-25, juez de caras en fusión raíz-tribal: la guitarra, siete figuras en 95 compases y
  // ninguna nueva desde el 38). El último estribillo era el primero otra vez. En su segunda mitad, medio compás del riff
  // del estribillo y medio del verso; en el último cuarto, al revés. Nada nuevo que aprender y nada que se haya oído así.
  function fundir(cabeza, cola) {
    const primeraMitad = cabeza.filter(([paso]) => paso < 8).map(([paso, intervalo, dur, ...resto]) => [paso, intervalo, Math.min(dur, 8 - paso), ...resto]);
    return primeraMitad.concat(cola.filter(([paso]) => paso >= 8));
  }
  function frasesDelFinal(firme, respuesta, salida, delVerso) {
    return [fundir(firme, delVerso), fundir(delVerso, firme)].map((fundida) => [fundida, fundida, respuesta, fundida, fundida, fundida, respuesta, salida]);
  }
  if (window.RiffDeBajoDeCancion) {
    window.RiffDeBajoDeCancion.frasesDelFinal = frasesDelFinal;
    window.RiffDeBajoDeCancion.enElSubDeSuCara = enElSubDeSuCara;
    window.RiffDeBajoDeCancion.rellenoDelCompas = rellenoDelCompas;
    window.RiffDeBajoDeCancion.enLaCancion = enLaCancion;
    window.RiffDeBajoDeCancion.figurasDeLaCancion = figurasDeLaCancion;
    window.RiffDeBajoDeCancion.rellenosDeFrase = rellenosDeFrase;
    window.RiffDeBajoDeCancion.pasosDeLaCancion = pasosDeLaCancion;
    window.RiffDeBajoDeCancion.toqueDeBanda = toqueDeBanda;
    window.RiffDeBajoDeCancion.tocarConGestos = tocarConGestos;
  }
})();
