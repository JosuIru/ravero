/**
 * TECHNO POR CARA — la figura del bajo y la forma de la cama de cada cara de techno. (2026-10-05)
 * ================================================================================================
 * Usuario: «siempre sigue sonando misma progresión y mismo ritmo en todas las canciones» y «todas
 * las canciones tienen la misma melodía de base sobre la que oscilan las pistas». Medido con
 * `npm run variedad:pistas`: el escritor de techno del enrutador (refresh-managed-clip-midi) tocaba
 * el MISMO contratiempo 2-6-10-14 en las siete caras —ganando al bajista por cara de
 * bass-idiomas-club— y la cama repetía el 89 % de sus compases (la raíz, una redonda por compás).
 * Aquí vive lo que cada cara aporta; el enrutador solo lo consulta. Fuera del monolito a propósito
 * (check:tamano): las tablas por cara crecen, el enrutador no debe.
 *
 *   window.TechnoPorCara.figuraDelBajo(subgenero) → { groove, build, pico, duracion?, movimiento? } | null
 *   window.TechnoPorCara.formaDeLaCama(subgenero) → { intervalos, ataques, duracion, cadaDos? } | null
 *   window.TechnoPorCara.vozDelProceso(subgenero, contadorDeCancion) → preset de la voz del proceso | null
 *
 * Elecciones por oído de estudio, PENDIENTES DE OÍR.
 */
(function () {
  'use strict';

  const RODANTE = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15];

  // LA VOZ DEL PROCESO POR CARA (vivía en genre-track-instrument-map.js como TIMBRE_POR_CARA_TECHNO; aquí
  // desde 2026-11-05, usuario: «me parece que tienen todos el mismo timbre»). Cada cara tiene VARIAS voces
  // candidatas y cada canción elige UNA (fija dentro de la canción, distinta entre canciones: se siembra con el
  // contador de canción). Nunca suenan dos a la vez. Todas cumplen la regla anti-feria del 09-16: una voz,
  // detune 0, percusivas, sin campana tenida ni fuelle. La primera de cada lista es la que sonaba hasta hoy.
  //   tk-deepdub: dark-chord fuera también aquí (09-16 noche: seguía sonando a fuelle, repetido cada medio segundo).
  //   tk-hipnotico/peaktime/melodica: golpe FM, no acordeón (09-16 noche, accomp-reroll); UN GOLPE FM POR CARA
  //     (09-23, `npm run variedad`: MISMO-SOLISTA; «sonidos parecidos al fm-metal molan y no hay muchos»).
  //   tk-melodica: pluck (08-16, «menos electro arp») → dark-chord (09-16, «el techno sigue lleno de arpas») → fm-metal.
  //   tk-bunker: fm-golpe-oscuro → fm-metal (11-04): sus acordes ya son fm-golpe-oscuro y la voz cedía por el
  //     unísono a wt-pluck, el «arpa». No el wt-growl que la cara declara: es un BAJO (censo: ROL-AJENO).
  //   tk-warehouse no está: el groove seco de nave no quiere nada arriba (su clip se silencia en el enrutador).
  // Tanda 11-05 (una voz nueva por cara, para oírlas aisladas):
  //   tk-hipnotico + voz-golpe: el «ah» cortado de Detroit, la única voz que no es FM.
  //   tk-push + acid: el 303 como voz rítmica con acento sobre su receta industrial. El veto del 09-21 era al
  //     303 en el BAJO y a la paleta global; aquí es la voz de arriba, en una sola cara.
  //   tk-bunker + fm-tubo: el clang de tubo (tres portadores inarmónicos, cuerpo de 300 ms).
  // Segunda tanda 11-05 («dales»), presets en get-config.js (VOCES_DE_TECHNO_SIN_FM):
  //   tk-peaktime + lead-sync: sierra sincronizada mono, el filo de Berlín sin unísono.
  //   tk-melodica + blip-minimal: el «tic» con altura del minimal, casi percusión.
  const VOZ_DEL_PROCESO_POR_CARA = {
    'tk-deepdub':   ['fm-golpe-oscuro'],
    'tk-hipnotico': ['fm-marimba', 'voz-golpe'],
    'tk-peaktime':  ['fm-metal', 'lead-sync'],
    'tk-push':      ['industrial-stab', 'acid'],
    'tk-melodica':  ['fm-metal', 'blip-minimal'],
    'tk-bunker':    ['fm-metal', 'fm-tubo'],
    // 12-11: warehouse deja de ir vacía arriba y pasa a ser la cara de acid techno (la línea la escribe
    // escritores-de-pista con `linea303`; aquí, su timbre).
    'tk-warehouse': ['acid'],
  };

  // Por tramo de la canción: groove, build (segunda mitad de la frase) y pico/drop. `duracion` por
  // tramo es el gate en pasos; `movimiento` son intervalos sobre la raíz que rotan golpe a golpe.
  const FIGURA_DEL_BAJO = {
    'tk-deepdub':   { groove: [0], build: [0, 8], pico: [2, 6, 10, 14], duracion: { groove: 14, build: 7 } },   // pedal quieto: el movimiento vive en el eco
    'tk-warehouse': { groove: [0, 8], build: [0, 6, 8, 14], pico: [2, 6, 10, 14], duracion: { groove: 3, build: 2 } },   // nave vacía: raíz en el 1 y el 3
    'tk-peaktime':  { groove: [2, 4, 6, 10, 12, 14], build: [2, 4, 6, 8, 10, 12, 14], pico: RODANTE, movimiento: [0, 0, 12, 0] },   // corcheas que galopan, octava de empuje
    'tk-push':      { groove: [2, 3, 6, 7, 10, 11, 14, 15], build: [2, 3, 6, 7, 10, 11, 13, 14, 15], pico: RODANTE, movimiento: [0, 0, 0, 7] },    // pares que empujan, la quinta de apoyo (la b7 rozaba con los acordes por sección)
    'tk-bunker':    { groove: RODANTE, build: RODANTE, pico: RODANTE, movimiento: [0, 0, 0, 12] },  // rodante sin tregua con la octava (la b2 rodante contra acordes que cambian = «sucio», medido: bajo×acordes 2,06 → 0,03 %)
    'tk-melodica':  { groove: [2, 6, 10, 14], build: [2, 6, 7, 10, 14, 15], pico: [2, 3, 6, 7, 10, 11, 14, 15], movimiento: [0, 12, 7, 12] },   // canta: raíz, octava, quinta
  };

  // La cama nunca deja un compás sin nota: un clip vacío caería al relleno de ClipNotes.
  const FORMA_DE_LA_CAMA = {
    'tk-hipnotico': { intervalos: [0, 7], ataques: [0], duracion: 16, cadaDos: true },   // zumbido ancho que dura dos compases
    'tk-deepdub':   { intervalos: [0, 7, 10], ataques: [0], duracion: 16 },             // el acorde de dub sin tercera
    'tk-warehouse': { intervalos: [0], ataques: [0], duracion: 5 },                    // nave vacía: un respiro y silencio
    'tk-peaktime':  { intervalos: [12], ataques: [0], duracion: 16 },                  // una octava arriba: brillo sin melodía
    'tk-push':      { intervalos: [0], ataques: [0, 8], duracion: 7 },                 // respira a blancas con el empuje
    'tk-bunker':    { intervalos: [0, 1], ataques: [0], duracion: 16 },                // la b2 frigia pegada a la raíz
    'tk-melodica':  { intervalos: [0, 7, 12], ataques: [0], duracion: 16 },            // abierta: raíz, quinta y octava
  };

  // EL CIERRE DE FRASE DEL BAJO (2026-10-05, usuario: "las melodías de los bajos siempre suenan igual o van
  // hacia el mismo sitio"). El único gesto propio del bajo era saltar a la QUINTA en el paso 14 del último
  // compás de cada frase de cuatro: en todas las caras y todas las canciones, el mismo sitio. Ahora cada
  // canción elige su gesto entre los de su cara (el primero es su favorito) y cae en el último golpe real de
  // la figura. `null` = la frase cierra sin gesto. `'aprox'` = un semitono por debajo de la raíz siguiente.
  const CIERRES_POR_CARA = {
    'tk-hipnotico': [null, 7, 12],
    'tk-deepdub':   [7, 10, null],
    'tk-warehouse': [null, 12, 5],
    'tk-peaktime':  [12, 7, 5],
    'tk-push':      [7, 12, null],
    'tk-bunker':    [null, 12, 7],
    'tk-melodica':  [7, 5, 12, 10],
  };
  // Sin cierres cromáticos ('aprox', b2) desde el 2026-10-05: el usuario oyó techno «muy sucio» y la vara de roce lo
  // señaló —el semitono contra el acorde del compás—. El idioma se queda en quinta, octava, cuarta y b7.
  const CIERRES_POR_DEFECTO = [7, 12, 5, null];

  // LA BASE, UNA POR CANCIÓN (2026-12-16, «la base búnker no cambia nunca»): la tabla de las siete caras vive en
  // bases-de-club-data.js y el sorteo en bases-por-cancion.js (12-17, comunes a todo el club).

  const clave = (subgenero) => String(subgenero || '').toLowerCase();

  window.TechnoPorCara = {
    RODANTE,
    /**
     * La base del sótano de ESTA canción (kit, charles, figura y timbre del bajo), o null si la cara no tiene
     * varias. Fija dentro de la canción y distinta entre canciones: se siembra con el número de canción, como
     * la voz del proceso.
     */
    baseDeLaCancion(subgenero, contadorDeCancion) {
      const cara = clave(subgenero || ((window.state || {}).autoComposerSongRecipe || {}).subgenre);
      return window.BasesPorCancion ? window.BasesPorCancion.deLaCancion('techno', cara, contadorDeCancion) : null;
    },
    figuraDelBajo(subgenero) {
      const base = this.baseDeLaCancion(subgenero);
      // Tres de cada cuatro canciones componen la suya (base-compuesta.js, 12-27); el resto, la escrita a mano.
      const compuesta = window.BaseCompuesta?.bajo?.(subgenero) || null;
      const figura = compuesta || (base && base.bajo) || FIGURA_DEL_BAJO[clave(subgenero)] || null;
      if (base && !base.b2) return figura;
      // LA b2 VUELVE AL BÚNKER (2026-10-08, techno oscuro). Se quitó porque rozaba con «acordes que
      // cambian»; con el pedal oscuro de la gramática el búnker pasa siete de cada ocho compases en la
      // tónica, y la b2 rodante sobre un pedal frigio es el roce que amenaza, no suciedad.
      // Knob: window.TECHNO_BUNKER_B2 = false (la octava de antes).
      if (figura && clave(subgenero) === 'tk-bunker' && window.TECHNO_BUNKER_B2 !== false && window.TECHNO_OSCURO !== false) {
        return { ...figura, movimiento: [0, 0, 1, 0] };
      }
      return figura;
    },
    /** El gesto de cierre de frase de esta canción: intervalo sobre la raíz, 'aprox' o null. */
    cierreDelBajo(subgenero, cancion) {
      const opciones = CIERRES_POR_CARA[clave(subgenero)] || CIERRES_POR_DEFECTO;
      // La mitad de las canciones, el favorito de la cara; el resto reparte entre los demás.
      const numero = Math.abs(Math.round(Number(cancion) || 0));
      return numero % 2 === 0 ? opciones[0] : opciones[1 + (Math.floor(numero / 2) % Math.max(1, opciones.length - 1))];
    },
    /**
     * EL PAD DE NOTA LARGA (2026-10-05, usuario: «se va escuchando cada vez más denso y con menor calidad»;
     * en su consola, el pad de techno re-atacando Re–Sol♯ cada 0,4 s contra acordes en Sol). El pad de
     * techno lo escribe el genérico ClipNotes A PROPÓSITO: tríadas (TrancePad) y raíz+quinta sostenidas se
     * midieron peores en roce (08-09). Lo que faltaba probar es UNA sola voz, larga, sin repicar:
     *   'tonica' — pedal de tónica, una nota por bloque de 4 compases (no sigue la progresión)
     *   'raiz'   — la raíz de cada compás, ligada mientras no cambie
     * Registro 50-62: encima de la cama (≤ 48) y del bajo. Devuelve notas o null (knob apagado).
     * Knob: window.TECHNO_PAD_NOTA_LARGA = 'raiz' (por defecto) | 'tonica' | false (el genérico de antes).
     */
    padDeNotaLarga({ compases, raicesPorCompas, raizDelClip, tonica, pasosPorCompas }) {
      // Por defecto 'raiz' (roce-armonico, semilla 4242, 2 pasadas): deep-dub tritono 6,5-7,9 % → 3,6 %, semitono
      // 10-13 % → 8,7 %; melódica tritono 2,8 → 1,9 %, semitono igual. 'tonica' gana en deep-dub (tritono 1 %)
      // pero sube el semitono de melódica a 8,9 %: un pedal fijo choca cuando los acordes se mueven.
      const modo = window.TECHNO_PAD_NOTA_LARGA === undefined ? 'raiz' : window.TECHNO_PAD_NOTA_LARGA;
      if (modo !== 'tonica' && modo !== 'raiz') return null;
      // Registro: la tesitura de la ficha del instrumento del pad, acotada a 50-62 (encima de la cama y del bajo).
      let grave = 50; let aguda = 62;
      try {
        const banco = typeof window.getGenreTrackInstrument === 'function' ? window.getGenreTrackInstrument('techno', 'pad') : null;
        const tesitura = window.FichasDeInstrumento && banco ? window.FichasDeInstrumento.tesituraDe(banco) : null;
        if (tesitura) { grave = Math.max(grave, tesitura.grave); aguda = Math.min(aguda, tesitura.aguda); }
      } catch (error) { window.RedDeFallos?.avisar(error, 'tesitura del pad de techno'); }
      if (aguda - grave < 11) { grave = 50; aguda = 62; }
      const enRegistro = (altura) => {
        const nota = grave + ((((Math.round(altura) - grave) % 12) + 12) % 12);
        return nota > aguda ? nota - 12 : nota;
      };
      const notas = [];
      for (let compas = 0; compas < compases; compas += 1) {
        const raiz = modo === 'tonica'
          ? tonica
          : (Array.isArray(raicesPorCompas) && Number.isFinite(Number(raicesPorCompas[compas])) ? Number(raicesPorCompas[compas]) : raizDelClip);
        const altura = enRegistro(raiz);
        const ultima = notas[notas.length - 1];
        // Ligada mientras no cambie la nota; en 'tonica', un ataque nuevo cada cuatro compases (respira).
        if (ultima && ultima.pitch === altura && !(modo === 'tonica' && compas % 4 === 0)) { ultima.durationSteps += pasosPorCompas; continue; }
        notas.push({ pitch: altura, startStep: compas * pasosPorCompas, durationSteps: pasosPorCompas, velocity: 44, selected: false });
      }
      return notas.length ? notas : null;
    },
    /** Lo que llama el enrutador: escribe el clip del pad si el knob lo pide. Devuelve true si escribió. */
    escribirPad(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition }) {
      if (!Number.isFinite(chordRootForClip)) return false;
      const raizDeTonica = Number((window.state || {}).autoComposerPhraseRoot);
      const notas = this.padDeNotaLarga({
        compases: Math.max(1, Math.min(8, Math.round(Number(clip && clip.durationBars) || 1))), raicesPorCompas: chordRootPerBarForClip,
        raizDelClip: chordRootForClip, tonica: Number.isFinite(raizDeTonica) ? raizDeTonica : chordRootForClip, pasosPorCompas: window.STEPS || 16,
      });
      if (!notas) return false;
      midiClip.notes = notas;   // la hora de la modificación la pone el enrutador (el compositor no toca el reloj)
      if (typeof traceComposition === 'function') traceComposition({ generator: 'TechnoPadNotaLarga', role: 'pad' });
      return true;
    },
    /**
     * LOS ACORDES DE TECHNO (2026-10-05, hueco de idioma medido con `npm run pisotones`: la pista `chords` la
     * escribía el comping genérico, RhythmPattern, en todos los clips). El acorde con cola ya existía para la
     * voz del proceso y para fusión; aquí llega a su pista. Dos golpes por compás en las caras que empujan,
     * uno (y cada dos compases) en las escasas.
     */
    escribirAcordes(midiClip, contexto) {
      if (!window.ElectronicaQuePulsa) return false;
      const cara = clave(((window.state || {}).autoComposerSongRecipe || {}).subgenre);
      const golpesPorCompas = /^(tk-peaktime|tk-push|tk-bunker)$/.test(cara) ? 2 : 1;
      return window.ElectronicaQuePulsa.generarAcordeDeTechnoConCola(midiClip, { ...contexto, golpesPorCompas });
    },
    formaDeLaCama(subgenero) {
      return FORMA_DE_LA_CAMA[clave(subgenero)] || null;
    },
    /** La voz del proceso de esta cara en esta canción (ver VOZ_DEL_PROCESO_POR_CARA). null = la cara no la fija. */
    vozDelProceso(subgenero, contadorDeCancion) {
      const cara = clave(subgenero);
      const candidatas = VOZ_DEL_PROCESO_POR_CARA[cara];
      if (!candidatas || !candidatas.length) return null;
      if (candidatas.length === 1 || !window.Semillas) return candidatas[0];
      const indice = window.Semillas.indiceEstable(`techno|voz-del-proceso|${cara}|${Number(contadorDeCancion) || 0}`, candidatas.length);
      return candidatas[indice] || candidatas[0];
    },
  };
})();
