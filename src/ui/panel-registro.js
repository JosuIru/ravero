/**
 * PanelRegistro — la memoria del panel: en vez de una foto del instante en que copias el
 * informe, un resumen de TODO lo que ha pasado mientras el panel estaba abierto.
 *
 * Por qué existe: los informes de una sola foto han hecho perder horas en esta base. El
 * usuario oye algo raro, y cuando copia el informe la canción ya cambió de fase, de cara o
 * de género — y lo que me llega es el estado de después. Peor: los defectos que importan
 * son EPISÓDICOS ("de repente suena estridente"), y un muestreo puntual casi nunca cae en
 * el episodio. Aquí se muestrea cada pocos segundos y se guarda lo PEOR de cada canción,
 * que es lo que hay que explicar.
 *
 * Y el botón ⚑: cuando algo suena mal, un clic sella ESE instante con todos sus números.
 * Es la pieza que faltaba para no volver a discutir sobre impresiones — su oído dice
 * CUÁNDO, y el registro dice QUÉ estaba pasando justo entonces.
 *
 * No mide nada por su cuenta: recibe del panel los mismos medidores ya probados.
 * Un solo global, como pide el plan antifrágil: window.PanelRegistro.
 */
(function () {
  'use strict';

  const CADA_MS = 5000;          // Muestrear más a menudo no aporta y cuesta CPU en directo.
  const TOPE_EVENTOS = 120;      // El informe se pega en un chat: tiene que caber.
  const TOPE_MARCAS = 40;   // caben las automáticas y las del usuario
  const CANCIONES_EN_DETALLE = 4;

  let temporizador = null;
  let ayudasGuardadas = null;
  let arrancado = null;          // marca de tiempo del primer muestreo
  let muestras = 0;
  const porCancion = new Map();  // "genero · cara" → agregados
  const eventos = [];
  const marcas = [];
  let ultimoContexto = '';
  let ultimaFase = '';
  let ultimosCortes = 0;
  let ultimoTemazo = null;
  let ultimaFoto = null;
  let transpuestosBase = 0;
  let compasDeLaModulacion = null;
  let compasDelCambioDeCancion = null;
  const COMPASES_DE_GRACIA = 4;
  const COMPASES_DE_GRACIA_CANCION = 8;   // tras un CAMBIO DE CANCIÓN se regenera todo: los clips de la anterior pueden sonar 8 compases   // el contador del motor es de toda la sesión; el informe lo quiere por canción
  const transiciones = [];
  const TOPE_TRANSICIONES = 6;

  const reloj = () => new Date().toTimeString().slice(0, 8);

  /**
   * LA PERCUSIÓN NO SE JUZGA POR AFINACIÓN. Un charles no tiene altura tonal: medirle "notas
   * fuera de escala" daba 100 % y lo registraba como alarma. Tampoco tiene voicing, así que
   * un semitono entre dos golpes no es un acorde mordiéndose. Se le siguen mirando faders y
   * presencia; lo que se calla es lo que no aplica.
   */
  const ES_PERCUSION = /(kick|snare|hihat|hat|clap|perc|tom|ride|crash|cymbal|shaker|tabla|darbuka|conga|bongo|timbal|cowbell|rim|drum|bombo|caja|charles|palmas)/i;

  /**
   * ¿Se puede juzgar la afinación AHORA? Al arrancar, la escala viva todavía es "profile" —
   * la que devolvía cuatro notas y hacía que todo el mundo saliera al 50 % fuera. Registrar
   * alarmas con esa vara es fabricar ruido: durante los primeros compases no se acusa a nadie.
   */
  function escalaFiable(ayudas) {
    try {
      const grados = ayudas.gradosVivos();
      if (!Array.isArray(grados) || grados.length < 5) return false;
      const nombre = String(((window.state || {}).autoComposerScale) || '');
      return nombre !== '' && nombre !== 'profile';
    } catch (error) { return false; }
  }

  function anotarEvento(texto) {
    eventos.push(reloj() + ' ' + texto);
    if (eventos.length > TOPE_EVENTOS) eventos.shift();
  }

  /** Foto cruda del momento, con los medidores del panel. */
  function foto() {
    const a = ayudasGuardadas;
    if (!a) return null;
    const estado = (typeof window !== 'undefined' && window.state) || {};
    const { fase } = a.faseYSeccion();
    const grados = a.gradosVivos();
    const tonica = a.tonicaViva();
    const cara = (estado.autoComposerSongRecipe || {}).name
      || (estado.autoComposerSongRecipe || {}).subgenre || '—';
    const hayEscala = escalaFiable(a);
    const pistas = a.clipsPorPista().map((f) => {
      const registro = a.medirRegistro ? a.medirRegistro(f.notasCrudas) : null;
      const notasFuera = a.detectarFuraDeEscala(f.notasCrudas, grados, tonica);
      const fuera = notasFuera.length;
      // LAS CULPABLES, no solo el porcentaje (2026-09-06): "reese al 34% fuera" obligaba a
      // teorizar sin datos. Ocho notas bastan para ver si es UNA nota plantada (material
      // heredado / grado fijo) o aproximaciones cromáticas dispersas.
      const fueraMuestra = notasFuera.slice(0, 8).map((n) => n.pitch + (n.origen ? '~' + n.origen : '') + '@' + n.compas).join(' ');
      const esPercusion = ES_PERCUSION.test(String(f.pista));
      return {
        pista: f.pista,
        esPercusion,
        juzgable: hayEscala && !esPercusion,
        notas: f.notas,
        fader: a.faderDe(f.pista),
        racimos: a.detectarRacimos(f.notasCrudas).length,
        pctFuera: f.notas ? Math.round((fuera / f.notas) * 100) : 0,
        fueraMuestra,
        rep: a.medirRepeticion(f.notasCrudas),
        fluidez: (!esPercusion && typeof a.medirFluidez === 'function') ? a.medirFluidez(f.notasCrudas) : null,
        midi: registro ? registro.mediana : null,
        midiMax: registro ? registro.maximo : null,
        pctAgudo: registro ? registro.pctAgudo : 0,
        banco: String(((estado.channels || {})[f.pista] || {}).instrument || ''),
        generadores: [...f.generadores].join(','),
        secciones: [...(f.secciones || [])].join(','),
      };
    });
    const nota = (window.PanelTemazo && ayudasGuardadas) ? window.PanelTemazo.puntuar(ayudasGuardadas) : null;
    return {
      genero: estado.autoComposerGenre || '—',
      cara,
      // NÚMERO DE CANCIÓN (2026-09-18): el "cambio de canción" se detectaba comparando
      // género+cara, así que dos canciones SEGUIDAS del mismo género y la misma cara —lo normal
      // cuando se escucha un rato el mismo estilo— pasaban por la MISMA. Ver `contexto`, abajo.
      cancion: Number(estado.autoComposerSongCounter) || 0,
      escala: estado.autoComposerScale || '—',
      // EMOCIÓN DECLARADA (2026-09-07, '¿funciona lo de las emociones?'): el motor la sortea
      // por canción y siete cables la consumen, pero el panel no la decía; sin ella nadie
      // puede cotejar lo declarado con lo que suena (modo, tempo, dinámica).
      emocion: String(estado.autoComposerSongEmotion || '') || '—',
      tonica: Number.isFinite(Number(tonica)) ? Number(tonica) : null,
      // PLAN TONAL SELLADO (2026-09-06): synthwave modula por 'excursión' o 'subida' dentro
      // de la canción; sin saber el viaje y cuántos clips se transpusieron, una nota fija
      // fuera (46@83 46@85 …) no se puede atribuir a "material en la tónica vieja".
      planTonal: (() => { try { const pl = (typeof window.planTonalDeLaCancion === 'function') ? window.planTonalDeLaCancion() : null; return pl && pl.etiqueta ? pl.etiqueta : null; } catch (error) { return null; } })(),
      transpuestos: (Number((window.__autoDjFrescura || {}).transpuestosPorModulacion) || 0) - transpuestosBase,
      fase,
      compas: a.compasActual(),
      salud: a.salud(),
      // PEGADA (2026-09-07, oído: "los electrónicos han perdido forma e intención" tras corregir
      // el groove acumulado del kick): media de la velocity de patrón de los golpes encendidos.
      pegada: (() => {
        const rej = (window.state || {}).patternVelocities || {};
        const media = (pista) => { const v = (rej[pista] || []).slice(0, 16).map(Number).filter((x) => x > 0.05); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; };
        return { kick: media('kick'), snare: media('snare'), hihat: media('hihat') };
      })(),
      temazo: nota,
      pistas,
      // GANANCIAS (2026-09-08, "lo que se comprime con el rato", techno 10,9 → 7,0 dB en una
      // sesión): los lazos publican trims con nombre y los buses los multiplican en un punto;
      // aquí se fotografían todos juntos con el LUFS y el crest, para ver cuál se mueve.
      ganancias: (() => {
        const g = {};
        try {
          g.meterTrim = Number(estado.autoDjMeterTrim); g.satTrim = Number(estado.autoDjSaturationTrim);
          g.presenceTrim = Number(window.__presenceGuardMusicTrim);
          const buses = typeof window.getBusPreGainNodes === 'function' ? window.getBusPreGainNodes() : {};
          g.drumsBus = buses.drums ? Number(buses.drums.gain.value) : NaN;
          g.musicBus = buses.music ? Number(buses.music.gain.value) : NaN;
          g.master = window.masterOutputGain && window.masterOutputGain.gain ? Number(window.masterOutputGain.gain.value) : NaN;
          const m = typeof window.getMasterMeterStats === 'function' ? window.getMasterMeterStats() : null;
          if (m) { g.lufs = Number(m.lufsApprox); g.crest = Number(m.crestDb); g.rms = Number(m.rmsDb); }
          g.voces = Number((estado.__vocesActivas !== undefined ? estado.__vocesActivas : (window.__NGM_VOCES_ACTIVAS)) );
        } catch (e) { window.RedDeFallos?.avisar(e, 'PanelRegistro.ganancias'); }
        for (const k of Object.keys(g)) if (!Number.isFinite(g[k])) delete g[k];
        return g;
      })(),
    };
  }

  /** Guarda lo PEOR de cada canción: el promedio esconde justo el episodio que buscamos. */
  function acumular(f) {
    const clave = f.genero + ' · ' + f.cara;
    if (!porCancion.has(clave)) {
      porCancion.set(clave, {
        muestras: 0, temazoMin: null, temazoMax: null, temazoSuma: 0, temazoN: 0,
        fases: new Set(), escalas: new Set(), emociones: new Set(), pistas: new Map(), desde: reloj(),
      });
      anotarEvento('▶ ' + clave);
    }
    const c = porCancion.get(clave);
    c.muestras += 1;
    c.hasta = reloj();
    if (f.fase && f.fase !== '—') c.fases.add(f.fase);
    if (f.escala && f.escala !== '—') c.escalas.add(f.escala);
    if (f.emocion && f.emocion !== '—') c.emociones.add(f.emocion);
    if (f.temazo && Number.isFinite(f.temazo.nota)) {
      c.temazoSuma += f.temazo.nota; c.temazoN += 1;
    }
    // SEÑAL Y PEGADA POR CANCIÓN (2026-09-07): para ver si la sesión se comprime con el rato
    // ("¿es posible que un género lleve rato y se oiga saturado?") y si la batería pega.
    if (f.salud && f.salud.senal && Number.isFinite(f.salud.senal.rangoDb)) { c.rangoSuma = (c.rangoSuma || 0) + f.salud.senal.rangoDb; c.rangoN = (c.rangoN || 0) + 1; c.rangoMin = c.rangoMin === undefined ? f.salud.senal.rangoDb : Math.min(c.rangoMin, f.salud.senal.rangoDb); }
    if (f.salud && f.salud.saturacion && Number.isFinite(Number(f.salud.saturacion.nearCeilingPct))) { c.techoSuma = (c.techoSuma || 0) + Number(f.salud.saturacion.nearCeilingPct); c.techoN = (c.techoN || 0) + 1; }
    if (f.pegada) for (const k of ['kick', 'snare', 'hihat']) if (Number.isFinite(f.pegada[k])) { c['peg_' + k] = (c['peg_' + k] || 0) + f.pegada[k]; c['pegN_' + k] = (c['pegN_' + k] || 0) + 1; }
    if (f.ganancias) for (const [k, v] of Object.entries(f.ganancias)) { c['gan_' + k] = (c['gan_' + k] || 0) + v; c['ganN_' + k] = (c['ganN_' + k] || 0) + 1; }
    {
      if (c.temazoMin === null || f.temazo.nota < c.temazoMin) c.temazoMin = f.temazo.nota;
      if (c.temazoMax === null || f.temazo.nota > c.temazoMax) c.temazoMax = f.temazo.nota;
    }
    for (const p of f.pistas) {
      if (!c.pistas.has(p.pista)) {
        c.pistas.set(p.pista, {
          maxFuera: 0, maxRacimos: 0, maxMidi: 0, maxAgudo: 0, maxNotas: 0,
          faderMin: null, faderMax: null, repMin: null, repMax: null, generadores: new Set(),
        });
      }
      const g = c.pistas.get(p.pista);
      if (p.juzgable && !f.modulando && !f.trasModulacion) g.maxFuera = Math.max(g.maxFuera, p.pctFuera);
      if (p.juzgable) g.maxRacimos = Math.max(g.maxRacimos, p.racimos);
      g.esPercusion = p.esPercusion;
      g.maxMidi = Math.max(g.maxMidi, Number(p.midiMax) || 0);
      g.maxAgudo = Math.max(g.maxAgudo, p.pctAgudo);
      // La ventana del atril se mira AQUÍ, en la foto (el género cambia a lo largo de la
      // sesión y en el resumen ya no es el mismo): el techo más alto que se declaró.
      try {
        const ventanaFoto = ventanaDeclarada(p.pista);
        if (ventanaFoto) g.techoVentana = Math.max(Number(g.techoVentana) || -Infinity, ventanaFoto[1]);
      } catch (error) { window.RedDeFallos?.avisar(error, 'registro: techo de ventana en la foto'); }
      g.maxNotas = Math.max(g.maxNotas, p.notas);
      if (Number.isFinite(p.fader)) {
        g.faderMin = g.faderMin === null ? p.fader : Math.min(g.faderMin, p.fader);
        g.faderMax = g.faderMax === null ? p.fader : Math.max(g.faderMax, p.fader);
      }
      if (Number.isFinite(p.rep)) {
        g.repMin = g.repMin === null ? p.rep : Math.min(g.repMin, p.rep);
        g.repMax = g.repMax === null ? p.rep : Math.max(g.repMax, p.rep);
      }
      if (p.generadores) g.generadores.add(p.generadores);
      if (p.secciones) (g.secciones || (g.secciones = new Set())).add(p.secciones);
    }
  }

  /**
   * ALARMAS AUTOMÁTICAS (idea del usuario: "los que aparecen en ROJO, ¿no puedes ir
   * registrando? o cuando baja la puntuación mucho"). Los episodios que importan duran unos
   * compases: si hay que estar delante para pulsar ⚑, la mayoría se pierden.
   *
   * Los umbrales son EXACTAMENTE los que el panel ya pinta en rojo, para que lo que se
   * registra sea lo mismo que se ve — si un día cambia el color, cambia el registro.
   * Cada motivo se sella UNA vez por canción, con el peor valor: sin eso, un defecto que
   * dura veinte muestras llenaría el informe con la misma línea repetida.
   */
  const alarmasVistas = new Set();

  /**
   * La franja que el arreglo le asigna a esa pista en ESTE género y EN ESTA SECCIÓN.
   *
   * Lo segundo importa tanto como lo primero: la ventana se desplaza a propósito con la
   * sección —en el build sube 2 semitonos y en el drop 4, porque en el clímax las voces
   * suben; en el break baja 3—. Comparando sólo contra el techo base, la alarma acusaba a
   * cinco pistas de salirse "por 2" y "por 4" en fases build y peak: era exactamente el
   * gesto, medido como defecto. Se usa la misma tabla que el motor, no una copia.
   */
  // EL VIAJE TONAL MUEVE LA VENTANA (2026-10-14, informe del usuario en house classic: «chords se sale de su
  // registro (máx 76, ventana 73)», «pad (máx 64, ventana 62)» con «viaje E → F, subida en el 2.º pico, +1» y
  // 104 clips transpuestos). La subida de tono transpone las notas DESPUÉS de plegarlas a su ventana, así que
  // todo el registro sube con ella: es el gesto, no un defecto. Se suma la subida vigente (solo hacia arriba,
  // y como mucho media octava, que es lo que el plan puede mover).
  function subidaDelViajeTonal() {
    try {
      const plan = typeof window.planTonalDeLaCancion === 'function' ? window.planTonalDeLaCancion() : null;
      // La casa que el motor YA aplicó (run-bar), no casaTonalActual(): esa anota «ya subió» al consultarla.
      const casaAhora = (window.state || {}).autoComposerCasaTonalAplicada;
      if (!plan || !Number.isFinite(Number(plan.casa)) || !Number.isFinite(Number(casaAhora))) return 0;
      const diferencia = ((Math.round(Number(casaAhora) - Number(plan.casa)) % 12) + 18) % 12 - 6;
      return Math.max(0, diferencia);
    } catch (error) { return 0; }
  }

  function ventanaDeclarada(pista) {
    const base = ventanaSinViaje(pista);
    const subida = base ? subidaDelViajeTonal() : 0;
    return base && subida ? [base[0] + subida, base[1] + subida] : base;
  }

  function ventanaSinViaje(pista) {
    try {
      // La que el motor APLICÓ de verdad, si la ha publicado: no siempre es la de la tabla
      // —cuando lo que pide el atril no cabe en el banco, manda el banco— y ya lleva el
      // desplazamiento por sección. Se prefiere siempre a recalcularla aquí.
      const efectiva = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(pista).toLowerCase()];
      if (Array.isArray(efectiva) && efectiva.length === 2 && efectiva.every(Number.isFinite)) return efectiva;
      const tabla = window.REGISTRO_POR_GENERO_Y_ATRIL;
      const genero = String(((window.state || {}).autoComposerGenre) || '').toLowerCase();
      const fila = tabla && tabla[genero];
      const franja = fila && fila[pista];
      if (!Array.isArray(franja) || franja.length !== 2 || !franja.every(Number.isFinite)) return null;
      let desplazamiento = 0;
      try {
        const clave = String((typeof window.getAutoComposerSectionKey === 'function'
          ? window.getAutoComposerSectionKey((window.state || {}).autoComposerMacroPhase) : '') || 'loop').toLowerCase();
        desplazamiento = Number((window.OFFSET_REGISTRO_SECCION || {})[clave]) || 0;
      } catch (error) { desplazamiento = 0; }
      return [franja[0] + desplazamiento, franja[1] + desplazamiento];
    } catch (error) { return null; }
  }

  /** La forma del peor chasquido en una línea: ENTRADA (más señal después) o CORTE (menos), con niveles. */
  function formaDelChasquido(forma) {
    if (!forma || !Array.isArray(forma.muestras) || !forma.muestras.length) return '';
    const m = forma.muestras; const i = Math.max(1, Math.min(m.length - 1, Number(forma.indiceSalto) || 0));
    const rms = (a) => Math.sqrt(a.reduce((suma, v) => suma + v * v, 0) / Math.max(1, a.length));
    const antes = rms(m.slice(0, i)); const despues = rms(m.slice(i));
    const tipo = despues > antes * 1.3 ? 'ENTRADA' : (despues < antes * 0.7 ? 'CORTE' : 'salto en medio');
    const ventana = m.slice(Math.max(0, i - 3), i + 4).map((v) => v.toFixed(2)).join(' ');
    return ' — peor: ' + tipo + ' (rms ' + antes.toFixed(2) + ' → ' + despues.toFixed(2) + ', ' + ventana + ')';
  }

  function revisarAlarmas(f) {
    const cancion = f.genero + ' · ' + f.cara;
    // Los motivos del MISMO instante se juntan en UNA marca. La primera versión hacía una
    // foto por motivo: seis alarmas simultáneas daban seis bloques idénticos de seis líneas
    // —treinta y seis líneas para decir una cosa—, y eso tapa justo lo que hay que ver.
    const motivosDeAhora = [];
    const unaVez = (clave, texto) => {
      const id = cancion + '|' + clave;
      if (alarmasVistas.has(id)) return;
      alarmasVistas.add(id);
      motivosDeAhora.push(texto);
    };

    for (const p of f.pistas) {
      if (!p.notas) continue;
      // NO SE ACUSA A QUIEN NO SE OYE (2026-09-06). Hay pistas que componen y nunca suenan:
      // el theremin y el sawblade quedan apagados por política en los géneros de banda, y
      // sus clips siguen escribiéndose. Medido: son decenas de notas, así que como gasto no
      // importa —no merece la pena tocar la composición por eso—, pero sí ensuciaban el
      // informe con alarmas de afinación y de repetición sobre material que nadie oye.
      // Distinto es el fader que baja EN UNA SECCIÓN: eso es la orquestación haciendo su
      // trabajo y ahí sí hay que juzgar. Por eso el criterio es "callada casi todo el rato",
      // no "callada ahora".
      const calladaSiempre = (typeof ayudasGuardadas.porcentajeCallada === 'function')
        && Number(ayudasGuardadas.porcentajeCallada(p.pista)) >= 90;
      if (calladaSiempre) continue;
      // Afinación y voicing sólo donde significan algo: con escala fiable y en pistas tonales.
      if (p.juzgable && p.racimos > 0) unaVez('rac:' + p.pista, p.pista + ' con ' + p.racimos + ' racimos (acorde mordiéndose)');
      if (p.juzgable && !f.modulando && !f.trasModulacion && p.pctFuera > 20 && p.notas >= 8) unaVez('fuera:' + p.pista, p.pista + ' al ' + p.pctFuera + '% de notas fuera' + (p.fueraMuestra ? ' [' + p.fueraMuestra + ']' : ''));
      // AGUDO NO ES LO MISMO QUE FUERA DE SITIO (2026-09-05). La primera versión saltaba con
      // cualquier pista que viviera por encima de do5, y acusó al ney de asiandub —cuya
      // ventana de diseño es [72,88] justamente para que haga la segunda voz por encima del
      // sitar—. Un umbral fijo no sabe de arreglos. Si la pista tiene ventana declarada en
      // REGISTRO_POR_GENERO_Y_ATRIL, se compara contra ELLA: la alarma pasa a ser "se sale de
      // su sitio", que es un defecto de verdad. Sin ventana declarada se mantiene el umbral.
      const ventana = ventanaDeclarada(p.pista);
      if (!p.esPercusion) {
        if (ventana && Number.isFinite(p.midiMax) && p.midiMax > ventana[1] + 1) {
          unaVez('fuera-ventana:' + p.pista, p.pista + ' se sale de su registro (máx MIDI ' + p.midiMax + ', su ventana acaba en ' + ventana[1] + ')');
        } else if (!ventana && p.pctAgudo >= 50) {
          unaVez('agudo:' + p.pista, p.pista + ' con el ' + p.pctAgudo + '% por encima de do5 (máx MIDI ' + p.midiMax + ') y sin ventana de registro que lo acote');
        }
      }
      // FUERA DE SU TESITURA (2026-09-11, celta: "¿violines o violas?" — era el chelo en su registro tenor).
      // "Se sale de su registro" compara contra el atril del arreglista; esto compara contra lo que el
      // INSTRUMENTO es (FichasDeInstrumento): un chelo con la mediana en Re4 tiene muestras y cabe en su
      // ventana, y aun así suena a viola. Solo en instrumentos de tesitura estrecha, donde el color cambia
      // con la altura.
      if (!p.esPercusion && p.banco && Number.isFinite(p.midi) && p.notas >= 8 && window.FichasDeInstrumento) {
        const tesitura = window.FichasDeInstrumento.tesituraDe(p.banco);
        const estrecha = tesitura && tesitura.aguda - tesitura.grave < 36;
        if (estrecha && (p.midi < tesitura.grave + 6 || p.midi > tesitura.aguda - 6)) {
          unaVez('tesitura:' + p.pista + ':' + p.banco, p.pista + ' (' + tesitura.nombre + ') fuera de su tesitura: mediana MIDI ' + p.midi
            + ', suena a sí mismo entre ' + tesitura.grave + ' y ' + tesitura.aguda);
        }
      }
      if (p.fluidez && /^(lead|instrument|keys|melody)$/.test(p.pista) && p.notas >= 20 && (p.fluidez.saltos >= 35 || p.fluidez.huecos >= 45)) {
        unaVez('fluidez:' + p.pista, p.pista + ' poco fluida (saltos ≥7 st en el ' + p.fluidez.saltos + '% de los pasos, huecos > medio compás en el ' + p.fluidez.huecos + '%, intervalo medio ' + p.fluidez.intervaloMedio + ' st)');
      }
      // EL BAJO DE CLUB REPITE A PROPÓSITO (2026-10-14, informe del usuario: «bass en bucle (0.81)» en house).
      // En los 4×4 el bajo es un riff de un compás que se repite; la variación vive en el filtro y en los
      // giros cada cuatro. Como alarma de «bucle» no dice nada: ahí solo cuenta si pasa de 0,95 (clonado).
      // 11-04 (panel en industrial: «bass_mid en bucle 0,82» y «instrument en bucle 0,92»): bass_mid toca LA MISMA
      // figura que bass_synth una octava arriba (subDeTechnoEnLosContratiempos), y la cama de techno es una nota
      // tenida por compás en la raíz del acorde: repetir es lo que hace una cama. Las dos, con el umbral del clonado.
      const bajoDeClub = /^(bass|bass_synth|bass_mid)$/.test(p.pista)
        && /^(house|deephouse|techhouse|techno|minimal|hardtechno|acid|trance|goa|psytrance|edm|industrial|gabber|hardcore)$/.test(String(f.genero || '').toLowerCase());
      const soloCama = /^(TechnoCama)(,TechnoCama)*$/.test(String(p.generadores || ''));
      const umbralDeBucle = (bajoDeClub || soloCama) ? 0.95 : 0.8;
      if (!p.esPercusion && Number.isFinite(p.rep) && p.rep > umbralDeBucle) unaVez('bucle:' + p.pista, p.pista + ' en bucle (repetición ' + p.rep + ')');
      if (!p.esPercusion && Number.isFinite(p.rep) && p.rep <= 0.05 && p.notas > 30) unaVez('suelta:' + p.pista, p.pista + ' no repite nada (repetición ' + p.rep + ')');
    }

    // REALCE DE CLÍMAX: se avisa cuando acaba de actuar (sube el lead una octava y +8 de
    // velocity en peak/final). No es un defecto: es el gesto que el usuario está juzgando de
    // oído, y sin este aviso no sabe CUÁNDO escuchar.
    try {
      const realce = window.__REALCE_CLIMAX;
      if (realce && (Date.now() - Number(realce.cuando || 0)) < 12000) {
        unaVez('climax', 'AHORA suena el realce de clímax: ' + realce.pista
          + ' sube una octava (' + realce.de + ' → ' + realce.a + ') y +8 de velocity'
          + ' — es lo que se está probando con LEAD_CLIMAX_OCTAVE');
      }
    } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'registro: aviso del realce de clímax'); }

    // SEÑAL: chasquidos, suelo y bloqueos. Una vez por canción cada uno; el conteo de
    // chasquidos se resetea al cambiar de canción para que la alarma sea de ESTA canción.
    if (f.salud && f.salud.senal) {
      const sn = f.salud.senal;
      if (sn.clicks > 0) unaVez('chasquidos', sn.clicks + ' chasquido(s) en la señal (peor salto ' + sn.peorSalto + ')' + (sn.clickPistas && sn.clickPistas.length ? ' — sonaban: ' + sn.clickPistas.join(', ') : '') + (sn.ultimosClicks && sn.ultimosClicks.length ? ' — en compás ' + sn.ultimosClicks.map((c) => (c.compas === null ? '?' : c.compas) + (c.cancion !== undefined ? '/c' + c.cancion : '') + '(' + c.salto + ')').join(' ') : '')
        + formaDelChasquido(sn.formaDelPeor));
      if (sn.aplastado) unaVez('aplastado', 'señal aplastada: rango dinámico de ' + sn.rangoDb + ' dB en 10 s');
      if (sn.longTasks >= 3) unaVez('bloqueos', sn.longTasks + ' bloqueos del hilo (peor ' + sn.peorLongTaskMs + ' ms) — el audio puede romperse');
    }

    // SATURACIÓN: la declara el monitor post-limitador, que es el detector fiable de
    // "suena sucio". Se avisa una vez por canción, con el pico para saber cuánto se pasa.
    if (f.salud && f.salud.saturacion && f.salud.saturacion.saturating) {
      unaVez('satura', 'la MEZCLA satura (pico ' + f.salud.saturacion.peakDb + ' dBFS, '
        + f.salud.saturacion.nearCeilingPct + '% pegado al techo)');
    }

    if (f.temazo && Number.isFinite(f.temazo.nota)) {
      const ahora = f.temazo.nota;
      if (ahora < 45) unaVez('temazo-bajo', 'TEMAZO se hunde a ' + ahora + (f.temazo.loQueMasResta ? ' — ' + f.temazo.loQueMasResta.nombre + ': ' + f.temazo.loQueMasResta.porque : ''));
      // Una CAÍDA fuerte importa aunque la nota siga siendo decente: algo acaba de empeorar.
      if (Number.isFinite(ultimoTemazo) && ultimoTemazo - ahora >= 20 && !f.modulando && !f.trasModulacion) {
        motivosDeAhora.push('el TEMAZO cae de ' + ultimoTemazo + ' a ' + ahora);
      }
      if (!f.modulando && !f.trasModulacion) ultimoTemazo = ahora;
    }

    if (motivosDeAhora.length) marcar('AUTO · ' + motivosDeAhora.join(' + '));
  }

  function muestrear() {
    // El panel puede abrirse (?diagnostico=1) antes de que exista el AudioContext: el tap de
    // señal no pudo engancharse entonces. start() es idempotente; reintentar no cuesta nada.
    if (window.PanelSenal && typeof window.PanelSenal.start === 'function') window.PanelSenal.start();
    // EN PAUSA NO SE FOTOGRAFÍA (2026-09-11, informe de gabber·rave: "máster 0.33 · LUFS −86 · rango 0 dB"
    // parecía una salida muerta y era la pausa para copiar el informe: 20 de 30 muestras con el transporte
    // parado, máster a 0 y medidor a −120, promediadas con la canción). El vigía ya se salta la pausa.
    if (!(window.state && window.state.playing)) return;
    try {
      const f = foto();
      if (!f) return;
      muestras += 1;
      // EL CAMBIO DE CANCIÓN LO DICE EL CONTADOR, NO EL NOMBRE (2026-09-18, dictamen de oído:
      // "parece que se va a parar" en reggae, con el panel marcando novedad 0).
      //
      // Esto comparaba `genero · cara`: si el AutoDJ encadenaba dos canciones de reggae·roots
      // —lo normal escuchando un rato el mismo estilo— el contexto NO cambiaba, así que no se
      // llamaba a `PanelTemazo.reiniciarFases()` y el Map `celulasVistas` seguía acumulando las
      // células de las canciones ANTERIORES. A partir de la segunda canción, cualquier figura
      // "ya había sonado antes" y el eje de NOVEDAD se pegaba a 0 — en reggae, en flamenco y en
      // todo lo que se escuchara seguido. Se acusaba al compositor de no desarrollar cuando lo
      // que fallaba era la cuenta: el arnés, que mide una canción aislada, no encontraba ni un
      // SIN-NOVEDAD ni una COLA-RECICLADA en reggae, rock ni house.
      // Con el contador, dos canciones distintas son dos canciones aunque compartan cara, y un
      // reroll dentro de la misma canción sigue sin reiniciar nada.
      const contexto = f.genero + ' · ' + f.cara + ' · #' + (f.cancion || 0);
      if (contexto !== ultimoContexto) {
        if (ultimoContexto) {
          anotarEvento('CAMBIO de canción: ' + ultimoContexto + ' → ' + contexto);
          // FOTO DE LA TRANSICIÓN (2026-09-06): el instante donde más defectos reales han
          // salido en esta base. Se guarda la ÚLTIMA foto de la canción que se va y la
          // PRIMERA de la que llega, lado a lado, para no tener que reconstruirlo cruzando
          // alarmas con el registro de eventos.
          transiciones.push({ cuando: reloj(), de: ultimoContexto, a: contexto, antes: ultimaFoto, despues: f });
          if (transiciones.length > TOPE_TRANSICIONES) transiciones.shift();
          if (window.PanelSenal && typeof window.PanelSenal.reset === 'function') window.PanelSenal.reset();
          // El historial de fases del TEMAZO es de ESTA canción: mezclado con las anteriores, el
          // eje de dramaturgia comparaba la intro de una con el pico de otra.
          if (window.PanelTemazo && typeof window.PanelTemazo.reiniciarFases === 'function') window.PanelTemazo.reiniciarFases();
          transpuestosBase = Number((window.__autoDjFrescura || {}).transpuestosPorModulacion) || 0;
          compasDeLaModulacion = null;
          compasDelCambioDeCancion = Number(f.compas) || 0;
        }
        ultimoContexto = contexto;
      }
      // (ORDEN, 2026-09-06: este bloque iba DESPUÉS de `ultimaFoto = f` y de acumular(f) —
      // comparaba la foto consigo misma y nunca modulaba; informe de acid: 'pad al 100 % fuera'
      // con la tónica recién cambiada y sin MODULANDO.)
      // VENTANA DE GRACIA AL MODULAR (2026-09-06, informe de reggae): en la foto en que la
      // tónica pasa de 47 a 46 todas las pistas salen al 86-100 % fuera y cinco segundos
      // después al 0-2 %. El juez cambia de tónica un instante antes que el material, y esa
      // única foto fabricaba los "PEOR 95-100 % fuera" de todas las canciones. Esa foto y la
      // siguiente no juzgan afinación ni caída del TEMAZO.
      f.modulando = !!(ultimaFoto && Number.isFinite(ultimaFoto.tonica) && Number.isFinite(f.tonica) && ultimaFoto.tonica !== f.tonica);
      // …Y LA GRACIA VA POR COMPASES, NO POR FOTOS (informe de reggae 22:01, build fd0f9e9):
      // 10 s después de pasar de Si a La♭ el bajo seguía en Si (47 52 54 59) y la alarma
      // salió sin MODULANDO. A 75 BPM un clip de 4 compases dura 13 s: hasta que los clips
      // que existían al modular se regeneran, el material viejo es esperable, no un fallo.
      if (f.modulando) compasDeLaModulacion = Number(f.compas) || 0;
      const desdeModulacion = compasDeLaModulacion === null ? null : Number(f.compas) - compasDeLaModulacion;
      const desdeCancion = compasDelCambioDeCancion === null ? null : Number(f.compas) - compasDelCambioDeCancion;
      // Informe de asiandub (00:18:57): lead al 41 % fuera con notas de la canción anterior a
      // 4 compases justos del cambio — la gracia de modulación se quedaba corta para un cambio
      // de canción entero, donde se regenera TODO.
      f.trasModulacion = !f.modulando && (
        (desdeModulacion !== null && desdeModulacion >= 0 && desdeModulacion < COMPASES_DE_GRACIA)
        || (desdeCancion !== null && desdeCancion >= 0 && desdeCancion < COMPASES_DE_GRACIA_CANCION));
      f.compasesDesdeModulacion = compasDeLaModulacion === null ? null : Number(f.compas) - compasDeLaModulacion;
      ultimaFoto = f;
      if (f.fase && f.fase !== ultimaFase) {
        if (ultimaFase) anotarEvento('fase ' + ultimaFase + ' → ' + f.fase + ' (compás ' + f.compas + ')');
        ultimaFase = f.fase;
      }
      const cortes = Number((f.salud || {}).cortes) || 0;
      if (cortes > ultimosCortes) {
        anotarEvento('CORTE de audio (van ' + cortes + ') en ' + contexto + ', fase ' + f.fase);
        ultimosCortes = cortes;
      }
      acumular(f);
      revisarAlarmas(f);
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'panel: registro de sesión');
    }
  }

  function arrancar(ayudas) {
    ayudasGuardadas = ayudas;
    if (temporizador) return;
    if (!arrancado) arrancado = reloj();
    muestrear();
    temporizador = setInterval(muestrear, CADA_MS);
  }

  function parar() {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
  }

  /**
   * El usuario marca un instante: "esto que acabo de oír". Guarda la foto ENTERA, porque
   * cuando algo suena mal no sabemos de antemano qué número lo explica.
   */
  function marcar(nota) {
    const f = foto();
    if (!f) return null;
    const lineas = [];
    lineas.push('⚑ ' + reloj() + (nota ? ' — ' + nota : ''));
    lineas.push('   ' + f.genero + ' · ' + f.cara + ' · ' + f.escala + (Number.isFinite(f.tonica) ? ' tónica ' + f.tonica : '') + (f.planTonal ? ' · viaje ' + f.planTonal : '') + (Number.isFinite(f.transpuestos) ? ' · transpuestos ' + f.transpuestos : '') + (f.modulando ? ' · MODULANDO (no se juzga afinación)' : (f.trasModulacion ? ' · ' + f.compasesDesdeModulacion + ' compases tras modular (no se juzga afinación)' : '')) + ' · fase ' + f.fase + ' · compás ' + f.compas
      + (f.temazo ? ' · TEMAZO ' + f.temazo.nota : ''));
    for (const p of f.pistas.filter((x) => x.notas > 0).slice(0, 8)) {
      // El mismo criterio que en las alarmas: donde la afinación no se puede juzgar —sin
      // escala fiable, o en percusión— se pone un guion. Un "100 % fuera" en el charles es
      // un dato FALSO, y en un informe se lee como un hallazgo.
      const afinacion = p.juzgable ? ('rac ' + p.racimos + ' · ' + p.pctFuera + '% fuera')
        : (p.esPercusion ? 'percusión (no se juzga afinación)' : 'sin escala fiable: no se juzga');
      lineas.push('   ' + String(p.pista).padEnd(13)
        + ' fader ' + (p.fader === null ? '—' : p.fader.toFixed(2))
        + ' · MIDI ' + (p.midi === null ? '—' : p.midi + '/' + p.midiMax) + ' (' + p.pctAgudo + '%>72)'
        + ' · ' + afinacion + ' · rep ' + p.rep + (p.fluidez ? ' · fl saltos ' + p.fluidez.saltos + '% huecos ' + p.fluidez.huecos + '%' : '')
        + ' · ' + (p.generadores || '—') + (p.secciones ? ' @' + p.secciones : ''));
    }
    marcas.push(lineas.join('\n'));
    if (marcas.length > TOPE_MARCAS) marcas.shift();
    const esAutomatica = String(nota || '').startsWith('AUTO ·');
    anotarEvento((esAutomatica ? '⚑ alarma' : '⚑ marca del usuario') + (nota ? ': ' + nota : ''));
    return marcas[marcas.length - 1];
  }

  const dos = (n) => (Number.isFinite(n) ? n.toFixed(2) : '—');

  function resumen() {
    if (!muestras) return null;
    const lineas = [];
    lineas.push('=== REGISTRO DE LA SESIÓN (desde ' + arrancado + ', ' + muestras + ' muestras cada '
      + Math.round(CADA_MS / 1000) + ' s) ===');
    // Esto se pega en un chat: tiene que caber. Se cuentan TODAS las canciones, pero sólo se
    // detallan las últimas, y de cada una sólo las pistas con algo que decir. Un informe de
    // 16 000 caracteres no lo pega nadie, y lo que sobra tapa lo que importa.
    const todas = [...porCancion];
    const detalladas = todas.slice(-CANCIONES_EN_DETALLE);
    if (todas.length > detalladas.length) {
      lineas.push('(' + todas.length + ' canciones en total; se detallan las ' + detalladas.length + ' últimas: '
        + todas.slice(0, -CANCIONES_EN_DETALLE).map(([k]) => k).join(', ') + ' quedan resumidas)');
    }
    for (const [clave, c] of detalladas) {
      const medio = c.temazoN ? Math.round(c.temazoSuma / c.temazoN) : null;
      lineas.push('');
      lineas.push(clave + '  [' + c.desde + '–' + (c.hasta || c.desde) + ', ' + c.muestras + ' muestras]'
        + (medio === null ? '' : '  TEMAZO ' + medio + ' (min ' + c.temazoMin + ', max ' + c.temazoMax + ')'));
      {
        const rangoMedio = c.rangoN ? (c.rangoSuma / c.rangoN).toFixed(1) : null;
        const techoMedio = c.techoN ? (c.techoSuma / c.techoN).toFixed(1) : null;
        const peg = ['kick', 'snare', 'hihat'].map((k) => (c['pegN_' + k] ? k + ' ' + (c['peg_' + k] / c['pegN_' + k]).toFixed(2) : null)).filter(Boolean).join(' · ');
        if (rangoMedio !== null || techoMedio !== null || peg) {
          lineas.push('  señal: ' + (rangoMedio !== null ? 'rango ' + rangoMedio + ' dB (mín ' + c.rangoMin.toFixed(1) + ')' : 'rango —')
            + (techoMedio !== null ? ' · pegado al techo ' + techoMedio + '%' : '') + (peg ? ' · pegada ' + peg : ''));
      {
        const gm = (k) => (c['ganN_' + k] ? (c['gan_' + k] / c['ganN_' + k]) : null);
        const partes = [['musicBus', 'música'], ['drumsBus', 'batería'], ['meterTrim', 'meterTrim'], ['satTrim', 'satTrim'], ['presenceTrim', 'presence'], ['master', 'máster'], ['lufs', 'LUFS'], ['crest', 'crest']]
          .map(([k, e]) => { const v = gm(k); return v === null ? null : e + ' ' + (k === 'lufs' || k === 'crest' ? v.toFixed(1) : v.toFixed(2)); }).filter(Boolean);
        if (partes.length) lineas.push('  ganancias: ' + partes.join(' · '));
      }
        }
      }
      const sinAvisos = []; const mudas = [];
      lineas.push('  fases: ' + ([...c.fases].join(', ') || '—') + ' · escalas: ' + ([...c.escalas].join(', ') || '—') + ' · emoción: ' + ([...(c.emociones || [])].join(', ') || '—'));
      // Sólo lo PEOR de cada pista: es lo que hay que explicar, y lo que un promedio esconde.
      for (const [pista, g] of [...c.pistas].sort((a, b) => b[1].maxNotas - a[1].maxNotas)) {
        if (!g.maxNotas) continue;
        if (g.esPercusion) continue;   // sus avisos no aplican; ocupa sitio sin decir nada
        if (g.faderMax !== null && g.faderMax <= 0.02) { mudas.push(pista + ' (' + g.maxNotas + ' notas)'); continue; }
        const avisos = [];
        if (g.maxFuera >= 15) avisos.push('PEOR ' + g.maxFuera + '% fuera');
        if (g.maxRacimos > 0) avisos.push('hasta ' + g.maxRacimos + ' racimos');
        // AGUDO NO ES FUERA DE SITIO, tampoco en el resumen (2026-09-07). La alarma
        // instantánea ya comparaba contra la ventana del atril; este resumen seguía con el
        // umbral fijo de do5 y acusaba al ney de asiandub ("llegó a 89%>72") cuando su
        // ventana es [72,88] justamente para cantar por encima del sitar. Con ventana se
        // avisa sólo si se SALE de ella; sin ventana, el umbral de siempre.
        if (Number.isFinite(g.techoVentana)) {
          if (g.maxMidi > g.techoVentana + 1) avisos.push('se sale de su registro (máx MIDI ' + g.maxMidi + ', ventana hasta ' + g.techoVentana + ')');
        } else if (g.maxAgudo >= 40) avisos.push('llegó a ' + g.maxAgudo + '%>72 (máx MIDI ' + g.maxMidi + ')');
        if (g.repMax !== null && g.repMax >= 0.9) avisos.push('bucle (rep ' + g.repMax + ')');
        if (g.repMin !== null && g.repMin <= 0.1) avisos.push('nada vuelve (rep ' + g.repMin + ')');
        if (!avisos.length) { sinAvisos.push(pista); continue; }
        lineas.push('  ' + String(pista).padEnd(13) + ' fader ' + dos(g.faderMin) + '–' + dos(g.faderMax)
          + ' · MIDI máx ' + (g.maxMidi || '—')
          + '  ⚠ ' + avisos.join(' · ')
          + '  [' + ([...g.generadores].join(' / ') || '—') + ']' + (g.secciones ? ' @' + [...g.secciones].join('/') : ''));
      }
      if (sinAvisos.length) lineas.push('  sin nada que reprochar: ' + sinAvisos.join(', '));
      // Se dicen, aunque no se juzguen: una pista que compone y nunca suena no es un error
      // de afinación, pero saberlo importa —o debería sonar, o no debería componerse—.
      if (mudas.length) lineas.push('  componen y NO se oyen (no se juzgan): ' + mudas.join(', '));
    }
    // TENDENCIA DE LA SESIÓN (2026-09-07): ¿se comprime con el rato? Primeras tres canciones
    // contra las últimas tres, en rango dinámico, techo y TEMAZO. Con seis o más canciones.
    {
      const lista = [...porCancion.values()].filter((c) => c.rangoN);
      // MISMO GÉNERO (2026-09-07): comparar ingravidez+flamenco (mucho rango) con asiandub (dub,
      // comprimido por idioma) daba 'SE COMPRIME' en falso. Solo cuando las tres primeras y las
      // tres últimas son del mismo género; si no, se enseña sin alarma.
      const generoDe = (c) => String(c.genero || '').split(' · ')[0];
      const mismoGenero = lista.length >= 6 && new Set([...lista.slice(0, 3), ...lista.slice(-3)].map(generoDe)).size === 1;
      if (lista.length >= 6) {
        const media = (arr, f) => { const v = arr.map(f).filter((x) => Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
        const ini = lista.slice(0, 3); const fin = lista.slice(-3);
        const rIni = media(ini, (c) => c.rangoSuma / c.rangoN); const rFin = media(fin, (c) => c.rangoSuma / c.rangoN);
        const tIni = media(ini, (c) => (c.techoN ? c.techoSuma / c.techoN : NaN)); const tFin = media(fin, (c) => (c.techoN ? c.techoSuma / c.techoN : NaN));
        const zIni = media(ini, (c) => (c.temazoN ? c.temazoSuma / c.temazoN : NaN)); const zFin = media(fin, (c) => (c.temazoN ? c.temazoSuma / c.temazoN : NaN));
        lineas.push('');
        lineas.push('--- TENDENCIA (3 primeras canciones → 3 últimas) ---');
        {
          const gm = (c, k) => (c['ganN_' + k] ? c['gan_' + k] / c['ganN_' + k] : NaN);
          const tramo = (k) => { const a = media(ini, (c) => gm(c, k)); const b = media(fin, (c) => gm(c, k)); return (a === null || b === null) ? null : [a, b]; };
          const partes = [['musicBus', 'bus música'], ['drumsBus', 'bus batería'], ['meterTrim', 'meterTrim'], ['presenceTrim', 'presence'], ['master', 'máster'], ['lufs', 'LUFS'], ['crest', 'crest'], ['rms', 'RMS']]
            .map(([k, e]) => { const t = tramo(k); if (!t) return null; const dec = /lufs|crest|rms/.test(k) ? 1 : 2; const sube = t[1] > t[0] * 1.08 || (k === 'lufs' && t[1] > t[0] + 1) || (k === 'rms' && t[1] > t[0] + 1); const baja = k === 'crest' && t[1] < t[0] - 1; return e + ' ' + t[0].toFixed(dec) + ' → ' + t[1].toFixed(dec) + (sube ? ' ↑' : baja ? ' ↓' : ''); }).filter(Boolean);
          if (partes.length) lineas.push('  ganancias: ' + partes.join(' · ') + '   (↑ sube con el rato · crest ↓ = menos respiración)');
        }
        lineas.push('  rango dinámico ' + (rIni === null ? '—' : rIni.toFixed(1)) + ' → ' + (rFin === null ? '—' : rFin.toFixed(1)) + ' dB'
          + (tIni !== null && tFin !== null ? ' · pegado al techo ' + tIni.toFixed(1) + '% → ' + tFin.toFixed(1) + '%' : '')
          + (zIni !== null && zFin !== null ? ' · TEMAZO ' + Math.round(zIni) + ' → ' + Math.round(zFin) : '')
          + (rIni !== null && rFin !== null && rFin < rIni * 0.7 ? (mismoGenero ? '  ⚠ SE COMPRIME CON EL RATO' : '  (géneros distintos: no se compara)') : ''));
      }
    }
    if (transiciones.length) {
      lineas.push('');
      lineas.push('--- TRANSICIONES (última foto de la que se va → primera de la que llega) ---');
      const resumenPista = (foto) => (foto && foto.pistas ? foto.pistas.filter((p) => p.notas > 0 && p.fader > 0.02)
        .slice(0, 6).map((p) => p.pista + (p.juzgable ? ' ' + p.pctFuera + '%' : '') + (p.racimos ? ' rac' + p.racimos : ''))
        .join(' · ') : '—');
      for (const t of transiciones.slice(-4)) {
        lineas.push('⇄ ' + t.cuando + ' · ' + t.de + ' → ' + t.a);
        lineas.push('   antes  [' + (t.antes ? t.antes.fase : '—') + (t.antes && t.antes.temazo ? ' · TEMAZO ' + t.antes.temazo.nota : '') + ']  ' + resumenPista(t.antes));
        lineas.push('   después[' + (t.despues ? t.despues.fase : '—') + (t.despues && t.despues.temazo ? ' · TEMAZO ' + t.despues.temazo.nota : '') + ']  ' + resumenPista(t.despues));
      }
    }
    // Las del usuario primero y aparte: valen más que las automáticas, porque las pone un
    // oído. Una alarma dice que un número se salió; una marca suya dice que sonó mal.
    const suyas = marcas.filter((m) => !m.includes('AUTO ·'));
    const automaticas = marcas.filter((m) => m.includes('AUTO ·'));
    if (suyas.length) {
      lineas.push('');
      lineas.push('--- MOMENTOS QUE MARCASTE TÚ (' + suyas.length + ') ---');
      for (const m of suyas) lineas.push(m);
    }
    if (automaticas.length) {
      lineas.push('');
      lineas.push('--- SALTARON SOLAS: algo se puso en rojo (' + automaticas.length + ') ---');
      for (const m of automaticas.slice(-10)) lineas.push(m);
    }
    if (eventos.length) {
      lineas.push('');
      lineas.push('--- LO QUE PASÓ (últimos ' + eventos.length + ') ---');
      for (const e of eventos.slice(-40)) lineas.push('  ' + e);
    }
    return lineas.join('\n');
  }

  function estado() {
    return { muestras, canciones: porCancion.size, marcas: marcas.length, corriendo: !!temporizador, desde: arrancado };
  }

  function limpiar() {
    porCancion.clear(); eventos.length = 0; marcas.length = 0; transiciones.length = 0; ultimaFoto = null;
    muestras = 0; arrancado = null; ultimoContexto = ''; ultimaFase = ''; ultimosCortes = 0;
    ultimoTemazo = null; alarmasVistas.clear();
  }

// ── INFORME PARA PEGAR ────────────────────────────────────────────────────
/**
 * Todo el estado en un bloque de texto, para pegarlo de una vez.
 *
 * Por qué existe: las fichas de `npm run audita` se toman en corridas headless, con las
 * caras y fases que le tocan al azar — nunca las tuyas. Y durante una sola sesión de
 * escucha el usuario tuvo que copiar a mano la traza, los faders, los cortes y el sello,
 * en cuatro mensajes distintos. Esto es la misma información que una ficha, pero de la
 * sesión REAL: el género que suena, la cara que salió y la fase en la que está.
 */
function informe(ayudas) {
  const { faseYSeccion, salud, gradosVivos, clipsPorPista, tonicaViva, faderDe, detectarCapadas,
    detectarRacimos, detectarFuraDeEscala, medirRepeticion, medirRegistro, compasActual, num, ventana,
    elEstado, porcentajeCallada } = ayudas;
  const { fase, seccion } = faseYSeccion();
  const st = elEstado();
  const s = salud();
  const grados = gradosVivos();
  const filas = clipsPorPista().sort((a, b) => b.notas - a.notas);
  const capadas = detectarCapadas(filas);
  const tonica = tonicaViva();
  const lineas = [];

  lineas.push('=== RAVERO · informe del panel ===');
  lineas.push(`build ${s.build} · ${new Date().toTimeString().slice(0, 8)}`);
  // LA CARA FIJADA SE DICE (2026-10-03, el usuario: "minimal parece siempre la misma canción"): cinco
  // canciones seguidas de dub-techno no las da la bolsa, las da una cara forzada (selector de cara o
  // `?cara=` en la URL) que el informe pintaba igual que una sorteada.
  const caraFijada = String(window.__forceSongRecipe || '');
  lineas.push(`género ${st.autoComposerGenre || '—'} · cara ${(st.autoComposerSongRecipe || {}).name || (st.autoComposerSongRecipe || {}).subgenre || '—'}${caraFijada ? ' (FIJADA a mano: no rota)' : ''} · emoción ${st.autoComposerSongEmotion || '—'}`
    + ` · escala ${st.autoComposerScale || '—'} · tónica ${tonica}`);
  lineas.push(`fase ${fase} · sección ${seccion} · compás ${compasActual()} · canción nº ${num(st.autoComposerSongCounter, '—')} · ${Math.round(Number(st.bpm) || 0)} BPM`);
  lineas.push(`grados vivos: ${Array.isArray(grados) ? grados.join(',') : '—'}`);
  if (window.PlanDeCancion && typeof window.PlanDeCancion.resumen === 'function') lineas.push(`PLAN · ${window.PlanDeCancion.resumen()}`);
  if (window.PlanDeSesion && typeof window.PlanDeSesion.resumen === 'function' && window.PlanDeSesion.resumen()) lineas.push(window.PlanDeSesion.resumen());
  if (window.Suite && typeof window.Suite.resumen === 'function' && window.Suite.resumen()) lineas.push(window.Suite.resumen());
  if (window.MotivoDeLaSesion && typeof window.MotivoDeLaSesion.resumen === 'function' && window.MotivoDeLaSesion.resumen()) lineas.push(window.MotivoDeLaSesion.resumen());
  // Lo que se ha quedado cambiado desde el minuto 1 (2026-10-04, "tras media hora enredando todo suena peor").
  if (window.FotoDelSonido && typeof window.FotoDelSonido.informe === 'function') {
    try { lineas.push(...window.FotoDelSonido.informe()); } catch (e) { window.RedDeFallos?.avisar(e, 'foto del sonido en el informe'); }
  }
  if (window.DerivaDeGenero && typeof window.DerivaDeGenero.resumen === 'function' && window.DerivaDeGenero.resumen()) lineas.push(window.DerivaDeGenero.resumen());
  if (window.TrazaDeGestos && typeof window.TrazaDeGestos.resumen === 'function') { const g = window.TrazaDeGestos.resumen(); lineas.push('GESTOS · ' + (g || 'ninguno disparado en esta canción')); }
  if (window.VigiaDeGanancia && typeof window.VigiaDeGanancia.ultimas === 'function') {
    const v = window.VigiaDeGanancia.ultimas(6);
    if (v.length) lineas.push('VIGÍA · subidas de nivel: ' + v.map((a) => (a.motivo ? '' : '⚠ ') + '+' + a.subidaDb + ' dB@' + a.bar + (a.motivo ? ' (' + a.motivo + ')' : ' SIN MOTIVO → ' + (a.partes[0] ? a.partes[0].etiqueta + ' ' + (a.partes[0].dB !== null ? a.partes[0].dB + ' dB' : a.partes[0].texto) : 'material'))).join(' · '));
  }
  const modulo = window.PanelTemazo;
  const t = modulo ? modulo.puntuar(ayudas) : null;
  if (t) {
  lineas.push('');
  lineas.push(`TEMAZO ${t.nota === null ? '—' : t.nota}/100 · ${t.veredicto}`
    + `  [${t.ejes.map((e) => e.nombre + ' ' + (e.nota === null ? '—' : e.nota)).join(' · ')}]`);
  if (t.loQueMasResta) lineas.push(`  lo que más resta: ${t.loQueMasResta.nombre} — ${t.loQueMasResta.porque}`);
  // CAPAS POR FASE: quién suena en cada fase y con qué peso de fader (media). Es la prueba de
  // si el plan de capas por sección se aplica de verdad (2026-09-06).
  try {
    const capas = (window.PanelTemazo && typeof window.PanelTemazo.capasPorFase === 'function') ? window.PanelTemazo.capasPorFase() : [];
    if (capas.length) lineas.push('  capas por fase: ' + capas.join(' · '));
  } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'informe: capas por fase'); }
  }
  lineas.push('');
  lineas.push(`SALUD · contexto ${s.contexto} ${s.sampleRate}Hz · CORTES ${s.cortes} (peor ${s.peorCorte}s)`
    + ` · resyncs ${s.resyncs} (${s.resyncsCriticos} críticos, lag ${s.lagMs}ms, peor ${s.peorLagMs}ms)`);
  // Sin censo instalado getStats() devuelve ceros, y "voces 0 · 0 nodos/s" con música sonando se lee
  // como un dato (2026-09-11: casi despista el diagnóstico de una ralentización). Se dice que no se midió.
  const vocesYNodos = s.censoInstalado
    ? `voces ${s.vocesVivas} (pico ${s.vocesPico}) · ${s.nodosPorSegundo} nodos/s`
    : 'voces y nodos/s sin medir (censo apagado: botón «medir voces» en SALUD)';
  lineas.push(`       ${vocesYNodos} · ${s.memoriaMB} MB`);
  // EQUIPO (2026-09-16, primer informe de PC flojo antes de la beta: 880 cortes y ningún dato de
  // la máquina). Sin núcleos, memoria y QUÉ hizo el motor al ahogarse (eco, alivio, freeze) un
  // informe de tester no distingue "falta máquina" de "el motor gasta de más".
  try {
    const nucleos = navigator.hardwareConcurrency || '?';
    const memoriaEquipo = navigator.deviceMemory ? navigator.deviceMemory + ' GB' : '? GB';
    const gamaBaja = typeof window.isLowEndDevice === 'function' ? (window.isLowEndDevice() ? 'sí' : 'no') : '?';
    let perfil = '?';
    try { perfil = typeof performanceProfile === 'string' ? performanceProfile : '?'; } catch (error) { perfil = '?'; }
    let tierGuardado = '0';
    try { tierGuardado = localStorage.getItem('NGM_AUDIO_TIER') || '0'; } catch (error) { tierGuardado = '?'; }
    const alivio = (window.AlivioDeCarga && typeof window.AlivioDeCarga.estado === 'function') ? window.AlivioDeCarga.estado() : null;
    const textoAlivio = alivio ? `alivio ${alivio.aliviado ? 'PUESTO' : 'no'} (${JSON.stringify(Object.fromEntries(Object.entries(alivio).filter(([clave]) => !['activo', 'aliviado', 'ciclosTranquilos'].includes(clave))))})` : 'alivio ?';
    // Desde el plan de fluidez 2.2 (11-03) el escritorio ya no pone ultraestable al atascarse: lo que dice si hay
    // protección es el préstamo (congelado-prestado.js), con su motivo; el ultraestable queda para el móvil.
    const prestamo = window.CongeladoPrestado && typeof window.CongeladoPrestado.estado === 'function' ? window.CongeladoPrestado.estado() : null;
    const freeze = (prestamo && prestamo.prestado ? `protección PUESTA (${prestamo.motivos.join(', ')}; ${prestamo.compasesLimpios}/${prestamo.compasesParaVolver} compases limpios)` : 'protección no')
      + (window.state && window.state.autoComposerUltraStableMode ? ' · ultraestable PUESTO' : '')
      + (window.VigiaDeFluidez ? ` · vigía ${window.VigiaDeFluidez.estado().nivel}/${window.VigiaDeFluidez.estado().nivelMaximo}${window.VigiaDeFluidez.estado().medidaPrecisa === false ? ' (medida sin marca de salida)' : ''}` : '');
    lineas.push(`EQUIPO · ${nucleos} núcleos · ${memoriaEquipo} · gama baja ${gamaBaja} · perfil ${perfil} · tier ${tierGuardado} · ${textoAlivio} · ${freeze} · lite ${window.AUDIO_ENGINE_LITE ? 'sí' : 'no'}`);
  } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'informe: equipo'); }
  // La señal, no las notas: pico, cuánto se pega al techo y si el propio monitor lo declara
  // saturado. Sin esto, "suena sucio y distorsionado" no lo veía ninguna medida del panel.
  if (s.saturacion) {
    lineas.push(`       SEÑAL · pico ${s.saturacion.peakDb} dBFS · pegado al techo ${s.saturacion.nearCeilingPct}%`
      + ` · clip ${s.saturacion.clipPct}%${s.saturacion.saturating ? '  ⚠ SATURANDO' : ''}`);
  }
  // Chasquidos, ruido de suelo y bloqueos del hilo: lo que el oído llama "sucio", "chasca" o
  // "va a trompicones" y ninguna medida de notas puede ver.
  if (s.senal) {
    lineas.push(`       ESCUCHA · chasquidos ${s.senal.clicks} (peor salto ${s.senal.peorSalto})`
      + ` · rango dinámico ${s.senal.rangoDb === null ? '—' : s.senal.rangoDb + ' dB'}${s.senal.aplastado ? '  ⚠ APLASTADO' : ''}`
      + ` · bloqueos ${s.senal.longTasks} (peor ${s.senal.peorLongTaskMs} ms)`);
  }
  // NOTAS ESTIRADAS (2026-09-11, usuario escuchando celta: "¿las notas estiradas las podemos cazar en el panel?").
  // "Estirada" al oído tiene varias causas y quienSono solo miraba una (los semitonos a la muestra, que daban 0).
  // El disparador apunta el MOTIVO de cada nota sospechosa (trigger-one-shot, resumenEstiradas): muestra
  // transpuesta, bucle, nota más larga que su material, deslizamiento, adorno. Se lista por pista con las últimas.
  try {
    const estiradas = window.CazadorDeEstiradas ? window.CazadorDeEstiradas.estiradas(90) : null;
    if (estiradas && estiradas.length) {
      lineas.push('       ESTIRADAS (últimos 90 s) · ' + estiradas.map((fila) => fila.texto).join('  |  '));
    } else if (estiradas) {
      lineas.push('       ESTIRADAS (últimos 90 s) · ninguna nota sospechosa');
    }
  } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'informe: notas estiradas'); }
  // TIEMPO POR PISTA (2026-09-11, usuario: "quieren tocar muy rápido… ¿los relojes?"). Si los intervalos entre
  // notas no caen en múltiplos del paso, el problema es de reloj; si caen pero hay muchas más juntas que una
  // semicorchea, es de material (ráfagas, adornos); el desfase buscado dice quién las empuja adelante.
  try {
    const tiempos = window.CazadorDeEstiradas ? window.CazadorDeEstiradas.tiempos(60) : null;
    if (tiempos && tiempos.length) lineas.push('       TIEMPO (últimos 60 s) · ' + tiempos.map((fila) => fila.texto).join('  |  '));
  } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'informe: tiempo por pista'); }
  lineas.push('');
  lineas.push('PISTAS (notas · fader · MIDI mediana/máx · %>72 · racimos · %fuera · repetición · generador @sección con la que se compuso)');
  for (const f of filas) {
    const fader = faderDe(f.pista);
    const racimos = detectarRacimos(f.notasCrudas).length;
    const fuera = detectarFuraDeEscala(f.notasCrudas, grados, tonica).length;
    const pct = f.notas ? Math.round((fuera / f.notas) * 100) : 0;
    const callada = porcentajeCallada(f.pista);
    const capada = !capadas.some((c) => c.pista === f.pista) ? ''
      : (callada !== null && callada >= 70) ? ' CALLADA-' + callada + '%' : ' baja-ahora';
    const reg = medirRegistro(f.notasCrudas);
    // La tabla juzga con el MISMO criterio que las alarmas (2026-09-06). Antes no: en el
    // mismo informe, `perc` salía aquí con "26 % fuera" y tres líneas más abajo con
    // "percusión (no se juzga afinación)". Dos criterios para la misma pista en la misma
    // hoja es peor que cualquiera de los dos por separado — quien lo lea no sabe cuál creer.
    const esPercusionFila = ES_PERCUSION.test(String(f.pista));
    const afinacionFila = esPercusionFila ? 'percusión (no se juzga)'
      : (!Array.isArray(grados) ? 'sin escala fiable' : `rac ${racimos} · ${pct}% fuera`);
    lineas.push(`  ${f.pista.padEnd(14)} ${String(f.notas).padStart(4)} · ${fader === null ? ' — ' : dos(fader)}${capada}`
      + ` · MIDI ${reg ? reg.mediana + '/' + reg.maximo : '—'} · ${reg ? reg.pctAgudo : 0}%>72`
      + ` · ${afinacionFila} · rep ${medirRepeticion(f.notasCrudas)}`
      + ` · ${[...f.generadores].join(',') || '—'}`);
  }
  if (s.fallos.length) {
    lineas.push('');
    lineas.push('FALLOS');
    for (const f of s.fallos.slice(0, 10)) lineas.push(`  [${f.tipo}] ${f.sitio} ×${f.veces} — ${String(f.mensaje).slice(0, 120)}`);
  }
  // Y todo lo que ha pasado mientras el panel estuvo abierto, no sólo este instante.
  try {
    const registro = ventana().PanelRegistro && ventana().PanelRegistro.resumen();
    if (registro) { lineas.push(''); lineas.push(registro); }
  } catch (error) { if (ventana().RedDeFallos) ventana().RedDeFallos.avisar(error, 'panel: resumen de sesión'); }

  return lineas.join('\n');
}

  window.PanelRegistro = { arrancar, parar, marcar, resumen, informe, estado, limpiar };
}());
