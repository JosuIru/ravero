/**
 * DIRECCIÓN SERIA — una sola puerta global contra el sonido "de feria".
 * ============================================================================
 * Dirección del usuario desde el 2026-08-15, repetida cuatro veces con palabras distintas
 * ("organillo de fiestas", "niño de segundo curso de organillo", "arpa electrónica cutre",
 * "autos de choque o ferias") y otra vez el 2026-09-08: "que siga sonando a música de feria".
 * Lo que señala es siempre lo mismo y vive en la síntesis, no en las notas:
 *   1. TIMBRE: brillo alto + resonancia marcada + unísono ancho (supersaw eufórico,
 *      campana FM, saw con wah). Medido en julio: centroide espectral 7 000-9 800 Hz en
 *      techno/house/trance/hardtechno frente a 1 800 en clásica y flamenco. Un máster
 *      comercial de club vive en 1 500-3 000 Hz.
 *   2. REGISTRO: agudo. "Grave = serio, agudo = juguete." Un lead pegado a su techo
 *      suena barato.
 *   3. FIGURA: una línea que se pasea donde debería quedarse quieta (eso lo tratan los
 *      generadores; aquí no).
 *
 * Por qué UNA puerta y no 65 paletas: las paletas ya se curaron género a género (bell y
 * fm fuera de la electrónica de baile, reese fuera de los leads, techno sin supersaw…) y
 * la queja sigue. Lo que quedaba sin techo eran los PARÁMETROS de los presets que sí se
 * quedaron —lead 3 600 Hz, supersaw detune 24 con 7 voces, bell 4 400 Hz, pluck q 3,2— y
 * el carácter por género los empuja aún más arriba (trance: filtro ×1,2, unísono ×1,3).
 * Esta capa se aplica DESPUÉS del carácter por género y acota: no inventa timbre, pone
 * techo a los tres ingredientes de feria y pliega el registro que se pasa.
 *
 * Qué NO toca (su resonancia o su brillo ES el idioma, no un defecto): acid/303, mizmar,
 * zurna, industrial-stab, hoover, distorted, dark-chord, y todo lo que sea bajo (sub,
 * reese, infernalbass, bass-mid, cama, industrial-drone) o pista de bajo/percusión. Tampoco
 * toca los bancos muestreados: eso es otra ruta (trigger-one-shot solo llega aquí en la
 * ruta de síntesis).
 *
 * Knobs: window.DIRECCION_SERIA = false   (apaga todo: A/B de una sola comparación)
 *        window.DIRECCION_SERIA_TOPES = { filtro, resonancia, detune, envAmt, techoMidi }
 * Diagnóstico: window.DireccionSeria.stats() → cuántas voces se acotaron y por qué campo.
 */
(function () {
  'use strict';

  // Techos. Los valores salen de los presets que el usuario NO ha llamado feria (rhodes,
  // dark-chord, pad de deephouse, lead de Berlín con filtro ×0,72 ≈ 2 600 Hz) y de la
  // referencia de máster comercial (centroide 1,5-3 kHz).
  const TOPES_DEFECTO = {
    filtro: 2600,       // Hz — techo del lowpass de la voz. lead 3600 y bell 4400 bajan aquí
    resonancia: 2.4,    // Q — por encima el filtro "silba" (pluck 3,2, banjo synth 2,0 queda)
    detune: 12,         // cents — supersaw 24 y bell 19 quedan a la mitad: ancho sin coro de feria
    envAmt: 2.0,        // cuánto ABRE la envolvente de filtro sobre el corte (pluck 3,6 → 2)
    techoMidi: 84,      // C6 — por encima se pliega una octava. La campana tiene su propio techo
    techoCampana: 89,   // F6 — bell/glass/kalimba viven altos por naturaleza; solo se pliega lo estridente
  };

  // TOPES PROPIOS POR PRESET (2026-09-09, oído: "suenan un poco sosos… intro, groove y build").
  // El techo de `detune` es 12 cents y el supersaw declara 24: la puerta le quitaba LA MITAD de
  // su ancho de unísono. Y el unísono no es brillo — es lo que HACE un supersaw: el batido entre
  // saws desafinadas. Con la mitad queda una sierra ancha en el paneo y plana en el timbre, que
  // es exactamente "soso". La queja original del usuario ("organillo", "feria") iba del BRILLO y
  // la RESONANCIA, no del ancho, así que aquí solo se suelta el detune y sus topes de filtro y
  // Q siguen intactos. 20 y no 24: sigue por debajo de lo declarado, que es el espíritu de la
  // puerta. Los presets de este mapa NO quedan exentos del resto de topes.
  // Y SU PROPIO TECHO DE FILTRO (2026-09-15, oído: "las sierras suenan como antiguas, de los
  // 90"). Al modernizar el preset se le abrió el filtro de 3400 a 5200 y NO SONÓ: esta puerta
  // lo recortaba a 2600 en los dos casos, así que lo único que llegó al audio fue lo que se
  // QUITÓ (resonancia 1,0 → 0,6 y envolvente 1,8 → 0,8, las dos por debajo de sus topes). El
  // resultado, medido: centroide −100 a −230 Hz en los cuatro géneros probados — más oscuro,
  // que es lo contrario de lo que se buscaba.
  // 3600 y no más: es el mismo valor que ya declara el lead, y la queja que creó esta puerta
  // ("organillo", "feria") iba de brillo Y RESONANCIA JUNTOS. Con q 0,6 el filtro no silba —
  // a 3600 con esa Q se recupera aire, no nariz. El techo general de 2600 no se toca.
  // `fm-golpe-oscuro`: su metal vive en el ataque FM; recortado a 2600 perdería justo lo que lo
  // hace percusión tonal y no un seno. 4200 = lo que declara el preset.
  // LA PUERTA SE HABÍA QUEDADO DESFASADA (2026-09-24, usuario: "arregla el filtro, posiblemente esté
  // desfasado"). Se justificó con el centroide de JULIO —7 000-9 800 Hz en techno/house/trance— y ese
  // mundo ya no existe: en los renders de septiembre el centroide mediano es house 1 339 (su música
  // sola, 1 056), synthwave 1 929, acid 2 153, edm 3 353, trance 3 852, goa 4 674 (techno 6 838, por
  // los charles): DENTRO o POR DEBAJO del 1 500-3 000 que esta misma cabecera da como objetivo. Medido
  // con los módulos reales (preset → carácter → puerta), recortaba 85 de 154 combinaciones género×preset,
  // casi siempre un 2-5 % de filtro (inaudible) y en dos sitios lo que no debía:
  //   · los PADS a 12 de unísono (pad 16,3 → 12, darkpad 14,2 → 12). "El unísono no es brillo" ya se
  //     escribió el 09-09 y solo se liberó el supersaw: el pad estrecho es "soso", no "serio".
  //   · el ELECTRO-ARP (abajo, exento): ver PRESETS_CON_IDIOMA_PROPIO.
  // La campana (4 700 → 2 600) y el resto de techos se quedan: la feria era eso.
  const TOPES_POR_PRESET = {
    supersaw: { detune: 20, filtro: 3600 },
    'fm-golpe-oscuro': { filtro: 4200 },
    'fm-tubo': { filtro: 4200 },   // mismo motivo: sus parciales inarmónicos viven por encima de 2600
    pad: { detune: 20 },
    darkpad: { detune: 20 },
    'wt-pad-vocal': { detune: 20 },
    'voz-ooh': { detune: 20 },
  };
  // Presets con carácter propio: su resonancia o su brillo es el idioma. Aquí no se toca.
  // +electro-arp (2026-09-24): su filtro vive a 500-1 150 Hz, y la resonancia AHÍ es mordida, no el
  // silbido agudo de la feria (brillo Y resonancia juntos, que es lo que esta puerta vigila). La puerta
  // le bajaba la Q de 9,5 a 2,4 y la envolvente de 6,9 a 2,0: el usuario sobre gabber, "me falta
  // nitidez en el electro arp". Mismo caso que la 303, que ya estaba aquí.
  const PRESETS_CON_IDIOMA_PROPIO = /^(acid|electro-arp|mizmar|zurna|industrial-stab|hoover|distorted|dark-chord|orbita-[a-z]+)$/;
  // Presets de bajo: viven graves y ya tienen su propio gobierno.
  const PRESETS_DE_BAJO = /^(sub|reese|infernalbass|bass-mid|cama|industrial-drone)$/;
  // Misma lista que la exención del motor de emoción en trigger-one-shot (guardián de gemelas).
  const PISTAS_EXENTAS = /(bass|sub|808|kick|snare|hat|drum|perc|clap)/;
  const PRESETS_CAMPANA = /^(bell|fm|glass|kalimba|hang|orbita-glass)$/;

  // TECHO DE FILTRO POR GÉNERO (2026-10-13, usuario oyendo house y deephouse: «suenan mucho más
  // rústicos que lo que se escucha por ahí… crudo, apagado»). Medido: presencia 2-6 kHz −23/−24 dB y
  // aire −28 frente a −14/−21 y −15/−24 de un máster comercial; centroide 1,7 kHz. Espía de esta
  // puerta en house: el stab wt-pluck nace a 8 600 Hz y salía a 2 860; en deephouse el pad vocal,
  // 4 400 → 2 860. La feria era brillo Y resonancia juntos: aquí solo se sube el techo del FILTRO y
  // la Q sigue en 2,4, así que se recupera aire sin nariz. Knob: DIRECCION_SERIA_CLUB_ABIERTO = false.
  // GOA, LA PSICODELIA ES RESONANCIA QUE SE MUEVE (2026-10-14, usuario: goa «suena cutre y no parece goa…
  // falta psicodelia»). Las secuencias de goa (arp wt-pluck, instrument pluck) salían con el filtro a 2600, la Q
  // de 3,2 a 2,4 y la envolvente de 3,6 a 2: justo el mordisco que se retuerce. En goa se devuelve lo que el
  // preset declara (topes por encima de él). Knob propio: window.GOA_SIN_TECHO_DE_FILTRO = false.
  // TECHNO, TRANCE Y EDM (2026-10-14, usuario: «¿qué les pasa a nuestros electrónicos?… tan rústicos,
  // rudimentarios, sosos»). La misma tapa de 2 600 Hz que apagaba house, y el arreglo de house (oído ✓) se había
  // quedado en su lista. Techno más abajo que el resto: su lead es el de Berlín y ahí la feria acecha antes;
  // edm el más alto: su idioma es el brillo. La Q sigue en 2,4. Knob propio: window.CLUB_ABIERTO_RESTO = false.
  // `sinCampana`: la campana NO se abre. Espía en trance: el stab fm-bell nace a 10 kHz y con el techo del género
  // salía a 4,3 kHz — la campana brillante ES la feria. Las secuencias (wt-pluck, 6,9 kHz → 4,3) sí se abren.
  // Más ancho que PRESETS_CAMPANA (que es exacto): aquí entran también fm-bell, wt-bell, orbita-glass…
  const TIMBRE_DE_CAMPANA = /(bell|glass|kalimba|hang|celesta)/;
  const TOPES_POR_GENERO = {
    house: { filtro: 5200 },
    deephouse: { filtro: 4800 },
    techno: { filtro: 4400, knob: 'CLUB_ABIERTO_RESTO', sinCampana: true },
    trance: { filtro: 5200, knob: 'CLUB_ABIERTO_RESTO', sinCampana: true },
    edm: { filtro: 5600, knob: 'CLUB_ABIERTO_RESTO', sinCampana: true },
    // EL RESTO DE LA ELECTRÓNICA (2026-10-15, tras oír techno/trance/edm: filtro abierto ✓ «de momento suena bien»).
    // Misma tapa de 2 600 Hz. Psytrance como goa en el filtro (sus secuencias muerden arriba; la Q no se toca: la 303
    // ya es exenta); acid algo más bajo (manda la 303, exenta, y el resto acompaña); synthwave el más prudente (sus
    // pads y arpegios de los 80 están a un paso de la feria). Knob propio: window.CLUB_ABIERTO_ELECTRONICA = false.
    psytrance: { filtro: 6000, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    drumandbass: { filtro: 5200, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    jungle: { filtro: 5200, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    dubstep: { filtro: 5200, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    breakbeat: { filtro: 5000, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    acid: { filtro: 4800, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    synthwave: { filtro: 4400, knob: 'CLUB_ABIERTO_ELECTRONICA', sinCampana: true },
    goa: { filtro: 7000, resonancia: 5, envAmt: 4, knob: 'GOA_SIN_TECHO_DE_FILTRO' },
  };
  function topesDelGenero() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const fila = TOPES_POR_GENERO[genero] || null;
    if (!fila) return null;
    if (fila.knob ? window[fila.knob] === false : window.DIRECCION_SERIA_CLUB_ABIERTO === false) return null;
    return fila;
  }

  const contadores = { voces: 0, acotadas: 0, filtro: 0, resonancia: 0, detune: 0, envAmt: 0, registro: 0, exentas: 0 };

  function topes() {
    const propios = window.DIRECCION_SERIA_TOPES;
    return propios && typeof propios === 'object' ? Object.assign({}, TOPES_DEFECTO, propios) : TOPES_DEFECTO;
  }

  function activa() {
    return window.DIRECCION_SERIA !== false;
  }

  function exenta(preset, pista) {
    return PRESETS_CON_IDIOMA_PROPIO.test(preset) || PRESETS_DE_BAJO.test(preset) || PISTAS_EXENTAS.test(pista);
  }

  /**
   * Acota el cfg de síntesis (el que devuelve getInstrumentConfig ya empujado por el
   * carácter de género). Devuelve el mismo objeto si no hay nada que acotar.
   */
  function aplicar(cfg, contexto) {
    if (!activa() || !cfg) return cfg;
    const preset = String((contexto && contexto.preset) || '').toLowerCase();
    const pista = String((contexto && contexto.track) || '').toLowerCase();
    contadores.voces++;
    if (exenta(preset, pista)) { contadores.exentas++; return cfg; }
    const propioDelPreset = TOPES_POR_PRESET[preset];
    // Copia siempre: la firma de abajo lo multiplica, y sin copia acumularía sobre TOPES_DEFECTO nota a nota.
    const delGeneroSinFiltrar = topesDelGenero();
    const delGenero = delGeneroSinFiltrar && delGeneroSinFiltrar.sinCampana && TIMBRE_DE_CAMPANA.test(preset) ? null : delGeneroSinFiltrar;
    const limite = Object.assign({}, topes(), propioDelPreset || {});
    // El techo del género solo SUBE el filtro: un preset con techo propio más alto lo conserva.
    if (delGenero && delGenero.filtro > limite.filtro) limite.filtro = delGenero.filtro;
    if (delGenero && delGenero.resonancia > limite.resonancia) limite.resonancia = delGenero.resonancia;
    if (delGenero && delGenero.envAmt > limite.envAmt) limite.envAmt = delGenero.envAmt;
    // LA FIRMA DE SONIDO DE LA CANCIÓN MUEVE EL TECHO (2026-09-24, genre-synth-character.js). La firma
    // empuja filtro, unísono y resonancia ANTES de esta puerta, que luego los recortaba al mismo techo
    // en todas las canciones: el supersaw de trance sale del carácter a ~6200 Hz y "cerrada" (×0,82)
    // seguía acabando en 3600. Aquí el techo se mueve en la misma proporción que la firma: la canción
    // cerrada baja su techo, la abierta lo sube un 10 %. Sigue siendo un techo.
    const firmaDeLaCancion = (typeof window.applyGenreSynthCharacter?.firmaDeSonido === 'function')
      ? window.applyGenreSynthCharacter.firmaDeSonido(String(window.state?.autoComposerGenre || '').toLowerCase(),
        window.state?.autoComposerSongCounter)
      : null;
    if (firmaDeLaCancion) {
      const empuje = firmaDeLaCancion.empuje;
      if (empuje.filtro) limite.filtro *= empuje.filtro;
      if (empuje.union) limite.detune *= empuje.union;
      if (empuje.resonancia) limite.resonancia *= empuje.resonancia;
      if (empuje.envAmt) limite.envAmt *= empuje.envAmt;
    }
    let salida = cfg;
    let tocado = false;
    const clonar = () => { if (!tocado) { salida = Object.assign({}, cfg); tocado = true; } };

    if (Number(cfg.filter) > limite.filtro) { clonar(); salida.filter = limite.filtro; contadores.filtro++; }
    if (Number(cfg.q) > limite.resonancia) { clonar(); salida.q = limite.resonancia; contadores.resonancia++; }
    if (Number(cfg.detune) > limite.detune) { clonar(); salida.detune = limite.detune; contadores.detune++; }
    if (cfg.filterEnv && Number(cfg.filterEnv.amt) > limite.envAmt) {
      clonar();
      salida.filterEnv = Object.assign({}, cfg.filterEnv, { amt: limite.envAmt });
      contadores.envAmt++;
    }
    if (tocado) contadores.acotadas++;
    return salida;
  }

  /**
   * Pliega el registro agudo una octava por vez hasta quedar bajo el techo. Solo voces
   * de síntesis melódicas; las campanas tienen techo propio.
   */
  function plegarRegistro(midi, contexto) {
    if (!activa()) return midi;
    const valor = Number(midi);
    if (!Number.isFinite(valor)) return midi;
    const preset = String((contexto && contexto.preset) || '').toLowerCase();
    const pista = String((contexto && contexto.track) || '').toLowerCase();
    if (exenta(preset, pista)) return midi;
    const limite = topes();
    const techo = PRESETS_CAMPANA.test(preset) ? limite.techoCampana : limite.techoMidi;
    let plegado = valor;
    while (plegado > techo) plegado -= 12;
    if (plegado !== valor) contadores.registro++;
    return plegado;
  }

  function stats() {
    return Object.assign({ activa: activa(), topes: topes() }, contadores);
  }

  // EL TECHO, PARA QUIEN ESCRIBE (2026-10-14). plegarRegistro baja una octava cada NOTA de sinte que pasa del techo al
  // sonar; el pliegue del atril (refresh-managed-clip-midi) no lo sabía y dejaba el lead de house en 85-97 en el clímax
  // (ventana del drop +4 y holgura de +5 sin banco): medido en 11 canciones, 1-30 % de las notas del lead por encima de
  // 84, todas en la fase peak. Al sonar, esas notas sueltas saltaban una octava abajo a mitad de frase. Con el techo a
  // la vista, el pliegue mueve la FRASE entera. Infinity si la puerta está apagada.
  // Knob: window.ATRIL_BAJO_EL_TECHO_DEL_SINTE = false.
  function techoDelSinte() {
    if (!activa() || window.ATRIL_BAJO_EL_TECHO_DEL_SINTE === false) return Infinity;
    return Number(topes().techoMidi) || Infinity;
  }

  // EL TECHO DE ESTA VOZ, CON LAS MISMAS EXENCIONES QUE plegarRegistro (2026-10-15). Para quien quiera colocar una
  // FRASE entera bajo el techo antes de sonar (frase-bajo-el-techo.js): Infinity si al sonar esta voz no se pliega.
  function techoDeLaVoz(preset, pista) {
    if (!activa()) return Infinity;
    const presetNormalizado = String(preset || '').toLowerCase();
    if (exenta(presetNormalizado, String(pista || '').toLowerCase())) return Infinity;
    const limite = topes();
    return PRESETS_CAMPANA.test(presetNormalizado) ? limite.techoCampana : limite.techoMidi;
  }

  window.DireccionSeria = { aplicar, plegarRegistro, stats, TOPES_DEFECTO, techoDelSinte, techoDeLaVoz };
})();
