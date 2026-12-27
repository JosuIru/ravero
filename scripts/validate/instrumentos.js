#!/usr/bin/env node
/**
 * GUARDIÁN DE INSTRUMENTOS — cada instrumento que PUEDE sonar en un género, contra su ficha.
 * ======================================================================================
 * El 09-11 salieron en celta, uno detrás de otro y siempre de oído: el chelo sonando a viola, el
 * whistle sintetizado, la gaita y el acordeón estirados y el violín que no llegaba a sonar en la
 * nota corta. Ninguno lo cazó un guardián porque los que había cruzan TABLAS (atril contra banco)
 * y ninguno sabía qué es un instrumento: dónde suena a sí mismo, cuánto tarda en hablar, cuánto
 * dura su muestra, qué papel puede hacer.
 *
 * Carga las tablas REALES en un sandbox (mapa género→pista→instrumento, sorteos de acompañamiento,
 * paletas, caras (solista y bancos por pista), atril por género, ventanaRegistroDeBanco, fichas de instrumento) y,
 * para cada (género, pista, banco) alcanzable, calcula el registro EFECTIVO con la misma regla que
 * aplicarPliegueRegistroLead (atril ∩ ventana del banco; si deja menos de 11 semitonos, manda el
 * banco) y comprueba:
 *
 *   SIN-MUESTRAS          banco real sin ninguna muestra en disco (suena un preset o nada)
 *   SIN-RED               banco real sin ventana de registro: nadie lo pliega, el sampler estira
 *   FUERA-DE-MUESTRAS     el registro efectivo pasa más de 2 semitonos del material
 *   ATRIL-DESPLAZADO      el banco no alcanza el atril: la franja más cercana comparte < 6 st con él
 *   FUERA-DE-TESITURA     suena donde el instrumento no suena a sí mismo (el chelo a viola)
 *   PAPEL-AJENO           el instrumento no hace ese papel (una gaita de colchón, un contrabajo solista)
 *   SOSTENIDA-SIN-MATERIAL pista de notas largas con muestras de menos de 4 s y sin bucle
 *   ATAQUE-LENTO          articulación que se conmuta por sección a un banco que tarda >400 ms en hablar
 *   VENTANA-DEL-MOTOR     la ventana de ventanaRegistroDeBanco está centrada fuera de la tesitura
 *   PLIEGUES-A-MANO       literales `while (x < N) x += 12` en src: registros decididos a mano
 *
 * DECISIONES ACEPTADAS (2026-11-03): un hallazgo que es INTENCIONADO y musicalmente correcto —el chelo solista que
 * canta en su cuerda La, el cristal que solo existe arriba— se declara en ACEPTADOS con su porqué, por tipo y voz
 * (`TIPO género.pista banco`), no con el texto entero: si cambia su registro sigue aceptado, pero un tipo distinto en
 * la misma voz vuelve a fallar. Una aceptación que ya no caza nada también falla: se borra, no se acumula.
 *
 * Con BASELINE (la deuda es de decisiones musicales, se arregla oyendo) y CONTROL NEGATIVO: el
 * guardián se pasa por casos rotos a propósito y falla si no los caza — un verde de una vara que
 * no muerde no significa nada.
 *
 * Uso: node scripts/validate/instrumentos.js [--detalle] [--update-baseline]   (npm run check:instrumentos)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (relativa) => fs.readFileSync(path.join(RAIZ, relativa), 'utf8');
const RUTA_BASELINE = path.join(RAIZ, 'scripts/audit/instrumentos-baseline.json');
const DETALLE = process.argv.includes('--detalle');
const ACTUALIZAR = process.argv.includes('--update-baseline');

const MARGEN_MUESTRAS = 2;
const CRUCE_MINIMO = 11;             // la misma regla que aplicarPliegueRegistroLead
const ATAQUE_LENTO_MS = 400;
const MUESTRA_CORTA_S = 4;
const PISTAS_SOSTENIDAS = /^(pad|synth_pad|organ|drone)$/;
// Dónde cae el `lead:` de una cara; lo que la cara pide para otra pista va en sus `bancos`.
const PISTAS_DEL_SOLISTA_DE_CARA = /^(lead|guitar_lead)$/;
const PISTAS_DE_PERCUSION = /kick|snare|hihat|clap|tom|perc|drum|cymbal|ride|crash/;
// Cada entrada: [`TIPO género.pista banco`, porqué]. Decididas el 2026-11-03 (docs/desarrollo/nube-check-instrumentos.md);
// todas PENDIENTES DE OÍR: si el oído protesta, se borra la entrada y se arregla la tabla que la decide.
const ACEPTADOS = [
  // El arpa no sostiene: cada cuerda se apaga sola en 3-4 s, y la muestra de 3,8 s es la nota entera. En el colchón de celta
  // (11-04, arpa de concierto en vez de la folk-harp con muestras fabricadas) el acorde se despliega y vuelve a pulsarse.
  ['SOSTENIDA-SIN-MATERIAL celtic.pad harp', 'arpa pulsada: la nota se apaga sola en ~4 s, como la de verdad'],
  // El chelo solista canta en su cuerda La: el motor le da a propósito D2-La4 (ventanaRegistroDeBanco) y, bajo el atril
  // del violín, toma su franja alta (58-69). Ese es el registro cantábile del chelo solista, no el de la viola.
  ['ATRIL-DESPLAZADO classical.lead cello', 'chelo solista en su cuerda La (58-69): el cantábile del instrumento'],
  ['FUERA-DE-TESITURA classical.lead cello', 'chelo solista en su cuerda La (58-69): el cantábile del instrumento'],
  ['ATRIL-DESPLAZADO orchestral.lead cello', 'chelo solista del adagio en su cuerda La (58-69)'],
  ['FUERA-DE-TESITURA orchestral.lead cello', 'chelo solista del adagio en su cuerda La (58-69)'],
  ['FUERA-DE-TESITURA fusion.lead cello', 'chelo solista en su cuerda La (58-69)'],
  // La cuerda grave del dub: el atril de asiandub.strings se subió a propósito el 10-26 (BARRO-GRAVE: la cuerda en el
  // sótano con el pad y el sub). El chelo queda en 55-69, su registro tenor; roza la regla por un semitono.
  ['FUERA-DE-TESITURA asiandub.strings cello', 'chelo tenor (55-69) sobre el dub: el atril subió a propósito el 10-26'],
  // La viola de nueve caras celtas hace la cuerda grave desde su cuerda Do (48): oscura y con nariz, distinta del chelo
  // y del contrabajo de las otras caras. No baja más porque no existe más abajo; roza la regla por medio semitono.
  ['FUERA-DE-TESITURA celtic.strings viola', 'viola en su cuerda Do (48-59): la cuerda grave con otro color que el chelo'],
  // La kalimba hace el acorde en su octava baja (60-71), que es donde suena con cuerpo; roza por medio semitono.
  ['FUERA-DE-TESITURA raggamuffin.keys kalimba', 'kalimba de acorde en su octava baja, donde tiene cuerpo'],
  ['FUERA-DE-TESITURA world.chords kalimba', 'kalimba de acorde en su octava baja, donde tiene cuerpo'],
  // El cristal muestreado solo existe de 69 arriba: es la textura que brilla ENCIMA, no un instrumento del medio.
  ['ATRIL-DESPLAZADO ambient.keys glass', 'el cristal solo existe arriba: el brillo de cósmico va encima'],
  ['ATRIL-DESPLAZADO chillout.lead glass', 'el cristal solo existe arriba: solista que brilla encima de keys'],
  ['ATRIL-DESPLAZADO newage.chords glass', 'el cristal solo existe arriba: acorde de cristal encima del pad'],
  // El fuelle por debajo de 55 suena estirado (ventana de 09-11): el acordeón de colchón vive una quinta sobre el pad.
  ['ATRIL-DESPLAZADO balkanbeats.pad accordion', 'acordeón de acordes en su cuerpo (55-66); más abajo se estira'],
  ['ATRIL-DESPLAZADO world.pad accordion-real', 'acordeón de acordes en su cuerpo (55-66); más abajo se estira'],
  // Las cuerdas de soul, disco y del sample de boom-bap son de VIOLINES: el colchón de cuerdas de Filadelfia vive arriba.
  ['ATRIL-DESPLAZADO funk.pad strings-ensemble', 'cuerdas de soul y disco: el colchón de violines vive arriba'],
  ['ATRIL-DESPLAZADO hiphop.pad strings-ensemble', 'el sample de cuerdas del boom-bap: violines, arriba'],
  // Las dos caras de Björk son una sección de cuerda entera (`seccionDeUnTimbre`): pad y acordes son la misma sección.
  ['ATRIL-DESPLAZADO fusion.chords strings-ensemble', 'sección de cuerda de un timbre (seccionDeUnTimbre)'],
  ['ATRIL-DESPLAZADO fusion.pad strings-ensemble', 'sección de cuerda de un timbre (seccionDeUnTimbre)'],
  // El vibráfono de jazz-funk ya no sostiene (colchon offbeat8): golpes de acorde en su cuerpo (57-68).
  ['ATRIL-DESPLAZADO funk.pad vibraphone', 'vibráfono a golpes al contratiempo en su cuerpo (57-68)'],
  // Arpa celta con violín con sordina flotando encima: el aire lento no tiene cuerda grave.
  ['ATRIL-DESPLAZADO celtic.strings violin-sord', 'el aire lento: la sordina flota sobre el arpa, sin cuerda grave'],
  // El atril del solista de cinematic es el de la melodía grave de trompa (42-62): la celesta del asombro y la trompeta
  // de la batalla cantan en su registro propio, sobre él.
  ['ATRIL-DESPLAZADO cinematic.lead celesta', 'celesta de asombro en su octava media, sobre el atril de trompa'],
  ['ATRIL-DESPLAZADO cinematic.lead trumpet', 'trompeta de batalla en su registro medio (58-69)'],
  ['ATRIL-DESPLAZADO orchestral.brass trumpet-stac', 'trompetas en staccato del scherzo, sobre los metales graves'],
  ['ATRIL-DESPLAZADO deephouse.lead kalimba', 'kalimba del organic house en su cuerpo (62-73); no tiene más arriba'],
  ['ATRIL-DESPLAZADO reggaeton.lead guitar-spanish', 'melodía de guitarra española del pop latino (61-72)'],
  // En salsa dura el trombón ES el solista; su agudo cantable (56-67) es el registro de los solos.
  ['ATRIL-DESPLAZADO salsa.guitar_lead trombone', 'el trombón solista de la salsa dura en su agudo cantable'],
  ['PAPEL-AJENO ambient.keys hang', 'el handpan hace el acorde a golpes sobre su escala fija'],
  // orbita-glass es FM de síntesis con sostenido (0,38): tras el destello queda un tono que flota. Sí sostiene.
  ['PAPEL-AJENO ambient.pad orbita-glass', 'cristal sintético que sostiene (sustain 0,38): un colchón que brilla'],
  ['PAPEL-AJENO palimpsesto.pad orbita-glass', 'cristal sintético que sostiene (sustain 0,38): un colchón que brilla'],
  ['PAPEL-AJENO balkanbeats.pad trombone', 'la sección de metales de banda balcánica sosteniendo el acorde'],
  ['PAPEL-AJENO medieval.keys oud', 'el laúd medieval rasguea: el oud hace el acorde de la danza'],
];
const PAPEL_DE_PISTA = [
  [/^(pad|synth_pad|organ|drone)$/, 'colchón'], [/^(bass|bass_synth|sub|reese)$/, 'bajo'],
  [/^(lead|melody|instrument|guitar_lead|flute|ney|winds|fiddle)$/, 'solista'],
  [/^(chords|keys|guitar_rhythm|synth_stab)$/, 'acorde'], [/^arp$/, 'arpegio'],
];

function cargarMotor() {
  const sandbox = {
    console: { log() {}, warn() {}, error() {} }, DEBUG_LOGGING: false, state: {},
    document: { getElementById: () => null, addEventListener() {}, querySelector: () => null },
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const relativa of ['src/config/instruments-real.js', 'src/instruments/sampler-banks.js', 'src/config/instrument-sampler-banks.js',
    'src/autodj/composer-track-blueprints.js', 'src/autocomposer/genre-track-instrument-map.js', 'src/autocomposer/accomp-reroll.js',
    'src/core/normalizers.js', 'src/core/auto-composer-config.js', 'src/config/auto-composer-advanced.js',
    'src/autocomposer/hard-family-variants-data.js',
    'src/autocomposer/recetas-y-paletas-data.js', 'src/autocomposer/reroll-song-variation.js', 'src/config/fichas-de-instrumento.js', 'src/autodj/articulacion-por-seccion.js']) {
    vm.runInContext(leer(relativa), sandbox, { filename: relativa });
  }
  const fuenteClips = leer('src/autodj/registro-y-atril-data.js') + leer('src/autodj/refresh-managed-clip-midi.js');
  const marcaFin = '\n    return null;\n  }';
  const inicioVentana = fuenteClips.indexOf('  function ventanaRegistroDeBanco(');
  const finVentana = fuenteClips.indexOf(marcaFin, inicioVentana) + marcaFin.length;
  if (inicioVentana < 0) throw new Error('no encuentro ventanaRegistroDeBanco en refresh-managed-clip-midi.js');
  vm.runInContext(`${fuenteClips.slice(inicioVentana, finVentana)}\nwindow.__ventanaRegistroDeBanco = ventanaRegistroDeBanco;`, sandbox);
  const marcaFinFranja = '\n  }\n';
  const inicioFranja = fuenteClips.indexOf('  function franjaDelBancoJuntoAlAtril(');
  if (inicioFranja < 0) throw new Error('no encuentro franjaDelBancoJuntoAlAtril en refresh-managed-clip-midi.js');
  const finFranja = fuenteClips.indexOf(marcaFinFranja, inicioFranja) + marcaFinFranja.length;
  vm.runInContext(`${fuenteClips.slice(inicioFranja, finFranja)}\nwindow.__franjaDelBancoJuntoAlAtril = franjaDelBancoJuntoAlAtril;`, sandbox);
  const atril = {};
  const inicioAtril = fuenteClips.indexOf('const REGISTRO_POR_GENERO_Y_ATRIL = {');
  const bloqueAtril = fuenteClips.slice(inicioAtril, fuenteClips.indexOf('\n  };', inicioAtril));
  for (const fila of bloqueAtril.matchAll(/^\s{4}([a-z0-9_]+):\s*\{([^}]*)\}/gm)) {
    const voces = {};
    for (const voz of fila[2].matchAll(/([a-z0-9_]+):\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]/g)) voces[voz[1]] = [Number(voz[2]), Number(voz[3])];
    atril[fila[1]] = voces;
  }
  // Las caras se leen del objeto real, no del texto: las regex de antes apuntaban al archivo del que
  // RECIPE_FAMILIES salió el 09-21, no encontraban nada y el guardián llevaba desde entonces sin mirar una cara.
  const { GENRE_RECIPE_FAMILY: familiaDeGenero, RECIPE_FAMILIES: carasDeFamilia } = sandbox.RecetasYPaletas;
  return { motor: sandbox, atril, familiaDeGenero, carasDeFamilia };
}

// La misma regla que aplicarPliegueRegistroLead: el cruce atril ∩ banco si llega a CRUCE_MINIMO; si no, la
// franja del banco pegada al lado del cruce (la función del motor, cargada en el sandbox). La voz se da por
// DESPLAZADA cuando esa franja comparte con su atril menos de media octava: sigue fuera de su sitio y pisa a otras voces.
function registroEfectivo(atrilDeVoz, ventanaBanco, motor) {
  if (!atrilDeVoz) return { registro: ventanaBanco, descartado: false };
  if (!ventanaBanco) return { registro: atrilDeVoz, descartado: false };
  const cruce = [Math.max(ventanaBanco[0], atrilDeVoz[0]), Math.min(ventanaBanco[1], atrilDeVoz[1])];
  if (cruce[1] - cruce[0] >= CRUCE_MINIMO) return { registro: cruce, descartado: false };
  const franja = motor.__franjaDelBancoJuntoAlAtril(ventanaBanco, atrilDeVoz, cruce);
  const compartido = Math.max(0, Math.min(franja[1], atrilDeVoz[1]) - Math.max(franja[0], atrilDeVoz[0]));
  return { registro: franja, descartado: compartido < 6 };
}

// Comprueba UNA voz. Devuelve la lista de hallazgos como textos estables (para el baseline).
function comprobarVoz({ genero, pista, banco, colchon }, contexto) {
  const { motor, atril } = contexto;
  const fichas = motor.FichasDeInstrumento;
  const hallazgos = [];
  const clave = `${genero}.${pista} ${banco}`;
  const reales = motor.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const esReal = Boolean(reales[banco]);
  const material = (fichas.MATERIAL || {})[banco] || null;
  const tesitura = fichas.tesituraDe(banco);
  if (esReal && material && material.muestras === 0) hallazgos.push(`SIN-MUESTRAS ${clave}`);
  if (PISTAS_DE_PERCUSION.test(pista)) return hallazgos;
  // La ventana la pide el motor por NOMBRE de banco, sea de muestras o no (2026-11-03): el `cuerda-oud` de asiandub es
  // cuerda física y /oud/ lo pliega a 40-74, pero la vara solo miraba los bancos reales y daba su atril entero (60-79).
  const ventanaBanco = motor.__ventanaRegistroDeBanco(banco) || null;
  if (esReal && !ventanaBanco) hallazgos.push(`SIN-RED ${clave}`);
  const atrilDeVoz = (atril[genero] || {})[pista] || null;
  const { registro, descartado } = registroEfectivo(atrilDeVoz, ventanaBanco, motor);
  if (descartado) hallazgos.push(`ATRIL-DESPLAZADO ${clave} atril ${atrilDeVoz.join('-')} ventana ${ventanaBanco.join('-')} → ${registro.join('-')}`);
  if (registro && material && Number.isFinite(material.grave)
      && (material.grave - registro[0] > MARGEN_MUESTRAS || registro[1] - material.agudo > MARGEN_MUESTRAS)) {
    hallazgos.push(`FUERA-DE-MUESTRAS ${clave} registro ${registro.join('-')} muestras ${material.grave}-${material.agudo}`);
  }
  const anchaDeFamilia = tesitura && /campana|teclado|arpa|órgano|cuerdas/.test(tesitura.nombre);
  if (registro && tesitura && !anchaDeFamilia && fichas.fueraDeTesitura(banco, registro[0], registro[1])) {
    hallazgos.push(`FUERA-DE-TESITURA ${clave} registro ${registro.join('-')} ${tesitura.nombre} ${tesitura.grave}-${tesitura.aguda}`);
  }
  // EL COLCHÓN RITMIZADO NO ES UN COLCHÓN (2026-11-03): una cara que declara `colchon` (chop, stab, offbeat8, gate16:
  // colchon-por-excepcion.js) convierte su pad en golpes de acorde —el chop de la mandolina de bluegrass, la marimba
  // en tresillo del dembow—. Ese pad hace de ACORDE y no sostiene, así que ni la gaita de colchón ni la muestra corta
  // se le aplican. Sin `colchon`, o con el tenido de siempre, el pad sigue siendo colchón.
  const ritmizado = /^pad$/.test(pista) && typeof colchon === 'string' && !/^(tenido|swell)$/.test(colchon);
  const papel = ritmizado ? 'acorde' : (PAPEL_DE_PISTA.find(([patron]) => patron.test(pista)) || [])[1];
  if (papel && tesitura && !tesitura.papeles.includes(papel)) hallazgos.push(`PAPEL-AJENO ${clave} ${tesitura.nombre} de ${papel}`);
  if (!ritmizado && PISTAS_SOSTENIDAS.test(pista) && material && material.muestras > 0
      && material.conBucle === 0 && Number(material.duracion) < MUESTRA_CORTA_S) {
    // Pulsado o no, lo que corta la nota es que la muestra se acabe sin bucle: un piano de 7 s
    // sostiene un colchón de compás; un rhodes de 2,2 s o un acordeón de 1,7 s, no.
    hallazgos.push(`SOSTENIDA-SIN-MATERIAL ${clave} muestra de ${material.duracion} s sin bucle${material.pulsado ? ' (pulsado)' : ''}`);
  }
  return hallazgos;
}

function vocesAlcanzables(contexto) {
  const { motor, atril, familiaDeGenero, carasDeFamilia } = contexto;
  const voces = [];
  const generos = [...(motor.AUTO_COMPOSER_ALL_GENRES || [])].filter((g) => g !== 'auto');
  for (const genero of generos) {
    let pistas = [];
    try { pistas = (motor.getAutoDjComposerTrackBlueprints(genero) || []).map((t) => t.id); } catch (error) { pistas = []; }
    pistas = [...new Set([...pistas, ...Object.keys(atril[genero] || {})])];
    for (const pista of pistas) {
      try {
        const banco = motor.getGenreTrackInstrument(genero, pista);
        if (banco && banco !== 'none') voces.push({ genero, pista, banco, via: 'mapa' });
      } catch (error) { /* pista sin mapa */ }
      for (const banco of ((motor.GENRE_ACCOMP_PALETTE || {})[genero] || {})[pista] || []) voces.push({ genero, pista, banco, via: 'sorteo' });
      if (pista === 'lead') {
        for (const banco of (motor.GENRE_LEAD_PALETTE || {})[genero] || []) voces.push({ genero, pista, banco, via: 'paleta' });
      }
      for (const cara of carasDeFamilia[familiaDeGenero[genero]] || []) {
        const banco = (cara.bancos || {})[pista] || (PISTAS_DEL_SOLISTA_DE_CARA.test(pista) ? cara.lead : null);
        if (typeof banco === 'string' && banco && banco !== 'none') voces.push({ genero, pista, banco, via: `cara ${cara.name}`, colchon: cara.colchon });
      }
    }
  }
  return voces;
}

function comprobacionesGlobales(contexto) {
  const { motor } = contexto;
  const fichas = motor.FichasDeInstrumento;
  const hallazgos = [];
  const plan = (motor.ArticulacionPorSeccion || {}).PLAN || {};
  for (const [genero, pistas] of Object.entries(plan)) {
    for (const [pista, porFase] of Object.entries(pistas)) {
      for (const [fase, banco] of Object.entries(porFase)) {
        const material = banco ? (fichas.MATERIAL || {})[banco] : null;
        if (material && Number(material.ataque50) > ATAQUE_LENTO_MS) {
          hallazgos.push(`ATAQUE-LENTO ${genero}.${pista}@${fase} ${banco} ${material.ataque50} ms hasta media potencia`);
        }
      }
    }
  }
  for (const banco of Object.keys(motor.INSTRUMENT_REAL_SAMPLER_BANKS || {})) {
    const ventana = motor.__ventanaRegistroDeBanco(banco);
    const tesitura = fichas.tesituraDe(banco);
    if (!ventana || !tesitura || /campana|teclado|arpa|órgano|cuerdas/.test(tesitura.nombre)) continue;
    if (Math.abs((ventana[0] + ventana[1]) / 2 - (tesitura.grave + tesitura.aguda) / 2) > 9) {
      hallazgos.push(`VENTANA-DEL-MOTOR ${banco} ventana ${ventana.join('-')} ${tesitura.nombre} ${tesitura.grave}-${tesitura.aguda}`);
    }
  }
  return hallazgos;
}

function contarPlieguesAMano() {
  const patron = /while \([A-Za-z_.$]+ ?< ?\d{2}\) ?[A-Za-z_.$]+ ?\+= ?12/g;
  let total = 0;
  const recorrer = (directorio) => {
    for (const entrada of fs.readdirSync(path.join(RAIZ, directorio), { withFileTypes: true })) {
      const relativa = path.posix.join(directorio, entrada.name);
      if (entrada.isDirectory()) recorrer(relativa);
      else if (entrada.name.endsWith('.js')) total += (leer(relativa).match(patron) || []).length;
    }
  };
  recorrer('src');
  return total;
}

// CONTROL NEGATIVO: casos rotos a propósito con bancos FICTICIOS (nombre, ventana y material fijados aquí),
// para que arreglar las tablas reales no deje sin control al guardián — el primer control usaba la
// ocarina de verdad y, al darle red, la vara parecía no morder cuando lo que había pasado era el arreglo.
function controlNegativo(contexto) {
  const { motor } = contexto;
  const fichas = motor.FichasDeInstrumento;
  const ventanaReal = motor.__ventanaRegistroDeBanco;
  const VENTANAS_DE_CONTROL = {
    '__control-cello': [48, 79], '__control-ocarina': null, '__control-accordion': [55, 76],
    '__control-bagpipe': [67, 79], '__control-ney': [71, 88],
  };
  const MATERIAL_DE_CONTROL = { muestras: 12, conBucle: 0, pulsado: false, duracion: 1.7, ataque50: 60, ataque70: 120 };
  const casos = [
    { voz: { pista: 'strings', banco: '__control-cello' }, atril: [55, 79], espera: 'FUERA-DE-TESITURA' },   // el chelo de celta del 09-11
    { voz: { pista: 'lead', banco: '__control-ocarina' }, atril: [55, 72], espera: 'SIN-RED' },
    { voz: { pista: 'pad', banco: '__control-accordion' }, atril: [48, 67], espera: 'SOSTENIDA-SIN-MATERIAL' },
    { voz: { pista: 'pad', banco: '__control-bagpipe' }, atril: [60, 76], espera: 'PAPEL-AJENO' },
    { voz: { pista: 'lead', banco: '__control-ney' }, atril: [50, 70], espera: 'ATRIL-DESPLAZADO' },
  ];
  motor.__ventanaRegistroDeBanco = (banco) => (Object.prototype.hasOwnProperty.call(VENTANAS_DE_CONTROL, banco)
    ? VENTANAS_DE_CONTROL[banco] : ventanaReal(banco));
  const fallidos = [];
  for (const caso of casos) {
    motor.INSTRUMENT_REAL_SAMPLER_BANKS[caso.voz.banco] = { manifestUrl: '(control)' };
    fichas.MATERIAL[caso.voz.banco] = { ...MATERIAL_DE_CONTROL, grave: 30, agudo: 100 };
    contexto.atril.__control = { [caso.voz.pista]: caso.atril };
    const encontrados = comprobarVoz({ genero: '__control', ...caso.voz, via: 'control' }, contexto);
    if (!encontrados.some((texto) => texto.startsWith(caso.espera))) fallidos.push(`${caso.espera} con ${caso.voz.banco} en ${caso.voz.pista}`);
    delete motor.INSTRUMENT_REAL_SAMPLER_BANKS[caso.voz.banco];
    delete fichas.MATERIAL[caso.voz.banco];
  }
  // VÍA CARA: una cara rota metida en una familia real tiene que llegar hasta comprobarVoz por los dos caminos
  // (`lead` y `bancos`). Si la lectura de las tablas vuelve a quedarse vacía, esto es lo que se pone rojo.
  const GENERO_DE_CONTROL = 'celtic';
  const familiaDeControl = contexto.familiaDeGenero[GENERO_DE_CONTROL];
  const carasDeControl = contexto.carasDeFamilia[familiaDeControl] || [];
  const caraRota = { name: '__control-cara', lead: '__control-ney', bancos: { pad: '__control-bagpipe' } };
  const contextoDeCara = { ...contexto, carasDeFamilia: { ...contexto.carasDeFamilia, [familiaDeControl]: [...carasDeControl, caraRota] } };
  contextoDeCara.atril = { ...contexto.atril, [GENERO_DE_CONTROL]: { ...contexto.atril[GENERO_DE_CONTROL], lead: [50, 70], pad: [60, 76] } };
  for (const banco of ['__control-ney', '__control-bagpipe']) {
    motor.INSTRUMENT_REAL_SAMPLER_BANKS[banco] = { manifestUrl: '(control)' };
    fichas.MATERIAL[banco] = { ...MATERIAL_DE_CONTROL, grave: 30, agudo: 100 };
  }
  const vocesDeCara = vocesAlcanzables(contextoDeCara).filter((voz) => voz.via === 'cara __control-cara');
  const textosDeCara = vocesDeCara.flatMap((voz) => comprobarVoz(voz, contextoDeCara));
  for (const [pista, espera] of [['lead', 'ATRIL-DESPLAZADO'], ['pad', 'PAPEL-AJENO']]) {
    if (!textosDeCara.some((texto) => texto.startsWith(`${espera} ${GENERO_DE_CONTROL}.${pista}`))) fallidos.push(`${espera} por vía cara en ${pista}`);
  }
  for (const banco of ['__control-ney', '__control-bagpipe']) {
    delete motor.INSTRUMENT_REAL_SAMPLER_BANKS[banco];
    delete fichas.MATERIAL[banco];
  }
  delete contexto.atril.__control;
  motor.__ventanaRegistroDeBanco = ventanaReal;
  return fallidos;
}

const contexto = cargarMotor();
if (!contexto.motor.FichasDeInstrumento || !Object.keys(contexto.motor.FichasDeInstrumento.MATERIAL || {}).length) {
  console.error('✗ FichasDeInstrumento sin MATERIAL: node scripts/build/medir-material-instrumentos.js');
  process.exit(1);
}
const hallazgos = new Set();
const viasDeHallazgo = new Map();   // texto → de dónde sale; fuera del texto para que el baseline siga estable
for (const voz of vocesAlcanzables(contexto)) {
  for (const texto of comprobarVoz(voz, contexto)) {
    hallazgos.add(texto);
    if (!viasDeHallazgo.has(texto)) viasDeHallazgo.set(texto, new Set());
    viasDeHallazgo.get(texto).add(voz.via);
  }
}
for (const texto of comprobacionesGlobales(contexto)) hallazgos.add(texto);
const aceptacionDe = (texto) => ACEPTADOS.find(([voz]) => texto === voz || texto.startsWith(`${voz} `));
const aceptadosVistos = [...hallazgos].filter(aceptacionDe).sort();
const rancias = ACEPTADOS.filter(([voz]) => ![...hallazgos].some((texto) => texto === voz || texto.startsWith(`${voz} `)));
const lista = [...hallazgos].filter((texto) => !aceptacionDe(texto)).sort();
const pliegues = contarPlieguesAMano();

const fallosControl = controlNegativo(contexto);
// Una aceptación tapa SU tipo en SU voz, nada más: otro tipo en la misma voz, o la misma voz con otro banco, sigue fallando.
if (!aceptacionDe('FUERA-DE-TESITURA classical.lead cello registro 58-69')) fallosControl.push('la aceptación del chelo solista no caza');
if (aceptacionDe('PAPEL-AJENO classical.lead cello chelo de solista')) fallosControl.push('una aceptación tapa otro tipo');
if (aceptacionDe('FUERA-DE-TESITURA classical.lead cello-spic registro 58-69')) fallosControl.push('una aceptación tapa otro banco');
if (fallosControl.length) {
  console.error(`✗ control negativo: la vara no muerde en ${fallosControl.join(' · ')}`);
  process.exit(1);
}

if (ACTUALIZAR) {
  fs.writeFileSync(RUTA_BASELINE, `${JSON.stringify({
    descripcion: 'Deuda conocida de instrumentos (npm run check:instrumentos): cada entrada es una decisión musical '
      + 'que hay que arreglar oyendo. No bloquea; lo que bloquea es una entrada NUEVA o que crezcan los pliegues a mano.',
    plieguesAMano: pliegues,
    conocidos: lista,
  }, null, 2)}\n`);
  console.log(`  Baseline actualizado: ${lista.length} hallazgos, ${pliegues} pliegues a mano.`);
  process.exit(0);
}

let baseline = { conocidos: [], plieguesAMano: Infinity };
try { baseline = JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8')); } catch (error) { /* sin baseline: todo es nuevo */ }
const conocidos = new Set(baseline.conocidos || []);
const nuevos = lista.filter((texto) => !conocidos.has(texto));
const resueltos = (baseline.conocidos || []).filter((texto) => !hallazgos.has(texto));

const porTipo = {};
for (const texto of lista) { const tipo = texto.split(' ')[0]; porTipo[tipo] = (porTipo[tipo] || 0) + 1; }
if (DETALLE) for (const texto of lista) console.log(`  ${conocidos.has(texto) ? ' ' : '+'} ${texto}`);
if (DETALLE) for (const texto of aceptadosVistos) console.log(`  ✓ ${texto} — ${aceptacionDe(texto)[1]}`);
console.log(`\nINSTRUMENTOS · ${lista.length} hallazgos (${Object.entries(porTipo).map(([t, n]) => `${t} ${n}`).join(' · ')}) · pliegues a mano ${pliegues}`);
console.log('control negativo: 5/5 casos rotos, la vía cara y el alcance de las aceptaciones cazados');
console.log(`  ${aceptadosVistos.length} aceptados por decisión musical (ACEPTADOS, con su porqué; --detalle los lista)`);
if (resueltos.length) console.log(`  ✓ ${resueltos.length} ya resueltos: node scripts/validate/instrumentos.js --update-baseline`);
let falla = false;
if (nuevos.length) {
  console.error(`\n✗ ${nuevos.length} hallazgo(s) NUEVO(S):`);
  for (const texto of nuevos) console.error(`    ${texto}  [${[...(viasDeHallazgo.get(texto) || [])].join(', ')}]`);
  falla = true;
}
if (rancias.length) {
  console.error(`\n✗ ${rancias.length} aceptación(es) que ya no cazan nada: bórralas de ACEPTADOS`);
  for (const [voz] of rancias) console.error(`    ${voz}`);
  falla = true;
}
if (pliegues > Number(baseline.plieguesAMano)) {
  console.error(`\n✗ pliegues de registro a mano: ${baseline.plieguesAMano} → ${pliegues}. Coloca la altura con la ficha del instrumento, no con un while propio.`);
  falla = true;
}
process.exit(falla ? 1 : 0);
