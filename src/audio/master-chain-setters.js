// Setters del master chain (drive/fuzz/ceiling/mono/soft-clip/EQ). Migrados VERBATIM del monolito
// app.js (lote 136). MUTAN parámetros de nodos del master (Familia 2 audio-crítica): no cambian la
// LÓGICA, solo se reubican → ponen el nodo al MISMO valor calculado que antes (idénticos por
// construcción; riesgo único = una dep que no resuelva, descartado por grep + arranque + escucha final).
// Deps globales (runtime, vía global lexical scope / window): los nodos let top-level de app.js
// (driveNode, masterFuzzNode, masterLimiter, masterCeilingCompressor, masterSoftClipper,
// masterSafetyTrim, masterStereoOutGain, masterMonoOutGain), audioCtx, state, clamp,
// makeDistortionCurve/makeMasterSoftClipCurve (src/), updateMasterPostToneShaping,
// reconnectMasterToneChain, applyMasterEqPreset, window.MasterChain.
(function () {
  "use strict";

  // Soft-clip del master según estado del AutoDJ (curva + trim de seguridad con rampa).
  function applyAutoDjSoftClipSettings() {
    if (!masterSoftClipper) return;
    const active = Boolean(state.autoComposerEnabled && state.autoComposerSoftClipEnabled);
    const cantidadPedida = Number(state.autoComposerSoftClipAmount);   // 0 es un valor del deslizador, no un hueco
    const amount = active ? clamp(Number.isFinite(cantidadPedida) ? cantidadPedida : 0.58, 0, 1) : 0.18;
    masterSoftClipper.curve = makeMasterSoftClipCurve(amount);
    if (masterSafetyTrim && audioCtx) {
      const targetTrim = active ? clamp(1 - amount * 0.22, 0.76, 1) : 1;
      masterSafetyTrim.gain.setTargetAtTime(targetTrim, audioCtx.currentTime, active ? 0.05 : 0.08);
    }
  }

  // CUÁNTA SUCIEDAD ADMITE CADA GÉNERO (07-27, "no sale nítido cristalino, parece sucio,
  // apagado, a veces saturado"). MEDIDO, no supuesto: aplicando las curvas reales de la
  // cadena drive→fuzz a una senoide a −3 dBFS, la distorsión armónica que el máster añadía
  // era del 11.8% en classical, 12.8% en jazz y 24% en punk. Para referencia, la saturación
  // de cinta de un máster comercial ronda el 1-3%; un 12% es un pedal de fuzz suave. Eso
  // emborrona los transitorios (= "apagado") y ensucia el grave (= "sucio"), y la escala
  // global de 0.6 no podía arreglarlo porque trata igual a una orquesta que a un punk.
  //
  // El factor es POR GÉNERO porque la suciedad no es un defecto en todos: en punk, grunge,
  // industrial o trap es el sonido. Lo que no tiene defensa es un cuarteto de cuerda con
  // 12% de THD. Los valores dejan a los acústicos en ~3-4% (transparente con cuerpo) y a
  // los sucios de verdad casi intactos.
  // Reversión total: window.MASTER_DIRT_BY_GENRE = false.
  const SUCIEDAD_TOLERADA = {
    // Acústicos, orquestales y ambientales: la nitidez ES el género.
    classical: 0.30, orchestral: 0.30, cinematic: 0.32, newage: 0.30, ambient: 0.30,
    sueno: 0.30, ingravidez: 0.30, orbita: 0.50 /* 0.32→0.50 el 10-28: es club, no cámara */, nativeamerican: 0.32, chillout: 0.34,
    // medieval y palimpsesto faltaban (auditoría 08-03) y un género sin entrada se queda en
    // 1.0 — el MÁXIMO, empatado con grunge y gabber. Medido: los dos llevaban 6,7× la
    // distorsión de máster de classical, y más que techno, industrial, lofi o rock. En
    // palimpsesto era además autocontradictorio: su cadena de mastering declara compBase
    // 0.16, la más baja de la tabla, "porque la compresión aplastaría la diferencia de
    // velocity entre un motivo sano y uno decayendo, que es media identidad del género".
    // medieval con laúd y flauta y palimpsesto con sus colas van con los acústicos.
    medieval: 0.32, palimpsesto: 0.30,
    // acustico faltaba (auditoría 08-31): mismo patrón que medieval/palimpsesto — sin fila
    // caía al 1.0 por defecto, la suciedad de gabber para una banda folk de guitarra de
    // palo y sala pequeña de madera. Su identidad es el máster LIMPIO: va con classical/
    // newage (0.30), con un pelo más de cuerpo porque hay púa y madera, no cuerda frotada.
    acustico: 0.32,
    jazz: 0.34, bossanova: 0.34, celtic: 0.34, arabic: 0.36, indian: 0.36,
    flamenco: 0.36, gypsyswing: 0.38, balkan: 0.38, world: 0.40, soul: 0.42,
    salsa: 0.42, latin: 0.42, balkanbeats: 0.45, reggae: 0.45, ska: 0.48,
    // Electrónicos: algo de saturación da cuerpo, pero no 17%.
    house: 0.55, deephouse: 0.55, techhouse: 0.55, minimal: 0.55, techno: 0.45,
    trance: 0.55, edm: 0.60, synthwave: 0.55, psytrance: 0.60, goa: 0.60,
    drumandbass: 0.65, jungle: 0.65, breakbeat: 0.65, asiandub: 0.55,
    // FUSIÓN (2026-08-28, informe de excelencia: dimensión timbre 18/100). Sin fila caía
    // al 1.0 por defecto — el MÁXIMO, empatada con grunge y gabber — y su drive es 8, el
    // más alto del catálogo. O sea que el género con instrumentos REALES encima (cello,
    // metales, clavinet) llevaba la distorsión de máster de un disco de hardcore. Eso
    // emborrona los transitorios, que es exactamente lo que se oía como "le falta
    // agresividad": el problema no era poca caña, era demasiada pasta encima del golpe.
    // 0.65 la deja con sus vecinas de referencia (breakbeat y dnb son el big beat británico),
    // que es de donde viene el género.
    fusion: 0.65,
    // Sucios por definición: aquí la distorsión es la firma, se toca lo mínimo.
    punk: 0.95, hardrock: 0.95, grunge: 1.0, rock: 0.85, funkrock: 0.85,
    // LA CAJA DEL RAGGA Y EL HARD TECHNO, SUCIOS (2026-12-27, el usuario: «la caja suena un poco sucia… techno, hard techno
    // también»). Medido en tres canciones con el factor a la mitad: la cresta sube 0,5-0,9 dB y el volumen baja 1; el ragga
    // pasa a la altura del reggae, que es el mismo sound system, y el hard techno conserva su mugre en el rumble.
    industrial: 1.0, hardtechno: 0.6, gabber: 1.0, hardcore: 1.0, dark: 0.9,
    trap: 0.85, dubstep: 0.9, raggamuffin: 0.45, lofi: 1.0, dub: 0.7, funk: 0.6,
    metal: 1.0, drill: 0.85, acid: 0.7,
    // Resto (heredan su drive de la familia vía _base, pero el factor va por NOMBRE).
    hiphop: 0.7, reggaeton: 0.6, afrobeats: 0.45, pop: 0.50, blues: 0.55, mixed: 0.60,
  };

  function factorDeSuciedad() {
    const genero = (typeof state !== "undefined" && state) ? String(state.autoComposerGenre || "").toLowerCase() : "";
    // GÉNERO VIRTUAL (2026-08-25): órbita y sueño llegan como 'ingravidez' → sus filas
    // (orbita 0.32, algo más de suciedad tolerada que el 0.30 ambiental) eran
    // inalcanzables. Mismo helper que artistic-director.
    const claveVirtualDirt = (typeof window.claveGeneroVirtual === "function")
      ? window.claveGeneroVirtual(SUCIEDAD_TOLERADA, genero) : genero;
    const factor = SUCIEDAD_TOLERADA[claveVirtualDirt] !== undefined
      ? SUCIEDAD_TOLERADA[claveVirtualDirt] : SUCIEDAD_TOLERADA[genero];
    // Un género sin entrada mantiene el comportamiento anterior: esto no baja el listón a
    // ciegas, solo donde se ha decidido cuánta suciedad corresponde.
    // TOPE PARA EL A/B DE OÍDO (2026-10-04, el usuario: "¿se oye la música un poco sucia, distorsionada,
    // los graves? en móvil más: gabber, techno, hard-techno, industrial"). window.SUCIEDAD_MAXIMA (0..1)
    // acota el factor de TODOS los géneros; sin él, la tabla manda como siempre.
    const tope = Number(window.SUCIEDAD_MAXIMA);
    const delGenero = Number.isFinite(factor) ? factor : 1;
    return Number.isFinite(tope) && tope >= 0 ? Math.min(delGenero, tope) : delGenero;
  }

  // EL CARÁCTER DE SATURACIÓN POR GÉNERO, QUE SE CALCULABA Y SE TIRABA (2026-08-03).
  // `AUTO_COMPOSER_TONE_PROFILES[genero].saturationType` está declarado para 40 géneros
  // —tube, tape, fuzz, transistor, soft— y NADIE lo leía: los únicos usos fuera de su
  // propia definición eran un valor por defecto y un comentario. El informe de excelencia
  // lo lista como "declarado pero no suena". Los 65 géneros compartían la MISMA curva de
  // saturación (el arctan de makeDistortionCurve), así que un metal y un nocturno de piano
  // se ensuciaban exactamente igual: el color de la distorsión es la mitad del carácter de
  // una producción, y estaba escrito sin llegar al altavoz.
  //
  // El puente al catálogo de curvas que ya existía (insert-curves.js):
  //   soft       → softclip   la curva ACTUAL. Los géneros limpios no cambian de sonido.
  //   tube       → tanh       redonda y simétrica: comprime el pico sin astillarlo (válvula)
  //   tape       → tanh       misma familia, y el drive llega ya bajo en esos géneros
  //   transistor → hardclip   recorte de estado sólido, más anguloso
  //   fuzz       → hardclip   armónicos impares a saco (metal, hardtechno, dubstep)
  //
  // OVERSAMPLE ATADO AL TIPO: hardclip genera armónicos muy por encima de Nyquist y a 2x
  // aliasa —el mismo fallo que ya costó el "suena sucio en móvil" del limitador—, así que
  // las curvas duras piden 4x. En móvil real se queda en 2x: 4x en serie con todo el
  // máster es un lujo que el teléfono no paga (mismo criterio que el fuzz, más abajo).
  // HARDCLIP FUERA DEL MÁSTER (2026-08-04, oído en radio: "hardtechno se ensucia y satura
  // cuando suenan varios instrumentos"). Física elemental que este cambio ignoró al nacer:
  // el clip duro sobre una MEZCLA densa genera intermodulación — cada par de frecuencias
  // pare sumas y diferencias no armónicas, y con cinco instrumentos eso es barro, no
  // agresividad. Por eso los másters reales saturan suave (tanh) y el clip duro vive por
  // PISTA o como limitador de picos con oversampling alto. El carácter por género se
  // conserva, pero por CANTIDAD de tanh, no por forma: fuzz empuja ×1.35 el drive,
  // transistor ×1.1, tube/tape la curva redonda de siempre. Diferenciación sin IMD.
  const CURVA_POR_CARACTER = {
    soft: 'softclip', tube: 'tanh', tape: 'tanh', transistor: 'tanh', fuzz: 'tanh',
  };
  const EMPUJE_POR_CARACTER = { fuzz: 1.35, transistor: 1.1 };
  function caracterDeSaturacion() {
    try {
      const generoCrudo = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
      const perfiles = window.AUTO_COMPOSER_TONE_PROFILES || {};
      const tiposPorGenero = window.AUTO_COMPOSER_GENRE_SATURATION_TYPES || {};
      // GÉNERO VIRTUAL (2026-08-25): mismo cinturón que factorDeSuciedad(), diez líneas
      // más arriba — se quedó sin él. órbita y sueño llegan aquí como 'ingravidez', así que
      // la fila `orbita: "tape"` (tanh) era inalcanzable y órbita saturaba con el "soft"
      // (softclip) de ingravidez. Se consulta contra las DOS tablas: la clave virtual vale
      // si cualquiera de ellas le dedica una fila.
      const genero = (typeof window.claveGeneroVirtual === 'function')
        ? window.claveGeneroVirtual(perfiles[generoCrudo] ? perfiles : tiposPorGenero, generoCrudo)
        : generoCrudo;
      // FALLBACK A LA TABLA DIRECTA (2026-08-13, triaje F0 "declarado pero no suena"):
      // 14 géneros (pop/metal/synthwave/psytrance/gabber/hiphop…) entran en
      // TONE_PROFILES por Object.assign en app.js DESPUÉS del builder y se saltan el
      // post-procesado que estampa saturationType — metal declarado "fuzz" sonaba al
      // softclip neutro. La tabla gana aquí su consumidor directo.
      const tipo = String((perfiles[genero] || {}).saturationType
        || tiposPorGenero[genero] || '').toLowerCase();
      return { curva: CURVA_POR_CARACTER[tipo] || 'softclip', empuje: EMPUJE_POR_CARACTER[tipo] || 1 };
    } catch (_e) { return { curva: 'softclip', empuje: 1 }; }
  }

  // Drive del master (curva de distorsión + oversample según el carácter).
  function setDrive(amount) {
    if (!driveNode) return;
    // Escala global del drive del máster (live-tunable vía window.MASTER_DRIVE_SCALE).
    // El drive por género llega a 5-16/30 y, acumulado con fuzz + soft-clip + compresores,
    // ensuciaba/saturaba el grave y la mezcla en TODOS los géneros. Atenuar aquí limpia en
    // UN solo punto (captura género/blend/mood/manual) y es reversible (=1 restaura el viejo).
    const driveScale = Number.isFinite(Number(window.MASTER_DRIVE_SCALE)) ? Number(window.MASTER_DRIVE_SCALE) : 0.6;
    const caracter = caracterDeSaturacion();
    // ATENUACIÓN POR NYQUIST TAMBIÉN AQUÍ (2026-09-01, dump del usuario a 24 kHz: "sigue
    // sucio"). La cadena de mastering ya bajaba el soft-clip cuando el render pierde ancho
    // de banda —un waveshaper genera armónicos muy por encima de la señal y lo que pasa de
    // Nyquist se refleja hacia abajo como suciedad—, pero el drive del máster, que en los
    // géneros duros es el más caliente de los dos, se quedaba fuera. Es la red que NO cuesta
    // CPU, y a 24 kHz (donde el alias cae en 1 kHz, el centro del oído) es la única que
    // queda, porque a esa altura la escalera de calidad ya ha apagado el sobremuestreo.
    const nyquist = (typeof window.factorSaturacionPorNyquist === 'function')
      ? window.factorSaturacionPorNyquist() : 1;
    const driveEfectivo = Math.max(0, Number(amount) || 0) * driveScale * factorDeSuciedad() * caracter.empuje * nyquist;
    // El default sigue por la ruta de siempre: mismo código, mismo sonido, cero riesgo
    // para los géneros limpios (que son la mayoría de los acústicos y atmosféricos).
    // EL OVERSAMPLE LO MANDA LA POLÍTICA CENTRAL, NO ESTE SETTER (2026-09-01, del oído del
    // usuario: "en los géneros fuertes se oye sucio y embarrado", en la radio del móvil).
    // Aquí se clavaba "2x" en cada llamada —y esto corre por compás—, así que pisaba el
    // 'none' que la escalera de calidad acababa de poner al degradar el render. El lazo se
    // cerraba solo: se seguía pagando la CPU del sobremuestreo, el render seguía apretado,
    // el trinquete bajaba el sample rate a 24 kHz… y a 24 kHz el alias del tanh cae en
    // 1 kHz, el centro del oído. Lo peor de las dos opciones a la vez.
    if (caracter.curva === 'softclip' || typeof window.getInsertCurve !== 'function') {
      driveNode.curve = makeDistortionCurve(driveEfectivo);
      if (typeof window.aplicarOversampleSaturador === 'function') window.aplicarOversampleSaturador(driveNode);
      else driveNode.oversample = "2x";
      return;
    }
    driveNode.curve = curvaDeCaracterNormalizada(caracter.curva, driveEfectivo);
    if (typeof window.aplicarOversampleSaturador === 'function') window.aplicarOversampleSaturador(driveNode);
    else driveNode.oversample = "2x";
  }

  // CAMBIAR DE CURVA NO PUEDE SER CAMBIAR DE VOLUMEN (medido antes de conectar nada).
  // Las tres curvas del catálogo no son intercambiables tal cual: al mismo drive, el
  // softclip del máster topa en |y| = 0.34 y tanh/hardclip llegan a 1.0 — enchufarlas
  // directamente TRIPLICABA el nivel de salida del máster. Eso no se oye como carácter,
  // se oye como un salto de volumen que revienta el limitador, y es el error que este
  // repo ya ha pagado varias veces. Además el hardclip crudo a drive 6 recorta TODO
  // desde x=0.25: destrucción, no color.
  //
  // Así que se normaliza en dos ejes, para que lo único que cambie sea el TIMBRE:
  //   1. el drive de entrada se reescala por tipo (el hardclip satura muchísimo antes),
  //   2. la curva se escala al mismo techo que tendría el softclip a ese drive.
  // Cacheada por (tipo, drive) porque genera un Float32Array de 1024.
  const ESCALA_DRIVE_POR_CURVA = { tanh: 0.5, hardclip: 0.25 };
  const cacheCurvasCaracter = new Map();
  function curvaDeCaracterNormalizada(tipo, driveEfectivo) {
    const bucket = Math.round(driveEfectivo * 20) / 20;
    const clave = tipo + '@' + bucket;
    const cacheada = cacheCurvasCaracter.get(clave);
    if (cacheada) return cacheada;
    const referencia = makeDistortionCurve(bucket);
    const cruda = window.getInsertCurve(tipo, bucket * (ESCALA_DRIVE_POR_CURVA[tipo] || 1));
    if (!referencia || !cruda || referencia.length !== cruda.length) return referencia;
    let techoRef = 0, techoCrudo = 0;
    for (let i = 0; i < referencia.length; i += 1) {
      const r = Math.abs(referencia[i]); if (r > techoRef) techoRef = r;
      const c = Math.abs(cruda[i]); if (c > techoCrudo) techoCrudo = c;
    }
    if (!(techoCrudo > 0)) return referencia;
    const compensacion = techoRef / techoCrudo;
    const normalizada = new Float32Array(cruda.length);
    for (let i = 0; i < cruda.length; i += 1) normalizada[i] = cruda[i] * compensacion;
    if (cacheCurvasCaracter.size > 128) cacheCurvasCaracter.clear();
    cacheCurvasCaracter.set(clave, normalizada);
    return normalizada;
  }

  // Techo de salida del master (limiter + threshold del compresor de techo).
  function setMasterCeiling(amount) {
    if (!masterLimiter) return;
    const ceiling = Math.max(0.88, Math.min(1.1, Number(amount) || 1.0));  // FIX: Mínimo subido a 0.88, max a 1.1
    // Techo final de salida - más cerca de unity para más volumen
    masterLimiter.gain.value = ceiling;
    if (!masterCeilingCompressor) return;
    // Map 0.75..1.0 -> threshold aprox -4dB..-0.5dB (casi transparente)
    const norm = (ceiling - 0.75) / 0.25;
    masterCeilingCompressor.threshold.value = -4 + norm * 3.5;  // Más permisivo
  }

  // Fuzz del master (curva agresiva + oversample 4x + re-shape post-tono).
  function setMasterFuzz(amount) {
    if (!masterFuzzNode) return;
    // Mismo factor por género que el drive: son las DOS etapas de la misma cadena y
    // limpiar solo una deja la mitad del problema (medido: en classical el drive aportaba
    // 9.6% de THD y el fuzz 2.1%, pero en punk el fuzz pesa mucho más).
    const intensity = Math.max(0, amount) * factorDeSuciedad();
    masterFuzzNode.curve = makeDistortionCurve(intensity * 35); // bajado *55→*35: el fuzz del máster saturaba el grave en todos los géneros (incluido el fuzz por-género)
    // El WaveShaper del fuzz corre a Nx el sample-rate internamente, EN SERIE con todo el
    // máster (cada muestra). 4x en el móvil real es un lujo caro. El disfraz de escritorio
    // ponía IS_MOBILE_DEVICE=false → esta versión (que pisa a la de master-chain.js) dejaba
    // 4x fijo en el teléfono. A prueba del disfraz vía __NGM_REAL_MOBILE / HONEST_MOBILE_MODE.
    // EXCEPCIÓN (07-24, "en móvil industrial/hardtechno suenan sucios los graves"): a 2x, un
    // fuzz muy drivado ALIASA (basura no armónica en el grave = "sucio"), y esos géneros son
    // justo los de más drive/fuzz. Para ellos volvemos a 4x — es UN nodo, y el grave limpio
    // lo vale; el resto de géneros siguen a 2x por perf. Reversión: MASTER_FUZZ_HEAVY_4X=false.
    const enMovilReal = window.__NGM_REAL_MOBILE === true || window.HONEST_MOBILE_MODE === true;
    const generoActual = (typeof state !== "undefined" && state) ? String(state.autoComposerGenre || "").toLowerCase() : "";
    const generosMuyDrivados = new Set(["industrial", "hardtechno", "hardcore", "gabber", "dark", "schranz"]);
    const heavy4xActivo = generosMuyDrivados.has(generoActual);
    // Su preferencia (4x en los muy drivados) la respeta la política central mientras haya
    // CPU; si la radio degrada, gana el 'none' — antes este setter lo pisaba cada compás.
    const preferidoFuzz = (enMovilReal && !heavy4xActivo) ? "2x" : "4x";
    if (typeof window.aplicarOversampleSaturador === 'function') window.aplicarOversampleSaturador(masterFuzzNode, preferidoFuzz);
    else masterFuzzNode.oversample = preferidoFuzz;
    updateMasterPostToneShaping();
  }

  // Refleja el estado de la EQ del master en su botón.
  function refreshMasterEqToggleButton() {
    const btn = document.getElementById("masterEqToggleBtn");
    if (!btn) return;
    btn.textContent = state.masterEqEnabled ? "EQ activa" : "EQ inactiva";
    btn.classList.toggle("active", state.masterEqEnabled);
    btn.setAttribute("aria-pressed", state.masterEqEnabled ? "true" : "false");
  }

  // Activa/desactiva la EQ del master (reconecta la cadena de tono + UI).
  function setMasterEqEnabled(enabled) {
    state.masterEqEnabled = Boolean(enabled);
    reconnectMasterToneChain({ siCambia: true }); // solo si cambia: en caliente podía dejar un bloque sin señal (02-10)
    refreshMasterEqToggleButton();
  }

  // Aplica el preset de auto-EQ según el viewport (delega en MasterChain; fallback por ancho).
  function applyAutoEqPresetForViewport() {
    if (!window.MasterChain?.applyAutoEqPresetForViewport) {
      // Fallback mínimo si el módulo no está
      applyMasterEqPreset(window.innerWidth <= 390 ? "tiny" : "mobile");
      return;
    }
    return window.MasterChain.applyAutoEqPresetForViewport();
  }

  // Mono check: enruta la salida a la suma mono (o estéreo) + UI.
  function setMonoCheck(enabled) {
    const active = Boolean(enabled);
    state.masterMonoCheck = active;
    if (masterStereoOutGain && masterMonoOutGain) {
      // Fundido corto entre estéreo y mono (02-10): de golpe sonaba un clic en toda la mezcla.
      const ctx = typeof audioCtx !== "undefined" ? audioCtx : null;
      const ahora = ctx && ctx.state === "running" ? ctx.currentTime : null;
      if (ahora !== null) {
        masterStereoOutGain.gain.setTargetAtTime(active ? 0 : 1, ahora, 0.015);
        masterMonoOutGain.gain.setTargetAtTime(active ? 1 : 0, ahora, 0.015);
      } else {
        masterStereoOutGain.gain.value = active ? 0 : 1;
        masterMonoOutGain.gain.value = active ? 1 : 0;
      }
    }
    const btn = document.getElementById("monoCheckBtn");
    if (btn) {
      btn.textContent = active ? "Mono activo" : "Mono inactivo";
      btn.classList.toggle("active", active);
    }
  }

  // VOLUMEN DEL USUARIO — ley POST (2026-08-05): un único punto de aplicación para el
  // fader máster. Escribe el nodo post-limitador
  // (window.masterUserVolGain): el nivel cambia, el carácter no — a tope, dark/gabber
  // ya no embarran el fuzz. Con la ley antigua (=false) escribe masterBus (la cabeza).
  //
  // POR ENCIMA DEL NOMINAL (29-09, «ahora se oye más bajo»): de 1 a 1,5 el post-limitador se
  // queda en 1 y lo que sobra EMPUJA el makeup del máster (MasterChain lo lee de
  // state.masterVol): más señal contra soft-clip → ceiling-comp → brick-wall, la palanca limpia
  // de loudness que ya usa el drive por género. Subir el post-limitador por encima de 1 solo
  // aplastaba picos en el brick-wall. Medido en minimal: 1,5 da ~+3 dB sobre 1 sin recortar.
  // LOS DOS DESLIZADORES DICEN LO MISMO (2026-12-07, «lo bajo con el mando y sigue oyéndose igual»). Hay dos: el de la
  // cabecera (el que mueven el mando y la fachada) y el antiguo del panel (#masterVol). No se copiaban, y cinco sitios
  // reponen el volumen leyendo el ANTIGUO (al dar a play, al tocar una nota con la música parada, al rehacer el grafo):
  // con el de la cabecera bajado, cualquiera de ellos devolvía el volumen al 100 % sin mover nada en pantalla. Aquí, que
  // es el único punto por el que pasa el volumen, se copia a los dos (sin lanzar eventos: nadie se llama en bucle).
  function copiarElVolumenALosDosDeslizadores(volumen) {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    for (const identificador of ['headerMasterVol', 'masterVol']) {
      const deslizador = document.getElementById(identificador);
      if (deslizador && Math.abs(Number(deslizador.value) - volumen) > 0.004) deslizador.value = String(volumen);
    }
  }

  function applyMasterUserVolume(value) {
    const vol = Math.max(0, Math.min(1.5, Number(value)));
    if (!Number.isFinite(vol)) return;
    const empujabaAntes = Number(state.masterVol) > 1;
    state.masterVol = vol;
    copiarElVolumenALosDosDeslizadores(vol);
    const ctx = window.audioCtx;
    if (!ctx) return;
    if (window.masterUserVolGain && window.masterUserVolGain.gain) {
      window.masterUserVolGain.gain.setTargetAtTime(Math.min(1, vol), ctx.currentTime, 0.02);
    }
    // El empuje vive en el makeup: se recalcula si hay o hubo empuje (no en cada paso por debajo).
    if ((vol > 1 || empujabaAntes) && typeof window.setMasterCompression === 'function') {
      window.setMasterCompression(state.masterComp);
    }
  }
  window.applyMasterUserVolume = applyMasterUserVolume;

  window.applyAutoDjSoftClipSettings = applyAutoDjSoftClipSettings;
  window.setDrive = setDrive;
  window.setMasterCeiling = setMasterCeiling;
  window.setMasterFuzz = setMasterFuzz;
  window.refreshMasterEqToggleButton = refreshMasterEqToggleButton;
  window.setMasterEqEnabled = setMasterEqEnabled;
  window.applyAutoEqPresetForViewport = applyAutoEqPresetForViewport;
  window.setMonoCheck = setMonoCheck;
})();
