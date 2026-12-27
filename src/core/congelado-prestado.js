/**
 * CONGELADO PRESTADO — la protección por atasco se devuelve cuando el atasco pasa (2026-11-03).
 * ================================================================================================
 * Plan de fluidez, fase 2 (docs/PLAN-FLUIDEZ-2026-11-03.md). El usuario: «cada vez que hay varios procesos en
 * mi ordenador se ralentiza, bugea y atasca la música» y «en PCs menos potentes las composiciones son mucho
 * menos ricas». Tres guardianes congelan la composición cuando el planificador se atasca:
 *   · la protección de estrés de audio (audio-stress-protection.js),
 *   · el lag crítico del planificador ×3 (scheduler.js),
 *   · el freeze anti-saturación del guardián del AutoDJ (autodj-performance-guard.js).
 * Los tres ponían sonido congelado, modo ultraestable, intensidad ~0,3, sin transiciones y perfil 'eco'… y
 * NADIE lo deshacía: un pico de otro programa dejaba la canción pobre hasta parar y volver a dar al play
 * (y en un PC de ≤4 núcleos ni eso). Aquí es un PRÉSTAMO, como AlivioDeCarga: se guarda cómo estaba la
 * música antes del primer congelado y se devuelve tras un rato sin presión, en frontera de ciclo para que
 * no se oiga un salto a mitad de frase.
 *
 *   CongeladoPrestado.congelar(motivo, { perfil, tiempoDeAudio })   ANTES de congelar: guarda la foto (solo la
 *                                      primera vez; perfil y reloj de audio son `let` globales y los pasa quien llama).
 *   CongeladoPrestado.alRespirar(conPresion)  en cada ciclo: con COMPASES_LIMPIOS seguidos sin presión, devuelve.
 *   CongeladoPrestado.estado()                para varas y el panel.
 */
(function () {
  'use strict';

  // Lo bastante largo para no rebotar con un atasco intermitente (el guardián de estrés suelta a los ~9 s y
  // vuelve a entrar si reaparece), y corto frente a una canción: 24 compases ≈ 45 s a 128 BPM. En compases
  // y no en segundos: el compositor no lee el reloj de pared (check:motorpuro).
  const COMPASES_LIMPIOS = 24;

  let fotoDeAntes = null;
  let motivos = [];
  let compasesLimpios = 0;
  let devoluciones = 0;

  function congelar(motivo, ajustesDeRender = {}) {
    const estado = window.state;
    if (!estado) return;
    if (!fotoDeAntes) {
      fotoDeAntes = {
        sonidoCongelado: estado.autoComposerStableSoundLock,
        ultraestable: estado.autoComposerUltraStableMode,
        intensidad: estado.autoComposerIntensity,
        transiciones: estado.autoComposerTransitionFxEnabled,
        comportamiento: estado.autoComposerBehaviorMode,
        mantenimiento: estado.autoComposerMaintenanceMode,
        compasesPorCiclo: estado.autoComposerBars,
        perfil: ajustesDeRender.perfil || null,
        tiempoDeAudio: ajustesDeRender.tiempoDeAudio || null,
      };
    }
    if (!motivos.includes(motivo)) motivos.push(motivo);
    compasesLimpios = 0;
  }

  function devolver() {
    const estado = window.state;
    const foto = fotoDeAntes;
    fotoDeAntes = null;
    motivos = [];
    compasesLimpios = 0;
    if (!estado || !foto) return;
    devoluciones += 1;
    estado.autoComposerStableSoundLock = foto.sonidoCongelado;
    estado.autoComposerUltraStableMode = foto.ultraestable;
    // Solo se devuelve si alguien la BAJÓ: si el usuario la subió mientras tanto, manda la suya.
    if (Number(estado.autoComposerIntensity) < Number(foto.intensidad)) estado.autoComposerIntensity = foto.intensidad;
    estado.autoComposerTransitionFxEnabled = foto.transiciones;
    estado.autoComposerBehaviorMode = foto.comportamiento;
    estado.autoComposerMaintenanceMode = foto.mantenimiento;
    estado.autoComposerBars = foto.compasesPorCiclo;
    // El perfil y el reloj de audio se devuelven si los bajó la protección (si el equipo arrancó en 'eco', la
    // foto ya lo dice y se queda en 'eco': en escritorio ese perfil solo toca coste, no música).
    if (typeof window.setPerformanceProfile === 'function' && foto.perfil) window.setPerformanceProfile(foto.perfil, { refresh: false });
    if (typeof window.setAudioTimingMode === 'function' && foto.tiempoDeAudio) window.setAudioTimingMode(foto.tiempoDeAudio, { save: false });
    window.refreshAutoComposerControls?.();
    window.refreshAutoComposerStatus?.('Auto DJ: vuelve la composición completa');
  }

  function alRespirar(conPresion) {
    if (!fotoDeAntes) return false;
    // `conPresion` lo da el guardián del AutoDJ: lag del planificador o protección de estrés aún puesta.
    // El guardián corre una vez por CICLO (autoComposerBars compases), que ya es frontera de frase: la vuelta
    // no cae a mitad de una.
    if (conPresion) { compasesLimpios = 0; return false; }
    compasesLimpios += Math.max(1, Number(window.state?.autoComposerBars) || 8);
    if (compasesLimpios < COMPASES_LIMPIOS) return false;
    devolver();
    return true;
  }

  window.CongeladoPrestado = {
    congelar,
    alRespirar,
    estado: () => ({
      prestado: Boolean(fotoDeAntes),
      motivos: motivos.slice(),
      compasesLimpios,
      compasesParaVolver: COMPASES_LIMPIOS,
      devoluciones,
    }),
  };
})();
