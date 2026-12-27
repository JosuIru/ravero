/**
 * GRAMÁTICA OSCURA — el vocabulario armónico del techno duro (2026-10-08).
 * ============================================================================
 * Sale de gramatica-armonica.js (que pasaba su tope de tamaño) y la usa ella: las reglas `pedalOscuro` y
 * `sinLuz` de REGLAS_OSCURAS (techno, hardtechno, industrial) llaman aquí. Ver allí el contexto y los knobs
 * (TECHNO_OSCURO). Namespace único: window.GramaticaOscura = { pedalOscuro, sinLuz }.
 */
(function () {
  'use strict';

  // Los siete intervalos de la escala que suena, o null (pentatónicas y escalas de otro tamaño).
  function intervalosDeLaEscalaViva() {
    try {
      const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
      return Array.isArray(intervalos) && intervalos.length === 7 ? intervalos.map((semitono) => ((Number(semitono) % 12) + 12) % 12) : null;
    } catch (_e) { return null; }
  }
  // Los acordes que amenazan, como {degree, quality} de la escala viva: solo los que la escala contiene.
  // El bII cuenta doble cuando está (frigio, locrio): es EL acorde del techno de búnker.
  function respirosOscurosDeLaEscala() {
    const intervalos = intervalosDeLaEscalaViva();
    if (!intervalos) return [{ degree: 5, quality: 'maj' }, { degree: 6, quality: 'maj' }, { degree: 3, quality: 'min' }, { degree: 4, quality: 'min' }];
    const OSCUROS = [[1, 'maj'], [1, 'maj'], [8, 'maj'], [10, 'maj'], [5, 'min'], [7, 'min']];
    return OSCUROS.map(([semitonos, quality]) => ({ degree: intervalos.indexOf(semitonos), quality })).filter((acorde) => acorde.degree > 0);
  }

  // ── TECHNO OSCURO (2026-10-08, usuario: «todas las progresiones de techno son como alegres y hacia el
  // mismo sitio… más agresividad, caras más duras, casi un poco de kaos»). Medido: de las 7 progresiones
  // del pool de techno, las 5 aprendidas del corpus tenían la tónica en I MAYOR y un II mayor que sube
  // (I-V-II-iii, vi-V-I-II, v-bVII-I-ii, bvii-iv-I-II, II-iii-bIII-I): pop electrónico que abre y
  // resuelve en casa. Y la cara dura (bunker) declaraba su progresión oscura, que en no banda no suena.
  // PEDAL OSCURO: la canción GENERA su progresión dentro de los márgenes del techno duro. La tónica menor
  // manda (la mitad o más de los compases, y el primero); los respiros salen de los acordes que
  // amenazan, buscados por SEMITONOS en la escala viva para que sean los mismos en cualquier cara: bII
  // (el semitono frigio, solo si la escala lo tiene), bVI, bVII, iv y v menores. Las caras quietas
  // (bunker, warehouse, deepdub, hipnótico) y los géneros duros respiran menos: un acorde, al final.
  function pedalOscuro(grados, azar) {
    const respiros = respirosOscurosDeLaEscala();
    if (!respiros.length) return grados;
    const state = window.state || {};
    const cara = String((state.autoComposerSongRecipe || {}).subgenre || '');
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const quieta = /bunker|warehouse|deepdub|hipnotico/.test(cara) || /^(hardtechno|industrial)$/.test(genero);
    const largo = quieta || azar() < 0.5 ? 8 : 4;
    const periodo = Array.from({ length: largo }, () => ({ degree: 0, quality: 'min' }));
    const cuantos = quieta ? 1 : (largo === 8 && azar() < 0.7 ? 2 : 1);
    const POSICIONES = quieta ? [[7], [6], [5]] : (largo === 4 ? [[3], [2], [1, 3]] : [[3, 7], [5, 7], [2, 6], [6, 7]]);
    const posiciones = POSICIONES[Math.floor(azar() * POSICIONES.length)].slice(0, cuantos);
    let anterior = -1;
    for (const posicion of posiciones) {
      let eleccion = Math.floor(azar() * respiros.length);
      if (eleccion === anterior && respiros.length > 1) eleccion = (eleccion + 1) % respiros.length;
      anterior = eleccion;
      periodo[posicion] = { ...respiros[eleccion] };
    }
    return periodo;
  }
  // SIN LUZ: la pasada final de los géneros oscuros. Lo que se cuele del pool (cuando el pedal oscuro no
  // sale, o en las secciones que conservan la base) pierde lo que «abre»: la tónica siempre menor, y los
  // acordes mayores a un tono, a una tercera mayor, a una sexta mayor o a una séptima mayor de la tónica
  // (II, III, VI, VII: lo que hacía sonar alegre al pool aprendido) se mueven a su vecino oscuro.
  function sinLuz(grados) {
    const intervalos = intervalosDeLaEscalaViva();
    if (!intervalos) return grados.map((acorde) => (acorde.degree === 0 ? { ...acorde, quality: 'min' } : acorde));
    const gradoDe = (semitonos) => intervalos.indexOf(semitonos);
    const VECINO_OSCURO = { 2: [1, 10], 4: [3, 5], 9: [8, 5], 11: [10, 8] };
    return grados.map((acorde) => {
      if (acorde.degree === 0) return { ...acorde, quality: 'min' };
      const semitonos = intervalos[acorde.degree % intervalos.length];
      if (semitonos === 7) return { ...acorde, quality: 'min' };   // el V mayor es el dominante que pide volver a casa: v menor
      const vecinos = VECINO_OSCURO[semitonos];
      if (acorde.quality !== 'maj' || !vecinos) return acorde;
      for (const destino of vecinos) {
        const grado = gradoDe(destino);
        if (grado >= 0) return { degree: grado, quality: destino === 5 ? 'min' : 'maj' };
      }
      return { ...acorde, quality: 'min' };
    });
  }

  window.GramaticaOscura = { pedalOscuro, sinLuz };
})();
