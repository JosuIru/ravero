/**
 * APILADO DE VOZ — que un sonido sea varias voces, no una.
 *
 * EL PROBLEMA (2026-08-29). Cuando suena el lead se dispara UNA voz: dos osciladores con
 * un poco de detune, un filtro y una envolvente. Un lead de rave o de big beat es otra
 * cosa — una sierra arriba, otra una octava abajo, un sub debajo dando cuerpo—, y esa masa
 * es lo que hace que un sonido LLENE sin subir volumen. Sin ella, un lead puede estar bien
 * afinado, bien escrito y bien mezclado, y sonar delgado igualmente.
 *
 * Para calibrar cuánto falta: el preset `supersaw` de este motor son DOS osciladores
 * sawtooth con detune 14. Un supersaw de verdad son siete voces. No es que el sintetizador
 * no dé: es que se le está pidiendo una voz donde el género pide cinco.
 *
 * CÓMO. No se toca el motor de síntesis: se dispara la misma nota varias veces con
 * pequeñas diferencias, que es exactamente como se hace en un estudio (capas). Cada capa
 * lleva su desafinación en cents, su desplazamiento de octava y su nivel. El oído no las
 * separa —están dentro de los 20 ms y a menos de 20 cents— y las suma como un solo sonido
 * más ancho y con más cuerpo.
 *
 * LO QUE NO HACE, a propósito:
 *   · No apila los bancos REALES (violín, saxo, trompeta): para eso está la sección de
 *     cuerda/metal, que ya existe y sabe de registros. Aquí solo síntesis.
 *   · No apila la percusión ni el bajo: el grave apilado se convierte en barro y en
 *     cancelaciones de fase, que es justo lo contrario de lo que se busca.
 *   · No apila en los géneros donde la voz delgada ES el carácter (minimal, lofi,
 *     ambient, chillout y los acústicos, que ni siquiera llegan aquí).
 *
 * COSTE. Cada capa es una voz más en el mismo instante. Por eso el apilado se limita a 2
 * capas extra, solo en el solista, y se desactiva entero en móvil y en modo ligero: tres
 * voces por nota en un teléfono es justo el tipo de cosa que provoca los cortes.
 *
 * Knobs: window.APILADO_DE_VOZ = false; window.APILADO_CAPAS (0-2) para probar a oído.
 */
(function() {
  'use strict';

  // Capas por familia de sonido. `cents` desafina, `octava` desplaza, `nivel` mezcla.
  // Las desafinaciones son ASIMÉTRICAS (−9/+13, no ±11) a propósito: un unísono simétrico
  // suena a chorus de teclado barato; el real siempre está descuadrado.
  const CAPAS_POR_CARACTER = {
    // El muro de sierras: ancho arriba y cuerpo una octava abajo.
    ancho:    [{ cents: -9, octava: 0, nivel: 0.72 }, { cents: 13, octava: -1, nivel: 0.46 }],
    // El riff sucio de big beat: doblado abajo y muy poco detune (el ancho lo da la
    // distorsión del insert, no el unísono — apilar ancho encima lo emborronaría).
    riff:     [{ cents: 5, octava: -1, nivel: 0.62 }, { cents: -6, octava: 0, nivel: 0.40 }],
    // La voz cantable: un solo doblaje sutil, para que siga sonando a UNA voz.
    cantable: [{ cents: 8, octava: 0, nivel: 0.38 }],
    // El pluck/arp: doblaje agudo que le da brillo sin engordarlo.
    brillo:   [{ cents: -7, octava: 1, nivel: 0.30 }],
  };

  // Qué carácter le toca a cada preset de síntesis. Los que no están no se apilan.
  const CARACTER_POR_PRESET = {
    supersaw: 'ancho',
    lead: 'ancho',
    distorted: 'riff',
    'industrial-stab': 'riff',
    acid: 'riff',
    pluck: 'brillo',
    bell: 'brillo',
    darkpad: 'ancho',
    organ: 'cantable',
    rhodes: 'cantable',
  };

  // Géneros donde la voz delgada es la identidad: no se apila aunque el preset lo permita.
  const SIN_APILAR = /^(minimal|lofi|ambient|chillout|newage|ingravidez|sueno|orbita|techhouse|deephouse)$/;

  function capasParaLaVoz(trackId, instrumento) {
    // ⚠️ APAGADO POR DEFECTO (2026-08-29, el mismo día que se escribió). El diseño depende
    // de que cada capa suene DESAFINADA unos cents respecto a la principal: eso es lo que
    // ensancha. Pero `detuneCents` no lo lee `triggerInstrumentOneShotAt` —solo existe en
    // dos módulos de percusión con su propia función—, así que las capas salían a la
    // MISMA altura exacta y se sumaban en fase: +3 a +6 dB de nivel y cero anchura. El
    // usuario lo cazó al oído en cuanto se desplegó ("suena sucio").
    // Queda como opt-in (window.APILADO_DE_VOZ = true) hasta que el disparo acepte un
    // desafinado por voz. Las capas de OCTAVA sí cambian de altura y funcionan; son las de
    // unísono las que no tienen efecto útil sin el detune.
    // REACTIVADO (2026-08-29) tras arreglar la causa: el desafinado por voz ya llega a
    // los osciladores vía `_sectionDetuneCents`, que es el canal que el motor entiende.
    // Ahora las capas suenan realmente desafinadas y con desfase de ataque, que es lo
    // que ensancha; antes se sumaban en fase y solo añadían nivel.
    // APAGADO OTRA VEZ (2026-08-29, segunda vez el mismo día). Con él encendido el usuario
    // oye "se ralentiza todo el sonido, los samples y todo suenan mal" — y eso NO es un
    // problema musical: es la firma del hilo de audio sin CPU. Este sistema TRIPLICA las
    // voces de cada nota del solista, y es el único cambio de la tanda que multiplica
    // trabajo en tiempo real.
    //
    // Las sondas headless no podían verlo y por eso costó tanto: el render offline va más
    // rápido que tiempo real y NUNCA se queda sin CPU. Medido allí, el motor sale limpio
    // (0 % de saturación, 0 parones en 4 minutos), lo que descarta mezcla y escritura y
    // deja como única explicación el coste en directo.
    //
    // Para reactivarlo hace falta antes: (a) limitar el apilado a las secciones de clímax
    // en vez de a todas las notas, y (b) medir el lag del scheduler con él encendido.
    // APILADO EN EL CLÍMAX (2026-09-09, frente 6 "sonido actual"): la condición (a) de arriba —
    // limitar a las secciones de clímax— se cumple aquí: UNA capa extra, solo lead, solo en
    // peak/final/drop de club, trance y edm, solo escritorio. El coste es una voz más por nota
    // del solista durante el drop, no el triple en toda la canción.
    // APILADO_DE_VOZ=true sigue siendo el modo completo (dos capas, todas las fases).
    const faseApilado = String(window.state?.autoComposerMacroPhase || '').toLowerCase();
    const generoApilado = String(window.state?.autoComposerGenre || '').toLowerCase();
    const enClimax = (/^(peak|final|drop)$/.test(faseApilado))
      && /^(house|deephouse|techhouse|trance|psytrance|goa|edm|synthwave|drumandbass|dubstep|breakbeat|fusion)$/.test(generoApilado);
    if (window.APILADO_DE_VOZ !== true && !enClimax) return null;
    // Móvil y modo ligero fuera: tres voces por nota es lo que provoca los cortes.
    if (window.__NGM_REAL_MOBILE === true || window.HONEST_MOBILE_MODE === true
        || window.AUDIO_ENGINE_ULTRALITE === true) return null;

    const pista = String(trackId || '').toLowerCase();
    // Solo el solista: apilar el acompañamiento llena la mezcla de voces que nadie pidió.
    if (!/(lead|solo|melody)/.test(pista)) return null;
    if (SIN_APILAR.test(String(window.state?.autoComposerGenre || '').toLowerCase())) return null;

    const caracter = CARACTER_POR_PRESET[String(instrumento || '').toLowerCase()];
    if (!caracter) return null;   // banco real o preset sin receta: no se toca
    const capas = CAPAS_POR_CARACTER[caracter];
    if (!Array.isArray(capas) || !capas.length) return null;

    const tope = Number.isFinite(Number(window.APILADO_CAPAS))
      ? Math.max(0, Math.min(2, Math.round(Number(window.APILADO_CAPAS)))) : (window.APILADO_DE_VOZ === true ? 2 : 1);
    return tope > 0 ? capas.slice(0, tope) : null;
  }

  window.capasDeApiladoParaLaVoz = capasParaLaVoz;
  window.APILADO_CAPAS_POR_CARACTER = CAPAS_POR_CARACTER;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ApiladoDeVoz] cargado');
})();
