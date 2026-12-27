/**
 * BASES POR CANCIÓN — cada canción de una cara de club saca SU base: kit, charles, bajo. (2026-12-17)
 * ================================================================================================
 * Nació en techno (techno-por-cara.js, 12-16, el usuario: «la base búnker no cambia nunca»): cada cara declaraba UN kit,
 * UN juego de nodos del charles y UN bajo, y todas sus canciones sonaban sobre la misma base. La misma vara
 * (scripts/eval/auditoria-de-caras.js, 3 canciones por cara) sobre el resto del club el 12-17: 50 de 63 caras RÍGIDAS,
 * y lo que menos cambiaba era justo la base —minimal con el timbre a 0,00 en seis de sus siete caras—. El mecanismo
 * sale aquí para que cada género declare sus bases sin copiar el sorteo.
 *
 * Una base es un objeto con lo que quiera cambiar (todo opcional):
 *   kitReal       kit de muestras: 'industrial' | '909' | '808' | 'club' | 'sintetico' | …  (real-drum-samples)
 *   kitSintetico  { kick, snare, hihat, clap } presets del sinte                           (genre-drum-presets)
 *   charles       { nodos, densidad: { break, intro, groove, build, pico }, fuerza? }      (charles-de-grids)
 *   bajoMedio     ajuste de la capa media del bajo                                         (get-config)
 *   …y lo que lea el propio género (techno: `bajo`, `b2`).
 * La base vacía `{}` es «lo de la cara»: así la cara de siempre sigue sonando en una de cada N canciones.
 *
 * Fija dentro de la canción (se siembra con el número de canción) y NUNCA la misma que la canción anterior de esa
 * cara: el sorteo puro repetía (medido en búnker: 3 de 4 canciones seguidas con la misma).
 *
 *   window.BasesPorCancion.registrar(genero, tablaPorCara, { porSubgenero?, semilla?, semillaOtra? })
 *   window.BasesPorCancion.deLaCancion(genero?, cara?, contadorDeCancion?) → base | null
 */
(function () {
  'use strict';

  const REGISTRO = {};
  const RECUERDO = {};
  const clave = (texto) => String(texto || '').toLowerCase();

  function recetaViva() {
    try {
      if (typeof window.getActiveSongRecipe === 'function') return window.getActiveSongRecipe() || {};
    } catch (error) { window.RedDeFallos?.avisar(error, 'receta para la base de la canción'); }
    return ((window.state || {}).autoComposerSongRecipe) || {};
  }

  window.BasesPorCancion = {
    registrar(genero, tablaPorCara, opciones = {}) {
      const nombre = clave(genero);
      REGISTRO[nombre] = {
        tabla: tablaPorCara,
        // techno nombra sus caras por subgénero (tk-bunker); el resto, por nombre (varias comparten subgénero).
        porSubgenero: opciones.porSubgenero === true,
        semilla: opciones.semilla || `${nombre}|base-de-la-cancion`,
        semillaOtra: opciones.semillaOtra || `${nombre}|otra-base`,
      };
    },
    /** Todos los kits de muestras que pueden pedir las bases de un género, en cualquiera de sus caras. */
    kitsDe(genero) {
      const registro = REGISTRO[clave(genero)];
      return registro ? Object.values(registro.tabla).flat().map((base) => base && base.kitReal).filter(Boolean) : [];
    },
    deLaCancion(genero, cara, contadorDeCancion) {
      const estado = window.state || {};
      const registro = REGISTRO[clave(genero || estado.autoComposerGenre)];
      if (!registro) return null;
      const receta = cara ? null : recetaViva();
      const nombreDeLaCara = clave(cara || (registro.porSubgenero ? receta.subgenre : receta.name));
      const bases = registro.tabla[nombreDeLaCara];
      if (!Array.isArray(bases) || !bases.length) return null;
      if (bases.length === 1 || !window.Semillas) return bases[0];
      const cancion = Number(contadorDeCancion !== undefined ? contadorDeCancion : estado.autoComposerSongCounter) || 0;
      const llave = `${registro.semilla}|${nombreDeLaCara}`;
      const recuerdo = RECUERDO[llave] || (RECUERDO[llave] = { porCancion: new Map(), ultima: null });
      if (!recuerdo.porCancion.has(cancion)) {
        let indice = window.Semillas.indiceEstable(`${registro.semilla}|${nombreDeLaCara}|${cancion}`, bases.length);
        if (indice === recuerdo.ultima) {
          indice = (indice + 1 + window.Semillas.indiceEstable(`${registro.semillaOtra}|${nombreDeLaCara}|${cancion}`, bases.length - 1)) % bases.length;
        }
        recuerdo.porCancion.set(cancion, indice);
        recuerdo.ultima = indice;
        // La máquina o el kit que pide la base nueva se carga ya: prepararKitDelGenero lee el kit de la cara (que ahora es
        // el de esta base) y no repite lo ya cargado. Sin ella, la primera canción con la 606 sonaba con el kit de siempre.
        if (bases[indice] && bases[indice].kitReal && typeof window.prepararKitDelGenero === 'function') {
          const generoDelKit = clave(genero || estado.autoComposerGenre);
          setTimeout(() => {
            try { window.prepararKitDelGenero(generoDelKit); } catch (error) { window.RedDeFallos?.avisar(error, 'kit de la base de la canción'); }
          }, 0);
        }
      }
      return bases[recuerdo.porCancion.get(cancion)];
    },
  };
})();
