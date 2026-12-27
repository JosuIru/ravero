/**
 * TOCAR ENCIMA · LAS SECCIONES DEL TEMA, A TIEMPO (2026-10-28; lo de 08-10 sacado de tocar-encima.js, que pasaba de 800)
 * ============================================================================
 * Que la banda se calme cuando el tema se calma y crezca en el estribillo. Cada compás oído deja su energía
 * (OidoDelTema.energiaPorCompas: nivel y densidad de golpes) en los compases de la banda que cubre, y la fase macro de la
 * banda (intro/groove/build/peak/break/outro: la que decide qué capas suenan y con cuánta fuerza) sale de ahí por el gancho
 * faseEn de AlineacionExterna. Por FRASES de 4 compases, no compás a compás (parpadearía), y RELATIVA al propio tema (sus
 * percentiles 10 y 90): un tema flojo también tiene su estribillo. Nunca intro ni outro: el outro cerraría la canción. En
 * una grabación las secciones se saben de antemano (está entera): la banda llega a la vez al estribillo.
 *
 * A TIEMPO (10-28, «¿se podría mejorar más?»). En la pestaña solo hay lo ya oído: un compás entra en la cuenta cuando ya ha
 * sonado entero y le toca medida, y la banda reaccionaba unos compases tarde. Dos atajos:
 *   · EL GOLPE DE ENERGÍA, AL MOMENTO. Cada medio segundo, el nivel del último segundo contra el de los ~8 anteriores: si
 *     cae o sube de golpe (un break que entra, el drop que llega) dos veces seguidas, la banda pasa a break o peak desde el
 *     compás SIGUIENTE, sin esperar a la medida. Lo medido manda en cuanto llega.
 *   · LA FRONTERA QUE VIENE. Casi todo tema cambia de sección en múltiplos de 8 compases. Los saltos de energía oídos dicen
 *     en qué compás (módulo 8) caen; si el tema viene subiendo (build), en la próxima frontera la banda entra en peak A LA
 *     VEZ que el tema en vez de una frase después. Si se equivoca, el golpe de energía lo corrige en un segundo.
 * Knob: TOCAR_ENCIMA_SECCIONES = false. Cuelga de TocarEncima: TocarEncima.secciones = { apuntar, faseEn, soltar, estado }.
 */
(function () {
  'use strict';

  const COMPASES_POR_FRASE = 4;
  const COMPASES_MINIMOS_PARA_SECCIONES = 6;
  const COMPASES_RECORDADOS = 64;
  const RANGO_MINIMO_DB = 6;   // un tema casi plano no tiene secciones: que no las invente el ruido

  const COMPASES_POR_SECCION = 8;
  const SALTO_QUE_ES_FRONTERA = 0.3;          // del rango del tema, entre un compás y el anterior
  const FRONTERAS_PARA_CREERSELO = 2;
  const ACUERDO_DE_LAS_FRONTERAS = 0.6;

  const CADA_CUANTO_SE_MIRA_MS = 500;
  const PESO_DE_LA_REFERENCIA = 0.06;         // memoria de ~8 s (a medio segundo por mirada)
  const GOLPE_MINIMO_DB = 4;
  const GOLPE_EN_RANGOS = 0.45;
  const MIRADAS_PARA_CREERSE_EL_GOLPE = 2;
  const COMPASES_DEL_GOLPE = 8;               // lo que dura la fase rápida si la medida no llega antes

  let rapido = null;   // { vigilante, referenciaDb, golpe: { fase, veces }, fase: { fase, desde, hasta } }

  const siguiendo = () => (window.TocarEncima && window.TocarEncima.estado ? window.TocarEncima.estado().siguiendo : null);

  function compasDeLaBandaAhora() {
    const st = window.state;
    const contexto = window.audioCtx;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!st || !contexto || !(duracionPaso > 0) || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const paso = Number(st.playbackStepCounter) + (contexto.currentTime - Number(st.nextNoteTime)) / duracionPaso;
    return Math.floor(paso / (Number(window.STEPS) || 16));
  }

  function rangoDe(valores) {
    const ordenados = valores.slice().sort((a, b) => a - b);
    const bajo = ordenados[Math.floor(0.1 * (ordenados.length - 1))];
    const alto = ordenados[Math.ceil(0.9 * (ordenados.length - 1))];
    return { bajo, alto, rango: Math.max(RANGO_MINIMO_DB, alto - bajo) };
  }

  /** En qué compás (módulo 8) cambia de sección el tema, por los saltos de energía oídos; null si no está claro. */
  function fronteraDeLasSecciones(energias) {
    if (energias.size < COMPASES_POR_SECCION * 2) return null;
    const { rango } = rangoDe(Array.from(energias.values()));
    const cuentas = new Array(COMPASES_POR_SECCION).fill(0);
    let saltos = 0;
    for (const [compas, energia] of energias) {
      if (!energias.has(compas - 1) || Math.abs(energia - energias.get(compas - 1)) < SALTO_QUE_ES_FRONTERA * rango) continue;
      cuentas[((compas % COMPASES_POR_SECCION) + COMPASES_POR_SECCION) % COMPASES_POR_SECCION] += 1;
      saltos += 1;
    }
    const mejor = cuentas.indexOf(Math.max(...cuentas));
    return cuentas[mejor] >= FRONTERAS_PARA_CREERSELO && cuentas[mejor] / saltos >= ACUERDO_DE_LAS_FRONTERAS ? mejor : null;
  }

  /** Una medida de la pestaña: la energía de cada compás oído, en los compases de la banda (`compases`: compasesDeLaBandaEn). */
  function apuntar(muestras, frecuencia, compases) {
    const oido = window.OidoDelTema;
    const actual = siguiendo();
    if (!actual || !compases || !oido || typeof oido.energiaPorCompas !== 'function') return;
    oido.energiaPorCompas(muestras, frecuencia, compases.uno, compases.bpm).forEach((compasOido, indice) => {
      actual.energias.set(compases.compasDelUno + indice, compasOido.energia);
    });
    while (actual.energias.size > COMPASES_RECORDADOS) actual.energias.delete(actual.energias.keys().next().value);
    actual.fronteraDeSeccion = fronteraDeLasSecciones(actual.energias);
    empezarAMirar();   // solo la pestaña llega por aquí: se escucha en vivo
  }

  /** Cada medio segundo: ¿un golpe de energía (break que entra, drop que llega)? */
  function mirar() {
    const actual = siguiendo();
    const tocarEncima = window.TocarEncima;
    const oido = window.OidoDelTema;
    if (!rapido || !actual || !actual.energias || actual.energias.size < COMPASES_MINIMOS_PARA_SECCIONES || !oido || typeof tocarEncima.audioReciente !== 'function') return;
    const reciente = tocarEncima.audioReciente(1);
    const medida = reciente ? oido.gravesDe(reciente.muestras, reciente.frecuencia) : null;
    if (!medida) return;
    const nivel = medida.nivelDb;
    if (rapido.referenciaDb === null) { rapido.referenciaDb = nivel; return; }
    const { rango } = rangoDe(Array.from(actual.energias.values()));
    const umbral = Math.max(GOLPE_MINIMO_DB, GOLPE_EN_RANGOS * rango);
    const diferencia = nivel - rapido.referenciaDb;
    const fase = diferencia <= -umbral ? 'break' : (diferencia >= umbral ? 'peak' : null);
    rapido.golpe = fase && rapido.golpe && rapido.golpe.fase === fase ? { fase, veces: rapido.golpe.veces + 1 } : (fase ? { fase, veces: 1 } : null);
    if (rapido.golpe && rapido.golpe.veces >= MIRADAS_PARA_CREERSE_EL_GOLPE) {
      const compas = compasDeLaBandaAhora();
      if (compas !== null) rapido.fase = { fase, desde: compas + 1, hasta: compas + 1 + COMPASES_DEL_GOLPE };
      rapido.golpe = null;
      rapido.referenciaDb = nivel;   // el nivel nuevo es la referencia: que no vuelva a saltar por lo mismo
      return;
    }
    rapido.referenciaDb += PESO_DE_LA_REFERENCIA * (nivel - rapido.referenciaDb);
  }

  function empezarAMirar() {
    if (rapido) return;
    rapido = { referenciaDb: null, golpe: null, fase: null, vigilante: setInterval(() => {
      try { mirar(); } catch (e) { window.RedDeFallos?.avisar?.(e, 'TocarEncima: secciones al momento'); }
    }, CADA_CUANTO_SE_MIRA_MS) };
  }

  function soltar() {
    if (rapido) clearInterval(rapido.vigilante);
    rapido = null;
  }

  function mediaDeLaFrase(energias, inicioDeFrase) {
    let suma = 0;
    let cuantos = 0;
    for (let compas = inicioDeFrase; compas < inicioDeFrase + COMPASES_POR_FRASE; compas += 1) {
      if (energias.has(compas)) { suma += energias.get(compas); cuantos += 1; }
    }
    return cuantos ? suma / cuantos : null;
  }

  /** La fase de la banda en un compás según la energía del tema (o undefined: decide la banda). */
  function faseEn(compas) {
    const actual = siguiendo();
    if (window.TOCAR_ENCIMA_SECCIONES === false || !actual || !actual.energias || actual.energias.size < COMPASES_MINIMOS_PARA_SECCIONES) return undefined;
    const energias = actual.energias;
    const redondo = Math.round(Number(compas));
    // El golpe de energía de ahora, mientras la medida no haya oído ese compás.
    if (rapido && rapido.fase && redondo >= rapido.fase.desde && redondo < rapido.fase.hasta && !energias.has(redondo)) return rapido.fase.fase;
    const { bajo, alto, rango } = rangoDe(Array.from(energias.values()));
    // La frase del compás; si aún no se ha oído (el futuro, en la pestaña), la última frase oída antes.
    let frase = Math.floor(redondo / COMPASES_POR_FRASE) * COMPASES_POR_FRASE;
    let media = mediaDeLaFrase(energias, frase);
    for (let atras = 1; media === null && atras <= 8; atras += 1) { frase -= COMPASES_POR_FRASE; media = mediaDeLaFrase(energias, frase); }
    if (media === null) return undefined;
    // Respecto al CENTRO del rango: un tema plano (sin secciones) queda en 0,5 = groove. Medido desde abajo, con el
    // rango mínimo de 6 dB, salía 0 = break para siempre.
    const nivel = 0.5 + (media - (alto + bajo) / 2) / rango;
    const anterior = mediaDeLaFrase(energias, frase - COMPASES_POR_FRASE);
    const subida = anterior === null ? 0 : (media - anterior) / rango;
    // Subir va ANTES que flojo: una subida empieza floja (medido: con el orden al revés, los cuatro primeros
    // compases de cada subida salían como break y la banda entraba en build tarde).
    // Si se sabe lo que viene (una grabación, o lo ya oído de la pestaña) y la frase siguiente sube claramente, esta
    // aún es subida aunque ya suene alto: el estribillo llega después (medido: la 2.ª mitad de cada subida salía peak).
    const siguiente = mediaDeLaFrase(energias, frase + COMPASES_POR_FRASE);
    // Pero no desde una calma quieta: la banda subiría una frase ANTES que el tema.
    let fase = 'groove';
    if (siguiente !== null && (siguiente - media) / rango > 0.15 && nivel < 0.9 && (nivel >= 0.3 || subida > 0.1)) fase = 'build';
    else if (nivel > 0.75) fase = 'peak';
    else if (subida > 0.2) fase = 'build';
    else if (nivel < 0.3) fase = 'break';
    // La frontera que viene: un compás AÚN NO OÍDO, en o tras la próxima frontera de sección, con el tema subiendo → peak.
    const frontera = actual.fronteraDeSeccion;
    if (fase === 'build' && Number.isFinite(frontera) && !energias.has(redondo)) {
      const ultimoOido = Math.max(...energias.keys());
      const proxima = ultimoOido + 1 + ((((frontera - ultimoOido - 1) % COMPASES_POR_SECCION) + COMPASES_POR_SECCION) % COMPASES_POR_SECCION);
      if (redondo >= proxima && redondo < proxima + COMPASES_POR_SECCION) return 'peak';
    }
    return fase;
  }

  function estado() {
    const actual = siguiendo();
    return { frontera: actual ? actual.fronteraDeSeccion : null, faseRapida: rapido ? rapido.fase : null, referenciaDb: rapido ? rapido.referenciaDb : null };
  }

  if (window.TocarEncima) window.TocarEncima.secciones = { apuntar, faseEn, soltar, estado };
})();
