/**
 * PARTITURA DESDE LAS SECCIONES — la forma de la partitura única para los géneros de lista de secciones (2026-10-12;
 * las bandas, 2026-10-13).
 * ================================================================================================
 * El usuario, tras el club: «dale» al resto. Urbano, atmósferas, mundo y canción no tienen arco propio: su
 * perfil de fases es la plantilla base y su forma sale de una LISTA DE SECCIONES (forma-por-secciones.js:
 * PLANES_EXTRA o el plan del género, p. ej. hiphop Intro·Verse·Hook·Verse·Hook·Bridge·Hook·Outro). Variar
 * su arco no serviría (dejaría de ser plantilla y FormaPorSecciones cambiaría de fuente, perdiendo el
 * verso y el gancho); lo que se varía es la LISTA:
 *
 *   candidata 0 — la lista de hoy (no se devuelve nada: manda lo de siempre).
 *   las demás   — una mutación del repertorio de su familia y largos que respiran por unidades de frase:
 *                 el gancho primero, el último estribillo doble, sin puente, un verso más antes del final,
 *                 el respiro antes del último clímax. ajustarAFrases las encaja después en el ciclo.
 *
 * Lo llama partitura-unica.js. Namespace: window.PartituraDesdeLasSecciones.
 */
(function () {
  'use strict';

  // Repertorio por familia: lo que es idioma en cada una. Lo urbano abre con el gancho y dobla el último;
  // lo atmosférico no tiene gancho que adelantar, solo respira; el flamenco y la balcánica no adelantan
  // el clímax (el cante y el horo crecen hacia él).
  // OJO: ajustarAFrases encaja después la lista en el ciclo estirando o encogiendo cuerpo y clímax, así que un
  // simple cambio de largo se BORRA (medido: el «verso corto» de lofi salía idéntico a la lista de hoy). Lo que
  // sobrevive es la ESTRUCTURA: añadir o quitar una sección cambia las proporciones (el estribillo doble de
  // flamenco: clímax de 24 → 40 compases). Por eso el repertorio es estructural; los largos solo mueven la intro.
  const FAMILIAS = [
    { generos: /^(hiphop|trap|drill|reggaeton|afrobeats|raggamuffin)$/, mutaciones: ['largos', 'gancho-primero', 'estribillo-doble', 'sin-puente', 'verso-extra'] },
    { generos: /^(acustico|synthwave|lofi)$/, mutaciones: ['largos', 'gancho-primero', 'estribillo-doble', 'verso-extra', 'respiro-al-final'] },
    { generos: /^(ambient|newage|chillout|cinematic)$/, mutaciones: ['largos', 'verso-extra', 'estribillo-doble', 'respiro-al-final'] },
    { generos: /^(flamenco|balkan)$/, mutaciones: ['largos', 'estribillo-doble', 'verso-extra'] },
    { generos: /^(balkanbeats|fusion)$/, mutaciones: ['largos', 'estribillo-doble', 'verso-extra'] },
    // LAS BANDAS (2026-10-13, T5 del plan). Su forma también es una lista (ROCK_REAL64, POP_REAL64…) y band-composer
    // resuelve la sección por el mismo reloj (deriveSectionFromArrangement), así que basta con variar la lista. El
    // repertorio es el de cada idioma: el solo de guitarra antes del último estribillo en rock y country, el gancho
    // primero en pop y punk, otro coro de solo en jazz y blues. Blues y jazz cuentan por SU coro (12 y 16), no por 8.
    { generos: /^(rock|metal|hardrock|grunge|funkrock)$/, mutaciones: ['largos', 'estribillo-doble', 'sin-puente', 'verso-extra', 'solo'] },
    { generos: /^(punk|ska)$/, mutaciones: ['largos', 'gancho-primero', 'estribillo-doble', 'sin-puente'] },
    { generos: /^(pop|rnb|soul|gospel)$/, mutaciones: ['largos', 'gancho-primero', 'estribillo-doble', 'sin-puente', 'verso-extra', 'respiro-al-final'] },
    { generos: /^reggae$/, mutaciones: ['largos', 'estribillo-doble', 'verso-extra', 'respiro-al-final'] },
    { generos: /^country$/, mutaciones: ['largos', 'estribillo-doble', 'sin-puente', 'verso-extra', 'solo'] },
    { generos: /^(funk|salsa|latin)$/, mutaciones: ['largos', 'estribillo-doble', 'verso-extra', 'solo'] },
    { generos: /^blues$/, unidad: 12, mutaciones: ['largos', 'solo', 'verso-extra'] },
    { generos: /^jazz$/, unidad: 16, mutaciones: ['largos', 'solo'] },
    { generos: /^bossanova$/, mutaciones: ['largos', 'verso-extra', 'solo'] },
  ];
  const GENEROS = /^(hiphop|trap|drill|reggaeton|afrobeats|raggamuffin|acustico|synthwave|ambient|newage|chillout|cinematic|lofi|flamenco|balkan|balkanbeats|fusion|rock|metal|hardrock|grunge|funkrock|punk|ska|pop|rnb|soul|gospel|reggae|country|funk|salsa|latin|blues|jazz|bossanova)$/;

  const tipoDe = (seccion) => (window.FormaPorSecciones ? window.FormaPorSecciones.tipoDeSeccion(seccion.name) : 'cuerpo');
  const UNIDAD_POR_DEFECTO = 8;

  const MUTACIONES = {
    largos: (secciones) => secciones,
    'gancho-primero': (secciones, UNIDAD) => {
      const primerCuerpo = secciones.findIndex((seccion) => tipoDe(seccion) === 'cuerpo');
      const primerClima = secciones.findIndex((seccion) => tipoDe(seccion) === 'clima');
      if (primerCuerpo < 0 || primerClima < 0 || primerClima < primerCuerpo) return null;
      const gancho = { ...secciones[primerClima], bars: Math.min(secciones[primerClima].bars, UNIDAD) };
      return [...secciones.slice(0, primerCuerpo), gancho, ...secciones.slice(primerCuerpo)];
    },
    'estribillo-doble': (secciones, UNIDAD) => {
      const ultimo = secciones.map(tipoDe).lastIndexOf('clima');
      if (ultimo < 0) return null;
      return [...secciones.slice(0, ultimo + 1), { ...secciones[ultimo], bars: UNIDAD }, ...secciones.slice(ultimo + 1)];
    },
    // UN SOLO DUEÑO DE «¿ESTA CANCIÓN RESPIRA?» (2026-12-16, juez de la noche). Desde el 12-14 la carta de break
    // (rupturas-de-la-forma.js) ya saca canciones sin break —«sin» y «parada», dos de cada ocho—, y este «sin puente» se
    // sumaba por su cuenta: ska:two-tone y drill:melodic-drill salían sin puente con la carta «corto» y «medio», sin un
    // solo valle (el verso al 64-74 % del estribillo), y el oído del 09-15 ya dijo que la canción sin respiro se hace
    // larga. Ahora el puente solo se quita cuando la carta de la canción ya dice que no hay break.
    'sin-puente': (secciones, UNIDAD) => {
      const tipos = secciones.map(tipoDe);
      const respiro = tipos.indexOf('respiro');
      if (respiro < 0 || tipos.filter((tipo) => tipo === 'clima').length < 2) return null;
      const cartaDeRuptura = window.FormaPorSecciones && typeof window.FormaPorSecciones.cartaDeRuptura === 'function' ? window.FormaPorSecciones.cartaDeRuptura() : null;
      if (cartaDeRuptura && !/^(sin|parada)$/.test(cartaDeRuptura)) return null;
      return secciones.filter((_, indice) => indice !== respiro);
    },
    // Un desarrollo más antes del último clímax: la canción se toma su tiempo para llegar.
    'verso-extra': (secciones, UNIDAD) => {
      const tipos = secciones.map(tipoDe);
      const ultimoCuerpo = tipos.lastIndexOf('cuerpo');
      const ultimoClima = tipos.lastIndexOf('clima');
      if (ultimoCuerpo < 0 || ultimoClima < 0) return null;
      return [...secciones.slice(0, ultimoClima), { ...secciones[ultimoCuerpo], bars: UNIDAD }, ...secciones.slice(ultimoClima)];
    },
    // El solo antes del último clímax (rock, country, funk, salsa): la canción respira en el instrumento antes de
    // volver al estribillo. Si ya tiene solo (jazz, blues), otro coro más de solo detrás del último.
    solo: (secciones, UNIDAD) => {
      const tipos = secciones.map(tipoDe);
      const ultimoClima = tipos.lastIndexOf('clima');
      if (ultimoClima < 0) return null;
      const ultimoSolo = secciones.map((seccion) => /solo/i.test(seccion.name)).lastIndexOf(true);
      if (ultimoSolo >= 0) return [...secciones.slice(0, ultimoSolo + 1), { ...secciones[ultimoSolo] }, ...secciones.slice(ultimoSolo + 1)];
      if (ultimoClima === 0) return null;
      const base = secciones[ultimoClima];
      return [...secciones.slice(0, ultimoClima), { ...base, name: 'Solo', bars: Math.max(UNIDAD, Math.min(base.bars, 2 * UNIDAD)) }, ...secciones.slice(ultimoClima)];
    },
    // El respiro, justo antes del último clímax: la caída que hace que el final llegue.
    'respiro-al-final': (secciones, UNIDAD) => {
      const tipos = secciones.map(tipoDe);
      const respiro = tipos.indexOf('respiro');
      const ultimoClima = tipos.lastIndexOf('clima');
      if (respiro < 0 || ultimoClima < 0 || respiro === ultimoClima - 1) return null;
      const sinRespiro = secciones.filter((_, indice) => indice !== respiro);
      const destino = sinRespiro.map(tipoDe).lastIndexOf('clima');
      return [...sinRespiro.slice(0, destino), secciones[respiro], ...sinRespiro.slice(destino)];
    },
  };

  function mutacionesDe(genero) {
    const familia = FAMILIAS.find((candidata) => candidata.generos.test(genero));
    return familia ? familia.mutaciones : ['largos'];
  }
  function unidadDe(genero) {
    const familia = FAMILIAS.find((candidata) => candidata.generos.test(genero));
    return (familia && familia.unidad) || UNIDAD_POR_DEFECTO;
  }

  /** La lista variada para una candidata (> 0), o null si no hay base. Cada sección conserva sus ganancias. */
  function seccionesVariadas(genero, base, azar) {
    if (!Array.isArray(base) || base.length < 3) return null;
    let secciones = base.map((seccion) => ({ ...seccion }));
    const UNIDAD = unidadDe(genero);
    const aplicables = mutacionesDe(genero).filter((nombre) => MUTACIONES[nombre](secciones, UNIDAD));
    const mutacion = aplicables[Math.floor(azar() * aplicables.length)] || 'largos';
    secciones = MUTACIONES[mutacion](secciones, UNIDAD) || secciones;
    // Los largos respiran por unidades de frase (nunca medias frases): cuerpo y clímax ±8, la intro ×½ o ×2.
    const pasos = mutacion === 'largos' ? [-1, 0, 0, 1] : [0, 0, 0, 1, -1];
    secciones = secciones.map((seccion) => {
      const tipo = tipoDe(seccion);
      if (tipo === 'intro') {
        const factor = mutacion === 'largos' ? [0.5, 1, 2][Math.floor(azar() * 3)] : 1;
        return { ...seccion, bars: Math.max(4, Math.min(16, Math.round(seccion.bars * factor))) };
      }
      if (tipo !== 'cuerpo' && tipo !== 'clima') return seccion;
      const paso = pasos[Math.floor(azar() * pasos.length)];
      return { ...seccion, bars: Math.max(UNIDAD, seccion.bars + paso * UNIDAD) };
    });
    secciones.mutacion = mutacion;
    return secciones;
  }

  /** Lo que el juez mira de la forma en este modo (franjas, no ideal). */
  function motivosDeForma(secciones, base) {
    const motivos = [];
    const tipos = secciones.map(tipoDe);
    if (!tipos.includes('clima')) motivos.push('sin clímax');
    const ultimoDe = (lista) => lista.filter((tipo) => tipo !== 'outro').pop();
    if (ultimoDe(base.map(tipoDe)) === 'clima' && ultimoDe(tipos) !== 'clima') motivos.push('el final no es clímax');
    return motivos;
  }

  /** Las claves del plan de frases (verse, drop, build, break) que tocan estas secciones. */
  function clavesDelPlan(secciones) {
    const traducir = typeof window.getAutoComposerSectionKey === 'function' ? window.getAutoComposerSectionKey : () => 'verse';
    return [...new Set(secciones.map((seccion) => traducir(seccion.name)).filter((clave) => clave && clave !== 'loop'))];
  }

  window.PartituraDesdeLasSecciones = { GENEROS, seccionesVariadas, motivosDeForma, clavesDelPlan, mutacionesDe };
})();
