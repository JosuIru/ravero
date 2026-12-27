/**
 * VARIACIÓN DE BATERÍA APRENDIDA — cada compás, un golpe o dos distintos, donde los pega un batería real (2026-11-11).
 * ============================================================================
 * Medido con scripts/ia/contraste-ravero-vs-real.js contra Groove MIDI (baterías de verdad, 400 compases por
 * género): un batería real casi nunca repite el compás exacto —compases con un dibujo de bombo+caja no visto
 * antes en la canción: pop 55 %, rock 90 %, jazz 91 %, blues 100 %—; Ravero repetía: 7-31 %. Es la queja
 * «la batería lleva la misma intensidad» (11-05) con datos. El charles ya variaba (strudel-drum-variation) y
 * la caja tiene fantasmas al disparar (apply-snare-ghost); el BOMBO y la CAJA ESCRITA no se movían.
 *
 * Qué hace: en los géneros de banda con batería real en Groove (y sus hermanos), cada compás añade o quita
 * uno o dos golpes de bombo o caja. DÓNDE lo decide la tabla aprendida (tabla-groove-por-genero.js): se añade
 * un golpe en un paso con la probabilidad con que los baterías reales pegan ahí, y se quita uno de los pasos
 * donde casi nunca pegan. Lo que define el género no se toca: el bombo del 1 y del 3 y la caja del 2 y del 4
 * nunca se quitan; el charles no se toca. Un golpe añadido de caja entra como fantasma (velocidad 0,30-0,45)
 * y uno de bombo a 0,6-0,8: es un adorno, no otro patrón. Determinista por canción y compás (misma semilla
 * que el charles), así que el A/B y la huella son reproducibles.
 *
 * Fuera: los géneros de club (ahí la máquina repite a propósito: strudel-drum-variation los trata aparte), los
 * idiomas que escriben su batería (salsa, reggae) y lo que no tiene tabla. Hip hop, lofi y trap NO son géneros de
 * banda: su batería la escribe set-song-section por sección (tabla estática) y no pasa por aquí (medido 11-11:
 * compases distintos 17 y 7 % frente a 80 y 78 % reales): PENDIENTE un enganche por compás en esa rama. Se mide igual que se encontró: `node scripts/ia/contraste-ravero-vs-real.js` antes y después.
 * Un solo global: window.VariacionDeBateriaAprendida = { variar, familiaDe, tablaGroove }. Sin knob: constantes (tope 690).
 */
(function () {
  'use strict';

  // Qué género de Groove hace de maestro para cada género de Ravero. Metal no está en Groove: toma rock con
  // menos cambios (abajo). Ska, bossa y salsa fuera: su batería la escribe su idioma o no tiene maestro claro.
  const FAMILIA_DE_GROOVE = Object.freeze({
    rock: 'rock', hardrock: 'rock', grunge: 'rock', indie: 'rock', poprock: 'rock', metal: 'rock',
    punk: 'punk', pop: 'pop', country: 'pop',
    funk: 'funk', funkrock: 'funk', soul: 'funk', rnb: 'funk',
    hiphop: 'hiphop', trap: 'hiphop', lofi: 'lofi',
    jazz: 'jazz', blues: 'blues', latin: 'latin', reggae: 'reggae',
  });
  // Cuántos golpes cambian por compás, de media (los baterías reales cambian 2-5 entre compases seguidos, pero
  // parte de eso son fills y cambios de sección que ya hacen otros; aquí solo el adorno de cada compás).
  // Medido 11-11 tras la primera tanda, variando todos los compases (compases distintos Ravero/real): rock 92/90,
  // funk 100/99, jazz 89/91, blues 92/100, latin 92/95; punk 89/71 y pop 65/55 pasaban de largo → menos cambios.
  // Después, con menos de la mitad de los compases variando (la carta), se queda por debajo de lo real a propósito. Hip hop, lofi y
  // reggae no cambiaron (17, 7, 31): su batería no pasa por esta rama (máquina o idioma), pendiente.
  const CAMBIOS_POR_COMPAS = Object.freeze({ rock: 1.8, punk: 0.8, pop: 0.8, funk: 2.2, hiphop: 1.8, lofi: 1.6, jazz: 1.8, blues: 1.8, latin: 2.0, reggae: 1.0 });
  const CAMBIOS_EN_METAL = 1.0;
  const TOPE_DE_CAMBIOS = 3;
  // LA CARTA DEL GÉNERO MANDA (censo 11-11, lector cartas-de-idioma): la carta de rock pide su bombo
  // X.......X.X..... en ≥50 % de los compases; variando TODOS los compases bajaba de 59 a 23 %. Un batería
  // real varía casi siempre, pero la identidad que el usuario escribió en las cartas se mide así, de modo
  // que algo menos de la mitad de los compases cambian y el resto suena el patrón escrito tal cual.
  const FRACCION_DE_COMPASES_QUE_VARIAN = 0.33;   // con 0,45 el bombo de rock quedó en 49 % y con 0,40 en 50 %: un tercio deja margen
  const PASOS = 16;
  const BOMBO_INTOCABLE = new Set([0, 8]);     // el 1 y el 3
  const CAJA_INTOCABLE = new Set([4, 12]);     // el 2 y el 4 (backbeat)
  // EL CUATRO EN EL SUELO DEL DISCO-FUNK TAMPOCO SE QUITA (2026-12-25, juez de caras: funk:disco-funk, «bombo en los 4
  // tiempos» en el 83-90 % de los compases de sus cuatro primeras canciones; su carta pide ≥90 %). La tabla aprendida
  // de funk dice que un batería de funk casi nunca pega el bombo en el 2 y en el 4 (0,19 y 0,23), así que esta
  // variación los elegía para quitarlos: justo los dos golpes que hacen del cuatro en el suelo lo que es. Cuando el
  // patrón escrito del compás trae el bombo en las cuatro negras, las cuatro son intocables; se sigue adornando
  // alrededor (bombos añadidos, fantasmas de caja). Solo en funk: las demás familias con bombo a negras (rock
  // «cuatro-motown», pop) no se tocan aquí porque sus cartas no se han medido con este cambio.
  const BOMBO_A_NEGRAS = [0, 4, 8, 12];
  const GENEROS_CON_BOMBO_A_NEGRAS_INTOCABLE = new Set(['funk']);

  function azarDelCompas(genero, compas) {
    const estado = (typeof state !== 'undefined' && state) ? state : {};
    const cancion = (Number(estado.autoComposerSongVariant) || 0) + 4 * (Math.abs(Number(estado.autoComposerSongCounter)) || 0);
    const texto = String(genero || '') + ':' + (compas | 0) + ':' + cancion + ':groove';
    let semilla = 2166136261 >>> 0;
    for (let indice = 0; indice < texto.length; indice += 1) { semilla ^= texto.charCodeAt(indice); semilla = Math.imul(semilla, 16777619); }
    let acumulador = semilla >>> 0;
    return function () {
      acumulador |= 0; acumulador = (acumulador + 0x6D2B79F5) | 0;
      let mezcla = Math.imul(acumulador ^ (acumulador >>> 15), 1 | acumulador);
      mezcla = (mezcla + Math.imul(mezcla ^ (mezcla >>> 7), 61 | mezcla)) ^ mezcla;
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
  }

  function familiaDe(genero) { return FAMILIA_DE_GROOVE[String(genero || '').toLowerCase()] || null; }

  function filaDeVelocidad(origen, golpes) {
    const fila = new Array(PASOS);
    for (let paso = 0; paso < PASOS; paso += 1) fila[paso] = golpes[paso] ? (Array.isArray(origen) && Number.isFinite(Number(origen[paso])) && Number(origen[paso]) > 0 ? Number(origen[paso]) : 1) : 0;
    return fila;
  }

  // Candidatos a cambiar, con su peso: añadir donde los reales pegan (su probabilidad), quitar donde casi no
  // pegan (la mitad de la probabilidad de que NO peguen: quitar pesa menos que añadir, un adorno suma más que resta).
  function candidatos(golpes, probabilidades, intocables, pista) {
    const lista = [];
    for (let paso = 0; paso < PASOS; paso += 1) {
      if (intocables.has(paso)) continue;
      const probabilidadReal = Number(probabilidades[paso]) || 0;
      if (!golpes[paso] && probabilidadReal >= 0.08) lista.push({ pista, paso, anadir: true, peso: probabilidadReal });
      else if (golpes[paso] && probabilidadReal < 0.5) lista.push({ pista, paso, anadir: false, peso: (1 - probabilidadReal) * 0.5 });
    }
    return lista;
  }

  function elegirPonderado(lista, tirar) {
    const total = lista.reduce((suma, candidato) => suma + candidato.peso, 0);
    if (total <= 0) return -1;
    let corte = tirar() * total;
    for (let indice = 0; indice < lista.length; indice += 1) { corte -= lista[indice].peso; if (corte <= 0) return indice; }
    return lista.length - 1;
  }

  /** El patrón del compás con uno o dos golpes de bombo/caja cambiados donde los cambiaría un batería real. */
  function variar(patron, genero, compas) {
    const familia = familiaDe(genero);
    const tabla = familia && window.VariacionDeBateriaAprendida && window.VariacionDeBateriaAprendida.tablaGroove ? window.VariacionDeBateriaAprendida.tablaGroove[familia] : null;
    if (!patron || !tabla || !Array.isArray(patron.kick) || patron.kick.length !== PASOS || !Array.isArray(patron.snare) || patron.snare.length !== PASOS) return patron;
    const tirar = azarDelCompas(genero, compas);
    if (tirar() >= FRACCION_DE_COMPASES_QUE_VARIAN) return patron;
    // En las caras con riff de banda ya toca el «baterista de la banda» (baterista-de-la-banda.js: fantasmas,
    // empujones y redobles al disparar, fuera de la rejilla). Dos adornadores encima del mismo compás son demasiados:
    // aquí se hace la mitad. Misma condición que allí (un solo dueño de qué caras son: guitarra-del-riff.js).
    const bateristaDeLaBanda = (() => {
      const generos = window.RiffDeBajoDeCancion && window.RiffDeBajoDeCancion.generosConRiffDeBanda;
      const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      return !!(generos && receta && generos.test(String(receta.genre || '').toLowerCase()) && /^riff-/.test(String(receta.riffDeBajo || '')));
    })();
    const cambiosBase = String(genero).toLowerCase() === 'metal' ? CAMBIOS_EN_METAL : (CAMBIOS_POR_COMPAS[familia] || 1.5);
    const cambiosMedios = bateristaDeLaBanda ? cambiosBase * 0.5 : cambiosBase;
    let cambios = Math.floor(cambiosMedios) + (tirar() < cambiosMedios % 1 ? 1 : 0);
    cambios = Math.min(TOPE_DE_CAMBIOS, cambios);
    if (cambios <= 0) return patron;
    const bombo = patron.kick.map((golpe) => (golpe ? 1 : 0));
    const caja = patron.snare.map((golpe) => (golpe ? 1 : 0));
    const velocidadBombo = filaDeVelocidad(patron.kickVelocity, bombo);
    const velocidadCaja = filaDeVelocidad(patron.snareVelocity, caja);
    const cuatroEnElSuelo = GENEROS_CON_BOMBO_A_NEGRAS_INTOCABLE.has(String(genero).toLowerCase()) && BOMBO_A_NEGRAS.every((paso) => bombo[paso]);
    const bomboIntocable = cuatroEnElSuelo ? new Set(BOMBO_A_NEGRAS) : BOMBO_INTOCABLE;
    const lista = candidatos(bombo, tabla.bombo, bomboIntocable, 'bombo').concat(candidatos(caja, tabla.caja, CAJA_INTOCABLE, 'caja'));
    for (let vuelta = 0; vuelta < cambios && lista.length; vuelta += 1) {
      const indice = elegirPonderado(lista, tirar);
      if (indice < 0) break;
      const [elegido] = lista.splice(indice, 1);
      const golpes = elegido.pista === 'bombo' ? bombo : caja;
      const velocidades = elegido.pista === 'bombo' ? velocidadBombo : velocidadCaja;
      golpes[elegido.paso] = elegido.anadir ? 1 : 0;
      // Lo añadido es adorno: la caja entra como fantasma y el bombo algo más suave que el escrito.
      velocidades[elegido.paso] = elegido.anadir ? (elegido.pista === 'caja' ? 0.30 + tirar() * 0.15 : 0.60 + tirar() * 0.20) : 0;
    }
    return Object.assign({}, patron, { kick: bombo, snare: caja, kickVelocity: velocidadBombo, snareVelocity: velocidadCaja });
  }

  // La tabla aprendida (tabla-groove-por-genero.js, generada) ya cuelga de este mismo namespace.
  window.VariacionDeBateriaAprendida = Object.assign(window.VariacionDeBateriaAprendida || {}, { variar, familiaDe });
})();
