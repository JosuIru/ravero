/**
 * LA PREMISA DE LA CANCIÓN — la decisión de nivel superior que no existía.
 * ============================================================================
 * (2026-09-01, del diagnóstico del usuario: "creo que con las herramientas que tenemos
 * podíamos hacer música mucho más sorprendente… caemos en los tópicos de género sin dejar
 * espacio a la evolución y la creatividad".)
 *
 * Auditado el motor, la creatividad entera vive en UN nivel: sortear dentro del vocabulario
 * del género — el lead de esta paleta, el kit de esta lista, la progresión de este pool. Un
 * sorteo entre opciones ya idiomáticas nunca puede producir algo que no fuera idiomático:
 * por construcción, el sistema solo sabe cumplir el tópico mejor o peor. Lo que faltaba es
 * una decisión POR ENCIMA del género, del tipo que toma un productor antes de grabar: "en
 * esta no entra la banda hasta la mitad", "esta no revienta, se apaga".
 *
 * Una premisa es una RESTRICCIÓN, no un adorno — y las restricciones son lo que convierte un
 * generador en alguien con criterio. Aquí gobiernan el presupuesto de voces simultáneas (el
 * mecanismo del director), porque la densidad es la variable que el motor nunca decide a
 * propósito: todo el mundo toca todo el rato y la única diferencia entre secciones es el
 * volumen.
 *
 *   · AUSTERA      — pocas voces de principio a fin. El cuarteto en vez de la orquesta;
 *                    lo que suena, se oye.
 *   · CRECIENTE    — la canción empieza con dos voces y termina con seis. Un arco de
 *                    ORQUESTACIÓN de verdad, no una rampa de faders sobre la misma masa.
 *   · TUTTI-ROTO   — todo normal hasta el clímax… y en el clímax se queda casi sola. El
 *                    anti-muro: donde el oyente espera que entre todo, entra el vacío.
 *
 * NO lleva lista negra de géneros, a propósito. La doctrina de "este género no recibe el
 * gesto por respeto a su idioma" es justo lo que ha ido congelando a los géneros con más
 * personalidad, que acaban siendo los que menos ideas reciben. Aquí no hace falta: donde no
 * hay exceso de voces el presupuesto no corta nada y la premisa se neutraliza sola (un
 * flamenco de cante y guitarra ya toca por debajo del tope).
 *
 * Knobs: window.PREMISA_DE_CANCION = true/false   → para TODOS / para NADIE (sin knob: por familia, ver abajo)
 *        window.PREMISA_PROB = 0..1               → cuota de canciones con premisa (def 0.45)
 *        window.PREMISA_FORZAR = 'austera'|'creciente'|'tutti-roto'  → para oírlas una a una
 * Sello: state.__premisaDeLaCancion · Traza: 'PremisaDeCancion'.
 */
(function () {
  'use strict';

  // Presupuesto de voces por escena del director. null = esta premisa no opina de esa
  // escena (manda el presupuesto que hubiera).
  const PREMISAS = {
    austera: {
      intro: 2, groove: 3, build: 3, 'clímax': 4, valle: 2, final: 4, outro: 2,
    },
    creciente: {
      intro: 2, groove: 3, build: 4, 'clímax': 6, valle: 2, final: 6, outro: 2,
    },
    'tutti-roto': {
      // Solo interviene en el pico: el resto de la canción va como siempre, para que el
      // hueco del clímax se note contra su propio contexto y no contra una canción rala.
      intro: null, groove: null, build: null, 'clímax': 2, valle: null, final: null, outro: null,
    },
  };
  const NOMBRES = Object.keys(PREMISAS);

  // Determinista por canción (mismo patrón que tonal-plan/transgresion): dos escuchas del
  // mismo tema traen la misma premisa — es parte de la canción, no un accidente.
  function hash(seed, salt) {
    let mezclado = ((Math.abs(Number(seed) || 0) + 1) * 2654435761 + salt * 40503) >>> 0;
    mezclado ^= mezclado >>> 13;
    mezclado = (mezclado * 1274126177) >>> 0;
    mezclado ^= mezclado >>> 16;
    // El `>>> 0` NO es decorativo: `^=` devuelve int32 CON SIGNO, así que sin normalizar
    // aquí la mitad de las semillas daban un hash NEGATIVO — y un negativo siempre es
    // menor que la probabilidad, o sea: el gesto disparaba siempre y el índice de la tabla
    // se iba a -1 (undefined). Cazado midiendo el reparto en 12 canciones, no leyendo.
    return (mezclado >>> 0) / 4294967296;
  }

  // POR GÉNERO desde 2026-09-02. La escucha dio el reparto real: a los géneros DE CAPAS
  // (trance) la premisa los dejaba esqueléticos, pero en celta "suena mucho mejor a true"
  // y en raggamuffin "yo diría que también". Tarde del 09-02, el usuario: "enciende la
  // premisa para todos los que la acepten". El criterio de ACEPTACIÓN es la familia de la
  // taxonomía, que es justo lo que separa los dos casos:
  //   · band y world SÍ: sus voces son instrumentos discretos y un arreglo escaso se oye
  //     como decisión (el cuarteto en vez de la orquesta). Incluye a las orquestas.
  //   · electronic y urban NO: viven del apilado simultáneo (supersaw+arp+pad+bajo), y
  //     recortar capas ahí no es austeridad, es quedarse sin género.
  //   · Las CAMAS de world tampoco: ambient, newage, chillout, lofi, ingravidez, sueño y
  //     palimpsesto son colchón por identidad (la lección de dark/ambient del 07-30:
  //     "eso no es respirar, es quedarse desnudo").
  // Override total: window.PREMISA_GENEROS_POR_DEFECTO = ['celtic', …] (lista cerrada).
  const FAMILIAS_QUE_ACEPTAN = new Set(['band', 'world']);
  const CAMAS_QUE_NO = /^(ambient|newage|chillout|lofi|ingravidez|sueno|palimpsesto)$/;
  // Respaldo si la taxonomía no está cargada: los dos validados de oído.
  const GENEROS_CON_PREMISA_POR_DEFECTO = ['celtic'];
  // FUSIÓN entra aunque la taxonomía la llame 'electronic' (2026-09-02): la premisa nació
  // de su diagnóstico ("no tiene pegada ni memorabilidad") y es una banda con máquina.
  const HIBRIDOS_QUE_SI = /^(fusion)$/;
  // RIDDIM, NO ARREGLO (2026-09-03, oído: "ragga se queda muy vacío muchos momentos debajo"):
  // reggae, ska y raggamuffin son música de capas FIJAS —bajo, skank, bubble y voz suenan
  // todo el rato y la dramaturgia la pone el dub, no el silencio—. La premisa austera
  // dejaba la intro en dos voces. Fuera los tres, como las camas.
  const RIDDIM_QUE_NO = /^(reggae|ska|raggamuffin)$/;
  function generoAceptaLaPremisa(genero) {
    if (Array.isArray(window.PREMISA_GENEROS_POR_DEFECTO)) return window.PREMISA_GENEROS_POR_DEFECTO.includes(genero);
    if (CAMAS_QUE_NO.test(genero)) return false;
    if (RIDDIM_QUE_NO.test(genero)) return false;
    if (HIBRIDOS_QUE_SI.test(genero)) return true;
    const familia = (typeof window.getGenreFamily === 'function') ? String(window.getGenreFamily(genero) || '') : '';
    if (familia) return FAMILIAS_QUE_ACEPTAN.has(familia);
    return GENEROS_CON_PREMISA_POR_DEFECTO.includes(genero);
  }
  let cache = null;
  function premisaDeLaCancion() {
    // OPT-IN global desde 2026-09-01 (mismo día de su estreno). Nació encendida por defecto
    // y la primera escucha real la tumbó: "trance y raggamuffin está como muy vacío". El
    // razonar de la cabecera ("donde no hay exceso no corta nada") era falso para los
    // géneros DE CAPAS: trance vive de supersaw+arp+pad+bajo sonando juntos, y la premisa
    // austera lo dejaba en 3 voces — y tutti-roto dejaba el drop en 2.
    // PREMISA_DE_CANCION=true la enciende para TODO; =false la apaga para todo (incluida
    // la lista por defecto); sin knob, manda la lista de géneros validados de oído.
    const premisaParaTodos = window.PREMISA_DE_CANCION === true;
    if (window.PREMISA_DE_CANCION === false) return null;
    // BARAJA DE SORPRESAS (2026-09-17): en sus géneros la premisa la reparte la baraja de la sesión
    // (sin repetir ni encadenar gestos). PREMISA_FORZAR sigue mandando para oír una concreta.
    const generoDeLaBaraja = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (!NOMBRES.includes(String(window.PREMISA_FORZAR || '').toLowerCase())
        && window.BarajaDeSorpresas?.gobierna?.(generoDeLaBaraja)) {
      const carta = window.BarajaDeSorpresas.cartaDeLaCancionActual();
      const premisaDeLaCarta = carta.familia === 'premisa' ? { nombre: carta.nombre, plan: PREMISAS[carta.nombre] } : null;
      if (window.state) window.state.__premisaDeLaCancion = premisaDeLaCarta ? carta.nombre : null;
      return premisaDeLaCarta;
    }
    if (!premisaParaTodos) {
      const generoActivo = String(window.state?.autoComposerGenre || '').toLowerCase();
      if (!generoAceptaLaPremisa(generoActivo)) return null;
    }
    const forzada = String(window.PREMISA_FORZAR || '').toLowerCase();
    if (NOMBRES.includes(forzada)) return { nombre: forzada, plan: PREMISAS[forzada] };
    const contador = Number(window.state?.autoComposerSongCounter) || 0;
    if (cache && cache.contador === contador) return cache.premisa;
    const prob = Number.isFinite(Number(window.PREMISA_PROB))
      ? Math.max(0, Math.min(1, Number(window.PREMISA_PROB))) : 0.45;
    let premisa = null;
    if (hash(contador, 71) < prob) {
      const nombre = NOMBRES[Math.floor(hash(contador, 83) * NOMBRES.length) % NOMBRES.length];
      premisa = { nombre, plan: PREMISAS[nombre] };
      const state = window.state || {};
      if (state.__premisaDeLaCancion !== nombre) {
        state.__premisaDeLaCancion = nombre;
        if (window.AutoDJCompositionTrace?.recordLayerEvents) {
          window.AutoDJCompositionTrace.recordLayerEvents('PremisaDeCancion', 1, { section: nombre });
        }
      }
    } else if (window.state) {
      window.state.__premisaDeLaCancion = null;
    }
    cache = { contador, premisa };
    return premisa;
  }

  /**
   * Voces simultáneas que la premisa concede en esta escena, o null si no opina.
   * Lo consulta el director musical (única superficie: el reparto de papeles).
   */
  function presupuestoDeVocesDeLaPremisa(escena) {
    const premisa = premisaDeLaCancion();
    if (!premisa) return null;
    // La cara cuyo pico ES la banda entera (las racenicas) no lo negocia: con `sinPremisa` la canción no le quita voces.
    if (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()?.sinPremisa === true) return null;
    const valor = premisa.plan[String(escena || '').toLowerCase()];
    return Number.isFinite(valor) ? valor : null;
  }

  // Un solo global por módulo (convención antifrágil del proyecto).
  window.PremisaDeCancion = {
    deLaCancion: premisaDeLaCancion,
    presupuestoDeVoces: presupuestoDeVocesDeLaPremisa,
  };
})();
