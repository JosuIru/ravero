/**
 * EL BREAK DE RAVE DEL HARD TECHNO (2026-11-22)
 * ================================================================================================
 * El usuario: «¿algo más para hard techno?» → la cara «neo-rave» y breaks de rave en los picos. Lo que suena hoy en el
 * hard techno que mira al rave de los 90 es un break troceado POR ENCIMA del bombo a negras: el bombo no se mueve —es lo
 * que hace que siga siendo hard techno— y la caja y el charles dejan de ser rejilla de máquina y ruedan como un break.
 *
 * No es el break troceado del dnb (break-troceado.js), que sustituye la batería entera: aquí el bombo es intocable y
 * este archivo solo decide la CAJA y el CHARLES (y calla la palmada, que doblaría la caja). Cada canción elige uno de
 * tres bucles de dos compases, escritos para esto (caja en 2 y 4 con fantasmas, charles que acentúa el contratiempo;
 * ninguno es la transcripción de un break grabado), y en el último compás de cada frase de 8 lo EDITA como en el
 * sampler: la segunda mitad repite trozos de la primera y acaba en redoble de caja que crece.
 *
 * DÓNDE SUENA
 *   · cara «neo-rave» (receta.breakDeRave): en groove y picos, desde la segunda frase del groove: es su batería.
 *   · las demás caras de hard techno: una canción de cada cuatro, ocho compases en mitad de cada pico de ≥24 compases
 *     (desde el compás 8 o el 16 del pico, por canción). De vez en cuando: si sonara siempre sería la fórmula nueva.
 * Nunca en un compás con gesto planificado (ruptura, tartamudeo…: manda el gesto) ni en los dos últimos de la sección.
 *
 * Lo pregunta schedule-note por cada golpe, con el contrato de BarajaDeBuilds.golpe: false calla, { fuerza } suena
 * aunque el patrón no lo pida, null deja el patrón. Namespace único: window.BreakDeRave.
 */
(function () {
  'use strict';

  const GENERO = 'hardtechno';
  const FANTASMA = 0.4;
  const FRASE = 8;
  const COMPASES_LIBRES_AL_FINAL = 2;
  const UNA_CANCION_DE = 4;
  const TRAMO_EN_EL_PICO = 8;

  const charlesQueRueda = (extra) => Object.assign({ 0: 0.5, 2: 0.85, 4: 0.45, 6: 0.85, 8: 0.5, 10: 0.85, 12: 0.45, 14: 0.85 }, extra);
  const BUCLES = {
    // El que empuja: la caja se adelanta al 3 y remata con un fantasma antes del uno.
    empuja: [
      { caja: { 4: 1, 10: 0.55, 12: 1 }, charles: charlesQueRueda({}) },
      { caja: { 4: 1, 7: FANTASMA, 12: 1, 14: 0.6, 15: FANTASMA }, charles: charlesQueRueda({ 15: 0.4 }) },
    ],
    // El que salta: charles solo a contratiempo, con huecos; la caja se arrastra detrás del 3.
    salta: [
      { caja: { 4: 1, 9: FANTASMA, 12: 1 }, charles: { 2: 0.85, 6: 0.85, 7: 0.4, 10: 0.85, 14: 0.85 } },
      { caja: { 4: 1, 11: 0.6, 12: 1, 14: FANTASMA }, charles: { 2: 0.85, 6: 0.85, 10: 0.85, 11: 0.4, 14: 0.85 } },
    ],
    // El que rueda: charles a semicorcheas suaves con el contratiempo arriba; caja con fantasmas pegados.
    rueda: [
      { caja: { 4: 1, 6: FANTASMA, 12: 1, 13: FANTASMA }, charles: charlesQueRueda({ 1: 0.3, 3: 0.3, 5: 0.3, 7: 0.3, 9: 0.3, 11: 0.3, 13: 0.3, 15: 0.3 }) },
      { caja: { 4: 1, 10: FANTASMA, 12: 1, 15: 0.7 }, charles: charlesQueRueda({ 1: 0.3, 5: 0.3, 9: 0.3, 13: 0.3 }) },
    ],
  };
  const NOMBRES_DE_BUCLE = Object.keys(BUCLES);
  const stats = { golpes: 0, compases: new Set() };

  // Con mezcla final (la de murmur3): el producto solo era lineal en la canción y el módulo salía PERIÓDICO —medido 11-22:
  // «una de cada cuatro» caía en las canciones 3, 7, 11, 15… y siempre en el mismo compás—, otra fórmula.
  function hashEntero(a, b) {
    let mezcla = (((Math.abs(a) + 1) * 2654435761) ^ ((Math.abs(b) + 7) * 40503)) >>> 0;
    mezcla = Math.imul(mezcla ^ (mezcla >>> 16), 0x85ebca6b) >>> 0;
    mezcla = Math.imul(mezcla ^ (mezcla >>> 13), 0xc2b2ae35) >>> 0;
    return (mezcla ^ (mezcla >>> 16)) >>> 0;
  }
  const PIEZA = (pista) => {
    const nombre = String(pista || '').toLowerCase();
    if (/^snare/.test(nombre)) return 'caja';
    if (/^(hihat|hat)/.test(nombre)) return 'charles';
    if (/^clap/.test(nombre)) return 'palmada';
    return null;
  };
  const faseEn = (compas) => String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase();

  // La sección que contiene al compás (groove o pico), con su inicio y su fin; caché por compás y forma.
  const cache = new Map();
  function seccionDe(compasPedido) {
    // La batería pregunta con el compás de la ventana del arreglo, que vuelve a 0: sin pasarlo al de la canción, tras la
    // vuelta el paseo se paraba en el 0 local y el break volvía a empezar (o no salía) a mitad de pico (2026-12-25).
    const compas = window.normalizarCompasAlRelojMusical?.(compasPedido) ?? compasPedido;
    const reloj = window.getAutoComposerPhaseAtBar?.(compas);
    const llave = `${compas}|${reloj ? `${reloj.startBar}:${reloj.totalBars}` : ''}`;
    if (cache.has(llave)) return cache.get(llave);
    if (cache.size > 512) cache.clear();
    const fase = faseEn(compas);
    const familia = /^(peak|drop|final)$/.test(fase) ? /^(peak|drop|final)$/ : (fase === 'groove' ? /^groove$/ : null);
    let seccion = null;
    if (familia) {
      let inicio = compas;
      while (inicio > 0 && compas - inicio < 160 && familia.test(faseEn(inicio - 1))) inicio -= 1;
      let fin = compas + 1;
      while (fin - compas < 160 && familia.test(faseEn(fin))) fin += 1;
      seccion = { esPico: fase !== 'groove', inicio, dentro: compas - inicio, largo: fin - inicio, quedan: fin - compas };
    }
    cache.set(llave, seccion);
    return seccion;
  }

  function cancionActual() {
    return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  }

  /** ¿Este compás lleva break de rave? Devuelve el bucle de la canción o null. */
  function bucleDelCompas(compas) {
    const estado = window.state || {};
    if (String(estado.autoComposerGenre || '').toLowerCase() !== GENERO || estado.__gestoHipnotico) return null;
    const seccion = seccionDe(compas);
    if (!seccion || seccion.quedan <= COMPASES_LIBRES_AL_FINAL) return null;
    const cancion = cancionActual();
    const receta = estado.autoComposerSongRecipe || {};
    let suena = false;
    if (receta.breakDeRave === true) {
      suena = seccion.esPico || seccion.dentro >= FRASE;
    } else if (seccion.esPico && seccion.largo >= 24 && hashEntero(cancion, 409) % UNA_CANCION_DE === 0) {
      const desde = seccion.largo >= 32 && hashEntero(cancion, 811) % 2 === 1 ? 16 : 8;
      suena = seccion.dentro >= desde && seccion.dentro < desde + TRAMO_EN_EL_PICO;
    }
    if (!suena) return null;
    return { nombre: NOMBRES_DE_BUCLE[hashEntero(cancion, 1201) % NOMBRES_DE_BUCLE.length], seccion };
  }

  function golpe(pista, paso, pasoAbsoluto) {
    const pieza = PIEZA(pista);
    if (!pieza || !Number.isFinite(Number(pasoAbsoluto))) return null;
    const pasosPorCompas = window.STEPS || 16;
    const compas = Math.floor(Number(pasoAbsoluto) / pasosPorCompas);
    const delCompas = bucleDelCompas(compas);
    if (!delCompas) return null;
    if (pieza === 'palmada') return false;
    const pasoDelCompas = Math.round(Number(paso) || 0);
    const bucle = BUCLES[delCompas.nombre][delCompas.seccion.dentro % 2];
    const cierraLaFrase = delCompas.seccion.dentro % FRASE === FRASE - 1;
    let fuerza = null;
    if (cierraLaFrase && pasoDelCompas >= 8) {
      // LA EDICIÓN DEL SAMPLER: el tercer tiempo repite el segundo; el cuarto es caja a semicorcheas que crece.
      if (pasoDelCompas < 12) fuerza = bucle[pieza][pasoDelCompas - 4];
      else if (pieza === 'caja') fuerza = 0.5 + 0.5 * ((pasoDelCompas - 12) / 3);
      else fuerza = null;
    } else {
      fuerza = bucle[pieza][pasoDelCompas];
    }
    if (fuerza == null) return false;
    stats.golpes += 1;
    stats.compases.add(compas);
    return { fuerza };
  }

  window.BreakDeRave = { golpe, bucleDelCompas, BUCLES, stats };
})();
