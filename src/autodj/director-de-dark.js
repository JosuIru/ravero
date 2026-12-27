/**
 * EL DIRECTOR DE DARK — una cosa protagonista en cada momento (2026-12-13)
 * ============================================================================
 * El usuario, tras oírlo: «está genial, suena mejor, pero creo que se le puede dar un poco de reorganización a dark: hay
 * muchas cosas que compiten». Cada capa de miedo se escribió por separado (vacíos, campana, presencias, instrumentos de
 * terror, ilusiones, coro) y cada una decidía sola cuándo sonar. Resultado: en un vacío podían coincidir dos campanas,
 * latido, respiración, susurro, voces, batido y trémolo; en la subida, tres efectos de subida a la vez; en el groove, dos
 * ostinatos pisándose. Aquí se decide QUIÉN habla, y las capas preguntan antes de sonar (`permite`):
 *
 *   subida   UN efecto de subida por canción: la escalera sin fin, el chirrido o el trémolo (el primero que la canción
 *            lleve, rotando de canción en canción). El coro no crece encima.
 *   break    una voz protagonista por bloque de ocho compases —coro, caja de música, voces al revés, el susurro que da
 *            vueltas o la escalera que cae—, por turnos, sobre la cama (colchón y batido). El latido, solo en el último
 *            compás, el que acelera hacia la vuelta.
 *   vacío    la campana de la partitura y UN susto (latido, respiración, susurro, voces, batido o la nota de trémolo),
 *            distinto en cada vacío. Sin segunda campana. La inhalación del final se queda: es el puente al golpe.
 *   groove   el segundo sinte toca la primera mitad de cada bloque y el solista la segunda: se pasan la palabra. Si la cara
 *            apaga al solista en el groove (industrial), el segundo sinte lo toca entero.
 *   pico     el solista canta el tema (frase-tetrica.js) y el segundo sinte hace el ostinato debajo; acordes y órgano.
 *            Sin coro.
 *
 * Se cuelga de window.MiedoDeDark.director (sin global nuevo). Vuelta atrás: MiedoDeDark.ajustes.director = false (cada
 * capa vuelve a decidir sola). PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const COMPASES_DEL_BLOQUE = 8;
  const EFECTOS_DE_SUBIDA = ['escalera', 'chirrido', 'tremolo'];
  const VOCES_DEL_BREAK = ['coro', 'caja', 'voces', 'detras', 'escalera'];
  const SUSTOS_DEL_VACIO = ['latido', 'respiracion', 'detras', 'voces', 'batido', 'tremolo'];
  // Todo lo que el director reparte, para el diagnóstico (`reparto`).
  const CAPAS = ['escalera', 'chirrido', 'tremolo', 'coro', 'caja', 'voces', 'detras', 'batido', 'latido', 'respiracion', 'campana', 'organo', 'inhalacion', 'instrument'];

  function miedo() { return window.MiedoDeDark || {}; }

  function numeroDeCancion() {
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    let mezcla = 2166136261 >>> 0;
    for (const letra of cara) mezcla = Math.imul(mezcla ^ letra.charCodeAt(0), 16777619) >>> 0;
    return cancion + (mezcla % 97);
  }

  /** ¿Esta canción lleva la capa? (cada módulo sortea las suyas por canción). */
  function cancionLleva(capa) {
    const { ilusiones, presencias, terror } = miedo();
    if (['escalera', 'detras', 'voces', 'batido', 'inhalacion'].includes(capa)) return Boolean(ilusiones && ilusiones.ilusionesDeLaCancion().includes(capa));
    if (['chirrido', 'latido', 'respiracion'].includes(capa)) return Boolean(presencias && presencias.laCancionLleva(capa));
    if (['tremolo', 'caja', 'organo', 'campana'].includes(capa)) return Boolean(terror && terror.instrumentosDeLaCancion().includes(capa));
    return true;   // coro, solista, segundo sinte: siempre disponibles
  }

  function elegir(lista, turno) {
    const disponibles = lista.filter(cancionLleva);
    return disponibles.length ? disponibles[((turno % disponibles.length) + disponibles.length) % disponibles.length] : null;
  }

  function sitioEnLaSeccion(compas) {
    const forma = miedo().forma;
    if (forma && typeof forma.sitioEnLaSeccion === 'function') return forma.sitioEnLaSeccion(compas);
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' ? (window.getAutoComposerPhaseAtBar(compas) || {}).key : '';
    return { fase: String(fase || ''), posicion: 0, largo: 1 };
  }

  /** La cara apaga al solista en el groove (dark industrial): el segundo sinte no tiene con quién turnarse y toca entero. */
  function elSolistaCallaEnElGroove() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const fila = receta && receta.planDeCapas && receta.planDeCapas.groove;
    return Boolean(fila && Array.isArray(fila.off) && fila.off.includes('lead'));
  }

  /** ¿Puede sonar `capa` en este compás de la canción? Fuera de dark, o con el director apagado, siempre. */
  function permite(capa, compas) {
    const { ajustes, vacio } = miedo();
    if ((ajustes && ajustes.director === false) || !Number.isFinite(compas)) return true;
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'dark') return true;
    const cancion = numeroDeCancion();
    if (typeof vacio === 'function' && vacio(compas)) {
      if (capa === 'campana') return false;   // ya tañe la de la partitura (MiedoDeDark.taner)
      if (SUSTOS_DEL_VACIO.includes(capa)) return capa === elegir(SUSTOS_DEL_VACIO, cancion + compas);
      return true;
    }
    const sitio = sitioEnLaSeccion(compas);
    if (sitio.fase === 'build') {
      if (EFECTOS_DE_SUBIDA.includes(capa)) return capa === elegir(EFECTOS_DE_SUBIDA, cancion);
      if (capa === 'coro') return false;
    }
    if (sitio.fase === 'break') {
      if (VOCES_DEL_BREAK.includes(capa)) return capa === elegir(VOCES_DEL_BREAK, cancion + Math.floor(sitio.posicion / COMPASES_DEL_BLOQUE));
      if (capa === 'latido') return sitio.posicion === sitio.largo - 1;
    }
    if (sitio.fase === 'peak' || sitio.fase === 'final') {
      if (capa === 'coro') return false;   // el segundo sinte sí: hace el ostinato debajo del tema del solista (12-13)
    }
    if (sitio.fase === 'groove') {
      if (capa === 'instrument') return elSolistaCallaEnElGroove() || compas % COMPASES_DEL_BLOQUE < COMPASES_DEL_BLOQUE / 2;
      if (capa === 'tremolo') return false;
    }
    return true;
  }

  // Dónde sonaría cada capa por su propia regla, sin director (para el diagnóstico). El coro, como era antes del director.
  const DONDE_SUENA = {
    escalera: /^(build|break)$/, chirrido: /^build$/, tremolo: /^(build|vacio)$/, coro: /^(break|build|peak|final)$/,
    caja: /^(break|intro|outro)$/, voces: /^(break|vacio)$/, detras: /^(break|vacio)$/, batido: /^(break|vacio)$/,
    latido: /^(break|vacio)$/, respiracion: /^vacio$/, campana: /^vacio$/, organo: /^(peak|final|break)$/,
    inhalacion: /^vacio$/, instrument: /^(groove|build|peak|final|break)$/,
  };
  /** Diagnóstico: qué capas de la canción pueden sonar en este compás (con el director encendido o apagado). */
  function reparto(compas) {
    const { vacio } = miedo();
    const donde = typeof vacio === 'function' && vacio(compas) ? 'vacio' : sitioEnLaSeccion(compas).fase;
    const directorApagado = (miedo().ajustes || {}).director === false;   // así cantaba el coro antes: también en subida y pico
    return CAPAS.filter((capa) => DONDE_SUENA[capa].test(donde) && cancionLleva(capa) && permite(capa, compas)
      && (capa !== 'coro' || donde === 'break' || directorApagado));
  }

  if (window.MiedoDeDark) window.MiedoDeDark.director = { permite, reparto, cancionLleva, elSolistaCallaEnElGroove };
})();
