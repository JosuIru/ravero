/**
 * AUTO-MIGRATED: getInstrumentConfig (Fase 3)
 */
(function() {
  'use strict';

  // GUAU GUAU, NO PUY PUY (2026-10-21, el usuario oyendo goa y acid: «muy puy puy puy, tiene que ser más guau guau»:
  // notas cortas y picadas, muchas, con el filtro cerrado → notas LARGAS con el filtro abriéndose y resonando, menos).
  // Medido en goa forest: lead 268 notas, 160 de UN paso; arp 125, todas de un paso. Knob: window.CLUB_GUAU_GUAU = false.
  function clubQuiereGuauGuau() {
    if (window.CLUB_GUAU_GUAU === false) return false;
    const generoVivo = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return /^(goa|psytrance|acid|trance)$/.test(generoVivo);
  }
  const CARAS_DE_CHILLIDO_CORTO = new Set(['goa:oldschool', 'goa:full-on' /* línea corrida como oldschool (acid-sequence) */, 'acid:acid-house', 'acid:jack-track']);
  function laCaraQuiereElChillidoCorto() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const generoVivo = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return CARAS_DE_CHILLIDO_CORTO.has(generoVivo + ':' + String((receta && receta.name) || '').toLowerCase());
  }
  // LAS VOCES DEL PROCESO DE TECHNO QUE NO SON FM (2026-11-05, usuario: «tienen todos el mismo timbre»; segunda
  // tanda, tras voz-golpe/acid/fm-tubo). Tabla fuera de la función por el guardián de tamaño. Las dos cumplen la
  // regla anti-feria: UNA voz, detune 0, sin cola.
  //   lead-sync   el filo rasgado de Berlín: sierra SINCRONIZADA (ratio 2,2 = formante más alto que el 1,5 del
  //               `distorted`), filtro que se cierra en cada nota (mordida de 120 ms, no wah), sin sub ni unísono.
  //   blip-minimal  el «tic» con altura del minimal: seno de 40 ms con un soplo de ruido delante, filtro estrecho.
  //               Casi percusión; la nota se oye en el ataque y nada más.
  const VOCES_DE_TECHNO_SIN_FM = {
    'lead-sync': { wave1: "sawtooth", wave2: "sawtooth", detune: 0, voices: 1, attack: 0.003, decay: 0.18, sustain: 0.3, release: 0.12, filter: 2600, q: 1.2, subGain: 0, drive: 0.1, sync: { ratio: 2.2 }, filterEnv: { start: 1.4, amt: 1.2, decay: 0.12 } },
    'blip-minimal': { wave1: "sine", wave2: "triangle", detune: 0, voices: 1, attack: 0.001, decay: 0.04, sustain: 0.0, release: 0.03, filter: 3200, q: 6, subGain: 0, noise: 0.5 },
  };

  // LAS VOCES DEL CÓMPUTO DE ÓRBITA (2026-11-02, «beeps cósmicos, ordenadores procesando»): notas sin cuerpo que no pueden
  // cantar aunque quieran. Las escribe computo-de-nave.js; el espacio lo pone la reverb de órbita.
  const VOCES_DEL_COMPUTO = {
    // EL PITIDO DE CONSOLA: cuadrada apagada, casi sin sostén. Dura lo que tarda en confirmar un dato.
    'orbita-bleep': { wave1: "square", wave2: "sine", detune: 0, attack: 0.001, decay: 0.06, sustain: 0, release: 0.06, filter: 3400, q: 0.9 },
    // LA BALIZA LEJANA: seno puro que entra un pelín desafinado y se asienta, como una señal con Doppler; cola para perderse.
    'orbita-baliza': { wave1: "sine", wave2: "sine", detune: 3, attack: 0.002, decay: 0.12, sustain: 0.08, release: 0.5, filter: 6000, q: 0.5, pitchEnv: { fromSemis: 0.6, decay: 0.05 } },
    // EL MÓDEM: FM de ratio inarmónico y muy corta. Da el chirrido de datos, sin una altura clara a la que agarrarse.
    'orbita-modem': { wave1: "square", wave2: "triangle", detune: 0, attack: 0.001, decay: 0.05, sustain: 0, release: 0.05, filter: 4200, q: 1.4, fm: { ratio: 5.03, index: 3, decay: 0.05 } },
    // EL BLOOP: la tecla que cae. Triangular que arranca una octava arriba y se desploma a su nota en un suspiro, con el
    // filtro resonante siguiéndola: el «bloop» de los paneles de mando. Corta, redonda, sin altura que se tararee.
    'orbita-bloop': { wave1: "triangle", wave2: "square", detune: 0, attack: 0.001, decay: 0.12, sustain: 0, release: 0.1, filter: 1600, q: 5, pitchEnv: { fromSemis: 12, decay: 0.045 }, filterEnv: { start: 0.6, amt: 2.6, decay: 0.08 } },
  };

  function getInstrumentConfig(preset) {
    if (VOCES_DE_TECHNO_SIN_FM[preset]) return { ...VOCES_DE_TECHNO_SIN_FM[preset] };
    // Presets corregidos: sustain aumentado significativamente para notas más largas y distinguibles
    if (preset === "guitar-electric-synth") {
      // Guitarra eléctrica: ataque rápido pero con sustain para que suene a guitarra, no a clap
      return { wave1: "sawtooth", wave2: "square", detune: 9, attack: 0.008, decay: 0.18, sustain: 0.52, release: 0.28, filter: 3200, q: 1.2, noise: 0.06, subGain: 0.12 };
    }
    if (preset === "guitar-spanish-synth") {
      // Guitarra española: más cálida, sustain alto para rasgueos
      return { wave1: "triangle", wave2: "sawtooth", detune: 6, attack: 0.012, decay: 0.22, sustain: 0.48, release: 0.35, filter: 2800, q: 1.3, noise: 0.1, subGain: 0.1 };
    }
    if (preset === "cama") {
      // LA CAMA (2026-08-16). Derivado del industrial-drone, pero con dos cambios que lo
      // convierten de VOZ en colchón, después de medir que la primera versión salía a
      // −18,9 dB con desviación +8,1 sobre su objetivo (por encima del bajo):
      //  · subGain 0 — el drone traía 0,5 de sub y competía con el bajo justo donde el
      //    techno no admite competencia. La cama es de MEDIOS graves, no de fundamental.
      //  · sustain y drive más bajos: sonar continuamente ya le da presencia de sobra; con
      //    la energía del drone industrial se convertía en el protagonista.
      // Sigue siendo oscura y con ruido (la textura de club), pero por debajo de todo.
      return { wave1: "sawtooth", wave2: "square", detune: 14, attack: 0.5, decay: 0.7, sustain: 0.55, release: 1.4, filter: 480, q: 1.2, noise: 0.10, subGain: 0, drive: 0.06, filterEnv: { start: 0.3, amt: 0.5, decay: 2.0 } };
    }
    if (preset === "bass-mid") {
      // LA SEGUNDA CAPA DEL BAJO (2026-08-16). Un bajo de disco no es un sonido: son dos o
      // tres apilados. El `sub` sostiene el fundamental en 30-60 Hz, pero un seno grave es
      // casi ININTELIGIBLE por sí solo: retumba y no se distingue QUÉ nota toca. Esta capa
      // vive en 100-400 Hz y es la que le da TONO a la línea de bajo.
      // OJO con la razón, que la primera versión de este comentario la tenía mal: no es una
      // concesión a los altavoces pequeños. En un equipo grande se nota MÁS, no menos —
      // ahí el sub llena la sala y sin definición se convierte en un zumbido que emborrona
      // todo lo demás. Apilar sub + medios es como se construye un bajo en producción
      // profesional, y es buena parte del "le falta cuerpo y consistencia".
      // Diseño: saw + square (armónicos ricos, el square aporta los impares que dan la
      // presencia nasal del bajo eléctrico), filtro medio-bajo con poca resonancia para no
      // chirriar, drive suave que añade armónicos sin ensuciar, y NADA de sub propio
      // (subGain 0): el fundamental ya lo pone la otra capa y duplicarlo solo emborrona.
      // Ataque rápido y decay corto: acompaña al sub, no lo tapa.
      const capaMedia = { wave1: "sawtooth", wave2: "square", detune: 6, attack: 0.004, decay: 0.18, sustain: 0.45, release: 0.14, filter: 700, q: 1.1, subGain: 0, drive: 0.18, filterEnv: { start: 1.1, amt: 1.4, decay: 0.16 } };
      // EL BAJO DE CADA CARA DE TECHNO (2026-10-05, usuario: "todas las canciones son iguales, aunque
      // cambie la cara"). Medido con sonda: las 7 caras daban DOS bajos —cerrado (hipnótico = deep-dub)
      // y abierto (peaktime = push = warehouse)—, porque el empuje por cara de genre-synth-character
      // solo mueve el filtro y la cola, nunca la onda ni la suciedad, que es lo que el oído reconoce como
      // "otro bajo". Solo wave1: la 2ª onda la tiñe el género (genre-synth-character, `onda`). peaktime se queda con el de siempre. Por oído, PENDIENTE DE OÍR.
      if (typeof window.getActiveSongRecipe === "function") {
        let subgeneroDeLaCara = "";
        try { subgeneroDeLaCara = String((window.getActiveSongRecipe() || {}).subgenre || "").toLowerCase(); } catch (e) { window.RedDeFallos?.avisar(e, 'bajo medio por cara'); }
        const AJUSTES_DEL_BAJO_MEDIO_POR_CARA = {
          "tk-hipnotico": { wave1: "square", detune: 3, drive: 0.10, filterEnv: { start: 0.9, amt: 0.8, decay: 0.22 } },            // hueco y gomoso: el bucle que no cansa
          "tk-deepdub":   { wave1: "triangle", detune: 2, drive: 0.04, release: 0.32, filterEnv: { start: 1.0, amt: 0.5, decay: 0.3 } }, // redondo y cálido, el grave del dub
          "tk-push":      { wave1: "sawtooth", detune: 9, drive: 0.32, q: 1.6, filterEnv: { start: 1.2, amt: 2.0, decay: 0.12 } },  // gruñe y empuja
          "tk-warehouse": { wave1: "square", decay: 0.12, sustain: 0.25, release: 0.09, drive: 0.14 },                              // seco y corto, golpe de nave
          "tk-melodica":  { wave1: "sawtooth", detune: 10, sustain: 0.55, filterEnv: { start: 1.0, amt: 1.2, decay: 0.3 } },          // canta un poco, sostiene la nota
          "tk-bunker":    { drive: 0.38, filter: 560, q: 1.8, filterEnv: { start: 1.0, amt: 1.8, decay: 0.14 } },                                        // sucio y resonante, sótano
        };
        // El bajo medio lo trae la base de ESTA canción (techno-por-cara.js 12-16; cualquier club por bases-por-cancion.js, 12-17).
        const baseDeLaCancion = (window.TechnoPorCara && window.TechnoPorCara.baseDeLaCancion(subgeneroDeLaCara))
          || (window.BasesPorCancion && window.BasesPorCancion.deLaCancion());
        const ajusteDeLaCara = (baseDeLaCancion && baseDeLaCancion.bajoMedio) || AJUSTES_DEL_BAJO_MEDIO_POR_CARA[subgeneroDeLaCara];
        if (ajusteDeLaCara) Object.assign(capaMedia, ajusteDeLaCara);
      }
      // …y la mano de la canción encima (base-compuesta.js, 12-27): tres ajustes por cara también se aprenden.
      return window.BaseCompuesta ? window.BaseCompuesta.timbreDelBajo(capaMedia) : capaMedia;
    }
    if (preset === "dark-chord") {
      // EL ACORDE DE TECHNO (2026-08-15, oído: "el arpa electrónica suena muy cutre, en
      // techno no pega"). Tenía razón y era cuestión de época: el `electro-arp` es saw con
      // wah resonante barriendo por nota, o sea electro francés de mediados de los 2000
      // — brillante y melódico. El techno de club actual apenas tiene
      // voz melódica arriba, y cuando la tiene es ESTO: un acorde menor corto que se queda
      // quieto y deja una cola larga, mientras el filtro cuenta la historia. Es el idioma
      // del dub techno berlinés y de su acorde, y encaja con el pedal armónico
      // (technoPedal): un solo acorde respirando durante minutos.
      //
      // Por qué estos números y no los del `pluck`, que es el otro preset corto:
      //  · ataque 0,012 — con cuerpo, no el "tic" percusivo del pluck (0,003).
      //  · sustain BAJO y release LARGO (1,15 s) — ahí está la cola: la nota se apaga
      //    enseguida pero sigue sonando, que es lo que hace que un acorde cada dos compases
      //    llene el hueco sin tapar el kick.
      //  · filtro 900 con q 2,6 — oscuro y con carácter, lejos del brillo del electro.
      //  · filterEnv que ABRE poco y decae LENTO (1,1 s): el barrido acompaña a la cola en
      //    vez de dispararse en el ataque como en el pluck.
      //  · detune 9 y sub — anchura y peso sin convertirlo en un supersaw.
      const acordeDeTechno = { wave1: "sawtooth", wave2: "triangle", detune: 9, voices: 2, attack: 0.012, decay: 0.42, sustain: 0.14, release: 1.15, filter: 900, q: 2.6, subGain: 0.22, drive: 0.08, filterEnv: { start: 0.6, amt: 2.2, decay: 1.1, abre: 0.55 } };
      // EL ACORDE DE DEEP HOUSE NO ES EL DE DUB TECHNO (2026-10-13, usuario: deephouse «mucho más rústico que lo
      // que se escucha por ahí… apagado»). Es el que más suena en deephouse (267 de 369 voces) y salía a 663 Hz tras
      // el carácter del género: presencia 2-6 kHz −18 dB sobre los medios, 6 dB por debajo de la peor referencia.
      // El acorde de deep (Chicago, Nueva Jersey) es cálido pero se OYE: filtro abierto a ~1,9 kHz y menos Q,
      // para que el brillo venga de los armónicos y no de la nariz del filtro. Knob: DEEP_ACORDE_ABIERTO = false.
      const generoDelAcorde = String(window.state?.autoComposerGenre || "").toLowerCase();
      if (generoDelAcorde === "deephouse" && window.DEEP_ACORDE_ABIERTO !== false) {
        return Object.assign(acordeDeTechno, { filter: 1900, q: 1.6, subGain: 0.14 });
      }
      return acordeDeTechno;
    }
    if (preset === "pluck") {
      // Pluck EDM: filtro que ABRE y SNAP rápido (el "tic" percusivo del pluck).
      // PLUCK MODERNO (2026-09-09, "sonidos más modernos", con referencias de EDM melódico delante): el de
      // antes era un "tic" resonante (1300 Hz, q 3,2, sustain 0,16) — el organillo. El pluck de un
      // disco actual (Spire/Serum) es saw+square con unísono de 3 voces ESTRECHO, filtro más abierto
      // con envolvente rápida y poca resonancia, sustain casi nulo y cola algo más larga que se
      // funde con el delay al tempo. Antes: 1300/3,2/0,16/0,16/amt 3,6.
      return { wave1: "sawtooth", wave2: "square", detune: 6, voices: 3, attack: 0.002, decay: 0.22, sustain: 0.08, release: 0.3, filter: 2000, q: 1.4, subGain: 0.06, filterEnv: { start: 2.0, amt: 1.6, decay: 0.1 } };   // 2400/1,6/2,0 → 2000/1,4/1,6 (medido: aspereza de edm +9 dB con el primer ajuste)
    }
    if (preset === "pad") {
      // MODO SUEÑO (ingravidez): el pad normal usa SAWTOOTH + PWM + filtro que abre →
      // apilado en los acordes suena ÁSPERO/ruidoso ("distorsionado"). Para dormir, un
      // pad CÁLIDO y redondo: triangle+sine (pocos armónicos, sin filo), filtro bajo sin
      // resonancia ni PWM, swell muy lento. Ver src/audio/ingravidez-sleep-mode.js.
      if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
        // LA ENTRADA: más abierto al empezar (1200 Hz), al 820 de dormir en 15 minutos.
        const entradaDeSueno = window.RelojDeSueno ? window.RelojDeSueno.entrada() : 0;
        return { wave1: "triangle", wave2: "sine", detune: 6, attack: 0.4, decay: 0.6, sustain: 0.55, release: 1.4, filter: Math.round(820 + 380 * entradaDeSueno), q: 0.5, noise: 0, subGain: 0 };
      }
      // Pad: filtro que abre LENTO (swell). PWM = el ancho de pulso del osc1 oscila
      // despacio → el "shimmer"/vaivén de los pads y strings analógicos de los 80
      // (Juno/Prophet); lo monta trigger-one-shot si cfg.pwm (osc1 pasa a pulse). rate
      // lento, depth moderado. Opt-out global: window.PWM_ENABLED = false.
      return { wave1: "sawtooth", wave2: "triangle", detune: 12, attack: 0.12, decay: 0.3, sustain: 0.5, release: 0.55, filter: 1600, q: 1.0, pwm: { rate: 0.4, depth: 0.32 }, filterEnv: { start: 0.5, amt: 1.4, decay: 0.9, abre: 1.4 } };
    }
    if (preset === "sub") {
      // Sub limpio (40-50 Hz), sin envolvente de filtro: peso puro.
      return { wave1: "sine", wave2: "sine", detune: 0, attack: 0.012, decay: 0.22, sustain: 0.7, release: 0.34, filter: 700, q: 0.6, subGain: 0.5 };
    }
    if (preset === "supersaw") {
      // Supersaw REAL (JP-8000): 7 saws en abanico de unísono (las 4 extra solo
      // desktop, ver trigger-one-shot) + filtro que abre → la "sábana" ancha del trance.
      // spread 1 (frente 0, 09-09): la sábana se ABRE en estéreo; antes los siete saws iban casi al centro.
      //
      // SUPERSAW DE 2026, NO DE 1996 (2026-09-15, oído: "las sierras suenan como antiguas...
      // de los 90, estamos en 2026"). El JP-8000 es de 1996 y esto lo emulaba con fidelidad:
      // ahí estaba el problema. Tres cosas lo fechaban, y son las mismas tres que separan un
      // supersaw de Serum/Vital del de un módulo de rack:
      //  · DETUNE 24 → 14. Veinticuatro centésimas de desafinación fija son un CORO, y un coro
      //    fijo suena a preset de fábrica. El ancho moderno no lo da desafinar más, lo da que
      //    las voces DERIVEN: drift 6 → 13, deriva lenta e independiente por voz. La sábana
      //    respira en vez de quedarse clavada.
      //  · EL WAH POR NOTA FUERA. filterEnv amt 1,8 con decay 0,55 barría el filtro en CADA
      //    nota: ese "uiiip" repetido es la firma sonora del trance de los noventa. Baja a 0,8
      //    con decay 0,9 y arranca más abierto (0,55 → 0,75): el movimiento pasa a ser del
      //    arreglo (la sección, el filtro del máster), no un tic del preset.
      //  · FILTRO ABIERTO Y SIN NARIZ: 3400 q 1,0 → 5200 q 0,6. La resonancia media es lo que
      //    daba el color nasal barato; hoy el brillo se consigue abriendo, no resonando.
      // Y sub 0,12 + release 0,5: peso limpio debajo y una cola que se funde con el delay, que
      // es cómo se sostiene hoy una sábana. Antes: detune 24, drift 6, 3400/1,0, amt 1,8, rel 0,3.
      return { wave1: "sawtooth", wave2: "sawtooth", detune: 14, voices: 7, attack: 0.012, decay: 0.26, sustain: 0.62, release: 0.5, filter: 3600, q: clubQuiereGuauGuau() ? 2.2 : 0.6, spread: 1.0, drift: 13, subGain: 0.12,
        // guau guau: el filtro SUBE durante la nota (de ~1,1 a ~8,6 kHz) con resonancia, en vez de cerrarse (amt 0,8).
        filterEnv: clubQuiereGuauGuau() ? { start: 0.3, amt: 2.4, decay: 0.8, abre: 0.45 } : { start: 0.75, amt: 0.8, decay: 0.9 } };
    }
    if (preset === "acid") {
      // Acid 303: filtro MUY resonante con barrido (el squelch clásico), saw + sustain corto.
      // drive = el "bite" sucio del 303 saturado (waveshaper por voz). Estaba a 0 con el
      // comentario prometiendo bite → el 303 salía limpio/flojo (solo filtro). 0.2 = en
      // línea con reese/distorted (0.18-0.25): mordiente sin chirrido.
      // …SALVO EN LAS CARAS CLÁSICAS (12-11, el usuario: «devuélvele el chillido corto a las caras clásicas»): en el goa
      // de la vieja escuela y en el acid house de Chicago el chillido que abre de golpe ES la cara. Las notas siguen
      // siendo las pocas y largas del guau guau (acid-sequence); solo vuelve el filtro.
      const guau = clubQuiereGuauGuau() && !laCaraQuiereElChillidoCorto();   // guau guau: el 303 abre en 250 ms y cae en 600 (antes 12 ms / 200: el squelch «puy»)
      const laDeSiempre = { wave1: "sawtooth", wave2: "square", detune: 2, attack: 0.004, decay: 0.16, sustain: guau ? 0.5 : 0.28, release: guau ? 0.3 : 0.18, filter: 850, q: 9.5, subGain: 0.18, drive: 0.2,
        filterEnv: guau ? { start: 0.35, amt: 5, decay: 0.6, abre: 0.25 } : { start: 0.45, amt: 6.5, decay: 0.2 } };
      // LA 303 DE LA CANCIÓN (11-03): cada canción, su voz (clásica, cuadrada, rota, SH-101, goma, sincronizada). Ver acento-303.js.
      return window.Acento303?.vozDeLa303 ? window.Acento303.vozDeLa303(laDeSiempre) : laDeSiempre;
    }
    if (preset === "bajo-outrun") {
      // BAJO OUTRUN (2026-10-15): el bajo rodante del synthwave —semicorcheas en la raíz y su
      // octava, el del darksynth o la escuela del synthwave nostálgico— es un Juno/Moog: dos sierras
      // con un poco de desafinado, filtro grave que ABRE en cada nota con un golpe corto de
      // envolvente (el «pluck» que hace que la línea ruede en vez de zumbar) y un sub debajo para
      // el cuerpo. Las caras outrun y retro-anthem lo tocaban con un bajo eléctrico sampleado; el
      // `sub` puro se probó el 08-11 y se rechazó de oído («parece ambiental»: un seno sin
      // armónicos desaparece en altavoces normales). Este conserva el grave del sub y añade los
      // medios de la sierra. Decay corto y release breve: a 16avos, cada nota deja sitio a la siguiente.
      // ondaPropia: el carácter del género (synthwave tiñe la 2ª onda a triángulo) no toca las dos sierras.
      return { wave1: "sawtooth", wave2: "sawtooth", ondaPropia: true, detune: 8, voices: 2, attack: 0.003, decay: 0.18, sustain: 0.4, release: 0.12, filter: 2600, q: 1.8, subGain: 0.08, drive: 0.12, filterEnv: { start: 0.8, amt: 2.4, decay: 0.16 } };
    }
    if (preset === "bajo-sh101") {
      // EL BAJO DE LA MONOFÓNICA DE BOLSILLO (2026-11-23, «¿algo más de las Roland?… dales»). El bajo de secuencia del
      // electro y del italo de los ochenta: UN oscilador (sierra y pulso del mismo, sin desafinar: no bate) con el
      // SUB-OSCILADOR una octava abajo, que es lo que lo hace gordo, y un filtro que se abre de golpe en cada nota y se
      // cierra enseguida: la línea «picotea» en vez de zumbar. Menos resonancia que la 303 (no canta, empuja). Su voz
      // de 303 (acento-303 'sh-101') es otra cosa: la del acid, con su chillido.
      return { wave1: "sawtooth", wave2: "square", detune: 0, voices: 1, attack: 0.002, decay: 0.2, sustain: 0.24, release: 0.08, filter: 950, q: 3, subGain: 0.36, drive: 0, filterEnv: { start: 0.45, amt: 3.4, decay: 0.13 } };
    }
    if (preset === "hard-electro-stab") {
      // STAB DE HARD ELECTRO (2026-09-21, oído: "podemos buscar sonidos más synthwave/acid/hard
      // electro"). El filo lo da el FORMANTE SINCRONIZADO (sync 1,5, el mismo recurso que
      // `distorted`), NO la suciedad: este stab no lleva noise, no lleva ring y el drive se queda
      // en 0,14. El `industrial-stab` al que sustituye en el techno llevaba noise 0,06 + ring
      // 1,41 + drive 0,22 + q 4,8, y el oído lo leyó como "sucio… se hacen dueños del sonido".
      // Una voz, detune 0 → no bate. Barrido de filtro corto (0,13): mordida de golpe, no "wah".
      return { wave1: "sawtooth", wave2: "square", detune: 0, attack: 0.002, decay: 0.16, sustain: 0.10, release: 0.3, filter: 3000, q: 1.8, subGain: 0.05, drive: 0.14, sync: { ratio: 1.5 }, filterEnv: { start: 0.65, amt: 1.8, decay: 0.13 } };
    }
    if (preset === "acid-stab") {
      // STAB ÁCIDO (2026-09-21): el squelch del 303, pero en el rol de ACORDE (golpe), no de línea
      // de bajo. Por eso el sustain baja (0,14 contra 0,28 del `acid`) y la resonancia también
      // (q 7 contra 9,5): un 303 SOSTENIDO en acordes canta y es acid house (ver la nota del 09-21
      // en accomp-reroll.js, "el 303 fuera del bajo del techno"); un 303 de golpe es un acento.
      // Una voz, detune 0.
      return { wave1: "sawtooth", wave2: "square", detune: 0, attack: 0.003, decay: 0.2, sustain: 0.14, release: 0.22, filter: 950, q: 7, subGain: 0.06, drive: 0.18, filterEnv: { start: 0.4, amt: 5.2, decay: 0.17 } };
    }
    if (preset === "reese") {
      // Reese (dnb/dubstep): saws MUY desafinadas (beating) + movimiento + sub grueso + drive.
      // NIVEL (2026-08-09, oído: "el reese suena muy alto" en breakbeat, dnb y dubstep).
      // Medido disparando la misma nota por el mismo canal: pico −9,4 dB frente a −12,8 de
      // `sub`. Y NO se arregla por amplitud: la traza por nota enseña que su synthPeak ya es
      // MENOR que el de sub (0,152 vs 0,191) — lo que suma no es la envolvente sino lo que
      // hay dentro, tres saws más sub más drive. Además el cálculo tiene un suelo de 0,12 y
      // el reese ya está pegado a él, así que bajarle el amp no mueve nada.
      // Se le quita peso donde no está su carácter: el sub y el drive. Las tres saws
      // desafinadas 30 cents se quedan, que ESO es un reese.
      // ESPECTRO (2026-08-16, oído: "el reese suena cutre, abusivo, se lo come todo, tapa
      // todo el género"). El arreglo del 08-09 fue de NIVEL y por eso no bastó: medido con
      // eval:balance en dnb, el reese estaba a −15,9 dB con la referencia en −15,1 —o sea
      // en su sitio de volumen— pero su CENTROIDE era 6937 Hz, más agudo que el del pad
      // (5969) y que el del lead (5652). Un bajo cuyo centro de gravedad está por encima
      // del solista no compite en graves: ocupa TODO el espectro, y eso es lo que tapa.
      // La causa era el filtro a 1500 con q 2,4 y la envolvente abriéndolo 1,6 más: por ahí
      // se colaba todo el medio-agudo de tres saws con drive.
      // Ahora vive donde vive un reese de verdad (neurofunk, dnb): 50-800 Hz. El filtro baja a
      // 820 y abre menos, y el drive de 0,16 a 0,10 — el drive multiplica los armónicos
      // ALTOS, que es justo lo que sobra. Lo que NO se toca: tres saws desafinadas 30 cents,
      // que eso ES un reese; el carácter está en el batido, no en el brillo.
      return { wave1: "sawtooth", wave2: "sawtooth", detune: 30, voices: 3, attack: 0.008, decay: 0.24, sustain: 0.6, release: 0.3, filter: 820, q: 1.8, subGain: 0.24, drive: 0.10, filterEnv: { start: 0.7, amt: 0.9, decay: 0.5 } };
    }
    if (preset === "fm") {
      // FM REAL de 2 operadores (DX7/campana): el modulador mueve la frecuencia del
      // portador (sine) → bandas laterales metálicas de verdad, no la suma aditiva
      // sine+square de antes. ratio 2 = armónico (campana limpia); index = brillo; el
      // índice DECAE (cfg.fm.decay) → el clásico "ding" que se apaga al fundamental.
      // wave2 sine para no ensuciar el timbre FM. Lo monta trigger-one-shot si cfg.fm.
      return { wave1: "sine", wave2: "sine", detune: 7, attack: 0.004, decay: 0.34, sustain: 0.22, release: 0.38, filter: 4200, q: 1.4, subGain: 0.08, fm: { ratio: 2, index: 2.6, decay: 0.22 }, filterEnv: { start: 0.9, amt: 1.05, decay: 0.3 } };
    }
    if (preset === "mizmar" || preset === "zurna") {
      // Mizmar / zurna (doble lengüeta árabe-turca, el sonido de "encantador de
      // serpientes"): NASAL y ZUMBÓN. Saw + square = armónicos ricos e impares
      // (timbre hueco/nasal de la caña); filtro MUY resonante a ~1500 Hz = el pico
      // formante que da el "honk" penetrante; sustain alto (soplo continuo, sin
      // pausa); ruido leve = aire de la caña; detune corto = inestabilidad de
      // lengüeta. La envolvente de filtro da un pequeño "wah" de ataque.
      return { wave1: "sawtooth", wave2: "square", detune: 5, attack: 0.022, decay: 0.14, sustain: 0.85, release: 0.2, filter: 1500, q: 10.5, noise: 0.045, subGain: 0.1, filterEnv: { start: 1.25, amt: 0.7, decay: 0.12 } };
    }
    if (preset === "banjo" || preset === "tenor-banjo") {
      // Banjo tenor irlandés de sesión: pluck BRILLANTE, twangy y PERCUSIVO. saw+square =
      // armónicos ricos y metálicos (el brillo del parche/cuerdas de acero); ataque instantáneo +
      // decay medio + sustain BAJO = la cuerda pulsada que "plinka" y se apaga (no sostiene como un
      // viento); filtro alto con resonancia + filterEnv que ABRE de golpe al atacar = el "twang"
      // metálico del ataque; un pelín de ruido = el rasgueo de la púa. Brilla en reels/jigs rápidos.
      return { wave1: "sawtooth", wave2: "square", detune: 5, attack: 0.002, decay: 0.22, sustain: 0.14, release: 0.22, filter: 3800, q: 2.0, noise: 0.04, subGain: 0.05, filterEnv: { start: 2.0, amt: 1.4, decay: 0.11 } };
    }
    if (preset === "tin-whistle" || preset === "whistle") {
      // Tin whistle (fipple flute irlandés): tono BRILLANTE y AIRADO, casi fundamental + octava.
      // triangle+sine = pocos armónicos SUAVES (no áspero como saw/square); filtro ALTO y ABIERTO
      // (q baja) = brillo metálico sin resonar/silbar; noise = el AIRE característico del soplo;
      // filterEnv corto que abre al atacar = el "chiff" (el soplido inicial del whistle); sustain
      // alto (soplo continuo); detune mínimo (afinación estable). El registro agudo es penetrante
      // por naturaleza (el plegado de registro de celta-idiom lo acota a ≤D6 para que no chille).
      return { wave1: "triangle", wave2: "sine", detune: 3, attack: 0.01, decay: 0.1, sustain: 0.82, release: 0.16, filter: 4600, q: 0.7, noise: 0.08, subGain: 0.04, filterEnv: { start: 1.6, amt: 0.6, decay: 0.05 } };
    }
    if (preset === "distorted") {
      // Distorted lead/bass: saw+square apretado, filtro resonante + DRIVE (waveshaper por
      // voz) = el filo sucio de verdad (antes solo era filtro resonante, sonaba "flojo").
      // sync 1,5 (frente 0, 09-09): la sierra de osc1 lleva el formante de una sierra SINCRONIZADA
      // — el filo "rasgado" del lead de hard techno y dark, que un saw+square con filtro no da.
      return { wave1: "sawtooth", wave2: "square", detune: 6, attack: 0.005, decay: 0.2, sustain: 0.5, release: 0.24, filter: 2200, q: 4.5, subGain: 0.3, drive: 0.22, sync: { ratio: 1.5 }, filterEnv: { start: 0.6, amt: 2.6, decay: 0.22 } };
    }
    if (preset === "hoover") {
      // HOOVER (Alpha Juno "Mentasm" — gabber/hardcore/rave 92): EL timbre icónico
      // que faltaba (sonaban con distorted/reese genéricos). Saws anchas en unísono
      // + PWM rápido (el "rasgado" chorus del Juno) + PITCH ENV: la nota ARRANCA una
      // octava abajo y sube al tono en ~110ms — la succión de "aspiradora" que da
      // nombre al sonido. Sub y drive para el cuerpo rave.
      return { wave1: "sawtooth", wave2: "sawtooth", detune: 24, voices: 3, attack: 0.01, decay: 0.3, sustain: 0.62, release: 0.34, filter: 2600, q: 1.3, noise: 0.05, subGain: 0.22, drive: 0.12, pwm: { rate: 5.5, depth: 0.3 }, spread: 0.9, pitchEnv: { fromSemis: -12, decay: 0.11 }, filterEnv: { start: 0.55, amt: 1.5, decay: 0.35 } };
    }
    if (preset === "industrial-drone") {
      // DRONE INDUSTRIAL: la cama OSCURA y DENSA que faltaba (EBM / fábrica).
      // Saw+square gruesos y desafinados (detune 16 = ancho/batiente), filtro MUY bajo
      // (560 Hz, cerrado = sin agudos, todo cuerpo), ataque lento + sustain alto + release
      // largo (zumbido continuo de maquinaria), ruido alto (textura metálica/aire de
      // fábrica) y SUB pesado. Es lo que da peso y oscuridad ("flojo, nada industrial").
      return { wave1: "sawtooth", wave2: "square", detune: 16, attack: 0.4, decay: 0.6, sustain: 0.85, release: 1.2, filter: 560, q: 1.7, noise: 0.14, subGain: 0.5, drive: 0.15, filterEnv: { start: 0.3, amt: 0.8, decay: 1.8 } };
    }
    if (preset === "industrial-stab") {
      // STAB INDUSTRIAL: golpe SECO y OSCURO (más duro que 'distorted'). Square+saw,
      // ataque instantáneo, corto, filtro medio-bajo MUY resonante con barrido rápido
      // (clang metálico), sub presente + ruido (chapa). El acento percusivo del EBM.
      // RE-AGRESIVIZADO (feedback "synth pastelero/blando"): el stab estaba castrado
      // (cutoff 820, q 2.0, drive 0) → sonaba apagado, no es el stab definitorio del
      // hard techno. Vuelve a CANTAR con filo: cutoff 820→1200 (más cuerpo+presencia),
      // q 2.0→6 (resonante, "clang" metálico), drive 0→0.2 (mordida sin reventar) y
      // barrido de filtro vivo (amt 1.1→1.6) → stab seco PERO resonante y agresivo.
      // Si tapa la mezcla, se controla con su AMP (synthPresetAmpByName 0.38), NO
      // castrando el filtro. sub se mantiene bajo (0.10) para no enmascarar el bajo.
      // Reversible: volver a filter:820/q:2.0/drive:0/amt:1.1 para el stab apagado.
      // AGRESIVIDAD #4 ("leader poco oscuro/roto"): más mordida y filo metálico — drive
      // 0.2→0.32 (el waveshaper por voz acota la salida, así que da SUCIEDAD sin subir el
      // pico), q 6→7.5 (clang más resonante/penetrante), noise 0.03→0.06 (chapa/rotura),
      // amt 1.6→1.9 (barrido de filtro más vivo = "wah" agresivo por golpe). subGain 0.10
      // intacto para no enmascarar el bajo. Reversible: drive:0.2/q:6/noise:0.03/amt:1.6.
      // FIX "el stab revienta en las notas graves y al juntarse con todo" (r246): en notas BAJAS el
      // fundamental grave (square+saw) + subGain + drive alto saturaban el waveshaper por voz (audible
      // como "revienta"), y al apilar acordes/mezcla el grave se sumaba. Un stab es acento rítmico, NO
      // un bajo → subGain 0.10→0.03 (no carga el grave, deja el bajo respirar) y drive 0.32→0.22 (menos
      // saturación del fundamental grave). El clang metálico (q 7.5, filter 1200, barrido amt 1.9) intacto
      // = sigue agresivo en su registro. Reversible: subGain:0.10/drive:0.32.
      // MENOS AGUDO, MÁS INFERNAL (2026-08-16, oído: "rompe el género y es muy agudo,
      // tendría que sonar más grave"). El historial de arriba lo explica solo: cuatro
      // pasadas seguidas de agresivización (filter 820→1200, q 2→7,5, amt 1,1→1,9) que
      // buscaban filo, y el acumulado dejó un pico resonante barriendo hasta ~2.900 Hz.
      // Eso no es agresivo: es CHILLÓN. Lo infernal de un stab de EBM está en la suciedad
      // y en el golpe grave, no en la resonancia aguda — por eso el drive se conserva
      // entero (0,22) y lo que baja es dónde vive: filter 1200→760, q 7,5→4,8 (sigue
      // habiendo clang, deja de haber pitido) y amt 1,9→1,15 (el barrido ya no se va a los
      // agudos). El subGain sube 0,03→0,07: algo de fundamental para que el golpe TENGA
      // cuerpo, sin volver al "revienta en las notas graves" que documenta el bloque de
      // arriba (aquello era con 0,10 y drive 0,32).
      // OJO — este preset lo comparten hardtechno, gabber y hardcore. El cambio va en la
      // dirección que los tres piden (más grave, más sucio), pero si allí sonaba bien como
      // estaba, revertir con: filter:1200, q:7.5, subGain:0.03, amt:1.9.
      // EL subGain VUELVE A 0,03 (2026-08-16, mismo día, medido con eval:solape). Subirlo a
      // 0,07 buscando cuerpo deshizo sin querer una corrección ya documentada tres bloques
      // más arriba: "un stab es acento rítmico, NO un bajo → subGain 0,10→0,03 (no carga el
      // grave, deja el bajo respirar)".
      //   Lo medido: el stab toca A3-A4 (220-440 Hz), o sea que NO toca grave, y aun así el
      // 44 % de su energía caía por debajo de 120 Hz — solo puede venir del oscilador sub.
      // Resultado: su perfil espectral era casi idéntico al del bajo (solape 0,93 en 60-120
      // Hz) y al del kick (0,90), siendo además la pista MÁS FUERTE de la mezcla (−26,1 dB).
      // Eso es exactamente el "sucio" que se oye sin que el máster sature (0 % pegado al
      // techo, comprobado con eval:saturacion): no es nivel, es que tres cosas ocupan la
      // misma banda.
      //   El carácter grave e infernal que se pidió NO se pierde: viene del filtro a 760, del
      // drive 0,22 y del noise, que se quedan intactos. El sub solo aportaba fundamental en
      // la banda del kick, que es donde un stab no pinta nada.
      return { ring: { ratio: 1.41, mix: 0.28 }, wave1: "square", wave2: "sawtooth", detune: 9, attack: 0.002, decay: 0.11, sustain: 0.18, release: 0.1, filter: 760, q: 4.8, noise: 0.06, subGain: 0.03, drive: 0.22, filterEnv: { start: 0.55, amt: 1.15, decay: 0.09 } };
    }
    if (preset === "electro-arp") {
      // Arp ELECTRO: grave, ALARGADO y con WAH (filtro resonante que barre por nota).
      // CAMBIA POR CANCIÓN: 4 "sabores" (filtro/wah/resonancia/largo) que rota el reroll
      // (autoComposerSongVariant) → cada tema el arp suena distinto, no "todo el rato igual".
      const arpVariant = (((Number((typeof state !== 'undefined' && state) ? state.autoComposerSongVariant : 0)) || 0) % 4 + 4) % 4;
      const arpFlavors = [
        { filter: 680, q: 7,   sustain: 0.62, release: 0.5, detune: 16, amt: 5.5 }, // grave, wah amplio, largo
        { filter: 1150, q: 5,  sustain: 0.42, release: 0.32, detune: 10, amt: 3.5 }, // medio, más seco/corto
        { filter: 520, q: 9.5, sustain: 0.7,  release: 0.62, detune: 20, amt: 6.5 }, // muy grave, muy resonante, largo
        { filter: 900, q: 6,   sustain: 0.5,  release: 0.4, detune: 14, amt: 4.5 },  // medio-grave equilibrado
      ];
      const f = arpFlavors[arpVariant];
      return { wave1: "sawtooth", wave2: "sawtooth", detune: f.detune, voices: 3, attack: 0.012, decay: 0.3, sustain: f.sustain, release: f.release, filter: f.filter, q: f.q, subGain: 0.32, drive: 0.22, filterEnv: { start: 0.35, amt: f.amt, decay: 0.45 } };
    }
    if (preset === "bell") {
      // Bell: decay largo pero con algo de sustain para escuchar el tono
      return { wave1: "sine", wave2: "triangle", detune: 19, attack: 0.003, decay: 0.55, sustain: 0.15, release: 0.45, filter: 4400 };
    }
    if (preset === "darkpad") {
      return { wave1: "triangle", wave2: "sawtooth", detune: 11, attack: 0.18, decay: 0.52, sustain: 0.62, release: 0.78, filter: 1200, q: 1.2, noise: 0.06, subGain: 0.2, filterEnv: { start: 0.5, amt: 1.5, decay: 1.1 , abre: 1.2 } };
    }
    if (preset === "infernalbass") {
      // AGRESIVIDAD #4 ("rolling bass más presente"): más growl en la banda media para que el
      // "du-du-du" rodante entre kicks MUERDA y se oiga (drive 0.18→0.26 por el waveshaper por
      // voz —acotado, no sube pico—, q 3.5→4.2 más resonante). El SUB se mantiene limpio por la
      // ruta BASS_SUB_CLEAN (subGain 0.42 intacto) → no reaparece el "bass rompe/distorsiona"
      // (aquello era el bus a 1.9 + el 808 sine drive 0.82, ya corregidos). Reversible: drive:0.18/q:3.5.
      // NIVEL (2026-08-09): salía a +4 dB sobre el resto de bajos, más alto aún que el reese
      // antes de curarlo. Lo primero fue bajarle la amplitud (0.75→0.53, −3 dB de envolvente)
      // y apenas movió el sonido 0,7 dB: la traza enseña synthPeak 0,130 contra 0,191 de
      // `sub`… que mide 3 dB MENOS. Su energía está en el timbre, no en la envolvente.
      // El GROWL no se toca —drive 0,26 y q 4,2 vienen de "rolling bass más presente", y eso
      // es su carácter—: se le quita peso en el SUB, que es donde está la energía bruta.
      // subGain 0,42 → 0,30. Sigue limpio por la ruta BASS_SUB_CLEAN, que es lo que aquel
      // comentario protegía (que no rompa), no un nivel concreto.
      return { wave1: "sawtooth", wave2: "square", detune: 3, attack: 0.006, decay: 0.22, sustain: 0.48, release: 0.24, filter: 1100, q: 4.2, noise: 0.02, subGain: 0.30, drive: 0.26, filterEnv: { start: 0.6, amt: 2.4, decay: 0.26 } };
    }
    if (preset === "organ") {
      // Hammond más CÁLIDO: antes lideraba con square (zumbona) a filter 1800 → órgano
      // chillón/barato que sonaba mal, sobre todo bajo las guitarras distorsionadas del
      // blues/hard rock. Ahora triangle como cuerpo + square como armónico hueco secundario,
      // filtro más bajo (1800→1400) y q más suave (0.9→0.78) → redondo, menos buzz.
      // (Restaura la intención del commit 1853778, que quedó en código muerto en
      // instrument-engine.js getPresetConfig — esta es la voz synth que de verdad suena.)
      return { wave1: "triangle", wave2: "square", detune: 2, attack: 0.01, decay: 0.18, sustain: 0.78, release: 0.32, filter: 1400, q: 0.78, noise: 0, subGain: 0.2 , filterEnv: { start: 1.0, amt: 1.25, decay: 0.6, abre: 0.18 } };
    }
    if (preset === "flute") {
      return { wave1: "sine", wave2: "triangle", detune: 1, attack: 0.035, decay: 0.2, sustain: 0.58, release: 0.28, filter: 3600, q: 0.6, noise: 0.06, subGain: 0 };
    }
    if (preset === "guitar") {
      // Guitar genérico: sustain decente para melodías
      return { wave1: "triangle", wave2: "sawtooth", detune: 7, attack: 0.008, decay: 0.26, sustain: 0.42, release: 0.24, filter: 2600, q: 1.4, noise: 0.12, subGain: 0.12 };
    }
    if (preset === "piano-grand") {
      // Piano: ataque rápido, decay largo, sustain moderado
      return { wave1: "triangle", wave2: "sine", detune: 2, attack: 0.004, decay: 0.38, sustain: 0.32, release: 0.55, filter: 3400, q: 0.5, noise: 0.03, subGain: 0.15 };
    }
    if (preset === "cello") {
      // Cello: ataque lento, sustain alto, sonido cálido
      return { wave1: "sawtooth", wave2: "triangle", detune: 4, attack: 0.045, decay: 0.3, sustain: 0.68, release: 0.72, filter: 1400, q: 0.8, noise: 0.01, subGain: 0.25 };
    }
    if (preset === "violin") {
      // Violin: ataque medio, vibrato natural
      return { wave1: "sawtooth", wave2: "triangle", detune: 6, attack: 0.025, decay: 0.25, sustain: 0.58, release: 0.42, filter: 2800, q: 1.0, noise: 0.02, subGain: 0.1 };
    }
    if (preset === "mic-sample") {
      return { wave1: "sine", wave2: "sine", detune: 0, attack: 0.006, decay: 0.16, sustain: 0.75, release: 0.28, filter: 3800, q: 0.7 };
    }
    // ═══ PALETA SIDERAL DE ÓRBITA 🛰 (oído 07-06: "flautas muy terrenales, busco
    // espacial/galáctico/lisérgico"): tres timbres 100% synth que NINGÚN instrumento
    // terrestre produce. Los usa la paleta de lead de órbita (orbita-mode.js).
    if (preset === "orbita-glass") {
      // CRISTAL GALÁCTICO: FM con ratio NO armónico (3.01 — el .01 desplaza las bandas
      // laterales = campana "alien", ni piano ni campana de iglesia), cola larga y
      // filtro muy abierto (brillo de hielo). El índice FM decae → el destello se
      // apaga hacia un tono puro flotante.
      return { wave1: "sine", wave2: "triangle", detune: 8, attack: 0.012, decay: 0.55, sustain: 0.38, release: 0.9, filter: 5200, q: 0.8, fm: { ratio: 3.01, index: 2.2, decay: 0.5 }, filterEnv: { start: 0.75, amt: 1.25, decay: 0.7 } };
    }
    if (preset === "orbita-shimmer") {
      // SÁBANA SIDERAL: 3 saws + PWM MUY lento (rate 0.11 ≈ ciclo de 9 s — la respiración
      // de una nebulosa, no el vibrato de un pad 80s) + filtro que abre despacio y MUY
      // hondo (amt 2.4, decay 1.6 s = cada nota es un amanecer).
      // voices 5→3 (medido 07-15 "peta al cambiar a órbita"): el shimmer suena en DOS
      // pistas densas (lead+instrument) y el abanico de 5 voces empujaba ~60 osc/s
      // sostenidos — el hilo de audio petaba. El ancho lo siguen dando detune 18 + PWM.
      return { wave1: "sawtooth", wave2: "triangle", detune: 18, voices: 3, attack: 0.06, decay: 0.35, sustain: 0.62, release: 0.85, filter: 2400, q: 1.1, pwm: { rate: 0.11, depth: 0.42 }, filterEnv: { start: 0.4, amt: 2.4, decay: 1.6 } };
    }
    if (preset === "orbita-pulse") {
      // PULSO LISÉRGICO: el squelch del acid pero SUAVIZADO a viaje (q 4.2, no 9.5;
      // drive 0.12, no 0.2) — el filtro "habla" en cada nota sin agredir, con sub
      // para que el viaje tenga cuerpo. El lead de la locura (orbita-lisergica).
      return { wave1: "sawtooth", wave2: "square", detune: 11, attack: 0.005, decay: 0.22, sustain: 0.48, release: 0.42, filter: 1500, q: 4.2, subGain: 0.14, drive: 0.12, filterEnv: { start: 0.5, amt: 3.4, decay: 0.5 } };
    }
    // Las voces del cómputo de órbita, en su tabla (VOCES_DEL_COMPUTO, arriba): así esta función no crece con cada pitido nuevo.
    if (Object.prototype.hasOwnProperty.call(VOCES_DEL_COMPUTO, preset)) return JSON.parse(JSON.stringify(VOCES_DEL_COMPUTO[preset]));
    // Lead EDM: cortante con movimiento de filtro.
    // PRESETS DE MOTOR (frente 1 y 2, 2026-09-09): las voces por formantes y la FM de cuatro
    // operadores viven con su motor (VozFormante.PRESETS / FmOperadores.PRESETS); aquí solo se
    // consultan, para que esta función no siga creciendo (guardián de tamaño de función).
    if (window.FmOperadores && window.FmOperadores.PRESETS && window.FmOperadores.PRESETS[preset]) return { ...window.FmOperadores.PRESETS[preset] };
    if (window.VozFormante && window.VozFormante.PRESETS && window.VozFormante.PRESETS[preset]) return { ...window.VozFormante.PRESETS[preset] };
    if (window.Wavetable && window.Wavetable.PRESETS && window.Wavetable.PRESETS[preset]) return { ...window.Wavetable.PRESETS[preset] };
    if (window.CuerdaFisica && window.CuerdaFisica.PRESETS && window.CuerdaFisica.PRESETS[preset]) return { ...window.CuerdaFisica.PRESETS[preset] };
    if (window.CoroDeMaquina && window.CoroDeMaquina.PRESETS[preset]) return { ...window.CoroDeMaquina.PRESETS[preset] };
    if (preset === "lead") {
      // LEAD CON CUERPO (2026-09-09): tres voces de unísono (antes dos), un poco de sub para que
      // llene sin subir volumen y cola algo más larga. El brillo lo pone DireccionSeria (techo 2600).
      //
      // Y LEAD DE 2026 (2026-09-15, misma queja que el supersaw de arriba). Dos cosas lo fechaban:
      //  · LA ONDA CUADRADA. saw+square da los armónicos impares nasales que hoy leen como
      //    chiptune o como módulo de sonido de consola. Pasa a saw+saw con más unísono
      //    (detune 9 → 13): el mismo cuerpo, sin la nariz.
      //  · EL WAH POR NOTA, otra vez: amt 1,7 en 0,28 s. Baja a 1,0 en 0,45 y la resonancia de
      //    1,3 a 0,85 — un lead moderno tiene PRESENCIA, que no es lo mismo que resonancia.
      // Esa presencia la pone ahora un drive suave (0,12), que añade armónicos sin ensuciar: el
      // mismo truco que ya usa `bass-mid` aquí arriba. NO se toca el filtro base (2600): ese
      // techo lo fija DireccionSeria y subirlo aquí sería pelearse con esa autoridad.
      // Antes: wave2 square, detune 9, q 1,3, amt 1,7 decay 0,28, sin drive, release 0,34.
      return { wave1: "sawtooth", wave2: "sawtooth", detune: 13, voices: 3, attack: 0.006, decay: 0.22, sustain: 0.52, release: 0.5, filter: 2600, q: clubQuiereGuauGuau() ? 1.8 : 0.85, subGain: 0.14, drive: 0.18,
        filterEnv: clubQuiereGuauGuau() ? { start: 0.5, amt: 2.0, decay: 0.7, abre: 0.4 } : { start: 0.7, amt: 1.0, decay: 0.45 , abre: 0.32 } };   // guau guau: barrido real por nota
    }
    return { wave1: "sawtooth", wave2: "square", detune: 7, attack: 0.01, decay: 0.22, sustain: 0.45, release: 0.28, filter: 2600 };
  }

  window.getInstrumentConfig = getInstrumentConfig;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getInstrumentConfig cargado');
})();
