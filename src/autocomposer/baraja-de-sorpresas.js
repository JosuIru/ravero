/**
 * BARAJA DE SORPRESAS — los gestos de la canción repartidos como cartas, no sorteados a ciegas.
 * ============================================================================
 * (2026-09-17, el usuario sobre abrir fusión y palimpsesto a lo inesperado: "podemos probar pero que no
 * caiga en algo repetitivo que al final te suene monótono o pesado".)
 *
 * El motor ya tenía gestos que rompen la expectativa —la premisa de la canción (austera, creciente,
 * tutti-roto), la cadencia engañosa (transgresion.js) y el evento único (vacío, voz, parada)—, pero cada
 * uno decidía por su cuenta con un hash del contador de canción, sin memoria de la sesión. Medido al
 * leerlos, eso fabricaba justo la monotonía que se quería evitar:
 *   · el evento único elegía variante con `contador % 3`: vacío, voz, parada, vacío, voz, parada… un ciclo
 *     que el oído aprende en tres canciones, y además sonaba en TODAS;
 *   · cada gesto por separado podía repetirse canción tras canción, y varios podían caer juntos.
 * Una sorpresa en cada canción deja de ser sorpresa: es la fórmula nueva.
 *
 * La baraja reparte UNA carta por canción. Las cartas incluyen "sin gesto" (una canción que va recta hace
 * que la siguiente sorprenda). Se baraja por sesión; ninguna carta se repite hasta que han salido todas y
 * nunca caen dos seguidas de la misma familia, tampoco al cruzar de una baraja a la siguiente.
 *
 * Gobierna SOLO los géneros de GENEROS_CON_BARAJA (hoy fusión); el resto sigue con sus decisiones de siempre. Los knobs
 * *_FORZAR de cada gesto siguen mandando (para oír uno concreto).
 *
 * Knobs: window.BARAJA_DE_SORPRESAS = false (apagada) · window.BARAJA_GENEROS = ['fusion', …] (lista)
 * Diagnóstico: window.BarajaDeSorpresas.historial() — las cartas repartidas en esta sesión.
 */
(function () {
  'use strict';

  // Solo donde CADA carta tiene lector. Palimpsesto entró primero con la baraja de fusión y salió el mismo
  // día: sin partitura del director (quien lee la premisa) ni peak/drop (donde vive el evento único), seis de
  // sus nueve cartas eran mudas — "sin gesto" disfrazado. Vuelve con SU baraja: gestos propios del manuscrito
  // (palimpsesto-corpus.js) más la cadencia engañosa, que sí tiene lector allí (medido: 40 acordes torcidos).
  const GENEROS_CON_BARAJA = ['fusion', 'palimpsesto'];

  const CARTAS_DE_FUSION = Object.freeze([
    { familia: 'premisa', nombre: 'austera' },
    { familia: 'premisa', nombre: 'creciente' },
    { familia: 'premisa', nombre: 'tutti-roto' },
    { familia: 'engano', nombre: 'cadencia-enganosa' },
    { familia: 'evento', nombre: 'vacio' },
    { familia: 'evento', nombre: 'voz' },
    { familia: 'evento', nombre: 'parada' },
    { familia: 'nada', nombre: 'sin-gesto' },
    { familia: 'nada', nombre: 'sin-gesto' },
  ]);

  // PALIMPSESTO: cada gesto es una operación sobre el manuscrito, en su sitio de la forma (ver
  // palimpsesto-corpus.js → gestoDelManuscrito). Cuatro familias distintas: nunca dos lecturas raras seguidas.
  const CARTAS_DE_PALIMPSESTO = Object.freeze([
    { familia: 'reverso', nombre: 'retrogrado' },     // break: la cita leída al revés
    { familia: 'lupa', nombre: 'aumentacion' },       // final: la corrección a la mitad de velocidad
    { familia: 'rotura', nombre: 'laguna' },          // build: la página rota, falta el centro de la frase
    { familia: 'margen', nombre: 'glosa' },           // outro: un motivo olvidado anotado al margen
    { familia: 'engano', nombre: 'cadencia-enganosa' },
    { familia: 'nada', nombre: 'sin-gesto' },
    { familia: 'nada', nombre: 'sin-gesto' },
  ]);
  // LA BARAJA DEL CLUB (2026-09-23, oído del usuario: "añadir varias cosas disruptivas y que no se
  // repitan siempre la misma en todas las canciones, entonces ya no es disruptivo"). Medido al leer el
  // motor: en la electrónica sonaban a la vez CINCO gestos sin coordinar, y dos de ellos en TODOS los
  // drops de TODAS las canciones —el hueco de negra (DROP_GAP, schedule-note) y el corte de corchea
  // (CORTE_ANTES_DEL_DROP, run-bar), que además se solapan—, más el evento único de la primera llegada
  // en cada canción. El silencio antes del drop era la fórmula, no la sorpresa.
  //   Ahora la canción de club saca UNA carta, y la carta decide su gramática de llegada:
  //   · llegada/hueco      el silencio de negra en cada drop (lo de antes, ya solo una canción de cada diez)
  //   · llegada/de-golpe   ningún silencio: el drop cae encima del build, sin avisar
  //   · evento/vacio|voz|parada   el evento único en la primera llegada; los demás drops entran limpios
  //   · amago/falso-drop   la primera llegada entra SIN bombo ni bajo un compás, y el segundo revienta
  //   · cuerpo/tijera|stoptime    el gesto vive a mitad de canción (schedule-note); los drops, con hueco
  //   · eco/eco            en cada llegada el último pulso se va al delay en vez de callar: el eco tapa el hueco
  //   · engano/cadencia-enganosa  la sorpresa es armónica (transgresion.js); los drops, con hueco
  // Diez cartas, seis familias: una canción de cada diez repite gesto, y nunca dos seguidas de la misma familia.
  const CARTAS_DE_CLUB = Object.freeze([
    { familia: 'llegada', nombre: 'hueco' },
    { familia: 'llegada', nombre: 'de-golpe' },
    { familia: 'evento', nombre: 'vacio' },
    { familia: 'evento', nombre: 'voz' },
    { familia: 'evento', nombre: 'parada' },
    { familia: 'amago', nombre: 'falso-drop' },
    { familia: 'cuerpo', nombre: 'tijera' },
    { familia: 'cuerpo', nombre: 'stoptime' },
    { familia: 'eco', nombre: 'eco' },
    { familia: 'engano', nombre: 'cadencia-enganosa' },
  ]);
  // Fuera techno, hardtechno, minimal e industrial (hipnóticos: su forma no es de drops, y su voz se está
  // afinando aparte) y dark (su ostinato es la narrativa del género).
  const GENEROS_DE_CLUB = ['trance', 'psytrance', 'goa', 'acid', 'drumandbass', 'dnb', 'jungle', 'edm', 'house',
    'deephouse', 'techhouse', 'dubstep', 'breakbeat', 'synthwave', 'gabber', 'hardcore'];
  // Cuántos pasos del final del compás previo al drop callan con cada carta (lo leen el hueco, el corte y
  // el colchón ligado, que debe acabar antes para no rellenar el silencio). 0 = el drop entra sin hueco.
  const SILENCIO_ANTES_DEL_DROP = { hueco: 4, tijera: 4, stoptime: 4, 'cadencia-enganosa': 4, vacio: 16, voz: 8, parada: 8 };

  // LA IDEA DEL CUERPO (2026-10-15, docs/PLAN-IDEA-POR-CANCION-2026-10-15.md, fase I2). La carta de llegada decide
  // cómo entra el drop; el resto de gestos que hacen memorable una canción de club decidía cada uno por su lado
  // y sonaban casi todos en todas (lector `carta`, 18 canciones: 4-7 ideas por canción; bombo fuera o tartamudeo,
  // redoble y subida de tono en el 100 %). Ahora la canción saca UNA idea para su cuerpo, de este mazo, con la
  // misma memoria que la llegada; el plan solo programa la suya (plan-de-cancion.js, `ideaDelCuerpo`).
  //   · golpe      el bombo fuera o el tartamudeo dentro del pico (lo de siempre, ya no siempre)
  //   · tropiezo   el riff se descuadra una frase en el groove largo (riff-que-tropieza.js)
  //   · viaje      la subida de tono en el segundo pico (tonal-plan.js)
  //   · voz        la voz invitada en el segundo pico (sax, violín, piano…)
  //   · escalofrio la apoyatura larga en la cumbre del clímax (escalofrio.js)
  //   · cruce      la atrevida: la técnica de otro idioma en el clímax (idiomas-cruzados.js)
  //   · arco       (I4) el ESPACIO hace un viaje: la canción empieza seca y cercana y se abre hasta el último pico
  //                (arco-de-espacio.js) — un solo arco por canción, no la ola de filtro descartada el 10-13
  //   · timbre     (I4) el tema lo canta, una frase, un instrumento que no vuelve a sonar en la canción
  //   · sin-gesto  el cuerpo va recto: la llegada es la única idea
  // El golpe va dos veces: es la idea más de club. Una carta que no cabe en la forma de la canción (sin segundo
  // pico no hay viaje) la resuelve el plan.
  const CARTAS_DE_CUERPO_DE_CLUB = Object.freeze([
    { familia: 'golpe', nombre: 'golpe' },
    { familia: 'golpe', nombre: 'golpe' },
    { familia: 'tropiezo', nombre: 'tropiezo' },
    { familia: 'viaje', nombre: 'viaje' },
    { familia: 'voz', nombre: 'voz' },
    { familia: 'escalofrio', nombre: 'escalofrio' },
    { familia: 'atrevida', nombre: 'cruce' },
    { familia: 'espacio', nombre: 'arco' },
    { familia: 'timbre', nombre: 'timbre' },
    { familia: 'nada', nombre: 'sin-gesto' },
  ]);
  // I6 (2026-10-15): EL RESTO DEL CATÁLOGO, un mazo por familia. Medido antes (lector `carta`, 2 canciones por
  // género): banda 6-10 ideas por canción y urbano 4-6 —redoble, bombo fuera, modulación, evento único y voz
  // invitada en el 100 %—; mundo 3-6; las atmósferas UNA (solo el evento único): ahí la carta no quita, añade.
  // `unico` entra como carta (el vacío/voz/parada que hoy sonaba en todas las canciones; en el club lo reparte la
  // carta de llegada). Mundo sin timbres ajenos ni cruces: esos géneros son los dueños de esas técnicas.
  const carta = (familia, nombre) => ({ familia, nombre });
  const CARTAS_DE_CUERPO_DE_BANDA = Object.freeze([
    carta('golpe', 'golpe'), carta('golpe', 'golpe'), carta('viaje', 'viaje'), carta('voz', 'voz'), carta('escalofrio', 'escalofrio'),
    carta('atrevida', 'cruce'), carta('espacio', 'arco'), carta('timbre', 'timbre'), carta('evento', 'unico'), carta('nada', 'sin-gesto'),
  ]);
  // Sin el cruce: el hook urbano toca 1-2 notas por compás y el cruce necesita frase (≥ 3 notas por clip) — con la
  // carta repartida salía mudo (IDEA-MUDA en hiphop y reggaeton, 10-15).
  const CARTAS_DE_CUERPO_URBANAS = Object.freeze([
    carta('golpe', 'golpe'), carta('golpe', 'golpe'), carta('viaje', 'viaje'), carta('voz', 'voz'),
    carta('espacio', 'arco'), carta('timbre', 'timbre'), carta('evento', 'unico'), carta('nada', 'sin-gesto'),
  ]);
  const CARTAS_DE_CUERPO_DEL_MUNDO = Object.freeze([
    carta('golpe', 'golpe'), carta('evento', 'unico'), carta('espacio', 'arco'), carta('viaje', 'viaje'), carta('nada', 'sin-gesto'),
  ]);
  const CARTAS_DE_CUERPO_DE_ATMOSFERA = Object.freeze([
    carta('espacio', 'arco'), carta('espacio', 'arco'), carta('timbre', 'timbre'), carta('evento', 'unico'), carta('viaje', 'viaje'), carta('nada', 'sin-gesto'),
  ]);
  // LA ORQUESTA (2026-10-16): sin batería (no hay golpe); el escalofrío —el suspiro y la lágrima de cuerdas— es su
  // gesto más propio y va dos veces; el viaje es la excursión de la familia orquesta del plan tonal; el evento único
  // es la pausa general antes del clímax; el timbre, un color de la orquesta que en ESA pieza no estaba.
  const CARTAS_DE_CUERPO_DE_ORQUESTA = Object.freeze([
    carta('escalofrio', 'escalofrio'), carta('escalofrio', 'escalofrio'), carta('viaje', 'viaje'), carta('espacio', 'arco'),
    carta('timbre', 'timbre'), carta('evento', 'unico'), carta('nada', 'sin-gesto'),
  ]);
  // EL RESTO DEL CLUB CON DROPS (2026-11-10, el usuario: «quiero que Ravero siempre suene fresco»). El piloto del 10-15
  // dio mazo del cuerpo a house, deephouse, techhouse, trance y edm, y los otros once géneros con carta de llegada se
  // quedaron sin él: ahí TODAS las canciones llevaban bombo fuera o tartamudeo y, con dos picos, la subida de tono
  // (censo de hoy en gabber: redoble, tartamudeo, bombo, modulación y eco en la misma canción). Mazo corto y solo con
  // ideas que ya tienen lector en ellos: sin voz invitada, timbre de una vez, cruce ni tropiezo, que allí serían mudas
  // y cederían al golpe. El evento único lo reparte su carta de llegada. Techno y los hipnóticos siguen fuera.
  const CARTAS_DE_CUERPO_DEL_CLUB_DURO = Object.freeze([
    carta('golpe', 'golpe'), carta('golpe', 'golpe'), carta('viaje', 'viaje'), carta('espacio', 'arco'), carta('nada', 'sin-gesto'),
  ]);
  // HARDCORE Y GABBER, CON TROPIEZO (2026-11-11): las dos tienen la subida más larga del catálogo (40-72 compases) y
  // su stab es un riff que se puede descuadrar (riff-que-tropieza.js). El tropiezo va dos veces: es la única idea del
  // mazo que vive DENTRO de la subida, que es donde estas canciones se quedaban quietas.
  const CARTAS_DE_CUERPO_DEL_HARDCORE = Object.freeze([
    carta('golpe', 'golpe'), carta('golpe', 'golpe'), carta('tropiezo', 'tropiezo'), carta('tropiezo', 'tropiezo'),
    carta('viaje', 'viaje'), carta('espacio', 'arco'), carta('nada', 'sin-gesto'),
  ]);
  // LOS HIPNÓTICOS (2026-11-11). Techno, minimal, industrial y dark se quedaron fuera de las barajas (su forma no es de
  // drops y su ostinato es la canción), y sin mazo el plan les ponía el golpe —bombo fuera o tartamudeo— en TODOS los
  // picos de TODAS las canciones, y la subida de tono en el segundo. Mazo corto con lo que no rompe el trance: el golpe
  // (dos veces), el arco de espacio y el cuerpo recto. Sin viaje: subir de tono un pedal hipnótico rompe el loop. La
  // ruptura salvaje de techno, hardtechno e industrial sigue con su propio sorteo.
  const CARTAS_DE_CUERPO_HIPNOTICAS = Object.freeze([
    carta('golpe', 'golpe'), carta('golpe', 'golpe'), carta('espacio', 'arco'), carta('nada', 'sin-gesto'),
  ]);
  // METAL (2026-11-12, el usuario: «a metal le falta fuerza, violencia… no rompe cuando tiene que romper, no sorprende»).
  // Con el mazo de banda le tocaban la voz invitada, el escalofrío o el cruce de idiomas, que en metal no se oyen como
  // sorpresa. Su mazo: el breakdown (cuatro compases de medio tiempo aplastante en mitad del último estribillo, dos
  // veces: es SU gesto), el doble bombo que estalla al final de un verso hacia el estribillo, el golpe (el bombo que se
  // va), el evento único (la parada en seco antes del clímax), la subida de tono del power metal, el arco y el cuerpo recto.
  const CARTAS_DE_CUERPO_DE_METAL = Object.freeze([
    carta('breakdown', 'breakdown'), carta('breakdown', 'breakdown'), carta('doble-bombo', 'doble-bombo'), carta('golpe', 'golpe'),
    carta('evento', 'unico'), carta('viaje', 'viaje'), carta('espacio', 'arco'), carta('nada', 'sin-gesto'),
  ]);
  const MAZO_DEL_CUERPO_POR_GENERO = {};
  const repartirMazo = (generos, mazo) => { for (const genero of generos) MAZO_DEL_CUERPO_POR_GENERO[genero] = mazo; };
  // Piloto (decidido el 10-15): la familia de club con dos drops. Techno y los hipnóticos, fuera, como de la llegada.
  repartirMazo(['house', 'deephouse', 'techhouse', 'trance', 'edm'], CARTAS_DE_CUERPO_DE_CLUB);
  repartirMazo(['psytrance', 'goa', 'acid', 'drumandbass', 'dnb', 'jungle', 'dubstep', 'breakbeat', 'synthwave'], CARTAS_DE_CUERPO_DEL_CLUB_DURO);
  repartirMazo(['gabber', 'hardcore'], CARTAS_DE_CUERPO_DEL_HARDCORE);
  // hardtechno (2026-11-12, censo nocturno de canciones enteras): se quedó fuera del reparto del 11-11 y, sin mazo, sus
  // canciones llevaban redoble, tartamudeo, ruptura, modulación y parada a la vez (IDEAS-DE-MAS en 2 de 6).
  repartirMazo(['techno', 'minimal', 'industrial', 'dark', 'hardtechno'], CARTAS_DE_CUERPO_HIPNOTICAS);
  repartirMazo(['hiphop', 'trap', 'drill', 'reggaeton'], CARTAS_DE_CUERPO_URBANAS);
  repartirMazo(['metal'], CARTAS_DE_CUERPO_DE_METAL);
  repartirMazo(['flamenco', 'celtic', 'arabic', 'indian', 'balkan', 'balkanbeats', 'gypsyswing', 'medieval', 'nativeamerican', 'asiandub', 'world', 'asia'], CARTAS_DE_CUERPO_DEL_MUNDO);
  repartirMazo(['ambient', 'newage', 'chillout', 'lofi'], CARTAS_DE_CUERPO_DE_ATMOSFERA);
  repartirMazo(['classical', 'orchestral', 'cinematic'], CARTAS_DE_CUERPO_DE_ORQUESTA);
  // LA BANDA, de la fuente de siempre (isBandGenre, band-composer) y no de una lista gemela que se desincronice
  // (check:gemelas). Más tres que el motor no cuenta como banda pero cantan con su forma de estrofa y estribillo.
  const BANDA_TAMBIEN = /^(acustico|disco|afrobeats)$/;
  function mazoDelCuerpoDe(genero) {
    const clave = String(genero || '').toLowerCase();
    if (MAZO_DEL_CUERPO_POR_GENERO[clave]) return MAZO_DEL_CUERPO_POR_GENERO[clave];
    const esBanda = (typeof window.isBandGenre === 'function' && window.isBandGenre(clave)) || BANDA_TAMBIEN.test(clave);
    return esBanda ? CARTAS_DE_CUERPO_DE_BANDA : null;
  }

  const CARTAS_POR_GENERO = { fusion: CARTAS_DE_FUSION, palimpsesto: CARTAS_DE_PALIMPSESTO };
  for (const generoDeClub of GENEROS_DE_CLUB) CARTAS_POR_GENERO[generoDeClub] = CARTAS_DE_CLUB;
  function cartasDe(genero) {
    const clave = String(genero || '').toLowerCase();
    if (clave.startsWith('cuerpo:')) return mazoDelCuerpoDe(clave.slice(7)) || CARTAS_DE_FUSION;
    return CARTAS_POR_GENERO[clave] || CARTAS_DE_FUSION;
  }

  // Generador determinista (mulberry32): la misma sesión reparte las mismas cartas aunque un lector
  // pregunte varias veces o fuera de orden por la misma canción.
  // Es el de Semillas, el dueño único del azar sembrado (misma secuencia, comprobado 2026-10-13).
  function generadorDesde(semilla) { return window.Semillas.mulberry32(semilla); }

  function sinFamiliasSeguidas(orden, familiaAnterior) {
    if (orden[0].familia === familiaAnterior) return false;
    for (let indice = 1; indice < orden.length; indice += 1) {
      if (orden[indice].familia === orden[indice - 1].familia) return false;
    }
    return true;
  }

  const barajasPorGenero = {};   // por género, una baraja por época; se construyen en orden y se guardan
  let semillaDeSesion = null;

  function barajaDeLaEpoca(epoca, genero) {
    // La de la sesión si la hay (plan de sesiones S1): la misma sesión baraja las mismas sorpresas.
    if (semillaDeSesion === null) {
      const deLaSesion = window.SemillaDeSesion && window.SemillaDeSesion.semilla ? window.SemillaDeSesion.semilla() : null;
      semillaDeSesion = deLaSesion !== null ? deLaSesion : Math.floor(Math.random() * 4294967296);   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): sin sesión sembrada, la baraja estrena su propia semilla
    }
    const clave = String(genero || '').toLowerCase();
    const CARTAS = cartasDe(clave);
    const barajasRepartidas = barajasPorGenero[clave] || (barajasPorGenero[clave] = []);
    while (barajasRepartidas.length <= epoca) {
      const numeroDeEpoca = barajasRepartidas.length;
      const anterior = numeroDeEpoca > 0 ? barajasRepartidas[numeroDeEpoca - 1] : null;
      const familiaAnterior = anterior ? anterior[anterior.length - 1].familia : null;
      // El mazo del cuerpo baraja con otra semilla que el de llegada: con la misma, las dos ideas de una
      // canción saldrían correladas (siempre la misma pareja).
      // Y CADA GÉNERO CON LA SUYA (I6): mazos del mismo tamaño salían con la misma permutación —la canción 2 de
      // pop, soul, funk, jazz, flamenco y del club, todas «sin gesto» a la vez—.
      let desplazamientoDelMazo = 0;
      if (clave.startsWith('cuerpo:')) {
        desplazamientoDelMazo = 104729;
        for (const letra of clave) desplazamientoDelMazo = (Math.imul(desplazamientoDelMazo, 31) + letra.charCodeAt(0)) >>> 0;
      }
      const aleatorio = generadorDesde(semillaDeSesion + numeroDeEpoca * 7919 + desplazamientoDelMazo);
      let orden = CARTAS.slice();
      for (let intento = 0; intento < 200; intento += 1) {
        for (let indice = orden.length - 1; indice > 0; indice -= 1) {
          const otro = Math.floor(aleatorio() * (indice + 1));
          [orden[indice], orden[otro]] = [orden[otro], orden[indice]];
        }
        if (sinFamiliasSeguidas(orden, familiaAnterior)) break;
      }
      barajasRepartidas.push(orden);
    }
    return barajasRepartidas[epoca];
  }

  function gobierna(genero) {
    if (window.BARAJA_DE_SORPRESAS === false) return false;
    const generoPreguntado = String(genero || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    if (GENEROS_DE_CLUB.includes(generoPreguntado)) return true;
    const lista = Array.isArray(window.BARAJA_GENEROS) ? window.BARAJA_GENEROS : GENEROS_CON_BARAJA;
    return lista.includes(generoPreguntado);
  }

  // La carta de club de la canción actual, o null si el género no juega con la baraja del club.
  //       window.CARTA_DE_CLUB_FORZAR = 'falso-drop' (o cualquier nombre) para oír una concreta.
  function cartaDeClub() {
    const state = window.state || {};
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (window.BARAJA_DE_SORPRESAS === false) return null;
    if (!GENEROS_DE_CLUB.includes(genero)) return null;
    const forzada = CARTAS_DE_CLUB.find((carta) => carta.nombre === String(window.CARTA_DE_CLUB_FORZAR || '').toLowerCase());
    return forzada || llegadaElegida() || cartaDeLaCancionActual();
  }

  // EL OYENTE ELIGE CÓMO CAE EL DROP (2026-11-19, cocreación en club: como-cae-el-drop.js). Durante la subida se le
  // enseñan dos cartas de llegada; la que elija manda sobre la de la baraja hasta que acabe la canción. Las llegadas se
  // leen en vivo en el compás del drop, así que elegir a mitad de subida llega a tiempo. Sin elección, decide la baraja.
  let elegidaPorElOyente = null;   // { nombre, cancion }
  function llegadaElegida() {
    const state = window.state || {};
    if (!elegidaPorElOyente || elegidaPorElOyente.cancion !== (Number(state.autoComposerSongCounter) || 0)) return null;
    return CARTAS_DE_CLUB.find((carta) => carta.nombre === elegidaPorElOyente.nombre) || null;
  }
  function elegirLlegada(nombre) {
    const state = window.state || {};
    const carta = CARTAS_DE_CLUB.find((una) => una.nombre === String(nombre || '').toLowerCase());
    if (!carta || !GENEROS_DE_CLUB.includes(String(state.autoComposerGenre || '').toLowerCase())) return false;
    elegidaPorElOyente = { nombre: carta.nombre, cancion: Number(state.autoComposerSongCounter) || 0 };
    // El falso drop se arma una vez por canción: si el oyente lo pide ahora, vale para la llegada que viene.
    if (carta.nombre === 'falso-drop') state.__falsoDropDeLaCancion = null;
    return true;
  }

  // Pasos de silencio, como MÁXIMO, al final del compás previo a una llegada fuerte (el evento único cuenta):
  // lo lee el colchón ligado para acabar antes. null = el género no juega con la baraja del club.
  function silencioAntesDelDrop() {
    const carta = cartaDeClub();
    if (!carta) return null;
    return SILENCIO_ANTES_DEL_DROP[carta.nombre] || 0;
  }

  // El hueco de negra de CADA llegada (DROP_GAP y el corte): solo con las cartas cuya sorpresa vive en otra
  // parte o que son el propio hueco. Con las demás los drops entran limpios. null = como siempre.
  const CARTAS_CON_HUECO_EN_CADA_DROP = ['hueco', 'tijera', 'stoptime', 'cadencia-enganosa'];
  function huecoEnCadaDrop() {
    const carta = cartaDeClub();
    if (!carta) return null;
    return CARTAS_CON_HUECO_EN_CADA_DROP.includes(carta.nombre);
  }

  // La primera canción que pregunta es la carta 0 de la sesión: así la baraja empieza entera aunque el
  // contador de canción venga de una sesión anterior (localStorage).
  let contadorInicial = null;
  function cartaDe(contadorDeCancion, genero) {
    const generoDeLaCarta = String(genero || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    const cartas = cartasDe(generoDeLaCarta);
    const contador = Math.round(Number(contadorDeCancion) || 0);
    if (contadorInicial === null) contadorInicial = contador;
    const posicion = Math.abs(contador - contadorInicial);
    const epoca = Math.floor(posicion / cartas.length);
    return barajaDeLaEpoca(epoca, generoDeLaCarta)[posicion % cartas.length];
  }

  // LA CARA QUE SIEMPRE SORPRENDE (2026-12-21, el usuario: «french electro no sorprende nunca»). Fusión reparte «sin gesto»
  // en 2 de cada 9 canciones a propósito (una canción recta hace que la siguiente sorprenda), pero en la cara que vive de
  // romper —el corte seco del electro francés— eso dejaba canciones enteras sin un solo golpe. La cara que declara
  // `sorprendeSiempre` cambia la carta vacía por una parada o un vacío, alternando por canción.
  function cartaQueNoCalla(carta, state) {
    const receta = state.autoComposerSongRecipe;
    if (!carta || carta.familia !== 'nada' || !receta || receta.sorprendeSiempre !== true) return carta;
    const sustitutas = CARTAS_DE_FUSION.filter((una) => una.nombre === 'parada' || una.nombre === 'vacio');
    return sustitutas[Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0)) % sustitutas.length];
  }

  function cartaDeLaCancionActual() {
    const state = window.state || {};
    const forzadaDeClub = GENEROS_DE_CLUB.includes(String(state.autoComposerGenre || '').toLowerCase())
      && CARTAS_DE_CLUB.find((cartaForzada) => cartaForzada.nombre === String(window.CARTA_DE_CLUB_FORZAR || '').toLowerCase());
    const carta = cartaQueNoCalla(forzadaDeClub || cartaDe(state.autoComposerSongCounter, state.autoComposerGenre), state);
    if (state.__cartaDeLaCancion !== carta.nombre) {
      state.__cartaDeLaCancion = carta.nombre;
      if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordLayerEvents === 'function') {
        window.AutoDJCompositionTrace.recordLayerEvents('BarajaDeSorpresas', 1, { section: carta.nombre });
      }
    }
    return carta;
  }

  // La idea del cuerpo de la canción `contador`, o null si el género no la juega (entonces cada gesto decide como
  // siempre). Mazo y memoria propios: la clave `cuerpo:<género>` le da su baraja, separada de la de llegada.
  // Knobs: window.CARTA_DE_CANCION = false (fuera) · window.IDEA_DEL_CUERPO_FORZAR = 'viaje' (para oír una).
  function ideaDelCuerpo(contadorDeCancion, genero) {
    if (window.CARTA_DE_CANCION === false || window.BARAJA_DE_SORPRESAS === false) return null;
    const generoDeLaIdea = String(genero || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    const mazo = mazoDelCuerpoDe(generoDeLaIdea);
    if (!mazo) return null;
    const forzada = mazo.find((cartaDelMazo) => cartaDelMazo.nombre === String(window.IDEA_DEL_CUERPO_FORZAR || '').toLowerCase());
    if (forzada) return forzada.nombre;
    const contador = Math.round(Number(contadorDeCancion ?? (window.state || {}).autoComposerSongCounter) || 0);
    return cartaDe(contador, `cuerpo:${generoDeLaIdea}`).nombre;
  }

  function historial() {
    if (contadorInicial === null) return [];
    const ultima = Math.round(Number((window.state || {}).autoComposerSongCounter) || 0);
    const repartidas = [];
    for (let contador = contadorInicial; contador <= ultima; contador += 1) repartidas.push(cartaDe(contador).nombre);
    return repartidas;
  }

  window.BarajaDeSorpresas = { gobierna, cartaDe, cartaDeLaCancionActual, cartaDeClub, elegirLlegada, llegadaElegida, silencioAntesDelDrop, huecoEnCadaDrop, historial, ideaDelCuerpo, CARTAS_POR_GENERO };
})();
