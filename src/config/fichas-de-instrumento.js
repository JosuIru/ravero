/**
 * FICHAS DE INSTRUMENTO — dónde suena cada instrumento a sí mismo (2026-09-11).
 * ============================================================================
 * El bug que se repetía (celta 09-11: el chelo sonando a viola, el whistle sintetizado, la
 * gaita y el acordeón estirados, el violín que no llega a sonar en la nota corta): hay seis
 * capas que deciden la altura de una voz —generador, PHRASE_REGISTER_HINTS, atril por género,
 * ventanaRegistroDeBanco, techo del solista, registro negociado— y NINGUNA sabía dónde un
 * instrumento suena a sí mismo: solo dónde hay muestras. Un chelo en 55-79 tiene muestras y
 * suena a viola; ningún guardián lo veía porque ninguno conocía la tesitura.
 *
 * Esta tabla es la fuente única de lo que es cada instrumento:
 *   · TESITURAS (a mano, orquestación estándar): la zona característica y los PAPELES que
 *     puede hacer (solista, colchón, acorde, bajo, arpegio, percusión).
 *   · MATERIAL (GENERADO por scripts/build/medir-material-instrumentos.js desde los manifests
 *     y las muestras): rango muestreado, muestras con bucle, duración, ataque medido.
 *     No se edita a mano: se regenera cuando cambia un banco.
 *
 * La consultan el guardián `npm run check:instrumentos` (lo que PUEDE sonar) y la eval
 * `npm run eval:instrumentos` (lo que se COMPUSO en las fichas de audita).
 */
(function () {
  'use strict';

  // [patrón de banco, zona grave, zona aguda, nombre, papeles]. El PRIMER patrón que casa gana:
  // las variantes (viola antes que violín, travesera antes que flauta) van delante.
  const TESITURAS = [
    [/cello/, 36, 67, 'chelo', 'solista colchón bajo acorde'],
    [/viola/, 48, 79, 'viola', 'solista colchón acorde'],
    [/violin|fiddle/, 55, 93, 'violín', 'solista colchón acorde arpegio'],
    [/double-bass|contrabass|upright-bass/, 28, 55, 'contrabajo', 'bajo colchón'],
    [/strings-ensemble|string-ensemble/, 36, 93, 'cuerdas', 'colchón acorde solista'],
    [/transverse-flute/, 60, 93, 'travesera', 'solista arpegio'],
    [/tin-whistle|whistle/, 74, 98, 'whistle', 'solista'],
    [/^silbido$/, 62, 86, 'silbido', 'solista'],   // ESCRITO: suena una octava arriba, en 74-98 (VozFormante.silbar)
    [/panflute/, 60, 91, 'flauta de pan', 'solista colchón'],
    [/ocarina/, 64, 91, 'ocarina', 'solista'],
    [/flute|recorder/, 60, 96, 'flauta', 'solista arpegio'],
    [/ney/, 60, 88, 'ney', 'solista colchón'],
    [/bagpipe/, 67, 79, 'gaita', 'solista'],
    [/accordion/, 53, 89, 'acordeón', 'solista colchón acorde'],
    [/harmonium/, 41, 84, 'armonio', 'colchón acorde solista'],   // el armonio canta en el qawwali
    [/trumpet|cornet|flugel/, 55, 82, 'trompeta', 'solista acorde'],
    [/trombone/, 40, 72, 'trombón', 'solista acorde bajo'],
    [/french-horn/, 41, 77, 'trompa', 'solista colchón acorde'],
    [/tuba/, 28, 58, 'tuba', 'bajo'],
    [/sax-tenor|tenorsax/, 44, 76, 'saxo tenor', 'solista acorde'],
    [/sax/, 49, 81, 'saxo alto', 'solista acorde'],
    [/clarinet/, 50, 89, 'clarinete', 'solista colchón arpegio'],
    [/oboe/, 58, 91, 'oboe', 'solista'],
    [/bassoon/, 34, 72, 'fagot', 'bajo solista'],
    [/guitar-flamenca|guitar-spanish|guitar-classical|guitar-nylon/, 40, 83, 'guitarra española', 'solista acorde arpegio'],
    [/guitar/, 40, 86, 'guitarra', 'solista acorde arpegio'],
    [/bass-|^bass$/, 28, 60, 'bajo', 'bajo'],
    [/banjo/, 50, 81, 'banjo', 'solista acorde arpegio'],
    [/mandolin/, 55, 88, 'mandolina', 'solista acorde arpegio'],
    [/bouzouki/, 50, 81, 'bouzouki', 'solista acorde arpegio'],
    [/oud/, 40, 74, 'oud', 'solista arpegio'],
    [/saz|baglama/, 43, 79, 'saz', 'solista acorde arpegio'],
    [/sitar/, 48, 84, 'sitar', 'solista'],
    [/qanun|kanun/, 48, 91, 'qanun', 'solista arpegio acorde'],
    [/psaltery|dulcimer|dantranh|koto|zither/, 48, 91, 'cítara', 'solista arpegio acorde'],
    // Asia 🏯 (2026-11-09): el registro de las muestras grabadas (scripts/ingest/asia/).
    [/gayageum/, 36, 76, 'gayageum', 'solista arpegio acorde'],
    [/dizi/, 67, 91, 'dizi', 'solista'],
    [/saron|gangsa/, 62, 98, 'metalófono de gamelan', 'solista arpegio'],
    [/erhu/, 62, 93, 'erhu', 'solista'],
    [/kalimba/, 60, 88, 'kalimba', 'solista arpegio acorde'],
    [/hang|handpan/, 53, 77, 'hang', 'solista arpegio'],
    [/jaw-harp/, 40, 64, 'arpa de boca', 'solista'],
    [/marimba/, 45, 96, 'marimba', 'solista arpegio acorde'],
    [/vibraphone|vibes/, 53, 89, 'vibráfono', 'solista acorde arpegio'],
    [/xylophone/, 65, 108, 'xilófono', 'solista arpegio'],
    [/celesta|glass|musicbox|tubular-bells|bell/, 60, 108, 'campana', 'solista arpegio acorde'],
    [/harp/, 24, 103, 'arpa', 'solista arpegio acorde colchón'],
    [/piano|rhodes|wurlitzer|clavinet|fm-piano|epiano/, 21, 108, 'teclado', 'solista acorde arpegio colchón bajo'],
    [/organ/, 24, 96, 'órgano', 'colchón acorde solista bajo'],
    [/didg/, 34, 45, 'didjeridú', 'bajo colchón'],
    [/timpani/, 40, 57, 'timbal', 'percusión bajo'],
  ];

  // <material-generado> — NO EDITAR: node scripts/build/medir-material-instrumentos.js
  const MATERIAL = {
    "accordion": {"grave":47,"agudo":84,"muestras":17,"declaradas":17,"conBucle":17,"pulsado":false,"duracion":1.69,"ataque50":70,"ataque70":140},
    "accordion-real": {"grave":47,"agudo":84,"muestras":17,"declaradas":17,"conBucle":17,"pulsado":false,"duracion":1.69,"ataque50":70,"ataque70":140},
    "bagpipe": {"grave":67,"agudo":96,"muestras":12,"declaradas":12,"conBucle":12,"pulsado":false,"duracion":2.5,"ataque50":20,"ataque70":30},
    "banjo": {"grave":39,"agudo":72,"muestras":58,"declaradas":58,"conBucle":0,"pulsado":true,"duracion":1.48,"ataque50":0,"ataque70":10},
    "bass-electric": {"grave":28,"agudo":63,"muestras":50,"declaradas":50,"conBucle":0,"pulsado":true,"duracion":6,"ataque50":0,"ataque70":0},
    "bass-electric-muted": {"grave":37,"agudo":73,"muestras":36,"declaradas":36,"conBucle":0,"pulsado":true,"duracion":2.81,"ataque50":0,"ataque70":0},
    "bass-electric-slap": {"grave":28,"agudo":48,"muestras":18,"declaradas":18,"conBucle":0,"pulsado":true,"duracion":5.41,"ataque50":0,"ataque70":0},
    "bass-finger-kar": {"grave":23,"agudo":63,"muestras":63,"declaradas":63,"conBucle":0,"pulsado":false,"duracion":5,"ataque50":20,"ataque70":20},
    "bass-ghost-kar": {"grave":23,"agudo":62,"muestras":28,"declaradas":28,"conBucle":0,"pulsado":false,"duracion":1.3,"ataque50":20,"ataque70":20},
    "bass-pick-kar": {"grave":23,"agudo":63,"muestras":42,"declaradas":42,"conBucle":0,"pulsado":false,"duracion":5,"ataque50":20,"ataque70":20},
    "bass-stac-kar": {"grave":23,"agudo":62,"muestras":14,"declaradas":14,"conBucle":0,"pulsado":false,"duracion":1.34,"ataque50":20,"ataque70":20},
    "bongo": {"grave":55,"agudo":72,"muestras":33,"declaradas":33,"conBucle":0,"pulsado":true,"duracion":0.5,"ataque50":0,"ataque70":0},
    "celesta": {"grave":54,"agudo":96,"muestras":22,"declaradas":22,"conBucle":0,"pulsado":true,"duracion":3,"ataque50":10,"ataque70":10},
    "cello": {"grave":36,"agudo":81,"muestras":116,"declaradas":116,"conBucle":100,"pulsado":false,"duracion":3.59,"ataque50":290,"ataque70":450},
    "cello-spic": {"grave":36,"agudo":81,"muestras":234,"declaradas":234,"conBucle":0,"pulsado":true,"duracion":1.14,"ataque50":0,"ataque70":0},
    "clarinet": {"grave":50,"agudo":96,"muestras":139,"declaradas":139,"conBucle":137,"pulsado":false,"duracion":2.12,"ataque50":50,"ataque70":60},
    "clavinet": {"grave":31,"agudo":96,"muestras":36,"declaradas":36,"conBucle":0,"pulsado":true,"duracion":1.3,"ataque50":10,"ataque70":10},
    "conga": {"grave":55,"agudo":72,"muestras":21,"declaradas":21,"conBucle":0,"pulsado":true,"duracion":0.72,"ataque50":0,"ataque70":0},
    "coro": {"grave":36,"agudo":113,"muestras":42,"declaradas":42,"conBucle":0,"pulsado":false,"duracion":5.55,"ataque50":210,"ataque70":600},
    "dantranh": {"grave":47,"agudo":108,"muestras":16,"declaradas":16,"conBucle":0,"pulsado":true,"duracion":3,"ataque50":20,"ataque70":20},
    "darbuka": {"grave":36,"agudo":48,"muestras":5,"declaradas":5,"conBucle":0,"pulsado":true,"duracion":1,"ataque50":0,"ataque70":0},
    "dizi": {"grave":67,"agudo":93,"muestras":25,"declaradas":25,"conBucle":0,"pulsado":false,"duracion":4.5,"ataque50":30,"ataque70":80},
    "djembe": {"grave":55,"agudo":68,"muestras":12,"declaradas":12,"conBucle":0,"pulsado":true,"duracion":0.19,"ataque50":30,"ataque70":30},
    "double-bass": {"grave":28,"agudo":67,"muestras":106,"declaradas":106,"conBucle":95,"pulsado":false,"duracion":1.78,"ataque50":20,"ataque70":260},
    "drums-808": {"grave":36,"agudo":70,"muestras":14,"declaradas":14,"conBucle":0,"pulsado":false,"duracion":0.53,"ataque50":0,"ataque70":0},
    "drums-acoustic": {"grave":36,"agudo":48,"muestras":5,"declaradas":5,"conBucle":0,"pulsado":false,"duracion":0.5,"ataque50":0,"ataque70":0},
    "epiano-cp80": {"grave":27,"agudo":108,"muestras":81,"declaradas":81,"conBucle":0,"pulsado":true,"duracion":5.27,"ataque50":0,"ataque70":0},
    "epiano-pianet": {"grave":29,"agudo":88,"muestras":33,"declaradas":33,"conBucle":0,"pulsado":true,"duracion":14.35,"ataque50":0,"ataque70":0},
    "erhu": {"grave":62,"agudo":81,"muestras":38,"declaradas":38,"conBucle":35,"pulsado":false,"duracion":2.71,"ataque50":70,"ataque70":300},
    "finger-cymbals": {"grave":42,"agudo":96,"muestras":1,"declaradas":1,"conBucle":0,"pulsado":true,"duracion":1.2,"ataque50":30,"ataque70":30},
    "flute": {"grave":72,"agudo":108,"muestras":13,"declaradas":13,"conBucle":12,"pulsado":false,"duracion":2.5,"ataque50":40,"ataque70":150},
    "fm-piano": {"grave":48,"agudo":78,"muestras":9,"declaradas":9,"conBucle":0,"pulsado":true,"duracion":5.89,"ataque50":10,"ataque70":10},
    "folk-harp": {"grave":48,"agudo":100,"muestras":23,"declaradas":23,"conBucle":0,"pulsado":true,"duracion":5.84,"ataque50":0,"ataque70":10},
    "framedrum": {"grave":36,"agudo":43,"muestras":4,"declaradas":4,"conBucle":0,"pulsado":true,"duracion":1.5,"ataque50":0,"ataque70":0},
    "french-horn": {"grave":34,"agudo":77,"muestras":95,"declaradas":95,"conBucle":95,"pulsado":false,"duracion":1.48,"ataque50":50,"ataque70":70},
    "french-horn-swell": {"grave":34,"agudo":77,"muestras":95,"declaradas":95,"conBucle":95,"pulsado":false,"duracion":1.48,"ataque50":280,"ataque70":440},
    "gangsa": {"grave":63,"agudo":98,"muestras":14,"declaradas":14,"conBucle":0,"pulsado":true,"duracion":7,"ataque50":0,"ataque70":0},
    "gayageum": {"grave":36,"agudo":76,"muestras":23,"declaradas":23,"conBucle":0,"pulsado":true,"duracion":4,"ataque50":0,"ataque70":0},
    "glass": {"grave":69,"agudo":93,"muestras":20,"declaradas":20,"conBucle":0,"pulsado":true,"duracion":1.81,"ataque50":0,"ataque70":0},
    "guitar-acoustic-steel": {"grave":37,"agudo":84,"muestras":60,"declaradas":60,"conBucle":0,"pulsado":true,"duracion":5.63,"ataque50":0,"ataque70":0},
    "guitar-classical": {"grave":31,"agudo":96,"muestras":48,"declaradas":48,"conBucle":0,"pulsado":true,"duracion":2.42,"ataque50":20,"ataque70":20},
    "guitar-electric": {"grave":37,"agudo":78,"muestras":420,"declaradas":420,"conBucle":0,"pulsado":true,"duracion":0.18,"ataque50":0,"ataque70":0},
    "guitar-electric-clean": {"grave":40,"agudo":76,"muestras":338,"declaradas":338,"conBucle":0,"pulsado":true,"duracion":4.82,"ataque50":20,"ataque70":20},
    "guitar-electric-jazz": {"grave":37,"agudo":84,"muestras":31,"declaradas":31,"conBucle":0,"pulsado":true,"duracion":5.63,"ataque50":10,"ataque70":10},
    "guitar-flamenca": {"grave":31,"agudo":96,"muestras":48,"declaradas":48,"conBucle":0,"pulsado":true,"duracion":2.42,"ataque50":20,"ataque70":20},
    "guitar-spanish": {"grave":31,"agudo":96,"muestras":48,"declaradas":48,"conBucle":0,"pulsado":true,"duracion":2.42,"ataque50":20,"ataque70":20},
    "hang": {"grave":57,"agudo":74,"muestras":48,"declaradas":48,"conBucle":0,"pulsado":true,"duracion":2.68,"ataque50":0,"ataque70":0},
    "harmonium": {"grave":36,"agudo":78,"muestras":39,"declaradas":39,"conBucle":39,"pulsado":false,"duracion":10.29,"ataque50":140,"ataque70":480},
    "harp": {"grave":28,"agudo":105,"muestras":31,"declaradas":31,"conBucle":0,"pulsado":true,"duracion":3.8,"ataque50":10,"ataque70":10},
    "jaw-harp": {"grave":36,"agudo":83,"muestras":48,"declaradas":48,"conBucle":0,"pulsado":true,"duracion":0.72,"ataque50":0,"ataque70":0},
    "juno-stab": {"grave":48,"agudo":85,"muestras":57,"declaradas":57,"conBucle":0,"pulsado":true,"duracion":1,"ataque50":0,"ataque70":0},
    "kalimba": {"grave":53,"agudo":77,"muestras":11,"declaradas":11,"conBucle":0,"pulsado":true,"duracion":2.55,"ataque50":10,"ataque70":10},
    "marimba": {"grave":41,"agudo":108,"muestras":24,"declaradas":24,"conBucle":0,"pulsado":true,"duracion":2.48,"ataque50":0,"ataque70":10},
    "metal-perc": {"grave":24,"agudo":115,"muestras":29,"declaradas":29,"conBucle":0,"pulsado":true,"duracion":0.51,"ataque50":0,"ataque70":0},
    "musicbox": {"grave":44,"agudo":96,"muestras":26,"declaradas":26,"conBucle":0,"pulsado":true,"duracion":3,"ataque50":50,"ataque70":50},
    "ney": {"grave":54,"agudo":127,"muestras":15,"declaradas":15,"conBucle":12,"pulsado":false,"duracion":0.53,"ataque50":40,"ataque70":70},
    "ocarina": {"grave":66,"agudo":92,"muestras":12,"declaradas":12,"conBucle":12,"pulsado":false,"duracion":1.32,"ataque50":10,"ataque70":10},
    "organ": {"grave":24,"agudo":127,"muestras":32,"declaradas":32,"conBucle":32,"pulsado":false,"duracion":4.46,"ataque50":10,"ataque70":30},
    "oud": {"grave":43,"agudo":68,"muestras":17,"declaradas":17,"conBucle":0,"pulsado":true,"duracion":2,"ataque50":20,"ataque70":20},
    "pandeireta": {"grave":36,"agudo":48,"muestras":2,"declaradas":2,"conBucle":0,"pulsado":true,"duracion":1.9,"ataque50":20,"ataque70":30},
    "panflute": {"grave":54,"agudo":127,"muestras":15,"declaradas":15,"conBucle":12,"pulsado":false,"duracion":0.53,"ataque50":40,"ataque70":70},
    "percusion-asia": {"grave":36,"agudo":71,"muestras":36,"declaradas":36,"conBucle":0,"pulsado":true,"duracion":0.8,"ataque50":0,"ataque70":10},
    "piano-acoustic": {"grave":21,"agudo":107,"muestras":130,"declaradas":130,"conBucle":0,"pulsado":true,"duracion":6.74,"ataque50":0,"ataque70":10},
    "pipe-organ": {"grave":36,"agudo":96,"muestras":42,"declaradas":42,"conBucle":41,"pulsado":false,"duracion":8,"ataque50":130,"ataque70":230},
    "psaltery": {"grave":70,"agudo":92,"muestras":11,"declaradas":11,"conBucle":0,"pulsado":true,"duracion":4.34,"ataque50":0,"ataque70":0},
    "qanun": {"grave":70,"agudo":108,"muestras":11,"declaradas":11,"conBucle":0,"pulsado":true,"duracion":3,"ataque50":0,"ataque70":0},
    "raspado-de-cuerda": {"grave":36,"agudo":51,"muestras":16,"declaradas":16,"conBucle":0,"pulsado":true,"duracion":0.27,"ataque50":140,"ataque70":170},
    "renaissance-organ": {"grave":36,"agudo":90,"muestras":27,"declaradas":27,"conBucle":27,"pulsado":false,"duracion":7.66,"ataque50":30,"ataque70":30},
    "rhodes": {"grave":33,"agudo":96,"muestras":48,"declaradas":48,"conBucle":45,"pulsado":true,"duracion":2.2,"ataque50":0,"ataque70":0},
    "ruidos-de-guitarra": {"grave":36,"agudo":56,"muestras":21,"declaradas":21,"conBucle":0,"pulsado":true,"duracion":0.17,"ataque50":10,"ataque70":10},
    "saron-pelog": {"grave":62,"agudo":84,"muestras":14,"declaradas":14,"conBucle":0,"pulsado":true,"duracion":6,"ataque50":0,"ataque70":0},
    "sax": {"grave":49,"agudo":80,"muestras":128,"declaradas":128,"conBucle":128,"pulsado":false,"duracion":2.6,"ataque50":20,"ataque70":40},
    "sax-stac": {"grave":44,"agudo":88,"muestras":40,"declaradas":40,"conBucle":0,"pulsado":false,"duracion":0.58,"ataque50":10,"ataque70":20},
    "sax-tenor": {"grave":44,"agudo":88,"muestras":46,"declaradas":46,"conBucle":46,"pulsado":false,"duracion":2.6,"ataque50":20,"ataque70":30},
    "saz": {"grave":43,"agudo":68,"muestras":17,"declaradas":17,"conBucle":0,"pulsado":true,"duracion":2,"ataque50":20,"ataque70":20},
    "sitar": {"grave":52,"agudo":96,"muestras":17,"declaradas":17,"conBucle":0,"pulsado":true,"duracion":2.8,"ataque50":10,"ataque70":10},
    "strings-ensemble": {"grave":36,"agudo":86,"muestras":52,"declaradas":52,"conBucle":52,"pulsado":false,"duracion":11.2,"ataque50":260,"ataque70":530},
    "taller": {"grave":36,"agudo":98,"muestras":63,"declaradas":63,"conBucle":0,"pulsado":true,"duracion":0.8,"ataque50":20,"ataque70":20},
    "tapa-de-madera": {"grave":24,"agudo":60,"muestras":2,"declaradas":2,"conBucle":0,"pulsado":true,"duracion":1.55,"ataque50":0,"ataque70":0},
    "timpani": {"grave":41,"agudo":68,"muestras":30,"declaradas":30,"conBucle":0,"pulsado":true,"duracion":8.36,"ataque50":0,"ataque70":10},
    "transverse-flute": {"grave":59,"agudo":97,"muestras":73,"declaradas":73,"conBucle":73,"pulsado":false,"duracion":2.02,"ataque50":60,"ataque70":70},
    "transverse-flute-recta": {"grave":59,"agudo":97,"muestras":73,"declaradas":73,"conBucle":0,"pulsado":false,"duracion":2.02,"ataque50":60,"ataque70":70},
    "trombone": {"grave":40,"agudo":72,"muestras":99,"declaradas":99,"conBucle":99,"pulsado":false,"duracion":2.02,"ataque50":90,"ataque70":210},
    "trumpet": {"grave":52,"agudo":87,"muestras":107,"declaradas":107,"conBucle":107,"pulsado":false,"duracion":3.72,"ataque50":40,"ataque70":160},
    "trumpet-stab-phil": {"grave":53,"agudo":84,"muestras":44,"declaradas":44,"conBucle":0,"pulsado":false,"duracion":1.19,"ataque50":30,"ataque70":40},
    "trumpet-stac": {"grave":53,"agudo":84,"muestras":19,"declaradas":19,"conBucle":0,"pulsado":false,"duracion":1.24,"ataque50":20,"ataque70":30},
    "tuba": {"grave":29,"agudo":55,"muestras":81,"declaradas":81,"conBucle":78,"pulsado":false,"duracion":0.99,"ataque50":60,"ataque70":70},
    "tubular-bells": {"grave":60,"agudo":79,"muestras":9,"declaradas":9,"conBucle":0,"pulsado":true,"duracion":9.67,"ataque50":0,"ataque70":0},
    "txalaparta": {"grave":36,"agudo":60,"muestras":24,"declaradas":24,"conBucle":0,"pulsado":true,"duracion":0.6,"ataque50":0,"ataque70":0},
    "txalaparta-hielo": {"grave":36,"agudo":60,"muestras":16,"declaradas":16,"conBucle":0,"pulsado":true,"duracion":0.5,"ataque50":0,"ataque70":0},
    "txalaparta-hierro": {"grave":36,"agudo":60,"muestras":16,"declaradas":16,"conBucle":0,"pulsado":true,"duracion":1.5,"ataque50":0,"ataque70":0},
    "txalaparta-piedra": {"grave":36,"agudo":60,"muestras":16,"declaradas":16,"conBucle":0,"pulsado":true,"duracion":0.8,"ataque50":0,"ataque70":0},
    "ukulele": {"grave":60,"agudo":84,"muestras":5,"declaradas":5,"conBucle":0,"pulsado":true,"duracion":3.99,"ataque50":10,"ataque70":10},
    "upright-bass": {"grave":27,"agudo":59,"muestras":28,"declaradas":28,"conBucle":0,"pulsado":true,"duracion":1.8,"ataque50":0,"ataque70":10},
    "vibraphone": {"grave":53,"agudo":92,"muestras":16,"declaradas":16,"conBucle":0,"pulsado":true,"duracion":3,"ataque50":10,"ataque70":10},
    "viola": {"grave":48,"agudo":93,"muestras":103,"declaradas":103,"conBucle":103,"pulsado":false,"duracion":2.78,"ataque50":0,"ataque70":190},
    "violin": {"grave":55,"agudo":100,"muestras":100,"declaradas":100,"conBucle":99,"pulsado":false,"duracion":5.03,"ataque50":200,"ataque70":410},
    "violin-pizz": {"grave":55,"agudo":101,"muestras":67,"declaradas":67,"conBucle":0,"pulsado":true,"duracion":4.95,"ataque50":40,"ataque70":40},
    "violin-sord": {"grave":55,"agudo":100,"muestras":106,"declaradas":106,"conBucle":106,"pulsado":false,"duracion":5.82,"ataque50":230,"ataque70":410},
    "violin-spic": {"grave":55,"agudo":100,"muestras":220,"declaradas":220,"conBucle":0,"pulsado":true,"duracion":0.9,"ataque50":0,"ataque70":0},
    "violin-trem": {"grave":55,"agudo":100,"muestras":95,"declaradas":95,"conBucle":94,"pulsado":false,"duracion":3.6,"ataque50":90,"ataque70":340},
    "violin-trill": {"grave":55,"agudo":100,"muestras":111,"declaradas":111,"conBucle":0,"pulsado":false,"duracion":2.6,"ataque50":80,"ataque70":300},
    "xylophone": {"grave":67,"agudo":108,"muestras":18,"declaradas":18,"conBucle":0,"pulsado":true,"duracion":1.62,"ataque50":10,"ataque70":10},
  };
  // </material-generado>

  function tesituraDe(banco) {
    const clave = String(banco || '').toLowerCase();
    for (const [patron, grave, aguda, nombre, papeles] of TESITURAS) {
      if (patron.test(clave)) return { grave, aguda, nombre, papeles: papeles.split(' ') };
    }
    return null;
  }

  function fichaDe(banco) {
    const clave = String(banco || '').toLowerCase();
    const tesitura = tesituraDe(clave);
    const material = MATERIAL[clave] || null;
    if (!tesitura && !material) return null;
    return { banco: clave, tesitura, material };
  }

  // ¿Un registro [grave, agudo] cae fuera de la zona característica? Fuera = menos de la mitad
  // del registro dentro de la tesitura, o —en los instrumentos de tesitura estrecha (menos de tres
  // octavas), donde el color cambia de verdad con la altura— el centro fuera del cuerpo de la
  // tesitura (a menos de 6 semitonos de sus bordes): el chelo con centro en Re4 suena a viola, la
  // travesera con centro en Fa#4 sigue siendo travesera en su grave cálido. En los
  // de tesitura ancha (marimba, violín) solo cuenta el primer criterio: su grave también es suyo.
  function fueraDeTesitura(banco, grave, agudo) {
    const tesitura = tesituraDe(banco);
    if (!tesitura || !Number.isFinite(grave) || !Number.isFinite(agudo)) return null;
    const dentro = Math.max(0, Math.min(agudo, tesitura.aguda) - Math.max(grave, tesitura.grave));
    const centro = (grave + agudo) / 2;
    const centroTesitura = (tesitura.grave + tesitura.aguda) / 2;
    const estrecha = tesitura.aguda - tesitura.grave < 36;
    const centroFueraDelCuerpo = centro < tesitura.grave + 6 || centro > tesitura.aguda - 6;
    const fuera = dentro < 0.5 * Math.max(1, agudo - grave) || (estrecha && centroFueraDelCuerpo);
    return fuera ? { tesitura, centro, centroTesitura } : null;
  }

  window.FichasDeInstrumento = { TESITURAS, MATERIAL, tesituraDe, fichaDe, fueraDeTesitura };
})();
