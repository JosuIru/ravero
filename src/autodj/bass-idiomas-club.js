/**
 * BAJISTAS DE CLUB — los idiomas de bajo de la electrónica de pista.
 * ============================================================================
 * (2026-09-02, "dale con el bajo de la electrónica".) Hasta hoy techno, minimal, house,
 * deephouse, techhouse, trance y dark compartían UN bajista (el offbeat genérico de
 * bass-line-generator, o el rolling de goa): un carácter para siete idiomas, y el
 * informe los tenía a 50 en bajo. Aquí vive cada uno:
 *   · house: el REBOTE raíz-octava (Chicago / French house)
 *   · deephouse: sub LARGO con la séptima menor de color
 *   · techhouse: síncopa PICADA con octavas
 *   · techno: por CARA (tk-deepdub pedal · tk-peaktime corcheas · hipnótico offbeat ·
 *     minimal/nave vacía: raíz en el 1 y el 3)
 *   · tranceOffbeat: el contratiempo con las dos semicorcheas de anacrusa (no rolling)
 *   · pedalOscuro (dark): raíz larga con la b2 frigia
 *   · dembow (reggaetón): el grave dibuja el dembow entero
 * Módulo aparte para no engordar bass-line-generator (el guardián de tamaño lo frenó).
 * Recibe los helpers del generador por inyección (crear(helpers)); UN namespace global.
 * Todos deterministas por compás (figura = posición en la frase de 4) y con régimen de
 * valle (energía baja = pocas notas largas). Knob: BASS_IDIOMAS_CLUB=false (en el generador).
 */
(function () {
  'use strict';

  function caraDeLaCancionDelToque() {
    try { return String(window.state?.autoComposerSongRecipe?.subgenre || window.state?.autoComposerSongRecipe?.name || '').toLowerCase(); } catch (e) { return ''; }
  }
  // Las decisiones de UNA canción sobre la forma de su bajista (semilla: género, cara y nº de canción; la misma canción,
  // el mismo bajo). Hoy solo deephouse; los demás bajistas de club varían en riff-de-bajo-de-cancion.js.
  let toqueEnCache = { clave: null, toque: null };
  function toqueDeLaCancion(genero) {
    const contador = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    const clave = `${genero}|${caraDeLaCancionDelToque()}|${contador}`;
    if (toqueEnCache.clave === clave) return toqueEnCache.toque;
    const patrones = window.StrudelPatterns;
    const aleatorio = (patrones && typeof patrones.mulberry32 === 'function') ? patrones.mulberry32(patrones.hashSeed(genero, contador, caraDeLaCancionDelToque(), 'toque-del-bajista')) : () => 0;
    const elegir = (opciones) => opciones[Math.floor(aleatorio() * opciones.length)];
    const fantasma = elegir([null, 3, 11]);
    const toque = {
      segunda: elegir([6, 6, 7]),
      cierre: elegir([14, 14, 13, 15]),
      primeraLarga: aleatorio() < 0.6,
      fantasma,
      fantasmaDeRespuesta: elegir([null, 3, 11, 15].filter((paso) => paso !== fantasma)),
    };
    toqueEnCache = { clave, toque };
    return toque;
  }

  function notaDeColorEnLaEscala(raiz, quinta) {
    const estado = window.state || {};
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Array.isArray(escala) || escala.length < 5 || !Number.isFinite(tonica)) return raiz + 10;
    const clase = (valor) => (((Math.round(Number(valor)) % 12) + 12) % 12);
    const clasesDeLaEscala = new Set(escala.map((intervalo) => clase(tonica + intervalo)));
    if (clasesDeLaEscala.has(clase(raiz + 10))) return raiz + 10;
    return clasesDeLaEscala.has(clase(raiz + 9)) ? raiz + 9 : quinta;
  }

  // CHILLOUT: el bajo DOWNTEMPO (2026-12-12, lector escritor-comun). Compartía el contrabajo sinfónico de
  // classical/orchestral/cinematic (blancas raíz-quinta: 31 % de sus células eran figuras de classical). El chillout
  // es groove lento de club, no orquesta: bajo redondo que se sienta detrás del tiempo, con la raíz larga en el uno,
  // una síncopa que contesta al bombo partido y la línea que conduce al acorde siguiente. Valle = la raíz sola.
  // Fuera de crear() para no engordarla (guardián de tamaño de función): recibe los mismos helpers.
  function bajistaDeChillout({ nota, saltoOctava, aproxAlCambio, QUINTA }) {
    return function generarCompasChillout(raiz, base, vel, energia, compasIndex, raizSiguiente) {
      const oct = saltoOctava(raiz);
      const quinta = raiz + QUINTA;
      const aprox = aproxAlCambio(raizSiguiente, raiz, quinta);
      const v = Math.max(34, (Number(vel) || 70) - 8);
      if (energia < 0.3) return [nota(raiz, base + 0, 12, v)];
      const figura = (((compasIndex % 4) + 4) % 4);
      if (figura === 0) return [nota(raiz, base + 0, 6, v), nota(raiz, base + 7, 3, v - 10), nota(quinta, base + 10, 6, v - 6)];
      if (figura === 1) return [nota(raiz, base + 0, 3, v), nota(oct, base + 3, 3, v - 12), nota(quinta, base + 8, 4, v - 6), nota(raiz, base + 14, 2, v - 10)];
      if (figura === 2) return [nota(raiz, base + 0, 10, v), nota(quinta, base + 10, 2, v - 10), nota(oct, base + 12, 4, v - 8)];
      return [nota(raiz, base + 0, 6, v), nota(quinta, base + 6, 4, v - 8), nota(aprox, base + 12, 4, v - 6)];
    };
  }

  // EL CONTRABAJO DE CADA ORQUESTA (2026-12-12, lector escritor-comun: classical, orchestral y cinematic tocaban las
  // mismas tres figuras —pedal, blancas raíz-quinta y una conducción sincopada—, hasta el 55 % de las células de
  // classical). Orchestral se queda con ellas, que son las del contrabajo sinfónico. Classical toca bajo continuo:
  // negras que caminan y cadencia al acorde siguiente, sin síncopa. Cinematic es peso: la raíz que insiste y cae.
  // Devuelve null si el género no tiene figura propia (y entonces manda generarCompasSostenido).
  // EL OSTINATO DEL CLÍMAX DE CINE (2026-12-14, juez de caras: cinematic:lamento-epico con COLA-RECICLADA en el bajo —sus
  // tres figuras rotaban compás a compás toda la canción y desde el 69 no estrenaba nada—). La banda sonora épica guarda
  // para el clímax su recurso más reconocible: las cuerdas graves que empujan en ostinato. En el pico, corcheas de raíz
  // con la octava; en el final, el galope (corchea y dos semicorcheas) que lleva al último acorde.
  const FASES_DEL_OSTINATO_DE_CINE = /^(peak|final|climax|drop)$/;
  function ostinatoDeCine(nota, { raiz, quinta, base, v }, fase) {
    if (fase === 'final') {
      const golpes = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];
      return golpes.map((paso) => nota(paso === 12 ? quinta : raiz, base + paso, paso % 4 === 0 ? 2 : 1, paso % 4 === 0 ? v : v - 10));
    }
    return [0, 2, 4, 6, 8, 10, 12, 14].map((paso) => nota(paso % 8 === 4 ? raiz + 12 : raiz, base + paso, 2, paso % 4 === 0 ? v : v - 8));
  }
  function contrabajoPorGenero(nota, { raiz, quinta, aprox, base, v, figura, compas }) {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (genero === 'classical') {
      if (figura === 0) return [nota(raiz, base + 0, 4, v), nota(quinta, base + 4, 4, v - 8), nota(raiz, base + 8, 4, v - 4), nota(aprox, base + 12, 4, v - 8)];
      if (figura === 1) return [nota(raiz, base + 0, 8, v), nota(quinta, base + 8, 4, v - 8), nota(aprox, base + 12, 4, v - 6)];
      return [nota(raiz, base + 0, 12, v), nota(aprox, base + 12, 4, v - 8)];
    }
    if (genero === 'cinematic') {
      const fase = Number.isFinite(compas) && typeof window.getAutoComposerPhaseAtBar === 'function'
        ? String((window.getAutoComposerPhaseAtBar(compas) || {}).key || '').toLowerCase() : '';
      if (FASES_DEL_OSTINATO_DE_CINE.test(fase)) return ostinatoDeCine(nota, { raiz, quinta, base, v }, fase);
      if (figura === 0) return [nota(raiz, base + 0, 16, v)];
      if (figura === 1) return [nota(raiz, base + 0, 8, v), nota(raiz, base + 8, 4, v - 6), nota(aprox, base + 12, 4, v - 8)];
      return [nota(raiz, base + 0, 6, v), nota(raiz, base + 6, 6, v - 8), nota(quinta, base + 12, 4, v - 6)];
    }
    return null;
  }

  function crear(helpers) {
    const { nota, saltoOctava, aproxAlCambio, QUINTA, rollingVariaOn } = helpers;

    // Cuatro bajistas para los siete géneros que compartían el offbeat genérico. Todos son
    // deterministas por compás (figura = posición en la frase de 4) y respetan el régimen
    // de valle (energía baja = pocas notas largas), como sus hermanos.
    const caraDeLaCancion = caraDeLaCancionDelToque;

    // HOUSE: el rebote raíz-octava. Chicago y French house viven de ese salto: la raíz en el
    // uno, la octava como anacrusa corta antes del dos y del cuatro, y la línea vuelve a casa.
    // deephouse: sub LARGO con la séptima menor de color en el segundo compás de la frase.
    // techhouse: síncopa PICADA, notas cortas con octavas y un rebote antes del cambio.
    function generarCompasHouse(raiz, base, vel, energia, compasIndex, raizSiguiente, variante) {
      const notas = [];
      const oct = saltoOctava(raiz);
      const quinta = raiz + QUINTA;
      // LA NOTA DE COLOR ES DE LA ESCALA (2026-11-10, medido en deephouse/lounge, cara en mayor: la ♭7 fija sonaba contra
      // la 7.ª mayor del pad, los acordes y el stab en 41 de 96 compases — Si♭ contra Si). La séptima menor si la escala
      // la tiene; si no, la sexta (el color de los subs de deep sobre acordes mayores); si tampoco, la quinta.
      const septima = notaDeColorEnLaEscala(raiz, quinta);
      const aprox = aproxAlCambio(raizSiguiente, raiz, quinta);
      const figura = (((compasIndex % 4) + 4) % 4);
      const valle = energia < 0.4;
      if (variante === 'deephouse') {
        // EL SUB LARGO, TOCADO POR ESTA CANCIÓN (2026-10-30, auditoría de caras: el bajo de deephouse idéntico en las tres
        // canciones de cinco de sus ocho caras; con su energía baja este es el bajista que suena casi siempre). La forma se
        // queda —larga en el uno, la séptima de color, larga en el tres, la quinta de cierre—; la canción decide dónde cae
        // la segunda (contratiempo o síncopa), si la de cierre anticipa o se retrasa, el fantasma de octava y si la primera
        // respira antes. El compás par responde con el fantasma en el otro sitio.
        const toque = toqueDeLaCancion('deephouse');
        const respuesta = (((compasIndex % 2) + 2) % 2) === 1;
        notas.push(nota(raiz, base + 0, toque.primeraLarga ? 6 : 4, vel));
        notas.push(nota(figura === 2 ? septima : raiz, base + toque.segunda, 2, vel - 8));
        notas.push(nota(raiz, base + 10, 4, vel - 4));
        notas.push(nota(figura === 3 ? aprox : quinta, base + toque.cierre, 2, vel - 10));
        const fantasma = respuesta ? toque.fantasmaDeRespuesta : toque.fantasma;
        // Fantasma de RAÍZ (no de octava): el sub de deep vive en MIDI 28-43 (carta) y la octava lo sacaba del registro.
        if (!valle && fantasma !== null) notas.push(nota(raiz, base + fantasma, 1, vel - 16));
        return notas;
      }
      if (variante === 'techhouse') {
        if (valle) {
          notas.push(nota(raiz, base + 0, 3, vel), nota(raiz, base + 6, 2, vel - 6), nota(raiz, base + 10, 3, vel - 4), nota(raiz, base + 14, 2, vel - 8));
          return notas;
        }
        // MICRO (12-13, su carta: «sub corto, 2-5 ataques por compás»): tres golpes fuera del bombo y la aproximación al cerrar.
        if (String((window.getActiveSongRecipe?.() || {}).name || '') === 'micro') {
          notas.push(nota(raiz, base + 2, 1, vel), nota(figura % 2 ? oct : raiz, base + 6, 1, vel - 6), nota(raiz, base + 10, 2, vel - 2));
          if (figura === 3) notas.push(nota(aprox, base + 14, 2, vel - 6));
          return notas;
        }
        notas.push(nota(raiz, base + 0, 1, vel), nota(raiz, base + 3, 1, vel - 6));
        notas.push(nota(oct, base + 6, 1, vel - 4));
        notas.push(nota(raiz, base + 8, 2, vel - 2));
        notas.push(nota(raiz, base + 11, 1, vel - 6));
        notas.push(nota(figura % 2 ? oct : quinta, base + 13, 1, vel - 10));
        notas.push(nota(figura === 3 ? aprox : raiz, base + 14, 2, vel - 4));
        return notas;
      }
      // house clásico
      // FUERA DEL BOMBO (2026-10-11, "si fueras el mejor productor de house…"): el rebote ponía la
      // raíz en 0, 8 y 12 —tres de siete notas encima del 909— y el valle en 0. En house el bombo
      // da el golpe y el bajo el rebote: vive en el hueco del contratiempo y el sidechain lo hace
      // respirar, no lo tapa. El salto de octava se queda como anacrusa antes del 2 y del 4.
      // Knob: window.BAJO_HOUSE_A_CONTRATIEMPO = false devuelve el rebote sobre el bombo.
      if (window.BAJO_HOUSE_A_CONTRATIEMPO !== false) {
        if (valle) {
          notas.push(nota(raiz, base + 2, 3, vel), nota(raiz, base + 6, 2, vel - 6), nota(raiz, base + 10, 3, vel - 4), nota(oct, base + 14, 2, vel - 10));
          return notas;
        }
        notas.push(nota(raiz, base + 2, 1, vel));
        notas.push(nota(oct, base + 3, 1, vel - 10));                       // anacrusa de octava antes del 2
        notas.push(nota(raiz, base + 6, 3, vel - 2));                       // la larga del contratiempo: el rebote cae aquí
        notas.push(nota(figura === 2 ? quinta : raiz, base + 10, 1, vel - 4));
        notas.push(nota(oct, base + 11, 1, vel - 10));                      // anacrusa de octava antes del 4
        notas.push(nota(figura === 3 ? aprox : oct, base + 14, 2, vel - 6));
        return notas;
      }
      if (valle) {
        notas.push(nota(raiz, base + 0, 4, vel), nota(raiz, base + 6, 2, vel - 6), nota(raiz, base + 10, 4, vel - 4), nota(oct, base + 14, 2, vel - 10));
        return notas;
      }
      notas.push(nota(raiz, base + 0, 2, vel));
      notas.push(nota(oct, base + 3, 1, vel - 10));                       // anacrusa de octava antes del 2
      notas.push(nota(raiz, base + 6, 2, vel - 2));
      notas.push(nota(figura === 2 ? quinta : raiz, base + 8, 1, vel - 8));
      notas.push(nota(oct, base + 11, 1, vel - 10));                      // anacrusa de octava antes del 4
      notas.push(nota(raiz, base + 12, 2, vel - 4));
      notas.push(nota(figura === 3 ? aprox : oct, base + 14, 2, vel - 6));
      return notas;
    }

    // TECHNO: el bajo lo decide la CARA (las recetas tk-*), como ya hace su timbre:
    //   · tk-deepdub → pedal de sub casi quieto (el movimiento vive en el eco del acorde)
    //   · tk-warehouse y minimal → nave vacía: raíz en el 1 y en el 3, nada más
    //   · tk-peaktime / tk-push → corcheas que EMPUJAN con la octava rotando
    //   · tk-hipnotico y resto → offbeat entre kicks con un fantasma y la aproximación
    function generarCompasTechno(raiz, base, vel, energia, compasIndex, raizSiguiente, genero) {
      const notas = [];
      const oct = saltoOctava(raiz);
      const quinta = raiz + QUINTA;
      const aprox = aproxAlCambio(raizSiguiente, raiz, quinta);
      const figura = (((compasIndex % 4) + 4) % 4);
      const cara = caraDeLaCancion();
      const esMinimal = /minimal/.test(String(genero || ''));
      if (cara === 'tk-deepdub') {
        if (figura === 3) { notas.push(nota(raiz, base + 0, 12, vel), nota(figura === 3 ? aprox : quinta, base + 12, 4, vel - 10)); }
        else notas.push(nota(raiz, base + 0, 16, vel - (figura === 1 ? 4 : 0)));
        return notas;
      }
      if (esMinimal || cara === 'tk-warehouse' || energia < 0.4) {
        notas.push(nota(raiz, base + 0, 2, vel));
        notas.push(nota(raiz, base + 8, 2, vel - 6));
        if (figura === 1 && energia > 0.5) notas.push(nota(oct, base + 11, 1, vel - 16));
        if (figura === 3 && Number.isFinite(raizSiguiente)) notas.push(nota(aprox, base + 14, 2, vel - 10));
        return notas;
      }
      if (/^(tk-peaktime|tk-push)$/.test(cara)) {
        const pasoMudo = rollingVariaOn() && figura !== 3 ? [4, 10, 8, 12][(Math.abs(compasIndex) + (raiz % 4)) % 4] : -1;
        for (let paso = 0; paso < 16; paso += 2) {
          if (paso === pasoMudo) continue;
          let pitch = raiz;
          if (paso === 14 && figura === 1) pitch = oct;
          else if (paso === 6 && figura === 2) pitch = quinta;
          else if (paso === 14 && figura === 3) pitch = aprox;
          notas.push(nota(pitch, base + paso, 2, vel - 6 + (paso % 4 === 0 ? 4 : 0)));
        }
        return notas;
      }
      // hipnótico / por defecto: offbeat entre kicks
      const bajoDeDark = /^dark$/.test(String(genero || '')) ? window.MiedoDeDark?.forma?.bajoDelSitio(compasIndex) : null;   // forma-de-dark.js
      if (bajoDeDark === 'ralea') return [nota(raiz, base + 2, 2, vel - 4), nota(figura === 3 ? oct : raiz, base + 10, 2, vel - 10)];
      [2, 6, 10, 14].forEach((paso) => notas.push(nota(raiz, base + paso, 2, vel - (paso === 2 ? 0 : 6))));
      if (figura === 1) notas[notas.length - 1] = nota(oct, base + 14, 2, vel - 4);
      if (figura === 2) notas.push(nota(raiz, base + 12, 1, vel - 14));
      if (figura === 3 && Number.isFinite(raizSiguiente)) notas[notas.length - 1] = nota(aprox, base + 14, 2, vel - 6);
      if (bajoDeDark === 'galopa') notas.push(nota(raiz, base + 5, 1, vel - 16), nota(raiz, base + 13, 1, vel - 16));
      return notas;
    }

    // TRANCE: el OFFBEAT con anacrusa. El bajo de trance no rueda (eso es goa/psy): va en el
    // contratiempo de cada pulso y, cuando la canción sube, mete las dos semicorcheas antes
    // del 2 y del 4 — el "da-da" que empuja el kick siguiente. La octava rota por frase.
    function generarCompasTranceOffbeat(raiz, base, vel, energia, compasIndex, raizSiguiente) {
      const notas = [];
      const oct = saltoOctava(raiz);
      const aprox = aproxAlCambio(raizSiguiente, raiz, raiz + QUINTA);
      const figura = (((compasIndex % 4) + 4) % 4);
      if (energia < 0.45) {
        notas.push(nota(raiz, base + 0, 6, vel), nota(raiz, base + 8, 6, vel - 4));
        if (figura === 1) notas.push(nota(oct, base + 14, 2, vel - 12));
        return notas;
      }
      [2, 6, 10, 14].forEach((paso) => notas.push(nota(raiz, base + paso, 2, vel - (paso === 2 ? 0 : 4))));
      if (energia > 0.6) {
        notas.push(nota(raiz, base + 5, 1, vel - 12), nota(raiz, base + 13, 1, vel - 12));   // anacrusas
      }
      if (figura === 1) notas[3] = nota(oct, base + 14, 2, vel - 4);
      if (figura === 3 && Number.isFinite(raizSiguiente)) notas[3] = nota(aprox, base + 14, 2, vel - 6);
      return notas;
    }

    // DEMBOW (reggaetón): el grave dibuja el patrón entero — bombo en el 1 y el 3, y las
    // dos cajas sincopadas (pasos 6 y 14). SOLO LA RAÍZ (oído 2026-09-02, "suena raro"):
    // reggaetón lleva glide de 808 (trigger-bass desliza el pitch desde la nota anterior),
    // y la primera versión metía una octava y una aproximación cromática entre notas
    // cortas — cuatro deslizamientos por compás, una sirena. El 808 del dembow vive en la
    // fundamental con notas LARGAS que suenan hasta el golpe siguiente; el movimiento lo
    // pone el ritmo, no la altura. El cambio de acorde llega solo, sin anunciarse.
    // EL 808 VIVE ABAJO (2026-11-24, juez: reggaeton:perreo con el 26 % de las notas por encima de MIDI 45; la carta del
    // dembow pide 28-45). Solo raíz, así que la altura la pone el acorde: en una progresión menor sobre Re, el VI y el VII
    // (Si♭, Do) caían una octava arriba, en la de la mano izquierda del piano. La raíz que pasa del La 2 baja una octava.
    const TECHO_DEL_808_DEL_DEMBOW = 45;
    function generarCompasDembow(raizDelAcorde, base, vel, energia) {
      const raiz = raizDelAcorde > TECHO_DEL_808_DEL_DEMBOW ? raizDelAcorde - 12 : raizDelAcorde;
      const notas = [];
      const denso = energia >= 0.4;
      notas.push(nota(raiz, base + 0, denso ? 6 : 8, vel));
      if (denso) notas.push(nota(raiz, base + 6, 2, vel - 8));
      notas.push(nota(raiz, base + 8, denso ? 6 : 8, vel - 2));
      if (denso) notas.push(nota(raiz, base + 14, 2, vel - 8));
      return notas;
    }

    // DARK: el PEDAL que amenaza. Raíz larga que apenas se mueve; en la frase, la quinta, la
    // octava y —si hay tensión— la b2 frigia como puñalada antes del compás siguiente.
    function generarCompasPedalOscuro(raiz, base, vel, energia, compasIndex, raizSiguiente) {
      const notas = [];
      const oct = saltoOctava(raiz);
      const quinta = raiz + QUINTA;
      const aprox = aproxAlCambio(raizSiguiente, raiz, quinta);
      const figura = (((compasIndex % 4) + 4) % 4);
      if (figura === 0) notas.push(nota(raiz, base + 0, 16, vel));
      else if (figura === 1) notas.push(nota(raiz, base + 0, 12, vel), nota(quinta, base + 12, 4, vel - 8));
      else if (figura === 2) {
        notas.push(nota(raiz, base + 0, energia > 0.6 ? 14 : 16, vel));
        // La b2, la puñalada: solo si el pedal sigue en la misma raíz y cae en ella (2026-11-21, censo: dark industrial,
        // bajo «desafinado» 9,6 %). Si el compás siguiente cambia de acorde, el Do# se quedaba colgado sobre el salto a
        // Sol, fuera de la escala menor de la cara: ahí entra por la aproximación al acorde nuevo, como la figura de cierre.
        const cambiaElAcorde = Number.isFinite(raizSiguiente) && (((raizSiguiente - raiz) % 12) + 12) % 12 !== 0;
        if (energia > 0.6) notas.push(nota(cambiaElAcorde ? aprox : raiz + 1, base + 14, 2, vel - 14));
      } else {
        notas.push(nota(raiz, base + 0, 10, vel), nota(oct, base + 10, 2, vel - 10), nota(aprox, base + 12, 4, vel - 6));
      }
      return notas;
    }

    return {
      chillout: bajistaDeChillout(helpers),
      house: (r, b, v, e, c, rs) => generarCompasHouse(r, b, v, e, c, rs, 'house'),
      deephouse: (r, b, v, e, c, rs) => generarCompasHouse(r, b, v, e, c, rs, 'deephouse'),
      techhouse: (r, b, v, e, c, rs) => generarCompasHouse(r, b, v, e, c, rs, 'techhouse'),
      techno: generarCompasTechno,
      tranceOffbeat: generarCompasTranceOffbeat,
      pedalOscuro: generarCompasPedalOscuro,
      dembow: generarCompasDembow,
    };
  }

  window.BassIdiomasClub = { crear, notaDeColorEnLaEscala, contrabajoPorGenero };
})();
