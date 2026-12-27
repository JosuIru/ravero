/**
 * CRUCE DE FUSIÓN — cada canción mezcla VARIOS géneros, no uno solo.
 *
 * EL ENCARGO (2026-09-10, el usuario): "banda de fusión de géneros que combine lo mejor de
 * cada género y lo más conveniente para crear auténticos temazos mestizos… combina lo que
 * quieras pero con calidad, pegada, belleza y frescura", "no limites a dos las
 * combinaciones" y "¿no has usado los grupos y artistas de referencia que te pasé?".
 * Nunca pidió electro-funk: eso fue lectura nuestra del 08-25 y se quedó fosilizada.
 *
 * SUS REFERENTES (los que dio, no los que inventamos):
 *   · 2026-06-28, fusión étnica-electrónica: dub asiático de Londres, balkan de club,
 *     balkan-dub vienés, gitano electrónico y fusión árabe-industrial.
 *   · 2026-08-25/26: big beat británico, rave melódico, art-pop islandés con cuerda,
 *     synthpop frío sueco, breaks de cine, dub cinematográfico francés, indie-pop ligero, big beat psicodélico,
 *     cumbia electrónica, trip-hop de Bristol, digital hardcore, EBM, rock progresivo de
 *     campanas tubulares, French electro, andino electrónico y outrun. Bases favoritas (09-02): industrial,
 *     synthwave, hardtechno, dark.
 * Los de máquina ya son BASES (las caras de fusionFamily). Los mestizos se quedaron sin casa
 * el 09-02, cuando se borraron sus caras: aquí vuelven como ALMAS, cada una sobre las bases
 * donde ese referente la llevó de verdad.
 *
 * QUÉ HACE. La cara sorteada es la BASE (batería, bajo, producción, pegada). Encima:
 *   · un ALMA de otro género: escala + progresión (el puente armónico) + fraseo + un
 *     solista invitado de su mundo;
 *   · uno o dos COLORES de otros géneros: el charles/palmada de otro groove y/o el timbre
 *     de una capa (arp, stab, colchón).
 *
 * POR QUÉ ASÍ:
 *   · La banda NO cambia de formación (FUSION_BANDA_UNICA, 08-30: "una banda fusión, no 20
 *     bandas"): el lead lo toca la casa con la pluma del alma; el instrumento real del alma
 *     entra como INVITADO en `brass`, que la partitura ya trata como voz que responde y
 *     manda en el clímax.
 *   · Las étnicas salieron el 09-02 porque "chirriaban" (voz real sin puente). El alma trae
 *     escala y progresión juntas, y las delicadas no caen sobre las bases más brutales.
 *   · Solo campos con lector: scale, progression, vozInvitada, bancos, fraseoDe (pluma del
 *     reroll) y ritmoPrestado (ensure-drum-seed). Cero escritores nuevos.
 *
 * PRÉSTAMOS DE VERDAD (2026-10-19, tanda 2 de «fusión que aprovecha el motor»). Los colores decían
 * más de lo que hacían: «ritmo de trap» salía de la tabla de relleno del sembrador y solo llegaba a la
 * palmada en cuatro caras (la variante de la cara se escribía antes); «synth_stab de house de los 90»
 * era un órgano (el stab de house es fm-epiano); «arp de progressive» nombraba un género que no existe;
 * y el color podía caer en una pista que la `banda` de la cara tiene callada. Ahora el ritmo es el
 * charles y la palmada del patrón REAL del género (AUTO_COMPOSER_GENRE_PATTERNS), el timbre se lee del
 * mapa REAL del género (GENRE_TRACK_INSTRUMENTS, solo si es preset de síntesis) y solo se presta a una
 * pista que suena. Knob: window.FUSION_PRESTAMOS_REALES = false → los préstamos de antes.
 *
 * Knob: window.FUSION_CRUCE = false vuelve a las caras sueltas.
 */
(function() {
  'use strict';

  // `afines`: subgéneros de las caras-base donde el referente llevó esa alma — pesan triple
  // en el sorteo, porque es el cruce que ya se sabe que funciona. `delicada`: su belleza se
  // rompe sobre las bases más duras (energía de cara ≥ 1,26). Las almas sin referentes son
  // licencia propia ("combina lo que quieras") y pesan menos.
  const ALMAS = Object.freeze([
    { nombre: 'arabe', festiva: false,       referentes: ['fusión árabe sobre industrial'],
      escala: 'phrygian',      progresiones: ['arabicBaladi', 'arabicSaba'], invitado: 'oud', idioma: 'arabic',
      afines: /^(indusrock|ebm|indusjungle|digitalduro|hardtek)$/ },
    { nombre: 'dub-asiatico', festiva: false, referentes: ['dub electrónico con sitar', 'big beat psicodélico'],
      escala: 'dorian',        progresiones: ['modal'],                      invitado: 'sitar', idioma: 'asiandub',
      afines: /^(indusjungle|bigbeat|psicobeat)$/ },
    { nombre: 'balcanico', festiva: true,   referentes: ['fanfarria balcánica sobre break', 'balkan-dub electrónico'],
      escala: 'harmonicMinor', progresiones: ['balkanCocek', 'balkanHungaro'], invitado: 'clarinet',
      afines: /^(bigbeat|electrofrances|psicobeat|rabia)$/ },
    { nombre: 'gitano', festiva: true,      referentes: ['swing gitano electrónico'],
      escala: 'harmonicMinor', progresiones: ['gypsyMinor'],                 invitado: 'violin', idioma: 'balkan',
      afines: /^(electrofrances|sintenocturno|bigbeat)$/ },
    { nombre: 'cumbia', festiva: true,      referentes: ['cumbia electrónica'],
      escala: 'harmonicMinor', progresiones: ['reggaeTwo'],                  invitado: 'accordion',
      afines: /^(electrofrances|sintenocturno|rave|funk)$/ },
    { nombre: 'andino', festiva: true,      referentes: ['andino electrónico lento'],
      escala: 'minor',         progresiones: ['modal'],                      invitado: 'panflute',
      afines: /^(darkpop|sintenocturno)$/, delicada: true },
    { nombre: 'cuerda-epica', festiva: false, referentes: ['cuerda en bloques sobre beat electrónico', 'orquesta sobre breakbeat'],
      escala: 'minor',         progresiones: ['epic', 'uplifting'],          invitado: 'cello', idioma: 'orchestral',
      afines: /^(rave|cine|psicobeat|bigbeat)$/ },
    { nombre: 'dub-cinematico', festiva: false, referentes: ['dub cinematográfico con violín', 'trip-hop de Bristol'],
      escala: 'minor',         progresiones: ['dubVamp'],                    invitado: 'violin', idioma: 'cinematic',
      afines: /^(darkpop|ebm|indusrock)$/ },
    { nombre: 'campanas', festiva: false,    referentes: ['campanas tubulares de rock progresivo'],
      escala: 'minor',         progresiones: ['epic'],                       invitado: 'tubular-bells',
      afines: /^(rave|darkpop|sintenocturno)$/, delicada: true },
    { nombre: 'indie-pop', festiva: true,   referentes: ['indie-pop electrónico ligero'],
      escala: 'major',         progresiones: ['ethereal'],                   invitado: 'kalimba',
      afines: /^(sintenocturno|electrofrances|rave)$/, delicada: true },
    // Licencia propia: mundos que ningún referente cruzó, pero que suman paleta.
    { nombre: 'flamenco', festiva: false,    referentes: [], escala: 'minor',         progresiones: ['arabicAndalusi'], invitado: 'guitar-flamenca', idioma: 'flamenco' },
    { nombre: 'oriental', festiva: false,    referentes: [], escala: 'phrygian',      progresiones: ['balkanHijaz'],    invitado: 'ney', idioma: 'arabic' },
    { nombre: 'celta', festiva: true,       referentes: [], escala: 'dorian',        progresiones: ['celticDorian', 'celticModal'], invitado: 'flute', idioma: 'celtic' },
    { nombre: 'two-tone', festiva: true,    referentes: [], escala: 'minor',         progresiones: ['skaTwoTone'],     invitado: 'trumpet' },
    { nombre: 'afro', festiva: true,        referentes: [], escala: 'major',         progresiones: ['afroOne', 'afroTwo'], invitado: 'marimba', delicada: true },
    { nombre: 'soul', festiva: true,        referentes: [], escala: 'major',         progresiones: ['soulfulHouse'],   invitado: 'organ', delicada: true },
  ]);

  // Colores rítmicos: el charles y la palmada de OTRO groove sobre el esqueleto de la base.
  // Las claves son las de los patrones de ensure-drum-seed (las únicas que sabe sembrar).
  const RITMOS_PRESTADOS = Object.freeze(['house', 'techno', 'hiphop', 'dnb', 'breakbeat', 'bigbeat', 'funkdance', 'acid', 'trap', 'minimal']);

  // Colores de timbre: una capa con el sonido de otro género. Presets de síntesis (sin banco
  // que cargar): prestar un timbre no puede costar un corte en móvil.
  const BANCOS_PRESTADOS = Object.freeze([
    { pista: 'arp',        banco: 'acid',       de: 'acid house' },
    { pista: 'arp',        banco: 'pluck',      de: 'progressive' },
    { pista: 'synth_stab', banco: 'organ',      de: 'house de los 90' },
    { pista: 'synth_stab', banco: 'dark-chord', de: 'techno' },
    { pista: 'synth_stab', banco: 'supersaw',   de: 'trance' },
    { pista: 'pad',        banco: 'darkpad',    de: 'dark' },
  ]);

  // Préstamos de verdad: géneros del motor con patrón de batería propio, y (pista, género) cuyo timbre
  // se lee del mapa de ese género al cruzar.
  const RITMOS_REALES = Object.freeze(['house', 'techno', 'hiphop', 'drumandbass', 'breakbeat', 'acid', 'trap', 'minimal', 'dubstep', 'afrobeats', 'reggaeton']);
  const TIMBRES_REALES = Object.freeze([
    { pista: 'arp', de: 'acid' }, { pista: 'arp', de: 'trance' },
    { pista: 'synth_stab', de: 'house' }, { pista: 'synth_stab', de: 'trance' }, { pista: 'synth_stab', de: 'acid' },
    { pista: 'chords', de: 'techno' }, { pista: 'chords', de: 'dark' },
    { pista: 'pad', de: 'dark' }, { pista: 'pad', de: 'techno' },
  ]);

  function prestamosReales() { return window.FUSION_PRESTAMOS_REALES !== false; }

  // El timbre que ese género pone de verdad en esa pista, si es un preset de síntesis (prestar un banco
  // de muestras podría costar un corte en móvil). '' si el género no la declara.
  function timbreRealDe(genero, pista) {
    const banco = ((window.GENRE_TRACK_INSTRUMENTS || {})[genero] || {})[pista];
    if (typeof banco !== 'string' || !banco) return '';
    const presets = typeof VALID_INSTRUMENT_PRESETS !== 'undefined' && Array.isArray(VALID_INSTRUMENT_PRESETS) ? VALID_INSTRUMENT_PRESETS : null;
    return !presets || presets.includes(banco) ? banco : '';
  }

  // ¿Suena esa pista en la cara? (`banda` de la cara: las demás callan toda la canción).
  function suenaEnLaCara(receta, pista) {
    return !Array.isArray(receta.banda) || window.BANDA_DE_LA_CARA === false || receta.banda.includes(pista);
  }

  const ENERGIA_BRUTAL = 1.26;
  // SERIA O DE VERBENA (2026-10-29, el usuario: «se ha pastelizado un poco… antes era más serio,
  // más cañero, épico, más parecido a los referentes; ahora parece música para el circo» y «todavía
  // no es lo de mis referentes» (parafraseado: nombraba art-pop, synthpop frío y big beat)). El cruce entraba en el 100 % de las canciones y 9 de las 16
  // almas son de fiesta (clarinete balcánico, acordeón de cumbia, flauta de pan, kalimba, marimba,
  // órgano soul…): con la memoria de 4 sin repetir, a la quinta canción ya había caído la verbena
  // sobre breaks-psicodelicos, rabia o cine-breaks. Acordeón en menor armónica sobre un amen a 150 = circo.
  // Ahora la CARA manda: solo electro-funk (la banda, la única festiva de verdad) recibe almas
  // festivas; las demás —las de big beat, French electro, synthpop frío, breaks de cine— solo serias
  // (oud, sitar, cello, violín de dub, campanas, ney, flamenca). Y una canción de cada tres de cara
  // seria suena PURA, sin alma ni invitado: la cara es el referente y tiene que oírse sola.
  const CARAS_FESTIVAS = /^(funk)$/;
  const PROBABILIDAD_DE_ALMA_EN_CARA_SERIA = 0.66;
  function caraEsFestiva(receta) {
    return CARAS_FESTIVAS.test(String((receta && receta.subgenre) || '').toLowerCase());
  }
  const PESO_BASE_AFIN = 3;
  const PESO_CON_REFERENTE = 2;
  const PROBABILIDAD_SEGUNDO_COLOR = 0.55;
  const MEMORIA_DE_ALMAS = 4;

  // EL CRUCE ES IDENTIDAD DE LA CANCIÓN (2026-11-03, PLAN-DIEZ F5.2): alma, colores y progresión salen del dado de
  // (cara, nº de canción) que `aplicar` siembra al empezar, como la tirada de pureza. Sin sal de la sesión: el enlace
  // ?n= trae el mismo cruce. Antes de la primera canción (o sin Semillas) es el azar de siempre.
  let dadoDelCruce = Math.random;

  function elegirAlAzar(lista) {
    return lista[Math.floor(dadoDelCruce() * lista.length)];
  }

  function pesoDelAlma(alma, subgeneroDeBase) {
    if (alma.afines && alma.afines.test(subgeneroDeBase)) return PESO_BASE_AFIN;
    return alma.referentes.length ? PESO_CON_REFERENTE : 1;
  }

  function sorteoPonderado(almas, subgeneroDeBase) {
    const pesos = almas.map((alma) => pesoDelAlma(alma, subgeneroDeBase));
    let tirada = dadoDelCruce() * pesos.reduce((suma, peso) => suma + peso, 0);
    for (let indice = 0; indice < almas.length; indice += 1) {
      tirada -= pesos[indice];
      if (tirada < 0) return almas[indice];
    }
    return almas[almas.length - 1];
  }

  // Frescura: las últimas almas no se repiten. Si el filtro dejara la lista vacía, vale
  // cualquier compatible antes que no cruzar.
  function elegirAlma(receta, historialDeAlmas) {
    const esBaseBrutal = Number(receta.energy) >= ENERGIA_BRUTAL;
    const festiva = caraEsFestiva(receta);
    const compatibles = ALMAS.filter((alma) => !(alma.delicada && esBaseBrutal)
      && alma.invitado !== receta.lead
      && (festiva || !alma.festiva));
    const frescas = compatibles.filter((alma) => !historialDeAlmas.includes(alma.nombre));
    const candidatas = frescas.length ? frescas : compatibles;
    return candidatas.length ? sorteoPonderado(candidatas, String(receta.subgenre || '').toLowerCase()) : null;
  }

  function elegirColores(receta) {
    const colores = [];
    const reales = prestamosReales();
    const ritmosAjenos = (reales ? RITMOS_REALES : RITMOS_PRESTADOS).filter((ritmo) => ritmo !== String(receta.base || ''));
    const timbresPosibles = reales
      ? TIMBRES_REALES.map((prestamo) => ({ pista: prestamo.pista, banco: timbreRealDe(prestamo.de, prestamo.pista), de: prestamo.de }))
        .filter((prestamo) => prestamo.banco && suenaEnLaCara(receta, prestamo.pista))
      : BANCOS_PRESTADOS;
    const colorDeTimbre = () => {
      // Ni el banco de la voz de la cara (2026-10-15, censo: en dark-synthpop —lead `pluck`— el préstamo «arp de
      // progressive» traía otro pluck y arp y lead sonaban como una sola voz 30 compases). Knob: CARA_OCUPA_SU_TIMBRE=false.
      const ocupaLaVoz = (prestamo) => window.CARA_OCUPA_SU_TIMBRE !== false && prestamo.banco === receta.lead;
      const libres = timbresPosibles.filter((prestamo) => !(receta.bancos && receta.bancos[prestamo.pista]) && !ocupaLaVoz(prestamo));
      return libres.length ? { tipo: 'timbre', ...elegirAlAzar(libres) } : null;
    };
    // El segundo color, cuando llega, es del otro tipo: dos préstamos del mismo tipo se
    // pisarían en la misma pista.
    const empiezaPorRitmo = dadoDelCruce() < 0.5;
    const primero = empiezaPorRitmo ? { tipo: 'ritmo', ritmo: elegirAlAzar(ritmosAjenos) } : colorDeTimbre();
    if (primero) colores.push(primero);
    if (dadoDelCruce() < PROBABILIDAD_SEGUNDO_COLOR) {
      const segundo = empiezaPorRitmo ? colorDeTimbre() : { tipo: 'ritmo', ritmo: elegirAlAzar(ritmosAjenos) };
      if (segundo) colores.push(segundo);
    }
    return colores;
  }

  // Los pasos del ritmo prestado del cruce para esa pista (charles o palmada), del patrón REAL del género
  // prestado. null si no hay préstamo, si es otra pista o con FUSION_PRESTAMOS_REALES = false.
  function pasosDelRitmoPrestado(pista) {
    if (!prestamosReales() || !/^(hihat|clap)$/.test(pista)) return null;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || String(receta.genre || '').toLowerCase() !== 'fusion' || !receta.ritmoPrestado) return null;
    const pasos = ((window.AUTO_COMPOSER_GENRE_PATTERNS || {})[receta.ritmoPrestado] || {})[pista];
    return Array.isArray(pasos) && pasos.length ? pasos : null;
  }

  // EL INVITADO TOCA CON LAS MANOS DE SU MUNDO (2026-10-29, revisión de la mezcla tras «los violines de clásica con
  // cuerda-volcanica suenan nasales»). El invitado entra en `brass` y su fraseo ya es el del alma, pero el sampler decidía
  // los gestos de intérprete —el meend del sitar, el resbalón del oud y del ney, la colina del violín, el arco
  // orquestal del chelo— con el género vivo, `fusion`: el sitar del dub asiático sonaba a teclado con
  // muestra de sitar. `idioma` es el género con cuyas manos se toca; las almas sin él siguen con los gestos de
  // fusión (el clarinete balcánico conserva el scoop de viento de banda).
  function idiomaDelInvitadoEn(pista) {
    if (String(pista || '').toLowerCase() !== 'brass') return '';
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || String(receta.genre || '').toLowerCase() !== 'fusion' || !receta.cruce || !receta.cruce.alma) return '';
    const alma = ALMAS.find((candidata) => candidata.nombre === receta.cruce.alma);
    return (alma && alma.idioma && alma.invitado === receta.vozInvitada) ? alma.idioma : '';
  }

  // Muta la COPIA de receta de la canción (state.autoComposerSongRecipe), nunca la tabla.
  // Devuelve true si cruzó, para que el reroll no aplique encima los cruces viejos.
  function aplicar(recetaDeCancion, estado) {
    // La banda de tres no cruza con nadie (2026-10-31): el cruce le metía escalas y progresiones árabes a una banda de rock.
    if (recetaDeCancion && recetaDeCancion.riffDeBajo === 'crossover') return;
    if (window.FUSION_CRUCE === false || !recetaDeCancion || !estado) return false;
    const historialDeAlmas = Array.isArray(estado.__fusionHistorialDeAlmas) ? estado.__fusionHistorialDeAlmas : [];
    dadoDelCruce = window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar('fusion', 'cruce', recetaDeCancion.name, Number(estado.autoComposerSongCounter) || 0)
      : Math.random;
    // LA CARA PURA: devuelve true (cruzó… consigo misma) para que el reroll NO aplique encima el camino
    // viejo de parejas invitadas y lead cruzado, que le cambiaría la trompeta de cine-breaks por un oud.
    const tiradaDePureza = window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar('fusion', 'cara-pura', recetaDeCancion.name, Number(estado.autoComposerSongCounter) || 0)()
      : 0;   // sin semillas: siempre con alma, como antes
    if (!caraEsFestiva(recetaDeCancion) && tiradaDePureza >= PROBABILIDAD_DE_ALMA_EN_CARA_SERIA) {
      recetaDeCancion.cruce = { base: recetaDeCancion.name, alma: null, referentes: [], colores: [], pura: true };
      if (typeof window.autoDjLog === 'function') window.autoDjLog(` Cruce de fusión: ${recetaDeCancion.name} PURA (sin alma)`);
      return true;
    }
    const alma = elegirAlma(recetaDeCancion, historialDeAlmas);
    if (!alma) return false;
    const colores = elegirColores(recetaDeCancion);

    // CADA CARA A SU CARA (2026-11-20, el usuario: «arregla fusión, cada cara a su cara»; juez de caras: electro-funk pide
    // mixolidio I-IV-I-V y sonaba en el menor del alma). La armonía es de la cara: la que declara escala y progresión las
    // conserva, y el alma trae lo suyo —la voz invitada, su fraseo y sus colores—. Solo una cara sin armonía declarada
    // toma la del alma, como antes.
    const armoniaDeLaCara = typeof recetaDeCancion.scale === 'string' && typeof recetaDeCancion.progression === 'string';
    if (!armoniaDeLaCara) {
      recetaDeCancion.scale = alma.escala;
      recetaDeCancion.progression = elegirAlAzar(alma.progresiones);
    }
    recetaDeCancion.vozInvitada = alma.invitado;
    recetaDeCancion.fraseoDe = alma.invitado;
    for (const color of colores) {
      if (color.tipo === 'ritmo') recetaDeCancion.ritmoPrestado = color.ritmo;
      else recetaDeCancion.bancos = { ...(recetaDeCancion.bancos || {}), [color.pista]: color.banco };
    }
    recetaDeCancion.cruce = {
      base: recetaDeCancion.name,
      alma: alma.nombre,
      referentes: alma.referentes.slice(),
      colores: colores.map((color) => (color.tipo === 'ritmo' ? 'ritmo de ' + color.ritmo : color.pista + ' de ' + color.de)),
    };
    estado.__fusionHistorialDeAlmas = [alma.nombre, ...historialDeAlmas].slice(0, MEMORIA_DE_ALMAS);

    // El invitado es un banco real: frío = cae a un preset synth en registro agudo (el
    // "fiufiu" del 08-28). Precarga al nacer la canción, sin esperar.
    if (typeof window.preloadInstrumentBanks === 'function') {
      try { window.preloadInstrumentBanks([alma.invitado]).catch(() => {}); } catch (e) { window.RedDeFallos?.avisar(e, 'CruceDeFusion.precarga'); }
    }
    if (typeof window.autoDjLog === 'function') {
      const quien = alma.referentes.length ? ' (' + alma.referentes.join(', ') + ')' : '';
      window.autoDjLog(` Cruce de fusión: base ${recetaDeCancion.cruce.base} × alma ${alma.nombre}${quien} + ${recetaDeCancion.cruce.colores.join(' + ') || 'sin color'}`);
    }
    return true;
  }

  window.CruceDeFusion = { ALMAS, RITMOS_PRESTADOS, BANCOS_PRESTADOS, RITMOS_REALES, TIMBRES_REALES, aplicar, pasosDelRitmoPrestado, idiomaDelInvitadoEn };
})();
