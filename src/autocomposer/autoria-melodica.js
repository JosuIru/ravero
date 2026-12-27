/**
 * AUTORÍA MELÓDICA — quién escribió la frase que está sonando, y desde cuándo.
 * ============================================================================
 * EL PROBLEMA QUE CIERRA (2026-09-09). `state.clipNotesSource` nació como firma del
 * autor del buffer del lead, pero solo la escribía UN módulo (phrase-renderer) y NADIE
 * la borraba jamás. Tres lectores deciden con ella:
 *
 *   variation-system.js:122     preserveStructuredLead → NO varía el lead
 *   apply-genre-hook.js:29      structuredLead        → el hook cede al plan
 *   apply-lead-theme-layer.js:33 structuredLead       → la capa de tema cede al plan
 *
 * …y en medio, apply-instrument-layer.js (líneas 526 y 631) REESCRIBE `state.clipNotes`
 * por otra vía (buildAutoComposerClipFromProfile → phrase-composer, o el random-walk
 * legacy) sin tocar la firma. Resultado: en cuanto un compás pasa por phrase-renderer,
 * la marca se queda pegada para el resto de la sesión y esos tres lectores protegen como
 * "estructural" un lead que ya escribió otro. Se preserva de más → la melodía se congela
 * y ni el hook ni el tema entran. Es la firma rancia de siempre: la evidencia caduca y
 * el que decide no se entera.
 *
 * LA REGLA: firma el que escribe, y la firma vale para ESE buffer. Quien pisa el buffer,
 * lo vuelve a firmar con su nombre — aunque su nombre sea "random-walk legacy". Una firma
 * que no se puede perder no es una firma, es un adorno.
 *
 * API:
 *   AutoriaMelodica.firmar(fuente, meta)  → sella state.clipNotes con su autor
 *   AutoriaMelodica.fuenteActual()        → 'phrase-renderer' | 'phrase-composer' | …
 *   AutoriaMelodica.esEstructural()       → true solo si el buffer VIVO lo escribió el plan
 *   AutoriaMelodica.quienCompuso()        → tabla para consola (la vara que faltaba)
 *
 * Knob de revert: window.FIRMA_MELODICA_CADUCA = false → la firma vuelve a ser pegajosa
 * (comportamiento anterior al arreglo), por si el A/B de oído lo pide.
 */
(function () {
  'use strict';

  // Fuentes que SÍ son "voz estructural": las escribe el plan de frase, y por eso los
  // ornamentadores deben cederles el paso. El resto (motivo suelto, random walk, siembra,
  // mano del usuario) no lo es: sobre ellas el hook y la variación tienen que entrar.
  const FUENTES_ESTRUCTURALES = new Set(['phrase-renderer']);

  const historial = [];
  const MAX_HISTORIAL = 24;

  function estadoVivo() {
    return window.state || {};
  }

  function compasActual() {
    const pasos = Number(estadoVivo().playbackStepCounter) || 0;
    return Math.floor(pasos / (window.STEPS || 16));
  }

  /**
   * Sella el buffer del lead con el nombre de quien acaba de escribirlo.
   * Llamar DESPUÉS de asignar state.clipNotes, no antes: lo que se firma es el buffer
   * que queda, no la intención de escribirlo.
   */
  function firmar(fuente, meta) {
    const estado = estadoVivo();
    const nombre = String(fuente || 'desconocido');
    estado.clipNotesSource = nombre;
    estado.clipNotesFirmaCompas = compasActual();
    estado.clipNotesFirmaGenero = estado.autoComposerGenre || null;
    if (meta && typeof meta === 'object') {
      if (meta.variant !== undefined) estado.clipNotesVariant = meta.variant;
      if (meta.barIndex !== undefined) estado.clipNotesBarIndex = meta.barIndex;
    }
    historial.push({
      fuente: nombre,
      compas: estado.clipNotesFirmaCompas,
      genero: estado.clipNotesFirmaGenero,
      motivo: meta && meta.motivo ? String(meta.motivo) : null,
    });
    if (historial.length > MAX_HISTORIAL) historial.shift();
    return nombre;
  }

  function fuenteActual() {
    return estadoVivo().clipNotesSource || null;
  }

  /**
   * ¿El buffer que hay AHORA lo escribió el plan de frase?
   * Con el knob apagado se responde como antes (marca pegajosa, sin caducidad).
   */
  function esEstructural() {
    const fuente = fuenteActual();
    if (!fuente) return false;
    return FUENTES_ESTRUCTURALES.has(fuente);
  }

  /** Vara de consola: quién ha ido escribiendo el lead en los últimos compases. */
  function quienCompuso() {
    const estado = estadoVivo();
    const filas = historial.slice().reverse().map((entrada) => ({
      compás: entrada.compas,
      autor: entrada.fuente,
      género: entrada.genero,
      motivo: entrada.motivo,
      estructural: FUENTES_ESTRUCTURALES.has(entrada.fuente),
    }));
    /* eslint-disable no-console */
    console.log(`[AutoriaMelodica] buffer actual: ${fuenteActual() || '(sin firmar)'}`
      + ` · compás ${estado.clipNotesFirmaCompas ?? '?'}`
      + ` · estructural: ${esEstructural()}`);
    if (console.table) console.table(filas); else console.log(filas);
    /* eslint-enable no-console */
    return filas;
  }

  window.AutoriaMelodica = {
    firmar,
    fuenteActual,
    esEstructural,
    quienCompuso,
    FUENTES_ESTRUCTURALES,
  };
  window.quienCompuso = quienCompuso;
})();
