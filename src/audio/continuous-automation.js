/**
 * AUTOMATIZACIÓN CONTINUA — que todo se mueva un poco todo el rato.
 * ============================================================================
 * El motor automatiza bastante: reverb por compás, movimiento de espacio por compás,
 * autopan por nota, niveles por sección. Pero todo eso cambia EN ESCALONES DE COMPÁS, y un
 * parámetro que salta de valor cada dos segundos y se queda quieto se percibe como estático
 * por mucho que se mueva. La diferencia entre una mezcla "viva" y una "de cartón" es que en
 * la viva el cutoff y el send de reverb están respirando SIEMPRE, con ciclos largos
 * que nadie identifica conscientemente.
 *
 * CÓMO, y esto es lo importante: los LFO se conectan A LOS AudioParam, no se les asignan
 * valores. Web Audio SUMA las señales conectadas al valor base de un parámetro, así que
 * esto convive con todos los demás escritores sin pelearse con ninguno — el sistema de
 * volumen por rol, el autopan por nota, el sidechain y la automatización por compás siguen
 * mandando sobre el valor base, y esto solo lo hace ondular alrededor. Asignar `.value`
 * habría entrado en guerra con cuatro sistemas a la vez.
 *
 * Ciclos LARGOS (20-50 s) y profundidades PEQUEÑAS: si se nota, está mal puesto. Y con
 * frecuencias deliberadamente no relacionadas entre sí, para que las voces no respiren
 * todas a la vez — eso sonaría a efecto, no a mezcla viva.
 *
 * Knobs: window.CONTINUOUS_AUTOMATION = false · CONT_AUTO_DEPTH (0..2)
 */
(function () {
  'use strict';

  // Cuánto se mueve cada familia. La electrónica y las atmósferas viven del movimiento
  // lento; una banda acústica no: allí el movimiento lo ponen los músicos, y ondular sus
  // canales sonaría a fase mal puesta.
  // LAS CLAVES SON LAS DE GENRE_FAMILY, y solo hay CUATRO. Esto se escribió con siete
  // nombres inventados (atmosfera, etnico, jazz-latin, orquestal) que no existen en la
  // taxonomía, así que nunca se usaban — y, peor, faltaba `world`, que es la familia de
  // los VEINTE géneros acústicos: flamenco, classical, orchestral, celtic, arabic,
  // indian, gypsyswing, balkan, ambient, newage, cinematic, lofi, ingravidez, sueno…
  //
  // Todos ellos caían al fallback, que era `electronic` — el perfil MÁS agresivo. O sea
  // que un flamenco llevaba la reverb oscilando ±0.05 y el pan ±0.14 permanentemente
  // (oído 07-27: "flamenco se escucha sucio, como con algo que lo mancha", "en general
  // en los géneros de banda la música no suena muy nítida").
  //
  // Y la lección, que es la parte importante: el fallback de un efecto NO puede ser el
  // ajuste más fuerte. Si no se sabe qué familia es, hay que mover MENOS, no más.
  // MENOS OLA (2026-09-08, el usuario con sus referencias de EDM melódico y de big beat delante:
  // "sin tanta ola, más dinámico, moderno"): en los electrónicos se sumaban TRES ondas de filtro
  // permanentes —esta por canal (±900 Hz), la respiración por voz con la misma tabla y el
  // movimiento EDM de trigger-one-shot (±28 %)— y el resultado es un vaivén constante que un
  // disco actual no tiene: allí el filtro se mueve como EVENTO (un barrido hacia el drop) sobre
  // un sonido que, si no, está quieto. Profundidad por canal a menos de la mitad; el gesto de
  // sección (drop/break) y la firma de filtro por canción quedan intactos, que esos SÍ son
  // eventos. Knob: OLA_DE_FILTRO_MUL (def 1 sobre estos valores ya rebajados).
  const PROFUNDIDAD_POR_FAMILIA = {
    electronic: { cutoff: 350, reverb: 0.05 },
    urban: { cutoff: 220, reverb: 0.03 },
    // Instrumentos TOCADOS: cutoff a CERO. Un filtro barriendo sobre una guitarra o un
    // piano no se percibe como "mezcla viva" sino como un wah lento mal puesto — y sobre
    // todo, quita brillo la mitad del ciclo ("la música no suena muy nítida", 07-27).
    // El movimiento aquí ya lo ponen los músicos; lo único que se mueve es la SALA.
    band: { cutoff: 0, reverb: 0.012 },
    // Acústico / étnico / orquestal / ambiental: igual, y aún más contenido. Aquí la
    // nitidez de la grabación ES el valor, y cualquier ondulación del timbre resta.
    world: { cutoff: 0, reverb: 0.01 },
  };
  // Fail-safe explícito: una familia desconocida se mueve como la más conservadora.
  const PROFUNDIDAD_POR_DEFECTO = PROFUNDIDAD_POR_FAMILIA.world;

  // Canales que se mueven, por orden de importancia (en móvil se recortan los últimos).
  // `synth_pad` y `keys` añadidos 2026-08-15: son los nombres que usan de verdad los
  // géneros de BANDA para su colchón y su teclado, y sin ellos rock y metal montaban CERO
  // LFO aunque ya tuvieran canal — la lista solo conocía `pad`, que en esas plantillas no
  // existe. Es la misma clase de fallo que tenía este archivo con las familias y con la
  // tabla de taxonomía: el nombre buscado no era el nombre real.
  // El orden importa: en móvil se recortan los últimos (CANALES.slice(0, 3)).
  const CANALES = ['pad', 'strings', 'chords', 'instrument', 'lead', 'synth_stab', 'synth_pad', 'keys'];

  // Instrumentos de VERDAD, con cuerpo resonante propio. Un barrido de filtro sobre un
  // sintetizador es EL gesto del género; sobre un violín o un oud es un efecto que ningún
  // intérprete puede hacer, y se percibe como "psicodélico" o "no suena a violín" (oído
  // 07-27 en asiandub). La taxonomía llama "electronic" a asiandub porque su ritmo lo es,
  // pero sus voces melódicas son oud/ney/violín: la familia del GÉNERO no sirve para
  // decidir esto, hay que preguntar por el INSTRUMENTO de cada canal.
  const INSTRUMENTOS_ACUSTICOS = /(trumpet|cornet|trombone|flugelhorn|horn|tuba|sax|clarinet|oboe|bassoon|flute|recorder|ney|nay|kawala|oud|qanun|sitar|bansuri|saz|piano-acoustic|upright-bass|double-bass|violin|cello|viola|strings|harp|accordion|rhodes|kalimba|vibraphone|marimba|glass|organ|bagpipe|mizmar|zurna|guitar-classical|guitar-spanish|guitar-flamenca|nylon|ukulele|harmonium|dantranh)/;

  function canalEsAcustico(genero, nombreCanal) {
    try {
      if (typeof window.getGenreTrackInstrument !== 'function') return false;
      const instrumento = String(window.getGenreTrackInstrument(genero, nombreCanal) || '').toLowerCase();
      return INSTRUMENTOS_ACUSTICOS.test(instrumento);
    } catch (e) { return false; }
  }

  // Periodos en segundos, deliberadamente sin relación simple entre ellos: si fueran
  // múltiplos, todas las voces subirían y bajarían a la vez y se oiría como un efecto.
  const PERIODOS = [23, 31, 41, 19, 37, 29];

  let montado = null;   // { ctx, genero, nodos: [] }

  function profundidad() {
    const d = Number(window.CONT_AUTO_DEPTH);
    return Number.isFinite(d) ? Math.max(0, Math.min(2, d)) : 1;
  }

  function familiaDe(genero) {
    // OJO CON LA RUTA (2026-08-15): esto leía `window.GENRE_FAMILY`, que NO EXISTE. La
    // taxonomía se publica como `window.GENRE_TAXONOMY.GENRE_FAMILY` (genre-taxonomy.js) y
    // la vía que usan los demás módulos es la función `window.getGenreFamily`. Al fallar la
    // consulta, TODOS los géneros caían al fail-safe 'world' —cutoff 0— y este módulo no
    // movía el filtro ni en techno. Segundo fallo de la misma clase en este archivo: el
    // comentario de arriba cuenta que las CLAVES ya estuvieron mal una vez; esta vez lo que
    // estaba mal era la TABLA. Medido: delta 0 Hz en electronic/urban antes del arreglo.
    if (typeof window.getGenreFamily === 'function') {
      const fam = window.getGenreFamily(genero);
      if (fam) return String(fam);
    }
    const tabla = window.GENRE_TAXONOMY && window.GENRE_TAXONOMY.GENRE_FAMILY;
    if (tabla && tabla[genero]) return tabla[genero];
    if (window.GENRE_TAXONOMY && typeof window.GENRE_TAXONOMY.familyOf === 'function') {
      const fam = window.GENRE_TAXONOMY.familyOf(genero);
      if (fam) return String(fam);
    }
    // Sin taxonomía cargada, lo prudente es NO mover casi nada (antes se asumía
    // 'electronic', que es justo el perfil que más ensucia un instrumento real).
    return 'world';
  }

  function desmontar() {
    if (!montado) return;
    const { ctx, nodos } = montado;
    montado = null;
    // SIN SALTO (02-10, auditoría de sonido): parar en seco las constantes y los LFO sumados a
    // los parámetros devolvía de golpe el corte de los canales (miles de Hz), el paneo y el
    // envío de reverb. En directo bajan a cero en ~0,3 s y luego se sueltan; offline, en el acto.
    const enDirecto = ctx && ctx.state === 'running' && !(typeof ctx.startRendering === 'function');
    const soltar = () => {
      for (const nodo of nodos) {
        try { if (nodo.stop) nodo.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "ya parado"); }
        try { nodo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
    };
    if (!enDirecto) { soltar(); return; }
    const ahora = ctx.currentTime;
    for (const nodo of nodos) {
      const param = nodo.offset || nodo.gain || null; // la constante o la profundidad del LFO
      try { if (param) { if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(ahora); else param.cancelScheduledValues(ahora); param.setTargetAtTime(0, ahora, 0.1); } } catch (e) { window.RedDeFallos?.avisar(e, 'fundir la automatización continua'); }
    }
    setTimeout(soltar, 700);
  }

  /** Un LFO senoidal lento conectado a un AudioParam: ondula, no sustituye. */
  function ondular(ctx, param, periodoSeg, amplitud, desfase, nodos, opciones) {
    if (!param || !(amplitud > 0)) return;
    // Si el valor base queda por debajo del suelo pedido menos la amplitud, se añade un
    // desplazamiento constante para que el mínimo del ciclo no baje del suelo (send a 0).
    const suelo = opciones && Number.isFinite(opciones.desplazamientoMinimo) ? opciones.desplazamientoMinimo : null;
    if (suelo !== null && (Number(param.value) - amplitud) < suelo && typeof ctx.createConstantSource === 'function') {
      try {
        const desplazamiento = ctx.createConstantSource();
        desplazamiento.offset.value = suelo + amplitud - Number(param.value);
        desplazamiento.connect(param);
        desplazamiento.start();
        nodos.push(desplazamiento);
      } catch (e) { window.RedDeFallos?.avisar(e, "sin ConstantSource: se ondula sin desplazamiento, como antes"); }
    }
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1 / Math.max(1, periodoSeg);
    const prof = ctx.createGain();
    prof.gain.value = amplitud;
    lfo.connect(prof);
    prof.connect(param);
    // El desfase evita que todos arranquen en el mismo punto del ciclo.
    try { lfo.start(ctx.currentTime + desfase); } catch (e) { try { lfo.start(); } catch (e2) { window.RedDeFallos?.avisar(e2, "noop"); } }
    nodos.push(lfo, prof);
  }

  /**
   * Tick por compás. Monta los LFO una vez por (contexto, género) y los deja corriendo:
   * no hay trabajo por compás más allá de comprobar si algo cambió.
   */
  function ensureContinuousAutomation() {
    const ctx = window.audioCtx;
    // El gesto del mando (Fase 3) no depende de la automatización automática: se asegura
    // antes de cualquier salida, para que sus envíos se apliquen aunque aquella esté apagada.
    if (ctx && window.MandoDesvio) window.MandoDesvio.asegurarDesvioEnvios(ctx);
    if (window.CONTINUOUS_AUTOMATION === false) { desmontar(); return; }
    const estado = window.state;
    if (!ctx || !estado || !estado.autoComposerEnabled) return;
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    // Recrear si cambió el género (otra profundidad) o el CONTEXTO: en la radio cada trozo
    // trae un OfflineAudioContext nuevo y los nodos del anterior no sirven — la trampa
    // recurrente de este motor (ver genre-signature-fx y vocal-chops).
    // Y recrear si APARECIERON pistas nuevas (2026-09-02): los canales melódicos nacen
    // perezosos en la primera nota de cada pista (getCanalMelodicoDePista), así que en el
    // primer compás solo existen las madrugadoras. Montar una vez y no volver a mirar
    // dejaba sin ondular a toda pista que entrara después (el lead del peak, por ejemplo)
    // durante el resto de la canción. La firma es la lista de canales disponibles.
    const firmaCanales = firmaDeCanalesDisponibles();
    if (montado && montado.ctx === ctx && montado.genero === genero
        && montado.firmaCanales === firmaCanales) return;
    desmontar();

    const familia = familiaDe(genero);
    const prof = PROFUNDIDAD_POR_FAMILIA[familia] || PROFUNDIDAD_POR_DEFECTO;
    const escala = profundidad();
    const enMovil = window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE === true);
    const canales = enMovil ? CANALES.slice(0, 3) : CANALES;
    const nodos = [];

    canales.forEach((nombre, indice) => {
      // Las seis pistas de esta lista NO están en `window.channels` —que solo tiene
      // kick/snare/hihat/bass/clap—, y por eso este módulo no montaba NADA desde que se
      // escribió. Desde 2026-08-15 las voces melódicas pasan por un canal por pista
      // (trigger-one-shot → getCanalMelodicoDePista) con send propio y sin panner, que es
      // donde por fin hay algo que ondular.
      const ch = (window.channels && window.channels[nombre])
        || ((typeof window.canalesMelodicosActivos === 'function')
          ? (window.canalesMelodicosActivos()[nombre] || null) : null);
      if (!ch) return;
      const periodo = PERIODOS[indice % PERIODOS.length];
      // Un instrumento real NO recibe barrido de filtro: su brillo lo da el arco o el
      // aliento, no un cutoff que sube y baja solo. Sí conserva el paseo de reverb, que es
      // de la SALA y no del instrumento, y suena a mezcla viva sin
      // convertir un violín en un sintetizador.
      const esAcustico = canalEsAcustico(genero, nombre);
      // Tres parámetros por canal, cada uno con su propio periodo y desfase: el canal no
      // "late", se mueve de forma irregular como una mezcla de verdad.
      // El cutoff de una pista MELÓDICA ya respira por voz (deltaCutoffContinuo, que se
      // suma al leer filterCutoff en cada nota). Ondular además el filtro de su canal
      // sería la misma respiración dos veces, y encima sobre un filtro abierto a 20 kHz,
      // donde ±900 Hz no se oye. Aquí solo se ondula el filtro de los canales del mixer
      // clásico, que es para los que se escribió esto.
      const elBarridoManda = window.SectionFilterSweep && window.SectionFilterSweep.esElDuenoDelFiltro(genero);   // un solo dueño del filtro que viaja
      if (!esAcustico && !elBarridoManda && !ch.__esMelodico && ch.filter && ch.filter.frequency) {
        ondular(ctx, ch.filter.frequency, periodo, prof.cutoff * escala * (Number.isFinite(Number(window.OLA_DE_FILTRO_MUL)) ? Math.max(0, Number(window.OLA_DE_FILTRO_MUL)) : 1), indice * 0.7, nodos);
      }
      if (ch.postReverbSend && ch.postReverbSend.gain) {
        // El send por pista nace a CERO (trigger-one-shot: "esto es solo para ondular por
        // pista"). Un LFO ±A sumado a 0 pasa medio ciclo en NEGATIVO: un GainNode no
        // clampa, invierte la polaridad → reverb al doble de frecuencia y en contrafase la
        // mitad del tiempo. Con desplazamiento, oscila entre 0 y 2A: ondula de verdad.
        ondular(ctx, ch.postReverbSend.gain, periodo * 0.81, prof.reverb * escala, indice * 0.4, nodos,
          { desplazamientoMinimo: 0 });
      }
    });

    // Se registra el montaje aunque no haya nodos: así la firma vacía no fuerza un
    // remontaje inútil cada compás, y en cuanto aparezca un canal la firma cambia.
    montado = { ctx, genero, nodos, firmaCanales };
  }

  function firmaDeCanalesDisponibles() {
    const nombres = [];
    for (const nombre of CANALES) {
      const existe = (window.channels && window.channels[nombre])
        || ((typeof window.canalesMelodicosActivos === 'function')
          ? (window.canalesMelodicosActivos()[nombre] || null) : null);
      if (existe) nombres.push(nombre);
    }
    return nombres.join('|');
  }

  /**
   * RESPIRACIÓN DEL CUTOFF POR VOZ — la mitad de este módulo que sí puede funcionar.
   * ==========================================================================
   * Diagnóstico 2026-08-15 (oído: "todas las canciones suenan con el mismo filtro, el
   * SONIDO es muy estable"). Medido con `__continuousAutomationActiva()`: CERO LFO
   * montados en los diez géneros probados. Es decir, este módulo entero llevaba inerte
   * desde que se escribió, y por el patrón de siempre en este repo — busca sus canales en
   * `window.channels`, que solo contiene CINCO: kick, snare, hihat, bass y clap. Las seis
   * pistas que quiere mover (pad, strings, chords, instrument, lead, synth_stab) no están
   * ahí: viven en `state.channels`, y allí son DATOS ({volume, pan, filterCutoff}), no
   * nodos con AudioParam. El `if (!ch) return` se cumplía siempre.
   *
   * No se puede ondular un AudioParam que no existe, porque las pistas melódicas no tienen
   * canal persistente: su audio se construye por voz, nota a nota. Pero sí hay un punto
   * donde su cutoff llega al sonido — al disparar cada nota, en schedule-note y
   * track-step-trigger, que leen `state.channels[pista].filterCutoff`. Así que la
   * respiración se aplica AHÍ, como un delta en Hz sobre el valor que lea quien dispare.
   *
   * Y se devuelve un DELTA en vez de escribir el campo a propósito: `filterCutoff` tiene
   * CINCO escritores (evolución de sonido, siembra de mezcla, el knob del usuario, el modo
   * sueño y la restauración de género). Escribirlo sería pelearme con todos ellos y perder
   * —o peor, ganar—. Sumando en la lectura, cada uno sigue mandando sobre su valor base y
   * esto solo lo hace ondular alrededor: exactamente lo que perseguía el diseño original
   * con los LFO ("Web Audio SUMA las señales conectadas al valor base").
   *
   * Las profundidades son las de la tabla de arriba, con su criterio intacto: band y world
   * llevan cutoff 0 —validado de oído el 07-27— porque un barrido sobre una guitarra o un
   * violín no suena a mezcla viva sino a wah mal puesto. Aquí solo respiran electrónicos y
   * urbanos, que es donde el filtro que se mueve ES el idioma.
   *
   * Knobs: los mismos, CONTINUOUS_AUTOMATION = false y CONT_AUTO_DEPTH (0..2).
   */
  function deltaCutoffContinuo(nombreCanal, ahoraSegundos) {
    // El desvío del mando (Fase 3) se calcula aparte de todo lo de abajo y sobrevive a
    // sus tres salidas: no es automatización, es una mano. Ver src/mando/mando-desvio.js.
    const desvioMando = window.MandoDesvio ? window.MandoDesvio.desvioDeMando(nombreCanal) : 0;
    if (window.CONTINUOUS_AUTOMATION === false) return desvioMando;
    const estado = window.state;
    if (!estado || !estado.autoComposerEnabled) return desvioMando;
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    if (window.SectionFilterSweep && window.SectionFilterSweep.esElDuenoDelFiltro(genero)) return desvioMando;   // el barrido de la forma manda
    const prof = PROFUNDIDAD_POR_FAMILIA[familiaDe(genero)] || PROFUNDIDAD_POR_DEFECTO;
    const olaMul = Number.isFinite(Number(window.OLA_DE_FILTRO_MUL)) ? Math.max(0, Number(window.OLA_DE_FILTRO_MUL)) : 1;
    const amplitud = prof.cutoff * profundidad() * olaMul;
    if (!(amplitud > 0)) return desvioMando;
    // Un instrumento real no barre su propio filtro, aunque el género sea electrónico:
    // asiandub es "electronic" por su ritmo y sus voces son oud/ney/violín.
    if (canalEsAcustico(genero, nombreCanal)) return desvioMando;
    // Cada pista con su periodo y su desfase, sin relación simple entre ellos: si todas
    // respiraran a la vez se oiría como un efecto en vez de como una mezcla viva. Las
    // pistas fuera de CANALES entran por hash de su nombre, para que también se muevan.
    let indice = CANALES.indexOf(nombreCanal);
    if (indice < 0) {
      let hash = 0;
      for (let i = 0; i < nombreCanal.length; i += 1) hash = (hash * 31 + nombreCanal.charCodeAt(i)) % 997;
      indice = hash % PERIODOS.length;
    }
    const periodo = PERIODOS[indice % PERIODOS.length];
    const desfase = indice * 0.7;
    return Math.sin((2 * Math.PI * (ahoraSegundos / Math.max(1, periodo) + desfase))) * amplitud + desvioMando;
  }

  /**
   * FIRMA DE FILTRO — el gancho TÍMBRICO por canción (2026-08-25).
   * ==========================================================================
   * Techno/minimal y compañía ya tienen tema rítmico (song-theme, gancho por ataques),
   * pero el gancho de club vive tanto en el DÓNDE cae el stab como en CÓMO se abre y
   * cierra su filtro: el wah-pattern reconocible del loop. Las cuatro escalas de
   * movimiento de filtro existentes (nota/frase/build/sección) son CONTINUAS Y ANÓNIMAS
   * —ondas, sweeps— sin identidad ni recurrencia: ninguna es un gancho.
   *
   * Esto sí: UN gesto rítmico de cutoff de un compás, sorteado POR CANCIÓN (semilla =
   * receta activa, la misma identidad que empuja melodía/timbre/fraseo) de un vocabulario
   * corto, que reaparece SIEMPRE en el mismo sitio estructural — el último compás de cada
   * frase de 8 en el groove, cada 4 en el peak, nunca en intro/break. La recurrencia en
   * el mismo lugar ES la memorabilidad: el oyente aprende a esperarlo.
   *
   * Mismo contrato que la respiración: DELTA sumado en la lectura (los cinco escritores
   * de filterCutoff conservan el mando), solo familias electronic/urban, nunca sobre un
   * canal acústico, y solo pistas de color (stab/chords/arp/instrument/lead) — el bajo
   * fuera (su filtro es el cuerpo del low-end, no un juguete) y la percusión ni pasa por
   * aquí. Determinista por (canción, paso): las dos rutas de disparo leen LO MISMO.
   * Knobs: window.FILTER_HOOK = false · window.FILTER_HOOK_DEPTH (0..1, def 0.85).
   */
  const FIRMAS_DE_FILTRO = {
    // factor de apertura por paso (1 = el cutoff del canal tal cual; <1 cierra)
    bomba:  [1, 0.85, 0.7, 0.55, 0.42, 0.32, 0.24, 0.18, 0.14, 0.12, 0.16, 0.26, 0.4, 0.58, 0.78, 1],
    gorjeo: [1, 0.15, 1, 0.15, 0.9, 0.15, 1, 0.15, 0.85, 0.15, 1, 0.15, 0.9, 0.15, 0.5, 0.25],
    ola:    [0.18, 0.2, 0.24, 0.3, 0.36, 0.44, 0.52, 0.62, 0.72, 0.82, 0.92, 1, 0.7, 0.45, 0.3, 0.22],
    habla:  [0.9, 0.2, 0.55, 0.2, 1, 0.25, 0.2, 0.65, 0.9, 0.2, 0.5, 0.2, 1, 0.3, 0.6, 0.35],
    picado: [1, 0.3, 1, 1, 0.3, 1, 0.3, 1, 1, 0.3, 1, 0.3, 1, 1, 0.3, 0.2],
  };
  // UNA PORTADORA, NO UN APAGÓN (2026-08-26, oído: "instrumentos casi silenciados/
  // tapados en muchos géneros"). La v1 aplicaba la firma a TODAS las pistas de color a
  // la vez — y como todas leen la misma tabla, en el compás-firma la capa armónica y
  // melódica entera se ahogaba junta un compás: eso no es un gancho, es un hueco. El
  // gesto solo funciona sobre UN elemento (el wah-pattern del stab, no de la mezcla).
  // El LEAD queda FUERA para siempre: el solista no desaparece. Y el suelo sube: por
  // debajo de ~0.3 de apertura ya no se oye "gesto", se oye "se ha ido".
  const PORTADORAS_POR_PREFERENCIA = ['synth_stab', 'stab', 'arp', 'reese', 'chords', 'keys', 'instrument'];
  const SUELO_DE_APERTURA = 0.3;
  const firmaCache = { clave: '', nombre: '', tabla: null, portadora: '' };

  function firmaDeLaCancion(genero) {
    let receta = null;
    try {
      receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    } catch (e) { receta = null; }
    const etiqueta = receta ? (String(receta.name || '') + ' ' + String(receta.subgenre || '')).toLowerCase() : '';
    const clave = genero + '|' + etiqueta;
    if (firmaCache.clave === clave && firmaCache.tabla) return firmaCache;
    // La cara sesga el gesto (misma personalidad que melodía/timbre/fraseo); dentro del
    // sesgo, el hash de la etiqueta elige — determinista: la canción SIEMPRE hace el suyo.
    let candidatas = ['bomba', 'ola', 'habla', 'picado', 'gorjeo'];
    if (/peak|martillo|rave|schranz|neuro|fullon|uptempo|push|warehouse|bounce|jump|arcade|roller|rodante|driving/.test(etiqueta)) {
      candidatas = ['gorjeo', 'bomba', 'picado'];
    } else if (/hipnot|minimal|micro|click|deep|dub|halftime|liquid|lounge|noir|night|dream|ambient|abismo|nocturno/.test(etiqueta)) {
      candidatas = ['ola', 'habla', 'bomba'];
    }
    let hash = 0;
    for (let i = 0; i < clave.length; i += 1) hash = (hash * 31 + clave.charCodeAt(i)) % 9973;
    firmaCache.clave = clave;
    firmaCache.nombre = candidatas[hash % candidatas.length];
    firmaCache.tabla = FIRMAS_DE_FILTRO[firmaCache.nombre];
    // La portadora: la primera pista preferente que exista en la mezcla de esta canción
    // (state.channels es la tabla de pistas melódicas). Una sola voz lleva el gesto.
    const canales = (window.state && window.state.channels) || {};
    firmaCache.portadora = PORTADORAS_POR_PREFERENCIA.find((p) => canales[p]) || 'chords';
    return firmaCache;
  }

  function deltaCutoffFirma(nombreCanal, cutoffBase) {
    if (window.FILTER_HOOK === false) return 0;
    const estado = window.state;
    if (!estado || !estado.autoComposerEnabled) return 0;
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const familia = familiaDe(genero);
    // EL WAH DEL GUITARRISTA (2026-08-28, lector del campo `wah` publicado): en los
    // géneros de banda la firma estaba vetada (familia band → 0) — pero si el
    // guitarrista de la canción trae wah, el gesto ES suyo: montado en la guitarra,
    // 'ritmico' («interruptor»: cada 4 compases, también en groove) o 'lento' («fuzz-wah»:
    // cada 8, el wah que habla). El resto de la mezcla de banda sigue sin firma.
    const modeloWah = window.GuitarristaDeLaCancion ? window.GuitarristaDeLaCancion.modelo() : null;
    const canalLower = String(nombreCanal || '').toLowerCase();
    const esWahDeGuitarrista = modeloWah && modeloWah.wah && /guitar/.test(canalLower);
    if (familia !== 'electronic' && familia !== 'urban' && !esWahDeGuitarrista) return 0;
    if (!esWahDeGuitarrista && canalEsAcustico(genero, nombreCanal)) return 0;
    // ¿Toca compás-firma? Groove: último compás de cada frase de 8; peak: cada 4.
    // Intro/break/outro: nunca — ahí el silencio del gesto también es identidad.
    const seccion = String(estado.arrangementSectionName || '').toLowerCase();
    if (/intro|break|down|outro/.test(seccion)) return 0;
    const absoluteStep = Number(estado.playbackStepCounter) || 0;
    const compas = Math.floor(absoluteStep / 16);
    const enPeak = /peak|drop|chorus|climax/.test(seccion);
    const cadencia = esWahDeGuitarrista
      ? (modeloWah.wah === 'ritmico' ? 4 : 8)
      : (enPeak ? 4 : 8);
    if (compas % cadencia !== cadencia - 1) return 0;
    const firma = firmaDeLaCancion(genero);
    // Solo la PORTADORA lleva el gesto — y si el wah es del guitarrista, la portadora
    // es la guitarra que lo toca (este canal ya pasó el gate /guitar/).
    if (!esWahDeGuitarrista && String(nombreCanal || '').toLowerCase() !== firma.portadora) return 0;
    const factor = Math.max(SUELO_DE_APERTURA, firma.tabla[((absoluteStep % 16) + 16) % 16]);
    const profundidadRaw = Number(window.FILTER_HOOK_DEPTH);
    const profundidadFirma = Number.isFinite(profundidadRaw)
      ? Math.max(0, Math.min(1, profundidadRaw)) : 0.85;
    // Delta hacia abajo desde el cutoff del canal (abrir por encima de la base no se oye
    // con bases de 8-18 kHz). El clamp de suelo (120 Hz) lo ponen los lectores.
    return cutoffBase * (factor - 1) * profundidadFirma;
  }

  function stopContinuousAutomation() { desmontar(); if (window.MandoDesvio) window.MandoDesvio.desmontarDesvioEnvios(); }

  window.deltaCutoffContinuo = deltaCutoffContinuo;
  window.deltaCutoffFirma = deltaCutoffFirma;
  window.__firmaDeFiltroInfo = () => ({ ...firmaCache });
  window.ensureContinuousAutomation = ensureContinuousAutomation;
  window.stopContinuousAutomation = stopContinuousAutomation;
  window.__continuousAutomationActiva = () => (montado ? montado.nodos.length / 2 : 0);
})();
