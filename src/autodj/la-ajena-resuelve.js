/**
 * LA NOTA AJENA RESUELVE — la apoyatura del solista de club (2026-10-15, tanda B).
 * ============================================================================
 * Pedido de oído (10-13): trance y house «muy correctos, casi excesivamente correctos». Medido el
 * 10-15 sobre las grabaciones del arnés, el problema NO es la consonancia: el lead de club apoya en
 * la parte con notas ajenas al acorde tanto como el pop o el jazz (20-55 %). Lo que falta es que
 * esa tensión vaya a algún sitio. Una nota ajena que baja por grado a la del acorde es una
 * APOYATURA —el suspiro, lo que emociona—; una que salta a cualquier parte suena a nota al azar.
 *
 *     nota ajena en la parte que resuelve por grado a nota del acorde:
 *        pop 48 % · funk 34 % · jazz 29 %   ←→   edm 2-6 % · deephouse lounge 6 % · synthwave 8 %
 *
 * Aquí, en el punto único de salida, en el solista de los géneros de club melódico: una nota ajena
 * al acorde que ataca en la parte, de dos pasos o más, y que no resuelve, recibe su resolución —la
 * nota del acorde a uno o dos semitonos, de la escala, mejor hacia abajo (el suspiro baja):
 *   · si la siguiente nota llega pronto (≤ 8 pasos desde el ataque), ESA nota pasa a ser la
 *     resolución: la línea no gana notas, solo dirección;
 *   · si no hay siguiente cerca y la ajena es larga (≥ 4 pasos), se parte en dos: apoyatura y
 *     resolución, la segunda algo más floja (la apoyatura carga el acento, la resolución descansa).
 * La nota corta de una carrera de semicorcheas (1 paso) es nota de paso y no se toca. El TEMA
 * sellado tampoco: es material de la canción y su forma ya se decidió.
 *
 * DÓNDE: tras el período, los idiomas cruzados y el escalofrío (que ya escriben sus apoyaturas a
 * propósito), y antes del registro negociado (que mueve octavas, no clases de altura).
 *
 * Knob: window.LA_AJENA_RESUELVE = false. Diagnóstico: window.LaAjenaResuelve.stats().
 */
(function () {
  'use strict';

  const GENEROS = /^(deephouse|trance|edm|synthwave)$/;
  // LA FALSETA RESUELVE EN EL COMPÁS (2026-10-22, boletín: flamenco ROCE-SIN-RESOLVER 3/3, 32-43 %). En los palos
  // frigios la falseta piensa en la tónica y debajo baja la cadencia andaluza: sobre el ♭VI, el ♭III o el ♭II sus notas
  // en la parte caían fuera del acorde y saltaban a otra. El tocaor no evita esa tensión, la lleva a algún sitio: la
  // nota ajena baja por grado a la del acorde que suena, como la propia caída andaluza. Knob: FALSETA_RESUELVE.
  const GENEROS_DE_FALSETA = /^(flamenco)$/;
  const SOLISTAS = /^(lead|melody)$/;
  // En deephouse la 9ª y la 11ª son el color del acorde (el menor 11 del deep house de Chicago), no tensión
  // que resolver: el mismo criterio que el lector apoyo-del-solista.
  const GENEROS_DE_ARMONIA_EXTENDIDA = /^(deephouse)$/;
  const PASOS_POR_PARTE = 4;
  const PASOS_MINIMOS_DE_AJENA = 2;
  const PASOS_PARA_PARTIR = 4;
  const ALCANCE_DE_LA_SIGUIENTE = 8;
  const contadores = { clips: 0, resueltasEnLaSiguiente: 0, partidas: 0, yaResolvian: 0 };

  function clase(altura) { return ((Math.round(altura) % 12) + 12) % 12; }

  function acordeConColor(raiz, escala, genero) {
    const acorde = window.FuerteEsAcorde.acordeReal(raiz, escala);
    if (GENEROS_DE_FALSETA.test(genero)) return acordeDeLaFalseta(raiz, escala, acorde);
    if (!GENEROS_DE_ARMONIA_EXTENDIDA.test(genero)) return acorde;
    const grados = Array.from(escala.pcs).sort((a, b) => a - b);
    const posicion = grados.indexOf(clase(raiz));
    if (posicion < 0) return acorde;
    const conColor = new Set(acorde);
    conColor.add(grados[(posicion + 1) % grados.length]);   // 9ª
    conColor.add(grados[(posicion + 3) % grados.length]);   // 11ª
    return conColor;
  }

  // Sobre la tónica frigia el guitarrista toca el acorde MAYOR (Mi con Sol♯) y la falseta canta encima la 3ª menor:
  // la tercera picante es el idioma, no un roce que corregir. Los demás grados de la cadencia, apilados en la escala.
  function acordeDeLaFalseta(raiz, escala, acorde) {
    const tonicaFrigia = clase(raiz) === clase(escala.tonica)
      && escala.pcs.has(clase(raiz + 1)) && escala.pcs.has(clase(raiz + 3)) && escala.pcs.has(clase(raiz + 8));
    if (!tonicaFrigia) return acorde;
    return new Set([clase(raiz), clase(raiz + 3), clase(raiz + 4), clase(raiz + 7)]);
  }

  // La nota del acorde a uno o dos semitonos, de la escala; primero hacia abajo.
  function resolucionDe(altura, acorde, escala) {
    for (const salto of [-1, -2, 1, 2]) {
      const candidata = altura + salto;
      if (acorde.has(clase(candidata)) && escala.pcs.has(clase(candidata))) return candidata;
    }
    return null;
  }

  function aplicar(clip) {
    if (window.LA_AJENA_RESUELVE === false || !clip || !window.FuerteEsAcorde) return false;
    if (!SOLISTAS.test(String(clip.trackId || '').toLowerCase())) return false;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const esFalseta = GENEROS_DE_FALSETA.test(genero) && window.FALSETA_RESUELVE !== false;
    if (!GENEROS.test(genero) && !esFalseta) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;
    if (midiClip.__songThemeProtegido) return false;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return false;
    const escala = window.FuerteEsAcorde.escalaViva();
    if (!escala) return false;

    const pasosPorCompas = window.STEPS || 16;
    const acordes = new Map();
    const acordeDelPaso = (paso) => {
      const compas = Math.floor(paso / pasosPorCompas);
      const raiz = Number(raices[Math.min(compas, raices.length - 1)]);
      if (!Number.isFinite(raiz)) return null;
      if (!acordes.has(compas)) acordes.set(compas, acordeConColor(raiz, escala, genero));
      return acordes.get(compas);
    };
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const nuevas = [];
    let cambios = 0;
    for (let indice = 0; indice < ordenadas.length; indice += 1) {
      const nota = ordenadas[indice];
      const altura = Math.round(Number(nota.pitch));
      const paso = Math.max(0, Math.round(Number(nota.startStep) || 0));
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      if (!Number.isFinite(altura) || paso % PASOS_POR_PARTE !== 0 || duracion < PASOS_MINIMOS_DE_AJENA) continue;
      const acorde = acordeDelPaso(paso);
      if (!acorde || acorde.has(clase(altura))) continue;
      const resolucion = resolucionDe(altura, acorde, escala);
      if (resolucion === null) continue;
      // La siguiente nota que NO arranca a la vez (un acorde del solista no es una línea).
      let siguiente = null;
      for (let otro = indice + 1; otro < ordenadas.length; otro += 1) {
        if (Math.round(Number(ordenadas[otro].startStep) || 0) > paso) { siguiente = ordenadas[otro]; break; }
      }
      const pasoSiguiente = siguiente ? Math.round(Number(siguiente.startStep) || 0) : Infinity;
      if (siguiente && pasoSiguiente - paso <= ALCANCE_DE_LA_SIGUIENTE) {
        const alturaSiguiente = Math.round(Number(siguiente.pitch));
        const acordeSiguiente = acordeDelPaso(pasoSiguiente) || acorde;
        if (Math.abs(alturaSiguiente - altura) <= 2 && alturaSiguiente !== altura && acordeSiguiente.has(clase(alturaSiguiente))) {
          contadores.yaResolvian += 1;
          continue;
        }
        // Si la siguiente cae ya en otro acorde, se resuelve sobre ESE acorde (si se puede).
        const resolucionSiguiente = acordeSiguiente === acorde ? resolucion : resolucionDe(altura, acordeSiguiente, escala);
        if (resolucionSiguiente === null) continue;
        siguiente.pitch = resolucionSiguiente;
        contadores.resueltasEnLaSiguiente += 1;
        cambios += 1;
      } else if (duracion >= PASOS_PARA_PARTIR) {
        const mitad = Math.floor(duracion / 2);
        nota.durationSteps = mitad;
        const velocidad = Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.85));
        nuevas.push(typeof window.createMidiNote === 'function'
          ? window.createMidiNote(resolucion, paso + mitad, duracion - mitad, velocidad)
          : { pitch: resolucion, startStep: paso + mitad, durationSteps: duracion - mitad, velocity: velocidad, selected: false });
        contadores.partidas += 1;
        cambios += 1;
      }
    }
    if (!cambios) return false;
    if (nuevas.length) midiClip.notes = midiClip.notes.concat(nuevas);
    contadores.clips += 1;
    return true;
  }

  window.LaAjenaResuelve = {
    aplicar,
    stats: () => Object.assign({ activo: window.LA_AJENA_RESUELVE !== false }, contadores),
  };
})();
