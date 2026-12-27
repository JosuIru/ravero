/**
 * EL GESTO DE FINAL — cada canción elige CÓMO acaba (2026-11-03, PLAN-DIEZ 4.8).
 * ============================================================================
 * «Intros y codas compuestas, no solo fundidos». Hasta hoy todas las canciones de un género acababan
 * igual: la cadencia V→I de chord-moment, el ritardando −4/−8 % de run-bar, el tacet del último compás
 * y, encima, el «repertorio de finales» de la despedida, que era una regex por género (los clásicos
 * frenaban, el metal cortaba, el dub echaba el eco). Una canción de verdad acaba con UN gesto, y no
 * siempre el mismo: el gancho una última vez, la cadencia con ritardando, el golpe seco con la banda,
 * el final en pregunta sobre el V o el IV que deja con ganas, o el fundido donde el género lo usa.
 *
 * Aquí se decide, una vez por canción y con la semilla (mismo enlace ?n= → mismo final), entre los
 * gestos que el IDIOMA del género admite. Los que lo cumplen leen la decisión:
 *   · chord-moment.js       el último acorde: I, o el V / el IV de la pregunta (y el que lo prepara);
 *   · run-bar.js            el tempo y la energía: el ritardando frena más, el golpe y el fundido no
 *                           frenan, el golpe llega a tope, el fundido se apaga más, el dub echa el eco;
 *   · posarElLead (aquí)    la última nota del solista: la tónica si cierra, la raíz del acorde abierto
 *                           si pregunta; y en el gancho, la cabeza del tema en el penúltimo compás.
 * Un género que no está en la tabla (club, hipnóticos, rap) no elige: su final es la mezcla del DJ.
 *
 * El reloj del final es UNO: el del ciclo que sigue la banda (el mismo con el que chord-moment escribe
 * la cadencia). Ver relojDelCiclo.
 *
 *   window.GestoDeFinal.deLaCancion()               → { tipo, grado, nota } o null
 *   window.GestoDeFinal.compasesHastaElFinal(compas) → 0 en el último compás, 1 en el penúltimo…
 *   window.GestoDeFinal.posarElLead(clip)           → pasada de la cadena de acabado
 */
(function () {
  'use strict';

  // Gestos: `golpe` (la banda corta a tope, sin frenar), `ritardando` (cadencia que frena de verdad),
  // `gancho` (el tema una última vez y la tónica), `pregunta:V` / `pregunta:IV` (acaba abierto),
  // `desvanece` (fundido de radio: se apaga sin frenar), `eco` (el adiós del sound system).
  // Repetir un gesto en la lista lo hace más probable: el idioma manda más que el reparto.
  // La pregunta solo donde chord-moment escribe la cadencia final: en los géneros que excluye (ambient, newage,
  // chillout, lofi: GENEROS_SIN_MOMENTO) el último acorde lo pone otro reloj y no se puede garantizar (medido: un
  // ambient acabó en el IV y otro en el III).
  // OJO: chord-moment también calla en los hipnóticos y en blues; ahí no hay preguntas en la tabla.
  const REPERTORIO = {
    rock: ['golpe', 'gancho', 'pregunta:V', 'ritardando'],
    hardrock: ['golpe', 'gancho', 'pregunta:V'],
    grunge: ['golpe', 'gancho', 'pregunta:IV'],
    funkrock: ['golpe', 'gancho', 'pregunta:IV'],
    punk: ['golpe', 'golpe', 'gancho'],
    metal: ['golpe', 'golpe', 'gancho'],
    hardcore: ['golpe', 'golpe', 'gancho'],
    funk: ['golpe', 'gancho', 'pregunta:IV'],
    soul: ['ritardando', 'gancho', 'golpe', 'pregunta:IV'],
    gospel: ['ritardando', 'ritardando', 'gancho', 'golpe'],
    rnb: ['desvanece', 'gancho', 'ritardando', 'pregunta:IV'],
    disco: ['desvanece', 'gancho', 'golpe'],
    pop: ['desvanece', 'gancho', 'golpe', 'pregunta:V'],
    blues: ['ritardando', 'golpe', 'gancho'],
    country: ['ritardando', 'gancho', 'golpe'],
    jazz: ['ritardando', 'gancho', 'pregunta:IV', 'golpe'],
    gypsyswing: ['golpe', 'ritardando', 'gancho'],
    bossanova: ['ritardando', 'gancho', 'pregunta:IV', 'desvanece'],
    latin: ['golpe', 'gancho', 'ritardando'],
    salsa: ['golpe', 'golpe', 'gancho'],
    ska: ['golpe', 'gancho', 'eco'],
    reggae: ['eco', 'gancho', 'golpe', 'desvanece'],
    raggamuffin: ['eco', 'golpe'],
    dubstep: ['eco'],
    jungle: ['eco'],
    gabber: ['golpe'],
    asiandub: ['eco', 'desvanece'],
    classical: ['ritardando', 'ritardando', 'gancho', 'pregunta:V'],
    orchestral: ['ritardando', 'gancho', 'pregunta:V'],
    cinematic: ['ritardando', 'pregunta:V', 'desvanece', 'gancho'],
    medieval: ['ritardando', 'gancho'],
    acustico: ['ritardando', 'gancho', 'golpe', 'pregunta:V'],
    celtic: ['golpe', 'gancho', 'ritardando'],
    flamenco: ['golpe'],   // el remate en el «1»: applyFlamencoDrums escribe su patrón
    newage: ['desvanece', 'gancho'],
    ambient: ['desvanece', 'gancho'],
    chillout: ['desvanece', 'gancho'],
    lofi: ['desvanece', 'gancho'],
  };
  // El grado del acorde final y el intervalo (desde la tónica) de la última nota del solista.
  const FORMA_DEL_GESTO = {
    'pregunta:V': { grado: 7, gradoQuePrepara: 5, nota: 7 },
    'pregunta:IV': { grado: 5, gradoQuePrepara: 0, nota: 5 },
  };
  const CIERRA = { grado: 0, gradoQuePrepara: 7, nota: 0 };
  const SOLISTAS = /^(lead|melody|guitar_lead)$/;
  const PASOS_DEL_GANCHO = 4;   // la cabeza del tema: hasta cuatro notas, lo que se reconoce
  let memoria = { clave: null, gesto: null };

  function elegir(genero, cancion, hayQuienCante = true) {
    const lista = REPERTORIO[String(genero || '').toLowerCase()];
    if (!lista) return null;
    const indice = window.Semillas
      ? window.Semillas.indiceEstable(`${String(genero).toLowerCase()}|gesto-de-final|${cancion}`, lista.length)
      : Math.abs(Math.round(Number(cancion) || 0)) % lista.length;
    // Sin solista no hay quien cante el gancho (medido: reggae «lovers» lleva el Rhodes en keys y ninguna voz):
    // cede el sitio al siguiente gesto de la lista.
    const opciones = hayQuienCante ? lista : lista.filter((gesto) => gesto !== 'gancho');
    if (!opciones.length) return null;
    const tipo = opciones[indice % opciones.length];
    return { tipo, ...(FORMA_DEL_GESTO[tipo] || CIERRA) };
  }

  function deLaCancion() {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const cancion = Math.abs(Math.round(Number(st.autoComposerSongCounter) || 0));
    const hayQuienCante = Object.keys(st.channels || {}).some((pista) => SOLISTAS.test(pista));
    const clave = `${genero}|${cancion}|${hayQuienCante}`;
    if (memoria.clave !== clave) memoria = { clave, gesto: elegir(genero, cancion, hayQuienCante) };
    st.autoComposerGestoDeFinal = memoria.gesto ? memoria.gesto.tipo : null;
    return memoria.gesto;
  }

  /**
   * El reloj del ciclo que sigue la banda: su largo efectivo y el compás donde empezó. Ciclo EFECTIVO
   * (lo publica apply-macro-structure): en electrónicos el real es 48 (short-songs) aunque el total puro
   * diga 64 — calcular sobre el puro colocaba el final en compases que JAMÁS suenan (medido en vivo).
   * La base (r175, reloj canónico) es la del ciclo, que el reloj unificado replanta en cada frontera de
   * canción: sin ella el final derivaba tras la primera canción.
   */
  function relojDelCiclo() {
    if (typeof window.getAutoComposerMacroTotalBars !== 'function') return null;
    const cicloEfectivo = Number(window.state?.autoComposerEffectiveCycleBars);
    const totalBars = Math.max(1, (Number.isFinite(cicloEfectivo) && cicloEfectivo > 0)
      ? cicloEfectivo
      : Number(window.getAutoComposerMacroTotalBars()) || 0);
    const inicioCicloBar = (typeof window.getAutoComposerCycleClock === 'function')
      ? (window.getAutoComposerCycleClock().startBar || 0) : 0;
    return { totalBars, inicioCicloBar };
  }

  function compasesHastaElFinal(compasAbsoluto) {
    const reloj = relojDelCiclo();
    if (!reloj || reloj.totalBars < 8) return null;
    const enCiclo = ((((Math.round(Number(compasAbsoluto) || 0) - reloj.inicioCicloBar) % reloj.totalBars) + reloj.totalBars) % reloj.totalBars);
    return reloj.totalBars - 1 - enCiclo;
  }

  const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
  // La altura más cercana con la clase pedida; a igual distancia, hacia abajo (el final se posa).
  function alturaConClase(desde, claseBuscada) {
    for (let distancia = 0; distancia <= 6; distancia += 1) {
      if (clase(desde - distancia) === claseBuscada) return desde - distancia;
      if (clase(desde + distancia) === claseBuscada) return desde + distancia;
    }
    return desde;
  }

  /**
   * LA ÚLTIMA NOTA DEL SOLISTA. Antes del registro negociado (que mueve octavas, no clases): la última nota
   * que el solista ataca en los dos compases del acorde final pasa a la clase que el gesto pide —la tónica
   * si cierra, la raíz del V o del IV si pregunta—, a la altura más cercana. Si el solista descansa en el
   * final, no se le inventa una nota. En el gancho, el penúltimo compás canta la cabeza del tema (la que el
   * oyente lleva oyendo toda la canción) y el último se posa en la tónica, tenida.
   */
  function posarElLead(clip) {
    if (!clip || !SOLISTAS.test(String(clip.trackId || '').toLowerCase())) return false;
    const gesto = deLaCancion();
    if (!gesto || !window.FuerteEsAcorde) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes)) return false;
    const pasosPorCompas = window.STEPS || 16;
    const inicio = Math.round(Number(clip.startBar) || 0);
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 0)
      || Math.ceil(Math.max(pasosPorCompas, ...midiClip.notes.map((nota) => (Number(nota.startStep) || 0) + 1)) / pasosPorCompas));
    let penultimo = -1;
    let ultimo = -1;
    // El final se busca en el reloj de la canción (12-25): el compás del clip es el de la ventana del arreglo, y desde la
    // segunda canción la última nota se posaba en un compás cualquiera y el final de verdad se quedaba sin posar.
    const inicioMusical = window.UtilesDeClipMidi?.compasMusicalDelClip?.(clip) ?? inicio;
    for (let compas = 0; compas < compases; compas += 1) {
      const restan = compasesHastaElFinal(inicioMusical + compas);
      if (restan === 1) penultimo = compas;
      if (restan === 0) ultimo = compas;
    }
    if (penultimo < 0 && ultimo < 0) return false;
    const escala = window.FuerteEsAcorde.escalaViva();
    if (!escala) return false;
    const claseFinal = clase(escala.tonica + gesto.nota);
    const tema = gesto.tipo === 'gancho' && typeof window.songThemeInfo === 'function' ? (window.songThemeInfo() || {}).tema : null;
    if (tema && Array.isArray(tema.deltas) && Array.isArray(tema.startsRel) && penultimo >= 0 && ultimo >= 0) {
      return cantarElGancho(clip, midiClip, tema, escala, claseFinal, penultimo, ultimo, inicio);
    }
    // El clip que no llega al último compás no se toca: su última nota no es la de la canción.
    if (ultimo < 0) return false;
    const desde = (penultimo < 0 ? ultimo : penultimo) * pasosPorCompas;
    const enElFinal = midiClip.notes.filter((nota) => (Number(nota.startStep) || 0) >= desde);
    if (!enElFinal.length) return false;
    const ultima = enElFinal.reduce((tardia, nota) => ((Number(nota.startStep) || 0) >= (Number(tardia.startStep) || 0) ? nota : tardia));
    const antes = Math.round(Number(ultima.pitch));
    ultima.pitch = alturaConClase(antes, claseFinal);
    return ultima.pitch !== antes;
  }

  function cantarElGancho(clip, midiClip, tema, escala, claseFinal, penultimo, ultimo, inicio) {
    const pasosPorCompas = window.STEPS || 16;
    const desde = penultimo * pasosPorCompas;
    const hasta = (ultimo + 1) * pasosPorCompas;
    // En la tesitura que el solista ya usa en este clip; sin notas, una octava sobre la tónica.
    const propias = midiClip.notes.map((nota) => Math.round(Number(nota.pitch))).filter(Number.isFinite).sort((a, b) => a - b);
    const centro = propias.length ? propias[Math.floor(propias.length / 2)] : escala.tonica + 12;
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const tonicaCercana = alturaConClase(centro, clase(escala.tonica));
    const cuadrar = (altura) => (typeof window.quantizeToGenreScale === 'function' && Array.isArray(intervalos) && intervalos.length
      ? window.quantizeToGenreScale(Math.round(altura), tonicaCercana, intervalos) : Math.round(altura));
    const crear = (altura, paso, duracion, fuerza) => (typeof window.createMidiNote === 'function'
      ? window.createMidiNote(altura, paso, duracion, fuerza)
      : { pitch: altura, startStep: paso, durationSteps: duracion, velocity: fuerza, selected: false });
    const cabeza = [];
    let paseo = tonicaCercana;
    const largo = Math.min(PASOS_DEL_GANCHO, tema.startsRel.length);
    for (let indice = 0; indice < largo; indice += 1) {
      if (indice > 0) paseo += Number(tema.deltas[indice - 1]) || 0;
      const paso = desde + (Number(tema.startsRel[indice]) - Number(tema.startsRel[0]));
      if (!(paso >= desde && paso < desde + pasosPorCompas)) break;
      cabeza.push(crear(cuadrar(paseo), paso, Math.max(2, Number(tema.dursSteps?.[indice]) || 2), 88));
    }
    if (!cabeza.length) return false;
    // La llegada: el primer tiempo del último compás, tenida hasta el final, en la clase que pide el gesto.
    const llegada = crear(alturaConClase(Math.round(cabeza[cabeza.length - 1].pitch), claseFinal), ultimo * pasosPorCompas, pasosPorCompas, 92);
    midiClip.notes = midiClip.notes
      .filter((nota) => !((Number(nota.startStep) || 0) >= desde && (Number(nota.startStep) || 0) < hasta))
      .concat(cabeza, [llegada]);
    // La voz del gancho se oye aunque el director la tenga descansando en el outro: run-bar abre el fader
    // de las ventanas de cita (vozDeLaCita), igual que en la cita de la intro.
    const ventanas = window.__songThemeRepriseBars || (window.__songThemeRepriseBars = []);
    const pista = String(clip.trackId).toLowerCase();
    const desdeCompas = inicio + penultimo;
    if (!ventanas.some((ventana) => ventana.track === pista && ventana.desde === desdeCompas && ventana.fase === 'gancho-final')) {
      ventanas.push({ track: pista, desde: desdeCompas, hasta: inicio + ultimo + 1, fase: 'gancho-final' });
      if (ventanas.length > 12) ventanas.splice(0, ventanas.length - 12);
    }
    return true;
  }

  window.GestoDeFinal = { REPERTORIO, elegir, deLaCancion, relojDelCiclo, compasesHastaElFinal, posarElLead };
})();
