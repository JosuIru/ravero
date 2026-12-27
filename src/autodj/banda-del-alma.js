/**
 * LA BANDA DEL ALMA — el acompañamiento de la banda invitada sobre una base de club (2026-12-09)
 * ============================================================================
 * El usuario: «cuando mezclo disco con banda hay melodías que siempre suenan igual… con techno y metal también».
 * Con base de club y alma de banda, el alma aportaba su melodía y, si su familia lo tiene, su COLOR en la pista de
 * armonía de la base (capas-del-alma.js: el montuno de la salsa, el skank del reggae, el chank del funk…). Rock, metal,
 * punk, blues, soul o pop no tenían color: al 35 % solo se oía su melodía. Y el color de capas-del-alma suena con el
 * timbre de la BASE: unas quintas de guitarra en el sinte del techno no suenan a rock.
 *
 * El espejo de la máquina del alma (maquina-del-alma.js): una pista propia, `banda_del_alma`, con el instrumento de la
 * banda invitada tocando su gesto de acompañamiento sobre la raíz de cada compás —la misma armonía que la base—:
 *   · guitarra (rock, metal, punk, grunge…): power chords con el drive del ampli; corcheas apagadas, galope o machaque
 *     según el estilo y la sección.
 *   · órgano (blues, gospel): golpes en el 2 y el 4. · rhodes (soul, rnb): acordes con séptima a contratiempo.
 *   · piano (pop): el pulso a negras, a corcheas en el pico.
 * CUÁNDO: base de club, alma de banda SIN color propio, desde 'escala' (≥ 30 %). Calla en break y outro (en el break, a veces,
 * entra medio compás antes que el resto). Trae sus costumbres de banda: parada y empuje (ver COSTUMBRES).
 *
 * Se cuelga de window.MaquinaDelAlma.banda (sin global nuevo).
 */
(function () {
  'use strict';

  const ID_DE_LA_PISTA = 'banda_del_alma';
  const SECCIONES_EN_SILENCIO = /^(break|outro)$/;

  // Familia de acompañamiento de cada banda invitada. Las que ya tienen color en capas-del-alma (funk, reggae, ska, jazz,
  // salsa, country, celta, balcánica, flamenco…) no están: dos acompañamientos del mismo invitado se pisarían.
  const FAMILIAS = {
    rock: 'guitarra', indie: 'guitarra', grunge: 'guitarra', emo: 'guitarra', poprock: 'guitarra', postpunk: 'guitarra',
    stonerrock: 'guitarra', hardrock: 'guitarra', metal: 'guitarra', punk: 'guitarra',
    blues: 'organo', gospel: 'organo', soul: 'rhodes', rnb: 'rhodes', pop: 'piano',
  };
  const INSTRUMENTO = { guitarra: 'guitar-electric', organo: 'organ', rhodes: 'rhodes', piano: 'piano-acoustic' };
  const REGISTRO = { guitarra: [40, 52], organo: [55, 66], rhodes: [55, 66], piano: [55, 66] };

  // Golpes por compás: [paso, duración, desvío de velocity]. Por estilo de guitarra y nivel de la sección.
  const CORCHEAS_APAGADAS = [0, 2, 4, 6, 8, 10, 12, 14].map((paso) => [paso, 1, paso % 4 === 0 ? 0 : -14]);
  const CORCHEAS_ABIERTAS = [0, 2, 4, 6, 8, 10, 12, 14].map((paso) => [paso, 2, paso % 4 === 0 ? 0 : -8]);
  const GALOPE = [0, 3, 4, 7, 8, 11, 12, 15].map((paso) => [paso, 1, paso % 4 === 0 ? 0 : -12]);
  // El machaque llena el compás de semicorcheas: se construye con los pasos reales del compás (window.STEPS).
  const machaque = (pasosPorCompas) => Array.from({ length: pasosPorCompas }, (_vacio, paso) => [paso, 1, paso % 4 === 0 ? 0 : -16]);
  const NEGRAS = [0, 4, 8, 12].map((paso) => [paso, 3, paso === 0 ? 0 : -6]);
  const FIGURAS = {
    guitarra: {
      rock: { groove: CORCHEAS_APAGADAS, build: NEGRAS, peak: CORCHEAS_ABIERTAS },
      hardrock: { groove: CORCHEAS_APAGADAS, build: NEGRAS, peak: GALOPE },
      metal: { groove: GALOPE, build: NEGRAS, peak: 'machaque' },
      punk: { groove: CORCHEAS_ABIERTAS, build: CORCHEAS_ABIERTAS, peak: CORCHEAS_ABIERTAS },
    },
    organo: { groove: [[4, 3, 0], [12, 3, 0]], build: NEGRAS, peak: [[0, 2, 0], [4, 3, -4], [8, 2, -2], [12, 2, -4], [14, 2, -8]] },
    rhodes: { groove: [[6, 2, 0], [14, 2, -4]], build: NEGRAS, peak: [[3, 2, -6], [6, 2, 0], [11, 2, -6], [14, 2, -2]] },
    piano: { groove: NEGRAS, build: NEGRAS, peak: CORCHEAS_ABIERTAS },
  };
  const ESTILO_DE_GUITARRA = { hardrock: 'hardrock', metal: 'metal', punk: 'punk' };

  function normalizar(genero) { return String(genero || '').toLowerCase().replace(/\s+/g, ''); }
  function esDeMaquina(genero) {
    return !!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function' && window.EdmEngine.isEdmGenre(normalizar(genero)));
  }
  function seccionNormalizada(seccion) {
    return (typeof window.normalizeSectionLayerPlanSection === 'function')
      ? String(window.normalizeSectionLayerPlanSection(seccion) || '') : String(seccion || '').toLowerCase();
  }

  /** La familia de la banda invitada si toca sobre ESTA base, o null. */
  function familiaSobre(generoDeLaBase) {
    if (!window.RepartoDePapeles) return null;
    const reparto = window.RepartoDePapeles.actual();
    if (!reparto.activo || reparto.base !== normalizar(generoDeLaBase)) return null;
    const familia = FAMILIAS[normalizar(reparto.alma)];
    if (!familia || !esDeMaquina(reparto.base) || esDeMaquina(reparto.alma)) return null;
    return window.RepartoDePapeles.almaLlegaA('escala') ? familia : null;
  }
  const activaSobre = (generoDeLaBase) => familiaSobre(generoDeLaBase) !== null;

  /** El instrumento de la pista, o null si la banda no toca aquí. */
  function instrumentoDe(generoDeLaBase) {
    const familia = familiaSobre(generoDeLaBase);
    return familia ? INSTRUMENTO[familia] : null;
  }
  // A LA ALTURA DE UN ACOMPAÑAMIENTO (2026-12-09). El rol de la pista es «colchón» (mix-target-table: −10,5 dB bajo la
  // percusión), pero los bancos salen muy distintos. MEDIDO con oido:render (40 s desde el 30, semilla 7, solo de la pista
  // frente al bus de batería): guitarra −12,9 dB (techno+metal) · rhodes −5,1 (house+soul, cuatro voces) · órgano −23,3
  // (techno+blues, dos golpes por compás) · piano −18,6 (acid+pop). Una medida por familia: es un primer ajuste.
  // RECALIBRADO (12-10, de noche, con AUTODJ_METER_LOUDNESS apagado: el lazo de sonoridad del máster se comía la mitad del
  // ajuste): con el primer ajuste quedaban guitarra −11,1 · rhodes −7,8 · órgano −19,0 (estaba en el tope de +12) · piano −6,6.
  // El órgano de dos golpes por compás es un banco flojo: su ajuste pasa del tope común (TOPE_DB, lo lee mix-target-table).
  // Verificado tras el ajuste: guitarra ≈ −10,5 · rhodes −9,9 · piano −10,0 · órgano −13,8 (de +8,5 dB pedidos llegan +5,1: algo
  // satura más abajo; con dos golpes cortos por compás el RMS infravalora lo que se oye, así que se deja ahí y decide el oído).
  // LAS GUITARRAS TAPABAN LA MEZCLA (2026-12-14, el usuario: «cuando mezclas con punk, metal o hard rock, ¿las guitarras
  // tapan la mezcla porque suenan más altas?»). Sí. Medido con el render de 40 s (desde el 60, semilla 7, mezcla al 50 %,
  // lazo de sonoridad apagado) y la guitarra quitada como control: techno+metal −6,7 dB bajo la batería, techno+hard rock
  // −7,5, y house+punk +1,7 POR ENCIMA de la batería (sus corcheas abiertas suenan el compás entero; el balance por pista la
  // daba «ATRONA», +20,9 sobre su papel de colchón, y el máster subía 4 dB solo por ella). El objetivo es −10,5: la guitarra
  // baja 3,5 dB y la de punk, 12 (verificado: house+punk con −9 queda a −10,3 bajo la batería).
  const COMPENSACION_DB = { guitarra: -0.5, rhodes: -8.2, organo: 20.5, piano: 4 };
  const COMPENSACION_POR_ALMA_DB = { punk: -9 };
  const TOPE_DB = 24;
  /** dB que la pista suma en la convergencia de mezcla (getMixConvergeMul). */
  function compensacionDb() {
    const familia = familiaSobre((window.state || {}).autoComposerGenre);
    if (!familia) return 0;
    const alma = normalizar(window.RepartoDePapeles.actual().alma);
    const pedido = alma in COMPENSACION_POR_ALMA_DB ? COMPENSACION_POR_ALMA_DB[alma] : COMPENSACION_DB[familia];
    return Math.max(-TOPE_DB, Math.min(TOPE_DB, pedido));
  }
  /** ¿La pista lleva el drive del ampli? (trigger-one-shot): solo la guitarra. */
  function distorsion() { return familiaSobre((window.state || {}).autoComposerGenre) === 'guitarra'; }

  function conPista(pistas, generoDeLaBase) {
    if (!Array.isArray(pistas) || !activaSobre(generoDeLaBase)) return pistas;
    if (pistas.some((pista) => String((pista && pista.id) || '').toLowerCase() === ID_DE_LA_PISTA)) return pistas;
    return pistas.concat([{ id: ID_DE_LA_PISTA, name: 'Banda (mezcla)', type: 'synth' }]);
  }

  // EL SILENCIO DE LA SECCIÓN SE FIRMA (2026-12-10). Medido en techno + blues, 48 compases: 323 escrituras para 36 clips,
  // 246 en silencio y hasta 51 por clip —la siembra y la salud del arreglo rellenan cada compás todo clip melódico vacío—.
  // El de «respira en …» depende solo de la sección del clip y del invitado: vale mientras los dos sigan siendo los mismos.
  function seccionDelClip(clip) {
    if (typeof window.getArrangementContextForStep !== 'function') return null;
    try {
      const contexto = window.getArrangementContextForStep(Math.max(0, Number(clip.startBar) || 0) * (Number(window.STEPS) || 16)) || {};
      return (contexto.section && contexto.section.name) || contexto.sectionName || null;
    } catch (e) { return null; }
  }
  function silencioVigente(clip, midiClip) {
    if (!clip || !midiClip || midiClip.__silencioFirmado !== 'banda') return false;
    const alma = normalizar(((window.RepartoDePapeles && window.RepartoDePapeles.actual()) || {}).alma);
    const seccion = seccionDelClip(clip);
    return !!seccion && seccion === midiClip.__seccionDelSilencio && alma === midiClip.__almaDelSilencio;
  }
  function callar(midiClip, traceComposition, motivo, firma) {
    midiClip.notes = [];
    if (firma) {
      midiClip.__silencioFirmado = 'banda';
      midiClip.__seccionDelSilencio = firma.seccion;
      midiClip.__almaDelSilencio = firma.alma;
    }
    if (typeof traceComposition === 'function') traceComposition({ generator: 'BandaDelAlmaCalla', role: 'silencio', motivo });
    return true;
  }

  // El acorde de la familia sobre la raíz del compás: power chord (raíz, quinta, octava) en la guitarra; tríada con
  // séptima diatónica en las teclas.
  function acordeDe(familia, raiz) {
    if (familia === 'guitarra') return [raiz, raiz + 7, raiz + 12];
    const utiles = window.UtilesDeClipMidi || {};
    const esMenor = /minor|phryg|dor|aeol|harmonic/i.test(String((window.state || {}).autoComposerScale || 'minor'));
    const diatonico = typeof utiles.acordeDiatonicoDesde === 'function'
      ? utiles.acordeDiatonicoDesde(raiz, esMenor ? 3 : 4, esMenor ? 10 : 11) : { tercera: esMenor ? 3 : 4, quinta: 7, septima: 10 };
    const voces = [raiz, raiz + diatonico.tercera, raiz + (diatonico.quinta || 7)].concat(familia === 'piano' ? [] : [raiz + diatonico.septima]);
    return typeof utiles.sinRocesDeSemitono === 'function' ? utiles.sinRocesDeSemitono(voces) : voces;
  }

  function figuraDe(familia, alma, seccion) {
    const nivel = /^(peak|drop|final)$/.test(seccion) ? 'peak' : (/^build/.test(seccion) ? 'build' : 'groove');
    const tabla = familia === 'guitarra' ? FIGURAS.guitarra[ESTILO_DE_GUITARRA[alma] || 'rock'] : FIGURAS[familia];
    return tabla[nivel];
  }

  // LAS COSTUMBRES DE LA BANDA (2026-12-09). Medido con el lector sorpresa-del-arreglo: con la banda invitada el arreglo
  // seguía siendo el de la base (+0,2-0,6 cambios cada 16 compases, en los mismos sitios de la frase), mientras que el rock
  // o el pop solos cambian 4-6 veces, casi siempre a destiempo. La banda trae ahora tres gestos suyos, sin tocar la batería
  // del club y sin salir en todas las frases (sorteo determinista por canción, compás y alma):
  //   · PARADA  el compás que cierra la frase, un golpe en el 1 y silencio: el stop de banda, más de blues y soul.
  //   · EMPUJE  ese compás se adelanta: el golpe del siguiente 1 cae en la última corchea y se sostiene.
  //   · ENTRADA el break calla, pero en el cierre de una de sus frases la banda entra medio compás antes con corcheas
  //             que crecen (si el break dura dos frases puede entrar en las dos: el sorteo es por frase).
  const COSTUMBRES = { guitarra: { parada: 0.2, empuje: 0.35 }, organo: { parada: 0.3, empuje: 0.25 }, rhodes: { parada: 0.3, empuje: 0.25 }, piano: { parada: 0.15, empuje: 0.3 } };
  const PROBABILIDAD_DE_ENTRADA = 0.5;
  function sorteoDelClip(alma, compasDeInicio, sal) {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    let semilla = (cancion * 73856093) ^ (compasDeInicio * 19349663) ^ (sal * 83492791);
    for (let indice = 0; indice < alma.length; indice += 1) semilla = Math.imul(semilla ^ alma.charCodeAt(indice), 16777619);
    return ((semilla >>> 0) % 1000) / 1000;
  }
  // Los clips de la pista duran 2 compases: el gesto se ata al último compás de cada FRASE de ocho de la canción
  // (compás absoluto del arreglo), no al final del clip, y se sortea una vez por frase.
  const COMPASES_DE_FRASE = 8;
  const cierraLaFrase = (compasAbsoluto) => compasAbsoluto % COMPASES_DE_FRASE === COMPASES_DE_FRASE - 1;
  function costumbreDeLaFrase(familia, alma, compasAbsoluto) {
    if (!cierraLaFrase(compasAbsoluto)) return null;
    const tabla = COSTUMBRES[familia];
    const tirada = sorteoDelClip(alma, compasAbsoluto, 1);
    if (tirada < tabla.parada) return 'parada';
    return tirada < tabla.parada + tabla.empuje ? 'empuje' : null;
  }
  const entraAntesEn = (alma, compasAbsoluto) => cierraLaFrase(compasAbsoluto) && sorteoDelClip(alma, compasAbsoluto, 2) < PROBABILIDAD_DE_ENTRADA;
  // La figura del compás que cierra la frase según la costumbre. Pasos en fracciones del compás: valen con cualquier window.STEPS.
  function figuraDelCierre(figura, costumbre, pasosPorCompas) {
    if (costumbre === 'parada') return [[0, Math.max(1, Math.round(pasosPorCompas / 8)), 8]];
    if (costumbre !== 'empuje') return figura;
    const ultimaCorchea = pasosPorCompas - Math.round(pasosPorCompas / 8);
    return figura.filter(([paso]) => paso < Math.round((pasosPorCompas * 3) / 4))
      .concat([[ultimaCorchea, pasosPorCompas - ultimaCorchea, 10]]);
  }
  function figuraDeEntrada(pasosPorCompas) {
    return [4, 5, 6, 7].map((octavo, orden) => [Math.round((pasosPorCompas * octavo) / 8), 1, -22 + orden * 9]);
  }

  /** Escribe el clip de la pista. true = atendido (con notas o en silencio). */
  function escribirClip(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto || {};
    if (!midiClip || !clip) return false;
    const generoDeLaBase = normalizar((window.state || {}).autoComposerGenre);
    const familia = familiaSobre(generoDeLaBase);
    if (!familia) return callar(midiClip, traceComposition, 'sin banda invitada');
    const seccion = seccionNormalizada(sectionForClip);
    const alma = normalizar(window.RepartoDePapeles.actual().alma);
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const enElBreak = seccion === 'break';
    const entraAntes = enElBreak && Array.from({ length: compases }, (_vacio, compas) => entraAntesEn(alma, compasDeInicio + compas)).some(Boolean);
    if (SECCIONES_EN_SILENCIO.test(seccion) && !entraAntes) {
      const seccionFirmada = seccionDelClip(clip);
      return callar(midiClip, traceComposition, 'respira en ' + sectionForClip, seccionFirmada === sectionForClip ? { seccion: seccionFirmada, alma } : null);
    }
    if (!Number.isFinite(Number(chordRootForClip))) return callar(midiClip, traceComposition, 'sin raíz');
    const SPB = Number(window.STEPS);
    if (!(SPB > 0)) return callar(midiClip, traceComposition, 'sin rejilla');
    const figuraDeLaTabla = entraAntes ? [] : figuraDe(familia, alma, seccion);
    const figura = figuraDeLaTabla === 'machaque' ? machaque(SPB) : figuraDeLaTabla;
    const costumbres = [];
    const raizDelCompas = window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.raizPorCompasSiHayProgresion === 'function'
      ? window.UtilesDeClipMidi.raizPorCompasSiHayProgresion(chordRootPerBarForClip, Number(chordRootForClip)) : () => Number(chordRootForClip);
    const [grave, agudo] = REGISTRO[familia];
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      let raiz = Number(raizDelCompas(compas));
      if (!Number.isFinite(raiz)) continue;
      while (raiz > agudo) raiz -= 12;
      while (raiz < grave) raiz += 12;
      const acorde = acordeDe(familia, raiz);
      const compasAbsoluto = compasDeInicio + compas;
      const costumbre = enElBreak ? (entraAntesEn(alma, compasAbsoluto) ? 'entrada' : null) : costumbreDeLaFrase(familia, alma, compasAbsoluto);
      if (costumbre) costumbres.push(costumbre);
      const figuraDelCompas = costumbre === 'entrada' ? figuraDeEntrada(SPB) : figuraDelCierre(figura, costumbre, SPB);
      for (const [paso, duracion, desvio] of figuraDelCompas) {
        // La mano no golpea igual dos veces: ±3 de velocity, determinista por compás y paso.
        const mano = ((compas * 7 + paso * 3) % 7) - 3;
        const velocity = Math.max(40, Math.min(118, 92 + desvio + mano));
        for (const altura of acorde) {
          const inicio = compas * SPB + paso;
          notas.push(typeof createMidiNote === 'function'
            ? createMidiNote(altura, inicio, duracion, velocity)
            : { pitch: altura, startStep: inicio, durationSteps: duracion, velocity, selected: false });
        }
      }
    }
    if (!notas.length) return callar(midiClip, traceComposition, 'sin notas');
    midiClip.notes = notas;
    midiClip.length = compases * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);   // el sello de reloj lo pone el ayudante (check:motorpuro)
    if (typeof traceComposition === 'function') traceComposition({ generator: 'BandaDelAlma:' + familia, role: 'color', ...(costumbres.length ? { costumbre: costumbres.join('+') } : {}) });
    if (midiClip.__compositionTrace) midiClip.__compositionTrace.colorDelAlma = alma;
    return true;
  }

  if (window.MaquinaDelAlma) {
    window.MaquinaDelAlma.banda = { ID_DE_LA_PISTA, activaSobre, conPista, instrumentoDe, distorsion, compensacionDb, escribirClip, silencioVigente };
  }
})();
