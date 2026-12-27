/**
 * LA HERENCIA DEL RELEVO — el tema y la progresión cruzan el relevo de mezcla (2026-11-17)
 * ============================================================================
 * El usuario: «conserva también el tema y la progresión en el relevo». Al soltar el deslizador de mezcla por encima
 * del 50 % (src/ui/relevo-de-mezcla.js) la base cambia de género, y eso para el sorteo es una canción nueva: cara,
 * timbres, batería y bajo nuevos —eso ES el relevo—, pero también tema y acordes nuevos, que es lo que hacía que
 * sonara a otra canción. Aquí la canción de la base nueva hereda de la que sonaba:
 *   · EL TEMA: la partitura de la canción (PartituraDeCancion, en grados de escala) pasa tal cual y se canta sobre la
 *     escala de la base nueva (PartituraDeCancion.heredarTema).
 *   · LA PROGRESIÓN: los acordes que SONABAN —la raíz por compás de los clips de los últimos compases, la escribiera
 *     la familia que la escribiera: banda, plan de frase o tabla modal— se repiten con su mismo período, por el
 *     gancho que ya siguen todas las familias (AlineacionExterna, fuente 'relevo', la de menos prioridad: el modo
 *     conjunto y tocar encima mandan sobre ella). Una raíz que no esté en la escala nueva se lleva a su nota más
 *     cercana. Si sonaba un pedal (un acorde en más del 60 % de los compases), no hay progresión que heredar y la
 *     base nueva trae la suya — salvo entre dos hipnóticos, donde el pedal es el idioma de los dos y se conserva.
 * Las dos herencias las adopta la primera canción de OTRO género y mueren con ella: la siguiente nace limpia.
 *
 * Medido con el arnés (rock → industrial en el compás 40): La Re Si Mi La Re Mi La antes y después, con el bajo y el
 * stab de industrial; el tema, idéntico grado a grado. Diagnóstico: window.HerenciaDelRelevo.estado().
 */
(function () {
  'use strict';

  let ultimaHerencia = null;   // diagnóstico: { tema, progresion } de lo que se dejó en el último relevo

  function compasActual() {
    const st = window.state || {};
    return Math.floor((Number(st.playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
  }

  const clase = (nota) => ((Math.round(nota) % 12) + 12) % 12;
  const PERIODOS_DE_PROGRESION = [4, 8, 12, 16];   // el blues de doce cabe; lo demás son frases de cuatro
  const COMPASES_DE_MEMORIA = 32;
  // Los géneros cuyo pedal es el idioma: la misma lista que deja sin cadencia impuesta a la progresión congelada
  // (refresh-managed-clip-midi.js, imponerCadenciaAlPeriodo).
  const HIPNOTICOS = /^(techno|minimal|hardtechno|industrial|dark|darkpsy|acid|gabber|hardcore|goa|psytrance|dub)$/;
  const PARTE_QUE_HACE_UN_PEDAL = 0.6;   // un acorde en más de esta parte de los compases: no es una progresión que heredar
  const PISTAS_DE_BAJO = /bass|bajo/;
  // { deGenero, periodo, desplazamientos (semitonos desde la tónica, por compás módulo período), cancion, genero }
  let progresionHeredada = null;

  function tonicaViva(st) {
    const raiz = Number(st.autoComposerPhraseRoot);
    return Number.isFinite(raiz) ? raiz + (Number(st.autoComposerKeyShift) || 0) : null;
  }

  /** La raíz que sonó en cada uno de los últimos compases, en semitonos desde la tónica: voto de los clips, el bajo doble. */
  function raicesQueSonaron(st) {
    const arreglo = (window._arrangementState && window._arrangementState.arrangementState) || window.arrangementState || {};
    const tonica = tonicaViva(st);
    const ahora = compasActual();
    const votosPorCompas = new Map();
    if (tonica === null) return votosPorCompas;
    for (const clip of arreglo.clips || []) {
      const midiClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      const raices = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
      if (!raices || !Array.isArray(midiClip.notes) || !midiClip.notes.length) continue;
      const tonicaDelClip = Number.isFinite(Number(clip.__genRoot)) ? Number(clip.__genRoot) : tonica;
      const peso = PISTAS_DE_BAJO.test(String(clip.trackId || '').toLowerCase()) ? 2 : 1;
      const inicio = Math.round(Number(clip.startBar) || 0);
      for (let indice = 0; indice < raices.length; indice += 1) {
        const compas = inicio + indice;
        const raiz = Number(raices[indice]);
        if (compas >= ahora || compas < ahora - COMPASES_DE_MEMORIA || !Number.isFinite(raiz) || raiz < 12) continue;
        const votos = votosPorCompas.get(compas) || votosPorCompas.set(compas, new Map()).get(compas);
        const desplazamiento = clase(raiz - tonicaDelClip);
        votos.set(desplazamiento, (votos.get(desplazamiento) || 0) + peso);
      }
    }
    const raizPorCompas = new Map();
    for (const [compas, votos] of votosPorCompas) {
      raizPorCompas.set(compas, Array.from(votos.entries()).reduce((mejor, voto) => (voto[1] > mejor[1] ? voto : mejor))[0]);
    }
    return raizPorCompas;
  }

  /** La progresión que sonaba: su período (el más corto que se repite en lo oído) y sus raíces, o null si era un pedal. */
  function progresionQueSonaba(st, haciaGenero) {
    const raizPorCompas = raicesQueSonaron(st);
    const ahora = compasActual();
    const conocidoHasta = (periodo) => { for (let compas = ahora - periodo; compas < ahora; compas += 1) if (!raizPorCompas.has(compas)) return false; return true; };
    let periodo = null;
    for (const candidato of PERIODOS_DE_PROGRESION) {
      if (!conocidoHasta(candidato)) break;
      let parejas = 0; let iguales = 0;
      for (let compas = ahora - COMPASES_DE_MEMORIA; compas < ahora - candidato; compas += 1) {
        if (!raizPorCompas.has(compas) || !raizPorCompas.has(compas + candidato)) continue;
        parejas += 1;
        if (raizPorCompas.get(compas) === raizPorCompas.get(compas + candidato)) iguales += 1;
      }
      if (parejas >= candidato && iguales >= parejas - 1) { periodo = candidato; break; }
    }
    // Sin repetición comprobada (la canción acaba de cambiar de sección): la última frase de ocho, o de cuatro.
    if (periodo === null) periodo = conocidoHasta(8) ? 8 : (conocidoHasta(4) ? 4 : null);
    if (periodo === null) return null;
    const desplazamientos = new Array(periodo);
    for (let compas = ahora - periodo; compas < ahora; compas += 1) desplazamientos[((compas % periodo) + periodo) % periodo] = raizPorCompas.get(compas);
    // Menos de dos acordes distintos no es una progresión que heredar (la misma regla que la progresión congelada).
    if (new Set(desplazamientos).size < 2) return null;
    // …NI UNA TAN PLANA QUE ES CASI UN PEDAL (2026-11-17, el usuario: «haz que una progresión tan plana no se herede»).
    // Medido: industrial → rock heredaba La×5, Re, La, La y la banda se quedaba clavada en un acorde lo que quedaba de
    // canción. Si un solo acorde ocupa más del 60 % de los compases, la base nueva trae su armonía. El blues de doce
    // (la tónica en 7 de 12, el 58 %) y cualquier vuelta de banda siguen heredándose; techno (6 de 8) e industrial
    // (7 de 8), no.
    const compasesPorAcorde = new Map();
    for (const desplazamiento of desplazamientos) compasesPorAcorde.set(desplazamiento, (compasesPorAcorde.get(desplazamiento) || 0) + 1);
    // …SALVO ENTRE DOS HIPNÓTICOS (mismo día: «entre dos hipnóticos que sí se conserve»): ahí el pedal ES el idioma de
    // los dos y heredarlo es seguir en la misma canción (techno → industrial: Fa×5, Do, Fa, Mib).
    const entreHipnoticos = HIPNOTICOS.test(String(st.autoComposerGenre || '').toLowerCase()) && HIPNOTICOS.test(String(haciaGenero || '').toLowerCase());
    if (!entreHipnoticos && Math.max(...compasesPorAcorde.values()) / periodo > PARTE_QUE_HACE_UN_PEDAL) return null;
    return { periodo, desplazamientos };
  }

  /** La herencia sigue viva mientras suene la canción que la recibió; la adopta la primera canción de otro género. */
  function progresionViva() {
    const st = window.state;
    if (!progresionHeredada || !st) return null;
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const cancion = Number(st.autoComposerSongCounter) || 0;
    if (progresionHeredada.cancion === null) {
      if (genero === progresionHeredada.deGenero) return null;   // aún manda la base vieja
      progresionHeredada.cancion = cancion;
      progresionHeredada.genero = genero;
    }
    if (st.playing === true && progresionHeredada.cancion === cancion && progresionHeredada.genero === genero) return progresionHeredada;
    progresionHeredada = null;
    window.AlineacionExterna?.soltar?.('relevo');
    return null;
  }

  // La escala madre de siete de la base nueva (la que apila acordes), en clases de altura desde la tónica.
  function escalaDeLaBaseNueva() {
    const grados = typeof window.gradosParaJuzgarAfinacion === 'function' ? window.gradosParaJuzgarAfinacion('relevo') : null;
    return Array.isArray(grados) && grados.length >= 5 ? grados.map(clase).sort((a, b) => a - b) : null;
  }
  /** La raíz heredada del compás, en semitonos desde la tónica (0-11), llevada a la escala de la base nueva. */
  function desplazamientoHeredadoEn(compas) {
    const viva = progresionViva();
    if (!viva) return null;
    const pedido = viva.desplazamientos[((Math.round(Number(compas) || 0) % viva.periodo) + viva.periodo) % viva.periodo];
    const escala = escalaDeLaBaseNueva();
    if (!Number.isFinite(pedido)) return null;
    if (!escala || escala.includes(pedido)) return pedido;
    const distancia = (grado) => Math.min(clase(grado - pedido), clase(pedido - grado));
    return escala.reduce((mejor, grado) => (distancia(grado) < distancia(mejor) ? grado : mejor), escala[0]);
  }

  /** La fuente 'relevo' de AlineacionExterna: mismos métodos y formatos que la del tema de tocar-encima. */
  const fuenteDelRelevo = {
    offsetEn(compas) {
      const desplazamiento = desplazamientoHeredadoEn(compas);
      if (desplazamiento === null) return undefined;
      return desplazamiento > 6 ? desplazamiento - 12 : desplazamiento;
    },
    raizEn(compas, cerca) {
      const desplazamiento = desplazamientoHeredadoEn(compas);
      const tonica = tonicaViva(window.state || {});
      if (desplazamiento === null || tonica === null || !Number.isFinite(cerca)) return undefined;
      return cerca + clase(tonica + desplazamiento - cerca + 6) - 6;
    },
    acordeEn(compas) {
      const desplazamiento = desplazamientoHeredadoEn(compas);
      const tonica = tonicaViva(window.state || {});
      if (desplazamiento === null || tonica === null) return undefined;
      const claseDeLaRaiz = clase(tonica + desplazamiento);
      const raiz = 60 + (claseDeLaRaiz > 6 ? claseDeLaRaiz - 12 : claseDeLaRaiz);
      const escala = escalaDeLaBaseNueva();
      const puesto = escala ? escala.indexOf(desplazamiento) : -1;
      // Tercera y quinta apiladas en la escala; sin puesto en ella, raíz, quinta y octava (no se equivoca de modo).
      if (puesto < 0 || escala.length < 7) return [raiz, raiz + 7, raiz + 12];
      const intervaloA = (saltoDeGrados) => clase(escala[(puesto + saltoDeGrados) % escala.length] - desplazamiento);
      return [raiz, raiz + intervaloA(2), raiz + intervaloA(4)];
    },
    /** ¿Clip escrito con otras raíces que las heredadas? (El mantenimiento lo reescribe si no está sonando.) */
    clipDesalineado(clip) {
      const midiClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      const raices = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
      const tonica = tonicaViva(window.state || {});
      if (!raices || tonica === null || !progresionViva()) return false;
      const tonicaDelClip = Number.isFinite(Number(clip.__genRoot)) ? Number(clip.__genRoot) : tonica;
      const inicio = Math.round(Number(clip.startBar) || 0);
      for (let indice = 0; indice < raices.length; indice += 1) {
        const desplazamiento = desplazamientoHeredadoEn(inicio + indice);
        if (desplazamiento !== null && Number.isFinite(Number(raices[indice])) && clase(raices[indice] - tonicaDelClip) !== desplazamiento) return true;
      }
      return false;
    },
  };

  /** Antes de cambiar la base: lo que sonaba queda en herencia para la canción de la base nueva. */
  function dejarEnHerencia(st) {
    const generoDeAntes = String(st.autoComposerGenre || '').toLowerCase();
    const partitura = window.PartituraDeCancion && typeof window.PartituraDeCancion.actual === 'function' ? window.PartituraDeCancion.actual() : null;
    if (partitura && partitura.tema && typeof window.PartituraDeCancion.heredarTema === 'function') window.PartituraDeCancion.heredarTema(partitura.tema, generoDeAntes);
    const progresion = progresionQueSonaba(st, st.autoComposerSecondaryGenre);
    progresionHeredada = progresion ? { ...progresion, deGenero: generoDeAntes, cancion: null, genero: null } : null;
    if (progresionHeredada) window.AlineacionExterna?.registrar?.('relevo', fuenteDelRelevo);
    else window.AlineacionExterna?.soltar?.('relevo');
    ultimaHerencia = { tema: Boolean(partitura && partitura.tema), progresion: progresion ? progresion.desplazamientos.slice() : null };
    return ultimaHerencia;
  }

  window.HerenciaDelRelevo = { dejar: dejarEnHerencia, estado: () => ({ ultimaHerencia, progresionHeredada }) };
})();
