/**
 * LA FALSETA DEL TECHNO — una línea flamenca en el sinte metálico, de vez en cuando (2026-10-08).
 * ============================================================================
 * Nació de un accidente: en techno + flamenco el canal de la voz se quedó con el fm-metal del techno (su
 * banco aún no había llegado) y la falseta sonó en el sinte. Usuario: «me gusta también para añadir a
 * techno el sonido que saca ahora» — «en las caras que ya existen, que aparezca también de vez en cuando».
 * La mezcla vuelve a llevar la guitarra; ESTO es ese sonido como recurso del techno solo.
 *
 *   · CUÁNDO: 3 de cada 10 canciones de techno (determinista por nº de canción), en UN tramo de groove o
 *     build de al menos 8 compases (no el pico: ahí van los guitarrazos metaleros). Fuera, nada cambia.
 *   · QUÉ: el mismo escritor de falseta que usa la mezcla (el lead con modelo del flamenco) en la pista
 *     `instrument` del techno, que suena con fm-metal — el sonido es el timbre del techno y la frase del
 *     flamenco. En el punto único se abre a MEDIO TIEMPO (la falseta frasea a ~100, el techno corre a
 *     ~140) y sube una octava si cae en la franja del bass_mid (el atril la sigue, ver aplicarPliegue…).
 *   · NO con mezcla activa: entonces la voz es del reparto de papeles.
 *
 * Knobs: window.FALSETA_TECHNO = false (nunca) · window.FALSETA_TECHNO_FORZAR = true (en todas las
 * canciones, para oírla). Namespace único: window.FalsetaDelTechno.
 */
(function () {
  'use strict';

  const CANCIONES_CON_FALSETA = 30;   // de cada 100
  const TECHO_DEL_BAJO_DE_MEDIOS = 67;
  const TECHO_DE_LA_LINEA = 88;
  let ventanaGuardada = { clave: null, ventana: null };

  function activa() {
    if (window.FALSETA_TECHNO === false) return false;
    if (String(((window.state || {}).autoComposerGenre) || '').toLowerCase() !== 'techno') return false;
    if (window.CancionPartida?.esPartida()) return false;   // una idea grande por canción: la que se parte en dos ya la tiene
    return !(window.RepartoDePapeles && window.RepartoDePapeles.actual().activo);
  }
  function hashEntero(a, b) {
    return (((Math.abs(a) + 1) * 2246822519) ^ ((Math.abs(b) + 13) * 3266489917)) >>> 0;
  }

  /** El tramo de la falseta en ESTA canción, en compases del reloj musical, o null. */
  function ventana() {
    if (!activa() || !window.PlanDeCancion || typeof window.PlanDeCancion.actual !== 'function') return null;
    const plan = window.PlanDeCancion.actual();
    if (!plan || !Array.isArray(plan.segmentos)) return null;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const forzada = window.FALSETA_TECHNO_FORZAR === true;
    const clave = `${cancion}:${plan.inicio}:${plan.total}:${forzada}`;
    if (ventanaGuardada.clave === clave) return ventanaGuardada.ventana;
    let elegida = null;
    if (forzada || (hashEntero(cancion * 7 + 5, 31) % 100) < CANCIONES_CON_FALSETA) {
      const candidatos = plan.segmentos.filter((segmento) => /^(groove|build|verse|main)$/.test(segmento.key) && segmento.hasta - segmento.desde + 1 >= 8);
      // Cuál de ellos, también por canción: que no caiga siempre en el primer groove.
      const segmento = candidatos.length ? candidatos[hashEntero(cancion, 3) % candidatos.length] : null;
      if (segmento) elegida = { desde: segmento.desde, hasta: Math.min(segmento.hasta, segmento.desde + 15) };
    }
    ventanaGuardada = { clave, ventana: elegida };
    return elegida;
  }

  /** ¿Escribe la falseta el clip que empieza en este compás? */
  function suenaEn(compas) {
    const tramo = ventana();
    if (!tramo) return false;
    const enElReloj = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(compas) : compas;
    const redondo = Math.round(Number(enElReloj) || 0);
    return redondo >= tramo.desde && redondo <= tramo.hasta;
  }

  /** Lo llama el enrutador con su escritor de lead con modelo. true = clip escrito. */
  function escribir(midiClip, clip, escribirLaFalseta) {
    if (!midiClip || !clip || typeof escribirLaFalseta !== 'function' || !suenaEn(Number(clip.startBar) || 0)) return false;
    if (!escribirLaFalseta()) return false;
    const traza = midiClip.__compositionTrace || (midiClip.__compositionTrace = { generator: 'FlamencoFalsetaGenerator' });
    traza.falsetaDelTechno = true;
    return true;
  }

  /**
   * Punto único (refresh-managed-clip-midi, junto a la voz del alma): medio tiempo y, si cae en la franja
   * del bajo de medios, una octava arriba. Idempotente por traza.
   */
  function asentarEnElPuntoUnico(clip) {
    const midiClip = clip && window.midiClips && window.midiClips[clip.midiClipId];
    const traza = midiClip && midiClip.__compositionTrace;
    if (!traza || !traza.falsetaDelTechno || midiClip.__falsetaAsentadaTraza === traza || !Array.isArray(midiClip.notes)) return false;
    midiClip.__falsetaAsentadaTraza = traza;
    const pasosDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 1)) * (window.STEPS || 16);
    const abiertas = [];
    for (const nota of midiClip.notes) {
      const inicio = (Number(nota.startStep) || 0) * 2;
      if (inicio >= pasosDelClip) continue;
      abiertas.push(Object.assign({}, nota, { startStep: inicio, durationSteps: Math.min(pasosDelClip - inicio, Math.max(1, (Number(nota.durationSteps) || 1) * 2)) }));
    }
    if (!abiertas.length) return false;
    const alturas = abiertas.map((nota) => Math.round(Number(nota.pitch))).filter(Number.isFinite).sort((a, b) => a - b);
    const mediana = alturas[Math.floor(alturas.length / 2)];
    if (mediana < TECHO_DEL_BAJO_DE_MEDIOS) {
      // La frase sube entera; la nota suelta que pasaría del techo se queda en su octava.
      for (const nota of abiertas) { const subida = Math.round(Number(nota.pitch)) + 12; nota.pitch = subida > TECHO_DE_LA_LINEA ? subida - 12 : subida; }
      traza.sobreElBajo = '+12';   // el atril de la base se desplaza con ella
    }
    midiClip.notes = abiertas;
    traza.aSuTiempo = 'medio-tiempo';
    return true;
  }

  window.FalsetaDelTechno = { ventana, suenaEn, escribir, asentarEnElPuntoUnico };
})();
