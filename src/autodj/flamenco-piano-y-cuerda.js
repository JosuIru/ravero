/**
 * FLAMENCO · EL PIANO Y LA CUERDA DEL CUADRO
 * ============================================================================
 * EXTRAÍDO de `flamenco-de-clip.js` el 2026-09-15, el mismo día que se escribieron: la
 * paleta por cara le metió 152 líneas de golpe y el guardián de tamaño se puso en rojo
 * (581 contra un tope de 549). No hay reescritura: el cuerpo es el mismo línea por línea.
 *
 * QUÉ VIVE AQUÍ: las DOS VOCES INVITADAS que la paleta por cara trae al cuadro flamenco
 * —el piano del flamenco-jazz y el violín de las alegrías— más el ayudante de octava que
 * ambas comparten. Se leen juntas porque comparten el mismo problema: entrar en un género
 * que ya tiene su voz (la falseta) sin convertirse en una segunda falseta. Las dos lo
 * resuelven igual, cediendo el sitio cuando la guitarra tiene la palabra.
 *
 * El rasgueo, la respuesta del instrumento y los saneos se quedan en `flamenco-de-clip.js`:
 * esos son el género, esto son los invitados. Allí quedan los wrappers de tres líneas, así
 * que `window.FlamencoDeClip` sigue siendo la única puerta y nadie fuera nota el corte.
 *
 * LOS AYUDANTES compartidos llegan por `window.UtilesDeClipMidi`, resueltos en el momento
 * de la llamada: el orden de los `<script>` da igual.
 */
(function() {
  'use strict';


  // ── EL PIANO FLAMENCO (2026-09-15) ──────────────────────────────────────────────────────
  // En el flamenco-jazz el piano entra en el cuadro sin desalojar a la guitarra.
  // Por eso NO toca el rasgueo con otro timbre —eso serían dos manos haciendo lo mismo, que es
  // justo lo que el género evita ("sin 3ª guitarra que emborrone")— sino lo que un pianista
  // toca de verdad detrás del toque: la mano izquierda marca los APOYOS del palo en el grave y
  // la derecha deja caer el voicing en un subconjunto de esos apoyos, con hueco entre medias.
  //
  // Densidad a propósito BAJA: el rasgueo escribe ~400 notas por clip y este ronda las 120. El
  // piano acompaña; si iguala al rasgueo, tapa la falseta, que es la voz del género.
  // Coloca una altura en la octava que arranca en `grave`, sin el `while … += 12` de toda la
  // vida: la aritmética modular dice lo mismo en una línea, no se puede colgar con una entrada
  // rara y no cuenta como pliegue de registro a mano (ver `npm run check:instrumentos`).
  function plegarEnLaOctavaDe(altura, grave) {
    return grave + ((((Math.round(Number(altura) || 0) - grave) % 12) + 12) % 12);
  }

  function generarPianoFlamenco(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const PASOS_POR_COMPAS = window.STEPS || 16;
    const comapasesDelClip = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / PASOS_POR_COMPAS) || 1));
    const compasesAEscribir = window.BucleDeClip.compasesAEscribir(comapasesDelClip, chordRootPerBarForClip);
    const esDoce = (typeof window.flamencoEsDoce === 'function') ? window.flamencoEsDoce() : true;
    // Los apoyos son los del PALO (soleá/bulería 0-5-9; siguiriya 0-2-4-7-10; binarios 0-4-8-12):
    // el mismo reloj que ya siguen el rasgueo y el cajón, para que las tres manos respiren igual.
    // EN LOS BINARIOS, EL TRESILLO (2026-10-19, la vara de rigidez anclada en GuitarSet: el piano del tanguillo era
    // la única pista del boletín más rígida que cualquier guitarra humana — 94 % en el pulso, 0 anticipos). Iba a
    // negras, 0-4-8-12, exactamente donde el rasgueo binario da sus downstrokes: dos manos haciendo lo mismo, lo que
    // la cabecera de este módulo dice evitar. El vaivén de la rumba, los tangos y el tanguillo es el 3+3+2 (0-6-12),
    // y es lo que un piano de cuadro marca detrás del toque: apoya el 1, se adelanta al «y» del 2, cierra en el 4.
    // Solo con el flamenco de BASE: invitado sobre otra (techno), el binario va a negras para casar con el bombo.
    // Knob: window.PIANO_FLAMENCO_TRESILLO = false.
    const flamencoDeBase = String((state && state.autoComposerGenre) || '').toLowerCase() === 'flamenco';
    const apoyosBinarios = (window.PIANO_FLAMENCO_TRESILLO !== false && flamencoDeBase) ? [0, 6, 12] : [0, 4, 8, 12];
    const apoyos = esDoce
      ? ((typeof window.flamencoAcentosDelPalo === 'function') ? window.flamencoAcentosDelPalo() : [0, 5, 9])
      : apoyosBinarios;
    const enFrigio = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "phrygian"));
    const tonicaDeLaFrase = Number((state && state.autoComposerPhraseRoot)) || NaN;
    const notas = [];
    const ponerNota = (pitch, paso, duracion, velocity) => {
      const enTesitura = Math.max(48, Math.min(72, Math.round(pitch)));   // piano de cuadro: bajo el cante, sobre el bajo
      notas.push(typeof createMidiNote === "function"
        ? createMidiNote(enTesitura, paso, duracion, Math.max(1, Math.round(velocity)))
        : { pitch: enTesitura, startStep: paso, durationSteps: duracion, velocity: Math.max(1, Math.round(velocity)), selected: false });
    };
    for (let compas = 0; compas < compasesAEscribir; compas += 1) {
      const raizDelCompas = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(chordRootPerBarForClip[compas]))
        ? chordRootPerBarForClip[compas]
        : (Number.isFinite(chordRootForClip) ? chordRootForClip : 52);
      // La 3ª MAYOR sobre la tónica frigia (el Mi "por arriba" de la cadencia andaluza) y b3 en
      // los demás grados: el mismo criterio que el rasgueo, o sea las dos manos afinan el mismo
      // acorde. Si se separan, el piano suena disonante justo donde el toque resuelve.
      const esTonica = enFrigio && Number.isFinite(tonicaDeLaFrase)
        && (((raizDelCompas - tonicaDeLaFrase) % 12) + 12) % 12 === 0;
      // EL ACORDE SE PREGUNTA, NO SE SUPONE (2026-09-18, ficha de tanguillo: las 13 únicas
      // notas fuera de escala de la canción eran TODAS del piano). Arriba dice que esta mano
      // usa "el mismo criterio que el rasgueo, o sea las dos manos afinan el mismo acorde" —
      // y no lo era: el rasgueo consulta `acordeDiatonicoDesde` y esto apilaba una tercera a
      // pelo (3 o 4) con la QUINTA SIEMPRE JUSTA. Las dos cosas se salen del modo:
      //   · fuera del frigio la tercera era 4 SIEMPRE, así que en una progresión con grados
      //     menores (el iii de la progresión 'pop' del tanguillo) el piano los tocaba MAYORES;
      //   · la quinta justa fija es el fallo que el propio acordeDiatonicoDesde documenta —
      //     en frigio el grado V la tiene DISMINUIDA.
      // Se pregunta por el acorde del compás, con la misma excepción que el rasgueo: la 3ª
      // MAYOR de la cadencia andaluza se impone SOLO sobre la tónica frigia (el Mi "por
      // arriba"), que es idioma y no desajuste. Así las dos manos vuelven a afinar igual.
      const terceraBase = enFrigio ? 3 : 4;
      const gradosDelAcorde = (window.UtilesDeClipMidi
        && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function')
        ? window.UtilesDeClipMidi.acordeDiatonicoDesde(raizDelCompas, terceraBase, 10)
        : { tercera: terceraBase, quinta: 7 };
      const tercera = esTonica ? 4 : (Number(gradosDelAcorde.tercera) || terceraBase);
      const quinta = Number(gradosDelAcorde.quinta) || 7;
      // La izquierda NO baja al terreno del contrabajo (que ya toca la raíz en el cuadro): se
      // queda en el tenor. Duplicar el bajo una octava arriba es lo que enturbia el grave.
      const raizGrave = plegarEnLaOctavaDe(raizDelCompas, 48);    // mano izquierda: C3..B3
      const raizVoicing = plegarEnLaOctavaDe(raizDelCompas, 52);  // derecha: E3..D#4, bajo el canto
      for (let i = 0; i < apoyos.length; i += 1) {
        const paso = compas * PASOS_POR_COMPAS + apoyos[i];
        if (paso >= compasesAEscribir * PASOS_POR_COMPAS) continue;
        // CEDER ANTE LA FALSETA: si el solista ataca en este paso, la derecha calla y solo queda
        // el apoyo grave. Es la misma regla de diálogo del rasgueo — la falseta manda siempre.
        const cantaLaFalseta = (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.leadAtacaEnPaso === 'function')
          ? window.UtilesDeClipMidi.leadAtacaEnPaso(clip, paso, PASOS_POR_COMPAS) : false;
        // Vaivén DETERMINISTA por paso (±6): ningún pianista repite la pulsación exacta.
        const vaiven = ((((paso + 1) * 2654435761) >>> 0) % 13) - 6;
        const esApoyoFuerte = i === 0;
        ponerNota(raizGrave, paso, esApoyoFuerte ? 3 : 2, (esApoyoFuerte ? 84 : 68) + vaiven);
        if (cantaLaFalseta) continue;
        // La derecha no cae en TODOS los apoyos: el primero siempre, y de los demás uno sí y uno
        // no. Ese hueco es lo que deja respirar al cuadro y lo que separa un acompañamiento de
        // un muro de acordes.
        if (!esApoyoFuerte && (i % 2) === 0) continue;
        const velocidadVoicing = (esApoyoFuerte ? 74 : 60) + vaiven;
        // LA DERECHA NO DUPLICA LA RAÍZ QUE LA IZQUIERDA ACABA DE PULSAR (2026-09-18).
        // La cabecera de este módulo fija la densidad de diseño —"el rasgueo escribe ~400
        // notas por clip y este ronda las 120: el piano acompaña; si iguala al rasgueo, tapa
        // la falseta, que es la voz del género"— y medido en la ficha de tanguillo iba al
        // revés: 253 notas contra 210 del rasgueo, 7,4 por compás contra 7,0. La pista más
        // densa de la canción era el invitado, no el género.
        // El recorte se hace donde no cuesta música: la raíz ya suena en el grave en ESE
        // MISMO paso, así que repetirla en el voicing no añade armonía, solo densidad y
        // un refuerzo de fundamental que enturbia. Queda el par que SÍ dice qué acorde es
        // (tercera y quinta) — que es además como se voica de verdad a dos manos.
        ponerNota(raizVoicing + tercera, paso, esApoyoFuerte ? 4 : 3, velocidadVoicing - 6);
        ponerNota(raizVoicing + quinta, paso, esApoyoFuerte ? 4 : 3, velocidadVoicing - 4);
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = compasesAEscribir * PASOS_POR_COMPAS;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "PianoFlamenco", role: "keys" });
    return true;
  }

  // ── LA CUERDA DEL CUADRO (2026-09-15) ───────────────────────────────────────────────────
  // El violín flamenco (Bernardo Parrilla, la cuerda de las alegrías) NO es una segunda falseta:
  // si contesta como un pulsado, el género pasa a tener dos solistas y se emborrona — es el mismo
  // error que el mapa lleva evitando desde 07-29 con lo de la tercera guitarra. Lo que hace un
  // arco aquí es SOSTENER: notas largas sobre el acorde del compás, pocas, y cediendo el sitio
  // cuando la guitarra tiene la palabra.
  //
  // Y hay una razón física, no solo de gusto: el arco tarda del orden de 170 ms en hablar (lo
  // medimos en el celta). Una cuerda escrita con notas cortas no suena tímida, suena MUDA — la
  // nota se acaba antes de que el instrumento arranque. Por eso aquí la unidad mínima es media
  // parte y no hay nada por debajo de 4 pasos.
  function generarCuerdaFlamenca(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const PASOS_POR_COMPAS = window.STEPS || 16;
    const compasesDelClip = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / PASOS_POR_COMPAS) || 1));
    const compasesAEscribir = window.BucleDeClip.compasesAEscribir(compasesDelClip, chordRootPerBarForClip);
    const enFrigio = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "phrygian"));
    const tonicaDeLaFrase = Number((state && state.autoComposerPhraseRoot)) || NaN;
    const notas = [];
    for (let compas = 0; compas < compasesAEscribir; compas += 1) {
      const raizDelCompas = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(chordRootPerBarForClip[compas]))
        ? chordRootPerBarForClip[compas]
        : (Number.isFinite(chordRootForClip) ? chordRootForClip : 52);
      // CUÁNTO HABLA LA GUITARRA EN ESTE COMPÁS decide cuánto habla la cuerda. Con la falseta
      // desatada el violín se queda en una sola nota tenida; cuando la guitarra respira, respira
      // con dos. El reparto es por turnos, como todo en el cuadro.
      let ataquesDeLaFalseta = 0;
      for (let paso = 0; paso < PASOS_POR_COMPAS; paso += 1) {
        const absoluto = compas * PASOS_POR_COMPAS + paso;
        if (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.leadAtacaEnPaso === 'function'
            && window.UtilesDeClipMidi.leadAtacaEnPaso(clip, absoluto, PASOS_POR_COMPAS)) ataquesDeLaFalseta += 1;
      }
      const laGuitarraManda = ataquesDeLaFalseta >= 5;
      // La cuerda canta la 3ª y la 5ª, nunca la raíz: esa ya la tienen el contrabajo y, si está,
      // la mano izquierda del piano. Doblar la fundamental es lo que engorda el centro y borra
      // el color del acorde. En frigio la tónica lleva 3ª MAYOR (el Mi "por arriba" de la
      // cadencia andaluza), igual que el rasgueo y el piano: las tres manos, el mismo acorde.
      const esTonica = enFrigio && Number.isFinite(tonicaDeLaFrase)
        && (((raizDelCompas - tonicaDeLaFrase) % 12) + 12) % 12 === 0;
      // El arco sostiene grados DEL ACORDE, no intervalos supuestos: misma razón y misma
      // cura que en el piano de arriba (2026-09-18). Una cuerda tenida fuera del modo es
      // peor que en el piano, porque dura todo el compás y no hay ataque que la disimule.
      const terceraBase = enFrigio ? 3 : 4;
      const gradosDelAcorde = (window.UtilesDeClipMidi
        && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function')
        ? window.UtilesDeClipMidi.acordeDiatonicoDesde(raizDelCompas, terceraBase, 10)
        : { tercera: terceraBase, quinta: 7 };
      const tercera = esTonica ? 4 : (Number(gradosDelAcorde.tercera) || terceraBase);
      const quinta = Number(gradosDelAcorde.quinta) || 7;
      const gradoDelCompas = (compas % 2 === 0) ? tercera : quinta;
      const altura = plegarEnLaOctavaDe(raizDelCompas + gradoDelCompas, 64);   // cuerda cantabile, sobre el piano
      const entradas = laGuitarraManda
        ? [{ paso: 0, duracion: PASOS_POR_COMPAS - 2, velocity: 58 }]
        : [{ paso: 0, duracion: 7, velocity: 70 }, { paso: 8, duracion: 6, velocity: 64 }];
      for (const entrada of entradas) {
        const paso = compas * PASOS_POR_COMPAS + entrada.paso;
        if (paso >= compasesAEscribir * PASOS_POR_COMPAS) continue;
        // Vaivén DETERMINISTA: el arco no repite la presión exacta dos veces.
        const vaiven = ((((paso + 7) * 2246822519) >>> 0) % 11) - 5;
        const enTesitura = Math.max(60, Math.min(84, altura));   // violín cantabile: sin el agudo vidrioso
        notas.push(typeof createMidiNote === "function"
          ? createMidiNote(enTesitura, paso, Math.max(4, entrada.duracion), Math.max(1, entrada.velocity + vaiven))
          : { pitch: enTesitura, startStep: paso, durationSteps: Math.max(4, entrada.duracion), velocity: Math.max(1, entrada.velocity + vaiven), selected: false });
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = compasesAEscribir * PASOS_POR_COMPAS;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "CuerdaFlamenca", role: "strings" });
    return true;
  }

  window.FlamencoPianoYCuerda = {
    generarPiano: generarPianoFlamenco,
    generarCuerda: generarCuerdaFlamenca,
  };
})();
