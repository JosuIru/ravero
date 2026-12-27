/**
 * ARCO DEL VIOLÍN — lo que el sampler hace con el violín solista para que suene a arco y no a puntero de gaita
 * (2026-10-11). Sacado de trigger-one-shot.js para no engordar el monolito; allí quedan tres llamadas.
 * ============================================================================
 * El usuario, oyendo reel y bluegrass: «no suenan a fiddle… parece más una gaita que violines, muy aguda y sin
 * cuerpo». Medido contra «30 Different Fiddle Styles» (grabado en directo del monitor de audio: old-time, Cape
 * Breton y un tramo mixto).
 *
 * EL ARCO QUE RESPIRA (presionDelArco). Dentro de cada nota el brillo del violín real se mueve un 6-8 %, porque la
 * presión y la velocidad del arco no se quedan quietas; el nuestro un 3 %, lo mismo que la muestra en bucle — un
 * tono inmóvil, que es lo que hace un puntero de gaita. Mover el paso bajo de la nota no servía (vive en ~7 kHz,
 * lejos de la energía del violín: 3,4 → 4,2 % con una octava de recorrido). La presión del arco INCLINA el espectro
 * entero: un estante a 1,8 kHz entre la muestra y el filtro, cuya ganancia deriva al azar cada 60-120 ms
 * (±ARCO_RESPIRA_DB, def 5) con transiciones suaves. Reel: apagado 3,4 %, ±4 dB 5,1 %, ±7 dB 7,3 %; el real, 6-8 %.
 * Con las notas cortas dentro (desde 80 ms) ±6 dB daba 9 %: por eso 5.
 * Solo el violín SOLISTA y notas de más de 80 ms. Knob: window.ARCO_QUE_RESPIRA = false.
 *
 * VOZ DE FIDDLE (vozDeFiddleActiva / conectarVozDeFiddle), APAGADA POR DEFECTO. En 1,6-2,5 kHz el violín quedaba
 * 6-10 dB por debajo del vídeo y las muestras en bruto solo 2-4: el resto lo quitaba el paso bajo de la cuerda. Abre
 * el corte a 9 kHz, quita caja de concierto (−3 dB a 350 Hz) y añade mordisco (+5 dB a 2,2 kHz). Acerca el espectro
 * al vídeo —que lleva guitarra debajo— pero va CONTRA el oído del usuario («aguda, sin cuerpo»): queda para probar.
 * Knobs: FIDDLE_VOZ = true · FIDDLE_MORDISCO_DB (def 5) · FIDDLE_CAJA_DB (def −3) · FIDDLE_CORTE (def 9000).
 *
 * LA COLINA DEL PUENTE (colinaDelPuenteActiva / conectarColinaDelPuente), ENCENDIDA (2026-10-15, el usuario: «¿es
 * posible que los violines suenen un poco nasales… les falta como resonancia?»). Medido (reel, violín solo) contra
 * tres grabaciones reales: la zona nasal (1-1,6 kHz) está a su nivel, pero la colina del puente (2-3,5 kHz) queda
 * 2-3,5 dB por debajo (nasal − puente: nuestro +2,4 dB; real +0,1 / −0,5 / +1,7) — sin el brillo del puente, lo que
 * queda delante es la nariz. A diferencia de la voz de fiddle, NO quita cuerpo ni abre el corte (lo que sonó «agudo
 * y sin cuerpo»): solo una colina suave, +3 dB a 2,8 kHz. El violín solista de la CLÁSICA (cámara) es aún más nasal
 * (nasal − puente +3,7 dB): la colina es física del violín, no estilo, así que también clásica y orquesta (solo el
 * solista; la sección no). Y balcánica (2026-10-19, el usuario: «el violín, a parte de un poco nasal…»): el
 * violín de kopanica medía nasal − puente +4,1 dB, más nariz que el reel antes del arreglo.
 * Knobs: FIDDLE_PUENTE = false · FIDDLE_PUENTE_DB (def 1 desde el 11-11; era 3).
 *
 * EL VALLE DE LA NARIZ (valleDeLaNariz), ENCENDIDO (2026-10-21, el usuario tras el re-troceo de U Iowa: «suenan mucho
 * mejor pero igual un pelín nasales»). Medido banco contra banco (espectro medio de todas las muestras, cuerpo de la
 * nota): el violín re-troceado lleva +1,1 dB en 1-2 kHz respecto al de antes y la viola +1,3, con el puente (2-3,5 kHz)
 * y los graves iguales — las tomas que ahora ganan (más capa suave, más cuerda grave en posición alta) tienen más
 * nariz. Un valle suave de 1,2 dB a 1,4 kHz (Q 0,8) en todos los usos del violín y la viola de Iowa y en sus derivados
 * (sordina, trino), solista o apoyo, en todos los géneros: devuelve el reparto que ya se había oído bien. El valle de
 * country (2,5 dB a 1,3 kHz) sigue aparte y se suma. Knobs: VALLE_DE_LA_NARIZ = false · FIDDLE_NARIZ_DB (def 0 en el solista desde el 11-11; era 1,2).
 */
(function () {
  'use strict';

  const limitar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
  const esViolin = (banco) => /(violin|fiddle)/.test(String(banco || '').toLowerCase());

  // LA SECCIÓN TAMBIÉN TIENE PUENTE (2026-10-27, el usuario: «¿aún suenan un pelín a pato los violines en clásica?»).
  // El solista ya llevaba colina y valle y medía como un violín real (nasal − puente −5 dB; reales −2); la SECCIÓN
  // (strings-ensemble, VSCO) no llevaba ninguno y medía +4,2: seis decibelios más de nariz que cualquier violín grabado.
  // Mismo remedio, misma física: colina del puente y valle de la nariz también para el ensemble en los géneros de
  // concierto. Knobs: SECCION_PUENTE_DB (def 4,5) y SECCION_NARIZ_DB (def 2,5); a 0 se apagan.
  const esSeccionDeCuerda = (banco) => /strings-ensemble/.test(String(banco || '').toLowerCase());
  // + fusión (2026-10-29, el usuario: «¿por qué se combinan tan mal los violines de clásica con cuerda-volcanica? suenan
  // nasales»). La cara de cuerda en bloques (y balada-que-crece, y la respuesta de cuerda de `art`) toca TODA su armonía con esta sección —
  // pad, acordes, golpes y respuesta, cuatro pistas a la vez— y fuera de los géneros de concierto sonaba sin colina
  // ni valle: los seis decibelios de nariz de la muestra, multiplicados por cuatro. Misma muestra, misma física.
  const seccionConPuente = (banco, genero) => esSeccionDeCuerda(banco)
    && /^(classical|orchestral|cinematic|fusion)$/.test(String(genero || ''));

  const BANCOS_CON_NARIZ = /^(violin|viola|violin-sord|violin-trill)$/;

  /** Devuelve el nodo del que debe colgar el resto de la cadena (el valle, o `filtro` si no toca). */
  function valleDeLaNariz(contexto, filtro, nodosDeLaVoz, { banco }) {
    const generoDelValle = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (window.VALLE_DE_LA_NARIZ === false
        || !(BANCOS_CON_NARIZ.test(String(banco || '').toLowerCase()) || seccionConPuente(banco, generoDelValle))) return filtro;
    const db = esSeccionDeCuerda(banco)
      ? (Number.isFinite(Number(window.SECCION_NARIZ_DB)) ? limitar(Number(window.SECCION_NARIZ_DB), 0, 6) : 2.5)
      // SOLISTA: 1,2 → 0 (2026-11-11, el usuario: «aún suena un poco a gaita, muy chillón»). Contra 400 clips de violín
      // real (Medley, espectro medio por bandas) al solista le faltaban 1,4-1,5 dB entre 500 Hz y 1,6 kHz y le sobraban
      // 1-2 dB entre 1,6 y 6 kHz: cuerpo de menos y chillido de más. El valle cavaba justo en el cuerpo. La SECCIÓN sigue.
      : (Number.isFinite(Number(window.FIDDLE_NARIZ_DB)) ? limitar(Number(window.FIDDLE_NARIZ_DB), 0, 6) : 0);
    if (db <= 0) return filtro;
    const valle = contexto.createBiquadFilter();
    valle.type = 'peaking';
    valle.frequency.value = 1400;
    valle.Q.value = 0.8;
    valle.gain.value = -db;
    filtro.connect(valle);
    nodosDeLaVoz.push(valle);
    return valle;
  }

  function vozDeFiddleActiva({ banco, genero, esApoyo }) {
    return window.FIDDLE_VOZ === true && !esApoyo && esViolin(banco) && /^(celtic|country)$/.test(String(genero || ''));
  }

  function colinaDelPuenteActiva({ banco, genero, esApoyo }) {
    if (window.FIDDLE_PUENTE !== false && seccionConPuente(banco, genero)) return true;   // la sección, aunque sea apoyo
    return window.FIDDLE_PUENTE !== false && window.FIDDLE_VOZ !== true && !esApoyo && esViolin(banco)
      && /^(celtic|country|classical|orchestral|balkan|fusion)$/.test(String(genero || ''));   // + fusión (10-29): el violín invitado de los cruces gitano y dub-cinemático sonaba sin colina
  }

  // LA NARIZ DEL BLUEGRASS (2026-10-15). Con la colina, reel y cámara caen en el rango real; el bluegrass no (nasal −
  // puente +3,9 dB): respecto a su propio cuerpo su brillo y su aire son los del old-time real, pero la zona 1-1,6 kHz
  // va ~3 dB alta — toca más agudo que la referencia (Do#4-Do#5 frente a La3-La4) y con dobles cuerdas, y sus armónicos
  // caen ahí. Un valle suave, primero solo en country (desde 11-13, 5 dB en el solista de todos). Knob: FIDDLE_NARIZ_COUNTRY_DB (def 5; 0 lo apaga).
  const NARIZ_DEL_SOLISTA_DB = 5;
  function conectarColinaDelPuente(contexto, filtro, salida, nodosDeLaVoz, { banco } = {}) {
    const colina = contexto.createBiquadFilter();
    colina.type = 'peaking';
    colina.frequency.value = 2800;
    colina.Q.value = 1.0;
    // La sección lleva su propia colina (SECCION_PUENTE_DB): con los 3 dB del solista se quedaba en +1,9 de nariz
    // sobre puente (los violines reales, −2); el solista no se toca.
    const esSeccion = esSeccionDeCuerda(banco);
    const colinaDb = esSeccion
      ? (Number.isFinite(Number(window.SECCION_PUENTE_DB)) ? limitar(Number(window.SECCION_PUENTE_DB), 0, 8) : 4.5)
      // SOLISTA: 3 → 1 dB (2026-11-11, mismo «chillón»): con las dos rebajas el error medio por bandas frente al violín
      // real baja de 1,24 a 0,85 dB (2,5-4 kHz de +1,0 a −0,2). La sección conserva su colina.
      : (Number.isFinite(Number(window.FIDDLE_PUENTE_DB)) ? limitar(Number(window.FIDDLE_PUENTE_DB), 0, 8) : 1);
    colina.gain.value = colinaDb;
    filtro.connect(colina);
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const narizCountryDb = Number.isFinite(Number(window.FIDDLE_NARIZ_COUNTRY_DB)) ? limitar(Number(window.FIDDLE_NARIZ_COUNTRY_DB), 0, 8) : NARIZ_DEL_SOLISTA_DB;
    // LA NARIZ DEL SOLISTA, EN TODOS LOS GÉNEROS (2026-11-13). Celta y clásica también llevaban 1-1,6 kHz +2,2/+2,4 dB
    // sobre Medley (y 1,6-2,5 kHz +1,4/+2,1): es la toma de Iowa, no el bluegrass. Con 5 dB aquí y un estante de −3 dB
    // mejoraban los CUATRO jurados (detectores celta −5,6/−5,9 → −4,8/−5,1); el estante se retiró al día siguiente: lo
    // oscuro lo pone mejor la toma suave (trigger-one-shot, «EL VIOLÍN TOCA CON LA TOMA SUAVE»), y la nariz se queda con
    // ella (sin nariz, las bandas vuelven a 1-1,6 kHz +2 dB). Country tiene su knob
    // propio (ahora también 5: bandas 2,42 → 2,17 y 6,47 → 6,22, detectores iguales) y la sección no se toca.
    const narizDb = genero === 'country' ? narizCountryDb : (esSeccion ? 0 : NARIZ_DEL_SOLISTA_DB);
    if (narizDb > 0) {
      const nariz = contexto.createBiquadFilter();
      nariz.type = 'peaking';
      nariz.frequency.value = 1300;
      nariz.Q.value = 1.2;
      nariz.gain.value = -narizDb;
      colina.connect(nariz);
      nariz.connect(salida);
      nodosDeLaVoz.push(colina, nariz);
      return;
    }
    colina.connect(salida);
    nodosDeLaVoz.push(colina);
  }

  // EL FIDDLE DE APOYO (2026-10-28, el usuario: country «no me acaba de sonar bien»). Las dobles cuerdas tenidas de
  // country van por la pista strings, voz «de apoyo»: ni colina ni nariz, pero sí el techo de 7 kHz que se abrió para
  // la nitidez del fiddle SOLISTA de celta. Medido en bounce frente a tres fiddles grabados en banda (bandas.py):
  // nasal − puente −8,3 dB (reales −2,2 … −4,6) y puente − aire +4,9 (reales +11 … +13): seis decibelios más de
  // puente y siete más de aire que cualquier fiddle real — el acompañamiento más brillante que el solista. Un fiddle
  // detrás de la voz se graba a más distancia y se mezcla más oscuro: techo de 4.600 Hz (puente − aire +10,0 medido)
  // y un valle de 5 dB en el puente (2,8 kHz). Solo country, solo la voz de apoyo; el solista de celta no se toca.
  const TECHO_FIDDLE_DE_APOYO_HZ = 3400;
  const VALLE_PUENTE_APOYO_DB = 9;
  function fiddleDeApoyoActivo({ banco, genero, esApoyo }) {
    return window.FIDDLE_PUENTE !== false && esApoyo === true && esViolin(banco) && String(genero || '') === 'country';
  }
  function techoDelFiddleDeApoyo() { return TECHO_FIDDLE_DE_APOYO_HZ; }
  function conectarFiddleDeApoyo(contexto, filtro, salida, nodosDeLaVoz) {
    const valle = contexto.createBiquadFilter();
    valle.type = 'peaking';
    valle.frequency.value = 2800;
    valle.Q.value = 0.7;   // ancho: la banda del puente va de 2 a 3,5 kHz; con Q 1 solo bajaba 2,3 dB de 5
    valle.gain.value = -VALLE_PUENTE_APOYO_DB;
    filtro.connect(valle);
    valle.connect(salida);
    nodosDeLaVoz.push(valle);
  }

  function corteDeFiddle(corte) {
    const minimo = Number.isFinite(Number(window.FIDDLE_CORTE)) ? limitar(Number(window.FIDDLE_CORTE), 4000, 16000) : 9000;
    return Math.max(corte, minimo);
  }

  function conectarVozDeFiddle(contexto, filtro, salida, nodosDeLaVoz) {
    const caja = contexto.createBiquadFilter();
    caja.type = 'peaking';
    caja.frequency.value = 350;
    caja.Q.value = 0.8;
    caja.gain.value = Number.isFinite(Number(window.FIDDLE_CAJA_DB)) ? limitar(Number(window.FIDDLE_CAJA_DB), -9, 0) : -3;
    const mordisco = contexto.createBiquadFilter();
    mordisco.type = 'peaking';
    mordisco.frequency.value = 2200;
    mordisco.Q.value = 0.9;
    mordisco.gain.value = Number.isFinite(Number(window.FIDDLE_MORDISCO_DB)) ? limitar(Number(window.FIDDLE_MORDISCO_DB), 0, 10) : 5;
    filtro.connect(caja);
    caja.connect(mordisco);
    mordisco.connect(salida);
    nodosDeLaVoz.push(caja, mordisco);
  }

  /** El estante que respira, ya programado para toda la nota; null si no toca (no es violín solista, nota corta…). */
  // EL BRILLO LATE CON EL VIBRATO, Y EL ARCO RESPIRA MÁS DESPACIO (2026-11-11, el usuario: «la vibración del arco» y
  // «suena a gaita», sus dos quejas de fondo). Dos cambios sobre el estante de arriba:
  //  · El azar saltaba cada 60-120 ms con 30 ms de transición: un aleteo de ~10 Hz, sin relación con nada, que se oye
  //    como el arco temblando. La presión y la velocidad del arco cambian más despacio: cada 180-350 ms, transición de 90.
  //  · En un violín real el vibrato no mueve solo la altura: cada armónico cruza las resonancias de la caja y su nivel
  //    sube y baja al ritmo del vibrato (la «vida» del violín; un puntero de gaita no vibra ni tiene caja que cruzar).
  //    El vibrato del violinista (en cents) entra aquí también, a 0,1 dB por cent: ±2-3 dB de brillo al compás del
  //    vibrato, con su misma entrada tardía y su misma deriva, porque es la misma señal.
  const SEGUNDOS_ENTRE_CAMBIOS_DE_ARCO = [0.18, 0.35];
  const TRANSICION_DEL_ARCO = 0.09;
  const DECIBELIOS_DE_BRILLO_POR_CENT = 0.1;
  function presionDelArco(contexto, { banco, esApoyo, tiempo, duracion, vibratoEnCents }) {
    if (window.ARCO_QUE_RESPIRA === false || esApoyo || !esViolin(banco) || !(Number(duracion) > 0.08)) return null;
    const estante = contexto.createBiquadFilter();
    estante.type = 'highshelf';
    estante.frequency.value = 1800;
    const recorridoDb = Number.isFinite(Number(window.ARCO_RESPIRA_DB)) ? limitar(Number(window.ARCO_RESPIRA_DB), 0, 12) : 4;
    estante.gain.setValueAtTime(0, tiempo);
    const fin = tiempo + Number(duracion);
    const [pausaMinima, pausaMaxima] = SEGUNDOS_ENTRE_CAMBIOS_DE_ARCO;
    for (let instante = tiempo + 0.02; instante < fin; instante += pausaMinima + window.AzarDeAudio.tirar() * (pausaMaxima - pausaMinima)) {
      estante.gain.setTargetAtTime((window.AzarDeAudio.tirar() * 2 - 1) * recorridoDb, instante, TRANSICION_DEL_ARCO);
    }
    if (vibratoEnCents && typeof vibratoEnCents.connect === 'function') {
      const brilloDelVibrato = contexto.createGain();
      brilloDelVibrato.gain.value = DECIBELIOS_DE_BRILLO_POR_CENT;
      vibratoEnCents.connect(brilloDelVibrato);
      brilloDelVibrato.connect(estante.gain);
    }
    const estado = window.state || {};
    const cuenta = estado.__arcoQueRespira || (estado.__arcoQueRespira = { notas: 0 });   // en state: el censo de globals no crece
    cuenta.notas += 1;
    return estante;
  }

  // EL TEMBLOR DEL ARCO (2026-11-12, el usuario: «suena a gaita»; con el brillo igualado por nota, «mejor», pero los
  // dos detectores de violín seguían delatando en la zona de la fundamental, 232 y 711 Hz). Medido con pyin contra 40
  // violines de Medley y 30 tramos de cuerda de producción: alrededor de su nota, la altura de un violín real tiembla
  // 5,9-7,1 cents y el nivel de la fundamental parpadea 0,9-1,1 dB; el nuestro, 2,5 cents y 0,15-0,5 dB, y de un cuadro
  // al siguiente la altura no se mueve NADA. La toma de Iowa se grabó sin vibrato y con el arco quieto, y en un reel
  // las notas son demasiado cortas para que entre el vibrato: una nota que no se mueve es un puntero de gaita. Un ruido
  // lento (bajo ~15 Hz, no el aleteo del brillo de 10 Hz que se quitó el 10-16) mueve altura y nivel, como el roce del
  // arco y el dedo. Mismo ruido para todas las voces, cada una desde un punto distinto (sembrado: AzarDeAudio).
  // Rejilla del banco de timbre (0-8 cents × 0-0,12): con 8 c y 0,12 la altura pasa de clavada a moverse 2 c por cuadro
  // como la real (temblor 2,5 → 3,9 c, parpadeo 0,15 → 0,40 dB). Los detectores no se mueven (±0,5); oído: «casi mejor».
  const TEMBLOR_RETIRADO = true;
  const TEMBLOR_CENTS = 8;
  const TEMBLOR_NIVEL = 0.12;   // ±0,12 de ganancia lineal ≈ ±1 dB
  const ruidoLentoPorContexto = new WeakMap();
  function ruidoLento(contexto) {
    if (ruidoLentoPorContexto.has(contexto)) return ruidoLentoPorContexto.get(contexto);
    const muestrasPorSegundo = 3000, segundos = 16;
    const buffer = contexto.createBuffer(1, muestrasPorSegundo * segundos, muestrasPorSegundo);
    const datos = buffer.getChannelData(0);
    let semilla = 0x5eed1e5;   // ruido FIJO (no gasta azar): el mismo en vivo y offline
    const aleatorio = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
    const coeficiente = 1 - Math.exp(-2 * Math.PI * 15 / muestrasPorSegundo);
    let primero = 0, segundo = 0, sumaDeCuadrados = 0;
    for (let indice = 0; indice < datos.length + 600; indice += 1) {
      primero += coeficiente * ((aleatorio() * 2 - 1) - primero);
      segundo += coeficiente * (primero - segundo);
      if (indice >= 600) { datos[indice - 600] = segundo; sumaDeCuadrados += segundo * segundo; }
    }
    const desviacion = Math.sqrt(sumaDeCuadrados / datos.length) || 1;
    for (let indice = 0; indice < datos.length; indice += 1) datos[indice] /= desviacion;   // desviación 1
    ruidoLentoPorContexto.set(contexto, buffer);
    return buffer;
  }

  /** Devuelve un GainNode que hay que poner en la cadena de la voz (su nivel tiembla) y mueve `detune`; null si no toca. */
  function temblorDelArco(contexto, { banco, esApoyo, tiempo, duracion, detune }) {
    // RETIRADO (2026-11-13, el usuario tras subirlo: «los violines ahora suenan fatal, súper sintéticos»): vuelve el
    // violín del «mejor el 3» (brillo igualado, sin temblor). El código se queda para medir; no suena.
    if (TEMBLOR_RETIRADO) return null;
    if (esApoyo || !esViolin(banco) || !(Number(duracion) > 0.08)) return null;
    const cents = TEMBLOR_CENTS;
    const nivel = TEMBLOR_NIVEL;
    const buffer = ruidoLento(contexto);
    const fin = tiempo + Number(duracion) + 2;   // hasta el final de la cola
    const tocarRuido = (destino, escala) => {
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      fuente.loop = true;
      const escalado = contexto.createGain();
      escalado.gain.value = escala;
      fuente.connect(escalado);
      escalado.connect(destino);
      fuente.start(tiempo, window.AzarDeAudio.tirar() * (buffer.duration - 1));
      fuente.stop(fin);
    };
    if (cents > 0 && detune) tocarRuido(detune, cents);
    const temblor = contexto.createGain();
    temblor.gain.value = 1;
    if (nivel > 0) tocarRuido(temblor.gain, nivel);
    return temblor;
  }

  // EL DEDO QUE LLEGA DESDE ABAJO (2026-10-16, el usuario: los fiddles celtas «suenan un poco sintéticos»). Medido
  // con oido:fiddle contra tres violinistas reales: notas/s, notas cortas, vibrato, brillo que respira y lilt ya caen
  // en su rango; lo que no, las ENTRADAS DESLIZADAS: 12-17 % de las notas en el real, 4 % en nuestro reel (y esas
  // pocas eran cortes que bajan de arriba). La muestra entra siempre clavada en su altura, que es lo que hace un
  // teclado y no una mano. Una de cada siete notas de 150 ms o más que no lleve ya otro adorno entra entre 60 y 110
  // cents por debajo y sube en 40-70 ms con la curva de un dedo que se asienta (rápida al principio). Solo el violín
  // de celta y solo la voz que canta (no la sección). Medido: 4 % → 15 %. Knob: window.FIDDLE_ENTRADA_DESLIZADA = false.
  /** Programa la entrada deslizada en `detune` si le toca a esta nota; devuelve cuándo termina (o null si no toca). */
  function entradaDeslizada(detune, { banco, genero, esApoyo, yaAdornada, tiempo, duracion, centsBase }) {
    if (window.FIDDLE_ENTRADA_DESLIZADA === false || genero !== 'celtic' || esApoyo || yaAdornada) return null;
    if (!/(violin|fiddle)/.test(String(banco || '').toLowerCase()) || !(Number(duracion) >= 0.15)) return null;
    if (window.AzarDeAudio.tirar() >= 0.14) return null;
    const centsBajoLaNota = 60 + window.AzarDeAudio.tirar() * 50;
    const segundosDelDeslizamiento = Math.min(Number(duracion) / 3, 0.04 + window.AzarDeAudio.tirar() * 0.03);
    detune.setValueAtTime((Number(centsBase) || 0) - centsBajoLaNota, tiempo);
    detune.setTargetAtTime(Number(centsBase) || 0, tiempo, segundosDelDeslizamiento / 3);
    return tiempo + segundosDelDeslizamiento;
  }

  // EL RELEVO DE ARCO (2026-11-01, oído: el violín «toca un poco raro»). Una nota no se cierra y luego entra la otra: la
  // cuerda sigue vibrando mientras el arco cambia o el dedo pisa, y es la siguiente la que recoge el sonido. El cierre de
  // antes (rampa exponencial de 100 ms, 30 dentro de la arcada) perdía 6 dB en sus primeros 13 ms, antes de que la nueva
  // subiera, y la nota corta ni llegaba: su cola de 180 ms ya caía desde el ataque. Medido en un reel: −9,9 dB en cada paso.
  // Tres piezas: la línea SOSTIENE hasta que llega la siguiente (finDeLineaDeArco), la anterior cede en RECTA, que aún
  // suma con la nueva a mitad del cruce (relevoDeArco), y el cruce mide lo que el gesto: 35 ms de dedo, 60 de cambio de
  // arco, más en los saltos (el arco cruza de cuerda) y en las notas lentas, y nunca más del 45 % de lo que sonó la nota.
  // El staccato escrito no entra: no sostiene y cede en 30 ms, porque su silencio es la articulación.
  // Medido (mismas notas, antes → después): reel, hueco mediano −9,9 → −4,0 dB y el peor −16,8 → −7,3; en clásica y
  // orquesta, donde la sección nunca cedía, la altura vieja bajo la nueva −1,8 → −5,2 dB y el peor paso lento −14,3 → −9,0.
  const COLA_DE_LIGADA_SEG = 0.05;   // la de `sampleReleaseTail` para una ligada

  /** ¿Es esta sección de violines la voz que canta? Tocan una línea, no acordes: tres atriles que relevan como uno. */
  function seccionCantaLaLinea(banco, genero, pista) {
    return banco === 'violin' && /^(classical|orchestral)$/.test(genero) && /(lead|solo|melody)/.test(String(pista || '').toLowerCase());
  }

  /** Hasta cuándo debe durar la nota para llegar entera a la siguiente: su cola empieza DESPUÉS de lo escrito. */
  function finDeLineaDeArco(tiempo, duracion, ligada) {
    const duracionEscrita = Math.max(0, Number(duracion) || 0);
    const cola = ligada ? COLA_DE_LIGADA_SEG : limitar((duracionEscrita + 0.2) * 0.5, 0.18, 0.3);   // misma cuenta que la cola de la familia que sostiene
    return tiempo + duracionEscrita + 0.01 + cola;
  }

  // EL ARCO LLEGA A LA SIGUIENTE (2026-11-02, oído: la balada de carretera y el bluegrass «súper raros en los violines»).
  // En country la pista lead escribe y humaniza para la púa de la Telecaster: cada nota dura ~76 % de lo que falta para
  // la siguiente (balada: 0,44 s de nota y 0,28 de silencio). Una guitarra pulsada vive de ese hueco; un arco no: la nota
  // se apagaba del todo y la siguiente entraba en seco, y el relevo no tenía de quién relevar. Aquí la línea sostiene
  // hasta la nota siguiente, salvo que el silencio supere una negra: eso ya es la respiración de la frase.
  const PASOS_DE_RESPIRACION = 4;

  /** Pasos que la nota debe sonar para llegar a la siguiente del clip; 0 si respira o si es la última. */
  function pasosHastaLaSiguiente(notasDelClip, pasoDeLaNota, pasosEscritos) {
    let siguiente = Infinity;
    for (const nota of notasDelClip || []) {
      const paso = Math.round(Number(nota?.startStep) || 0);
      if (paso > pasoDeLaNota && paso < siguiente) siguiente = paso;
    }
    if (!Number.isFinite(siguiente)) return 0;
    return (siguiente - pasoDeLaNota - (Number(pasosEscritos) || 0)) <= PASOS_DE_RESPIRACION ? siguiente - pasoDeLaNota : 0;
  }

  /** Lo que debe durar el fiddle solista de country, y lo escrito para decidir su ataque: alargar no devuelve el swell entero. */
  function lineaDeFiddle({ genero, pista, banco, nota, notasDelClip, paso, pasosEscritos, stepDur, duracion }) {
    if (String(genero || '').toLowerCase() !== 'country' || String(pista || '').toLowerCase() !== 'lead'
      || !/^(violin|fiddle)$/.test(String(banco || '').toLowerCase())) return null;
    if (String(nota?.articulation || '') === 'staccato' || Number(nota?.graceMs) > 0) return null;   // lo picado y el adorno siguen siéndolo
    const pasos = pasosHastaLaSiguiente(notasDelClip, paso, pasosEscritos);
    return pasos > 0 ? { duracion: Math.max(duracion, pasos * stepDur), duracionDeAtaque: duracion } : null;
  }

  function segundosDeRelevo({ ligada, semitonos, sonado, staccato }) {
    if (staccato) return Math.min(0.03, sonado * 0.45);
    const porSalto = limitar((semitonos - 2) * 0.006, 0, 0.04);
    const porLentitud = limitar((sonado - 0.3) * 0.1, 0, 0.06);
    return Math.min((ligada ? 0.035 : 0.06) + porSalto + porLentitud, sonado * 0.45);
  }

  function cederVoz(ganancia, fuente, tiempo, relevo) {
    if (!ganancia || !fuente) return;
    if (typeof ganancia.cancelAndHoldAtTime === 'function') ganancia.cancelAndHoldAtTime(tiempo);
    else {
      ganancia.cancelScheduledValues(tiempo);
      ganancia.setValueAtTime(Math.max(0.0001, ganancia.value), tiempo);
    }
    ganancia.linearRampToValueAtTime(0.0001, tiempo + relevo);
    fuente.stop(tiempo + relevo + 0.01);
  }

  /** La nota anterior cede a la que entra, con sus voces de sección. `previa` es su fila en `__vozSolista`. */
  function relevoDeArco(previa, { tiempo, midiNuevo, ligada }) {
    const relevo = Math.min(Math.max(0, previa.fin - tiempo), segundosDeRelevo({
      ligada, semitonos: Math.abs(Number(midiNuevo) - Number(previa.midi)) || 0, sonado: tiempo - previa.inicio, staccato: previa.staccatoEscrito,
    }));
    const voces = [previa];
    for (let indice = 0; indice < voces.length; indice += 1) {
      cederVoz(voces[indice].gain.gain, voces[indice].source, tiempo, Math.max(0.012, relevo));
      voces.push(...(voces[indice].acompanantes || []));
    }
  }

  window.ArcoDelViolin = Object.freeze({ seccionCantaLaLinea, finDeLineaDeArco, relevoDeArco, lineaDeFiddle, vozDeFiddleActiva, corteDeFiddle, conectarVozDeFiddle, presionDelArco, fiddleDeApoyoActivo, techoDelFiddleDeApoyo, conectarFiddleDeApoyo,
    colinaDelPuenteActiva, conectarColinaDelPuente, entradaDeslizada, valleDeLaNariz, temblorDelArco });
})();
