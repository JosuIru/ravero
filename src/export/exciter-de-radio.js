/**
 * EL COLOR DE LA SALIDA DE LA RADIO — salida directa o con exciter (brillo y graves por género),
 * el exciter de graves dentro del render y la base electrónica que sostiene el groove cuando la
 * app no está a la vista.
 *
 * Extraída de src/export/render-ahead-probe.js el 2026-09-29 con
 * scripts/refactor/trocear-familia.js: el motor de la radio (sesión, trozos, bombeo) se queda
 * allí; lo que usa de él llega por window.UtilesDeRadio.
 */
(function() {
  'use strict';

  function necesitaBackingGrooveRadio(genero) {
    const g = String(genero || '').toLowerCase();
    if (/(ambient|newage|chillout|sueno|sueño|ingravidez)/.test(g)) return false;
    if (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(g)) return true;
    return /(techno|house|trance|acid|goa|psy|dnb|drumandbass|jungle|dubstep|breakbeat|edm|minimal|industrial|gabber|hardcore|dark)/.test(g);
  }

  function forzarSalidaDirectaRadio(motivo = '') {
    const ctx = window.UtilesDeRadio.RadioEstado.playbackCtx;
    const limiter = window.UtilesDeRadio.RadioEstado.limiter;
    const keepAlive = window.UtilesDeRadio.RadioEstado._keepAliveGain;
    if (!ctx || !limiter || !keepAlive || window.UtilesDeRadio.RadioEstado._salidaModo === 'directa') return false;
    try { limiter.connect(ctx.destination); } catch (_e) { window.RedDeFallos?.anotar(_e, 'exciter-de-radio.js · forzarSalidaDirectaRadio'); /* ya conectada o no disponible */ }
    try { keepAlive.gain.setValueAtTime(0.0004, ctx.currentTime); } catch (_e) { keepAlive.gain.value = 0.0004; }
    window.UtilesDeRadio.RadioEstado._salidaModo = 'directa';
    window.UtilesDeRadio.RadioEstado.salidaForzada = motivo || 'directa';
    return true;
  }

  // GANANCIA DEL EXCITER POR GÉNERO. Sale de dentro de `envolverSalidaConExciterRadio` para
  // poder REFRESCARLA cuando la radio rota de género: la cadena se monta una sola vez, así
  // que su ganancia se quedaba clavada en la del género de ARRANQUE. Es exactamente el mismo
  // fallo que ya se corrigió arriba para la ACTIVACIÓN del exciter ("la radio ROTA de género,
  // así que una condición por género de arranque se quedaba obsoleta a la primera
  // transición") — solo que a la ganancia no se le aplicó el mismo remedio.
  // Visto en la telemetría del usuario: `exciter:techno` mientras sonaba hardtechno, con el
  // hardtechno "muy sucio" en el móvil.
  const EXCITER_POR_GENERO = {
    dark: 0.4, industrial: 0.5, dubstep: 0.55, ambient: 0.4, ingravidez: 0.4, sueno: 0.4,
    // Sub SOSTENIDO y además ya distorsionado de fábrica: el 0,72 por defecto se calibró
    // con el kick de techno, que es transitorio. Aquí la curva x² del exciter se suma a una
    // distorsión que ya existe, y el resultado es el gruñido continuo que se oye como
    // "sucio". Faltaban en la tabla pese a ser los que más lo necesitan.
    hardtechno: 0.45, gabber: 0.45, hardcore: 0.45,
  };

  // EN MÓVIL LA DOSIS BAJA EN TODOS LOS GÉNEROS (2026-08-30, el usuario: "en modo radio
  // sigue sucio y embarrado… pasa en todos los géneros en radio y móvil"). En escritorio el
  // exciter solo se enchufa en techno; en móvil entra SIEMPRE (ver necesitaExciterRadio), y
  // ahí la queja aparece en todo el catálogo, no en unos géneros sueltos. El síntoma sigue
  // exactamente al condicional del código.
  //
  // MEDIDO con la cadena aislada (lowpass 150 → x² → highpass 125 → lowpass 900), señal de
  // prueba = sub SOSTENIDO con bajo 55 Hz y pad 41,2 Hz sonando a la vez, contando la
  // energía en los productos f1±f2, que no son armónicos de nada:
  //     sin exciter 1,2 %  ·  UNA sola fuente grave 2,1 %  ·  DOS fuentes 6,3 %
  //     banda de entrada más estrecha (90 Hz) 6,2 %  ·  curva tanh 10,9 % (peor)
  //     x² a 0,45 → 4,8 %  ·  x² a 0,30 → 3,8 %
  // O sea: la suciedad no la trae la curva ni el volumen, la trae MEZCLAR varias fuentes
  // graves por la misma no linealidad — y con el colchón sostenido hay más grave simultáneo
  // que antes. Estrechar la banda no sirve (las dos fuentes caen por debajo) y cambiar la
  // curva empeora. En la cadena de radio el exciter procesa la salida YA MEZCLADA, así que
  // ahí no hay forma de separar el bajo: la única palanca real es la dosis.
  //
  // 0,45 es el valor que ya validó el oído para los géneros de sub sostenido (dark,
  // dubstep, ambient): quita un 25 % de la basura y conserva la octava audible, que es para
  // lo que existe el exciter en un altavoz de teléfono. NO cura del todo — el arreglo de
  // verdad es alimentar el exciter SOLO del bajo, dentro del render, donde los buses aún
  // están separados. Anotado como pendiente, no cabe en un cambio de una línea.
  //   Si sigue sucio: window.RADIO_EXCITER_GAIN = 0.3 (o 0 para quitarlo del todo y
  // comprobar de oído que el gruñido era esto).
  function gananciaExciterDe(genero) {
    if (Number.isFinite(Number(window.RADIO_EXCITER_GAIN))) return Number(window.RADIO_EXCITER_GAIN);
    const g = EXCITER_POR_GENERO[String(genero || '').toLowerCase()];
    if (Number.isFinite(g)) return g;
    const esMovilReal = window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE === true);
    return esMovilReal ? 0.45 : 0.72;
  }

  // Refresca la ganancia del exciter cuando la radio cambia de género en caliente. Sin esto,
  // rotar techno → hardtechno dejaba el sub del hardtechno excitado con la dosis del techno.
  function refrescarExciterDeRadio(genero) {
    try {
      if (!window.UtilesDeRadio.RadioEstado._exciterGain) return;
      const nueva = gananciaExciterDe(genero);
      if (Math.abs(Number(window.UtilesDeRadio.RadioEstado._exciterGain.gain.value) - nueva) < 0.001) return;
      window.UtilesDeRadio.RadioEstado._exciterGain.gain.value = nueva;
      window.UtilesDeRadio.RadioEstado.exciter = String(genero || '').toLowerCase();
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'exciter-de-radio.js · refrescarExciterDeRadio'); /* la radio nunca se cae por esto */ }
  }

  function necesitaExciterRadio(genero) {
    const g = String(genero || window.state?.autoComposerGenre || '').toLowerCase();
    if (window.RADIO_EXCITER === 0) return false;
    if (window.RADIO_EXCITER === 1) return true;
    // MÓVIL REAL: el altavoz del teléfono no reproduce <150 Hz en NINGÚN género — el
    // "hardtechno ya trae armónicos propios" era una suposición y el oído la desmintió
    // (2026-08-01, "en móvil radio hardtechno los graves se oyen mal"). En el teléfono
    // el exciter entra SIEMPRE: convierte el sub inaudible en octava audible, y la
    // radio además ROTA de género, así que una condición por género de arranque se
    // quedaba obsoleta a la primera transición. En escritorio (altavoces con graves)
    // se mantiene el criterio original: solo techno limpio.
    const esMovilReal = window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE === true);
    if (esMovilReal) return true;
    return g === 'techno';
  }

  function envolverSalidaConExciterRadio(playbackCtx, nodoEntrada, genero) {
    if (!playbackCtx || !nodoEntrada || !necesitaExciterRadio(genero)) return nodoEntrada;
    // UNO U OTRO, NUNCA LOS DOS. Con el exciter dentro del render (alimentado solo del
    // grave) este de salida sobra, y encadenarlos excitaría los armónicos ya generados:
    // distorsión de la distorsión. La condición es la misma que allí y no depende del orden
    // en que se monten las dos cadenas.
    return nodoEntrada;
  }

  // ══ EXCITER DE GRAVES DENTRO DEL RENDER ═══════════════════════════════════════════
  // POR QUÉ AQUÍ Y NO EN LA SALIDA (2026-08-30). El exciter de la radio procesa el trozo YA
  // MEZCLADO, así que la misma no linealidad recibe el bajo, el pad grave y el kick a la
  // vez — y una no linealidad con varias entradas no solo genera armónicos: genera las
  // sumas y diferencias de sus frecuencias, que no son armónicos de nada. Medido con la
  // cadena aislada y un sub sostenido: UNA fuente grave deja 2,1 % de energía no armónica;
  // DOS, 6,3 %. Ni estrechar la banda (6,2 %) ni cambiar la curva por tanh (10,9 %) lo
  // arreglan, porque el problema no es la curva sino cuántas fuentes comparten la curva.
  //
  // Dentro del render los buses TODAVÍA están separados, así que aquí se puede alimentar el
  // exciter solo de lo que necesita octava en un altavoz de teléfono: el bajo y el kick. El
  // pad grave y las demás voces sostenidas se quedan fuera y dejan de intermodular.
  //
  // Se engancha en dos tiempos porque los canales melódicos NACEN PEREZOSOS —el de una
  // pista no existe hasta su primer disparo—: al montar se toman los buses que ya existen
  // (channels.bass, drumsBus) y durante el bucle de pasos se van sumando las pistas graves
  // del AutoDJ (bass_synth, bass_mid, reese, sub, 808) según aparecen.
  //
  // UNA SOLA VOZ GRAVE, NO TODAS (2026-09-01, el usuario: "sigue sucio industrial").
  // La intención escrita arriba es "EL bajo y el kick", en singular, pero se enganchaban
  // TODAS las pistas graves que iban naciendo — y la medida de esta misma cabecera dice que
  // el problema no es la curva ni la dosis, sino CUÁNTAS fuentes comparten la curva.
  // Industrial es el caso extremo del catálogo: es el único género con dos pistas de grave
  // propias (`bass_synth` + `bass_mid`), así que con el bus de batería eran TRES fuentes
  // intermodulando, cuando con dos la basura ya se triplica (2,1 % → 6,3 %).
  // `bass_mid` sale de la lista por definición propia: es la "definición sobre el
  // infernalbass", o sea la banda que el exciter existe para fabricar. Excitar lo que ya
  // está definido no añade octava, solo barro.
  const PISTAS_GRAVES_DEL_EXCITER = /(^|_)(bass|bass_synth|sub|808|reese)$/;

  function montarExciterDeGravesEnRender(ctx, genero) {
    if (!ctx || !necesitaExciterRadio(genero)) return null;
    const destino = window.masterBus;
    if (!destino) return null;
    try {
      const entrada = ctx.createGain();
      entrada.gain.value = 1;
      const subBanda = ctx.createBiquadFilter();
      subBanda.type = 'lowpass'; subBanda.frequency.value = 150; subBanda.Q.value = 0.7;
      const generadorArmonicos = ctx.createWaveShaper();
      // Sin sobremuestreo (12-10): la entrada está por debajo de 150 Hz y x² solo la dobla; con la mezcla real de techno
      // y rock, el 4x cambiaba la salida a −102 dB. Era un 4x por trozo de radio que no compraba nada.
      generadorArmonicos.oversample = 'none';
      const curva = new Float32Array(1024);
      for (let i = 0; i < 1024; i += 1) { const x = (i / 511.5) - 1; curva[i] = x * x; }
      generadorArmonicos.curve = curva;
      const soloArmonicos = ctx.createBiquadFilter();
      soloArmonicos.type = 'highpass'; soloArmonicos.frequency.value = 125; soloArmonicos.Q.value = 0.7;
      const presencia = ctx.createBiquadFilter();
      presencia.type = 'lowpass'; presencia.frequency.value = 900; presencia.Q.value = 0.5;
      const ganancia = ctx.createGain();
      // LA DOSIS SALE DE `gananciaExciterDe`, NO DE UNA COPIA (2026-09-01, del oído del
      // usuario: "en los géneros fuertes se oye sucio y embarrado" en la radio del móvil).
      // Al mover el exciter dentro del render se copió la tabla por género… pero se perdió
      // la REBAJA DE MÓVIL a 0,45, que se había puesto el 30 de agosto por esta misma queja.
      // Resultado: en el teléfono, los géneros sin fila propia —metal, punk, drumandbass—
      // recibían 0,72, un 60 % más de dosis de la que el oído había aprobado, y justo en el
      // aparato donde el exciter entra SIEMPRE. Dos copias de la misma decisión que
      // divergieron: la clase de bug más repetida del repo.
      ganancia.gain.value = gananciaExciterDe(genero);
      entrada.connect(subBanda); subBanda.connect(generadorArmonicos);
      generadorArmonicos.connect(soloArmonicos); soloArmonicos.connect(presencia);
      presencia.connect(ganancia); ganancia.connect(destino);

      const enganchados = new Set();
      const enganchar = (nodo, clave) => {
        if (!nodo || enganchados.has(clave)) return;
        try { nodo.connect(entrada); enganchados.add(clave); } catch (_e) { window.RedDeFallos?.anotar(_e, 'exciter-de-radio.js · enganchar'); /* un enganche fallido no tumba el render */ }
      };
      // El bajo del patrón y la batería (del kick solo pasa el grave: el lowpass quita el resto).
      const canales = window.channels || {};
      // CLAVES CON PREFIJO: el bajo del patrón y la pista melódica del AutoDJ se llaman
      // los DOS `bass` pero son nodos distintos. Con la clave a secas, el segundo se daba
      // por enganchado y el bajo del AutoDJ —que en synthwave y fusion es el que suena—
      // se quedaba fuera del exciter (cazado al verificar, no razonando).
      enganchar(canales.bass && (canales.bass.pdcDelay || canales.bass.pan), 'patron:bass');
      // LA BATERÍA SE QUEDA FUERA (2026-09-01, VERIFICADO A OÍDO por el usuario: con
      // `RADIO_EXCITER_GAIN=0` industrial "suena más limpio" → la suciedad era el exciter).
      // La medida de la cabecera manda: UNA fuente grave deja 2,1 % de energía no armónica y
      // DOS, 6,3 %. Meter el bus de batería junto al bajo son exactamente dos, y en los
      // géneros duros la peor pareja posible: el kick va permanentemente contra su tope
      // (velocidad media 1,39 medida en industrial, recortada a 1,3 por triggerKick), así
      // que la curva recibe un grave enorme y constante con el que intermodular.
      // Y no lo necesita: el exciter existe para dar octava audible al SUB SOSTENIDO en un
      // altavoz de teléfono, y el kick ya trae su propio click —su parte audible en móvil no
      // hay que fabricarla—. Con el bajo solo, la curva vuelve al 2,1 % medido.
      return {
        entrada,
        // Se llama durante el bucle de pasos: suma las pistas graves del AutoDJ que hayan
        // ido naciendo. Barato: un Set y ninguna reconexión repetida.
        recogerPistasGraves() {
          try {
            if (typeof window.canalesMelodicosActivos !== 'function') return;
            // TOPE DE UNA: en cuanto hay una voz grave del AutoDJ en la curva, no entra
            // otra. Dubstep y drum'n'bass declaran `bass_synth` Y `reese`, e industrial
            // `bass_synth` y `bass_mid`: sin tope, los géneros de bajo más elaborado —que
            // son justo los "fuertes"— eran los que más fuentes metían a intermodular.
            const yaHayVozGrave = [...enganchados].some((c) => String(c).startsWith('voz:'));
            if (yaHayVozGrave) return;
            const activos = window.canalesMelodicosActivos() || {};
            for (const pista of Object.keys(activos)) {
              const clave = 'voz:' + pista;
              if (enganchados.has(clave)) continue;
              if (!PISTAS_GRAVES_DEL_EXCITER.test(String(pista).toLowerCase())) continue;
              const canal = activos[pista];
              enganchar(canal && (canal.fader || canal.filter || canal.gain), clave);
              return;   // una y basta
            }
          } catch (_e) { window.RedDeFallos?.anotar(_e, 'exciter-de-radio.js · recogerPistasGraves'); /* idem */ }
        },
        pistas() { return Array.from(enganchados); },
      };
    } catch (_e) {
      return null;
    }
  }

  function asegurarBaseRadioElectronica(genero) {
    // LA MEMORIA DEL GÉNERO SE APUNTA AUNQUE ESTA FUNCIÓN NO ACTÚE (2026-07-30). La resiembra
    // de percusión al rotar (más abajo) compara con `generoDePatrones`, y ese apunte vivía
    // DENTRO de esta función — que aborta aquí mismo para todo género que no necesite backing
    // electrónico. Consecuencia: en techno → rock → techno, durante el rock la memoria seguía
    // diciendo "techno", así que al volver no detectaba cambio y NO resembraba: el kick y el
    // bajo se quedaban con lo que dejó la banda. Justo el arrastre que la resiembra venía a
    // matar. Se apunta también en la ruta que ABORTA — pero solo ahí: en la ruta normal el
    // apunte va al FINAL, después de comparar, o la memoria estaría al día antes de usarla y
    // la resiembra no se dispararía nunca.
    if (!window.state || !window.ExciterDeRadio.necesitaBackingGrooveRadio(genero)) {
      if (window.state) {
        window.UtilesDeRadio.RadioEstado.generoDePatrones = String(genero || window.state.autoComposerGenre || '').toLowerCase();
      }
      return;
    }
    const patronesGenero = window.AUTO_COMPOSER_GENRE_PATTERNS || {};
    const g = String(genero || window.state.autoComposerGenre || 'techno').toLowerCase();
    // ONCE GÉNEROS SONABAN CON LA PERCUSIÓN DE TECHNO EN RADIO (2026-09-15, el usuario:
    // "un golpe de caja colado, como un adorno de batería, en modo radio en móvil"). El
    // respaldo caía a `patronesGenero.techno` para cualquier género sin fila propia, y sin
    // fila están: hardrock, grunge, funk, pop, funkrock, blues, jazz, celtic, balkan y los
    // dos virtuales. O sea que en radio un JAZZ o un CELTA llevaban debajo el kick, la caja
    // y el charles de techno — que es palabra por palabra la queja ya escrita en el bloque de
    // abajo ("pasa de género en género SIN ACOPLARSE, es un golpe de palo de madera y está
    // super destacado"), atribuida entonces solo a la falta de resiembra.
    //
    // Dos arreglos, en este orden:
    //   · GÉNERO VIRTUAL primero: órbita y palimpsesto llegan con su nombre virtual y su fila
    //     nunca era alcanzable (el patrón recurrente de esta casa, ver applyGenreDrumPresets).
    //   · PARENTESCO después: si no hay fila propia, la presta el pariente MUSICAL, no techno.
    //     Y si ni eso, `mixed`, que es el neutro — techno era la peor elección posible para
    //     los diez géneros acústicos de la lista.
    // El mapa es un punto de partida defendible (el swing de gypsyswing para el jazz, el
    // backbeat de rock para las guitarras, balkanbeats para lo balcánico), pero QUIÉN presta a
    // quién es decisión de oído y no está validada.
    const PRESTA_PATRON = {
      hardrock: 'rock', grunge: 'rock', funkrock: 'rock', pop: 'rock',
      funk: 'soul', blues: 'soul', jazz: 'gypsyswing',
      celtic: 'world', balkan: 'balkanbeats',
    };
    const gVirtual = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(patronesGenero, g) : g;
    const fuente = patronesGenero[gVirtual]
      || patronesGenero[PRESTA_PATRON[g]]
      || patronesGenero.mixed
      || null;
    if (!fuente || !window.state.patterns) return;
    // EL BAJO NO ENTRA SI YA TIENE LÍNEA COMPUESTA (2026-07-28).
    //
    // Este respaldo existe para que la electrónica no salga sin base en radio, y para la
    // percusión es correcto: kick/snare/hihat/clap no tienen clip melódico que los toque.
    // El BAJO sí. Si la pista `bass` tiene clips MIDI con notas y además se rellena su
    // patrón, suenan LOS DOS: la línea compuesta y el patrón de respaldo, con notas
    // distintas y a la vez. Dos graves sumándose en la misma banda es exactamente lo que
    // el usuario oyó como "el grave petardea, sale sucio", y solo en radio — que es el
    // único sitio donde corre esta función.
    //
    // Su propia telemetría lo enseñaba: should/trigger bass 213/213 pero `actual` 438,
    // el doble de notas realmente disparadas que de llamadas al secuenciador.
    const clipsDeArreglo = (window.state.arrangement && window.state.arrangement.clips)
      || (window.arrangementState && window.arrangementState.clips) || [];
    const clipsMidi = window.state.midiClips || window.midiClips || {};
    // EL BAJO NO SIEMPRE SE LLAMA `bass` (2026-09-01, del diagnóstico en vivo del usuario en
    // industrial: `bass:128/128` pero `actual bass:492`, ×3,8 — el mismo síntoma que el
    // comentario de arriba da por curado). El guard miraba SOLO la pista `bass`, y media
    // electrónica lleva su grave en `bass_synth` (industrial, hardtechno…): sus blueprints ni
    // siquiera crean `bass`, así que "no tiene línea" salía true y el respaldo le sembraba un
    // bajo secuenciado ENCIMA del infernalbass compuesto. Y peor: industrial no tiene fila
    // propia de patrones, así que el bajo prestado era LITERALMENTE EL DE TECHNO, ajeno a su
    // armonía. Dos graves a la vez en la misma banda = "el grave petardea, sale sucio".
    // Cualquier pista de rol grave con notas cuenta como línea propia.
    const ROLES_DE_GRAVE = /^(bass|bass_synth|bass_mid|sub|reese|808)$/;
    // …SALVO CUANDO EL GRAVE SE DELEGA AL SECUENCIADOR A PROPÓSITO (2026-09-01, corrección
    // del mismo día). En los ~11 electrónicos cuyo mapa declara `bass_synth` y NO `bass`
    // —acid, dnb, dubstep, hardtechno, trance, goa, psytrance, industrial, gabber, hardcore,
    // dark— `elGraveLoLlevaElSintetico` VACÍA el clip de bajo a propósito porque el grave lo
    // toca este patrón: aquí "no hay clip con notas" no significa que falte una línea, es la
    // ruta oficial. Sin este guard, la comprobación de arriba veía notas en una pista grave
    // hermana (industrial tiene `bass_mid`) y retiraba el patrón… dejando al género SIN BAJO.
    // Es exactamente el bug r346 ([[bajo-mudo-en-electronicos-clip-vs-patron]]), que costó
    // tres hipótesis de oído fallidas y se cazó con un espía sobre triggerBass.
    const graveDelegadoAlSecuenciador = typeof window.elGraveLoLlevaElSintetico === 'function'
      && window.elGraveLoLlevaElSintetico('bass');
    // LA DELEGACIÓN SE LEÍA AL REVÉS (2026-09-06, traza del móvil en hardtechno: bass 95/93
    // pero `actual` 249; reproducido en el PC: bass 168 + bass_synth 310 = actual 478).
    // `elGraveLoLlevaElSintetico` significa lo que dice su propia definición: el grave lo
    // lleva `bass_synth` y el clip de `bass` se VACÍA para que no suenen dos. El guard de
    // arriba lo entendía como "lo toca este patrón" y, con la delegación activa, sembraba el
    // patrón de pasos de `bass` ENCIMA de la línea compuesta de `bass_synth`: dos graves a la
    // vez, la misma firma del bug que este bloque dice haber curado (+6 dB en la banda con
    // menos margen; "el bajo satura" en hard techno, solo en radio). Y el caso r346 —el
    // género sin bajo— era el receptor sin notas, no la delegación en sí. Así que: si el
    // grave está delegado, la línea propia es la del RECEPTOR (bass_synth con notas); si no
    // lo está, cualquier rol grave con notas. En ambos casos, sin línea → entra el respaldo.
    const tieneNotas = (c) => { const mc = clipsMidi[c.midiClipId]; return !!(mc && Array.isArray(mc.notes) && mc.notes.length); };
    const bajoYaTieneLinea = clipsDeArreglo.some((c) => {
        if (!c) return false;
        const pista = String(c.trackId || '').toLowerCase();
        if (graveDelegadoAlSecuenciador) return pista === 'bass_synth' && tieneNotas(c);
        return ROLES_DE_GRAVE.test(pista) && tieneNotas(c);
      });
    // PERCUSIÓN QUE SÍ CAMBIA DE GÉNERO (2026-07-30, queja recurrente del usuario: "el
    // kick/snare en radio pasa de género en género SIN ACOPLARSE con los demás
    // instrumentos, como por encima; es un golpe de palo de madera y está super
    // destacado"). La causa estaba aquí: este relleno solo actuaba `if (!activo)`, o sea
    // SOLO con el patrón vacío. En la primera canción sembraba bien, y a partir de ahí el
    // patrón ya tenía contenido → al rotar de género NADIE lo volvía a escribir y seguía
    // sonando la percusión del género ANTERIOR encima de la música nueva. Peor con el
    // refuerzo de techno de abajo, que fija el hihat A FUEGO (0,88-1,0 en cada corchea) y
    // no se deshacía al salir de techno: ese hihat clavado sobre un flamenco o un house es
    // literalmente el "palo de madera por encima".
    //
    // Ahora se recuerda QUÉ GÉNERO sembró estos patrones y se resiembra cuando cambia. Se
    // respetan las pistas que el usuario haya bloqueado (lockedTracks), y no se toca el
    // bajo si ya tiene línea propia.
    const generoQueSembro = String(window.UtilesDeRadio.RadioEstado.generoDePatrones || '');
    const cambioDeGeneroDePatrones = (generoQueSembro !== '') && generoQueSembro !== String(g || '');
    const bloqueadaPorUsuario = (track) => !!(window.state.lockedTracks
      && typeof window.state.lockedTracks.has === 'function' && window.state.lockedTracks.has(track));
    // NO BASTA CON NO SEMBRARLO: HAY QUE BORRARLO (2026-09-01, segundo dump del usuario, en
    // EDM: `bass 24/24` pero `actual 57` — el mismo doble grave que ya se había arreglado el
    // día anterior). El guard de arriba solo evitaba ESCRIBIR, y `state.patterns.bass`
    // PERSISTE entre canciones y géneros: sembrado una sola vez —en la primera canción,
    // antes de que existieran los clips, o en cualquier género que de verdad no tenga línea
    // propia— seguía disparando para siempre encima del bajo compuesto de todos los géneros
    // siguientes. Es la misma lección que el comentario de al lado documenta para la
    // percusión ("el patrón ya tenía contenido → nadie lo volvía a escribir"), con la vuelta
    // de tuerca de que aquí lo que hace falta es RETIRARLO. Se respeta el bloqueo del usuario.
    if (bajoYaTieneLinea && !bloqueadaPorUsuario('bass')
        && Array.isArray(window.state.patterns.bass)
        && window.state.patterns.bass.some((v) => Number(v) > 0)) {
      window.state.patterns.bass = new Array(window.state.patterns.bass.length).fill(0);
      // …Y EL BANCO TAMBIÉN (2026-09-06): los sembradores llaman a syncPatternToBank y esta
      // retirada no lo hacía, así que el banco conservaba el patrón y volvía a volcarse: la
      // bitácora de radio apuntaba "retirado" en CADA compás (77 veces en 50 s) mientras el
      // patrón seguía sonando (should bass 168 en 20 s, con bass_synth 310 encima).
      try { if (typeof syncPatternToBank === 'function') syncPatternToBank('bass'); } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'radio: sincronizar el banco del bajo retirado'); }
      // UNA VEZ POR CANCIÓN EN LA BITÁCORA (2026-11-04): en techno el patrón vuelve en cada trozo —lo reescriben el
      // arreglo (clips `bass` con patternId), la variante de batería y la siembra del género— y se apuntaba dos veces
      // por trozo: la bitácora del 📋 (tope 300) perdía las líneas de calidad y cortes. No suena doble: medido con
      // __radioTrace, `bass` should 80 · actual 0 con el grave delegado en bass_synth.
      const cancionDeLaRetirada = Number(window.state && window.state.autoComposerSongCounter) || 0;
      if (window.UtilesDeRadio.RadioEstado.bajoRetiradoEnCancion !== cancionDeLaRetirada) {
        window.UtilesDeRadio.RadioEstado.bajoRetiradoEnCancion = cancionDeLaRetirada;
        window.UtilesDeRadio.apuntarRadio('bajo', 'patrón de respaldo retirado: la pista grave ya tiene línea propia');
      }
    }
    ['kick', 'snare', 'hihat', 'clap', 'bass'].forEach((track) => {
      if (track === 'bass' && bajoYaTieneLinea) return;
      if (bloqueadaPorUsuario(track)) return;
      const patronFuente = Array.isArray(fuente[track]) ? fuente[track] : null;
      if (!patronFuente) return;
      if (!Array.isArray(window.state.patterns[track])) window.state.patterns[track] = new Array(16).fill(0);
      const actual = window.state.patterns[track];
      const activo = actual.some((paso) => paso === true || paso === 1 || (typeof paso === 'number' && paso > 0));
      if (!activo || cambioDeGeneroDePatrones) {
        for (let i = 0; i < actual.length; i += 1) actual[i] = patronFuente[i] || 0;
        // VELOCITIES EN PIE CON EL PATRÓN (2026-08-26, sonda radio: techhouse snare
        // trigger 18 → actual 0). El backing-groove (applyBandDrumPattern) pone las
        // velocities a 0 donde SU patrón no golpea; esta resiembra escribía el patrón
        // nuevo SIN tocar las velocities → golpes del patrón nuevo cayendo en ceros
        // del patrón viejo = percusión muda ("dos rejillas", la del bajo, otra vez).
        // Neutras a 1: el groove/fills del género las re-esculpen después.
        // LA VELOCIDAD SALE DEL PATRÓN FUENTE, NO DE UN 1 PLANO (2026-08-26, oído:
        // "el kick en radio pasa de un género a otro sin cambiar en absoluto"). Poner
        // TODAS a 1 arreglaba el mudo, sí, pero de paso borraba en cada cambio de género
        // el único sitio donde la tabla puede declarar sombra — y en radio el género
        // cambia cada dos por tres, así que la percusión salía plana toda la sesión.
        // Ahora la sombra declarada (un fantasma de 0,35) llega como fantasma; lo que no
        // trae número sigue entrando a 1, que es lo que curó el mudo.
        const velResembrada = window.state.patternVelocities && window.state.patternVelocities[track];
        if (Array.isArray(velResembrada)) {
          for (let i = 0; i < velResembrada.length; i += 1) {
            const valorFuente = Number(patronFuente[i % patronFuente.length]);
            velResembrada[i] = (Number.isFinite(valorFuente) && valorFuente > 0 && valorFuente < 1)
              ? valorFuente
              : 1;
          }
        }
        try { if (typeof syncPatternToBank === 'function') syncPatternToBank(track); } catch (_e) { window.RedDeFallos?.anotar(_e, 'exciter-de-radio.js · asegurarBaseRadioElectronica'); /* noop */ }
      }
    });
    window.UtilesDeRadio.RadioEstado.generoDePatrones = String(g || '');
    refrescarExciterDeRadio(g);
    if (g === 'techno') {
      const refuerzoTechno = {
        // No rellenar 16/16 en radio móvil: binarizado suena como "palo" constante
        // por encima del tema. La firma techno aquí es corchea con acento, no todos
        // los pasos activos.
        hihat: [1, 0, 0.88, 0, 1, 0, 0.88, 0, 1, 0, 0.88, 0, 1, 0, 0.9, 0],
        clap: [0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0],
        snare: [0, 0, 0, 0, 0.7, 0, 0, 0, 0, 0, 0, 0, 0.7, 0, 0, 0.45],
      };
      // SOLO AL SEMBRAR, NO EN CADA COMPÁS (2026-07-30). Este bloque corre en cada compás, y
      // el hihat pasó a ASIGNACIÓN pura (no Math.max) para no rellenar 16/16 — con lo cual
      // borraba en la frontera de cada compás todo lo que escribieran los fills
      // (drum-fills.js, apply-genre-drum-fill) y la transición progresiva de patrón: en
      // techno el hihat quedaba congelado, sin fills y sin transición suave. El refuerzo es
      // una SIEMBRA de identidad, así que solo actúa cuando el patrón se acaba de sembrar o
      // el género acaba de cambiar. Y respeta las pistas bloqueadas por el usuario, que el
      // guard de arriba ya protege y este no.
      const acabaDeSembrarse = cambioDeGeneroDePatrones || !window.state.__refuerzoTechnoAplicado;
      ['hihat', 'clap', 'snare'].forEach((track) => {
        if (!acabaDeSembrarse) return;
        if (bloqueadaPorUsuario(track)) return;
        const actual = window.state.patterns[track];
        if (!Array.isArray(actual)) return;
        const patron = refuerzoTechno[track];
        for (let i = 0; i < Math.min(actual.length, patron.length); i += 1) {
          actual[i] = track === 'hihat' ? (patron[i] || 0) : Math.max(Number(actual[i]) || 0, patron[i] || 0);
        }
        try { if (typeof syncPatternToBank === 'function') syncPatternToBank(track); } catch (_e) { window.RedDeFallos?.anotar(_e, 'exciter-de-radio.js · asegurarBaseRadioElectronica'); /* noop */ }
      });
      if (acabaDeSembrarse) window.state.__refuerzoTechnoAplicado = true;
    } else {
      // Al salir de techno se olvida, para que al volver se vuelva a sembrar su firma.
      window.state.__refuerzoTechnoAplicado = false;
    }
    // schedule-note puede estar leyendo un snapshot creado antes de resembrar. Si no
    // se invalida, el render sigue mudo aunque state.patterns ya tenga base.
    window.state.patternsSnapshot = null;
    window.state.patternsSnapshotBar = -1;
  }

  window.ExciterDeRadio = {
    necesitaBackingGrooveRadio,
    forzarSalidaDirectaRadio,
    gananciaExciterDe,
    refrescarExciterDeRadio,
    necesitaExciterRadio,
    envolverSalidaConExciterRadio,
    montarExciterDeGravesEnRender,
    asegurarBaseRadioElectronica,
  };
})();
