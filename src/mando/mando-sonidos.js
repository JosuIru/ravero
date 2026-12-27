/**
 * MANDO MÓVIL — LOS INSTRUMENTOS DE ESTA CANCIÓN, Y MÁS SONIDOS EN LOS GESTOS QUE YA HAY (2026-12-26)
 * ====================================================================================================
 * El usuario: «tenemos un montón de instrumentos en el mando, pero en Ravero hay muchos más. ¿Se podrían añadir o igual
 * es demasiada saturación?». Las dos cosas a la vez: ni una pantalla nueva, y casi todos los bancos acústicos a mano.
 *
 *   · EL CATÁLOGO: cada sonido, con su banco y el GESTO con el que se toca (teclado, guitarra, violin = arco, metales =
 *     soplo). Un ukelele se rasguea, un erhu se frota y una trompa se sopla con lo que el móvil ya tiene.
 *   · LOS DE ESTA CANCIÓN: cuatro o cinco, los que pegan con lo que suena. Primero los que la canción LLEVA (el banco de
 *     cada pista que tiene clips, no el de la tabla del género) y, si faltan —en club casi todo son sintes—, los solistas
 *     del género (GENRE_LEAD_PALETTE) y al final un piano eléctrico, un órgano y un vibráfono.
 *     Mientras dura la canción la lista solo crece: que no se mueva lo que uno iba a pisar.
 *
 *   {tipo:"pide-sonidos"}      el móvil, al abrir los instrumentos. Desde entonces Ravero la vuelve a mandar cuando cambia.
 *   → {tipo:"sonidos", genero, cara, cancion:[{id, nombre, emoji, gesto, registro:[grave,agudo], suena}],
 *      gestos?:{teclado:[{id, nombre, emoji, registro}], guitarra:[…], violin:[…], metales:[…]}}   `gestos`, solo a quien pregunta
 *        `suena`: la canción lo lleva (false = pega, pero no está). `id` va tal cual en el `sonido` de cada gesto:
 *        {tipo:"nota"|"guitarra"|"violin", …, sonido:id} y {tipo:"metales", instrumento:"trompeta", …, sonido:id}.
 *   Un móvil de antes no pregunta y nada cambia; un id que este Ravero no conozca suena como el de siempre de ese gesto.
 *
 * Con la RADIO, la lista es la del compás que SUENA (va en fotoMusical, mando-lo-que-suena.js), no la del trozo que se
 * renderiza por delante. El contrato para el móvil, en docs/MANDO-SONIDOS.md. Prueba: npm run test:sonidosdelacancion.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada (solo da de alta los ids).
 */
(function () {
  'use strict';

  // id → [banco, gesto, emoji, nombre]. Los ids de antes del 26-12 conservan su nombre y su banco: son el contrato con
  // los móviles que ya andan por ahí. Fuera a propósito: los bancos pelog/slendro (saron, gangsa: sus notas no están en
  // la escala del piano), los de una sola articulación corta, el pizzicato (medido: varias notas agudas a 30-80 cents) y todo lo que es ritmo.
  const CATALOGO = {
    piano: ['piano-acoustic', 'teclado', '🎹', 'Piano'],
    electrico: ['rhodes', 'teclado', '🎹', 'Piano eléctrico'],
    pianet: ['epiano-pianet', 'teclado', '🎹', 'Pianet'],
    organo: ['organ', 'teclado', '🎹', 'Órgano'],
    'organo-de-tubos': ['pipe-organ', 'teclado', '⛪', 'Órgano de iglesia'],
    organillo: ['renaissance-organ', 'teclado', '🎹', 'Organillo'],
    clave: ['clavinet', 'teclado', '🎹', 'Clavinet'],
    acordeon: ['accordion-real', 'teclado', '🪗', 'Acordeón'],
    armonio: ['harmonium', 'teclado', '🪗', 'Armonio'],
    cuerdas: ['strings-ensemble', 'teclado', '🎻', 'Cuerdas'],
    vibrafono: ['vibraphone', 'teclado', '🔔', 'Vibráfono'],
    marimba: ['marimba', 'teclado', '🔔', 'Marimba'],
    xilofono: ['xylophone', 'teclado', '🔔', 'Xilófono'],
    kalimba: ['kalimba', 'teclado', '🔔', 'Kalimba'],
    celesta: ['celesta', 'teclado', '🔔', 'Celesta'],
    'caja-de-musica': ['musicbox', 'teclado', '🔔', 'Caja de música'],
    campanas: ['tubular-bells', 'teclado', '🔔', 'Campanas'],
    copas: ['glass', 'teclado', '🥂', 'Copas'],
    hang: ['hang', 'teclado', '🛸', 'Hang'],
    arpa: ['harp', 'teclado', '🪕', 'Arpa'],
    'arpa-celta': ['folk-harp', 'teclado', '🪕', 'Arpa celta'],
    qanun: ['qanun', 'teclado', '🪕', 'Qanun'],
    'dan-tranh': ['dantranh', 'teclado', '🪕', 'Dan tranh'],
    gayageum: ['gayageum', 'teclado', '🪕', 'Gayageum'],
    'golpe-ochentero': ['juno-stab', 'teclado', '🎛', 'Golpe ochentero'],
    guitarra: ['guitar-acoustic-steel', 'guitarra', '🎸', 'Acústica'],
    electrica: ['guitar-electric-clean', 'guitarra', '🎸', 'Eléctrica'],
    'guitarra-espanola': ['guitar-spanish', 'guitarra', '🎸', 'Española'],
    'guitarra-flamenca': ['guitar-flamenca', 'guitarra', '🎸', 'Flamenca'],
    'guitarra-de-jazz': ['guitar-electric-jazz', 'guitarra', '🎸', 'De jazz'],
    ukelele: ['ukulele', 'guitarra', '🪕', 'Ukelele'],
    banjo: ['banjo', 'guitarra', '🪕', 'Banjo'],
    saz: ['saz', 'guitarra', '🪕', 'Saz'],
    sitar: ['sitar', 'guitarra', '🪕', 'Sitar'],
    violin: ['violin', 'violin', '🎻', 'Violín'],
    'violin-con-sordina': ['violin-sord', 'violin', '🎻', 'Violín con sordina'],
    'violin-trem': ['violin-trem', 'violin', '🎻', 'Violín en trémolo'],
    viola: ['viola', 'violin', '🎻', 'Viola'],
    chelo: ['cello', 'violin', '🎻', 'Chelo'],
    erhu: ['erhu', 'violin', '🎻', 'Erhu'],
    trompeta: ['trumpet', 'metales', '🎺', 'Trompeta'],
    trombon: ['trombone', 'metales', '🎺', 'Trombón'],
    trompa: ['french-horn', 'metales', '📯', 'Trompa'],
    tuba: ['tuba', 'metales', '🎺', 'Tuba'],
    saxo: ['sax', 'metales', '🎷', 'Saxo'],
    clarinete: ['clarinet', 'metales', '🪈', 'Clarinete'],
    flauta: ['transverse-flute', 'metales', '🪈', 'Flauta'],
    ocarina: ['ocarina', 'metales', '🪈', 'Ocarina'],
  };

  // El mismo instrumento con otra toma, u otro nombre del motor: en el mando es uno solo.
  const BANCO_HERMANO = {
    accordion: 'accordion-real', 'trumpet-stac': 'trumpet', 'trumpet-stab-phil': 'trumpet', 'trumpet-stab': 'trumpet',
    'sax-stac': 'sax', 'sax-tenor': 'sax', 'french-horn-swell': 'french-horn', 'violin-spic': 'violin', 'violin-trill': 'violin',
    'cello-spic': 'cello', 'guitar-classical': 'guitar-spanish', 'guitar-electric': 'guitar-electric-clean',
    'cuerda-sitar': 'sitar', oud: 'saz', 'epiano-cp80': 'rhodes', 'epiano-wurli': 'rhodes', flute: 'transverse-flute',
    'transverse-flute-recta': 'transverse-flute',
  };
  // Quién va delante en la tira: la voz que canta y quien le contesta. El resto, en el orden de la plantilla; los bajos y
  // el ritmo no hace falta apartarlos: su banco no está en el catálogo.
  const VAN_DELANTE = ['lead', 'melody', 'guitar_lead', 'instrument', 'flute', 'brass'];
  const CUANTOS_EN_LA_TIRA = 5;
  const LOS_QUE_PEGAN_CON_TODO = ['electrico', 'organo', 'vibrafono'];
  const VIGILAR_CADA_MS = 1500;
  const SE_VIGILA_TRAS_PREGUNTAR_MS = 10 * 60 * 1000;   // el móvil vuelve a preguntar al abrir un instrumento

  const idDelBanco = new Map(Object.entries(CATALOGO).map(([id, [banco]]) => [banco, id]));
  let clavePuesta = '';
  let idsDeLaCancion = [];      // [{ id, suena }], en el orden de la tira
  let ultimaPregunta = 0;
  let vigilante = null;
  let firmaEnviada = '';

  function puente() { return window.MandoMovil; }
  function estadoDelMotor() { return window.state || {}; }

  /** El id del mando para un instrumento del motor, o null si es un sinte, un ritmo o algo que el mando no toca. */
  function idDelInstrumento(instrumento) {
    const clave = String(instrumento || '').trim().toLowerCase();
    if (!clave) return null;
    return idDelBanco.get(BANCO_HERMANO[clave] || clave) || null;
  }

  /** Los instrumentos que la canción LLEVA: el banco puesto en cada pista que tiene clips escritos; null si aún
   *  no hay ninguna escrita (una lista vacía es otra cosa: la canción es toda de sintes). */
  function losQueSuenan() {
    const canales = estadoDelMotor().channels || {};
    const conClips = (pista) => typeof window.getClipsForTrack !== 'function' || (window.getClipsForTrack(pista) || []).length > 0;
    let pistas = [];
    try {
      const plantilla = typeof window.getAutoDjComposerTrackBlueprints === 'function' ? window.getAutoDjComposerTrackBlueprints(estadoDelMotor().autoComposerGenre) || [] : [];
      pistas = plantilla.map((fila) => String((fila && fila.id) || '')).filter((pista) => pista && conClips(pista));
    } catch (error) { window.RedDeFallos?.anotar?.(error, 'los sonidos del mando: plantilla del género'); }
    const turno = (pista) => (VAN_DELANTE.includes(pista) ? VAN_DELANTE.indexOf(pista) : VAN_DELANTE.length);
    pistas.sort((una, otra) => turno(una) - turno(otra));
    if (!pistas.length) return null;
    return pistas.map((pista) => idDelInstrumento(canales[pista] && canales[pista].instrument)).filter(Boolean);
  }

  function losQuePegan() {
    const solistas = ((window.RecetasYPaletas || {}).GENRE_LEAD_PALETTE || {})[String(estadoDelMotor().autoComposerGenre || '').toLowerCase()] || [];
    return solistas.map(idDelInstrumento).filter(Boolean);
  }

  /** La tira de la canción que compone el motor ahora: [{ id, suena }]. En la misma canción no quita ni reordena. */
  function deLaCancionDelMotor() {
    const estado = estadoDelMotor();
    const clave = [estado.autoComposerGenre, Number(estado.autoComposerSongCounter) || 0, (estado.autoComposerSongRecipe || {}).name].join('|');
    const suenan = losQueSuenan();
    if (clave !== clavePuesta) { clavePuesta = clave; idsDeLaCancion = []; }
    for (const id of suenan || []) {
      const puesto = idsDeLaCancion.find((uno) => uno.id === id);
      if (puesto) { puesto.suena = true; continue; }
      // El que entra más tarde (el invitado del puente) ocupa el sitio del último que solo pegaba, no el de quien ya estaba.
      const sitio = idsDeLaCancion.length < CUANTOS_EN_LA_TIRA ? idsDeLaCancion.length : idsDeLaCancion.map((uno) => uno.suena).lastIndexOf(false);
      if (sitio >= 0) idsDeLaCancion[sitio] = { id, suena: true };
    }
    // Recién empezada la canción aún no hay clips: los que pegan esperan a que los de verdad tengan su sitio.
    if (suenan || !estado.playing) {
      const completar = (candidatos, hasta) => {
        for (const id of candidatos) if (idsDeLaCancion.length < hasta && !idsDeLaCancion.some((uno) => uno.id === id)) idsDeLaCancion.push({ id, suena: false });
      };
      completar(losQuePegan(), CUANTOS_EN_LA_TIRA);
      completar(LOS_QUE_PEGAN_CON_TODO, LOS_QUE_PEGAN_CON_TODO.length);   // solo para no dejar la tira en uno o dos: un vibráfono en metal sobra
    }
    return idsDeLaCancion.map((uno) => ({ ...uno }));
  }

  function ficha(id) {
    const [banco, gesto, emoji, nombre] = CATALOGO[id];
    const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[banco];
    // El registro grabado, para que el móvil pinte las teclas que hay: fuera de él la nota se pliega de octava.
    const registro = perfil && Number.isFinite(perfil.midiMin) && Number.isFinite(perfil.midiMax) ? [perfil.midiMin, perfil.midiMax] : null;
    return { id, nombre, emoji, gesto, registro };
  }

  /** Con `elCatalogoTambien`, los sonidos de cada gesto: pesan y no cambian, así que solo van a quien pregunta. */
  function mensaje(elCatalogoTambien) {
    const p = puente();
    const enLaRadio = p && typeof p.loQueSuena === 'function' ? p.loQueSuena() : null;
    const estado = estadoDelMotor();
    const tira = enLaRadio && Array.isArray(enLaRadio.sonidos) ? enLaRadio.sonidos : deLaCancionDelMotor();
    const foto = enLaRadio || (p && typeof p.fotoMusical === 'function' ? p.fotoMusical() : null) || {};
    const aviso = {
      v: 1, tipo: 'sonidos', genero: foto.genero || estado.autoComposerGenre || null, cara: foto.cara || null,
      cancion: tira.filter((uno) => CATALOGO[uno.id]).map((uno) => ({ ...ficha(uno.id), suena: uno.suena === true })),
    };
    if (elCatalogoTambien) {
      aviso.gestos = {};
      for (const id of Object.keys(CATALOGO)) { const { gesto, ...loDemas } = ficha(id); (aviso.gestos[gesto] || (aviso.gestos[gesto] = [])).push(loDemas); }
    }
    return aviso;
  }

  function contar(aunqueNoCambie) {
    const p = puente();
    if (!p || typeof p.enviar !== 'function') return;
    let aviso = null;
    try { aviso = mensaje(aunqueNoCambie); } catch (error) { window.RedDeFallos?.avisar(error, 'los sonidos de la canción para el mando'); return; }
    const firma = JSON.stringify([aviso.genero, aviso.cara, aviso.cancion]);
    if (firma === firmaEnviada && !aunqueNoCambie) return;
    firmaEnviada = firma;
    p.enviar(aviso);
  }

  function parar() { clearInterval(vigilante); vigilante = null; }

  function recibir() {
    ultimaPregunta = Date.now();
    contar(true);   // quien pregunta la recibe ya, aunque no haya cambiado: puede ser un móvil recién llegado
    if (vigilante) return;
    vigilante = setInterval(() => {
      if (Date.now() - ultimaPregunta > SE_VIGILA_TRAS_PREGUNTAR_MS) parar();
      else contar(false);
    }, VIGILAR_CADA_MS);
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones['pide-sonidos'] = { recibir, soltar: parar };
    p.sonidos = { deLaCancion: deLaCancionDelMotor, mensaje, idDelInstrumento, catalogo: CATALOGO };
  }

  window.MandoTecladoSonido?.sumarSonidos(Object.fromEntries(Object.entries(CATALOGO).map(([id, [banco]]) => [id, banco])));

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
