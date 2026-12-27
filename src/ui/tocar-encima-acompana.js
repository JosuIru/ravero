/**
 * TOCAR ENCIMA · ACOMPAÑAR, NO COMPETIR (2026-10-08)
 * ============================================================================
 * El usuario, tras probarlo con una pestaña de YouTube: «aún suena un poco raro» — descompasado, los acordes
 * chocan y la mezcla. Medido el compás contra temas reales, casi siempre cae a 12-33 ms (lo mismo que con clics);
 * lo que sí explica los tres síntomas a la vez es que la banda tocaba TODO encima de un tema que ya lo tiene todo:
 *   · dos bombos a 20 ms el uno del otro no suenan a un golpe sino a un golpe doble — «descompasado» aunque la
 *     rejilla esté bien;
 *   · dos bajos y dos melodías chocan aunque el acorde sea el mismo;
 *   · y todo junto emborrona la mezcla.
 * Un DJ no suma dos temas completos. Mientras se toca encima de una PESTAÑA, la banda toca solo una parte, a
 * elegir (el selector junto al botón 🎧; se recuerda en este navegador):
 *   · lo que falta (por defecto desde el 10-23) · ver «PONE LO QUE FALTA» abajo;
 *   · acompaña · callan bombo, caja/palmas, bajos y la voz principal (la pista donde canta la cara:
 *     RepartoDePapeles.pistaDeVozDe); quedan acordes, pads, arpegios, texturas, charles y percusión ligera;
 *   · ritmo · solo batería y bajo (sobre una balada, un tema sin batería);
 *   · armonía · sin batería, sin bajo y sin voz: acordes, pads, arpegios, texturas;
 *   · entera · como antes.
 * Por el mute del mezclador (setChannelMute: medido, calla de verdad también los canales melódicos — en techno, en
 * 6 s solo salieron notas de chords y texture) y al soltar se devuelve SOLO lo callado aquí: lo que el usuario ya
 * tenía en silencio se queda como estaba. Las grabaciones del mando no: suelen ser un riff o una voz sobre los que
 * sí se quiere la banda entera.
 *
 * LA BANDA, POR DETRÁS (08-10, «la mezcla»). Callar pistas baja la sonoridad, y el lazo de loudness por medidor
 * (meter-loudness-control.js) lo leería como «floja» y SUBIRÍA el resto hasta +2 dB: los pads, más fuertes justo
 * cuando se buscaba aire. Mientras se toca una parte, el lazo se congela con su trim en el suelo (0,75 = −2,5 dB, el
 * mínimo que él mismo admite) y al soltar se devuelve como estaba. Se repone en cada canción nueva: el reroll
 * reinicia el trim.
 *
 * PONE LO QUE FALTA, Y EL RELEVO EN LOS BREAKS (2026-10-23, «se puede mejorar la funcionalidad de tocar encima»).
 * «Acompaña» callaba bombo y bajo SIEMPRE: sobre una guitarra por el micro o un violín la banda no ponía suelo, y
 * en el break de un tema de club —el bombo del tema fuera durante 8 o 16 compases— la pista se quedaba sin pulso
 * justo donde un DJ lo sostiene. Ahora se mira, cada cuarto de segundo, si el tema TRAE GRAVES (OidoDelTema.
 * gravesDe: medido en las referencias, −1…−6 dB con bombo y bajo; en los breaks, −12…−50; una voz o un violín, por
 * debajo de −25). Si los trae, la banda calla bombo, caja/palmas y bajos (como acompaña); si los suelta más de
 * 3 s, entran los de la banda en su compás siguiente; y en cuanto el tema vuelve con su grave (en medio segundo
 * de audio), se apartan otra vez — rápido al salir, que dos bombos a la vez es lo que más se oye; lento al entrar,
 * que un hueco de un tiempo no es un break. La voz principal de la banda calla siempre (el tema ya trae la suya).
 * Si la pestaña se queda en silencio (pausa), la banda sostiene la pista con su ritmo entero.
 * Knob del relevo: TOCAR_ENCIMA_RELEVO a false (lo que falta = acompaña, sin mirar el tema).
 *
 * Knob: TOCAR_ENCIMA_ACOMPANA a false en window (siempre la banda entera, como antes).
 * Cuelga de TocarEncima (tocar-encima.js, que carga antes): TocarEncima.acompanamiento = { empezar, soltar, calladas, modo }.
 */
(function () {
  'use strict';

  const RITMO_QUE_CHOCA = /^(kick|bd|drums?|snare|sd|clap|rim)$/;
  const BATERIA = /^(kick|bd|drums?|snare|sd|clap|rim|hihat|hat|hats|oh|ch|openhat|perc|percussion|ride|crash|cymbal|tom|toms|shaker|tambourine|conga|bongo|cajon|darbuka|tabla|cowbell|claves)$/;
  const GRAVES = /(bass|sub|808)/;
  const VOCES = /^(lead|melody|vocal|guitar_lead|solo|segunda_voz)$/;
  const MODOS = ['falta', 'acompana', 'ritmo', 'armonia', 'entera'];
  const SELECTORES = ['tocarEncimaModo', 'smTocarEncimaModo'];
  const CLAVE_DEL_MODO = 'ravero.tocarEncima.modo';
  const TRIM_DE_ACOMPANAR = 0.75;

  // El relevo: umbrales medidos en las referencias (ver arriba). Entre los dos umbrales no se cambia nada (histéresis).
  const TRAE_GRAVES_DB = -8;
  const SUELTA_GRAVES_DB = -11;
  const SILENCIO_DB = -55;
  const SEGUNDOS_SIN_GRAVES_PARA_ENTRAR = 3;   // con 2, los huecos de un compás del minimal (hawtin) entraban y salían en el mismo instante
  const CADA_CUANTO_SE_MIRA_MS = 250;
  // Se abre un poco antes del 1: el planificador va 0,12-0,24 s por delante y el bombo del 1 tiene que salir.
  const ANTELACION_DE_LA_ENTRADA_S = 0.3;

  let modo = 'falta';
  try { const guardado = window.localStorage.getItem(CLAVE_DEL_MODO); if (MODOS.includes(guardado)) modo = guardado; } catch (e) { modo = 'falta'; }
  let calladasAqui = [];
  // { temaTraeGraves, sinGravesDesde, entrada (temporizador), vigilante } mientras «lo que falta» mira el tema.
  let relevo = null;
  let lazoGuardado = null;   // { activo, trim } mientras el lazo de loudness está congelado aquí

  function esBateria(pista) {
    const nombre = String(pista || '').toLowerCase();
    if (typeof window.isDrumLikeInstrument === 'function') {
      try { if (window.isDrumLikeInstrument(nombre, nombre)) return true; } catch (e) { console.warn('[TocarEncima] isDrumLikeInstrument falló', e); }
    }
    return BATERIA.test(nombre);
  }

  function callaEnEsteModo(pista, pistaDeLaVoz) {
    const nombre = String(pista || '').toLowerCase();
    const esVoz = VOCES.test(nombre) || nombre === pistaDeLaVoz;
    const esGrave = GRAVES.test(nombre);
    if (modo === 'falta') return esVoz || ((!relevo || relevo.temaTraeGraves) && (RITMO_QUE_CHOCA.test(nombre) || esGrave));
    if (modo === 'acompana') return RITMO_QUE_CHOCA.test(nombre) || esGrave || esVoz;
    if (modo === 'ritmo') return !esBateria(nombre) && !esGrave;
    if (modo === 'armonia') return esBateria(nombre) || esGrave || esVoz;
    return false;
  }

  function congelarElLazo() {
    const st = window.state;
    if (!st) return;
    if (!lazoGuardado) lazoGuardado = { activo: window.AUTODJ_METER_LOUDNESS, trim: st.autoDjMeterTrim };
    window.AUTODJ_METER_LOUDNESS = false;
    st.autoDjMeterTrim = TRIM_DE_ACOMPANAR;
  }

  function soltarElLazo() {
    if (!lazoGuardado) return;
    window.AUTODJ_METER_LOUDNESS = lazoGuardado.activo;
    if (window.state && Number.isFinite(Number(lazoGuardado.trim))) window.state.autoDjMeterTrim = lazoGuardado.trim;
    lazoGuardado = null;
  }

  /** Deja calladas justo las pistas que tocan en este modo: devuelve las que ya no (solo las calladas aquí) y calla las
   *  nuevas (no las que el usuario ya tenía en silencio). Se llama al empezar, con cada canción nueva y en cada relevo. */
  function aplicar() {
    const st = window.state;
    if (!st || !st.channels || typeof window.setChannelMute !== 'function') return;
    const genero = String(st.autoComposerGenre || '');
    const pistaDeLaVoz = window.RepartoDePapeles && typeof window.RepartoDePapeles.pistaDeVozDe === 'function'
      ? window.RepartoDePapeles.pistaDeVozDe(genero) : 'lead';
    calladasAqui = calladasAqui.filter((pista) => {
      if (callaEnEsteModo(pista, pistaDeLaVoz)) return true;
      if (st.channels[pista] && st.channels[pista].muted) window.setChannelMute(pista, false);
      return false;
    });
    for (const pista of Object.keys(st.channels)) {
      if (!callaEnEsteModo(pista, pistaDeLaVoz) || st.channels[pista].muted) continue;   // ya callada (por el usuario o por aquí)
      window.setChannelMute(pista, true);
      calladasAqui.push(pista);
    }
  }

  /** Segundos hasta el próximo 1 de la banda (o null si el transporte no lo dice). */
  function segundosHastaElUno() {
    const st = window.state;
    const contexto = window.audioCtx;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    const pasos = Number(window.STEPS) || 16;
    if (!st || !contexto || !(duracionPaso > 0) || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const pasoAhora = Number(st.playbackStepCounter) + (contexto.currentTime - Number(st.nextNoteTime)) / duracionPaso;
    return (((pasos - (pasoAhora % pasos)) % pasos) * duracionPaso) || pasos * duracionPaso;
  }

  function contarElRelevo(texto) {
    const siguiendo = window.TocarEncima && window.TocarEncima.estado ? window.TocarEncima.estado().siguiendo : null;
    if (siguiendo && typeof window.TocarEncima.avisar === 'function') window.TocarEncima.avisar(`Siguiendo: ${Math.round(siguiendo.bpm * 10) / 10} BPM · ${texto}`);
  }

  /** Cada cuarto de segundo: ¿el tema trae graves? Salir es inmediato; entrar, tras 2 s sin ellos y en el 1. */
  function mirarElTema() {
    const oido = window.OidoDelTema;
    const tocarEncima = window.TocarEncima;
    if (!relevo || !oido || typeof oido.gravesDe !== 'function' || !tocarEncima || typeof tocarEncima.audioReciente !== 'function') return;
    const corto = tocarEncima.audioReciente(0.5);
    const largo = tocarEncima.audioReciente(1);
    if (!corto || !largo) return;
    const ahora = oido.gravesDe(corto.muestras, corto.frecuencia);
    const ultimoSegundo = oido.gravesDe(largo.muestras, largo.frecuencia);
    const instante = Date.now();
    const traeAhora = ahora && ahora.nivelDb > SILENCIO_DB && ahora.proporcionDb >= TRAE_GRAVES_DB;
    // Con un segundo entero (a 90 BPM, un bombo por cada 0,67 s puede faltar en medio segundo).
    const sueltaAhora = !ultimoSegundo || ultimoSegundo.nivelDb <= SILENCIO_DB || ultimoSegundo.proporcionDb < SUELTA_GRAVES_DB;
    if (traeAhora) {
      relevo.sinGravesDesde = null;
      if (relevo.entrada) { clearTimeout(relevo.entrada); relevo.entrada = null; }
      if (!relevo.temaTraeGraves) {
        relevo.temaTraeGraves = true;
        aplicar();
        contarElRelevo('el tema vuelve con su bombo y su bajo: la banda se aparta');
      }
      return;
    }
    if (!sueltaAhora || !relevo.temaTraeGraves || relevo.entrada) return;
    if (relevo.sinGravesDesde === null) relevo.sinGravesDesde = instante;
    if (instante - relevo.sinGravesDesde < SEGUNDOS_SIN_GRAVES_PARA_ENTRAR * 1000) return;
    const hastaElUno = segundosHastaElUno();
    const espera = hastaElUno === null ? 0 : Math.max(0, hastaElUno - ANTELACION_DE_LA_ENTRADA_S);
    relevo.entrada = setTimeout(() => {
      if (!relevo) return;
      relevo.entrada = null;
      relevo.temaTraeGraves = false;
      aplicar();
      contarElRelevo('el tema suelta el grave: la banda pone bombo y bajo');
    }, espera * 1000);
  }

  function empezarElRelevo() {
    if (relevo || modo !== 'falta' || window.TOCAR_ENCIMA_RELEVO === false) return;
    relevo = { temaTraeGraves: true, sinGravesDesde: null, entrada: null, vigilante: null };
    // De entrada, lo que traían los últimos 4 s de la escucha: sobre una guitarra o un violín la banda pone su suelo ya.
    const inicio = window.TocarEncima && typeof window.TocarEncima.audioReciente === 'function' ? window.TocarEncima.audioReciente(4) : null;
    const graves = inicio && window.OidoDelTema && typeof window.OidoDelTema.gravesDe === 'function' ? window.OidoDelTema.gravesDe(inicio.muestras, inicio.frecuencia) : null;
    if (graves && (graves.nivelDb <= SILENCIO_DB || graves.proporcionDb < SUELTA_GRAVES_DB)) relevo.temaTraeGraves = false;
    relevo.vigilante = setInterval(() => {
      try { mirarElTema(); } catch (e) { window.RedDeFallos?.avisar?.(e, 'TocarEncima: relevo'); }
    }, CADA_CUANTO_SE_MIRA_MS);
  }

  function soltarElRelevo() {
    if (!relevo) return;
    clearInterval(relevo.vigilante);
    clearTimeout(relevo.entrada);
    relevo = null;
  }

  /** Calla lo que choca con un tema completo según el modo. Idempotente: se vuelve a llamar con cada canción nueva. */
  function empezar() {
    const st = window.state;
    if (window.TOCAR_ENCIMA_ACOMPANA === false || modo === 'entera' || !st || !st.channels || typeof window.setChannelMute !== 'function') return;
    empezarElRelevo();
    aplicar();
    congelarElLazo();
  }

  /** Devuelve lo callado aquí (y solo eso, si sigue callado) y el lazo de loudness. */
  function soltar() {
    const st = window.state;
    soltarElRelevo();
    for (const pista of calladasAqui) {
      if (st && st.channels && st.channels[pista] && st.channels[pista].muted && typeof window.setChannelMute === 'function') window.setChannelMute(pista, false);
    }
    calladasAqui = [];
    soltarElLazo();
  }

  function pintarSelectores() {
    for (const id of SELECTORES) { const selector = document.getElementById(id); if (selector && selector.value !== modo) selector.value = modo; }
  }

  function elegirModo(nuevo) {
    if (!MODOS.includes(nuevo) || nuevo === modo) return;
    modo = nuevo;
    try { window.localStorage.setItem(CLAVE_DEL_MODO, modo); } catch (e) { console.warn('[TocarEncima] sin almacén: el modo vale solo para esta sesión', e); }
    pintarSelectores();
    // Si ya se está tocando encima de una pestaña, el cambio es ya.
    const siguiendo = window.TocarEncima && window.TocarEncima.estado ? window.TocarEncima.estado().siguiendo : null;
    if (siguiendo && siguiendo.origen === 'tema') { soltar(); empezar(); }
  }

  document.addEventListener('change', (evento) => {
    if (evento.target && SELECTORES.includes(evento.target.id)) elegirModo(evento.target.value);
  });
  // Los selectores pueden nacer después (la portada se construye al vuelo): se pintan al primer vistazo.
  setTimeout(pintarSelectores, 0);
  document.addEventListener('DOMContentLoaded', pintarSelectores);

  if (window.TocarEncima) {
    window.TocarEncima.acompanamiento = {
      empezar, soltar, calladas: () => calladasAqui.slice(), modo: () => modo, elegirModo, pintar: pintarSelectores,
      relevo: () => (relevo ? { temaTraeGraves: relevo.temaTraeGraves, esperandoElUno: Boolean(relevo.entrada) } : null),
    };
  }
})();
