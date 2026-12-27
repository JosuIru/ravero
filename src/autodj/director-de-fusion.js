/**
 * DIRECTOR DE FUSIÓN — fusión no imita géneros: cruza los de verdad (2026-10-19).
 * ============================================================================
 * EL ENCARGO (el usuario, 10-19): «parece que no usa todos los recursos que tiene en los
 * distintos géneros… la gracia de fusión es que aproveche lo que el motor tiene disponible».
 *
 * LO QUE HABÍA. Fusión era un género con caras que IMITABAN a sus bases: `base: 'breakbeat'`
 * solo traía la plantilla de swing; el kit era el big beat de fusión en las nueve caras, el
 * máster el de fusión (`_base: 'rock'`), y el bajo, el stab y los acordes salían de tablas
 * copiadas. Medido con `npm run eval:fusionbase`: tres caras con la batería contada igual
 * golpe a golpe y el invitado del alma mudo en dos de tres canciones.
 *
 * LO QUE HACE. Fusión pasa a ser un GÉNERO VIRTUAL de tronco variable (mismo patrón que
 * sueño/órbita → ingravidez, pero el tronco cambia en cada canción):
 *   · BASE: un género electrónico REAL. Como es el género que suena, llegan enteros su kit,
 *     su bajo con idioma, su carácter de sinte, su máster y sus transiciones (los ~1.000
 *     lookups por `state.autoComposerGenre`).
 *   · ALMA: un género real del catálogo como secundario del mezclador al 50 % (RepartoDePapeles,
 *     nivel «voz»): escala, progresión, la voz con su generador idiomático y su instrumento,
 *     la segunda voz, la capa de color y la percusión de mano.
 *   · Cada frontera de canción elige otro cruce; si la base cambia, entra por el carril de la
 *     rotación (pendiente + precarga + frontera de frase), como cualquier cambio de género.
 *
 * Las afinidades base↔alma salen de los referentes que dio el usuario (los mismos de
 * cruce-de-fusion.js): pesan el triple los cruces que ese referente hizo de verdad.
 *
 * Knobs: APAGADO por defecto; window.FUSION_BASE_REAL = true enciende el cruce (fusión normal = sus caras).
 * Varas: window.DirectorDeFusion.fijarCruce('breakbeat:balkan') fija la pareja (null la suelta).
 * Diagnóstico: window.DirectorDeFusion.estado().
 */
(function () {
  'use strict';

  const CANTIDAD_DE_ALMA = 0.5;   // nivel «voz» del reparto: el alma canta con su generador
  const MEMORIA_DE_BASES = 3;
  const MEMORIA_DE_ALMAS = 4;
  const PESO_AFIN = 3;
  const PESO_CON_REFERENTE = 2;

  // Bases: los electrónicos reales del catálogo (sin los virtuales ni los modos). Pesan doble las
  // bases favoritas del usuario (09-02) y el big beat británico; lo más brutal, la mitad.
  const BASES = Object.freeze([
    { genero: 'industrial', peso: 2 }, { genero: 'synthwave', peso: 2 }, { genero: 'hardtechno', peso: 2 },
    { genero: 'dark', peso: 2 }, { genero: 'breakbeat', peso: 2 }, { genero: 'techno', peso: 1 },
    { genero: 'acid', peso: 1 }, { genero: 'minimal', peso: 1 }, { genero: 'house', peso: 1 },
    { genero: 'deephouse', peso: 1 }, { genero: 'techhouse', peso: 1 }, { genero: 'trance', peso: 1 },
    { genero: 'psytrance', peso: 1 }, { genero: 'goa', peso: 1 }, { genero: 'edm', peso: 1 },
    { genero: 'drumandbass', peso: 1 }, { genero: 'jungle', peso: 1 }, { genero: 'dubstep', peso: 1 },
    { genero: 'hardstyle', peso: 0.5 }, { genero: 'gabber', peso: 0.5 }, { genero: 'hardcore', peso: 0.5 },
  ]);

  // Almas: géneros reales del catálogo. `afines`: bases donde el referente llevó esa alma.
  // `delicada`: su belleza se rompe sobre lo duro (CaracterDeGenero: mundo «duro»).
  const ALMAS = Object.freeze([
    { genero: 'arabic', referentes: ['fusión árabe sobre industrial'], afines: /^(industrial|hardtechno|jungle|breakbeat)$/ },
    { genero: 'indian', referentes: ['dub electrónico con sitar'], afines: /^(breakbeat|jungle|drumandbass|dubstep)$/ },
    { genero: 'balkan', referentes: ['fanfarria balcánica sobre break', 'balkan-dub electrónico'], afines: /^(breakbeat|house|techhouse|edm)$/ },
    { genero: 'gypsyswing', referentes: ['swing gitano electrónico'], afines: /^(house|techhouse|synthwave)$/ },
    { genero: 'latin', referentes: ['cumbia electrónica'], afines: /^(house|deephouse|techhouse)$/ },
    { genero: 'nativeamerican', referentes: ['andino electrónico lento'], afines: /^(deephouse|minimal|dark)$/, delicada: true },
    { genero: 'orchestral', referentes: ['cuerda en bloques sobre beat electrónico', 'orquesta sobre breakbeat'], afines: /^(trance|breakbeat|synthwave|dark)$/ },
    { genero: 'cinematic', referentes: ['dub cinematográfico con violín', 'trip-hop de Bristol'], afines: /^(dark|dubstep|industrial|synthwave)$/ },
    { genero: 'reggae', referentes: ['dub electrónico con sitar', 'trip-hop de Bristol'], afines: /^(dubstep|jungle|drumandbass|breakbeat)$/ },
    { genero: 'pop', referentes: ['indie-pop electrónico ligero'], afines: /^(synthwave|house|edm)$/, delicada: true },
    // Licencia propia: mundos que ningún referente cruzó, pero que suman paleta.
    { genero: 'flamenco', referentes: [] },
    { genero: 'celtic', referentes: [] },
    { genero: 'ska', referentes: [] },
    { genero: 'afrobeats', referentes: [], delicada: true },
    { genero: 'soul', referentes: [], delicada: true },
  ]);

  // El cruce vivo y el que espera a la frontera de frase. `dirige` = fusión manda en el trío.
  let dirige = false;
  let cruceVivo = null;
  let crucePendiente = null;
  let crucesElegidos = 0;
  // ¿Eligió alguien fusión (selector, mando, lista, sonda) o entró de paso por la rotación / el modo
  // combinar? Solo en el primer caso el director sigue de canción en canción.
  let elegidaAMano = false;
  let parejaFijada = null;
  const historial = { bases: [], almas: [] };

  // APAGADO por defecto (10-19, el usuario: «teníamos un género fusión con sus caras»): fusión vuelve a ser
  // su género con sus caras. El cruce base real × alma solo entra con window.FUSION_BASE_REAL = true.
  function activo() { return window.FUSION_BASE_REAL === true; }
  function existe(genero) {
    const todos = window.AUTO_COMPOSER_ALL_GENRES;
    return !Array.isArray(todos) || todos.includes(genero);
  }
  function esDura(genero) {
    return !!(window.CaracterDeGenero && typeof window.CaracterDeGenero.esDuro === 'function' && window.CaracterDeGenero.esDuro(genero));
  }

  // Azar sembrado por canción y sesión (F5.2): el enlace ?n= reproduce el cruce.
  function dado() {
    const estado = window.state || {};
    const sal = window.Semillas && typeof window.Semillas.salDeLaSesion === 'function' ? window.Semillas.salDeLaSesion() : '';
    return window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar('fusion-director', Number(estado.autoComposerSongCounter) || 0, `cruce:${crucesElegidos}${sal}`)
      : Math.random;
  }

  function sorteoPonderado(candidatos, pesoDe, tirar) {
    const pesos = candidatos.map(pesoDe);
    let tirada = tirar() * pesos.reduce((suma, peso) => suma + peso, 0);
    for (let indice = 0; indice < candidatos.length; indice += 1) {
      tirada -= pesos[indice];
      if (tirada < 0) return candidatos[indice];
    }
    return candidatos[candidatos.length - 1];
  }

  function fijarCruce(texto) { parejaFijada = texto ? String(texto) : null; }
  function cruceFijado() {
    const [base, alma] = String(parejaFijada || '').split(':');
    return base && alma ? { base, alma, referentes: [], fijado: true } : null;
  }

  function elegirCruce() {
    const fijo = cruceFijado();
    if (fijo) return fijo;
    const tirar = dado();
    const basesPosibles = BASES.filter((base) => existe(base.genero));
    const basesFrescas = basesPosibles.filter((base) => !historial.bases.includes(base.genero));
    const base = sorteoPonderado(basesFrescas.length ? basesFrescas : basesPosibles, (candidata) => candidata.peso, tirar);
    const baseDura = esDura(base.genero);
    // Sin CaracterDeGenero.seLlevanBien: esa regla es de la DERIVA («lo duro solo admite lo duro») y aquí
    // vetaba todo alma sobre una base dura, también la fusión árabe sobre industrial, que es un referente.
    // Lo que se rompe sobre lo duro lo marca `delicada`.
    const almasCompatibles = ALMAS.filter((alma) => existe(alma.genero) && !(alma.delicada && baseDura));
    const almasPosibles = almasCompatibles.length ? almasCompatibles : ALMAS.slice();
    const almasFrescas = almasPosibles.filter((alma) => !historial.almas.includes(alma.genero));
    const alma = sorteoPonderado(almasFrescas.length ? almasFrescas : almasPosibles, (candidata) => {
      if (candidata.afines && candidata.afines.test(base.genero)) return PESO_AFIN;
      return candidata.referentes.length ? PESO_CON_REFERENTE : 1;
    }, tirar);
    crucesElegidos += 1;
    historial.bases = [base.genero, ...historial.bases].slice(0, MEMORIA_DE_BASES);
    historial.almas = [alma.genero, ...historial.almas].slice(0, MEMORIA_DE_ALMAS);
    return { base: base.genero, alma: alma.genero, referentes: alma.referentes.slice() };
  }

  function precargar(genero) {
    if (typeof window.precargarBancosDelGeneroPendiente !== 'function') return;
    try { window.precargarBancosDelGeneroPendiente(genero); } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorDeFusion.precarga'); }
  }

  // El alma entra como secundario del mezclador. Por debajo del centro la base sigue siendo el
  // primario: el relevo no tiene nada que hacer y la deriva se aparta (alCambiarDeFase).
  function ponerAlma(cruce) {
    const estado = window.state;
    if (!estado || !cruce) return;
    estado.autoComposerSecondaryGenre = cruce.alma;
    estado.autoComposerGenreBlend = CANTIDAD_DE_ALMA;
    try { window.RepartoDePapeles?.contenerElCentro?.(CANTIDAD_DE_ALMA); } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorDeFusion.centro'); }
    try { if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings(); } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorDeFusion.mezcla'); }
    try { if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla(); } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorDeFusion.rotulo'); }
    if (typeof window.autoDjLog === 'function') {
      const quien = cruce.referentes && cruce.referentes.length ? ` (${cruce.referentes.join(', ')})` : '';
      window.autoDjLog(` Fusión: base ${cruce.base} × alma ${cruce.alma}${quien}`);
    }
  }

  /**
   * El setter y el aplicador preguntan aquí antes de escribir el género. `fusion` se reescribe a la
   * base del cruce (elige uno si no lo hay). Cualquier otra elección MANUAL retira al director.
   */
  function resolverGenero(genero, modo) {
    if (genero !== 'fusion') {
      if (modo === 'manual') salir();
      return genero;
    }
    if (!activo()) return genero;
    if (modo === 'manual' || modo === 'queued') elegidaAMano = true;
    if (!dirige || (!cruceVivo && !crucePendiente)) {
      dirige = true;
      crucePendiente = elegirCruce();
      precargar(crucePendiente.alma);
    }
    return (crucePendiente || cruceVivo).base;
  }

  /** El género acaba de aplicarse (aplicador inmediato o frontera de frase): el alma entra con él. */
  function alAplicarGenero(genero) {
    if (!dirige) return;
    if (crucePendiente && genero === crucePendiente.base) {
      cruceVivo = crucePendiente;
      crucePendiente = null;
      ponerAlma(cruceVivo);
      return;
    }
    // Entró otro género por un carril ajeno (lista de reproducción, radio, mando): fusión se aparta.
    if (cruceVivo && genero !== cruceVivo.base) salir();
  }

  /**
   * Frontera de canción (run-bar). Devuelve true si encoló un cambio de base (el llamador NO
   * rerollea: la transición trae canción nueva), false si la base no cambia y toca rerollear.
   */
  /**
   * ¿Sigue fusión en la canción siguiente? Solo si se eligió. Si entró de paso (la rotación o el modo
   * combinar la sacaron del bombo), esa canción ya sonó como cruce y la rotación recupera el mando:
   * medido 10-19, sin esto la rotación caía una vez en fusión y el director se quedaba para siempre
   * cambiando de base en cada canción («cambia en todos los géneros sin parar»).
   */
  function sigueEnLaCancionSiguiente() {
    if (!dirige) return false;
    if (activo() && elegidaAMano) return true;
    salir();
    return false;
  }

  function alEmpezarCancion() {
    if (!dirige || !activo()) return false;
    const estado = window.state;
    const siguiente = elegirCruce();
    if (siguiente.base === estado.autoComposerGenre) {
      cruceVivo = siguiente;
      crucePendiente = null;
      precargar(siguiente.alma);
      ponerAlma(siguiente);
      return false;
    }
    crucePendiente = siguiente;
    // El carril de la rotación automática: pendiente + precarga; el lock apunta ya al destino para
    // que el cinturón del lock no devuelva la base vieja antes de la frontera de frase.
    estado.autoComposerPendingGenre = siguiente.base;
    estado.autoComposerPendingGenreManual = false;
    estado.autoComposerLockedGenre = siguiente.base;
    precargar(siguiente.alma);
    precargar(siguiente.base);
    return true;
  }

  /** El lock guarda «fusion» crudo (sonda, preset): el cinturón del lock lo traduce a la base viva. */
  function baseDelLock() {
    if (!dirige) return null;
    const cruce = crucePendiente || cruceVivo;
    return cruce ? cruce.base : null;
  }

  function salir() {
    if (!dirige) return;
    const estado = window.state;
    const almaPuesta = cruceVivo && cruceVivo.alma;
    dirige = false;
    elegidaAMano = false;
    cruceVivo = null;
    crucePendiente = null;
    // Solo se quita la mezcla que puso fusión: si alguien ya movió el secundario, es suyo.
    if (estado && almaPuesta && estado.autoComposerSecondaryGenre === almaPuesta) {
      estado.autoComposerSecondaryGenre = 'none';
      estado.autoComposerGenreBlend = 0;
      try { if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings(); } catch (e) { window.RedDeFallos?.avisar(e, 'DirectorDeFusion.salir'); }
    }
  }

  function estado() {
    return { activo: activo(), dirige, elegidaAMano, cruceVivo, crucePendiente, crucesElegidos, historial: { ...historial } };
  }

  // La interfaz enseña «fusion» solo si la eligió el usuario; si la trajo la rotación, enseña la base.
  function seMuestraComoFusion() {
    return dirige && elegidaAMano && activo();
  }

  // El género que la interfaz debe ver: «fusion» en vez de la base del cruce. Todo lo que compara
  // «lo que eligió el usuario» con el estado pasa por aquí; si no, la interfaz cree que la elección
  // no cuajó, la repite, el director sortea otro cruce y el selector entra en bucle.
  function generoALaVista(genero) {
    return seMuestraComoFusion() ? 'fusion' : genero;
  }

  window.DirectorDeFusion = {
    BASES, ALMAS, resolverGenero, alAplicarGenero, alEmpezarCancion, baseDelLock,
    dirige: () => dirige, sigueEnLaCancionSiguiente, salir, estado, fijarCruce, seMuestraComoFusion, generoALaVista,
  };
})();
