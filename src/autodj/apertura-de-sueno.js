/**
 * LA APERTURA DE SUEÑO — una vez por canción, el cielo se abre sin subir la voz (2026-10-25)
 * ============================================================================
 * El usuario, oyendo sueño: «¿le falta un poco de épica o algo?», para un género que es «para dormir Y
 * viajar». Le faltaba a propósito: al nacer se le quitó a ingravidez su viaje épico (oleadas de 8
 * compases, clímax, voicing «trailer») porque un pico despierta. Quedó la niebla y ningún horizonte.
 *
 * Hay una épica que no despierta: la de la AMPLITUD, no la del volumen. Aquí el colchón, una sola vez
 * por canción, se ensancha:
 *   · EL REGISTRO SE SEPARA. El pad baja una octava (el suelo se hunde), las cuerdas abren quinta arriba y
 *     octava abajo y el acorde del medio suma su quinta: la misma tríada repartida en más aire.
 *   · CRECE DESPACIO. Sube durante ~12 compases (a 48-66 BPM, casi un minuto), se queda 6 y se recoge en
 *     8. Curva suave por los dos lados (smoothstep): no hay ningún momento en que «entre» algo.
 *   · SIN TOCAR LA ARMONÍA. Abre la tríada del compás, no cambia la raíz: el bajo etéreo y la
 *     progresión de sueño siguen siendo los mismos y no hay nada que pueda chocar.
 *
 * CUÁNDO: hacia el 60 % de la canción, solo en las caras de VIAJE (ligera y REM; la profunda es
 * descanso y la hipnagogia es lo inquietante) y solo los primeros 25 minutos de sueño, como la nana:
 * cuando ya se ha dormido, no hay viaje que contar.
 *
 * Namespace: window.AperturaDeSueno.
 */
(function () {
  'use strict';

  const CARAS_DE_VIAJE = ['sueno-ligero', 'sueno-rem'];
  const MINUTOS_DE_VIAJE = 25;
  const CENTRO_EN_LA_CANCION = 0.6;
  const COMPASES_DE_SUBIDA = 12;
  const COMPASES_DE_MESETA = 6;
  const COMPASES_DE_BAJADA = 8;

  function suave(avance) {
    const acotado = Math.max(0, Math.min(1, avance));
    return acotado * acotado * (3 - 2 * acotado);
  }

  function hayViaje() {
    if (typeof window.isIngravidezSleepMode !== 'function' || !window.isIngravidezSleepMode()) return false;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || !CARAS_DE_VIAJE.includes(String(receta.name || ''))) return false;
    const dormido = window.RelojDeSueno && typeof window.RelojDeSueno.minutos === 'function' ? window.RelojDeSueno.minutos() : 0;
    return dormido < MINUTOS_DE_VIAJE;
  }

  /** Cuánto está abierto el cielo en este compás absoluto: 0 (colchón de siempre) a 1 (la meseta). */
  function en(compasAbsoluto) {
    if (!hayViaje()) return 0;
    const reloj = typeof window.getAutoComposerCycleClock === 'function' ? window.getAutoComposerCycleClock() : null;
    const compasesDeLaCancion = Math.max(1, Number(reloj && reloj.totalBars) || 64);
    const compasEnLaCancion = Math.round(Number(compasAbsoluto) || 0) - (Number(reloj && reloj.startBar) || 0);
    if (compasEnLaCancion < 0 || compasEnLaCancion >= compasesDeLaCancion) return 0;
    // En una canción corta la apertura se encoge con ella: nunca más de la mitad de la canción.
    const largoPedido = COMPASES_DE_SUBIDA + COMPASES_DE_MESETA + COMPASES_DE_BAJADA;
    const escala = Math.min(1, (compasesDeLaCancion * 0.5) / largoPedido);
    const subida = Math.max(2, Math.round(COMPASES_DE_SUBIDA * escala));
    const meseta = Math.max(1, Math.round(COMPASES_DE_MESETA * escala));
    const bajada = Math.max(2, Math.round(COMPASES_DE_BAJADA * escala));
    const inicio = Math.round(compasesDeLaCancion * CENTRO_EN_LA_CANCION - subida - meseta / 2);
    const desdeElInicio = compasEnLaCancion - inicio;
    if (desdeElInicio < 0) return 0;
    if (desdeElInicio < subida) return suave((desdeElInicio + 1) / (subida + 1));
    if (desdeElInicio < subida + meseta) return 1;
    const enLaBajada = desdeElInicio - subida - meseta;
    if (enLaBajada < bajada) return suave(1 - (enLaBajada + 1) / (bajada + 1));
    return 0;
  }

  window.AperturaDeSueno = { en };
})();
