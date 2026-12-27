/**
 * LA BOLSA DE CARAS — qué cara de su género toca en cada canción (sacada de reroll-song-variation.js el
 * 2026-10-03, cuando la costura entre bolsas lo pasó del tope del guardián de tamaño).
 * ============================================================================
 * Determinista por (género, nº de canción): el enlace de canción depende de eso. Lo usa pickSongRecipe.
 * Namespace único: window.BolsaDeCaras = { elegir, papeletasDelSesgo }.
 */
(function () {
  'use strict';

  // BOLSA SIN REEMPLAZO PARA LAS CARAS (2026-09-14, medido: 4 de cada 5 canciones de country
  // salían `balada-carretera`). `pickAvoiding` solo esquiva la cara ANTERIOR, así que con pools
  // pequeños el dado repite: country tiene 4 caras y en 5 canciones seguidas solo sonaron 2 —
  // variedad medida 3,6 % de la que usa la música real, cuando forzando sus 4 caras da 21 %.
  // No le faltaban caras al género: le faltaba que el sorteo las repartiera.
  // Mismo mecanismo que `song-drum-variant.js` ya usa para el esqueleto de batería: se baraja el
  // pool UNA vez por época (Fisher-Yates con semilla de género y época) y se cicla, así las N
  // caras salen todas antes de repetir ninguna, y sigue siendo determinista por (género, contador).
  // La bolsa se baraja sobre el POOL COMPLETO pero solo devuelve caras que sigan siendo
  // CANDIDATAS: así no pisa el mood de sesión, el gusto aprendido ni el sorteo ponderado de
  // fusión — si lo que ellos dejaron no está en el turno de la bolsa, se avanza hasta lo que sí.
  // EL SESGO DURO POR GÉNERO (su historia, en pickSongRecipe de reroll-song-variation.js, junto al sorteo).
  const SESGO_DURO_POR_GENERO = {
    fusion: { umbralDuro: 1.14, umbralBlando: 1.00, pesoDuro: 3, pesoBlando: 0.35 },
    // Las cuatro duras contra las tres blandas: ~3 de cada 4 canciones salen del bloque
    // Birmingham, y melodica/deep-dub/hipnotico siguen apareciendo como el respiro.
    // PESO BLANDO 0,45 → 1 (2026-11-05, usuario). Con 0,45 la bolsa redondeaba al peso mínimo: 7 copias por
    // dura y 1 por blanda, 31 fichas, y cada blanda sonaba UNA vez cada 31 canciones (melódica, además, en el
    // contador 0, que nadie pisa). Con 1: 3 copias por dura, 15 fichas, cada blanda una vez cada 15.
    techno: { umbralDuro: 1.05, umbralBlando: 0.95, pesoDuro: 3, pesoBlando: 1 },
    // HOUSE VA POR NOMBRE, NO POR ENERGÍA (2026-09-21). Aquí el umbral por energía mide lo
    // que NO se pide: las caras de más energía de house son `jackin` (1.16), `uk-garage`
    // (1.10) y `disco-house` (1.08), que son MÁS FIESTA, no más duras. Lo oscuro del género
    // es `dark` (hipnótica) y lo que empuja sin ablandarse es `peak` y `progressive`; lo
    // blando son `deep`, `soulful` y `soulful-house`. Medido antes de escribir esto: con el
    // umbral de energía el sesgo habría sacado disco y jackin, o sea lo contrario.
    // El peso es 2 y no 3 porque el usuario pidió "parecido" a techno, no lo mismo, y
    // `classic` —la cara que DEFINE el género— se queda en el peso neutro a propósito.
    // MÁS ÉPICA, MENOS PENA (2026-10-11, el usuario: «todas con la misma emoción melancólica» y «un poco
    // más de épica»): `dark` (melancolía, hipnótica) sale del bloque que se sobrepesa y queda neutra; las
    // dos ÉPICAS (peak, progressive) pasan de 2 a 3 papeletas.
    house: { duras: ['peak', 'progressive', 'melodic-house'], blandas: ['deep', 'soulful', 'soulful-house'], pesoDuro: 3, pesoBlando: 0.5 },
  };
  // Papeletas del sesgo duro de un género (null si no tiene). Dos formas de decir cuál es dura: por ENERGÍA
  // (fusión, techno — ahí la escala de energía de la familia sí ordena de blando a duro) o por NOMBRE (house).
  function papeletasDelSesgo(genre) {
    const sesgoDuro = (window.SESGO_DURO === false) ? null : SESGO_DURO_POR_GENERO[genre];
    if (!sesgoDuro) return null;
    const pesoCana = (genre === 'fusion' && Number.isFinite(Number(window.FUSION_PESO_CANA)))
      ? Math.max(0, Number(window.FUSION_PESO_CANA)) : sesgoDuro.pesoDuro;
    const pesoCalma = (genre === 'fusion' && Number.isFinite(Number(window.FUSION_PESO_CALMA)))
      ? Math.max(0, Number(window.FUSION_PESO_CALMA)) : sesgoDuro.pesoBlando;
    return (receta) => {
      if (sesgoDuro.duras) {
        const nombre = String(receta.name || '');
        if (sesgoDuro.duras.includes(nombre)) return pesoCana;
        return (sesgoDuro.blandas || []).includes(nombre) ? pesoCalma : 1;
      }
      const energia = Number(receta.energy) || 1;
      if (energia >= sesgoDuro.umbralDuro) return pesoCana;
      return energia < sesgoDuro.umbralBlando ? pesoCalma : 1;
    };
  }

  // CUÁNTAS VECES ENTRA CADA CARA EN LA BOLSA (2026-10-03). Las tres reglas que antes sorteaban UNA cara
  // —sesgo duro, gusto aprendido, balance por subgénero— pasan a ser copias: la cara dura de techno entra
  // ~7 veces por cada vez de una blanda (3 / 0,45, la misma proporción de antes), el subgénero de una sola
  // cara entra tantas veces como caras tiene el más grande. Nunca menos de una copia (ninguna cara se borra)
  // ni más de ocho (una bolsa no es un bucle). Mismo orden de prioridad que el sorteo: con sesgo, ni gusto ni
  // balance (en fusión el balance ES el "se difumina" del 08-28).
  function copiasDeLaBolsa(pool, genre) {
    const sesgo = papeletasDelSesgo(genre);
    let gusto = null;
    if (!sesgo && window.Veredictos && typeof window.Veredictos.gustoPorCara === 'function') {
      try { gusto = window.Veredictos.gustoPorCara(genre); } catch (e) { window.RedDeFallos?.avisar(e, 'gusto aprendido'); }
    }
    const carasPorSubgenero = {};
    for (const receta of pool) {
      const subgenero = String(receta.subgenre || '').toLowerCase();
      if (subgenero) carasPorSubgenero[subgenero] = (carasPorSubgenero[subgenero] || 0) + 1;
    }
    const balancea = !sesgo && window.SUBGENRE_BALANCE !== false && Object.keys(carasPorSubgenero).length > 2;
    const pesos = pool.map((receta) => {
      let peso = sesgo ? sesgo(receta) : 1;
      const nota = gusto ? gusto[String(receta.name || '')] : NaN;
      if (Number.isFinite(nota)) peso *= nota > 0.3 ? 2 : (nota < -0.3 ? 0.5 : 1);
      const delSubgenero = carasPorSubgenero[String(receta.subgenre || '').toLowerCase()];
      return balancea && delSubgenero ? peso / delSubgenero : peso;
    });
    const pesoMinimo = Math.min(...pesos.filter((peso) => peso > 0)) || 1;
    return pesos.map((peso) => Math.max(1, Math.min(8, Math.round(peso / pesoMinimo))));
  }

  // LA BOLSA QUE NO SE SALTABAN (2026-10-03, el usuario: "¿es posible que suenen todas las canciones
  // parecidas?"). Medido con `npm run variedad` (5 canciones): techno bunker 3 de 5, reggae steppers 3 de 5,
  // y caras repetidas en rock, celta, hip hop, flamenco y jazz. La bolsa solo devuelve caras CANDIDATAS, y
  // antes de ella el sesgo duro (techno/house/fusión), el gusto aprendido y el balance por subgénero dejaban
  // UNA candidata sorteada con reemplazo: la bolsa no tenía nada que repartir y cada canción era un dado
  // nuevo. Ahora esas reglas entran como copias (copiasDeLaBolsa) y la bolsa reparte: cada cara pone sus
  // copias EQUIESPACIADAS con una fase al azar por época, así lo duro abunda igual que antes pero la misma
  // cara no vuelve hasta pasadas las demás. Sigue siendo determinista por (género, contador): el enlace de
  // canción no cambia de contrato. El salto de 2 en 2 del contador al cambiar de género a mano NO era la
  // causa: en una época las posiciones son distintas para contadores distintos, así que saltar no repite,
  // solo deja caras para la época siguiente (que se baraja de nuevo).
  // (Sus knobs, CARA_SIN_REPETIR y BOLSA_PONDERADA, se inlinearon el 2026-10-24.)
  // El orden de la bolsa de una época: cada cara pone sus copias equiespaciadas con una fase al azar.
  function fichasDeLaEpoca(pool, copias, genre, epoca) {
    const patrones = window.StrudelPatterns;
    const azarDeLaBolsa = patrones.mulberry32(patrones.hashSeed(String(genre || ''), epoca, 'cara-bag'));
    const fichas = [];
    pool.forEach((receta, indice) => {
      const fase = azarDeLaBolsa();
      for (let copia = 0; copia < copias[indice]; copia += 1) fichas.push({ nombre: receta.name, posicion: (copia + fase) / copias[indice] });
    });
    fichas.sort((primera, segunda) => primera.posicion - segunda.posicion || String(primera.nombre).localeCompare(String(segunda.nombre)));
    return fichas.map((ficha) => ficha.nombre);
  }

  // LA COSTURA ENTRE BOLSAS (2026-10-03, tarde). Al pasar de una bolsa a la siguiente se barajaba de nuevo y una
  // cara podía volver enseguida: en hiphop (5 caras) boom-bap sonó en la 3.ª y la 5.ª canción. Ahora las
  // primeras `costura` fichas de la bolsa nueva no pueden ser ninguna de las últimas `costura` de la anterior
  // (costura = la mitad de las caras, el máximo que siempre se puede cumplir): entre dos veces de la misma cara
  // al cruzar la costura caben al menos `costura` canciones. Cada bolsa depende de cómo quedó cosida la
  // anterior, así que se cose en cadena desde la época 0 —determinista por (género, contador)—, con memoria
  // para no rehacer la cadena en cada canción.
  const memoriaDeCosturas = new Map();
  // LA COSTURA NO DEBE CREAR PAREJAS (2026-11-05, simulado con este mismo código en techno: industrial-push en las
  // canciones 32 y 33, bunker en 36 y 37, peaktime en 38 y 39…). El intercambio dejaba la ficha vetada en la
  // primera posición libre sin mirar a sus vecinas, y las copias equiespaciadas de una cara dura quedaban
  // pegadas. Ahora el hueco se rellena con una ficha que no repita a sus vecinas en NINGUNO de los dos sitios, y
  // una pasada final deshace las parejas que queden (sin meter vetadas en la costura).
  function cabeSinRepetir(bolsa, indice, nombre, vetadas, costura) {
    if (indice < costura && vetadas.has(nombre)) return false;
    return bolsa[indice - 1] !== nombre && bolsa[indice + 1] !== nombre;
  }
  function intercambioLimpio(bolsa, hueco, libre, vetadas, costura) {
    const nombreDelHueco = bolsa[hueco];
    const nombreLibre = bolsa[libre];
    if (nombreDelHueco === nombreLibre) return false;
    [bolsa[hueco], bolsa[libre]] = [nombreLibre, nombreDelHueco];
    const limpio = cabeSinRepetir(bolsa, hueco, nombreLibre, vetadas, costura) && cabeSinRepetir(bolsa, libre, nombreDelHueco, vetadas, costura);
    if (!limpio) [bolsa[hueco], bolsa[libre]] = [nombreDelHueco, nombreLibre];
    return limpio;
  }
  function coserBolsa(bolsa, colaAnterior, costura) {
    const vetadas = new Set(colaAnterior);
    for (let hueco = 0; hueco < Math.min(costura, bolsa.length); hueco += 1) {
      if (!vetadas.has(bolsa[hueco])) continue;
      for (let libre = costura; libre < bolsa.length; libre += 1) {
        if (!vetadas.has(bolsa[libre]) && intercambioLimpio(bolsa, hueco, libre, vetadas, costura)) break;
      }
    }
    // Las parejas que queden (de la costura o de la propia baraja): la segunda ficha se cambia por la primera
    // que encaje más adelante; si ninguna encaja, se queda (una pareja es mejor que una bolsa rota).
    for (let indice = 1; indice < bolsa.length; indice += 1) {
      if (bolsa[indice] !== bolsa[indice - 1]) continue;
      for (let libre = indice + 1; libre < bolsa.length; libre += 1) {
        if (intercambioLimpio(bolsa, indice, libre, vetadas, costura)) break;
      }
    }
  }
  function bolsaCosida(pool, copias, genre, epoca) {
    const costura = Math.max(1, Math.floor(pool.length / 2));
    const clave = [genre, costura, copias.join(','), pool.map((receta) => receta.name).join(',')].join('|');
    let memoria = memoriaDeCosturas.get(clave);
    if (!memoria || memoria.epoca > epoca) memoria = { epoca: -1, bolsa: null };
    let bolsa = memoria.bolsa;
    for (let cadaEpoca = memoria.epoca + 1; cadaEpoca <= epoca; cadaEpoca += 1) {
      const nueva = fichasDeLaEpoca(pool, copias, genre, cadaEpoca);
      if (bolsa) coserBolsa(nueva, bolsa.slice(-costura), costura);
      bolsa = nueva;
    }
    memoriaDeCosturas.set(clave, { epoca, bolsa });
    return bolsa.slice();
  }

  function elegirCaraSinRepetir(pool, candidatas, genre, state, currentName) {
    const patrones = window.StrudelPatterns;
    if (!patrones || typeof patrones.mulberry32 !== 'function' || typeof patrones.hashSeed !== 'function') return null;
    if (!Array.isArray(pool) || pool.length < 2 || !Array.isArray(candidatas) || !candidatas.length) return null;
    const nombresCandidatos = new Set(candidatas.map((receta) => receta.name));
    const copias = copiasDeLaBolsa(pool, genre);
    const largoDeLaBolsa = copias.reduce((suma, copiasDeLaCara) => suma + copiasDeLaCara, 0);
    const contadorDeCancion = Math.abs(Number((state || {}).autoComposerSongCounter) || 0);
    const epoca = Math.floor(contadorDeCancion / largoDeLaBolsa);
    const bolsa = bolsaCosida(pool, copias, genre, epoca);
    // Si el mood o la calma dejaron solo unas candidatas, la bolsa se recorre SOLO entre ellas: avanzar
    // hasta la siguiente candidata desde turnos vecinos caía siempre en la misma (dos sean-nós seguidos).
    const enJuego = bolsa.filter((nombre) => nombresCandidatos.has(nombre));
    if (!enJuego.length) return null;
    const turno = contadorDeCancion % enJuego.length;
    for (let paso = 0; paso < enJuego.length; paso += 1) {
      const nombre = enJuego[(turno + paso) % enJuego.length];
      if (nombre && nombre !== currentName) return nombre;
    }
    return null;
  }

  window.BolsaDeCaras = { elegir: elegirCaraSinRepetir, papeletasDelSesgo };
})();
