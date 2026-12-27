/**
 * CHARLES DE GRIDS — el charles de techno y house sale del mapa de importancia del Grids. (2026-10-28)
 * ================================================================================================
 * Investigación de aparatos (docs/investigacion/aparatos-electronica-2026-10-28, notas/ritmo_elektron_grids_909.md):
 * el Grids de Mutable Instruments no guarda patrones de sí/no sino un NIVEL de importancia 0-255 por paso, sacado de
 * una colección de loops electrónicos. La densidad es un umbral (suena si nivel > 255 − densidad) y el acento sale
 * gratis (nivel > 192). Así la sección sube o baja de intensidad quitando y poniendo golpes SIEMPRE en el mismo
 * orden —los estructurales primero—, como una caja de ritmos, y no sorteando otro patrón.
 * Hasta hoy el charles de techno salía del modelo aprendido de baterías tocadas por personas (Groove MIDI):
 * `.X.X...XX..X...X`, sin el contratiempo de corchea que es la firma del 909.
 *
 * Solo el charles (bombo y caja siguen como estaban), en las siete caras de techno, cada una con SU zona del mapa
 * y su curva de densidad (2026-10-28, peaktime primero; las otras seis el mismo día, a petición del usuario):
 *   tk-peaktime   el 909 que empuja: los siete nodos con más contratiempo, de corcheas a semicorcheas en el pico;
 *   tk-warehouse  nave vacía: los nodos ESCASOS (contratiempo arriba y casi nada fuera) y densidades bajas;
 *   tk-push       pares que empujan: los nodos con más peso en semicorcheas, y densidades altas — rueda;
 *   tk-bunker     rodante sin tregua: los nodos más parejos y densidades muy altas y casi planas entre secciones;
 *   tk-deepdub    el pedal quieto del dub: contratiempo con fantasmas débiles, densidad baja y golpe más suave;
 *   tk-hipnotico  el bucle que no se mueve: corcheas parejas y una curva casi plana entre secciones;
 *   tk-melodica   el techno melódico: semicorcheas suaves que empujan por debajo de la melodía, densidad media.
 * HOUSE (2026-10-29, a petición del usuario), por NOMBRE de cara (varias comparten subgénero). Densidades iguales
 * o por debajo de lo que sonaba («las escobillas suenan demasiado», 10-11: medido peak con 11 golpes por compás,
 * dark con el dibujo irregular del modelo aprendido). uk-garage se queda fuera: su 2-step es su drumVariant.
 * Por canción se eligen dos nodos vecinos de la lista de la cara y un balance entre ellos (la interpolación de
 * Grids); por sección, la densidad. La variación de compás la pone después strudel-drum-variation (`4:4`, `8:8`).
 *
 *   window.CharlesDeGrids.aplicar(patron, genero, seccion) → patrón con hihat/hihatVelocity del mapa (o el mismo)
 */
(function () {
  'use strict';

  // Fila HH de los nodos de pichenettes/eurorack grids/resources.cc, en semicorcheas (los pasos pares de las 32
  // fusas). Generado desde la tabla de las notas, no transcrito.
  const CHARLES_DE_LOS_NODOS = {
    21: [109, 109, 255, 0, 72, 72, 218, 0, 145, 182, 255, 0, 36, 36, 218, 8],
    20: [36, 36, 145, 0, 72, 72, 182, 0, 72, 72, 218, 0, 109, 109, 255, 0],
    5: [178, 102, 255, 76, 127, 76, 229, 76, 153, 102, 255, 25, 127, 51, 204, 51],
    4: [76, 25, 255, 127, 153, 51, 204, 102, 76, 51, 229, 127, 153, 51, 178, 102],
    11: [145, 109, 218, 72, 145, 72, 218, 109, 182, 109, 255, 72, 182, 36, 255, 109],
    9: [115, 46, 255, 185, 139, 23, 208, 115, 231, 69, 255, 162, 139, 115, 231, 92],
    1: [159, 159, 255, 63, 159, 159, 191, 31, 159, 127, 255, 31, 159, 127, 223, 95],
    0: [170, 113, 255, 56, 170, 141, 198, 56, 170, 113, 226, 28, 170, 113, 198, 85],
  };

  // Por cara: los nodos (en orden de vecindad) y la densidad 0-1 por sección. Elegidos midiendo cada nodo:
  // contratiempo = media de los pasos 2-6-10-14; semicorcheas = media de los impares; negras = 0-4-8-12.
  //   peaktime: contratiempo de 236 (21) a 216 (4) — los siete más a contratiempo.
  //   warehouse: 21 (fuera del contratiempo 51/90), 20 (36/72), 4 (80/114); el 22 no: le falta el paso 10.
  //   push: semicorcheas 101 (9), 99 (1), 88 (0), 86 (11) sin perder el contratiempo; el 13 no: su golpe
  //   más fuerte cae en la negra (charles a tiempo, otro género).
  //   bunker: los más parejos (media + mínimo: 1, 11, 0); con 0,75 el nodo 1 suena en 13 de 16 pasos. Comparte
  //   vecindad con push: lo que los separa es la curva —bunker casi no se mueve entre secciones—.
  //   deepdub: contratiempo ≥ 216 con semicorcheas débiles (5: 70, 4: 80, 21: 51), que con la densidad baja
  //   asoman solo en el pico; `fuerza` 0,75 baja todo el charles: en el dub el golpe es un roce.
  //   hipnotico: nodos parejos (5, 11, 9) con la curva casi plana —lo que hipnotiza es que el charles apenas cambie
  //   entre secciones—. Arriba, en semicorcheas (10-30, carta: «hats en semicorcheas continuas, 12-16 golpes», medido
  //   8 con 0,48): con 0,72 los tres nodos dan 13-15 golpes.
  //   melodica: contratiempo con semicorcheas de peso medio (4: 80, 9: 101, 1: 99), densidad media y `fuerza`
  //   0,85: el charles empuja por debajo de la melodía sin competir con ella.
  const CARAS_DE_TECHNO = {
    'tk-peaktime':  { nodos: [21, 20, 5, 4, 11, 9, 1], densidad: { break: 0.28, intro: 0.38, groove: 0.48, build: 0.55, pico: 0.66 } },
    'tk-warehouse': { nodos: [21, 20, 4],              densidad: { break: 0.22, intro: 0.30, groove: 0.38, build: 0.46, pico: 0.55 } },
    'tk-push':      { nodos: [9, 1, 0, 11],            densidad: { break: 0.30, intro: 0.42, groove: 0.55, build: 0.62, pico: 0.72 } },
    'tk-bunker':    { nodos: [1, 11, 0],               densidad: { break: 0.45, intro: 0.62, groove: 0.75, build: 0.78, pico: 0.82 } },
    'tk-deepdub':   { nodos: [4, 5, 21],               densidad: { break: 0.25, intro: 0.32, groove: 0.42, build: 0.50, pico: 0.56 }, fuerza: 0.75 },
    'tk-hipnotico': { nodos: [5, 11, 9],               densidad: { break: 0.60, intro: 0.66, groove: 0.72, build: 0.74, pico: 0.76 } },
    'tk-melodica':  { nodos: [4, 9, 1],                densidad: { break: 0.30, intro: 0.40, groove: 0.52, build: 0.60, pico: 0.68 }, fuerza: 0.85 },
  };

  // House: el contratiempo abierto es la seña (la apertura la pone el patrón de sección y aquí se conserva).
  //   classic / disco-house: contratiempo fuerte (21, 20, 5), densidad media — el Chicago y el disco a corcheas.
  //   deep / soulful / soulful-house: contratiempo con fantasmas débiles (4, 5, 21), baja y fuerza 0,8.
  //   peak / progressive / melodic-house: corcheas que se llenan hacia el pico (5, 4, 11, 9); pico 0,60 y no 0,68:
  //   con 0,68 el pico de peak daba 12 golpes por compás, uno más que antes (progressive sale antes, esqueleto fijo).
  //   jackin: semicorcheas con peso (9, 1, 0), la más densa — el jack es eso.
  //   dark: los nodos escasos de warehouse (21, 20, 4), algo más llena que ella.
  const SUAVE_DE_HOUSE = { nodos: [4, 5, 21], densidad: { break: 0.25, intro: 0.32, groove: 0.40, build: 0.46, pico: 0.52 }, fuerza: 0.8 };
  const CLASICO_DE_HOUSE = { nodos: [21, 20, 5], densidad: { break: 0.30, intro: 0.40, groove: 0.48, build: 0.56, pico: 0.64 } };
  const ARRIBA_DE_HOUSE = { nodos: [5, 4, 11, 9], densidad: { break: 0.30, intro: 0.40, groove: 0.50, build: 0.56, pico: 0.60 } };
  const CARAS_DE_HOUSE = {
    classic: CLASICO_DE_HOUSE, 'disco-house': CLASICO_DE_HOUSE,
    deep: SUAVE_DE_HOUSE, soulful: SUAVE_DE_HOUSE, 'soulful-house': SUAVE_DE_HOUSE,
    peak: ARRIBA_DE_HOUSE, progressive: ARRIBA_DE_HOUSE, 'melodic-house': ARRIBA_DE_HOUSE,
    jackin: { nodos: [9, 1, 0], densidad: { break: 0.32, intro: 0.46, groove: 0.58, build: 0.64, pico: 0.72 } },
    dark: { nodos: [21, 20, 4], densidad: { break: 0.24, intro: 0.34, groove: 0.42, build: 0.50, pico: 0.58 } },
  };

  // HARD TECHNO (2026-12-27, «la base es siempre la misma»). Su charles tenía dos dibujos para ocho caras: cuatro golpes a
  // contratiempo o los dieciséis. Densidades según su carta: schranz y hard-groove, 12 golpes o más; hipnotico, el
  // contratiempo y poco más, con la curva plana (variación por microcambios); el resto, del contratiempo hacia arriba.
  const CARAS_DE_HARDTECHNO = {
    schranz:           { nodos: [1, 11, 9, 0], densidad: { break: 0.55, intro: 0.72, groove: 0.84, build: 0.86, pico: 0.88 } },
    'hard-groove':     { nodos: [9, 1, 0, 11], densidad: { break: 0.55, intro: 0.72, groove: 0.84, build: 0.86, pico: 0.88 } },
    hipnotico:         { nodos: [21, 20, 5], densidad: { break: 0.32, intro: 0.36, groove: 0.42, build: 0.44, pico: 0.46 } },
    'acid-hard':       { nodos: [21, 5, 4, 9], densidad: { break: 0.28, intro: 0.38, groove: 0.50, build: 0.60, pico: 0.72 } },
    'industrial-hard': { nodos: [4, 9, 1, 0], densidad: { break: 0.28, intro: 0.40, groove: 0.54, build: 0.62, pico: 0.74 } },
    mainstage:         { nodos: [21, 20, 5, 4], densidad: { break: 0.24, intro: 0.34, groove: 0.44, build: 0.54, pico: 0.66 } },
    'neo-rave':        { nodos: [5, 4, 11, 9], densidad: { break: 0.28, intro: 0.38, groove: 0.48, build: 0.60, pico: 0.70 } },
    descontrol:        { nodos: [9, 1, 21, 4], densidad: { break: 0.26, intro: 0.38, groove: 0.52, build: 0.64, pico: 0.76 } },
  };

  // La ficha de la cara que suena: techno la nombra por subgénero; house, por nombre.
  function fichaDeLaCara(genero) {
    const receta = (window.state && window.state.autoComposerSongRecipe) || {};
    const nombreDelGenero = String(genero || '').toLowerCase();
    // Búnker saca su charles de la base del sótano de la canción (techno-por-cara.js, 12-16): con un solo juego de
    // nodos y la curva plana, el charles era el mismo en todas sus canciones.
    // Desde el 12-17 cualquier género de club puede traer el charles en la base de la canción (bases-por-cancion.js).
    const baseDeLaCancion = window.BasesPorCancion && window.BasesPorCancion.deLaCancion(nombreDelGenero);
    if (baseDeLaCancion && baseDeLaCancion.charles) return baseDeLaCancion.charles;
    if (nombreDelGenero === 'techno') return CARAS_DE_TECHNO[receta.subgenre] || null;
    if (nombreDelGenero === 'house') return CARAS_DE_HOUSE[receta.name] || null;
    if (nombreDelGenero === 'hardtechno') return CARAS_DE_HARDTECHNO[receta.name] || null;
    return null;
  }

  // La intro y el break dejan solo lo estructural; el pico, lo más denso de la cara.
  function densidadDeLaSeccion(seccion, ficha) {
    const densidad = (ficha || CARAS_DE_TECHNO['tk-peaktime']).densidad;
    const nombre = String(seccion || '').toLowerCase();
    if (/break/.test(nombre)) return densidad.break;
    if (/intro|outro/.test(nombre)) return densidad.intro;
    if (/build/.test(nombre)) return densidad.build;
    if (/drop|chorus|peak|climax|pico/.test(nombre)) return densidad.pico;
    return densidad.groove;
  }

  // La pareja de nodos y el balance, por canción (10-30): salían de autoComposerSongVariant, que vale 0-3, y con
  // tres nodos solo había dos charles posibles por cara —medido: deep 1 y deep 2, el mismo—. Ahora del número de
  // canción: cualquier punto entre los nodos vecinos, que es lo que hace el Grids al girar el mando.
  function nivelesDeLaCancion(nodos, genero) {
    const estado = window.state || {};
    const dado = window.Semillas
      ? window.Semillas.azar(String(genero || ''), Math.abs(Number(estado.autoComposerSongCounter)) || 0, 'charles-de-grids')
      : null;
    const variante = Math.abs(Number(estado.autoComposerSongVariant) || 0);
    const primero = dado ? Math.floor(dado() * (nodos.length - 1)) : variante % (nodos.length - 1);
    const balance = dado ? dado() : ((variante * 0.618034) % 1);
    const nodoA = CHARLES_DE_LOS_NODOS[nodos[primero]];
    const nodoB = CHARLES_DE_LOS_NODOS[nodos[primero + 1]];
    return nodoA.map((nivel, paso) => Math.round(nivel * (1 - balance) + nodoB[paso] * balance));
  }

  function aplicar(patron, genero, seccion) {
    const ficha = fichaDeLaCara(genero);
    if (!ficha) return patron;
    if (!patron || !Array.isArray(patron.hihat) || patron.hihat.length !== 16) return patron;
    const umbral = 255 - densidadDeLaSeccion(seccion, ficha) * 255;
    const niveles = nivelesDeLaCancion(ficha.nodos, genero);
    const hihat = niveles.map((nivel) => (nivel > umbral ? 1 : 0));
    // Acento como en Grids (> 192); el resto, más flojo cuanto menos importa el golpe.
    const fuerza = Number(ficha.fuerza) || 1;
    const hihatVelocity = niveles.map((nivel, paso) => (hihat[paso] ? fuerza * (nivel > 192 ? 1 : 0.55 + 0.35 * nivel / 255) : 0));
    const resultado = { ...patron, hihat, hihatVelocity };
    if (Array.isArray(patron.hihatOpenness) && patron.hihatOpenness.length === 16) {
      resultado.hihatOpenness = patron.hihatOpenness.map((apertura, paso) => (hihat[paso] ? apertura : 0));
    }
    return resultado;
  }

  /** ¿El charles de este compás es el del mapa? run-bar lo pregunta para que la plantilla de la variante no lo pise. */
  function llevaElCharles(genero) { return Boolean(fichaDeLaCara(genero)); }

  window.CharlesDeGrids = { aplicar, densidadDeLaSeccion, llevaElCharles };
})();
