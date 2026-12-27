/**
 * GENRE_EXPECTED_FEATURES — matriz de IDENTIDAD esperada por género.
 *
 * Es la "vara de medir" declarativa que faltaba: para cada género, qué DEBE tener
 * (roles, generadores idiomáticos, instrumento líder, densidad). No genera nada; es
 * el contrato contra el que `scripts/eval/genre-richness-audit.js` contrasta un
 * snapshot real (qué se disparó de verdad) para producir tres reportes:
 *   - IMPLEMENTADO-NO-USADO  (generador idiomático esperado que NUNCA se dispara → eclipsado)
 *   - USADO-PERO-REPETIDO    (mismo noteHash/patrón machacado en un rol)
 *   - USADO-PERO-SOLAPADO    (roles compitiendo en el mismo registro/posición)
 *
 * Fuente ÚNICA (regla de oro del proyecto): la consume el audit en Node (require) y,
 * si se carga en index.html, el navegador (window.GENRE_EXPECTED_FEATURES) — p.ej.
 * para que auditGenreQuality reúse la misma definición en vez de duplicarla.
 *
 * CAMPOS por género:
 *   - family:             familia tímbrica/rítmica (band/electronic/world/...). Orienta los umbrales.
 *   - roles:              ids de track que su blueprint DEBERÍA crear y sonar (validado contra
 *                         getAutoDjComposerTrackBlueprints: si listo un rol que el género no crea, el
 *                         audit estático lo marca → la tabla no puede mentir sobre roles).
 *   - signatureGenerators: generadores de patrón IDIOMÁTICOS que delatan el género (nombres REALES
 *                         de traceComposition). Solo se listan donde el vocabulario los confirma; su
 *                         AUSENCIA en el snapshot = ruta eclipsada (WARN, no FAIL: puede ser la ventana).
 *   - leadInstrument:     regex (string) del instrumento líder idiomático (espejo de genre-coherence EXPECT).
 *   - density:            opcional { rol: [minEventos, maxEventos|null] } por 64 bars. Floor conservador;
 *                         calibrable desde snapshots reales. El audit SIEMPRE reporta la densidad medida,
 *                         haya o no rango (un rol esperado con densidad 0 = mudo/eclipsado).
 *   - identity:           frase humana del punto 5 ("este reggae tiene skank + bubble + bajo + horn response").
 *
 * Es PILOTO: cubre las familias que el usuario priorizó (reggae/ska, trap/drill, rock/metal/punk,
 * acid/goa/psytrance, salsa/latin/reggaeton) + celta + algunas de vocabulario inequívoco. Extensible:
 * añadir un género aquí y el audit lo incorpora. No listar un género = el audit lo reporta como
 * "sin contrato de identidad" (cobertura pendiente), no como fallo.
 */
(function () {
  'use strict';

  var GENRE_EXPECTED_FEATURES = {
    // ───────────────────────── BANDA (reggae / ska) ─────────────────────────
    // (roles = pistas MELÓDICAS del blueprint; el bajo/batería van por pistas aparte)
    reggae: {
      family: 'band',
      roles: ['guitar_rhythm', 'brass', 'keys'],
      signatureGenerators: ['SkankPattern'],
      leadInstrument: 'guitar-electric-clean',
      density: { guitar_rhythm: [16, null] }, // el skank a contratiempo es CONSTANTE: muchos golpes/64
      identity: 'skank de guitarra (guitar_rhythm) a contratiempo + bubble de keys/órgano + respuesta de horns (brass) + bajo one-drop',
    },
    ska: {
      family: 'band',
      roles: ['guitar_rhythm', 'brass', 'keys'],
      signatureGenerators: ['SkankPattern'],
      leadInstrument: 'guitar-electric-clean',
      density: { guitar_rhythm: [24, null] }, // ska = skank MÁS rápido/denso que reggae
      identity: 'upstroke (skank) rápido + horns brillantes (brass) + keys/órgano + bajo walking/upbeat',
    },

    // ───────────────────────── BANDA (rock / metal / punk) ─────────────────────────
    rock: {
      family: 'band',
      roles: ['guitar_lead', 'guitar_rhythm', 'synth_pad', 'keys'],
      signatureGenerators: [], // el lead vive en SymbolicComposer; el riff en BandBassRiff/RhythmPattern (no exclusivos)
      leadInstrument: 'guitar-electric',
      identity: 'riff de power chords (guitar_rhythm) + lead distinguible + bajo que sigue el riff + batería acústica recta',
    },
    hardrock: {
      family: 'band',
      roles: ['guitar_lead', 'guitar_rhythm', 'synth_pad', 'keys'],
      signatureGenerators: [],
      leadInstrument: 'guitar-electric',
      identity: 'riffs A/B con palm-mute + lead más agresivo + fills de batería entre frases',
    },
    metal: {
      family: 'band',
      roles: ['guitar_lead', 'guitar_rhythm', 'synth_pad', 'keys'],
      signatureGenerators: [],
      leadInstrument: 'guitar-electric',
      identity: 'palm-mute denso + doble bombo + lead/solo rápido distinguible por sección',
    },
    punk: {
      family: 'band',
      roles: ['guitar_lead', 'guitar_rhythm', 'synth_pad', 'keys'],
      signatureGenerators: [],
      leadInstrument: 'guitar-electric',
      identity: 'power chords a negras con empuje (groove push) + bajo a corcheas + sin adornos',
    },
    blues: {
      family: 'band',
      roles: ['guitar_lead', 'guitar_rhythm', 'brass', 'keys'],
      signatureGenerators: ['BluesBoogiePattern'],
      leadInstrument: 'guitar-electric|rhodes|trumpet|harmonica',
      identity: 'boogie de bajo + 12-bar + call-response del lead + shuffle',
    },

    // ───────────────────────── HIP-HOP / TRAP / DRILL ─────────────────────────
    // (el 808/bajo va por pista propia, no en el blueprint melódico: melody/chords/arp/pad)
    trap: {
      family: 'urban',
      roles: ['melody', 'chords', 'arp', 'pad'],
      signatureGenerators: [], // bajo 808 (sub808) y rolls de hats no llevan trace melódico propio
      leadInstrument: '.',
      identity: '808 deslizado (sub808, pista de bajo) + rolls de hi-hat que entran distinto por sección + melodía dispersa',
    },
    drill: {
      family: 'urban',
      roles: ['melody', 'chords', 'arp', 'pad'],
      signatureGenerators: [],
      leadInstrument: '.',
      identity: '808 deslizante + hats triplet + bajo sincopado (drill slide) + melodía oscura',
    },
    hiphop: {
      family: 'urban',
      roles: ['melody', 'chords', 'arp', 'pad'],
      signatureGenerators: [],
      leadInstrument: '.',
      identity: 'boom-bap/808 + sample melódico + bajo redondo, sin saturar el medio',
    },
    reggaeton: {
      family: 'urban',
      // roles casados con el blueprint real (el 'arp' no existe en reggaeton; el hook va en lead/melody)
      roles: ['melody', 'lead', 'chords', 'pad'],
      signatureGenerators: [],
      leadInstrument: '.',
      identity: 'dembow constante + bajo sub808 + melodía/hook; percusión y bajo sin taparse',
    },

    // ───────────────────────── ELECTRÓNICA (acid / goa / psytrance / trance) ─────────────────────────
    trance: {
      family: 'electronic',
      roles: ['lead', 'pad', 'arp', 'synth_stab'],
      signatureGenerators: ['TranceArp', 'TrancePad'],
      leadInstrument: 'supersaw|lead|saw',
      density: { arp: [32, null] }, // el arp de 16avos es el motor del trance
      identity: 'arp de 16avos rodante + rolling bass + pad en evolución + lead supersaw en el drop',
    },
    goa: {
      family: 'electronic',
      roles: ['lead', 'pad', 'arp', 'synth_stab'],
      signatureGenerators: ['TranceArp', 'TrancePad'],
      leadInstrument: 'supersaw|lead|acid|saw',
      density: { arp: [32, null] },
      identity: 'secuencia ácida/arp hipnótico + bajo rodante 16avos + capas psicodélicas que evolucionan',
    },
    psytrance: {
      family: 'electronic',
      roles: ['lead', 'pad', 'arp', 'synth_stab'],
      signatureGenerators: ['TranceArp', 'TrancePad'],
      leadInstrument: 'supersaw|lead|acid|saw',
      density: { arp: [32, null] },
      identity: 'bajo rodante de 16avos + lead/arp que muta cutoff en builds/drops',
    },
    acid: {
      family: 'electronic',
      roles: ['bass_synth', 'arp', 'synth_stab', 'pad'],
      signatureGenerators: [], // el acid-line 303 idiomático (AcidSequenceGenerator) está DORMIDO: no hay generador trazado propio; el arp viene del genérico
      leadInstrument: 'acid|303|lead|saw',
      density: { arp: [24, null] },
      identity: 'línea 303 con cutoff/resonancia en movimiento (build/drop) + kick 909 recto; PENDIENTE: acid-line dedicado',
    },
    hardtechno: {
      family: 'electronic',
      roles: ['bass_synth', 'perc'],
      signatureGenerators: ['HypnoStab'],
      leadInstrument: 'lead|acid|reese|industrial',
      identity: 'stab hipnótico de 1 nota en los contratiempos + kick industrial, sin melodía dominante',
    },
    industrial: {
      family: 'electronic',
      roles: ['bass_synth', 'synth_stab', 'perc'],
      signatureGenerators: ['IndustrialMetalPerc'],
      leadInstrument: 'lead|industrial|reese',
      identity: 'percusión metálica + drones graves secos + kick industrial',
    },

    // ───────────────────────── LATIN (salsa / latin) ─────────────────────────
    salsa: {
      family: 'latin',
      roles: ['guitar_lead', 'keys', 'brass', 'perc', 'strings', 'guitar_rhythm'],
      signatureGenerators: ['MontunoPattern'],
      leadInstrument: 'trumpet|sax|piano|trombone',
      density: { keys: [16, null] }, // el montuno del piano es ostinato constante
      identity: 'montuno de piano (keys) + tumbao de bajo + percusión de mano (perc: conga/bongó) + sección de metales (brass)',
    },
    latin: {
      family: 'latin',
      roles: ['guitar_lead', 'keys', 'brass', 'perc', 'strings', 'guitar_rhythm'],
      signatureGenerators: ['MontunoPattern'],
      leadInstrument: 'trumpet|sax|piano|nylon|guitar',
      density: { keys: [12, null] },
      identity: 'patrón montuno/clave + tumbao + percusión de mano (perc), conviviendo sin taparse',
    },

    // ───────────────────────── GYPSY / BALKAN ─────────────────────────
    gypsyswing: {
      family: 'world',
      roles: ['lead', 'guitar_rhythm', 'pad', 'strings'],
      signatureGenerators: ['LaPompePattern'],
      leadInstrument: 'violin|clarinet|guitar|sax',
      density: { guitar_rhythm: [16, null] }, // "la pompe" = comping percusivo constante
      identity: 'la pompe (comping de guitarra a 4) + lead virtuoso + segundo violín/acordeón',
    },
    balkan: {
      family: 'world',
      // El blueprint actual conserva clarinete/violín solista, trompeta de
      // respuesta, acordeón rítmico y tuba. Flute/strings/pad se retiraron
      // deliberadamente para no apilar seis voces en el mismo registro.
      roles: ['lead', 'instrument', 'brass', 'chords'],
      signatureGenerators: ['BalkanOomPah'],
      leadInstrument: 'trumpet|clarinet|sax|accordion',
      identity: 'oom-pah de metales en aksak (compás impar) + clarinete/violín solista + respuesta de trompeta + acordeón rítmico',
    },
    balkanbeats: {
      family: 'world',
      roles: ['lead', 'flute', 'strings', 'pad', 'chords'],
      signatureGenerators: ['BalkanOomPah'],
      leadInstrument: 'trumpet|clarinet|sax|accordion',
      identity: 'brass band acelerado + bajo oom-pah + lead de viento sobre beat electrónico',
    },

    // ───────────────────────── CELTA ─────────────────────────
    // ACUSTICO — era el ÚNICO de los 66 sin contrato, y eso no significaba que aprobara:
    // significaba que eval:richness no le aplicaba NINGUNA comprobación (imprimía el hueco
    // y remataba con "0 fail, 0 warn"). Los roles son los que crea de verdad su blueprint;
    // el lead admite las dos nylon y el piano, que es como entra por la rotación de canción.
    acustico: {
      family: 'band',
      roles: ['lead', 'guitar_rhythm', 'instrument', 'strings'],
      signatureGenerators: [],
      leadInstrument: 'guitar-spanish|guitar-flamenca|piano-acoustic|transverse-flute',
      identity: 'guitarra de nylon que canta + segunda guitarra que acompaña, flauta que responde en los huecos y cuerdas discretas; contrabajo cálido y nada de sintetizadores',
    },
    celtic: {
      family: 'world',
      roles: ['lead', 'flute', 'strings', 'pad'],
      signatureGenerators: ['CeltaUnison'],
      leadInstrument: 'violin|fiddle|bagpipe|accordion|folk-harp|flute',
      identity: 'tonada de fiddle/gaita + viento al unísono + bordón/bodhrán; aire lento en los lamentos',
    },

    // ───────────────────────── ELECTRÓNICA (resto) ─────────────────────────
    // Sin signatureGenerator declarado salvo donde el vocabulario de traces lo confirma:
    // su lead vive en SymbolicComposer/ElectronicMelody, que no emiten un nombre exclusivo.
    house: {
      family: 'electronic', roles: ['pad', 'chords', 'synth_stab', 'lead'], signatureGenerators: [],
      leadInstrument: 'lead|supersaw|saw|pluck',
      identity: 'kick 4/4 + stab/acorde house + pad + lead/pluck; groove house',
    },
    techno: {
      // el blueprint de techno no crea 'synth_stab': el stab vive en 'texture' (y el peso en bass_synth/bass_mid)
      family: 'electronic', roles: ['texture', 'pad', 'perc', 'chords'], signatureGenerators: [],
      leadInstrument: 'lead|acid|stab',
      identity: 'stab hipnótico + percusión + pad oscuro; kick 909/industrial recto',
    },
    techhouse: {
      family: 'electronic', roles: ['pad', 'chords', 'synth_stab', 'lead'], signatureGenerators: [],
      leadInstrument: 'lead|stab|pluck',
      identity: 'groove rolling + stab corto + bajo saltarín; menos melodía, más ritmo',
    },
    deephouse: {
      family: 'electronic', roles: ['pad', 'chords', 'synth_stab', 'lead'], signatureGenerators: [],
      leadInstrument: 'rhodes|pad|lead|pluck',
      identity: 'acordes Rhodes cálidos + pad profundo + bajo redondo; kick suave',
    },
    minimal: {
      family: 'electronic', roles: ['bass_synth', 'synth_stab', 'perc'], signatureGenerators: [],
      leadInstrument: 'lead|stab',
      identity: 'micro-stabs + percusión escueta + bajo hipnótico; espacio y repetición',
    },
    drumandbass: {
      family: 'electronic', roles: ['bass_synth', 'reese', 'lead', 'pad'], signatureGenerators: [],
      leadInstrument: 'reese|lead|saw',
      identity: 'breakbeat rápido + reese bass + lead/pad atmosférico; groove dnb',
    },
    breakbeat: {
      family: 'electronic', roles: ['bass_synth', 'reese', 'lead', 'pad'], signatureGenerators: [],
      leadInstrument: 'lead|reese|saw',
      identity: 'break sincopado + bajo + stabs; menos cuadriculado que el house',
    },
    dubstep: {
      family: 'electronic', roles: ['bass_synth', 'reese', 'lead', 'pad'], signatureGenerators: [],
      leadInstrument: 'reese|bass|lead',
      identity: 'wobble/reese protagonista + medio tiempo + drops; bajo modulado es el lead',
    },
    gabber: {
      family: 'electronic', roles: ['bass_synth', 'synth_stab', 'perc'], signatureGenerators: [],
      leadInstrument: 'lead|reese|industrial',
      identity: 'kick distorsionado machacón + stabs duros; sin melodía dulce',
    },
    hardcore: {
      family: 'electronic', roles: ['bass_synth', 'synth_stab', 'perc'], signatureGenerators: [],
      leadInstrument: 'lead|reese|industrial',
      identity: 'kick saturado a tope + stabs + percusión agresiva',
    },
    synthwave: {
      family: 'electronic', roles: ['lead', 'pad', 'arp', 'synth_stab'], signatureGenerators: [],
      leadInstrument: 'supersaw|lead|saw',
      identity: 'arp ochentero + lead supersaw cantábile + pad nostálgico + kick 808',
    },
    edm: {
      // blueprint real de edm: sin chords/strings; los acordes anthémicos los pone el arp+pad
      family: 'electronic', roles: ['lead', 'pad', 'arp', 'bass_synth'], signatureGenerators: [],
      leadInstrument: 'supersaw|lead|saw',
      identity: 'supersaw masivo + acordes anthémicos + build/drop; pad ancho',
    },
    dark: {
      family: 'electronic', roles: ['lead', 'pad', 'chords', 'strings'], signatureGenerators: ['DarkBell'],
      leadInstrument: 'lead|reese|pad|distorted|hoover|industrial-stab|acid|darkpad',
      identity: 'ostinato de darkpad (el motor) + campana fúnebre en strings (DarkBell) + lead sombrío por cara; atmósfera densa',
    },

    // ───────────────────────── DOWNTEMPO / ATMÓSFERA ─────────────────────────
    lofi: {
      family: 'downtempo', roles: ['pad', 'keys', 'arp', 'strings'], signatureGenerators: [],
      leadInstrument: 'rhodes|piano|keys',
      identity: 'piano eléctrico/keys jazzy + swing laidback + pad cálido; vinilo/cinta',
    },
    ambient: {
      family: 'atmos', roles: ['pad', 'keys', 'arp', 'strings'], signatureGenerators: [],
      leadInstrument: 'pad|lead|keys',
      identity: 'pads en evolución + texturas + sin pulso marcado; espacio',
    },
    chillout: {
      family: 'downtempo', roles: ['pad', 'keys', 'arp', 'strings'], signatureGenerators: [],
      leadInstrument: 'rhodes|pad|keys',
      identity: 'beat suave + Rhodes/pad + arp lento; relajado',
    },
    newage: {
      family: 'atmos', roles: ['lead', 'pad', 'chords', 'strings'], signatureGenerators: [],
      leadInstrument: 'pad|flute|harp|lead',
      identity: 'pads etéreos + flauta/arpa + acordes consonantes; meditativo',
    },
    ingravidez: {
      family: 'atmos', roles: ['lead', 'pad', 'chords', 'strings'], signatureGenerators: ['IngravidezSustain'],
      leadInstrument: 'pad|lead|flute',
      identity: 'melodía fantasmal sostenida (IngravidezSustain) + pads + ecos a la deriva; sin gravedad',
    },
    sueno: {
      family: 'atmos', roles: ['lead', 'pad', 'chords', 'strings'], signatureGenerators: ['IngravidezSustain'],
      leadInstrument: 'pad|lead|flute|cello|harp',
      identity: 'submodo de ingravidez para dormir: colchón sostenido, sin picos, sin percusión ni disonancia',
    },
    orbita: {
      family: 'atmos', roles: ['lead', 'pad', 'chords', 'strings'], signatureGenerators: ['IngravidezSustain'],
      leadInstrument: 'orbita|pad|lead|pulse|glass',
      identity: 'submodo orbital de ingravidez: colchón sideral con pulso amable, capas en ola y timbre sintético flotante',
    },

    // ───────────────────────── BANDA / NEGRA (jazz/funk/soul/pop) ─────────────────────────
    jazz: {
      // +brass: el blueprint crea la segunda trompa del combo desde 2026-08-10 y este
      // contrato se quedó atrás (funk sí la lista). Un contrato que no nombra una pista
      // real no la vigila: eval:richness solo comprueba que exista lo declarado.
      family: 'band', roles: ['keys', 'guitar_lead', 'brass', 'guitar_rhythm'], signatureGenerators: [],
      leadInstrument: 'trumpet|sax|rhodes|piano|clarinet|flute|organ|vibraphone',
      identity: 'solista (sax/trompeta/piano) con acordes 7ª/9ª + walking bass + swing/brush',
    },
    funk: {
      family: 'band', roles: ['keys', 'guitar_lead', 'brass', 'guitar_rhythm'], signatureGenerators: [],
      leadInstrument: 'rhodes|clavinet|guitar-electric|organ|sax',
      identity: 'guitarra rítmica wah a 16avos + clavinet + brass stabs + bajo slap; groove funk',
    },
    funkrock: {
      family: 'band', roles: ['guitar_lead', 'guitar_rhythm', 'synth_pad', 'keys'], signatureGenerators: [],
      leadInstrument: 'guitar-electric',
      identity: 'riff de guitarra funky con drive + bajo activo + batería acústica con groove funk',
    },
    grunge: {
      family: 'band', roles: ['guitar_lead', 'guitar_rhythm', 'synth_pad', 'keys'], signatureGenerators: [],
      leadInstrument: 'guitar-electric',
      identity: 'guitarra sucia con dinámica suave-fuerte + bajo + batería acústica',
    },
    soul: {
      family: 'band', roles: ['keys', 'guitar_lead', 'brass', 'strings', 'guitar_rhythm'], signatureGenerators: [],
      leadInstrument: 'rhodes|organ|guitar-electric|sax|brass',
      identity: 'piano eléctrico/órgano + sección de cuerda Motown + brass + bajo melódico; cálido',
    },
    bossanova: {
      family: 'latin', roles: ['guitar_lead', 'keys', 'brass', 'perc', 'strings', 'guitar_rhythm'], signatureGenerators: [],
      leadInstrument: 'nylon|guitar|piano|sax',
      identity: 'guitarra de nylon con patrón bossa + lead suave + percusión ligera; clave brasileña',
    },
    pop: {
      family: 'band', roles: ['chords', 'lead', 'pad', 'strings'], signatureGenerators: [],
      leadInstrument: 'lead|piano|guitar|synth',
      identity: 'gancho melódico claro + acordes diatónicos + lead compacto; estructura verso/estribillo',
    },

    // ───────────────────────── URBANO ─────────────────────────
    afrobeats: {
      family: 'urban', roles: ['melody', 'chords', 'arp', 'pad'], signatureGenerators: [],
      leadInstrument: '.',
      identity: 'patrón de log-drum/percusión sincopada + melodía pegadiza + bajo redondo; groove shuffle',
    },

    // ───────────────────────── MUNDO / ÉTNICO ─────────────────────────
    arabic: {
      family: 'world', roles: ['lead', 'ney', 'strings'], signatureGenerators: [],
      leadInstrument: 'oud|ney|qanun|violin|accordion',
      identity: 'maqam real (microtonos) + oud/ney + qanun/drone + darbuka; sin wash de flauta',
    },
    indian: {
      family: 'world', roles: ['lead', 'flute', 'strings'], signatureGenerators: [],
      leadInstrument: 'sitar|bansuri|flute|lead',
      identity: 'raga sobre drone (tampura) + sitar/bansuri + tabla',
    },
    nativeamerican: {
      family: 'world', roles: ['lead', 'pad', 'strings'], signatureGenerators: [],
      leadInstrument: 'flute|lead',
      identity: 'flauta nativa pentatónica + drone + percusión de marco; pausado',
    },
    asiandub: {
      // +chords (el Skank Dub que el blueprint añadió el 2026-08-05) y lead SITAR: el
      // contrato seguía pidiendo `oud`, que es ÁRABE y se sustituyó el 07-28 justo por
      // no serlo — asiandub es indio-británico.
      family: 'world', roles: ['lead', 'strings', 'pad', 'chords'], signatureGenerators: [],
      leadInstrument: 'lead|sitar|dantranh|pad',
      identity: 'una voz étnica sobre drone y pad dub, bajo profundo y delays con mucho espacio',
    },
    jungle: {
      family: 'electronic', roles: ['pad', 'strings', 'bass', 'chords'], signatureGenerators: ['SkankPattern'],
      leadInstrument: 'pad|strings|lead',
      identity: 'break troceado + sub reggae a medio tiempo + skank dub; del atmospheric al darkside',
    },
    raggamuffin: {
      family: 'band', roles: ['chords', 'melody', 'bass', 'keys'], signatureGenerators: ['SkankPattern'],
      leadInstrument: 'lead|organ',
      identity: 'riddim dancehall digital: bombo+sub protagonistas, skank de órgano, hook corto insistente',
    },
    world: {
      // el blueprint de world lleva brass (trumpet), no strings
      family: 'world', roles: ['lead', 'pad', 'chords', 'brass'], signatureGenerators: [],
      leadInstrument: 'lead|flute|guitar',
      identity: 'lead melódico genérico + percusión + drone/pad; paraguas étnico',
    },
    flamenco: {
      // No hay tercera guitarra/capa strings en el blueprint actual: la falseta
      // y el rasgueo son dos papeles de la misma guitarra flamenca.
      family: 'world', roles: ['lead', 'guitar_rhythm'], signatureGenerators: ['RasgueoFlamenco'],
      leadInstrument: 'guitar-flamenca|guitar-spanish|guitar',
      identity: 'guitarra flamenca (falseta frigia + picado + rasgueo) + cajón/palmas por PALO; compás de 12 (soleá/bulería/alegrías) o 4 (rumba/tangos); cadencia andaluza',
    },

    // ───────────────────────── ORQUESTAL / CINE ─────────────────────────
    classical: {
      family: 'orchestral', roles: ['lead', 'strings', 'winds', 'keys'], signatureGenerators: [],
      leadInstrument: 'violin|strings|piano|winds',
      identity: 'melodía de cuerda/viento con arco de octava + secciones + dinámica; sin batería moderna',
    },
    orchestral: {
      family: 'orchestral', roles: ['lead', 'strings', 'winds', 'keys'], signatureGenerators: [],
      leadInstrument: 'violin|strings|winds|keys',
      identity: 'tutti de cuerda + maderas/metales + lead temático; arco orquestal',
    },
    cinematic: {
      // cinematic no crea 'chords' a propósito (bloque orquestal propio: winds/brass/keys)
      family: 'orchestral', roles: ['lead', 'pad', 'strings', 'winds', 'brass', 'keys'], signatureGenerators: [],
      leadInstrument: 'strings|pad|lead',
      identity: 'cuerdas + pad híbrido + tema simple que crece; tensión/épica',
    },
    medieval: {
      family: 'world', roles: ['lead', 'flute', 'strings', 'pad', 'chords'], signatureGenerators: [],
      leadInstrument: 'oud|flute|cello|harmonium|qanun',
      identity: 'laúd y flauta sobre bordón de organetto, viela y salterio; modalidad antigua sin muro de sintes',
    },
    palimpsesto: {
      family: 'experimental', roles: ['lead', 'pad', 'bass_synth'], signatureGenerators: [],
      leadInstrument: 'fm-piano|vibraphone|harp|kalimba|musicbox',
      identity: 'citas de ataque definido sobre fondo aireado y peso sub; contraste y memoria sin percusión protagonista',
    },
    mixed: {
      family: 'electronic', roles: ['lead', 'pad', 'chords', 'strings'], signatureGenerators: [],
      leadInstrument: 'lead|rhodes|piano|saw|supersaw',
      identity: 'perfil híbrido de referencia: lead, acordes y colchones sobre base electrónica; contrato explícito para evitar falsos diagnósticos',
    },
    fusion: {
      // Híbrido A PROPÓSITO: voces de un mundo sobre la base de otro — el contrato lo dice
      // para que ningún auditor lo lea como error. La identidad es la del usuario (09-10):
      // banda MESTIZA. "Electro-funk" fue una lectura nuestra del 08-25 que nunca pidió.
      family: 'electronic', roles: ['lead', 'brass', 'keys', 'guitar_rhythm', 'chords', 'pad', 'arp'], signatureGenerators: [],
      leadInstrument: 'trumpet|sax|clavinet|rhodes|guitar',
      identity: 'banda de fusión mestiza: cada canción cruza mundos (base de uno, voz y armonía de otro) para hacer temazos con calidad, pegada, belleza y frescura',
    },
    'palimpsesto-hard': {
      // Género VIRTUAL (el setter lo reescribe a palimpsesto + autoComposerPalimpsestoDuro);
      // comparte blueprint con palimpsesto — el contraste es de tono/agresión, no de roles.
      family: 'experimental', roles: ['lead', 'pad', 'bass_synth'], signatureGenerators: [],
      leadInstrument: 'fm-piano|vibraphone|harp|kalimba|musicbox',
      identity: 'el palimpsesto que BORRA: mismas tres voces (cita, fondo, peso) pero con pegada industrial, sala seca y saturación de transistor',
    },
  };

  if (typeof window !== 'undefined') window.GENRE_EXPECTED_FEATURES = GENRE_EXPECTED_FEATURES;
  if (typeof module !== 'undefined' && module.exports) module.exports = GENRE_EXPECTED_FEATURES;
})();
