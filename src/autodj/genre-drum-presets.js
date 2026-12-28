/**
 * AUTO-MIGRATED: applyGenreDrumPresets (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('genre-drum-presets') : Math.random());

  // KIT POR RECETA (07-29, oído: "hay muchos estilos y sonidos distintos dentro de los
  // duros"). El kit era FIJO por género: 909 en todo techno, industrialkick en todo
  // hardtechno, canción tras canción. Y la batería es la capa más audible del tema —
  // era la única palanca de carácter que no se movía nunca.
  // Aquí solo van OVERRIDES parciales por cara: lo que no se nombra se queda con el kit
  // del género, así que una cara sin entrada se comporta como siempre. Todos los nombres
  // salen del catálogo real de DRUM_PRESETS (ui-config.js) y además el bucle de abajo
  // comprueba `DRUM_PRESETS[track].includes(preset)` antes de aplicar: un nombre inválido
  // se ignora, no enmudece la pista.
  const KIT_POR_RECETA = {
    // HOUSE (2026-09-09, "las caras no se parecen a lo que dicen"): la batería es la capa más
    // audible y las diez caras de house compartían kit. Cada una con el suyo, dentro del catálogo
    // real de DRUM_PRESETS: la profunda con 808 blando, la de sótano con rim seco y charles 909,
    // la progresiva abierta, la jackin con palmada 909 y charles 808 abierto (el Chicago que corre).
    'deep':           { kick: '808', snare: '808', hihat: '808closed', clap: 'reverb' },
    'dark':           { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },
    'progressive':    { kick: '909', snare: 'noise', hihat: '808open', clap: 'reverb' },
    'jackin':         { kick: '909', snare: 'clap909', hihat: '808open', clap: '909' },
    'uk-garage':      { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'disco-house':    { kick: 'acoustic', snare: 'acoustic', hihat: 'acoustic', clap: 'layered' },
    // TECHNO (2026-10-05, "todas las canciones son iguales, aunque cambie la cara"): las 7 caras
    // cambiaban solista y acordes, pero esas capas entran y salen con el plan; lo que suena TODO el
    // rato —bombo, charles, caja— era el mismo 909 en las siete. El base del género (909 entero +
    // clang) se queda para peaktime, la cara de pista. Kits por oído PENDIENTES DE OÍR.
    'tk-hipnotico':   { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },                   // seco y en bucle: nada que distraiga del pulso
    'tk-deepdub':     { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },                 // bombo redondo y el aire en la palmada (dub techno berlinés)
    'tk-push':        { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' }, // empuje de chapa
    'tk-warehouse':   { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'clang' },                 // nave: 909 crudo con charles de metal
    'tk-melodica':    { kick: '909', snare: 'noise', hihat: '808open', clap: 'reverb' },                 // abierto y con cola, deja sitio a la melodía
    'tk-bunker':      { kick: 'industrial', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },  // sótano: bombo sucio y cadenas
    // INDUSTRIAL (2026-10-31, «más variedad de baterías»): las cinco caras compartían kit. Mismo oficio, otro taller.
    'industrial:rhythmic-noise':    { kick: 'industrial', snare: 'industrialsnare', hihat: 'noise', clap: 'clang' },
    'industrial:power-electronics': { kick: 'gabber', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },
    'industrial:machine-techno':    { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'clang' },
    'industrial:ebm':               { kick: 'industrialkick', snare: 'industrialsnare', hihat: '909closed', clap: 'snap' },
    'industrial:warehouse-dark':    { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'layered' },
    // CARAS DE BANDA QUE PIDEN MÁQUINA (2026-10-05): en real-drum-samples piden kit 'sintetico' (o 'club',
    // cuyo bombo es sintético); sin entrada aquí sonarían los presets 'acoustic' del género en el sinte.
    'reggae:dancehall': { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },          // riddim digital: el de 1985
    'pop:synthpop':     { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' },    // caja de ritmos ochentera
    'pop:dance':        { kick: '909', snare: '909', hihat: '909closed', clap: '909' },           // bombo de pista bajo el kit de club
    'funk:disco-funk':  { kick: '909', snare: '909', hihat: '909closed', clap: '909' },
    'rnb:slow-jam':     { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },          // R&B de los 90: 808 lento
    // ELECTRÓNICOS DE BATERÍA SINTÉTICA (2026-10-05, medido: kit idéntico en las 6 canciones de cada uno).
    // Aquí se oye la pieza entera. Por oído, PENDIENTES DE OÍR.
    'minimal:microhouse':   { kick: 'minimal', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'minimal:dub-minimal':  { kick: '808', snare: 'rim', hihat: '808open', clap: 'reverb' },
    'minimal:clicky':       { kick: 'minimal', snare: 'rim', hihat: 'noise', clap: 'snap' },
    'minimal:dub-techno':   { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' },
    'minimal:clicks':       { kick: 'minimal', snare: 'noise', hihat: 'noise', clap: 'snap' },
    'minimal:groove-loop':  { kick: '909', snare: '808', hihat: '909closed', clap: '909' },
    'minimal:tunel':        { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'clang' },
    'acid:acid-house':      { kick: '909', snare: '909', hihat: '808open', clap: '909' },
    'acid:squelch-hipnotico': { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },
    'acid:acido-oscuro':    { kick: 'industrial', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'acid:hard-acid':       { kick: 'industrialkick', snare: '909', hihat: 'metallic', clap: 'clang' },
    'acid:deep-acid':       { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },
    'acid:braindance':      { kick: '808', snare: 'noise', hihat: 'noise', clap: 'snap' },
    'acid:jack-track':      { kick: '909', snare: 'clap909', hihat: '808open', clap: '909' },
    'drumandbass:roller':   { kick: '909', snare: '909', hihat: '909closed', clap: '909' },
    'drumandbass:liquid':   { kick: '808', snare: 'acoustic', hihat: '808closed', clap: 'reverb' },
    'drumandbass:jungle':   { kick: 'acoustic', snare: 'acoustic', hihat: 'metallic', clap: '909' },
    'drumandbass:halftime': { kick: '808', snare: 'industrialsnare', hihat: '808closed', clap: 'reverb' },
    'fusion:electro-rage':  { kick: '909', snare: 'clap909', hihat: '909closed', clap: 'layered' },   // la caja de ritmos es la mitad de lo electro (11-01)
    'fusion:crossover-rage': { kick: 'industrialkick', snare: 'industrialsnare', hihat: '909closed', clap: 'layered' },   // la banda de tres pasó a máquina (12-28)
    'fusion:raiz-tribal':   { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'layered' },   // caja de aro: el cuerpo es de los tambores (12-27)
    'drumandbass:jump-up':  { kick: '909', snare: 'clap909', hihat: '909closed', clap: 'layered' },
    'jungle:techstep':      { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'breakbeat:electro':    { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'snap' },
    'dubstep:deep':         { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },
    'dubstep:tearout':      { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'dubstep:melodic':      { kick: '909', snare: 'clap909', hihat: '808closed', clap: 'reverb' },
    'dubstep:riddim':       { kick: 'industrial', snare: 'industrialsnare', hihat: 'noise', clap: 'clang' },
    // El bombo de gabber y hardcore NO va aquí: es la seña del género entero y su dueño es el kit
    // del género (AUTO_COMPOSER_GENRE_DRUM_PRESETS, kick 'gabber'). Las caras solo cambian lo que rodea al bombo.
    'gabber:martillo':      { snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'gabber:rave':          { snare: '909', hihat: '909closed', clap: '909' },
    'gabber:doom':          { snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },
    'gabber:rotterdam':     { snare: '909', hihat: 'metallic', clap: 'layered' },
    'gabber:uptempo':       { snare: 'noise', hihat: 'noise', clap: 'clang' },
    'gabber:early-rave':    { snare: 'clap909', hihat: '808open', clap: '909' },
    'hardcore:happy-hardcore': { snare: '909', hihat: '909closed', clap: '909' },        // 909 entero alrededor del bombo saturado
    'hardcore:uk-hardcore':  { snare: 'clap909', hihat: '909closed', clap: 'reverb' },   // palmada con cola de festival
    'hardcore:makina':       { snare: '909', hihat: '808open', clap: '909' },           // charles abierto al contratiempo: el rebote
    'hardcore:doom':        { snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },
    'hardcore:early-rave':  { snare: 'clap909', hihat: '808open', clap: '909' },
    // DARK (2026-10-30, auditoría de caras): las seis caras tienen `subgenre: 'dark'` y caían en el kit de la cara 'dark'
    // de HOUSE (909, rim, 909 cerrado, snap) por el fallback de subgénero — el kit industrial del género no sonaba nunca, y
    // ritual ↔ vacío y marcha ↔ industrial salían gemelas también por el kit. Las cuatro gemelas llevan el suyo; tenso y
    // espectral se quedan como estaban. El rito, piel y cascabel; el vacío, un bombo seco y la palmada con cola de sala;
    // la marcha, la caja acústica de desfile; el industrial, la chapa entera.
    'dark:ritual':          { kick: 'acoustic', snare: 'rim', hihat: 'chains', clap: 'reverb' },
    'dark:vacio':           { kick: 'minimal', snare: 'rim', hihat: '808closed', clap: 'reverb' },
    'dark:marcha':          { kick: '909', snare: 'acoustic', hihat: '909closed', clap: 'layered' },
    'dark:industrial':      { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'trap:melodico':        { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' },
    'trap:oscuro':          { kick: '808', snare: 'industrialsnare', hihat: '808closed', clap: 'clang' },
    'trap:laidback':        { kick: '808', snare: 'rim', hihat: '808open', clap: 'snap' },
    'trap:bounce':          { kick: '808', snare: 'clap909', hihat: '909closed', clap: 'layered' },
    'drill:agresivo':       { kick: '808', snare: 'industrialsnare', hihat: '808closed', clap: 'clang' },
    'drill:tenso':          { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'drill:melodico':       { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' },
    'drill:uk-drill':       { kick: '808', snare: 'noise', hihat: '808closed', clap: 'snap' },
    'drill:ny-drill':       { kick: '808', snare: '808', hihat: '808open', clap: '808' },
    'drill:melodic-drill':  { kick: '808', snare: 'clap909', hihat: '808open', clap: 'reverb' },
    'hiphop:boom-bap':      { kick: 'acoustic', snare: 'acoustic', hihat: 'acoustic', clap: 'snap' },
    'hiphop:cloud':         { kick: '808', snare: 'clap909', hihat: '808open', clap: 'reverb' },
    'hiphop:bounce':        { kick: '808', snare: '909', hihat: '808closed', clap: 'layered' },
    'reggaeton:romantico':  { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },
    'reggaeton:dembow-crudo': { kick: '909', snare: '909', hihat: '909closed', clap: '909' },
    'reggaeton:trapeton':   { kick: '808', snare: '808', hihat: '808closed', clap: '808' },
    'reggaeton:reggaeton-old': { kick: '909', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'reggaeton:reggaeton-pop': { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' },
    'afrobeats:afroswing':  { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'afrobeats:amapiano':   { kick: '808', snare: 'rim', hihat: '808open', clap: 'snap' },
    'afrobeats:afro-house': { kick: '909', snare: '808', hihat: '909closed', clap: 'reverb' },
    'afrobeats:alte':       { kick: '808', snare: 'noise', hihat: '808closed', clap: 'reverb' },
    'afrobeats:azonto':     { kick: '909', snare: 'clap909', hihat: '808closed', clap: '909' },
    'goa:oldschool':        { kick: '909', snare: '909', hihat: '808open', clap: '909' },
    'goa:forest':           { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'snap' },
    'goa:night':            { kick: 'industrial', snare: '909', hihat: 'metallic', clap: 'clang' },
    // MELODIC Y FULL-ON ERAN GEMELAS (2026-10-29, auditoria-de-caras.js: distancia 0,13, menos que entre sus propias
    // canciones; mismos bancos, mismo lead, misma progresión y ningún kit propio). El bombo no se toca —el de goa tiene su
    // ruta afinada y medida contra referencias—: melodic se redondea (charles cerrado, palmada con sala) y full-on empuja
    // (charles de ruido, palmada en capas), como el goa melódico británico frente al full-on italiano.
    'goa:melodic':          { hihat: '909closed', clap: 'reverb' },
    'goa:full-on':          { hihat: 'noise', clap: 'layered' },
    'psytrance:forest':     { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'snap' },
    'psytrance:darkpsy':    { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'psytrance:progressive': { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },
    'psytrance:twilight':   { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'reverb' },
    'synthwave:italo-disco': { kick: '909', snare: '909', hihat: '808open', clap: '909' },
    // La cara cósmica de disco (2026-10-29) suena con su kit sintético (real-drum-samples la manda a
    // 'sintetico'): la caja de ritmos del italo, charles abierto en el contratiempo.
    // Y la de Munich, que va al kit de club (sin bombo de muestra): el bombo sintético es el 909.
    'disco:cosmica':        { kick: '808', snare: '909', hihat: '808open', clap: '909' },
    'disco:eurodisco':      { kick: '909', clap: 'layered' },
    'synthwave:vhs-ballad': { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },
    'synthwave:carpenter':  { kick: '808', snare: 'noise', hihat: '808closed', clap: 'snap' },
    // Caras de club que salen del kit de muestras (real-drum-samples pide 'sintetico'): su kit, aquí.
    'edm:future':           { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' },
    'edm:future-bass':      { kick: '808', snare: 'clap909', hihat: '808open', clap: 'reverb' },
    'deephouse:sotano':     { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },
    'deephouse:dubby':      { kick: '808', snare: 'rim', hihat: '808open', clap: 'reverb' },
    'techhouse:micro':      { kick: 'minimal', snare: 'rim', hihat: '808closed', clap: 'snap' },
    // HARDTECHNO — del muro de chapa al 909 seco del hipnótico.
    'ht-schranz':     { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    // 11-22, «hipnótico me suena flojísimo»: el 909 a media distorsión, el aro y el chasquido eran el kit más blando del
    // género. Lo hipnótico es el bucle, no un bombo flojo: bombo industrial entero y chapa, como sus hermanas.
    'ht-hipnotico':   { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
    'ht-acid':        { kick: '909', snare: '909', hihat: '808closed', clap: '909' },
    'ht-industrial':  { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },
    'ht-groove':      { kick: '909', snare: '909', hihat: '808open', clap: '909' },
    'ht-mainstage':   { kick: 'industrial', snare: '909', hihat: 'metallic', clap: 'layered' },
    'ht-neorave':     { kick: 'industrialkick', snare: 'acoustic', hihat: '909closed', clap: '909' },   // bombo duro y caja de break: el rave encima del hard techno
    'ht-descontrol':  { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },   // la chapa del schranz con cadenas: más ruido, menos rejilla
    // FUSIÓN — el kit sigue a la cara (2026-08-26): big-beat sucio, rave 909 puro,
    // art-pop orgánico (808+caja real), synthpop frío, breaks de cine con chapa. La cara
    // fundacional (subgenre 'funk') no lleva entrada: es el kit del género tal cual.
    'bigbeat':        { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'layered' },
    'rave':           { kick: '909', snare: '909', hihat: '909closed', clap: '909' },
    'art':            { kick: '909', snare: 'noise', hihat: '808closed', clap: 'layered' },   // art-pop: beat crujiente bajo la cuerda
    'darkpop':        { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'cine':           { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'layered' },   // 08-27 'más electro': caja procesada de breaks de cine, no piel
    'dublento':            { kick: '808', snare: 'rim', hihat: 'chains', clap: 'reverb' },      // dub industrial lento: sub 808, rim seco, chapa
    'indietronica':          { kick: '808', snare: 'noise', hihat: '808closed', clap: 'snap' },  // indie electrónico: caja GRANDE procesada (08-27: noise, no piel cruda)
    'psicobeat':        { kick: '909', snare: 'noise', hihat: '808open', clap: 'layered' },     // big beat psicodélico: sucio y abierto
    'latina':         { kick: '808', snare: 'acoustic', hihat: '808closed', clap: 'snap' },    // cumbia: la piel queda en la caja; el hat es máquina (08-27)
    // Las 6 caras étnicas (2026-08-26): máquina abajo, aire étnico en el color.
    'flamenca':       { kick: '909', snare: 'acoustic', hihat: '909closed', clap: 'snap' },     // palmas-caja sobre break; hat de máquina (08-27)
    'arabe':          { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },       // beat pesado bajo el maqam
    'celta':          { kick: '909', snare: 'acoustic', hihat: '909closed', clap: 'snap' },    // el 4/4 del ceilidh-rave
    'balcan':         { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'layered' },     // fanfarria sobre big beat
    'clasica':        { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },         // pulso mínimo y seco
    'ragga':          { kick: '808', snare: 'rim', hihat: '808open', clap: 'reverb' },         // riddim digital con aire dub
    'hardtek':        { kick: 'industrialkick', snare: 'industrialsnare', hihat: '909closed', clap: 'clang' },  // 4/4 de chapa recto
    'indusjungle':    { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'chains', clap: 'clang' },  // chapa y break roto
    'trip':           { kick: '808', snare: 'rim', hihat: '808closed', clap: 'reverb' },      // trip-hop: seco, lento, con aire
    'fundamental':    { kick: 'industrial', snare: '909', hihat: 'chains', clap: 'clang' },    // etno-industrial: beat duro bajo el oud
    'digitalduro':            { kick: 'gabber', snare: 'industrialsnare', hihat: 'noise', clap: 'clang' },  // digital hardcore: todo distorsionado
    'ebm':            { kick: 'industrialkick', snare: 'industrialsnare', hihat: '909closed', clap: 'clang' },  // EBM: marcial y seco
    'campanasprog':       { kick: 'minimal', snare: 'rim', hihat: '808closed', clap: 'snap' },     // prog discreto con tic de máquina (08-27)
    'electrofrances':        { kick: '909', snare: 'clap909', hihat: '808closed', clap: 'layered' },  // French electro: pegada comprimida
    'andina':         { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },          // downtempo: el aire lo pone la flauta, el hat es máquina (08-27)
    'sintenocturno':       { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' },   // outrun: caja grande ochentas
    // TRANCE — del 909 de pista al kit suave y lavado del dream.
    'tr-anthem':      { kick: '909', snare: '909', hihat: '909closed', clap: '909' },
    'tr-uplifting':   { kick: '909', snare: '909', hihat: '808open', clap: 'layered' },
    'tr-progressive': { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' },
    'tr-vocal':       { kick: '808', snare: 'acoustic', hihat: '808closed', clap: 'reverb' },
    'tr-tech':        { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' },
    'tr-dream':       { kick: '808', snare: 'noise', hihat: '808open', clap: 'reverb' },
    // SYNTHWAVE — solo darksynth pide kit propio (chapa de darksynth); el resto usa el
    // del género. Se resuelve por NOMBRE de receta (fallback nuevo del lookup: las 7
    // caras synthwave comparten subgenre 'synthwave').
    'darksynth':      { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' },
  };

  function applyGenreDrumPresets(genreKey, smoothTransition = false) {
    // GÉNEROS VIRTUALES (2026-09-03): órbita/sueño/palimpsesto-hard llegan aquí como su
    // género base (ingravidez/palimpsesto) — la fila virtual de la tabla era inalcanzable
    // (8ª aparición del patrón). ORBITA_KIT deja probar en vivo cualquier fila de la tabla.
    let claveKit = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(AUTO_COMPOSER_GENRE_DRUM_PRESETS, genreKey) : genreKey;
    // FUSIÓN CON EL KIT DE SU BASE (fusion-material-de-la-base.js): la cara suena con el kit entero de
    // su género base, sin el kit por cara de fusión encima.
    const kitDeLaBase = !!window.MaterialDeLaBase?.kitDeLaBaseActivo(genreKey);
    if (kitDeLaBase) claveKit = window.MaterialDeLaBase.generoDelKit(genreKey);
    if (claveKit === 'orbita' && typeof window.ORBITA_KIT === 'string' && AUTO_COMPOSER_GENRE_DRUM_PRESETS[window.ORBITA_KIT]) {
      claveKit = window.ORBITA_KIT;
    }
    const base = AUTO_COMPOSER_GENRE_DRUM_PRESETS[claveKit] || AUTO_COMPOSER_GENRE_DRUM_PRESETS.mixed;
    let presets = base;
    if (!kitDeLaBase && typeof window.getActiveSongRecipe === 'function') {
      try {
        const receta = window.getActiveSongRecipe();
        const cara = String((receta && receta.subgenre) || '').toLowerCase();
        // Fallback por NOMBRE (2026-08-26): familias cuyas caras comparten subgenre
        // (synthwave entera = 'synthwave') no podían tener kit por cara.
        const nombreCara = String((receta && receta.name) || '').toLowerCase();
        // `género:cara` primero (2026-10-05): los nombres se repiten entre géneros —'deep' de dubstep
        // tomaba el kit de 'deep' de house, 'rave' de gabber el de fusión— y una cara de banda que pide
        // máquina (kit real 'sintetico', real-drum-samples) necesita su kit propio sin pisar a nadie.
        const generoDelKit = String(genreKey || '').toLowerCase();
        // El kit lo trae la base de ESTA canción (bases-por-cancion.js: techno desde el 12-16, el resto del club desde el 12-17).
        const baseDeLaCancion = window.BasesPorCancion ? window.BasesPorCancion.deLaCancion(generoDelKit) : null;
        const kitCara = (baseDeLaCancion && baseDeLaCancion.kitSintetico)
          || KIT_POR_RECETA[generoDelKit + ':' + nombreCara] || KIT_POR_RECETA[cara] || KIT_POR_RECETA[nombreCara];
        if (kitCara) presets = Object.assign({}, base, kitCara);
      } catch (e) { window.RedDeFallos?.avisar(e, "sin receta, kit del género"); }
    }
    // La fila `género:cara` declara ESA cara, y gana también al kit de su base (11-01, electro-rage, sin nada de caja de ritmos).
    if (kitDeLaBase) {
      const nombreDeLaCara = String((window.getActiveSongRecipe?.() || {}).name || '').toLowerCase();
      const kitDeclarado = KIT_POR_RECETA[String(genreKey || '').toLowerCase() + ':' + nombreDeLaCara];
      if (kitDeclarado) presets = Object.assign({}, base, kitDeclarado);
    }
    let appliedCount = 0;
  
    for (const [trackName, presetName] of Object.entries(presets)) {
      // FIX: Solo aplicar a tracks válidos del secuenciador (ignora fx, percussion, factory)
      if (!TRACKS_SET.has(trackName)) continue;
      // Verificar que el preset existe antes de aplicarlo
      if (DRUM_PRESETS[trackName]?.includes(presetName)) {
        if (smoothTransition) {
          // En transición suave, solo cambiar con cierta probabilidad
          if (tiradaDelCompas() < 0.4) {
            if (setDrumPreset(trackName, presetName)) appliedCount++;
          }
        } else {
          if (setDrumPreset(trackName, presetName)) appliedCount++;
        }
      }
    }
  
    // GLUE DEL KIT POR FAMILIA (2026-08-01, MEDIDO EN LA SESIÓN DEL USUARIO con
    // diagnosticarPegada en techno: glue-drums media −3,8 dB / peor −6,6 — la única
    // etapa de toda la cadena que planchaba; máster/limitadores exculpados con −1,4 dB
    // de pérdida de cresta total). El glue (threshold −8, ratio 3.5) se calibró para el
    // MURO de banda: aglutinar guitarras+kit. En electrónicos/urbanos el kick ES el
    // género y necesita su CUERPO — con el pregain de rave (×1.75) vivía 7-8 dB por
    // encima del threshold y el glue se lo comía sostenido ("la percusión no pega
    // aunque mida alta"). Red suave para ellos; la banda conserva su muro.
    // Knobs: window.DRUM_GLUE_THRESHOLD / window.DRUM_GLUE_RATIO (pisan la tabla);
    // window.DRUM_BUS_GLUE = false sigue quitándolo del grafo al arrancar.
    const glueDrums = (typeof drumsBusGlueNode !== "undefined" && drumsBusGlueNode) || window.drumsBusGlueNode;
    if (glueDrums && audioCtx) {
      const familiaGlue = (typeof window.getGenreFamily === "function") ? window.getGenreFamily(genreKey) : null;
      const esElectronicaGlue = familiaGlue === "electronic" || familiaGlue === "urban";
      const thresholdGlue = Number.isFinite(Number(window.DRUM_GLUE_THRESHOLD))
        ? Number(window.DRUM_GLUE_THRESHOLD)
        : (esElectronicaGlue ? -4 : -8);
      const ratioGlue = Number.isFinite(Number(window.DRUM_GLUE_RATIO))
        ? Number(window.DRUM_GLUE_RATIO)
        : (esElectronicaGlue ? 2.2 : 3.5);
      try {
        glueDrums.threshold.setTargetAtTime(thresholdGlue, audioCtx.currentTime, 0.1);
        glueDrums.ratio.setTargetAtTime(ratioGlue, audioCtx.currentTime, 0.1);
      } catch (e) { window.RedDeFallos?.avisar(e, "nodo de otro ctx en transición: el próximo género lo re-aplica"); }
    }
    // PRESENCIA DEL KIT POR FAMILIA (2026-08-01, MEDIDO: el bus de percusión de techno
    // lleva 2-5 kHz 17 dB por debajo de su propio sub → en altavoces sin graves
    // profundos la percusión desaparece bajo los melódicos aunque MIDA alta; el propio
    // usuario confirmó a oído que un kick con más medios "pega" al instante). El
    // peaking de 3 kHz del bus (create-audio-graph) se dosifica aquí: electrónicos/
    // urbanos fuerte (su kit sintético es el más oscuro), banda/world suave (sus kits
    // acústicos ya traen medios). Knob: window.DRUM_PRESENCE_DB (dB directos, 0 apaga).
    const presenciaKit = window.drumsBusPresenceNode;
    if (presenciaKit && audioCtx) {
      const familiaPres = (typeof window.getGenreFamily === "function") ? window.getGenreFamily(genreKey) : null;
      const esElectronicaPres = familiaPres === "electronic" || familiaPres === "urban";
      const dbPresencia = Number.isFinite(Number(window.DRUM_PRESENCE_DB))
        ? Math.max(0, Math.min(12, Number(window.DRUM_PRESENCE_DB)))
        : (esElectronicaPres ? 5 : 2);
      try { presenciaKit.gain.setTargetAtTime(dbPresencia, audioCtx.currentTime, 0.1); } catch (e) { window.RedDeFallos?.avisar(e, 'setTargetAtTime'); }
    }

    // Integrar EDM Engine para géneros electrónicos
    const edmEngine = window.EdmEngine || window._autoDjEdmEngine;
    if (edmEngine) {
      const bpm = Number(state.bpm) || 120;
      // Clave virtual (órbita/sueño/palimpsesto-hard): sin esto sus perfiles EDM serían
      // filas inalcanzables — el género vivo nunca vale la clave virtual.
      const claveEdm = (typeof window.claveGeneroVirtual === 'function' && edmEngine.EDM_GENRE_PROFILES)
        ? window.claveGeneroVirtual(edmEngine.EDM_GENRE_PROFILES, genreKey) : genreKey;
      if (edmEngine.isEdmGenre && edmEngine.isEdmGenre(claveEdm)) {
        // Inicializar si no está inicializado
        if (audioCtx && edmEngine.init && !edmEngine.getEdmEngineStatus?.()?.initialized) {
          edmEngine.init(audioCtx);
        }
        // Aplicar perfil EDM
        if (edmEngine.applyProfile) {
          edmEngine.applyProfile(claveEdm, bpm);
          if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
            console.log(`[Auto DJ] Perfil EDM aplicado para "${claveEdm}"`);
          }
        }
      } else {
        // Desactivar EDM para géneros no electrónicos
        if (edmEngine.disable) {
          edmEngine.disable();
        }
      }
    }
  
    if (appliedCount > 0 && typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log(`[Auto DJ] Presets de drums aplicados para género "${genreKey}": ${appliedCount} tracks`);
    }
  
    return appliedCount;
  }

  window.applyGenreDrumPresets = applyGenreDrumPresets;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyGenreDrumPresets cargado');
})();
