/**
 * LOS ACORDES SIN TERCERA — el acorde de dark, hueco y con roce (2026-12-12)
 * ============================================================================
 * El usuario: «los fraseos, las composiciones, ¿suenan como alegres?… no quiero
 * que suene alegre, tiene que sonar oscuro». Medido con el lector caracter-de-la-musica en seis canciones: la escala
 * es oscura (frigia, menor armónica), pero la pista de acordes daba TRES golpes de tríada por compás en síncopa
 * (pasos 2-5-8, o 0-4-8), nueve notas por compás en todas las caras, y la mitad de esas tríadas eran MAYORES (el ♭II, el
 * ♭III y el ♭VI de la frigia son mayores). Tríada mayor a golpes sincopados es lo que el oído llama alegre.
 * Aquí el acorde de dark deja de bailar y deja de ser mayor:
 *   · conserva sus golpes (12-12 noche: tenido en un solo ataque, el usuario lo oyó «sordo, sin fuerza» y le gusta
 *     bailable): el ritmo es el suyo, lo que cambia es lo que suena en cada golpe;
 *   · sin tercera: quinta hueca, ni mayor ni menor;
 *   · y, si la escala tiene una nota a un semitono de la raíz o de la quinta, entra pegada a ella: el roce.
 * Idempotente (las notas llevan __tenebre). Vuelta atrás: MiedoDeDark.ajustes.acordesTenidos = false.
 * Lo llama MiedoDeDark.gritar (miedo-de-dark.js), de quien cuelga: window.MiedoDeDark.acordes. PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const clase = (valor) => (((Math.round(Number(valor)) % 12) + 12) % 12);

  function clasesDeLaEscalaViva() {
    const estado = window.state || {};
    const escala = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Array.isArray(escala) || escala.length < 5 || !Number.isFinite(tonica)) return null;
    return new Set(escala.map((intervalo) => clase(tonica + intervalo)));
  }

  /** La raíz de un acorde por sus clases de altura: la nota que tiene otra una quinta (justa, disminuida o aumentada) encima. */
  function raizDelAcorde(alturas) {
    const clases = new Set(alturas.map(clase));
    for (const quinta of [7, 6, 8]) {
      const raiz = alturas.find((altura) => clases.has(clase(altura + quinta)));
      if (raiz !== undefined) return { raiz: clase(raiz), quinta: clase(raiz + quinta) };
    }
    return null;
  }

  // CADA BLOQUE ESTRENA ALGO (2026-12-13, vara de desarrollo: COLA-RECICLADA, «50 compases con notas sin estrenar nada»). La
  // progresión son cuatro acordes que dan vueltas, y está bien que lo sean; lo que cambia cada ocho compases es CÓMO se
  // doblan: la raíz arriba, la quinta arriba, el roce arriba, la raíz abajo, en las dieciséis combinaciones que da el
  // número de bloque. El golpe es el mismo; su peso y su altura, no.
  const COMPASES_DEL_BLOQUE = 8;
  function dobladosDelBloque(bloque) {
    return { raizArriba: Boolean(bloque & 1), quintaArriba: Boolean(bloque & 2), roceArriba: Boolean(bloque & 4), raizAbajo: Boolean(bloque & 8) };
  }

  function tenebrizarAcordes(midiClip, clip) {
    if (window.MiedoDeDark && window.MiedoDeDark.ajustes.acordesTenidos === false) return false;
    const pasosPorCompas = Number(window.STEPS) || 4 * 4;
    const notas = midiClip.notes.filter(Boolean);
    if (!notas.length || notas.every((nota) => nota.__tenebre)) return false;
    const escala = clasesDeLaEscalaViva();
    const porCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(nota);
    }
    const tenidas = [];
    const primerCompasDelClip = Math.round(Number(clip && clip.startBar) || 0);
    for (const [compas, delCompas] of porCompas) {
      const doblados = dobladosDelBloque(Math.floor((primerCompasDelClip + compas) / COMPASES_DEL_BLOQUE));
      // Cada golpe del compás conserva su sitio y su duración (el ritmo es lo que se baila); cambia lo que suena en él.
      const porAtaque = new Map();
      for (const nota of delCompas) {
        const paso = Number(nota.startStep) || 0;
        if (!porAtaque.has(paso)) porAtaque.set(paso, []);
        porAtaque.get(paso).push(nota);
      }
      for (const ataque of porAtaque.values()) {
        const acorde = raizDelAcorde(ataque.map((nota) => Math.round(Number(nota.pitch))));
        const hueco = acorde ? ataque.filter((nota) => [acorde.raiz, acorde.quinta].includes(clase(nota.pitch))) : ataque;
        for (const nota of hueco) {
          tenidas.push({ ...nota, __tenebre: true });
          const esLaRaiz = acorde && clase(nota.pitch) === acorde.raiz;
          if (esLaRaiz && doblados.raizArriba) tenidas.push({ ...nota, pitch: Math.round(Number(nota.pitch)) + 12, __tenebre: true });
          if (esLaRaiz && doblados.raizAbajo) tenidas.push({ ...nota, pitch: Math.round(Number(nota.pitch)) - 12, __tenebre: true });
          if (acorde && !esLaRaiz && doblados.quintaArriba) tenidas.push({ ...nota, pitch: Math.round(Number(nota.pitch)) + 12, __tenebre: true });
        }
        if (!acorde || !escala || !hueco.length) continue;
        // El roce: la nota de la escala a un semitono de la raíz o de la quinta, pegada a la más grave que la tenga.
        const grave = hueco.slice().sort((una, otra) => una.pitch - otra.pitch);
        for (const apoyo of grave) {
          const vecina = [1, -1].find((semitono) => escala.has(clase(apoyo.pitch + semitono)) && ![acorde.raiz, acorde.quinta].includes(clase(apoyo.pitch + semitono)));
          if (vecina === undefined) continue;
          tenidas.push({ ...apoyo, pitch: Math.round(Number(apoyo.pitch)) + vecina + (doblados.roceArriba ? 12 : 0), velocity: Math.max(1, Math.round((Number(apoyo.velocity) || 80) * 0.8)), __tenebre: true });
          break;
        }
      }
    }
    midiClip.notes = tenidas.sort((una, otra) => (Number(una.startStep) || 0) - (Number(otra.startStep) || 0));
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    return true;
  }

  // EL ZUMBIDO (2026-12-13, «me refiero más a la composición»): el colchón de dark seguía los acordes y saltaba de octava
  // entre compás y compás (salto medio 8-10 semitonos). Un colchón de terror no se mueve: es un pedal. Aquí cada compás
  // es el mismo: la tónica grave, su quinta y la nota de la escala que está a un semitono de una de las dos, tenidas el
  // compás entero. La armonía se mueve por encima; el suelo no. Idempotente (las notas llevan __zumbido).
  const SUELO_DEL_ZUMBIDO = 36;

  const DO_3 = 48;   // por debajo, dos notas a un semitono son barro (lector barro-grave)
  function zumbar(clip, midiClip) {
    if (window.MiedoDeDark && window.MiedoDeDark.ajustes.acordesTenidos === false) return false;
    const plantilla = midiClip.notes.find(Boolean);
    const escala = clasesDeLaEscalaViva();
    const estado = window.state || {};
    let tonica = Math.round(Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0));
    if (!plantilla || !escala || !Number.isFinite(tonica) || midiClip.notes.every((nota) => !nota || nota.__zumbido)) return false;
    while (tonica < SUELO_DEL_ZUMBIDO) tonica += 12;
    while (tonica >= SUELO_DEL_ZUMBIDO + 12) tonica -= 12;
    const alturas = [tonica, tonica + 7];
    const conRoce = alturas.find((altura) => escala.has(clase(altura + 1)));
    // El roce, una octava arriba si abajo embarra. Antes solo se subía el de la tónica, y el de la QUINTA se quedaba pegado
    // a ella bajo el Do3 (12-14, revisión de dark: dark industrial con sol2 y la♭2 tenidos la canción entera, barro-grave en
    // 63 de 63 compases). Por encima del Do3 el semitono ya raspa sin enturbiar.
    if (conRoce !== undefined) alturas.push(conRoce + 1 + (conRoce + 1 < DO_3 ? 12 : 0));
    const pasosPorCompas = Number(window.STEPS) || 4 * 4;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const notas = [];
    for (let indice = 0; indice < compases; indice += 1) {
      for (const altura of alturas) notas.push({ ...plantilla, pitch: altura, startStep: indice * pasosPorCompas, durationSteps: pasosPorCompas, __zumbido: true });
    }
    midiClip.notes = notas;
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    return true;
  }

  if (window.MiedoDeDark) window.MiedoDeDark.acordes = { tenebrizar: tenebrizarAcordes, zumbar, raizDelAcorde };
})();
