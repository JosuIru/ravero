/**
 * REPARTO DE PAPELES — el deslizador de mezcla reparte BASE y ALMA, no probabilidades.
 * ============================================================================
 * EL FALLO QUE LO MOTIVA (revisión del 2026-10-05): el valor de `autoComposerGenreBlend` lo
 * leían SEIS consumidores, cada uno con su curva y su dado: la batería sorteaba por compás
 * (prob = blend), el lead y el bajo con blend², la capa secundaria con √blend × 1,35, el tono
 * se interpolaba linealmente… Dados independientes por voz y por compás: un compás podía
 * llevar bombo de techno, lead de jazz y bajo del primario, y el siguiente otra combinación.
 * Eso no es fusión, es interferencia. Y lo que da identidad al segundo género —su escala,
 * su progresión, su voz— no entraba NUNCA: la armonía y los timbres eran siempre del primario.
 *
 * LA IDEA (la misma que ya usa el género `fusion` en cruce-de-fusion.js, BASE × ALMA): el
 * deslizador decide QUIÉN ES LA BASE y QUIÉN ES EL ALMA, y cuánto alma entra.
 *
 *   BASE  · batería, bajo, pulso, producción (tono/espacio) y el tempo.
 *           Primario hasta 0,5 incluido; secundario al pasar del centro (mismo umbral que
 *           decanta genre-fusion y que elige el tempo en genre-blend).
 *   ALMA  · el otro. Entra por NIVELES según la distancia a los extremos (0 en los extremos,
 *           1 en el 0,5, el mismo `fusionStrength` de genre-fusion):
 *             nada   · < 0,15 · género puro
 *             color  · ≥ 0,15 · la capa secundaria (pad/arp) habla el alma, y su ESCALA
 *             escala · ≥ 0,30 · + su PROGRESIÓN
 *             voz    · ≥ 0,50 · + el LEAD con su generador idiomático y su instrumento
 *
 *   Ejemplos: 20 % → base primario, alma color (escala + una capa). 35 % (arranque por
 *   defecto) → escala. 50 % → voz: los dos mundos a la vez, cada uno en su papel. 80 % → la
 *   base ya es el secundario y el primario se ha quedado en color. La deriva de género
 *   (intro 0,18 → pico 0,50 → outro 0,78) recorre exactamente ese viaje.
 *
 * Cada papel tiene UN dueño fijo mientras el deslizador no se mueva: nada de sortear por
 * compás. Los consumidores preguntan `generoDe('base' | 'alma' | 'lead' | 'capa')` y NO
 * interpretan el número por su cuenta (eso es lo que había).
 *
 * NO ENTRA: durante el crossfade DJ de una transición (window.__genreCrossfadeActive) el
 * blend es una rampa transitoria, no una mezcla elegida: ahí los consumidores siguen con su
 * comportamiento clásico (igual que genre-fusion se declara inactiva).
 *
 * Knob: window.MEZCLA_POR_PAPELES = false devuelve a los dados antiguos.
 * Diagnóstico: window.RepartoDePapeles.actual().
 */
(function () {
  'use strict';

  const UMBRAL_DE_BASE = 0.5;
  const NIVELES = [
    // Oído 10-05 (flamenco + techno): con voz a 0,8 el alma solo llevaba la voz entre el 40 y el 60 %;
    // al 65 % el lead era el generador del techno tocado por la guitarra. La voz es del alma en
    // cuanto hay mezcla de verdad (25-75 %); la escala, casi siempre; el color, con un asomo.
    { nombre: 'voz', desde: 0.50 },
    { nombre: 'escala', desde: 0.30 },
    { nombre: 'color', desde: 0.15 },
  ];
  const ORDEN_DE_NIVEL = { nada: 0, color: 1, escala: 2, voz: 3 };

  const INACTIVO = Object.freeze({ activo: false, nivel: 'nada', cantidadDeAlma: 0 });

  // Caché de una entrada: se consulta por nota y la entrada solo depende del trío.
  let claveCache = null;
  let valorCache = INACTIVO;

  // EL CENTRO CONTENIDO (2026-10-08, «al pasar al 51 % cambia demasiado en solo un 1 %»). Con el
  // relevo en el centro (relevo-de-mezcla.js) la mitad alta del deslizador MANUAL es solo un tránsito:
  // al soltar, los géneros se dan el relevo en la frontera de frase y el deslizador salta a su espejo.
  // Pero este reparto ya cambiaba la BASE (tempo, patrón, bajo, sub) en cuanto el dedo pasaba del 50 %
  // — medido: 142 → 110 BPM a los 0,3 s, antes del relevo, que luego no tenía tempo que hacer viajar.
  // Mientras el blend sea el que puso el deslizador manual, por encima del centro todo sigue como en el
  // centro (base el primario, alma al máximo) y el cambio pasa UNA vez, con el relevo. La deriva
  // automática escribe sus propios valores y no lo activa: su outro al 78 % sigue decantando la base.
  let blendDelDeslizador = null;
  function contenerElCentro(blendManual) {
    blendDelDeslizador = Number.isFinite(Number(blendManual)) ? Number(blendManual) : null;
    claveCache = null;
    if (blendDelDeslizador !== null) laManoAbreLaMezcla();
  }
  function centroContenido(blend) {
    return blendDelDeslizador !== null && blend > UMBRAL_DE_BASE && window.RELEVO_DE_MEZCLA !== false
      && Math.abs(blend - blendDelDeslizador) < 0.006;
  }

  // EL NIVEL SE ASIENTA EN EL COMPÁS (2026-12-12, «los deslizadores, que no hagan saltos»). Los umbrales (7,5 / 15 /
  // 25 % del deslizador) se cruzaban donde pillara el dedo: medido en directo, al bajar del 7,5 % el canal de la voz
  // pasaba del oud al sinte del techno con la frase del oud a medias (doce notas del alma tocadas por el timbre de la
  // base hasta que el barrido reescribía el clip), y la segunda voz se podaba en mitad del compás. Sonando, el nivel
  // nuevo espera a la raya del compás siguiente: timbre, pistas y notas cambian juntos. La CANTIDAD de alma (tono,
  // espacio, niveles) sigue al dedo, que es continua. Parado, en el render y al cambiar de pareja o de base, al instante.
  let nivelAsentado = null;   // { pareja, nivel, compas: último compás en que el nivel pedido coincidía con el asentado }
  const PAREJA_QUE_ENTRA = '(la mano abre la mezcla)';
  const suenaEnDirecto = (st) => st.playing === true && window.__RADIO_RENDER_OFFLINE !== true;
  const compasQueSuena = (st) => Math.floor((Number(st.playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
  /**
   * La mano abre la mezcla a media canción (elige segundo género, o sube el deslizador desde 0): el alma también
   * entra en la raya del compás, no donde cae el clic. Solo la mano: la rotación y la deriva ponen su mezcla en la
   * frontera de canción y ahí el reparto vale desde el primer compás (el sorteo de la escala lo lee).
   */
  function laManoAbreLaMezcla() {
    const st = window.state || {};
    if (!suenaEnDirecto(st)) return;
    const secundario = normalizar(st.autoComposerSecondaryGenre || 'none');
    const sinMezcla = !secundario || secundario === 'none' || !(Number(st.autoComposerGenreBlend) > 0);
    if (sinMezcla) nivelAsentado = { pareja: PAREJA_QUE_ENTRA, nivel: 'nada', compas: compasQueSuena(st) };
  }
  function asentarEnElCompas(pareja, nivelPedido) {
    const st = window.state || {};
    const compas = compasQueSuena(st);
    const sonando = suenaEnDirecto(st);
    if (!sonando || !nivelAsentado || (nivelAsentado.pareja !== pareja && nivelAsentado.pareja !== PAREJA_QUE_ENTRA)) {
      nivelAsentado = { pareja, nivel: nivelPedido, compas };
    } else if (nivelAsentado.nivel === nivelPedido) {
      nivelAsentado.compas = compas;
    } else if (nivelAsentado.compas !== compas) {
      nivelAsentado = { pareja, nivel: nivelPedido, compas };
      // Pistas del alma, tono y rótulo se ponen al día con el nivel nuevo (el deslizador ya no se mueve para avisar).
      setTimeout(() => {
        try {
          if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings();
          if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla();
        } catch (e) { window.RedDeFallos?.avisar(e, 'reparto: nivel asentado en el compás'); }
      }, 0);
    }
    return nivelAsentado.nivel;
  }

  function activo() {
    return window.MEZCLA_POR_PAPELES !== false && !window.__genreCrossfadeActive;
  }

  function normalizar(genero) {
    return String(genero || '').toLowerCase().replace(/\s+/g, '');
  }

  // LA JAM REPARTE POR ETAPAS (jam-session.js, 2026-11-09): mientras un músico entra, cada papel es de quien
  // lo toca en esa etapa del turno —la voz la primera, luego la capa, luego la armonía— y no del número del
  // deslizador. Devuelve null si la jam no dirige o no hay nadie entrando.
  function papelesDeLaJam() {
    if (!window.JamSession || typeof window.JamSession.papeles !== 'function') return null;
    try { return window.JamSession.papeles(); } catch (e) { window.RedDeFallos?.anotar(e, 'reparto: papeles de la jam'); return null; }
  }
  function actualDeLaJam(jam) {
    const st = window.state || {};
    const blend = Math.max(0, Math.min(1, Number(st.autoComposerGenreBlend) || 0));
    const nivel = ['voz', 'escala', 'color'].find((nombre) => jam.niveles.includes(nombre)) || 'nada';
    const clave = 'jam|' + jam.etapa + '|' + jam.base + '|' + jam.alma;
    if (clave === claveCache) return valorCache;
    claveCache = clave;
    valorCache = Object.freeze({
      activo: true, base: jam.base, alma: jam.alma, blend, cantidadDeAlma: jam.cantidadDeAlma, nivel,
      primario: jam.base, secundario: jam.alma, jam,
    });
    return valorCache;
  }

  function actual() {
    if (!activo()) return INACTIVO;
    const jam = papelesDeLaJam();
    if (jam) return actualDeLaJam(jam);
    const st = window.state || {};
    const primario = normalizar(st.autoComposerGenre || 'mixed');
    const secundario = normalizar(st.autoComposerSecondaryGenre || 'none');
    const blend = Math.max(0, Math.min(1, Number(st.autoComposerGenreBlend) || 0));
    if (!secundario || secundario === 'none' || secundario === primario || blend <= 0) return INACTIVO;
    const contenido = centroContenido(blend);
    // El 0,5 exacto (el centro del deslizador y el pico de la deriva) sigue siendo del primario:
    // la base cambia al PASAR del centro, no al llegar (salvo con el centro contenido, arriba).
    const blendDelReparto = contenido ? UMBRAL_DE_BASE : blend;
    const base = blendDelReparto <= UMBRAL_DE_BASE ? primario : secundario;
    const alma = base === primario ? secundario : primario;
    const cantidadDeAlma = Math.max(0, Math.min(1, Math.min(blendDelReparto, 1 - blendDelReparto) * 2));
    const nivelEncontrado = NIVELES.find((n) => cantidadDeAlma >= n.desde);
    const nivel = asentarEnElCompas(primario + '|' + secundario + '|' + base, nivelEncontrado ? nivelEncontrado.nombre : 'nada');
    const clave = primario + '|' + secundario + '|' + blend + '|' + nivel + (contenido ? '|centro' : '');
    if (clave === claveCache) return valorCache;

    claveCache = clave;
    valorCache = Object.freeze({
      activo: true,
      base,
      alma,
      blend,
      cantidadDeAlma,
      nivel,
      primario,
      secundario,
    });
    return valorCache;
  }

  function almaLlegaA(nivelPedido) {
    const r = actual();
    if (r.jam) return r.jam.niveles.includes(nivelPedido);   // en la jam los niveles no se apilan: la voz llega la primera
    return r.activo && (ORDEN_DE_NIVEL[r.nivel] || 0) >= (ORDEN_DE_NIVEL[nivelPedido] || 0);
  }

  /**
   * El género que toca cada papel:
   *   'base'  · batería, bajo, pulso, producción, tempo
   *   'alma'  · escala y progresión (solo si el alma llega a 'color' / 'escala')
   *   'capa'  · la capa melódica secundaria (pad/arp): alma desde 'color'
   *   'lead'  · la voz principal: alma solo en 'voz'
   * Devuelve null si el reparto no está activo (el consumidor sigue con lo suyo).
   */
  function generoDe(papel) {
    const r = actual();
    if (!r.activo) return null;
    if (r.jam) {
      switch (papel) {
        case 'lead': return r.jam.voz;
        case 'capa': return r.jam.capa;
        case 'escala': case 'progresion': return r.jam.armonia;
        case 'alma': return r.alma;
        default: return r.base;
      }
    }
    switch (papel) {
      case 'base': return r.base;
      case 'capa': return almaLlegaA('color') ? r.alma : r.base;
      case 'escala': return almaLlegaA('color') ? r.alma : r.base;
      case 'progresion': return almaLlegaA('escala') ? r.alma : r.base;
      case 'lead': {
        // LA VOZ ES DE QUIEN LA TIENE (oído 10-05, flamenco + techno): si uno de los dos es un mundo
        // CÁLIDO (tocado por personas) y el otro de máquina, la voz es del cálido a ambos lados del
        // centro en cuanto hay mezcla — una guitarra tocando líneas de techno no es un cruce, es un
        // disfraz. La máquina aporta pulso, sub y capas (genre-fusion). Entre dos mundos del mismo
        // tipo, la voz es del alma cuando llega a 'voz'.
        const calidoDe = (genero) => !!(window.CaracterDeGenero && window.CaracterDeGenero.mundoDe(genero) === 'calido');
        const baseCalida = calidoDe(r.base);
        const almaCalida = calidoDe(r.alma);
        if (baseCalida !== almaCalida && almaLlegaA('color')) return baseCalida ? r.base : r.alma;
        return almaLlegaA('voz') ? r.alma : r.base;
      }
      case 'alma': return r.alma;
      default: return r.base;
    }
  }

  /**
   * La pista en la que CANTA un género: `lead` si su blueprint la crea; si no, `instrument` (techno,
   * minimal…: su voz es el proceso). Es donde el enrutador y el mapa de instrumentos ponen la voz del
   * alma cuando la base no tiene pista de lead (techno + flamenco: el flamenco no tenía dónde cantar).
   */
  // Se pregunta en cada nota (afinación e intérprete del sampler) y los blueprints se construyen enteros en cada
  // llamada: una entrada por género y canción basta (la `banda` de una cara de fusión cambia con la canción).
  const pistaDeVozCache = new Map();
  function pistaDeVozDe(genero) {
    const st = window.state || {};
    const clave = normalizar(genero) + '|' + String((st.autoComposerSongRecipe && st.autoComposerSongRecipe.name) || '')
      + '|' + String(st.autoComposerSongCounter || 0)
      // La jam le da pista de solista a la base mientras canta el invitado (JamSession.conPistaDelSolista): por etapa.
      + '|' + String((window.JamSession && window.JamSession.dirige() && window.JamSession.estado().etapa) || '');
    if (pistaDeVozCache.has(clave)) return pistaDeVozCache.get(clave);
    const pista = pistaDeVozSinCache(genero);
    if (typeof window.getAutoDjComposerTrackBlueprints !== 'function') return pista;   // aún sin blueprints: no fijar el 'lead' de respaldo
    if (pistaDeVozCache.size > 32) pistaDeVozCache.clear();
    pistaDeVozCache.set(clave, pista);
    return pista;
  }
  function pistaDeVozSinCache(genero) {
    const leerBlueprints = window.getAutoDjComposerTrackBlueprints;
    if (typeof leerBlueprints !== 'function') return 'lead';
    try {
      const pistas = leerBlueprints(normalizar(genero));
      if (!Array.isArray(pistas) || !pistas.length) return 'lead';
      const ids = new Set(pistas.map((pista) => String((pista && pista.id) || '').toLowerCase()));
      // En las bandas de guitarra la voz es guitar_lead, no instrument (que allí dobla): medido en rock + jazz,
      // el gancho ponía DOS voces de jazz. Orden: lead → guitar_lead → melody → instrument.
      // MELODY (2026-11-09, la jam): hiphop y afrobeats cantan en `melody` y no tienen `instrument`; la voz del alma
      // caía en una pista que no existe y el invitado no sonaba sobre esas bases.
      if (ids.has('lead')) return 'lead';
      if (ids.has('guitar_lead')) return 'guitar_lead';
      return ids.has('melody') ? 'melody' : 'instrument';
    } catch (e) { return 'lead'; }
  }

  /**
   * El género con el que se AFINA una pista: el de quien canta en ella. Los microtonos del maqam se
   * calculaban con el género primario (techno + arabic, 2026-10-06): el oud del alma tocaba su maqam en
   * temperamento igual sobre el techno, y sin el cuarto de tono el hijaz suena a «escala rara», no a
   * árabe. Devuelve null cuando la pista no es la voz del alma (el consumidor afina como siempre).
   */
  function generoDeAfinacionDe(trackId) {
    const r = actual();
    if (!r.activo) return null;
    const pista = String(trackId || '').toLowerCase();
    if (!pista || pista !== pistaDeVozDe(r.base)) return null;
    const generoDeLaVoz = generoDe('lead');
    return (generoDeLaVoz && generoDeLaVoz !== r.base) ? generoDeLaVoz : null;
  }

  /**
   * El género de la voz de ESTA pista (2026-10-06, house + arabic: la pista `lead` caía al banco de
   * frases de la BASE —«house-diva-rise» en supersaw— antes de llegar al n-gram del alma, porque el
   * contexto del enrutador llevaba el género de la base). Si el reparto da la voz a otro género y esta
   * es la pista de voz de la base, el contexto entero del lead habla ese género: banco de frases,
   * idioma, modelo e instrumento (el mapa ya lo hace). Vale para cualquier pareja. Si no, la base.
   */
  function generoDeLaVozEnPista(trackLower, generoDeLaBase) {
    if (window.VOZ_DEL_ALMA_EN_LA_BASE === false) return generoDeLaBase;
    const generoDeLaVoz = generoDe('lead');
    if (!generoDeLaVoz || generoDeLaVoz === generoDeLaBase) return generoDeLaBase;
    return String(trackLower || '').toLowerCase() === pistaDeVozDe(generoDeLaBase) ? generoDeLaVoz : generoDeLaBase;
  }

  /**
   * LAS MANOS DE QUIEN CANTA (2026-10-29, revisión de la mezcla tras «los violines de clásica con cuerda-volcanica suenan
   * nasales»). El compositor ya escribe la voz del alma con SU idioma (generoDeLaVozEnPista: el celta escribe cuts,
   * el árabe resbalones, el indio meend) y la afinación ya es la suya (generoDeAfinacionDe), pero el sampler decidía
   * los GESTOS de intérprete —colina del puente, cut de dedo, meend y kampita, resbalón del oud, vibrato de danza,
   * arco orquestal, scoop de viento— con el género primario: techno + celta tocaba los cuts del fiddle como rampas de
   * 120 ms (el «piu piu sintético» que se curó en celta el 09-11), y el violín de clásica solo tenía colina sobre
   * fusión (el arreglo de esa tarde iba por género). Este es el género con cuyas manos se toca cada pista:
   *   · fusión: el invitado del cruce en `brass` toca con las manos de su alma (CruceDeFusion.idiomaDelInvitadoEn);
   *   · mezcla: la pista de voz de la base y la `segunda_voz` (capas-del-alma.js) son del que canta;
   *   · lo demás, el género vivo. En minúsculas.
   */
  function generoDelInterpreteEn(trackId, generoVivo) {
    const vivo = normalizar(generoVivo);
    const pista = String(trackId || '').toLowerCase();
    const delInvitado = window.CruceDeFusion && typeof window.CruceDeFusion.idiomaDelInvitadoEn === 'function'
      ? window.CruceDeFusion.idiomaDelInvitadoEn(pista) : '';
    if (delInvitado) return delInvitado;
    const generoDeLaSegunda = pista === 'segunda_voz' ? generoDe('lead') : null;
    return normalizar(generoDeLaSegunda || generoDeLaVozEnPista(pista, vivo) || vivo);
  }

  /**
   * ¿La capa del alma es un BORDÓN modal? (2026-10-06, el color de la mezcla): si el reparto da la capa a
   * un género de bordón (arabic, indian…) y la base es otro, el pad de la base sostiene tónica y quinta
   * tenidas con su timbre. Es lo que colorea de árabe un pulso electrónico, antes que cualquier acorde.
   */
  const GENEROS_DE_BORDON = /^(arabic|maqam|oriental|andalusi|turkish|indian)$/;
  function elAlmaPoneBordon(generoDeLaBase) {
    if (!almaLlegaA('color')) return false;
    const capa = String(generoDe('capa') || '');
    return GENEROS_DE_BORDON.test(capa) && capa !== normalizar(generoDeLaBase);
  }

  /**
   * El RÓTULO del deslizador (2026-10-06, «el deslizador no dice qué hace»): la interfaz enseñaba «35 %»
   * y nada más, y una mezcla al 20 % parecía no hacer nada. Una frase corta al lado del porcentaje
   * dice quién lleva el pulso y qué pone el otro. Vacío sin mezcla.
   */
  function rotulo() {
    const r = actual();
    if (!r.activo) return '';
    // Lo que el alma pone DE VERDAD: la voz solo si el reparto se la da (con base cálida y alma de
    // máquina, la voz se queda en la base y la máquina pone sub, bombeo y bombo).
    const esMaquina = !!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function' && window.EdmEngine.isEdmGenre(r.alma));
    let que;
    if (r.nivel === 'color') que = 'da color';
    else if (r.nivel === 'escala') que = esMaquina ? 'pone sub y bombeo' : 'pone escala y color';
    else if (generoDe('lead') === r.alma) que = 'canta';
    else que = esMaquina ? 'pone la máquina' : 'pone escala y color';
    return r.base + ' lleva el pulso · ' + r.alma + ' ' + que;
  }

  function resumen() {
    const r = actual();
    if (!r.activo) return null;
    return r.base + ' (base) + ' + r.alma + ' (alma: ' + r.nivel + ')';
  }

  window.RepartoDePapeles = { actual, generoDe, almaLlegaA, pistaDeVozDe, generoDeAfinacionDe, generoDeLaVozEnPista, generoDelInterpreteEn, elAlmaPoneBordon, resumen, rotulo, contenerElCentro, laManoAbreLaMezcla, NIVELES, UMBRAL_DE_BASE };
})();
