/**
 * VARIANTES DE BATERÍA DE LOS GÉNEROS DE BANDA — los esqueletos con nombre (tren, galope, backbeat-soul, sludge…) que
 * sortea cada canción y que una cara puede declarar con `drumVariant` (2026-11-21).
 * ================================================================================================
 * Salen de band-composer-data.js, donde vivieron desde el 07-19: el 21-11 el archivo pasó de 1.976 líneas con las
 * baterías de carta de ese día, y la tabla es datos puros, sin dependencias del resto. Se cuelga del MISMO namespace
 * (`window.BandComposerData.BAND_DRUM_VARIANTS`), así que band-composer.js la sigue leyendo de ahí: va entre
 * band-composer-data.js y band-composer.js en index.html. Para ver qué batería puede tocar cada cara contra su carta:
 * `npm run audit:bateria`.
 */
(function () {
  // VARIANTES DE ESQUELETO POR CANCIÓN para géneros de BANDA (variedad 07-19): el
  // kick/snare de banda era UNO por género para siempre (solo el hihat rotaba por
  // canción vía applySongGrooveVariation) → eval:variety medía drums=1 en rock/blues.
  // La elige el mecanismo SONG_DRUM_VARIANT existente (song-drum-variant.js fusiona
  // estas claves en su pool); aquí solo se consulta la elegida. Secciones ausentes
  // caen a 'verse' de la variante, y variantes desconocidas al patrón base.
  const BAND_DRUM_VARIANTS = {
    // BOSSA POR CARA (2026-11-16, juez de caras: la bossa tenía UN patrón —charles a corcheas, aro en la clave— y sus caras
    // de samba y de tropicália no lo cumplían: samba-jazz «charles en semicorcheas continuas» mediana 8 golpes (pide ≥14),
    // tropicália «backbeat de rock con baião/samba» 0 % con la caja en 4 y 12). Solo las impone la cara que las declara.
    bossanova: {
      'samba-jazz-semicorcheas': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
        chorus: { kick: [1,0,0,1, 0,0,0,0, 1,0,0,1, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,1,0,0, 1,0,0,0], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
      },
      'tropicalia-backbeat': { soloPorCara: true,
        verse:  { kick: [1,0,0,1, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,1, 0,0,0,0, 1,0,0,1, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
    },
    // COUNTRY (2026-09-07): la cara de la receta elige la batería. 'tren' = el chugga de la caja a
    // corcheas con acento en 2 y 4 (honky-tonk, bluegrass eléctrico); 'balada' = a dos con el
    // bombo en el "y" del 3 y el charles a corcheas (balada de carretera). Outlaw: patrón base.
    // POP DE CLUB (2026-11-13, juez de caras: la carta de dance pide «cuatro en el suelo con clap en 2 y 4 y charles a
    // contratiempo» y pop no tenía batería de banda propia — 0 % de compases). Solo la cara que la declara.
    pop: {
      'cuatro-al-suelo': {
        soloPorCara: true,
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
      },
    },
    // SOUL: LA CAJA DE MOTOWN (2026-11-13, juez de caras: la carta de motown pide «caja en LOS CUATRO tiempos + pandereta a
    // negras» y soul no tenía ninguna batería de banda propia — 0 % de compases). Solo la cara que la declara.
    soul: {
      'caja-a-negras': {
        soloPorCara: true,
        verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], snare: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,1,0,0,0,0], snare: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // LA BALADA DE SOUL EN TRESILLO (2026-11-16, juez de caras: la carta de deep-soul pide «pulso ternario: platos a
      // tresillos, bombo escaso, caja en el backbeat» y sonaba a cinco bombos por compás y corcheas rectas). Bombo en 1 y
      // 3, caja sola en 2 y 4, platos a corcheas que el tresillo de la cara (`tresillo`) convierte en el balanceo de 12/8.
      'balada-en-tresillo': {
        soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      // FILADELFIA (2026-12-17, juez: philly 7 con dos bombos por compás; su carta pide el charles protagonista a contratiempo y
      // el bombo que tiende a negras, el proto-disco). La cara no declaraba batería y tocaba la genérica de soul, o la que
      // saliera en el sorteo: unas canciones cumplían y otras no. Tres maneras de un batería de sesión, que rotan por canción
      // (`hermanaDe`): el «tss» solo en la «y», las corcheas con la caja que recoge, y el galope con el bombo que deja el 4.
      // En el estribillo y el solo el charles corre, para que el pico siga siendo pico.
      // El puente baja a medio tiempo, como el de rock y pop: con el verso debajo, philly 3 perdía el valle (61 → 68 %).
      'philly-contratiempo': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0] },
        chorus: { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [0,0,1,1, 0,0,1,1, 0,0,1,1, 0,0,1,1] },
        bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
        solo:   { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
      },
      'philly-corcheas': { soloPorCara: true, hermanaDe: 'philly-contratiempo',
        verse:  { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
        bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
        solo:   { kick: [1,0,0,0, 1,0,0,0, 1,0,1,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,1], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
      },
      'philly-galope': { soloPorCara: true, hermanaDe: 'philly-contratiempo',
        verse:  { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1] },
        chorus: { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1] },
        bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
        solo:   { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,1], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
      },
    },
    // RNB: EL SLOW JAM DE LOS 90 (2026-11-21, carta de rnb:slow-jam con el código del día: charles a corcheas, 8 golpes
    // donde pide «charles en semicorcheas rápidas (estilo 90s)», ≥12). El charles corre a semicorcheas con un hueco al
    // final de cada tiempo para que respire, la caja en 2 y 4 y el bombo grave y escaso (el 1 y el «y» del 2). En el
    // estribillo el bombo recoge en el «y» del 3. `soloPorCara`.
    rnb: {
      'slow-jam-noventas': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,1,1,0, 1,1,1,0, 1,1,1,0, 1,1,1,1] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,1,1,0, 1,1,1,1, 1,1,1,0, 1,1,1,1] },
      },
    },
    // JAZZ: EL SHUFFLE DEL BLUES (2026-11-16, juez de caras: blues-shuffle no llevaba la caja en 2 y 4 ni una vez —el
    // patrón de jazz es el de swing, con la caja comentando—). El shuffle es backbeat firme, bombo en 1 y 3 y el ride a
    // corcheas que el tresillo de la cara arrastra. Solo la cara que lo declara.
    jazz: {
      'shuffle-de-blues': {
        soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
    },
    country: {
      'tren': {
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,1,0, 1,0,1,0, 0,0,1,0, 1,0,1,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0], snare: [0,0,1,0, 1,0,1,0, 0,0,1,0, 1,0,1,1], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
      },
      'balada': {
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      // SIN BATERÍA (2026-09-24, oído: «country tiene instrumentos pero no identidad»). El bluegrass
      // no lleva batería: el pulso lo marcan el contrabajo en 1 y 3, el boom-chick de la guitarra y
      // el chop de la mandolina en 2 y 4. composeBar vacía el compás entero con esta variante
      // (redobles y platillos incluidos) y los golpes de cadencia la respetan. `soloPorCara`: el
      // sorteo de variantes no la reparte; solo la impone la cara que la declara.
      'sin-bateria': {
        soloPorCara: true,
        verse:  { kick: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0] },
      },
      // SWING (2026-10-13, western swing: «el resto de instrumentos acelerados»). La cara caía por sorteo en 'tren'
      // —la caja a corcheas del honky-tonk— y a 174 BPM corría. La batería del western swing es de jazz: bombo suave en
      // 1 y 3, escobilla en 2 y 4 y el platillo «ding, ding-ga» (pasos 6 y 14, que el swing de corchea retrasa).
      'swing': {
        soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
      },
    },
    // FUNK (2026-08-25, eval:variety BASE-REPETIDA 1/6): el backbeat (caja 4/12) es
    // intocable; la personalidad por canción vive en el BOMBO (The One vs sincopado)
    // y la mano del hihat (corcheas vs semicorcheas con hueco).
    funk: {
      'the-one': {
        verse:  { kick: [1,0,0,0,0,0,0,1,0,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,0,1,0,0,1,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      'sincopado': {
        verse:  { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1] },
        chorus: { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // EL CUATRO EN EL SUELO DEL DISCO (2026-11-20, juez de caras: la carta de disco-funk pide «bombo en los 4 tiempos y
      // charles abierto en el contratiempo» y la cara sorteaba The One o el sincopado: 0 % de compases a negras). El
      // bombo a negras es lo que separa la pista de baile del funk de ensayo; el charles solo en el «y» deja el hueco
      // donde respira el bombo. Solo la cara que la declara: en el resto del funk el bombo sincopado ES el género.
      // EL BACKBEAT DEL SOUL (2026-11-21, carta de funk:soul con el código del día: caja en 2 y 4 en el 0 % de los compases).
      // La cara no nombraba batería y en verso y estribillo tocaba la del modelo aprendido: grooves de funk de semicorchea
      // con la caja en fantasmas (.X.XXX..XX......) y el backbeat solo en las palmas. Su carta: «backbeat simple en 2 y 4,
      // corcheas en el charles, sin semicorcheas de funk». El bombo en el 1 y el «y» del 2-3 (el empuje de Stax); en el
      // estribillo, uno más en el «y» del 4. `soloPorCara`.
      'backbeat-soul': {
        soloPorCara: true,
        verse:  { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        // En el solo el batería se abre —el bombo sincopa, la caja recoge en la última semicorchea y el charles pasa a
        // semicorcheas—: es el pico de la canción (fase `final`, que la carta no mide). Sin esto el solo caía al verso y la
        // canción perdía su pico (dramaturgia: SIN-RESPIRO, valle 63 %; antes, con el groove aprendido, 54 %).
        solo:   { kick: [1,0,0,1,0,0,1,0,1,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      'cuatro-disco': {
        soloPorCara: true,
        verse:  { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,1,0,0,1,1,0,0,1,1,0,0,1,1] },
      },
    },
    rock: {
      // Medio tiempo (halftime): caja solo en el 3 — el power-ballad/verso pesado.
      'medio-tiempo': {
        verse: { kick: [1,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,1,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Cuatro-en-el-suelo motown/glam: bombo a negras + backbeat clásico.
      'cuatro-motown': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // AMPLIACIÓN 2026-07-27: rock salía BASE-REPETIDA en el audit de variedad (3
      // patrones distintos en 8 canciones) porque su pool era base + estas dos = 3.
      // Shuffle: las corcheas van desiguales (larga-corta). Es lo que separa al blues rock
      // setentero de una banda que toca recto, y no se puede fingir con velocity.
      'shuffle': {
        verse: { kick: [1,0,0,1,0,0,1,0,0,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1] },
        chorus: { kick: [1,0,0,1,0,0,1,0,1,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1] },
      },
      // Punk recto: bombo y caja alternando a corcheas, sin adornos y sin respirar.
      'punk-recto': {
        verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Toms en vez de hats: el groove tribal (el blues rock pesado de los 70). Al
      // quitar el hat, el compás pierde la rejilla y gana peso.
      'tom-tribal': {
        verse: { kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      },
      // EL BACKBEAT DEL ROCK CLÁSICO Y DEL HARD ROCK (2026-11-21, juez de caras: classic-rock y hard-rock con su carta al 0 %
      // de compases —bombo a negras, X...X...X...X..., o el del sorteo—, cuando las dos piden bombo X.......X.X..... · caja en
      // 2 y 4 · charles a corcheas). Ninguna nombraba batería y el sorteo les daba medio tiempo, shuffle o motown. Seco y
      // repetitivo en las dos secciones, como pide la carta; el estribillo solo abre el charles en la última corchea del
      // compás (el empuje hacia el uno). `soloPorCara`.
      'backbeat-rock': { soloPorCara: true,
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        // El estribillo, también a corcheas rectas (2026-11-21, audit:bateria y el arnés: classic-rock con el charles de su
        // carta en el 48 %): la semicorchea abierta del final empujaba al uno y las dos cartas piden «hihat a corcheas».
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // ROCK DE ESTADIO (2026-12-17, juez: arena 7 con el bombo de su carta en el 11 % del estribillo). La cara no declaraba
      // batería y tocaba la sorteada (un medio tiempo, una parada…). Su carta: caja en 2 y 4 y, en el estribillo, bombo a
      // negras o «uno, tres y». Tres que rotan por canción; el puente no se declara y toca el medio tiempo del género.
      'arena-himno': { soloPorCara: true,
        verse:  { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        solo:   { kick: [1,0,0,0,1,0,0,0,1,0,1,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      'arena-empuje': { soloPorCara: true, hermanaDe: 'arena-himno',
        verse:  { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        solo:   { kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      'arena-ancha': { soloPorCara: true, hermanaDe: 'arena-himno',
        verse:  { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        solo:   { kick: [1,0,0,0,0,0,1,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // LA POWER BALLAD (2026-11-21, carta de rock:power-balada «half-time en el verso, backbeat en el estribillo»; 0 % en el
      // arnés: el sorteo le daba el bombo a negras). El verso a medio tiempo —bombo en el 1 y en la «y» del 3, una caja en el
      // 3, charles a negras— y el estribillo con el backbeat del rock y el charles a corcheas: el arco de la balada de
      // estadio. `soloPorCara`.
      'balada-de-estadio': { soloPorCara: true,
        verse:  { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // EL GROOVE DEL STONER (2026-11-21, carta de rock:stoner «groove pesado con ride/hihat abierto a corcheas, detrás del
      // tiempo: kick X.......X.X..... · snare 4 y 12»; el bombo de su carta en el 10 %: el sorteo y el bombo doblando el riff).
      // Seco y repetido como el backbeat-rock, sin la apertura del estribillo; lo pesado lo ponen el tempo y el ampli. `soloPorCara`.
      'stoner-groove': { soloPorCara: true,
        verse:  { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // POWERPOP (2026-11-07, censo con su carta): la cara caía por sorteo en 'parada-arranque' y tocaba
      // TODO el verso con medio compás mudo y sin caja en el 2 — 0 % de compases con el backbeat que pide su
      // carta (bombo X.......X.X..... · caja en 2 y 4 · charles a corcheas). El powerpop es eso: corcheas
      // rectas que empujan y la caja clavada; el estribillo abre el charles y añade el bombo de empuje del 4.
      // `soloPorCara`: no entra al sorteo de las demás caras de rock.
      'powerpop': { soloPorCara: true, bomboQueCierraElPar: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,1,0],
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Su hermana: el bombo de corchea en el «y» del 2 (el empuje de las bandas de garaje con guitarras
      // jangle) y en el estribillo el charles a corcheas con la caja que recoge en el último paso.
      // (12-27, juez: el empuje en todos los compases tapaba el bombo y la caja de su carta; ahora cierra el par del estribillo.)
      'powerpop-empuje': { soloPorCara: true, hermanaDe: 'powerpop', bomboQueCierraElPar: [1,0,0,0,0,0,1,0,1,0,1,0,0,0,0,0],
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // INDIE (2026-11-07, censo con su carta): el molde de charles de la canción le dejaba .XX.X.X.....XX..
      // (0 % de compases con lo que pide: motorik —bombo a negras y caja en 2 y 4— o charles a semicorcheas).
      // El motorik es el pulso que no se mueve debajo de las guitarras jangle; la hermana corre a semicorcheas.
      // Una cara con drumVariant trae su charles: el molde de la canción no lo rota.
      'indie-motorik': { soloPorCara: true,
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      'indie-semicorcheas': { soloPorCara: true, hermanaDe: 'indie-motorik',
        verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Parada y arranque: media entrada muda. El silencio en mitad del compás es el
      // gesto más rockero que existe y no aparecía en ninguna variante.
      // 2026-11-08 (el usuario): solo en los 2 últimos compases del verso antes del estribillo —todo el verso cansaba—.
      'parada-arranque': { alFinalDeLaSeccion: 2,
        verse: { kick: [1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,0,0,0,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,0,0,0,0,1,0,1,1] },
      },
    },
    reggae: {
      // Rockers: bombo a negras (el reggae rockers de los 70) — empuje constante, caja en el 3.
      'rockers': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,0,1,0,1,0,1,1,1,0,1,0,1,0,1] },
      },
      // Steppers: bombo a negras con caja fantasma militante en el 3 y hats abiertos.
      'steppers': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snareVelocity: [0,0,0,0,0,0,0,0,0.7,0,0,0,0,0,0,0], hihat: [0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1] },
      },
    },
    blues: {
      // Blues lento: bombo escaso (1 y 3), el aire entre golpes ES el estilo.
      'lento': {
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,1,0,1,1,0,0,1,0,1,1,0,0,1] },
        chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,0] },
      },
      // Train beat: caja de escobillas a corcheas sobre bombo a negras. Las corcheas
      // van FANTASMA (0.35) con acento solo en 2 y 4 — sin velocidades era una
      // metralleta a plena caña ("banda de locos").
      'tren': {
        verse: {
          kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
          snare: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],
          snareVelocity: [0.35,0,0.35,0,0.9,0,0.35,0,0.35,0,0.35,0,0.9,0,0.35,0],
          hihat: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
        },
        chorus: {
          kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0],
          snare: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],
          snareVelocity: [0.4,0,0.4,0,0.95,0,0.4,0,0.4,0,0.4,0,0.95,0,0.4,0],
          hihat: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
        },
      },
      // EL SHUFFLE DE LA CARA SHUFFLE (2026-11-21, carta con el código del día: 33 %, charles en las 8 corcheas en el 0 % de
      // los compases). La cara no nombraba batería y el sorteo le daba el Texas o el bo-diddley, con el charles en tresillo
      // o suelto. Su carta: charles a corcheas que el swing de la cara arrastra, caja en 2 y 4, bombo en 1 y 3 (en el
      // estribillo, a negras, que la carta también admite). `soloPorCara`.
      'shuffle-de-la-cara': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      // LA BATERÍA DE CADA CARA (2026-12-27, juez de caras y rejillas). Solo shuffle nombraba la suya: a las demás se la daba el
      // sorteo del género, y el blues lento sonaba con el bombo a corcheas del boogie o con la caja del tren, ocho golpes por
      // compás. El lento: bombo en 1 y 3, caja en 2 y 4 y las corcheas del plato, que el tresillo de la cara vuelve doce por
      // ocho. El puente se queda en el uno y la caja del 4: el valle que no tenía. Tres maneras, una por canción.
      'lento-doce-por-ocho': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0] },
      },
      'lento-que-recoge': { soloPorCara: true, hermanaDe: 'lento-doce-por-ocho',
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
      },
      'lento-con-aire': { soloPorCara: true, hermanaDe: 'lento-doce-por-ocho',
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0] },
      },
      // Soul-blues: el backbeat firme del soul con el bombo que contesta antes del 3.
      'soul-blues-de-la-cara': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      'soul-blues-que-empuja': { soloPorCara: true, hermanaDe: 'soul-blues-de-la-cara',
        verse:  { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      // Chicago: el shuffle del eléctrico con el bombo a negras debajo, o suelto en 1 y 3 con su recogida.
      'chicago-a-negras': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      'chicago-suelto': { soloPorCara: true, hermanaDe: 'chicago-a-negras',
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      },
      // Jump blues: el plato de la big band (spang-a-lang) y la caja fuerte en 2 y 4.
      'jump-de-big-band': { soloPorCara: true,
        verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
        chorus: { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
      },
      // AMPLIACIÓN 2026-07-27: blues salía BASE-REPETIDA (3 de 8) con pool 3.
      // Shuffle de Texas: EL ritmo del blues. Las corcheas desiguales y el bombo
      // acompañando al primer golpe de cada tresillo.
      'shuffle-texas': {
        verse: { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1] },
        chorus: { kick: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1] },
      },
      // Boogie: bombo rodando en corcheas bajo un backbeat firme. El motor del
      // blues rápido y del rock and roll de los 50.
      'boogie': {
        verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // El beat de clave: la clave afrocubana metida en el blues eléctrico. Sin backbeat
      // regular — el patrón entero ES el gancho.
      'bo-diddley': {
        verse: { kick: [1,0,0,1,0,0,1,0,0,0,1,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,1,0,0,1,0,0,0,1,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Balada 12/8: el blues lento de tres subdivisiones por tiempo, con la caja
      // sola en el backbeat y muchísimo aire.
      'balada-12-8': {
        verse: { kick: [1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,0] },
      },
    },
    // AMPLIACIÓN 2026-08-23 (eval:variety: hardrock/metal/punk/grunge/funkrock/ska
    // daban drums=1/8 — eran las ÚNICAS bandas sin variantes: el esqueleto de kick/caja
    // era uno por género para toda la sesión, y solo rotaba el hihat).
    hardrock: {
      // Medio tiempo pesado: caja solo en el 3 y bombo doblado antes — el verso de
      // estadio (hard rock lento, heavy primitivo). Sin la caja en el 2 el compás pesa el doble.
      'medio-tiempo': {
        verse: { kick: [1,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,1,1,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Shuffle de hard rock (hard rock australiano de los 70): corcheas desiguales en el
      // hat y bombo acompañando al primer golpe de cada tresillo.
      // EL BOMBO DEL SHUFFLE PISA EL 1 Y EL 3 (2026-10-30, carta de shuffle-duro, medido: el verso —y con él intro, solo
      // y outro— iba en 0,3,6,10,13, un tresillo de clave sin el 3 del compás: 0 % de compases con 0 y 8). «La Grange»
      // ancla 1 y 3 y empuja con la última del tresillo antes de cada uno (pasos 6 y 14, que la plantilla shuffle retrasa).
      'shuffle': {
        verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1] },
        chorus: { kick: [1,0,0,1,0,0,1,0,1,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1] },
      },
      // Galope: el bombo hace ta-ka-ta bajo el backbeat (heavy británico de los 80). Es lo que
      // empuja hacia delante sin subir el tempo.
      // EL GALOPE ES CORCHEA + DOS SEMICORCHEAS (2026-10-29, carta de idioma): X.XX, «dum ta-ka» («The Trooper»). Estaba
      // al revés —X..XX, semicorchea que cae en el tiempo—, que es el «ka-DUM» de otro gesto. En la estrofa galopa el 1 y
      // el 3; en el estribillo, los cuatro tiempos.
      'galope': {
        verse: { kick: [1,0,1,1,0,0,0,0,1,0,1,1,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // RECTO (2026-10-29, medido: riff-boogie, hammond-setentas e himno-estadio no declaraban groove, caían en el sorteo
      // —galope en un boogie de hard rock— y en los picos el modelo aprendido les ponía a las tres el mismo bombo). El backbeat
      // de estadio: bombo en el 1, el 3 y la «y» del 3, caja seca en 2 y 4, charles en corcheas; en el estribillo el
      // charles abre en semicorcheas y el bombo empuja también la «y» del 1. Sale de la cara, no del sorteo.
      'recto': {
        soloPorCara: true,
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,1,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Toms en vez de hats (blues rock pesado): el compás pierde la rejilla y gana peso.
      'tom-tribal': {
        verse: { kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      },
    },
    metal: {
      // Medio tiempo aplastante: caja en el 3, bombo a semicorcheas en pares — el
      // breakdown/verso del groove metal. El hueco entre golpes es lo que pega.
      'medio-tiempo': {
        verse: { kick: [1,1,0,0,0,0,1,1,0,0,0,0,1,1,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,1,0,0,0,0,1,1,0,0,1,1,0,0,1,1], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Galope: el motor del heavy clásico (galope británico): bombo ta-ka-ta, backbeat firme.
      'galope': {
        verse: { kick: [1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        // El estribillo del power metal es el doble bombo continuo (carta: kick 12-16/16, caja en 2 y 4).
        dobleBombo: {
          chorus: { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        },
      },
      // EL DOBLE BOMBO DEL POWER (2026-11-21, carta de metal:power «doble bombo continuo a semicorcheas», 12-16 golpes; la
      // cara no nombraba batería y el sorteo le daba el galope —el bombo doblando el galope en el verso, 9 golpes—, el medio
      // tiempo o la del doom: mediana 10). Los dos pies a semicorcheas toda la canción, la caja en 2 y 4; el galope lo
      // llevan la guitarra y las cuerdas (su carta). En el estribillo el charles se abre a semicorcheas. `soloPorCara`.
      'doble-bombo-power': { soloPorCara: true,
        verse:  { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // BLAST Y D-BEAT (2026-11-12, el usuario: «a metal le falta fuerza, violencia, no rompe cuando tiene que romper»).
      // El black y el death melódico no tenían su batería: les tocaba cualquiera de las de arriba, la de doom
      // incluida. `soloPorCara`: no entran en el sorteo, solo las caras que las declaran.
      // La pared: la batería de metal de siempre (bombo a corcheas y charles a semicorcheas en el verso, casi doble bombo en
      // el estribillo) con nombre, para que una cara la pueda declarar: `base` no es una variante y la cara caía al sorteo.
      'pared': {
        soloPorCara: true,
        verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        chorus: { kick: [1,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Blast: bombo y caja alternando a semicorcheas, el plato a corcheas encima — el muro.
      'blast': {
        soloPorCara: true,
        verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        // El estribillo es el mismo blast con el plato a semicorcheas (11-12, juez de caras: con el bombo a 16/16 el blast
        // de la carta solo sonaba en el 45 % de los compases); el último estribillo ya mete los dos pies (band-composer.js).
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // D-beat: el galope punk del death melódico (bombo en 1, la «y» del 2 y el 3; caja en 2 y 4); el estribillo, al blast.
      'd-beat': {
        soloPorCara: true,
        // El d-beat de verdad (2026-11-21, carta de melodic-death «kick X.....X.X.......»): bombo en el 1, la «y» del 2 y el 3,
        // caja en 2 y 4. El golpe del 14 que llevaba lo sacaba de su dibujo (0 % de compases).
        verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // Thrash: caja a corcheas alternando con el bombo (skank beat del thrash extremo). El
      // backbeat desaparece: TODO es pulso.
      'thrash': {
        // 11-12: el bombo del skank va a negras (carta: kick X...X...X...X...); a corcheas caía encima de cada caja.
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        // EL DOBLE BOMBO DEL ESTRIBILLO (2026-10-24, metal frente a sus referencias): tres grupos de thrash y groove metal
        // meten semicorcheas continuas de bombo en las partes fuertes (perfil XXXXXXXXXXXXXXXX con
        // composicion.py), y el thrash de aquí seguía en el skank a corcheas también en el estribillo. En el estribillo:
        // los dos pies a semicorcheas, caja en el 2 y el 4. La estrofa sigue en skank, que es su gesto.
        // Knob METAL_DOBLE_BOMBO (en false: el skank también en el estribillo).
        dobleBombo: {
          chorus: { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        },
      },
      // Doom: tempo de funeral, bombo y caja casi solos, el aire entre golpes ES el
      // estilo (heavy primitivo lento, doom épico).
      // El estribillo, una caja por compás también (2026-11-21, carta de doom: «half-time: una caja por compás»; la del 14
      // la doblaba y daba 30 %): crece con el charles a corcheas; bombo y caja, los del verso (la carta los pide exactos).
      'doom': {
        verse: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
    },
    punk: {
      // POST-PUNK (2026-11-14, juez de caras: su carta pide «toms y motorik, bombo en negras, poca caja» y el bombo
      // habitual era X.....X.X.....X., 0 % de compases). El pulso que no se mueve, como indie-motorik de rock: en el
      // verso la caja solo en el 4; en el estribillo en el 2 y el 4. Solo la impone la cara que la declara.
      'postpunk-motorik': { soloPorCara: true,
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // D-beat (hardcore británico de los 80): bombo-caja-bombo-bombo-caja. La célula del hardcore punk.
      // 11-25, juez (buzzsaw 8 % de compases con la caja en 2 y 4): la caja estaba en los pasos 2 y 10, la «y» del 1 y
      // del 3, y el bombo-caja-bombo-bombo quedaba cojo. Como el d-beat de metal: caja en el 2 y el 4.
      'd-beat': {
        verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Buzzsaw (punk de tres acordes, 11-25, carta: «hihat 8/8; snare 4,12; kick 0,8 o 0,4,8,12»): el charles a corcheas
      // como las púas de la guitarra, todo abajo; en el estribillo el bombo pasa a negras y empuja.
      'buzzsaw': { soloPorCara: true,
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // Medio tiempo de punk melódico (punk de tres acordes en balada, punk californiano en verso): backbeat
      // normal, bombo a negras. El contraste con el estribillo a corcheas lo hace
      // explotar cuando llega.
      'medio-tiempo': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Skank / polka punk: caja en las corcheas débiles contra bombo en las fuertes
      // (hardcore rápido, punk californiano de skate).
      'skank': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        // 11-18, juez de caras (skate-punk 46 % de compases con el skank de su carta): el bombo del estribillo iba a
        // corcheas y caía encima de cada caja (pasos 2, 6, 10, 14), como el del thrash el 11-12. A negras; el
        // estribillo se distingue por el charles a semicorcheas.
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // LAS CARAS DE PUNK CON SU BATERÍA (2026-11-18, cartas de idioma: melodic, oi y dirge sonaban con el d-beat
      // X.....X.X.....X. de la base, 0 % de compases con la rejilla de su carta). `soloPorCara`: no entran en el sorteo.
      // Melodic: skank en el verso y backbeat en el estribillo, el contraste que lo hace explotar.
      // 11-19, juez (SIN-RESPIRO, valle 67 %): con el charles a corcheas el estribillo pesaba casi lo mismo que la
      // estrofa y la canción no tenía valle; a semicorcheas el estribillo empuja y la estrofa queda por debajo.
      'skank-y-backbeat': { soloPorCara: true,
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Oi!: backbeat de rock'n'roll a medio tempo, bombo en el 1 y en el 3 con su «y», charles a corcheas.
      'oi-backbeat': { soloPorCara: true,
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // Dirge: golpes pesados y espaciados, una caja por compás en el 3. El estribillo no dobla la caja (2026-11-21, carta:
      // «golpes pesados y espaciados», bombo X.........X..... y caja solo en el 8 en ≥50 %; con el 2 y el 4 del estribillo daba
      // 25 %): crece con el charles a corcheas, el bombo y la caja los del verso.
      'dirge': { soloPorCara: true,
        verse: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // Oi!/street punk: bombo a negras como una marcha y caja en 2 y 4 a plena caña;
      // el hat a negras (no a corcheas) para que el coro de terraza quepa encima.
      'oi-marcha': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // Parada y arranque (punk británico de estribillo): media entrada muda en el verso;
      // el silencio es el gancho y el estribillo lo llena todo.
      'parada-arranque': {
        verse: { kick: [1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
    },
    grunge: {
      // EL SLUDGE (2026-11-21, carta de grunge:sludge «half-time pesado: kick X.........X..... · una caja por compás en el
      // 8»; audit:bateria y el arnés: 0 % — sin batería propia, el sorteo le daba corcheas). Bombo en el 1 y en la «y» del 3,
      // caja sola en el 3, charles a negras; en el estribillo el charles se abre a corcheas y el peso sigue igual. `soloPorCara`.
      'sludge': { soloPorCara: true,
        verse:  { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      },
      // Medio tiempo arrastrado (grunge arrastrado): caja en el 3 y bombo perezoso.
      'medio-tiempo': {
        verse: { kick: [1,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,1,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Silencio-explosión (el vaivén quiet-loud del rock alternativo): verso casi sin bombo y hat a negras;
      // el estribillo entra con todo. La dinámica ES la canción.
      'silencio-explosion': {
        verse: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
        chorus: { kick: [1,0,1,0,1,0,1,1,1,0,1,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Tom tribal (grunge psicodélico en drop D): toms en vez de hats, bombo con síncopa.
      'tom-tribal': {
        verse: { kick: [1,0,0,1,0,0,1,0,0,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
        chorus: { kick: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      },
    },
    funkrock: {
      // Bombo sincopado a lo Chad Smith: el golpe en la "y" de 2 y la caja fantasma
      // antes del 4. El bombo fuera del pulso es lo que hace funk al rock.
      'sincopado': {
        verse: { kick: [1,0,0,0,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], snareVelocity: [0,0,0,0,1,0,0,0,0,0,0,0.35,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
        chorus: { kick: [1,0,0,0,0,0,1,0,0,1,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
      // Linear (funk de batería de estudio): bombo, caja y hat NUNCA coinciden — cada
      // semicorchea la toca una sola pieza. Suena ligero y a la vez muy preciso.
      'linear': {
        verse: { kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,1,1,0,1,0,1,1,1,0,1,0,1,1,0] },
        chorus: { kick: [1,0,0,1,0,0,1,0,0,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [0,1,1,0,0,1,0,1,1,1,0,1,0,0,1,0] },
      },
      // Medio tiempo pesado (crossover funk metal): caja en el 3, bombo doblado, hat a corcheas.
      'medio-tiempo': {
        verse: { kick: [1,0,0,0,0,0,1,1,0,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
        chorus: { kick: [1,0,0,0,0,0,1,1,0,0,1,0,0,0,1,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
    },
    ska: {
      // One drop: bombo y caja JUNTOS en el 3, nada en el 1 (herencia del reggae
      // en el ska 2-tone lento).
      'one-drop': {
        verse: { kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
        chorus: { kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,0,1,0,1,0,1,1,1,0,1,0,1,0,1] },
      },
      // Cross-stick: caja de aro en el 2 y 4 a tiempo de negras — el ska jamaicano
      // original de los 60, más suelto que el 2-tone.
      'cross-stick': {
        verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], snareVelocity: [0,0,0,0,0.5,0,0,0,0,0,0,0,0.5,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
        chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
      },
      // Ska-punk (tercera ola): bombo a corcheas bajo el mismo contratiempo.
      'ska-punk': {
        verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
        chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      },
    },
  };

  window.BandComposerData = window.BandComposerData || {};
  window.BandComposerData.BAND_DRUM_VARIANTS = BAND_DRUM_VARIANTS;
})();
