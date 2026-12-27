/**
 * LA TOPLINE DE TRANCE. Último paso de la cadena del lead en trance: ver el comentario de abajo.
 * Cuelga de ElectronicaQuePulsa (sin global nuevo).
 */
(function () {
  'use strict';

  // LA TOPLINE DE TRANCE SE CANTA (2026-11-02, «muy de tirapichón de fiestas»). Lo último de la cadena, como el ácido: varios pases
  // suben o pican el lead después de componerlo. Medido en el pico: 6 notas por compás, 65 % de dos pasos y hasta el 83. Una sola
  // nota por negra, la que abre cada tiempo, ligada hasta la siguiente y por debajo del techo: el tema se reconoce y respira.
  // El gancho de la canción vive en gancho-de-la-cancion.js (cargado antes): comparte el registro y el reloj de fases.
  const gancho = (window.ElectronicaQuePulsa || {}).ganchoDeClub;
  const TECHO_DE_LA_TOPLINE = gancho.registro.techo;
  const SUELO_DE_LA_TOPLINE = gancho.registro.suelo;
  const faseDelCompas = gancho.faseDelCompas;
  const PASOS_POR_NEGRA = 4;
  const NOTAS_QUE_CANTAN_POR_COMPAS = 4;
  const LIGADO_MAXIMO = 12;
  // LA ÚLTIMA NOTA DE LA FRASE REPOSA (2026-12-07). La última nota del clip no tiene siguiente a la que ligarse y se quedaba con
  // su duración de origen: en el groove, donde el solista contesta con la cola de su frase (tres corcheas al final del compás),
  // la respuesta se cortaba en seco en una corchea (medido en uplifting: 0 de 20 frases del groove acababan en nota larga). Ahora
  // suena hasta el final de su compás y, como poco, una negra: la contestación aterriza en vez de cortarse. No cambia qué nota
  // suena ni cuándo entra.
  const REPOSO_DE_LA_ULTIMA_NOTA = 4;
  // Si el clip siguiente abre otra sección (el break entra en el uno), la nota se queda como venía: ese aire antes del
  // cambio es la respiración que separa las dos partes.
  function reposoDeLaUltimaNota(clip, midiClip, golpe, pasos) {
    const inicio = Math.round(Number(clip.startBar) || 0);
    const largo = Math.max(1, Math.round(Number(clip.durationBars) || 0) || Math.ceil(Math.max(0, ...midiClip.notes.map((nota) => nota.startStep + 1)) / pasos));
    if (faseDelCompas(inicio + largo) !== faseDelCompas(inicio)) return golpe.durationSteps;
    return Math.max(REPOSO_DE_LA_ULTIMA_NOTA, pasos - (golpe.startStep % pasos));
  }
  // EL ARPEGIO QUE SE DESFASA (2026-11-03, «ritmos que se desfasan»: lo que hace que un trance largo hipnotice en vez de cansar).
  // En groove y pico el arpegio recorre un ciclo de TRES alturas —grave, media y aguda de lo que ya toca en el compás— sobre la
  // rejilla de cuatro: el acento melódico cae cada vez en otro sitio del tiempo y el dibujo solo vuelve a cuadrar cada tres
  // compases. El ciclo cuenta desde el principio de la canción, no del clip, para que no se reinicie en cada clip.
  const CICLO_DEL_ARPEGIO = 3;
  const FASES_QUE_SE_DESFASAN = /^(groove|peak)$/;
  function desfasarElArpegio(clip) {
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 8) return;
    if (!FASES_QUE_SE_DESFASAN.test(faseDelCompas(Math.round(Number(clip.startBar) || 0)))) return;
    const pasos = Number(window.STEPS) || 16;
    const ataques = [...new Set(midiClip.notes.map((nota) => nota.startStep))].sort((a, b) => a - b);
    const separaciones = ataques.slice(1).map((paso, indice) => paso - ataques[indice]).sort((a, b) => a - b);
    const rejilla = Math.max(1, separaciones[Math.floor(separaciones.length / 2)] || 1);   // 1 = semicorcheas, 2 = corcheas
    const inicioEnPasos = Math.round(Number(clip.startBar) || 0) * pasos;
    midiClip.notes = midiClip.notes.map((nota) => {
      const compasLocal = Math.floor(nota.startStep / pasos);
      const delCompas = [...new Set(midiClip.notes.filter((otra) => Math.floor(otra.startStep / pasos) === compasLocal).map((otra) => otra.pitch))].sort((a, b) => a - b);
      if (delCompas.length < CICLO_DEL_ARPEGIO) return nota;
      const tres = [delCompas[0], delCompas[Math.floor(delCompas.length / 2)], delCompas[delCompas.length - 1]];
      const posicion = Math.floor((inicioEnPasos + nota.startStep) / rejilla) % CICLO_DEL_ARPEGIO;
      return { ...nota, pitch: tres[posicion] };
    });
  }

  function cantarLaToplineDeTrance(clip) {
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'trance') { gancho.pasarPorElClip(clip); return; }
    if (String(clip.trackId || '').toLowerCase() === 'arp') { desfasarElArpegio(clip); gancho.elArpegioAnunciaElGancho(clip); return; }
    if (String(clip.trackId || '').toLowerCase() === 'bass') { gancho.elBajoContestaAlGancho(clip); return; }
    if (String(clip.trackId || '').toLowerCase() !== 'lead') return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const pasos = Number(window.STEPS) || 16;
    const ordenadas = midiClip.notes.slice().sort((notaA, notaB) => notaA.startStep - notaB.startStep);
    const porCompas = new Map();
    for (const golpe of ordenadas) porCompas.set(Math.floor(golpe.startStep / pasos), (porCompas.get(Math.floor(golpe.startStep / pasos)) || 0) + 1);
    const tiemposVistos = new Set();
    const quedan = ordenadas.filter((golpe) => {
      if (porCompas.get(Math.floor(golpe.startStep / pasos)) <= NOTAS_QUE_CANTAN_POR_COMPAS) return true;
      const tiempo = Math.floor(golpe.startStep / PASOS_POR_NEGRA);
      if (tiemposVistos.has(tiempo)) return false;
      tiemposVistos.add(tiempo);
      return true;
    });
    // Cada nota toma la octava más cercana a la anterior, dentro del registro: la melodía traía saltos de casi una octava (82 → 71)
    // y son esos brincos, más que lo agudo, los que suenan a feria. Cambia la octava, nunca la nota.
    let alturaPrevia = null;
    const alturas = quedan.map((golpe) => {
      const candidatas = [-24, -12, 0, 12].map((salto) => golpe.pitch + salto).filter((altura) => altura >= SUELO_DE_LA_TOPLINE && altura <= TECHO_DE_LA_TOPLINE);
      if (!candidatas.length) return golpe.pitch;
      const referencia = alturaPrevia === null ? golpe.pitch : alturaPrevia;
      alturaPrevia = candidatas.reduce((mejor, altura) => (Math.abs(altura - referencia) < Math.abs(mejor - referencia) ? altura : mejor));
      return alturaPrevia;
    });
    midiClip.notes = aterrizajeVariado(clip, midiClip, quedan.map((golpe, indice) => {
      const siguiente = quedan.slice(indice + 1).find((otra) => otra.startStep > golpe.startStep);
      const hasta = siguiente ? siguiente.startStep - golpe.startStep : reposoDeLaUltimaNota(clip, midiClip, golpe, pasos);
      return { ...golpe, pitch: alturas[indice], durationSteps: Math.min(LIGADO_MAXIMO, Math.max(golpe.durationSteps, hasta)) };
    }), pasos);
    gancho.cantarElGancho(clip, midiClip, pasos);
  }

  // CADA CUATRO COMPASES, OTRO ATERRIZAJE (2026-11-02). Con el bajo como referencia: 28 de 44 frases acababan en la raíz del acorde.
  // El banco de frases y el período cierran ahí y se transportan al acorde, así que aterrizaban igual por mucho que cambiara la
  // melodía. El último golpe alterna raíz, tercera, novena y quinta, solo con notas de la escala. Se decide con la raíz del compás.
  const TERCERAS = [3, 4];
  function notasDeLaEscala() {
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    return Array.isArray(intervalos) ? new Set(intervalos.map((intervalo) => (((tonica + intervalo) % 12) + 12) % 12)) : null;
  }
  function aterrizajeVariado(clip, midiClip, notas, pasos) {
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar.map(Number) : null;
    const escala = notasDeLaEscala();
    if (!raices || !raices.length || !escala) return notas;
    const inicio = Math.round(Number(clip.startBar) || 0);
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const clase = (altura) => ((altura % 12) + 12) % 12;
    return notas.map((golpe, indice) => {
      const compasLocal = Math.floor(golpe.startStep / pasos);
      const compas = inicio + compasLocal;
      const esLaUltima = !notas.slice(indice + 1).some((otra) => Math.floor(otra.startStep / pasos) === compasLocal);
      const raiz = raices[Math.min(compasLocal, raices.length - 1)];
      if (!esLaUltima || (compas + 1) % 4 !== 0 || !Number.isFinite(raiz) || clase(golpe.pitch - raiz) !== 0) return golpe;
      const turno = Math.floor(compas / 4) + cancion;
      const tercera = TERCERAS.find((semitonos) => escala.has(clase(raiz + semitonos)));
      const destino = [0, tercera, 2, 7][((turno % 4) + 4) % 4];
      if (!destino || !escala.has(clase(raiz + destino))) return golpe;
      const octavas = [-12, 0, 12].map((salto) => golpe.pitch + clase(destino) + salto).filter((altura) => altura >= SUELO_DE_LA_TOPLINE && altura <= TECHO_DE_LA_TOPLINE);
      if (!octavas.length) return golpe;
      return { ...golpe, pitch: octavas.reduce((mejor, altura) => (Math.abs(altura - golpe.pitch) < Math.abs(mejor - golpe.pitch) ? altura : mejor)) };
    });
  }

  // NO CAE SIEMPRE EN LO MISMO (2026-11-02, «cae muchas veces a lo mismo»). Medido: las melodías entre canciones no se parecen (0,00),
  // pero la pregunta cerraba SIEMPRE en la primera nota de reposo no tónica, la quinta, y la respuesta siempre en la tónica. Ahora la
  // pregunta queda abierta en cualquier grado que no sea la tónica, y la respuesta alguna vez elude, sin repetir el cierre anterior.
  const CIERRES_ABIERTOS = [4, 2, 1, 5, 3];       // quinta, tercera, segunda, sexta, cuarta (posición en la escala)
  const CIERRES_DE_RESPUESTA = [0, 0, 0, 2, 4];   // la tónica sigue mandando, sin ser la única
  let ultimoCierre = null;
  function cierreDeTopline(genero, abierta, escala, azar) {
    if (String(genero || '').toLowerCase() !== 'trance' || !Array.isArray(escala) || escala.length < 6) return null;
    const lista = (abierta ? CIERRES_ABIERTOS : CIERRES_DE_RESPUESTA).map((posicion) => escala[posicion]).filter(Boolean);
    const candidatos = lista.filter((grado) => grado !== ultimoCierre);
    ultimoCierre = candidatos[Math.floor(azar() * candidatos.length)] || lista[0];
    return ultimoCierre;
  }

  if (window.ElectronicaQuePulsa) Object.assign(window.ElectronicaQuePulsa, { cantarLaToplineDeTrance, cierreDeTopline });
})();
