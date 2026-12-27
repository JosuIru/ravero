/**
 * DIRIGIR LA BANDA — el oyente señala a un músico y la banda le hace caso (2026-11-18)
 * ============================================================================
 * El usuario: «¿formas de que el usuario se sienta un poco cocreador? Tenemos las emociones y el timón, pero la música
 * fluye y un usuario intrépido solo puede tocar sobre ella». El timón INCLINA lo que viene, despacio y sin que se pueda
 * señalar el momento; el mando ya deja decidir el CUÁNDO (drop, subida, saltar de sección) y tocar encima. Faltaba lo que
 * hace quien dirige una banda: mirar a un músico y decirle «tú, calla», «vuelve» o «ahora tú».
 *
 * LA BANDA A LA VISTA. `musicos()` cuenta quién hay en esta canción, con el nombre de su instrumento (el que SONÓ, no el
 * de la tabla) y qué hace ahora: suena, descansa (lo decide el arreglo), callado por el oyente o apartado porque otro tiene
 * la palabra. La batería es UN músico (bombo, caja, charles y percusión) y el bajo otro, aunque sean varias pistas.
 *
 * TRES ÓRDENES, y caen en el 1 del compás siguiente (una orden a medio compás suena a error, no a decisión):
 *   · calla / vuelve    hasta que el oyente diga otra cosa o acabe la canción.
 *   · palabra           «ahora tú»: los que compiten con él se apartan COMPASES_DE_LA_PALABRA compases y luego vuelven
 *                       solos. Si el arreglo lo tenía descansando, primero ENTRA (ver «EL QUE DESCANSA») y los demás le
 *                       hacen sitio cuando suena su primera nota. Quién se aparta depende de a quién se señala:
 *                         batería → todos los demás (el break de batería);
 *                         bajo    → armonía y melodía (bajo y batería solos);
 *                         armonía → la otra armonía y las melodías;
 *                         melodía → las otras melodías (el acompañamiento sigue: es un solo, no un a capela).
 *   · todos             que vuelvan todos.
 * Con canción nueva, la banda es otra: todo lo ordenado se suelta.
 *
 * CÓMO, sin ser una autoridad más. Callar es el silencio del mezclador (setChannelMute), el mismo que pulsaría el oyente
 * en la mesa. No se toca ningún fader: los faders ya tienen dueño por compás (run-bar) y un segundo dueño es «toco y no
 * cambia nada». Se devuelve SOLO lo callado aquí: lo que ya estaba en silencio (por el oyente en la mesa, por tocar
 * encima) se queda como estaba.
 *
 * EN EL 1 DE VERDAD. Ese silencio no corta el audio: hace que el secuenciador deje de PROGRAMAR las notas de la pista
 * (should-track-play.js), y el secuenciador va entre 0,3 y 1,1 s por delante de lo que se oye (medido: con un temporizador
 * al 1 la orden caía a mitad de compás). Por eso las órdenes se aplican DENTRO del secuenciador, justo antes de programar
 * el paso 0 de un compás (`antesDelPaso`, llamado desde SemillaDeSesion, el mismo gancho que repite los gestos del
 * cuaderno): el músico deja de tocar en el 1 y lo que ya había tocado se apaga solo, como cuando alguien para de tocar.
 * El precio: una orden dada en el último tiempo de un compás, cuando el siguiente ya está programado, cae un compás después.
 *
 * EL QUE DESCANSA TAMBIÉN ENTRA. Mientras tiene la palabra, un músico está INVITADO (`estaInvitado`), y los dos dueños
 * de «quién toca en esta sección» lo preguntan: el plan de capas del club (sectionLayerPlanSaysRest deja de vetarlo) y la
 * orquestación de banda (rolesPresentInSection cuenta su rol; run-bar repone los faders de la sección al oír
 * `cambioDeInvitados`). Aquí no se escribe ni una nota: la compone quien la habría compuesto en su sección. Medido en
 * house con control: el lead vetado en el groove suena a los 2 compases de invitarlo; sin invitación, ni una nota en diez.
 * Los clips se componen por delante, así que la palabra empieza a contar cuando SUENA, no cuando se pide; si a los
 * COMPASES_DE_ESPERA no ha entrado (géneros donde lo calla otra cosa: una baraja, el gobernador), se retira sin más.
 *
 * LA PALABRA ES UN SOLO DONDE YA HAY QUIEN LO ESCRIBA. La batería de banda solea con SoloDeBateria (band-composer pregunta
 * `soloDeBateria`): ocho compases con arco, rematando en el que devuelve a la banda. La de club, que es una caja de ritmos,
 * solea con SoloDeBateria.compasDeMaquina sobre su groove (ver «EL SOLO DE LA CAJA DE RITMOS», abajo). El solista de banda toca melodía
 * desarrollada y no el riff del verso (resolveLeadMode → 'melody'; medido en rock: ~5 notas por compás). Teclas, metales,
 * acordes y colchón dejan su acompañamiento y tocan la melodía del modelo (`soleaLaPista`, que pregunta el escritor de
 * clips antes que los escritores de cada idioma): un solo PRESTADO, que ni se guarda como tema de la canción ni se sella.
 * Y como los clips ya estaban escritos por delante, al dar y al soltar la palabra se reescriben los del músico
 * (`reescribirLoQueViene`): medido en funk, las teclas solean sus ocho compases y vuelven a los acordes en el siguiente.
 *
 * EL SOLO PRESTADO, EN DETALLE (lo escribe soloQuePideElOyente, en refresh-managed-clip-midi.js; el clip lleva la marca
 * `__soloPrestado`). Todo medido en Ravero real con una trampa en las notas del clip:
 *   · Es PRESTADO: no se guarda como tema de la canción ni se sella, y la sección se declara «solo-del-oyente» para que
 *     el tema no lo tome por la frase del estribillo (con nombre propio por la guarda de duplicados del generador).
 *   · El modelo se salta clips por sorteo (al solista de verdad le deja sus otras rutas); aquí la otra ruta era el
 *     acompañamiento, y en pop 2-4 clips de 18 salían con acordes: se le pide hasta cuatro veces.
 *   · En los géneros con generador adaptativo lo escribe el generador, no la frase fija del banco.
 *   · Es el PROTAGONISTA (DirectorMusical.papelDe) y queda fuera de la dinámica de sección y de «la sección que
 *     vuelve», que lo trataban como acompañamiento: de 22 notas escritas quedaban 2, y en el estribillo un compás de
 *     cada dos eran los acordes recordados.
 *   · NI VUELVE NI SE RECUERDA: «la sección que vuelve» pegaba los acordes recordados sobre un compás de cada dos del
 *     solo en el estribillo (medido en funk), y recordarlo lo habría devuelto en los estribillos siguientes.
 *   · SE DEVUELVE: acabada la palabra el clip se vacía y lo escribe su parte («el compositor conserva su clip» lo
 *     dejaba con el solo dieciséis compases después).
 * La densidad es la del generador de cada género: funk 9-16 ataques por compás, soul 6-17, pop 2-9, house unos 4.
 *
 * LO QUE NO HACE: no llega a las capas sueltas sin canal (texturas, percusión de mano, risers) ni a la radio, que va
 * renderizada medio minuto por delante.
 *
 * Inerte hasta que alguien mira (el cajón 🎻 de la portada, el mando): sin miradas ni órdenes no escucha las notas.
 * Cada orden pasa por el cuaderno de sesión (gesto `banda`): la sesión se vuelve a oír con las mismas órdenes.
 * Namespace único: window.DirigirLaBanda (sin knob: sin órdenes no hace nada).
 */
(function () {
  'use strict';

  const COMPASES_DE_LA_PALABRA = 8;
  // Cuánto se espera a que entre un invitado que descansaba antes de darlo por imposible. Medido: el lead de house y los
  // metales de funk entran a los 2-3 compases, el solista de funk a los 4 y el colchón de house a los 5.
  const COMPASES_DE_ESPERA = 8;
  // Un músico «suena» si tocó algo en el último compás y cuarto: con menos, un bajo a redondas parpadea.
  const COMPASES_QUE_CUENTAN_COMO_SONAR = 1.25;
  const CADA_CUANTO_SE_VIGILA_MS = 200;
  const SEGUNDOS_SIN_MIRADAS = 12;
  const ORDENES = ['calla', 'vuelve', 'palabra', 'suelta', 'todos'];

  // De más concreto a más general: gana la primera que case con el id del instrumento que sonó.
  const NOMBRE_POR_INSTRUMENTO = [
    [/upright|contrab/, '🎻', 'contrabajo'],
    [/bass|sub|808|reese/, '🎸', 'bajo'],
    [/violin|fiddle/, '🎻', 'violín'], [/viola/, '🎻', 'viola'], [/cello|chelo/, '🎻', 'chelo'],
    [/string|cuerdas/, '🎻', 'cuerdas'],
    [/sax/, '🎷', 'saxo'], [/trumpet|trompet/, '🎺', 'trompeta'], [/trombon/, '🎺', 'trombón'], [/brass|horn|tuba/, '🎺', 'metales'],
    [/clarinet/, '🪈', 'clarinete'], [/oboe|duduk|zurna|bagpipe|gaita|alboka/, '🪈', 'caña'],
    [/flute|flaut|whistle|ney|dizi|txistu|recorder|pan/, '🪈', 'flauta'],
    [/accordion|acordeon|trikiti|bandoneon|melodeon/, '🪗', 'acordeón'], [/harmonica|armonica/, '🪗', 'armónica'],
    [/epiano|rhodes|wurli|pianet|cp80/, '🎹', 'piano eléctrico'], [/piano/, '🎹', 'piano'],
    [/organ|hammond/, '🎹', 'órgano'], [/clav|harpsi/, '🎹', 'clave'],
    [/guitar.*(electric|dist|metal|drive|lead)|electric.*guitar/, '🎸', 'guitarra eléctrica'], [/guitar/, '🎸', 'guitarra'],
    [/banjo/, '🪕', 'banjo'], [/mandolin/, '🪕', 'mandolina'], [/ukulele/, '🪕', 'ukelele'],
    [/sitar/, '🪕', 'sitar'], [/oud|laud|saz|bouzouki|qanun|koto|gayageum|guzheng|santur|psalter|dulcimer/, '🪕', 'cuerda pulsada'],
    [/harp|arpa/, '🪕', 'arpa'],
    [/kalimba|mbira|marimba|vibra|xylo|glock|celesta|bell|campana|hang|steel/, '🔔', 'láminas y campanas'],
    [/choir|coro|vox|voice/, '🎤', 'coro'],
    [/pad|cama|colchon|drone/, '🌫️', 'colchón'],
    [/stab/, '🎛️', 'golpes de sinte'], [/pluck/, '🎛️', 'sinte punteado'], [/acid|303/, '🎛️', 'línea ácida'],
    [/arp/, '🎛️', 'arpegio'], [/lead|saw|square|wt-|fm-|synth|sinte/, '🎛️', 'sinte'],
  ];
  // El papel en la canción, por el nombre de la pista: lo que dice de qué va ese músico cuando el instrumento no lo aclara.
  const PAPEL_POR_PISTA = {
    lead: 'voz principal', melody: 'melodía', guitar_lead: 'solista', guitar_rhythm: 'rítmica', guitarra_metal: 'riff',
    keys: 'teclas', chords: 'acordes', pad: 'colchón', arp: 'arpegio', texture: 'textura', brass: 'sección', strings: 'sección',
    winds: 'vientos', instrument: 'segunda voz', synth_stab: 'golpes', segunda_voz: 'segunda voz',
  };

  /** pista → { ultimaVez: tiempo de audio en que acaba su última nota, ultimoAtaque, instrumento: el id con el que sonó } · de ESTA canción. */
  const actividad = new Map();
  const calladosPorElOyente = new Set();   // ids de músico
  // { musico, hastaCompas, esperaAQueEntre, pedidaEn, esperaHastaCompas } · compases del secuenciador. `hastaCompas` se fija al
  // caer en su 1; con `esperaAQueEntre` (descansaba) nadie se aparta hasta que suena una nota suya posterior a `pedidaEn`.
  let palabra = null;
  let invitadosCambiaron = false;           // run-bar lo consume: reponer los faders de la sección de banda
  let aviso = null;                         // { texto, caduca } · lo que la banda tiene que decirle al oyente sin que pregunte
  const SEGUNDOS_DEL_AVISO = 8;
  const calladasAqui = new Set();           // pistas que tienen el silencio puesto por este archivo
  let dejarDeEscuchar = null;
  let vigilante = null;
  let ultimaMirada = 0;
  let cancionVigilada = null;
  let hayOrdenesSinAplicar = false;         // esperan al próximo paso 0 del secuenciador
  let firmaAvisada = '';

  function estadoDelMotor() { return window.state || {}; }
  function claveDeLaCancion() {
    const estado = estadoDelMotor();
    return `${estado.autoComposerGenre || ''}|${Number(estado.autoComposerSongCounter) || 0}`;
  }

  // ── Quién es quién ────────────────────────────────────────────────────────
  function grupoDePista(pista) {
    const nombre = String(pista || '').toLowerCase();
    const compartidas = window.NotasCompartidas;
    const grupo = compartidas && typeof compartidas.grupoDePista === 'function' ? compartidas.grupoDePista(nombre) : 'melodia';
    if (grupo === 'bateria' || grupo === 'bajo') return grupo;
    // La pista donde canta la cara es melodía se llame como se llame (en ska la trompeta va por `keys`).
    const reparto = window.RepartoDePapeles;
    const pistaDeLaVoz = reparto && typeof reparto.pistaDeVozDe === 'function' ? reparto.pistaDeVozDe(String(estadoDelMotor().autoComposerGenre || '')) : null;
    return nombre === pistaDeLaVoz ? 'melodia' : grupo;
  }
  function musicoDePista(pista) {
    const grupo = grupoDePista(pista);
    return grupo === 'bateria' || grupo === 'bajo' ? grupo : String(pista).toLowerCase();
  }

  /** Las pistas con las que cuenta esta canción: las de su plantilla y las que han sonado desde que se mira. */
  function pistasDeLaCancion() {
    const pistas = new Set(actividad.keys());
    try {
      const plantilla = typeof window.getAutoDjComposerTrackBlueprints === 'function'
        ? window.getAutoDjComposerTrackBlueprints(estadoDelMotor().autoComposerGenre) || [] : [];
      for (const fila of plantilla) { const id = String((fila && fila.id) || '').toLowerCase(); if (id) pistas.add(id); }
    } catch (error) { window.RedDeFallos?.anotar?.(error, 'DirigirLaBanda: plantilla del género'); }
    return pistas;
  }

  /** Los canales del mezclador de un músico. Batería y bajo, todos los suyos que existan (el bombo no avisa de que existe). */
  function canalesDelMusico(idMusico) {
    const canales = Object.keys(estadoDelMotor().channels || {});
    if (idMusico === 'bateria' || idMusico === 'bajo') return canales.filter((pista) => grupoDePista(pista) === idMusico);
    return canales.filter((pista) => pista.toLowerCase() === idMusico);
  }

  function nombreDelMusico(idMusico, instrumento) {
    if (idMusico === 'bateria') return { emoji: '🥁', nombre: 'batería', papel: 'ritmo' };
    const papel = idMusico === 'bajo' ? 'grave' : (PAPEL_POR_PISTA[idMusico] || idMusico.replace(/_/g, ' '));
    const id = String(instrumento || '').toLowerCase();
    for (const [patron, emoji, nombre] of NOMBRE_POR_INSTRUMENTO) if (id && patron.test(id)) return { emoji, nombre, papel };
    return idMusico === 'bajo' ? { emoji: '🎸', nombre: 'bajo', papel } : { emoji: '🎵', nombre: papel, papel: '' };
  }

  // ── El compás ─────────────────────────────────────────────────────────────
  function pasosPorCompas() { return Number(window.STEPS) || 16; }
  /** El compás que el secuenciador está programando (va por delante de lo que se oye). */
  function compasDelSecuenciador() {
    return Math.floor(Math.max(0, Number(estadoDelMotor().playbackStepCounter) || 0) / pasosPorCompas());
  }

  // ── Callar y devolver ─────────────────────────────────────────────────────
  function gruposQueSeApartan(grupoDelElegido) {
    if (grupoDelElegido === 'bateria') return ['bajo', 'armonia', 'melodia'];
    if (grupoDelElegido === 'bajo' || grupoDelElegido === 'armonia') return ['armonia', 'melodia'];
    return ['melodia'];
  }

  function musicosApartadosPorLaPalabra() {
    const apartados = new Set();
    // Mientras el invitado no ha entrado nadie se aparta: callarlos antes dejaría un hueco de dos compases.
    if (!palabra || palabra.esperaAQueEntre) return apartados;
    const elegido = palabra.musico;
    const grupos = gruposQueSeApartan(elegido === 'bateria' || elegido === 'bajo' ? elegido : grupoDePista(elegido));
    for (const pista of pistasDeLaCancion()) {
      const musico = musicoDePista(pista);
      if (musico !== elegido && grupos.includes(grupoDePista(pista))) apartados.add(musico);
    }
    if (grupos.includes('bajo')) apartados.add('bajo');
    return apartados;
  }

  function canalesQueDebenCallar() {
    const callar = new Set();
    for (const musico of calladosPorElOyente) for (const pista of canalesDelMusico(musico)) callar.add(pista);
    for (const musico of musicosApartadosPorLaPalabra()) for (const pista of canalesDelMusico(musico)) callar.add(pista);
    return callar;
  }

  /** Abre lo que ya no debe estar callado (solo lo callado aquí, y solo si sigue callado). */
  function abrirLoQueVuelve() {
    const canales = estadoDelMotor().channels || {};
    const debenCallar = canalesQueDebenCallar();
    for (const pista of Array.from(calladasAqui)) {
      if (debenCallar.has(pista)) continue;
      calladasAqui.delete(pista);
      if (canales[pista] && canales[pista].muted && typeof window.setChannelMute === 'function') window.setChannelMute(pista, false);
    }
  }
  /** Calla lo que toca. Lo que ya estaba en silencio no es nuestro: ni se apunta ni se devolverá. */
  function cerrarLoQueCalla() {
    const canales = estadoDelMotor().channels || {};
    if (typeof window.setChannelMute !== 'function') return;
    for (const pista of canalesQueDebenCallar()) {
      if (calladasAqui.has(pista) || !canales[pista] || canales[pista].muted) continue;
      window.setChannelMute(pista, true);
      calladasAqui.add(pista);
    }
  }

  /** Lleva las órdenes al mezclador. `compasDelUno`: el compás cuyo paso 0 se va a programar ahora. */
  function aplicarLasOrdenes(compasDelUno) {
    hayOrdenesSinAplicar = false;
    if (palabra && palabra.esperaAQueEntre) {
      if (palabra.esperaHastaCompas === null) palabra.esperaHastaCompas = compasDelUno + COMPASES_DE_ESPERA;
      if (haEntradoElInvitado()) palabra.esperaAQueEntre = false;
      else if (compasDelUno >= palabra.esperaHastaCompas) {
        // Algo más lo calla (una baraja de break, el gobernador, un colchón por excepción): se retira la invitación y se
        // dice, que un botón que no hace nada sin explicarlo es peor que uno apagado.
        const quien = leerMusicos().find((musico) => musico.id === palabra.musico);
        aviso = { texto: `${quien ? quien.nombre : 'ese músico'} no puede entrar en esta parte de la canción`, caduca: Date.now() + SEGUNDOS_DEL_AVISO * 1000 };
        soltarLaPalabra();
      }
    }
    // La palabra empieza a contar en el 1 en que de verdad se oye.
    if (palabra && !palabra.esperaAQueEntre && palabra.hastaCompas === null) palabra.hastaCompas = compasDelUno + COMPASES_DE_LA_PALABRA;
    abrirLoQueVuelve();
    cerrarLoQueCalla();
  }

  /**
   * El secuenciador va a programar un paso (lo llama SemillaDeSesion.antesDelPaso). Solo trabaja en el paso 0, y solo
   * si hay algo que hacer: en el camino caliente del secuenciador cuesta dos comparaciones.
   */
  function antesDelPaso(pasoAbsoluto, pasoDelCompas, pasos) {
    if (pasoDelCompas !== 0) return;
    // La banda contesta a lo que toca el oyente (la-banda-contesta.js): también en el 1, y aunque no haya órdenes.
    const contesta = window.DirigirLaBanda.contesta;
    const hayQueContestar = Boolean(contesta) && contesta.hayAlgoQueHacer();
    if (!(hayQueContestar || hayOrdenesSinAplicar || palabra || calladasAqui.size)) return;
    const compas = Math.floor((Number(pasoAbsoluto) || 0) / (Number(pasos) || pasosPorCompas()));
    if (hayQueContestar) { try { contesta.alUno(Number(pasoAbsoluto) || 0, compas, Number(pasos) || pasosPorCompas()); } catch (error) { window.RedDeFallos?.avisar?.(error, 'DirigirLaBanda: la banda contesta'); } }
    if (!(hayOrdenesSinAplicar || palabra || calladasAqui.size)) return;
    if (cancionVigilada !== null && claveDeLaCancion() !== cancionVigilada) { otraCancion(); return; }
    if (palabra && palabra.hastaCompas !== null && compas >= palabra.hastaCompas) { soltarLaPalabra(); hayOrdenesSinAplicar = true; }
    // Mientras se espera a un invitado se mira en cada 1 si ya ha entrado (o si ya no va a entrar).
    if (hayOrdenesSinAplicar || (palabra && palabra.esperaAQueEntre)) aplicarLasOrdenes(compas);
    tocarElSoloDeLaMaquina(compas);
  }

  /** ¿Ha sonado ya una nota del invitado posterior a la orden? */
  function haEntradoElInvitado() {
    if (!palabra) return false;
    return canalesDelMusico(palabra.musico).concat([palabra.musico]).some((pista) => {
      const vista = actividad.get(pista);
      return Boolean(vista && vista.ultimoAtaque > palabra.pedidaEn);
    });
  }

  /**
   * LO YA ESCRITO SE REESCRIBE. Los clips se componen compases por delante: sin esto, al dar la palabra seguía sonando el
   * acompañamiento ya escrito (medido en funk: las teclas con la palabra tocaron sus acordes los ocho compases, y el solo
   * se escribió para un clip de dieciséis compases después), y al acabarla el invitado seguía tocando lo compuesto
   * mientras lo era. Se reescriben los clips del músico: los de los próximos compases ya, el resto a ratos.
   * Fuera del secuenciador (temporizador): componer es síncrono y dentro del paso 0 sería un tirón en el audio.
   * Batería y bajo no: la batería se escribe compás a compás y el bajo no cambia de parte.
   */
  let tandaDeReescritura = 0;
  function reescribirLoQueViene(idMusico) {
    if (!idMusico || idMusico === 'bateria' || idMusico === 'bajo') return;
    if (typeof window.getClipsForTrack !== 'function' || typeof window.refreshAutoDjManagedClipMidi !== 'function') return;
    const estaTanda = ++tandaDeReescritura;
    setTimeout(() => {
      try {
        const clips = [];
        for (const pista of new Set(canalesDelMusico(idMusico).concat([idMusico]))) {
          for (const clip of window.getClipsForTrack(pista) || []) {
            if (!clip || !clip.midiClipId) continue;
            if (typeof window.esClipReescribiblePorElMotor === 'function' && !window.esClipReescribiblePorElMotor(clip)) continue;
            const midi = window.midiClips ? window.midiClips[clip.midiClipId] : null;
            // El tema de la canción volviendo no se pisa… salvo en un clip que lleva un solo prestado: ese sello no puede
            // impedir que el músico vuelva a su parte.
            if (midi && midi.__songThemeProtegido && midi.__soloPrestado) delete midi.__songThemeProtegido;
            if (midi && midi.__songThemeProtegido) continue;
            clips.push(clip);
          }
        }
        if (!clips.length) return;
        // El arreglo da vueltas: lo más cercano por delante primero (el clip que suena incluido), lo ya pasado al final.
        const largoDelArreglo = Math.max(1, ...clips.map((clip) => (Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1)));
        const compasEnElArreglo = compasDelSecuenciador() % largoDelArreglo;
        const distancia = (clip) => {
          const acaba = (Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1);
          return acaba > compasEnElArreglo ? Math.max(0, (Number(clip.startBar) || 0) - compasEnElArreglo) : largoDelArreglo + (Number(clip.startBar) || 0) - compasEnElArreglo;
        };
        clips.sort((uno, otro) => distancia(uno) - distancia(otro));
        const reescribir = (clip) => { try { window.refreshAutoDjManagedClipMidi(clip); } catch (error) { window.RedDeFallos?.avisar?.(error, 'DirigirLaBanda: reescribir el clip'); } };
        const urgentes = clips.filter((clip) => distancia(clip) <= COMPASES_DE_LA_PALABRA + 2);
        const lejanos = clips.filter((clip) => distancia(clip) > COMPASES_DE_LA_PALABRA + 2);
        urgentes.forEach(reescribir);
        const seguir = () => {
          if (estaTanda !== tandaDeReescritura || !lejanos.length) return;   // otra orden posterior ya los reescribe
          reescribir(lejanos.shift());
          setTimeout(seguir, 120);
        };
        setTimeout(seguir, 120);
      } catch (error) { window.RedDeFallos?.avisar?.(error, 'DirigirLaBanda: reescribir lo que viene'); }
    }, 0);
  }

  /**
   * EL SOLO DE LA CAJA DE RITMOS. En el club la batería no la escribe band-composer sino el volcado por compás de run-bar,
   * que corre a su aire (medido: en trance el solo caía un compás tarde y se quedaba sin remate). Así que, con la palabra
   * en la batería, cada compás del solo se escribe AQUÍ, en el paso 0 del secuenciador: SoloDeBateria.compasDeMaquina
   * sobre el groove que sonaba al empezar, que se guarda y se devuelve al acabar. run-bar no lo pisa mientras dura.
   */
  let grooveDeAntesDelSolo = null;
  function esBateriaDeMaquina() {
    const genero = String(estadoDelMotor().autoComposerGenre || '').toLowerCase();
    const deBanda = window.AUTO_COMPOSER_REAL_BAND_GENRES;
    return !(deBanda && typeof deBanda.has === 'function' && deBanda.has(genero));
  }
  function tocarElSoloDeLaMaquina(compas) {
    if (!palabra || palabra.musico !== 'bateria' || palabra.hastaCompas === null || !esBateriaDeMaquina()) return;
    const escritor = window.SoloDeBateria;
    if (!escritor || typeof escritor.compasDeMaquina !== 'function' || typeof window.applyBandDrumPattern !== 'function') return;
    const compasEnElSolo = compas - (palabra.hastaCompas - COMPASES_DE_LA_PALABRA);
    if (compasEnElSolo < 0 || compasEnElSolo >= COMPASES_DE_LA_PALABRA) return;
    const patrones = estadoDelMotor().patterns || {};
    const copia = (pieza) => (Array.isArray(patrones[pieza]) ? patrones[pieza].slice(0, pasosPorCompas()).map((golpe) => (golpe ? 1 : 0)) : null);
    if (!grooveDeAntesDelSolo) grooveDeAntesDelSolo = { kick: copia('kick'), snare: copia('snare'), hihat: copia('hihat') };
    const estado = estadoDelMotor();
    window.applyBandDrumPattern(escritor.compasDeMaquina({
      genero: String(estado.autoComposerGenre || '').toLowerCase(), cancion: Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0)),
      compasEnElSolo, largo: COMPASES_DE_LA_PALABRA, base: grooveDeAntesDelSolo,
    }), estado.autoComposerGenre);
  }
  function devolverElGroove(aplicarlo) {
    const groove = grooveDeAntesDelSolo;
    grooveDeAntesDelSolo = null;
    if (!groove || !aplicarlo || typeof window.applyBandDrumPattern !== 'function') return;
    const piezas = {};
    for (const pieza of ['kick', 'snare', 'hihat']) if (groove[pieza]) piezas[pieza] = groove[pieza];
    try { window.applyBandDrumPattern(piezas, estadoDelMotor().autoComposerGenre); } catch (error) { window.RedDeFallos?.avisar?.(error, 'DirigirLaBanda: devolver el groove'); }
  }

  /** La palabra se acaba (o cambia de manos): el invitado deja de estarlo y la banda repone sus faders de sección. */
  function soltarLaPalabra() {
    if (!palabra) return;
    devolverElGroove(true);
    const quienLaTenia = palabra.musico;
    invitadosCambiaron = true;
    palabra = null;
    reescribirLoQueViene(quienLaTenia);   // ya sin la palabra: vuelve a su parte (o a descansar)
  }

  /** ¿Tiene `pista` la palabra? Lo preguntan el plan de capas y la orquestación de banda: al invitado no se le veta. */
  function estaInvitado(pista) {
    return Boolean(palabra) && musicoDePista(pista) === palabra.musico;
  }

  /**
   * Para band-composer: si la batería tiene la palabra, en qué compás de su solo va el secuenciador ({ compasEnElSolo,
   * largo }); si no, null. Con eso SoloDeBateria escribe un solo con arco (expone, desarrolla, escala y remata en el
   * compás que devuelve a la banda) en vez del ritmo de la sección tocado a solas.
   */
  function soloDeBateria() {
    if (!palabra || palabra.musico !== 'bateria' || palabra.hastaCompas === null) return null;
    const compasEnElSolo = compasDelSecuenciador() - (palabra.hastaCompas - COMPASES_DE_LA_PALABRA);
    return compasEnElSolo >= 0 && compasEnElSolo < COMPASES_DE_LA_PALABRA ? { compasEnElSolo, largo: COMPASES_DE_LA_PALABRA } : null;
  }

  /**
   * Para el escritor de clips: ¿solea esta pista? Quien tiene la palabra y no es batería ni bajo (la batería tiene su
   * propio solo y el bajo sigue siendo el suelo) deja su parte de acompañamiento y toca melodía desarrollada.
   */
  function soleaLaPista(pista) {
    return Boolean(palabra) && palabra.musico !== 'bateria' && palabra.musico !== 'bajo' && String(pista || '').toLowerCase() === palabra.musico;
  }

  /** Para run-bar: ¿cambió quién está invitado desde la última vez que se preguntó? (Se consume al leerlo.) */
  function cambioDeInvitados() {
    const cambiaron = invitadosCambiaron;
    invitadosCambiaron = false;
    return cambiaron;
  }

  /** Con el transporte parado no hay paso 0 que esperar: ya. */
  function pedirQueSeApliquen() {
    hayOrdenesSinAplicar = true;
    if (estadoDelMotor().playing !== true) aplicarLasOrdenes(compasDelSecuenciador());
  }

  function soltarTodo() {
    hayOrdenesSinAplicar = false;
    calladosPorElOyente.clear();
    soltarLaPalabra();
    abrirLoQueVuelve();
  }

  /** Otra canción, otra banda: lo ordenado era para aquella. Sin esperar al 1 (la canción nueva ya empezó). */
  function otraCancion() {
    devolverElGroove(false);   // aquel groove era de la otra canción
    actividad.clear();
    soltarTodo();
    cancionVigilada = claveDeLaCancion();
  }

  // ── Escuchar y vigilar ────────────────────────────────────────────────────
  function apuntarActividad(pista, tiempo, duracion, instrumento) {
    const nombre = String(pista || '').toLowerCase();
    if (!nombre) return;
    const anterior = actividad.get(nombre);
    const empieza = Number.isFinite(Number(tiempo)) ? Number(tiempo) : (window.audioCtx ? window.audioCtx.currentTime : 0);
    // Hasta cuándo suena, no cuándo atacó: un colchón de cuatro compases sigue tocando aunque su ataque quede lejos.
    const acaba = empieza + (Number(duracion) > 0 ? Number(duracion) : 0);
    actividad.set(nombre, { ultimaVez: Math.max(acaba, anterior ? anterior.ultimaVez : 0), ultimoAtaque: Math.max(empieza, anterior ? anterior.ultimoAtaque : 0), instrumento: instrumento || (anterior && anterior.instrumento) || '' });
  }

  function empezarAEscuchar() {
    if (dejarDeEscuchar || !window.NotasCompartidas || typeof window.NotasCompartidas.escuchar !== 'function') return;
    // Oyente que solo mira: devuelve false y la nota suena aquí como siempre.
    dejarDeEscuchar = window.NotasCompartidas.escuchar({
      nota: (midi, tiempo, duracion, velocidad, opciones) => {
        const ajustes = opciones || {};
        if (!ajustes._capaApilada) apuntarActividad(ajustes.trackId || ajustes.track, tiempo, duracion, ajustes.instrument || ajustes.instrumentId);
        return false;
      },
      golpe: (pista, tiempo) => { apuntarActividad(pista, tiempo, 0, ''); return false; },
    });
  }

  function hayOrdenes() { return calladosPorElOyente.size > 0 || Boolean(palabra) || calladasAqui.size > 0; }

  function vigilar() {
    try {
      if (cancionVigilada !== null && claveDeLaCancion() !== cancionVigilada) otraCancion();
      cancionVigilada = claveDeLaCancion();
      avisar();
      if (!hayOrdenes() && Date.now() - ultimaMirada > SEGUNDOS_SIN_MIRADAS * 1000) dormir();
    } catch (error) { window.RedDeFallos?.avisar?.(error, 'DirigirLaBanda: vigilante'); }
  }

  function despertar() {
    empezarAEscuchar();
    if (cancionVigilada === null) cancionVigilada = claveDeLaCancion();
    if (!vigilante) vigilante = setInterval(vigilar, CADA_CUANTO_SE_VIGILA_MS);
  }
  function dormir() {
    if (vigilante) { clearInterval(vigilante); vigilante = null; }
    if (dejarDeEscuchar) { dejarDeEscuchar(); dejarDeEscuchar = null; }
    actividad.clear();
    cancionVigilada = null;
  }

  // ── Lo que se cuenta fuera ────────────────────────────────────────────────
  /** La banda de esta canción. Llamarla es MIRAR: mantiene despierta la escucha unos segundos. */
  function musicos() {
    ultimaMirada = Date.now();
    despertar();
    return leerMusicos();
  }

  /** Lo mismo sin contar como mirada (el vigilante pasa cinco veces por segundo: si contara, nunca se dormiría). */
  function leerMusicos() {
    const contexto = window.audioCtx;
    const duracionDelCompas = (typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0) * (Number(window.STEPS) || 16);
    const ventana = (duracionDelCompas > 0 ? duracionDelCompas : 2) * COMPASES_QUE_CUENTAN_COMO_SONAR;
    const ahora = contexto ? contexto.currentTime : 0;
    const apartados = musicosApartadosPorLaPalabra();
    const canales = estadoDelMotor().channels || {};
    const porMusico = new Map();
    for (const pista of pistasDeLaCancion()) {
      const idMusico = musicoDePista(pista);
      const ficha = porMusico.get(idMusico) || { id: idMusico, grupo: idMusico === 'bateria' || idMusico === 'bajo' ? idMusico : grupoDePista(pista), ultimaVez: -Infinity, instrumento: '' };
      const vista = actividad.get(pista);
      if (vista && vista.ultimaVez > ficha.ultimaVez) { ficha.ultimaVez = vista.ultimaVez; ficha.instrumento = vista.instrumento || ficha.instrumento; }
      porMusico.set(idMusico, ficha);
    }
    const orden = { bateria: 0, bajo: 1, armonia: 2, melodia: 3 };
    return Array.from(porMusico.values())
      .sort((uno, otro) => (orden[uno.grupo] - orden[otro.grupo]) || uno.id.localeCompare(otro.id))
      .map((ficha) => {
        const suyos = canalesDelMusico(ficha.id);
        const enSilencio = suyos.length > 0 && suyos.every((pista) => canales[pista] && canales[pista].muted);
        const callado = calladosPorElOyente.has(ficha.id);
        const apartado = !callado && apartados.has(ficha.id);
        // Una nota programada un poco por delante también cuenta: el planificador va adelantado.
        const tocoHacePoco = ficha.ultimaVez > -Infinity && ahora - ficha.ultimaVez <= ventana;
        const instrumento = ficha.instrumento || instrumentoDeLaTabla(ficha.id);
        return Object.assign(nombreDelMusico(ficha.id, instrumento), {
          id: ficha.id, grupo: ficha.grupo,
          suena: tocoHacePoco && !enSilencio, callado, apartado, palabra: Boolean(palabra && palabra.musico === ficha.id),
          // Invitado que aún no ha sonado: los clips se componen por delante y tarda un par de compases.
          entrando: Boolean(palabra && palabra.musico === ficha.id && palabra.esperaAQueEntre),
          descansa: !tocoHacePoco && !callado && !apartado,
        });
      });
  }

  /** Para el músico que aún no ha sonado: el instrumento que le da el género (el que suene mandará después). */
  function instrumentoDeLaTabla(idMusico) {
    if (idMusico === 'bateria' || idMusico === 'bajo' || typeof window.getGenreTrackInstrument !== 'function') return '';
    try { return String(window.getGenreTrackInstrument(estadoDelMotor().autoComposerGenre, idMusico) || ''); } catch (error) {
      window.RedDeFallos?.anotar?.(error, 'DirigirLaBanda: instrumento de la tabla');
      return '';
    }
  }

  function estado() {
    return {
      musicos: leerMusicos(),
      palabra: palabra ? { musico: palabra.musico, compasesQueQuedan: palabra.hastaCompas !== null ? Math.max(0, Math.min(COMPASES_DE_LA_PALABRA, palabra.hastaCompas - compasDelSecuenciador())) : COMPASES_DE_LA_PALABRA } : null,
      callados: Array.from(calladosPorElOyente),
      calladasAqui: Array.from(calladasAqui),
      sinAplicar: hayOrdenesSinAplicar,
      aviso: aviso && aviso.caduca > Date.now() ? aviso.texto : null,
      despierta: Boolean(vigilante),   // diagnóstico: ¿está escuchando las notas?
    };
  }

  function avisar() {
    // Solo si cambió algo que se pinta: el vigilante pasa cinco veces por segundo.
    const firma = JSON.stringify(leerMusicos().map((musico) => [musico.id, musico.nombre, musico.suena, musico.callado, musico.apartado, musico.palabra, musico.entrando]));
    if (firma === firmaAvisada) return;
    firmaAvisada = firma;
    try { document.dispatchEvent(new CustomEvent('ravero:banda')); } catch (error) { window.RedDeFallos?.anotar?.(error, 'DirigirLaBanda: aviso'); }
  }

  /**
   * Una orden del oyente. Devuelve { ok, dicho } con lo que va a pasar, dicho para una persona.
   * `opciones.quien`: el apodo de quien lo pidió desde un móvil · `opciones.repitiendo`: lo repite el cuaderno.
   */
  function ordenar(idMusico, orden, opciones = {}) {
    if (!ORDENES.includes(orden)) return { ok: false, dicho: 'no entiendo esa orden' };
    const banda = musicos();
    const musico = banda.find((otro) => otro.id === String(idMusico || '').toLowerCase());
    if (orden !== 'todos' && orden !== 'suelta' && !musico) return { ok: false, dicho: 'ese músico no está en esta canción' };
    let dicho = '';
    if (orden === 'calla') {
      calladosPorElOyente.add(musico.id);
      if (palabra && palabra.musico === musico.id) soltarLaPalabra();
      dicho = `${musico.nombre}: calla`;
    } else if (orden === 'vuelve') {
      calladosPorElOyente.delete(musico.id);
      dicho = `${musico.nombre}: vuelve`;
    } else if (orden === 'palabra') {
      calladosPorElOyente.delete(musico.id);
      soltarLaPalabra();
      palabra = { musico: musico.id, hastaCompas: null, esperaAQueEntre: musico.descansa, pedidaEn: window.audioCtx ? window.audioCtx.currentTime : 0, esperaHastaCompas: null };
      invitadosCambiaron = true;
      reescribirLoQueViene(musico.id);
      dicho = musico.descansa ? `${musico.nombre}: entra y la palabra es suya` : `${musico.nombre}: la palabra es suya ${COMPASES_DE_LA_PALABRA} compases`;
    } else if (orden === 'suelta') {
      soltarLaPalabra();
      dicho = 'la banda vuelve';
    } else {
      calladosPorElOyente.clear();
      soltarLaPalabra();
      dicho = 'vuelven todos';
    }
    if (!opciones.repitiendo) window.CuadernoDeSesion?.apuntar?.('banda', { musico: musico ? musico.id : '', orden }, { quien: opciones.quien });
    pedirQueSeApliquen();
    avisar();
    const cuando = orden === 'palabra' && musico.descansa ? 'en un par de compases' : 'en el próximo compás';
    return { ok: true, dicho: estadoDelMotor().playing === true ? `${dicho} (${cuando})` : dicho };
  }

  /** El cuaderno de sesión repite una orden apuntada. */
  function aplicarGesto(valor) {
    if (valor && typeof valor === 'object') ordenar(valor.musico, valor.orden, { repitiendo: true });
  }

  window.DirigirLaBanda = { musicos, ordenar, estado, aplicarGesto, antesDelPaso, estaInvitado, cambioDeInvitados, soloDeBateria, soleaLaMaquina: () => grooveDeAntesDelSolo !== null || window.DirigirLaBanda.contesta?.tocaTuRitmo?.() === true, soleaLaPista, soltarTodo, COMPASES_DE_LA_PALABRA };
})();
