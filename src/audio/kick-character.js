/**
 * Carácter de kick por (sub)género para AutoDJ — variación procedural de timbre.
 *
 * Para industrial/hard techno/gabber/hardcore/dark NO hay dataset que "enseñe" el
 * sonido (es diseño de sonido, no secuencia). La palanca correcta es un MÉTODO:
 * parametrizar el kick (distorsión, rumble/decay, click, drive) por subgénero y
 * variarlo hit-a-hit con jitter idiomático → variedad sin datos. Lo consume
 * triggerKick (src/audio/trigger-kick.js):
 *   - ruta worklet (desktop): dispara "industrialkick" (ya existe en el worklet)
 *     con distortion/noise/freq/decay variados, en vez del "kick" recto;
 *   - ruta nativa (móvil/fallback): aplica drive pre-saturación + multiplicadores.
 *
 * Géneros NO agresivos → carácter NEUTRO → comportamiento idéntico al actual
 * (drive 0 = gain de paso 1; ruta worklet usa "kick" normal). Cero regresión.
 *
 * Opt-out: window.KICK_CHARACTER_ENABLED = false.
 */
// Isomorfo: funciona en el navegador (root = window) y en Node (require → module.exports),
// para que scripts/eval/audio-metrics.js mida con la MISMA tabla, sin duplicarla.
(function (root) {
  'use strict';

  // industrial:false + drive 0 + multiplicadores 1 + boom null (usa state.kickBoom)
  // → triggerKick se comporta igual que antes.
  const NEUTRAL = {
    industrial: false, distortion: 0, noise: 0, freqHz: 160, decaySec: 0.18,
    drive: 0, decayMul: 1, subMul: 1, clickMul: 1, startFreqMul: 1, boom: null,
  };

  // EL BOMBO LO ELIGE LA CARA (2026-11-20, el usuario: «techno, después de dos días todas parecen búnker… igual es la
  // percusión, los bombos, hay algo que siempre lo hace igual»). Medido en 8 canciones: el carácter salía de la fila del
  // GÉNERO y el preset que declara cada cara (KIT_POR_RECETA: 909, 808, industrialkick, industrial) no lo leía nadie
  // —triggerKick no mira state.drumSounds.kick—: el mismo bombo, afinado a la tónica, en las siete caras. Ahora el preset
  // de la cara elige la base y la variante por canción (KICK_VARIANTS) sigue encima. El 909 es la fila de techno de abajo.
  const TONAL_POR_BOMBO_DE_TECHNO = {
    '808':           { drive: 0.08, decayMul: 1.02, subMul: 1.05, clickMul: 0.70, startFreqMul: 0.90, boom: 0.52 }, // deep-dub: redondo y casi sin clic; la cola, la del 909, para no tapar el hueco entre golpes
    'industrialkick': { drive: 0.60, decayMul: 0.80, subMul: 1.00, clickMul: 1.55, startFreqMul: 1.12, boom: 0.30 }, // push: corto, sucio y con filo
    'industrial':    { drive: 0.55, decayMul: 0.92, subMul: 1.00, clickMul: 0.85, startFreqMul: 0.88, boom: 0.34 }, // búnker: oscuro y sucio (barrido más grave, menos clic), cola corta para no perder la pegada
  };

  // …Y EN EL RESTO DE GÉNEROS (2026-11-20, mismo agujero, auditoría del usuario: «mira en el resto de géneros»). 143 caras de
  // ~30 géneros declaran bombo en KIT_POR_RECETA y ninguna sonaba con él: el carácter es el del género. Fuera de techno
  // (tabla propia, arriba) el bombo de la cara MATIZA al del género —no lo sustituye— cuando es distinto del bombo por
  // defecto del género (AUTO_COMPOSER_GENRE_DRUM_PRESETS): un 808 en una cara de house sale más redondo y largo, un
  // `minimal` más corto y seco, un `industrialkick` más sucio. Las colas se alargan poco: en techno una cola larga hundió
  // la pegada («bombo−» de la ficha 5,6 → 1,2), y el oscuro va en el barrido, no en la cola.
  const MATIZ_DEL_BOMBO_DE_LA_CARA = {
    '808':            { boomSuma: 0.10, decayMul: 1.00, subMul: 1.04, clickMul: 0.72, startFreqMul: 0.90, driveMul: 0.5 },
    '909':            { boomSuma: -0.08, decayMul: 0.92, subMul: 0.96, clickMul: 1.20, startFreqMul: 1.05, driveMul: 1.0 },
    'minimal':        { boomSuma: -0.12, decayMul: 0.78, subMul: 0.90, clickMul: 1.15, startFreqMul: 1.04, driveMul: 0.5 },
    'acoustic':       { boomSuma: -0.10, decayMul: 0.82, subMul: 0.80, clickMul: 1.10, startFreqMul: 1.14, driveMul: 0.3 },
    'industrialkick': { driveSuma: 0.16, boomSuma: -0.06, decayMul: 0.80, subMul: 0.96, clickMul: 1.25, startFreqMul: 1.08 },
    'industrial':     { driveSuma: 0.14, boomSuma: -0.04, decayMul: 0.84, subMul: 0.96, clickMul: 0.88, startFreqMul: 0.88 },
  };
  function matizarConElBombo(genero, fila) {
    const preset = presetDelBombo();
    const matiz = MATIZ_DEL_BOMBO_DE_LA_CARA[preset];
    if (!matiz || !fila) return fila;
    const porDefecto = (((root.AUTO_COMPOSER_GENRE_DRUM_PRESETS || {})[genero]) || {}).kick;
    if (!porDefecto || porDefecto === preset) return fila;
    const acotar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
    return {
      ...fila,
      drive: acotar((fila.drive || 0) * (matiz.driveMul ?? 1) + (matiz.driveSuma || 0), 0, 1),
      decayMul: (fila.decayMul || 1) * matiz.decayMul,
      subMul: (fila.subMul || 1) * matiz.subMul,
      clickMul: (fila.clickMul || 1) * matiz.clickMul,
      startFreqMul: (fila.startFreqMul || 1) * matiz.startFreqMul,
      boom: acotar((fila.boom ?? 0.4) + (matiz.boomSuma || 0), 0.05, 0.95),
    };
  }

  // Carácter TÍMBRICO (no distorsión) para géneros de kick limpio. boom es el control
  // maestro de peso/cola que ENTIENDEN ambas rutas (worklet y nativa): alto = 808
  // grave con cola larga; bajo = kick seco y corto. drive leve = saturación de carácter.
  const TONAL = {
    trap:        { drive: 0.25, decayMul: 1.20, subMul: 0.80, clickMul: 0.90, startFreqMul: 0.92, boom: 0.90 }, // 808: grave, cola larga, sub pesado
    dubstep:     { drive: 0.20, decayMul: 1.15, subMul: 1.30, clickMul: 0.90, startFreqMul: 0.92, boom: 0.92 },
    techno:      { drive: 0.25, decayMul: 0.90, subMul: 1.08, clickMul: 1.25, startFreqMul: 1.05, boom: 0.36 }, // definido con PESO (09-17, "le falta contundencia"; con drive 0,12 medía −1,2 dB: el limitador se lo comía) · drive 0 → 0,25 (11-10, «me gusta macarra»): ya por la ruta nativa y con la música 3 dB atrás, el golpe sube 0,8 dB sobre el total y la octava de 63 Hz queda en −2,7 (mediana de 12 grabaciones −3,0)
    house:       { drive: 0.00, decayMul: 0.95, subMul: 1.05, clickMul: 1.05, startFreqMul: 1.00, boom: 0.48 }, // punchy redondo
    trance:      { drive: 0.00, decayMul: 1.00, subMul: 1.05, clickMul: 1.00, startFreqMul: 1.00, boom: 0.55 },
    drumandbass: { drive: 0.10, decayMul: 0.85, subMul: 1.10, clickMul: 1.10, startFreqMul: 1.00, boom: 0.38 }, // punchy seco
    lofi:        { drive: 0.10, decayMul: 1.05, subMul: 1.00, clickMul: 0.60, startFreqMul: 0.98, boom: 0.60 }, // suave, sin click
    // Darbuka "Dum" (golpe grave al centro de la membrana): NO es un 808. Arranca
    // más agudo (más tono de membrana, ~189 Hz), decae rápido y seco, con poco
    // sub-bass y un click de ataque marcado → suena a percusión de mano, no a kick
    // electrónico. boom bajo = endFreq alto + cola corta.
    arabic:      { drive: 0.05, decayMul: 0.62, subMul: 0.62, clickMul: 1.20, startFreqMul: 1.22, boom: 0.20 },
    // GOLPE GRAVE DEL CAJÓN (2026-07-30). En flamenco la pista `kick` no es un bombo: es el
    // golpe al centro de la tapa del cajón, y no tenía entrada aquí — o sea que sonaba el kick
    // NEUTRO, un bombo electrónico con sub y cola, debajo de una guitarra española. Un cajón es
    // una caja de contrachapado: el tono grave sale de la resonancia del cuerpo (~100 Hz, no
    // 50), muere enseguida y lleva por delante el golpe seco de la tapa. Así que poco sub, cola
    // corta y CLICK marcado — el mismo razonamiento que el Dum de la darbuka, un punto más
    // leñoso. (No tenemos muestras de cajón andaluz de verdad; esto es lo más cerca que se
    // llega sintetizando. El slap agudo sí es madera sampleada, aunque de un tambor de hendidura.)
    flamenco:    { drive: 0.02, decayMul: 0.58, subMul: 0.55, clickMul: 1.32, startFreqMul: 1.12, boom: 0.18 },

    // AMPLIACIÓN 2026-07-27. El mecanismo estaba bien construido pero poblado a medias:
    // solo 13 géneros de ~50 tenían carácter, el resto caía a NEUTRAL (kick genérico).
    // Es el mismo patrón que las variantes de batería —sistema correcto, material
    // insuficiente— y el bombo ES la firma de un género, así que un kick genérico es
    // justo lo que hace que dos géneros distintos suenen al mismo.
    //
    // Electrónicos: lo que separa a un kick de otro es CUÁNTO DURA y CUÁNTO CLICK tiene,
    // mucho más que su tono.
    minimal:     { drive: 0.00, decayMul: 0.72, subMul: 0.90, clickMul: 1.20, startFreqMul: 1.05, boom: 0.22 }, // aún más contenido que techno: el silencio es el arreglo
    techhouse:   { drive: 0.05, decayMul: 0.85, subMul: 1.00, clickMul: 1.15, startFreqMul: 1.02, boom: 0.36 }, // entre techno y house
    deephouse:   { drive: 0.00, decayMul: 1.02, subMul: 1.10, clickMul: 0.85, startFreqMul: 0.98, boom: 0.55 }, // blando y redondo, click suave
    psytrance:   { drive: 0.05, decayMul: 0.62, subMul: 0.95, clickMul: 1.30, startFreqMul: 1.08, boom: 0.18 }, // cortísimo: tiene que dejar sitio al bajo rodante entre golpes
    goa:         { drive: 0.05, decayMul: 0.72, subMul: 1.00, clickMul: 1.15, startFreqMul: 1.05, boom: 0.26 }, // el psy de los 90, algo más redondo
    acid:        { drive: 0.08, decayMul: 0.82, subMul: 0.95, clickMul: 1.22, startFreqMul: 1.04, boom: 0.30 }, // 909 seca con click marcado
    edm:         { drive: 0.12, decayMul: 1.05, subMul: 1.15, clickMul: 1.10, startFreqMul: 1.00, boom: 0.62 }, // big room: grande y con cuerpo
    breakbeat:   { drive: 0.10, decayMul: 0.88, subMul: 0.55, clickMul: 1.05, startFreqMul: 1.00, boom: 0.40 },
    jungle:      { drive: 0.15, decayMul: 0.80, subMul: 1.05, clickMul: 1.00, startFreqMul: 1.00, boom: 0.35 }, // kick de break sampleado, corto y crudo
    synthwave:   { drive: 0.08, decayMul: 1.00, subMul: 0.95, clickMul: 0.95, startFreqMul: 0.98, boom: 0.50 }, // LinnDrum: medio, con la cola controlada
    // Urbanos: aquí manda el sub y la cola, al revés que en los de club.
    // (2026-12-27: los subMul de ragga, breakbeat y los cinco urbanos estaban puestos cuando el sub caía a 22 Hz y no se oía. Ya va al
    // unísono con el golpe, en 45-60 Hz —trigger-kick.js—, y con aquellos valores el bombo se comía la mezcla: gunman, 18 dB sobre su caja.)
    hiphop:      { drive: 0.12, decayMul: 1.10, subMul: 0.60, clickMul: 0.85, startFreqMul: 0.95, boom: 0.70 }, // boom bap: cuerpo y cola media
    drill:       { drive: 0.22, decayMul: 1.25, subMul: 0.85, clickMul: 0.85, startFreqMul: 0.90, boom: 0.92 }, // 808 deslizante: gravísimo y largo
    reggaeton:   { drive: 0.15, decayMul: 1.05, subMul: 0.55, clickMul: 0.95, startFreqMul: 0.96, boom: 0.66 },
    // De banda: bombo ACÚSTICO. Poco sub y MUCHO click (el batiente del pedal), justo lo
    // contrario que un 808 — meterle sub a un bombo de rock es el error clásico.
    rock:        { drive: 0.05, decayMul: 0.90, subMul: 0.75, clickMul: 1.30, startFreqMul: 1.10, boom: 0.32 },
    punk:        { drive: 0.10, decayMul: 0.78, subMul: 0.70, clickMul: 1.35, startFreqMul: 1.12, boom: 0.26 }, // más seco y más rápido que el rock
    metal:       { drive: 0.18, decayMul: 0.65, subMul: 0.80, clickMul: 1.45, startFreqMul: 1.15, boom: 0.22 }, // doble pedal: cortísimo y todo click, o se emborrona
    funk:        { drive: 0.08, decayMul: 0.82, subMul: 0.90, clickMul: 1.20, startFreqMul: 1.05, boom: 0.35 }, // seco con pegada
    fusion:      { drive: 0.10, decayMul: 0.88, subMul: 1.00, clickMul: 1.12, startFreqMul: 1.02, boom: 0.44 }, // electro-funk: la pegada seca del funk con algo más de cuerpo de club (entre funk y deephouse)
    soul:        { drive: 0.06, decayMul: 0.95, subMul: 0.95, clickMul: 0.90, startFreqMul: 1.00, boom: 0.45 }, // redondo y cálido
    // RAGGAMUFFIN / dancehall DIGITAL (1985 en adelante): el kick no es el bombo blando
    // del roots reggae, es una caja de ritmos — corto, seco y medio, con click marcado.
    // Esa dureza digital ES el género: el riddim digital de 1985 se hizo con un teclado de juguete.
    raggamuffin: { drive: 0.06, decayMul: 0.74, subMul: 0.30, clickMul: 1.22, startFreqMul: 1.04, boom: 0.44 },
    reggae:      { drive: 0.05, decayMul: 1.05, subMul: 1.10, clickMul: 0.70, startFreqMul: 0.95, boom: 0.62 }, // profundo y sin click: el one drop pide peso, no ataque
    ska:         { drive: 0.06, decayMul: 0.80, subMul: 0.80, clickMul: 1.15, startFreqMul: 1.06, boom: 0.30 },
    jazz:        { drive: 0.00, decayMul: 0.85, subMul: 0.65, clickMul: 0.55, startFreqMul: 1.05, boom: 0.25 }, // bombo de escobillas: casi sin ataque, solo insinuado
    salsa:       { drive: 0.04, decayMul: 0.88, subMul: 0.80, clickMul: 1.10, startFreqMul: 1.05, boom: 0.34 },
    latin:       { drive: 0.04, decayMul: 0.92, subMul: 0.82, clickMul: 1.05, startFreqMul: 1.03, boom: 0.38 },
    pop:         { drive: 0.06, decayMul: 0.95, subMul: 1.05, clickMul: 1.05, startFreqMul: 1.00, boom: 0.50 }, // punchy y limpio
    country:     { drive: 0.04, decayMul: 0.90, subMul: 0.85, clickMul: 1.10, startFreqMul: 1.03, boom: 0.36 }, // seco, de banda (2026-10-27)
    gospel:      { drive: 0.05, decayMul: 0.95, subMul: 0.95, clickMul: 0.95, startFreqMul: 1.00, boom: 0.45 }, // redondo, como soul
    rnb:         { drive: 0.10, decayMul: 1.05, subMul: 1.10, clickMul: 0.85, startFreqMul: 0.96, boom: 0.62 }, // entre soul y hiphop: cuerpo y cola
    disco:       { drive: 0.06, decayMul: 0.92, subMul: 1.00, clickMul: 1.15, startFreqMul: 1.02, boom: 0.42 }, // four on the floor apretado, con click
    // ÉTNICOS (2026-07-27, auditoría de balkan/indian/gypsy/asiandub). Los cinco caían a
    // NEUTRAL, o sea al bombo genérico, y el informe de excelencia les daba 7-13 en
    // percusión. Aquí el "bombo" casi nunca es un bombo: es un tambor de mano o un
    // parche grave golpeado con la palma, y eso significa MUCHO menos sub y MÁS click de
    // membrana que cualquier kick occidental — justo lo contrario de un 808.
    balkan:      { drive: 0.10, decayMul: 0.70, subMul: 0.62, clickMul: 1.28, startFreqMul: 1.18, boom: 0.24 }, // tapan/davul: parche grande, seco, golpe de maza
    balkanbeats: { drive: 0.22, decayMul: 0.88, subMul: 0.95, clickMul: 1.10, startFreqMul: 1.02, boom: 0.52 }, // fusión: el tapan sobre un kit electrónico, con más cuerpo
    indian:      { drive: 0.04, decayMul: 0.72, subMul: 0.70, clickMul: 1.15, startFreqMul: 1.20, boom: 0.26 }, // bayan de tabla: afinado, con el glissando de la palma
    gypsyswing:  { drive: 0.02, decayMul: 0.80, subMul: 0.55, clickMul: 0.75, startFreqMul: 1.10, boom: 0.22 }, // manouche: casi no hay bombo, la percusión la lleva la pompe
    asiandub:    { drive: 0.26, decayMul: 1.18, subMul: 1.22, clickMul: 0.88, startFreqMul: 0.94, boom: 0.82 }, // dub: el sub ES el género; el más pesado de los cinco
    // +medieval y +world (2026-08-12), por la misma lógica del bloque: aquí tampoco hay un
    // bombo, hay un parche golpeado. Ninguno de los dos tenía entrada y caían al NEUTRAL.
    medieval:    { drive: 0.02, decayMul: 0.68, subMul: 0.55, clickMul: 1.30, startFreqMul: 1.22, boom: 0.20 }, // nakers/tabor: parche PEQUEÑO y seco, casi sin sub y muy agudo — el extremo opuesto del 808
    world:       { drive: 0.05, decayMul: 0.78, subMul: 0.72, clickMul: 1.18, startFreqMul: 1.12, boom: 0.30 }, // djembé: tambor de mano grande, más cuerpo que la tabla y menos maza que el tapan
    nativeamerican: { drive: 0.02, decayMul: 0.98, subMul: 0.70, clickMul: 1.00, startFreqMul: 1.02, boom: 0.36 }, // tambor de marco ceremonial: parche GRANDE golpeado con baqueta acolchada — más resonancia (cola) y menos click que el djembé, pero sigue sin ser un 808: el peso viene del parche, no del sub
    acustico:    { drive: 0.01, decayMul: 0.74, subMul: 0.65, clickMul: 1.20, startFreqMul: 1.10, boom: 0.28 }, // CAJÓN: caja de madera golpeada con la mano — su grave viene de la caja, no de un parche, y el golpe de tapa da el click. Cero drive: la dinámica es todo lo que tiene
    // Atmosféricos: el bombo apenas debe notarse como golpe.
    ambient:     { drive: 0.00, decayMul: 1.10, subMul: 0.85, clickMul: 0.40, startFreqMul: 0.95, boom: 0.35 },
    chillout:    { drive: 0.00, decayMul: 1.05, subMul: 0.95, clickMul: 0.60, startFreqMul: 0.98, boom: 0.45 },
    newage:      { drive: 0.00, decayMul: 1.12, subMul: 0.80, clickMul: 0.35, startFreqMul: 0.94, boom: 0.32 },
  };

  // Carácter idiomático por subgénero agresivo.
  //   distortion/noise/freqHz/decaySec → params del "industrialkick" del worklet.
  //   drive (0..1) → ganancia pre-saturación en la ruta nativa (tanh la acota, no explota el volumen).
  //   *Mul → ajustan la síntesis nativa (decay/sub/click/pitch inicial).
  const AGGRESSIVE = {
    hardtechno: { distortion: 0.90, noise: 0.32, freqHz: 172, decaySec: 0.22, drive: 0.92, decayMul: 1.25, subMul: 1.12, clickMul: 1.58, startFreqMul: 1.07 }, // AGRESIVIDAD #4 ("poco agresivo"): más filo y mordiente (distortion 0.82→0.90, drive 0.78→0.92, noise 0.28→0.32, click 1.45→1.58) hacia el kick distorsionado central de la escena dark (schranz/industrial). Todo va por el tanh del waveshaper (ACOTA la salida) → más armónicos sucios y pegada de batiente SIN subir el pico ni reventar el máster. subMul intacto (1.12) para conservar el peso grave: la distorsión añade filo arriba, no quita cuerpo.
    // INDUSTRIAL = el género del kick-máquina: debe ser AL MENOS tan brutal como hardtechno
    // (estaba más blando: dist 0.85/drive 0.75 vs 0.90/0.92 — al revés de la estética).
    // "Se satura y no suena salvaje": la agresividad tiene que venir de AQUÍ (tanh por voz,
    // acotado, transiente intacto), no del soft-clip del máster (sopa). Subidos dist/drive/
    // click/noise; subMul se mantiene para conservar el peso grave.
    // ÓRBITA (2026-10-28, «más hard, más techno»): su kit pide 'industrialkick' pero sin fila
    // aquí el worklet salía con el carácter neutro — el bombo de un género de club a 128-144
    // sonaba a parche redondo. Entre dark y hardtechno: más sub y cola que hardtechno (el
    // viaje rueda por debajo) y menos filo (el click no tiene que rasgar el colchón).
    orbita:     { distortion: 0.80, noise: 0.24, freqHz: 165, decaySec: 0.24, drive: 0.80, decayMul: 1.30, subMul: 1.18, clickMul: 1.35, startFreqMul: 1.05 },
    industrial: { distortion: 0.94, noise: 0.45, freqHz: 175, decaySec: 0.20, drive: 0.95, decayMul: 1.25, subMul: 1.05, clickMul: 1.60, startFreqMul: 1.08 },
    gabber:     { distortion: 0.95, noise: 0.25, freqHz: 200, decaySec: 0.17, drive: 0.90, decayMul: 0.95, subMul: 0.85, clickMul: 1.50, startFreqMul: 1.25 },
    hardcore:   { distortion: 0.90, noise: 0.25, freqHz: 190, decaySec: 0.17, drive: 0.85, decayMul: 0.95, subMul: 0.85, clickMul: 1.50, startFreqMul: 1.20 },
    // DARK (2026-12-12, «y dale al bombo»): era todo sub y cola (casi toda su energía en 31 Hz; en altavoces normales no
    // se oía el golpe). Más clic y arranque más alto, menos sub y cola más corta: que pegue, sin llegar al filo de industrial.
    dark:       { distortion: 0.60, noise: 0.18, freqHz: 165, decaySec: 0.17, drive: 0.70, decayMul: 0.85, subMul: 1.05, clickMul: 1.55, startFreqMul: 1.08 },   // cola 0,22/1,10 → 0,17/0,85 (12-12 noche): a 135 BPM el cuerpo del bombo duraba media negra y tapaba el contratiempo del bajo
  };

  // EL BOMBO DE GABBER ES UNA NOTA (2026-10-29, carta de idioma de los duros, punto 5). El kit
  // 'gabber' (dueño: el kit del género, AUTO_COMPOSER_GENRE_DRUM_PRESETS) se aplicaba y no sonaba:
  // triggerKick solo miraba el GÉNERO y disparaba el industrialkick de siempre — barrido lineal a
  // 35 Hz fijos y cola de ~70 ms, un golpe seco. El de Rotterdam es un 909 saturado hasta que su
  // cola se oye como un tono: cae rápido a una nota (la tónica, aquí entre 45 y 90 Hz para que la
  // distorsión la haga audible y no quede en sótano), la SOSTIENE casi toda la negra y se apaga
  // justo antes del siguiente golpe. Vale para cualquier género que pida ese kit (gabber, hardcore
  // y la cara de digital hardcore de hardtechno).
  const TONO_GABBER = {
    sostenido: 0.62,        // fracción del golpe que se queda sonando como nota (0 = industrialkick seco)
    colaEnNegras: 0.82,     // la cola llena el 82 % de la negra: deja aire para el ataque siguiente
    colaMinSec: 0.16,       // uptempo a 200+: aún se oye nota
    colaMaxSec: 0.34,       // hardcore a 155: no se convierte en bajo
    tonoMinHz: 45,          // por debajo la nota no se oye ni saturada: sube una octava
    caidaSec: 0.016,        // constante del barrido de tono: el «golpe» del 909
  };

  // EL BOMBO DE HARDSTYLE (2026-11-23, «¿y electrónicos club?… dales a todo»). La cara edm:hardstyle tocaba el bombo
  // de big room de la fila de edm: limpio y redondo. El de hardstyle es su instrumento principal: un golpe con chasquido
  // y una COLA distorsionada y afinada que suena a nota (la «patada» que hace de bajo), más larga que la del gabber
  // —a 150 BPM llena casi toda la negra— y menos rota. Misma maquinaria que el gabber (la cola como nota, `tonoGabber`)
  // con su propia fila y su propio largo.
  const CARAS_CON_BOMBO_DE_HARDSTYLE = new Set(['edm:hardstyle']);
  const HARDSTYLE = { distortion: 0.78, noise: 0.1, freqHz: 180, decaySec: 0.3, drive: 0.78, decayMul: 1.1, subMul: 1.1, clickMul: 1.35, startFreqMul: 1.12 };
  const TONO_HARDSTYLE = { sostenido: 0.72, colaEnNegras: 0.9, colaMinSec: 0.22, colaMaxSec: 0.42, tonoMinHz: 45, caidaSec: 0.02 };
  function esCaraDeHardstyle(genero) {
    const receta = typeof root.getActiveSongRecipe === 'function' ? root.getActiveSongRecipe() : null;
    return Boolean(receta && receta.name && CARAS_CON_BOMBO_DE_HARDSTYLE.has(genero + ':' + String(receta.name).toLowerCase()));
  }
  function tonoHardstyleDelTempo() {
    const stateRef = (typeof state !== 'undefined' && state) ? state : (root.state || {});
    const bpm = Number(stateRef.bpm) > 0 ? Number(stateRef.bpm) : 150;
    const cola = clamp(TONO_HARDSTYLE.colaEnNegras * 60 / bpm, TONO_HARDSTYLE.colaMinSec, TONO_HARDSTYLE.colaMaxSec);
    return { sostenido: TONO_HARDSTYLE.sostenido, colaSec: cola, tonoMinHz: TONO_HARDSTYLE.tonoMinHz, caidaSec: TONO_HARDSTYLE.caidaSec };
  }

  function presetDelBombo() {
    const stateRef = (typeof state !== 'undefined' && state) ? state : (root.state || {});
    return String((stateRef.drumSounds && stateRef.drumSounds.kick && stateRef.drumSounds.kick.preset) || '');
  }

  function tonoGabberDelTempo() {
    const stateRef = (typeof state !== 'undefined' && state) ? state : (root.state || {});
    const bpm = Number(stateRef.bpm) > 0 ? Number(stateRef.bpm) : 180;
    const cola = clamp(TONO_GABBER.colaEnNegras * 60 / bpm, TONO_GABBER.colaMinSec, TONO_GABBER.colaMaxSec);
    return { sostenido: TONO_GABBER.sostenido, colaSec: cola, tonoMinHz: TONO_GABBER.tonoMinHz, caidaSec: TONO_GABBER.caidaSec };
  }

  function jitter(base, amount) { return base * (1 + (AzarDeAudio.tirar() * 2 - 1) * amount); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  // VARIANTE POR CANCIÓN (reroll fija state.autoComposerSongVariant 0..3): da a cada tema
  // un KICK de tipo distinto sin cambiar de género. Multiplicadores sobre el carácter:
  //   0 base · 1 distorted/largo · 2 punchy/clicky corto · 3 deep/909 largo.
  const KICK_VARIANTS = [
    { dist: 1.0, drive: 1.0, decayMul: 1.0,  decaySec: 1.0,  subMul: 1.0,  clickMul: 1.0,  startFreqMul: 1.0,  freqHz: 1.0 },
    { dist: 1.35, drive: 1.3, decayMul: 1.35, decaySec: 1.3,  subMul: 1.0,  clickMul: 0.8,  startFreqMul: 1.0,  freqHz: 1.0 },
    { dist: 0.85, drive: 0.85, decayMul: 0.7,  decaySec: 0.72, subMul: 0.92, clickMul: 1.4,  startFreqMul: 1.06, freqHz: 1.0 },
    { dist: 1.1, drive: 1.1, decayMul: 1.5,  decaySec: 1.4,  subMul: 1.3,  clickMul: 0.85, startFreqMul: 0.88, freqHz: 0.92 },
  ];
  function applyKickVariant(character) {
    const stateRef = (typeof state !== 'undefined' && state) ? state : (root.state || {});
    const idx = Number(stateRef.autoComposerSongVariant);
    if (!Number.isFinite(idx) || idx < 0) return character;
    // En la familia del techno el bombo es de la canción, no uno de cuatro (base-compuesta.js, 12-27).
    const v = root.BaseCompuesta?.bombo?.(stateRef.autoComposerGenre) || KICK_VARIANTS[idx % KICK_VARIANTS.length];
    if (!v) return character;
    if (character.distortion != null) character.distortion = clamp(character.distortion * v.dist, 0, 1);
    if (character.drive != null) character.drive = clamp(character.drive * v.drive, 0, 1.2);
    if (character.decayMul != null) character.decayMul *= v.decayMul;
    if (character.decaySec != null) character.decaySec = clamp(character.decaySec * v.decaySec, 0.06, 0.6);
    if (character.subMul != null) character.subMul *= v.subMul;
    if (character.clickMul != null) character.clickMul *= v.clickMul;
    if (character.startFreqMul != null) character.startFreqMul *= v.startFreqMul;
    if (character.freqHz != null) character.freqHz *= v.freqHz;
    return character;
  }

  function getKickCharacter(genre) {
    if (root.KICK_CHARACTER_ENABLED === false) return NEUTRAL;
    const key = String(genre || '').toLowerCase();

    // Géneros agresivos → kick industrial distorsionado (ruta worklet "industrialkick").
    // Con el kit 'gabber' el bombo es el de gabber aunque el género no tenga fila propia.
    const kitGabber = presetDelBombo() === 'gabber';
    const hardstyle = !AGGRESSIVE[key] && !kitGabber && esCaraDeHardstyle(key);
    const aggressive = AGGRESSIVE[key] || (kitGabber ? AGGRESSIVE.gabber : null) || (hardstyle ? HARDSTYLE : null);
    if (aggressive) {
      // LA CARA DURA QUE PIDE UN BOMBO LIMPIO (2026-11-20, mismo agujero que el resto): dark «ritual» (acústico), «vacío»
      // (minimal), industrial «machine-techno» (909)… sonaban con el industrial del género. Sigue por esta ruta —es su
      // género— pero con la mitad de distorsión y de ruido y la cola y el clic de su bombo.
      const presetDeLaCara = presetDelBombo();
      const bomboLimpio = !kitGabber && /^(909|808|minimal|acoustic)$/.test(presetDeLaCara)
        && (((root.AUTO_COMPOSER_GENRE_DRUM_PRESETS || {})[key]) || {}).kick !== presetDeLaCara;
      const matizLimpio = bomboLimpio ? MATIZ_DEL_BOMBO_DE_LA_CARA[presetDeLaCara] : null;
      const sucio = matizLimpio ? 0.5 : 1;
      // Variación idiomática hit-a-hit para que no suene mecánico.
      return applyKickVariant({
        industrial: true,
        distortion: clamp(jitter(aggressive.distortion * sucio, 0.10), 0, 1),
        noise: clamp(jitter(aggressive.noise * sucio, 0.15), 0, 1),
        freqHz: jitter(aggressive.freqHz, 0.06),
        decaySec: clamp(jitter(aggressive.decaySec * (matizLimpio ? matizLimpio.decayMul : 1), 0.12), 0.08, 0.5),
        drive: clamp(jitter(aggressive.drive * sucio, 0.12), 0, 1),
        decayMul: aggressive.decayMul * (matizLimpio ? matizLimpio.decayMul : 1),
        subMul: aggressive.subMul * (matizLimpio ? matizLimpio.subMul : 1),
        clickMul: aggressive.clickMul * (matizLimpio ? matizLimpio.clickMul : 1),
        startFreqMul: aggressive.startFreqMul * (matizLimpio ? matizLimpio.startFreqMul : 1),
        boom: null,
        tonoGabber: kitGabber ? tonoGabberDelTempo() : (hardstyle ? tonoHardstyleDelTempo() : null),
      });
    }

    // Géneros de kick limpio con carácter tímbrico (808/seco/punchy) → kick normal
    // con boom y multiplicadores propios; jitter leve en el drive.
    const tonal = (key === 'techno' && TONAL_POR_BOMBO_DE_TECHNO[presetDelBombo()]) || (key === 'techno' ? TONAL[key] : matizarConElBombo(key, TONAL[key]));
    if (tonal) {
      return applyKickVariant({
        industrial: false, distortion: 0, noise: 0, freqHz: 160, decaySec: 0.18,
        drive: clamp(jitter(tonal.drive, 0.20), 0, 1),
        decayMul: tonal.decayMul,
        subMul: tonal.subMul,
        clickMul: tonal.clickMul,
        startFreqMul: tonal.startFreqMul,
        boom: tonal.boom,
      });
    }

    return NEUTRAL;
  }

  root.getKickCharacter = getKickCharacter;
  root.KICK_CHARACTER = { NEUTRAL, AGGRESSIVE, TONAL, TONO_GABBER };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getKickCharacter, NEUTRAL, AGGRESSIVE, TONAL, TONO_GABBER };
  }
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[KickCharacter] Módulo cargado');
})(typeof window !== 'undefined' ? window : globalThis);
