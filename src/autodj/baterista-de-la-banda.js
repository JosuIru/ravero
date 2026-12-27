/**
 * EL BATERISTA DE LA BANDA DE TRES (2026-10-31, el usuario: «la percusión muy por debajo… le falta fluidez comparado con
 * una banda de verdad»). Medido contra una banda real: 10 dB menos de parte percusiva y compases seguidos parecidos en
 * 0,56 frente a ~0. El patrón es un solo compás que se repite; en una banda, el baterista no toca dos iguales.
 *
 * Encima del patrón, sin tocarlo: fantasmas de caja, charles entre corcheas, charles abierto, empujones de bombo que
 * cambian compás a compás y redobles al cerrar las frases de cuatro y de ocho. Todo sale de (canción, compás): la misma
 * canción toca igual. Lo llama schedule-note paso a paso. Cuelga de RiffDeBajoDeCancion.forma (sin global nuevo).
 */
(function () {
  'use strict';

  const PASOS = 16;
  const FANTASMAS = [[3, 7, 9, 15], [7, 10, 13, 15], [1, 7, 11, 13], [3, 6, 9, 14]];
  const EMPUJONES = [[3], [10], [13], [3, 14], [7, 10]];
  const CHARLES_ENTRE_CORCHEAS = [3, 7, 11, 15];
  const FUERZA_DEL_FANTASMA = 0.3;
  const FUERZA_DEL_CHARLES = 0.34;
  const FUERZA_DEL_EMPUJON = 0.7;

  // LA RABIA (2026-10-31, el usuario: «a la batería le falta rabia»). Cada canción ataca su estribillo a su manera, encima
  // del patrón: el charles abierto que lava, los platos en negra, la caja en las cuatro negras o el bombo a corcheas.
  const ATAQUES = {
    abierto: (paso) => (paso % 2 === 0 ? [{ pieza: 'hihat-open', fuerza: paso % 4 ? 0.7 : 0.95 }] : []),
    platos: (paso) => (paso % 4 === 0 ? [{ pieza: 'crash', fuerza: 0.85 }] : []),
    caja: (paso) => (paso % 4 === 0 ? [{ pieza: 'snare', fuerza: 1 }] : []),
    bombo: (paso) => (paso % 2 === 0 ? [{ pieza: 'kick', fuerza: 0.85 }] : []),
  };
  const ORDEN_DE_LOS_ATAQUES = ['abierto', 'platos', 'caja', 'bombo'];

  function dado(cancion, compas, semilla) {
    const giro = Math.sin((cancion + 1) * 91.17 + compas * 12.9898 + semilla * 78.233) * 43758.5453;
    return giro - Math.floor(giro);
  }

  // El redoble: de la caja al tom alto y al bajo, y cada vez más fuerte, hacia el uno siguiente.
  function redoble(paso, compasEnLaFrase, cancion) {
    const desde = compasEnLaFrase === 7 ? 8 : 12;
    if (paso < desde) return [];
    const avance = (paso - desde) / (PASOS - desde);
    const pieza = avance < 0.4 ? 'snare' : (dado(cancion, compasEnLaFrase, paso) < 0.5 ? 'tom-hi' : 'tom');
    return [{ pieza, fuerza: 0.5 + 0.45 * avance }];
  }

  /** Lo que añade el baterista en este paso absoluto. `lleno`: la banda empuja (estribillo o cierre). */
  function golpes(pasoAbsoluto, cancion, lleno) {
    const compas = Math.floor(pasoAbsoluto / PASOS);
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const compasEnLaFrase = ((compas % 8) + 8) % 8;
    if (compasEnLaFrase % 4 === 3) {
      const delRedoble = redoble(paso, compasEnLaFrase, cancion);
      if (delRedoble.length) return delRedoble;
    }
    const salida = lleno ? ATAQUES[ORDEN_DE_LOS_ATAQUES[cancion % ORDEN_DE_LOS_ATAQUES.length]](paso) : [];
    const fantasmas = FANTASMAS[Math.floor(dado(cancion, compas, 1) * FANTASMAS.length)];
    if (fantasmas.includes(paso)) salida.push({ pieza: 'snare', fuerza: FUERZA_DEL_FANTASMA + 0.1 * dado(cancion, compas, paso) });
    if (lleno && CHARLES_ENTRE_CORCHEAS.includes(paso)) salida.push({ pieza: 'hihat', fuerza: FUERZA_DEL_CHARLES });
    if (paso === 14 && dado(cancion, compas, 2) < 0.4) salida.push({ pieza: 'hihat-open', fuerza: 0.6 });
    const empujones = EMPUJONES[Math.floor(dado(cancion, compas, 3) * EMPUJONES.length)];
    if (compasEnLaFrase % 2 === 1 && empujones.includes(paso)) salida.push({ pieza: 'kick', fuerza: FUERZA_DEL_EMPUJON });
    return salida;
  }

  // EL BATERISTA DE METAL (2026-10-31, riffs-de-metal.js; el usuario: «a metal le falta contundencia»). En las
  // referencias el bombo va CON el riff: en el groove y el metal industrial el bombo cae en cada golpe fuerte de la
  // guitarra, y por eso suenan a una sola máquina. Encima del patrón de la variante: el bombo dobla los golpes fuertes
  // del riff de la canción donde el patrón no lo tiene ya, y cada frase de cuatro cierra con un redoble de toms (la de
  // ocho, desde la mitad del compás). Ni fantasmas ni charles entre corcheas: el metal no los lleva.
  const FUERZA_DEL_BOMBO_DEL_RIFF = 0.82;
  let riffDelCompas = { clave: null, fuertes: null };
  function golpesFuertesDelRiff(compas, genero) {
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const clave = genero + '|' + cancion + '|' + compas;
    if (riffDelCompas.clave !== clave) {
      const nota = (pitch, startStep, durationSteps, velocity) => ({ pitch, startStep, durationSteps, velocity });
      const energia = Number((window.state || {}).autoComposerIntensity);
      const notas = window.RiffDeBajoDeCancion.compas(genero, { nota, esLaGuitarra: true }, 40, 0, 100,
        Number.isFinite(energia) ? energia : 0.7, compas, null) || [];
      riffDelCompas = { clave, fuertes: new Set(notas.filter((golpe) => golpe.velocity >= 94).map((golpe) => golpe.startStep)) };
    }
    return riffDelCompas.fuertes;
  }
  // LA FAMILIA DEL ROCK TAMBIÉN (2026-11-03, riffs-de-rock.js): rock, hardrock, punk, grunge y funk rock con riff de la
  // canción. El bombo dobla igual; el redoble queda para metal, porque sus patrones de rock ya traen el suyo cada frase.
  // Qué géneros entran lo decide guitarra-del-riff.js (la rítmica que toca el riff): un solo dueño.
  function caraConRiffDeBanda() {
    const generos = window.RiffDeBajoDeCancion?.generosConRiffDeBanda;
    if (!generos || typeof window.getActiveSongRecipe !== 'function') return null;
    const receta = window.getActiveSongRecipe();
    return receta && generos.test(String(receta.genre || '').toLowerCase()) && /^riff-/.test(String(receta.riffDeBajo || '')) ? receta : null;
  }
  function golpesDeMetal(pasoAbsoluto, cancion, genero = 'metal') {
    // En el break también (11-04, «los breaks de metal se quedan vacíos»): el bombo dobla el riff a medio tiempo con la banda.
    // Y en la intro (11-05, ficha contra la referencia: nuestro bombo de intro a negras, el suyo cabalgando el riff): la intro
    // de metal es la pared, el bombo va con ella desde el primer compás.
    const compas = Math.floor(pasoAbsoluto / PASOS);
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const compasEnLaFrase = ((window.RiffDeBajoDeCancion.compasEnLaCancion(compas) % 8) + 8) % 8;
    // Solo al cerrar la frase de OCHO (2026-11-12, el usuario: «hay veces que hay como solos de batería en los break, groove»).
    // Con el de cada cuatro, más los redobles de la batería de banda en los cierres de sección y de frase, el black metal a
    // 182 BPM llevaba un redoble cada 5 s toda la canción: la batería se lucía en vez de empujar.
    if (genero === 'metal' && compasEnLaFrase === 7) {
      const delRedoble = redoble(paso, compasEnLaFrase, cancion);
      if (delRedoble.length) return delRedoble;
    }
    const bomboDelPatron = Array.isArray((window.state || {}).patterns?.kick) && window.state.patterns.kick[paso];
    return !bomboDelPatron && golpesFuertesDelRiff(compas, genero).has(paso) ? [{ pieza: 'kick', fuerza: FUERZA_DEL_BOMBO_DEL_RIFF }] : [];
  }

  // EL MEZCLADOR MANDA TAMBIÉN AQUÍ (2026-11-06). Estos golpes se disparan con triggerRealDrumSample desde schedule-note y
  // no pasaban por track-step-trigger, que es quien mira mute y solo: silenciar la batería —o poner otra pista en solo—
  // dejaba sonando fantasmas, empujones, redobles y el bombo que dobla el riff. Cazado al medir `--solo=guitar_rhythm` en
  // thrash: el bounce llevaba la batería a −26,5 dBFS y su bombo pasaba por grave de la guitarra (19 golpes en 20 s).
  // Platos y charles van al canal del charles, como en el patrón; los toms del redoble, al de la caja (no tienen canal).
  const CANAL_DE_LA_PIEZA = { kick: 'kick', snare: 'snare', tom: 'snare', 'tom-hi': 'snare', hihat: 'hihat', 'hihat-open': 'hihat', crash: 'hihat' };
  function canalCallado(pieza) {
    const estado = window.state || {};
    const canal = CANAL_DE_LA_PIEZA[pieza] || pieza;
    if ((estado.muted instanceof Set && estado.muted.has(canal)) || Boolean(estado.channels?.[canal]?.muted)) return true;
    return estado.soloed instanceof Set && estado.soloed.size > 0 && !estado.soloed.has(canal);
  }
  function golpear(pieza, fuerza, cuando) {
    if (!canalCallado(pieza)) window.triggerRealDrumSample(pieza, fuerza, cuando);
  }

  /** Lo que toca el baterista en un paso absoluto, sin tocarlo: [{ pieza, fuerza }]. */
  function golpesDelPaso(pasoAbsoluto) {
    if (typeof window.triggerRealDrumSample !== 'function') return [];
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const conRiff = caraConRiffDeBanda();
    if (conRiff) return golpesDeMetal(pasoAbsoluto, cancion, String(conRiff.genre).toLowerCase());
    const forma = window.RiffDeBajoDeCancion?.forma;
    if (!forma?.bateristaToca?.(pasoAbsoluto)) return [];
    return golpes(pasoAbsoluto, cancion, forma.bandaEmpuja(pasoAbsoluto));
  }

  // DECIDIDO AL COMPONER, NO AL SONAR (2026-11-06): golpes-del-compas.js prepara lo de cada compás justo después de
  // componerlo (y Motor.componer lo guarda en la foto del compás); aquí solo se toca. Medido al hacerlo, con el espía:
  // 0 pasos distintos en metal ×4, rock ×2 y punk.
  window.GolpesDelCompas?.registrar('baterista', { decidir: golpesDelPaso });

  function tocar(pasoAbsoluto, cuando) {
    const lista = window.GolpesDelCompas ? window.GolpesDelCompas.delPaso('baterista', pasoAbsoluto) : golpesDelPaso(pasoAbsoluto);
    for (const { pieza, fuerza } of lista) golpear(pieza, fuerza, cuando);
  }

  if (window.RiffDeBajoDeCancion) window.RiffDeBajoDeCancion.baterista = { tocar, golpes, golpesDeMetal, golpesDelPaso };
})();
