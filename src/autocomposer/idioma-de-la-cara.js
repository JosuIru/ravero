/**
 * IDIOMA DE LA CARA — cada cara compone distinto, no solo suena distinto (2026-09-09).
 * ============================================================================
 * El usuario, tras darle timbre, kit y emoción propios a las caras: *"cada cara debería tener
 * peculiaridades de composición; entiendo yo que no las tienen porque no se distinguen"*. Tiene
 * razón, y está medido: de las 433 caras del motor, solo CINCO declaran el campo `melody`
 * (densidad, célula, salto, repetición, hueco, arpegio) que es el idioma melódico, y ese campo lo
 * lee UN solo generador (electronic-melody) — los demás componen igual en todas las caras de su
 * género. Una cara cambiaba tempo, acordes, timbre y batería, pero la MANERA DE ESCRIBIR NOTAS
 * era la misma: por eso "no se distinguen".
 *
 * Aquí se deriva ese idioma de la INTENCIÓN, que 260 caras sí declaran, en los mismos ejes que ya
 * usa el generador electrónico (y con sus mismos topes, que los pone cada consumidor):
 *
 *   intima     pocas notas, célula corta, insiste y respira — el susurro
 *   hipnotica  aún menos notas, mucha repetición, casi sin salto — la célula que machaca
 *   festiva    densa, salto medio, poco hueco — la que baila
 *   visceral   densa y sin aire, célula corta, salto amplio — el motor
 *   epica      célula larga, salto amplio, sesgo arpegiado, poca repetición — la que canta
 *   neutra     nada (la cara sin carácter declarado no fuerza idioma)
 *
 * Los consumidores lo piden como DELTA y lo aplican en su propia escala: electronic-melody sobre
 * su carácter por género, pentatonic-melody sobre la mutación y variación rítmica de su hook.
 * Así una cara íntima de blues repite su lick y deja aire, y una visceral lo muta cada vuelta.
 *
 * Knob: window.IDIOMA_DE_LA_CARA = false. Diagnóstico: window.IdiomaDeLaCara.actual().
 */
(function () {
  'use strict';

  // Deltas por intención, en los ejes del carácter melódico electrónico.
  const POR_INTENCION = {
    intima:    { densidad: -2, celda: -1, salto: 0.75, repite: 0.14, hueco: 0.10, arp: 0 },
    hipnotica: { densidad: -2, celda: -1, salto: 0.6, repite: 0.20, hueco: 0.06, arp: -0.06 },
    festiva:   { densidad: 1, celda: 0, salto: 1.0, repite: 0.04, hueco: -0.04, arp: 0.04 },
    visceral:  { densidad: 2, celda: -1, salto: 1.15, repite: 0.06, hueco: -0.08, arp: -0.04 },
    epica:     { densidad: 1, celda: 1, salto: 1.25, repite: -0.08, hueco: 0, arp: 0.08 },
  };

  // Cómo se traduce a la escritura del hook pentatónico (bandas): cuánto muta la frase al volver
  // y cuánto cambia su ritmo. La íntima repite su lick; la visceral no lo dice dos veces igual.
  const HOOK_POR_INTENCION = {
    intima:    { mutacion: -0.18, ritmo: -0.15 },
    hipnotica: { mutacion: -0.25, ritmo: -0.20 },
    festiva:   { mutacion: 0.05, ritmo: 0.10 },
    visceral:  { mutacion: 0.20, ritmo: 0.18 },
    epica:     { mutacion: 0.10, ritmo: 0.05 },
  };

  function recetaViva() {
    try {
      return (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    } catch (e) { return null; }
  }

  /** Intención declarada por la cara viva ('' si no hay o es neutra). */
  function intencion() {
    if (window.IDIOMA_DE_LA_CARA === false) return '';
    const receta = recetaViva();
    const valor = String((receta && receta.intencion) || '').toLowerCase();
    return (valor && valor !== 'neutra') ? valor : '';
  }

  /**
   * Aplica el idioma de la cara sobre un carácter melódico {densidad, celda, salto, repite,
   * hueco, arp}. Devuelve el mismo objeto si la cara no declara intención. `salto` es un
   * MULTIPLICADOR (como en electronic-melody); el resto, sumandos. No acota: el consumidor
   * tiene sus propios topes.
   */
  function aplicarACaracter(caracter) {
    const clave = intencion();
    const delta = clave && POR_INTENCION[clave];
    if (!caracter || !delta) return caracter;
    const salida = Object.assign({}, caracter);
    salida.densidad = (Number(salida.densidad) || 0) + delta.densidad;
    salida.celda = (Number(salida.celda) || 0) + delta.celda;
    salida.salto = (Number(salida.salto) || 1) * delta.salto;
    salida.repite = (Number(salida.repite) || 0) + delta.repite;
    salida.hueco = (Number(salida.hueco) || 0) + delta.hueco;
    salida.arp = (Number(salida.arp) || 0) + delta.arp;
    return salida;
  }

  /**
   * Ajusta un perfil de hook pentatónico {hookMiddleMutation, hookRhythmVariation} según la
   * intención de la cara. Devuelve el mismo perfil si no hay intención declarada.
   */
  function aplicarAHook(perfil) {
    const clave = intencion();
    const delta = clave && HOOK_POR_INTENCION[clave];
    if (!perfil || !delta) return perfil;
    const acotar = (x) => Math.max(0, Math.min(0.9, x));
    return Object.assign({}, perfil, {
      hookMiddleMutation: acotar((Number(perfil.hookMiddleMutation) || 0) + delta.mutacion),
      hookRhythmVariation: acotar((Number(perfil.hookRhythmVariation) || 0) + delta.ritmo),
    });
  }

  // Longitud de frase en compases: la íntima y la hipnótica insisten en frases cortas, la épica
  // canta frases largas, la festiva y la visceral se quedan como el generador diga. El consumidor
  // aplica DESPUÉS su capado a la ventana del clip (la frase debe cerrar dentro).
  const LARGO_POR_INTENCION = { intima: -1, hipnotica: -1, epica: 1, festiva: 0, visceral: 0 };
  function largoDeFrase(base) {
    const clave = intencion();
    const delta = clave ? LARGO_POR_INTENCION[clave] : 0;
    const n = Math.round(Number(base) || 0);
    if (!delta || !n) return n;
    return Math.max(2, Math.min(8, n + delta));
  }

  function actual() {
    const receta = recetaViva();
    const clave = intencion();
    return {
      cara: String((receta && (receta.name || receta.subgenre)) || '—'),
      intencion: clave || '(sin declarar)',
      caracter: clave ? POR_INTENCION[clave] : null,
      hook: clave ? HOOK_POR_INTENCION[clave] : null,
      largoDeFrase: clave ? (LARGO_POR_INTENCION[clave] || 0) : 0,
    };
  }

  window.IdiomaDeLaCara = { aplicarACaracter, aplicarAHook, largoDeFrase, intencion, actual };
})();
