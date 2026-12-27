/**
 * LA CARTA DE LA CANCIÓN — qué idea cuenta el cuerpo de ESTA canción, y dónde (2026-10-15).
 * ============================================================================
 * docs/PLAN-IDEA-POR-CANCION-2026-10-15.md. La baraja (baraja-de-sorpresas.js) reparte una idea del cuerpo por
 * canción, con memoria; el plan (plan-de-cancion.js) programa sus eventos. Aquí, entre los dos, lo que es de la
 * carta y de nadie más:
 *
 *  · I2 · ¿CABE? Que ESTA forma pueda contar la idea repartida: sin segundo pico no hay viaje ni voz invitada, sin
 *    sección larga no hay tropiezo. La que no cabe cede al golpe si hay pico donde darlo; si no, el cuerpo va recto.
 *  · I3 · ¿DÓNDE? Golpe, cruce, escalofrío y timbre viven en el ÚLTIMO pico, una vez (el primer drop es de la carta
 *    de llegada); viaje y voz, en el segundo. Con un solo pico y una llegada que es evento (vacío, voz, parada, falso
 *    drop), lo que suena en la entrada del pico la pisaría: escalofrío y cruce no caben; golpe y timbre se apartan
 *    una frase.
 *  · I4 · EL TIMBRE DE UNA VEZ: una frase del tema, en el último pico, la canta un instrumento que no suena en
 *    ningún otro momento de la canción. Bancos reales fuera de la paleta de club y de su voz invitada, curados por
 *    género (la marimba en un house, el erhu en un trance). El arco de espacio, la otra idea de I4, vive en
 *    arco-de-espacio.js; aquí solo se decide si cabe.
 *
 * Namespace único: window.CartaDeLaCancion = { ideaQueCabe, picoDeLaIdea, timbreUnico, llegadaQueEsEvento,
 * COMPASES_ENTRE_IDEAS, TIMBRES_DE_UNA_VEZ }.
 */
(function () {
  'use strict';

  const COMPASES_ENTRE_IDEAS = 8;   // una frase de club: dos ideas más cerca se tapan
  const COMPASES_DEL_TIMBRE = 8;
  // I6: banda, urbano y atmósferas también (mundo no: los timbres ajenos son lo único que su idioma no admite).
  // Ninguna lista lleva el invitado del género (pop sax, soul trompeta, rock piano…): la voz invitada es otra idea.
  const DE_CANCION = ['celesta', 'vibraphone', 'harp', 'tubular-bells', 'french-horn', 'flute'];
  const DE_GROOVE = ['vibraphone', 'marimba', 'flute', 'celesta', 'kalimba'];
  const URBANOS = ['kalimba', 'flute', 'harp', 'musicbox', 'erhu', 'celesta'];
  const ATMOSFERICOS = ['celesta', 'musicbox', 'tubular-bells', 'harp', 'kalimba', 'hang'];
  // Orquesta: colores de la propia orquesta que esa pieza no usa (los que ya suenan se filtran en timbresLibres).
  const ORQUESTALES = ['celesta', 'harp', 'tubular-bells', 'french-horn', 'vibraphone'];   // sin flauta: la orquesta ya lleva la travesera
  const TIMBRES_DE_UNA_VEZ = Object.freeze({
    house: ['vibraphone', 'marimba', 'flute', 'kalimba', 'harp', 'celesta'],
    deephouse: ['vibraphone', 'marimba', 'flute', 'kalimba', 'harp', 'erhu'],
    techhouse: ['marimba', 'kalimba', 'vibraphone', 'hang', 'flute'],
    trance: ['harp', 'erhu', 'dantranh', 'tubular-bells', 'ocarina', 'celesta'],
    edm: ['musicbox', 'kalimba', 'hang', 'celesta', 'ocarina', 'french-horn'],
    pop: DE_CANCION, acustico: DE_CANCION, soul: DE_CANCION, rnb: DE_CANCION, gospel: DE_CANCION, country: DE_CANCION, blues: DE_CANCION,
    rock: ['tubular-bells', 'french-horn', 'celesta'], hardrock: ['tubular-bells', 'french-horn'], funkrock: DE_GROOVE,
    funk: DE_GROOVE, disco: DE_GROOVE, reggae: DE_GROOVE, ska: DE_GROOVE, afrobeats: DE_GROOVE, latin: DE_GROOVE, salsa: DE_GROOVE,
    jazz: ['vibraphone', 'flute', 'harp'], bossanova: ['vibraphone', 'harp', 'celesta'],
    hiphop: URBANOS, trap: URBANOS, drill: URBANOS, reggaeton: URBANOS,
    ambient: ATMOSFERICOS, newage: ATMOSFERICOS, chillout: ATMOSFERICOS, lofi: ATMOSFERICOS,
    classical: ORQUESTALES, orchestral: ORQUESTALES, cinematic: ORQUESTALES,
  });
  // La voz que canta la frase del timbre: el lead, salvo donde no lo hay (ambient canta en `instrument`, los urbanos
  // en `melody`, el hook — medido en el arnés el 10-15: su `lead` no toca en el pico).
  const PISTA_DEL_TIMBRE = { ambient: 'instrument', hiphop: 'melody', trap: 'melody', drill: 'melody', reggaeton: 'melody' };
  // En banda la voz que canta es `lead` o `guitar_lead` según el género y la cara (medido el 10-15: rock, soul y jazz
  // cantan en guitar_lead; pop, country y funk en lead). Un invitado del plan toma las dos: suena la que cante.
  // La banda, de la fuente de siempre (isBandGenre), más las tres que comparten su forma (como en la baraja).
  const BANDA_TAMBIEN = /^(acustico|disco|afrobeats)$/;
  function pistasQueCantan(genero, pista) {
    const clave = String(genero || '').toLowerCase();
    const esBanda = (typeof window.isBandGenre === 'function' && window.isBandGenre(clave)) || BANDA_TAMBIEN.test(clave);
    if (esBanda && /^(lead|guitar_lead)$/.test(pista)) return ['lead', 'guitar_lead'];
    return [pista];
  }

  // Solo bancos que NINGUNA pista del género usa: si otra ya lo toca, el timbre «sin unísono» lo cambia por otro
  // (medido en hiphop: la flauta, que es su lead, salía fm-bell) y además ya no sería de una vez.
  function timbresLibres(genero) {
    const delGenero = Object.values((window.GENRE_TRACK_INSTRUMENTS || {})[genero] || {}).map((banco) => String(banco || '').toLowerCase());
    return (TIMBRES_DE_UNA_VEZ[genero] || []).filter((banco) => !delGenero.includes(banco));
  }

  const bancoFijadoPorCancion = new Map();
  const picosDe = (segmentos) => segmentos.filter((s) => /^(peak|drop|final)$/.test(s.key));
  const largoDel = (pico) => (pico ? pico.hasta - pico.desde + 1 : 0);

  // ¿La carta de llegada de esta canción es un EVENTO en la primera llegada? (las demás reparten su gesto por
  // todos los drops y no ocupan un sitio propio).
  function llegadaQueEsEvento() {
    const carta = window.BarajaDeSorpresas && typeof window.BarajaDeSorpresas.cartaDeClub === 'function'
      ? window.BarajaDeSorpresas.cartaDeClub() : null;
    return Boolean(carta && /^(vacio|voz|parada|falso-drop)$/.test(carta.nombre));
  }

  // Un solo pico, y la llegada lo ocupa con su evento: lo que suene en la entrada del pico la pisaría.
  function comparteElPicoConLaLlegada(segmentos) {
    return picosDe(segmentos).length < 2 && llegadaQueEsEvento();
  }

  /** La idea del cuerpo que esta forma puede contar, o null si el género no juega la carta. */
  function ideaQueCabe({ genero, segmentos, receta, contador, sinBateria, tieneInvitado }) {
    const sorteada = window.BarajaDeSorpresas && typeof window.BarajaDeSorpresas.ideaDelCuerpo === 'function'
      ? window.BarajaDeSorpresas.ideaDelCuerpo(contador, genero) : null;
    if (!sorteada) return null;
    // LA CARA PUEDE TRAER SU IDEA (2026-12-05, metalcore): su carta pide el breakdown a medio tiempo antes del último
    // estribillo en TODAS las canciones —es lo que define al estilo— y la baraja solo se lo daba cuando tocaba.
    const repartida = (receta && typeof receta.ideaDelCuerpo === 'string' && receta.ideaDelCuerpo) || sorteada;
    const picos = picosDe(segmentos);
    const ultimoPico = picos[picos.length - 1];
    const comparte = comparteElPicoConLaLlegada(segmentos);
    const hayGolpe = !sinBateria && Boolean(ultimoPico)
      && largoDel(ultimoPico) >= (comparte ? COMPASES_ENTRE_IDEAS + 4 : 12);
    const haySegundoPico = picos.length >= 2;
    const cabe = {
      golpe: hayGolpe,
      tropiezo: window.RIFF_QUE_TROPIEZA !== false
        && segmentos.some((s) => /^(groove|build)$/.test(s.key) && s.hasta - s.desde + 1 >= 16),
      viaje: typeof window.planTonalPuedeViajar === 'function'
        ? window.planTonalPuedeViajar(genero, haySegundoPico) : (haySegundoPico && window.MODULACION_SEGUNDO_PICO !== false),
      // I6: el evento único va en la entrada fuerte al clímax: hace falta un pico.
      unico: Boolean(ultimoPico) && window.EVENTO_UNICO !== false,
      voz: haySegundoPico && Boolean(tieneInvitado),
      escalofrio: Boolean(window.Escalofrio?.IDIOMA_POR_GENERO?.[genero]) && !(receta && receta.escalofrio === false) && !comparte,
      cruce: Boolean(window.IdiomasCruzados?.puedeCruzar?.(genero)) && !comparte,
      // El arco necesita una forma con algo que recorrer (entrada, cuerpo y un pico).
      // Y no donde la sala ya la conduce otro (2026-11-08): en trance el espectáculo mueve el mismo nodo toda la canción y el
      // arco no llegaba a sonar —trance:vocal salía con su idea muda en el censo y sin idea propia—.
      arco: Boolean(ultimoPico) && segmentos.length >= 3 && window.ARCO_DE_ESPACIO !== false
        && !window.ArcoDeEspacio?.trance?.conduceLaSala?.(genero),
      timbre: Boolean(ultimoPico && timbresLibres(genero).length)
        && largoDel(ultimoPico) >= (comparte ? COMPASES_ENTRE_IDEAS * 2 : COMPASES_DEL_TIMBRE),
      // Las dos de metal (2026-11-12): el breakdown vive en el último pico como el golpe; el doble bombo, al final de un verso.
      breakdown: hayGolpe,
      'doble-bombo': !sinBateria && Boolean(ultimoPico) && segmentos.some((s) => /^(groove|verse)$/.test(s.key) && s.hasta - s.desde + 1 >= 8),
      'sin-gesto': true,
    };
    if (cabe[repartida]) return repartida;
    // La que no cabe cede al golpe; sin batería (atmósferas), al arco, que es su idea natural — antes de ir recto.
    if (hayGolpe) return 'golpe';
    return cabe.arco && sinBateria ? 'arco' : 'sin-gesto';
  }

  /** El pico donde vive la idea (null si no vive en un pico: tropiezo, arco, sin-gesto). */
  function picoDeLaIdea(idea, segmentos) {
    const picos = picosDe(segmentos);
    if (!picos.length) return null;
    if (idea === 'viaje' || idea === 'voz') return picos[1] || null;
    if (idea === 'golpe' || idea === 'breakdown' || idea === 'cruce' || idea === 'escalofrio' || idea === 'timbre') return picos[picos.length - 1];
    return null;
  }

  /** El timbre de una vez: { track, banco, desde, hasta } en el último pico (y precarga el banco), o null. */
  function timbreUnico({ ideaPico, genero, segmentos, sorteo }) {
    if (!ideaPico) return null;
    const lista = timbresLibres(genero);
    if (!lista.length) return null;
    // El banco se fija UNA vez por canción: si la forma se reajusta y el plan se reconstruye, la ventana sigue al
    // pico nuevo pero el instrumento no cambia (si no, sería «de una vez» con dos instrumentos).
    const claveDeCancion = `${genero}|${Math.abs(Number(sorteo) || 0)}`;
    if (!bancoFijadoPorCancion.has(claveDeCancion)) bancoFijadoPorCancion.set(claveDeCancion, lista[Math.abs(Number(sorteo) || 0) % lista.length]);
    if (bancoFijadoPorCancion.size > 64) bancoFijadoPorCancion.delete(bancoFijadoPorCancion.keys().next().value);
    const desde = ideaPico.desde + (comparteElPicoConLaLlegada(segmentos) ? COMPASES_ENTRE_IDEAS : 0);
    const pistaDelTimbre = PISTA_DEL_TIMBRE[genero] || 'lead';
    const timbre = { track: pistaDelTimbre, tracks: pistasQueCantan(genero, pistaDelTimbre), banco: bancoFijadoPorCancion.get(claveDeCancion),
      desde, hasta: Math.min(ideaPico.hasta, desde + COMPASES_DEL_TIMBRE - 1) };
    try {
      const reales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      if (Object.prototype.hasOwnProperty.call(reales, timbre.banco) && typeof window.preloadInstrumentBanks === 'function') {
        const carga = window.preloadInstrumentBanks([timbre.banco]);
        if (carga && typeof carga.catch === 'function') carga.catch(() => {});
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'CartaDeLaCancion.precargaTimbreUnico'); }
    return timbre;
  }

  window.CartaDeLaCancion = { ideaQueCabe, picoDeLaIdea, timbreUnico, llegadaQueEsEvento, pistasQueCantan, COMPASES_ENTRE_IDEAS, TIMBRES_DE_UNA_VEZ };
})();
